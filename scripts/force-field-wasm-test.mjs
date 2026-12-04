import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import gearbox from "../dist/js/gearbox.js";

const wasmBinary = readFileSync(new URL("../dist/wasm/gearbox-module-st.wasm", import.meta.url));
await gearbox.init({
	mode: "st",
	wasmBinary,
	instantiateWasm(imports, done) {
		WebAssembly.instantiate(wasmBinary, imports).then(({ instance }) => done(instance));
		return {};
	},
});

const world = gearbox.createWorld();
const box = { shape: "box", minX: -3, minY: -1, maxX: 3, maxY: 1 };
const circle = { shape: "circle", x: 0, y: 0, radius: 1 };
const push = { region: box, force: { x: 16, y: 0 } };
const field = world.createForceField(push);
try {
	world.setTimeStep(0.125);
	world.setGravity(0, 0);
	const body = world.createBody({
		mass: 2,
		linearDamping: 0,
		shape: gearbox.shapes.CIRCLE,
		radius: 0.1,
		categoryBits: 2,
	});
	world.step();
	assert.equal(body.vx, 1);
	field.update({ region: circle, force: { x: 0, y: 8 }, mask: 2 });
	body.applyForce(8, 0);
	world.step();
	assert.equal(body.vx, 1.5);
	assert.equal(body.vy, 0.5);
	field.remove();
	world.step();
	assert.equal(body.vy, 0.5);
	const stale = world.createForceField(push);
	world.clear();
	const live = world.createForceField(push);
	assert.throws(() => stale.update(push));
	stale.remove();
	live.update(push);
} finally {
	world.destroy();
}
assert.throws(() => field.update(push));
console.log("Force field lifecycle and integration passed");
