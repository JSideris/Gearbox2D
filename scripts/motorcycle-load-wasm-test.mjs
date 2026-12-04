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
	entryPoints: [fileURLToPath(new URL("../site/examples/showcase/motorcycle.ts", import.meta.url))],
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
const { motorcycleExample } = await import(
	"data:text/javascript;base64," + Buffer.from(showcase.outputFiles[0].contents).toString("base64")
);
globalThis.window = new EventTarget();
globalThis.document = { getElementById: () => new EventTarget() };

// Terrain triangles are in world coordinates. Only the upper edge of
// each strip is rideable. Ignore the buried diagonal and vertical seams.
const edges = new WeakMap();
function ridingEdge(fixture) {
	if (!edges.has(fixture)) {
		const [a, b, c] = fixture.vertices;
		// The upper triangle has its vertical edge on the right.
		edges.set(fixture, b.x === c.x ? [a, b] : null);
	}
	return edges.get(fixture);
}
function wheelOverlap(wheel, world) {
	let deepest = 0;
	const radius = wheel.fixtures[0].radius;
	world.iterateBodies((terrain) => {
		if (terrain.type !== gearbox.bodyTypes.FIXED_OBJECT) return;
		for (const fixture of terrain.fixtures) {
			const edge = ridingEdge(fixture);
			if (!edge) continue;
			const [a, b] = edge;
			if (wheel.x < a.x - radius || wheel.x > b.x + radius) continue;
			const dx = b.x - a.x,
				dy = b.y - a.y;
			const t = Math.max(0, Math.min(1, ((wheel.x - a.x) * dx + (wheel.y - a.y) * dy) / (dx * dx + dy * dy)));
			deepest = Math.max(deepest, radius - Math.hypot(wheel.x - a.x - t * dx, wheel.y - a.y - t * dy));
		}
	});
	return deepest;
}

function compression(spring) {
	const a = spring.bodyA.localToWorld(spring.localAnchorA);
	const b = spring.bodyB.localToWorld(spring.localAnchorB);
	return Math.max(0, spring.length - Math.hypot(a.x - b.x, a.y - b.y));
}

function run(label, key) {
	const world = gearbox.createWorld();
	try {
		const dt = 1 / 60;
		world.setTimeStep(dt);
		motorcycleExample.init(world);
		const rear = world.getBodyById(7);
		const front = world.getBodyById(13);
		const rearSpring = world.getJointById(6);
		const frontSpring = world.getJointById(12);
		function sample(steps) {
			const peaks = { rearOverlap: 0, frontOverlap: 0, rearCompression: 0, frontCompression: 0 };
			for (let i = 0; i < steps; i++) {
				world.step();
				motorcycleExample.tick(world, dt);
				peaks.rearOverlap = Math.max(peaks.rearOverlap, wheelOverlap(rear, world));
				peaks.frontOverlap = Math.max(peaks.frontOverlap, wheelOverlap(front, world));
				peaks.rearCompression = Math.max(peaks.rearCompression, compression(rearSpring));
				peaks.frontCompression = Math.max(peaks.frontCompression, compression(frontSpring));
			}
			return peaks;
		}
		const landing = sample(120);
		const idle = sample(60);
		const start = rear.x;
		window.dispatchEvent(Object.assign(new Event("keydown"), { code: key }));
		const driving = sample(420);
		console.log(label, { landing, idle, driving, rearTravel: rear.x - start });
		// Allow 2 micrometres of float32 settling error at the 16 mm penetration slop.
		assert.ok(idle.rearOverlap > 0 && idle.rearOverlap <= 0.016 + 0.000002, "settled tire supports the rear");
		assert.ok(idle.rearCompression > 0, "settled suspension carries load");
		assert.ok(key === "KeyD" ? rear.x > 15 : rear.x < 0, "drive reaches the next terrain feature");
		for (const overlap of [driving.rearOverlap, driving.frontOverlap]) {
			assert.ok(overlap < rear.fixtures[0].radius / 10, `${label}: excessive tire overlap ${overlap} m`);
		}
	} finally {
		motorcycleExample.cleanup(world);
		world.destroy();
	}
}

run("forward", "KeyD");
run("reverse", "KeyA");

// Force chunk eviction and revisit the same stretches in reverse. Check
// actual collision geometry, including the seams between streamed chunks.
const world = gearbox.createWorld();
try {
	motorcycleExample.init(world);
	const chassis = world.getBodyById(1);
	let initial;
	for (const x of [5, 21, 101, 197, -101, 5]) {
		chassis.x = x;
		motorcycleExample.tick(world, 1 / 60);
		const segments = [];
		world.iterateBodies((body) => {
			if (body.type === gearbox.bodyTypes.FIXED_OBJECT)
				for (const fixture of body.fixtures) {
					const edge = ridingEdge(fixture);
					if (edge) segments.push(edge);
				}
		});
		segments.sort(([a], [b]) => a.x - b.x);
		assert.ok(segments[0][0].x < x - 20 && segments.at(-1)[1].x > x + 20);
		for (let i = 1; i < segments.length; i++)
			assert.deepEqual(segments[i - 1][1], segments[i][0], "continuous trail");
		initial ??= segments;
		assert.equal(segments.length, initial.length, "bounded terrain window");
		if (x === 5) assert.deepEqual(segments, initial, "return trip restores the same trail");
	}
} finally {
	motorcycleExample.cleanup(world);
	world.destroy();
}

const ride = gearbox.createWorld();
const space = (repeat = false) =>
	window.dispatchEvent(Object.assign(new Event("keydown", { cancelable: true }), { code: "Space", repeat }));
try {
	ride.setTimeStep(1 / 60);
	motorcycleExample.init(ride);
	const bike = ride.getBodyById(1);
	function advance(n) {
		for (let i = 0; i < n; i++) {
			ride.step();
			motorcycleExample.tick(ride, 1 / 60);
		}
	}
	assert.equal(space(), false, "Space cancels page scrolling");
	advance(1);
	let momentum = 0;
	ride.iterateBodies((body) => {
		if (body.type !== gearbox.bodyTypes.FIXED_OBJECT) momentum += body.mass * body.vy;
	});
	assert.ok(momentum > 0, "airborne bike assembly falls before landing");
	advance(180);
	space(true);
	advance(1);
	assert.ok(Math.abs(bike.vy) < 0.1, "holding Space cannot trigger a jump");
	space();
	advance(1);
	assert.ok(bike.vy < -3, "grounded jump lifts the bike");
	advance(15);
	const rising = bike.vy;
	space();
	advance(1);
	assert.ok(bike.vy > rising, "airborne press cannot add lift");
	advance(150);
	space();
	advance(1);
	assert.ok(bike.vy < -3, "landing restores jump");
} finally {
	motorcycleExample.cleanup(ride);
	ride.destroy();
}
assert.equal(space(), true, "leaving the example releases Space");
