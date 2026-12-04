#include <gtest/gtest.h>
#include "world.h"
#include "body.h"
#include "fixture.h"
#include "collision-solver.h"
#include <algorithm>
#include <limits>
#include "constants.h"
#include <vector>
#include <cmath>

// Helper to create options for stacked boxes
static emscripten_val createStackBoxOptions(float x, float y, float mass = 1.0f) {
    emscripten_val options;
    options.properties["x"] = x;
    options.properties["y"] = y;
    options.properties["mass"] = mass;
    options.properties["type"] = (int)ObjectType::DYNAMIC_OBJECT;
    options.properties["shape"] = (int)ObjectShape::BOX;
    options.properties["width"] = 1.0f;
    options.properties["height"] = 0.5f;
    options.properties["restitution"] = 0.1f;
    options.properties["sFriction"] = 0.5f;
    options.properties["kFriction"] = 0.3f;
    return options;
}

TEST(RegressionStackingTest, TenStackedBoxesStability) {
    World world;
    world.setPositionIterations(8); // Use standard but enabled iterations
    world.setGravity(0.0f, 10.0f);
    world.setTimeStep(1.0f / 60.0f);
    
    // 1. Create Ground
    emscripten_val groundOptions;
    groundOptions.properties["x"] = 5.0f;
    groundOptions.properties["y"] = 9.5f;
    groundOptions.properties["type"] = (int)ObjectType::FIXED_OBJECT;
    groundOptions.properties["shape"] = (int)ObjectShape::BOX;
    groundOptions.properties["width"] = 10.0f;
    groundOptions.properties["height"] = 1.0f;
    world.createBody(1, groundOptions);

    // 2. Create a stack of 10 boxes
    std::vector<Body*> boxes;
    for (int i = 0; i < 10; i++) {
        // Initial y centers: 8.5, 7.9, 7.3, ...
        world.createBody(i + 2, createStackBoxOptions(5.0f, 8.5f - i * 0.6f, 1.0f));
        boxes.push_back(world.getBody(i + 2));
    }

    // Simulate for 3 seconds to let them settle
    for (int step = 0; step < 180; ++step) {
        world.step();
    }

    // Expected final Y positions if NO sinking occurred:
    // Ground top: 9.0
    // Box 0 center: 8.75
    // Box 9 center: 4.25
    
    float expectedBox0Y = 8.75f;
    float expectedBox9Y = 4.25f;

    // We allow some physically reasonable errors for a simple Sequential Impulse solver
    EXPECT_NEAR(boxes[0]->getY(), expectedBox0Y, 0.05f) << "Box 0 (bottom) sunk into the ground or jumped too high!";
    EXPECT_NEAR(boxes[9]->getY(), expectedBox9Y, 0.35f) << "Box 9 (top) sunk significantly or stack expanded too much!";
    
    for (int i = 0; i < 10; i++) {
        EXPECT_NEAR(boxes[i]->getX(), 5.0f, 1.0f) << "Box " << i << " drifted horizontally too much!";
    }
}

namespace {

void measureLoadedPile(bool mixed) {
    World world;
    constexpr float dt = 1.0f / 60.0f;
    world.setTimeStep(dt);
    world.setGravity(0.0f, 10.0f);
    world.setVelocityIterations(8);
    world.setPositionIterations(3);
    world.setVelocitySubSteps(1);

    auto floor = createStackBoxOptions(0.0f, 0.5f);
    floor.properties["type"] = (int)ObjectType::FIXED_OBJECT;
    floor.properties["width"] = 20.0f;
    floor.properties["height"] = 1.0f;
    world.createBody(1, floor);
    std::vector<Body*> bodies{world.getBody(1)};
    std::vector<Vec2> nominal{{0.0f, 0.5f}};
    auto addBody = [&](float x, float y, ObjectShape shape, float width) {
        auto options = createStackBoxOptions(x, y);
        options.properties["shape"] = static_cast<int>(shape);
        options.properties["height"] = 1.0f;
        options.properties["width"] = width;
        if (shape == ObjectShape::CIRCLE) options.properties["radius"] = width / 2;
        options.properties["canSleep"] = false;
        const int id = static_cast<int>(bodies.size()) + 1;
        world.createBody(id, options);
        bodies.push_back(world.getBody(id));
        nominal.emplace_back(x, y);
    };
    if (mixed) {
        // Half the 0.6 m gap and the 0.5 m radius seat each roller
        // 0.4 m above the adjacent base corners. The cap loads both rollers.
        for (float x : {-1.6f, 0.0f, 1.6f}) addBody(x, -0.5f, ObjectShape::BOX, 1.0f);
        for (float x : {-0.8f, 0.8f}) addBody(x, -1.4f, ObjectShape::CIRCLE, 1.0f);
        addBody(0.0f, -2.4f, ObjectShape::BOX, 2.6f);
    } else {
        for (int row = 0; row < 4; ++row) {
            const int count = 4 - row;
            for (int column = 0; column < count; ++column) {
                const float x = (column - (count - 1) * 0.5f) * 1.04f;
                addBody(x, -0.5f - row, ObjectShape::BOX, 1.0f);
            }
        }
    }

    for (int step = 0; step < 300; ++step) world.step();
    std::vector<Vec2> settled;
    for (auto* body : bodies) settled.emplace_back(body->getX(), body->getY());

    CollisionSolver probe(world);
    float minDepth = std::numeric_limits<float>::max(), maxDepth = 0.0f;
    float minMotion = std::numeric_limits<float>::max(), maxMotion = 0.0f;
    for (int step = 0; step < 300; ++step) {
        world.step();
        float depth = 0.0f, motion = 0.0f;
        for (size_t i = 1; i < bodies.size(); ++i) {
            ASSERT_FALSE(bodies[i]->isSleeping);
            const Vec2 position(bodies[i]->getX(), bodies[i]->getY());
            // A collapsed pile could also come to rest. Require each center
            // to remain within half a body width of its intended load path.
            ASSERT_LT((position - nominal[i]).magnitude(), 0.5f) << "body " << i;
            motion = std::max(motion, (position - settled[i]).magnitude());
            for (size_t j = 0; j < i; ++j) {
                probe.clear();
                probe.solve(bodies[j]->fixtures.front()->worldIndex,
                            bodies[i]->fixtures.front()->worldIndex, dt);
                for (const auto& contact : probe.collisions)
                    depth = std::max(depth, contact.penetrationDepth);
            }
        }
        minDepth = std::min(minDepth, depth);
        maxDepth = std::max(maxDepth, depth);
        minMotion = std::min(minMotion, motion);
        maxMotion = std::max(maxMotion, motion);
    }

    ::testing::Test::RecordProperty("min_frame_peak_depth_m", std::to_string(minDepth));
    ::testing::Test::RecordProperty("max_frame_peak_depth_m", std::to_string(maxDepth));
    ::testing::Test::RecordProperty("min_frame_peak_motion_m", std::to_string(minMotion));
    ::testing::Test::RecordProperty("max_frame_peak_motion_m", std::to_string(maxMotion));
    // Allow one slop of residual compression beyond the contact dead band.
    // Once settled, no center should travel even one contact slop.
    EXPECT_LE(maxDepth, 2.0f * PENETRATION_SLOP);
    EXPECT_LE(maxMotion, PENETRATION_SLOP);
}

} // namespace

TEST(RegressionStackingTest, LoadedBoxPyramid) {
    measureLoadedPile(false);
}

TEST(RegressionStackingTest, LoadedMixedPile) {
    measureLoadedPile(true);
}

TEST(RegressionStackingTest, TallAlignedColumnRetainsSupportAfterLanding) {
    World world;
    world.setGravity(0, 9.8f);
    auto ground = createStackBoxOptions(0, 5);
    ground.properties["type"] = int(ObjectType::FIXED_OBJECT);
    ground.properties["width"] = 20.f;
    ground.properties["height"] = 1.f;
    world.createBody(1, ground);

    constexpr int layers = 15;
    for (int layer = 0; layer < layers; ++layer) {
        world.createBody(layer + 2, createStackBoxOptions(0, 4.f - 0.6f * layer));
    }
    Body* top = world.getBody(layers + 1);
    for (int step = 0; step < 900; ++step) {
        world.step();
        ASSERT_LT(std::abs(top->getX()), 1.f) << "frame " << step;
        ASSERT_LT(top->getY(), -2.f) << "frame " << step;
    }
}

TEST(RegressionStackingTest, LandedFacesHoldStillWithSleepDisabled) {
    constexpr float dt = 1.0f / 60.0f;
    World world;
    world.setTimeStep(dt);
    world.setGravity(0.f, 9.8f);
    auto options = createStackBoxOptions(0.f, 5.f);
    options.properties["type"] = int(ObjectType::FIXED_OBJECT);
    options.properties["width"] = 6.f;
    options.properties["height"] = 1.f;
    options.properties["restitution"] = 0.3f;
    world.createBody(1, options);

    options.properties["type"] = int(ObjectType::DYNAMIC_OBJECT);
    options.properties["width"] = 0.9f;
    options.properties["height"] = 0.5f;
    options.properties["linearDamping"] = 0.f;
    options.properties["angularDamping"] = 0.f;
    options.properties["canSleep"] = false;
    constexpr float offsets[] = {0.03f, -0.02f, 0.01f, 0.05f, -0.04f};
    for (int i = 0; i < 5; ++i) {
        options.properties["x"] = offsets[i];
        options.properties["y"] = 3.8f - 0.65f * i;
        world.createBody(2 + i, options);
    }
    Body* top = world.getBody(6);
    float travel = 0.f;
    for (int frame = 0; frame < 120; ++frame) {
        world.step();
        if (frame >= 60) travel += dt * top->getVelocity().magnitude();
    }
    EXPECT_FALSE(top->isSleeping);
    EXPECT_NEAR(top->getY(), 2.25f, 0.1f);
    EXPECT_LT(travel, PENETRATION_SLOP) << "top box travel in the second second";
}

TEST(RegressionStackingTest, RemovingFrictionReleasesCachedTractionImmediately) {
    constexpr float dt = 1.f / 60.f;
    World world;
    world.setTimeStep(dt);
    world.setGravity(2.f, 9.8f);
    auto floor = createStackBoxOptions(0.f, 1.f);
    floor.properties["type"] = int(ObjectType::FIXED_OBJECT);
    floor.properties["width"] = 6.f;
    world.createBody(1, floor);

    auto box = createStackBoxOptions(0.f, 0.51f);
    box.properties["canSleep"] = false;
    box.properties["linearDamping"] = 0.f;
    world.createBody(2, box);
    Body* body = world.getBody(2);
    for (int frame = 0; frame < 180; ++frame) world.step();
    const float before = body->getVelocityX();
    ASSERT_NEAR(before, 0.f, 0.001f);
    world.setHasFriction(false);
    world.step();
    EXPECT_NEAR(body->getVelocityX() - before, 2.f * dt, 0.0001f);
}

TEST(RegressionStackingTest, LoadedColumnConvergesWhileAwake) {
    World world;
    world.setGravity(0.f, 9.8f);
    auto floor = createStackBoxOptions(0.f, 5.f);
    floor["type"] = (int)ObjectType::FIXED_OBJECT;
    floor["width"] = 20.f;
    floor["height"] = 1.f;
    floor["restitution"] = 0.3f;
    world.createBody(1, floor);

    constexpr int height = 15;
    uint32_t state = 1;
    for (int layer = 0; layer < height; ++layer) {
        state = 1664525u * state + 1013904223u;
        float offset = static_cast<float>((state / 4294967296.0 - 0.5) * 0.12);
        auto box = createStackBoxOptions(offset, 3.8f - 0.65f * layer);
        box["width"] = 0.9f;
        box["restitution"] = 0.3f;
        box["linearDamping"] = 0.f;
        box["angularDamping"] = 0.f;
        box["canSleep"] = false;
        world.createBody(layer + 2, box);
    }

    // With sleep disabled the top must remain supported and the solver
    // must carry the column's weight without persistent relative motion.
    double squaredSpeed = 0;
    for (int step = 0; step < 1800; ++step) {
        world.step();
        if (step < 1200) continue;
        for (int layer = 0; layer < height; ++layer) {
            Body* box = world.getBody(layer + 2);
            squaredSpeed += box->getVelocity().magnitudeSquared();
        }
    }
    EXPECT_LT(world.getBody(height + 1)->getY(), -2.f);
    EXPECT_LT(std::sqrt(squaredSpeed / (600 * height)), 0.005);
}

TEST(RegressionStackingTest, PositionCorrectionMustSettleBeforeSleep) {
    World world;
    world.setGravity(0.f, 0.f);
    auto floor = createStackBoxOptions(0.f, 0.5f);
    floor["type"] = int(ObjectType::FIXED_OBJECT);
    floor["width"] = 4.f;
    world.createBody(1, floor);
    world.createBody(2, createStackBoxOptions(0.f, 0.1f));
    Body* box = world.getBody(2);
    box->setSleepTimer(box->sleepTimeRequired);
    const float initialY = box->getY();
    world.step();
    ASSERT_GT(std::abs(box->getY() - initialY), SLEEP_VELOCITY_THRESHOLD * world.getTimeStep());
    EXPECT_FALSE(box->isSleeping);
    for (int frame = 0; frame < 180; ++frame) world.step();
    EXPECT_TRUE(box->isSleeping);
}
