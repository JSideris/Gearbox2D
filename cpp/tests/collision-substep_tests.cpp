#include <gtest/gtest.h>
#include "world.h"
#include "body.h"
#include "fixture.h"

TEST(CollisionEventTest, StartReportsEarlyImpactOnceAcrossSubsteps) {
    for (int substeps : {1, 2, 4, 8}) {
        SCOPED_TRACE(substeps);
        World world;
        world.setTimeStep(1.0f / 60);
        world.setVelocitySubSteps(substeps);
        world.setGravity(0, 0);
        for (int id : {2, 1}) {
            emscripten_val options;
            auto& p = options.properties;
            p["type"] = int(ObjectType::DYNAMIC_OBJECT);
            p["shape"] = int(ObjectShape::CIRCLE);
            p["mass"] = 1.0f;
            p["radius"] = 0.5f;
            p["x"] = id == 1 ? 0.0f : 0.99999f;
            p["y"] = 0.0f;
            p["restitution"] = 1.0f;
            p["linearDamping"] = 0.0f;
            p["wantsEvents"] = id == 1;
            world.createBody(id, options);
        }
        auto* donor = world.getBody(1);
        auto* receiver = world.getBody(2);
        donor->setVelocityX(5.0f);
        world.step();
        ASSERT_EQ(world.getEventCount(), 1);
        const auto& events = world.getEventBuffer();
        ASSERT_EQ(events[0], int(EventType::COLLISION_START));
        EXPECT_NEAR(receiver->getVelocityX(), 5.0f, 0.001f);
        EXPECT_NEAR(events[5], receiver->getMass() * receiver->getVelocityX(), 0.001f);
        EXPECT_NEAR(events[5], donor->getMass() * (5.0f - donor->getVelocityX()), 0.001f);
        world.step();
        ASSERT_EQ(world.getEventCount(), 1);
        EXPECT_EQ(world.getEventBuffer()[0], int(EventType::COLLISION_END));
        EXPECT_EQ(world.getEventBuffer()[5], 0);
    }
}

TEST(CollisionEventTest, ReportsEverySeparatedReimpactWithoutCarryingPreviousImpulse) {
    World world;
    world.setTimeStep(1.0f / 60);
    world.setVelocitySubSteps(4);
    world.setGravity(0, 0);
    for (int id = 1; id <= 3; ++id) {
        const bool disk = id == 1;
        emscripten_val options;
        auto& p = options.properties;
        p["type"] = int(disk ? ObjectType::DYNAMIC_OBJECT : ObjectType::FIXED_OBJECT);
        p["shape"] = int(disk ? ObjectShape::CIRCLE : ObjectShape::BOX);
        p["radius"] = 0.5f;
        p["width"] = 1.0f;
        p["height"] = 1.0f;
        p["mass"] = disk ? 1.0f : 0.0f;
        p["x"] = disk ? 0.0f : (id == 2 ? -1.185f : 1.185f);
        p["y"] = 0.0f;
        p["linearDamping"] = 0.0f;
        p["angularDamping"] = 0.0f;
        p["restitution"] = 1.0f;
        p["sFriction"] = 0.0f;
        p["kFriction"] = 0.0f;
        p["wantsEvents"] = disk;
        world.createBody(id, options);
    }
    auto* disk = world.getBody(1);
    disk->canSleep = false;
    disk->setVelocityX(5.0f);
    int starts = 0, ends = 0;
    for (int tick = 0; tick < 60; ++tick) {
        SCOPED_TRACE(tick);
        const float before = disk->getVelocityX();
        world.step();
        const float after = disk->getVelocityX();
        const auto& events = world.getEventBuffer();
        ASSERT_LE(world.getEventCount(), 1);
        if (before * after < 0) {
            ASSERT_EQ(world.getEventCount(), 1);
            ASSERT_EQ(events[0], int(EventType::COLLISION_START));
            EXPECT_NEAR(events[5], std::abs(after - before) * disk->getMass(), 0.001f);
            EXPECT_NEAR(events[5], 10.0f, 0.001f);
            ++starts;
        } else if (world.getEventCount()) {
            EXPECT_EQ(events[0], int(EventType::COLLISION_END));
            EXPECT_EQ(events[5], 0.0f);
            ++ends;
        }
    }
    EXPECT_GE(starts, 4);
    EXPECT_GE(ends, starts - 1);
    EXPECT_LE(ends, starts);
}

TEST(CollisionEventTest, FixtureImpulseCoversFaceContactAndIgnoresSensors) {
    for (bool sensor : {false, true}) {
        for (bool listen : {false, true}) {
            SCOPED_TRACE(sensor);
            SCOPED_TRACE(listen);
            World world;
            world.setTimeStep(1.0f / 60);
            world.setVelocitySubSteps(4);
            world.setGravity(0, 0);
            for (int id : {1, 2}) {
                emscripten_val options;
                auto& p = options.properties;
                p["type"] = int(id == 1 ? ObjectType::DYNAMIC_OBJECT : ObjectType::FIXED_OBJECT);
                p["mass"] = id == 1 ? 2.0f : 0.0f;
                p["x"] = id == 1 ? 0.0f : 0.99999f;
                p["y"] = 0.0f;
                p["linearDamping"] = 0.0f;
                p["wantsEvents"] = false;
                world.createBody(id, options);
                emscripten_val fixture;
                auto& f = fixture.properties;
                f["shape"] = int(ObjectShape::BOX);
                f["width"] = 1.0f;
                f["height"] = 1.0f;
                f["isSensor"] = id == 2 && sensor;
                f["wantsEvents"] = id == 2 && listen;
                world.createFixture(id, 100 + id, fixture);
            }
            auto* body = world.getBody(1);
            body->setVelocityX(4.0f);
            world.step();
            const float transferred = body->getMass() * (4.0f - body->getVelocityX());
            if (sensor) EXPECT_NEAR(transferred, 0, 0.001f);
            else EXPECT_GT(transferred, 1.0f);
            ASSERT_EQ(world.getEventCount(), listen ? 1 : 0);
            if (listen) {
                const auto& event = world.getEventBuffer();
                EXPECT_EQ(event[0], int(EventType::COLLISION_START));
                EXPECT_TRUE((event[1] == 1 && event[2] == 2 && event[3] == 101 && event[4] == 102) ||
                            (event[1] == 2 && event[2] == 1 && event[3] == 102 && event[4] == 101));
                EXPECT_NEAR(event[5], transferred, 0.001f);
            }
        }
    }
}
