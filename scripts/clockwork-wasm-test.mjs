// Run the real showcase callbacks with the shipped single-threaded WASM engine.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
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

const showcase = await build({
	entryPoints: [fileURLToPath(new URL("../site/examples/showcase/clockwork.ts", import.meta.url))],
	bundle: true,
	write: false,
	format: "esm",
	plugins: [
		{
			name: "use-shipped-engine",
			setup(builder) {
				builder.onResolve({ filter: /^gearbox2d$/ }, () => ({
					path: new URL("../dist/js/gearbox.js", import.meta.url).href,
					external: true,
				}));
			},
		},
	],
});
const { clockworkExample } = await import(
	"data:text/javascript;base64," + Buffer.from(showcase.outputFiles[0].contents).toString("base64")
);

// Start half a beat before midnight so all three pointers cross twelve.
// Freeze civil time thereafter. Only simulated pendulum crossings can release teeth.
const RealDate = Date;
const initial = new RealDate(2026, 0, 1, 23, 59, 59, 500);
globalThis.Date = class extends RealDate {
	constructor() {
		super(initial.getTime());
	}
};
const world = gearbox.createWorld();
try {
	const dt = 1 / 60;
	world.setTimeStep(dt);
	clockworkExample.init(world);
	const shafts = [];
	let wheel;
	world.iterateBodies((body) => {
		if (body.type === gearbox.bodyTypes.KINEMATIC_OBJECT) wheel = body;
		if (body.type !== gearbox.bodyTypes.DYNAMIC_OBJECT) return;
		const blade = body.fixtures.find((f) => f.shape === gearbox.shapes.BOX && f.height > 1);
		if (blade) shafts.push({ body, blade });
	});
	shafts.sort((a, b) => b.blade.height - a.blade.height);
	assert.equal(shafts.length, 3);
	const periods = [60, 3600, 43200];
	const peak = [0, 0, 0];
	const seconds = process.argv.includes("--soak") ? 43205 : 600;
	for (let step = 0; step <= seconds * 60; step++) {
		if (step > 0) {
			world.step();
			clockworkExample.tick(world, dt);
		}
		// Sample the dwell between releases, allowing time for the tooth to advance.
		if (step % 60 !== 0) continue;
		for (const [i, { body, blade }] of shafts.entries()) {
			const angle = body.r + blade.localR;
			const expected = (2 * Math.PI * (step / 60 - 1)) / periods[i];
			const delta = angle - expected;
			const error = (Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) * periods[i]) / (2 * Math.PI);
			peak[i] = Math.max(peak[i], error);
			assert.ok(error < 0.1, `hand period ${periods[i]} at ${step / 60}s: ${error}s error`);
		}
	}
	console.log("Peak settled hand errors (seconds, minutes, hours), in seconds:", peak);

	// Remove the restoring force and stop the bob. The train must
	// receive no further ticks even though the simulation continues stepping.
	world.setGravity(0, 0);
	world.iterateBodies((body) => {
		body.vx = 0;
		body.vy = 0;
		body.rs = 0;
	});
	const held = wheel.r;
	for (let i = 0; i < 240; i++) {
		world.step();
		clockworkExample.tick(world, dt);
	}
	assert.ok(Math.abs(wheel.r - held) < 0.001, "stationary pendulum holds the escape wheel");
} finally {
	clockworkExample.cleanup(world);
	world.destroy();
	globalThis.Date = RealDate;
}
