// Two production ST binaries, identical JS bindings, alternating fresh worlds.
import { readFileSync } from "node:fs";
import { createServer } from "vite";
import { Gearbox } from "../../dist/js/gearbox.js";

const paths = process.argv.slice(2);
if (paths.length !== 2) throw new Error("Supply the before and after .wasm paths");
const engines = [];
for (const path of paths) {
	const engine = new Gearbox();
	const wasm = readFileSync(path);
	await engine.init({
		mode: "st",
		instantiateWasm(imports, done) {
			WebAssembly.instantiate(wasm, imports).then(({ instance }) => done(instance));
			return {};
		},
	});
	engines.push(engine);
}
const server = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: "silent" });
const { GearboxAdapter } = await server.ssrLoadModule("/utils/adapters/gearbox-adapter.ts");
const { fillStacks, fillHighDensity, pileRandom } = await server.ssrLoadModule("/benchmarks/piles.ts");
await server.close();
console.log("scene,sleep,seed,steps,before_ms,after_ms,before_cpu_ms,after_cpu_ms");
for (const [scene, sleep, steps] of [
	["stacks", false, 1200],
	["density", false, 300],
	["columns", false, 240],
	["stacks", true, 600],
]) {
	for (let seed = 9; seed <= 36; seed++) {
		const wall = [],
			cpu = [];
		for (const arm of seed % 2 ? [0, 1] : [1, 0]) {
			const engine = engines[arm];
			const world = engine.createWorld();
			try {
				const adapter = new GearboxAdapter(world, engine);
				await adapter.init();
				if (scene === "stacks") fillStacks(adapter, seed);
				else if (scene === "columns") {
					const random = pileRandom(seed);
					const options = {
						restitution: 0.3,
						sFriction: 0.5,
						kFriction: 0.3,
						linearDamping: 0,
						angularDamping: 0,
					};
					adapter.createBox("ground", 0, 5, 32, 1, true, options);
					for (let i = 0; i < 120; i++) {
						const x = 4 * Math.floor(i / 15) - 14 + (random() - 0.5) * 0.12;
						adapter.createBox(i + 1, x, 3.8 - (i % 15) * 0.65, 0.9, 0.5, false, options);
					}
				} else fillHighDensity(adapter, seed);
				if (!sleep)
					world.iterateBodies((body) => {
						body.canSleep = false;
					});
				const cpuStart = process.cpuUsage();
				const start = performance.now();
				for (let i = 0; i < steps; i++) adapter.step(1 / 60);
				wall[arm] = performance.now() - start;
				const used = process.cpuUsage(cpuStart);
				cpu[arm] = (used.user + used.system) / 1000;
			} finally {
				world.destroy();
			}
		}
		if (seed >= 13) console.log([scene, Number(sleep), seed, steps, ...wall, ...cpu].join(","));
	}
}
