#ifndef WORLD_H
#define WORLD_H

#include <unordered_map>
#include <unordered_set>
#include <vector>
#include <utility>
#include <algorithm>
#include <memory>
#ifdef GEARBOX_MT
#include <mutex>
#include <future>
#include "thread-pool.h"
#endif

#ifdef __EMSCRIPTEN__
#include <emscripten/val.h>
#endif

#include "debug.h"
#include "vec2.h"
#include "force-field.h"
#include "aerodynamics.h"
#include "buoyancy.h"
#include "bvh.h"
#include "collision-solver.h"
#include "constants.h"
#include "joint.h"
#include "solver-data.h"
#include "simd-math.h"
#include "spatial-query.h"

namespace nav { class NavSystem; }

class Body;
class Fixture;
class Joint;
class DistanceJoint;
class SpringJoint;

struct PairHash {
    size_t operator()(const std::pair<int, int>& p) const {
        int first = p.first;
        int second = p.second;
        if (first > second) std::swap(first, second);
        return std::hash<int>()(first) ^ (std::hash<int>()(second) << 1);
    }
};

struct PairEqual {
    bool operator()(const std::pair<int, int>& a, const std::pair<int, int>& b) const {
        int a1 = a.first, a2 = a.second;
        int b1 = b.first, b2 = b.second;
        if (a1 > a2) std::swap(a1, a2);
        if (b1 > b2) std::swap(b1, b2);
        return a1 == b1 && a2 == b2;
    }
};

struct ThreadLocalSolver {
    CollisionSolver solver;
    std::unordered_set<std::pair<int, int>, PairHash, PairEqual> collisionPairs;
    ThreadLocalSolver(World& world) : solver(world) {}
};

struct ContactConstraint {
    Body* a;
    Body* b;
    Fixture* fA;
    Fixture* fB;
    Vec2 point;
    Vec2 normal;
    float depth;
    Vec2 rA, rB;
    float normalMass, tangentMass;
    Vec2 tangent;
    float staticFriction, kineticFriction;
    float bias;
    float restitution;
    float normalImpulse, frictionImpulse;
    float frictionNormalBase;
    float frictionSupportCap = -1.f;
    float cachedFrictionImpulse = 0.0f;
    float krbPositionScale;
    ContactID id;
    bool inIsland;
    bool loadedFace = false;
    bool gapLimit = false;
    ContactConstraint* nextSupport = nullptr;
    unsigned incomingLinks = 0;
    
    Vec2 localAnchorA, localAnchorB, localNormalA;

    void preSolve(float dt, bool enableRestitution, bool enablePenetration, bool enableFriction);
    static void preSolveSIMD(ContactConstraint** batch, float dt, bool enableRestitution, bool enablePenetration, bool enableFriction);
    static void solveFastSIMD(ContactConstraint** batch);
    void solve(bool enableNormal, bool enableFriction);
    void solvePosition();

    ContactConstraint() : normalImpulse(0.0f), frictionImpulse(0.0f), frictionNormalBase(0.0f), krbPositionScale(1.0f), staticFriction(0.0f), kineticFriction(0.0f), inIsland(false) {}

    // Temporary storage during iterations
    struct SolverContext {
        void* a; 
        void* b; 
    } context;

    void solveFast();
};

struct StoredImpulse {
    ContactID id;
    float initialFrictionImpulse;
    float normalImpulse;
    float frictionImpulse;
};

struct WarmStartData {
    StoredImpulse impulses[2];
    int count = 0;
};

struct ChainResidualStats {
    int pathCount = 0;
    int eligibleContactCount = 0;
    float maxApproachingVn = 0.0f;
    int visitedPathCount = 0;
    int appliedPathCount = 0;
    int reprojectedJointCount = 0;
};

// A positive impulse on both contact normals can transfer load through a
// light intermediate body without alternately accelerating it up and down.
struct ContactLoadPair {
    ContactConstraint* load;
    ContactConstraint* support;
    int middleIndex, loadIndex;
    Vec2 middleLinear, loadLinear;
    float middleAngular, loadAngular;
    float effectiveMass;
};

struct SupportRow {
    ContactConstraint* contact;
    int bodyIndex;
    Vec2 axis;
    float moment, weight;
};

struct SupportPath {
    size_t begin, end;
    float effectiveMass;
};

struct Island {
    std::vector<Body*> bodies;
    std::vector<ContactConstraint*> contacts;
    std::vector<Joint*> joints;
    
    std::vector<std::vector<ContactConstraint*>> contactBatches;
    std::vector<std::vector<Joint*>> jointBatches;

    std::vector<ContactLoadPair> loadPairs;
    std::vector<SupportRow> supportRows;
    std::vector<SupportPath> supportPaths;
    bool canSleep;
    int chainPathCount = 0;
    int chainEligibleContactCount = 0;
    float chainMaxApproachingVn = 0.0f;
    int chainPassVisitedPathCount = 0;
    int chainPassAppliedPathCount = 0;
    int chainPassReprojectedJointCount = 0;

    Island() : canSleep(false) {}

    void clear() {
        // Discard oversized buffers after topology changes. Steady islands keep
        // their member storage, while DFS always reconstructs membership.
        auto recycle = [](auto& entries) {
            if (entries.size() < entries.capacity() / 4) entries.shrink_to_fit();
            entries.clear();
        };
        recycle(bodies);
        recycle(contacts);
        recycle(joints);
        recycle(loadPairs);
        recycle(supportRows);
        recycle(supportPaths);
        // _colorIsland recycles each contact batch when rebuilding the coloring.
        recycle(jointBatches);
        canSleep = false;
        chainPathCount = 0;
        chainEligibleContactCount = 0;
        chainMaxApproachingVn = 0.0f;
        chainPassVisitedPathCount = 0;
        chainPassAppliedPathCount = 0;
        chainPassReprojectedJointCount = 0;
    }
};

class World {
private:
    std::unordered_map<int, Body*> bodiesMap;
    std::vector<Body*> bodiesList;
    std::vector<Body*> _idToBody;
    std::unordered_map<int, Fixture*> fixturesMap;
    std::vector<Fixture*> fixturesList;
    std::vector<Fixture*> _idToFixture;
    
    std::unordered_map<int, std::unique_ptr<Joint>> jointsMap;
    std::vector<DistanceJoint*> distanceJoints;
    std::vector<SpringJoint*> springJoints;
    CollisionSolver collisionSolver;
    std::vector<unsigned> broadPairCounts;

    float timeStep = 1.0f / 60.0f;
    Vec2 gravity = Vec2(0.0f, 0.0f);

    bool hasPenetrationResolution = true;
    bool hasRestitution = true;
    bool hasFriction = true;
    bool hasKrb = true;
    std::vector<ContactConstraint> contactConstraints;
    std::vector<std::vector<ContactConstraint*>> bodyToContacts;
    std::vector<float> eventData;
#ifdef GEARBOX_MT
    std::mutex eventMutex;
#endif
    int velocityIterations = 8;
    int positionIterations = 3;
    int velocitySubSteps = 1;
    float speculativeMargin = 0.01f; // Default speculative margin
    ChainResidualStats lastChainResidual;
    int nextFixtureId = 1;

#ifdef GEARBOX_MT
    std::unique_ptr<ThreadPool> ownedThreadPool;
    ThreadPool* threadPool = nullptr;
    std::vector<std::unique_ptr<ThreadLocalSolver>> mtSolvers;
#endif

    std::vector<Island> islandScratch;
#ifdef GEARBOX_MT
    struct SpringWorkRange {
        size_t begin, end;
        std::vector<size_t> islands;
    };
    std::vector<SpringWorkRange> springWork;
    void planSpringWork(const std::vector<Island>& islands);
#endif
    bool awakeJointGraphValid = false;
#ifdef GEARBOX_MT
    size_t velocityBatchSize = 1;
    size_t positionBatchSize = 1;
#endif
    std::vector<SolverData> solverBodies;
    std::vector<float> pendulumPeakMechE;
private:

    std::unordered_set<std::pair<int, int>, PairHash, PairEqual> currentPairs;
    std::unordered_set<std::pair<int, int>, PairHash, PairEqual> prevPairs;
    std::unordered_map<std::pair<int, int>, int, PairHash, PairEqual> bodyContactCounts;
    std::unordered_map<std::pair<int, int>, float, PairHash, PairEqual> resolvedImpulses;
    std::unordered_map<std::pair<int, int>, WarmStartData, PairHash, PairEqual> warmStartImpulses;
    std::unordered_set<std::pair<int, int>, PairHash, PairEqual> disabledPairs;

    // Spatial query buffers (PER-856). Grown geometrically, never shrunk.
    std::vector<int32_t> queryHits;
    std::vector<float> rayHits;
    std::vector<int32_t> batchOffsets;
    std::vector<float> batchInput;
    std::vector<int32_t> batchExclude;
    std::vector<int32_t> queryHeader = std::vector<int32_t>(4, 0);
    std::vector<BvhNode*> queryCandidates;
    std::vector<BvhNode*> queryStack;
    std::vector<uint32_t> queryBodyStamp;
    uint32_t queryStampCounter = 0;
    std::vector<std::pair<RayHit, Fixture*>> rayScratch;
    std::vector<Fixture*> queryAccepted;
    const void* queryBufPtr[3] = {nullptr, nullptr, nullptr};
    size_t queryBufCap[3] = {0, 0, 0};

    void _queryBegin();
    int _queryEnd(int count);
    bool _queryAccepts(const Fixture* f, uint32_t mask, int flags, int excludeBodyId) const;
    void _queryNewStamp();
    void _emitAccepted(int flags);
    void _collectAabb(const Vec2& lo, const Vec2& hi, uint32_t mask, int flags);
    void _collectRadius(const Vec2& c, float radius, uint32_t mask, int flags, int excludeBodyId);

    std::unordered_map<int, int> tempBodyIdMap;
    std::unordered_map<int, int> tempFixtureIdMap;

    void _clearContactTracking();
    void _maybePruneBodyContactCounts();
    void _maybePrunePairs();

    void releaseFixtureSlot(Fixture* fixture);
    bool _hasOnlyCenteredRoundFixtures() const;
    void _syncFixturesSIMD(float dt, bool centeredRound);
    template<bool centeredRound> void _syncFixtureLayoutSIMD(float dt);
    void _buildAndProcessIslands(float dt, int substepIndex, bool centeredRound);
    void _colorIsland(Island& island, std::vector<uint64_t>& bodyBatchMasks);
    void _characterizeIslandChainResidual(Island& island);
    void _applyIslandChainRestitution(Island& island, const std::vector<Vec2>& prePgsV);
    void _applyWorldPendulumPackChainMap(const std::vector<Vec2>& prePgsV);
    void _reprojectIslandJointsAfterChainMap(Island& island);
    void _solveIslandVelocity(Island& island, float dt, int substepIndex, std::vector<Vec2>& prePgsAll);
    void _solveIslandPosition(Island& island, float dt, int substepIndex);
    void checkIslandSleep(Island& island, int substepIndex);

    std::unique_ptr<nav::NavSystem> navSys;

public:
    Bvh bvh;
#ifdef GEARBOX_BROWSER_BENCH
    size_t benchIslandsThatGrew = 0;
    size_t benchIslandMemberSlots = 0;
    size_t benchJointColorMaskEntries = 0;
    unsigned benchCandidates() const { return bvh.collisionPairs.size(); }
    unsigned benchLeafUpdates() const { return bvh.leafUpdates; }
    unsigned benchWorkerTasks() const {
#ifdef GEARBOX_MT
        return threadPool->completedTasks;
#else
        return 0;
#endif
    }
#endif
    float invTimeStep;
    std::vector<float> liveBodyFloatData;
    std::vector<int> liveBodyIntData;
    std::vector<float> liveFixtureFloatData;
    std::vector<int> liveFixtureIntData;

    std::unordered_map<int, float> decayMap;

    World();
    ~World();
    bool setWater(float x, float y, float density, bool drag = false, float vx = 0, float vy = 0);
    void clearWater();
    bool setBuoyancy(int id, float depth, const std::vector<Vec2>& hull);
    void clearBuoyancy(int id);
    void refreshBuoyancy(int id);
    Submersion getSubmersion(int id) const;
    bool setAir(float vx, float vy, float density, float sound = 343);
    bool setSpeedCurve(int id, bool mach, std::vector<SpeedPoint> points);
    bool setAirGrid(AirGrid grid, float sound = 343);
    bool setAerodynamics(int id, AerodynamicsDef def);
    bool setSilhouetteDrag(int id, AerodynamicsDef def);
    bool setAutomaticDrag(int id, float cd, float depth, float shear = 0, bool selfShielding = false);
    bool setLiftingSurfaces(int id, const std::vector<LiftingSurface>& wings);
    bool setDragSurfaces(int id, float cd, const std::vector<DragSurface>& surfaces, float shear = 0);
    void disableAerodynamics(int id);
    void invalidateAerodynamicGeometry(int id);
    void fixtureGeometryChanged(int id);
#ifdef GEARBOX_AERO_TEST
    const AeroBody& aeroTestEntry(int id) { return aeroBodies.at(getBody(id)); }
    double aeroTestWidth(int id, Vec2 normal, bool useCache);
#endif
    unsigned createForceField(ForceFieldDef def);
    bool updateForceField(unsigned id, ForceFieldDef def);
    void removeForceField(unsigned id);

    void setVelocitySubSteps(int substeps) { velocitySubSteps = std::max(1, substeps); }
    int getVelocitySubSteps() const { return velocitySubSteps; }
    void setVelocityIterations(int iterations) { velocityIterations = std::max(1, iterations); }
    int getVelocityIterations() const { return velocityIterations; }
    void setPositionIterations(int iterations) { positionIterations = std::max(0, iterations); }
    int getPositionIterations() const { return positionIterations; }
    void setSpeculativeMargin(float margin) { speculativeMargin = std::max(0.0f, margin); }
    float getSpeculativeMargin() const { return speculativeMargin; }
    float getPendulumPeakMechE(int idx) const {
        if (idx < 0 || static_cast<size_t>(idx) >= pendulumPeakMechE.size()) {
            return 0.0f;
        }
        return pendulumPeakMechE[idx];
    }
    void setPendulumPeakMechE(int idx, float energy) {
        if (idx < 0 || static_cast<size_t>(idx) >= pendulumPeakMechE.size()) {
            return;
        }
        pendulumPeakMechE[idx] = energy;
    }

    int createBody(int id, emscripten_val options);
    int editTerrainFixture(int bodyId, int fixtureId, emscripten_val options);
    int createFixture(int bodyId, int fixtureId, emscripten_val options, bool recomputeMass = true);
    int removeObject(int id);

    int createHingeJoint(int id, int bodyAId, int bodyBId, float anchorAX, float anchorAY, float anchorBX, float anchorBY);
    int createDistanceJoint(int id, int bodyAId, int bodyBId, float anchorAX, float anchorAY, float anchorBX, float anchorBY, float length);
    int createSpringJoint(int id, int bodyAId, int bodyBId, float anchorAX, float anchorAY, float anchorBX, float anchorBY, float length, float frequencyHz, float dampingRatio);
    int createGearJoint(int id, int joint1Id, int joint2Id, float ratio);
    void removeJoint(int id);
    Joint* getJoint(int id);

    void updateBodyId(int oldId, int newId);
    void updateFixtureId(int oldId, int newId);
    void updateJointId(int oldId, int newId);
    void syncDefragmentedIds();

    void setTimeStep(float dt);
    float getTimeStep() const { return timeStep; }
    void setHasPenetrationResolution(bool value);
    void setHasRestitution(bool value);
    void setHasFriction(bool value);
    void setHasKrb(bool value);
    bool getHasKrb() const { return hasKrb; }
    void setGravity(float x, float y);
    Vec2 getGravity() const { return gravity; }
    ChainResidualStats getLastChainResidual() const { return lastChainResidual; }

    std::vector<int> queryBodiesAtPoint(float x, float y, uint32_t mask = 0xFFFFFFFF);

    // --- Spatial queries (PER-856) ---------------------------------------
    // All walk the BVH broadphase, then run an exact shape test on its candidates.
    // A fixture matches when (categoryBits & mask) != 0; see QUERY_FLAG_* for flags.
    // Hits land in reused buffers: queryHits holds [fixtureId, bodyId] pairs (internal ids),
    // rayHits holds [t, px, py, nx, ny] per hit. Each call returns its hit count.
    int queryAABB(float minX, float minY, float maxX, float maxY, uint32_t mask = 0xFFFFFFFF, int flags = 0);
    int queryRadius(float x, float y, float radius, uint32_t mask = 0xFFFFFFFF, int flags = 0);
    // Ray p1->p2. Default: closest hit only; QUERY_FLAG_RAY_ALL returns every hit sorted by t.
    // excludeBodyId (internal id, -1 = none) skips one body, e.g. the shooter.
    int raycast(float x1, float y1, float x2, float y2, uint32_t mask = 0xFFFFFFFF, int flags = 0, int excludeBodyId = -1);
    // Batched radius query: centres from batchInput ([x, y, radius] per query) and
    // batchExclude (internal body id to skip per query, -1 = none). Hits for query i are
    // queryHits pairs [batchOffsets[i], batchOffsets[i+1]). Returns the total hit count.
    int queryRadiusBatch(int count, uint32_t mask = 0xFFFFFFFF, int flags = 0);
    // Grows the batch input buffers to hold `count` queries.
    void reserveQueryBatch(int count);

    const std::vector<int32_t>& getQueryHits() const { return queryHits; }
    const std::vector<float>& getRayHits() const { return rayHits; }
    const std::vector<int32_t>& getBatchOffsets() const { return batchOffsets; }
    std::vector<float>& getBatchInputBuffer() { return batchInput; }
    std::vector<int32_t>& getBatchExcludeBuffer() { return batchExclude; }
    // [0] = generation, bumped whenever a query buffer moves or grows. Allocated once; never moves.
    int getQueryBufferGeneration() const { return queryHeader[0]; }
    Fixture* getFixtureAtIndex(int index) const;
    std::vector<int> queryFixturesAtPoint(float x, float y, uint32_t mask = 0xFFFFFFFF);
    Body* getBody(int id) const;
    Body* getBodyAtIndex(int index) const;
    Fixture* getFixture(int id) const;
    int getBodyCount() const;
    int getFixtureCount() const;
    int findFixtureIndex(int id);

#ifdef __EMSCRIPTEN__
    emscripten_val getLiveBodyFloatData();
    emscripten_val getLiveBodyIntData();
    emscripten_val getLiveFixtureFloatData();
    emscripten_val getLiveFixtureIntData();
    emscripten_val getEventData();
    // Views over the full capacity of the query buffers; re-fetch when the generation changes.
    emscripten_val getQueryHeader();
    emscripten_val getQueryHitsView();
    emscripten_val getRayHitsView();
    emscripten_val getBatchOffsetsView();
    emscripten_val getBatchInputView();
    emscripten_val getBatchExcludeView();
#endif
    // --- Navigation (PER-871) ------------------------------------------------------------
    // One occupancy grid per world with native A* / HPA* (see nav.h and docs/navigation.md).
    // The step only notes which tracked fixtures moved; findPaths() runs every queued request
    // within a node budget and writes the results to the nav output buffer in one call.
    void navCreate(double minX, double minY, double maxX, double maxY, double cell, double clearance, int flags);
    void navDestroy();
    bool navHasGrid() const;
    int navCols() const;
    int navRows() const;
    void navAddBox(double x, double y, double w, double h, double angle);
    void navAddDisc(double x, double y, double r, double keepOut);
    // Cells [c0..c1] x [r0..r1] of the base layer were written through the base view (c0 < 0: all).
    void navCommitBase(int c0, int r0, int c1, int r1);
    // Fixtures whose categoryBits & mask != 0 block their cells (flags & 1: sensors too). 0 = off.
    void navTrack(uint32_t mask, int flags);
    // Moving obstacles from the disc input buffer ([x, y, r] per disc).
    void navSetDynamic(int count);
    void navPushDynamic(int count);
    void navPopDynamic();
    int navDynamicLayers() const;
    void navBuildHierarchy(int cluster, int wideEntrance);
    void navSync();
    void navReserve(int requests, int discs);
    int findPaths(double budget, double minSlice, int newCount);
    int navFindPath(double fx, double fy, double tx, double ty, int mode, double maxExpanded);
    void navCancel(int id);
    void navClearRequests();
    nav::NavSystem& navSystem();
#ifdef __EMSCRIPTEN__
    bool navSetTerrainWeights(emscripten_val weights);
    emscripten_val navGetHeader();
    emscripten_val navGetRequestView();
    emscripten_val navGetDiscView();
    emscripten_val navGetOutView();
    emscripten_val navGetBaseView();
    emscripten_val navGetBlockedView();
    emscripten_val navGetDynamicView();
#endif
    int getEventCount();
    const std::vector<float>& getEventBuffer() const { return eventData; }
    void addEvent(int type, int bodyA, int bodyB, int fixtureA, int fixtureB, float impulse);

    void step();
    void _doIntegrateVelocities();
    void _doIntegrateVelocitiesSubStep(float dt);
    void _doBroadPhase();
    void _doIntegrateVelocitiesSIMD(float dt);
    void _doIntegratePositionsSIMD(float dt);
    void _syncFixturesSIMD(float dt);
    void _doNarrowPhase(float dt);
    void _doContactManagement();
    void _doResolution(float dt, int substepIndex);
    void clear();

private:
    template<bool HasAerodynamics> void integrateVelocityLanes(float dt);
    AirSample air;
    float soundSpeed = 343;
    std::unique_ptr<AirGrid> airGrid;
    std::unordered_map<Body*, AeroBody> aeroBodies;
    std::unordered_map<Body*, BuoyantBody> buoyantBodies;
    Vec2 waterPoint;
    float waterDensity = 0;
    bool waterDrag = false;
    Vec2 waterVelocity;
    bool hasActiveBuoyancy = false;
    void applyBuoyancy(float dt);
    bool buoyancyBalancesWeight(const Body& body) const;
    void applyAerodynamics(float dt);
    std::unique_ptr<ForceFieldState> forceFields;
    unsigned nextForceFieldId = 1;
};

#endif
