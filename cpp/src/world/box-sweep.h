#pragma once
#include "body.h"
#include "fixture.h"
#include <algorithm>
#include <cmath>
#include <limits>

// Necessary conditions for simultaneous overlap of two freely moving boxes.
namespace box_sweep {
struct Vector {
    double x, y;
    double dot(Vector b) const { return x * b.x + y * b.y; }
};
struct Pose {
    Vector center, u, v;
    double halfWidth, halfHeight;
    double span(Vector n) const { return halfWidth * std::abs(u.dot(n)) + halfHeight * std::abs(v.dot(n)); }
};
struct Sweep {
    double x, y, dx, dy, r, turn, halfWidth, halfHeight;
    // Time is normalized to [0,1]. All increments are displacements.
    Vector force;
    double dragMargin;
    Pose at(double t, bool continuous) const {
        double c = std::cos(r + t * turn), s = std::sin(r + t * turn);
        double k = continuous ? t * (1 - .5 * t) : 0;
        return {{x + t * dx - k * force.x, y + t * dy - k * force.y}, {c, s}, {-s, c}, halfWidth, halfHeight};
    }
    double scale() const {
        return std::abs(x) + std::abs(y) + std::abs(dx) + std::abs(dy) + std::abs(force.x) +
               std::abs(force.y) + (1 + std::abs(r) + std::abs(turn)) * (halfWidth + halfHeight);
    }
};
inline bool canBoundMotion(Body* b, float dt) {
    Vec2 v = b->getVelocity();
    if (b->type == ObjectType::FIXED_OBJECT)
        return v.x == 0 && v.y == 0 && b->getAngularVelocity() == 0;
    if (b->type != ObjectType::DYNAMIC_OBJECT)
        return false;
    double k = double(dt) * b->getDamping() * b->getInverseMass(), l = double(dt) * b->getRotationalDamping();
    return k >= 0 && k <= .125 && l >= 0 && l <= .125 &&
           v.magnitudeSquared() < (.999f * MAX_VELOCITY) * (.999f * MAX_VELOCITY);
}
inline Sweep motion(Fixture* f, float dt) {
    Body* b = f->body;
    Vec2 force = b->type == ObjectType::DYNAMIC_OBJECT ? b->getForceVelocity() : Vec2(0, 0);
    double k = 0, l = 0;
    if (b->type == ObjectType::DYNAMIC_OBJECT) {
        k = double(dt) * b->getDamping() * b->getInverseMass();
        l = double(dt) * b->getRotationalDamping();
    }
    double u = std::abs(double(b->getVelocityX())) + std::abs(double(b->getVelocityY()));
    double forceSpeed = std::abs(double(force.x)) + std::abs(double(force.y));
    // Bound entry speed from the post-kick speed and sampled force increment.
    // The damping limit above keeps the denominator away from cancellation.
    double entrySpeedBound = (u + forceSpeed) / (1 - k);
    double R = .5 * (double(f->getWidth()) + f->getHeight());
    double freeTurn = double(dt) * b->getAngularVelocity();
    // Integrating the linear drag deviation over one step bounds translation.
    // The last term bounds angular drag by radius times angular displacement.
    double dragMargin =
        dt * k * ((.5 + k / 6) * entrySpeedBound + forceSpeed / 6) + R * std::abs(freeTurn) * l;
    return {b->getX(),
            b->getY(),
            double(dt) * b->getVelocityX(),
            double(dt) * b->getVelocityY(),
            double(b->getRotation()),
            freeTurn * (1 - l),
            .5 * f->getWidth(),
            .5 * f->getHeight(),
            {double(dt) * force.x, double(dt) * force.y},
            dragMargin};
}
// A projected corner follows its endpoint chord within max curvature * width²/8.
// Each signed interval overlap is necessary. If no time satisfies all of them,
// the entire fixture pair misses on this segment of free motion.
inline bool clearSegment(const Sweep& a, const Sweep& b, bool continuous, double time, double width,
                         const Pose& p, const Pose& q, const Pose& s, const Pose& t, double margin, int depth,
                         int& splitsLeft) {
    double curvature =
        ((a.halfWidth + a.halfHeight) * a.turn * a.turn + (b.halfWidth + b.halfHeight) * b.turn * b.turn);
    Vector accel = {a.force.x - b.force.x, a.force.y - b.force.y};
    double lo = 0, hi = 1;
    bool start = true, end = true;
    for (Vector axis : {p.u, p.v, q.u, q.v, s.u, s.v, t.u, t.v}) {
        double d = p.center.dot(axis) - q.center.dot(axis), e = s.center.dot(axis) - t.center.dot(axis);
        double h = p.span(axis) + q.span(axis) + margin, k = s.span(axis) + t.span(axis) + margin;
        start &= std::abs(d) <= h;
        end &= std::abs(e) <= k;
        double err = (curvature + (continuous ? std::abs(accel.dot(axis)) : 0)) * width * width / 8;
        // Clip the common time interval against both signed overlap inequalities.
        for (double sign : {-1., 1.}) {
            double x = h + sign * d + err, y = k + sign * e + err;
            if (x < 0 && y < 0)
                return true;
            if (x < 0)
                lo = std::max(lo, x / (x - y));
            if (y < 0)
                hi = std::min(hi, x / (x - y));
        }
        if (lo > hi)
            return true;
    }
    if (start || end || depth == 0 || splitsLeft == 0 || (curvature == 0 && !continuous))
        return false;
    --splitsLeft;
    width *= .5;
    Pose m = a.at(time + width, continuous), n = b.at(time + width, continuous);
    return clearSegment(a, b, continuous, time, width, p, q, m, n, margin, depth - 1, splitsLeft) &&
           clearSegment(a, b, continuous, time + width, width, m, n, s, t, margin, depth - 1, splitsLeft);
}
inline bool missesEntireStep(const Sweep& a, const Sweep& b) {
    // Include float pose rounding, especially when coordinates or angles are large.
    // This is a conservative engineering margin, not an exact floating-point predicate.
    double margin = 32 * std::numeric_limits<float>::epsilon() * (1 + a.scale() + b.scale());
    if (!std::isfinite(margin))
        return false;
    // Require a miss for BOTH engine drift and continuous sampled acceleration.
    // Bound both stack depth and total subdivisions per path. Exhaustion keeps the pair.
    constexpr int maxDepth = 7;
    constexpr int maxSplits = 16;
    int splitsLeft = maxSplits;
    const Pose endA = a.at(1, false), endB = b.at(1, false);
    // Keep ordinary impacts cheaply when the boxes still overlap at step end.
    bool overlap = true;
    for (Vector axis : {endA.u, endA.v, endB.u, endB.v}) {
        if (std::abs(endA.center.dot(axis) - endB.center.dot(axis)) >
            endA.span(axis) + endB.span(axis) + margin) {
            overlap = false;
            break;
        }
    }
    if (overlap)
        return false;
    Pose p = a.at(0, false), q = b.at(0, false);
    if (!clearSegment(a, b, false, 0, 1, p, q, endA, endB, margin, maxDepth, splitsLeft))
        return false;
    if (a.dragMargin == 0 && b.dragMargin == 0 && a.force.x == b.force.x && a.force.y == b.force.y)
        return true;
    splitsLeft = maxSplits;
    return clearSegment(a, b, true, 0, 1, p, q, a.at(1, true), b.at(1, true),
                        margin + a.dragMargin + b.dragMargin, maxDepth, splitsLeft);
}
} // namespace box_sweep
