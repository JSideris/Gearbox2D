// Pass a baseline dist/ directory to compare the same scene against another ST WASM build.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

async function load(dist) {
	const { default: engine } = await import(pathToFileURL(resolve(dist, "js/gearbox.js")));
	const bytes = readFileSync(resolve(dist, "wasm/gearbox-module-st.wasm"));
	await engine.init({
		mode: "st",
		instantiateWasm(imports, done) {
			WebAssembly.instantiate(bytes, imports).then(({ instance }) => done(instance));
			return {};
		},
	});
	return engine;
}

const current = await load("dist");
const surfaceBench = process.argv.includes("--surfaces");
const population = surfaceBench ? 512 : 3000;
const cases = surfaceBench
	? [
			["silhouette", current, population, 0],
			["one body / four panels", current, 1, 4],
			["one panel each", current, population, 1],
			["four panels each", current, population, 4],
		]
	: [
			["disabled", current, 0],
			["30 enrolled", current, 30],
			["3000 enrolled", current, 3000],
		];
const grid = process.argv.includes("--grid");
const baseline = process.argv.slice(2).find((arg) => !arg.startsWith("--"));
if (baseline) cases.unshift(["baseline", await load(baseline), surfaceBench ? population : 0, 0]);
const times = new Map(cases.map(([name]) => [name, []]));
for (let round = 0; round < 8; ++round) {
	for (let j = 0; j < cases.length; ++j) {
		const [name, engine, enrolled, panelCount] = cases[(round + j) % cases.length];
		const world = engine.createWorld();
		try {
			world.setGravity(0, 0);
			world.setTimeStep(1 / 60);
			if (grid)
				world.setAir({
					columns: 2,
					rows: 2,
					origin: { x: 0, y: 0 },
					spacing: 480,
					samples: new Float32Array([0, 0, 1.225, 1, 0, 1.225, 0, -1, 1.225, 1, -1, 1.225]),
				});
			const surfaces = Array.from({ length: panelCount || 0 }, (_, i) => ({
				x: 0.4,
				y: 0.1 * i,
				normalAngle: i * 0.7,
				area: 1 / panelCount,
			}));
			for (let i = 0; i < population; ++i) {
				world.createBody({
					x: (i % 60) * 8,
					y: Math.floor(i / 60) * 8,
					r: i % 6,
					shape: engine.shapes.BOX,
					width: 1,
					height: 0.25,
					mass: 5,
					vx: 1,
					canSleep: false,
					linearDamping: 0,
					aerodynamics:
						panelCount && i < enrolled
							? { surfaces }
							: (surfaceBench || i < enrolled) &&
								(engine === current ? { surfaces: "silhouette" } : true),
				});
			}
			for (let i = 0; i < 25; ++i) world.step();
			const start = performance.now();
			for (let i = 0; i < 100; ++i) world.step();
			times.get(name).push((performance.now() - start) / 100);
		} finally {
			world.destroy();
		}
	}
}
console.log(grid ? "Grid" : "Uniform air", population, "awake boxes, ST WASM, 100 steps per sample, ms/step");
for (const [name, values] of times) {
	values.sort((a, b) => a - b);
	console.log(
		name,
		"median",
		((values[3] + values[4]) / 2).toFixed(3),
		"range",
		values[0].toFixed(3),
		"–",
		values.at(-1).toFixed(3),
	);
}
