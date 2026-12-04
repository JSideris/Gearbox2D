// Inelastic control. Positive y points down. With one centered circle the
// post-step velocity predicts the free drift before position correction.
#include "world.h"
#include "body.h"
#include <iomanip>
#include <iostream>

int main() {
    World world;
    world.setGravity(0, 10);
    for (int id : {1, 2}) {
        emscripten_val o;
        o.properties["type"] = int(id == 1 ? ObjectType::FIXED_OBJECT : ObjectType::DYNAMIC_OBJECT);
        o.properties["shape"] = int(id == 1 ? ObjectShape::BOX : ObjectShape::CIRCLE);
        o.properties["x"] = 0.f;
        o.properties["y"] = id == 1 ? 10.f : 9.06f;
        o.properties["mass"] = id == 1 ? 0.f : 1.f;
        o.properties["width"] = 20.f;
        o.properties["height"] = 1.f;
        o.properties["radius"] = .5f;
        for (auto key : {"restitution","sFriction","kFriction","linearDamping","angularDamping"})
            o.properties[key] = 0.f;
        o.properties["canSleep"] = false;
        world.createBody(id, o);
    }
    auto b = world.getBody(2);
    std::cout << "step,y,vy,kinetic_J,potential_J,total_J,lift_after_drift_m\n" << std::setprecision(12);
    for (int i=0; i<=180; ++i) {
        double start = b->getY();
        if (i) world.step();
        double y=b->getY(), v=b->getVelocityY(), k=.5*v*v, u=10*(9-y);
        std::cout << i << ',' << y << ',' << v << ',' << k << ',' << u << ',' << k+u
                  << ',' << start+v*world.getTimeStep()-y << '\n';
    }
}
