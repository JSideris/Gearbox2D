#ifndef ISLAND_INTERNAL_H
#define ISLAND_INTERNAL_H

#include <vector>
#include "solver-data.h"

struct Island;
class Body;
class DistanceJoint;
class Joint;

constexpr float kChainResidualEps = 1e-4f;
constexpr float kChainRestitutionMin = 1.0f - 1e-6f;
constexpr int kChainJointReprojectIters = 2;
constexpr float kChainJointReprojectMinDist = 1e-4f;

std::vector<Vec2> capturePrePgsVelocities(const Island& island, const std::vector<SolverData>& solverBodies,
                                          std::vector<Vec2>& prePgsAll);
bool islandHasOverlappingContact(const Island& island);
bool applyDistanceJointCdotOnly(DistanceJoint* joint, std::vector<SolverData>& solverBodies);
bool isPendulumRod(const Joint* joint);
bool bodyHasPendulumRod(Body* body);
float pendulumHeightAboveRest(Body* body);
void snapPendulumVelocityToTangent(Body* body, SolverData& s);

#endif
