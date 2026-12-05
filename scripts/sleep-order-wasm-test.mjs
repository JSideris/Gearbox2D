import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Gearbox } from "../dist/js/gearbox.js";

const wasm = readFileSync(new URL("../dist/wasm/gearbox-module-st.wasm", import.meta.url));

async function simulate(extraWorld, removeBody) {
	const engine = new Gearbox();
	await engine.init({
		mode: "st",
		instantiateWasm(imports, done) {
			WebAssembly.instantiate(wasm, imports).then(({ instance }) => done(instance));
			return {};
		},
	});

	// Only the allocator history differs. The unused world is never stepped.
	const unused = extraWorld ? engine.createWorld() : null;
	const world = engine.createWorld();
	try {
		world.setGravity(0, 10);
		world.setTimeStep(1 / 40);
		const bodies = [];
		function box(x, y, floor = false) {
			const i = bodies.length;
			const body = world.createBody({
				id: i + 1,
				x,
				y,
				mass: floor ? 0 : 1,
				type: floor ? engine.bodyTypes.FIXED_OBJECT : engine.bodyTypes.DYNAMIC_OBJECT,
				linearDamping: 0,
				angularDamping: 0,
			});
			body.createFixture({
				shape: engine.shapes.BOX,
				width: floor ? 30 : 1 - 0.02 * (i % 3),
				height: floor ? 1 : 0.55 + 0.03 * (i % 4),
				restitution: 0,
				sFriction: 0.7,
				kFriction: 0.5,
			});
			bodies.push(body);
			return body;
		}

		// A slightly uneven pyramid settles, tips and wakes sleeping neighbors.
		box(0, 1, true);
		const spare = removeBody
			? world.createBody({ id: 100, x: 20, y: 0, mass: 1, type: engine.bodyTypes.DYNAMIC_OBJECT })
			: null;
		for (let row = 0; row < 3; row++) {
			for (let j = 0; j < 3 - row; j++) {
				box((j - (2 - row) / 2) * 1.1, -0.12 - 0.68 * row);
				if (spare && row === 0 && j === 0) world.removeBody(spare);
			}
		}
		const striker = box(0.13, -4.04);
		striker.vy = 4;
		striker.vx = 0.3;

		const frames = [];
		const asleep = new Set();
		let woke = false;
		for (let tick = 0; tick < 240; tick++) {
			world.step();
			frames.push(
				bodies.slice(1).map((b) => {
					if (b.isSleeping) asleep.add(b);
					else if (asleep.has(b)) woke = true;
					return [b.x, b.y, b.r, b.vx, b.vy, b.rs, b.isSleeping];
				}),
			);
		}
		assert.ok(woke, "The pyramid must exercise waking a sleeping body");
		return frames;
	} finally {
		world.destroy();
		unused?.destroy();
	}
}

for (const removeBody of [false, true]) {
	const reference = await simulate(false, removeBody);
	const perturbed = await simulate(true, removeBody);
	for (let tick = 0; tick < reference.length; tick++) {
		assert.deepEqual(
			perturbed[tick],
			reference[tick],
			`Unrelated world changed tick ${tick + 1} (removal ${removeBody})`,
		);
	}
}
console.log("Sleeping impact order checks passed");
