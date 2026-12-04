import { waterLine, wind, windWest, type createMachine } from "./machine";

const unit = (x: number) => Math.max(0, Math.min(1, x));

// Move a train of chevrons along each path by arc length. At the phase wrap
// every interior arrow takes its neighbour's exact position and opacity.
export function drawFlow(ctx: CanvasRenderingContext2D, time: number) {
	ctx.save();
	ctx.lineWidth = 0.026;
	ctx.lineJoin = "round";
	ctx.strokeStyle = "#63d9ee";
	function arrow(x: number, y: number, angle: number, fade: number) {
		ctx.save();
		ctx.translate(x, y);
		ctx.rotate(angle);
		ctx.globalAlpha = 0.55 * unit(fade);
		ctx.beginPath();
		ctx.moveTo(-0.06, -0.09);
		ctx.lineTo(0.04, 0);
		ctx.lineTo(-0.06, 0.09);
		ctx.stroke();
		ctx.restore();
	}
	// Concentric quarter turns connect the vertical jet to the return flow.
	const rise = waterLine - 4;
	for (let radius = 1; radius <= 3; radius++) {
		const bend = (radius * Math.PI) / 2;
		const end = rise + bend + (12 - windWest);
		for (let d = (time * 1.35) % 1; d < end; d++) {
			const angle = (unit((d - rise) / bend) * Math.PI) / 2;
			const x = 12 + radius * Math.cos(angle) - Math.max(0, d - rise - bend);
			const y = 4 + Math.max(0, rise - d) - radius * Math.sin(angle);
			const v = wind(x, y);
			arrow(x, y, -Math.PI / 2 - angle, Math.min(d, end - d, Math.hypot(v.x, v.y) / 6));
		}
	}
	for (let x = time % 1; x < 16; x++) arrow(x, 8.25, 0, Math.min(x, 16 - x));
	ctx.restore();
}

export class Splashes {
	private armed = new Set<number>();
	private hits: { x: number; time: number; strength: number; drift: number }[] = [];
	update(machine: ReturnType<typeof createMachine>, time: number) {
		this.hits = this.hits.filter((hit) => time - hit.time < 1);
		for (const body of machine.cargo) {
			// Use the lowest rotated fixture edge. Require clearance before rearming
			// so floating shapes don't continually spray droplets.
			const bottom = body.fixtures[0].ay2;
			if (bottom < waterLine - 0.08) this.armed.add(body.id);
			if (bottom < waterLine || !this.armed.delete(body.id) || body.vy < 0.85) continue;
			this.hits.push({ x: body.x, time, strength: unit(body.vy / 8), drift: body.vx * 0.16 });
		}
	}
	draw(ctx: CanvasRenderingContext2D, time: number) {
		ctx.save();
		ctx.strokeStyle = "#84e0ff";
		ctx.fillStyle = "#a5eaff";
		ctx.lineWidth = 0.026;
		for (const hit of this.hits) {
			const age = time - hit.time;
			if (age < 0 || age >= 1) continue;
			const size = 0.38 + 0.62 * hit.strength;
			const x = hit.x + hit.drift * age;
			// Two expanding rings flatten and fade into the surface.
			for (const delay of [0, 0.14]) {
				const t = (age - delay) / 0.86;
				if (t < 0 || t >= 1) continue;
				const radius = 0.12 + size * (1.75 * t - 0.55 * t * t);
				ctx.globalAlpha = 0.9 * (1 - t) ** 2;
				ctx.beginPath();
				ctx.ellipse(x, waterLine, radius, 0.105 * radius, 0, 0, 2 * Math.PI);
				ctx.stroke();
			}
			const count = 3 + Math.round(4 * hit.strength);
			for (const side of [-1, 1]) {
				for (let i = 0; i < count; i++) {
					const spread = (i + 0.5) / count;
					const speed =
						(1.9 + 2.7 * hit.strength) * (1 - 0.48 * spread) * (0.9 + 0.14 * Math.sin(i * 4 + side));
					const height = age * (speed - 4.9 * age);
					if (height <= 0) continue;
					const dx = 0.14 + age * (0.55 + 2.2 * spread) * size;
					const r = (0.022 + 0.024 * size) * (1 - 0.35 * spread);
					ctx.globalAlpha = 0.95 * unit(height / 0.09);
					ctx.beginPath();
					ctx.ellipse(x + side * dx, waterLine - height, r, 1.45 * r, side * 0.48, 0, 2 * Math.PI);
					ctx.fill();
				}
			}
		}
		ctx.restore();
	}
}
