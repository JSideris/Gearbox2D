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
	entryPoints: [fileURLToPath(new URL("../site/examples/showcase/homebound-flight.ts", import.meta.url))],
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
const { createFlight, sideLimit, landingLimit } = await import(
	"data:text/javascript;base64," + Buffer.from(showcase.outputFiles[0].contents).toString("base64")
);
const world = gearbox.createWorld();
const dt = 1 / 60;
world.setTimeStep(dt);
const existing = () => {};
world.onCollisionStart = existing;
function run(wind, scenario) {
	const flight = createFlight(world, wind),
		s = flight.state;
	function step(count, steer = 0) {
		for (let i = 0; i < count; i++) {
			world.step();
			flight.tick(dt, steer);
		}
	}
	function untilDone(steer = 0) {
		for (let i = 0; i < 60 * 90 && s.outcome === "flying"; i++) step(1, steer);
		assert.notEqual(s.outcome, "flying", "flight must resolve");
		const ended = s.ended,
			stage = s.stage;
		flight.stage();
		step(10);
		assert.equal(s.stage, stage);
		assert.equal(s.ended, ended, "terminal transition fires once");
	}
	try {
		step(120);
		assert.equal(s.stage, 0);
		assert.ok(Math.abs(s.pod.y + 8.19) < 0.1);
		flight.stage();
		scenario(s, flight.stage, step, untilDone);
	} finally {
		flight.cleanup();
		assert.equal(world.world.getBodyCount(), 0);
		assert.equal(world.onCollisionStart, existing);
	}
}
try {
	for (const wind of [-4, 4])
		run(wind, (s, stage, step, untilDone) => {
			const mass = s.booster.mass;
			step(370);
			assert.equal(s.stage, 1, "fuel exhaustion must not skip MECO");
			assert.equal(s.fuel, 0);
			assert.equal(s.throttle, 0);
			assert.ok(s.booster.mass < mass && s.pod.vy < 0 && s.pod.y < -100);
			assert.ok(s.q > sideLimit && s.sideLoad < sideLimit, "aligned high Q is survivable");
			stage();
			step(20);
			const gap = s.booster.y - s.service.y;
			stage();
			step(30);
			assert.ok(s.booster.y - s.service.y > gap);
			stage();
			step(420);
			assert.ok(s.pod.vy > 0);
			stage();
			const drogue = s.chute;
			assert.ok(drogue);
			step(180);
			stage();
			assert.ok(s.chute && s.chute !== drogue);
			untilDone();
			assert.equal(s.outcome, "safe");
			assert.ok(s.wet > 0 && s.impactSpeed <= landingLimit);
			assert.ok(s.impactX * wind > 0, "wind changes the landing site");
			assert.equal(s.chute, undefined);
		});
	run(4, (s, stage, step, untilDone) => {
		step(240);
		assert.ok(s.sideLoad < sideLimit);
		untilDone(1);
		assert.equal(s.outcome, "breakup");
		assert.ok(s.sideLoad >= sideLimit);
		assert.equal(s.throttle, 0);
	});
	run(4, (s, stage, step, untilDone) => {
		step(90);
		step(12, 1);
		step(210);
		stage();
		const remaining = s.fuel;
		step(30);
		assert.ok(remaining > 0 && remaining < 1);
		assert.equal(s.fuel, remaining);
		stage();
		step(30);
		stage();
		untilDone();
		assert.equal(s.outcome, "impact");
		assert.ok(s.wet > 0 && s.impactSpeed > landingLimit, "unprotected water impact uses incoming speed");
	});
	run(0, (s, stage, step, untilDone) => {
		step(120);
		stage();
		untilDone();
		assert.equal(s.outcome, "impact", "return to launch pad without separating");
		assert.equal(s.wet, 0);
	});
	console.log("Homebound WASM flight regressions passed");
} finally {
	world.destroy();
}
