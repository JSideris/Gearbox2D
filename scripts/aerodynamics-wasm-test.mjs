import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import gearbox, { uniformAirProperties, BODY_INV_INERTIA_OFFSET, FIXTURE_HEIGHT_OFFSET } from "../dist/js/gearbox.js";

const binary = readFileSync(new URL("../dist/wasm/gearbox-module-st.wasm", import.meta.url));
await gearbox.init({
	mode: "st",
	instantiateWasm(imports, done) {
		WebAssembly.instantiate(binary, imports).then(({ instance }) => done(instance));
		return {};
	},
});
const world = gearbox.createWorld();
try {
	world.setGravity(0, 0);
	world.setTimeStep(0.125);
	world.setAir({ velocity: { x: 8, y: 0 }, density: 2 });
	const options = { mass: 1, vx: 8, shape: gearbox.shapes.CIRCLE, radius: 0.5 };
	const body = world.createBody({ ...options, aerodynamics: { surfaces: "silhouette" } });
	world.step();
	assert.equal(body.vx, 8);
	world.setAir({ density: 2 });
	world.step();
	assert.equal(body.vx, 4);
	const points = [
		{ speed: 0, drag: 0 },
		{ speed: 2, drag: 4 },
	];
	body.setAerodynamics({ surfaces: "silhouette", speedCurve: { unit: "mach", points } });
	points[1].drag = 0;
	assert.throws(() => world.setAir({ speedOfSound: 0 }));
	assert.throws(() => body.setAerodynamics({ speedCurve: { unit: "mach", points: [points[0], points[0]] } }));
	assert.throws(() =>
		body.setAerodynamics({ speedCurve: { unit: "m/s", points: [points[0], { speed: 2, lift: -1 }] } }),
	);
	const standard = uniformAirProperties({ temperatureC: 15 });
	assert.ok(Math.abs(standard.density - 1.225) < 0.0001);
	assert.ok(Math.abs(standard.speedOfSound - 340.294) < 0.01);
	const thin = uniformAirProperties({ pressurePa: 50662.5 });
	assert.equal(thin.density, standard.density / 2);
	assert.equal(thin.speedOfSound, standard.speedOfSound);
	const cold = uniformAirProperties({ temperatureC: -20 });
	assert.ok(cold.density > standard.density && cold.speedOfSound < standard.speedOfSound);
	assert.deepEqual(uniformAirProperties(), { density: Math.fround(1.225), speedOfSound: 343 });
	for (const invalid of [
		{ temperatureC: -273.15 },
		{ temperatureC: NaN },
		{ pressurePa: -1 },
		{ pressurePa: Infinity },
	])
		assert.throws(() => world.setAir(invalid), RangeError);
	const coast = (air) => {
		world.setAir(air);
		body.vx = 8;
		world.step();
		return body.vx;
	};
	assert.equal(coast({ pressurePa: 0 }), 8);
	assert.equal(coast({ temperatureC: -20 }), coast(cold));
	assert.ok(coast(cold) < coast(standard));
	assert.ok(coast(thin) > coast(standard));
	world.setAir({ temperatureC: 15, pressurePa: 0, density: 2, speedOfSound: 8 });
	body.vx = 8;
	world.step();
	assert.ok(Math.abs(body.vx - 8 / 3) < 1e-6);
	body.vx = 4;
	body.linearDamping = 2;
	body.setAerodynamics(false);
	world.step();
	assert.equal(body.vx, 3);
	body.setAerodynamics({ depth: 2, dragCoefficient: 1, proxy: { shape: "box", width: 2, height: 4 } });
	world.step();
	assert.equal(body.vx, 0.75);
	assert.throws(() => body.setAerodynamics({ depth: -1 }));
	assert.throws(() => world.setAir({ density: NaN }));
	const count = world.world.getBodyCount();
	assert.throws(() => world.createBody({ ...options, aerodynamics: { depth: Infinity } }));
	assert.equal(world.world.getBodyCount(), count);
	world.clear();
	const grid = {
		columns: 2,
		rows: 2,
		origin: { x: 0, y: 0 },
		spacing: 2,
		samples: new Float32Array([0, 0, 0, 8, 0, 2, 0, 8, 2, 8, 8, 4]),
	};
	world.setAir(grid);
	grid.samples.fill(0); // The native grid owns its sample data.
	const center = world.createBody({ ...options, x: 1, y: 1, vx: 4, vy: 4, aerodynamics: { surfaces: "silhouette" } });
	world.step();
	assert.equal(center.vx, 4);
	assert.equal(center.vy, 4);
	center.vx = 0;
	center.vy = 0;
	assert.throws(() => world.setAir({ ...grid, samples: new Float32Array(3) }));
	grid.samples[2] = -1;
	assert.throws(() => world.setAir(grid));
	// At (1.5, 1.5), wind is (6,6) and density is 3.
	world.step();
	const q = 0.5 * 3 * Math.hypot(6, 6) * 0.125;
	assert.ok(Math.abs(center.vx - (6 * q) / (1 + q)) < 1e-5);
	assert.equal(center.vx, center.vy);
	world.removeBody(center);
	const stale = center;
	world.clear();
	const fresh = world.createBody({ ...options, aerodynamics: { surfaces: "silhouette" } });
	assert.throws(() => stale.setAerodynamics(false));
	assert.throws(() => stale.invalidateAerodynamicGeometry());
	world.step();
	assert.ok(fresh.vx < 8);
	world.setAir({ density: 2 });
	const { CIRCLE, CAPSULE, BOX, AABB, ELLIPSE, POLYGON, POINT } = gearbox.shapes;
	// Identical solid outlines must produce the same force and pitching moment.
	const box = (x, width) => ({ shape: BOX, localX: x, width, height: 2 });
	function autoMotion(fixtures, vx, rs, gradient, selfShielding = false) {
		world.clear();
		world.setAir(
			gradient
				? {
						...grid,
						origin: { x: -2, y: -2 },
						spacing: 4,
						samples: new Float32Array([0, 0, 2, 2, 0, 1, 0, 1, 1, 3, 1, 2]),
					}
				: { density: 2 },
		);
		const b = world.createBody({
			mass: 1,
			fixtures,
			vx,
			rs,
			angularDamping: 0,
			aerodynamics: { surfaces: "auto", selfShielding },
		});
		b.x = b.y = 0;
		world.bodyFloats.set(b.index, BODY_INV_INERTIA_OFFSET, 1);
		world.step();
		return [b.vx, b.vy, b.rs];
	}
	for (const [vx, rs, gradient] of [
		[4, 0, false],
		[0, 3, false],
		[4, 3, true],
	]) {
		const expected = autoMotion([box(0, 4)], vx, rs, gradient);
		if (rs && !gradient) assert.ok(expected[2] > 0 && expected[2] < rs);
		if (!rs) assert.ok(expected[0] < vx && Math.abs(expected[2]) < 1e-6);
		const polygon = {
			shape: POLYGON,
			vertices: [
				{ x: -2, y: -1 },
				{ x: 2, y: -1 },
				{ x: 2, y: 1 },
				{ x: -2, y: 1 },
			],
		};
		for (const pieces of [[polygon], [box(0, 2), box(2, 2)], [box(0, 3), box(1, 3)]]) {
			const actual = autoMotion(pieces, vx, rs, gradient);
			actual.forEach((value, i) => assert.ok(Math.abs(value - expected[i]) < 1e-5));
		}
	}
	// Enclosed circular ballast shifts the mass frame without adding pressure.
	const ballasted = (y) => autoMotion([box(0, 4), { shape: CIRCLE, radius: 0.45, localY: y }], 4, 0, false);
	const above = ballasted(0.5);
	const below = ballasted(-0.5);
	assert.ok(above[2] < 0 && below[2] > 0);
	assert.ok(Math.abs(above[2] + below[2]) < 1e-6 && Math.abs(above[0] - below[0]) < 1e-6);

	// Fixture-local rotations and translations are stored in float lanes.
	for (const angle of [0.1, 0.71, 1.2]) {
		const whole = autoMotion([{ ...box(0, 4), localR: angle }], 4, 3, true);
		const split = autoMotion(
			[
				{ ...box(0, 2), localR: angle },
				{ ...box(2 * Math.cos(angle), 2), localY: 2 * Math.sin(angle), localR: angle },
			],
			4,
			3,
			true,
		);
		split.forEach((v, i) => assert.ok(Math.abs(v - whole[i]) < 1e-5, JSON.stringify({ angle, whole, split })));
	}
	// The recommended default integrates the windward arc of a unit circle.
	world.clear();
	world.setAir({ density: 2 });
	world.setTimeStep(1e-4);
	const disk = world.createBody({
		mass: 1,
		shape: CIRCLE,
		radius: 1,
		vx: 3,
		rs: 5,
		angularDamping: 0,
		aerodynamics: true,
	});
	world.step();
	// Integral of cos³(theta) over the windward semicircle is 4/3.
	assert.ok(Math.abs((3 - disk.vx) / 1e-4 - 12) < 0.05);
	assert.equal(disk.rs, 5);
	// Compare production impulses to a dense perimeter integral, including the
	// windward transition on the straight sides of a spinning capsule.
	for (const [fixture, a, b, stem] of [
		[{ shape: ELLIPSE, width: 6, height: 1 }, 3, 0.5, 0],
		[{ shape: CAPSULE, radius: 1, height: 8 }, 1, 1, 3],
	]) {
		world.clear();
		world.setTimeStep(1e-5);
		world.setAir({ density: 2 });
		const shape = world.createBody({
			...fixture,
			mass: 1,
			vx: 1,
			vy: 0.7,
			rs: 1.2,
			angularDamping: 0,
			aerodynamics: { depth: 1 },
		});
		const ii = world.bodyFloats.get(shape.index, BODY_INV_INERTIA_OFFSET);
		let fx = 0,
			fy = 0,
			moment = 0;
		const sample = (x, y, nx, ny, ds) => {
			const lever = x * ny - y * nx;
			const pressure = -(Math.max(0, nx + 0.7 * ny + 1.2 * lever) ** 2) * ds;
			fx += pressure * nx;
			fy += pressure * ny;
			moment += pressure * lever;
		};
		const n = 8192;
		for (let j = 0; j < n; j++) {
			const t = (2 * Math.PI * (j + 0.5)) / n,
				ct = Math.cos(t),
				st = Math.sin(t);
			const ds = Math.hypot(b * ct, a * st);
			sample(a * ct, b * st + Math.sign(st) * stem, (b * ct) / ds, (a * st) / ds, (ds * 2 * Math.PI) / n);
			if (stem)
				for (const side of [-1, 1]) sample(side * a, ((2 * (j + 0.5)) / n - 1) * stem, side, 0, (2 * stem) / n);
		}
		const before = [shape.vx, shape.vy, shape.rs];
		world.step();
		const [ax, ay, alpha] = [shape.vx, shape.vy, shape.rs].map((v, i) => (v - before[i]) / 1e-5);
		assert.ok(Math.hypot(ax - fx, ay - fy) < 0.02 + 0.01 * Math.hypot(fx, fy), JSON.stringify({ ax, ay, fx, fy }));
		assert.ok(
			Math.abs(alpha - moment * ii) < 0.02 + 0.01 * Math.abs(moment * ii),
			JSON.stringify({ alpha, moment, ii }),
		);
	}
	world.setTimeStep(0.125);
	function checkWidth(fixtures, projected, r = 0) {
		world.clear();
		world.setAir({ density: 2 });
		const shape = world.createBody({ mass: 1, vx: 8, r, fixtures, aerodynamics: { surfaces: "silhouette" } });
		world.step();
		assert.ok(Math.abs(shape.vx - 8 / (1 + projected)) < 1e-5, JSON.stringify(fixtures));
		assert.equal(shape.rs, 0);
	}
	checkWidth([{ shape: CIRCLE, radius: 1 }], 2, 0.7);
	checkWidth([{ shape: CAPSULE, radius: 0.5, height: 4, localR: Math.PI / 3 }], 2.5);
	checkWidth([{ shape: BOX, width: 4, height: 2, localR: Math.PI / 2 }], 4);
	checkWidth([{ shape: AABB, width: 4, height: 2 }], 2, Math.PI / 2);
	checkWidth([{ shape: ELLIPSE, width: 4, height: 2 }], Math.sqrt(10), Math.PI / 4);
	checkWidth(
		[
			{
				shape: POLYGON,
				vertices: [
					{ x: -1, y: -1 },
					{ x: 2, y: 0 },
					{ x: -1, y: 3 },
				],
			},
		],
		4,
	);
	checkWidth([{ shape: POINT }], 0);
	checkWidth(
		[
			{ shape: CIRCLE, radius: 0.5, localY: 0 },
			{ shape: CIRCLE, radius: 0.5, localY: 0.5 },
			{ shape: CIRCLE, radius: 10, isSensor: true },
		],
		1.5,
	);
	// Two rounded multiplies in the force integrator can cross the wind velocity
	// even with an analytic drag impulse, for a non-unit inverse mass and dt.
	world.clear();
	world.setTimeStep(0.047707587480545044);
	const wind = 0.8199771642684937;
	world.setAir({ velocity: { x: wind, y: 0 }, density: 1e20 });
	const fast = world.createBody({
		...options,
		vx: 54.45589065551758,
		mass: 0.011373519897460938,
		aerodynamics: { surfaces: "silhouette" },
	});
	world.step();
	assert.ok(fast.vx >= wind && fast.vx < wind + 0.0001, String(fast.vx));
	// A finite, large proxy can have a diagonal projection beyond the float range.
	fast.setAerodynamics({ proxy: { shape: "box", width: 3.2e38, height: 3.2e38 } });
	fast.r = Math.PI / 4;
	fast.vx = 10;
	world.step();
	assert.ok(Number.isFinite(fast.vx) && fast.vx >= wind);
	// Four polygonal pieces use a hull. Public edits and raw writes must both
	// update the very next drag evaluation at the new projected width.
	world.clear();
	world.setTimeStep(0.125);
	world.setGravity(0, 0);
	world.setAir({ density: 2 });
	const disposable = world.createBody({ x: 100, shape: BOX, width: 1, height: 1 });
	const compound = world.createBody({
		mass: 1,
		vx: 8,
		aerodynamics: { surfaces: "silhouette" },
		fixtures: Array.from({ length: 4 }, () => ({ shape: BOX, width: 2, height: 1 })),
	});
	const expectWidth = (width) => {
		compound.vx = 8;
		world.step();
		assert.ok(Math.abs(compound.vx - 8 / (1 + width)) < 1e-5);
	};
	expectWidth(1);
	world.removeBody(disposable);
	expectWidth(1);
	compound.fixtures[0].height = 2;
	compound.fixtures[2].height = 3;
	expectWidth(3);
	world.fixtureFloats.set(compound.fixtures[2].index, FIXTURE_HEIGHT_OFFSET, 4);
	compound.invalidateAerodynamicGeometry();
	expectWidth(4);
	compound.fixtures[2].isSensor = true;
	expectWidth(2);
	// A concave U supplied as one web fixture decomposes into polygonal pieces.
	checkWidth(
		[
			{
				shape: POLYGON,
				vertices: [
					{ x: -2, y: -1 },
					{ x: -1, y: -1 },
					{ x: -1, y: 1 },
					{ x: 1, y: 1 },
					{ x: 1, y: -1 },
					{ x: 2, y: -1 },
					{ x: 2, y: 2 },
					{ x: -2, y: 2 },
				],
			},
		],
		3,
	);
	world.clear();
	world.setAir({ density: 2 });
	const panels = [{ x: 0, y: 1, normalAngle: 0, area: 1 }];
	const withPanels = world.createBody({ ...options, aerodynamics: { surfaces: panels } });
	panels[0].y = -1; // Configuration is copied.
	const population = world.world.getBodyCount();
	for (const invalid of [
		{ surfaces: [] },
		{ surfaces: panels, depth: 2 },
		{ surfaces: [{ ...panels[0], area: 0 }] },
		{ surfaces: [{ ...panels[0], normalAngle: NaN }] },
	]) {
		assert.throws(() => world.createBody({ ...options, aerodynamics: invalid }));
		assert.throws(() => withPanels.setAerodynamics(invalid));
	}
	assert.equal(world.world.getBodyCount(), population);
	world.step();
	assert.ok(withPanels.rs > 0);
	withPanels.setAerodynamics({ surfaces: panels });
	withPanels.r = withPanels.rs = 0;
	world.step();
	assert.ok(withPanels.rs < 0);
	withPanels.setAerodynamics(true);
	withPanels.rs = 0;
	world.step();
	assert.equal(withPanels.rs, 0);

	world.clear();
	world.setAir({ density: 2 });
	const shearDisk = world.createBody({
		...options,
		vx: 0,
		angularDamping: 0,
		aerodynamics: { shearCoefficient: 0.1, dragCoefficient: 0 },
	});
	shearDisk.rs = 4;
	world.step();
	assert.ok(shearDisk.rs > 0 && shearDisk.rs < 4);
	shearDisk.setAerodynamics(true);
	const remainingSpin = shearDisk.rs;
	world.step();
	assert.equal(shearDisk.rs, remainingSpin);
	for (const shearCoefficient of [-1, Infinity, NaN])
		assert.throws(() => shearDisk.setAerodynamics({ shearCoefficient }));
	assert.throws(() => shearDisk.setAerodynamics({ surfaces: "silhouette", shearCoefficient: 1 }));
	shearDisk.setAerodynamics({
		surfaces: [{ x: 0, y: 1, normalAngle: Math.PI / 2, area: 1 }],
		dragCoefficient: 0,
		shearCoefficient: 1,
	});
	world.step();
	assert.ok(shearDisk.rs < remainingSpin && shearDisk.vx > 0);
	world.clear();
	world.setAir({ density: 2 });
	const polar = [
		{ angle: -1, lift: 1, drag: 0 },
		{ angle: 1, lift: 1, drag: 0 },
	];
	const wing = { x: 0, y: 0, area: 1, polar };
	const glider = world.createBody({ ...options, aerodynamics: { wings: [wing] } });
	for (const invalid of [
		{ wings: [] },
		{ wings: [wing], surfaces: "auto" },
		{ wings: [wing], dragCoefficient: 1 },
		{ wings: [{ ...wing, area: 0 }] },
		{ wings: [{ ...wing, chordAngle: Infinity }] },
		...[
			[polar[0]],
			[...polar].reverse(),
			[polar[0], polar[0]],
			[polar[0], { ...polar[1], angle: Math.PI }],
			[polar[0], { ...polar[1], drag: -1 }],
		].map((polar) => ({ wings: [{ ...wing, polar }] })),
	])
		assert.throws(() => glider.setAerodynamics(invalid));
	polar[0].lift = 0; // Existing enrollment owns a copy.
	world.step();
	assert.ok(glider.vy > 0 && Math.abs(Math.hypot(glider.vx, glider.vy) - 8) < 1e-5);
	glider.setAerodynamics(true);
	world.step();
	assert.ok(Math.hypot(glider.vx, glider.vy) < 8);
	world.clear();
	world.setGravity(0, 0);
	world.setAir({ density: 2 });
	world.setTimeStep(0.01);
	const screens = world.createBody({
		mass: 1,
		fixtures: [0, 2].map((localX) => ({ shape: gearbox.shapes.BOX, width: 0.25, height: 1, localX })),
		aerodynamics: { selfShielding: true },
	});
	assert.throws(() => screens.setAerodynamics({ selfShielding: true, surfaces: "silhouette" }));
	assert.throws(() => screens.setAerodynamics({ selfShielding: true, wings: [wing] }));
	screens.vx = 1;
	world.step();
	const shielded = screens.vx;
	world.setAir({ ...grid, samples: new Float32Array([0, 0, 2, 0, 0, 2, 0, 0, 2, 0, 0, 2]) });
	screens.vx = 1;
	world.step();
	assert.ok(Math.abs(screens.vx - shielded) < 1e-6, "A constant grid must preserve the shadow");
	world.setAir({ density: 2 });
	screens.setAerodynamics(true);
	screens.vx = 1;
	world.step();
	assert.ok(1 - screens.vx > 1.9 * (1 - shielded));
	const disks = world.createBody({
		x: 20,
		mass: 1,
		fixtures: [0, 3].map((localX) => ({ shape: gearbox.shapes.CIRCLE, radius: 1, localX })),
		aerodynamics: { selfShielding: true },
	});
	disks.vx = 1;
	world.step();
	const sheltered = disks.vx;
	disks.setAerodynamics(true);
	disks.vx = 1;
	world.step();
	assert.ok(1 - disks.vx > 1.8 * (1 - sheltered));
	// Independent 65,536-ray reference. The
	// rotating screens cross bilinear cells and a narrow local speed peak.
	world.clear();
	world.setGravity(0, 0);
	world.setTimeStep(0.0001);
	world.setAir({
		columns: 3,
		rows: 3,
		origin: { x: -1.5, y: -1.5 },
		spacing: 1.5,
		samples: new Float32Array([
			4, -2, 2, -1, 3, 1, -2, 1, 2, 5, 1, 3, -4, -3, 0.5, 2, 3, 1, -2, 4, 2, 4, 2, 1, -1, 1, 2,
		]),
	});
	const spinning = world.createBody({
		mass: 1,
		angularDamping: 0,
		fixtures: [0, 2].map((localX) => ({ shape: BOX, width: 0.25, height: 2, localX, localY: 0.2 * localX })),
		aerodynamics: {
			selfShielding: true,
			speedCurve: {
				unit: "m/s",
				points: [
					{ speed: 4.875, drag: 0 },
					{ speed: 5, drag: 8 },
					{ speed: 5.125, drag: 0 },
				],
			},
		},
	});
	spinning.x = 0.12;
	spinning.y = 0;
	spinning.r = 0.71;
	spinning.rs = 3;
	world.bodyFloats.set(spinning.index, BODY_INV_INERTIA_OFFSET, 1);
	world.step();
	assert.ok(Math.hypot(spinning.vx * 1e4 - 3.743035, spinning.vy * 1e4 - 3.217246) < 0.005);
	assert.ok(Math.abs((spinning.rs - 3) * 1e4 + 4.629794) < 0.005);
	world.setTimeStep(0.01);
	// A centered ballast fixture leaves the exposed disk convex. Match inertia
	// in autoMotion so the two bodies must follow the same pressure trajectory.
	const ballastDisk = { shape: CIRCLE, radius: 1 };
	const bare = autoMotion([ballastDisk], 4, 3, false, true);
	const loaded = autoMotion([ballastDisk, { shape: BOX, width: 1, height: 1 }], 4, 3, false, true);
	for (let i = 0; i < 3; ++i) assert.ok(Math.abs(bare[i] - loaded[i]) < 1e-6);
} finally {
	world.destroy();
}
console.log("Aerodynamics web API passed");
