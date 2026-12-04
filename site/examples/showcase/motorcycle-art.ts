import gearbox, { type Body } from "gearbox2d";
import { surface, spacing } from "./motorcycle-trail.js";

function pose(body: Body, t: number) {
	const angle = body.r - body.prevR;
	return {
		x: body.prevX + (body.x - body.prevX) * t,
		y: body.prevY + (body.y - body.prevY) * t,
		r: body.prevR + Math.atan2(Math.sin(angle), Math.cos(angle)) * t,
	};
}

function bike(ctx: CanvasRenderingContext2D, frame: ReturnType<typeof pose>, wheels: ReturnType<typeof pose>[]) {
	const ink = "#192436",
		cream = "#fff1cb",
		orange = "#ff562e",
		steel = "#9ebac1";
	function line(color: string, width: number, ...points: number[]) {
		ctx.beginPath();
		ctx.moveTo(points[0], points[1]);
		for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
		ctx.strokeStyle = color;
		ctx.lineWidth = width;
		ctx.stroke();
	}
	function disc(x: number, y: number, r: number, color: string) {
		ctx.fillStyle = color;
		ctx.beginPath();
		ctx.arc(x, y, r, 0, Math.PI * 2);
		ctx.fill();
	}
	ctx.lineCap = "round";
	ctx.lineJoin = "round";
	ctx.save();
	ctx.translate(frame.x, frame.y);
	ctx.rotate(frame.r);
	const hubs = wheels.map((w) => {
		const dx = w.x - frame.x,
			dy = w.y - frame.y,
			c = Math.cos(frame.r),
			s = Math.sin(frame.r);
		const x = c * dx + s * dy,
			y = c * dy - s * dx;
		ctx.save();
		ctx.translate(x, y);
		ctx.rotate(w.r - frame.r);
		disc(0, 0, 0.4, ink);
		disc(0, 0, 0.31, cream);
		disc(0, 0, 0.285, "#354557");
		for (let i = 0; i < 12; i++) {
			ctx.rotate(Math.PI / 6);
			line(steel, 0.012, 0, 0, 0.28, 0);
			line("#516172", 0.025, 0.35, 0, 0.38, 0.03);
		}
		disc(0, 0, 0.13, steel);
		ctx.restore();
		return { x, y };
	});
	const [a, b] = hubs;
	line(ink, 0.13, a.x, a.y, 0.05, 0.14, 0.52, -0.22, b.x, b.y);
	line(steel, 0.065, a.x, a.y, 0.05, 0.14);
	line("#ffc456", 0.068, 0.52, -0.22, b.x, b.y);
	for (const h of hubs) disc(h.x, h.y, 0.06, ink);
	line(ink, 0.09, 0.52, -0.22, 0.46, -0.46, 0.32, -0.49);
	line(orange, 0.08, -0.55, -0.17, 0, 0.2, 0.48, -0.19);
	disc(0, 0.035, 0.2, ink);
	disc(0, 0.035, 0.11, steel);
	line(ink, 0.14, -0.85, -0.3, -0.27, -0.15, 0.32, -0.26);
	line(orange, 0.17, -0.22, -0.12, 0.34, -0.23);
	line(cream, 0.09, 0.48, -0.27, 0.57, -0.13);
	// Rider silhouette follows chassis pitch. The fork and swingarm follow the simulated hubs.
	line(ink, 0.19, -0.31, -0.31, 0.04, -0.2, -0.14, 0.13);
	line(cream, 0.06, -0.14, 0.13, 0.01, 0.13);
	line(ink, 0.31, -0.32, -0.39, -0.08, -0.81);
	line("#157f88", 0.25, -0.32, -0.39, -0.08, -0.81);
	line(cream, 0.11, -0.09, -0.75, 0.1, -0.55, 0.34, -0.49);
	disc(0.34, -0.49, 0.072, ink);
	disc(0.04, -1.06, 0.237, ink);
	disc(0.04, -1.06, 0.209, cream);
	line(orange, 0.066, -0.13, -1.16, 0.03, -1.24, 0.23, -1.2);
	line(ink, 0.108, 0.03, -1.065, 0.25, -1.065);
	line("#65d9da", 0.033, 0.09, -1.08, 0.21, -1.08);
	ctx.restore();
}

function sky(ctx: CanvasRenderingContext2D, w: number, h: number, x: number) {
	const gradient = ctx.createLinearGradient(0, 0, 0, h * 0.65);
	gradient.addColorStop(0, "#609eb8");
	gradient.addColorStop(0.65, "#ffdcab");
	gradient.addColorStop(1, "#ffab73");
	ctx.fillStyle = gradient;
	ctx.fillRect(0, 0, w, h);
	ctx.fillStyle = "#fff3c3";
	ctx.beginPath();
	ctx.arc(w * 0.76, h * 0.23, h * 0.09, 0, Math.PI * 2);
	ctx.fill();
	for (const [layer, color] of ["#cf8974", "#aa6260", "#694657"].entries()) {
		ctx.beginPath();
		ctx.moveTo(0, h);
		for (let px = 0; px <= w + 3; px += 3) {
			const u = px / h + x * (layer + 1) * 0.009 + layer * 7;
			const ridge =
				Math.tanh(2.6 * Math.sin(5 * u) + Math.cos(13 * u)) * 0.065 +
				0.032 * Math.sin(23 * u) +
				0.009 * Math.sin(67 * u);
			ctx.lineTo(px, h * (0.41 + layer * 0.115 + ridge));
		}
		ctx.lineTo(w, h);
		ctx.fillStyle = color;
		ctx.fill();
	}
}

export function createRideRenderer() {
	let last = 0,
		speed = 0,
		lead = 0,
		lift = 0;
	return (canvas: HTMLCanvasElement, t: number, chassis: Body, rear: Body, front: Body) => {
		const ctx = canvas.getContext("2d")!,
			w = canvas.width,
			h = canvas.height;
		if (!w || !h) return;
		const frame = pose(chassis, t),
			now = performance.now();
		const blend = 1 - Math.exp(-(now - last) / 350);
		last = now;
		speed += (Math.hypot(chassis.vx, chassis.vy) - speed) * blend;
		lead += (0.19 * Math.tanh(chassis.vx / 4) - lead) * blend;
		const scale = Math.min(w / 10, h / 6) / (1 + Math.min(speed / 12, 1));
		const ahead = surface(Math.round((frame.x + (lead * w) / scale) / spacing));
		lift += (Math.max(-0.13, Math.min(0.13, (((ahead.y - frame.y - 1) * scale) / h) * 0.45)) - lift) * blend;
		const ox = w * (0.5 - lead) - frame.x * scale,
			oy = h * (0.57 - lift) - frame.y * scale;
		Object.assign(gearbox.debug, { zoom: scale / 100, offsetX: ox, offsetY: oy });
		ctx.save();
		ctx.resetTransform();
		sky(ctx, w, h, frame.x);
		ctx.save();
		ctx.translate(ox, oy);
		ctx.scale(scale, scale);
		const start = Math.floor(-ox / scale / spacing) - 1,
			end = Math.ceil((w - ox) / scale / spacing) + 1;
		const bottom = Math.max(14, (h - oy) / scale + 1);
		// Trail posts give the rider a fixed reference for speed and distance.
		for (let i = Math.ceil((start - 10) / 50) * 50 + 10; i <= end; i += 50) {
			const p = surface(i);
			ctx.fillStyle = "#472d38";
			ctx.fillRect(p.x - 0.025, p.y - 0.86, 0.05, 0.86);
			ctx.fillStyle = "#ffce68";
			ctx.fillRect(p.x - 0.22, p.y - 1, 0.44, 0.26);
			ctx.fillStyle = "#302637";
			ctx.font = "bold 0.16px system-ui";
			ctx.textAlign = "center";
			ctx.fillText(String(p.x - 5), p.x, p.y - 0.81, 0.39);
		}
		ctx.beginPath();
		ctx.moveTo(start * spacing, bottom);
		for (let i = start; i <= end; i++) {
			const p = surface(i);
			ctx.lineTo(p.x, p.y);
		}
		ctx.lineTo(end * spacing, bottom);
		ctx.fillStyle = "#382838";
		ctx.fill();
		ctx.save();
		ctx.clip();
		for (const [width, color] of [
			[2.3, "#492d39"],
			[1.4, "#593239"],
			[0.53, "#753f40"],
			[0.31, "#be603e"],
			[0.12, "#ffbf65"],
		] as const) {
			ctx.strokeStyle = color;
			ctx.lineWidth = width;
			ctx.stroke();
		}
		ctx.restore();
		bike(ctx, frame, [pose(rear, t), pose(front, t)]);
		ctx.restore();
		ctx.translate(0, h - 88);
		ctx.fillStyle = "#192436";
		ctx.fillRect(16, 16, 179, 48);
		ctx.fillStyle = "#ffbf65";
		ctx.fillRect(16, 16, 4, 48);
		ctx.font = "bold 16px system-ui";
		ctx.fillStyle = "#fff1cb";
		ctx.fillText(Math.round(Math.abs(chassis.vx) * 3.6) + " km/h", 30, 46);
		ctx.fillText(Math.round(frame.x - 5) + " m", 119, 46);
		ctx.restore();
	};
}
