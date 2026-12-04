import gearbox, { type Body, type World } from "gearbox2d";
import Example from "./engine-wrapper.js";
import { mountLesson } from "./lesson-stage.js";

// Gaps around the vanes matter. An airtight outline already excludes its interior.
const box = (localX: number, localY: number, width: number, height: number, density = 24) => ({
	shape: gearbox.shapes.BOX,
	localX,
	localY,
	width,
	height,
	density,
});
const parts = [
	box(0, -0.91, 2.8, 0.12),
	box(0, 0.91, 2.8, 0.12, 240),
	...Array.from({ length: 27 }, (_, i) => box(((i % 9) - 4) * 0.31, (Math.floor(i / 9) - 1) * 0.55, 0.14, 0.46)),
];
const weight = (p: (typeof parts)[number]) => p.width * p.height * p.density;
// Anchor each new rectangle to the first rail. Adding mass can shift the local origin.
function populate(body: Body, parts: ReturnType<typeof box>[]) {
	const rail = body.createFixture(parts[0]) as Body["fixtures"][number];
	for (const p of parts.slice(1)) {
		body.createFixture({
			...p,
			localX: p.localX - parts[0].localX + rail.localX,
			localY: p.localY - parts[0].localY + rail.localY,
		});
	}
}
const mass = parts.reduce((m, p) => m + weight(p), 0);
const cy = parts.reduce((s, p) => s + weight(p) * p.localY, 0) / mass;
// Parallel-axis theorem for the same disjoint rectangles the engine integrates.
const inertia = parts.reduce(
	(s, p) => s + weight(p) * ((p.width ** 2 + p.height ** 2) / 12 + p.localX ** 2 + (p.localY - cy) ** 2),
	0,
);
const colors = ["#ffbe72", "#5eead4"];
let stage: ReturnType<typeof mountLesson>,
	time = 0,
	held = false,
	wind = 0,
	drift = 0;
function sample(body: Body) {
	return { body, vx: 0, vy: 0, spin: 0, fx: 0, fy: 0, torque: 0, impulse: 0 };
}
let racks: ReturnType<typeof sample>[] = [];
function air(world: World) {
	wind = 9 * Math.cos((Math.PI * time) / 2);
	world.setAir({ velocity: { x: wind, y: 0 }, density: 1.225 });
}
function reset(world: World) {
	time = drift = 0;
	racks = racks.map(({ body }, i) => {
		body.x = 0;
		body.y = i * 100;
		body.r = body.vx = body.vy = body.rs = 0;
		return sample(body);
	});
	air(world);
}

function render() {
	const c = stage.ctx;
	const label = (s: string, x: number, y: number, size: number, color = "#e8f1fa") => {
		c.fillStyle = color;
		c.font = "600 " + size + "px system-ui";
		c.textAlign = "center";
		c.textBaseline = "middle";
		c.fillText(s, x, y);
	};
	const line = (x: number, y: number, X: number, Y: number, color: string, w = 0.025) => {
		c.strokeStyle = color;
		c.lineWidth = w;
		c.beginPath();
		c.moveTo(x, y);
		c.lineTo(X, Y);
		c.stroke();
	};
	const head = (x: number, y: number, a: number, color: string, size: number) => {
		c.save();
		c.translate(x, y);
		c.rotate(a);
		c.fillStyle = color;
		c.beginPath();
		c.moveTo(0, 0);
		c.lineTo(-size, size * 0.5);
		c.lineTo(-size, -size * 0.5);
		c.fill();
		c.restore();
	};
	const forceScale = 1.84 / Math.max(120, ...racks.map((r) => Math.hypot(r.fx, r.fy)));
	c.fillStyle = "#091725";
	c.fillRect(0, 0, 12, 7);
	line(6, 0.83, 6, 6.75, "#31495e", 0.014);
	label("Wind   " + (wind < 0 ? "← " : "→ ") + Math.abs(wind).toFixed(1) + " m/s", 6, 0.4, 0.34, "#aedcff");
	const mean = racks.map((r) => (time ? r.impulse / time : 0));
	const scale = 4.95 / Math.max(1, ...mean);
	racks.forEach(({ body, fx, fy, torque }, i) => {
		const color = colors[i],
			x = 3 + 6 * i,
			y = 3.18;
		c.save();
		c.beginPath();
		c.rect(x - 2.88, 1.23, 5.76, 3.97);
		c.clip();
		for (let row = 0; row < 11; row++)
			for (let col = 0; col < 7; col++) {
				const u = x - 3.4 + ((col + row * 0.37 + (drift % 1) + 2) % 7),
					v = 1.44 + 0.36 * row;
				const d = wind * 0.044;
				line(u, v, u + d, v, "#345975", 0.018);
				if (Math.abs(wind) > 1) head(u + d, v, wind < 0 ? Math.PI : 0, "#527995", 0.07);
			}
		c.restore();
		label(i ? "Shielding on" : "Shielding off", x, 0.96, 0.38, color);
		c.save();
		c.translate(x, y);
		c.rotate(body.r);
		c.scale(0.88, 0.88);
		for (const p of parts) {
			const l = p.localX - p.width / 2,
				t = p.localY - cy - p.height / 2;
			c.fillStyle = p.density > 24 ? "#8194a5" : "#193142";
			c.fillRect(l, t, p.width, p.height);
			c.strokeStyle = color;
			c.lineWidth = 0.028;
			c.strokeRect(l, t, p.width, p.height);
		}
		c.restore();
		// A resultant at the center of mass and a separate couple fully specify the load.
		const dx = fx * forceScale,
			dy = fy * forceScale;
		line(x, y, x + dx, y + dy, "#06101b", 0.105);
		line(x, y, x + dx, y + dy, "#ffffff", 0.055);
		if (Math.hypot(dx, dy) > 0.04)
			head(x + dx, y + dy, Math.atan2(dy, dx), "white", Math.min(0.22, Math.hypot(dx, dy)));
		c.beginPath();
		c.arc(x, y, 0.075, 0, 2 * Math.PI);
		c.fillStyle = "white";
		c.fill();
		c.strokeStyle = "#06101b";
		c.lineWidth = 0.025;
		c.stroke();
		if (Math.abs(torque) > 1) {
			const sign = Math.sign(torque),
				a = -Math.PI / 2,
				b = a + sign * 0.72,
				r = 2;
			c.beginPath();
			c.arc(x, y, r, a, b, sign < 0);
			c.strokeStyle = color;
			c.lineWidth = 0.045;
			c.stroke();
			head(x + r * Math.cos(b), y + r * Math.sin(b), b + (sign * Math.PI) / 2, color, 0.15);
		}
		label(Math.round(Math.hypot(fx, fy)) + " N", x, 5.34, 0.39);
		label(
			(Math.abs(torque) < 1 ? "" : torque > 0 ? "↻ " : "↺ ") + Math.round(Math.abs(torque)) + " N·m",
			x,
			5.83,
			0.31,
			color,
		);
		c.fillStyle = "#21364a";
		c.fillRect(x - 2.475, 6.18, 4.95, 0.12);
		c.fillStyle = color;
		c.fillRect(x - 2.475, 6.18, mean[i] * scale, 0.12);
		label("Mean force   " + Math.round(mean[i]) + " N", x, 6.63, 0.31, color);
	});
	stage.status(mean[0] ? Math.round(100 * (1 - mean[1] / mean[0])) + "% lower mean force with shielding" : "");
}
export const selfShielding = new Example({
	key: "self-shielding",
	name: "Self-shielding · Packed frames",
	description:
		"Two identical frames carry 27 separated vanes and a heavy lower rail. Reversing wind turns them around their centers of mass. Without shielding, every vane feels pressure. With shielding, upstream fixtures shelter downstream surfaces. Each camera follows its frame. The eight-second trial repeats.",
	onInitRaw: `(world) => {
world.setGravity(0,0);
const parts = ${JSON.stringify(parts, null, 2)};
for(const selfShielding of [false,true]){
 const body=world.createBody({canSleep:false,linearDamping:0,angularDamping:0});
 const rail=body.createFixture(parts[0]);
 for(const p of parts.slice(1)){
 body.createFixture({...p,localX:p.localX-parts[0].localX+rail.localX,localY:p.localY-parts[0].localY+rail.localY});
 }
 body.y=selfShielding?100:0;
 body.setAerodynamics({selfShielding});
}
world.setAir({velocity:{x:9,y:0},density:1.225});
}`,
	globalLines: ["let time = 0;"],
	onTickRaw:
		"(world, dt) => { time += dt; world.setAir({velocity:{x:9*Math.cos(Math.PI*time/2),y:0},density:1.225}); }",
	onRenderRaw: "() => { /* See site/examples/self-shielding.ts for the force diagrams. */ }",
	onInit(world) {
		held = false;
		world.setGravity(0, 0);
		racks = [false, true].map((selfShielding) => {
			const body = world.createBody({ linearDamping: 0, angularDamping: 0, canSleep: false });
			populate(body, parts);
			body.setAerodynamics({ selfShielding });
			return sample(body);
		});
		stage = mountLesson(
			"White arrows show net air force on the same scale. Curved arrows show torque direction. Hold both frames upright to compare identical poses. Each view follows its frame.",
		);
		stage.actions.parentElement!.style.justifyContent = "flex-start";
		const hold = document.createElement("button"),
			replay = document.createElement("button");
		hold.type = replay.type = "button";
		hold.textContent = "Hold upright";
		hold.setAttribute("aria-pressed", "false");
		hold.onclick = () => {
			held = !held;
			hold.setAttribute("aria-pressed", String(held));
			hold.textContent = held ? "Release frames" : "Hold upright";
			reset(world);
		};
		replay.textContent = "Replay";
		replay.onclick = () => reset(world);
		stage.actions.append(hold, replay);
		reset(world);
	},
	onTick(world, dt) {
		// No gravity, damping or contacts. Read impulse before resetting either held pose.
		for (const r of racks) {
			const b = r.body;
			r.fx = (b.mass * (b.vx - r.vx)) / dt;
			r.fy = (b.mass * (b.vy - r.vy)) / dt;
			r.torque = (inertia * (b.rs - r.spin)) / dt;
			r.impulse += Math.hypot(r.fx, r.fy) * dt;
			if (held) {
				b.r = b.vx = b.vy = b.rs = 0;
			}
			r.vx = b.vx;
			r.vy = b.vy;
			r.spin = b.rs;
		}
		drift += wind * dt * 0.33;
		time += dt;
		if (time >= 8) reset(world);
		else air(world);
	},
	onRender: render,
	onCleanup() {
		stage.destroy();
		racks = [];
	},
});
