#include <gtest/gtest.h>
#include "world.h"
#include "body.h"
#include "fixture.h"
#include <cmath>

// Both hemisphere centers overhang this face. Its finite interior must still
// support the capsule from below, with contacts on both sides of its center.
TEST(ExteriorTerrain, HorizontalCapsuleBalancesOnNarrowSupport) {
    World world;
    world.setTimeStep(1.0f/60.0f);
    world.setGravity(0.0f,9.81f);
    emscripten_val fixed, pillar, actor;
    fixed["type"]=(int)ObjectType::FIXED_OBJECT;
    world.createBody(1,fixed);
    pillar["shape"]=(int)ObjectShape::POLYGON;
    const Vec2 vertices[]={{-.125f,0},{.125f,0},{.125f,1},{-.125f,1}};
    pillar["vertices"]["length"]=4;
    pillar["exteriorFaces"]["length"]=1;
    for(int i=0;i<4;i++){
        pillar["vertices"][i]["x"]=vertices[i].x;
        pillar["vertices"][i]["y"]=vertices[i].y;
        const Vec2 p=vertices[(i+3)%4];
        pillar["exteriorFaces"][0][i]["x"]=p.x;
        pillar["exteriorFaces"][0][i]["y"]=p.y;
    }
    world.getBody(1)->createFixture(pillar);
    actor["type"]=(int)ObjectType::DYNAMIC_OBJECT;
    actor["shape"]=(int)ObjectShape::CAPSULE;
    actor["radius"]=.18f;
    actor["height"]=1.5f;
    actor["mass"]=1.0f;
    actor["y"]=-.47f;
    actor["r"]=1.5707963f;
    actor["canSleep"]=false;
    world.createBody(2,actor);
    for(int step=0;step<120;step++)world.step();
    const Body* body=world.getBody(2);
    EXPECT_LT(std::abs(body->getX()),.125f);
    EXPECT_NEAR(body->getY(),-.18f,.03f);
    EXPECT_NEAR(body->getRotation(),1.5707963f,.05f);
    Body* ground = world.getBody(1);
    ASSERT_EQ(ground->getContactCount(), 1);
    ASSERT_GE(world.editTerrainFixture(1, ground->fixtures[0]->id, emscripten_val{}), 0);
    EXPECT_EQ(ground->getContactCount(), 0);
    EXPECT_EQ(body->getContactCount(), 0);
    for(int step=0;step<40;step++)world.step();
    EXPECT_GT(body->getY(), 0.0f);
}
