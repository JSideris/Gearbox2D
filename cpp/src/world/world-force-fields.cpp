#include "world.h"
#include "body.h"
#include "fixture.h"

bool ForceFieldDef::affects(const Body& body, Vec2 position) const {
    if (circle) {
        const double dx = double(position.x) - x, dy = double(position.y) - y;
        if (dx * dx + dy * dy > double(endX) * endX) return false;
    } else if (position.x < x || position.x > endX || position.y < y || position.y > endY) {
        return false;
    }
    return !filtered || std::any_of(body.fixtures.begin(), body.fixtures.end(),
        [&](const Fixture* f) { return (f->getCategoryBits() & mask) != 0; });
}

unsigned World::createForceField(ForceFieldDef def) {
    if (!forceFields) {
        forceFields = std::make_unique<ForceFieldState>();
        forceFields->previousLoads.resize(bodiesList.size());
    }
    unsigned id = nextForceFieldId++;
    forceFields->fields.push_back({id, def});
    return id;
}

bool World::updateForceField(unsigned id, ForceFieldDef def) {
    if (!forceFields) return false;
    for (auto& field : forceFields->fields) {
        if (field.id == id) {
            field.def = def;
            return true;
        }
    }
    return false;
}

void World::removeForceField(unsigned id) {
    if (!forceFields) return;
    auto& fields = forceFields->fields;
    fields.erase(std::remove_if(fields.begin(), fields.end(),
        [&](const auto& field) { return field.id == id; }), fields.end());
    // Keep previousLoads until the next sample so losing the last load can wake a body.
}

void ForceFieldState::sample(Body& body) {
    if (body.type != ObjectType::DYNAMIC_OBJECT) return;
    Vec2 load;
    if (body.getInverseMass() > 0) {
        const Vec2 position = body.getPosition();
        for (const auto& field : fields) {
            if (field.def.affects(body, position)) load += Vec2(field.def.fx, field.def.fy);
        }
    }
    Vec2& previous = previousLoads[body.worldIndex];
    if (previous.x != load.x || previous.y != load.y) {
        // The old support load no longer describes equilibrium. Keeping this
        // flag would discard the newly integrated velocity on island entry.
        body.sleptOnWorldContact = false;
        body.forceWakeUp();
        previous = load;
    }
    // The integrator consumes and clears pending force once per substep.
    auto& data = body.world.liveBodyFloatData;
    data[GET_BODY_FDATA_INDEX(body.worldIndex, BODY_FDATA_NFX)] += load.x;
    data[GET_BODY_FDATA_INDEX(body.worldIndex, BODY_FDATA_NFY)] += load.y;
}
