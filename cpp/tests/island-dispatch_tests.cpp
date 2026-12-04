#include <gtest/gtest.h>
#include "body.h"
#include "world.h"
#include <array>
#include <atomic>
#include <vector>

namespace {
// Starting the long chain at an endpoint also exercises island member storage growth.
constexpr int chainIdStride = 32;
void addChain(World& world, int group, int count = 2) {
    const int first = 1 + group * chainIdStride;
    for (int i = 0; i < count; ++i) {
        emscripten_val options;
        options.properties["shape"] = static_cast<int>(ObjectShape::CIRCLE);
        options.properties["radius"] = 0.2f;
        options.properties["x"] = i * 1.05f;
        options.properties["y"] = group * 4.0f;
        options.properties["vy"] = i % 2 ? 1.f : -1.f;
        options.properties["canSleep"] = false;
        world.createBody(first + i, options);
        if (i > 0) {
            world.createDistanceJoint(first + i, first + i - 1, first + i, 0, 0, 0, 0, 1);
        }
    }
}

std::array<float, 4> state(Body* body) {
    return {body->getX(), body->getY(), body->getVelocityX(), body->getVelocityY()};
}
}

static void checkIndependentChains(bool mixed) {
    World combined;
    combined.setGravity(0, 0);
    constexpr int groups = 35;
    constexpr int frames = 8;
    std::vector<std::vector<std::array<float, 4>>> expected(frames);
    std::vector<int> ids;
    for (int group = 0; group < groups; ++group) {
        World single;
        single.setGravity(0, 0);
        const int count = mixed && group == 17 ? 24 : 2;
        addChain(single, group, count);
        addChain(combined, group, count);
        for (int i = 0; i < count; ++i) ids.push_back(1 + group * chainIdStride + i);
        for (int frame = 0; frame < frames; ++frame) {
            single.step();
            for (int i = 0; i < count; ++i) {
                expected[frame].push_back(state(single.getBody(1 + group * chainIdStride + i)));
            }
        }
    }
    for (int frame = 0; frame < frames; ++frame) {
        combined.step();
        for (size_t i = 0; i < ids.size(); ++i) {
            ASSERT_EQ(expected[frame][i], state(combined.getBody(ids[i])))
                << "frame " << frame << ", body " << ids[i];
        }
    }
}

TEST(IslandDispatch, SmallChainsMatchTheirSingleIslandTrajectory) {
    checkIndependentChains(false);
}

TEST(IslandDispatch, MixedChainsMatchTheirSingleIslandTrajectory) {
    checkIndependentChains(true);
}

TEST(IslandDispatch, SingleJointWithFloorContactsKeepsBothConstraints) {
    World world;
    world.setGravity(0, -10);
    emscripten_val floor;
    floor.properties["shape"] = static_cast<int>(ObjectShape::BOX);
    floor.properties["type"] = static_cast<int>(ObjectType::FIXED_OBJECT);
    floor.properties["width"] = 20.f;
    floor.properties["height"] = 1.f;
    floor.properties["y"] = -0.5f;
    world.createBody(100, floor);
    for (int i = 0; i < 2; ++i) {
        emscripten_val ball;
        ball.properties["shape"] = static_cast<int>(ObjectShape::CIRCLE);
        ball.properties["radius"] = 0.25f;
        ball.properties["x"] = float(i);
        ball.properties["y"] = 0.25f;
        ball.properties["vx"] = i ? 2.f : -2.f;
        ball.properties["canSleep"] = false;
        world.createBody(i + 1, ball);
    }
    world.createDistanceJoint(1, 1, 2, 0, 0, 0, 0, 1.f);
    Body* a = world.getBody(1);
    Body* b = world.getBody(2);
    for (int i = 0; i < 60; ++i) {
        world.step();
        ASSERT_NEAR((b->getPosition() - a->getPosition()).magnitude(), 1.f, 0.02f);
        ASSERT_NEAR(a->getY(), 0.25f, 0.02f);
        ASSERT_NEAR(b->getY(), 0.25f, 0.02f);
    }
}

TEST(IslandDispatch, RebuildingConnectivityAfterAChainSplitsPreservesTrajectory) {
    World split, separate;
    for (World* w : {&split, &separate}) {
        w->setGravity(0, 0);
        for (int i = 1; i <= 12; ++i) {
            emscripten_val body;
            body.properties["x"] = float(i);
            body.properties["canSleep"] = false;
            w->createBody(i, body);
            if (i > 1 && (w == &split || i % 2 == 0)) {
                w->createDistanceJoint(i, i - 1, i, 0, 0, 0, 0, 1);
            }
        }
        w->step();
    }
    for (int i = 3; i <= 12; i += 2) split.removeJoint(i);
    for (int i = 1; i <= 12; ++i) {
        for (World* w : {&split, &separate}) w->getBody(i)->setVelocityY(i % 2 ? 1.f : -1.f);
    }
    for (int frame = 0; frame < 8; ++frame) {
        split.step();
        separate.step();
        for (int i = 1; i <= 12; ++i) ASSERT_EQ(state(split.getBody(i)), state(separate.getBody(i)));
    }
}

#ifdef GEARBOX_BROWSER_BENCH
TEST(IslandDispatch, StableChainsOfDifferentSizesFitAfterWarmup) {
    World world;
    world.setGravity(0, 0);
    addChain(world, 0, 3);
    addChain(world, 1, 24);
    world.step();
    const auto before = world.benchIslandsThatGrew;
    world.step();
    EXPECT_EQ(world.benchIslandsThatGrew, before);
}

TEST(IslandDispatch, IndependentChainsUseStorageProportionalToLiveMembers) {
    auto slotsAfterOneStep = [](int groups, int chainLength) {
        World world;
        world.setGravity(0, 0);
        for (int i = 0; i < groups; ++i) addChain(world, i, chainLength);
        world.step();
        return world.benchIslandMemberSlots;
    };
    for (int chainLength : {2, 3}) {
        SCOPED_TRACE(chainLength);
        for (int groups : {32, 64}) {
            SCOPED_TRACE(groups);
            const auto members = static_cast<size_t>(groups * (2 * chainLength - 1));
            const auto slots = slotsAfterOneStep(groups, chainLength);
            EXPECT_GE(slots, members);
            // Allow for vector growth and one world-sized reservation across all islands.
            EXPECT_LE(slots, 3 * members);
        }
    }
}

TEST(IslandDispatch, IndependentSingleJointsNeedNoColorConflictMasks) {
    World world;
    world.setGravity(0, 0);
    for (int group = 0; group < 35; ++group) addChain(world, group);
    world.step();
    EXPECT_EQ(world.benchJointColorMaskEntries, 0u);
}
#endif

#if defined(GEARBOX_MT) && defined(GEARBOX_BROWSER_BENCH)
TEST(IslandDispatch, SmallChainsShareWorkerTasks) {
    World world;
    world.setGravity(0, 0);
    constexpr unsigned groups = 35;
    for (unsigned group = 0; group < groups; ++group) addChain(world, group);
    const unsigned before = world.benchWorkerTasks();
    world.step();
    const unsigned completed = world.benchWorkerTasks() - before;
    EXPECT_GT(completed, 0u);
    EXPECT_LT(completed, 2 * groups);
}
#endif

TEST(IslandDispatch, NewJointJoinsPreviouslyIndependentAwakeBodies) {
    World world;
    world.setGravity(0, 0);
    for (int id : {1, 2}) {
        emscripten_val body;
        body.properties["shape"] = static_cast<int>(ObjectShape::CIRCLE);
        body.properties["radius"] = 0.2f;
        body.properties["x"] = float(id);
        body.properties["canSleep"] = false;
        world.createBody(id, body);
    }
    world.step();
    world.createDistanceJoint(1, 1, 2, 0, 0, 0, 0, 1);
    world.getBody(2)->setVelocityX(3.f);
    for (int i = 0; i < 8; ++i) world.step();
    EXPECT_NEAR(world.getBody(2)->getX() - world.getBody(1)->getX(), 1.f, 0.01f);
}

#ifdef GEARBOX_MT
TEST(IslandDispatch, BarrierDrainsAllJobsAndReportsWorkerErrors) {
    ThreadPool pool(2);
    std::atomic<int> finished{0};
    pool.enqueueJob([] { throw std::runtime_error("worker failure"); });
    pool.enqueueJob([&] { ++finished; });
    EXPECT_THROW(pool.wait(), std::runtime_error);
    EXPECT_EQ(finished.load(), 1);
    pool.enqueueJob([&] { ++finished; });
    EXPECT_NO_THROW(pool.wait());
    EXPECT_EQ(finished.load(), 2);
}
#endif

#ifdef GEARBOX_MT
TEST(IslandDispatch, IndependentSpringPreparationMatchesAfterTopologyAndAnchorEdits) {
    World combined, control;
    constexpr int bodies = 8 * 32;
    for (World* w : {&combined, &control}) {
        w->setGravity(0, 0);
        for (int i = 0; i < bodies; ++i) {
            emscripten_val options;
            options.properties["shape"] = static_cast<int>(ObjectShape::CIRCLE);
            options.properties["radius"] = 0.1f;
            options.properties["x"] = float(i % 32);
            options.properties["y"] = float(i / 32) * 3;
            options.properties["vx"] = i % 2 ? 0.5f : -0.5f;
            options.properties["canSleep"] = false;
            w->createBody(i + 1, options);
            if (i % 32) w->createSpringJoint(i, i, i + 1, 0, 0, 0, 0, 1, 5, 0.7f);
        }
    }
    // An unrelated fixed body keeps the control on the general path.
    emscripten_val fixed;
    fixed.properties["type"] = static_cast<int>(ObjectType::FIXED_OBJECT);
    fixed.properties["x"] = -100.f;
    control.createBody(900, fixed);
    for (int frame = 0; frame < 14; ++frame) {
        for (auto* w : {&combined, &control}) {
            if (frame == 4) w->createSpringJoint(800, 1, 225, 0, 0.1f, 0, 0, 21, 4, 0.8f);
            if (frame == 9) w->removeJoint(800);
            w->step();
        }
        for (int i = 1; i <= bodies; ++i) {
            ASSERT_EQ(state(combined.getBody(i)), state(control.getBody(i))) << frame << ", body " << i;
            ASSERT_EQ(combined.getBody(i)->getAngularVelocity(), control.getBody(i)->getAngularVelocity());
        }
    }
}
#endif

TEST(IslandDispatch, RigidSpringPositionCorrectionSurvivesFrequencyEdit) {
    World world, control;
    for (World* w : {&world, &control}) {
        w->setGravity(0, 0);
        for (int i = 1; i <= 2; ++i) {
            emscripten_val body;
            body.properties["x"] = 2.f * i;
            body.properties["mass"] = 1.f;
            body.properties["radius"] = 0.1f;
            body.properties["canSleep"] = false;
            w->createBody(i, body);
        }
        w->createSpringJoint(5, 1, 2, 0, 0, 0, 0, 1, 5, 0.7f);
    }
    // An unrelated distance joint exercises the ordinary position loop in the control.
    emscripten_val extra;
    extra.properties["x"] = 100.f;
    control.createBody(10, extra);
    extra.properties["x"] = 102.f;
    control.createBody(11, extra);
    control.createDistanceJoint(20, 10, 11, 0, 0, 0, 0, 2);
    for (int i = 0; i < 10; ++i) {
        for (auto* w : {&world, &control}) {
            if (i == 4) {
                w->getJoint(5)->setFrequencyHz(0);
                w->getBody(2)->setPosition(Vec2(5.f, 0));
            }
            w->step();
        }
        ASSERT_EQ(state(world.getBody(1)), state(control.getBody(1)));
        ASSERT_EQ(state(world.getBody(2)), state(control.getBody(2)));
    }
}

TEST(IslandDispatch, AlternatingSpringColorsMatchGeneralRowsAcrossEdits) {
    World compact, general;
    constexpr int count = 32;
    for (auto* world : {&compact, &general}) {
        world->setGravity(0, 0);
        for (int i = 0; i < count; ++i) {
            emscripten_val o;
            o.properties["shape"] = static_cast<int>(ObjectShape::CIRCLE);
            o.properties["radius"] = 0.1f;
            o.properties["mass"] = i % 3 ? 1.f : 2.f;
            o.properties["x"] = 0.8f * i;
            o.properties["y"] = 0.6f * i;
            o.properties["vx"] = i % 2 ? 0.38f : -0.42f;
            o.properties["vy"] = i % 3 ? 0.17f : -0.19f;
            o.properties["rs"] = 0.3f * i;
            o.properties["canSleep"] = false;
            world->createBody(i + 1, o);
            if (i) world->createSpringJoint(i, i, i + 1, 0, 0, 0, 0, 1, 3.f + i % 5, 0.7f);
        }
    }
    emscripten_val far;
    far.properties["x"] = 100.f;
    general.createBody(50, far);
    far.properties["x"] = 102.f;
    general.createBody(51, far);
    general.createDistanceJoint(80, 50, 51, 0, 0, 0, 0, 2);
    for (int frame = 0; frame < 24; ++frame) {
        for (auto* w : {&compact, &general}) {
            if (frame == 6) w->getJoint(7)->setLocalAnchorA(Vec2(0.1f, -0.2f));
            if (frame == 10) w->getJoint(7)->setLocalAnchorA(Vec2(0, 0));
            if (frame == 14) w->removeJoint(16);
            if (frame == 18) w->createSpringJoint(16, 16, 17, 0, 0, 0, 0, 1, 5, 0.7f);
            w->step();
        }
        for (int i = 1; i <= count; ++i) {
            ASSERT_EQ(state(compact.getBody(i)), state(general.getBody(i))) << frame << ", body " << i;
            ASSERT_EQ(compact.getBody(i)->getAngularVelocity(), general.getBody(i)->getAngularVelocity());
            if (Joint* j = compact.getJoint(i)) {
                const Vec2 observed = j->getReactionForce(60);
                const Vec2 expected = general.getJoint(i)->getReactionForce(60);
                ASSERT_EQ(observed.x, expected.x);
                ASSERT_EQ(observed.y, expected.y);
            }
        }
    }
}
