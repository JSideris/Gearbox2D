import gearbox, { DebugGraphics } from "gearbox2d";
import { createMachine, capacity, waterLine } from "./machine";
import { drawFlow, Splashes } from "./machine-effects";
import "./machine.css";

export function mountMachine() {
	const canvas = document.querySelector<HTMLCanvasElement>("#gearbox2d-demo")!;
	const ctx = canvas.getContext("2d")!;
	const button = (id: string) => document.querySelector<HTMLButtonElement>("#" + id)!;
	const metrics = document.getElementById("metrics")!;
	const debug = new DebugGraphics();
	debug.autoAnimate = false;
	let machine = createMachine();
	let splashes = new Splashes();
	debug.enableDebugGraphics(canvas, machine.world);
	for (const input of document.querySelectorAll<HTMLInputElement>("[data-layer]")) {
		const update = () => {
			debug[input.dataset.layer as "showJoints" | "showForceVectors" | "showImpulseVectors" | "showAabbs"] =
				input.checked;
		};
		input.onchange = update;
		update();
	}
	let waitingToStart = matchMedia("(prefers-reduced-motion: reduce)").matches;
	let elapsed = 0,
		carry = 0;
	const play = button("play"),
		reverse = button("reverse"),
		drop = button("drop");
	play.hidden = !waitingToStart;
	play.onclick = () => {
		waitingToStart = false;
		play.hidden = true;
	};
	reverse.onclick = () => {
		machine.reverse();
		reverse.setAttribute("aria-pressed", String(reverse.getAttribute("aria-pressed") !== "true"));
	};
	drop.onclick = () => {
		for (const x of [6, 7, 8]) {
			for (const y of [0.55, 1.15, 1.75]) {
				if (machine.cargo.every((b) => Math.hypot(b.x - x, b.y - y) > 0.58)) {
					machine.drop(x, y);
					break;
				}
			}
		}
	};
	let drag: { pointer: number; anchor: ReturnType<typeof machine.world.createBody> } | undefined;
	function release() {
		if (drag) {
			machine.world.removeObject(drag.anchor.id);
			drag = undefined;
		}
	}
	button("reset").onclick = () => {
		release();
		debug.disableDebugGraphics();
		machine.world.destroy();
		machine = createMachine();
		debug.enableDebugGraphics(canvas, machine.world);
		splashes = new Splashes();
		elapsed = carry = 0;
		reverse.setAttribute("aria-pressed", "true");
	};
	const clamp = (v: number, max: number) => Math.min(max - 0.35, Math.max(0.35, v));
	function point(e: PointerEvent) {
		const rect = canvas.getBoundingClientRect();
		return {
			x: clamp(((e.clientX - rect.left) * 16) / rect.width, 16),
			y: clamp(((e.clientY - rect.top) * 9) / rect.height, 9),
		};
	}
	canvas.onpointerdown = (e) => {
		if (drag || e.button !== 0) return;
		const p = point(e),
			world = machine.world;
		const hits = world.queryBodiesAtPoint(p.x, p.y).map((id) => world.getBodyById(id));
		const target = hits.find((b) => b && b.type === gearbox.bodyTypes.DYNAMIC_OBJECT);
		if (!target) {
			if (!hits.length) machine.drop(p.x, p.y);
			return;
		}
		canvas.setPointerCapture(e.pointerId);
		const anchor = world.createBody({ id: machine.nextId(), type: gearbox.bodyTypes.FIXED_OBJECT, ...p });
		world.createSpringJoint(anchor, target, {
			id: machine.nextId(),
			worldAnchor: p,
			length: 0,
			frequencyHz: 5,
			dampingRatio: 1,
		});
		drag = { pointer: e.pointerId, anchor };
	};
	canvas.onpointermove = (e) => {
		if (drag?.pointer === e.pointerId) Object.assign(drag.anchor, point(e));
	};
	canvas.onlostpointercapture = (e) => {
		if (drag?.pointer === e.pointerId) release();
	};
	function draw(time: number) {
		debug.syncSize();
		const scale = canvas.width / 16;
		debug.zoom = scale / 100;
		debug.offsetX = debug.offsetY = 0;
		debug.drawFrame();
		ctx.save();
		ctx.scale(scale, scale);
		ctx.globalCompositeOperation = "destination-over";
		splashes.draw(ctx, time);
		drawFlow(ctx, time);
		ctx.fillStyle = "#1169a455";
		ctx.fillRect(0, waterLine, 16, 9 - waterLine);
		ctx.lineWidth = 0.024;
		ctx.strokeStyle = "#479edf";
		ctx.beginPath();
		ctx.moveTo(0, waterLine);
		ctx.lineTo(16, waterLine);
		ctx.stroke();

		ctx.restore();
	}
	let last = 0,
		start = 0,
		frames = 0,
		steps = 0,
		cost = 0,
		raf = 0;
	function frame(now: number) {
		const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
		last = now;
		if (!waitingToStart) {
			carry += dt;
			while (carry >= 1 / 60) {
				const t = performance.now();
				machine.step();
				cost += performance.now() - t;
				steps++;
				elapsed += 1 / 60;
				splashes.update(machine, elapsed);
				carry -= 1 / 60;
			}
		}
		machine.world.interpolationAlpha = waitingToStart ? 1 : carry * 60;
		draw(elapsed - (1 - machine.world.interpolationAlpha) / 60);
		frames++;
		const full = machine.cargo.length >= capacity;
		if (drop.disabled !== full) {
			drop.disabled = full;
			drop.textContent = full ? "Cargo full" : "+ Drop cargo";
		}
		if (!start || now - start >= 500) {
			const rate = waitingToStart
				? "Ready"
				: start
					? Math.round((frames * 1000) / (now - start)) + " FPS"
					: "Running";
			metrics.textContent = [
				rate,
				!waitingToStart && steps ? (cost / steps).toFixed(2) + " ms/step" : "",
				machine.world.getBodyCount() + " bodies",
				Object.keys(machine.world.jointsById).length + " joints",
			]
				.filter(Boolean)
				.join("  ·  ");
			start = now;
			frames = steps = cost = 0;
		}
		raf = requestAnimationFrame(frame);
	}
	new IntersectionObserver(([entry]) => {
		cancelAnimationFrame(raf);
		last = start = 0;
		if (entry.isIntersecting) raf = requestAnimationFrame(frame);
		else release();
	}).observe(canvas);
}
