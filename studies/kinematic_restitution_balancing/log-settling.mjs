// Run from the repository root. CSV goes to stdout.
import { createServer } from "vite";
import gearbox from "./settling-world.mjs";
const server = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: "silent" });
const { GearboxAdapter } = await server.ssrLoadModule("/utils/adapters/gearbox-adapter.ts");
const { fillHighDensity, fillStacks } = await server.ssrLoadModule("/benchmarks/piles.ts");
await server.close();
const perFrame = process.argv.includes("--frames");
const [scene = "stacks", seeds = "6", seconds = "30", e = "0.3", sleep = "1", timingRepeat] = process.argv.slice(2).filter((arg) => arg !== "--frames");
console.log(
	timingRepeat !== undefined
		? "repeat,scene,seed,krb,sleeping,total_step_ms"
		: "scene,seed,restitution,sleep_enabled,krb,second,sleeping,awake_body_steps,rms_speed,max_speed,escaped,max_floor_overlap,mean_height,step_ms",
);
for (let seed = 1; seed <= Number(seeds); seed++) {
	const first = (seed + Number(timingRepeat ?? 0)) % 2;
	for (const krb of [first, 1 - first]) {
		const world = gearbox.createWorld();
		try {
			const adapter = new GearboxAdapter(world, gearbox, { krb: !!krb });
			await adapter.init();
			if (scene === "density") fillHighDensity(adapter, seed);
			else if (scene === "stacks") fillStacks(adapter, seed, Number(e));
			else if (scene === "disk") {
				const material = { restitution: Number(e), linearDamping: 0, angularDamping: 0 };
				adapter.createBox("ground", 0, 5, 16, 1, true, material);
				adapter.createCircle(1, 0, 3.8, 0.2, false, material);
			} else throw Error("Unknown scene");
			const n = { density: 500, stacks: 40, disk: 1 }[scene];
			const bodies = Array.from({ length: n }, (_, i) => world.getBodyById(i + 1));
			if (sleep === "0") for (const b of bodies) b.canSleep = false;
			if (timingRepeat !== undefined) {
				const start = performance.now();
				for (let step = 0; step < Number(seconds) * 60; step++) adapter.step(1 / 60);
				const elapsed = performance.now() - start;
				console.log(
					[
						timingRepeat,
						scene,
						seed,
						krb,
						bodies.filter((b) => b.isSleeping).length,
						elapsed.toFixed(3),
					].join(","),
				);
				continue;
			}
			let awakeSteps = 0,
				elapsed = 0;
			for (let step = 0; step <= Number(seconds) * 60; step++) {
				if (step) {
					const start = performance.now();
					adapter.step(1 / 60);
					elapsed += performance.now() - start;
				}
				let asleep = 0;
				for (const b of bodies) if (b.isSleeping) asleep++;
				if (step) awakeSteps += n - asleep;
				if (!perFrame && step % 60) continue;
				const speeds = bodies.map((b) => Math.hypot(b.vx, b.vy));
				const escaped = bodies.filter((b) => Math.abs(b.x) > (scene === "density" ? 6 : 8) || b.y > 5.5).length;
				const floorOverlap = Math.max(
					0,
					...bodies.map((b) => {
						const halfHeight =
							scene === "stacks" ? 0.45 * Math.abs(Math.sin(b.r)) + 0.25 * Math.abs(Math.cos(b.r)) : 0.2;
						return b.y + halfHeight - 4.5;
					}),
				);
				const meanHeight = bodies.reduce((sum, b) => sum + 4.5 - b.y, 0) / n;
				console.log(
					[
						scene,
						seed,
						scene === "density" ? 0.1 : e,
						sleep,
						krb,
						step / 60,
						asleep,
						awakeSteps,
						Math.sqrt(speeds.reduce((sum, v) => sum + v * v, 0) / n),
						Math.max(...speeds),
						escaped,
						floorOverlap,
						meanHeight,
						elapsed.toFixed(3),
					].join(","),
				);
				elapsed = 0;
			}
		} finally {
			world.destroy();
		}
	}
}
