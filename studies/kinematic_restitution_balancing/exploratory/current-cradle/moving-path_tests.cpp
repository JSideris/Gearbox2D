// Minimal group control independent of gravity, rods and cached release height.
#include "body.h"
#include "world.h"
#include <gtest/gtest.h>
#include <cmath>

TEST(ElasticPathAudit, MovingRecipientKeepsGroupMomentumAndEnergy) {
    World world;
    world.setGravity(0, 0);
    const float incoming[] = {4.f, 0.f, -1.f};
    for (int i = 0; i < 3; ++i) {
        emscripten_val opts;
        opts["type"] = int(ObjectType::DYNAMIC_OBJECT);
        opts["shape"] = int(ObjectShape::CIRCLE);
        opts["x"] = 0.999f * i;
        opts["radius"] = 0.5f;
        opts["mass"] = 1.f;
        opts["restitution"] = 1.f;
        opts["sFriction"] = 0.f;
        opts["kFriction"] = 0.f;
        opts["linearDamping"] = 0.f;
        opts["angularDamping"] = 0.f;
        world.createBody(i + 1, opts);
        world.getBody(i + 1)->setVelocityX(incoming[i]);
    }

    world.step();
    ASSERT_GE(world.getLastChainResidual().appliedPathCount, 1);
    double momentum = 0, kinetic = 0;
    for (int id = 1; id <= 3; ++id) {
        Body* b = world.getBody(id);
        momentum += b->getMass() * b->getVelocityX();
        RecordProperty("outgoing_vx_" + std::to_string(id), std::to_string(b->getVelocityX()));
        kinetic += 0.5 * b->getMass() * b->getVelocity().magnitudeSquared();
        kinetic += 0.5 * std::pow(b->getAngularVelocity(), 2) / b->getInverseInertia();
    }
    EXPECT_NEAR(momentum, 3., 1e-5);
    EXPECT_NEAR(kinetic, 8.5, 1e-5);
}
