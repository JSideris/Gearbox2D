#include <gtest/gtest.h>
#include "world.h"
#include "body.h"
#include "gear-joint.h"
#include "spring-joint.h"
#include "hinge-joint.h"
#include "distance-joint.h"
#include "solver-data.h"
#include <cmath>

namespace {

constexpr float kDt = 1.0f / 60.0f;
constexpr float kTol = 1e-4f;

emscripten_val makeBoxOptions(float x, float y, float mass, ObjectType type) {
	emscripten_val options;
	options.properties["x"] = x;
	options.properties["y"] = y;
	options.properties["mass"] = mass;
	options.properties["type"] = static_cast<int>(type);
	options.properties["shape"] = static_cast<int>(ObjectShape::BOX);
	options.properties["width"] = 1.0f;
	options.properties["height"] = 1.0f;
	return options;
}

emscripten_val makeCircleOptions(float x, float y, float mass, ObjectType type) {
	emscripten_val options;
	options.properties["x"] = x;
	options.properties["y"] = y;
	options.properties["mass"] = mass;
	options.properties["type"] = static_cast<int>(type);
	options.properties["shape"] = static_cast<int>(ObjectShape::CIRCLE);
	options.properties["radius"] = 0.5f;
	return options;
}

struct GearSolveSnapshot {
	SolverData sA;
	SolverData sB;
	SolverData sC;
	SolverData sD;
};

void wireGearContext(GearJoint* gear, SolverData& sA, SolverData& sB, SolverData& sC, SolverData& sD) {
	gear->context.a = &sA;
	gear->context.b = &sB;
	gear->context.c = &sC;
	gear->context.d = &sD;
}

GearJoint* createGearAssembly(
	World& world,
	int baseId,
	bool fixedEngineWheel,
	bool fixedDrivenWheel,
	float ratio,
	float wA, float wB, float wC, float wD) {
	const int staticId = baseId;
	const int engineId = baseId + 1;
	const int drivenId = baseId + 2;
	const int hinge1Id = baseId + 10;
	const int hinge2Id = baseId + 11;
	const int gearId = baseId + 20;

	world.createBody(staticId, makeBoxOptions(0.0f, 0.0f, 0.0f, ObjectType::FIXED_OBJECT));
	world.createBody(
		engineId,
		makeBoxOptions(1.0f, 0.0f, fixedEngineWheel ? 0.0f : 1.0f,
			fixedEngineWheel ? ObjectType::FIXED_OBJECT : ObjectType::DYNAMIC_OBJECT));
	world.createBody(
		drivenId,
		makeBoxOptions(-1.0f, 0.0f, fixedDrivenWheel ? 0.0f : 1.0f,
			fixedDrivenWheel ? ObjectType::FIXED_OBJECT : ObjectType::DYNAMIC_OBJECT));

	world.createHingeJoint(hinge1Id, staticId, engineId, 0.0f, 0.0f, 0.0f, 0.0f);
	world.createHingeJoint(hinge2Id, staticId, drivenId, 0.0f, 0.0f, 0.0f, 0.0f);
	world.createGearJoint(gearId, hinge1Id, hinge2Id, ratio);

	GearJoint* gear = static_cast<GearJoint*>(world.getJoint(gearId));
	gear->preSolve(kDt);

	gear->joint1->bodyA->setAngularVelocity(wA);
	gear->joint1->bodyB->setAngularVelocity(wB);
	gear->joint2->bodyA->setAngularVelocity(wC);
	gear->joint2->bodyB->setAngularVelocity(wD);

	return gear;
}

GearSolveSnapshot captureGearState(GearJoint* gear) {
	GearSolveSnapshot snap;
	snap.sA = gear->joint1->bodyA->getSolverData();
	snap.sB = gear->joint1->bodyB->getSolverData();
	snap.sC = gear->joint2->bodyA->getSolverData();
	snap.sD = gear->joint2->bodyB->getSolverData();
	return snap;
}

GearSolveSnapshot runGearScalar(GearJoint* gear, const GearSolveSnapshot& initial) {
	wireGearContext(gear,
		const_cast<SolverData&>(initial.sA),
		const_cast<SolverData&>(initial.sB),
		const_cast<SolverData&>(initial.sC),
		const_cast<SolverData&>(initial.sD));
	gear->solveFast();
	GearSolveSnapshot out;
	out.sA = *static_cast<SolverData*>(gear->context.a);
	out.sB = *static_cast<SolverData*>(gear->context.b);
	out.sC = *static_cast<SolverData*>(gear->context.c);
	out.sD = *static_cast<SolverData*>(gear->context.d);
	return out;
}

struct SpringBodySnapshot {
	float vAx;
	float vAy;
	float wA;
	float vBx;
	float vBy;
	float wB;
};

struct SpringSolveSnapshot {
	SolverData sA;
	SolverData sB;
};

SpringJoint* createSpringPair(
	World& world,
	int baseId,
	float frequencyHz,
	float anchorBx,
	float armSpin) {
	const int fixedId = baseId;
	const int dynamicId = baseId + 1;
	const int springId = baseId + 10;

	world.createBody(fixedId, makeBoxOptions(0.0f, 0.0f, 0.0f, ObjectType::FIXED_OBJECT));
	world.createBody(dynamicId, makeCircleOptions(2.0f, 0.0f, 1.0f, ObjectType::DYNAMIC_OBJECT));
	world.getBody(dynamicId)->setAngularVelocity(armSpin);

	world.createSpringJoint(
		springId, fixedId, dynamicId,
		0.0f, 0.0f, anchorBx, 0.0f,
		2.0f, frequencyHz, 0.8f);

	return static_cast<SpringJoint*>(world.getJoint(springId));
}

SpringBodySnapshot captureSpringBodies(SpringJoint* spring) {
	SpringBodySnapshot snap;
	Body* bodyA = spring->bodyA;
	Body* bodyB = spring->bodyB;
	snap.vAx = bodyA->getVelocity().x;
	snap.vAy = bodyA->getVelocity().y;
	snap.wA = bodyA->getAngularVelocity();
	snap.vBx = bodyB->getVelocity().x;
	snap.vBy = bodyB->getVelocity().y;
	snap.wB = bodyB->getAngularVelocity();
	return snap;
}

SpringSolveSnapshot captureSpringSolveState(SpringJoint* spring) {
	SpringSolveSnapshot snap;
	snap.sA = spring->bodyA->getSolverData();
	snap.sB = spring->bodyB->getSolverData();
	return snap;
}

SpringSolveSnapshot runSpringScalar(SpringJoint* spring, const SpringSolveSnapshot& initial) {
	spring->context.a = const_cast<SolverData*>(&initial.sA);
	spring->context.b = const_cast<SolverData*>(&initial.sB);
	spring->solveFast();
	SpringSolveSnapshot out;
	out.sA = *static_cast<SolverData*>(spring->context.a);
	out.sB = *static_cast<SolverData*>(spring->context.b);
	return out;
}

void expectSpringBodiesNear(const SpringBodySnapshot& a, const SpringBodySnapshot& b, int lane) {
	EXPECT_NEAR(a.vAx, b.vAx, kTol) << "lane " << lane;
	EXPECT_NEAR(a.vAy, b.vAy, kTol) << "lane " << lane;
	EXPECT_NEAR(a.wA, b.wA, kTol) << "lane " << lane;
	EXPECT_NEAR(a.vBx, b.vBx, kTol) << "lane " << lane;
	EXPECT_NEAR(a.vBy, b.vBy, kTol) << "lane " << lane;
	EXPECT_NEAR(a.wB, b.wB, kTol) << "lane " << lane;
}

SpringJoint* createDynamicSpringPair(
	World& world,
	int baseId,
	float frequencyHz,
	float anchorBx,
	float dynamicBy) {
	const int dynamicAId = baseId;
	const int dynamicBId = baseId + 1;
	const int springId = baseId + 10;

	world.createBody(dynamicAId, makeCircleOptions(0.0f, 0.0f, 1.0f, ObjectType::DYNAMIC_OBJECT));
	world.createBody(dynamicBId, makeCircleOptions(2.0f, dynamicBy, 1.0f, ObjectType::DYNAMIC_OBJECT));

	world.createSpringJoint(
		springId, dynamicAId, dynamicBId,
		0.0f, 0.0f, anchorBx, 0.0f,
		2.0f, frequencyHz, 0.8f);

	return static_cast<SpringJoint*>(world.getJoint(springId));
}

SpringJoint* createFixedDynamicSpringPair(
	World& world,
	int baseId,
	float frequencyHz,
	float dynamicX,
	float anchorBx) {
	const int fixedId = baseId;
	const int dynamicId = baseId + 1;
	const int springId = baseId + 10;

	world.createBody(fixedId, makeBoxOptions(0.0f, 0.0f, 0.0f, ObjectType::FIXED_OBJECT));
	world.createBody(dynamicId, makeCircleOptions(dynamicX, 0.0f, 1.0f, ObjectType::DYNAMIC_OBJECT));

	world.createSpringJoint(
		springId, fixedId, dynamicId,
		0.0f, 0.0f, anchorBx, 0.0f,
		2.0f, frequencyHz, 0.8f);

	return static_cast<SpringJoint*>(world.getJoint(springId));
}

void configureSpringWakeWorld(World& world) {
	world.setTimeStep(kDt);
	world.setGravity(0.0f, 9.81f);
}

void stampSupportedWake(Body* a, Body* b) {
	a->sleptOnSupport = true;
	b->sleptOnSupport = true;
	a->timeSinceWake = 0.0f;
	b->timeSinceWake = 0.0f;
}

struct HingeSolveSnapshot {
	SolverData sA;
	SolverData sB;
};

HingeJoint* createHingePair(World& world, int baseId, float wA, float wB) {
	const int fixedId = baseId;
	const int dynamicId = baseId + 1;
	const int hingeId = baseId + 10;

	world.createBody(fixedId, makeBoxOptions(0.0f, 0.0f, 0.0f, ObjectType::FIXED_OBJECT));
	world.createBody(dynamicId, makeBoxOptions(1.0f, 0.0f, 1.0f, ObjectType::DYNAMIC_OBJECT));
	world.createHingeJoint(hingeId, fixedId, dynamicId, 0.0f, 0.0f, 0.0f, 0.0f);

	HingeJoint* hinge = static_cast<HingeJoint*>(world.getJoint(hingeId));
	hinge->preSolve(kDt);
	hinge->bodyA->setAngularVelocity(wA);
	hinge->bodyB->setAngularVelocity(wB);
	return hinge;
}

HingeSolveSnapshot runHingeScalar(HingeJoint* hinge, const HingeSolveSnapshot& initial) {
	hinge->context.a = const_cast<SolverData*>(&initial.sA);
	hinge->context.b = const_cast<SolverData*>(&initial.sB);
	hinge->solveFast();
	HingeSolveSnapshot out;
	out.sA = *static_cast<SolverData*>(hinge->context.a);
	out.sB = *static_cast<SolverData*>(hinge->context.b);
	return out;
}

} // namespace

TEST(JointSimdParity, GearSolveFastMatchesScalar) {
	const float ratios[4] = { -1.0f, 2.0f, 2.0f, 0.0f };
	const bool fixedEngine[4] = { false, true, false, false };
	const bool fixedDriven[4] = { false, false, true, false };
	const float wInit[4][4] = {
		{ 0.2f, 1.5f, -0.3f, 3.0f },
		{ -1.0f, 0.0f, 0.4f, 2.5f },
		{ 0.5f, 2.0f, -0.2f, 0.0f },
		{ 1.0f, -0.5f, 0.25f, -1.5f },
	};

	GearSolveSnapshot initial[4];
	GearSolveSnapshot scalarOut[4];
	World scalarWorlds[4];
	GearJoint* scalarGears[4];

	for (int i = 0; i < 4; ++i) {
		scalarGears[i] = createGearAssembly(
			scalarWorlds[i], 100, fixedEngine[i], fixedDriven[i], ratios[i],
			wInit[i][0], wInit[i][1], wInit[i][2], wInit[i][3]);
		initial[i] = captureGearState(scalarGears[i]);
		const GearSolveSnapshot input = initial[i];
		scalarOut[i] = runGearScalar(scalarGears[i], input);
	}

	World simdWorld;
	GearJoint* simdGears[4];
	for (int i = 0; i < 4; ++i) {
		simdGears[i] = createGearAssembly(
			simdWorld, 200 + i * 30, fixedEngine[i], fixedDriven[i], ratios[i],
			wInit[i][0], wInit[i][1], wInit[i][2], wInit[i][3]);
		wireGearContext(simdGears[i],
			const_cast<SolverData&>(initial[i].sA),
			const_cast<SolverData&>(initial[i].sB),
			const_cast<SolverData&>(initial[i].sC),
			const_cast<SolverData&>(initial[i].sD));
	}
	GearJoint::solveFastSIMD(simdGears);

	for (int i = 0; i < 4; ++i) {
		EXPECT_NEAR(static_cast<SolverData*>(simdGears[i]->context.a)->w, scalarOut[i].sA.w, kTol) << "lane " << i;
		EXPECT_NEAR(static_cast<SolverData*>(simdGears[i]->context.b)->w, scalarOut[i].sB.w, kTol) << "lane " << i;
		EXPECT_NEAR(static_cast<SolverData*>(simdGears[i]->context.c)->w, scalarOut[i].sC.w, kTol) << "lane " << i;
		EXPECT_NEAR(static_cast<SolverData*>(simdGears[i]->context.d)->w, scalarOut[i].sD.w, kTol) << "lane " << i;
	}
}

TEST(JointSimdParity, SpringPreSolveMatchesScalar) {
	const float frequencies[4] = { 25.0f, 25.0f, 25.0f, 0.0f };
	const float armSpins[4] = { 0.0f, 50.0f, 250.0f, 0.0f };
	const float anchorBx[4] = { 0.0f, 0.2f, -0.3f, 0.1f };

	World scalarWorld;
	SpringJoint* scalarSprings[4];
	for (int i = 0; i < 4; ++i) {
		scalarSprings[i] = createSpringPair(scalarWorld, 200 + i * 20, frequencies[i], anchorBx[i], armSpins[i]);
	}

	SpringBodySnapshot scalarOut[4];
	for (int i = 0; i < 4; ++i) {
		scalarSprings[i]->preSolve(kDt);
		scalarOut[i] = captureSpringBodies(scalarSprings[i]);
	}

	World simdWorld;
	SpringJoint* simdSprings[4];
	for (int i = 0; i < 4; ++i) {
		simdSprings[i] = createSpringPair(simdWorld, 300 + i * 20, frequencies[i], anchorBx[i], armSpins[i]);
	}
	SpringJoint::preSolveSIMD(simdSprings, kDt);

	for (int i = 0; i < 4; ++i) {
		expectSpringBodiesNear(captureSpringBodies(simdSprings[i]), scalarOut[i], i);
	}
}

TEST(JointSimdParity, SpringSolveFastMatchesScalar) {
	const float frequencies[4] = { 25.0f, 25.0f, 0.0f, 25.0f };
	const float armSpins[4] = { 10.0f, 120.0f, 0.0f, 80.0f };

	SpringSolveSnapshot initial[4];
	SpringSolveSnapshot scalarOut[4];
	World scalarWorlds[4];
	SpringJoint* scalarSprings[4];

	for (int i = 0; i < 4; ++i) {
		scalarSprings[i] = createSpringPair(scalarWorlds[i], 400 + i * 20, frequencies[i], 0.0f, armSpins[i]);
		scalarSprings[i]->preSolve(kDt);
		initial[i] = captureSpringSolveState(scalarSprings[i]);
		initial[i].sA.v.x += 0.3f * static_cast<float>(i);
		initial[i].sB.v.y -= 0.2f * static_cast<float>(i);
		initial[i].sA.w += 0.1f;
		initial[i].sB.w = armSpins[i];
		const SpringSolveSnapshot input = initial[i];
		scalarOut[i] = runSpringScalar(scalarSprings[i], input);
	}

	World simdWorld;
	SpringJoint* simdSprings[4];
	for (int i = 0; i < 4; ++i) {
		simdSprings[i] = createSpringPair(simdWorld, 500 + i * 20, frequencies[i], 0.0f, armSpins[i]);
		simdSprings[i]->preSolve(kDt);
		simdSprings[i]->context.a = const_cast<SolverData*>(&initial[i].sA);
		simdSprings[i]->context.b = const_cast<SolverData*>(&initial[i].sB);
	}
	SpringJoint::solveFastSIMD(simdSprings);

	for (int i = 0; i < 4; ++i) {
		EXPECT_NEAR(static_cast<SolverData*>(simdSprings[i]->context.a)->v.x, scalarOut[i].sA.v.x, kTol) << "lane " << i;
		EXPECT_NEAR(static_cast<SolverData*>(simdSprings[i]->context.a)->v.y, scalarOut[i].sA.v.y, kTol) << "lane " << i;
		EXPECT_NEAR(static_cast<SolverData*>(simdSprings[i]->context.a)->w, scalarOut[i].sA.w, kTol) << "lane " << i;
		EXPECT_NEAR(static_cast<SolverData*>(simdSprings[i]->context.b)->v.x, scalarOut[i].sB.v.x, kTol) << "lane " << i;
		EXPECT_NEAR(static_cast<SolverData*>(simdSprings[i]->context.b)->v.y, scalarOut[i].sB.v.y, kTol) << "lane " << i;
		EXPECT_NEAR(static_cast<SolverData*>(simdSprings[i]->context.b)->w, scalarOut[i].sB.w, kTol) << "lane " << i;
	}
}

TEST(JointSimdParity, SpringPreSolveSupportedWakeMatchesScalar) {
	World scalarWorld;
	configureSpringWakeWorld(scalarWorld);
	SpringJoint* scalarSprings[4];
	SpringBodySnapshot before[4];

	// Lane 0: both dynamic, supported wake, skip warm-start apply.
	scalarSprings[0] = createDynamicSpringPair(scalarWorld, 600, 25.0f, 0.0f, 0.0f);
	stampSupportedWake(scalarSprings[0]->bodyA, scalarSprings[0]->bodyB);
	before[0] = captureSpringBodies(scalarSprings[0]);

	// Lane 1: fixed + dynamic, stretch below slop, supported wake.
	scalarSprings[1] = createFixedDynamicSpringPair(scalarWorld, 620, 25.0f, 2.005f, 0.0f);
	stampSupportedWake(scalarSprings[1]->bodyA, scalarSprings[1]->bodyB);
	before[1] = captureSpringBodies(scalarSprings[1]);

	// Lane 2: fixed + dynamic, stretch above slop, supported wake (mouse-like pull).
	scalarSprings[2] = createFixedDynamicSpringPair(scalarWorld, 640, 25.0f, 2.08f, 0.0f);
	stampSupportedWake(scalarSprings[2]->bodyA, scalarSprings[2]->bodyB);
	before[2] = captureSpringBodies(scalarSprings[2]);

	// Lane 3: both dynamic, wake window expired.
	scalarSprings[3] = createDynamicSpringPair(scalarWorld, 660, 25.0f, 0.0f, 0.0f);
	stampSupportedWake(scalarSprings[3]->bodyA, scalarSprings[3]->bodyB);
	scalarSprings[3]->bodyA->timeSinceWake = 25.0f * kDt;
	scalarSprings[3]->bodyB->timeSinceWake = 25.0f * kDt;
	before[3] = captureSpringBodies(scalarSprings[3]);

	SpringBodySnapshot scalarOut[4];
	for (int i = 0; i < 4; ++i) {
		scalarSprings[i]->preSolve(kDt);
		scalarOut[i] = captureSpringBodies(scalarSprings[i]);
		for (int j = 0; j < 2; ++j) {
			if (i == 0 || i == 1) {
				EXPECT_NEAR(scalarOut[i].vAx, before[i].vAx, kTol);
				EXPECT_NEAR(scalarOut[i].vAy, before[i].vAy, kTol);
				EXPECT_NEAR(scalarOut[i].vBx, before[i].vBx, kTol);
				EXPECT_NEAR(scalarOut[i].vBy, before[i].vBy, kTol);
			}
		}
	}

	World simdWorld;
	configureSpringWakeWorld(simdWorld);
	SpringJoint* simdSprings[4];
	simdSprings[0] = createDynamicSpringPair(simdWorld, 700, 25.0f, 0.0f, 0.0f);
	stampSupportedWake(simdSprings[0]->bodyA, simdSprings[0]->bodyB);
	simdSprings[1] = createFixedDynamicSpringPair(simdWorld, 720, 25.0f, 2.005f, 0.0f);
	stampSupportedWake(simdSprings[1]->bodyA, simdSprings[1]->bodyB);
	simdSprings[2] = createFixedDynamicSpringPair(simdWorld, 740, 25.0f, 2.08f, 0.0f);
	stampSupportedWake(simdSprings[2]->bodyA, simdSprings[2]->bodyB);
	simdSprings[3] = createDynamicSpringPair(simdWorld, 760, 25.0f, 0.0f, 0.0f);
	stampSupportedWake(simdSprings[3]->bodyA, simdSprings[3]->bodyB);
	simdSprings[3]->bodyA->timeSinceWake = 25.0f * kDt;
	simdSprings[3]->bodyB->timeSinceWake = 25.0f * kDt;

	SpringJoint::preSolveSIMD(simdSprings, kDt);

	for (int i = 0; i < 4; ++i) {
		expectSpringBodiesNear(captureSpringBodies(simdSprings[i]), scalarOut[i], i);
	}
}

TEST(JointSimdParity, SpringSolveFastSupportedWakeMatchesScalar) {
	SpringSolveSnapshot initial[4];
	SpringSolveSnapshot scalarOut[4];
	World scalarWorld;
	configureSpringWakeWorld(scalarWorld);
	SpringJoint* scalarSprings[4];

	scalarSprings[0] = createDynamicSpringPair(scalarWorld, 800, 25.0f, 0.0f, 0.0f);
	stampSupportedWake(scalarSprings[0]->bodyA, scalarSprings[0]->bodyB);
	scalarSprings[1] = createFixedDynamicSpringPair(scalarWorld, 820, 25.0f, 2.005f, 0.0f);
	stampSupportedWake(scalarSprings[1]->bodyA, scalarSprings[1]->bodyB);
	scalarSprings[2] = createFixedDynamicSpringPair(scalarWorld, 840, 25.0f, 2.08f, 0.0f);
	stampSupportedWake(scalarSprings[2]->bodyA, scalarSprings[2]->bodyB);
	scalarSprings[3] = createDynamicSpringPair(scalarWorld, 860, 25.0f, 0.0f, 0.0f);
	stampSupportedWake(scalarSprings[3]->bodyA, scalarSprings[3]->bodyB);
	scalarSprings[3]->bodyA->timeSinceWake = 25.0f * kDt;
	scalarSprings[3]->bodyB->timeSinceWake = 25.0f * kDt;

	for (int i = 0; i < 4; ++i) {
		scalarSprings[i]->preSolve(kDt);
		initial[i] = captureSpringSolveState(scalarSprings[i]);
		initial[i].sA.v.x += 0.2f * static_cast<float>(i);
		initial[i].sB.v.y -= 0.15f * static_cast<float>(i);
		initial[i].sA.w = 0.05f;
		initial[i].sB.w = 0.1f * static_cast<float>(i);
		const SpringSolveSnapshot input = initial[i];
		scalarOut[i] = runSpringScalar(scalarSprings[i], input);
	}

	World simdWorld;
	configureSpringWakeWorld(simdWorld);
	SpringJoint* simdSprings[4];
	simdSprings[0] = createDynamicSpringPair(simdWorld, 900, 25.0f, 0.0f, 0.0f);
	stampSupportedWake(simdSprings[0]->bodyA, simdSprings[0]->bodyB);
	simdSprings[1] = createFixedDynamicSpringPair(simdWorld, 920, 25.0f, 2.005f, 0.0f);
	stampSupportedWake(simdSprings[1]->bodyA, simdSprings[1]->bodyB);
	simdSprings[2] = createFixedDynamicSpringPair(simdWorld, 940, 25.0f, 2.08f, 0.0f);
	stampSupportedWake(simdSprings[2]->bodyA, simdSprings[2]->bodyB);
	simdSprings[3] = createDynamicSpringPair(simdWorld, 960, 25.0f, 0.0f, 0.0f);
	stampSupportedWake(simdSprings[3]->bodyA, simdSprings[3]->bodyB);
	simdSprings[3]->bodyA->timeSinceWake = 25.0f * kDt;
	simdSprings[3]->bodyB->timeSinceWake = 25.0f * kDt;

	for (int i = 0; i < 4; ++i) {
		simdSprings[i]->preSolve(kDt);
		simdSprings[i]->context.a = const_cast<SolverData*>(&initial[i].sA);
		simdSprings[i]->context.b = const_cast<SolverData*>(&initial[i].sB);
	}
	SpringJoint::solveFastSIMD(simdSprings);

	for (int i = 0; i < 4; ++i) {
		EXPECT_NEAR(static_cast<SolverData*>(simdSprings[i]->context.a)->v.x, scalarOut[i].sA.v.x, kTol) << "lane " << i;
		EXPECT_NEAR(static_cast<SolverData*>(simdSprings[i]->context.a)->v.y, scalarOut[i].sA.v.y, kTol) << "lane " << i;
		EXPECT_NEAR(static_cast<SolverData*>(simdSprings[i]->context.a)->w, scalarOut[i].sA.w, kTol) << "lane " << i;
		EXPECT_NEAR(static_cast<SolverData*>(simdSprings[i]->context.b)->v.x, scalarOut[i].sB.v.x, kTol) << "lane " << i;
		EXPECT_NEAR(static_cast<SolverData*>(simdSprings[i]->context.b)->v.y, scalarOut[i].sB.v.y, kTol) << "lane " << i;
		EXPECT_NEAR(static_cast<SolverData*>(simdSprings[i]->context.b)->w, scalarOut[i].sB.w, kTol) << "lane " << i;
	}
}

TEST(JointSimdParity, HingeSolveFastMatchesScalar) {
	const float wInit[4][2] = {
		{ 0.1f, 1.2f },
		{ -0.4f, 0.3f },
		{ 0.8f, -0.6f },
		{ 0.0f, 2.0f },
	};

	HingeSolveSnapshot initial[4];
	HingeSolveSnapshot scalarOut[4];
	World scalarWorlds[4];
	HingeJoint* scalarHinges[4];

	for (int i = 0; i < 4; ++i) {
		scalarHinges[i] = createHingePair(scalarWorlds[i], 1000 + i * 10, wInit[i][0], wInit[i][1]);
		initial[i].sA = scalarHinges[i]->bodyA->getSolverData();
		initial[i].sB = scalarHinges[i]->bodyB->getSolverData();
		scalarOut[i] = runHingeScalar(scalarHinges[i], initial[i]);
	}

	World simdWorld;
	HingeJoint* simdHinges[4];
	for (int i = 0; i < 4; ++i) {
		simdHinges[i] = createHingePair(simdWorld, 1100 + i * 10, wInit[i][0], wInit[i][1]);
		simdHinges[i]->context.a = const_cast<SolverData*>(&initial[i].sA);
		simdHinges[i]->context.b = const_cast<SolverData*>(&initial[i].sB);
	}
	HingeJoint::solveFastSIMD(simdHinges);

	for (int i = 0; i < 4; ++i) {
		EXPECT_NEAR(static_cast<SolverData*>(simdHinges[i]->context.a)->v.x, scalarOut[i].sA.v.x, kTol) << "lane " << i;
		EXPECT_NEAR(static_cast<SolverData*>(simdHinges[i]->context.a)->v.y, scalarOut[i].sA.v.y, kTol) << "lane " << i;
		EXPECT_NEAR(static_cast<SolverData*>(simdHinges[i]->context.a)->w, scalarOut[i].sA.w, kTol) << "lane " << i;
		EXPECT_NEAR(static_cast<SolverData*>(simdHinges[i]->context.b)->v.x, scalarOut[i].sB.v.x, kTol) << "lane " << i;
		EXPECT_NEAR(static_cast<SolverData*>(simdHinges[i]->context.b)->v.y, scalarOut[i].sB.v.y, kTol) << "lane " << i;
		EXPECT_NEAR(static_cast<SolverData*>(simdHinges[i]->context.b)->w, scalarOut[i].sB.w, kTol) << "lane " << i;
	}
}

TEST(JointSimdParity, FourSoftSpringsWorldStepStaysFinite) {
	World world;
	world.setGravity(0.0f, 10.0f);
	world.setTimeStep(kDt);

	world.createBody(1, makeBoxOptions(0.0f, 5.0f, 0.0f, ObjectType::FIXED_OBJECT));
	world.createBody(2, makeBoxOptions(-3.0f, 0.0f, 0.0f, ObjectType::FIXED_OBJECT));

	for (int i = 0; i < 4; ++i) {
		const int ballId = 10 + i;
		world.createBody(ballId, makeCircleOptions(0.5f + static_cast<float>(i), 3.0f, 1.0f, ObjectType::DYNAMIC_OBJECT));
		world.createSpringJoint(
			100 + i, 1, ballId,
			0.0f, 0.0f, 0.0f, 0.0f,
			3.5f, 25.0f, 0.8f);
	}

	for (int step = 0; step < 30; ++step) {
		world.step();
		for (int i = 0; i < 4; ++i) {
			Body* ball = world.getBody(10 + i);
			EXPECT_TRUE(std::isfinite(ball->getX()));
			EXPECT_TRUE(std::isfinite(ball->getY()));
			EXPECT_TRUE(std::isfinite(ball->getAngularVelocity()));
		}
	}
}

TEST(JointSimdParity, DistancePinAndMixedRodBatches) {
    for (bool mixed : {false, true}) {
        SCOPED_TRACE(mixed);
        World scalarWorld, batchWorld;
        DistanceJoint* scalar[4];
        DistanceJoint* batch[4];
        SolverData states[2][4][2];
        for (int i = 0; i < 4; ++i) {
            float length = mixed && i % 2 ? 1.0f : 0.0f;
            for (int w = 0; w < 2; ++w) {
                World& world = w == 0 ? scalarWorld : batchWorld;
                int a = 2 * i + 1, b = a + 1, id = 100 + i;
                world.createBody(a, makeBoxOptions(0, 0, 1, ObjectType::DYNAMIC_OBJECT));
                world.createBody(b, makeBoxOptions(length, 1, 2 + i, ObjectType::DYNAMIC_OBJECT));
                // Mix a second pin's transverse row with full point matrices.
                // Reverse the endpoints and use an oblique line between pins.
                if (i == 2) world.createHingeJoint(200, b, a, 0.25f, -0.25f, 0.25f, 0.75f);
                world.createDistanceJoint(id, a, b, 0, 0.5f, 0, -0.5f, length);
                world.getBody(a)->setVelocity(Vec2(i + 1, -0.5f));
                world.getBody(b)->setAngularVelocity(-1.0f);
                (w == 0 ? scalar : batch)[i] = static_cast<DistanceJoint*>(world.getJoint(id));
            }
        }
        for (int step = 0; step < 2; ++step) {
            for (auto* joint : scalar) joint->preSolve(kDt);
            DistanceJoint::preSolveSIMD(batch, kDt);
            for (int i = 0; i < 4; ++i) {
                for (int w = 0; w < 2; ++w) {
                    DistanceJoint* joint = w == 0 ? scalar[i] : batch[i];
                    states[w][i][0] = joint->bodyA->getSolverData();
                    states[w][i][1] = joint->bodyB->getSolverData();
                    joint->context.a = &states[w][i][0];
                    joint->context.b = &states[w][i][1];
                }
                scalar[i]->solveFast();
            }
            DistanceJoint::solveFastSIMD(batch);
            for (int i = 0; i < 4; ++i) {
                for (int side = 0; side < 2; ++side) {
                    const auto& a = states[0][i][side];
                    const auto& b = states[1][i][side];
                    EXPECT_NEAR(a.v.x, b.v.x, kTol);
                    EXPECT_NEAR(a.v.y, b.v.y, kTol);
                    EXPECT_NEAR(a.w, b.w, kTol);
                }
                const Vec2 forceA = scalar[i]->getReactionForce(1 / kDt);
                const Vec2 forceB = batch[i]->getReactionForce(1 / kDt);
                EXPECT_NEAR(forceA.x, forceB.x, kTol);
                EXPECT_NEAR(forceA.y, forceB.y, kTol);
            }
        }
    }
}

TEST(JointSimdParity, SpringBatchPreservesSpinAndRespondsToOneOffsetAnchor) {
    for (bool offset : {false, true}) {
        World scalarWorld, batchWorld;
        SpringJoint* batch[4];
        SpringSolveSnapshot expected[4], actual[4];
        for (int i = 0; i < 4; ++i) {
            const float anchor = offset && i == 3 ? 0.75f : 0.0f;
            auto* scalar = createDynamicSpringPair(scalarWorld, 20 * i + 1, 5, anchor, 1);
            batch[i] = createDynamicSpringPair(batchWorld, 20 * i + 1, 5, anchor, 1);
            scalar->preSolve(kDt);
            batch[i]->preSolve(kDt);
            expected[i] = captureSpringSolveState(scalar);
            expected[i].sA.w = 2 + i;
            expected[i].sB.w = -4 - i;
            actual[i] = expected[i];
            scalar->context.a = &expected[i].sA;
            scalar->context.b = &expected[i].sB;
            scalar->solveFast();
            batch[i]->context.a = &actual[i].sA;
            batch[i]->context.b = &actual[i].sB;
        }
        SpringJoint::solveFastSIMD(batch);
        for (int i = 0; i < 4; ++i) {
            EXPECT_NEAR(actual[i].sA.v.x, expected[i].sA.v.x, kTol);
            EXPECT_NEAR(actual[i].sB.v.y, expected[i].sB.v.y, kTol);
            EXPECT_NEAR(actual[i].sA.w, expected[i].sA.w, kTol);
            EXPECT_NEAR(actual[i].sB.w, expected[i].sB.w, kTol);
        }
    }
}

TEST(JointSimdParity, MixedSpringResponsesPrepareTheSameCoefficients) {
    World scalarWorld, batchWorld;
    SpringJoint* scalar[4];
    SpringJoint* batch[4];
    const float hz[] = {1.5f, 1.5f, 25.f, 1.5f};
    const float damping[] = {0.f, 0.08f, 0.08f, -0.01f};
    const float stretch[] = {0.001f, 0.2f, 0.01f, 0.001f};
    for (int lane = 0; lane < 4; ++lane) {
        scalar[lane] = createSpringPair(scalarWorld, 20 * lane + 1, hz[lane], 0, 0);
        batch[lane] = createSpringPair(batchWorld, 20 * lane + 1, hz[lane], 0, 0);
        for (auto* spring : {scalar[lane], batch[lane]}) {
            spring->setDampingRatio(damping[lane]);
            spring->setLength(2.f - stretch[lane]);
        }
        scalar[lane]->preSolve(kDt);
    }
    SpringJoint::preSolveSIMD(batch, kDt);
    const auto expected = SpringJoint::packCoefficients(scalar);
    const auto actual = SpringJoint::packCoefficients(batch);
    for (auto member : {&SpringJoint::BatchCoefficients::gamma, &SpringJoint::BatchCoefficients::bias,
                        &SpringJoint::BatchCoefficients::mass}) {
        float a[4], b[4];
        v128_store_f32(a, expected.*member);
        v128_store_f32(b, actual.*member);
        for (int lane = 0; lane < 4; ++lane) EXPECT_NEAR(a[lane], b[lane], kTol) << "lane " << lane;
    }
}
