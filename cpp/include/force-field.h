#pragma once

#include <cstdint>
#include <vector>
#include "vec2.h"

class Body;

// Box: (x,y) is the minimum and (endX,endY) the maximum.
// Circle: (x,y) is the center and endX is the radius.
struct ForceFieldDef {
    bool circle;
    float x, y, endX, endY, fx, fy;
    bool filtered = false;
    uint32_t mask = 0;
    bool affects(const Body& body, Vec2 position) const;
};

struct ForceFieldState {
    struct Entry { unsigned id; ForceFieldDef def; };
    std::vector<Entry> fields;
    // Dense body indices, kept in sync with the world's swap-removal.
    std::vector<Vec2> previousLoads;
    void sample(Body& body);
};
