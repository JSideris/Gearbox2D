import gearbox, { type Body, type World, uniformAirProperties } from "gearbox2d";
import Example from "./engine-wrapper.js";
import { drawDisc, drawLabel, drawPath, mountLesson, type Point } from "./lesson-stage.js";

const mint = "#5eead4",
	gold = "#ffc477",
	sky = "#8ecbff";
const rad = Math.PI / 180;
const base = { shape: gearbox.shapes.BOX, linearDamping: 0, angularDamping: 0, canSleep: false };
type Stage = ReturnType<typeof mountLesson>;
type Spec = Parameters<World["createBody"]>[0];
type Lab = {
	key: string;
	name: string;
	description: string;
	hint: string;
	control: string;
	choices: string[];
	duration: number;
	gravity: number;
	water?: Parameters<World["setWater"]>[0];
	adjustableAir?: boolean;
	bodies: (choice: number, sound: number) => Spec[];
	draw: (stage: Stage, bodies: Body[], choice: number, time: number, trail: Point[], sound: number) => void;
};

// Keep the code panel usable outside the site by showing the default physical setup.
function lab(config: Lab) {
	let stage: Stage,
		bodies: Body[],
		choice = 0,
		time = 0,
		trail: Point[] = [];
	const air = config.adjustableAir ? { temperatureC: 15, pressurePa: 101325 } : { density: 1.225, speedOfSound: 340 };
	let sound = uniformAirProperties(air).speedOfSound;
	const setup = [`world.setGravity(0, ${config.gravity});`, `world.setAir(${JSON.stringify(air)});`];
	if (config.water) setup.push(`world.setWater(${JSON.stringify(config.water)});`);
	for (const spec of config.bodies(0, sound)) setup.push(`world.createBody(${JSON.stringify(spec, null, 2)});`);
	function reset() {
		time = 0;
		trail = [];
		config.bodies(choice, sound).forEach((spec, i) => {
			const b = bodies[i];
			b.setAerodynamics(spec.aerodynamics!);
			b.x = spec.x ?? 0;
			b.y = spec.y ?? 0;
			b.r = spec.r ?? 0;
			b.vx = spec.vx ?? 0;
			b.vy = spec.vy ?? 0;
			b.rs = spec.rs ?? 0;
		});
	}
	return new Example({
		key: config.key,
		name: config.name,
		description: config.description,
		onInitRaw: "(world) => {\n" + setup.join("\n") + "\n}",
		onTickRaw: "() => { /* The engine integrates the loads. Replay restores the launch state. */ }",
		onRenderRaw: "() => { /* See site/examples/fluid-labs.ts for the interactive display. */ }",
		onInit(world) {
			choice = 0;
			world.setGravity(0, config.gravity);
			sound = uniformAirProperties(air).speedOfSound;
			world.setAir(air);
			if (config.water) world.setWater(config.water);
			bodies = config.bodies(choice, sound).map((spec) => world.createBody(spec));
			stage = mountLesson(config.hint);
			const select = document.createElement("select");
			select.setAttribute("aria-label", config.control);
			config.choices.forEach((label, i) => select.add(new Option(label, String(i))));
			select.onchange = () => {
				choice = Number(select.value);
				reset();
			};
			const replay = document.createElement("button");
			replay.type = "button";
			replay.textContent = "Replay";
			replay.onclick = reset;
			stage.actions.append(select, replay);
			if (config.adjustableAir) {
				const panel = document.createElement("div");
				panel.className = "lesson-air";
				const summary = document.createElement("output");
				const slider = (name: string, min: number, max: number, step: number, initial: number) => {
					const label = document.createElement("label");
					const value = document.createElement("span");
					const input = document.createElement("input");
					Object.assign(input, { type: "range", min, max, step, value: initial });
					input.setAttribute("aria-label", name);
					input.oninput = update;
					label.append(value, input);
					panel.append(label);
					return { value, input };
				};
				const temperature = slider("Temperature", -60, 60, 1, 15);
				const pressure = slider("Absolute pressure", 0, 150, 0.025, 101.325);
				function update() {
					const temperatureC = temperature.input.valueAsNumber;
					const pressurePa = Math.round(pressure.input.valueAsNumber * 1000);
					const atmosphere = { temperatureC, pressurePa };
					const properties = uniformAirProperties(atmosphere);
					sound = properties.speedOfSound;
					temperature.value.textContent = "Temperature  " + temperatureC + " °C";
					pressure.value.textContent = "Pressure  " + pressurePa / 1000 + " kPa";
					temperature.input.setAttribute("aria-valuetext", temperatureC + " °C");
					pressure.input.setAttribute("aria-valuetext", pressurePa / 1000 + " kPa absolute");
					summary.textContent =
						pressurePa === 0
							? "Vacuum · No drag · Reference speed " + sound.toFixed(1) + " m/s"
							: properties.density.toFixed(3) + " kg/m³ · Mach 1 = " + sound.toFixed(1) + " m/s";
					world.setAir(atmosphere);
					reset();
				}
				panel.append(summary);
				stage.actions.parentElement!.after(panel);
				update();
			}
			stage.actions.parentElement!.style.justifyContent = "flex-start";
			reset();
		},
		onTick(_world, dt) {
			time += dt;
			if (time >= config.duration) reset();
			const b = bodies[0];
			trail.push({ x: b.x, y: b.y });
		},
		onRender() {
			stage.drawBoard();
			config.draw(stage, bodies, choice, time, trail, sound);
		},
		onCleanup() {
			stage.destroy();
			bodies = [];
			trail = [];
		},
	});
}

const polar = [
	[-180, 0, 0.09],
	[-90, 0, 1.5],
	[-25, -0.45, 0.38],
	[-14, -1.12, 0.09],
	[0, 0, 0.026],
	[14, 1.12, 0.09],
	[25, 0.45, 0.38],
	[90, 0, 1.5],
].map(([a, lift, drag]) => ({ angle: a * rad, lift, drag }));
const trim = [7, 14, 25];
export const trimGlider = lab({
	key: "trim-glider",
	name: "Glider · Trim and stall",
	control: "Tail trim",
	choices: trim.map((t) => "Tail trim " + t + "°"),
	description:
		"A main wing at the center of mass carries the glider. An angled tail behind it changes pitch. Both use the same illustrative lift curve, which peaks at 14° and falls beyond stall. The camera follows the glider. The dashed line shows its velocity direction.",
	hint: "Try 25° trim. Watch the nose pitch up, then compare speed and height lost with the 7° glide.",
	gravity: 9.81,
	duration: 7,
	bodies: (i) => [
		{
			...base,
			width: 3,
			height: 0.25,
			mass: 10,
			vx: 12,
			vy: 1,
			r: -2 * rad,
			aerodynamics: {
				wings: [
					{ x: 0, y: 0, area: 2, polar },
					{ x: -1.35, y: 0, area: 0.45, chordAngle: trim[i] * rad, polar },
				],
			},
		},
	],
	draw(stage, [b], i, _time, trail) {
		const c = stage.ctx,
			heading = Math.atan2(b.vy, b.vx),
			alpha = Math.atan2(Math.sin(heading - b.r), Math.cos(heading - b.r)) / rad;
		stage.status(Math.hypot(b.vx, b.vy).toFixed(1) + " m/s · " + b.x.toFixed(1) + " m forward");
		drawPath(
			c,
			trail.map((p) => ({ x: 6 + (p.x - b.x) * 0.55, y: 3.6 + (p.y - b.y) * 0.55 })),
			sky,
		);
		c.save();
		c.translate(6, 3.6);
		drawPath(
			c,
			[
				{ x: 0, y: 0 },
				{ x: 3 * Math.cos(heading), y: 3 * Math.sin(heading) },
			],
			sky,
			true,
		);
		c.rotate(b.r);
		drawPath(
			c,
			[
				{ x: -1.35, y: 0 },
				{ x: 1.3, y: 0 },
			],
			"#e5eff9",
		);
		c.fillStyle = mint;
		c.beginPath();
		c.ellipse(0, 0, 0.94, 0.13, 0, 0, 2 * Math.PI);
		c.fill();
		drawDisc(c, { x: 1.3, y: 0 }, 0.09, gold);
		c.translate(-1.35, 0);
		c.rotate(trim[i] * rad);
		c.fillStyle = gold;
		c.fillRect(-0.4, -0.06, 0.8, 0.12);
		c.restore();
		drawLabel(
			c,
			"Attack " +
				alpha.toFixed(1) +
				"°   ·   " +
				(Math.abs(alpha) > 14 ? "Beyond peak lift" : "Before peak lift"),
			{ x: 6, y: 0.65 },
			Math.abs(alpha) > 14 ? gold : mint,
		);
		drawLabel(c, "Height change " + (-b.y).toFixed(1) + " m", { x: 6, y: 6.45 });
	},
});

const hull = [
	{ x: -1.25, y: -0.35 },
	{ x: 1.25, y: -0.35 },
	{ x: 1.25, y: 0.35 },
	{ x: -1.25, y: 0.35 },
];
export const currentFloat = lab({
	key: "current-float",
	name: "Water entry · Tumbling float",
	control: "Surface shear",
	choices: ["Shear off", "Shear 0.3", "Shear 1.0"],
	description:
		"A spinning float drops into a rightward current. Pressure acts on the exposed box and round ends, including off-center loads that change spin. The rectangular displacement hull approximates the sealed core. The amber dot marks its submerged centroid, where buoyancy acts.",
	hint: "Replay with stronger shear. Compare spin after entry and how quickly the float travels with the current.",
	gravity: 9.81,
	duration: 6,
	water: { surfacePoint: { x: 0, y: 4 }, drag: true, velocity: { x: 1.5, y: 0 } },
	bodies: (i) => [
		{
			mass: 930,
			x: 0,
			y: 1.6,
			r: -0.8,
			rs: 3.2,
			canSleep: false,
			angularDamping: 0,
			fixtures: [
				{ shape: gearbox.shapes.BOX, width: 2.5, height: 0.7 },
				{ shape: gearbox.shapes.CIRCLE, radius: 0.43, localX: 1.14 },
				{ shape: gearbox.shapes.CIRCLE, radius: 0.43, localX: -1.14 },
			],
			buoyancy: { hull },
			aerodynamics: { shearCoefficient: [0, 0.3, 1][i] },
		},
	],
	draw(stage, [b], _i, t, trail) {
		const c = stage.ctx,
			sub = b.submersion;
		stage.status(b.rs.toFixed(2) + " rad/s · " + b.vx.toFixed(2) + " m/s right");
		c.fillStyle = "#157eac55";
		c.fillRect(0, 4, 12, 3);
		drawPath(
			c,
			[
				{ x: 0, y: 4 },
				{ x: 12, y: 4 },
			],
			mint,
		);
		const shift = 6 - b.x;
		for (let row = 0; row < 4; row++)
			for (let j = -1; j < 7; j++) {
				const x = 2 * j + ((1.5 * t + shift + row * 0.7) % 2),
					y = 4.45 + row * 0.65;
				drawPath(
					c,
					[
						{ x, y },
						{ x: x + 0.45, y },
					],
					"#4983a4",
				);
			}
		drawPath(
			c,
			trail.map((p) => ({ x: p.x + shift, y: p.y })),
			sky,
			true,
		);
		c.save();
		c.translate(6, b.y);
		c.rotate(b.r);
		const box = b.fixtures.find((f) => f.shape === gearbox.shapes.BOX)!;
		const caps = new Set(b.fixtures.filter((f) => f.shape === gearbox.shapes.CIRCLE));
		c.fillStyle = mint;
		c.fillRect(box.localX - 1.25, box.localY - 0.35, 2.5, 0.7);
		for (const cap of caps)
			drawDisc(c, { x: cap.localX, y: cap.localY }, cap.radius, cap.localX > 0 ? "#fc846f" : mint);
		c.restore();
		if (sub.volume > 0) drawDisc(c, { x: sub.center.x + shift, y: sub.center.y }, 0.11, gold);
		drawLabel(c, "Displaced " + sub.volume.toFixed(2) + " m³", { x: 2, y: 0.45 }, gold);
		drawLabel(c, "Current → 1.5 m/s", { x: 6, y: 6.48 });
	},
});

const speeds = [
	[0.6, 1],
	[0.85, 1.1],
	[1.05, 2.6],
	[1.25, 1.55],
	[1.6, 1.25],
];
export const dragRace = lab({
	key: "drag-rise",
	name: "Drag · Crossing Mach 1",
	control: "Speed units",
	choices: ["Mach", "Metres per second"],
	description:
		"Two identical 500 kg sleds coast from 510 m/s in still air without gravity. The mint sled follows an illustrative drag multiplier. The gold sled keeps a multiplier of one. Dry air temperature sets the speed of sound. Temperature and absolute pressure together set density. Switching units converts the same table and repeats the run.",
	hint: "Cool the air to shift the peak to a lower speed. Reduce pressure to weaken drag. Each change restarts the run.",
	gravity: 0,
	duration: 4,
	adjustableAir: true,
	bodies: (i, sound) =>
		[true, false].map((variable, j) => ({
			...base,
			width: 2,
			height: 1,
			x: 0,
			y: j * 3,
			vx: 510,
			mass: 500,
			aerodynamics: {
				surfaces: "silhouette" as const,
				...(variable
					? {
							speedCurve: {
								unit: i ? ("m/s" as const) : ("mach" as const),
								points: speeds.map(([speed, drag]) => ({ speed: speed * (i ? sound : 1), drag })),
							},
						}
					: {}),
			},
		})),
	draw(stage, bodies, i, t, _trail, sound) {
		const c = stage.ctx,
			unit = (v: number) => (i ? Math.round(v * sound) + " m/s" : "M " + v.toFixed(2));
		stage.status(t.toFixed(1) + " s · " + unit(bodies[0].vx / sound));
		bodies.forEach((b, j) => {
			const y = 1 + j * 1.4,
				x = 0.75 + b.x / 200,
				color = j ? gold : mint;
			drawLabel(
				c,
				(j ? "Constant" : "Variable") + "   " + b.x.toFixed(0) + " m   ·   " + unit(b.vx / sound),
				{ x: 6, y: y - 0.55 },
				color,
			);
			drawPath(
				c,
				[
					{ x: 0.75, y },
					{ x: 11.25, y },
				],
				"#40516a",
			);
			c.fillStyle = color;
			c.fillRect(x - 0.36, y - 0.14, 0.72, 0.28);
		});
		const point = (v: number, d: number) => ({ x: 1 + 5.5 * v, y: 6 - (d - 1) * 1.18 });
		drawPath(c, [point(0, 1), point(1.8, 1)], gold, true);
		drawPath(
			c,
			[point(0, 1), ...speeds.map(([v, d]) => point(v, d)), point(1.8, speeds[speeds.length - 1][1])],
			mint,
		);
		const v = bodies[0].vx / sound,
			k = speeds.findIndex(([s]) => s >= v);
		let d = k < 0 ? speeds[speeds.length - 1][1] : 1;
		if (k > 0) {
			const [a, l] = speeds[k - 1],
				[b, h] = speeds[k];
			d = l + ((h - l) * (v - a)) / (b - a);
		}
		drawDisc(c, point(v, d), 0.13, "#fff");
		drawLabel(c, "Drag multiplier", { x: 2.7, y: 3.8 });
		drawLabel(c, "2.6×", { x: point(1.05, 2.6).x, y: 3.65 }, mint);
		drawLabel(c, "1×", { x: 0.55, y: 6 }, gold);
		for (const s of [0.5, 1, 1.5]) drawLabel(c, unit(s), { x: point(s, 1).x, y: 6.55 });
	},
});
