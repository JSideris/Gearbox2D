#include "world.h"
#include "body.h"
#include "fixture.h"
#include <algorithm>
#include <array>
#include <cmath>
#include <limits>
#include <type_traits>

namespace {
// The direction is a unit vector perpendicular to the relative velocity.
double primitiveWidth(ObjectShape shape, double width, double height, Vec2 n) {
    switch (shape) {
        case ObjectShape::CIRCLE: return width;
        case ObjectShape::CAPSULE: return width + std::max(0., height - width) * std::abs(n.y);
        case ObjectShape::ELLIPSE: return std::sqrt((width * n.x) * (width * n.x) + (height * n.y) * (height * n.y));
        default: return width * std::abs(n.x) + height * std::abs(n.y);
    }
}

double projectedWidth(const Body& body, const AerodynamicsDef& def, Vec2 normal) {
    const Vec2 bodyNormal = normal.rotate(-body.getRotation());
    if (def.proxy != ObjectShape::POINT)
        return primitiveWidth(def.proxy, def.width, def.height, bodyNormal);

    // Project in local space so translating a small body far from the origin
    // does not lose the difference between its two silhouette endpoints.
    double low = std::numeric_limits<double>::infinity(), high = -low;
    for (const Fixture* fixture : body.fixtures) {
        if (fixture->isSensor() || fixture->shape == ObjectShape::POINT) continue;
        const double offset = double(bodyNormal.x) * fixture->getLocalX() + double(bodyNormal.y) * fixture->getLocalY();
        const Vec2 n = fixture->shape == ObjectShape::AABB ? normal : bodyNormal.rotate(-fixture->getLocalR());
        if (fixture->shape == ObjectShape::POLYGON) {
            const auto& data = body.world.liveFixtureFloatData;
            const int idx = fixture->worldIndex;
            const int count = int(data[GET_FIXTURE_FDATA_INDEX(idx, FIXTURE_FDATA_VERTEX_COUNT)]);
            for (int i = 0; i < count; ++i) {
                const int field = FIXTURE_FDATA_VERTEX_START + 2 * i;
                const double p = offset + double(n.x) * data[GET_FIXTURE_FDATA_INDEX(idx, field)]
                                       + double(n.y) * data[GET_FIXTURE_FDATA_INDEX(idx, field + 1)];
                low = std::min(low, p);
                high = std::max(high, p);
            }
        } else {
            const bool round = fixture->shape == ObjectShape::CIRCLE || fixture->shape == ObjectShape::CAPSULE;
            const double width = round ? 2.0 * fixture->getRadius() : fixture->getWidth();
            const double half = .5 * primitiveWidth(fixture->shape, width, fixture->getHeight(), n);
            low = std::min(low, offset - half);
            high = std::max(high, offset + half);
        }
    }
    return std::max(0., high - low);
}

// A linear projection has the same extrema on the union of polygon vertices
// and on its convex hull. Store vertices relative to a nearby fixture origin.
void rebuildHull(const Body& body, AeroBody& entry) {
    entry.geometryDirty = false;
    auto& hull = entry.hull;
    hull.clear();
    constexpr size_t minPieces = 4;
    if (entry.def.proxy != ObjectShape::POINT || body.fixtures.size() < minPieces) return;

    size_t solidCount = 0;
    const Fixture* origin = nullptr;
    for (const Fixture* f : body.fixtures) {
        if (f->isSensor() || f->shape == ObjectShape::POINT) continue;
        if (f->shape != ObjectShape::POLYGON && f->shape != ObjectShape::BOX) return;
        if (!origin) origin = f;
        ++solidCount;
    }
    if (solidCount < minPieces) return;

    std::vector<AeroVertex> points;
    points.reserve(solidCount * 4);
    for (const Fixture* f : body.fixtures) {
        if (f->isSensor() || f->shape == ObjectShape::POINT) continue;
        const double c = std::cos(double(f->getLocalR())), s = std::sin(double(f->getLocalR()));
        const double dx = double(f->getLocalX()) - origin->getLocalX();
        const double dy = double(f->getLocalY()) - origin->getLocalY();
        auto append = [&](double x, double y) {
            points.push_back({dx + (c*x - s*y), dy + (s*x + c*y)});
        };
        if (f->shape == ObjectShape::BOX) {
            const double x = .5 * f->getWidth(), y = .5 * f->getHeight();
            append(-x, -y); append(x, -y); append(x, y); append(-x, y);
        } else {
            auto field = [&](int k) {
                return body.world.liveFixtureFloatData[GET_FIXTURE_FDATA_INDEX(f->worldIndex, k)];
            };
            const int count = int(field(FIXTURE_FDATA_VERTEX_COUNT));
            for (int i = 0; i < count; ++i) {
                const int k = FIXTURE_FDATA_VERTEX_START + 2*i;
                append(field(k), field(k+1));
            }
        }
    }
    if (points.size() < 2) return;
    std::sort(points.begin(), points.end(), [](AeroVertex a, AeroVertex b) {
        return a.x < b.x || (a.x == b.x && a.y < b.y);
    });
    // Monotone chain. Drop collinear interior points on both halves.
    auto pushExtreme = [&](AeroVertex p, size_t start) {
        while (hull.size() >= start + 2) {
            const auto a = hull[hull.size()-2], b = hull.back();
            if ((b.x-a.x)*(p.y-a.y) > (b.y-a.y)*(p.x-a.x)) break;
            hull.pop_back();
        }
        hull.push_back(p);
    };
    for (auto p : points) pushExtreme(p, 0);
    const size_t upperStart = hull.size()-1;
    for (auto it = points.rbegin()+1; it != points.rend(); ++it) pushExtreme(*it, upperStart);
    hull.pop_back();
#ifdef GEARBOX_AERO_TEST
    ++entry.hullBuilds;
#endif
}

double cachedWidth(const Body& body, AeroBody& entry, Vec2 normal) {
    if (entry.geometryDirty) rebuildHull(body, entry);
    if (entry.hull.empty()) return projectedWidth(body, entry.def, normal);
    const Vec2 n = normal.rotate(-body.getRotation());
    double low = std::numeric_limits<double>::infinity(), high = -low;
    for (auto p : entry.hull) {
        const double value = n.x*p.x + n.y*p.y;
        low = std::min(low, value);
        high = std::max(high, value);
    }
    return high-low;
}

// Largest representable float no greater than this nonnegative bound.
float roundDown(double bound) {
    float rounded = float(std::min(bound, double(std::numeric_limits<float>::max())));
    return rounded > bound ? std::nextafter(rounded, 0.f) : rounded;
}

// Convert the analytic velocity change to the external load consumed by SIMD.
// At high drag, account for both rounded multiplies in (force * invMass) * dt.
float dragLoad(double relative, double fraction, float im, float dt) {
    const double force = -relative * fraction / (double(im) * dt);
    const double maxFloat = std::numeric_limits<float>::max();
    const float load = float(std::clamp(force, -maxFloat, maxFloat));
    if (std::abs((load * im) * dt) <= std::abs(relative)) return load;
    const float maxAcceleration = roundDown(double(roundDown(std::abs(relative))) / dt);
    return std::copysign(roundDown(double(maxAcceleration) / im), load);
}
}

// Keep bilinear interpolation visible to the WASM panel loop.
#ifdef __EMSCRIPTEN__
[[clang::always_inline]]
#endif
static std::array<double, 3> gridSample(const AirGrid& grid, double px, double py) {
    const auto columns = grid.columns, rows = grid.rows;
    const auto origin = grid.origin;
    const double spacing = grid.spacing;
    const auto& samples = grid.samples;
    const double gx = std::clamp((px - origin.x) / spacing, 0., double(columns - 1));
    const double gy = std::clamp((py - origin.y) / spacing, 0., double(rows - 1));
    const int x = int(gx), y = int(gy);
    const size_t a = 3 * (size_t(y) * columns + x);
    const size_t b = x + 1 < columns ? a + 3 : a;
    const size_t stride = y + 1 < rows ? 3 * size_t(columns) : 0;
    auto interpolate = [&](int k) {
        const double tx = gx - x, ty = gy - y;
        const double top = (1 - tx) * samples[a + k] + tx * samples[b + k];
        const double bottom = (1 - tx) * samples[a + stride + k] + tx * samples[b + stride + k];
        return (1 - ty) * top + ty * bottom;
    };
    return {interpolate(0), interpolate(1), interpolate(2)};
}

#ifdef __EMSCRIPTEN__
[[clang::always_inline]]
#endif
AirSample AirGrid::sample(Vec2 position) const {
    const auto air = gridSample(*this, position.x, position.y);
    return {{float(air[0]), float(air[1])}, float(air[2])};
}

bool World::setAir(float vx, float vy, float density, float sound) {
    if (!std::isfinite(sound) || sound <= 0) return false;
    if (!std::isfinite(vx) || !std::isfinite(vy) || !std::isfinite(density) || density < 0) return false;
    soundSpeed = sound;
    air = {{vx, vy}, density};
    airGrid.reset();
    return true;
}

bool World::setAirGrid(AirGrid grid, float sound) {
    if (!std::isfinite(sound) || sound <= 0) return false;
    if (grid.columns < 1 || grid.rows < 1 || grid.spacing <= 0 || !std::isfinite(grid.spacing)
        || !std::isfinite(grid.origin.x) || !std::isfinite(grid.origin.y)
        || uint64_t(grid.columns) * grid.rows * 3 != grid.samples.size()) return false;
    for (size_t i = 0; i < grid.samples.size(); ++i)
        if (!std::isfinite(grid.samples[i]) || (i % 3 == 2 && grid.samples[i] < 0)) return false;
    soundSpeed = sound;
    airGrid = std::make_unique<AirGrid>(std::move(grid));
    return true;
}

bool World::setAerodynamics(int id, AerodynamicsDef def) {
    if (def.proxy != ObjectShape::POINT) return setSilhouetteDrag(id, def);
    return setAutomaticDrag(id, def.dragCoefficient, def.depth, def.shearCoefficient, def.selfShielding);
}

bool World::setSilhouetteDrag(int id, AerodynamicsDef def) {
    Body* body = getBody(id);
    if (!body || body->type != ObjectType::DYNAMIC_OBJECT) return false;
    if (def.selfShielding || def.shearCoefficient != 0 || !std::isfinite(def.depth) || def.depth <= 0 ||
        !std::isfinite(def.dragCoefficient) || def.dragCoefficient < 0) return false;
    if (def.proxy != ObjectShape::POINT) {
        if (def.proxy != ObjectShape::BOX && def.proxy != ObjectShape::CAPSULE &&
            def.proxy != ObjectShape::CIRCLE && def.proxy != ObjectShape::ELLIPSE) return false;
        if (!std::isfinite(def.width) || def.width <= 0 ||
            !std::isfinite(def.height) || def.height <= 0 ||
            (def.proxy == ObjectShape::CAPSULE && def.height < def.width)) return false;
    }
    auto& entry = aeroBodies[body];
    entry.automatic = false;
    entry.exposure.reset();
    entry.surfaces.clear();
    entry.wings.clear();
    entry.speedCurve.clear();
    entry.def = def;
    entry.geometryDirty = true;
    liveBodyIntData[GET_BODY_IDATA_INDEX(body->worldIndex, BODY_IDATA_FLAGS)] |= HAS_AERODYNAMICS;
    return true;
}

bool World::setAutomaticDrag(int id, float cd, float depth, float shear, bool selfShielding) {
    if (!std::isfinite(shear) || shear < 0) return false;
    if (!std::isfinite(cd) || cd < 0 || !std::isfinite(depth) || depth <= 0) return false;
    auto it = aeroBodies.find(getBody(id));
    if (it != aeroBodies.end() && it->second.automatic) {
        it->second.speedCurve.clear();
        if (it->second.def.selfShielding != selfShielding) it->second.geometryDirty = true;
        it->second.def.selfShielding = selfShielding;
        it->second.def.shearCoefficient = shear;
        it->second.def.depth = depth;
        it->second.def.dragCoefficient = cd;
        return true;
    }
    if (!setSilhouetteDrag(id, {cd, depth})) return false;
    auto& entry = aeroBodies.at(getBody(id));
    entry.automatic = true;
    entry.def.selfShielding = selfShielding;
    entry.def.shearCoefficient = shear;
    return true;
}

bool World::setDragSurfaces(int id, float cd, const std::vector<DragSurface>& surfaces, float shear) {
    if (!std::isfinite(shear) || shear < 0) return false;
    if (surfaces.empty()) return false;
    std::vector<CachedDragSurface> cached;
    cached.reserve(surfaces.size());
    for (const auto& surface : surfaces) {
        const auto r = surface.offset;
        if (!std::isfinite(r.x) || !std::isfinite(r.y) || !std::isfinite(surface.normalAngle) ||
            !std::isfinite(surface.area) || surface.area <= 0) return false;
        const double nx = std::cos(double(surface.normalAngle)), ny = std::sin(double(surface.normalAngle));
        cached.push_back({r, nx, ny, r.x * ny - r.y * nx, surface.area});
    }
    if (!setSilhouetteDrag(id, {cd})) return false;
    auto& entry = aeroBodies.at(getBody(id));
    entry.def.shearCoefficient = shear;
    entry.surfaces = std::move(cached);
    return true;
}

bool World::setLiftingSurfaces(int id, const std::vector<LiftingSurface>& wings) {
    constexpr float pi = 3.14159265358979323846f;
    if (wings.empty()) return false;
    for (const auto& w : wings) {
        if (!std::isfinite(w.offset.x) || !std::isfinite(w.offset.y) || !std::isfinite(w.chordAngle) ||
            !std::isfinite(w.area) || w.area <= 0 || w.polar.size() < 2) return false;
        float last = -4;
        for (const auto& p : w.polar) {
            if (!(p.angle >= -pi && p.angle < pi && p.angle > last) ||
                !std::isfinite(p.lift) || !std::isfinite(p.drag) || p.drag < 0) return false;
            last = p.angle;
        }
    }
    if (!setSilhouetteDrag(id, {})) return false;
    aeroBodies.at(getBody(id)).wings = wings;
    return true;
}

bool World::setSpeedCurve(int id, bool mach, std::vector<SpeedPoint> points) {
    auto it = aeroBodies.find(getBody(id));
    if (it == aeroBodies.end() || points.size() == 1) return false;
    float last = -1;
    for (auto p : points) {
        if (!std::isfinite(p.speed) || p.speed < 0 || p.speed <= last ||
            !std::isfinite(p.drag) || p.drag < 0 || !std::isfinite(p.lift) || p.lift < 0) return false;
        last = p.speed;
    }
    it->second.speedCurve = std::move(points);
    it->second.mach = mach;
    return true;
}

void World::invalidateAerodynamicGeometry(int id) {
    if (aeroBodies.empty()) return;
    auto it = aeroBodies.find(getBody(id));
    if (it != aeroBodies.end()) it->second.geometryDirty = true;
}

void World::fixtureGeometryChanged(int id) {
    invalidateAerodynamicGeometry(id);
    refreshBuoyancy(id);
}

#ifdef GEARBOX_AERO_TEST
double World::aeroTestWidth(int id, Vec2 normal, bool useCache) {
    Body* body = getBody(id);
    auto& entry = aeroBodies.at(body);
    return useCache ? cachedWidth(*body, entry, normal) : projectedWidth(*body, entry.def, normal);
}
#endif

void World::disableAerodynamics(int id) {
    Body* body = getBody(id);
    auto it = aeroBodies.find(body);
    if (it == aeroBodies.end()) return;
    liveBodyIntData[GET_BODY_IDATA_INDEX(body->worldIndex, BODY_IDATA_FLAGS)] &= ~HAS_AERODYNAMICS;
    if (it->second.previousLoad.magnitudeSquared() > 0 || it->second.previousTorque != 0) {
        body->sleptOnWorldContact = false;
        body->forceWakeUp();
    }
    aeroBodies.erase(it);
}

namespace {
// Periodic linear interpolation keeps the force continuous through reverse flight.
void polarAt(const std::vector<PolarPoint>& points, double angle, double& lift, double& drag) {
    constexpr double turn = 6.28318530717958647692;
    // Float -pi lies just below mathematical -pi. Wrap that sliver too,
    // otherwise reverse flight can extrapolate a negative drag coefficient.
    if (angle >= points.front().angle + turn) angle -= turn;
    auto it = std::upper_bound(points.begin(), points.end(), angle,
        [](double a, const PolarPoint& p) { return a < p.angle; });
    const auto& lo = it == points.begin() ? points.back() : *(it - 1);
    const auto& hi = it == points.end() ? points.front() : *it;
    const double start = lo.angle - (it == points.begin() ? turn : 0);
    const double end = hi.angle + (it == points.end() ? turn : 0);
    const double t = (angle - start) / (end - start);
    lift = (1 - t) * lo.lift + t * hi.lift;
    drag = (1 - t) * lo.drag + t * hi.drag;
}

// Convex interpolation preserves nonnegative drag even at steep transitions.
struct Scales { double drag, lift; };
Scales scalesAt(const AeroBody& entry, double speed, double sound) {
    const auto& points = entry.speedCurve;
    const double x = entry.mach ? speed / sound : speed;
    auto hi = std::lower_bound(points.begin(), points.end(), x,
        [](SpeedPoint p, double v) { return p.speed < v; });
    if (hi == points.end()) --hi;
    if (hi == points.begin() || x >= hi->speed) return {hi->drag, hi->lift};
    const auto& lo = *(hi - 1);
    const double t = (x - lo.speed) / (double(hi->speed) - lo.speed);
    return {(1 - t) * lo.drag + t * hi->drag, (1 - t) * lo.lift + t * hi->lift};
}

// Freeze each polar and speed for one step. For point velocity J*v and
// B = [drag, lift; -lift, drag], sum K = J' B J and the initial load f.
// Solve (s I + dt/2 K M^-1) F = f. Thus F evaluates direction at midpoint
// velocity, where skew lift does zero work even with coupled translation/spin.
// s = 1 + dt/2 trace(K M^-1) also prevents reversal for pure drag.
Vec2 wingLoad(const Body& body, const AeroBody& entry, double sound, const AirSample& air,
              const AirGrid* grid, double dt, double& torque) {
    const double angle = body.getRotation(), c = std::cos(angle), s = std::sin(angle);
    const double spin = body.getAngularVelocity();
    const double im = body.getInverseMass(), ii = body.getInverseInertia();
    const double m = .5 * dt * im, i = .5 * dt * ii;
    const auto& wings = entry.wings;
    double fx = 0, fy = 0, moment = 0, liftBound = 0;
    // K = [d,l,a; -l,d,b; p,q,t].
    double d = 0, l = 0, a = 0, b = 0, p = 0, q = 0, t = 0;
    for (const auto& w : wings) {
        const double x = c * w.offset.x - s * w.offset.y, y = s * w.offset.x + c * w.offset.y;
        const auto local = grid ? grid->sample({float(body.getX() + x), float(body.getY() + y)}) : air;
        const double u = double(body.getVelocityX()) - local.velocity.x - spin * y;
        const double v = double(body.getVelocityY()) - local.velocity.y + spin * x;
        const double speed = std::sqrt(u * u + v * v);
        if (speed == 0 || local.density == 0) continue;
        const double chord = angle + w.chordAngle, cx = std::cos(chord), cy = std::sin(chord);
        double lift, drag;
        polarAt(w.polar, std::atan2(cy * u - cx * v, cx * u + cy * v), lift, drag);
        if (!entry.speedCurve.empty()) {
            const auto scale = scalesAt(entry, speed, sound);
            lift *= scale.lift;
            drag *= scale.drag;
        }
        const double weight = .5 * local.density * w.area * speed;
        lift *= weight;
        drag *= weight;
        const double dx = -drag * u - lift * v, dy = lift * u - drag * v;
        fx += dx;
        fy += dy;
        moment += x * dy - y * dx;
        d += drag;
        l += lift;
        a += -y * drag + x * lift;
        b += x * drag + y * lift;
        p += -y * drag - x * lift;
        q += x * drag - y * lift;
        t += drag * (x * x + y * y);
        liftBound += std::abs(lift) * (2 * m + i * (x * x + y * y));
    }
    // Eliminate the isotropic translation block, then solve the scalar spin equation.
    // Bound the condition number for extreme pure lift. This only shortens
    // steps when the dimensionless lift rate exceeds float resolution.
    const double scale = std::max(1 + 2 * m * d + i * t, liftBound * std::numeric_limits<float>::epsilon());
    const double diag = scale + m * d, skew = m * l;
    // Normalize by the diagonal before inverting the translation block.
    const double ratio = skew / diag, inv = 1 / (diag + skew * ratio);
    const double vx = inv * (fx - ratio * fy), vy = inv * (fy + ratio * fx);
    const double ax = inv * (a - ratio * b), ay = inv * (b + ratio * a);
    torque = (moment - m * (p * vx + q * vy)) / (scale + i * (t - m * (p * ax + q * ay)));
    const double x = vx - ax * (i * torque), y = vy - ay * (i * torque);
    // Keep all components on the same line if a float load lane saturates.
    const double peak = std::max({std::abs(x) * std::max(1., im), std::abs(y) * std::max(1., im),
                                  std::abs(torque * ii * dt) + std::abs(spin)});
    const double limit = std::numeric_limits<float>::max();
    const double fraction = peak > limit ? (limit - std::abs(spin)) / peak : 1.;
    torque *= fraction;
    return {float(x * fraction), float(y * fraction)};
}

struct WaterFlow {
    Vec2 point, velocity;
    double gx, gy, density;
};

// Signed depth along an arc is a + b cos(t) + c sin(t). Substituting
// z = tan(t/2) gives a quadratic with the same sign. Count angular measure,
// including both roots when the waterline grazes the middle of the arc.
double wetArc(double a, double b, double c, double limit) {
    const double A = a - b, B = 2 * c, C = a + b;
    if (std::abs(C) > limit * (std::abs(B) + limit * std::abs(A))) return C > 0 ? 1 : 0;
    const double disc = B * B - 4 * A * C;
    if (disc <= 0) return A == 0 ? (C > 0 ? 1 : 0) : (A > 0 ? 1 : 0);
    const double q = -.5 * (B + std::copysign(std::sqrt(disc), B));
    auto angle = [&](double z) { return std::atan(std::clamp(z, -limit, limit)); };
    const double half = std::atan(limit);
    if (A == 0) return .5 + std::copysign(.5, B) * (-angle(C / q) / half);
    const double between = std::abs(angle(q / A) - angle(C / q)) / (2 * half);
    return A > 0 ? 1 - between : between;
}

template <class Accumulate>
void splitSurfaces(const Body& body, const AeroBody& entry, const WaterFlow& water, const AirSample& air,
                   const AirGrid* grid, double c, double s, Accumulate add) {
    const Vec2 origin = body.getPosition(), v = body.getVelocity();
    const double level =
        (double(origin.x) - water.point.x) * water.gx + (double(origin.y) - water.point.y) * water.gy;
    const double gx = c * water.gx + s * water.gy, gy = -s * water.gx + c * water.gy;
    auto project = [&](AeroVertex p) { return gx * p.x + gy * p.y; };
    auto apply = [&](const CachedDragSurface& p, double wet) {
        const double nx = c * p.nx - s * p.ny, ny = s * p.nx + c * p.ny;
        if (wet < 1) {
            const AirSample local = grid ? grid->sample({float(origin.x + c * p.offset.x - s * p.offset.y),
                                                         float(origin.y + s * p.offset.x + c * p.offset.y)})
                                         : air;
            add(p, nx, ny, double(v.x) - local.velocity.x, double(v.y) - local.velocity.y,
                (1 - wet) * local.density);
        }
        if (wet > 0)
            add(p, nx, ny, double(v.x) - water.velocity.x, double(v.y) - water.velocity.y, wet * water.density, false);
    };
    size_t i = 0;
    for (const WaterSpan& span : entry.spans) {
        const auto& p = entry.surfaces[i++];
        const double depth = level + project(span.center), slope = project(span.radial);
        if (span.tanQuarterAngle > 0) {
            // Keep the original midpoint normal and lever, including zero
            // pressure torque on a centered disk. Only the angular weight changes.
            apply(p, wetArc(depth, slope, project(span.tangent), span.tanQuarterAngle));
            continue;
        }
        const auto& second = entry.surfaces[i++];
        if (std::abs(depth) >= std::abs(slope)) {
            apply(p, depth > 0);
            apply(second, depth > 0);
            continue;
        }
        // Reuse the edge's Gauss rule on each clipped interval. Never add a
        // fictitious pressure face along the free surface.
        auto segment = [&](double lo, double hi, bool wet) {
            const double half = .5 * (hi - lo), mid = .5 * (hi + lo);
            for (double t : {mid - half / std::sqrt(3.), mid + half / std::sqrt(3.)}) {
                const double x = span.center.x + t * span.radial.x, y = span.center.y + t * span.radial.y;
                apply({{float(x), float(y)}, p.nx, p.ny, x * p.ny - y * p.nx, p.area * half}, wet);
            }
        };
        const double cut = -depth / slope;
        segment(-1, cut, slope < 0);
        segment(cut, 1, slope > 0);
    }
}

Vec2 finishPressure(double fx, double fy, double& torque, double rate, double shared,
                    double im, double ii, double spin, double dt) {
    // Factor the largest coefficient out of the sums to keep extreme finite inputs representable.
    double scale = 1 / (1 / shared + dt * rate);
    // Scale the whole load together if the float force/acceleration lanes saturate.
    const double peak = std::max(std::abs(fx), std::abs(fy)) * std::max(1., im);
    if (peak * scale > std::numeric_limits<float>::max())
        scale = std::numeric_limits<float>::max() / peak;
    const double spinChange = torque * ii * dt;
    if (spinChange != 0) {
        const double room = std::numeric_limits<float>::max() - std::copysign(1., spinChange) * spin;
        scale = std::min(scale, room / std::abs(spinChange));
    }
    torque *= scale;
    return {float(fx * scale), float(fy * scale)};
}

// Signed depth in the receiver's normalized tangent/normal frame. Both
// half-spaces are convex, so clipping both endpoints to the same medium
// also keeps every retained ray segment on its own side of the interface.
struct MediumClip {
    double depth, tangent, normal;
    bool wet;

    bool clip(AeroVertex& a, AeroVertex& b) const {
        const double u = depth + tangent * a.x + normal * a.y;
        const double v = depth + tangent * b.x + normal * b.y;
        const bool first = (u > 0) == wet, last = (v > 0) == wet;
        if (first == last) return first;
        const double t = u / (u - v);
        (first ? b : a) = {a.x + t * (b.x - a.x), a.y + t * (b.y - a.y)};
        return true;
    }
};

MediumClip mediumClip(const WaterFlow& water, bool wet, double x, double y, double nx, double ny, double length) {
    return {(x - water.point.x) * water.gx + (y - water.point.y) * water.gy,
            length * (nx * water.gy - ny * water.gx), length * (nx * water.gx + ny * water.gy), wet};
}

// A shadow requires F(P,z) = ((P-origin)·t - length*z)*u(z)
//                         - (P-origin)·n*slip(z) = 0.
// Each Bernstein coefficient of F is affine in blocker position P. Bound
// it on the whole node. If all bounds have one strict sign, no ray from
// this receiver fragment intersects any segment in the node, even in spin.
template <size_t N>
const std::vector<PressureBlocker>& queryBlockers(PressureExposure& cache, const PressureEdge& edge,
                                                double start, double span,
                                                const std::array<double, N>& u, const std::array<double, N>& slip) {
    struct Plane { double x, y, offset; };
    Plane planes[N + 1];
    double maxSpeed = 0;
    const auto n = edge.normal;
    for (size_t i = 0; i <= N; ++i) {
        // Multiply degree N-1 velocity by the linear receiver coordinate.
        const double a = i < N ? (N - i) * u[i] : 0;
        const double b = i ? i * u[i - 1] : 0;
        const double v = (i < N ? (N - i) * slip[i] : 0) + (i ? i * slip[i - 1] : 0);
        maxSpeed = std::max(maxSpeed, std::abs(a) + std::abs(b) + std::abs(v));
        planes[i] = {-n.y * (a + b) - n.x * v, n.x * (a + b) - n.y * v,
                     edge.length * (start * a + (start + span) * b)};
    }
    auto& out = cache.candidates;
    out.clear();
    for (unsigned i = 0; i < cache.nodes.size();) {
        const auto& node = cache.nodes[i];
        const double x = node.center.x - edge.first.x, y = node.center.y - edge.first.y;
        // Allow cancellation in a nearly axis-aligned ray or distant
        // receiver. Roundoff should admit extra candidates at tangency.
        const double pad = 1e-12 * (std::abs(x) + std::abs(y) + node.half.x + node.half.y +
                                    std::abs(edge.first.x) + std::abs(edge.first.y) + edge.length);
        auto behind = [&](AeroVertex g) {
            const double delta = (edge.second.x - edge.first.x) * g.x + (edge.second.y - edge.first.y) * g.y;
            return x * g.x + y * g.y + std::abs(g.x) * (node.half.x + pad) +
                   std::abs(g.y) * (node.half.y + pad) < std::min(0., delta);
        };
        if (edge.curved() ? behind(edge.gradient) && behind(edge.endGradient) : behind(n)) {
            i = node.next;
            continue;
        }
        bool above = true, below = true;
        for (auto p : planes) {
            const double center = p.x * x + p.y * y - p.offset;
            const double radius = std::abs(p.x) * node.half.x + std::abs(p.y) * node.half.y + pad * maxSpeed;
            above &= center > radius;
            below &= center < -radius;
            if (!above && !below) break;
        }
        if (above || below) {
            i = node.next;
            continue;
        }
        for (unsigned j = node.begin; j < node.begin + node.count; ++j) {
            const auto& blocker = cache.edges[cache.order[j]];
            if (&blocker != &edge) edge.appendBlocker(blocker, out);
        }
        ++i;
    }
    return out;
}

// z runs from zero to one along the receiver. The local normal speed is
// U(z) = u + du*z and slip is constant. On the windward interval U > 0,
// a blocker endpoint (x,h) crosses the upstream ray at (x-z)*U(z) = h*slip.
// Between roots the ray hits the blocker exactly when its endpoints straddle it.
template<bool curved, class Integrate>
void visibleIntervals(const PressureEdge& edge, double u, double du, double slip,
                      PressureExposure& cache, const MediumClip* clip, Integrate integrate) {
    auto& shadows = cache.shadows;
    double lo = !curved && u < 0 ? -u / du : 0;
    double hi = !curved && u + du < 0 ? -u / du : 1;
    if (clip) {
        AeroVertex a{lo, 0}, b{hi, 0};
        if (!clip->clip(a, b)) return;
        lo = a.x;
        hi = b.x;
    }
    shadows.clear();
    const auto& blockers = cache.nodes.empty() ? edge.blockers :
        queryBlockers<2>(cache, edge, 0, 1, {u, u + du}, {slip, slip});
    for (auto [p, q] : blockers) {
        if (clip && !clip->clip(p, q)) continue;
        double cuts[7] = {lo, hi};
        int count = 2;
        auto add = [&](double z) {
            if (z > lo && z < hi) cuts[count++] = z;
        };
        // Smooth normals can face upstream on either side of a chord.
        // Split where the receiver crosses the directed blocker's supporting line.
        const double dx = q.x - p.x, dy = q.y - p.y;
        const double side = dy * p.x - dx * p.y;
        if constexpr (curved) {
            // Most chords miss the ray over the entire receiver. The endpoint
            // crossing polynomials share the same quadratic coefficient.
            auto upper = [&](AeroVertex r, double sign) {
                const double a = r.x * u - r.y * slip;
                const double b = .5 * (r.x * du - u);
                return std::max({sign * a, sign * (a + b), sign * (a + 2 * b - du)});
            };
            if (upper(p, 1) < 0 || upper(q, -1) < 0) continue;
            if (dy != 0) add(side / dy);
        }
        for (auto point : {p, q}) {
            const double a = -du, b = point.x * du - u, c = point.x * u - point.y * slip;
            if (a == 0) {
                if (b != 0) add(-c / b);
                continue;
            }
            const double disc = b * b - 4 * a * c;
            if (disc <= 0) continue;
            // Avoid cancellation when a root is close to zero.
            const double root = -.5 * (b + std::copysign(std::sqrt(disc), b));
            add(root / a);
            add(c / root);
        }
        std::sort(cuts, cuts + count);
        for (int j = 1; j < count; ++j) {
            const double z = .5 * (cuts[j - 1] + cuts[j]), speed = u + du * z;
            const double a = (p.x - z) * speed - p.y * slip, b = (q.x - z) * speed - q.y * slip;
            // In the left-handed chord frame a forward entry crosses from a >= 0 to b <= 0.
            if (curved ? (side > dy * z && a >= 0 && b <= 0) : a * b <= 0) {
                if (count == 2) return; // One blocker covers the complete receiver.
                shadows.emplace_back(cuts[j - 1], cuts[j]);
            }
        }
    }
    std::sort(shadows.begin(), shadows.end());
    for (auto [a, b] : shadows) {
        if (a > lo) integrate(lo, a);
        lo = std::max(lo, b);
    }
    if (lo < hi) integrate(lo, hi);
}

// Along a receiver inside one grid cell, each bilinear field is quadratic.
// Store coefficients in ascending order. Shadow boundaries are cubic and
// speed knots quartic. Isolate sign changes between stationary points.
using Polynomial = std::array<double, 5>;

double valueAt(const Polynomial& p, double x) { return (((p[4] * x + p[3]) * x + p[2]) * x + p[1]) * x + p[0]; }

int crossings(Polynomial p, int degree, double* roots) {
    while (degree && p[degree] == 0) --degree;
    if (!degree) return 0;
    if (degree == 1) {
        const double x = -p[0] / p[1];
        if (x > 0 && x < 1) {
            roots[0] = x;
            return 1;
        }
        return 0;
    }
    if (degree == 2) {
        const double disc = p[1] * p[1] - 4 * p[2] * p[0];
        if (disc <= 0) return 0;
        const double q = -.5 * (p[1] + std::copysign(std::sqrt(disc), p[1]));
        double a = q / p[2], b = p[0] / q;
        if (a > b) std::swap(a, b);
        int n = 0;
        if (a > 0 && a < 1) roots[n++] = a;
        if (b > 0 && b < 1) roots[n++] = b;
        return n;
    }
    // A strict common sign of the partial sums excludes roots on [0,1].
    double sum = p[0];
    bool positive = sum > 0, negative = sum < 0;
    Polynomial derivative{};
    for (int i = 1; i <= degree; ++i) {
        sum += p[i];
        positive &= sum > 0;
        negative &= sum < 0;
        derivative[i - 1] = i * p[i];
    }
    if (positive || negative) return 0;
    double ends[4];
    const int n = crossings(derivative, degree - 1, ends);
    ends[n] = 1;
    int count = 0;
    double left = 0, a = p[0];
    for (int i = 0; i <= n; ++i) {
        const double right = ends[i], b = valueAt(p, right);
        if (a != 0 && b != 0 && (a < 0) != (b < 0)) {
            double lo = left, hi = right;
            for (int j = 0; j < 34; ++j) {
                const double mid = .5 * (lo + hi);
                if ((valueAt(p, mid) < 0) == (a < 0))
                    lo = mid;
                else
                    hi = mid;
            }
            roots[count++] = .5 * (lo + hi);
        } else if (b == 0 && right < 1) {
            roots[count++] = right;
        }
        left = right;
        a = b;
    }
    return count;
}

Polynomial throughSamples(double a, double mid, double b) {
    const double q = 2 * ((b - mid) - (mid - a));
    return {a, b - a - q, q};
}

// Split only at crossed grid lines, including the two clamped borders.
void gridCuts(std::vector<double>& cuts, double start, double delta, int size, double lo, double hi) {
    if (delta == 0 || size == 1) return;
    const double a = start + lo * delta, b = start + hi * delta;
    const double low = std::min(a, b), high = std::max(a, b);
    if (high <= 0 || low >= size - 1) return;
    for (int i = int(std::max(0., std::floor(low) + 1)); i < size && i < high; ++i) {
        const double z = (i - start) / delta;
        if (z > lo && z < hi) cuts.push_back(z);
    }
}

// Ray direction is local to the receiver. It stays straight through other
// cells. Parameter t runs over this cell fragment, z over the whole edge.
template <class Integrate>
void gridExposure(const PressureEdge& edge, double start, double span, const Polynomial& u, const Polynomial& slip,
                  AeroBody& entry, double sound, const MediumClip* clip, Integrate integrate) {
    auto& shadows = entry.exposure->shadows;
    shadows.clear();
    // The four Bernstein coefficients bound a cubic on [0,1]. Most
    // curved blocker pairs can be rejected without solving either cubic.
    auto strictlyBelow = [](const Polynomial& p) {
        return p[0] < 0 && 3 * p[0] + p[1] < 0 && 3 * p[0] + 2 * p[1] + p[2] < 0 && valueAt(p, 1) < 0;
    };
    // Also partition wherever the smooth normal changes facing or the
    // relative speed crosses a coefficient knot. Zero-length shadows are cuts.
    auto split = [&](Polynomial p, int degree) {
        double roots[4];
        const int n = crossings(p, degree, roots);
        for (int j = 0; j < n; ++j) shadows.emplace_back(roots[j], roots[j]);
    };
    if (edge.curved()) {
        Polynomial facing{};
        for (int j = 0; j < 2; ++j) {
            const double gx = (j ? 0 : edge.gradient.x) + (j ? span : start) * edge.gradientDelta.x;
            const double gy = (j ? 0 : edge.gradient.y) + (j ? span : start) * edge.gradientDelta.y;
            for (int i = 0; i < 3; ++i)
                facing[i + j] += gx * (edge.normal.x * u[i] - edge.normal.y * slip[i]) +
                                 gy * (edge.normal.y * u[i] + edge.normal.x * slip[i]);
        }
        if (strictlyBelow(facing)) return;
        split(facing, 3);
    } else
        split(u, 2);
    auto controls = [](const Polynomial& p) {
        return std::array<double, 3>{p[0], p[0] + .5 * p[1], valueAt(p, 1)};
    };
    const auto& blockers = entry.exposure->nodes.empty() ? edge.blockers :
        queryBlockers(*entry.exposure, edge, start, span, controls(u), controls(slip));
    for (auto [p, q] : blockers) {
        if (clip && !clip->clip(p, q)) continue;
        auto endpoint = [&](AeroVertex r) {
            Polynomial result{};
            for (int i = 0; i < 3; ++i) {
                result[i] += (r.x - start) * u[i] - r.y * slip[i];
                result[i + 1] -= span * u[i];
            }
            return result;
        };
        const auto a = endpoint(p), b = endpoint(q);
        auto above = [&](const Polynomial& f) {
            return strictlyBelow({-f[0], -f[1], -f[2], -f[3]});
        };
        if (edge.curved() ? strictlyBelow(a) || above(b) :
                           (strictlyBelow(a) && strictlyBelow(b)) || (above(a) && above(b))) continue;
        double cuts[9] = {0, 1};
        int n = 2;
        n += crossings(a, 3, cuts + n);
        n += crossings(b, 3, cuts + n);
        const double dy = q.y - p.y, side = dy * p.x - (q.x - p.x) * p.y;
        if (edge.curved() && dy != 0) {
            const double t = (side / dy - start) / span;
            if (t > 0 && t < 1) cuts[n++] = t;
        }
        std::sort(cuts, cuts + n);
        for (int j = 1; j < n; ++j) {
            const double t = .5 * (cuts[j - 1] + cuts[j]);
            const double x = valueAt(a, t), y = valueAt(b, t);
            if (edge.curved() ? side > dy * (start + span * t) && x >= 0 && y <= 0 : x * y <= 0) {
                if (n == 2) return; // The whole cell fragment is sheltered.
                shadows.emplace_back(cuts[j - 1], cuts[j]);
            }
        }
    }
    if (!entry.speedCurve.empty()) {
        Polynomial squared{};
        for (int i = 0; i < 3; ++i)
            for (int j = 0; j < 3; ++j) squared[i + j] += u[i] * u[j] + slip[i] * slip[j];
        for (const auto& point : entry.speedCurve) {
            auto p = squared;
            const double speed = point.speed * (entry.mach ? sound : 1.);
            p[0] -= speed * speed;
            split(p, 4);
        }
    }
    std::sort(shadows.begin(), shadows.end());
    double lo = 0;
    for (auto [a, b] : shadows) {
        if (a > lo) integrate(lo, a);
        lo = std::max(lo, b);
    }
    if (lo < 1) integrate(lo, 1);
}

// Combine both media before applying the finite-step dissipation bound.
struct PressureSum {
    double x = 0, y = 0, moment = 0, rate = 0;
};

void gridPressure(const Body& body, AeroBody& entry, const AirGrid& grid, double sound,
                  const WaterFlow* water, PressureSum& sum) {
    double torque = 0;
    const double angle = body.getRotation(), c = std::cos(angle), s = std::sin(angle);
    const double spin = body.getAngularVelocity(), im = body.getInverseMass(), ii = body.getInverseInertia();
    double fx = 0, fy = 0, rate = 0;
    auto multiplier = [&](double u, double slip) {
        return entry.speedCurve.empty() ? 1. : scalesAt(entry, std::sqrt(u * u + slip * slip), sound).drag;
    };
    if (entry.def.dragCoefficient > 0)
        for (const auto& edge : entry.exposure->edges) {
            const double nx = c * edge.normal.x - s * edge.normal.y, ny = s * edge.normal.x + c * edge.normal.y;
            const double x = body.getX() + nx * edge.radius + ny * edge.arm;
            const double y = body.getY() + ny * edge.radius - nx * edge.arm;
            const double dx = -ny * edge.length, dy = nx * edge.length;
            auto& cuts = entry.exposure->cells;
            MediumClip dry{};
            AeroVertex a0{0, 0}, b0{1, 0};
            if (water) {
                dry = mediumClip(*water, false, x, y, nx, ny, edge.length);
                if (!dry.clip(a0, b0)) continue;
            }
            cuts.assign({a0.x, b0.x});
            gridCuts(cuts, (x - grid.origin.x) / grid.spacing, dx / grid.spacing, grid.columns, a0.x, b0.x);
            gridCuts(cuts, (y - grid.origin.y) / grid.spacing, dy / grid.spacing, grid.rows, a0.x, b0.x);
            std::sort(cuts.begin(), cuts.end());
            auto sample = [&](double z) {
                const auto air = gridSample(grid, x + z * dx, y + z * dy);
                const double vx = body.getVelocityX() - air[0], vy = body.getVelocityY() - air[1];
                return std::array<double, 3>{vx * nx + vy * ny + spin * (edge.arm - edge.length * z),
                                             vy * nx - vx * ny + spin * edge.radius, air[2]};
            };
            auto a = sample(a0.x);
            for (size_t j = 1; j < cuts.size(); ++j) {
                const double start = cuts[j - 1], span = cuts[j] - start;
                if (span <= 0) continue;
                const auto m = sample(start + .5 * span), b = sample(cuts[j]);
                const auto u = throughSamples(a[0], m[0], b[0]), slip = throughSamples(a[1], m[1], b[1]);
                const auto density = throughSamples(a[2], m[2], b[2]);
                a = b;
                if (!edge.curved() && std::max({u[0], u[0] + .5 * u[1], valueAt(u, 1)}) <= 0) continue;
                gridExposure(edge, start, span, u, slip, entry, sound, water ? &dry : nullptr, [&](double lo, double hi) {
                    const double mid = .5 * (lo + hi), half = .5 * (hi - lo);
                    // Four positive Gauss weights integrate the density-weighted
                    // straight-edge force and moment (degree <= 7) exactly.
                    constexpr double nodes[] = {-.8611363115940526, -.3399810435848563, .3399810435848563,
                                                .8611363115940526};
                    constexpr double weights[] = {.3478548451374538, .6521451548625461, .6521451548625461,
                                                  .3478548451374538};
                    for (int i = 0; i < 4; ++i) {
                        const double t = mid + half * nodes[i], z = start + span * t;
                        const double normal = valueAt(u, t), tangent = valueAt(slip, t);
                        double ax = nx, ay = ny, arm = edge.arm - edge.length * z, speed = normal;
                        if (edge.curved()) {
                            const double gx = edge.gradient.x + z * edge.gradientDelta.x;
                            const double gy = edge.gradient.y + z * edge.gradientDelta.y;
                            const double inv = 1 / std::sqrt(gx * gx + gy * gy);
                            ax = (c * gx - s * gy) * inv;
                            ay = (s * gx + c * gy) * inv;
                            const double cosine = nx * ax + ny * ay, sine = nx * ay - ny * ax;
                            arm = arm * cosine + edge.radius * sine;
                            speed = normal * cosine + tangent * sine;
                        }
                        if (speed <= 0) continue;
                        const double weight = edge.length * span * half * weights[i] *
                                              std::max(0., valueAt(density, t)) * speed * entry.def.dragCoefficient *
                                              multiplier(normal, tangent);
                        fx -= weight * speed * ax;
                        fy -= weight * speed * ay;
                        torque -= weight * speed * arm;
                        rate += weight * (im + ii * arm * arm);
                    }
                });
            }
        }
    if (!water && entry.def.shearCoefficient > 0)
        for (const auto& p : entry.surfaces) {
            const auto air = gridSample(grid, body.getX() + c * p.offset.x - s * p.offset.y,
                                        body.getY() + s * p.offset.x + c * p.offset.y);
            const double vx = body.getVelocityX() - air[0], vy = body.getVelocityY() - air[1];
            const double nx = c * p.nx - s * p.ny, ny = s * p.nx + c * p.ny;
            const double arm = p.offset.x * p.nx + p.offset.y * p.ny;
            const double slip = vy * nx - vx * ny + spin * arm, u = vx * nx + vy * ny + spin * p.lever;
            const double weight = air[2] * p.area * std::abs(slip) * entry.def.shearCoefficient * multiplier(u, slip);
            fx += weight * slip * ny;
            fy -= weight * slip * nx;
            torque -= weight * slip * arm;
            rate += weight * (im + ii * arm * arm);
        }
    sum.x += fx;
    sum.y += fy;
    sum.moment += torque;
    sum.rate += rate;
}

void exposedPressure(const Body& body, AeroBody& entry, const AirSample& air, double sound,
                     const WaterFlow* water, bool wet, PressureSum& sum) {
    if (air.density == 0) return;
    double torque = 0;
    const double angle = body.getRotation(), c = std::cos(angle), s = std::sin(angle);
    const double wx = double(body.getVelocityX()) - air.velocity.x;
    const double wy = double(body.getVelocityY()) - air.velocity.y;
    const double vx = c * wx + s * wy, vy = -s * wx + c * wy;
    const double spin = body.getAngularVelocity(), im = body.getInverseMass(), ii = body.getInverseInertia();
    const bool varying = !wet && !entry.speedCurve.empty();
    auto multiplier = [&](double u, double slip) {
        return varying ? scalesAt(entry, std::sqrt(u * u + slip * slip), sound).drag : 1.;
    };
    double fx = 0, fy = 0, rate = 0;
    if (entry.def.dragCoefficient > 0) {
        for (const auto& edge : entry.exposure->edges) {
            const double nx = edge.normal.x, ny = edge.normal.y;
            const double u = vx * nx + vy * ny + spin * edge.arm, du = -spin * edge.length;
            const bool curved = edge.curved();
            if (!curved && std::max(u, u + du) <= 0) continue;
            const double slip = vy * nx - vx * ny + spin * edge.radius;
            if (curved) {
                // The unnormalized normal speed is quadratic. Reject a leeward
                // chord only if all three Bernstein coefficients are nonpositive.
                auto facing = [&](double z, double speed) {
                    const double gx = edge.gradient.x + z * edge.gradientDelta.x;
                    const double gy = edge.gradient.y + z * edge.gradientDelta.y;
                    return gx * (nx * speed - ny * slip) + gy * (ny * speed + nx * slip);
                };
                if (facing(0, u) <= 0 && facing(1, u + du) <= 0 &&
                    facing(0, u + du) + facing(1, u) <= 0) continue;
            }
            auto integrate = [&](double a, double b) {
                const double half = .5 * (b - a), mid = .5 * (a + b), offset = half / std::sqrt(3.);
                for (double z : {mid - offset, mid + offset}) {
                    const double normal = u + du * z;
                    double x = nx, y = ny, arm = edge.arm - edge.length * z, speed = normal;
                    if (curved) {
                        const double gx = edge.gradient.x + z * edge.gradientDelta.x;
                        const double gy = edge.gradient.y + z * edge.gradientDelta.y;
                        const double inv = 1 / std::sqrt(gx * gx + gy * gy);
                        x = gx * inv;
                        y = gy * inv;
                        const double cosine = nx * x + ny * y, sine = nx * y - ny * x;
                        arm = arm * cosine + edge.radius * sine;
                        speed = normal * cosine + slip * sine;
                    }
                    if (speed <= 0) continue;
                    const double weight = edge.length * half * speed * entry.def.dragCoefficient * multiplier(normal, slip);
                    fx -= weight * speed * x;
                    fy -= weight * speed * y;
                    torque -= weight * speed * arm;
                    rate += weight * (im + ii * arm * arm);
                }
            };
            auto exposed = [&](double lo, double hi) {
                // Split at speed knots on each monotone branch of |U(z)|.
                // Curved normals can be windward even where chord speed is negative.
                if (varying && du != 0) {
                    const auto& points = entry.speedCurve;
                    auto branch = [&](double sign) {
                        for (size_t i = 0; i < points.size(); ++i) {
                            const auto& point = points[sign * du > 0 ? i : points.size() - 1 - i];
                            const double speed = point.speed * (entry.mach ? sound : 1.);
                            if (speed <= std::abs(slip)) continue;
                            const double z = (sign * std::sqrt(speed * speed - slip * slip) - u) / du;
                            if (z > lo && z < hi) {
                                integrate(lo, z);
                                lo = z;
                            }
                        }
                    };
                    if (curved) {
                        branch(du > 0 ? -1 : 1);
                        branch(du > 0 ? 1 : -1);
                    } else branch(1);
                }
                integrate(lo, hi);
            };
            MediumClip clip{};
            if (water) {
                const double x = c * nx - s * ny, y = s * nx + c * ny;
                clip = mediumClip(*water, wet, body.getX() + x * edge.radius + y * edge.arm,
                                  body.getY() + y * edge.radius - x * edge.arm, x, y, edge.length);
            }
            const auto* boundary = water ? &clip : nullptr;
            if (curved) visibleIntervals<true>(edge, u, du, slip, *entry.exposure, boundary, exposed);
            else visibleIntervals<false>(edge, u, du, slip, *entry.exposure, boundary, exposed);
        }
    }
    // Geometric exposure modifies normal pressure only. Retain the ordinary
    // local shear samples and include them in the same passive step bound.
    if (!water && entry.def.shearCoefficient > 0) {
        for (const auto& p : entry.surfaces) {
            const double arm = p.offset.x * p.nx + p.offset.y * p.ny;
            const double slip = vy * p.nx - vx * p.ny + spin * arm;
            const double u = vx * p.nx + vy * p.ny + spin * p.lever;
            const double weight = p.area * std::abs(slip) * entry.def.shearCoefficient * multiplier(u, slip);
            fx += weight * slip * p.ny;
            fy -= weight * slip * p.nx;
            torque -= weight * slip * arm;
            rate += weight * (im + ii * arm * arm);
        }
    }
    sum.x += air.density * (c * fx - s * fy);
    sum.y += air.density * (s * fx + c * fy);
    sum.moment += air.density * torque;
    sum.rate += air.density * rate;
}

Vec2 shieldedLoad(const Body& body, AeroBody& entry, const AirSample& medium, const AirGrid* grid,
                  const WaterFlow* boundary, bool submerged, double sound, double dt, double& torque) {
    PressureSum sum;
    if (grid) gridPressure(body, entry, *grid, sound, boundary, sum);
    else exposedPressure(body, entry, medium, sound, boundary, submerged, sum);
    const double spin = body.getAngularVelocity(), im = body.getInverseMass(), ii = body.getInverseInertia();
    if (boundary) {
        exposedPressure(body, entry, {boundary->velocity, float(boundary->density)}, sound, boundary, true, sum);
        if (entry.def.shearCoefficient > 0) {
            const double angle = body.getRotation();
            splitSurfaces(body, entry, *boundary, medium, grid, std::cos(angle), std::sin(angle),
                [&](const CachedDragSurface& p, double nx, double ny, double vx, double vy, double density, bool dry = true) {
                    const double arm = p.offset.x * p.nx + p.offset.y * p.ny;
                    const double slip = vy * nx - vx * ny + spin * arm;
                    if (dry && !entry.speedCurve.empty())
                        density *= scalesAt(entry, std::hypot(slip, vx * nx + vy * ny + spin * p.lever), sound).drag;
                    const double weight = density * p.area * std::abs(slip) * entry.def.shearCoefficient;
                    sum.x += weight * slip * ny;
                    sum.y -= weight * slip * nx;
                    sum.moment -= weight * slip * arm;
                    sum.rate += weight * (im + ii * arm * arm);
                });
        }
    }
    torque = sum.moment;
    return finishPressure(sum.x, sum.y, torque, sum.rate, .5 * entry.def.depth, im, ii, spin, dt);
}

// Keep the common uniform pressure loop independent of grid sampling and
// clipping. Accumulate the moment locally so all four sums stay in registers.
Vec2 uniformPressure(const Body& body, const AeroBody& entry, const AirSample& air,
                     double multiplier, double dt, double& torque) {
    const double shared = .5 * air.density * entry.def.dragCoefficient * multiplier *
                          (entry.automatic ? entry.def.depth : 1.);
    if (shared == 0) return {};
    const double angle = body.getRotation(), c = std::cos(angle), s = std::sin(angle);
    const double wx = double(body.getVelocityX()) - air.velocity.x;
    const double wy = double(body.getVelocityY()) - air.velocity.y;
    const double vx = c * wx + s * wy, vy = -s * wx + c * wy;
    const double spin = body.getAngularVelocity(), im = body.getInverseMass(), ii = body.getInverseInertia();
    const bool oneSided = entry.automatic;
    double fx = 0, fy = 0, moment = 0, rate = 0;
    for (const auto& p : entry.surfaces) {
        const double u = vx * p.nx + vy * p.ny + spin * p.lever;
        if (oneSided && u <= 0) continue;
        const double b = p.area * std::abs(u), force = -b * u;
        fx += force * p.nx;
        fy += force * p.ny;
        moment += force * p.lever;
        rate += b * (im + ii * p.lever * p.lever);
    }
    torque = moment;
    return finishPressure(c * fx - s * fy, s * fx + c * fy, torque, rate, shared, im, ii, spin, dt);
}

// For unit normal n, the point's normal velocity is v.n + omega*(r cross n).
// A single panel's analytic quadratic-drag denominator is 1 + dt*b*K,
// b = rho*Cd*A*|u|/2 and K is inverse effective mass. Summing b*K bounds
// the largest eigenvalue of the combined mass-weighted damping matrix by its
// trace. The shared denominator keeps simultaneous panels passive in still air.
template<bool Shear, bool Variable>
Vec2 surfaceLoad(const Body& body, const AeroBody& entry, const AirSample& air, const AirGrid* grid,
                 const WaterFlow* water, double sound, double uniformScale, float dt, double& torque) {
    const double cd = entry.def.dragCoefficient, cf = entry.def.shearCoefficient;
    const double common = Shear ? std::max(cd, cf) : cd;
    if (common == 0 || uniformScale == 0) return {};
    const double pressureWeight = Shear ? cd / common : 1.;
    const double shearWeight = Shear ? cf / common : 0.;
    const double angle = body.getRotation(), c = std::cos(angle), s = std::sin(angle);
    const double im = body.getInverseMass(), ii = body.getInverseInertia();
    const auto v = body.getVelocity();
    const double spin = body.getAngularVelocity();
    double fx = 0, fy = 0, rate = 0;
    // Factor shared depth and uniform density out of every panel product.
    const double areaScale = entry.automatic ? entry.def.depth : 1.;
    const double shared = .5 * areaScale * (water || grid ? 1. : air.density) * common * uniformScale;
    if (shared == 0) return {};
    auto accumulate = [&](const CachedDragSurface& panel, double nx, double ny,
                          double vx, double vy, double density, bool dry = true) {
        const double u = vx * nx + vy * ny + spin * panel.lever;
        if (!Shear && entry.automatic && u <= 0) return;
        // t = (-ny,nx). Its moment arm r cross t equals r dot n in body
        // coordinates, even when the flow and tangent are in world space.
        // Constant pressure without shear needs neither tangent quantity.
        const double lever = panel.offset.x * panel.nx + panel.offset.y * panel.ny;
        const double slip = vy * nx - vx * ny + spin * lever;
        if (Variable && dry)
            density *= scalesAt(entry, std::sqrt(u * u + slip * slip), sound).drag;
        if constexpr (Shear) {
            const double b = density * panel.area * shearWeight * std::abs(slip);
            fx += b * slip * ny;
            fy -= b * slip * nx;
            torque -= b * slip * lever;
            rate += b * (im + ii * lever * lever);
            if (entry.automatic && u <= 0) return;
        }
        const double b = density * panel.area * std::abs(u) * pressureWeight;
        const double force = -b * u;
        fx += force * nx;
        fy += force * ny;
        torque += force * panel.lever;
        rate += b * (im + ii * panel.lever * panel.lever);
    };

    if (water) {
        splitSurfaces(body, entry, *water, air, grid, c, s, accumulate);
    } else if (grid) {
        const auto origin = body.getPosition();
        for (const auto& panel : entry.surfaces) {
            const double x = origin.x + c * panel.offset.x - s * panel.offset.y;
            const double y = origin.y + s * panel.offset.x + c * panel.offset.y;
            const AirSample sample = grid->sample({float(x), float(y)});
            const double nx = c * panel.nx - s * panel.ny;
            const double ny = s * panel.nx + c * panel.ny;
            accumulate(panel, nx, ny, double(v.x) - sample.velocity.x,
                       double(v.y) - sample.velocity.y, sample.density);
        }
    } else {
        // All panels share the translational flow. Rotate it once into body space.
        const double wx = double(v.x) - air.velocity.x, wy = double(v.y) - air.velocity.y;
        const double vx = c * wx + s * wy, vy = -s * wx + c * wy;
        // Keep the uniform-air loop in registers. The same accumulator is also
        // called from water clipping, where inlining every call bloats the module.
        for (const auto& panel : entry.surfaces) {
#ifdef __clang__
            [[clang::always_inline]]
#endif
            accumulate(panel, panel.nx, panel.ny, vx, vy, 1.);
        }

        // Torque and rate are scalars. Only the summed force needs a world transform.
        const double localX = fx, localY = fy;
        fx = c * localX - s * localY;
        fy = s * localX + c * localY;
    }
    return finishPressure(fx, fy, torque, rate, shared, im, ii, spin, dt);
}
}

void World::applyAerodynamics(float dt) {
    if (dt <= 0) return;
    const double g = waterDrag ? std::hypot(double(gravity.x), double(gravity.y)) : 0;
    const WaterFlow water{waterPoint, waterVelocity, g ? gravity.x / g : 0, g ? gravity.y / g : 0, waterDensity};
    for (auto& [body, entry] : aeroBodies) {
        Vec2 load;
        double torque = 0;
        const bool split = entry.automatic && g > 0;
        if (entry.automatic && (entry.geometryDirty || (split && !entry.collectSpans))) {
            entry.collectSpans = split;
            rebuildDragOutline(*body, entry);
            if (split) {
                // Conservative rotation-independent reach. Reuse the regular
                // single-medium loop away from the waterline.
                auto bound = [](AeroVertex p) { return std::abs(p.x) + std::abs(p.y); };
                entry.waterRadius = 0;
                for (const auto& span : entry.spans)
                    entry.waterRadius =
                        std::max(entry.waterRadius, bound(span.center) + bound(span.radial) + bound(span.tangent));
            }
        }
        if (!entry.wings.empty()) {
            load = wingLoad(*body, entry, soundSpeed, air, airGrid.get(), dt, torque);
        } else if (entry.automatic ? !entry.useSilhouette : !entry.surfaces.empty()) {
            double depth = 0;
            if (split)
                depth = (double(body->getX()) - waterPoint.x) * water.gx +
                        (double(body->getY()) - waterPoint.y) * water.gy;
            const bool submerged = split && depth > entry.waterRadius;
            const bool crossing = split && std::abs(depth) <= entry.waterRadius;
            const auto& medium = submerged ? AirSample{waterVelocity, waterDensity} : air;
            const auto* grid = submerged ? nullptr : airGrid.get();
            const auto* boundary = crossing ? &water : nullptr;
            // Dispatch outside the panel loop so constant coefficients keep their fast path.
            auto evaluate = [&, target = body, &model = entry](auto variable, double uniformScale = 1) {
                constexpr bool varying = decltype(variable)::value;
                if (!varying && !grid && !boundary && model.def.shearCoefficient == 0)
                    return uniformPressure(*target, model, medium, uniformScale, dt, torque);
                return model.def.shearCoefficient > 0
                    ? surfaceLoad<true, varying>(*target, model, medium, grid, boundary, soundSpeed, uniformScale, dt, torque)
                    : surfaceLoad<false, varying>(*target, model, medium, grid, boundary, soundSpeed, uniformScale, dt, torque);
            };
            if (entry.exposure) {
                load = shieldedLoad(*body, entry, medium, grid, boundary, submerged, soundSpeed, dt, torque);
            } else if (submerged || entry.speedCurve.empty()) {
                load = evaluate(std::false_type{});
            } else if (!grid && !boundary && body->getAngularVelocity() == 0) {
                // All points translate through the same air. Look up the multiplier once.
                const double x = double(body->getVelocityX()) - medium.velocity.x;
                const double y = double(body->getVelocityY()) - medium.velocity.y;
                load = evaluate(std::false_type{}, scalesAt(entry, std::sqrt(x * x + y * y), soundSpeed).drag);
            } else {
                load = evaluate(std::true_type{});
            }
        } else {
            const AirSample local = airGrid ? airGrid->sample(body->getPosition()) : air;
            const double ux = double(body->getVelocityX()) - local.velocity.x;
            const double uy = double(body->getVelocityY()) - local.velocity.y;
            const double speed = std::sqrt(ux * ux + uy * uy);
            const float im = body->getInverseMass();
            if (speed > 0 && im > 0 && local.density > 0 && entry.def.dragCoefficient > 0) {
                const double width = cachedWidth(*body, entry, {float(-uy / speed), float(ux / speed)});
                const double scale = entry.speedCurve.empty() ? 1 : scalesAt(entry, speed, soundSpeed).drag;
                const double q = .5 * local.density * scale * entry.def.dragCoefficient * entry.def.depth * width * im * speed * dt;
                const double fraction = q / (1 + q);
                load = {dragLoad(ux, fraction, im, dt), dragLoad(uy, fraction, im, dt)};
            }
        }
        if (body->isSleeping && (load.x != entry.previousLoad.x || load.y != entry.previousLoad.y || torque != entry.previousTorque)) {
            body->sleptOnWorldContact = false;
            body->forceWakeUp();
        }
        entry.previousTorque = torque;
        if (torque != 0 && !body->isSleeping)
            body->setAngularVelocityInternal(body->getAngularVelocity() + torque * dt * body->getInverseInertia());
        entry.previousLoad = load;
        liveBodyFloatData[GET_BODY_FDATA_INDEX(body->worldIndex, BODY_FDATA_NFX)] += load.x;
        liveBodyFloatData[GET_BODY_FDATA_INDEX(body->worldIndex, BODY_FDATA_NFY)] += load.y;
    }
}
