#pragma once

#include <vector>
#include <cstdint>
#include "vec2.h"

class Fixture;
class World;

union ContactID {
    struct {
        uint8_t indexA;
        uint8_t indexB;
        uint8_t typeA; // 0 = vertex, 1 = face
        uint8_t typeB;
    } features;
    uint32_t key;
    
    ContactID() : key(0) {}
    ContactID(uint32_t k) : key(k) {}
};

struct CollisionInfo {
    bool isColliding;
    Vec2 contactPoint;
    Vec2 normal;
    float penetrationDepth;
    int indexA; // Fixture index
    int indexB; // Fixture index
    Vec2 relativeVelocity;
    float normalImpulseMagnitude;
    ContactID id;
    bool gapLimit = false; // Secondary endpoint of an already contacting face.
};

class CollisionSolver {
public:
    std::vector<CollisionInfo> collisions;
    World& world;

    CollisionSolver(World& world);

    void clear();
    bool solve(int indexA, int indexB, float dt);
    int _solveCircleCircleSIMD(int indexA, const int indicesB[4], float dt);
    int _solveCirclePointSIMD(int indexA, const int indicesB[4], float dt);

    static bool testPointCircle(const Vec2& point, const Vec2& center, float radius);
    static bool testPointAabb(const Vec2& point, const Vec2& center, float width, float height);
    static bool testPointBox(const Vec2& point, const Vec2& center, float width, float height, float rotation);
    static bool testPointCapsule(const Vec2& point, const Vec2& center, float radius, float height, float rotation);
    static bool testPointPolygon(const Vec2& point, const std::vector<Vec2>& vertices);

private:
    int _indexA = 0;
    int _indexB = 0;
    float _dt = 0.0f;
    static constexpr float speculativeTravelFraction = 0.25f;
    float _speculativeMargin = 0.0f;
    Vec2 _relativeVelocity;

    // For a closest-point pair with signed overlap depth, keep an existing
    // speculative candidate or one predicted to cross beyond contact slop.
    bool reachesContact(float depth, float normalSpeed) const;
    Vec2 contactVelocity(int bodyIndex, Vec2 point) const;
    void _swap();
    float closestPointsBetweenLines(const Vec2& p1, const Vec2& p2, const Vec2& p3, const Vec2& p4, Vec2& pointOnLine1, Vec2& pointOnLine2);

    bool terrainContainsCentre(const Fixture*, const Fixture*) const;
    bool terrainContacts(const Fixture*, const Fixture*);
    bool terrainFace(const Fixture*, const Fixture*, const Vec2*, int);
    bool _solveAabbAabb();
    bool _solveAabbPoint();
    bool _solveAabbCircle();
    bool _solveCircleCircle();
    bool _solveCirclePoint();
    bool _solveBoxBox();
    bool _solveBoxPoint();
    bool _solveCircleBox();
    bool _solveCapsuleCircle();
    bool _solveCapsuleBox();
    bool _solveCapsuleCapsule();
    bool _solveCapsulePoint();

    bool _solvePolygonPolygon();
    bool _solvePolygonPoint();
    bool _solvePolygonCircle();
    bool _solvePolygonBox();
    bool _solvePolygonCapsule();
    bool _solvePolygonAabb();
};
