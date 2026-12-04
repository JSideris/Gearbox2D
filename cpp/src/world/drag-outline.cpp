#include "world.h"
#include "body.h"
#include "fixture.h"
#include "clipper2/clipper.h"
#include <algorithm>
#include <cmath>
#include <cstdlib>

namespace {
using Outline = std::vector<AeroVertex>;

Outline fixtureOutline(const Body& body, const Fixture& f) {
    Outline path;
    const double c = std::cos(double(f.getLocalR())), s = std::sin(double(f.getLocalR()));
    auto vertex = [&](double x, double y) {
        path.push_back({f.getLocalX() + (c*x - s*y), f.getLocalY() + (s*x + c*y)});
    };
    if (f.shape == ObjectShape::BOX) {
        const double x = .5 * f.getWidth(), y = .5 * f.getHeight();
        if (x > 0 && y > 0) {
            vertex(-x, -y); vertex(x, -y); vertex(x, y); vertex(-x, y);
        }
    } else {
        auto field = [&](int k) {
            return body.world.liveFixtureFloatData[GET_FIXTURE_FDATA_INDEX(f.worldIndex, k)];
        };
        const int count = int(field(FIXTURE_FDATA_VERTEX_COUNT));
        for (int i = 0; i < count; ++i) {
            const int k = FIXTURE_FDATA_VERTEX_START + 2*i;
            vertex(field(k), field(k+1));
        }
    }
    return path;
}

void sampleEdge(AeroBody& entry, AeroVertex a, AeroVertex b) {
    const double dx = b.x-a.x, dy = b.y-a.y;
    const double length = std::hypot(dx, dy);
    if (length == 0) return;
    const double nx = dy/length, ny = -dx/length;
    if (entry.collectSpans) entry.spans.push_back({{a.x + .5 * dx, a.y + .5 * dy}, {.5 * dx, .5 * dy}, {}});
    // Two-point Gauss rule: exact for cubic moments on a fully windward edge.
    for (double t : {.5-.5/std::sqrt(3.), .5+.5/std::sqrt(3.)}) {
        const double x = a.x+t*dx, y = a.y+t*dy;
        entry.surfaces.push_back({{float(x), float(y)}, nx, ny, x*ny-y*nx, .5*length});
    }
}
void sampleCurve(AeroBody& entry, const Fixture& f) {
    const bool ellipse = f.shape == ObjectShape::ELLIPSE;
    const double a = ellipse ? .5*f.getWidth() : f.getRadius();
    const double b = ellipse ? .5*f.getHeight() : a;
    if (!(a > 0 && b > 0)) return;
    const double stem = f.shape == ObjectShape::CAPSULE ? std::max(0., .5*f.getHeight()-a) : 0;
    const double c = std::cos(double(f.getLocalR())), s = std::sin(double(f.getLocalR()));
    auto sample = [&](double x, double y, double nx, double ny, double length, double localLever) {
        const double bx = nx*c-ny*s, by = nx*s+ny*c;
        const double lever = f.getLocalX()*by-f.getLocalY()*bx + localLever;
        entry.surfaces.push_back({{float(f.getLocalX()+x*c-y*s), float(f.getLocalY()+x*s+y*c)},
                                  bx, by, lever, length});
    };
    const int count = std::max(a,b) > 2*std::min(a,b) ? 32 : 16;
    const double step = 2*std::acos(-1.)/count;
    for (int i = 0; i < count; ++i) {
        const double t = (i+.5)*step, ct = std::cos(t), st = std::sin(t);
        const double ds = std::hypot(b*ct, a*st);
        const double nx = b*ct/ds, ny = a*st/ds;
        const double capOffset = std::copysign(stem, st);
        // Factoring the local moment keeps radial pressure exactly torque-free on a disk.
        const double lever = (a-b)*(a+b)*ct*st/ds - capOffset*nx;
        if (entry.collectSpans) {
            auto rotate = [&](double x, double y) -> AeroVertex { return {x * c - y * s, x * s + y * c}; };
            entry.spans.push_back({{f.getLocalX() - capOffset * s, f.getLocalY() + capOffset * c},
                                   rotate(a * ct, b * st),
                                   rotate(-a * st, b * ct),
                                   std::tan(step * .25)});
        }
        sample(a*ct, b*st+capOffset, nx, ny, ds*step, lever);
    }
    if (stem > 0) {
        // Under spin the windward part of a long side may end inside an interval.
        constexpr int intervals = 4;
        for (double side : {-1., 1.}) {
            for (int j = 0; j < intervals; ++j) {
                if (entry.collectSpans) {
                    const double y = ((2 * j + 1.) / intervals - 1) * stem;
                    entry.spans.push_back(
                        {{f.getLocalX() + side * a * c - y * s, f.getLocalY() + side * a * s + y * c},
                         {-s * stem / intervals, c * stem / intervals},
                         {}});
                }
                for (double g : {-1./std::sqrt(3.), 1./std::sqrt(3.)}) {
                    const double y = ((2*j+1+g)/intervals-1)*stem;
                    sample(side*a, y, side, 0, stem/intervals, -y*side);
                }
            }
        }
    }
}

// For compounds, use chords only to find the topology of the solid union.
// Refine where two boundaries can meet, then integrate the surviving angular
// intervals on the original curves. None of this runs during pressure sampling.
constexpr double quarter = 1.57079632679489661923;
using P = AeroVertex;
P operator+(P a, P b) { return {a.x + b.x, a.y + b.y}; }
P operator-(P a, P b) { return {a.x - b.x, a.y - b.y}; }
P operator*(P a, double s) { return {a.x * s, a.y * s}; }
double dot(P a, P b) { return a.x * b.x + a.y * b.y; }
double cross(P a, P b) { return a.x * b.y - a.y * b.x; }

struct Boundary {
    P center, u, v; // arc = center + u cos(t) + v sin(t), or line = center + u t
    bool arc = false, stem = false;
    std::vector<double> cuts{0, 1};

    P at(double t) const {
        return arc ? center + u * std::cos(quarter * t) + v * std::sin(quarter * t) : center + u * t;
    }
    double error(double span) const {
        // Linear interpolation error <= max |p''| * span² / 8.
        return arc ? std::sqrt(std::max(dot(u, u), dot(v, v))) * quarter * quarter * span * span / 8 : 0;
    }
    double angle(P p) const {
        p = p - center;
        return std::clamp(std::atan2(dot(p, v) / dot(v, v), dot(p, u) / dot(u, u)), 0., quarter);
    }
    void sample(AeroBody& entry, P start, P end) const {
        if (!arc) {
            const int count = stem ? 4 : 1;
            for (int i = 0; i < count; ++i)
                sampleEdge(entry, start + (end - start) * (double(i) / count),
                           start + (end - start) * (double(i + 1) / count));
            return;
        }
        const double lo = angle(start), hi = angle(end);
        const double a2 = dot(u, u), b2 = dot(v, v);
        const int density = std::max(a2, b2) > 4 * std::min(a2, b2) ? 8 : 4;
        const int count = std::max(1, int(std::ceil((hi - lo) * density / quarter - 1e-6)));
        const double step = (hi - lo) / count;
        if (step <= 0)
            return;
        for (int i = 0; i < count; ++i) {
            const double t = lo + (i + .5) * step, c = std::cos(t), s = std::sin(t);
            const P p = center + u * c + v * s, tangent = v * c - u * s;
            const double ds = std::hypot(tangent.x, tangent.y);
            const P n{tangent.y / ds, -tangent.x / ds};
            const double lever = cross(center, n) + (a2 - b2) * c * s / ds;
            if (entry.collectSpans) entry.spans.push_back({center, p - center, tangent, std::tan(step * .25)});
            entry.surfaces.push_back({{float(p.x), float(p.y)}, n.x, n.y, lever, ds * step});
        }
    }
};

using Contour = std::vector<Boundary>;
Contour curvedContour(const Fixture& f) {
    const bool ellipse = f.shape == ObjectShape::ELLIPSE;
    const double a = ellipse ? .5 * f.getWidth() : f.getRadius();
    const double b = ellipse ? .5 * f.getHeight() : a;
    if (!(a > 0 && b > 0))
        return {};
    const double stem = f.shape == ObjectShape::CAPSULE ? std::max(0., .5 * f.getHeight() - a) : 0;
    const double rotation = a == b && !stem ? 0 : f.getLocalR();
    const double c = std::cos(rotation), s = std::sin(rotation);
    const P origin{f.getLocalX(), f.getLocalY()}, x{a * c, a * s}, y{-b * s, b * c}, h{-stem * s, stem * c};
    Contour path{{origin + h, x, y, true}, {origin + h, y, x * (-1), true}};
    if (stem)
        path.push_back({origin + h - x, h * (-2), {}, false, true});
    path.push_back({origin - h, x * (-1), y * (-1), true});
    path.push_back({origin - h, y * (-1), x, true});
    if (stem)
        path.push_back({origin - h + x, h * 2, {}, false, true});
    return path;
}

double distanceSquared(P p, P a, P b) {
    const P d = b - a;
    const double t = dot(d, d) ? std::clamp(dot(p - a, d) / dot(d, d), 0., 1.) : 0;
    const P e = p - (a + d * t);
    return dot(e, e);
}

void refine(Boundary& a, double l, double r, Boundary& b, double s, double t, double tol) {
    const double ea = a.error(r - l), eb = b.error(t - s);
    if (std::max(ea, eb) <= tol)
        return;
    const P p = a.at(l), q = a.at(r), u = b.at(s), v = b.at(t);
    const double gap = ea + eb + 4 * tol;
    // Disjoint segments attain minimum distance at an endpoint.
    if (cross(q - p, u - p) * cross(q - p, v - p) > 0 || cross(v - u, p - u) * cross(v - u, q - u) > 0 ||
        cross(q - p, v - u) == 0) {
        if (std::min({distanceSquared(p, u, v), distanceSquared(q, u, v), distanceSquared(u, p, q),
                      distanceSquared(v, p, q)}) > gap * gap)
            return;
    }
    if (ea >= eb) {
        const double mid = .5 * (l + r);
        a.cuts.push_back(mid);
        refine(a, l, mid, b, s, t, tol);
        refine(a, mid, r, b, s, t, tol);
    } else {
        refine(b, s, t, a, l, r, tol);
    }
}

struct Segment {
    P first, second, gradient{}, endGradient{};
};
void buildPressureExposure(AeroBody&, const std::vector<Segment>&, bool);

void sampleCompound(AeroBody& entry, const std::vector<Outline>& pieces,
                    const std::vector<const Fixture*>& curves) {
    using namespace Clipper2Lib;
    std::vector<Contour> contours;
    for (auto f : curves) {
        auto path = curvedContour(*f);
        if (path.empty())
            continue;
        // Coincident arcs would otherwise refine along their entire length.
        auto duplicate = [&](const Contour& other) {
            if (path.size() != other.size())
                return false;
            const auto& a = path.front();
            const auto& b = other.front();
            return a.center.x == b.center.x && a.center.y == b.center.y && a.u.x == b.u.x && a.u.y == b.u.y &&
                   a.v.x == b.v.x && a.v.y == b.v.y && path.back().center.x == other.back().center.x &&
                   path.back().center.y == other.back().center.y;
        };
        if (!std::any_of(contours.begin(), contours.end(), duplicate))
            contours.push_back(std::move(path));
    }
    const size_t curveCount = contours.size();
    for (const auto& path : pieces) {
        Contour lines;
        P prev = path.back();
        for (P p : path) {
            if (dot(p - prev, p - prev) > 0)
                lines.push_back({prev, p - prev, {}});
            prev = p;
        }
        contours.push_back(std::move(lines));
    }
    double extent = 0;
    for (const auto& path : contours)
        for (const auto& edge : path)
            for (P p : {edge.at(0), edge.at(1)})
                extent = std::max({extent, std::abs(p.x), std::abs(p.y)});
    if (!extent)
        return;
    const double tol = extent * std::numeric_limits<float>::epsilon();
    const double scale = double(int64_t(1) << 40) / extent;
    // Bound each entire contour using the same chord error as refine().
    // Disjoint boxes imply every initial chord pair exceeds its gap.
    struct Bounds { P lo, hi; };
    std::vector<Bounds> bounds;
    bounds.reserve(contours.size());
    for (const auto& contour : contours) {
        Bounds box{{extent, extent}, {-extent, -extent}};
        for (const auto& edge : contour) {
            const double pad = edge.error(1) + 3 * tol;
            for (P p : {edge.at(0), edge.at(1)}) {
                box.lo.x = std::min(box.lo.x, p.x - pad);
                box.lo.y = std::min(box.lo.y, p.y - pad);
                box.hi.x = std::max(box.hi.x, p.x + pad);
                box.hi.y = std::max(box.hi.y, p.y + pad);
            }
        }
        bounds.push_back(box);
    }
    for (size_t i = 0; i < contours.size(); ++i)
        for (size_t j = 0; j < std::min(i, curveCount); ++j) {
            const auto& x = bounds[i];
            const auto& y = bounds[j];
            if (x.hi.x < y.lo.x || x.lo.x > y.hi.x || x.hi.y < y.lo.y || x.lo.y > y.hi.y) continue;
            for (auto& a : contours[i])
                for (auto& b : contours[j])
                    refine(a, 0, 1, b, 0, 1, tol);
        }

    struct Chord {
        P a, b;
        const Boundary* source;
        double rightmost = 0;
        double left() const { return std::min(a.x, b.x); }
    };
    std::vector<Chord> chords;
    Paths64 subjects;
    for (auto& path : contours) {
        Path64 polygon;
        for (auto& edge : path) {
            auto& cuts = edge.cuts;
            if (edge.arc)
                for (int i = 1; i < 4; ++i)
                    cuts.push_back(.25 * i);
            std::sort(cuts.begin(), cuts.end());
            cuts.erase(std::unique(cuts.begin(), cuts.end()), cuts.end());
            for (size_t i = 1; i < cuts.size(); ++i) {
                P a = edge.at(cuts[i - 1]), b = edge.at(cuts[i]);
                polygon.emplace_back(std::llround(a.x * scale), std::llround(a.y * scale));
                chords.push_back({a, b, &edge});
            }
        }
        if (!IsPositive(polygon))
            std::reverse(polygon.begin(), polygon.end());
        subjects.push_back(std::move(polygon));
    }
    // Clipper can split a chord or move it by the seam tolerance. Recover
    // its source by midpoint proximity. An x interval index keeps nearly
    // coincident outlines from requiring a full scan per short segment.
    // Sorting these plain records through libc keeps the WASM payload small.
    std::qsort(chords.data(), chords.size(), sizeof(Chord), [](const void* a, const void* b) {
        const double x = static_cast<const Chord*>(a)->left();
        const double y = static_cast<const Chord*>(b)->left();
        return (x > y) - (x < y);
    });
    double rightmost = -extent;
    for (auto& c : chords) {
        rightmost = std::max({rightmost, c.a.x, c.b.x});
        c.rightmost = rightmost;
    }
    auto nearest = [&](P mid) {
        const Boundary* source = nullptr;
        double best = std::numeric_limits<double>::infinity();
        auto consider = [&](const Chord& c) {
            const double d = distanceSquared(mid, c.a, c.b);
            if (d < best) {
                best = d;
                source = c.source;
            }
        };
        const double radius = 4 * tol;
        auto it = std::upper_bound(chords.begin(), chords.end(), mid.x + radius,
                                   [](double x, const Chord& c) { return x < c.left(); });
        while (it != chords.begin() && (--it)->rightmost >= mid.x - radius)
            consider(*it);
        if (best > radius * radius)
            for (const auto& c : chords)
                consider(c);
        return source;
    };

    auto joined = Union(subjects, FillRule::NonZero);
    auto expanded = InflatePaths(joined, tol * scale, JoinType::Miter, EndType::Polygon);
    ClipperOffset shrink;
    shrink.AddPaths(expanded, JoinType::Miter, EndType::Polygon);
    PolyTree64 tree;
    shrink.Execute(-tol * scale, tree);
    std::vector<Segment> edges;
    for (const auto& outer : tree) {
        const auto path = SimplifyPath(outer->Polygon(), tol * scale * .25);
        if (path.size() < 3)
            continue;
        auto point = [&](Point64 p) -> P { return {p.x / scale, p.y / scale}; };
        std::vector<Chord> runs;
        P a = point(path.back());
        for (auto vertex : path) {
            const P b = point(vertex), mid = (a + b) * .5;
            const Boundary* source = nearest(mid);
            if (!runs.empty() && runs.back().source == source)
                runs.back().b = b;
            else
                runs.push_back({a, b, source});
            a = b;
        }
        if (runs.size() > 1 && runs.front().source == runs.back().source) {
            runs.front().a = runs.back().a;
            runs.pop_back();
        }
        for (auto run : runs) {
            const auto& source = *run.source;
            source.sample(entry, run.a, run.b);
            if (!entry.def.selfShielding) continue;
            if (!source.arc) {
                edges.push_back({run.a, run.b});
                continue;
            }
            // Topology is already resolved. Approximate visibility on short chords
            // and interpolate the ellipse gradient, which is affine in position.
            const double lo = source.angle(run.a), hi = source.angle(run.b);
            if (hi <= lo) continue;
            const double a2 = dot(source.u, source.u), b2 = dot(source.v, source.v);
            const int density = std::max(a2, b2) > 4 * std::min(a2, b2) ? 16 : 8;
            const int count = std::max(1, int(std::ceil((hi - lo) * density / quarter - 1e-6)));
            auto gradient = [&](P point) {
                const P r = point - source.center;
                return source.u * (dot(r, source.u) / (a2 * a2)) +
                       source.v * (dot(r, source.v) / (b2 * b2));
            };
            P a = source.at(lo / quarter);
            for (int i = 1; i <= count; ++i) {
                const P b = source.at((lo + (hi - lo) * i / count) / quarter);
                edges.push_back({a, b, gradient(a), gradient(b)});
                a = b;
            }
        }
    }
    if (entry.def.selfShielding) buildPressureExposure(entry, edges, tree.Count() == 1);
}
// Split by midpoint along the wider axis. Preserve receiver integration order.
void buildBlockerTree(PressureExposure& cache, unsigned begin, unsigned end) {
    P low = cache.edges[cache.order[begin]].first, high = low;
    for (unsigned i = begin; i < end; ++i) {
        const auto& e = cache.edges[cache.order[i]];
        for (P p : {e.first, e.second}) {
            low.x = std::min(low.x, p.x);
            low.y = std::min(low.y, p.y);
            high.x = std::max(high.x, p.x);
            high.y = std::max(high.y, p.y);
        }
    }
    const P half = (high - low) * .5;
    const auto node = cache.nodes.size();
    cache.nodes.push_back({(high + low) * .5, half, begin, end - begin, 0});
    if (end - begin > 8) {
        const unsigned mid = begin + (end - begin) / 2;
        auto key = [&](unsigned i) {
            const auto& e = cache.edges[i];
            return half.x > half.y ? e.first.x + e.second.x : e.first.y + e.second.y;
        };
        auto first = cache.order.begin();
        std::nth_element(first + begin, first + mid, first + end,
                         [&](unsigned a, unsigned b) { return key(a) < key(b); });
        cache.nodes[node].count = 0;
        buildBlockerTree(cache, begin, mid);
        buildBlockerTree(cache, mid, end);
    }
    cache.nodes[node].next = cache.nodes.size();
}

} // namespace

void PressureEdge::appendBlocker(const PressureEdge& blocker, std::vector<PressureBlocker>& out) const {
    if (curved()) {
        auto ahead = [&](P g) {
            return std::max(dot(blocker.first, g), dot(blocker.second, g)) >
                   std::min(dot(first, g), dot(second, g));
        };
        if (!ahead(gradient) && !ahead(endGradient)) return;
    }
    const P t{-normal.y, normal.x};
    auto project = [&](P point) {
        const P r = point - first;
        return P{dot(r, t) / length, dot(r, normal) / length};
    };
    P a = project(blocker.first), b = project(blocker.second);
    if (curved()) {
        // Only an entry face can be the first hit in the left-handed chord frame.
        const P d = b - a;
        if (std::max(cross(d, P{} - a), cross(d, P{1, 0} - a)) <= 1e-12) return;
    } else {
        if (b.y < a.y) std::swap(a, b);
        if (b.y <= 1e-10) return;
        if (a.y < 0) a = a + (b - a) * (-a.y / (b.y - a.y));
    }
    out.emplace_back(a, b);
}

namespace {
// A single convex contour cannot block its own outward rays. Test this
// before constructing the pair cache, including convex unions of fixtures.
void buildPressureExposure(AeroBody& entry, const std::vector<Segment>& edges, bool single) {
    if (single) {
        bool convex = true;
        for (size_t i = 0; i < edges.size(); ++i) {
            const P a = edges[i].first, b = edges[i].second;
            if (cross(b - a, edges[(i + 1) % edges.size()].second - b) < 0) {
                convex = false;
                break;
            }
        }
        if (convex) return;
    }
    auto cache = std::make_unique<PressureExposure>();
    cache->edges.reserve(edges.size());
    for (const auto& edge : edges) {
        const P origin = edge.first, d = edge.second - origin;
        const double length = std::hypot(d.x, d.y);
        if (!length) continue;
        const P t = d * (1 / length), n{t.y, -t.x};
        PressureEdge receiver{n, length, cross(origin, n), dot(origin, n), {}, edge.gradient, edge.endGradient - edge.gradient};
        receiver.first = origin;
        receiver.second = edge.second;
        receiver.endGradient = edge.endGradient;
        cache->edges.push_back(std::move(receiver));
    }
    // Small outlines amortize projection cheaply. Bound the quadratic cache
    // and query a shared body-local hierarchy for more detailed outlines.
    const unsigned count = cache->edges.size();
    // Flat straight receivers retain both entry and exit edges, so their
    // cache fills earlier than the directed entry list on curved outlines.
    const bool curved = std::any_of(edges.begin(), edges.end(), [](const Segment& e) {
        return e.gradient.x != 0 || e.gradient.y != 0;
    });
    if (count <= (curved ? 320u : 128u)) {
        for (auto& edge : cache->edges)
            for (const auto& blocker : cache->edges)
                if (&blocker != &edge) edge.appendBlocker(blocker, edge.blockers);
    } else {
        cache->order.reserve(count);
        for (unsigned i = 0; i < count; ++i) cache->order.push_back(i);
        cache->nodes.reserve(count / 2);
        buildBlockerTree(*cache, 0, count);
    }
    entry.exposure = std::move(cache);
}
} // namespace

void rebuildDragOutline(const Body& body, AeroBody& entry) {
    using namespace Clipper2Lib;
    entry.geometryDirty = false;
    entry.exposure.reset();
    entry.useSilhouette = false;
    entry.hull.clear();
    entry.surfaces.clear();
    entry.spans.clear();
#ifdef GEARBOX_AERO_TEST
    ++entry.outlineBuilds;
#endif
    std::vector<Outline> pieces;
    const Fixture* firstCurve = nullptr;
    std::vector<const Fixture*> curves;
    double extent = 0;
    for (const Fixture* f : body.fixtures) {
        if (f->isSensor() || f->shape == ObjectShape::POINT)
            continue;
        if (f->shape == ObjectShape::CIRCLE || f->shape == ObjectShape::ELLIPSE ||
            f->shape == ObjectShape::CAPSULE) {
            if (!firstCurve)
                firstCurve = f;
            else
                curves.push_back(f);
            continue;
        }
        if (f->shape != ObjectShape::BOX && f->shape != ObjectShape::POLYGON) {
            entry.useSilhouette = true;
            return;
        }
        auto path = fixtureOutline(body, *f);
        if (path.size() < 3)
            continue;
        for (auto p : path)
            extent = std::max({extent, std::abs(p.x), std::abs(p.y)});
        pieces.push_back(std::move(path));
    }
    if (firstCurve) {
        if (curves.empty() && pieces.empty()) sampleCurve(entry, *firstCurve);
        else {
            curves.push_back(firstCurve);
            sampleCompound(entry,pieces,curves);
        }
        return;
    }
    if (extent == 0) return;
    // Scale to the body, keeping intersections well inside Clipper's accurate range.
    const double scale = double(int64_t(1)<<40)/extent;
    Paths64 subjects;
    for (const auto& piece : pieces) {
        Path64 path;
        for (auto p : piece) path.emplace_back(std::llround(p.x*scale), std::llround(p.y*scale));
        subjects.push_back(std::move(path));
    }
    Clipper64 clip;
    clip.PreserveCollinear(false);
    clip.AddSubject(subjects);
    PolyTree64 tree;
    // Fixture poses are floats. Rotating adjacent pieces independently can
    // open a hairline crack or leave a nearly-collinear vertex on a face.
    // Close gaps at that resolution before placing the quadrature samples.
    const double tolerance = scale * extent * std::numeric_limits<float>::epsilon();
    if (subjects.size() > 1) {
        Paths64 joined;
        clip.Execute(ClipType::Union, FillRule::NonZero, joined);
        auto expanded = InflatePaths(joined, tolerance, JoinType::Miter, EndType::Polygon);
        ClipperOffset shrink;
        shrink.AddPaths(expanded, JoinType::Miter, EndType::Polygon);
        shrink.Execute(-tolerance, tree);
    } else {
        clip.Execute(ClipType::Union, FillRule::NonZero, tree);
    }
    std::vector<Segment> edges;
    // Only top-level contours border the unbounded air region.
    for (const auto& outer : tree) {
        const auto path = SimplifyPath(outer->Polygon(), tolerance);
        if (path.size() < 3) continue;
        auto point = [&](Point64 p) -> AeroVertex { return {p.x/scale, p.y/scale}; };
        auto a = point(path.back());
        for (auto p : path) {
            auto b = point(p);
            sampleEdge(entry, a, b);
            if (entry.def.selfShielding) edges.push_back({a, b});
            a = b;
        }
    }
    if (entry.def.selfShielding) buildPressureExposure(entry, edges, tree.Count() == 1);
}
