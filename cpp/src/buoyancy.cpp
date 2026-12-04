#include "buoyancy.h"
#include <algorithm>
#include <array>
#include <cmath>

namespace {
constexpr double pi = 3.14159265358979323846;
struct Point {
    double x, y;
};
struct Moments {
    double area = 0, x = 0, y = 0;
    void chord(Point p, Point q) {
        const double triangle = .5 * (p.x * q.y - p.y * q.x);
        area += triangle;
        x += triangle * (p.x + q.x) / 3;
        y += triangle * (p.y + q.y) / 3;
    }
    Submersion result(Point origin) const {
        if (area <= 0)
            return {};
        return {area, 0, {float(origin.x + x / area), float(origin.y + y / area)}};
    }
};

// delta - sin(delta), including tiny near-tangent circular segments.
double segmentFactor(double delta) {
    if (delta > .05)
        return delta - std::sin(delta);
    const double s = delta * delta;
    return delta * s * (1. / 6 - s * (1. / 120 - s / 5040));
}

// Integrate wet boundary pieces about an origin on the waterline. The closing
// waterline chord then contributes zero signed area and first moment.
struct Cut {
    double nx, ny, offset;
    Point origin;
    Moments moments;
    Point relative(Point p) const { return {p.x - origin.x, p.y - origin.y}; }
    void line(Point p, Point q) {
        double dp = nx * p.x + ny * p.y - offset, dq = nx * q.x + ny * q.y - offset;
        if (dp <= 0 && dq <= 0)
            return;
        if (dp < 0 || dq < 0) {
            const double t = dp / (dp - dq);
            Point hit{p.x + t * (q.x - p.x), p.y + t * (q.y - p.y)};
            if (dp < 0)
                p = hit;
            else
                q = hit;
        }
        moments.chord(relative(p), relative(q));
    }
    void arc(double cy, double r, bool upper) {
        // A capsule end is a CCW semicircle. Split at the two possible
        // intersections with the surface and integrate each wet interval.
        const double direction = upper ? 1 : -1;
        const double k = (offset - ny * cy) / r;
        const double side = ny * direction;
        if (k >= (side >= 0 ? 1 : std::abs(nx)))
            return;
        if (k <= (side <= 0 ? -1 : -std::abs(nx))) {
            // A whole semicircle contributes its diameter chord and the
            // analytic area and first moment of the circular segment.
            moments.chord(relative({direction * r, cy}), relative({-direction * r, cy}));
            const double area = .5 * pi * r * r;
            moments.area += area;
            moments.x -= area * origin.x;
            moments.y += area * (cy - origin.y) + direction * (2. / 3) * r * r * r;
            return;
        }
        const double start = upper ? 0 : pi;
        std::array<double, 4> cuts{start, start + pi};
        int n = 2;
        if (k > -1) {
            const double angle = std::atan2(ny, nx), sweep = std::acos(k);
            for (double root : {angle - sweep, angle + sweep}) {
                double u = std::fmod(root - start + 4 * pi, 2 * pi);
                if (u > 0 && u < pi)
                    cuts[n++] = start + u;
            }
        }
        std::sort(cuts.begin(), cuts.begin() + n);
        for (int i = 1; i < n; ++i) {
            double lo = cuts[i - 1], hi = cuts[i], mid = (lo + hi) * .5;
            double cx = std::cos(mid), sy = std::sin(mid);
            if (nx * cx + ny * sy <= k)
                continue;
            moments.chord(relative({r * std::cos(lo), cy + r * std::sin(lo)}),
                          relative({r * std::cos(hi), cy + r * std::sin(hi)}));
            double area = .5 * r * r * segmentFactor(hi - lo);
            double halfChord = r * std::sin(.5 * (hi - lo));
            double first = (2. / 3) * halfChord * halfChord * halfChord;
            moments.area += area;
            moments.x += first * cx - area * origin.x;
            moments.y += first * sy + area * (cy - origin.y);
        }
    }
};
} // namespace

bool DisplacementHull::polygon(std::vector<Vec2> points) {
    if (points.size() < 3 || points.size() > MAX_POLYGON_VERTICES)
        return false;
    Moments full;
    double radius = 0;
    for (size_t i = 0; i < points.size(); ++i) {
        auto p = points[i], q = points[(i + 1) % points.size()];
        if (!std::isfinite(p.x) || !std::isfinite(p.y))
            return false;
        full.chord({p.x, p.y}, {q.x, q.y});
        radius = std::max(radius, std::hypot(double(p.x), double(p.y)));
    }
    if (full.area == 0)
        return false;
    if (full.area < 0)
        std::reverse(points.begin(), points.end());
    // Accept extra vertices along a straight side, but reject repeated points,
    // backtracking edges, concavity and self-intersections.
    for (size_t i = 0; i < points.size(); ++i) {
        auto p = points[i], q = points[(i + 1) % points.size()];
        for (size_t j = i + 1; j < points.size(); ++j)
            if (p.x == points[j].x && p.y == points[j].y)
                return false;
        const auto next = points[(i + 2) % points.size()];
        const double dx = double(q.x) - p.x, dy = double(q.y) - p.y;
        const double ex = double(next.x) - q.x, ey = double(next.y) - q.y;
        if (dx * ey == dy * ex && dx * ex + dy * ey <= 0)
            return false;
        for (size_t j = 2; j < points.size(); ++j) {
            auto v = points[(i + j) % points.size()];
            if (dx * (double(v.y) - p.y) < dy * (double(v.x) - p.x))
                return false;
        }
    }
    shape = ObjectShape::POLYGON;
    vertices = std::move(points);
    bound = radius;
    area = std::abs(full.area);
    centerX = full.x / full.area;
    centerY = full.y / full.area;
    return true;
}

void DisplacementHull::primitive(ObjectShape type, double width, double height) {
    shape = type;
    centerX = centerY = 0;
    if (type == ObjectShape::CAPSULE) {
        a = width;
        b = std::max(0., height * .5 - a);
        area = pi * a * a + 4 * a * b;
        bound = a + b;
    } else {
        a = type == ObjectShape::CIRCLE ? width : width * .5;
        b = type == ObjectShape::CIRCLE ? width : height * .5;
        bool box = type == ObjectShape::BOX || type == ObjectShape::AABB;
        area = (box ? 4 : pi) * a * b;
        bound = box ? std::hypot(a, b) : std::max(a, b);
    }
}

Submersion DisplacementHull::clip(double nx, double ny, double offset) const {
    if (area <= 0 || offset >= bound)
        return {};
    Submersion full{area, 0, {float(centerX), float(centerY)}};
    if (offset <= -bound)
        return full;
    Cut cut{nx, ny, offset, {nx * offset, ny * offset}, {}};
    if (shape == ObjectShape::POLYGON) {
        auto p = vertices.back();
        for (auto q : vertices) {
            cut.line({p.x, p.y}, {q.x, q.y});
            p = q;
        }
    } else if (shape == ObjectShape::BOX || shape == ObjectShape::AABB) {
        double extent = a * std::abs(nx) + b * std::abs(ny);
        if (offset >= extent)
            return {};
        if (offset <= -extent)
            return full;
        cut.line({-a, -b}, {a, -b});
        cut.line({a, -b}, {a, b});
        cut.line({a, b}, {-a, b});
        cut.line({-a, b}, {-a, -b});
    } else if (shape == ObjectShape::CAPSULE && b > 0) {
        double extent = a + b * std::abs(ny);
        if (offset >= extent)
            return {};
        if (offset <= -extent)
            return full;
        cut.line({a, -b}, {a, b});
        cut.arc(b, a, true);
        cut.line({-a, b}, {-a, -b});
        cut.arc(-b, a, false);
    } else {
        double ry = shape == ObjectShape::CAPSULE ? a : b;
        double extent = std::hypot(a * nx, ry * ny);
        if (offset >= extent)
            return {};
        if (offset <= -extent)
            return full;
        double angle = std::acos(offset / extent), sine = std::sin(angle);
        double segment = .5 * segmentFactor(2 * angle);
        double shift = (2. / 3) * sine * sine * sine / (segment * extent);
        return {a * ry * segment, 0, {float(a * a * nx * shift), float(ry * ry * ny * shift)}};
    }
    return cut.moments.result(cut.origin);
}
