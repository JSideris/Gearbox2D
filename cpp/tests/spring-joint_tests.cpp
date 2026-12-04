#include <gtest/gtest.h>
#include "world.h"
#include "spring-joint.h"
#include "body.h"
#include "fixture.h"
#include "debug.h"
#include "constants.h"
#include <cmath>

class SpringJointTest : public ::testing::Test {
protected:
    World world;

    emscripten_val createOptions(float x, float y, float mass = 1.0f) {
        emscripten_val options;
        options.properties["x"] = x;
        options.properties["y"] = y;
        options.properties["mass"] = mass;
        options.properties["shape"] = 1; // Circle
        options.properties["radius"] = 0.5f;
        return options;
    }

    void setupTwoBodySpring(float x1, float x2) {
        world.setGravity(0.0f, 0.0f);
        world.setTimeStep(1.0f / 60.0f);
        world.createBody(1, createOptions(x1, 0));
        world.createBody(2, createOptions(x2, 0));
        world.createSpringJoint(1, 1, 2, 0, 0, 0, 0, 2.0f, 5.0f, 0.7f);
    }

    static float centerDistance(Body* a, Body* b) {
        float dx = b->getX() - a->getX();
        float dy = b->getY() - a->getY();
        return std::sqrt(dx * dx + dy * dy);
    }
};

TEST_F(SpringJointTest, Creation) {
    world.createBody(1, createOptions(0, 0));
    world.createBody(2, createOptions(2, 0));
    
    int jointId = world.createSpringJoint(1, 1, 2, 0, 0, 0, 0, 2.0f, 5.0f, 0.7f);
    EXPECT_EQ(jointId, 1);
    
    Joint* joint = world.getJoint(1);
    ASSERT_NE(joint, nullptr);
    
    SpringJoint* spring = dynamic_cast<SpringJoint*>(joint);
    ASSERT_NE(spring, nullptr);
    EXPECT_FLOAT_EQ(spring->length, 2.0f);
    EXPECT_FLOAT_EQ(spring->frequencyHz, 5.0f);
    EXPECT_FLOAT_EQ(spring->dampingRatio, 0.7f);
}

TEST_F(SpringJointTest, PullsTogether) {
    // Two objects separated by 4 units, spring length 2 units
    world.createBody(1, createOptions(0, 0));
    world.createBody(2, createOptions(4, 0));
    
    world.createSpringJoint(1, 1, 2, 0, 0, 0, 0, 2.0f, 5.0f, 0.7f);
    
    // Step once to see velocity change
    world.step();
    
    Body* obj1 = world.getBody(1);
    Body* obj2 = world.getBody(2);
    
    // obj1 should have positive VX, obj2 should have negative VX
    EXPECT_GT(obj1->getVelocity().x, 0.0f);
    EXPECT_LT(obj2->getVelocity().x, 0.0f);
}

TEST_F(SpringJointTest, PushesApart) {
    // Two objects separated by 1 unit, spring length 2 units
    world.createBody(1, createOptions(0, 0));
    world.createBody(2, createOptions(1, 0));
    
    world.createSpringJoint(1, 1, 2, 0, 0, 0, 0, 2.0f, 5.0f, 0.7f);
    
    // Step once
    world.step();
    
    Body* obj1 = world.getBody(1);
    Body* obj2 = world.getBody(2);
    
    // obj1 should have negative VX, obj2 should have positive VX
    EXPECT_LT(obj1->getVelocity().x, 0.0f);
    EXPECT_GT(obj2->getVelocity().x, 0.0f);
}

TEST_F(SpringJointTest, Damping) {
    // Check if damping reduces velocity over time
    world.createBody(1, createOptions(0, 0, 0.0f)); // Fixed
    world.getBody(1)->type = ObjectType::FIXED_OBJECT;
    
    world.createBody(2, createOptions(4, 0, 1.0f));
    
    world.createSpringJoint(1, 1, 2, 0, 0, 0, 0, 2.0f, 2.0f, 0.1f);
    
    // Run for a bit and check velocity magnitude vs no damping
    for (int i = 0; i < 60; ++i) world.step();
    float velDamped = world.getBody(2)->getVelocity().magnitude();
    
    // Reset and try with more damping
    world.clear();
    world.createBody(1, createOptions(0, 0, 0.0f));
    world.getBody(1)->type = ObjectType::FIXED_OBJECT;
    world.createBody(2, createOptions(4, 0, 1.0f));
    world.createSpringJoint(1, 1, 2, 0, 0, 0, 0, 2.0f, 2.0f, 0.9f);
    
    for (int i = 0; i < 60; ++i) world.step();
    float velMoreDamped = world.getBody(2)->getVelocity().magnitude();
    
    EXPECT_LT(velMoreDamped, velDamped);
}

// Keep vs strip inventory: .decomposer/bugs/20260818-105244-spring-keep-vs-strip.md
TEST_F(SpringJointTest, StretchImpulseExceedsPositionCorrectionCap) {
    setupTwoBodySpring(0.0f, 4.0f);

    world.step();

    Body* obj1 = world.getBody(1);
    Body* obj2 = world.getBody(2);

    EXPECT_GT(obj1->getVelocity().x, MAX_POSITION_CORRECTION);
    EXPECT_LT(obj2->getVelocity().x, -MAX_POSITION_CORRECTION);
    EXPECT_GT(obj1->getVelocity().x - obj2->getVelocity().x, 2.0f * MAX_POSITION_CORRECTION);
}

TEST_F(SpringJointTest, StretchSettlesNearRestLength) {
    setupTwoBodySpring(0.0f, 4.0f);

    for (int i = 0; i < 60; ++i) {
        world.step();
    }

    Body* obj1 = world.getBody(1);
    Body* obj2 = world.getBody(2);
    EXPECT_NEAR(centerDistance(obj1, obj2), 2.0f, 0.25f);
}

TEST_F(SpringJointTest, CompressImpulseExceedsPositionCorrectionCap) {
    setupTwoBodySpring(0.0f, 1.0f);

    world.step();

    Body* obj1 = world.getBody(1);
    Body* obj2 = world.getBody(2);

    EXPECT_LT(obj1->getVelocity().x, -MAX_POSITION_CORRECTION);
    EXPECT_GT(obj2->getVelocity().x, MAX_POSITION_CORRECTION);
    EXPECT_GT(obj2->getVelocity().x - obj1->getVelocity().x, 2.0f * MAX_POSITION_CORRECTION);
}

TEST_F(SpringJointTest, CompressSettlesNearRestLength) {
    setupTwoBodySpring(0.0f, 1.0f);

    for (int i = 0; i < 60; ++i) {
        world.step();
    }

    Body* obj1 = world.getBody(1);
    Body* obj2 = world.getBody(2);
    EXPECT_NEAR(centerDistance(obj1, obj2), 2.0f, 0.25f);
}

TEST_F(SpringJointTest, RestLengthEditWakesSleepingBodiesAndChangesSeparation) {
    setupTwoBodySpring(0.0f, 2.0f);
    world.step();
    Body* a = world.getBody(1);
    Body* b = world.getBody(2);
    a->sleep();
    b->sleep();
    ASSERT_TRUE(a->isSleeping);
    ASSERT_TRUE(b->isSleeping);

    world.getJoint(1)->setLength(3.0f);
    for (int i = 0; i < 120; ++i) world.step();

    EXPECT_NEAR(centerDistance(a, b), 3.0f, 0.05f);
}

// Two centered springs and three equal masses. Velocities (-v/2, v, -v/2)
// isolate a single damped mode with squared frequency 3/2 times the pair's.
TEST_F(SpringJointTest, LightlyDampedModeTracksItsPhysicalPeakAndPhase) {
    constexpr double omega = 2.0 * M_PI * 1.5;
    constexpr double decay = 1.5 * 0.08 * omega;
    const double wd = std::sqrt(1.5 * omega * omega - decay * decay);
    for (int rate : {30, 60, 120}) {
        SCOPED_TRACE(rate);
        World w;
        w.setGravity(0, 0);
        w.setTimeStep(1.f / rate);
        for (int i = 0; i < 3; ++i) {
            auto o = createOptions(i - 1.f, 0.f);
            o["radius"] = 0.015f;
            o["vx"] = i == 1 ? 0.6f : -0.3f;
            o["linearDamping"] = 0.f;
            o["canSleep"] = false;
            w.createBody(i + 1, o);
            if (i) w.createSpringJoint(i, i, i + 1, 0, 0, 0, 0, 1, 1.5f, 0.08f);
        }
        double squaredError = 0, peak = 0, peakTime = 0;
        for (int frame = 1; frame <= 2 * rate; ++frame) {
            w.step();
            double t = static_cast<double>(frame) / rate;
            double reference = 0.6 * std::exp(-decay * t) * std::sin(wd * t) / wd;
            double x = w.getBody(2)->getX();
            squaredError += (x - reference) * (x - reference);
            if (t < M_PI / wd && x > peak) { peak = x; peakTime = t; }
        }
        const double tPeak = std::atan(wd / decay) / wd;
        const double exactPeak = 0.6 * std::exp(-decay * tPeak) * std::sin(wd * tPeak) / wd;
        EXPECT_NEAR(peak, exactPeak, 0.05 * exactPeak);
        EXPECT_NEAR(peakTime, tPeak, 1.0 / rate);
        EXPECT_LT(std::sqrt(squaredError / (2 * rate)), 0.003);
    }
}

TEST_F(SpringJointTest, SustainedLoadReachesHookeEquilibriumWithLimitedBias) {
    world.setTimeStep(1.f / 30);
    world.setGravity(0, 24.f);
    auto anchor = createOptions(0, 0);
    anchor["type"] = static_cast<int>(ObjectType::FIXED_OBJECT);
    anchor["radius"] = 0.02f;
    auto load = createOptions(0, 1);
    load["canSleep"] = false;
    load["linearDamping"] = 0.f;
    load["radius"] = 0.02f;
    world.createBody(1, anchor);
    world.createBody(2, load);
    world.createSpringJoint(1, 1, 2, 0, 0, 0, 0, 1, 1.5f, 0.08f);
    for (int n = 0; n < 600; ++n) world.step();
    EXPECT_NEAR(world.getBody(2)->getY() - 1.f, 24.0 / (9.0 * M_PI * M_PI), 0.001);
}

TEST_F(SpringJointTest, UndampedUnequalPairCannotAcquireEnergyOnRelease) {
    constexpr double massA = 25, massB = 1, hz = 5;
    const double stiffness = massA * massB / (massA + massB) * std::pow(2 * M_PI * hz, 2);
    for (float stretch : {0.f, 0.05f}) {
        World w;
        w.setGravity(0, 0);
        w.setTimeStep(1.f / 60);
        for (int i : {0, 1}) {
            auto o = createOptions(i ? 1.f + stretch : 0.f, 0, i ? massB : massA);
            o["radius"] = 0.02f;
            o["vx"] = i ? 0.6f : -0.024f;
            o["linearDamping"] = 0.f;
            o["canSleep"] = false;
            w.createBody(i + 1, o);
        }
        w.createSpringJoint(1, 1, 2, 0, 0, 0, 0, 1, hz, 0);
        const auto energy = [&]() {
            const Body *a = w.getBody(1), *b = w.getBody(2);
            return 0.5 * (massA * std::pow(a->getVelocityX(), 2) + massB * std::pow(b->getVelocityX(), 2)
                + stiffness * std::pow(b->getX() - a->getX() - 1.f, 2));
        };
        double previous = energy();
        const double tolerance = 3e-5 * previous;
        for (int i = 0; i < 600; ++i) {
            w.step();
            const double next = energy();
            ASSERT_LE(next, previous + tolerance) << "frame " << i << ", initial stretch " << stretch;
            previous = next;
        }
    }
}
