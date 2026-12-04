// Conservative distance-joint controls. Report physical energy in double from
// float body state. The shift in gravitational potential is fixed at release.
#include "world.h"
#include "body.h"
#include "joint.h"
#include <algorithm>
#include <cmath>
#include <cstdlib>
#include <charconv>
#include <climits>
#include <string_view>
#include <iomanip>
#include <iostream>
#include <vector>

namespace {
struct Scene {
    const char *name;
    int links;
    bool fixed;
    float gravity, angle, length, offset, speed, spin, massRatio;
};

void addBody(World &world, int id, Vec2 p, bool fixed, float mass, float spin) {
    emscripten_val opts;
    opts["x"] = p.x;
    opts["y"] = p.y;
    opts["type"] = int(fixed ? ObjectType::FIXED_OBJECT : ObjectType::DYNAMIC_OBJECT);
    opts["shape"] = int(ObjectShape::CIRCLE);
    opts["radius"] = 0.2f;
    opts["mass"] = mass;
    opts["maskBits"] = 0;
    opts["linearDamping"] = 0.f;
    opts["angularDamping"] = 0.f;
    opts["canSleep"] = false;
    world.createBody(id, opts);
    world.getBody(id)->setAngularVelocity(spin);
}

void run(const Scene &s, int hz, int seconds) {
    World world;
    world.setTimeStep(1.f / hz);
    world.setGravity(0, s.gravity);
    Vec2 n(std::sin(s.angle), std::cos(s.angle)), t(n.y, -n.x);
    Vec2 pos(0, 0);
    addBody(world, 1, pos, s.fixed, 1, 0);
    std::vector<double> reference{0};
    for (int j = 0; j < s.links; ++j) {
        Vec2 arm(s.offset, 0);
        Vec2 start = pos + n * s.length - arm;
        addBody(world, j + 2, start, false, j % 2 ? 1.f : s.massRatio, s.spin);
        world.getBody(j + 2)->setVelocity(t * (s.speed * (j + 1)));
        world.createDistanceJoint(100 + j, j + 1, j + 2, 0, 0, arm.x, arm.y, s.length);
        pos = start;
        reference.push_back((j + 1) * double(s.length));
    }
    double initial = 0, maxError = 0, maxLength = 0, sum = 0, end = 0;
    int crossings = 0;
    double first = 0, last = 0;
    double previousError = 0, firstCrossingError = 0, lastCrossingError = 0;
    float prev = world.getBody(2)->getX();
    for (int step = 0; step <= seconds * hz; step++) {
        double energy = 0;
        for (int j = 0; j <= s.links; ++j) {
            Body *b = world.getBody(j + 1);
            if (b->getInverseMass() > 0) {
                double vx = b->getVelocityX(), vy = b->getVelocityY(), w = b->getAngularVelocity();
                energy +=
                    b->getMass() * (0.5 * (vx * vx + vy * vy) + s.gravity * (reference[j] - b->getY()));
                if (b->getInverseInertia() > 0)
                    energy += 0.5 * w * w / b->getInverseInertia();
            }
            if (j > 0) {
                Vec2 d = b->getPosition() + Vec2(s.offset, 0).rotate(b->getRotation()) -
                         world.getBody(j)->getPosition();
                const double stretch = double(d.magnitude()) / s.length - 1;
                if (!std::isfinite(stretch))
                    std::abort();
                maxLength = std::max(maxLength, std::abs(stretch));
            }
        }
        if (!std::isfinite(energy) || !std::isfinite(maxLength))
            std::abort();
        if (step == 0)
            initial = energy;
        end = (energy - initial) / initial;
        maxError = std::max(maxError, std::abs(end));
        sum += end;
        float x = world.getBody(2)->getX();
        if (x <= 0 && prev > 0) {
            const double fraction = double(prev) / (prev - x);
            const double time = (step - 1 + fraction) / hz;
            lastCrossingError = previousError + fraction * (end - previousError);
            if (crossings++ == 0) {
                first = time;
                firstCrossingError = lastCrossingError;
            }
            last = time;
        }
        previousError = end;
        prev = x;
        if (step < seconds * hz)
            world.step();
    }
    std::cout << s.name << ',' << hz << ',' << seconds << ',' << end << ',' << sum / (seconds * hz + 1)
              << ',' << maxError << ',' << maxLength << ',';
    if (crossings >= 2 && s.fixed && s.links == 1 && s.offset == 0) {
        std::cout << (last - first) / (crossings - 1) << ',' << crossings - 1 << ','
                  << firstCrossingError << ',' << lastCrossingError;
    } else {
        std::cout << ",,,";
    }
    std::cout << '\n';
}
} // namespace

int main(int argc, char **argv) {
    int seconds = 60;
    if (argc > 2)
        return 2;
    if (argc == 2) {
        std::string_view input(argv[1]);
        const char *end = input.data() + input.size();
        auto parsed = std::from_chars(input.data(), end, seconds);
        if (parsed.ec != std::errc{} || parsed.ptr != end || seconds <= 0 ||
            seconds > (INT_MAX - 1) / 120)
            return 2;
    }
    const Scene scenes[] = {
        {"small", 1, true, 9.8f, 0.10f, 4, 0, 0, 0, 1},
        {"released", 1, true, 9.8f, 0.85f, 4, 0, 0, 0, 1},
        {"large", 1, true, 9.8f, 2.4f, 4, 0, 0, 0, 1},
        {"orbit", 1, true, 0, 0, 2, 0, 4, 0, 1},
        {"spin", 1, true, 0, 0, 2, 0, 0, 4, 1},
        {"moving_pair", 1, false, 0, 0, 2, 0, 4, 0, 5},
        {"eccentric", 1, true, 0, 0, 2, 0.25f, 4, 0, 1},
        {"double", 2, true, 9.8f, 0.85f, 2, 0, 0, 0, 1},
        {"heavy_chain", 5, true, 9.8f, 0.85f, 1, 0, 0, 0, 10},
        {"underresolved", 1, true, 0, 0, 0.25f, 0, 12, 0, 1},
    };
    std::cout << std::setprecision(9)
              << "scene,hz,seconds,final_relative_error,mean_signed_error,max_abs_error,max_relative_"
                 "length_error,period_s,complete_cycles,first_crossing_error,last_crossing_error\n";
    for (int hz : {30, 60, 120})
        for (auto &s : scenes)
            run(s, hz, seconds);
}
