#include "body.h"
#include "fixture.h"
#include "world.h"
#include <array>
#include <gtest/gtest.h>

namespace {
class Aerodynamics : public ::testing::Test {
protected:
    World world;
    void SetUp() override {
        world.setGravity(0, 0);
        world.setTimeStep(.125f);
        world.setAir(0, 0, 2);
    }
    Body* plate(int id, float rotation = 0) {
        emscripten_val options;
        options.properties["x"] = float(id * 20);
        options.properties["r"] = rotation;
        options.properties["shape"] = int(ObjectShape::BOX);
        options.properties["width"] = 4.f;
        options.properties["height"] = .25f;
        options.properties["mass"] = 1.f;
        options.properties["angularDamping"] = 0.f;
        world.createBody(id, options);
        world.setSilhouetteDrag(id, {});
        Body* body = world.getBody(id);
        body->setVelocityX(8);
        return body;
    }
};

TEST_F(Aerodynamics, MachUsesCurrentAtmosphereAndClampsWithoutExtrapolation) {
    auto* b = plate(1);
    ASSERT_TRUE(world.setSpeedCurve(1, true, {{.5f, 0, 1}, {1.5f, 4, 1}}));
    EXPECT_FALSE(world.setSpeedCurve(1, true, {{1, 0, 1}, {1, 2, 1}}));
    EXPECT_FALSE(world.setSpeedCurve(1, false, {{0, 0, 1}, {1, -1, 1}}));
    ASSERT_TRUE(world.setAirGrid({1, 1, {}, 1, {3, 0, 2}}, 8));
    EXPECT_FALSE(world.setAir(0, 0, 2, 0));
    b->setVelocityX(11);
    world.step();
    EXPECT_NEAR(b->getVelocityX(), 3 + 8./1.5, 1e-5);
    world.setAir(0, 0, 2, 4);
    b->setVelocityX(8);
    world.step();
    EXPECT_NEAR(b->getVelocityX(), 4, 1e-5);
    world.setAir(0, 0, 2);
    b->setVelocityX(8);
    world.step();
    EXPECT_FLOAT_EQ(b->getVelocityX(), 8);
}

TEST_F(Aerodynamics, TranslatingPanelsShareTheSameAirMultiplier) {
    auto* a = plate(1);
    auto* b = plate(2);
    ASSERT_TRUE(world.setAutomaticDrag(1, 1, 1));
    ASSERT_TRUE(world.setAutomaticDrag(2, 3, 1));
    ASSERT_TRUE(world.setSpeedCurve(1, false, {{0, 1, 1}, {16, 5, 1}}));
    world.step();
    EXPECT_FLOAT_EQ(a->getVelocityX(), b->getVelocityX());
    EXPECT_LT(a->getVelocityX(), 8);
}

TEST_F(Aerodynamics, SpeedCurveUsesRotatingPointAndFullSlip) {
    auto* a = plate(1);
    auto* b = plate(2);
    for (auto* body : {a, b}) {
        body->setVelocity({0, 0});
        body->setAngularVelocity(1);
    }
    // At (3,4) the point moves at 5 m/s, with only 4 m/s normal to the plate.
    ASSERT_TRUE(world.setDragSurfaces(1, 1, {{{3,4}, 0, 1}}, .25f));
    ASSERT_TRUE(world.setDragSurfaces(2, 2, {{{3,4}, 0, 1}}, .5f));
    ASSERT_TRUE(world.setSpeedCurve(1, false, {{4, 0, 1}, {5, 2, 1}}));
    world.step();
    EXPECT_GT(a->getVelocityX(), 0);
    EXPECT_FLOAT_EQ(a->getVelocityX(), b->getVelocityX());
    EXPECT_FLOAT_EQ(a->getVelocityY(), b->getVelocityY());
    EXPECT_FLOAT_EQ(a->getAngularVelocity(), b->getAngularVelocity());
}

TEST_F(Aerodynamics, SpeedCurveScalesLiftAndDragIndependently) {
    auto* a = plate(1);
    auto* b = plate(2);
    ASSERT_TRUE(world.setLiftingSurfaces(1, {{{}, 0, 1, {{-1, 1, 1}, {1, 1, 1}}}}));
    ASSERT_TRUE(world.setLiftingSurfaces(2, {{{}, 0, 1, {{-1, 2, 0}, {1, 2, 0}}}}));
    ASSERT_TRUE(world.setSpeedCurve(1, false, {{0, 0, 2}, {8, 0, 2}}));
    world.step();
    EXPECT_FLOAT_EQ(a->getVelocityX(), b->getVelocityX());
    EXPECT_FLOAT_EQ(a->getVelocityY(), b->getVelocityY());
    EXPECT_NEAR(std::hypot(a->getVelocityX(), a->getVelocityY()), 8, 1e-5);
}

TEST_F(Aerodynamics, AirCurveLeavesWetPressureIntactAndResetsOnReplacement) {
    auto* a = plate(1);
    auto* b = plate(2);
    world.setGravity(0, 1);
    ASSERT_TRUE(world.setWater(0, 0, 2, true));
    world.setAir(0, 0, 0);
    ASSERT_TRUE(world.setAutomaticDrag(1, 1, 1));
    ASSERT_TRUE(world.setAutomaticDrag(2, 1, 1));
    ASSERT_TRUE(world.setSpeedCurve(1, false, {{0, 0, 1}, {10, 0, 1}}));
    world.step();
    EXPECT_LT(a->getVelocityX(), 8);
    EXPECT_FLOAT_EQ(a->getVelocityX(), b->getVelocityX());
    EXPECT_FLOAT_EQ(a->getAngularVelocity(), b->getAngularVelocity());
    world.clearWater();
    world.setAir(0, 0, 2);
    ASSERT_TRUE(world.setAutomaticDrag(1, 1, 1));
    world.step();
    EXPECT_FLOAT_EQ(a->getVelocityX(), b->getVelocityX());
}

TEST_F(Aerodynamics, ProjectedAreaAcrossSimdLanesAndSubsteps) {
    world.setVelocitySubSteps(4);
    for (int i = 1; i <= 7; ++i) plate(i, i % 2 ? 0 : 1.570796327f);
    world.step();
    for (int i = 1; i <= 7; ++i) {
        Body* body = world.getBody(i);
        EXPECT_NEAR(body->getVelocityX(), 8.f / (1 + (i % 2 ? .25f : 4.f)), 2e-5f);
        EXPECT_LT(body->getForceVelocity().x, 0);
        EXPECT_FLOAT_EQ(body->getAngularVelocity(), 0);
    }
}

TEST_F(Aerodynamics, RelativeWindVacuumAndGalileanShift) {
    auto* body = plate(1);
    for (float shift : {0.f, 20.f, -12.f}) {
        world.setAir(shift, 4, 2);
        body->setVelocity({shift, 4});
        world.step();
        EXPECT_FLOAT_EQ(body->getVelocityX(), shift);
        EXPECT_FLOAT_EQ(body->getVelocityY(), 4);
        body->setVelocityX(shift + 8);
        world.step();
        EXPECT_NEAR(body->getVelocityX() - shift, 6.4f, 2e-6f);
    }
    world.setAir(-42, 17, 0);
    body->setVelocity({8, 4});
    world.step();
    EXPECT_FLOAT_EQ(body->getVelocityX(), 8);
    EXPECT_FLOAT_EQ(body->getVelocityY(), 4);
}

TEST_F(Aerodynamics, GustWakesSleepingBodyAndDragCannotReverseAirspeed) {
    auto* body = plate(1);
    body->sleep();
    world.step();
    EXPECT_TRUE(body->isSleeping);
    world.setAir(6, 0, 1e12f);
    world.step();
    EXPECT_FALSE(body->isSleeping);
    EXPECT_GT(body->getVelocityX(), 5.99f);
    EXPECT_LE(body->getVelocityX(), 6);
}

TEST_F(Aerodynamics, EnrollmentIsPerLaneAndSurvivesCompaction) {
    for (int i = 1; i <= 7; ++i) {
        auto* body = plate(i);
        body->setDamping(2);
        if (i % 2 == 0) world.disableAerodynamics(i);
    }
    world.removeObject(1);
    world.updateBodyId(7, 11);
    world.syncDefragmentedIds();
    world.step();
    for (int id : {2, 3, 4, 5, 6, 11}) {
        EXPECT_NEAR(world.getBody(id)->getVelocityX(), id % 2 ? 6.4f : 6.f, 1e-6f);
    }
    world.disableAerodynamics(11);
    world.step();
    EXPECT_NEAR(world.getBody(11)->getVelocityX(), 4.8f, 1e-6f);
}

TEST_F(Aerodynamics, ExternalForcesAndImpulseShareTheExistingForceAccounting) {
    auto* body = plate(1);
    body->setVelocityX(0);
    body->setMass(2);
    const int idx = body->worldIndex;
    world.liveBodyFloatData[GET_BODY_FDATA_INDEX(idx, BODY_FDATA_NIX)] = 16;
    world.liveBodyFloatData[GET_BODY_FDATA_INDEX(idx, BODY_FDATA_NFY)] = 8;
    world.step();
    // Post-impulse speed 8, mass 2, frontal area 0.25. Only the forces enter KRB.
    const float expected = 8.f / 1.125f;
    EXPECT_FLOAT_EQ(body->getVelocityX(), expected);
    EXPECT_NEAR(body->getForceVelocity().x, expected - 8, 3e-7f);
    EXPECT_FLOAT_EQ(body->getVelocityY(), .5f);
    EXPECT_FLOAT_EQ(body->getForceVelocity().y, .5f);
}

TEST_F(Aerodynamics, SamplesGridAtEachSubstep) {
    ASSERT_TRUE(world.setAirGrid({2, 1, {20, 0}, 1, {8, 0, 2, 0, 0, 2}}));
    world.setVelocitySubSteps(2);
    world.setTimeStep(.25f);
    Body* body = plate(1);
    world.step();
    // First substep coasts one metre with the wind, second samples still air.
    EXPECT_NEAR(body->getVelocityX(), 6.4f, 1e-6f);
    EXPECT_NEAR(body->getX(), 21.8f, 2e-6f);
}
}

#ifdef GEARBOX_AERO_TEST
TEST_F(Aerodynamics, PolygonCompoundRebuildsOncePerBatchAndReusesAcrossSubsteps) {
    Body* body = plate(1);
    emscripten_val box;
    box.properties["shape"] = int(ObjectShape::BOX);
    box.properties["width"] = 1.f;
    box.properties["height"] = .25f;
    for (int id = 2; id <= 4; ++id) world.createFixture(1, id, box, false);
    world.setVelocitySubSteps(4);
    world.step();
    EXPECT_NEAR(body->getVelocityX(), 6.4f, 2e-5f);
    EXPECT_EQ(world.aeroTestEntry(1).hullBuilds, 1);
    EXPECT_EQ(world.aeroTestEntry(1).hull.size(), 4u);
    body->setRotation(.3f);
    world.setAir(-1, .5f, 1);
    world.step();
    EXPECT_EQ(world.aeroTestEntry(1).hullBuilds, 1);
    body->setRotation(0);
    world.setAir(0, 0, 2);
    body->setVelocity({8, 0});
    for (int id = 2; id <= 4; ++id) {
        int index = world.getFixture(id)->worldIndex;
        world.liveFixtureFloatData[GET_FIXTURE_FDATA_INDEX(index, FIXTURE_FDATA_H)] = 2.f;
        world.invalidateAerodynamicGeometry(1);
    }
    EXPECT_EQ(world.aeroTestEntry(1).hullBuilds, 1);
    world.step();
    EXPECT_EQ(world.aeroTestEntry(1).hullBuilds, 2);
    EXPECT_NEAR(body->getVelocityX(), 8.f / 3, 2e-5f);
}

TEST_F(Aerodynamics, OffsetRotatedThinPiecesMatchFixtureExtrema) {
    emscripten_val options;
    options["mass"] = 1.f;
    world.createBody(1, options);
    for (int i = 0; i < 6; ++i) {
        emscripten_val piece;
        piece["shape"] = int(i % 2 ? ObjectShape::POLYGON : ObjectShape::BOX);
        piece["localX"] = 100000.f + i;
        piece["localY"] = -100000.f + (i % 3);
        piece["localR"] = .33f * i;
        piece["width"] = 3.f;
        piece["height"] = .01f;
        piece["vertices"]["length"] = 3;
        for (int j = 0; j < 3; ++j) {
            piece["vertices"][j]["x"] = float(j-1);
            piece["vertices"][j]["y"] = j == 1 ? .01f : 0.f;
        }
        world.createFixture(1, i+1, piece, false);
    }
    world.setSilhouetteDrag(1, {});
    world.getBody(1)->setRotation(.75f);
    for (int i = 0; i < 65536; ++i) {
        double angle = i * (2 * std::acos(-1.)/65536);
        Vec2 normal{float(std::cos(angle)), float(std::sin(angle))};
        auto reference = world.aeroTestWidth(1, normal, false);
        ASSERT_NEAR(world.aeroTestWidth(1, normal, true), reference, 1e-5 * reference);
    }
    EXPECT_EQ(world.aeroTestEntry(1).hullBuilds, 1u);
    emscripten_val wider;
    wider["vertices"]["length"] = 3;
    for (int i = 0; i < 3; ++i) {
        wider["vertices"][i]["x"] = i == 0 ? -10.f : 10.f;
        wider["vertices"][i]["y"] = i == 2 ? 2.f : 0.f;
    }
    world.getFixture(2)->setPolygonGeometry(wider);
    EXPECT_NEAR(world.aeroTestWidth(1, {1,0}, true), world.aeroTestWidth(1, {1,0}, false), 1e-5);
    EXPECT_EQ(world.aeroTestEntry(1).hullBuilds, 2u);
}

TEST_F(Aerodynamics, EligibilityFollowsSolidGeometryAndProxyEdits) {
    plate(1);
    emscripten_val piece;
    piece["shape"] = int(ObjectShape::BOX);
    piece["width"] = 1.f;
    piece["height"] = 1.f;
    for (int id = 2; id <= 4; ++id) world.createFixture(1, id, piece, false);
    auto cached = [&] {
        world.aeroTestWidth(1, {0,1}, true);
        return !world.aeroTestEntry(1).hull.empty();
    };
    EXPECT_TRUE(cached());
    world.getFixture(4)->setSensor(true);
    EXPECT_FALSE(cached());
    world.getFixture(4)->setSensor(false);
    EXPECT_TRUE(cached());
    for (auto shape : {ObjectShape::AABB, ObjectShape::CIRCLE, ObjectShape::ELLIPSE, ObjectShape::CAPSULE}) {
        piece["shape"] = int(shape);
        const int id = 10 + int(shape);
        world.createFixture(1, id, piece, false);
        EXPECT_FALSE(cached());
        world.getFixture(id)->setSensor(true);
        EXPECT_TRUE(cached());
    }
    world.setAerodynamics(1, {1,1,ObjectShape::BOX,1,1});
    EXPECT_FALSE(cached());
    world.disableAerodynamics(1);
    world.setSilhouetteDrag(1, {});
    EXPECT_TRUE(cached());
}
#endif

TEST_F(Aerodynamics, MirroredSurfaceReversesPitchAndPreservesLinearLoad) {
    for (int id = 1; id <= 7; ++id) {
        plate(id);
        ASSERT_TRUE(world.setDragSurfaces(id, 1, {{{0, float(id % 2 ? 1 : -1)}, 0, 1}}));
    }
    world.step();
    auto* first = world.getBody(1);
    ASSERT_GT(first->getAngularVelocity(), 0);
    ASSERT_LT(first->getVelocityX(), 8);
    for (int id = 2; id <= 7; ++id) {
        auto* b = world.getBody(id);
        EXPECT_FLOAT_EQ(b->getVelocityX(), first->getVelocityX());
        EXPECT_FLOAT_EQ(b->getAngularVelocity(), (id % 2 ? 1 : -1) * first->getAngularVelocity());
    }
}

TEST_F(Aerodynamics, RotatingTheWholeFlowRotatesForceAndPreservesPitch) {
    auto* a = plate(1);
    auto* b = plate(2, 1.570796327f);
    b->setVelocity({0, 8});
    for (int id : {1, 2}) {
        world.getBody(id)->setAngularVelocityInternal(2);
        ASSERT_TRUE(world.setDragSurfaces(id, 1, {{{1, 2}, .4f, 1}, {{-1, 0}, -.7f, 2}}));
    }
    world.step();
    EXPECT_NEAR(b->getVelocityX(), -a->getVelocityY(), 2e-6);
    EXPECT_NEAR(b->getVelocityY(), a->getVelocityX(), 2e-6);
    EXPECT_NEAR(b->getAngularVelocity(), a->getAngularVelocity(), 2e-6);
    EXPECT_NE(a->getAngularVelocity(), 2);
}

TEST_F(Aerodynamics, SpinningOutlineMatchesConstantGridAcrossItsBoundary) {
    auto* body = plate(1, .73f);
    ASSERT_TRUE(world.setAutomaticDrag(1, 1, 2));
    world.setAir(-2, 3, 4);
    auto step = [&] {
        body->setPosition({20, 0});
        body->setRotation(.73f);
        body->setVelocity({8, -1});
        body->setAngularVelocityInternal(5);
        world.step();
    };
    step();
    const Vec2 velocity = body->getVelocity();
    const float spin = body->getAngularVelocity();
    ASSERT_TRUE(world.setAirGrid({2, 1, {20, 0}, 1, {-2, 3, 4, -2, 3, 4}}));
    step();
    EXPECT_NEAR(body->getVelocityX(), velocity.x, 2e-6);
    EXPECT_NEAR(body->getVelocityY(), velocity.y, 2e-6);
    EXPECT_NEAR(body->getAngularVelocity(), spin, 2e-6);
}

TEST(AirGridSampling, InterpolatesAlongEdgesAndClampsOutsideCorners) {
    const AirGrid grid{2, 2, {10, 20}, 2,
        {0, 0, 0, 2, 4, 2, 4, 8, 4, 6, 12, 6}};
    const auto edge = grid.sample({13, 21});
    EXPECT_FLOAT_EQ(edge.velocity.x, 4);
    EXPECT_FLOAT_EQ(edge.velocity.y, 8);
    EXPECT_FLOAT_EQ(edge.density, 4);
    EXPECT_FLOAT_EQ(grid.sample({9, 19}).density, 0);
    EXPECT_FLOAT_EQ(grid.sample({12, 22}).density, 6);
}

TEST_F(Aerodynamics, GrazingPlateDissipatesEnergyBetweenSampleAngles) {
    // Incidence where interpolating the study's 64 angular loads added energy.
    auto* body = plate(1);
    world.setTimeStep(1.f / 60);
    world.setAir(0, 0, 50);
    ASSERT_TRUE(world.setDragSurfaces(1, 12, {{{0, 0}, .021f, 1}}));
    const double angle = 1.5922720578252956;
    body->setVelocity({float(10 * std::cos(angle)), float(10 * std::sin(angle))});
    auto speedSquared = [&] {
        const auto v = body->getVelocity();
        return double(v.x) * v.x + double(v.y) * v.y;
    };
    const double initial = speedSquared();
    world.step();
    EXPECT_LT(speedSquared(), initial);
    EXPECT_FLOAT_EQ(body->getAngularVelocity(), 0);
}

TEST_F(Aerodynamics, DenseAirAndMultipleSurfacesDissipateTranslationAndSpin) {
    auto* body = plate(1);
    body->setAngularVelocityInternal(-3);
    world.setAir(0, 0, 1e12f);
    std::vector<DragSurface> surfaces(4, {{0, 5}, 0, 2});
    surfaces.push_back({{-1, .5f}, .9f, 2});
    ASSERT_TRUE(world.setDragSurfaces(1, 1, surfaces));
    auto energy = [&] {
        return body->getVelocity().magnitudeSquared() / body->getInverseMass() +
            std::pow(body->getAngularVelocity(), 2) / body->getInverseInertia();
    };
    double initial = energy(), previous = initial;
    for (int i = 0; i < 80; ++i) {
        world.step();
        double current = energy();
        EXPECT_LE(current, previous + 1e-5);
        previous = current;
    }
    EXPECT_LT(previous, initial * .8);
}

TEST_F(Aerodynamics, OppositeLocalWindsWakeSleepingBodyWithPureTorque) {
    auto* body = plate(1);
    body->setVelocity({});
    ASSERT_TRUE(world.setDragSurfaces(1, 1, {{{0,-1},0,1}, {{0,1},0,1}}));
    body->sleep();
    world.step();
    ASSERT_TRUE(body->isSleeping);
    ASSERT_TRUE(world.setAirGrid({1,2,{20,-1},2,{4,0,2,-4,0,2}}));
    world.step();
    EXPECT_FALSE(body->isSleeping);
    EXPECT_FLOAT_EQ(body->getVelocityX(), 0);
    EXPECT_GT(body->getAngularVelocity(), 0);
}

TEST_F(Aerodynamics, RotatingPointCoMovingWithAirFeelsNoLoad) {
    auto* body = plate(1);
    body->setAngularVelocityInternal(4);
    ASSERT_TRUE(world.setDragSurfaces(1, 1, {{{0, 2}, 0, 1}}));
    world.step(); // 8 m/s translation exactly cancels the point's -8 m/s from spin.
    EXPECT_FLOAT_EQ(body->getVelocityX(), 8);
    EXPECT_FLOAT_EQ(body->getAngularVelocity(), 4);
}

TEST_F(Aerodynamics, SplittingAPlatePreservesItsImpulseInDenseAir) {
    auto* one = plate(1);
    auto* four = plate(2);
    world.setAir(0, 0, 1e9);
    ASSERT_TRUE(world.setDragSurfaces(1, 1, {{{0, 3}, 0, 4}}));
    ASSERT_TRUE(world.setDragSurfaces(2, 1, std::vector<DragSurface>(4, {{0, 3}, 0, 1})));
    world.step();
    EXPECT_FLOAT_EQ(one->getVelocityX(), four->getVelocityX());
    EXPECT_FLOAT_EQ(one->getAngularVelocity(), four->getAngularVelocity());
    const float pointSpeed = four->getVelocityX() - 3 * four->getAngularVelocity();
    EXPECT_NEAR(pointSpeed, 0, 2e-6);
}

#ifdef GEARBOX_AERO_TEST
TEST_F(Aerodynamics, AutomaticOutlineExcludesSealedCavityAndReusesGeometry) {
    emscripten_val options;
    options["mass"] = 1.f;
    world.createBody(1, options);
    auto box = [&](int id, float x, float y, float w, float h) {
        emscripten_val f;
        f["shape"] = int(ObjectShape::BOX);
        f["width"] = w; f["height"] = h;
        f["localX"] = x; f["localY"] = y;
        world.createFixture(1, id, f, false);
    };
    box(1, 0, -1.5, 4, 1);
    box(2, 0, 1.5, 4, 1);
    box(3, -1.5, 0, 1, 2);
    box(4, 1.5, 0, 1, 2);
    ASSERT_TRUE(world.setAutomaticDrag(1, 1, 1));
    world.setVelocitySubSteps(4);
    world.step();
    auto perimeter = [&] {
        double length = 0;
        for (auto panel : world.aeroTestEntry(1).surfaces) length += panel.area;
        return length;
    };
    EXPECT_NEAR(perimeter(), 16, 1e-6);
    EXPECT_EQ(world.aeroTestEntry(1).surfaces.size(), 8u);
    ASSERT_TRUE(world.setAutomaticDrag(1, 2, 3));
    world.step();
    EXPECT_EQ(world.aeroTestEntry(1).outlineBuilds, 1u);
    world.getFixture(3)->setSensor(true);
    world.step();
    EXPECT_NEAR(perimeter(), 22, 1e-6);
    EXPECT_EQ(world.aeroTestEntry(1).outlineBuilds, 2u);
    for (int id : {1, 2, 4}) world.getFixture(id)->setSensor(true);
    world.step();
    EXPECT_TRUE(world.aeroTestEntry(1).surfaces.empty());
    EXPECT_FALSE(world.aeroTestEntry(1).useSilhouette);
}

TEST_F(Aerodynamics, AutomaticBroadsidePressureUsesOneFaceAndDepth) {
    auto* b = plate(1);
    ASSERT_TRUE(world.setAerodynamics(1, {1, 2}));
    world.setTimeStep(.00001f);
    world.step();
    // rho/2 = 1; exposed height .25 m, depth 2 m, speed 8 m/s.
    EXPECT_NEAR((8.-b->getVelocityX())/.00001, 32, .05);
    EXPECT_NEAR(b->getAngularVelocity(), 0, 1e-8);
}
#endif

#ifdef GEARBOX_AERO_TEST
TEST_F(Aerodynamics, AutomaticDenseAirDissipatesCombinedTranslationAndSpin) {
    auto* b = plate(1);
    ASSERT_TRUE(world.setAutomaticDrag(1, 3, 2));
    world.setAir(0, 0, 1e10f);
    b->setAngularVelocityInternal(-5);
    auto energy = [&] {
        return b->getVelocity().magnitudeSquared()/b->getInverseMass() +
               std::pow(b->getAngularVelocity(), 2)/b->getInverseInertia();
    };
    double initial = energy(), previous = initial;
    for (int i=0; i<30; ++i) {
        world.step();
        const double current = energy();
        EXPECT_LE(current, previous+1e-6);
        previous = current;
    }
    EXPECT_LT(previous, initial*.5);
}

TEST_F(Aerodynamics, CurvedCompoundRebuildsPressureAfterSensorEdit) {
    auto* b = plate(1);
    emscripten_val disk;
    disk["shape"] = int(ObjectShape::CIRCLE);
    disk["radius"] = .5f;
    const int id = 99;
    world.createFixture(1, id, disk, false);
    ASSERT_TRUE(world.setAutomaticDrag(1, 1, 1));
    world.step();
    EXPECT_FALSE(world.aeroTestEntry(1).useSilhouette);
    EXPECT_NEAR(b->getAngularVelocity(), 0, 1e-5);
    EXPECT_GT(world.aeroTestEntry(1).surfaces.size(), 8u);
    world.getFixture(id)->setSensor(true);
    world.step();
    EXPECT_FALSE(world.aeroTestEntry(1).useSilhouette);
    EXPECT_EQ(world.aeroTestEntry(1).surfaces.size(), 8u);
}
#endif

#ifdef GEARBOX_AERO_TEST
TEST_F(Aerodynamics, ResolvableSlotKeepsBothFacingWallsExposed) {
    emscripten_val options;
    options["mass"] = 1.f;
    world.createBody(1, options);
    for (int i = 0; i < 2; ++i) {
        emscripten_val f;
        f["shape"] = int(ObjectShape::BOX);
        f["width"] = 2.f; f["height"] = 2.f;
        f["localX"] = (i ? 1.f : -1.f)*1.00005f;
        world.createFixture(1, i+1, f, false);
    }
    ASSERT_TRUE(world.setAutomaticDrag(1, 1, 1));
    world.step();
    double perimeter = 0;
    for (auto p : world.aeroTestEntry(1).surfaces) perimeter += p.area;
    EXPECT_NEAR(perimeter, 16., 1e-6);
}
#endif

#ifdef GEARBOX_AERO_TEST
TEST_F(Aerodynamics, EnclosedCircularBallastPreservesExteriorPitch) {
    // Native fixture coordinates are relative to the chosen mass center.
    emscripten_val options;
    options["mass"] = 1.f;
    world.createBody(1, options);
    auto* b = world.getBody(1);
    emscripten_val box;
    box["shape"] = int(ObjectShape::BOX);
    box["width"] = 4.f;
    box["height"] = .25f;
    box["localX"] = -.25f;
    world.createFixture(1, 1, box, false);
    emscripten_val disk;
    disk["shape"] = int(ObjectShape::CIRCLE);
    disk["radius"] = .1f;
    disk["localX"] = 1.f;
    disk["localY"] = .02f;
    world.createFixture(1, 99, disk, false);
    ASSERT_TRUE(world.setAutomaticDrag(1, 1, 1));
    b->recomputeInverseInertia();
    b->setVelocity({0, 8});
    world.step();
    double perimeter = 0;
    for (auto p : world.aeroTestEntry(1).surfaces)
        perimeter += p.area;
    EXPECT_NEAR(perimeter, 8.5, 1e-5);
    EXPECT_GT(b->getAngularVelocity(), 0);
}

TEST_F(Aerodynamics, ExposedDiskArcsFollowOverlapThroughTangency) {
    // Facing coarse chord midpoints hide a shallow lens if topology is
    // computed at pressure quadrature resolution. Include duplicate solids.
    const double pi = std::acos(-1.), angle = pi / 16;
    int id = 0;
    for (float d : {0.f, 1.f, 1.98f, 1.9999f, 2.f, 2.0001f}) {
        emscripten_val options;
        options["mass"] = 1.f;
        options["x"] = float(++id * 12);
        world.createBody(id, options);
        for (int i = 0; i < 3; ++i) {
            emscripten_val disk;
            disk["shape"] = int(ObjectShape::CIRCLE);
            disk["radius"] = 1.f;
            disk["localX"] = float((i ? d : 0) * std::cos(angle));
            disk["localY"] = float((i ? d : 0) * std::sin(angle));
            world.createFixture(id, 10 * id + i, disk, false);
        }
        ASSERT_TRUE(world.setAutomaticDrag(id, 1, 1));
        world.step();
        double perimeter = 0;
        for (auto p : world.aeroTestEntry(id).surfaces)
            perimeter += p.area;
        EXPECT_NEAR(perimeter, 4 * (pi - std::acos(std::min(1., d * .5))), .003) << d;
    }
}

TEST_F(Aerodynamics, MixedUnionExcludesSealedCavityAndInternalSeams) {
    emscripten_val options;
    options["mass"] = 1.f;
    world.createBody(1, options);
    auto add = [&](int id, ObjectShape shape, float x, float y, float w, float h) {
        emscripten_val f;
        f["shape"] = int(shape);
        f["width"] = w;
        f["height"] = h;
        if (shape == ObjectShape::CAPSULE)
            f["radius"] = w * .5f;
        f["localX"] = x;
        f["localY"] = y;
        world.createFixture(1, id, f, false);
    };
    for (int i = 0; i < 2; ++i) {
        add(i + 1, ObjectShape::CAPSULE, i ? 1.5f : -1.5f, 0, 1, 4);
        add(i + 3, ObjectShape::BOX, 0, i ? 1.5f : -1.5f, 3, 1);
    }
    add(5, ObjectShape::ELLIPSE, 0, 0, 1, .5);
    ASSERT_TRUE(world.setAutomaticDrag(1, 1, 1));
    world.step();
    auto perimeter = [&] {
        double sum = 0;
        for (auto p : world.aeroTestEntry(1).surfaces)
            sum += p.area;
        return sum;
    };
    EXPECT_NEAR(perimeter(), 12 + std::acos(-1.), .003);
    world.getFixture(3)->setSensor(true);
    world.step();
    EXPECT_GT(perimeter(), 22.);
}
#endif

#ifdef GEARBOX_AERO_TEST
TEST_F(Aerodynamics, RotatedEllipseAndPolygonMatchExposedPressureIntegral) {
    emscripten_val options;
    options["mass"] = 1.f;
    world.createBody(1, options);
    emscripten_val polygon;
    polygon["shape"] = int(ObjectShape::POLYGON);
    polygon["vertices"]["length"] = 4;
    for (int i = 0; i < 4; ++i) {
        polygon["vertices"][i]["x"] = i == 0 || i == 3 ? -4.f : 0.f;
        polygon["vertices"][i]["y"] = i < 2 ? -3.f : 3.f;
    }
    world.createFixture(1, 1, polygon, false);
    constexpr float angle = .41f;
    emscripten_val ellipse;
    ellipse["shape"] = int(ObjectShape::ELLIPSE);
    ellipse["width"] = 4.f;
    ellipse["height"] = 2.f;
    ellipse["localR"] = angle;
    world.createFixture(1, 2, ellipse, false);
    ASSERT_TRUE(world.setAutomaticDrag(1, 1, 1));
    world.step();

    // Unit translation along +x. The two remaining vertical face segments
    // cancel in pitch. Independently integrate the ellipse where x > 0.
    const double c = std::cos(double(angle)), s = std::sin(double(angle));
    double force = 6 - 2 / std::hypot(s / 2, c), moment = 0;
    constexpr int n = 65536;
    const double step = 2 * std::acos(-1.) / n;
    for (int i = 0; i < n; ++i) {
        const double t = (i + .5) * step, u = std::cos(t), v = std::sin(t);
        const double x = 2 * u * c - v * s, y = 2 * u * s + v * c;
        const double ds = std::hypot(u, 2 * v);
        const double nx = (u * c - 2 * v * s) / ds, ny = (u * s + 2 * v * c) / ds;
        if (x <= 0 || nx <= 0)
            continue;
        force += nx * nx * nx * ds * step;
        moment += nx * nx * (x * ny - y * nx) * ds * step;
    }
    double actualForce = 0, actualMoment = 0;
    for (auto p : world.aeroTestEntry(1).surfaces) {
        if (p.nx <= 0)
            continue;
        actualForce += p.nx * p.nx * p.nx * p.area;
        actualMoment += p.nx * p.nx * p.lever * p.area;
    }
    EXPECT_NEAR(actualForce, force, .03);
    EXPECT_NEAR(actualMoment, moment, .03);
}
#endif

TEST_F(Aerodynamics, WaterlineTracksWetLengthAndCenterOfPressureThroughEntryAndExit) {
    Body* b = plate(1);
    b->setGravityScale(0);
    world.setGravity(0, 1);
    world.setAir(0, 0, 0);
    ASSERT_TRUE(world.setAutomaticDrag(1, 1, 1));
    // The advancing face spans [-1/8,1/8]. With density 2 and speed 1,
    // pressure is one. Both force and moment share the same drag denominator.
    const double ii = b->getInverseInertia();
    for (int direction : {1, -1}) {
        for (int i = -20; i <= 20; ++i) {
            const double level = direction * i / 128.;
            ASSERT_TRUE(world.setWater(0, level, 2, true));
            b->setPosition({20, 0});
            b->setRotation(0);
            b->setVelocity({1, 0});
            b->setAngularVelocity(0);
            world.step();
            const double low = std::clamp(level, -.125, .125);
            const double length = .125 - low;
            const double rate = length + ii * (std::pow(.125, 3) - std::pow(low, 3)) / 3;
            const double impulse = .125 * length / (1 + .125 * rate);
            EXPECT_NEAR(b->getVelocityX(), 1 - impulse, 2e-6);
            EXPECT_NEAR(b->getAngularVelocity(), ii * impulse * (.125 + low) / 2, 2e-7);
        }
    }
}

TEST_F(Aerodynamics, WaterCurrentReplacesGridOnlyBelowRotatedPlaneAndCanBeCleared) {
    Body* b = plate(1);
    b->setGravityScale(0);
    world.setGravity(-2, 0);
    ASSERT_TRUE(world.setAirGrid({1, 1, {}, 1, {0, 4, 2}}));
    ASSERT_TRUE(world.setAutomaticDrag(1, 1, 1));
    b->setVelocity({0, 4});
    ASSERT_TRUE(world.setWater(30, 0, 1000)); // default is hydrostatics only
    world.step();
    EXPECT_FLOAT_EQ(b->getVelocityY(), 4);
    ASSERT_TRUE(world.setWater(30, 0, 1000, true, 0, 4));
    world.step();
    EXPECT_FLOAT_EQ(b->getVelocityY(), 4);
    ASSERT_TRUE(world.setWater(20, 0, 1000, true));
    world.step();
    EXPECT_LT(b->getVelocityY(), 4);
    EXPECT_GT(b->getAngularVelocity(), 0);
    world.clearWater();
    b->setRotation(0);
    b->setVelocity({0, 4});
    b->setAngularVelocity(0);
    world.step();
    EXPECT_FLOAT_EQ(b->getVelocityY(), 4);
    EXPECT_FLOAT_EQ(b->getAngularVelocity(), 0);
}

TEST_F(Aerodynamics, GrazingWaterCutsDiskBetweenSamplesWithoutPressureSpin) {
    emscripten_val options;
    options["shape"] = int(ObjectShape::CIRCLE);
    options["radius"] = 1.f;
    options["mass"] = 1.f;
    options["r"] = .09f;
    world.createBody(1, options);
    auto* b = world.getBody(1);
    b->setGravityScale(0);
    b->setVelocity({0, 1});
    world.setGravity(0, 1);
    world.setAir(0, 0, 0);
    ASSERT_TRUE(world.setAutomaticDrag(1, 1, 1));
    ASSERT_TRUE(world.setWater(0, .999f, 2, true));
    world.step();
    // Both intersections lie in one curved sample, whose midpoint is dry.
    const double length = 2 * std::acos(double(.999f));
    EXPECT_NEAR(b->getVelocityY(), 1 / (1 + .125 * length), .0004);
    EXPECT_EQ(b->getAngularVelocity(), 0);
}

TEST_F(Aerodynamics, CombinedAirAndWaterPressureRemainPassiveAtHighDensity) {
    Body* b = plate(1, .51f);
    b->setGravityScale(0);
    world.setGravity(0, 1);
    world.setAir(0, 0, 1e6f);
    ASSERT_TRUE(world.setWater(0, 0, 1e9f, true));
    ASSERT_TRUE(world.setAutomaticDrag(1, 1, 1));
    b->setVelocity({3, -4});
    b->setAngularVelocity(7);
    auto energy = [&] {
        return b->getVelocity().magnitudeSquared() + std::pow(b->getAngularVelocity(), 2) / b->getInverseInertia();
    };
    double before = energy();
    world.step();
    EXPECT_LT(energy(), before);
}

TEST_F(Aerodynamics, ObliqueWaterEntryAndEmergenceHaveContinuousForceAndPitch) {
    auto* b = plate(1, .43f);
    b->setGravityScale(0);
    world.setGravity(0, 1);
    ASSERT_TRUE(world.setAutomaticDrag(1, 1, 1));
    auto response = [&](float level, float direction) {
        world.setWater(0, level, 1000, true);
        b->setPosition({20, 0});
        b->setRotation(.43f);
        b->setVelocity({2, direction});
        b->setAngularVelocity(.4f);
        world.step();
        return std::array<double, 3>{b->getVelocityX(), b->getVelocityY(), b->getAngularVelocity()};
    };
    // Halving the spacing must shrink the largest jump. Point classification
    // instead gives a fixed jump whenever a quadrature point changes medium.
    for (float direction : {-1.f, 1.f}) {
        auto maxJump = [&](int count) {
            auto last = response(-1, direction);
            double jump = 0;
            for (int i = 1; i <= count; ++i) {
                auto next = response(-1 + 2.f * i / count, direction);
                for (int j = 0; j < 3; ++j)
                    jump = std::max(jump, std::abs(next[j] - last[j]));
                last = next;
            }
            return jump;
        };
        EXPECT_LT(maxJump(4096), .75 * maxJump(2048));
    }
}

TEST_F(Aerodynamics, IdenticalMediaPreserveMixedOutlineLoadsAcrossFixtureEdits) {
    emscripten_val options;
    options["shape"] = int(ObjectShape::CAPSULE);
    options["radius"] = .5f;
    options["height"] = 3.f;
    options["mass"] = 2.f;
    world.createBody(1, options);
    auto* b = world.getBody(1);
    b->setGravityScale(0);
    world.setGravity(0, 1);
    ASSERT_TRUE(world.setAutomaticDrag(1, 1, 1));
    auto response = [&](bool split) {
        world.setWater(0, .15f, 2, split);
        b->setPosition({0, 0});
        b->setRotation(.41f);
        b->setVelocity({2, 1});
        b->setAngularVelocity(0);
        world.step();
        return std::array<double, 3>{b->getVelocityX(), b->getVelocityY(), b->getAngularVelocity()};
    };
    auto check = [&] {
        const auto wet = response(true), dry = response(false);
        for (int j = 0; j < 3; ++j) EXPECT_NEAR(wet[j], dry[j], 2e-6);
    };
    check();
    emscripten_val box;
    box["shape"] = int(ObjectShape::BOX);
    box["width"] = 1.5f;
    box["height"] = 1.f;
    box["localX"] = .7f;
    world.createFixture(1, 101, box, false);
    check();
    world.getFixture(101)->setSensor(true);
    check();
}

TEST_F(Aerodynamics, ShearSlowsSpinningDiskWithNoTranslation) {
    emscripten_val options;
    options["shape"] = int(ObjectShape::CIRCLE);
    options["radius"] = 1.f;
    options["mass"] = 1.f;
    options["angularDamping"] = 0.f;
    world.createBody(1, options);
    auto* b = world.getBody(1);
    for (float spin : {-4.f, 4.f}) {
        b->setAngularVelocity(spin);
        b->setVelocity({});
        ASSERT_TRUE(world.setAutomaticDrag(1, 1, 2));
        world.step();
        EXPECT_FLOAT_EQ(b->getAngularVelocity(), spin);
        AerodynamicsDef def;
        def.depth = 2;
        def.shearCoefficient = .25f;
        ASSERT_TRUE(world.setAerodynamics(1, def));
        world.step();
        // Every tangent has unit moment arm. Integrate over circumference times depth.
        const double q = .125 * .25 * 2 * (2 * std::acos(-1.)) * std::abs(spin);
        const double ii = b->getInverseInertia();
        EXPECT_NEAR(b->getAngularVelocity(), spin - spin * q * ii / (1 + q * (1 + ii)), 2e-6);
        EXPECT_NEAR(b->getVelocity().magnitudeSquared(), 0, 1e-12);
    }
}

TEST_F(Aerodynamics, ShearVanishesInLocallyCoRotatingGrid) {
    auto* b = plate(1, .4f);
    b->setVelocity({3, -2});
    b->setAngularVelocity(2);
    // u = (3 - 2y, -2 + 2(x-20)) matches every surface point.
    ASSERT_TRUE(world.setAirGrid({2, 2, {16,-4}, 8, {11,-10,2, 11,6,2, -5,-10,2, -5,6,2}}));
    ASSERT_TRUE(world.setAutomaticDrag(1, 0, 1, 1));
    world.step();
    EXPECT_FLOAT_EQ(b->getVelocityX(), 3);
    EXPECT_FLOAT_EQ(b->getVelocityY(), -2);
    EXPECT_FLOAT_EQ(b->getAngularVelocity(), 2);
}

TEST_F(Aerodynamics, WaterCurrentShearsOnlyWetFace) {
    auto* b = plate(1);
    b->setVelocity({});
    b->setGravityScale(0);
    world.setGravity(0, 1);
    world.setAir(0, 0, 0);
    ASSERT_TRUE(world.setWater(0, 0, 2, true, 4, 0));
    ASSERT_TRUE(world.setAutomaticDrag(1, 0, 1, .5f));
    world.step();
    // Only the y=+.125 face has both water and tangential slip.
    const double ii = b->getInverseInertia();
    const double dv = 4 / (1 + (1 + ii * .125 * .125));
    EXPECT_NEAR(b->getVelocityX(), dv, 1e-6);
    EXPECT_NEAR(b->getAngularVelocity(), -.125 * ii * dv, 1e-6);
}

TEST_F(Aerodynamics, PressureAndShearShareOneStiffStepBound) {
    auto* b = plate(1);
    ASSERT_TRUE(world.setDragSurfaces(1, 2, {{{1, 2}, 0, 1}}, 3));
    ASSERT_FALSE(world.setAutomaticDrag(1, 1, 1, -1));
    ASSERT_FALSE(world.setDragSurfaces(1, 1, {{{}, 0, 1}}, NAN));
    world.setAir(0, 0, 1e10f);
    b->setVelocity({1, -2});
    b->setAngularVelocity(5);
    const double ii = b->getInverseInertia();
    world.step();
    // Relative speeds along normal and tangent are -9 and +3.
    const double rate = 18 * (1 + 4 * ii) + 9 * (1 + ii);
    EXPECT_NEAR(b->getVelocityX(), 1 + 162 / rate, 1e-6);
    EXPECT_NEAR(b->getVelocityY(), -2 - 27 / rate, 1e-6);
    EXPECT_NEAR(b->getAngularVelocity(), 5 - ii * 351 / rate, 1e-6);
    EXPECT_LT(b->getVelocity().magnitudeSquared() + std::pow(b->getAngularVelocity(), 2) / ii, 5 + 25 / ii);
}

TEST_F(Aerodynamics, PolarStallSignAndReverseContinuity) {
    world.setTimeStep(.0001f);
    const std::vector<PolarPoint> curve = {{-2, 0, 1}, {-.2f, -1, .05f}, {0, 0, .01f},
                                          {.2f, 1, .05f}, {.4f, .25f, .5f}, {2, 0, 1}};
    const float angles[] = {-.2f, 0, .1f, .2f, .4f, -3.141592f, 3.141592f};
    for (int j = 0; j < 7; ++j) {
        plate(j+1);
        ASSERT_TRUE(world.setLiftingSurfaces(j+1, {{{}, angles[j], 1, curve}}));
    }
    world.step();
    auto lift = [&](int id) { return world.getBody(id)->getVelocityY() / .0064f; };
    EXPECT_NEAR(lift(1), -1, .001);
    EXPECT_FLOAT_EQ(lift(2), 0);
    EXPECT_NEAR(lift(3), .5, .001);
    EXPECT_NEAR(lift(4), 1, .001);
    EXPECT_NEAR(lift(5), .25, .001);
    EXPECT_LT(world.getBody(5)->getVelocityX(), world.getBody(4)->getVelocityX());
    EXPECT_NEAR(lift(6), lift(7), 1e-6);
    EXPECT_NEAR(world.getBody(6)->getVelocityX(), world.getBody(7)->getVelocityX(), 1e-6);
}

TEST_F(Aerodynamics, CoupledLiftPreservesRelativeEnergyAndOrder) {
    world.setAir(2, -3, 2);
    const LiftingSurface front{{1, .4f}, 0, 2, {{-1, 1, 0}, {1, 1, 0}}};
    const LiftingSurface rear{{-2, 0}, 0, 1, {{-1, -.5f, 0}, {1, -.5f, 0}}};
    auto energy = [](Body* b) {
        return std::pow(b->getVelocityX()-2, 2) + std::pow(b->getVelocityY()+3, 2)
             + std::pow(b->getAngularVelocity(), 2)/b->getInverseInertia();
    };
    auto* a = plate(1);
    auto* b = plate(2);
    a->setAngularVelocity(2);
    b->setAngularVelocity(2);
    ASSERT_TRUE(world.setLiftingSurfaces(1, {front, rear}));
    ASSERT_TRUE(world.setLiftingSurfaces(2, {rear, front}));
    const double initial = energy(a);
    world.step();
    EXPECT_GT(a->getAngularVelocity(), 2);
    EXPECT_NEAR(energy(a), initial, 1e-4);
    EXPECT_FLOAT_EQ(a->getVelocityX(), b->getVelocityX());
    EXPECT_FLOAT_EQ(a->getVelocityY(), b->getVelocityY());
    EXPECT_FLOAT_EQ(a->getAngularVelocity(), b->getAngularVelocity());
    auto dissipative = front;
    for (auto& point : dissipative.polar) point.drag = 5;
    ASSERT_TRUE(world.setLiftingSurfaces(1, {dissipative, rear}));
    world.step();
    EXPECT_LT(energy(a), initial);
}

TEST_F(Aerodynamics, WingSamplesLocalGridAndValidationIsAtomic) {
    auto* b = plate(1);
    ASSERT_TRUE(world.setAirGrid({2, 1, {20, 0}, 1, {8, 0, 2, 0, 0, 2}}));
    LiftingSurface wing{{1, 0}, 0, 1, {{-1, 1, 0}, {1, 1, 0}}};
    ASSERT_TRUE(world.setLiftingSurfaces(1, {wing}));
    wing.polar[1].drag = -1;
    EXPECT_FALSE(world.setLiftingSurfaces(1, {wing}));
    EXPECT_FALSE(world.setLiftingSurfaces(1, {}));
    world.step();
    EXPECT_GT(b->getVelocityY(), 0);
    EXPECT_GT(b->getAngularVelocity(), 0);
    EXPECT_GT(b->getForceVelocity().y, 0);
}

TEST_F(Aerodynamics, ExtremePureLiftRemainsFiniteAndPassive) {
    auto* b = plate(1);
    ASSERT_TRUE(world.setLiftingSurfaces(1, {{{1, 2}, 0, 1e25f, {{-1, 1, 0}, {1, 1, 0}}}}));
    world.step();
    EXPECT_NEAR(b->getVelocity().magnitudeSquared() +
                std::pow(b->getAngularVelocity(), 2)/b->getInverseInertia(), 64, 1e-4);
}

TEST_F(Aerodynamics, FloatPiSeamNeverExtrapolatesNegativeDrag) {
    auto* b = plate(1);
    b->setVelocity({-8, -1e-8f}); // Approach +pi from below.
    const float pi = 3.14159265358979323846f;
    ASSERT_TRUE(world.setLiftingSurfaces(1, {{{}, 0, 1, {{-pi, 0, 0}, {std::nextafter(pi, 0.f), 0, 1}}}}));
    world.step();
    EXPECT_GE(b->getVelocityX(), -8);
    EXPECT_LE(b->getVelocityX(), 0);
}

#ifdef GEARBOX_AERO_TEST
namespace {
Body* offsetScreens(World& world) {
    emscripten_val options;
    options["mass"] = 1.f;
    options["angularDamping"] = 0.f;
    world.createBody(1, options);
    emscripten_val box;
    box["shape"] = int(ObjectShape::BOX);
    box["width"] = .25f;
    box["height"] = 2.f;
    world.createFixture(1, 1, box, false);
    box["localX"] = 2.f;
    box["localY"] = .75f;
    box["height"] = 1.f;
    world.createFixture(1, 2, box, false);
    auto* body = world.getBody(1);
    body->recomputeInverseInertia();
    return body;
}
}

TEST_F(Aerodynamics, ShieldedCapsuleSheltersEllipseThroughSpinReversalOfTranslation) {
    emscripten_val options, cap, ellipse;
    options["mass"] = 1.f;
    options["angularDamping"] = 0.f;
    world.createBody(1, options);
    cap["shape"] = int(ObjectShape::CAPSULE);
    cap["radius"] = .5f;
    cap["height"] = 4.f;
    world.createFixture(1, 1, cap, false);
    ellipse["shape"] = int(ObjectShape::ELLIPSE);
    ellipse["width"] = 2.f;
    ellipse["height"] = 1.f;
    ellipse["localR"] = .4f;
    ellipse["localX"] = -2.f;
    world.createFixture(1, 2, ellipse, false);
    auto* b = world.getBody(1);
    b->recomputeInverseInertia();
    world.setTimeStep(.001f);
    ASSERT_TRUE(world.setAutomaticDrag(1, 1, 1, 0, true));
    b->setVelocity({4, 0});
    world.step();
    // Only the capsule sees the flow. Its sides contribute 3 m and
    // its two quarter caps together contribute 2/3 m of effective width.
    // Include the finite-step rate. Integrate cos(theta) * arm² on
    // both caps, where arm = cx*sin(theta) - sign(y)*1.5*cos(theta).
    const double cx = world.getFixture(1)->getLocalX();
    const double armIntegral = 2.25 + cx * cx / 3 - cx + 1.5;
    const double rate = 4 * (4 * b->getInverseMass() + armIntegral * b->getInverseInertia());
    const double expected = 16 * (3 + 2. / 3) / (1 + .001 * rate);
    EXPECT_NEAR((4 - b->getVelocityX()) * 1000 / b->getInverseMass(), expected, .1);
    EXPECT_NEAR(b->getAngularVelocity(), 0, 1e-5);
    auto load = [&](float x) {
        b->setRotation(0);
        b->setVelocity({x, 0});
        b->setAngularVelocity(3);
        world.step();
        return std::array<double, 3>{b->getVelocityX() - x, b->getVelocityY(), b->getAngularVelocity() - 3};
    };
    const auto left = load(-.0001f), right = load(.0001f);
    EXPECT_LT(left[2], 0);
    for (int i = 0; i < 3; ++i) EXPECT_NEAR(left[i], right[i], .00005);
}

TEST_F(Aerodynamics, TandemDiskPressureMatchesOneDiskAndSensorEdit) {
    emscripten_val options, disk;
    options["mass"] = 1.f;
    world.createBody(1, options);
    disk["shape"] = int(ObjectShape::CIRCLE);
    disk["radius"] = 1.f;
    world.createFixture(1, 1, disk, false);
    disk["localX"] = 3.f;
    world.createFixture(1, 2, disk, false);
    auto* b = world.getBody(1);
    ASSERT_TRUE(world.setAutomaticDrag(1, 1, 1, 0, true));
    world.setTimeStep(.001f);
    for (float sign : {-1.f, 1.f}) {
        b->setVelocity({4 * sign, 0});
        b->setAngularVelocity(0);
        world.step();
        ASSERT_TRUE(world.aeroTestEntry(1).exposure);
        // Integral of cos^3 over the windward semicircle is 4/3.
        const double drag = std::abs(4 * sign - b->getVelocityX()) * 1000 / b->getInverseMass();
        EXPECT_NEAR(drag, 16 * 4. / 3, .6);
        EXPECT_NEAR(b->getAngularVelocity(), 0, 1e-6);
    }
    world.getFixture(2)->setSensor(true);
    world.step();
    EXPECT_FALSE(world.aeroTestEntry(1).exposure);
}

TEST_F(Aerodynamics, CurvedScreenSheltersPlateAndRemainsPassiveUnderSpin) {
    emscripten_val options, disk, plate;
    options["mass"] = 1.f;
    options["angularDamping"] = 0.f;
    world.createBody(1, options);
    disk["shape"] = int(ObjectShape::CIRCLE);
    disk["radius"] = 1.f;
    world.createFixture(1, 1, disk, false);
    plate["shape"] = int(ObjectShape::BOX);
    plate["width"] = .25f;
    plate["height"] = 1.f;
    plate["localX"] = -2.f;
    world.createFixture(1, 2, plate, false);
    auto* b = world.getBody(1);
    b->recomputeInverseInertia();
    ASSERT_TRUE(world.setAutomaticDrag(1, 1, 1, 0, true));
    world.setTimeStep(.001f);
    b->setVelocity({4, 0});
    world.step();
    EXPECT_NEAR((4 - b->getVelocityX()) * 1000 / b->getInverseMass(), 16 * 4. / 3, .6);
    ASSERT_TRUE(world.setAutomaticDrag(1, 1000, 2, 100, true));
    ASSERT_TRUE(world.setSpeedCurve(1, false, {{0, .1f, 1}, {4, 50, 1}, {8, .2f, 1}}));
    auto energy = [&] {
        return b->getVelocity().magnitudeSquared() / b->getInverseMass() +
               std::pow(b->getAngularVelocity(), 2) / b->getInverseInertia();
    };
    for (int i = 0; i < 32; ++i) {
        b->setRotation(i * .2f);
        b->setVelocity({4, -1});
        b->setAngularVelocity(i % 2 ? 3 : -3);
        const double before = energy();
        world.step();
        EXPECT_LT(energy(), before);
    }
}

TEST_F(Aerodynamics, PartialShadowPreservesProjectedAreaAndMomentInEitherDirection) {
    auto* b = offsetScreens(world);
    AerodynamicsDef def;
    def.selfShielding = true;
    ASSERT_TRUE(world.setAerodynamics(1, def));
    const double low = world.getFixture(1)->getLocalY() - 1;
    const double high = world.getFixture(2)->getLocalY() + .5;
    const double ii = b->getInverseInertia(), im = b->getInverseMass();
    ASSERT_GT(ii, 0);
    for (float sign : {1.f, -1.f}) {
        b->setRotation(0);
        b->setVelocity({sign, 0});
        b->setAngularVelocity(0);
        world.step();
        const double rate = im * (high - low) + ii * (high * high * high - low * low * low) / 3;
        const double impulse = sign * .125 * (high - low) / (1 + .125 * rate);
        EXPECT_NEAR(b->getVelocityX(), sign - im * impulse, 2e-6);
        EXPECT_NEAR(b->getAngularVelocity(), ii * impulse * (high + low) / 2, 2e-6);
    }
    EXPECT_EQ(world.aeroTestEntry(1).outlineBuilds, 1u);
    EXPECT_TRUE(world.aeroTestEntry(1).exposure);
    ASSERT_TRUE(world.setAutomaticDrag(1, 1, 1));
    world.step();
    EXPECT_FALSE(world.aeroTestEntry(1).exposure);
    ASSERT_TRUE(world.setAutomaticDrag(1, 1, 1, 0, true));
    world.step();
    EXPECT_TRUE(world.aeroTestEntry(1).exposure);
    world.getFixture(2)->setSensor(true);
    world.step();
    EXPECT_FALSE(world.aeroTestEntry(1).exposure);
}

TEST_F(Aerodynamics, ShieldingStopsAtTheInterfaceAndReturnsInEitherSingleMedium) {
    auto* b = offsetScreens(world);
    b->setGravityScale(0);
    world.setGravity(1, 0);
    ASSERT_TRUE(world.setAutomaticDrag(1, 1, 1, 0, true));
    auto motion = [&](float level) {
        b->setPosition({0, 0});
        b->setRotation(0);
        b->setVelocity({1, 0});
        b->setAngularVelocity(0);
        EXPECT_TRUE(world.setWater(level, 0, 2, true));
        world.step();
        return std::array<float, 2>{b->getVelocityX(), b->getAngularVelocity()};
    };
    // Identical media isolate the ray cutoff. When the interface lies
    // between the screens both receive pressure over their entire height.
    const auto split = motion(0), dry = motion(20), wet = motion(-20);
    EXPECT_LT(split[0], dry[0]);
    for (int i = 0; i < 2; ++i) EXPECT_NEAR(dry[i], wet[i], 2e-6);
    EXPECT_EQ(world.aeroTestEntry(1).outlineBuilds, 1u);
    ASSERT_TRUE(world.setAutomaticDrag(1, 1, 1));
    const auto independent = motion(0);
    for (int i = 0; i < 2; ++i) EXPECT_NEAR(split[i], independent[i], 2e-6);
}

TEST_F(Aerodynamics, WetShadowTracksWaterlineAndMomentWithDrySpeedCurveDisabled) {
    auto* b = offsetScreens(world);
    b->setGravityScale(0);
    world.setGravity(0, 1);
    ASSERT_TRUE(world.setAutomaticDrag(1, 1, 1, 0, true));
    ASSERT_TRUE(world.setSpeedCurve(1, false, {{0, 0, 1}, {10, 0, 1}}));
    ASSERT_TRUE(world.setAirGrid({1, 1, {}, 1, {2, 0, 10}}));
    const double high = world.getFixture(2)->getLocalY() + .5;
    for (float low : {.1f, .3f, .45f}) {
        ASSERT_TRUE(world.setWater(0, low, 2, true, -1, 0));
        b->setPosition({0, 0});
        b->setRotation(0);
        b->setVelocity({0, 0});
        b->setAngularVelocity(0);
        world.step();
        const double im = b->getInverseMass(), ii = b->getInverseInertia();
        const double rate = im * (high - low) + ii * (high * high * high - low * low * low) / 3;
        const double impulse = .125 * (high - low) / (1 + .125 * rate);
        EXPECT_NEAR(b->getVelocityX(), -im * impulse, 2e-6);
        EXPECT_NEAR(b->getAngularVelocity(), ii * impulse * (high + low) / 2, 2e-6);
    }
}

TEST_F(Aerodynamics, ShieldedMixedMediaShareOnePassiveStepBound) {
    auto* b = offsetScreens(world);
    b->setGravityScale(0);
    world.setGravity(0, 1);
    ASSERT_TRUE(world.setAutomaticDrag(1, 1000, 1, 300, true));
    ASSERT_TRUE(world.setWater(0, 0, 1000, true));
    ASSERT_TRUE(world.setAirGrid({2, 1, {-1, 0}, 2, {0, 0, 400, 0, 0, 1600}}));
    auto energy = [&] {
        return b->getVelocity().magnitudeSquared() / b->getInverseMass() +
               std::pow(b->getAngularVelocity(), 2) / b->getInverseInertia();
    };
    for (int i = 0; i < 32; ++i) {
        b->setPosition({0, 0});
        b->setRotation(i * .2f);
        b->setVelocity({4, -1});
        b->setAngularVelocity(i % 2 ? 3 : -3);
        const double before = energy();
        world.step();
        EXPECT_LT(energy(), before);
    }
}

TEST_F(Aerodynamics, ShieldedGridResolvesNarrowDensityBandAndMomentAcrossCellBorders) {
    auto* b = offsetScreens(world);
    ASSERT_TRUE(world.setAutomaticDrag(1, 1, 1, 0, true));
    // A triangular density pulse lies inside both screens. Only the front
    // screen sees it. Integral of rho/2 is h, variance is h²/6.
    const float y = world.getFixture(2)->getLocalY(), h = .0625f;
    b->setPosition({0, 0});
    ASSERT_TRUE(world.setAirGrid({1, 3, {0, y - h}, h, {0, 0, 0, 0, 0, 2, 0, 0, 0}}));
    b->setVelocity({1, 0});
    world.step();
    const double im = b->getInverseMass(), ii = b->getInverseInertia();
    const double impulse = .125 * h / (1 + .125 * h * (im + ii * (y * y + h * h / 6)));
    EXPECT_NEAR(b->getVelocityX(), 1 - im * impulse, 2e-6);
    EXPECT_NEAR(b->getAngularVelocity(), ii * y * impulse, 2e-6);
}

TEST_F(Aerodynamics, ShieldedConstantGridMatchesUniformSpinWithSpeedKnotsAndShear) {
    auto* b = offsetScreens(world);
    ASSERT_TRUE(world.setAutomaticDrag(1, 1, 1, .1f, true));
    ASSERT_TRUE(world.setSpeedCurve(1, true, {{.49f, 0, 1}, {.5f, 8, 1}, {.51f, 0, 1}}));
    auto motion = [&]() {
        b->setPosition({0, 0});
        b->setRotation(.3f);
        b->setVelocity({4, 0});
        b->setAngularVelocity(3);
        world.step();
        return std::array<float, 3>{b->getVelocityX(), b->getVelocityY(), b->getAngularVelocity()};
    };
    ASSERT_TRUE(world.setAir(0, 0, 2, 10));
    const auto uniform = motion();
    ASSERT_TRUE(world.setAirGrid({2, 2, {-.3f, -.3f}, .6f, {0, 0, 2, 0, 0, 2, 0, 0, 2, 0, 0, 2}}, 10));
    const auto grid = motion();
    EXPECT_LT(grid[0], 3.99);
    for (int i = 0; i < 3; ++i) EXPECT_NEAR(grid[i], uniform[i], .0001);
    EXPECT_EQ(world.aeroTestEntry(1).outlineBuilds, 1u);
}

TEST_F(Aerodynamics, ManyAlignedDisksExposeOnlyTheFrontProfileInBothDirections) {
    emscripten_val options, disk;
    options["mass"] = 1.f;
    options["angularDamping"] = 0.f;
    world.createBody(1, options);
    disk["shape"] = int(ObjectShape::CIRCLE);
    disk["radius"] = 1.f;
    for (int i = 0; i < 16; ++i) {
        disk["localX"] = i ? world.getFixture(1)->getLocalX() + 3.f * i : 0.f;
        world.createFixture(1, i + 1, disk, false);
    }
    auto* b = world.getBody(1);
    b->recomputeInverseInertia();
    ASSERT_TRUE(world.setAutomaticDrag(1, 1, 1, 0, true));
    world.setTimeStep(.001f);
    for (bool grid : {false, true}) {
        if (grid) {
            ASSERT_TRUE(world.setAirGrid({1, 3, {0, -1}, 1, {0, 0, 2, 0, 0, 4, 0, 0, 2}}));
        }
        for (float sign : {-1.f, 1.f}) {
            b->setPosition({0, 0});
            b->setRotation(0);
            b->setVelocity({sign, 0});
            b->setAngularVelocity(0);
            world.step();
            // Integrate rho(y)/2 * (1-y²) over the front disk's diameter.
            EXPECT_NEAR((1 - sign * b->getVelocityX()) * 1000 / b->getInverseMass(),
                        grid ? 13. / 6 : 4. / 3, .04);
            EXPECT_NEAR(b->getAngularVelocity(), 0, 1e-6);
        }
    }
}

TEST_F(Aerodynamics, ShieldedCurvedGridStaysPassiveInStillAirWithVaryingDensity) {
    emscripten_val options, disk;
    options["mass"] = 1.f;
    options["angularDamping"] = 0.f;
    world.createBody(1, options);
    disk["shape"] = int(ObjectShape::CIRCLE);
    disk["radius"] = 1.f;
    world.createFixture(1, 1, disk, false);
    disk["localX"] = 3.f;
    world.createFixture(1, 2, disk, false);
    auto* b = world.getBody(1);
    b->recomputeInverseInertia();
    // A transverse density gradient symmetric about the disk centers
    // leaves zero net torque. The rear disk stays sheltered.
    ASSERT_TRUE(world.setAutomaticDrag(1, 1, 1, 0, true));
    ASSERT_TRUE(world.setAirGrid({1, 3, {0, -1}, 1, {0, 0, 2, 0, 0, 4, 0, 0, 2}}));
    b->setPosition({0, 0});
    b->setVelocity({1, 0});
    world.setTimeStep(.001f);
    world.step();
    // Integral of (2 - |y|)(1 - y²) over [-1,1] is 13/6.
    EXPECT_NEAR((1 - b->getVelocityX()) * 1000 / b->getInverseMass(), 13. / 6, .04);
    EXPECT_NEAR(b->getAngularVelocity(), 0, 1e-6);
    world.setTimeStep(.125f);
    ASSERT_TRUE(world.setAutomaticDrag(1, 1000, 1, .1f, true));
    ASSERT_TRUE(world.setAirGrid({2, 2, {-2, -2}, 4, {0, 0, 0, 0, 0, 4, 0, 0, 2, 0, 0, 1}}));
    auto energy = [&]() {
        return b->getVelocity().magnitudeSquared() / b->getInverseMass() +
               std::pow(b->getAngularVelocity(), 2) / b->getInverseInertia();
    };
    for (int i = 0; i < 32; ++i) {
        b->setPosition({0, 0});
        b->setRotation(i * .2f);
        b->setVelocity({4, -1});
        b->setAngularVelocity(i % 2 ? 3 : -3);
        const double before = energy();
        world.step();
        EXPECT_LT(energy(), before);
    }
}

TEST_F(Aerodynamics, SpinningShadowIsContinuousThroughZeroTranslation) {
    auto* b = offsetScreens(world);
    world.setTimeStep(.001f);
    ASSERT_TRUE(world.setAutomaticDrag(1, 1, 1, 0, true));
    auto load = [&](float vx) {
        b->setRotation(0);
        b->setVelocity({vx, 0});
        b->setAngularVelocity(3);
        world.step();
        return std::array<double, 3>{(b->getVelocityX() - vx) * 1000., b->getVelocityY() * 1000.,
                                     (b->getAngularVelocity() - 3) * 1000.};
    };
    const auto zero = load(0);
    EXPECT_LT(zero[2], -1.);
    for (float vx : {-.0001f, .0001f}) {
        const auto nearby = load(vx);
        for (int j = 0; j < 3; ++j) EXPECT_NEAR(nearby[j], zero[j], .02);
    }
}

TEST_F(Aerodynamics, ShieldedPressureAndShearStayPassiveWithSpeedCurve) {
    auto* b = offsetScreens(world);
    ASSERT_TRUE(world.setAutomaticDrag(1, 1000, 2, 100, true));
    ASSERT_TRUE(world.setSpeedCurve(1, false, {{0, .1f, 1}, {4, 50, 1}, {8, .2f, 1}}));
    auto energy = [&] {
        return b->getVelocity().magnitudeSquared() / b->getInverseMass() +
               std::pow(b->getAngularVelocity(), 2) / b->getInverseInertia();
    };
    for (int i = 0; i < 40; ++i) {
        b->setRotation(i * .2f);
        b->setVelocity({4, -1});
        b->setAngularVelocity(i % 2 ? 3 : -3);
        const double before = energy();
        world.step();
        EXPECT_LT(energy(), before);
    }
}
#endif
