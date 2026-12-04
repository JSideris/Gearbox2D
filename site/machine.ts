import gearbox from "gearbox2d";

export const waterLine = 7.55;
export const windWest = 6.8;
export const capacity = 48;
export function wind(x: number, y: number) {
	const lift = Math.max(0, Math.min(1, x - 12));
	const turn = Math.max(0, Math.min(1, 3.4 - y));
	return { x: -11 * turn * Math.min(1, Math.max(0, (x - windWest) / (12 - windWest))), y: -14 * lift * (1 - turn) };
}
export function createMachine() {
	const world = gearbox.createWorld();
	world.setGravity(0, 9.8);
	world.setHasFriction(true);
	world.setHasRestitution(true);
	world.setHasPenetrationResolution(true);
	world.setWater({ surfacePoint: { x: 0, y: waterLine }, density: 35, drag: true, velocity: { x: 2.8, y: 0 } });
	const samples: number[] = [];
	for (let y = 0; y <= 9; y++)
		for (let x = 0; x <= 16; x++) {
			const v = wind(x, y);
			samples.push(v.x, v.y, 1.225);
		}
	world.setAir({ columns: 17, rows: 10, origin: { x: 0, y: 0 }, spacing: 1, samples: new Float32Array(samples) });
	let id = 1;
	const { BOX, CIRCLE, POLYGON } = gearbox.shapes;
	const fixed = gearbox.bodyTypes.FIXED_OBJECT;
	const base = world.createBody({ id: id++, type: fixed, x: 0, y: 0, color: "#7791ad" });
	const box = (width: number, height: number) => ({ shape: BOX, width, height });
	for (const [localX, localY, width, height] of [
		[8, 0, 16, 0.16],
		[8, 9, 16, 0.16],
		[0, 4.5, 0.16, 9],
		[16, 4.5, 0.16, 9],
	]) {
		base.createFixture({ id: id++, ...box(width, height), localX, localY });
	}
	const pivot = (x: number, y: number) => world.createBody({ id: id++, type: fixed, x, y });
	const hinge = (a: typeof base, b: typeof base, x: number, y: number) =>
		world.createHingeJoint(a, b, { id: id++, worldAnchor: { x, y } });
	function rotor(x: number, y: number, size: number, n: number) {
		const body = world.createBody({ id: id++, x, y, mass: 10, color: "#bd91ff", canSleep: false });
		body.createFixture({ id: id++, shape: CIRCLE, radius: size * 0.42 });
		for (let i = 0; i < n; i++) {
			const a = (i * 2 * Math.PI) / n;
			// Sweep the outer segment back without leaving a hook that catches cargo.
			const tilt = a - 0.38;
			const blade = (localX: number, localY: number, localR: number, length: number) =>
				body.createFixture({ id: id++, ...box(length * size, 0.09 * size), localX, localY, localR });
			blade(0.535 * size * Math.cos(a), 0.535 * size * Math.sin(a), a, 0.29);
			blade(
				size * (0.66 * Math.cos(a) + 0.16 * Math.cos(tilt)),
				size * (0.66 * Math.sin(a) + 0.16 * Math.sin(tilt)),
				tilt,
				0.34,
			);
		}
		return { body, joint: hinge(pivot(x, y), body, x, y) };
	}
	const wheel = rotor(3.42, 5.04, 2.05, 7),
		pinion = rotor(1.57, 1.57, 0.78, 5);
	world.createGearJoint(wheel.joint, pinion.joint, { id: id++, ratio: 2 });
	// A shallow hanging chain leaves room to flex under passing loads.
	const cyan = "#50e1ea";
	let x = 6.4,
		y = 4.95,
		previous = pivot(x, y);
	for (let i = 0; i < 8; i++) {
		const r = -0.39 + 0.022 * (3.5 - i),
			dx = 0.8 * Math.cos(r),
			dy = 0.8 * Math.sin(r);
		const plank = world.createBody({
			id: id++,
			x: x + dx / 2,
			y: y + dy / 2,
			r,
			mass: 0.45,
			color: cyan,
			shape: BOX,
			width: 0.77,
			height: 0.14,
			categoryBits: 2,
			maskBits: 1,
		});
		hinge(previous, plank, x, y);
		previous = plank;
		x += dx;
		y += dy;
	}
	hinge(previous, pivot(x, y), x, y);
	const ramp = world.createBody({ id: id++, x: 7.92, y: 6.31, r: 0.36, mass: 1, color: cyan, ...box(3, 0.18) });
	hinge(pivot(6.55, 5.8), ramp, 6.55, 5.8);
	world.createSpringJoint(pivot(9.38, 8.05), ramp, {
		id: id++,
		anchorB: { x: 1.4, y: 0 },
		// Keep the original spring length as the lower mount moves down.
		length: 1.16,
		frequencyHz: 2,
		dampingRatio: 0.45,
	});
	const cargo: (typeof base)[] = [];
	function drop(x: number, y: number) {
		if (cargo.length >= capacity) return;
		const kind = cargo.length % 3;
		const shape = [
			{ shape: CIRCLE, radius: 0.25 },
			box(0.44, 0.44),
			{
				shape: POLYGON,
				vertices: Array.from({ length: 5 }, (_, i) => ({
					x: 0.28 * Math.cos((i * 2 * Math.PI) / 5),
					y: 0.28 * Math.sin((i * 2 * Math.PI) / 5),
				})),
			},
		][kind];
		cargo.push(
			world.createBody({
				id: id++,
				x,
				y,
				mass: 0.85,
				canSleep: false,
				color: ["#ffcb60", "#ff8078", "#66efb5"][kind],
				...shape,
				buoyancy: true,
				aerodynamics: true,
				restitution: 0.34,
				sFriction: 0.22,
				kFriction: 0.15,
			}),
		);
	}
	for (const [x, y] of [
		[4, 1],
		[6, 2],
		[8, 2.6],
		[10, 1],
		[11, 1.8],
		[14, 2],
		[15, 4],
		[14, 6],
		[12, 7.4],
		[10, 7.5],
		[7, 7.5],
		[5, 7.6],
		[2, 7.6],
		[1, 4],
		[4, 3.7],
		[8, 5],
	])
		drop(x, y);
	let direction = -1;
	return {
		world,
		cargo,
		drop,
		wheel: wheel.body,
		pinion: pinion.body,
		nextId: () => id++,
		reverse() {
			direction *= -1;
		},
		step() {
			// Drive the small pinion directly so the gear reduction supplies torque at the loaded wheel.
			pinion.body.applyAngularImpulse(Math.max(-1.5, Math.min(1.5, (-direction * 2.9 - pinion.body.rs) * 1.5)));
			world.step();
		},
	};
}
