// Point the first argument at an npm prefix containing the website's pinned peers.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { createServer } from "vite";

const [prefix, seedCount = "12"] = process.argv.slice(2);
if (!prefix) throw new Error("Usage: node log-pile-peers.mjs <npm-prefix> [seed-count]");
const require = createRequire(resolve(prefix, "package.json"));
const box2d = await require("box2d-wasm/dist/umd/Box2D.simd.js")({
	wasmBinary: readFileSync(require.resolve("box2d-wasm/dist/umd/Box2D.simd.wasm")),
});
globalThis.window = { Matter: require("matter-js"), p2: require("p2/build/p2.js"), Box2D: () => box2d };
const server = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: "silent" });
const { fillStacks, STACK_BODY_COUNT } = await server.ssrLoadModule("/benchmarks/piles.ts");
console.log("engine,seed,full_sleep_step,awake_body_steps,sleep_disabled_rms_mps_steps_60_120");
try {
	for (const [engine, name] of [["box2d", "Box2DAdapter"], ["matter", "MatterAdapter"], ["p2", "P2Adapter"]]) {
		const module = await server.ssrLoadModule(`/utils/adapters/competitors/${engine}-adapter.ts`);
		for (let seed = 1; seed <= Number(seedCount); seed++) {
			let lastAwake = 0, awakeSteps = 0, speedSquared = 0;
			for (const sleep of [true, false]) {
				const adapter = new module[name]();
				await adapter.init();
				try {
					adapter.clear();
					if (sleep) adapter.enableSleeping?.();
					adapter.setGravity(0, 9.8);
					fillStacks({
						createBox(id, x, y, w, h, fixed, options) {
							adapter.createBox(id, x, y, w, h, fixed, { ...options, canSleep: sleep });
						},
					}, seed);
					for (let step = 1; step <= (sleep ? 600 : 120); step++) {
						adapter.step(1 / 60);
						if (!sleep && step < 60) continue;
						for (let id = 1; id <= STACK_BODY_COUNT; id++) {
							if (sleep) {
								if (!adapter.isBodySleeping(id)) {
									lastAwake = step;
									awakeSteps++;
								}
							} else {
								if (adapter.isBodySleeping(id)) throw new Error("Sleep-disabled control froze");
								const v = adapter.getVelocity(id);
								speedSquared += v.x * v.x + v.y * v.y;
							}
						}
					}
				} finally {
					adapter.clear();
					if (engine === "box2d") box2d.destroy(adapter.world);
				}
			}
			const rms = Math.sqrt(speedSquared / (61 * STACK_BODY_COUNT));
			console.log([engine, seed, lastAwake === 600 ? "" : lastAwake + 1, awakeSteps, rms].join(","));
		}
	}
} finally {
	await server.close();
}
