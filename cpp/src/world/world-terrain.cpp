#include "world.h"
#include "fixture.h"
#include "body.h"
#include "nav.h"
#include <algorithm>

int World::editTerrainFixture(int bodyId, int id, emscripten_val options) {
    Body* owner = getBody(bodyId);
    if (!owner || owner->type != ObjectType::FIXED_OBJECT) return -1;
    auto found = fixturesMap.find(id);
    Fixture* old = found == fixturesMap.end() ? nullptr : found->second;
    if (old && old->body != owner) return -1;
    auto wakeNear = [&](Aabb box) {
        box.expandBy(speculativeMargin);
        bvh.query(box, queryCandidates);
        for (auto* leaf : queryCandidates) {
            Body* body = static_cast<Fixture*>(leaf->data)->body;
            if (body->type == ObjectType::DYNAMIC_OBJECT && body->isSleeping) body->wakeUp();
        }
    };
    if (!old) {
        if (options.isUndefined() || fixturesList.size() >= MAX_FIXTURES) return -1;
        int slot = createFixture(bodyId, id, options, false);
        wakeNear(fixturesList[slot]->aabb);
        return slot;
    }
    if (navSys) navSys->onFixtureRemoved(old);
    wakeNear(old->aabb);
    bvh.remove(old->bvhNode);
    old->bvhNode = nullptr;
    auto matches = [&](auto pair) { return pair.first == id || pair.second == id; };
    auto forget = [&](auto& cache) {
        for (auto i = cache.begin(); i != cache.end();) {
            if (matches(i->first)) i = cache.erase(i); else ++i;
        }
    };
    forget(resolvedImpulses);
    forget(warmStartImpulses);
    int slot = old->worldIndex;
    if (!options.isUndefined()) {
        old->setPolygonGeometry(options);
        old->updateAabb(1);
        old->bvhNode = bvh.insert(old->aabb, old, old->getCollisionProperties());
        if (navSys) navSys->onFixtureCreated(old);
        wakeNear(old->aabb);
        return slot;
    }
    for (auto i = prevPairs.begin(); i != prevPairs.end();) {
        if (!matches(*i)) { ++i; continue; }
        Fixture* other = fixturesMap.at(i->first == id ? i->second : i->first);
        auto count = bodyContactCounts.find(std::minmax(bodyId, other->body->id));
        if (count != bodyContactCounts.end() && --count->second == 0) {
            owner->removeContact(other->body);
            other->body->removeContact(owner);
            bodyContactCounts.erase(count);
        }
        i = prevPairs.erase(i);
    }
    for (auto i = currentPairs.begin(); i != currentPairs.end();) {
        if (matches(*i)) i = currentPairs.erase(i); else ++i;
    }
    auto i = std::find(owner->fixtures.begin(), owner->fixtures.end(), old);
    *i = owner->fixtures.back();
    owner->fixtures.pop_back();
    liveBodyIntData[GET_BODY_IDATA_INDEX(owner->worldIndex, BODY_IDATA_FIXTURE_COUNT)] = owner->fixtures.size();
    releaseFixtureSlot(old);
    return slot;
}
