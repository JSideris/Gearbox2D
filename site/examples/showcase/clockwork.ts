import Example from "../engine-wrapper.js";
import gearbox from "gearbox2d";

let advanceEscapement: ((dt: number) => void) | undefined;

export const clockworkExample = new Example({
	name: "Mechanical Clockwork",
	key: "clockwork",
	resetOnTimeSkip: true,
	globalLines: ["let advanceEscapement;"],
	description: [
		"The pendulum crosses the center once a second. Each crossing releases one tooth of a guided escape wheel. Gear joints carry that motion to the three hands.",
		"The bearings are frictionless. A small angular impulse at the crossing maintains the swing, like the impulse from a clock escapement. The dial is set to local time on opening, reset, and after the browser skips simulation time.",
	].join("\n\n"),
	onInit: (world) => {
		world.clear();
		gearbox.debug.showAabbs = false;
		const gravity = 9.81;
		world.setGravity(0, gravity);
		world.setHasFriction(false);

		let jointId = 1;
		const tau = 2 * Math.PI;
		const now = new Date();
		const seconds = now.getSeconds();
		const minutes = now.getMinutes() + seconds / 60;
		const hours = (now.getHours() % 12) + minutes / 60;
		const dial = { x: 5, y: 3.8 };
		const circle = gearbox.shapes.CIRCLE;
		const box = gearbox.shapes.BOX;
		const fixed = gearbox.bodyTypes.FIXED_OBJECT;
		const free = { linearDamping: 0, angularDamping: 0, canSleep: false, maskBits: 0 };

		const bearing = (x: number, y: number) =>
			world.createBody({ type: fixed, x, y, shape: circle, radius: 0.07, maskBits: 0, color: "#afada3" });

		for (let i = 0; i < 12; i++) {
			const angle = (tau * i) / 12;
			world.createBody({
				type: fixed,
				x: dial.x + 2.9 * Math.sin(angle),
				y: dial.y - 2.9 * Math.cos(angle),
				r: angle,
				shape: box,
				width: i % 3 === 0 ? 0.12 : 0.06,
				height: 0.25,
				maskBits: 0,
				color: "#c6c0ab",
			});
		}

		// Compound pendulum tuned at the showcase's 60 Hz step. I about the
		// pivot includes both the circular bob and its distance from the pivot.
		const length = 0.96741;
		const radius = 0.12;
		const amplitude = 0.2;
		const inertia = length * length + (radius * radius) / 2; // 1 kg bob
		const pivot = bearing(5, 7.15);
		const phase = (Math.PI * now.getMilliseconds()) / 1000;
		const angle = amplitude * Math.sin(phase);
		const omega = Math.PI * amplitude * Math.cos(phase);
		const bob = world.createBody({
			...free,
			x: pivot.x - length * Math.sin(angle),
			y: pivot.y + length * Math.cos(angle),
			r: angle,
			rs: omega,
			vx: -length * Math.cos(angle) * omega,
			vy: -length * Math.sin(angle) * omega,
			shape: circle,
			radius,
			mass: 1,
			color: "#e0ac67",
		});
		bob.createFixture({
			shape: box,
			width: 0.035,
			height: length,
			localY: -length / 2,
			density: 0,
			maskBits: 0,
		});
		world.createHingeJoint(pivot, bob, { id: jointId++, worldAnchor: pivot });
		const wheel = world.createBody({
			...free,
			x: 4.28,
			y: 7.75,
			type: gearbox.bodyTypes.KINEMATIC_OBJECT,
			shape: circle,
			radius: 0.47,
			color: "#e0ac67",
		});
		const toothCount = 10;
		const toothAngle = tau / toothCount;
		for (let tooth = 0; tooth < toothCount; tooth++) {
			const angle = tooth * toothAngle;
			wheel.createFixture({
				shape: box,
				width: 0.09,
				height: 0.12,
				localR: angle,
				localX: 0.47 * Math.sin(angle),
				localY: -0.47 * Math.cos(angle),
				maskBits: 0,
			});
		}
		const axle = world.createHingeJoint(bearing(wheel.x, wheel.y), wheel, { id: jointId++ });

		const dialBearing = bearing(dial.x, dial.y);
		const hand = (turns: number, length: number, width: number, color: string) => {
			const angle = tau * turns;
			const shaft = world.createBody({
				...free,
				...dial,
				shape: circle,
				radius: 0.12,
				color,
			});
			// Index the pointer on the shaft so all gear coordinates start at zero.
			// The hub carries the inertia of the balanced hand.
			shaft.createFixture({
				shape: box,
				width,
				height: length,
				localR: angle,
				localX: (Math.sin(angle) * length) / 2,
				localY: (-Math.cos(angle) * length) / 2,
				density: 0,
				maskBits: 0,
			});
			return world.createHingeJoint(dialBearing, shaft, { id: jointId++ });
		};
		const hour = hand(hours / 12, 1.45, 0.15, "#e0ac67");
		const minute = hand(minutes / 60, 2.05, 0.1, "#a6d5ec");
		const second = hand(seconds / 60, 2.55, 0.046, "#ff7373");
		// Express phase error on the fast wheel for all three reductions.
		// A small angular error there is a fraction of a second on every hand.
		world.createGearJoint(second, axle, { id: jointId++, ratio: -60 / toothCount });
		world.createGearJoint(minute, axle, { id: jointId++, ratio: -3600 / toothCount });
		world.createGearJoint(hour, axle, { id: jointId++, ratio: -43200 / toothCount });

		let side = 1;
		let teeth = 0;

		advanceEscapement = (dt) => {
			if (side * bob.r < 0) {
				side = -side;
				if (teeth === 43200) {
					// All four shafts have completed whole turns. Rebase together
					// to retain sub-tooth precision in the engine's float angles.
					wheel.r -= teeth * toothAngle;
					second.bodyB.r -= 720 * tau;
					minute.bodyB.r -= 12 * tau;
					hour.bodyB.r -= tau;
					teeth = 0;
				}
				teeth++;
				// Restore the design swing energy at the measured crossing position.
				const speed = Math.sqrt(
					Math.max(0, (2 * gravity * length * (Math.cos(bob.r) - Math.cos(amplitude))) / inertia),
				);
				bob.applyAngularImpulse(inertia * (side * speed - bob.rs));
			}
			// The guide can advance only as far as the last released tooth.
			const remaining = teeth * toothAngle - wheel.r;
			wheel.rs = Math.max(0, Math.min(toothAngle / 0.15, remaining / dt));
		};
	},
	onTick: (world, dt) => {
		advanceEscapement?.(dt);
	},
	onCleanup: () => {
		advanceEscapement = undefined;
	},
});
