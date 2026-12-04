#pragma once

#include "constants.h"
#include "vec2.h"
#include <vector>

struct Submersion {
    double area = 0, volume = 0;
    Vec2 center;
};

struct DisplacementHull {
    ObjectShape shape = ObjectShape::POINT;
    // Half dimensions for an ellipse/box, radius and half straight length for a capsule.
    double a = 0, b = 0, bound = 0, area = 0;
    double centerX = 0, centerY = 0;
    std::vector<Vec2> vertices;
    bool polygon(std::vector<Vec2> points);
    void primitive(ObjectShape type, double width, double height);
    // In fixture coordinates the wet side is n dot p >= offset, n is unit length.
    Submersion clip(double nx, double ny, double offset) const;
};

class Fixture;
struct BuoyantBody {
    Fixture* fixture = nullptr;
    DisplacementHull hull;
    bool explicitHull = false;
    float depth = 1;
    Submersion sample;
    Vec2 previousForce;
    float previousTorque = 0;
};
