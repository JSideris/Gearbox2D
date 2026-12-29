#include "world.h"
#include "body.h"
#include "fixture.h"
#include "constants.h"
#include "collision-solver.h"
#include "hinge-joint.h"
#include "distance-joint.h"
#include "spring-joint.h"
#include "gear-joint.h"
#include <algorithm>
#include <cmath>
#include <unordered_map>
#include <unordered_set>
#include <utility>
#include <vector>

#include "island-internal.h"

#ifdef GEARBOX_MT
// Batching reduces dispatch overhead for uniform small jobs. Keep mixed-size
// workloads individually schedulable so a long solve can occupy its own worker.
template<class Solve>
static void dispatchIslandBatches(ThreadPool& pool, std::vector<Island>& islands, size_t batchSize, Solve solve) {
    // The caller owns these ranges through the barrier and can solve the
    // last range while workers handle the earlier ones.
    auto run = [&](size_t first, size_t end) {
        for (size_t i = first; i < end; ++i) solve(islands[i]);
    };
    const size_t last = batchSize > 1 ? ((islands.size() - 1) / batchSize) * batchSize : islands.size();
    try {
        for (size_t first = 0; first < last; first += batchSize) {
            pool.enqueueJob([&run, first, batchSize] { run(first, first + batchSize); });
        }
        run(last, islands.size());
    } catch (...) {
        pool.wait();
        throw;
    }
    pool.wait();
}
#endif

// Combine the load row with the fixed support row that most nearly cancels
// its force and torque on the intermediate body. Compute the effective mass
// from the summed Jacobian to avoid subtracting nearly equal terms.
static void findLoadSupport(Island& island, Body* middle, Body* heavy, ContactConstraint* load,
                            const std::vector<ContactConstraint*>& neighbors) {
    const bool middleIsA = load->a == middle;
    const Vec2 normal = middleIsA ? -load->normal : load->normal;
    const float moment = (middleIsA ? load->rA : load->rB).cross(normal);
    const float middleIM = middle->getInverseMass();
    const float middleII = middle->getInverseInertia();
    ContactLoadPair pair{};
    float best = middleIM;
    for (ContactConstraint* row : neighbors) {
        const bool isA = row->a == middle;
        Body* base = isA ? row->b : row->a;
        if (base->type != ObjectType::FIXED_OBJECT || row->depth < 0) continue;
        const Vec2 supportNormal = isA ? -row->normal : row->normal;
        const Vec2 linear = normal + supportNormal;
        const float angular = moment + (isA ? row->rA : row->rB).cross(supportNormal);
        const float residual = middleIM * linear.magnitudeSquared() + middleII * angular * angular;
        if (residual < best) {
            best = residual;
            pair.support = row;
            pair.middleLinear = linear;
            pair.middleAngular = angular;
        }
    }
    if (!pair.support) return;

    pair.load = load;
    pair.middleIndex = middle->worldIndex;
    pair.loadIndex = heavy->worldIndex;
    pair.loadLinear = -normal;
    pair.loadAngular = (middleIsA ? load->rB : load->rA).cross(pair.loadLinear);
    pair.effectiveMass = 1.f / (best + heavy->getInverseMass()
                              + heavy->getInverseInertia() * pair.loadAngular * pair.loadAngular);
    island.loadPairs.push_back(pair);
}

// Each link joins two normal rows whose impulses nearly cancel on their
// common body. A branch ends the series, as its load can take another route.
static bool linkSupport(Body* middle, Body* upper, ContactConstraint* load,
                        const std::vector<ContactConstraint*>& neighbors, Vec2 gravity) {
    if (neighbors.size() != 4 || !load->loadedFace || load->depth <= 0.f || load->bias != 0.f ||
        upper->type != ObjectType::DYNAMIC_OBJECT || middle->type != ObjectType::DYNAMIC_OBJECT) return false;
    const bool middleIsA = load->a == middle;
    const Vec2 down = middleIsA ? -load->normal : load->normal;
    const float normalLoad = down.dot(gravity);
    if (normalLoad <= 0.f || std::abs(down.cross(gravity)) > load->staticFriction * normalLoad) return false;

    const float moment = (middleIsA ? load->rA : load->rB).cross(down);
    const float im = middle->getInverseMass(), ii = middle->getInverseInertia();
    float best = im;
    for (ContactConstraint* candidate : neighbors) {
        const bool isA = candidate->a == middle;
        Body* lower = isA ? candidate->b : candidate->a;
        if (lower == upper || lower->type == ObjectType::KINEMATIC_OBJECT ||
            !candidate->loadedFace || candidate->depth <= 0.f || candidate->bias != 0.f) continue;
        const Vec2 up = isA ? -candidate->normal : candidate->normal;
        const float supportedLoad = -up.dot(gravity);
        if (supportedLoad <= 0.f || std::abs(up.cross(gravity)) > candidate->staticFriction * supportedLoad) continue;
        const float torque = moment + (isA ? candidate->rA : candidate->rB).cross(up);
        const float residual = im * (down + up).magnitudeSquared() + ii * torque * torque;
        if (residual < best) {
            best = residual;
            load->nextSupport = candidate;
        }
    }
    if (!load->nextSupport) return false;
    ++load->nextSupport->incomingLinks;
    return true;
}

static void prepareSupportPaths(Island& island, const std::vector<SolverData>& bodies, Vec2 gravity) {
    for (ContactConstraint* first : island.contacts) {
        if (!first->nextSupport || first->incomingLinks == 1) continue;
        const size_t begin = island.supportRows.size();
        Body* upper = first->normal.dot(gravity) > 0.f ? first->a : first->b;
        ContactConstraint* row = first;
        Vec2 incoming;
        float incomingMoment = 0.f, inverseMass = 0.f, weight = 0.f;
        while (row) {
            const bool upperIsA = row->a == upper;
            Body* lower = upperIsA ? row->b : row->a;
            const auto& body = bodies[upper->worldIndex];
            if (body.im <= 0.f) {
                island.supportRows.resize(begin);
                break;
            }
            weight += 1.f / body.im;
            const Vec2 outgoing = row->normal * (upperIsA ? weight : -weight);
            const Vec2 axis = incoming - outgoing;
            const float moment = incomingMoment - (upperIsA ? row->rA : row->rB).cross(outgoing);
            inverseMass += axis.magnitudeSquared() * body.im + moment * moment * body.iI;
            island.supportRows.push_back({row, upper->worldIndex, axis, moment, weight});
            if (lower->type == ObjectType::FIXED_OBJECT) {
                if (std::isfinite(inverseMass) && inverseMass > 0.f) {
                    island.supportPaths.push_back({begin, island.supportRows.size(), 1.f / inverseMass});
                } else {
                    island.supportRows.resize(begin);
                }
                break;
            }
            incoming = outgoing;
            incomingMoment = (upperIsA ? row->rB : row->rA).cross(outgoing);
            upper = lower;
            row = row->nextSupport;
            if (!row || (row->nextSupport && row->incomingLinks != 1)) {
                island.supportRows.resize(begin);
                break;
            }
        }
    }
}

static float fixtureCircleRadius(Body* body) {
    if (!body) {
        return 0.0f;
    }
    for (Fixture* f : body->fixtures) {
        if (f && f->shape == ObjectShape::CIRCLE) {
            float r = f->getRadius();
            if (r > 0.0f) {
                return r;
            }
        }
    }
    return 0.0f;
}

static bool bodiesEqualInverseMass(Body* a, Body* b) {
    if (!a || !b) {
        return false;
    }
    float imA = a->getInverseMass();
    float imB = b->getInverseMass();
    if (imA <= 0.0f || imB <= 0.0f) {
        return false;
    }
    float ratio = imA / imB;
    return ratio >= 0.999999f && ratio <= 1.000001f;
}

static bool isPendulumSiblingSpacing(Body* ref, Body* cand, float walkStep, float maxGap, float maxDy) {
    if (!ref || !cand || cand == ref || cand->type == ObjectType::FIXED_OBJECT) {
        return false;
    }
    if (!bodyHasPendulumRod(cand)) {
        return false;
    }
    if (!bodiesEqualInverseMass(ref, cand)) {
        return false;
    }
    if (std::abs(cand->getY() - ref->getY()) > maxDy) {
        return false;
    }
    float dx = std::abs(cand->getX() - ref->getX());
    return dx > kChainResidualEps && dx <= walkStep + maxGap;
}

static bool bodiesShareContactCount(
    Body* a,
    Body* b,
    const std::unordered_map<std::pair<int, int>, int, PairHash, PairEqual>& bodyContactCounts) {
    if (!a || !b || a == b) {
        return false;
    }
    std::pair<int, int> key = {a->id, b->id};
    if (key.first > key.second) {
        std::swap(key.first, key.second);
    }
    auto it = bodyContactCounts.find(key);
    return it != bodyContactCounts.end() && it->second > 0;
}

static bool bodiesAreFloodNeighbors(
    Body* a,
    Body* b,
    float walkStep,
    float maxGap,
    float maxDy,
    const std::unordered_map<std::pair<int, int>, int, PairHash, PairEqual>& bodyContactCounts) {
    if (!a || !b || a == b) {
        return false;
    }
    if (bodiesShareContactCount(a, b, bodyContactCounts)) {
        return true;
    }
    return isPendulumSiblingSpacing(a, b, walkStep, maxGap, maxDy);
}

static std::pair<int, int> fixturePairKey(int a, int b) {
    if (a > b) {
        std::swap(a, b);
    }
    return {a, b};
}

static bool fixturesCanCollide(const Fixture* fA, const Fixture* fB) {
    if (!fA || !fB || fA->body == fB->body) {
        return false;
    }
    if (fA->isSensor() || fB->isSensor()) {
        return false;
    }
    const uint32_t catA = fA->getCategoryBits();
    const uint32_t maskA = fA->getMaskBits();
    const uint32_t catB = fB->getCategoryBits();
    const uint32_t maskB = fB->getMaskBits();
    return (catA & maskB) != 0 && (catB & maskA) != 0;
}

static void markSynthesizedPhysicalCollision(Fixture* fA, Fixture* fB) {
	if (!fA || !fB) {
		return;
	}
	World& world = fA->world;
	world.liveFixtureIntData[GET_FIXTURE_IDATA_INDEX(fA->worldIndex, FIXTURE_IDATA_FLAGS)] |= HAS_PHYSICAL_COLLISION;
	world.liveFixtureIntData[GET_FIXTURE_IDATA_INDEX(fB->worldIndex, FIXTURE_IDATA_FLAGS)] |= HAS_PHYSICAL_COLLISION;
	world.liveBodyIntData[GET_BODY_IDATA_INDEX(fA->body->worldIndex, BODY_IDATA_FLAGS)] |= HAS_PHYSICAL_COLLISION;
	world.liveBodyIntData[GET_BODY_IDATA_INDEX(fB->body->worldIndex, BODY_IDATA_FLAGS)] |= HAS_PHYSICAL_COLLISION;
}

static void trySynthesizeFixturePair(
    CollisionSolver& collisionSolver,
    std::unordered_set<std::pair<int, int>, PairHash, PairEqual>& existingPairs,
    Fixture* fA,
    Fixture* fB,
    float dt) {
    if (!fixturesCanCollide(fA, fB)) {
        return;
    }
    const int idxA = fA->worldIndex;
    const int idxB = fB->worldIndex;
    const auto key = fixturePairKey(idxA, idxB);
    if (existingPairs.count(key) != 0) {
        return;
    }
    if (collisionSolver.solve(idxA, idxB, dt)) {
        existingPairs.insert(key);
        markSynthesizedPhysicalCollision(fA, fB);
    }
}

static std::vector<Body*> expandSleepingImpactChain(
    CollisionSolver& collisionSolver,
    const std::vector<Fixture*>& fixturesList,
    const std::vector<Body*>& bodiesList,
    const std::unordered_map<std::pair<int, int>, int, PairHash, PairEqual>& bodyContactCounts,
    float dt) {
    std::unordered_set<Body*> floodSet;
    std::vector<Body*> bfsStack;
    for (const CollisionInfo& col : collisionSolver.collisions) {
        Fixture* fA = fixturesList[col.indexA];
        Fixture* fB = fixturesList[col.indexB];
        if (!fA || !fB) {
            continue;
        }
        if (fA->isSensor() || fB->isSensor()) {
            continue;
        }
        Body* bA = fA->body;
        Body* bB = fB->body;
        if (!bA || !bB) {
            continue;
        }
        if (bA->getInverseMass() + bB->getInverseMass() == 0) {
            continue;
        }

        bool aDynamic = bA->type != ObjectType::FIXED_OBJECT;
        bool bDynamic = bB->type != ObjectType::FIXED_OBJECT;
        bool aAwake = aDynamic && !bA->isSleeping;
        bool bAwake = bDynamic && !bB->isSleeping;
        bool aSleep = aDynamic && bA->isSleeping;
        bool bSleep = bDynamic && bB->isSleeping;
        if (!((aAwake && bSleep) || (bAwake && aSleep))) {
            continue;
        }

        for (Body* seed : {bA, bB}) {
            if (!seed || seed->type == ObjectType::FIXED_OBJECT) {
                continue;
            }
            if (floodSet.insert(seed).second) {
                bfsStack.push_back(seed);
            }
        }
    }

    if (floodSet.empty()) {
        return {};
    }

    while (!bfsStack.empty()) {
        Body* b = bfsStack.back();
        bfsStack.pop_back();

        for (Body* contact : bodiesList) {
            if (!contact || contact == b || contact->type == ObjectType::FIXED_OBJECT) {
                continue;
            }
            if (!bodiesShareContactCount(b, contact, bodyContactCounts)) {
                continue;
            }
            if (floodSet.insert(contact).second) {
                bfsStack.push_back(contact);
            }
        }

        float refR = fixtureCircleRadius(b);
        if (refR <= 0.0f) {
            refR = 0.5f;
        }
        float spacing = refR * 2.0f;
        float walkStep = std::max(spacing, refR * 2.0f);
        float maxGap = walkStep * 0.5f;
        float maxDy = std::max(spacing, refR * 2.0f);

        for (Body* cand : bodiesList) {
            if (!cand || floodSet.count(cand) != 0) {
                continue;
            }
            if (!isPendulumSiblingSpacing(b, cand, walkStep, maxGap, maxDy)) {
                continue;
            }
            float r = fixtureCircleRadius(cand);
            if (r > 0.0f && refR > 0.0f) {
                float ratio = r / refR;
                if (ratio < 0.75f || ratio > 1.25f) {
                    continue;
                }
            }
            if (floodSet.insert(cand).second) {
                bfsStack.push_back(cand);
            }
        }
    }

    // Pointer hashes depend on unrelated allocations. Use the same world order
    // for waking, synthesizing contacts and traversing the resulting island.
    std::vector<Body*> flooded(floodSet.begin(), floodSet.end());
    std::sort(flooded.begin(), flooded.end(), [](const Body* a, const Body* b) {
        return a->worldIndex < b->worldIndex;
    });
    for (Body* b : flooded) {
        if (b && b->isSleeping && b->type != ObjectType::FIXED_OBJECT) {
            b->wakeUp();
        }
    }

    std::unordered_set<std::pair<int, int>, PairHash, PairEqual> existingPairs;
    for (const CollisionInfo& col : collisionSolver.collisions) {
        existingPairs.insert(fixturePairKey(col.indexA, col.indexB));
    }

    for (size_t i = 0; i < flooded.size(); ++i) {
        Body* ba = flooded[i];
        float refR = fixtureCircleRadius(ba);
        if (refR <= 0.0f) {
            refR = 0.5f;
        }
        float spacing = refR * 2.0f;
        float walkStep = std::max(spacing, refR * 2.0f);
        float maxGap = walkStep * 0.5f;
        float maxDy = std::max(spacing, refR * 2.0f);

        for (size_t j = i + 1; j < flooded.size(); ++j) {
            Body* bb = flooded[j];
            if (!bodiesAreFloodNeighbors(ba, bb, walkStep, maxGap, maxDy, bodyContactCounts)) {
                continue;
            }
            for (Fixture* fA : ba->fixtures) {
                if (!fA) {
                    continue;
                }
                for (Fixture* fB : bb->fixtures) {
                    if (!fB) {
                        continue;
                    }
                    trySynthesizeFixturePair(collisionSolver, existingPairs, fA, fB, dt);
                }
            }
        }
    }

    for (Body* dynamicBody : flooded) {
        if (!dynamicBody || dynamicBody->type == ObjectType::FIXED_OBJECT) {
            continue;
        }
        for (Body* fixedBody : bodiesList) {
            if (!fixedBody || fixedBody->type != ObjectType::FIXED_OBJECT) {
                continue;
            }
            if (dynamicBody->getInverseMass() + fixedBody->getInverseMass() == 0.0f) {
                continue;
            }
            for (Fixture* fDynamic : dynamicBody->fixtures) {
                if (!fDynamic) {
                    continue;
                }
                for (Fixture* fFixed : fixedBody->fixtures) {
                    if (!fFixed) {
                        continue;
                    }
                    trySynthesizeFixturePair(collisionSolver, existingPairs, fDynamic, fFixed, dt);
                }
            }
        }
    }
    return flooded;
}

static bool bodyHasOnlyFixedPendulumRods(Body* body) {
    if (!body) {
        return false;
    }
    bool hasDistance = false;
    for (Joint* joint : body->joints) {
        if (joint->getType() != JointType::DISTANCE) {
            continue;
        }
        if (!isPendulumRod(joint)) return false;
        hasDistance = true;
        Body* other = (joint->bodyA == body) ? joint->bodyB : joint->bodyA;
        if (!other || other->type != ObjectType::FIXED_OBJECT) {
            return false;
        }
    }
    return hasDistance;
}

#ifdef GEARBOX_MT
// A cut is legal only after the last use of every preceding endpoint, on a
// four-row boundary. Each worker then sees exactly the original SIMD groups
// and warm-start write order for all bodies it owns.
void World::planSpringWork(const std::vector<Island>& islands) {
    if (islands.size() < 2 || springJoints.size() < 128 || springJoints.size() != jointsMap.size()) return;
    std::vector<size_t> lastUse(bodiesList.size());
    for (size_t i = 0; i < springJoints.size(); ++i) {
        lastUse[springJoints[i]->bodyA->worldIndex] = i;
        lastUse[springJoints[i]->bodyB->worldIndex] = i;
    }
    const size_t grain = (springJoints.size() + threadPool->workerCount()) / (threadPool->workerCount() + 1);
    size_t begin = 0, last = 0;
    for (size_t i = 0; i < springJoints.size(); ++i) {
        last = std::max({last, lastUse[springJoints[i]->bodyA->worldIndex],
                         lastUse[springJoints[i]->bodyB->worldIndex]});
        if (last == i && (i + 1) % 4 == 0 && i + 1 - begin >= grain) {
            springWork.push_back({begin, i + 1, {}});
            begin = i + 1;
        }
    }
    if (begin < springJoints.size()) springWork.push_back({begin, springJoints.size(), {}});
    // A long indivisible chain monopolizes its worker during both preparation
    // and solving. Preserve independent velocity dispatch for these worlds.
    if (springWork.size() < 2 || std::any_of(islands.begin(), islands.end(),
            [grain](const Island& island) { return island.joints.size() > 2 * grain; })) {
        springWork.clear();
        return;
    }
    for (size_t i = 0; i < islands.size(); ++i) {
        size_t task = i % springWork.size();
        if (!islands[i].joints.empty()) {
            const size_t row = lastUse[islands[i].joints.front()->bodyA->worldIndex];
            task = std::upper_bound(springWork.begin(), springWork.end(), row,
                [](size_t j, const SpringWorkRange& r) { return j < r.end; }) - springWork.begin();
        }
        springWork[task].islands.push_back(i);
    }
}
#endif

void World::_buildAndProcessIslands(float dt, int substepIndex, bool centeredRound) {
    int bodyCount = bodiesList.size();
    std::vector<uint64_t> colorMasks;
    std::vector<bool> visited;
    std::vector<Body*> stack;

    // 1. Generate all contact constraints first, so we can follow them in DFS
    contactConstraints.clear();

    const auto sleepingImpactFlood = expandSleepingImpactChain(
        collisionSolver, fixturesList, bodiesList, bodyContactCounts, dt);

    for (auto& col : collisionSolver.collisions) {
        Fixture* fA = fixturesList[col.indexA];
        Fixture* fB = fixturesList[col.indexB];
        Body* bA = fA->body;
        Body* bB = fB->body;

        if (fA->isSensor() || fB->isSensor()) continue;
        if (bA->getInverseMass() + bB->getInverseMass() == 0) continue;

        ContactConstraint c;
        c.a = bA; c.b = bB;
        c.fA = fA; c.fB = fB;
        c.point = col.contactPoint;
        c.normal = col.normal;
        c.depth = col.penetrationDepth;
        c.gapLimit = col.gapLimit;
        
        float resA = fA->getRestitution();
        float resB = fB->getRestitution();
        c.restitution = std::max(resA, resB);
        
        float sFricA = fA->getStaticFriction();
        float sFricB = fB->getStaticFriction();
        c.staticFriction = std::sqrt(sFricA * sFricB);
        
        float kFricA = fA->getKineticFriction();
        float kFricB = fB->getKineticFriction();
        c.kineticFriction = std::sqrt(kFricA * kFricB);
        c.id = col.id;

        // Warm Starting
        std::pair<int, int> fPair = {fA->id, fB->id};
        if (fPair.first > fPair.second) std::swap(fPair.first, fPair.second);

        // A separated corner is only a velocity limit, not persistent support.
        auto it = c.gapLimit ? warmStartImpulses.end() : warmStartImpulses.find(fPair);
        if (it != warmStartImpulses.end()) {
            int bestMatchIdx = -1;
            for (int i = 0; i < it->second.count; ++i) {
                if (it->second.impulses[i].id.key == c.id.key) {
                    bestMatchIdx = i;
                    break;
                }
            }
            if (bestMatchIdx != -1) {
                const StoredImpulse& stored = it->second.impulses[bestMatchIdx];
                c.normalImpulse = stored.normalImpulse;
                if (hasFriction && c.staticFriction > 0.f) {
                    c.frictionImpulse = stored.frictionImpulse;
                }
                if (it->second.count == 2 && c.frictionImpulse != 0.f) {
                    // Both endpoints of a face resist the same slide. A large
                    // endpoint impulse during landing is a poor prediction of
                    // sustained shear. Learn increasing traction gradually and
                    // release the guess immediately when the solved load falls.
                    constexpr float tractionBlend = 0.125f;
                    const float predicted = stored.initialFrictionImpulse +
                        tractionBlend * (stored.frictionImpulse - stored.initialFrictionImpulse);
                    c.frictionImpulse = std::clamp(predicted, std::min(0.f, stored.frictionImpulse),
                                                   std::max(0.f, stored.frictionImpulse));
                }
            }
        }
        // A persistent face can carry a compressive load down either edge.
        if (it != warmStartImpulses.end() && it->second.count == 2 && !contactConstraints.empty()) {
            auto& previous = contactConstraints.back();
            if (!previous.gapLimit && previous.fA == fA && previous.fB == fB &&
                (it->second.impulses[0].normalImpulse > 0.f || it->second.impulses[1].normalImpulse > 0.f)) {
                previous.loadedFace = c.loadedFace = true;
            }
        }
        contactConstraints.push_back(c);
    }
    
    // KRB split: contact/joint bias is computed here before island DFS.
    // Coupled contact+joint island PE tax is not applied (attempt-2 overlay removed).
    // 1.5 SIMD preSolve for contacts
    int contactCount = contactConstraints.size();
    int contactVectorizedCount = (contactCount / 4) * 4;
    for (int i = 0; i < contactVectorizedCount; i += 4) {
        ContactConstraint* batch[4] = {
            &contactConstraints[i],
            &contactConstraints[i+1],
            &contactConstraints[i+2],
            &contactConstraints[i+3]
        };
        ContactConstraint::preSolveSIMD(batch, dt, hasRestitution, hasPenetrationResolution, hasFriction);
    }
    for (int i = contactVectorizedCount; i < contactCount; ++i) {
        contactConstraints[i].preSolve(dt, hasRestitution, hasPenetrationResolution, hasFriction);
    }
    
    // 2. Pre-solve all joints globally so they can modify body velocities for warm-starting
    
    // 2.1 DistanceJoints
    int djCount = distanceJoints.size();
    for (int i = 0; i < djCount; ++i) {
        distanceJoints[i]->preSolve(dt);
    }

    // 2.2 Vectorized SpringJoints
    auto prepareSprings = [&](size_t first, size_t end) {
        size_t i = first;
        for (; i + 3 < end; i += 4) SpringJoint::preSolveSIMD(&springJoints[i], dt);
        for (; i < end; ++i) springJoints[i]->preSolve(dt);
    };
    bool fuseSprings = false;
#ifdef GEARBOX_MT
    fuseSprings = awakeJointGraphValid && !springWork.empty() && contactConstraints.empty() &&
        std::all_of(bodiesList.begin(), bodiesList.end(), [](Body* b) {
            return !b->isSleeping && b->type != ObjectType::FIXED_OBJECT;
        });
#endif
    if (!fuseSprings) prepareSprings(0, springJoints.size());

    // 2.3 Other joints (Hinge, Gear, etc.)
    if (springJoints.size() + distanceJoints.size() < jointsMap.size()) {
        for (auto& pair : jointsMap) {
            Joint* j = pair.second.get();
            // Skip if already processed
            const auto type = j->getType();
            if (type == JointType::DISTANCE || type == JointType::SPRING) continue;
            j->preSolve(dt);
        }
    }
    
    // Map bodies to their contact constraints for fast DFS
    bodyToContacts.resize(bodyCount);
    for (auto& rows : bodyToContacts) rows.clear();
    for (auto& c : contactConstraints) {
        bodyToContacts[c.a->worldIndex].push_back(&c);
        bodyToContacts[c.b->worldIndex].push_back(&c);
    }
    
    // 2. DFS partitioning
    auto& islands = islandScratch;
    bool allDynamicAwake = contactConstraints.empty();
    lastChainResidual = ChainResidualStats();

    // 2.1 Pre-initialize solver data for all bodies to avoid race conditions
    // when multiple islands share a static body.
    if (!fuseSprings) {
        for (int i = 0; i < bodyCount; ++i) {
            allDynamicAwake = allDynamicAwake && !bodiesList[i]->isSleeping &&
                bodiesList[i]->type != ObjectType::FIXED_OBJECT;
            solverBodies[i] = bodiesList[i]->getSolverData();
        }
    }
    if (!distanceJoints.empty()) {
        for (int i = 0; i < bodyCount; ++i) {
            Body* b = bodiesList[i];
            if (!b || b->type == ObjectType::FIXED_OBJECT || !bodyHasPendulumRod(b)) {
                continue;
            }
            SolverData& s = solverBodies[i];
            if (s.im <= 0.0f) {
                continue;
            }
            float m = 1.0f / s.im;
            float ke = 0.5f * m * (s.v.x * s.v.x + s.v.y * s.v.y);
            float pe = m * b->world.getGravity().magnitude() * pendulumHeightAboveRest(b);
            float e = ke + pe;
            pendulumPeakMechE[i] = std::max(pendulumPeakMechE[i], e);
        }
    }

    // Only contact-chain maps consume pre-PGS velocities. Indices are dense
    // over live bodies, including shared static endpoints.
    std::vector<Vec2> prePgsAll(contactConstraints.empty() ? 0 : bodyCount);
    for (size_t i = 0; i < prePgsAll.size(); ++i) {
        prePgsAll[i] = solverBodies[i].v;
    }

    // Membership and coloring depend only on joint topology while every
    // body is awake and dynamic and the substep has no contact constraints.
    const bool reuseGraph = awakeJointGraphValid && allDynamicAwake;
    size_t activeIslands = reuseGraph ? islands.size() : 0;
    if (!reuseGraph) {
        for (Island& island : islands) island.clear();
        for (auto& pair : jointsMap) pair.second->inIsland = false;
        visited.resize(bodyCount);
    }

    for (int i = 0; !reuseGraph && i < bodyCount; ++i) {
        Body* seed = bodiesList[i];
        if (visited[i] || seed->type == ObjectType::FIXED_OBJECT || seed->isSleeping) continue;
        
        if (activeIslands == islands.size()) islands.emplace_back();
        Island& currentIsland = islands[activeIslands++];

#ifdef GEARBOX_BROWSER_BENCH
        const size_t initialSlots = currentIsland.bodies.capacity() + currentIsland.contacts.capacity() +
                                    currentIsland.joints.capacity();
#endif
        stack.push_back(seed);
        visited[i] = true;
        
        bool hasSupportLinks = false;
        while (!stack.empty()) {
            Body* b = stack.back();
            stack.pop_back();
            
            currentIsland.bodies.push_back(b);
            // Wake up body if it was sleeping (main thread safe)
            if (b->isSleeping) b->wakeUp();
            
            // Follow contacts
            for (ContactConstraint* c : bodyToContacts[b->worldIndex]) {
                // Add contact to island if not already added
                if (!c->inIsland) {
                    c->inIsland = true;
                    currentIsland.contacts.push_back(c);
                }
                
                Body* other = (c->a == b) ? c->b : c->a;
                // In a collinear stack the error left by a sweep scales as
                // mHeavy / (mHeavy + mLight). Look for a coupled direction
                // when the mass ratio exceeds the number of available sweeps.
                const float otherIM = solverBodies[other->worldIndex].im;
                if (otherIM > 0 && c->depth >= 0 && solverBodies[b->worldIndex].im > velocityIterations * otherIM) {
                    findLoadSupport(currentIsland, b, other, c, bodyToContacts[b->worldIndex]);
                }
                hasSupportLinks |= linkSupport(b, other, c, bodyToContacts[b->worldIndex], gravity);
                if (other->type != ObjectType::FIXED_OBJECT && !visited[other->worldIndex]) {
                    visited[other->worldIndex] = true;
                    stack.push_back(other);
                }
            }

            for (Body* nb : sleepingImpactFlood) {
                if (!nb || nb == b || nb->type == ObjectType::FIXED_OBJECT) {
                    continue;
                }
                if (!visited[nb->worldIndex]) {
                    visited[nb->worldIndex] = true;
                    stack.push_back(nb);
                }
            }
            
            // Follow joints
            for (Joint* j : b->joints) {
                if (!j->inIsland) {
                    j->inIsland = true;
                    currentIsland.joints.push_back(j);
                }
                
                Body* bodies[6];
                int count = 0;
                bodies[count++] = j->bodyA;
                bodies[count++] = j->bodyB;
                if (j->getType() == JointType::GEAR) {
                    auto* gear = static_cast<GearJoint*>(j);
                    bodies[count++] = gear->joint1->bodyA;
                    bodies[count++] = gear->joint1->bodyB;
                    bodies[count++] = gear->joint2->bodyA;
                    bodies[count++] = gear->joint2->bodyB;
                }
                
                for (int k = 0; k < count; ++k) {
                    Body* other = bodies[k];
                    if (other->type != ObjectType::FIXED_OBJECT && !visited[other->worldIndex]) {
                        visited[other->worldIndex] = true;
                        stack.push_back(other);
                    }
                }
            }
        }
        
        if (!currentIsland.bodies.empty()) {

#ifdef GEARBOX_BROWSER_BENCH
            const size_t slots = currentIsland.bodies.capacity() + currentIsland.contacts.capacity() +
                                 currentIsland.joints.capacity();
            benchIslandMemberSlots += slots;
            benchIslandsThatGrew += slots > initialSlots;
#endif
            if (hasSupportLinks) prepareSupportPaths(currentIsland, solverBodies, gravity);
            _colorIsland(currentIsland, colorMasks);
        }
    }
    
    islands.resize(activeIslands);
    if (activeIslands < islands.capacity() / 4) islands.shrink_to_fit();

    for (Island& island : islands) island.canSleep = false;
#ifdef GEARBOX_MT
    if (!reuseGraph) {
        springWork.clear();
        if (allDynamicAwake) planSpringWork(islands);
    }
    if (!reuseGraph && islands.size() > 1) {
        const size_t workers = threadPool->workerCount();
        bool allSmall = true;
        size_t minWork = SIZE_MAX, maxWork = 0;
        for (const Island& island : islands) {
            const size_t rows = island.contacts.size() + island.joints.size();
            const size_t work = rows + island.bodies.size();
            allSmall &= rows <= 4 && island.bodies.size() <= 4;
            minWork = std::min(minWork, work);
            maxWork = std::max(maxWork, work);
        }
        positionBatchSize = allSmall ? std::min<size_t>(16, (islands.size() + workers - 1) / workers) : 1;
        velocityBatchSize = positionBatchSize;
        // Keep skewed islands individually schedulable. Two ranges per worker
        // leave a second job available if worker scheduling is uneven.
        if (!allSmall && allDynamicAwake && maxWork <= 2 * minWork) {
            velocityBatchSize = std::min<size_t>(16, (islands.size() + 2 * workers - 1) / (2 * workers));
        }
    }
#endif
    // 3. Process the islands
    if (!islands.empty()) {
        // --- Velocity Pass ---
        if (islands.size() == 1) {
            _solveIslandVelocity(islands[0], dt, substepIndex, prePgsAll);
        } else {
#ifdef GEARBOX_MT
            if (fuseSprings) {
                auto run = [&](const SpringWorkRange& work) {
                    prepareSprings(work.begin, work.end);
                    for (size_t index : work.islands) {
                        Island& island = islands[index];
                        for (Body* b : island.bodies) solverBodies[b->worldIndex] = b->getSolverData();
                        _solveIslandVelocity(island, dt, substepIndex, prePgsAll);
                    }
                };
                try {
                    for (size_t i = 0; i + 1 < springWork.size(); ++i) {
                        threadPool->enqueueJob([&, i] { run(springWork[i]); });
                    }
                    run(springWork.back());
                } catch (...) {
                    threadPool->wait();
                    throw;
                }
                threadPool->wait();
            } else {
                dispatchIslandBatches(*threadPool, islands, velocityBatchSize, [&](Island& island) {
                    _solveIslandVelocity(island, dt, substepIndex, prePgsAll);
                });
            }
#else
            for (auto& isl : islands) {
                _solveIslandVelocity(isl, dt, substepIndex, prePgsAll);
            }
#endif
        }

        ChainResidualStats agg;
        bool canFormPack = !distanceJoints.empty();
        for (const Island& isl : islands) {
            canFormPack |= isl.contacts.size() >= 2;
            agg.pathCount += isl.chainPathCount;
            agg.eligibleContactCount += isl.chainEligibleContactCount;
            if (isl.chainMaxApproachingVn > agg.maxApproachingVn) {
                agg.maxApproachingVn = isl.chainMaxApproachingVn;
            }
            agg.visitedPathCount += isl.chainPassVisitedPathCount;
            agg.appliedPathCount += isl.chainPassAppliedPathCount;
            agg.reprojectedJointCount += isl.chainPassReprojectedJointCount;
        }
        lastChainResidual = agg;
        // Disjoint one-edge islands without rods cannot form an extended path.
        if (canFormPack) _applyWorldPendulumPackChainMap(prePgsAll);
        if (!distanceJoints.empty()) {
            std::unordered_set<Body*> contacted;
            for (ContactConstraint& c : contactConstraints) {
                if (!c.inIsland || c.depth < 0.0f) {
                    continue;
                }
                if (c.a) {
                    contacted.insert(c.a);
                }
                if (c.b) {
                    contacted.insert(c.b);
                }
            }
            int snapped = 0;
            for (Body* b : bodiesList) {
                if (!b || b->type == ObjectType::FIXED_OBJECT || contacted.count(b) != 0) {
                    continue;
                }
                if (b->worldIndex < 0 || static_cast<size_t>(b->worldIndex) >= solverBodies.size()) {
                    continue;
                }
                if (!bodyHasOnlyFixedPendulumRods(b)) {
                    continue;
                }
                snapPendulumVelocityToTangent(b, solverBodies[b->worldIndex]);
                snapped++;
            }
            lastChainResidual.reprojectedJointCount += snapped;
        }
        // Islands already published their velocities. Only the world contact
        // map and pendulum projection can subsequently change solver data.
        if (!contactConstraints.empty() || !distanceJoints.empty()) {
            for (Body* b : bodiesList) {
                if (b && b->type != ObjectType::FIXED_OBJECT &&
                    b->worldIndex >= 0 && static_cast<size_t>(b->worldIndex) < solverBodies.size()) {
                    b->setSolverData(solverBodies[b->worldIndex]);
                }
            }
        }

        for (Body* b : bodiesList) {
            if (!b || b->type == ObjectType::FIXED_OBJECT || !b->isSleeping) {
                continue;
            }
            float vx = b->getVelocityX();
            float vy = b->getVelocityY();
            float w = b->getAngularVelocity();
            if (std::abs(vx) > kChainResidualEps || std::abs(vy) > kChainResidualEps ||
                std::abs(w) > kChainResidualEps) {
                b->wakeUp();
            }
        }

        // --- Global Position Integration (SIMD) ---
        _doIntegratePositionsSIMD(dt);

        // --- Position Correction Pass ---
        // Soft springs apply their correction in velocity space. The position
        // pass still visits each island for sleep bookkeeping.
        const bool onlySoftSprings = contactConstraints.empty() && springJoints.size() == jointsMap.size() &&
            std::all_of(springJoints.begin(), springJoints.end(), [](const SpringJoint* joint) {
                return joint->frequencyHz > 0.0f;
            });
        if (onlySoftSprings) {
            // Every position row in this class is empty. Sleeping is still
            // evaluated after integration for every island.
            for (auto& island : islands) checkIslandSleep(island, substepIndex);
        } else
#ifdef GEARBOX_MT
        if (islands.size() > 1) {
            dispatchIslandBatches(*threadPool, islands, positionBatchSize, [&](Island& island) {
                _solveIslandPosition(island, dt, substepIndex);
            });
        } else
#endif
        {
            for (auto& island : islands) _solveIslandPosition(island, dt, substepIndex);
        }

        // 4. Main-thread processing for sleeping (thread-safety for BVH)
        if (substepIndex == velocitySubSteps - 1) {
            for (auto& isl : islands) {
                if (isl.canSleep) {
                    for (Body* b : isl.bodies) b->sleep();
                }
            }
        }
    }
    
    awakeJointGraphValid = allDynamicAwake;

    // 4. Update warm start storage on every substep
    warmStartImpulses.clear();
    // A collision start is emitted once per public step, even for a transient pair.
    if (substepIndex == 0) {
        resolvedImpulses.clear();
    }
    
    for (auto& c : contactConstraints) {
        std::pair<int, int> pair = {c.fA->id, c.fB->id};
        if (pair.first > pair.second) std::swap(pair.first, pair.second);
        
        // The accumulated row already includes warm starting. Skip inactive cache rows.
        if (c.inIsland) {
            resolvedImpulses[pair] += c.normalImpulse;
        }
        
        if (c.gapLimit) continue;
        auto& data = warmStartImpulses[pair];
        if (data.count < 2) {
            data.impulses[data.count++] = {c.id, c.cachedFrictionImpulse, c.normalImpulse, c.frictionImpulse};
        }
    }
    
    // 5. Re-synchronize AABBs after position correction using SIMD
    if (positionIterations > 0) {
        _syncFixturesSIMD(dt, centeredRound);
    }
}
