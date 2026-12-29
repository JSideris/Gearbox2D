#include "collision-solver.h"
#include "world.h"
#include "constants.h"
#include <cmath>
#include <algorithm>
#include <cfloat>

using namespace std;

bool CollisionSolver::_solveBoxBox() {
    // Resolve equal separating axes in a consistent fixture order.
    if (world.liveFixtureIntData[GET_FIXTURE_IDATA_INDEX(_indexA, FIXTURE_IDATA_ID)] >
        world.liveFixtureIntData[GET_FIXTURE_IDATA_INDEX(_indexB, FIXTURE_IDATA_ID)]) {
        _swap();
    }
    int bIdxA = world.liveFixtureIntData[GET_FIXTURE_IDATA_INDEX(_indexA, FIXTURE_IDATA_BODY_INDEX)];
    int bIdxB = world.liveFixtureIntData[GET_FIXTURE_IDATA_INDEX(_indexB, FIXTURE_IDATA_BODY_INDEX)];

    auto getFixtureWorldPos = [&](int fIdx, int bIdx) {
        float bx = world.liveBodyFloatData[GET_BODY_FDATA_INDEX(bIdx, BODY_FDATA_X)];
        float by = world.liveBodyFloatData[GET_BODY_FDATA_INDEX(bIdx, BODY_FDATA_Y)];
        float br = world.liveBodyFloatData[GET_BODY_FDATA_INDEX(bIdx, BODY_FDATA_R)];
        float lx = world.liveFixtureFloatData[GET_FIXTURE_FDATA_INDEX(fIdx, FIXTURE_FDATA_LOCAL_X)];
        float ly = world.liveFixtureFloatData[GET_FIXTURE_FDATA_INDEX(fIdx, FIXTURE_FDATA_LOCAL_Y)];
        float lr = world.liveFixtureFloatData[GET_FIXTURE_FDATA_INDEX(fIdx, FIXTURE_FDATA_LOCAL_R)];
        
        Vec2 worldPos(bx, by);
        if (lx != 0.f || ly != 0.f) {
            float cosR = cos(br), sinR = sin(br);
            worldPos += Vec2(lx * cosR - ly * sinR, lx * sinR + ly * cosR);
        }
        
        int shape = world.liveFixtureIntData[GET_FIXTURE_IDATA_INDEX(fIdx, FIXTURE_IDATA_SHAPE)];
        float worldRot = (shape == (int)ObjectShape::AABB) ? 0.0f : (br + lr);
        
        return make_pair(worldPos, worldRot);
    };

    auto [pA, rotA] = getFixtureWorldPos(_indexA, bIdxA);
    auto [pB, rotB] = getFixtureWorldPos(_indexB, bIdxB);
    float wA = world.liveFixtureFloatData[GET_FIXTURE_FDATA_INDEX(_indexA, FIXTURE_FDATA_W)];
    float hA = world.liveFixtureFloatData[GET_FIXTURE_FDATA_INDEX(_indexA, FIXTURE_FDATA_H)];
    float wB = world.liveFixtureFloatData[GET_FIXTURE_FDATA_INDEX(_indexB, FIXTURE_FDATA_W)];
    float hB = world.liveFixtureFloatData[GET_FIXTURE_FDATA_INDEX(_indexB, FIXTURE_FDATA_H)];

    Vec2 axesA[2] = { Vec2(cos(rotA), sin(rotA)), Vec2(-sin(rotA), cos(rotA)) };
    Vec2 axesB[2] = { Vec2(cos(rotB), sin(rotB)), Vec2(-sin(rotB), cos(rotB)) };
    float halfA[2] = { wA / 2.0f, hA / 2.0f };
    float halfB[2] = { wB / 2.0f, hB / 2.0f };

    const Vec2 centerA(world.liveBodyFloatData[GET_BODY_FDATA_INDEX(bIdxA, BODY_FDATA_X)],
                       world.liveBodyFloatData[GET_BODY_FDATA_INDEX(bIdxA, BODY_FDATA_Y)]);
    const Vec2 centerB(world.liveBodyFloatData[GET_BODY_FDATA_INDEX(bIdxB, BODY_FDATA_X)],
                       world.liveBodyFloatData[GET_BODY_FDATA_INDEX(bIdxB, BODY_FDATA_Y)]);
    const float spinA = world.liveBodyFloatData[GET_BODY_FDATA_INDEX(bIdxA, BODY_FDATA_RS)];
    const float spinB = world.liveBodyFloatData[GET_BODY_FDATA_INDEX(bIdxB, BODY_FDATA_RS)];
    const Vec2 offsetA = pA - centerA, offsetB = pB - centerB;
    const Vec2 centerVelocity = _relativeVelocity + offsetB.perp() * spinB - offsetA.perp() * spinA;
    // An AABB translates with its fixture center but its axes stay fixed.
    const float turnA = world.liveFixtureIntData[GET_FIXTURE_IDATA_INDEX(_indexA, FIXTURE_IDATA_SHAPE)] == (int)ObjectShape::BOX ? spinA : 0.f;
    const float turnB = world.liveFixtureIntData[GET_FIXTURE_IDATA_INDEX(_indexB, FIXTURE_IDATA_SHAPE)] == (int)ObjectShape::BOX ? spinB : 0.f;
    const float fastTravel = speculativeTravelFraction * std::min({wA, hA, wB, hB});

    Vec2 relPos = pB - pA;
    float minOverlap = FLT_MAX;
    int bestAxis = -1;

    const float parallel = std::abs(axesA[0].dot(axesB[0]));
    const float perpendicular = std::abs(axesA[0].dot(axesB[1]));
    const float normA = axesA[0].magnitudeSquared(), normB = axesB[0].magnitudeSquared();
    const float radiusA[4] = {
        halfA[0] * normA, halfA[1] * normA,
        halfA[0] * parallel + halfA[1] * perpendicular,
        halfA[0] * perpendicular + halfA[1] * parallel
    };
    const float radiusB[4] = {
        halfB[0] * parallel + halfB[1] * perpendicular,
        halfB[0] * perpendicular + halfB[1] * parallel,
        halfB[0] * normB, halfB[1] * normB
    };
    for (int i = 0; i < 4; ++i) {
        Vec2 axis = (i < 2) ? axesA[i] : axesB[i - 2];
        const float separation = relPos.dot(axis);
        float dist = abs(separation);
        float overlap = radiusA[i] + radiusB[i] - dist;

        if (overlap < -_speculativeMargin) {
            // Bound closing speed along this axis, including the angular velocity
            // of the corners. The narrow phase checks each actual endpoint below.
            const float closing = (separation >= 0.f ? -1.f : 1.f) * centerVelocity.dot(axis)
                                + std::abs(turnA) * radiusA[i ^ 1] + std::abs(turnB) * radiusB[i ^ 1];
            if (closing * _dt < std::max(-overlap, fastTravel)) return false;
        }
        if (overlap < minOverlap) {
            minOverlap = overlap;
            bestAxis = i;
        }
    }

    // Identify reference and incident boxes
    bool aIsReference = (bestAxis < 2);
    Vec2 normal = aIsReference ? axesA[bestAxis] : axesB[bestAxis - 2];
    if (normal.dot(relPos) < 0) normal = normal * -1.0f;

    // The normal now points from A to B.
    // If B is reference, normal should point from B to A for clipping logic, 
    // but we'll stick to normal pointing from A to B and adjust.

    Vec2 refP = aIsReference ? pA : pB;
    Vec2 incP = aIsReference ? pB : pA;
    Vec2* refAxes = aIsReference ? axesA : axesB;
    Vec2* incAxes = aIsReference ? axesB : axesA;
    float* refHalf = aIsReference ? halfA : halfB;
    float* incHalf = aIsReference ? halfB : halfA;
    Vec2 refNormal = aIsReference ? normal : normal * -1.0f;

    // Find incident face
    int incAxisIdx = 0;
    float minDot = FLT_MAX;
    for (int i = 0; i < 2; ++i) {
        float d = incAxes[i].dot(refNormal);
        if (d < minDot) { minDot = d; incAxisIdx = i; }
        if (-incAxes[i].dot(refNormal) < minDot) { minDot = -incAxes[i].dot(refNormal); incAxisIdx = i + 2; }
    }

    Vec2 incVertices[2];
    if (incAxisIdx == 0) { // +X face
        incVertices[0] = incP + incAxes[0] * incHalf[0] + incAxes[1] * incHalf[1];
        incVertices[1] = incP + incAxes[0] * incHalf[0] - incAxes[1] * incHalf[1];
    } else if (incAxisIdx == 2) { // -X face
        incVertices[0] = incP - incAxes[0] * incHalf[0] + incAxes[1] * incHalf[1];
        incVertices[1] = incP - incAxes[0] * incHalf[0] - incAxes[1] * incHalf[1];
    } else if (incAxisIdx == 1) { // +Y face
        incVertices[0] = incP + incAxes[1] * incHalf[1] + incAxes[0] * incHalf[0];
        incVertices[1] = incP + incAxes[1] * incHalf[1] - incAxes[0] * incHalf[0];
    } else { // -Y face
        incVertices[0] = incP - incAxes[1] * incHalf[1] + incAxes[0] * incHalf[0];
        incVertices[1] = incP - incAxes[1] * incHalf[1] - incAxes[0] * incHalf[0];
    }

    // Clip against side planes of reference box
    int refSideAxisIdx = (bestAxis % 2 == 0) ? 1 : 0;
    Vec2 sideAxis = refAxes[refSideAxisIdx];
    float sideOffset1 = sideAxis.dot(refP + sideAxis * refHalf[refSideAxisIdx]);
    float sideOffset2 = -sideAxis.dot(refP - sideAxis * refHalf[refSideAxisIdx]);

    auto clip = [](Vec2 vIn[2], Vec2 n, float offset, Vec2 vOut[2]) -> int {
        int count = 0;
        float d1 = n.dot(vIn[0]) - offset;
        float d2 = n.dot(vIn[1]) - offset;
        if (d1 <= 0) vOut[count++] = vIn[0];
        if (d2 <= 0) vOut[count++] = vIn[1];
        if (d1 * d2 < 0) {
            float alpha = d1 / (d1 - d2);
            vOut[count++] = vIn[0] + (vIn[1] - vIn[0]) * alpha;
        }
        return count;
    };

    Vec2 clippedVertices[2], tempVertices[2];
    int count = clip(incVertices, sideAxis, sideOffset1, tempVertices);
    if (count < 2) return false;
    count = clip(tempVertices, sideAxis * -1.0f, sideOffset2, clippedVertices);
    if (count < 2) return false;

    // Clip against reference face plane
    float refOffset = refNormal.dot(refP + refNormal * refHalf[bestAxis % 2]);
    
    // Cache the two ends of the support interval in a stable fixture frame.
    // Clipping can reverse output order, and either face can win the SAT tie.
    const int refFace = bestAxis % 2 + (refNormal.dot(refAxes[bestAxis % 2]) < 0 ? 2 : 0);
    const int faceA = aIsReference ? refFace : incAxisIdx;
    const int faceB = aIsReference ? incAxisIdx : refFace;
    const Vec2 edge = axesA[1 - faceA % 2];
    const bool firstIsHigh = (clippedVertices[0] - clippedVertices[1]).dot(edge) > 0;

    bool foundCollision = false;
    for (int i = 0; i < count; ++i) {
        float d = refNormal.dot(clippedVertices[i]) - refOffset;
        Vec2 contactPoint = clippedVertices[i]; // Deepest points are on the incident box
        float penetration = -d;

        const Vec2 relativeVel = centerVelocity + (contactPoint - pB).perp() * turnB - (contactPoint - pA).perp() * turnA;

        // Check for speculative contact
        float vn = relativeVel.dot(normal);
        bool gapLimit = false;
        if (penetration <= 0.f) {
            if (vn >= penetration / _dt) continue;
            const float travel = -vn * _dt;
            if (d > _speculativeMargin && travel < fastTravel) {
                // A face can pivot about its supported end and bury the other
                // corner even below the speed threshold for isolated impacts.
                if (travel - d <= PENETRATION_SLOP ||
                    refNormal.dot(clippedVertices[1 - i]) >= refOffset) continue;
                gapLimit = true;
            }
        }

        foundCollision = true;

        const bool highEndpoint = (i == 0) == firstIsHigh;
        const ContactID id((highEndpoint << 4) | (faceB << 2) | faceA);

        collisions.push_back(CollisionInfo{true, contactPoint, normal, penetration, _indexA, _indexB, relativeVel, 0.0f, id, gapLimit});
    }

    return foundCollision;
}

bool CollisionSolver::_solveBoxPoint() {
    int bIdxA = world.liveFixtureIntData[GET_FIXTURE_IDATA_INDEX(_indexA, FIXTURE_IDATA_BODY_INDEX)];
    int bIdxB = world.liveFixtureIntData[GET_FIXTURE_IDATA_INDEX(_indexB, FIXTURE_IDATA_BODY_INDEX)];

    auto getFixtureWorldPos = [&](int fIdx, int bIdx) {
        float bx = world.liveBodyFloatData[GET_BODY_FDATA_INDEX(bIdx, BODY_FDATA_X)];
        float by = world.liveBodyFloatData[GET_BODY_FDATA_INDEX(bIdx, BODY_FDATA_Y)];
        float br = world.liveBodyFloatData[GET_BODY_FDATA_INDEX(bIdx, BODY_FDATA_R)];
        float lx = world.liveFixtureFloatData[GET_FIXTURE_FDATA_INDEX(fIdx, FIXTURE_FDATA_LOCAL_X)];
        float ly = world.liveFixtureFloatData[GET_FIXTURE_FDATA_INDEX(fIdx, FIXTURE_FDATA_LOCAL_Y)];
        float lr = world.liveFixtureFloatData[GET_FIXTURE_FDATA_INDEX(fIdx, FIXTURE_FDATA_LOCAL_R)];
        
        float cosR = cos(br), sinR = sin(br);
        Vec2 worldPos(bx + (lx * cosR - ly * sinR), by + (lx * sinR + ly * cosR));
        
        int shape = world.liveFixtureIntData[GET_FIXTURE_IDATA_INDEX(fIdx, FIXTURE_IDATA_SHAPE)];
        float worldRot = (shape == (int)ObjectShape::AABB) ? 0.0f : (br + lr);
        
        return make_pair(worldPos, worldRot);
    };

    auto [pA, rotA] = getFixtureWorldPos(_indexA, bIdxA);
    auto [pB, rotB] = getFixtureWorldPos(_indexB, bIdxB); // B is the point
    
    float wA = world.liveFixtureFloatData[GET_FIXTURE_FDATA_INDEX(_indexA, FIXTURE_FDATA_W)];
    float hA = world.liveFixtureFloatData[GET_FIXTURE_FDATA_INDEX(_indexA, FIXTURE_FDATA_H)];

    // Transform Point to Box local space
    Vec2 relPos = pB - pA;
    float cosA = cos(-rotA), sinA = sin(-rotA);
    Vec2 localPos(relPos.x * cosA - relPos.y * sinA, relPos.x * sinA + relPos.y * cosA);

    float halfW = wA / 2.0f;
    float halfH = hA / 2.0f;

    if (localPos.x >= -halfW - _speculativeMargin && localPos.x <= halfW + _speculativeMargin && 
        localPos.y >= -halfH - _speculativeMargin && localPos.y <= halfH + _speculativeMargin) {
        
        float d1 = localPos.x - (-halfW);
        float d2 = halfW - localPos.x;
        float d3 = localPos.y - (-halfH);
        float d4 = halfH - localPos.y;
        
        float minDist = min({d1, d2, d3, d4});
        float depth = minDist; // Can be negative if speculative

        Vec2 normalLocal;
        if (minDist == d1) normalLocal = Vec2(-1, 0);
        else if (minDist == d2) normalLocal = Vec2(1, 0);
        else if (minDist == d3) normalLocal = Vec2(0, -1);
        else normalLocal = Vec2(0, 1);
        
        // Transform normal back to world space
        float cosW = cos(rotA), sinW = sin(rotA);
        Vec2 normal(normalLocal.x * cosW - normalLocal.y * sinW, normalLocal.x * sinW + normalLocal.y * cosW);
        
        Vec2 vA(world.liveBodyFloatData[GET_BODY_FDATA_INDEX(bIdxA, BODY_FDATA_VX)], world.liveBodyFloatData[GET_BODY_FDATA_INDEX(bIdxA, BODY_FDATA_VY)]);
        Vec2 vB(world.liveBodyFloatData[GET_BODY_FDATA_INDEX(bIdxB, BODY_FDATA_VX)], world.liveBodyFloatData[GET_BODY_FDATA_INDEX(bIdxB, BODY_FDATA_VY)]);
        float wA_rot = world.liveBodyFloatData[GET_BODY_FDATA_INDEX(bIdxA, BODY_FDATA_RS)];
        
        Vec2 rA_vec = pB - pA;
        Vec2 totalVelocityA = vA + Vec2(-rA_vec.y * wA_rot, rA_vec.x * wA_rot);
        Vec2 relativeVel = vB - totalVelocityA;

        // Check for speculative contact
        float vn = relativeVel.dot(normal);
        if (depth <= 0.0f && vn >= depth / _dt) {
            return false;
        }
        
        ContactID id;
        id.features.indexA = 0; // point
        id.features.indexB = (minDist == d1) ? 0 : (minDist == d2) ? 1 : (minDist == d3) ? 2 : 3;
        id.features.typeA = 0; // vertex
        id.features.typeB = 1; // face
        
        collisions.push_back(CollisionInfo{true, pB, normal, minDist, _indexA, _indexB, vB - totalVelocityA, 0.0f, id});
        return true;
    }
    return false;
}
bool CollisionSolver::_solveCircleBox() {
    int bIdxA = world.liveFixtureIntData[GET_FIXTURE_IDATA_INDEX(_indexA, FIXTURE_IDATA_BODY_INDEX)];
    int bIdxB = world.liveFixtureIntData[GET_FIXTURE_IDATA_INDEX(_indexB, FIXTURE_IDATA_BODY_INDEX)];

    float rA = world.liveFixtureFloatData[GET_FIXTURE_FDATA_INDEX(_indexA, FIXTURE_FDATA_RADIUS)];
    
    auto getFixtureWorldPos = [&](int fIdx, int bIdx) {
        float bx = world.liveBodyFloatData[GET_BODY_FDATA_INDEX(bIdx, BODY_FDATA_X)];
        float by = world.liveBodyFloatData[GET_BODY_FDATA_INDEX(bIdx, BODY_FDATA_Y)];
        float br = world.liveBodyFloatData[GET_BODY_FDATA_INDEX(bIdx, BODY_FDATA_R)];
        float lx = world.liveFixtureFloatData[GET_FIXTURE_FDATA_INDEX(fIdx, FIXTURE_FDATA_LOCAL_X)];
        float ly = world.liveFixtureFloatData[GET_FIXTURE_FDATA_INDEX(fIdx, FIXTURE_FDATA_LOCAL_Y)];
        float lr = world.liveFixtureFloatData[GET_FIXTURE_FDATA_INDEX(fIdx, FIXTURE_FDATA_LOCAL_R)];
        
        float cosR = cos(br), sinR = sin(br);
        Vec2 worldPos(bx + (lx * cosR - ly * sinR), by + (lx * sinR + ly * cosR));
        
        int shape = world.liveFixtureIntData[GET_FIXTURE_IDATA_INDEX(fIdx, FIXTURE_IDATA_SHAPE)];
        float worldRot = (shape == (int)ObjectShape::AABB) ? 0.0f : (br + lr);
        
        return make_pair(worldPos, worldRot);
    };

    auto [pA, rotA] = getFixtureWorldPos(_indexA, bIdxA);
    auto [pB, rotB] = getFixtureWorldPos(_indexB, bIdxB);
    
    float wB = world.liveFixtureFloatData[GET_FIXTURE_FDATA_INDEX(_indexB, FIXTURE_FDATA_W)];
    float hB = world.liveFixtureFloatData[GET_FIXTURE_FDATA_INDEX(_indexB, FIXTURE_FDATA_H)];

    // Transform Circle center to Box local space
    Vec2 relPos = pA - pB;
    float cosB = cos(-rotB), sinB = sin(-rotB);
    Vec2 localPos(relPos.x * cosB - relPos.y * sinB, relPos.x * sinB + relPos.y * cosB);

    float halfW = wB / 2.0f;
    float halfH = hB / 2.0f;

    float closestX = max(-halfW, min(localPos.x, halfW));
    float closestY = max(-halfH, min(localPos.y, halfH));

    Vec2 closestPointLocal(closestX, closestY);
    Vec2 diffLocal = localPos - closestPointLocal;
    float distSq = diffLocal.magnitudeSquared();

    bool inside = false;
    float minDist = 0;
    float d1 = 0, d2 = 0, d3 = 0, d4 = 0;
    if (distSq == 0) {
        inside = true;
        d1 = localPos.x - (-halfW);
        d2 = halfW - localPos.x;
        d3 = localPos.y - (-halfH);
        d4 = halfH - localPos.y;
        
        minDist = min({d1, d2, d3, d4});
        if (minDist == d1) { closestPointLocal.x = -halfW; diffLocal = Vec2(-1, 0); }
        else if (minDist == d2) { closestPointLocal.x = halfW; diffLocal = Vec2(1, 0); }
        else if (minDist == d3) { closestPointLocal.y = -halfH; diffLocal = Vec2(0, -1); }
        else { closestPointLocal.y = halfH; diffLocal = Vec2(0, 1); }
        distSq = minDist * minDist;
    }

    float distance = sqrt(distSq);
    Vec2 normalLocal;
    float penetrationDepth;

    if (inside) {
        normalLocal = diffLocal;
        penetrationDepth = rA + distance;
    } else {
        normalLocal = (distance > 0.0001f) ? diffLocal / distance : Vec2(0.0f, -1.0f);
        penetrationDepth = rA - distance;
    }

    // Transform back to world space
    float cosW = cos(rotB), sinW = sin(rotB);
    Vec2 normal(normalLocal.x * cosW - normalLocal.y * sinW, normalLocal.x * sinW + normalLocal.y * cosW);

    Vec2 contactPoint(closestPointLocal.x * cosW - closestPointLocal.y * sinW + pB.x,
                      closestPointLocal.x * sinW + closestPointLocal.y * cosW + pB.y);

    Vec2 relativeVelocity = contactVelocity(bIdxB, contactPoint) - contactVelocity(bIdxA, contactPoint);
    if (!reachesContact(penetrationDepth, relativeVelocity.dot(normal * -1.0f))) return false;

    ContactID id;
    id.features.indexA = 0; // circle
    id.features.indexB = inside ?
        ((minDist == d1) ? 0 : (minDist == d2) ? 1 : (minDist == d3) ? 2 : 3) :
        0; // simplistic for now: inside gets face id, outside gets closest vertex id
    id.features.typeA = 0; // vertex
    id.features.typeB = inside ? 1 : 0; // face if inside, vertex if outside

    collisions.push_back(CollisionInfo{true, contactPoint, normal * -1.0f, penetrationDepth, _indexA, _indexB, relativeVelocity, 0.0f, id});
    return true;
}
