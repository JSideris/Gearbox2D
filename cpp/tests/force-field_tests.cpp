#include <gtest/gtest.h>
#include "world.h"
#include "body.h"

namespace {
Body* addBody(World& world, int id, float x, float mass = 1) {
    emscripten_val options;
    options.properties["x"] = x;
    options.properties["mass"] = mass;
    options.properties["linearDamping"] = 0.f;
    options.properties["angularDamping"] = 0.f;
    return world.getBodyAtIndex(world.createBody(id, options));
}

TEST(QueuedForces, LastOneWholeStepWhileImpulsesFireOnce) {
    for (int steps : {1, 2, 4, 8}) {
        SCOPED_TRACE(steps);
        World world;
        world.setGravity(0, 0);
        world.setTimeStep(.125f);
        world.setVelocitySubSteps(steps);
        auto* body = addBody(world, 1, 0);
        emscripten_val fixture;
        fixture.properties["shape"] = (int)ObjectShape::BOX;
        fixture.properties["width"] = 1.f;
        fixture.properties["height"] = 1.f;
        world.createFixture(1, 0, fixture);
        ASSERT_GT(body->getInverseInertia(), 0);
        body->sleep();
        world.createForceField({false, -10, -10, 10, 10, 8, 0});

        // Queue the same inputs as the JS wrapper. At unit mass the field
        // adds 1 m/s each tick, and the queued force adds (1, -1) this tick.
        auto& data = world.liveBodyFloatData;
        data[GET_BODY_FDATA_INDEX(0, BODY_FDATA_NFX)] = 8;
        data[GET_BODY_FDATA_INDEX(0, BODY_FDATA_NFY)] = -8;
        data[GET_BODY_FDATA_INDEX(0, BODY_FDATA_NIY)] = 2;
        data[GET_BODY_FDATA_INDEX(0, BODY_FDATA_NIA)] = .5f;

        world.step();
        EXPECT_FLOAT_EQ(body->getVelocityX(), 2);
        EXPECT_FLOAT_EQ(body->getVelocityY(), 1);
        EXPECT_FLOAT_EQ(body->getAngularVelocity(), .5f * body->getInverseInertia());

        world.step();
        EXPECT_FLOAT_EQ(body->getVelocityX(), 3);
        EXPECT_FLOAT_EQ(body->getVelocityY(), 1);
        EXPECT_FLOAT_EQ(body->getAngularVelocity(), .5f * body->getInverseInertia());
    }
}

TEST(ForceFields, ForceDurationAndMassAcrossSubsteps) {
    for (int steps : {1, 4}) {
        World world;
        world.setGravity(0, 0);
        world.setTimeStep(0.125f);
        world.setVelocitySubSteps(steps);
        auto* light = addBody(world, 1, -3);
        auto* heavy = addBody(world, 2, 3, 4);
        auto* outside = addBody(world, 3, 20);
        world.createForceField({false, -10, -10, 10, 10, 8, 0});
        world.step();
        world.step();
        EXPECT_FLOAT_EQ(light->getVelocityX(), 2);
        EXPECT_FLOAT_EQ(heavy->getVelocityX(), .5f);
        EXPECT_FLOAT_EQ(outside->getVelocityX(), 0);
        EXPECT_FLOAT_EQ(light->getForceVelocity().x, 1.f / steps);
    }
}

TEST(ForceFields, CenterMembershipMaskAndSummation) {
    World world;
    world.setGravity(0, 0);
    world.setTimeStep(.125f);
    auto* compound = addBody(world, 1, 2);
    auto* unfiltered = addBody(world, 2, -2);
    auto* corner = addBody(world, 3, 2);
    corner->setY(2);
    emscripten_val fixture;
    fixture.properties["shape"] = (int)ObjectShape::CIRCLE;
    fixture.properties["radius"] = .1f;
    fixture.properties["maskBits"] = 0;
    for (int offset : {-5, 5, 7}) {
        fixture.properties["localX"] = (float)offset;
        fixture.properties["categoryBits"] = offset < 0 ? 1 : 2;
        world.createFixture(1, 0, fixture);
    }
    world.createForceField({false, -2, -2, 2, 2, 0, 8});
    world.createForceField({true, 0, 0, 2, 0, 8, 0, true, 2});
    world.createForceField({true, 0, 0, 2, 0, 8, 0});
    world.liveBodyFloatData[GET_BODY_FDATA_INDEX(0, BODY_FDATA_NFX)] = 4;
    world.step();
    EXPECT_FLOAT_EQ(compound->getVelocityX(), 2.5f);
    EXPECT_FLOAT_EQ(compound->getVelocityY(), 1);
    EXPECT_FLOAT_EQ(compound->getAngularVelocity(), 0);
    EXPECT_FLOAT_EQ(unfiltered->getVelocityX(), 1);
    EXPECT_FLOAT_EQ(corner->getVelocityX(), 0);
    EXPECT_FLOAT_EQ(corner->getVelocityY(), 1);
}

TEST(ForceFields, ResamplesOnEntryAndExitWithinStep) {
    World world;
    world.setGravity(0, 0);
    world.setTimeStep(1);
    world.setVelocitySubSteps(4);
    auto* body = addBody(world, 1, -1);
    body->setVelocityX(4);
    world.createForceField({false, 0, -10, 1, 10, 0, 4});
    world.step();
    EXPECT_FLOAT_EQ(body->getVelocityY(), 2);
    EXPECT_FLOAT_EQ(body->getForceVelocity().y, 0);
}

TEST(ForceFields, SleepingLoadsSurviveBodyCompactionAndExpireOnRemoval) {
    World world;
    world.setGravity(0, 0);
    auto* first = addBody(world, 1, 10);
    auto* last = addBody(world, 2, 0);
    first->sleep();
    last->sleep();
    ForceFieldDef def{false, -1, -1, 1, 1, 1, 0};
    unsigned field = world.createForceField(def);
    world.step();
    EXPECT_TRUE(first->isSleeping);
    EXPECT_FALSE(last->isSleeping);
    last->sleep();
    world.removeObject(1);
    world.step();
    EXPECT_TRUE(last->isSleeping);
    def.x = 5;
    def.endX = 10;
    ASSERT_TRUE(world.updateForceField(field, def));
    world.step();
    EXPECT_FALSE(last->isSleeping);
    auto* added = addBody(world, 3, 7);
    world.step();
    added->sleep();
    world.removeForceField(field);
    world.step();
    EXPECT_FALSE(added->isSleeping);
    EXPECT_FLOAT_EQ(added->getVelocityX(), 0);
    world.clear();
    world.createForceField(def);
    EXPECT_FALSE(world.updateForceField(field, def));
}

emscripten_val roundBody(float x, float y, ObjectType type, float restitution) {
    emscripten_val options;
    options.properties["type"] = (int)type;
    options.properties["x"] = x;
    options.properties["y"] = y;
    options.properties["shape"] = (int)ObjectShape::CIRCLE;
    options.properties["radius"] = .5f;
    options.properties["mass"] = 1.f;
    options.properties["linearDamping"] = 0.f;
    options.properties["restitution"] = restitution;
    return options;
}

TEST(ForceFields, RestingLoadCanSleepAndWakeOnChange) {
    World world;
    world.setGravity(0, 0);
    world.createBody(1, roundBody(0, 1, ObjectType::FIXED_OBJECT, 0));
    world.createBody(2, roundBody(0, 0, ObjectType::DYNAMIC_OBJECT, 0));
    world.createBody(3, roundBody(5, 0, ObjectType::KINEMATIC_OBJECT, 0));
    auto* supported = world.getBody(2);
    ForceFieldDef down{false, -10, -10, 10, 10, 0, 8};
    unsigned id = world.createForceField(down);
    for (int i = 0; i < 240; ++i) world.step();
    EXPECT_TRUE(supported->isSleeping);
    EXPECT_FLOAT_EQ(world.getBody(1)->getY(), 1);
    EXPECT_FLOAT_EQ(world.getBody(3)->getY(), 0);
    down.fy = -8;
    world.updateForceField(id, down);
    world.step();
    EXPECT_FALSE(supported->isSleeping);
    EXPECT_LT(supported->getVelocityY(), 0);
}

TEST(ForceFields, ElasticContactsMatchOrdinaryAppliedForces) {
    World zone, reference;
    for (World* world : {&zone, &reference}) {
        world->setGravity(0, 0);
        for (int i = 0; i < 5; ++i) {
            world->createBody(i + 1, roundBody(i * 3, 2, ObjectType::FIXED_OBJECT, 1));
            world->createBody(i + 6, roundBody(i * 3, 0, ObjectType::DYNAMIC_OBJECT, 1));
        }
    }
    zone.createForceField({false, -5, -5, 20, 5, 0, 8});
    bool rebounded = false;
    for (int step = 0; step < 80; ++step) {
        for (int i = 6; i < 11; ++i) {
            int idx = reference.getBody(i)->worldIndex;
            reference.liveBodyFloatData[GET_BODY_FDATA_INDEX(idx, BODY_FDATA_NFY)] = 8;
        }
        reference.step();
        zone.step();
        for (int i = 6; i < 11; ++i) {
            Body* actual = zone.getBody(i);
            Body* expected = reference.getBody(i);
            EXPECT_FLOAT_EQ(actual->getForceVelocity().y, expected->getForceVelocity().y);
            EXPECT_FLOAT_EQ(actual->getVelocityY(), expected->getVelocityY());
            EXPECT_FLOAT_EQ(actual->getY(), expected->getY());
            rebounded |= actual->getVelocityY() < -1;
        }
    }
    EXPECT_TRUE(rebounded);
}
}
