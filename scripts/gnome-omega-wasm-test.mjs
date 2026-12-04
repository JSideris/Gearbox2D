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
	entryPoints: [fileURLToPath(new URL("../site/examples/showcase/gnome-omega.ts", import.meta.url))],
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
const { gnomeOmegaExample } = await import(
	"data:text/javascript;base64," + Buffer.from(showcase.outputFiles[0].contents).toString("base64")
);

// The initial reversal took five seconds, but redundant warm-start loads
// also caused a delayed failure after two minutes of powered rotation.
const steps = (process.argv.includes("--soak") ? 3600 : 600) * 60;
const rotorOnly = process.argv.includes("--rotor");
for (const driven of rotorOnly ? [false] : [true, false]) {
	const world = gearbox.createWorld();
	try {
		const dt = 1 / 60;
		world.setTimeStep(dt);
		world.setHasPenetrationResolution(true);
		world.setHasRestitution(true);
		world.setHasFriction(true);
		if (rotorOnly) initRotor(world);
		else gnomeOmegaExample.init(world);
		const hub = world.getBodyById(3);
		assert.ok(hub, "Expected the showcase crankcase");
		let min = Infinity,
			max = -Infinity,
			firstReverseSeconds = null;
		for (let step = 1; step <= steps; step++) {
			const audit = rotorOnly && step === 297 ? captureImpulseAudit(hub, dt) : null;
			world.step();
			if (audit) console.log(audit());
			if (rotorOnly && [60, 180, 297, 360].includes(step)) {
				let energy = 0;
				world.iterateBodies((b) => {
					if (b.type !== gearbox.bodyTypes.DYNAMIC_OBJECT) return;
					const inertia = b.mass * (b === hub ? 0.8 ** 2 / 2 : (0.28 ** 2 + 2.5 ** 2) / 12);
					energy += (b.mass * (b.vx ** 2 + b.vy ** 2) + inertia * b.rs ** 2) / 2;
				});
				const axial = [6, 7].map((id) => {
					const f = world.getJointById(id).reactionForce;
					return f.x * Math.cos(hub.r) + f.y * Math.sin(hub.r);
				});
				console.log({ step, energy, firstWallAxialForces: axial });
			}
			if (driven) gnomeOmegaExample.tick(world, dt);
			assert.ok(Number.isFinite(hub.rs));
			min = Math.min(min, hub.rs);
			max = Math.max(max, hub.rs);
			if (hub.rs < 0) firstReverseSeconds ??= step * dt;
			if (driven && step > 60) {
				assert.ok(hub.rs > 0.7 && hub.rs < 1.1, `Drive left its operating range at ${step * dt}s: ${hub.rs}`);
			}
		}
		console.log({ driven, min, max, firstReverseSeconds });
		if (firstReverseSeconds !== null) process.exitCode = 1;
	} finally {
		gnomeOmegaExample.cleanup(world);
		world.destroy();
	}
}

// Reproduce the attachment geometry without pistons, contacts or drive.
// Preserve creation order (including the unused fixed crank pin) for trace comparisons.
function initRotor(world) {
	world.clear();
	world.setGravity(0, 0);
	let id = 1;
	const circle = (y, radius, fixed) => {
		const b = world.createBody({
			id,
			x: 5,
			y,
			...(fixed ? { type: gearbox.bodyTypes.FIXED_OBJECT } : { mass: 50 }),
		});
		b.createFixture({ id: id++, shape: gearbox.shapes.CIRCLE, radius, maskBits: 0 });
		return b;
	};
	const pivot = circle(4.5, 0.15, true);
	circle(5.3, 0.1, true);
	const hub = circle(4.5, 0.8, false);
	world.createHingeJoint(pivot, hub, { id: id++, worldAnchor: { x: 5, y: 4.5 } });
	for (let i = 0; i < 7; i++) {
		const angle = (i / 7) * Math.PI * 2,
			c = Math.cos(angle),
			s = Math.sin(angle);
		for (const side of [-0.5, 0.5]) {
			const wall = world.createBody({
				id,
				x: 5 + c * 2.6 - s * side,
				y: 4.5 + s * 2.6 + c * side,
				r: angle - Math.PI / 2,
				mass: 1,
			});
			wall.createFixture({ id: id++, shape: gearbox.shapes.BOX, width: 0.28, height: 2.5, maskBits: 0 });
			world.createHingeJoint(hub, wall, { id: id++, worldAnchor: wall.localToWorld({ x: 0, y: -1.25 }) });
			world.createDistanceJoint(hub, wall, { id: id++, worldAnchor: wall.localToWorld({ x: 0, y: 1.25 }) });
		}
	}
	hub.rs = 2;
}

// The old solver applied impulses at separated anchors. Compare the couple
// that would produce with the measured change on its first reversal frame.
// Holding positions fixed excludes the subsequent geometric correction.
// Linear drag precedes the solve and angular damping follows it.
function captureImpulseAudit(hub, dt) {
	const joints = [...new Set(hub.joints)];
	const gaps = joints.map((j) => {
		const a = j.bodyA.localToWorld(j.localAnchorA),
			b = j.bodyB.localToWorld(j.localAnchorB);
		return { x: b.x - a.x, y: b.y - a.y };
	});
	const changes = [...new Set(joints.flatMap((j) => j.getConnectedBodies()))]
		.filter((b) => b.type === gearbox.bodyTypes.DYNAMIC_OBJECT)
		.map((b) => {
			const { x, y, vx, vy, rs, mass, linearDamping, angularDamping } = b;
			const I = mass * (b === hub ? 0.8 ** 2 / 2 : (0.28 ** 2 + 2.5 ** 2) / 12);
			const drag = 1 - (linearDamping * dt) / mass;
			return () =>
				I * (b.rs / (1 - angularDamping * dt) - rs) +
				mass * ((x - 5) * (b.vy - vy * drag) - (y - 4.5) * (b.vx - vx * drag));
		});
	return () => ({
		step: 297,
		angularImpulseIfAppliedAtSeparateAnchors: joints.reduce((total, j, i) => {
			const f = j.reactionForce;
			return total + dt * (gaps[i].x * f.y - gaps[i].y * f.x);
		}, 0),
		measuredAngularImpulse: changes.reduce((total, change) => total + change(), 0),
	});
}
