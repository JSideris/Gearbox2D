#include "world.h"
#include "body.h"
#include "hinge-joint.h"
#include "distance-joint.h"
#include "spring-joint.h"
#include "gear-joint.h"
#include <algorithm>
#include <limits>
#include <vector>

#include "island-internal.h"

// PGS along Jload + Jsupport. Use the sum of the two velocity targets.
// Limit this acceleration of convergence to energy-removing impulses;
// the ordinary rows supply any restitution launch.
static void transferContactLoad(const ContactLoadPair& pair, std::vector<SolverData>& bodies) {
    SolverData& middle = bodies[pair.middleIndex];
    SolverData& heavy = bodies[pair.loadIndex];
    const float speed = pair.middleLinear.dot(middle.v) + pair.middleAngular * middle.w
                      + pair.loadLinear.dot(heavy.v) + pair.loadAngular * heavy.w;
    const float target = -pair.load->bias - pair.support->bias;
    const float passiveTarget = std::clamp(target, std::min(0.f, speed), std::max(0.f, speed));
    const float lowerBound = -std::min(pair.load->normalImpulse, pair.support->normalImpulse);
    const float impulse = std::max((passiveTarget - speed) * pair.effectiveMass, lowerBound);
    middle.v += pair.middleLinear * (middle.im * impulse);
    middle.w += pair.middleAngular * (middle.iI * impulse);
    heavy.v += pair.loadLinear * (heavy.im * impulse);
    heavy.w += pair.loadAngular * (heavy.iI * impulse);
    pair.load->normalImpulse += impulse;
    pair.support->normalImpulse += impulse;
}

// A weighted sum of unilateral normals is another feasible PGS direction.
// Weight increases by each body's mass toward the fixed support. For aligned
// rows the linear impulse is proportional to each body's mass. Rotation and
// oblique normals enter the effective mass through the full Jacobian.
static void transferSupportLoad(const Island& island, std::vector<SolverData>& bodies) {
    for (const SupportPath& path : island.supportPaths) {
        float speed = 0.f;
        float lowerBound = -std::numeric_limits<float>::infinity();
        for (size_t i = path.begin; i < path.end; ++i) {
            const SupportRow& row = island.supportRows[i];
            const SolverData& body = bodies[row.bodyIndex];
            speed += row.axis.dot(body.v) + row.moment * body.w;
            // Withdrawing normal load must leave enough support for the
            // tangent impulse already applied at this point.
            const auto& contact = *row.contact;
            const float shearSupport = contact.staticFriction > 0.f
                ? std::min(contact.normalImpulse, std::abs(contact.frictionImpulse) / contact.staticFriction)
                : 0.f;
            lowerBound = std::max(lowerBound, (shearSupport - contact.normalImpulse) / row.weight);
        }
        const float impulse = std::max(lowerBound, -speed * path.effectiveMass);
        for (size_t i = path.begin; i < path.end; ++i) {
            const SupportRow& row = island.supportRows[i];
            SolverData& body = bodies[row.bodyIndex];
            body.v += row.axis * (body.im * impulse);
            body.w += row.moment * (body.iI * impulse);
            row.contact->normalImpulse += row.weight * impulse;
        }
    }
}

void World::_colorIsland(Island& island, std::vector<uint64_t>& bodyBatchMasks) {
    for (auto& batch : island.contactBatches) batch.clear();
    if (island.contacts.empty()) island.contactBatches.clear();
    island.jointBatches.clear();

    if (island.contacts.empty() && island.joints.empty()) {
        return;
    }

    // 1. Color Contacts
    if (!island.contacts.empty()) {
        bodyBatchMasks.resize(bodiesList.size());
        for (ContactConstraint* c : island.contacts) {
            uint64_t mask = 0;
            if (c->a->type != ObjectType::FIXED_OBJECT) mask |= bodyBatchMasks[c->a->worldIndex];
            if (c->b->type != ObjectType::FIXED_OBJECT) mask |= bodyBatchMasks[c->b->worldIndex];

            int batchIdx = 0;
            while ((mask >> batchIdx) & 1) {
                batchIdx++;
                if (batchIdx >= 64) break;
            }
            if (batchIdx >= 64) batchIdx = 63;

            if (batchIdx >= (int)island.contactBatches.size()) {
                island.contactBatches.resize(batchIdx + 1);
            }
            island.contactBatches[batchIdx].push_back(c);

            if (c->a->type != ObjectType::FIXED_OBJECT) bodyBatchMasks[c->a->worldIndex] |= (1ULL << batchIdx);
            if (c->b->type != ObjectType::FIXED_OBJECT) bodyBatchMasks[c->b->worldIndex] |= (1ULL << batchIdx);
        }
    }

    while (!island.contactBatches.empty() && island.contactBatches.back().empty()) {
        island.contactBatches.pop_back();
    }

    // A single joint has no other joint row to conflict with, even in a contact island.
    if (island.joints.size() == 1) {
        island.jointBatches.resize(1);
        island.jointBatches.front().push_back(island.joints.front());
        return;
    }

    // 2. Color Joints
    if (!island.joints.empty()) {
        // Dynamic bodies belong to one island. Only previous contact colors
        // in this island can conflict with the independent joint coloring.
#ifdef GEARBOX_BROWSER_BENCH
        benchJointColorMaskEntries += bodiesList.size() - bodyBatchMasks.size();
#endif
        bodyBatchMasks.resize(bodiesList.size());
        if (!island.contacts.empty()) {
            for (Body* body : island.bodies) bodyBatchMasks[body->worldIndex] = 0;
        }
        for (Joint* j : island.joints) {
            uint64_t mask = 0;
            
            Body* bodies[6];
            int bodyCount = 0;
            bodies[bodyCount++] = j->bodyA;
            bodies[bodyCount++] = j->bodyB;
            
            if (j->getType() == JointType::GEAR) {
                auto* gear = static_cast<GearJoint*>(j);
                bodies[bodyCount++] = gear->joint1->bodyA;
                bodies[bodyCount++] = gear->joint1->bodyB;
                bodies[bodyCount++] = gear->joint2->bodyA;
                bodies[bodyCount++] = gear->joint2->bodyB;
            }

            for (int i = 0; i < bodyCount; ++i) {
                if (bodies[i]->type != ObjectType::FIXED_OBJECT) {
                    mask |= bodyBatchMasks[bodies[i]->worldIndex];
                }
            }

            int batchIdx = 0;
            while ((mask >> batchIdx) & 1) {
                batchIdx++;
                if (batchIdx >= 64) break;
            }
            if (batchIdx >= 64) batchIdx = 63;

            if (batchIdx >= (int)island.jointBatches.size()) {
                island.jointBatches.resize(batchIdx + 1);
            }
            island.jointBatches[batchIdx].push_back(j);

            for (int i = 0; i < bodyCount; ++i) {
                if (bodies[i]->type != ObjectType::FIXED_OBJECT) {
                    bodyBatchMasks[bodies[i]->worldIndex] |= (1ULL << batchIdx);
                }
            }
        }
    }
}

std::vector<Vec2> capturePrePgsVelocities(const Island& island, const std::vector<SolverData>& solverBodies,
                                          std::vector<Vec2>& prePgsAll) {
    // Only contact-chain restitution reads the island-local snapshot.
    if (prePgsAll.empty()) return {};
    std::vector<Vec2> prePgsV(island.contacts.empty() ? 0 : prePgsAll.size());
    for (Body* b : island.bodies) {
        if (!prePgsV.empty()) {
            prePgsV[b->worldIndex] = solverBodies[b->worldIndex].v;
        }
        if (b->worldIndex >= 0 && static_cast<size_t>(b->worldIndex) < prePgsAll.size()) {
            prePgsAll[b->worldIndex] = solverBodies[b->worldIndex].v;
        }
    }
    return prePgsV;
}

void World::_solveIslandVelocity(Island& island, float dt, int substepIndex, std::vector<Vec2>& prePgsAll) {
    // 1. Sort constraints for deterministic solving
    std::sort(island.contacts.begin(), island.contacts.end(), [](ContactConstraint* a, ContactConstraint* b) {
        return a->id.key < b->id.key;
    });
    std::sort(island.joints.begin(), island.joints.end(), [](Joint* a, Joint* b) {
        return a->id < b->id;
    });

    auto getSolverBody = [&](Body* b) -> SolverData& {
        return solverBodies[b->worldIndex];
    };

    // 2. Process the island
    // NOTE: Bodies were already woken up in _buildAndProcessIslands
    
    // Set up context
    for (ContactConstraint* c : island.contacts) {
        c->context.a = &getSolverBody(c->a);
        c->context.b = &getSolverBody(c->b);
    }

    // Joint-only wake frames can spin solver state before floor contacts join.
    // Clear it at island entry; PGS and mouse/spring still run this step.
    const float wakeWindow = 25.0f * dt + 1e-12f;
    for (Body* b : island.bodies) {
        if (!b || b->type == ObjectType::FIXED_OBJECT) {
            continue;
        }
        if (b->sleptOnWorldContact && b->timeSinceWake < wakeWindow) {
            SolverData& s = solverBodies[b->worldIndex];
            s.v = Vec2(0.0f, 0.0f);
            s.w = 0.0f;
        }
    }

    const auto prePgsV = capturePrePgsVelocities(island, solverBodies, prePgsAll);

    // Apply warm starting impulses. Sleep zeros v; applying leftover
    // rest impulses (normal or friction) dumps them as KE. Keep the
    // accumulator consistent with the impulse actually applied this step.
    for (ContactConstraint* c : island.contacts) {
        SolverData& sA = *static_cast<SolverData*>(c->context.a);
        SolverData& sB = *static_cast<SolverData*>(c->context.b);

        bool skipWarmApply = false;
        if (c->a && c->b) {
            const float age = std::min(c->a->timeSinceWake, c->b->timeSinceWake);
            const float window = 25.0f * dt + 1e-12f;
            skipWarmApply = age < window && (c->a->sleptOnSupport || c->b->sleptOnSupport);
        }
        if (skipWarmApply) {
            c->normalImpulse = c->frictionImpulse = c->frictionNormalBase = 0.0f;
            continue;
        }

        // A persistent feature can become frictionless (e.g. a speculative
        // contact). Discard stale shear before either solver path applies it.
        if (c->staticFriction <= 0.0f) c->frictionImpulse = 0.0f;
        c->cachedFrictionImpulse = c->frictionImpulse;
        if (c->normalImpulse != 0 || c->frictionImpulse != 0) {
            Vec2 impulse = c->normal * c->normalImpulse + c->tangent * c->frictionImpulse;
            if (sA.im > 0) {
                sA.v.x -= impulse.x * sA.im;
                sA.v.y -= impulse.y * sA.im;
                sA.w -= c->rA.cross(impulse) * sA.iI;
            }
            if (sB.im > 0) {
                sB.v.x += impulse.x * sB.im;
                sB.v.y += impulse.y * sB.im;
                sB.w += c->rB.cross(impulse) * sB.iI;
            }
        }
    }
    
    // Prepare joints
    const bool overlapping = islandHasOverlappingContact(island);
    for (Joint* j : island.joints) {
        j->context.a = &getSolverBody(j->bodyA);
        j->context.b = &getSolverBody(j->bodyB);
        if (j->getType() == JointType::GEAR) {
            auto* gear = static_cast<GearJoint*>(j);
            gear->context.a = &getSolverBody(gear->joint1->bodyA);
            gear->context.b = &getSolverBody(gear->joint1->bodyB);
            gear->context.c = &getSolverBody(gear->joint2->bodyA);
            gear->context.d = &getSolverBody(gear->joint2->bodyB);
        }
    }

    // Velocity Iterations
    auto solveIslandContacts = [&]() {
        transferSupportLoad(island, solverBodies);
        for (const ContactLoadPair& pair : island.loadPairs) {
            transferContactLoad(pair, solverBodies);
        }
        for (const auto& batch : island.contactBatches) {
            size_t i = 0;
            for (; i + 3 < batch.size(); i += 4) {
                ContactConstraint* b[4] = {batch[i], batch[i + 1], batch[i + 2], batch[i + 3]};
                ContactConstraint::solveFastSIMD(b);
            }
            for (; i < batch.size(); ++i) {
                batch[i]->solveFast();
            }
        }
    };

    const bool onlySprings = !island.joints.empty() && springJoints.size() == jointsMap.size();
    const bool solvedColors = onlySprings && island.contacts.empty() && island.jointBatches.size() == 2 &&
        SpringJoint::trySolveAlternatingColors(island.jointBatches, velocityIterations);
    // Geometry and softness stay fixed between preSolve and position integration.
    // Pack homogeneous four-row groups once per island solve. Impulses and
    // body velocities remain live, including between contact and spring sweeps.
    constexpr size_t inlineGroupCount = 8;
    SpringJoint::BatchCoefficients local[inlineGroupCount];
    std::vector<SpringJoint::BatchCoefficients> overflow;
    auto* coefficients = local;
    if (!solvedColors && onlySprings && island.joints.size() >= 4) {
        const auto capacity = island.joints.size() / 4;
        if (capacity > inlineGroupCount) {
            overflow.resize(capacity);
            coefficients = overflow.data();
        }
        size_t group = 0;
        for (const auto& batch : island.jointBatches) {
            for (size_t i = 0; i + 3 < batch.size(); i += 4) {
                SpringJoint* rows[4];
                for (int lane = 0; lane < 4; ++lane) rows[lane] = static_cast<SpringJoint*>(batch[i + lane]);
                coefficients[group++] = SpringJoint::packCoefficients(rows);
            }
        }
    }

    // Springs already ran before contacts; run them again so contacts-last PGS
    // does not fully cancel mouse joints or spring-pairs in overlapping islands.
    auto solveIslandSprings = [&]() {
        size_t group = 0;
        for (const auto& batch : island.jointBatches) {
            for (size_t i = 0; i < batch.size(); ) {
                if (i + 3 < batch.size()) {
                    Joint* j0 = batch[i];
                    Joint* j1 = batch[i + 1];
                    Joint* j2 = batch[i + 2];
                    Joint* j3 = batch[i + 3];
                    if (onlySprings || (j0->getType() == JointType::SPRING &&
                        j1->getType() == JointType::SPRING &&
                        j2->getType() == JointType::SPRING &&
                        j3->getType() == JointType::SPRING)) {
                        SpringJoint* sjs[4] = {
                            static_cast<SpringJoint*>(j0),
                            static_cast<SpringJoint*>(j1),
                            static_cast<SpringJoint*>(j2),
                            static_cast<SpringJoint*>(j3)
                        };
                        if (onlySprings) SpringJoint::solveFastSIMD(sjs, coefficients[group++]);
                        else SpringJoint::solveFastSIMD(sjs);
                        i += 4;
                        continue;
                    }
                }
                Joint* joint = batch[i];
                if (onlySprings || joint->getType() == JointType::SPRING) {
                    joint->solveFast();
                }
                i++;
            }
        }
    };

    bool islandHasSpringJoint = onlySprings;
    bool islandHasHingeOrGear = false;
    bool islandHasDistanceJoint = false;
    if (!onlySprings) {
        for (Joint* j : island.joints) {
            if (j && j->getType() == JointType::SPRING) {
                islandHasSpringJoint = true;
                break;
            }
        }

        for (Joint* j : island.joints) {
            if (j && (j->getType() == JointType::HINGE || j->getType() == JointType::GEAR)) {
                islandHasHingeOrGear = true;
                break;
            }
        }

        for (Joint* j : island.joints) {
            if (j && j->getType() == JointType::DISTANCE) {
                islandHasDistanceJoint = true;
                break;
            }
        }

    }

    for (int iter = 0; !solvedColors && iter < velocityIterations; ++iter) {
        const bool iterOverlapping = islandHasOverlappingContact(island);
        const bool contactFreeMechanical =
            !overlapping && island.contacts.empty();
        // A second pin relies on the first for translation, even when all
        // contacts are speculative. Always give hinges their velocity turn.
        const bool runGearFast =
            islandHasHingeOrGear &&
            (islandHasSpringJoint || contactFreeMechanical);
        const bool enterJointLoop =
            iterOverlapping || islandHasSpringJoint ||
            (islandHasHingeOrGear && !overlapping) ||
            islandHasDistanceJoint;
        if (onlySprings) solveIslandSprings();
        if (enterJointLoop && !onlySprings) {
        for (int springPass = 0; springPass < 2; ++springPass) {
        for (const auto& batch : island.jointBatches) {
            for (size_t i = 0; i < batch.size(); ) {
                if (i + 3 < batch.size()) {
                    Joint* j0 = batch[i];
                    Joint* j1 = batch[i+1];
                    Joint* j2 = batch[i+2];
                    Joint* j3 = batch[i+3];

                    if (springPass == 0 && j0->getType() == JointType::SPRING &&
                        j1->getType() == JointType::SPRING &&
                        j2->getType() == JointType::SPRING &&
                        j3->getType() == JointType::SPRING) {
                        i += 4;
                        continue;
                    }
                    if (springPass == 1 && (j0->getType() != JointType::SPRING ||
                        j1->getType() != JointType::SPRING ||
                        j2->getType() != JointType::SPRING ||
                        j3->getType() != JointType::SPRING)) {
                        i += 4;
                        continue;
                    }

                    if (j0->getType() == JointType::DISTANCE &&
                        j1->getType() == JointType::DISTANCE &&
                        j2->getType() == JointType::DISTANCE &&
                        j3->getType() == JointType::DISTANCE) {
                        DistanceJoint* djs[4] = {
                            static_cast<DistanceJoint*>(j0),
                            static_cast<DistanceJoint*>(j1),
                            static_cast<DistanceJoint*>(j2),
                            static_cast<DistanceJoint*>(j3)
                        };
                        DistanceJoint::solveFastSIMD(djs);
                        i += 4;
                        continue;
                    }

                    if (j0->getType() == JointType::SPRING &&
                        j1->getType() == JointType::SPRING &&
                        j2->getType() == JointType::SPRING &&
                        j3->getType() == JointType::SPRING) {
                        SpringJoint* sjs[4] = {
                            static_cast<SpringJoint*>(j0),
                            static_cast<SpringJoint*>(j1),
                            static_cast<SpringJoint*>(j2),
                            static_cast<SpringJoint*>(j3)
                        };
                        SpringJoint::solveFastSIMD(sjs);
                        i += 4;
                        continue;
                    }

                    if (j0->getType() == JointType::HINGE &&
                        j1->getType() == JointType::HINGE &&
                        j2->getType() == JointType::HINGE &&
                        j3->getType() == JointType::HINGE) {
                        HingeJoint* hjs[4] = {
                            static_cast<HingeJoint*>(j0),
                            static_cast<HingeJoint*>(j1),
                            static_cast<HingeJoint*>(j2),
                            static_cast<HingeJoint*>(j3)
                        };
                        HingeJoint::solveFastSIMD(hjs);
                        i += 4;
                        continue;
                    }

                    if (j0->getType() == JointType::GEAR &&
                        j1->getType() == JointType::GEAR &&
                        j2->getType() == JointType::GEAR &&
                        j3->getType() == JointType::GEAR) {
                        if (runGearFast) {
                            GearJoint* gjs[4] = {
                                static_cast<GearJoint*>(j0),
                                static_cast<GearJoint*>(j1),
                                static_cast<GearJoint*>(j2),
                                static_cast<GearJoint*>(j3)
                            };
                            GearJoint::solveFastSIMD(gjs);
                        }
                        i += 4;
                        continue;
                    }
                }
                Joint* joint = batch[i];
                if ((springPass == 0 && joint->getType() == JointType::SPRING) ||
                    (springPass == 1 && joint->getType() != JointType::SPRING)) {
                    i++;
                    continue;
                }
                if (!runGearFast && joint->getType() == JointType::GEAR) {
                    i++;
                    continue;
                }
                joint->solveFast();
                i++;
            }
        }
        }
        }
        if (iterOverlapping || islandHasSpringJoint) {
            solveIslandContacts();
            solveIslandSprings();
        }
        if (!iterOverlapping) {
            solveIslandContacts();
            solveIslandSprings();
        }
    }

    _characterizeIslandChainResidual(island);
    _applyIslandChainRestitution(island, prePgsV);
    _reprojectIslandJointsAfterChainMap(island);

    // Sync velocities back
    for (Body* b : island.bodies) {
        if (b->type != ObjectType::FIXED_OBJECT) {
            b->setSolverData(solverBodies[b->worldIndex]);
        }
    }
}

void World::_solveIslandPosition(Island& island, float dt, int substepIndex) {
    const int jointPositionIters = islandHasOverlappingContact(island) ? positionIterations : 1;
    bool islandHasSpringJoint = false;
    for (Joint* j : island.joints) {
        if (j && j->getType() == JointType::SPRING) {
            islandHasSpringJoint = true;
            break;
        }
    }
    for (int p = 0; p < positionIterations; ++p) {
        for (const auto& batch : island.contactBatches) {
            for (ContactConstraint* c : batch) c->solvePosition();
        }
        if (p >= jointPositionIters) {
            continue;
        }
        if (islandHasOverlappingContact(island) && islandHasSpringJoint) {
            for (const auto& batch : island.jointBatches) {
                for (Joint* j : batch) {
                    if (!j || j->getType() == JointType::SPRING) {
                        continue;
                    }
                    j->solvePosition();
                }
            }
            for (const auto& batch : island.jointBatches) {
                for (Joint* j : batch) {
                    if (j && j->getType() == JointType::SPRING) {
                        j->solvePosition();
                    }
                }
            }
            for (const auto& batch : island.contactBatches) {
                for (ContactConstraint* c : batch) {
                    c->solvePosition();
                }
            }
        } else {
            for (const auto& batch : island.jointBatches) {
                for (Joint* j : batch) {
                    if (!j) {
                        continue;
                    }
                    if (j->getType() == JointType::GEAR && !islandHasSpringJoint &&
                        islandHasOverlappingContact(island)) {
                        continue;
                    }
                    j->solvePosition();
                }
            }
        }
    }

    checkIslandSleep(island, substepIndex);
}

void World::checkIslandSleep(Island& island, int substepIndex) {
    if (substepIndex == velocitySubSteps - 1) {
        const float maxTravel = timeStep * SLEEP_VELOCITY_THRESHOLD;
        const float maxTurn = timeStep * SLEEP_ANGULAR_VELOCITY_THRESHOLD;
        for (Body* b : island.bodies) {
            if (b->getSleepTimer() < b->sleepTimeRequired) return;
            // Position correction moves bodies after velocity integration. Use
            // the complete frame, including all substeps, for the final decision.
            const int i = b->worldIndex;
            const float dx = b->getX() - liveBodyFloatData[GET_BODY_FDATA_INDEX(i, BODY_FDATA_PREV_X)];
            const float dy = b->getY() - liveBodyFloatData[GET_BODY_FDATA_INDEX(i, BODY_FDATA_PREV_Y)];
            const float dr = b->getRotation() - liveBodyFloatData[GET_BODY_FDATA_INDEX(i, BODY_FDATA_PREV_R)];
            if (dx * dx + dy * dy > maxTravel * maxTravel || std::abs(dr) > maxTurn) return;
        }
        island.canSleep = true;
    }
}
