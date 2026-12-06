#include <gtest/gtest.h>
#include "world.h"
#include "body.h"
#include <cmath>

namespace {
Body* box(World& world, int id, bool fixed, float x, float y, float size, float height = 0,
          float damping = 0, float localAngle = 0) {
    emscripten_val body;
    body.properties["type"] = int(fixed ? ObjectType::FIXED_OBJECT : ObjectType::DYNAMIC_OBJECT);
    body.properties["mass"] = fixed ? 0.f : 1.f;
    body.properties["x"] = x;
    body.properties["y"] = y;
    body.properties["linearDamping"] = damping;
    body.properties["angularDamping"] = 0.f;
    world.createBody(id, body);

    emscripten_val fixture;
    fixture.properties["wantsEvents"] = true;
    fixture.properties["shape"] = int(ObjectShape::BOX);
    fixture.properties["localR"] = localAngle;
    fixture.properties["width"] = size;
    fixture.properties["height"] = height > 0 ? height : size;
    fixture.properties["restitution"] = 0.f;
    fixture.properties["sFriction"] = fixture.properties["kFriction"] = 0.f;
    world.createFixture(id, id - 1, fixture);
    return world.getBody(id);
}

void configure(World& world, float gravity, int steps) {
    world.setGravity(0, gravity);
    world.setTimeStep(1.f / 60);
    world.setVelocitySubSteps(steps);
    world.setHasKrb(true);
    world.setHasRestitution(true);
    world.setHasPenetrationResolution(true);
}

TEST(FiniteEdge, ResponseRequiresSimultaneousOverlap) {
    for (float vx : {10.f, 25.f}) {
        SCOPED_TRACE(vx);
        World world;
        configure(world, 0, 1);
        box(world, 1, true, 0, 5, 1);
        Body* moving = box(world, 2, false, .55f, 4.15f, .5f);
        moving->setVelocityInternal(Vec2(vx, 8));
        world.step();

        // Vertical entry at 12.5 ms, horizontal exit at 20 or 8 ms.
        if (.20f / vx < .10f / 8) {
            EXPECT_EQ(world.getEventCount(), 0);
            EXPECT_NEAR(moving->getVelocityX(), vx, 1e-4f);
            EXPECT_NEAR(moving->getVelocityY(), 8, 1e-4f);
            EXPECT_NEAR(moving->getAngularVelocity(), 0, 1e-4f);
        } else {
            EXPECT_LT(moving->getVelocityY(), 8.f - 1e-3f);
        }
    }
}

TEST(FiniteEdge, MissEndsPreviousContactWithoutReusingItsImpulse) {
    World world;
    configure(world, 0, 1);
    box(world, 1, true, 0, 5, 1);
    Body* moving = box(world, 2, false, .55f, 4.15f, .5f);
    moving->setVelocityInternal(Vec2(10, 8));
    world.step();
    ASSERT_EQ(world.getEventCount(), 1);
    EXPECT_EQ(world.getEventBuffer()[0], int(EventType::COLLISION_START));

    moving->setPosition(Vec2(.55f, 4.15f));
    moving->setRotation(0);
    moving->setAngularVelocity(0);
    moving->setVelocityInternal(Vec2(25, 8));
    world.step();
    ASSERT_EQ(world.getEventCount(), 1);
    EXPECT_EQ(world.getEventBuffer()[0], int(EventType::COLLISION_END));
    EXPECT_NEAR(moving->getVelocityY(), 8, 1e-4f);
    EXPECT_NEAR(moving->getAngularVelocity(), 0, 1e-4f);
}

TEST(FiniteEdge, RotatingMissAndHit) {
    for (float vx : {30.f, 120.f}) {
        SCOPED_TRACE(vx);
        World world;
        configure(world, 9.81f, 1);
        box(world, 1, true, 0, 5, 1.6f, 1);
        // Place the lowest corner 2 mm above the platform.
        float y = 4.5f - .6f * std::sin(.17f) - .225f * std::cos(.17f) - .002f;
        Body* moving = box(world, 2, false, 0, y, 1.2f, .45f);
        moving->setRotation(-.17f);
        moving->setAngularVelocity(18);
        moving->setVelocityInternal(Vec2(vx, 10));
        world.step();
        const float freeVy = 10 + 9.81f / 60;
        if (vx == 120) {
            EXPECT_NEAR(moving->getVelocityY(), freeVy, 1e-4f);
            EXPECT_NEAR(moving->getAngularVelocity(), 18, 1e-4f);
        } else {
            EXPECT_LT(moving->getVelocityY(), freeVy - 1e-3f);
        }
    }
}

TEST(FiniteEdge, RetainsAcceleratedHitEvenWhenPostKickDriftMisses) {
    World world;
    configure(world, -240, 1);
    box(world, 1, true, 0, 5, 1);
    Body* moving = box(world, 2, false, .55f, 4.20f, .5f);
    // Ballistic entry at 6.98 ms precedes horizontal exit at 9.09 ms.
    // Extrapolating the final speed alone predicts entry at 12.5 ms.
    moving->setVelocityInternal(Vec2(22, 8));
    world.step();
    EXPECT_LT(moving->getVelocityY(), 4.f - 1e-3f);
}

TEST(FiniteEdge, KeepsRotatingHitsWhenMotionIsIllConditioned) {
    for (bool largeAngle : {false, true}) {
        SCOPED_TRACE(largeAngle);
        World world;
        configure(world, 0, 1);
        box(world, 1, true, 0, 5, 10, 1);
        // Opposing large angles lose precision when updating the body angle.
        // Near-total damping makes reconstructing the incoming speed unreliable.
        const float angle = largeAngle ? 65536.f : 0.f;
        Body* moving = box(world, 2, false, 0, largeAngle ? 4.193224f : 4.203f,
                           2, .2f, largeAngle ? 0.f : 59.999996f, -angle);
        moving->setRotation(angle);
        moving->setAngularVelocity(12);
        moving->setVelocityInternal(Vec2(0, largeAngle ? .6f : 1.f));
        world.step();
        EXPECT_LT(moving->getVelocityY(), 0.f);
    }
}

float separation(int steps, int pairs) {
    World world;
    configure(world, 9.81f, steps);
    for (int i = 0; i < 2 * pairs; ++i) {
        Body* b = box(world, i + 1, false, 12.f * (i / 2), 1.03125f * (i % 2), 1);
        b->sleep();
        b->wakeUp();
        b->canSleep = false;
    }
    // At four substeps this age lies between 25 substeps and 25 public ticks.
    for (int i = 0; i < 8; ++i) world.step();
    for (int id = 1; id <= 2 * pairs; id += 2) {
        float vy = world.getBody(id + 1)->getVelocityY();
        world.getBody(id)->setVelocityInternal(Vec2(0, vy + 7.5f * steps));
    }
    world.step();
    world.step();
    return world.getBody(2)->getY() - world.getBody(1)->getY();
}

TEST(RestKrb, DisconnectedCopyPreservesSeparation) {
    // Two rows run scalar. A disconnected copy fills the four SIMD lanes.
    for (int steps : {1, 4}) {
        SCOPED_TRACE(steps);
        EXPECT_NEAR(separation(steps, 1), separation(steps, 2), 1e-5f);
    }
}
} // namespace
