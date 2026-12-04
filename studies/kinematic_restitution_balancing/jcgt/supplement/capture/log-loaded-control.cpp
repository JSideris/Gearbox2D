#include <iostream>
#include <iomanip>
#include "world.h"
#include "body.h"
#include <algorithm>
#include <array>
#include <cmath>

namespace {
Body* frictionlessBox(World& world, int id, float y, float mass) {
    emscripten_val options;
    options.properties["type"] = int(mass ? ObjectType::DYNAMIC_OBJECT : ObjectType::FIXED_OBJECT);
    options.properties["shape"] = int(ObjectShape::BOX);
    options.properties["x"] = 0.f;
    options.properties["y"] = y;
    options.properties["width"] = mass ? 1.f : 100.f;
    options.properties["height"] = mass ? 0.6f : 1.f;
    options.properties["mass"] = mass;
    options.properties["restitution"] = 0.f;
    options.properties["sFriction"] = 0.f;
    options.properties["kFriction"] = 0.f;
    world.createBody(id, options);
    return world.getBody(id);
}
constexpr float gravity = 9.81f;

double energy(const std::array<Body*, 3>& boxes) {
    double total = 0;
    for (Body* b : boxes) {
        const double vx = b->getVelocityX(), vy = b->getVelocityY(), w = b->getAngularVelocity();
        total += b->getMass() * (gravity * (4.5 - b->getY()) + 0.5 * (vx * vx + vy * vy))
               + 0.5 * w * w / b->getInverseInertia();
    }
    return total;
}
}


int main() {
    World world;
    world.setGravity(0, gravity);
    frictionlessBox(world, 1, 5.f, 0.f);
    std::array<Body*, 3> boxes = {
        frictionlessBox(world, 4, 2.8f, 200.f),
        frictionlessBox(world, 3, 3.4f, 1.f),
        frictionlessBox(world, 2, 4.f, 1.f),
    };
    const double release = energy(boxes);
    std::cout << "step,total_J,above_release_J\n" << std::setprecision(12);
    for (int i=0;i<=60;++i) {
        if(i) world.step();
        const double e=energy(boxes);
        std::cout << i << ',' << e << ',' << e-release << '\n';
    }
}
