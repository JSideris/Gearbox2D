// Run the homepage machine with the shipped single-threaded WASM engine.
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

const bundle = await build({
	entryPoints: [fileURLToPath(new URL("../site/machine.ts", import.meta.url))],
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
const { createMachine, capacity } = await import(
	"data:text/javascript;base64," + Buffer.from(bundle.outputFiles[0].contents).toString("base64")
);
for (const full of [false, true]) {
	const m = createMachine();
	if (full) {
		// Feed spaced rows through the top, without spawning overlapping bodies.
		for (let i = 0; i < 90 * 60 && m.cargo.length < capacity; i++) {
			if (i % 15 === 0)
				for (const x of [6, 7, 8])
					if (m.cargo.every((b) => Math.hypot(b.x - x, b.y - 0.55) > 0.62)) m.drop(x, 0.55);
			m.step();
		}
		assert.equal(m.cargo.length, capacity);
		m.drop(8, 1);
		assert.equal(m.cargo.length, capacity);
	}
	const stages = m.cargo.map(() => 0);
	for (const direction of [-1, 1]) {
		if (direction > 0) m.reverse();
		for (let window = 0; window < 4; window++) {
			let trips = 0,
				rotation = 0,
				other = 0;
			for (let i = 0; i < 1800; i++) {
				m.step();
				rotation += (direction * m.wheel.rs) / 60;
				other -= (direction * m.pinion.rs) / 60;
				m.cargo.forEach((b, j) => {
					assert.ok(Number.isFinite(b.x + b.y));
					if (stages[j] === 0 && b.y > 7) stages[j] = 1;
					else if (stages[j] === 1 && b.x > 12 && b.y < 4) stages[j] = 2;
					else if (stages[j] === 2 && b.x < 9) stages[j] = 3;
					else if (stages[j] === 3 && b.y > 7) {
						trips++;
						stages[j] = 1;
					}
				});
			}
			// Cargo can bypass a stalled wheel. Require both circulation and sustained
			// net rotation in the requested direction during every 30-second interval.
			assert.ok(trips > 0, "Cargo should complete the circuit");
			assert.ok(
				rotation > 2 * Math.PI && other > 2 * Math.PI,
				"Both wheels should complete at least one net turn",
			);
			console.log(m.cargo.length, "cargo pieces", direction === 1 ? "forward" : "reverse", trips, "circuits");
		}
	}
	m.world.destroy();
}
