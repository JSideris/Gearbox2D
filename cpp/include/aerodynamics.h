#pragma once

#include "constants.h"
#include "vec2.h"
#include <memory>
#include <utility>
#include <vector>

struct AerodynamicsDef {
    float dragCoefficient = 1;
    float depth = 1;
    // POINT selects the body's solid fixtures. Proxies use full dimensions.
    ObjectShape proxy = ObjectShape::POINT;
    float width = 0, height = 0;
    float shearCoefficient = 0;
    bool selfShielding = false;
};

struct AirSample {
    Vec2 velocity;
    float density = 1.225f;
};

struct AirGrid {
    int columns, rows;
    Vec2 origin;
    float spacing;
    // Row-major triples: world velocity x, y (m/s), density (kg/m^3).
    std::vector<float> samples;
    AirSample sample(Vec2 position) const;
};

struct AeroVertex {
    double x, y;
};

struct DragSurface {
    Vec2 offset;
    float normalAngle, area;
};

struct PolarPoint {
    float angle, lift, drag;
};

struct LiftingSurface {
    Vec2 offset;
    float chordAngle, area;
    std::vector<PolarPoint> polar;
};

struct CachedDragSurface {
    Vec2 offset;
    double nx, ny, lever;
    // Authored area in m², or sampled outline length in m for automatic depth scaling.
    double area;
};

// Optional waterline geometry. A line consumes two Gauss samples. An arc
// consumes one midpoint sample and follows center + radial*cos(t) + tangent*sin(t).
struct WaterSpan {
    AeroVertex center, radial, tangent;
    double tanQuarterAngle = 0; // zero for a line from center-radial to center+radial
};

class Body;
struct SpeedPoint {
    float speed, drag, lift;
};

// Body-local receiver geometry. Straight receivers clip blockers to the exterior half-plane
// while curved receivers keep directed entry edges. Both use tangent/normal coordinates in receiver lengths.
using PressureBlocker = std::pair<AeroVertex, AeroVertex>;
struct PressureEdge {
    AeroVertex normal;
    double length, arm, radius;
    std::vector<PressureBlocker> blockers;
    // Interpolate the implicit ellipse gradient on a chord. Zero denotes a straight edge.
    AeroVertex gradient{}, gradientDelta{};
    AeroVertex first{}, second{}, endGradient{};
    void appendBlocker(const PressureEdge&, std::vector<PressureBlocker>&) const;
    bool curved() const { return gradient.x != 0 || gradient.y != 0; }
};

// Preorder layout. A rejected subtree skips directly to next, without a stack.
struct PressureNode {
    AeroVertex center, half;
    unsigned begin, count, next;
};

struct PressureExposure {
    std::vector<PressureNode> nodes;
    std::vector<unsigned> order;
    std::vector<PressureBlocker> candidates;
    std::vector<PressureEdge> edges;
    std::vector<double> cells;
    std::vector<std::pair<double, double>> shadows;
};

struct AeroBody {
    std::unique_ptr<PressureExposure> exposure;
    bool automatic = false;
    bool useSilhouette = false;
    std::vector<CachedDragSurface> surfaces;
    std::vector<LiftingSurface> wings;
    bool collectSpans = false;
    double waterRadius = 0;
    std::vector<WaterSpan> spans;
    double previousTorque = 0;
    AerodynamicsDef def;
    Vec2 previousLoad;
    std::vector<AeroVertex> hull;
    bool geometryDirty = true;
    bool mach = false;
    std::vector<SpeedPoint> speedCurve;
#ifdef GEARBOX_AERO_TEST
    unsigned outlineBuilds = 0;
    unsigned hullBuilds = 0;
#endif
};

void rebuildDragOutline(const Body& body, AeroBody& entry);
