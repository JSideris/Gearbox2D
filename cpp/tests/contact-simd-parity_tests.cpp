#include <gtest/gtest.h>
#include "world.h"
#include "body.h"
#include "fixture.h"
#include "constants.h"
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

struct ContactPreSolveSnapshot {
	float bias;
	float krbPositionScale;
	float normalMass;
	float tangentMass;
	float normalImpulse;
};

struct ContactSolveSnapshot {
	SolverData sA;
	SolverData sB;
	float normalImpulse;
	float frictionImpulse;
};

void configureContactWorld(World& world) {
	world.setTimeStep(kDt);
	world.setGravity(0.0f, 9.81f);
	world.setHasRestitution(true);
	world.setHasFriction(true);
}

void stampSupportedWake(Body* a, Body* b) {
	a->sleptOnSupport = true;
	b->sleptOnSupport = true;
	a->timeSinceWake = 0.0f;
	b->timeSinceWake = 0.0f;
}

ContactConstraint makeContact(
	Body* dynamicA,
	Body* otherB,
	float depth,
	float restitution,
	float staticFriction,
	float kineticFriction) {
	ContactConstraint c;
	c.a = dynamicA;
	c.b = otherB;
	c.fA = dynamicA->fixtures.empty() ? nullptr : dynamicA->fixtures[0];
	c.fB = otherB->fixtures.empty() ? nullptr : otherB->fixtures[0];
	c.point = Vec2(dynamicA->getX(), dynamicA->getY() - 0.5f);
	c.normal = Vec2(0.0f, 1.0f);
	c.depth = depth;
	c.restitution = restitution;
	c.staticFriction = staticFriction;
	c.kineticFriction = kineticFriction;
	c.normalImpulse = 0.0f;
	c.frictionImpulse = 0.0f;
	return c;
}

ContactPreSolveSnapshot capturePreSolve(const ContactConstraint& c) {
	ContactPreSolveSnapshot snap;
	snap.bias = c.bias;
	snap.krbPositionScale = c.krbPositionScale;
	snap.normalMass = c.normalMass;
	snap.tangentMass = c.tangentMass;
	snap.normalImpulse = c.normalImpulse;
	return snap;
}

void expectPreSolveNear(const ContactPreSolveSnapshot& scalar, const ContactPreSolveSnapshot& simd, int lane) {
	EXPECT_NEAR(scalar.bias, simd.bias, kTol) << "lane " << lane << " bias";
	EXPECT_NEAR(scalar.krbPositionScale, simd.krbPositionScale, kTol) << "lane " << lane << " krb";
	EXPECT_NEAR(scalar.normalMass, simd.normalMass, kTol) << "lane " << lane << " normalMass";
	EXPECT_NEAR(scalar.tangentMass, simd.tangentMass, kTol) << "lane " << lane << " tangentMass";
	EXPECT_NEAR(scalar.normalImpulse, simd.normalImpulse, kTol) << "lane " << lane << " normalImpulse";
}

ContactSolveSnapshot runContactScalar(ContactConstraint& c, const ContactSolveSnapshot& initial) {
	c.context.a = const_cast<SolverData*>(&initial.sA);
	c.context.b = const_cast<SolverData*>(&initial.sB);
	c.normalImpulse = initial.normalImpulse;
	c.frictionImpulse = initial.frictionImpulse;
	c.rA = c.point - c.a->getPosition();
	c.rB = c.point - c.b->getPosition();
	c.solveFast();
	ContactSolveSnapshot out;
	out.sA = *static_cast<SolverData*>(c.context.a);
	out.sB = *static_cast<SolverData*>(c.context.b);
	out.normalImpulse = c.normalImpulse;
	out.frictionImpulse = c.frictionImpulse;
	return out;
}

void expectSolveNear(const ContactSolveSnapshot& scalar, const ContactSolveSnapshot& simd, int lane) {
	EXPECT_NEAR(scalar.sA.v.x, simd.sA.v.x, kTol) << "lane " << lane << " vAx";
	EXPECT_NEAR(scalar.sA.v.y, simd.sA.v.y, kTol) << "lane " << lane << " vAy";
	EXPECT_NEAR(scalar.sA.w, simd.sA.w, kTol) << "lane " << lane << " wA";
	EXPECT_NEAR(scalar.sB.v.x, simd.sB.v.x, kTol) << "lane " << lane << " vBx";
	EXPECT_NEAR(scalar.sB.v.y, simd.sB.v.y, kTol) << "lane " << lane << " vBy";
	EXPECT_NEAR(scalar.sB.w, simd.sB.w, kTol) << "lane " << lane << " wB";
	EXPECT_NEAR(scalar.normalImpulse, simd.normalImpulse, kTol) << "lane " << lane << " nImp";
	EXPECT_NEAR(scalar.frictionImpulse, simd.frictionImpulse, kTol) << "lane " << lane << " fImp";
}

void setupSimdLane(World& world, int lane, ContactConstraint& c) {
	const int floorId = 100 + lane * 10;
	const int bodyId = floorId + 1;

	// Lane 1 is an awake striker hitting a supported dynamic receiver.
	const bool dynamicReceiver = lane == 1;
	world.createBody(floorId, makeBoxOptions(0.0f, 0.0f, dynamicReceiver ? 1.0f : 0.0f,
		dynamicReceiver ? ObjectType::DYNAMIC_OBJECT : ObjectType::FIXED_OBJECT));

	if (lane == 3) {
		world.createBody(bodyId, makeBoxOptions(0.5f, 1.0f, 1.0f, ObjectType::DYNAMIC_OBJECT));
		Body* a = world.getBody(floorId);
		Body* b = world.getBody(bodyId);
		a->setVelocity(Vec2(0.0f, 0.3f));
		b->setVelocity(Vec2(0.0f, -0.2f));
		stampSupportedWake(a, b);
		c = makeContact(a, b, 0.012f, 0.2f, 0.5f, 0.3f);
		return;
	}

	world.createBody(bodyId, makeBoxOptions(0.0f, 1.0f, 1.0f, ObjectType::DYNAMIC_OBJECT));
	Body* dynamic = world.getBody(bodyId);
	Body* floor = world.getBody(floorId);

	if (lane == 0) {
		dynamic->setVelocity(Vec2(0.0f, 0.4f));
		stampSupportedWake(dynamic, floor);
		c = makeContact(dynamic, floor, 0.012f, 0.2f, 0.5f, 0.3f);
	} else if (lane == 1) {
		dynamic->setVelocity(Vec2(0.0f, 0.5f));
		dynamic->timeSinceWake = 1e9f;
		dynamic->sleptOnSupport = false;
		floor->timeSinceWake = 0.0f;
		floor->sleptOnSupport = true;
		c = makeContact(dynamic, floor, 0.012f, 0.2f, 0.5f, 0.3f);
	} else if (lane == 2) {
		dynamic->setVelocity(Vec2(0.0f, -0.1f));
		stampSupportedWake(dynamic, floor);
		c = makeContact(dynamic, floor, -0.008f, 0.2f, 0.0f, 0.0f);
	}
}

void setupScalarLane(World& world, int lane, ContactConstraint& c) {
	setupSimdLane(world, lane, c);
}

} // namespace

TEST(ContactSimdParity, PreSolveSupportedWakeOverlapMatchesScalar) {
	ContactConstraint simdContacts[4];
	World simdWorld;
	configureContactWorld(simdWorld);
	for (int i = 0; i < 4; ++i) {
		setupSimdLane(simdWorld, i, simdContacts[i]);
	}

	ContactPreSolveSnapshot scalarOut[4];
	for (int i = 0; i < 4; ++i) {
		World scalarWorld;
		configureContactWorld(scalarWorld);
		ContactConstraint scalarContact;
		setupScalarLane(scalarWorld, i, scalarContact);
		scalarContact.preSolve(kDt, true, true, true);
		scalarOut[i] = capturePreSolve(scalarContact);
		if (i == 1) {
			EXPECT_NE(scalarOut[i].bias, 0.0f) << "lane 1 must take bounce path";
		}
		if (i == 0 || i == 2) {
			EXPECT_NEAR(scalarOut[i].bias, 0.0f, kTol) << "supported wake lane " << i;
		}
		if (i == 0) {
			EXPECT_NEAR(scalarOut[i].krbPositionScale, 0.0f, kTol) << "supported overlap lane " << i;
		}
	}

	ContactConstraint* batch[4] = {
		&simdContacts[0], &simdContacts[1], &simdContacts[2], &simdContacts[3]
	};
	ContactConstraint::preSolveSIMD(batch, kDt, true, true, true);

	for (int i = 0; i < 4; ++i) {
		expectPreSolveNear(scalarOut[i], capturePreSolve(simdContacts[i]), i);
	}
}

TEST(ContactSimdParity, SolveFastSupportedWakeOverlapMatchesScalar) {
	ContactConstraint simdContacts[4];
	World simdWorld;
	configureContactWorld(simdWorld);
	for (int i = 0; i < 4; ++i) {
		setupSimdLane(simdWorld, i, simdContacts[i]);
	}

	ContactPreSolveSnapshot scalarPre[4];
	ContactSolveSnapshot scalarOut[4];
	ContactSolveSnapshot initial[4];

	for (int i = 0; i < 4; ++i) {
		World scalarWorld;
		configureContactWorld(scalarWorld);
		ContactConstraint scalarContact;
		setupScalarLane(scalarWorld, i, scalarContact);
		scalarContact.preSolve(kDt, true, true, true);
		scalarPre[i] = capturePreSolve(scalarContact);

		initial[i].sA = scalarContact.a->getSolverData();
		initial[i].sB = scalarContact.b->getSolverData();
		initial[i].sA.v.x += 0.15f * static_cast<float>(i);
		initial[i].sB.v.y -= 0.1f * static_cast<float>(i);
		initial[i].sA.w = 0.2f;
		initial[i].sB.w = -0.15f;
		initial[i].normalImpulse = 0.05f * static_cast<float>(i);
		initial[i].frictionImpulse = 0.0f;

		const ContactSolveSnapshot input = initial[i];
		scalarOut[i] = runContactScalar(scalarContact, input);
	}

	ContactConstraint* batch[4] = {
		&simdContacts[0], &simdContacts[1], &simdContacts[2], &simdContacts[3]
	};
	ContactConstraint::preSolveSIMD(batch, kDt, true, true, true);

	for (int i = 0; i < 4; ++i) {
		EXPECT_NEAR(simdContacts[i].bias, scalarPre[i].bias, kTol) << "lane " << i;
		simdContacts[i].context.a = const_cast<SolverData*>(&initial[i].sA);
		simdContacts[i].context.b = const_cast<SolverData*>(&initial[i].sB);
		simdContacts[i].normalImpulse = initial[i].normalImpulse;
		simdContacts[i].frictionImpulse = initial[i].frictionImpulse;
		simdContacts[i].rA = simdContacts[i].point - simdContacts[i].a->getPosition();
		simdContacts[i].rB = simdContacts[i].point - simdContacts[i].b->getPosition();
	}

	ContactConstraint::solveFastSIMD(batch);

	for (int i = 0; i < 4; ++i) {
		ContactSolveSnapshot simdOut;
		simdOut.sA = *static_cast<SolverData*>(simdContacts[i].context.a);
		simdOut.sB = *static_cast<SolverData*>(simdContacts[i].context.b);
		simdOut.normalImpulse = simdContacts[i].normalImpulse;
		simdOut.frictionImpulse = simdContacts[i].frictionImpulse;
		expectSolveNear(scalarOut[i], simdOut, i);
	}
}

TEST(ContactSimdParity, PreSolveKrbOffMatchesScalar) {
	ContactConstraint simdContacts[4];
	World simdWorld;
	configureContactWorld(simdWorld);
	simdWorld.setHasKrb(false);
	for (int i = 0; i < 4; ++i) {
		setupSimdLane(simdWorld, i, simdContacts[i]);
	}

	ContactPreSolveSnapshot scalarOut[4];
	for (int i = 0; i < 4; ++i) {
		World scalarWorld;
		configureContactWorld(scalarWorld);
		scalarWorld.setHasKrb(false);
		ContactConstraint scalarContact;
		setupScalarLane(scalarWorld, i, scalarContact);
		scalarContact.preSolve(kDt, true, true, true);
		scalarOut[i] = capturePreSolve(scalarContact);
	}

	ContactConstraint* batch[4] = {
		&simdContacts[0], &simdContacts[1], &simdContacts[2], &simdContacts[3]
	};
	ContactConstraint::preSolveSIMD(batch, kDt, true, true, true);

	for (int i = 0; i < 4; ++i) {
		expectPreSolveNear(scalarOut[i], capturePreSolve(simdContacts[i]), i);
	}
}

// Four off-mode contacts with the same restitution. Closing gravity cancels
// the small rebound in lane 0. A stronger impact, equal acceleration of both
// bodies, and gravity pointing apart still return their raw rebound speed.
TEST(ContactSimdParity, KrbOffDistinguishesUnresolvedReboundFromImpact) {
	World world;
	world.setHasKrb(false);
	world.setGravity(0.0f, 9.8f);
	ContactConstraint contacts[4];
	ContactConstraint* batch[4];
	const float closingSpeed[] = {0.16f, 1.0f, 0.16f, 0.16f};
	const float scaleA[] = {1.0f, 1.0f, 1.0f, -1.0f};
	const float scaleB[] = {0.0f, 0.0f, 1.0f, 0.0f};
	const float expectedBias[] = {0.0f, -0.35f, -0.056f, -0.056f};
	for (int i = 0; i < 4; ++i) {
		world.createBody(2 * i + 1, makeBoxOptions(0.0f, 0.0f, 1.0f, ObjectType::DYNAMIC_OBJECT));
		world.createBody(2 * i + 2, makeBoxOptions(0.0f, 1.0f, 1.0f, ObjectType::DYNAMIC_OBJECT));
		Body* a = world.getBody(2 * i + 1);
		Body* b = world.getBody(2 * i + 2);
		a->setVelocity(Vec2(0.0f, closingSpeed[i]));
		a->setGravityScale(scaleA[i]);
		b->setGravityScale(scaleB[i]);
		contacts[i] = makeContact(a, b, 0.001f, 0.35f, 0.0f, 0.0f);
		ContactConstraint scalar = contacts[i];
		scalar.preSolve(kDt, true, true, false);
		EXPECT_NEAR(scalar.bias, expectedBias[i], kTol) << i;
		batch[i] = &contacts[i];
	}
	ContactConstraint::preSolveSIMD(batch, kDt, true, true, false);
	for (int i = 0; i < 4; ++i) EXPECT_NEAR(contacts[i].bias, expectedBias[i], kTol) << i;
}

TEST(ContactSimdParity, FieldDrivenImpactMatchesScalarAcrossLanes) {
	World world;
	configureContactWorld(world);
	world.setGravity(0, 0);
	ContactConstraint contacts[4];
	ContactConstraint* batch[4];
	ContactPreSolveSnapshot expected[4];
	for (int lane = 0; lane < 4; ++lane) {
		const float x = lane * 4.f;
		world.createBody(2 * lane + 1, makeBoxOptions(x, 0, lane + 1, ObjectType::DYNAMIC_OBJECT));
		world.createBody(2 * lane + 2, makeBoxOptions(x, 1, 0, ObjectType::FIXED_OBJECT));
		Body* body = world.getBody(2 * lane + 1);
		body->setVelocity(Vec2(0, 2));
		contacts[lane] = makeContact(body, world.getBody(2 * lane + 2), .02f, 1, 0, 0);
		batch[lane] = &contacts[lane];
	}
	world.createForceField({false, 0, -1, 12, 1, 0, 24});
	world._doIntegrateVelocities();
	for (int lane = 0; lane < 4; ++lane) {
		auto scalar = contacts[lane];
		EXPECT_NEAR(scalar.a->getForceVelocity().y, 24 * kDt / (lane + 1), kTol);
		scalar.preSolve(kDt, true, true, true);
		expected[lane] = capturePreSolve(scalar);
	}
	ContactConstraint::preSolveSIMD(batch, kDt, true, true, true);
	for (int lane = 0; lane < 4; ++lane) {
		expectPreSolveNear(expected[lane], capturePreSolve(contacts[lane]), lane);
	}
}

TEST(ContactFriction, CachedShearRequiresFrictionOnTheCurrentStep) {
	for (bool separate : {false, true}) {
		SCOPED_TRACE(separate);
		World world;
		configureContactWorld(world);
		world.setGravity(0, 10);
		auto floor = makeBoxOptions(0, 1, 0, ObjectType::FIXED_OBJECT);
		auto slider = makeBoxOptions(0, .001f, 1, ObjectType::DYNAMIC_OBJECT);
		floor.properties["width"] = 100.f;
		for (auto* options : {&floor, &slider}) {
			options->properties["sFriction"] = .8f;
			options->properties["kFriction"] = .5f;
			options->properties["restitution"] = 0.f;
			options->properties["linearDamping"] = 0.f;
			options->properties["angularDamping"] = 0.f;
		}
		world.createBody(1, floor);
		world.createBody(2, slider);
		Body* body = world.getBody(2);
		body->setVelocityInternal(Vec2(20, 0));
		world.step();
		const float slidingSpeed = body->getVelocityX();
		ASSERT_LT(slidingSpeed, 20.f);

		// Retain the same features. A separated, approaching contact can
		// stop normal motion, but cannot reuse the prior sliding impulse.
		if (!separate) world.setHasFriction(false);
		body->setRotation(0);
		body->setPosition(Vec2(body->getX(), separate ? -.001f : .001f));
		body->setVelocityInternal(Vec2(slidingSpeed, 1));
		world.step();
		EXPECT_LT(body->getVelocityY(), .1f);
		EXPECT_NEAR(body->getVelocityX(), slidingSpeed, 1e-5f);

		world.setHasFriction(true);
		body->setRotation(0);
		body->setPosition(Vec2(body->getX(), .001f));
		body->setVelocityInternal(Vec2(slidingSpeed, 1));
		world.step();
		EXPECT_LT(body->getVelocityX(), slidingSpeed);
	}
}

TEST(ContactSimdParity, SpeculativeSlideIsIndependentOfNeighborFriction) {
	for (bool mixed : {false, true}) {
		World world;
		configureContactWorld(world);
		ContactConstraint contacts[4];
		ContactConstraint* batch[4];
		SolverData a[4]{}, b[4]{};
		for (int i = 0; i < 4; ++i) {
			world.createBody(2 * i + 1, makeBoxOptions(0, 0, 1, ObjectType::DYNAMIC_OBJECT));
			world.createBody(2 * i + 2, makeBoxOptions(0, 1, 0, ObjectType::FIXED_OBJECT));
			const float depth = mixed && i == 1 ? .001f : -.001f;
			auto& c = contacts[i];
			c = makeContact(world.getBody(2 * i + 1), world.getBody(2 * i + 2), depth, 0, .8f, .5f);
			c.point = Vec2(0, .5f);
			c.a->setVelocityInternal(Vec2(2, 1));
			batch[i] = &c;
		}
		ContactConstraint::preSolveSIMD(batch, kDt, true, true, true);
		for (int i = 0; i < 4; ++i) {
			auto& c = contacts[i];
			a[i] = c.a->getSolverData();
			b[i] = c.b->getSolverData();
			c.context.a = &a[i];
			c.context.b = &b[i];
		}
		ContactConstraint::solveFastSIMD(batch);
		EXPECT_FLOAT_EQ(a[0].v.x, 2.f);
		EXPECT_LT(a[0].v.y, 1.f);
		if (mixed) EXPECT_LT(a[1].v.x, 2.f);
	}
}
