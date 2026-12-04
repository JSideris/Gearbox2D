#include <gtest/gtest.h>
#include "world.h"
#include "body.h"

class Buoyancy : public ::testing::Test {
  protected:
    World world;
    void SetUp() override {
        world.setGravity(0, 9.81f);
        world.setTimeStep(1.f / 60);
        world.setVelocitySubSteps(1);
        world.setWater(0, 0, 1000);
    }
    Body* box(int id, float draft, float angle = 0) {
        emscripten_val o;
        o.properties["shape"] = int(ObjectShape::BOX);
        o.properties["width"] = 2.f;
        o.properties["height"] = 1.f;
        o.properties["x"] = float(id * 4);
        o.properties["y"] = draft - .5f;
        o.properties["mass"] = 500.f;
        o.properties["r"] = angle;
        o.properties["canSleep"] = false;
        o.properties["linearDamping"] = 0.f;
        o.properties["angularDamping"] = 0.f;
        world.createBody(id, o);
        EXPECT_TRUE(world.setBuoyancy(id, 1, {}));
        return world.getBody(id);
    }
};

TEST_F(Buoyancy, DraftAndAcceleration) {
    auto* level = box(1, .25f);
    auto* high = box(2, .20f);
    auto* low = box(3, .30f);
    world.step();
    EXPECT_NEAR(high->getVelocityY() * 60, 1.962, 1e-4);
    EXPECT_NEAR(low->getVelocityY() * 60, -1.962, 1e-4);
    for (int i = 0; i < 600; ++i)
        world.step();
    EXPECT_NEAR(level->getY(), -.25f, 1e-6);
    EXPECT_NEAR(level->getRotation(), 0, 1e-6);
}

TEST(Displacement, CurvedHalfSectionsAndTangency) {
    DisplacementHull hull;
    for (auto shape : {ObjectShape::CIRCLE, ObjectShape::ELLIPSE, ObjectShape::CAPSULE}) {
        hull.primitive(shape, shape == ObjectShape::ELLIPSE ? 2 : 1, 2);
        EXPECT_EQ(hull.clip(0, 1, 1).area, 0);
        EXPECT_NEAR(hull.clip(0, 1, -1).area, M_PI, 1e-10);
        auto half = hull.clip(0, 1, 0);
        EXPECT_NEAR(half.area, M_PI / 2, 1e-10);
        EXPECT_NEAR(half.center.y, 4 / (3 * M_PI), 1e-6);
        EXPECT_GT(hull.clip(0, 1, .9999999).area, 0);
    }
}

TEST_F(Buoyancy, MirroredRollAndClear) {
    auto left = box(1, .25f, -.12f);
    auto right = box(2, .25f, .12f);
    world.step();
    EXPECT_GT(left->getAngularVelocity(), 0);
    EXPECT_NEAR(left->getAngularVelocity(), -right->getAngularVelocity(), 1e-6);
    world.clearWater();
    EXPECT_EQ(world.getSubmersion(1).area, 0);
}

TEST_F(Buoyancy, EquilibriumSleepsUntilSupportChanges) {
    auto* floating = box(1, .25f);
    floating->canSleep = true;
    world.step();
    floating->sleep();
    world.step();
    EXPECT_TRUE(floating->isSleeping);
    world.setWater(0, 1, 1000);
    world.step();
    EXPECT_FALSE(floating->isSleeping);
    EXPECT_GT(floating->getVelocityY(), 0);
}

// Independent midpoint quadrature across vertical strips of each rotated cut.
TEST(Displacement, ObliqueCurvedCutsMatchIntegratedSections) {
    for (auto shape : {ObjectShape::ELLIPSE, ObjectShape::CAPSULE}) {
        DisplacementHull hull;
        hull.primitive(shape, shape == ObjectShape::CAPSULE ? 1 : 2, 4);
        for (double level : {-1.3, -.2, .7, 1.3}) {
            double area = 0, mx = 0, my = 0;
            constexpr double dx = 2. / 100000;
            for (int i = 0; i < 100000; i++) {
                double x = -1 + (i + .5) * dx;
                double circle = std::sqrt(1 - x * x);
                double top = shape == ObjectShape::CAPSULE ? 1 + circle : 2 * circle;
                double bottom = std::clamp((level - .6 * x) / .8, -top, top);
                double strip = dx * (top - bottom);
                area += strip;
                mx += strip * x;
                my += strip * (top + bottom) * .5;
            }
            auto result = hull.clip(.6, .8, level);
            EXPECT_NEAR(result.area, area, 1e-6);
            EXPECT_NEAR(result.center.x, mx / area, 1e-6);
            EXPECT_NEAR(result.center.y, my / area, 1e-6);
        }
    }
}

TEST_F(Buoyancy, GravityDirectionDepthAndSubsteps) {
    world.setGravity(9.81f, 0);
    world.setWater(4, 0, 1000);
    auto* b = box(1, .25f);
    world.setVelocitySubSteps(3);
    ASSERT_TRUE(world.setBuoyancy(1, .5f, {}));
    world.step();
    EXPECT_NEAR(b->getVelocityX(), 0, 1e-6);
    EXPECT_NEAR(world.getSubmersion(1).volume, .5, 1e-6);
    EXPECT_NEAR(world.getSubmersion(1).center.x, 4.5, 1e-6);
    EXPECT_NEAR(b->getForceVelocity().x, 0, 1e-6);
    world.setGravity(0, 0);
    world.step();
    EXPECT_EQ(world.getSubmersion(1).area, 0);
}

TEST_F(Buoyancy, MixedEnrollmentAcrossLanesAndIdReuse) {
    for (int id = 1; id <= 9; ++id) {
        box(id, .25f);
        if (id % 2 == 0)
            world.clearBuoyancy(id);
    }
    world.removeObject(3);
    world.updateBodyId(9, 11);
    world.syncDefragmentedIds();
    world.step();
    for (int id : {1, 2, 4, 5, 6, 7, 8, 11}) {
        auto* b = world.getBody(id);
        float expected = id % 2 ? 0 : 9.81f / 60;
        EXPECT_NEAR(b->getVelocityY(), expected, 1e-6);
        EXPECT_NEAR(b->getForceVelocity().y, expected, 1e-6);
    }
    EXPECT_EQ(world.getSubmersion(3).area, 0);
    auto* replacement = box(3, .25f);
    world.step();
    EXPECT_NEAR(replacement->getVelocityY(), 0, 1e-6);
}
