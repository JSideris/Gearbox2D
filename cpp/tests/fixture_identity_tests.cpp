#include <gtest/gtest.h>
#include "world.h"
#include "fixture.h"

TEST(FixtureIdentity, MixedIdsPreserveCollisionParticipants) {
    for (int first : {0, 1}) {
        for (int second : {0, 1, 2}) {
            SCOPED_TRACE(::testing::Message() << first << ", " << second);
            World world;
            world.setGravity(0, 0);
            emscripten_val body, box;
            body.properties["type"] = int(ObjectType::DYNAMIC_OBJECT);
            body.properties["mass"] = 1.f;
            box.properties["shape"] = int(ObjectShape::BOX);
            box.properties["width"] = box.properties["height"] = 1.f;
            box.properties["wantsEvents"] = true;

            world.createBody(1, body);
            int a = world.createFixture(1, first, box);
            auto* original = world.getFixtureAtIndex(a);
            ASSERT_NE(original, nullptr);
            const int originalId = original->id;
            body.properties["x"] = .99f;
            world.createBody(2, body);
            int b = world.createFixture(2, second, box);
            auto* added = world.getFixtureAtIndex(b);
            ASSERT_NE(added, nullptr);
            EXPECT_EQ(original->id, originalId);
            EXPECT_NE(originalId, added->id);
            EXPECT_EQ(world.getFixture(originalId), original);
            EXPECT_EQ(world.getFixture(added->id), added);

            world.step();
            ASSERT_GT(world.getEventCount(), 0);
            auto event = world.getEventBuffer();
            EXPECT_TRUE((event[1] == 1 && event[2] == 2) ||
                        (event[1] == 2 && event[2] == 1));
            EXPECT_EQ(event[3], event[1] == 1 ? originalId : added->id);
            EXPECT_EQ(event[4], event[2] == 1 ? originalId : added->id);
        }
    }
}
