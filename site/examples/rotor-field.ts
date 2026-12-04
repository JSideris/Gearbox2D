import gearbox, { type Body, type World } from "gearbox2d";
import Example from "./engine-wrapper.js";
import { mountLesson } from "./lesson-stage.js";

const tau = 2 * Math.PI;
let stage: ReturnType<typeof mountLesson>,
	rotors: Body[] = [],
	cols = 0,
	rows = 0,
	wind = 1,
	shield = true;
let elapsed = 0,
	steps = 0,
	stamp = 0,
	phase = 0;
function setWind(world: World) {
	const samples = new Float32Array((rows + 1) * 6);
	for (let i = 0; i <= rows; i++) {
		const speed = (i % 2 ? -12 : 12) * wind;
		samples.set([speed, 0, 1.225, speed, 0, 1.225], 6 * i);
	}
	world.setAir({ columns: 2, rows: rows + 1, origin: { x: 0, y: 0 }, spacing: 3, samples });
}
function populate(world: World, count: number) {
	world.clear();
	world.setGravity(0, 0);
	rows = Math.round(Math.sqrt(count / 2));
	cols = count / rows;
	setWind(world);
	const anchor = world.createBody({ type: gearbox.bodyTypes.FIXED_OBJECT });
	rotors = Array.from({ length: count }, (_, i) => {
		const x = 3 * ((i % cols) + 0.5),
			y = 3 * (Math.floor(i / cols) + 0.5);
		const b = world.createBody({ canSleep: false, angularDamping: 0, linearDamping: 0 });
		const box = { shape: gearbox.shapes.BOX, width: 0.12, height: 0.12, density: 12, maskBits: 0 };
		const hub = b.createFixture(box) as Body["fixtures"][number];
		for (let k = 0; k < 4; k++) {
			const a = (k * Math.PI) / 2;
			// Keep offsets relative to the hub as each new paddle shifts the mass center.
			b.createFixture({
				...box,
				width: 0.65,
				localX: hub.localX + 0.72 * Math.cos(a),
				localY: hub.localY + 0.72 * Math.sin(a),
				localR: a,
			});
		}
		b.x = x;
		b.y = y;
		b.r = (i * 0.37) % tau;
		b.setAerodynamics({ selfShielding: shield });
		world.createHingeJoint(anchor, b, { worldAnchor: { x, y } });
		return b;
	});
	steps = elapsed = phase = 0;
	stamp = performance.now();
	stage.status("Warming up…");
}

// Cache only the artwork. Physics always uses the exact angle.
const frames = 128;
function sprites() {
	const sheet = document.createElement("canvas");
	sheet.width = 128 * 16;
	sheet.height = 128 * 8;
	const c = sheet.getContext("2d")!;
	for (let i = 0; i < frames; i++) {
		c.save();
		c.translate(((i % 16) + 0.5) * 128, (Math.floor(i / 16) + 0.5) * 128);
		c.rotate((tau * i) / frames);
		for (let j = 0; j < 4; j++) {
			c.fillStyle = "#738ca3";
			c.fillRect(0, -2, 25, 4);
			c.fillStyle = j ? "#68e0ca" : "#ffc063";
			c.fillRect(21, -5, 36, 10);
			c.rotate(Math.PI / 2);
		}
		c.fillStyle = "#e8f6ff";
		c.beginPath();
		c.arc(0, 0, 6, 0, tau);
		c.fill();
		c.restore();
	}
	return sheet;
}
let sheet: HTMLCanvasElement;
function render() {
	const c = stage.ctx;
	c.fillStyle = "#081827";
	c.fillRect(0, 0, 12, 7);
	const pitch = 11.6 / cols,
		top = (7 - rows * pitch) / 2;
	for (let row = 0; row <= rows; row++) {
		const sign = (row % 2 ? -1 : 1) * wind;
		const y = top + row * pitch;
		c.fillStyle = sign > 0 ? "#548db4" : "#98765a";
		c.beginPath();
		for (let j = 0; j < 23; j++) {
			const x = 0.35 + j * 0.5 + sign * ((phase % 1) - 0.5) * 0.5;
			const w = Math.min(0.115, pitch * 0.35);
			c.moveTo(x + sign * w, y);
			c.lineTo(x - sign * w, y - w * 0.35);
			c.lineTo(x - sign * w, y + w * 0.35);
			c.closePath();
		}
		c.fill();
	}
	const size = pitch * 0.83;
	rotors.forEach((b, i) => {
		const frame = Math.round((b.r * frames) / tau) & (frames - 1);
		c.drawImage(
			sheet,
			(frame % 16) * 128,
			Math.floor(frame / 16) * 128,
			128,
			128,
			0.2 + ((i % cols) + 0.5) * pitch - size / 2,
			top + (Math.floor(i / cols) + 0.5) * pitch - size / 2,
			size,
			size,
		);
	});
}
export const rotorField = new Example({
	key: "rotor-field",
	name: "Wind · Rotor field",
	description:
		"Opposing air currents spin four paddles around each hinge. No motors drive them. Increase the count to stress grid wind, self-shielding and joint solving. Switch shielding off for a comparison. The arrows show flow direction and the amber blade marks rotation. Thin spokes are visual guides. Each rotor has five fixtures and one hinge. Rotors never touch.",
	maxCatchUpSteps: 2,
	onInitRaw: `(world) => {
 // One cell of the field. Repeat the rotor on a 3 m grid and alternate the wind at each row boundary.
 world.setGravity(0, 0);
 world.setAir({
   columns: 2, rows: 2, origin: {x: 0, y: 0}, spacing: 3,
   samples: new Float32Array([12,0,1.225, 12,0,1.225, -12,0,1.225, -12,0,1.225])
 });
 const anchor = world.createBody({type: gearbox.bodyTypes.FIXED_OBJECT});
 const body = world.createBody({canSleep: false, angularDamping: 0, linearDamping: 0});
 const box = {shape: gearbox.shapes.BOX, width: 0.12, height: 0.12, density: 12, maskBits: 0};
 const hub = body.createFixture(box);
 for (let k = 0; k < 4; k++) {
   const a = k * Math.PI / 2;
   body.createFixture({...box, width: 0.65, localR: a,
     localX: hub.localX + 0.72 * Math.cos(a),
     localY: hub.localY + 0.72 * Math.sin(a)});
 }
 body.x = body.y = 1.5;
 body.setAerodynamics({selfShielding: true});
 world.createHingeJoint(anchor, body, {worldAnchor: {x: 1.5, y: 1.5}});
}`,
	onRenderRaw: "() => { /* See site/examples/rotor-field.ts for the cached rotor artwork. */ }",
	onTickRaw: "() => {}",
	onInit(world) {
		gearbox.debug.disableDebugGraphics();
		stage = mountLesson(
			"Raise the count until physics exceeds 16.67 ms per step. Timing excludes drawing. At overload the simulation slows down to keep controls responsive.",
		);
		stage.actions.parentElement!.style.justifyContent = "flex-start";
		stage.actions.innerHTML =
			'<select aria-label="Rotor count"></select><button type="button">Reverse wind</button><button type="button" aria-pressed="true">Shielding on</button>';
		const count = stage.actions.querySelector("select")!;
		// Five fixtures per rotor. The largest field uses 9,000 of the engine’s 10,000 slots.
		for (const n of [8, 32, 128, 512, 1152, 1800]) count.add(new Option(n.toLocaleString() + " rotors", String(n)));
		count.value = "32";
		wind = 1;
		shield = true;
		sheet = sprites();
		const [reverse, toggle] = Array.from(stage.actions.querySelectorAll("button"));
		count.onchange = () => populate(world, +count.value);
		reverse.onclick = () => {
			wind *= -1;
			setWind(world);
		};
		toggle.onclick = () => {
			shield = !shield;
			toggle.textContent = shield ? "Shielding on" : "Shielding off";
			toggle.setAttribute("aria-pressed", String(shield));
			populate(world, +count.value);
		};
		populate(world, +count.value);
	},
	onStepMeasured(ms) {
		elapsed += ms;
		steps++;
		const now = performance.now();
		if (now - stamp < 500 || elapsed === 0) return;
		const mean = elapsed / steps;
		stage.status(
			mean.toFixed(2) +
				" ms / physics step · " +
				Math.round((1000 * steps) / (now - stamp)) +
				" steps/s · " +
				Math.round((60 * rotors[0].rs) / tau) +
				" rpm at first hub",
		);
		stamp = now;
		elapsed = steps = 0;
	},
	onTick(_, dt) {
		phase += dt * 2;
	},
	onRender: render,
	onCleanup(world) {
		stage.destroy();
		rotors = [];
		gearbox.debug.enableDebugGraphics(document.querySelector<HTMLCanvasElement>("#debug-canvas")!, world);
	},
});
