// Headless smoke test of the "Nav Arena" showcase (site/examples/showcase/nav-arena.ts): bundles the example
// against dist/js, runs its tick loop exactly like showcase.html (step, then onTick) for a few seeded layouts,
// and checks that bots keep reaching goals, never overlap each other and never sink into walls.
// Requires dist/ from `npm run build`. Run: node scripts/nav-arena-smoke.mjs [seconds] [seeds...]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distJs = path.join(root, "dist/js/gearbox.js");
const outFile = path.join(root, "dist/nav-arena-smoke.bundle.mjs");
await build({
	entryPoints: [path.join(root, "site/examples/showcase/nav-arena.ts")],
	bundle: true,
	format: "esm",
	platform: "node",
	outfile: outFile,
	logLevel: "warning",
	plugins: [
		{
			name: "gearbox2d-dist",
			setup(b) {
				b.onResolve({ filter: /^gearbox2d$/ }, () => ({ path: pathToFileURL(distJs).href, external: true }));
			},
		},
	],
});
const { default: gearbox } = await import(pathToFileURL(distJs).href);
const bin = new Uint8Array(fs.readFileSync(path.join(root, "dist/wasm/gearbox-module-st.wasm")));
await gearbox.init({
	mode: "st",
	wasmBinary: bin,
	instantiateWasm: (imports, done) => {
		WebAssembly.instantiate(bin, imports).then((r) => done(r.instance));
		return {};
	},
});
const { navArenaExample, navArenaState: S, doorTrialsExample, startDoorwayTrial } = await import(pathToFileURL(outFile).href);

const seconds = Number(process.argv[2] ?? 90);
const seeds = process.argv.slice(3).map(Number);
if (!seeds.length) seeds.push(871, 1234, 99991);
const BOT_R = 0.3;
let failures = 0;
const fail = (m) => {
	failures++;
	console.error("FAIL:", m);
};

for (const seed of seeds) {
	globalThis.NAV_ARENA_SEED = seed;
	const world = gearbox.createWorld();
	navArenaExample.init(world);
	const dt = 1 / 60;
	let worstOverlap = 0,
		wallHits = 0,
		worstGap = 0,
		maxMs = 0,
		sumMs = 0;
	const lastArrival = S.bots.map(() => 0);
	const arrivals = S.bots.map(() => 0);
	const ticks = Math.round(seconds / dt);
	for (let t = 0; t < ticks; t++) {
		world.step();
		const t0 = performance.now();
		navArenaExample.tick(world, dt);
		const ms = performance.now() - t0;
		if (t > 60) maxMs = Math.max(maxMs, ms);
		sumMs += ms;
		for (let i = 0; i < S.bots.length; i++) {
			const a = S.bots[i];
			if (process.env.ARENA_DEBUG && (t - lastArrival[i]) * dt === 25)
				console.log("long trip", seed, i, a.body.x.toFixed(2), a.body.y.toFixed(2), "goal", a.goal, "waiting", a.waiting, "path", a.path.length, a.idx, "stuck", a.stuckCount, "since", a.sinceArrival.toFixed(1), "noPath", S.totalNoPath);
			if (a.arrivals !== arrivals[i]) {
				worstGap = Math.max(worstGap, (t - lastArrival[i]) * dt);
				arrivals[i] = a.arrivals;
				lastArrival[i] = t;
			}
			for (let j = i + 1; j < S.bots.length; j++) {
				const b = S.bots[j].body;
				worstOverlap = Math.max(worstOverlap, 2 * BOT_R - Math.hypot(a.body.x - b.x, a.body.y - b.y));
			}
			// deep in a wall or gate = more than half the radius inside
			const hits = world.queryRadius(a.body.x, a.body.y, BOT_R * 0.5, { mask: 1 | 2 });
			if (hits.length) {
				wallHits++;
				if (process.env.ARENA_DEBUG) console.log("wall", seed, t, i, a.body.x.toFixed(2), a.body.y.toFixed(2), hits.map((h) => [h.type, h.x.toFixed(2), h.y.toFixed(2)]).join(" "));
			}
			if (a.body.x < 0 || a.body.y < 0 || a.body.x > 32 || a.body.y > 20) fail(`seed ${seed}: bot ${i} left the arena`);
		}
	}
	for (let i = 0; i < S.bots.length; i++) worstGap = Math.max(worstGap, (ticks - lastArrival[i]) * dt);
	const minArrivals = Math.min(...arrivals);
	console.log(
		`seed ${seed}: ${S.bots.length} bots, ${seconds}s: arrivals ${S.totalArrivals} (min/bot ${minArrivals}), ` +
			`replans ${S.totalReplans}, no-path ${S.totalNoPath}, longest without arrival ${worstGap.toFixed(1)}s, ` +
			`worst bot overlap ${(Math.max(0, worstOverlap) * 100).toFixed(1)} cm, wall hits ${wallHits}, ` +
			`tick ${(sumMs / ticks).toFixed(3)} ms avg / ${maxMs.toFixed(2)} ms max, ` +
			`HPA ${S.nav.hierarchyStats.nodes} nodes`,
	);
	if (minArrivals < Math.floor(seconds / 30)) fail(`seed ${seed}: a bot reached only ${minArrivals} goals`);
	if (worstGap > 30) fail(`seed ${seed}: a bot went ${worstGap.toFixed(1)}s without reaching a goal (stuck)`);
	if (worstOverlap > 0.05) fail(`seed ${seed}: bots overlapped by ${(worstOverlap * 100).toFixed(1)} cm`);
	if (wallHits > 0) fail(`seed ${seed}: ${wallHits} bot-ticks deep inside a wall`);
	navArenaExample.cleanup(world);
	world.destroy?.();
}
function runDoorway(yielding) {
	const world = gearbox.createWorld();
	doorTrialsExample.init(world);
	if (!yielding) startDoorwayTrial(world, false);
	if (S.bots.length !== 6) fail("expected two queues of three");
	const records = S.bots.map(({goal,body}) => ({
		goal:{...goal}, sign:Math.sign(goal.x-body.x), best:body.x, idle:0, stall:0,
		extreme:body.x, direction:0, reversals:0, crossed:false,
	}));
	const order = [];
	let ticks = 0, worstOverlap = 0;
	for (; ticks < 1800 && S.totalArrivals < S.bots.length; ticks++) {
		world.step();
		doorTrialsExample.tick(world,1/60);
		for (const [i,b] of S.bots.entries()) {
			const r=records[i], x=b.body.x, y=b.body.y;
			if (!r.crossed && (x-16)*r.sign>0) {
				r.crossed=true;
				order.push(i);
				if (Math.abs(y-10)>0.55-BOT_R+0.04) fail("agent crossed outside the clear doorway");
			}
			for (const other of S.bots.slice(i+1))
				worstOverlap=Math.max(worstOverlap,2*BOT_R-Math.hypot(x-other.body.x,y-other.body.y));
			if (b.arrivals) continue;
			// Count a stall until the body advances another 10 cm toward its original side-to-side goal.
			if ((x-r.best)*r.sign>0.1) {r.best=x;r.idle=0;}
			else r.stall=Math.max(r.stall,++r.idle);
			const delta=x-r.extreme;
			if (r.direction && delta*r.direction>=0) r.extreme=x;
			else if (Math.abs(delta)>0.1) {
				if(r.direction) r.reversals++;
				r.direction=Math.sign(delta);r.extreme=x;
			}
		}
	}
	const stall=Math.max(...records.map(r=>r.stall))/60;
	const reversals=records.reduce((sum,r)=>sum+r.reversals,0);
	for(const [i,b] of S.bots.entries()){
		const goal=records[i].goal;
		if(b.goal.x!==goal.x || b.goal.y!==goal.y) fail("doorway goal changed");
		if(yielding && (!records[i].crossed || b.arrivals!==1 || Math.hypot(b.body.x-goal.x,b.body.y-goal.y)>0.35)) fail("agent missed assigned destination");
	}
	if(yielding && (order[0]!==0 || stall>6 || reversals>S.bots.length || worstOverlap>0.05))
		fail("doorway priority, progress, or contact regression");
	console.log(`doorway: three per side, yielding=${yielding}: ${S.totalArrivals}/${S.bots.length} arrived at ${(ticks/60).toFixed(2)}s; longest stall ${stall.toFixed(2)}s; ${reversals} reversals`);
	navArenaExample.cleanup(world);
	world.destroy();
}
for (const yielding of [true,false]) runDoorway(yielding);
// Displace a bot after planning and clear the other traffic so only wall recovery is measured.
for (const side of [-1, 1]) {
	const world = gearbox.createWorld();
	startDoorwayTrial(world, false);
	world.step();
	doorTrialsExample.tick(world, 1/60);
	const bot = S.bots[side < 0 ? 0 : 1];
	for (const other of S.bots) if (other !== bot) world.removeBody(other.body);
	S.bots = [bot];
	const goal = {...bot.goal};
	bot.body.x = 16 + side * 0.81;
	bot.body.y = 10 + side * 1.6;
	let crossed = false;
	for (let tick=0; tick<600 && !bot.arrivals; tick++) {
		world.step();
		doorTrialsExample.tick(world, 1/60);
		if (!crossed && (bot.body.x-16)*side < 0) {
			crossed = true;
			if (Math.abs(bot.body.y-10)>0.29) fail("displaced bot crossed through the wall");
		}
	}
	if (!crossed || bot.arrivals!==1 || Math.hypot(bot.body.x-goal.x,bot.body.y-goal.y)>0.35)
		fail(`displaced bot on side ${side} failed to recover to its assigned goal`);
	doorTrialsExample.cleanup(world);
	world.destroy();
}
fs.rmSync(outFile, { force: true });
if (failures) {
	console.error(`${failures} failure(s)`);
	process.exit(1);
}
console.log("nav arena smoke: OK");
