#ifndef SPRING_JOINT_H
#define SPRING_JOINT_H

#include "joint.h"
#include <vector>
#include "simd-math.h"

class SpringJoint : public Joint {
public:
    Vec2 localAnchorA;
    Vec2 localAnchorB;
    float length;
    float frequencyHz;
    float dampingRatio;

    SpringJoint(int id, Body* a, Body* b, Vec2 anchorA, Vec2 anchorB, float length, float frequencyHz, float dampingRatio);

    JointType getType() const override { return JointType::SPRING; }
    void preSolve(float dt) override;
    static void preSolveSIMD(SpringJoint** joints, float dt);
    void solve() override;
    void solveFast() override;
    struct BatchCoefficients {
        V128 mass, bias, gamma, normalX, normalY, rAx, rAy, rBx, rBy;
        bool supportedWake;
        bool centered;
    };
    static BatchCoefficients packCoefficients(SpringJoint** joints);
    static void solveFastSIMD(SpringJoint** joints, const BatchCoefficients& coefficients);
    static void solveFastSIMD(SpringJoint** joints);
    void solvePosition() override;

    Vec2 getReactionForce(float inv_dt) const override;
    float getReactionTorque(float inv_dt) const override;

    void setLength(float l) override;
    float getLength() const override;

    void setFrequencyHz(float f) override;
    float getFrequencyHz() const override;

    void setDampingRatio(float d) override;
    float getDampingRatio() const override;

    void setLocalAnchorA(Vec2 a) override;
    Vec2 getLocalAnchorA() const override;

    void setLocalAnchorB(Vec2 b) override;
    Vec2 getLocalAnchorB() const override;

    void clearAccumulatedImpulse() override { impulse = 0.0f; }

private:
    friend class World;
    static bool trySolveAlternatingColors(const std::vector<std::vector<Joint*>>& colors, int iterations);
    template<bool Centered>
    static void solveFour(SpringJoint** joints, const BatchCoefficients& coefficients);
    float impulse;
    Vec2 normal;
    Vec2 rA, rB;
    float mass;
    float bias;
    float gamma;
    float _dt;
    Vec2 lastNormal;
    bool hasLastNormal = false;
};

#endif

