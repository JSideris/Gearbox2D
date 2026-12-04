#include <gtest/gtest.h>
#include "world.h"
#include "body.h"
#include "joint.h"
#include <cmath>

namespace {
Body* diskAt(World& world, int id, float x, float mass = 1.0f) {
	emscripten_val disk;
	disk["type"] = static_cast<int>(ObjectType::DYNAMIC_OBJECT);
	disk["x"] = x;
	disk["y"] = 0.0f;
	disk["mass"] = mass;
	disk["shape"] = static_cast<int>(ObjectShape::CIRCLE);
	disk["radius"] = 0.5f;
	disk["maskBits"] = 0;
	disk["linearDamping"] = 0.0f;
	disk["angularDamping"] = 0.0f;
	world.createBody(id, disk);
	return world.getBody(id);
}
} // namespace

TEST(PassiveJointEnergy, FreeDiskPairCannotOutrunItsInitialEnergy) {
	World world;
	world.setGravity(0, 0);
	world.setTimeStep(1.0f / 60.0f);

	// Exact rigid rotation about the midpoint. Both anchors agree in position
	// and velocity at startup, so there is no preload or assembly impact.
	for (int id : {1, 2}) {
		const float x = id == 1 ? -0.5f : 0.5f;
		Body* b = diskAt(world, id, x);
		b->setVelocity(Vec2(0, x));
		b->setAngularVelocity(1);
	}

	// Pin the left center, then the right center. No external work after setup.
	world.createHingeJoint(1, 1, 2, 0, 0, -1, 0);
	world.createDistanceJoint(2, 1, 2, 1, 0, 0, 0, 0);

	auto energy = [&]() {
		double total = 0;
		for (int id : {1, 2}) {
			const Body* b = world.getBody(id);
			const Vec2 v = b->getVelocity();
			const double w = b->getAngularVelocity();
			total += 0.5 * (b->getMass() * (v.x * v.x + v.y * v.y) + w * w / b->getInverseInertia());
		}
		return total;
	};
	const double initial = energy();
	ASSERT_NEAR(initial, 0.375, 1e-6);
	double peak = initial;
	int peakStep = 0;
	for (int step = 1; step <= 180; ++step) {
		world.step();
		const double current = energy();
		ASSERT_TRUE(std::isfinite(current));
		if (current > peak) {
			peak = current;
			peakStep = step;
		}
	}
	// Bound energy gain and verify the pair still rotates together.
	EXPECT_LE(peak, initial * 1.01) << "Peak at step " << peakStep << ", initial energy " << initial << " J";
	for (int id : {1, 2}) {
		EXPECT_GT(world.getBody(id)->getAngularVelocity(), 0.9f);
		Joint* joint = world.getJoint(id);
		const Body* a = joint->bodyA;
		const Body* b = joint->bodyB;
		const Vec2 pa = a->getPosition() + joint->getLocalAnchorA().rotate(a->getRotation());
		const Vec2 pb = b->getPosition() + joint->getLocalAnchorB().rotate(b->getRotation());
		EXPECT_LT((pb - pa).magnitude(), PENETRATION_SLOP);
	}
}

TEST(PassiveJointEnergy, SeparatedPinAnchorsCannotApplyANetCouple) {
	// Isolate the velocity solve so integration and position correction cannot
	// change the reference positions. The geometric anchors are 1 cm apart.
	for (bool distancePin : {false, true}) {
		SCOPED_TRACE(distancePin);
		World world;
		world.setGravity(0, 0);
		Body* a = diskAt(world, 1, 0);
		Body* b = diskAt(world, 2, 1.01f, 2);
		if (distancePin) {
			world.createDistanceJoint(1, 1, 2, 0.5f, 0, -0.5f, 0, 0);
		} else {
			world.createHingeJoint(1, 1, 2, 0.5f, 0, -0.5f, 0);
		}
		Joint* pin = world.getJoint(1);
		auto angularMomentum = [](const Body* body) {
			return body->getPosition().cross(body->getVelocity()) * body->getMass()
				+ body->getAngularVelocity() / body->getInverseInertia();
		};
		b->setVelocity(Vec2(0, 1));
		const float before = angularMomentum(a) + angularMomentum(b);
		pin->preSolve(1.0f / 60.0f);
		pin->solve();
		EXPECT_GT(a->getVelocityY(), 0.0f);
		EXPECT_NEAR(angularMomentum(a) + angularMomentum(b), before, 1e-6f);
		// The gap alone must not launch the bodies along the line of centers.
		EXPECT_NEAR(a->getVelocityX(), 0.0f, 1e-6f);
	}
}

TEST(PassiveJointEnergy, RemainingPinRecoversTranslationAfterTopologyChanges) {
	World world;
	world.setGravity(0, 0);
	Body* a = diskAt(world, 1, 0);
	Body* b = diskAt(world, 2, 1);
	// Reverse endpoint order and joint ID order relative to creation.
	world.createDistanceJoint(8, 1, 2, 0, 0, -1, 0, 0);
	world.createHingeJoint(3, 2, 1, 0, 0, 1, 0);
	Joint* first = world.getJoint(8);
	Joint* second = world.getJoint(3);
	auto solveSecondAlongAxis = [&]() {
		second->clearAccumulatedImpulse();
		a->setVelocity(Vec2(0, 0));
		b->setVelocity(Vec2(1, 0));
		second->preSolve(1.0f / 60.0f);
		second->solve();
		return b->getVelocityX() - a->getVelocityX();
	};
	// Only the first pin should carry the shared axial row. A finite rod
	// no longer supplies both translation rows, so the hinge needs both.
	EXPECT_NEAR(solveSecondAlongAxis(), 1.0f, 1e-6f);
	first->setLength(1.0f);
	EXPECT_NEAR(solveSecondAlongAxis(), 0.0f, 1e-6f);
	first->setLength(0.0f);
	EXPECT_NEAR(solveSecondAlongAxis(), 1.0f, 1e-6f);
	world.removeJoint(8);
	EXPECT_NEAR(solveSecondAlongAxis(), 0.0f, 1e-6f);
}
