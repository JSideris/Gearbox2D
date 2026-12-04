// Two free disks in compatible rigid rotation. No work is supplied after initialization.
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

for (const mode of ["hinge only", "point only", "two hinges", "hinge and point"]) {
	const world = gearbox.createWorld();
	try {
		world.setGravity(0, 0);
		world.setTimeStep(1 / 60);
		const disks = [-0.5, 0.5].map((x, i) => {
			const b = world.createBody({ id: i + 1, x, y: 0, mass: 1, linearDamping: 0, angularDamping: 0 });
			b.createFixture({ id: i + 1, shape: gearbox.shapes.CIRCLE, radius: 0.5, maskBits: 0 });
			b.vy = x;
			b.rs = 1;
			return b;
		});
		const [a, b] = disks;
		if (mode !== "point only") world.createHingeJoint(a, b, { id: 1, worldAnchor: { x: -0.5, y: 0 } });
		const right = { id: 2, worldAnchor: { x: 0.5, y: 0 } };
		if (mode === "two hinges") world.createHingeJoint(a, b, right);
		else if (mode !== "hinge only") world.createDistanceJoint(a, b, { ...right, length: 0 });
		// Each uniform disk has I = m r² / 2 = 0.125 kg m².
		const energy = () => disks.reduce((sum, p) => sum + 0.5 * (p.vx ** 2 + p.vy ** 2 + 0.125 * p.rs ** 2), 0);
		const initial = energy();
		let peak = initial,
			peakStep = 0;
		for (let step = 1; step <= 180; step++) {
			world.step();
			const current = energy();
			if (!Number.isFinite(current)) throw Error("Non-finite kinetic energy");
			if (current > peak) {
				peak = current;
				peakStep = step;
			}
		}
		console.log({ mode, initial, peak, peakStep });
		if (initial !== 0.375 || peak > initial * 1.01) process.exitCode = 1;
	} finally {
		world.destroy();
	}
}
