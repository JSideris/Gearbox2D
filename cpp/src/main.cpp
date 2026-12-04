#include "debug.h"
#include "collision-solver.h"
#include "world.h"
#include "body.h"
#include "fixture.h"
#include "vec2.h"
#include "aabb.h"
#include "bvh.h"
#include "joint.h"
#include "hinge-joint.h"
#include "distance-joint.h"
#include "spring-joint.h"
#include "gear-joint.h"

#ifdef __EMSCRIPTEN__
#include <emscripten/bind.h>

int main() {
    return 0;
}

EMSCRIPTEN_BINDINGS(general) {
    emscripten::register_vector<float>("vector<float>");
    emscripten::register_vector<int>("vector<int>");
    emscripten::value_object<Vec2>("Vec2")
        .field("x", &Vec2::x)
        .field("y", &Vec2::y);
}

static bool bindSurfaces(World& world, int id, float cd, emscripten::val data, float shear) {
    auto values = emscripten::convertJSArrayToNumberVector<float>(data);
    if (values.size() % 4 != 0) return false;
    std::vector<DragSurface> surfaces;
    surfaces.reserve(values.size() / 4);
    for (size_t i = 0; i < values.size(); i += 4)
        surfaces.push_back({{values[i], values[i+1]}, values[i+2], values[i+3]});
    return world.setDragSurfaces(id, cd, surfaces, shear);
}

static bool bindWings(World& world, int id, emscripten::val data) {
    const auto values = emscripten::convertJSArrayToNumberVector<float>(data);
    std::vector<LiftingSurface> wings;
    for (size_t i = 0; i < values.size();) {
        if (values.size() - i < 5) return false;
        LiftingSurface wing{{values[i], values[i+1]}, values[i+2], values[i+3], {}};
        const float count = values[i+4];
        i += 5;
        if (!(count >= 2 && count <= (values.size()-i)/3 && count == std::floor(count))) return false;
        for (size_t j = 0; j < size_t(count); ++j, i += 3)
            wing.polar.push_back({values[i], values[i+1], values[i+2]});
        wings.push_back(std::move(wing));
    }
    return world.setLiftingSurfaces(id, wings);
}

EMSCRIPTEN_BINDINGS(world) {
    emscripten::class_<Body>("Body")
        .function("sleep", &Body::sleep)
        .function("wakeUp", &Body::wakeUp)
        .function("forceWakeUp", &Body::forceWakeUp)
        .property("canSleep", &Body::canSleep)
        .property("sleepTimeRequired", &Body::sleepTimeRequired)
        .function("getX", &Body::getX)
        .function("setX", &Body::setX)
        .function("getY", &Body::getY)
        .function("setY", &Body::setY)
        .function("getRotation", &Body::getRotation)
        .function("setRotation", &Body::setRotation)
        .function("setMass", &Body::setMass)
        .function("recomputeMassProperties", &Body::recomputeInverseInertia);

    emscripten::class_<Fixture>("Fixture")
        .function("setCategoryBits", &Fixture::setCategoryBits)
        .function("setMaskBits", &Fixture::setMaskBits)
        .function("setDensity", &Fixture::setDensity)
        .function("getCategoryBits", &Fixture::getCategoryBits)
        .function("getMaskBits", &Fixture::getMaskBits)
        .function("getDensity", &Fixture::getDensity)
        .function("setSensor", &Fixture::setSensor)
        .function("setSensorContacts", &Fixture::setSensorContacts)
        .function("getSensorContacts", &Fixture::getSensorContacts)
        .function("testPoint", &Fixture::testPoint);

    emscripten::class_<Joint>("Joint")
        .function("getReactionForce", &Joint::getReactionForce)
        .function("getReactionTorque", &Joint::getReactionTorque)
        .function("setLength", &Joint::setLength)
        .function("getLength", &Joint::getLength)
        .function("setFrequencyHz", &Joint::setFrequencyHz)
        .function("getFrequencyHz", &Joint::getFrequencyHz)
        .function("setDampingRatio", &Joint::setDampingRatio)
        .function("getDampingRatio", &Joint::getDampingRatio)
        .function("setRatio", &Joint::setRatio)
        .function("getRatio", &Joint::getRatio)
        .function("setLocalAnchorA", &Joint::setLocalAnchorA)
        .function("getLocalAnchorA", &Joint::getLocalAnchorA)
        .function("setLocalAnchorB", &Joint::setLocalAnchorB)
        .function("getLocalAnchorB", &Joint::getLocalAnchorB);

    emscripten::class_<HingeJoint, emscripten::base<Joint>>("HingeJoint");
    emscripten::class_<DistanceJoint, emscripten::base<Joint>>("DistanceJoint");
    emscripten::class_<SpringJoint, emscripten::base<Joint>>("SpringJoint");
    emscripten::class_<GearJoint, emscripten::base<Joint>>("GearJoint");

    emscripten::value_object<ForceFieldDef>("ForceFieldDef")
        .field("circle", &ForceFieldDef::circle)
        .field("x", &ForceFieldDef::x)
        .field("y", &ForceFieldDef::y)
        .field("endX", &ForceFieldDef::endX)
        .field("endY", &ForceFieldDef::endY)
        .field("fx", &ForceFieldDef::fx)
        .field("fy", &ForceFieldDef::fy)
        .field("filtered", &ForceFieldDef::filtered)
        .field("mask", &ForceFieldDef::mask);
    emscripten::class_<World>("World")
        .constructor<>()
        .function("getLiveBodyFloatData", &World::getLiveBodyFloatData)
        .function("getLiveBodyIntData", &World::getLiveBodyIntData)
        .function("getLiveFixtureFloatData", &World::getLiveFixtureFloatData)
        .function("getLiveFixtureIntData", &World::getLiveFixtureIntData)
        .function("getEventData", &World::getEventData)
        .function("getEventCount", &World::getEventCount)
        .function("setWater", emscripten::optional_override([](World& w, float x, float y, float density) {
            return w.setWater(x, y, density);
        }))
        .function("setWater", &World::setWater)
        .function("clearWater", &World::clearWater)
        .function("clearBuoyancy", &World::clearBuoyancy)
        .function("fixtureGeometryChanged", &World::fixtureGeometryChanged)
        .function("invalidateAerodynamicGeometry", &World::invalidateAerodynamicGeometry)
        .function("refreshBuoyancy", &World::refreshBuoyancy)
        .function("setBuoyancy", emscripten::optional_override([](World& w, int id, float depth, emscripten::val coords) {
            auto xy = emscripten::convertJSArrayToNumberVector<float>(coords);
            if (xy.size() % 2 || xy.size() > 2*MAX_POLYGON_VERTICES) return false;
            std::vector<Vec2> points;
            for (size_t i = 0; i < xy.size(); i += 2) points.emplace_back(xy[i], xy[i+1]);
            return w.setBuoyancy(id, depth, points);
        }))
        .function("getSubmersion", emscripten::optional_override([](World& w, int id) {
            auto sample = w.getSubmersion(id);
            auto result = emscripten::val::object();
            result.set("area",sample.area);
            result.set("volume",sample.volume);
            auto center = emscripten::val::null();
            if (sample.area > 0) {
                center = emscripten::val::object();
                center.set("x",sample.center.x);
                center.set("y",sample.center.y);
            }
            result.set("center",center);
            return result;
        }))
        .function("setAir", &World::setAir)
        .function("setAirGrid", emscripten::optional_override([](World& world, int cols, int rows,
                float x, float y, float spacing, emscripten::val samples, float sound) {
            return world.setAirGrid({cols, rows, {x, y}, spacing, emscripten::convertJSArrayToNumberVector<float>(samples)}, sound);
        }))
        .function("setAerodynamics", emscripten::optional_override([](World& world, int id, float cd, float depth,
                int proxy, float width, float height) {
            return world.setSilhouetteDrag(id, {cd, depth, static_cast<ObjectShape>(proxy), width, height});
        }))
        .function("setAutomaticDrag", emscripten::optional_override([](World& w, int id, float cd, float depth) {
            return w.setAutomaticDrag(id, cd, depth);
        }))
        .function("setAutomaticDrag", emscripten::optional_override([](World& w, int id, float cd, float depth, float shear) {
            return w.setAutomaticDrag(id, cd, depth, shear);
        }))
        .function("setAutomaticDrag", &World::setAutomaticDrag)
        .function("setSpeedCurve", emscripten::optional_override([](World& world, int id, bool mach, emscripten::val data) {
            auto values = emscripten::convertJSArrayToNumberVector<float>(data);
            if (values.size() % 3) return false;
            std::vector<SpeedPoint> points;
            points.reserve(values.size() / 3);
            for (size_t i = 0; i < values.size(); i += 3)
                points.push_back({values[i], values[i+1], values[i+2]});
            return world.setSpeedCurve(id, mach, std::move(points));
        }))
        .function("setLiftingSurfaces", &bindWings)
        .function("setDragSurfaces", emscripten::optional_override([](World& w, int id, float cd, emscripten::val data) {
            return bindSurfaces(w, id, cd, data, 0);
        }))
        .function("setDragSurfaces", emscripten::optional_override([](World& w, int id, float cd, emscripten::val data, float shear) {
            return bindSurfaces(w, id, cd, data, shear);
        }))
        .function("disableAerodynamics", &World::disableAerodynamics)
        .function("createForceField", &World::createForceField)
        .function("updateForceField", &World::updateForceField)
        .function("removeForceField", &World::removeForceField)
        .function("createBody", &World::createBody)
        .function("editTerrainFixture", &World::editTerrainFixture)
        .function("createFixture", &World::createFixture)
        .function("removeObject", &World::removeObject)
        .function("getBody", &World::getBody, emscripten::allow_raw_pointers())
        .function("getFixture", &World::getFixture, emscripten::allow_raw_pointers())
        .function("getBodyCount", &World::getBodyCount)
        .function("getFixtureCount", &World::getFixtureCount)
        .function("findFixtureIndex", &World::findFixtureIndex)
        .function("setTimeStep", &World::setTimeStep)
        .function("setGravity", &World::setGravity)
        .function("createHingeJoint", &World::createHingeJoint)
        .function("createDistanceJoint", &World::createDistanceJoint)
        .function("createSpringJoint", &World::createSpringJoint)
        .function("createGearJoint", &World::createGearJoint)
        .function("removeJoint", &World::removeJoint)
        .function("getJoint", &World::getJoint, emscripten::allow_raw_pointers())
        .function("updateBodyId", &World::updateBodyId)
        .function("updateFixtureId", &World::updateFixtureId)
        .function("updateJointId", &World::updateJointId)
        .function("syncDefragmentedIds", &World::syncDefragmentedIds)
#ifdef GEARBOX_BROWSER_BENCH
        .function("benchCandidates", &World::benchCandidates)
        .function("benchLeafUpdates", &World::benchLeafUpdates)
        .function("benchWorkerTasks", &World::benchWorkerTasks)
#endif
        .function("step", &World::step)
        .function("queryBodiesAtPoint", &World::queryBodiesAtPoint)
        .function("queryFixturesAtPoint", &World::queryFixturesAtPoint)
        .function("queryAABB", &World::queryAABB)
        .function("queryRadius", &World::queryRadius)
        .function("raycast", &World::raycast)
        .function("queryRadiusBatch", &World::queryRadiusBatch)
        .function("reserveQueryBatch", &World::reserveQueryBatch)
        .function("getQueryHeader", &World::getQueryHeader)
        .function("getQueryHitsView", &World::getQueryHitsView)
        .function("getRayHitsView", &World::getRayHitsView)
        .function("getBatchOffsetsView", &World::getBatchOffsetsView)
        .function("getBatchInputView", &World::getBatchInputView)
        .function("getBatchExcludeView", &World::getBatchExcludeView)
        .function("navCreate", &World::navCreate)
        .function("navDestroy", &World::navDestroy)
        .function("navHasGrid", &World::navHasGrid)
        .function("navCols", &World::navCols)
        .function("navRows", &World::navRows)
        .function("navAddBox", &World::navAddBox)
        .function("navAddDisc", &World::navAddDisc)
        .function("navCommitBase", &World::navCommitBase)
        .function("navSetTerrainWeights", &World::navSetTerrainWeights)
        .function("navTrack", &World::navTrack)
        .function("navSetDynamic", &World::navSetDynamic)
        .function("navPushDynamic", &World::navPushDynamic)
        .function("navPopDynamic", &World::navPopDynamic)
        .function("navDynamicLayers", &World::navDynamicLayers)
        .function("navBuildHierarchy", &World::navBuildHierarchy)
        .function("navSync", &World::navSync)
        .function("navReserve", &World::navReserve)
        .function("findPaths", &World::findPaths)
        .function("navFindPath", &World::navFindPath)
        .function("navCancel", &World::navCancel)
        .function("navClearRequests", &World::navClearRequests)
        .function("navGetHeader", &World::navGetHeader)
        .function("navGetRequestView", &World::navGetRequestView)
        .function("navGetDiscView", &World::navGetDiscView)
        .function("navGetOutView", &World::navGetOutView)
        .function("navGetBaseView", &World::navGetBaseView)
        .function("navGetBlockedView", &World::navGetBlockedView)
        .function("navGetDynamicView", &World::navGetDynamicView)
        .function("clear", &World::clear)
        .function("setHasPenetrationResolution", &World::setHasPenetrationResolution)
        .function("setHasRestitution", &World::setHasRestitution)
        .function("setHasFriction", &World::setHasFriction)
        .function("setHasKrb", &World::setHasKrb)
        .function("setSpeculativeMargin", &World::setSpeculativeMargin)
        .function("getSpeculativeMargin", &World::getSpeculativeMargin);
}
#endif
