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
const baseline = process.argv[2] ? await load(process.argv[2]) : null;
const cases = [];
function add(name, engine, count = 0, kind = "BOX", immersion = "partial", water = true) {
	cases.push({ name, engine, count, kind, immersion, water, samples: [] });
}
if (baseline) {
	add("baseline A", baseline, 0, "BOX", "partial", false);
	add("baseline B", baseline, 0, "BOX", "partial", false);
}
add("disabled", current, 0, "BOX", "partial", false);
add("empty water", current);
add("30 boxes crossing", current, 30);
for (const kind of ["POLYGON", "CIRCLE", "ELLIPSE", "CAPSULE"]) {
	add(kind + " control", current, 0, kind);
	for (const immersion of ["dry", "full", "partial"]) add(kind + " " + immersion, current, 3000, kind, immersion);
}
add("CAPSULE end cut", current, 3000, "CAPSULE", "cap");
const vertices = [
	{ x: -1, y: -0.5 },
	{ x: 1, y: -0.5 },
	{ x: 1, y: 0.5 },
	{ x: -1, y: 0.5 },
];
function measure({ engine, count, kind, immersion, water }) {
	const world = engine.createWorld();
	try {
		// Use small nonzero gravity to keep stable immersion
		// throughout the timed window. Compare identical paths for each shape.
		world.setGravity(0, 0.001);
		world.setTimeStep(1 / 60);
		if (water) world.setWater({ surfacePoint: { x: 0, y: 0 } });
		const round = kind === "CAPSULE" || kind === "CIRCLE";
		const dimensions = round ? { radius: 0.5, height: 2 } : { width: 2, height: 1 };
		const area = { BOX: 2, POLYGON: 2, CIRCLE: Math.PI / 4, ELLIPSE: Math.PI / 2, CAPSULE: 1 + Math.PI / 4 }[kind];
		let bodies = [];
		for (let i = 0; i < 3000; ++i) {
			const body = world.createBody({
				x: 3 * i,
				y: immersion === "dry" ? -3 : immersion === "full" ? 3 : immersion === "cap" ? -0.65 : 0,
				r: 0.37,
				mass: area * 1000,
				shape: engine.shapes[kind],
				...dimensions,
				vertices,
				canSleep: false,
				linearDamping: 0,
				buoyancy: i < count,
			});
			if (i < count) bodies.push(body);
		}
		for (let i = 0; i < 25; ++i) world.step();
		const start = performance.now();
		for (let i = 0; i < 100; ++i) world.step();
		const elapsed = (performance.now() - start) / 100;
		for (const body of bodies) {
			const a = body.submersion.area;
			if (!(immersion === "dry" ? a === 0 : immersion === "full" ? Math.abs(a - area) < 1e-5 : a > 0 && a < area))
				throw Error("Body left " + immersion + " class: " + a);
		}
		return elapsed;
	} finally {
		world.destroy();
	}
}

const rounds = 9;
for (let r = 0; r < rounds; ++r) {
	for (let j = 0; j < cases.length; ++j) {
		const index = (r * 5 + (r % 2 ? cases.length - 1 - j : j)) % cases.length;
		const c = cases[index];
		c.samples.push(measure(c));
	}
}
for (const c of cases) c.samples.sort((a, b) => a - b);
console.log("3000 awake bodies · ST WASM · 9 interleaved rounds · 25 warmup + 100 measured steps");
console.log("case | median ms/step | min–max | delta vs control");
for (const c of cases) {
	const control = cases.find((x) => x.name === c.kind + " control") ?? cases[0];
	console.log(
		c.name,
		"|",
		c.samples[4].toFixed(3),
		"|",
		c.samples[0].toFixed(3),
		"–",
		c.samples[8].toFixed(3),
		"|",
		((c.samples[4] / control.samples[4] - 1) * 100).toFixed(1) + "%",
	);
}
