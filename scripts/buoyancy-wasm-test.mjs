import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import gearbox from "../dist/js/gearbox.js";

const binary = readFileSync(new URL("../dist/wasm/gearbox-module-st.wasm", import.meta.url));
await gearbox.init({
	mode: "st",
	instantiateWasm(imports, done) {
		WebAssembly.instantiate(binary, imports).then(({ instance }) => done(instance));
		return {};
	},
});
const world = gearbox.createWorld();
const water = { surfacePoint: { x: 0, y: 0 } };
const spec = { shape: gearbox.shapes.BOX, width: 2, height: 1, mass: 500, y: -0.25, buoyancy: true };
try {
	world.setGravity(0, 9.81);
	world.setWater(water);
	const box = world.createBody(spec);
	world.step();
	assert.equal(box.submersion.area, 0.5);
	assert.equal(box.submersion.center.y, 0.125);
	assert.ok(Math.abs(box.vy) < 1e-6);
	for (let i = 0; i < 180; ++i) world.step();
	assert.equal(box.isSleeping, true);
	for (let i = 0; i < 5; ++i) {
		world.step();
		assert.equal(box.isSleeping, true);
	}
	assert.throws(() => world.setWater({ ...water, density: NaN }));
	assert.throws(() => box.setBuoyancy({ depth: 0 }));
	box.setBuoyancy({ depth: 2 });
	world.step();
	assert.equal(box.submersion.volume, 1);
	assert.ok(box.vy < 0);
	box.clearBuoyancy();
	assert.equal(box.submersion.center, null);
	assert.throws(() => box.setBuoyancy({ hull: [{ x: 0, y: 0 }] }));
	const count = world.world.getBodyCount();
	assert.throws(() => world.createBody({ ...spec, fixtures: [{ shape: gearbox.shapes.CIRCLE, radius: 1 }] }));
	assert.equal(world.world.getBodyCount(), count);
	world.removeBody(box);
	world.clear();
	world.createBody(spec);
	assert.throws(() => box.setBuoyancy(true));
} finally {
	world.destroy();
}

const tank = gearbox.createWorld();
try {
	const { BOX, AABB, CIRCLE, POINT } = gearbox.shapes;
	tank.setGravity(0, 9.81);
	tank.setWater(water);
	const test = tank.createBody({
		y: 3,
		r: Math.PI / 2,
		mass: 8000,
		buoyancy: true,
		fixtures: [
			{ shape: AABB, width: 2, height: 1 },
			{ shape: POINT },
			{ shape: CIRCLE, radius: 1, localX: 2, isSensor: true },
		],
	});
	tank.step();
	assert.equal(test.submersion.area, 2);
	test.fixtures[0].height = 2;
	tank.step();
	assert.equal(test.submersion.area, 4);
	test.fixtures[0].isSensor = true;
	tank.step();
	assert.equal(test.submersion.center, null);
	test.setBuoyancy({
		hull: [
			{ x: 0, y: 0 },
			{ x: 1, y: 0 },
			{ x: 0, y: 1 },
		],
	});
	tank.step();
	assert.equal(test.submersion.area, 0.5);
	// A convex collision polygon can have redundant vertices along a flat side.
	const splitEdge = tank.createBody({
		x: 10,
		y: 3,
		buoyancy: true,
		fixtures: [
			{
				shape: gearbox.shapes.POLYGON,
				vertices: [
					{ x: -1, y: -1 },
					{ x: 0, y: -1 },
					{ x: 1, y: -1 },
					{ x: 1, y: 1 },
					{ x: -1, y: 1 },
				],
			},
		],
	});
	tank.step();
	assert.equal(splitEdge.submersion.area, 4);
	tank.removeBody(test);
	const floor = tank.createBody({
		type: gearbox.bodyTypes.FIXED_OBJECT,
		x: 0,
		y: 4,
		shape: BOX,
		width: 5,
		height: 0.5,
		restitution: 0,
	});
	const heavy = tank.createBody({ ...spec, mass: 4000, y: 2, restitution: 0 });
	for (let i = 0; i < 480; i++) tank.step();
	assert.ok(Math.abs(heavy.y - (floor.y - 0.75)) < 0.04);
	assert.equal(heavy.submersion.area, 2);
	assert.ok(Math.abs(heavy.vy) < 0.05);
} finally {
	tank.destroy();
}
console.log("Buoyancy draft, diagnostics, hull edits, lifecycle and floor contact passed");

const crossing = gearbox.createWorld();
try {
	crossing.setGravity(0, 9.81);
	assert.equal(crossing.world.setWater(0, 0, 1000), true, "legacy three-argument WASM binding");
	crossing.setAir({ density: 0 });
	crossing.setWater({ ...water, drag: true, velocity: { x: 2, y: 0 } });
	assert.throws(() => crossing.setWater({ ...water, drag: true, velocity: { x: NaN, y: 0 } }));
	const box = crossing.createBody({ ...spec, aerodynamics: true });
	crossing.step();
	assert.equal(box.submersion.volume, 0.5);
	assert.ok(Math.abs(box.vy) < 1e-6, "buoyancy still balances weight");
	assert.ok(box.vx > 0 && box.vx < 2, "current accelerates the submerged portion");
	assert.ok(box.rs < 0, "force acts below the center of mass");
} finally {
	crossing.destroy();
}

// Two aligned disks, half immersed. The upstream disk shelters the
// downstream wet half. Its horizontal pressure integral is 2/3.
const sheltered = gearbox.createWorld();
try {
	sheltered.setGravity(0, 1);
	sheltered.setTimeStep(0.0001);
	sheltered.setAir({ density: 0 });
	sheltered.setWater({ ...water, density: 2, drag: true, velocity: { x: 1, y: 0 } });
	const pair = sheltered.createBody({
		fixtures: [0, 3].map((localX) => ({ shape: gearbox.shapes.CIRCLE, localX, radius: 1 })),
		mass: 1,
		aerodynamics: { selfShielding: true },
	});
	sheltered.step();
	assert.ok(Math.abs(pair.vx / 0.0001 - 2 / 3) < 0.02, "only one wet half disk receives pressure");
} finally {
	sheltered.destroy();
}
