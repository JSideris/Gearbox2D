#include <gtest/gtest.h>
#include <array>
#include "world.h"
#include "body.h"
#include "fixture.h"
#include "collision-solver.h"

// Helper to create options for Body
emscripten_val createSimpleOptions(float x, float y, ObjectShape shape, float size) {
    emscripten_val options;
    options.properties["x"] = x;
    options.properties["y"] = y;
    options.properties["shape"] = (int)shape;
    options.properties["type"] = (int)ObjectType::DYNAMIC_OBJECT;
    if (shape == ObjectShape::CIRCLE) {
        options.properties["radius"] = size;
    } else {
        options.properties["width"] = size;
        options.properties["height"] = size;
    }
    return options;
}

TEST(CollisionSolverTest, CirclesCollide) {
    World world;
    
    // Circle 1 at (0,0) radius 1
    int id1 = world.createBody(1, createSimpleOptions(0.0f, 0.0f, ObjectShape::CIRCLE, 1.0f));
    // Circle 2 at (1.5, 0) radius 1
    int id2 = world.createBody(2, createSimpleOptions(1.5f, 0.0f, ObjectShape::CIRCLE, 1.0f));
    
    CollisionSolver solver(world);
    bool colliding = solver.solve(id1, id2, world.getTimeStep());
    
    EXPECT_TRUE(colliding);
    ASSERT_EQ(solver.collisions.size(), 1);
    EXPECT_FLOAT_EQ(solver.collisions[0].penetrationDepth, 0.5f);
}

TEST(CollisionSolverTest, CirclesDoNotCollide) {
    World world;
    
    int id1 = world.createBody(1, createSimpleOptions(0.0f, 0.0f, ObjectShape::CIRCLE, 1.0f));
    int id2 = world.createBody(2, createSimpleOptions(3.0f, 0.0f, ObjectShape::CIRCLE, 1.0f));
    
    CollisionSolver solver(world);
    bool colliding = solver.solve(id1, id2, world.getTimeStep());
    
    EXPECT_FALSE(colliding);
}

TEST(CollisionSolverTest, AabbsCollide) {
    World world;
    
    // AABB 1 at (0,0) size 2 (half-extents 1)
    int id1 = world.createBody(1, createSimpleOptions(0.0f, 0.0f, ObjectShape::AABB, 2.0f));
    // AABB 2 at (1.5, 0) size 2
    int id2 = world.createBody(2, createSimpleOptions(1.5f, 0.0f, ObjectShape::AABB, 2.0f));
    
    CollisionSolver solver(world);
    bool colliding = solver.solve(id1, id2, world.getTimeStep());
    
    EXPECT_TRUE(colliding);
    ASSERT_EQ(solver.collisions.size(), 1);
    EXPECT_FLOAT_EQ(solver.collisions[0].penetrationDepth, 0.5f);
}

TEST(CollisionSolverTest, CircleAabbCollide) {
    World world;
    
    // Circle at (0,0) radius 1
    int id1 = world.createBody(1, createSimpleOptions(0.0f, 0.0f, ObjectShape::CIRCLE, 1.0f));
    // AABB at (1.5, 0) size 2
    int id2 = world.createBody(2, createSimpleOptions(1.5f, 0.0f, ObjectShape::AABB, 2.0f));
    
    CollisionSolver solver(world);
    bool colliding = solver.solve(id1, id2, world.getTimeStep());
    
    EXPECT_TRUE(colliding);
}

TEST(CollisionSolverTest, FallingCapsuleAnticipatesDrivenPulleyContact) {
    // Sampled just before the first Spring Belt impact at 60 Hz. The
    // capsule travels less than a quarter of its diameter but crosses the rim.
    World world;
    auto pulley = createSimpleOptions(5.0f, 3.014f, ObjectShape::CIRCLE, 2.5f);
    pulley["mass"] = 10.0f;
    pulley["rs"] = 2.506f;
    pulley["sFriction"] = 1.0f;
    pulley["kFriction"] = 1.0f;
    auto capsule = createSimpleOptions(3.482f, 0.434f, ObjectShape::CAPSULE, 1.0f);
    capsule["radius"] = 0.3f;
    capsule["mass"] = 0.1f;
    capsule["vx"] = 0.507f;
    capsule["vy"] = 5.451f;
    capsule["sFriction"] = 0.999f;
    capsule["kFriction"] = 0.99f;
    int a = world.createBody(1, pulley);
    int b = world.createBody(2, capsule);
    CollisionSolver solver(world);
    for (bool reverse : {false, true}) {
        solver.clear();
        ASSERT_TRUE(solver.solve(reverse ? b : a, reverse ? a : b, 1.0f / 60.0f));
        ASSERT_EQ(solver.collisions.size(), 1u);
        const auto& contact = solver.collisions.front();
        EXPECT_LT(contact.penetrationDepth, 0.0f);
        EXPECT_LT(contact.relativeVelocity.dot(contact.normal) / 60.0f,
                  contact.penetrationDepth);
    }
}

TEST(CollisionSolverTest, RotatingLinkApproachesPulleyOnlyOnClosingSwing) {
    for (auto shape : {ObjectShape::BOX, ObjectShape::CAPSULE}) {
        World world;
        auto pulley = createSimpleOptions(0, 0, ObjectShape::CIRCLE, 2.5f);
        pulley["rs"] = 2.5f;
        int a = world.createBody(1, pulley);
        const bool box = shape == ObjectShape::BOX;
        auto link = createSimpleOptions(box ? 2.67f : 2.82f, 0.4f, shape, 0.3f);
        link["height"] = box ? 0.6f : 1.0f;
        int b = world.createBody(2, link);
        CollisionSolver solver(world);
        for (float spin : {0.0f, 25.0f, -25.0f}) {
            world.getBody(2)->setAngularVelocity(spin);
            EXPECT_EQ(solver.solve(a, b, world.getTimeStep()), spin < 0) << "spin " << spin;
        }
    }
}

TEST(CollisionSolverTest, RotatingBoxReachesSupportWithOnlyItsClosingCorner) {
    constexpr float dt = 1.f / 60.f;
    for (const float offset : {0.f, 2.f}) {
        World world;
        auto slab = createSimpleOptions(0, 0, ObjectShape::BOX, 1);
        slab["width"] = 6.f;
        slab["height"] = 0.5f;
        slab["localX"] = offset;
        emscripten_val body;
        body["type"] = (int)ObjectType::DYNAMIC_OBJECT;
        world.createBody(1, body);
        if (offset != 0.f) {
            auto counterweight = slab;
            counterweight["localX"] = -offset;
            world.createFixture(1, 10, counterweight, false);
        }
        const int moving = world.createFixture(1, 11, slab, true);
        ASSERT_NEAR(world.getBody(1)->getX(), 0.f, 1e-6f);
        auto support = createSimpleOptions(offset + 2.5f, 0.6f, ObjectShape::AABB, 1);
        support["height"] = 0.5f;
        support["type"] = (int)ObjectType::FIXED_OBJECT;
        world.createBody(2, support);
        const int fixed = world.getBody(2)->fixtures.front()->worldIndex;
        CollisionSolver solver(world);
        for (bool reversed : {false, true}) {
            for (float spin : {-4.f, 0.f, 4.f}) {
                world.getBody(1)->setAngularVelocity(spin);
                solver.clear();
                ASSERT_EQ(solver.solve(reversed ? fixed : moving, reversed ? moving : fixed, dt), spin > 0);
                for (const auto& c : solver.collisions) {
                    EXPECT_LT(c.penetrationDepth, 0.f);
                    EXPECT_LT(c.relativeVelocity.dot(c.normal) * dt, c.penetrationDepth);
                    // Rotation is about the body origin, including the fixture offset.
                    EXPECT_NEAR(std::abs(c.relativeVelocity.y), spin * c.contactPoint.x, 1e-5f);
                }
            }
        }
    }
}

TEST(CollisionSolverTest, BoxSupportEndpointsKeepTheirIdentityAcrossSmallSlides) {
    World world;
    auto lower = createSimpleOptions(0, 0, ObjectShape::BOX, 1);
    auto upper = createSimpleOptions(0, 0.99f, ObjectShape::BOX, 1);
    world.createBody(1, lower);
    world.createBody(2, upper);
    CollisionSolver solver(world);
    auto endpointIds = [&](float offset, bool reverse) {
        world.getBody(2)->setX(offset);
        solver.clear();
        solver.solve(reverse ? 1 : 0, reverse ? 0 : 1, world.getTimeStep());
        std::array<uint32_t, 2> ids{};
        EXPECT_EQ(solver.collisions.size(), 2u);
        for (const auto& point : solver.collisions) {
            ids[point.contactPoint.x > 0.f] = point.id.key;
        }
        return ids;
    };
    const auto initial = endpointIds(-0.001f, false);
    EXPECT_NE(initial[0], initial[1]);
    EXPECT_EQ(initial, endpointIds(0.001f, false));
    EXPECT_EQ(initial, endpointIds(0.001f, true));
    // A small tilt can put the minimum separating axis on the other box.
    world.getBody(2)->setRotation(0.002f);
    EXPECT_EQ(initial, endpointIds(-0.01f, false));
    EXPECT_EQ(initial, endpointIds(0.01f, true));
    // The opposite signed faces are a new support patch.
    world.getBody(2)->setY(-0.99f);
    const auto opposite = endpointIds(0.01f, false);
    for (auto key : opposite) {
        EXPECT_NE(key, initial[0]);
        EXPECT_NE(key, initial[1]);
    }
}
