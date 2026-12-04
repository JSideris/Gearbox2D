import gearbox, { uniformAirProperties, type Body, type World } from "gearbox2d";

export interface FlightState {
	t: number;
	stage: number;
	pod: Body;
	booster: Body;
	service: Body;
	pad: Body;
	chute?: Body;
	fuel: number;
	throttle: number;
	steer: number;
	wind: number;
	q: number;
	sideLoad: number;
	airspeed: number;
	opened: number;
	wet: number;
	impactSpeed: number;
	impactX: number;
	impactY: number;
	ended: number;
	outcome: "flying" | "safe" | "impact" | "breakup";
}

const air = uniformAirProperties({ temperatureC: 18, pressurePa: 101325 });
const box = { shape: gearbox.shapes.BOX, canSleep: false, linearDamping: 0, angularDamping: 0, restitution: 0 };
const hull = { ...box, width: 1.8, buoyancy: true, aerodynamics: { dragCoefficient: 1.1, shearCoefficient: 0.035 } };
const dry = 360,
	propellant = 440,
	burnSeconds = 6;
export const landingLimit = 18,
	sideLimit = 690;

export function createFlight(world: World, wind: number) {
	world.setGravity(0, 9.81);
	world.setWater({ surfacePoint: { x: 0, y: 0 }, drag: true, velocity: { x: 0.65, y: 0 } });
	const pad = world.createBody({
		...box,
		id: 1,
		wantsEvents: true,
		type: gearbox.bodyTypes.FIXED_OBJECT,
		x: 0,
		y: -0.5,
		width: 8,
		height: 1,
	});
	const booster = world.createBody({ ...hull, id: 2, wantsEvents: true, y: -3.5, height: 5, mass: dry + propellant });
	const service = world.createBody({ ...hull, id: 3, wantsEvents: true, y: -6.77, height: 1.5, mass: 185 });
	const pod = world.createBody({ ...hull, id: 4, wantsEvents: true, y: -8.19, height: 1.3, mass: 690 });
	const s: FlightState = {
		pad,
		booster,
		service,
		pod,
		t: 0,
		stage: 0,
		fuel: 1,
		throttle: 0,
		steer: 0,
		wind,
		q: 0,
		sideLoad: 0,
		airspeed: 0,
		opened: 0,
		wet: 0,
		impactSpeed: 0,
		impactX: 0,
		impactY: 0,
		ended: 0,
		outcome: "flying",
	};
	function breeze(value: number) {
		s.wind = value;
		world.setAir({ ...air, velocity: { x: value, y: 0 } });
	}
	breeze(wind);
	// Two spaced pins lock the seam until the player releases it.
	function latch(a: Body, b: Body, y: number, id: number) {
		for (const i of [0, 1]) world.createHingeJoint(a, b, { id: id + i, worldAnchor: { x: i ? 0.76 : -0.76, y } });
	}
	latch(service, booster, -6.01, 10);
	latch(pod, service, -7.53, 12);
	function separate(a: Body, b: Body, id: number) {
		world.removeJoint(id);
		world.removeJoint(id + 1);
		const x = 400 * Math.sin(a.r),
			y = -400 * Math.cos(a.r);
		a.applyImpulse(x, y);
		b.applyImpulse(-x, -y);
	}
	function cut() {
		if (s.chute) world.removeBody(s.chute);
		s.chute = undefined;
	}
	function canopy(main: boolean) {
		cut();
		s.opened = s.t;
		const span = main ? 6 : 2;
		const pos = pod.localToWorld({ x: 0, y: main ? -4 : -3 });
		s.chute = world.createBody({
			...box,
			...pos,
			r: pod.r,
			vx: pod.vx,
			vy: pod.vy,
			width: span,
			height: main ? 0.32 : 0.2,
			mass: main ? 65 : 22,
			aerodynamics: { depth: main ? 18 : 5, dragCoefficient: main ? 3.2 : 1.8 },
		});
		for (const sign of [-1, 1])
			world.createDistanceJoint(pod, s.chute, {
				id: 90 + sign,
				anchorA: { x: sign * 0.55, y: -0.5 },
				anchorB: { x: sign * span * 0.4, y: 0 },
			});
	}
	function stage() {
		if (s.outcome !== "flying" || s.stage >= 6) return;
		switch (++s.stage) {
			case 1:
				s.throttle = 1;
				break;
			case 2:
				s.throttle = 0;
				break;
			case 3:
				separate(service, booster, 10);
				break;
			case 4:
				separate(pod, service, 12);
				break;
			case 5:
				canopy(false);
				break;
			case 6:
				canopy(true);
				break;
		}
	}
	// Record contacts during dispatch. Resolve outcomes after step, when it is safe to remove joints.
	// One fixture per section. Keep the four bodies' contact neighbors so a landing
	// on a discarded section resting on the pad counts as a landing too.
	const contacts = Array.from({ length: 5 }, () => new Set<number>());
	function supported(id: number, visited = 0): boolean {
		if (id === pad.id) return true;
		if (visited & (1 << id)) return false;
		for (const neighbor of contacts[id]) if (supported(neighbor, visited | (1 << id))) return true;
		return false;
	}
	const start = world.onCollisionStart,
		end = world.onCollisionEnd;
	world.onCollisionStart = (a, b, fa, fb, j) => {
		if (contacts[a] && contacts[b]) {
			contacts[a].add(b);
			contacts[b].add(a);
		}
		start?.(a, b, fa, fb, j);
	};
	world.onCollisionEnd = (a, b, fa, fb) => {
		if (contacts[a] && contacts[b]) {
			contacts[a].delete(b);
			contacts[b].delete(a);
		}
		end?.(a, b, fa, fb);
	};
	let previousSpeed = 0,
		airborne = false;
	function finish(outcome: FlightState["outcome"]) {
		s.outcome = outcome;
		s.ended = s.t;
		s.throttle = 0;
		s.impactSpeed = previousSpeed;
		s.impactX = pod.x;
		s.impactY = pod.y;
		cut();
	}
	function tick(dt: number, steer: number) {
		if (s.stage) s.t += dt;
		const dx = pod.vx - s.wind,
			dy = pod.vy;
		s.airspeed = Math.hypot(dx, dy);
		s.q = 0.5 * air.density * s.airspeed * s.airspeed;
		if (!s.stage || s.outcome !== "flying") return;
		// The HUD already samples this uniform air every step. Detect the rising
		// edge of broadside pressure here, only for the assembled vehicle.
		const previousLoad = s.sideLoad;
		const crossSpeed = dx * Math.cos(pod.r) + dy * Math.sin(pod.r);
		s.sideLoad = 0.5 * air.density * crossSpeed * crossSpeed;
		if (s.stage < 3 && previousLoad < sideLimit && s.sideLoad >= sideLimit) {
			separate(service, booster, 10);
			separate(pod, service, 12);
			finish("breakup");
			return;
		}
		const grounded =
			supported(pod.id) || (s.stage < 4 && supported(service.id)) || (s.stage < 3 && supported(booster.id));
		if (!grounded && pod.vy < 0) airborne = true;
		const onPad = grounded && (airborne || !s.throttle);
		const wet =
			pod.submersion.area > 0 ||
			(s.stage < 4 && service.submersion.area > 0) ||
			(s.stage < 3 && booster.submersion.area > 0);
		if (wet || onPad) {
			if (wet) s.wet = s.t;
			finish(s.stage >= 4 && previousSpeed <= landingLimit ? "safe" : "impact");
			return;
		}
		previousSpeed = Math.hypot(pod.vx, pod.vy);
		s.steer = steer;
		if (s.throttle) {
			const fraction = Math.min(s.fuel, dt / burnSeconds);
			s.fuel = Math.max(0, s.fuel - fraction);
			booster.mass = dry + propellant * s.fuel;
			const thrust = (35000 * fraction * burnSeconds) / dt;
			booster.applyForce(thrust * Math.sin(booster.r), -thrust * Math.cos(booster.r));
			if (!s.fuel) s.throttle = 0;
		}
		// A bounded attitude actuator tracks the player's requested turn rate.
		if (s.stage < 5) {
			const torque = s.stage < 3 ? 19000 : s.stage < 4 ? 1600 : 350;
			const body = s.stage < 3 ? booster : pod;
			body.applyAngularImpulse(dt * torque * Math.max(-1, Math.min(1, 4 * (steer * 0.74 - body.rs))));
		}
	}
	return {
		state: s,
		stage,
		tick,
		breeze,
		cleanup() {
			world.onCollisionStart = start;
			world.onCollisionEnd = end;
			cut();
			for (const b of [pod, service, booster, pad]) world.removeBody(b);
		},
	};
}
