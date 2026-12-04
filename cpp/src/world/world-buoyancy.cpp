#include "world.h"
#include "body.h"
#include "fixture.h"
#include <cmath>

namespace {
bool useFixture(Body& body, BuoyantBody& entry) {
    entry.fixture = nullptr;
    entry.hull = {};
    for (Fixture* fixture : body.fixtures) {
        if (fixture->isSensor() || fixture->shape == ObjectShape::POINT)
            continue;
        if (entry.fixture) {
            entry.fixture = nullptr;
            return false;
        }
        entry.fixture = fixture;
    }
    Fixture* f = entry.fixture;
    if (!f)
        return true;
    if (f->shape == ObjectShape::POLYGON) {
        auto& data = body.world.liveFixtureFloatData;
        int count = int(data[GET_FIXTURE_FDATA_INDEX(f->worldIndex, FIXTURE_FDATA_VERTEX_COUNT)]);
        std::vector<Vec2> points;
        for (int i = 0; i < count; ++i) {
            int field = FIXTURE_FDATA_VERTEX_START + 2 * i;
            points.emplace_back(data[GET_FIXTURE_FDATA_INDEX(f->worldIndex, field)],
                                data[GET_FIXTURE_FDATA_INDEX(f->worldIndex, field + 1)]);
        }
        return entry.hull.polygon(std::move(points));
    }
    entry.hull.primitive(f->shape, f->getWidth(), f->getHeight());
    return true;
}
void wake(Body& body) {
    body.sleptOnWorldContact = false;
    body.forceWakeUp();
}
} // namespace

bool World::setWater(float x, float y, float density, bool drag, float vx, float vy) {
    if (!std::isfinite(vx) || !std::isfinite(vy) || !std::isfinite(x) || !std::isfinite(y) ||
        !std::isfinite(density) || density < 0)
        return false;
    if (!density) {
        clearWater();
        return true;
    }
    waterPoint = {x, y};
    waterDensity = density;
    waterDrag = drag;
    waterVelocity = {vx, vy};
    hasActiveBuoyancy = !buoyantBodies.empty();
    return true;
}

void World::clearWater() {
    for (auto& [body, e] : buoyantBodies) {
        if (e.previousForce.x || e.previousForce.y)
            wake(*body);
        e.sample = {};
        e.previousForce = {};
        e.previousTorque = 0;
    }
    waterDensity = 0;
    waterDrag = false;
    hasActiveBuoyancy = false;
}

bool World::setBuoyancy(int id, float depth, const std::vector<Vec2>& hull) {
    Body* body = getBody(id);
    if (!body || body->type != ObjectType::DYNAMIC_OBJECT || !std::isfinite(depth) || depth <= 0)
        return false;
    BuoyantBody e;
    e.depth = depth;
    e.explicitHull = !hull.empty();
    if (e.explicitHull ? !e.hull.polygon(hull) : !useFixture(*body, e))
        return false;
    buoyantBodies[body] = std::move(e);
    hasActiveBuoyancy = waterDensity > 0;
    wake(*body);
    return true;
}

void World::refreshBuoyancy(int id) {
    if (buoyantBodies.empty())
        return;
    Body* body = getBody(id);
    auto it = buoyantBodies.find(body);
    if (it != buoyantBodies.end() && !it->second.explicitHull) {
        useFixture(*body, it->second);
        wake(*body);
    }
}

void World::clearBuoyancy(int id) {
    Body* body = getBody(id);
    if (buoyantBodies.erase(body))
        wake(*body);
    hasActiveBuoyancy = waterDensity > 0 && !buoyantBodies.empty();
}

bool World::buoyancyBalancesWeight(const Body& body) const {
    auto it = buoyantBodies.find(getBody(body.id));
    if (it == buoyantBodies.end())
        return false;
    auto& e = it->second;
    double weightMass = double(body.getMass()) * body.getGravityScale();
    double displaced = e.sample.volume * waterDensity;
    return displaced > 0 && std::abs(displaced - weightMass) <= 1e-6 * displaced && e.previousTorque == 0;
}

Submersion World::getSubmersion(int id) const {
    auto it = buoyantBodies.find(getBody(id));
    return it == buoyantBodies.end() ? Submersion{} : it->second.sample;
}

void World::applyBuoyancy(float dt) {
    double g = std::hypot(double(gravity.x), double(gravity.y));
    double nx = g ? gravity.x / g : 0, ny = g ? gravity.y / g : 0;
    for (auto& [body, e] : buoyantBodies) {
        Fixture* f = e.fixture;
        Vec2 offset = f ? Vec2(f->getLocalX(), f->getLocalY()).rotate(body->getRotation()) : Vec2{};
        double angle = e.hull.shape == ObjectShape::AABB ? 0 : body->getRotation() + (f ? f->getLocalR() : 0);
        double c = std::cos(angle), s = std::sin(angle);
        double level = nx * (double(waterPoint.x) - body->getX() - offset.x) +
                       ny * (double(waterPoint.y) - body->getY() - offset.y);
        e.sample = g ? e.hull.clip(nx * c + ny * s, ny * c - nx * s, level) : Submersion{};
        e.sample.volume = e.sample.area * e.depth;
        Vec2 lever = offset + Vec2(float(c * e.sample.center.x - s * e.sample.center.y),
                                   float(s * e.sample.center.x + c * e.sample.center.y));
        if (e.sample.area)
            e.sample.center = body->getPosition() + lever;
        Vec2 force = gravity * float(-waterDensity * e.sample.volume);
        float torque = lever.cross(force);
        if (body->isSleeping &&
            (force.x != e.previousForce.x || force.y != e.previousForce.y || torque != e.previousTorque))
            wake(*body);
        e.previousForce = force;
        e.previousTorque = torque;
        if (body->isSleeping || !e.sample.area)
            continue;
        int i = body->worldIndex;
        liveBodyFloatData[GET_BODY_FDATA_INDEX(i, BODY_FDATA_NFX)] += force.x;
        liveBodyFloatData[GET_BODY_FDATA_INDEX(i, BODY_FDATA_NFY)] += force.y;
        body->setAngularVelocityInternal(body->getAngularVelocity() +
                                         torque * dt * body->getInverseInertia());
    }
}
