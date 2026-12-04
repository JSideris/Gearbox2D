import type { FlightState as Scene } from "./homebound-flight.js";

const cameras = new WeakMap<CanvasRenderingContext2D, { t: number; zoom: number; offset: number }>();
const ink = "#142942",
	cream = "#fff1c9",
	red = "#ec5940",
	orange = "#ffac43",
	mint = "#81e4cf",
	pi = Math.PI;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => {
	v = clamp(v);
	return v * v * (3 - 2 * v);
};
const mix = (a: number, b: number, q: number) => a + (b - a) * q;
const wrap = (v: number, n: number) => ((v % n) + n) % n;
function tint(a: number[], b: number[], v: number) {
	return "rgb(" + a.map((x, i) => Math.round(mix(x, b[i], v))).join(",") + ")";
}
export function paint(c: CanvasRenderingContext2D, width: number, height: number, s: Scene) {
	const { t, stage, pod, chute, opened, wet, impactX, wind, booster, service, outcome } = s;
	const scale = Math.min(height / 600, width / 520),
		w = width / scale,
		h = height / scale;
	c.save();
	c.scale(scale, scale);
	c.translate(w / 2, h / 2);
	c.lineCap = "round";
	c.lineJoin = "round";
	function oval(x: number, y: number, a: number, b: number, color: string) {
		c.fillStyle = color;
		c.beginPath();
		c.ellipse(x, y, a, b, 0, 0, 2 * pi);
		c.fill();
	}
	function path(d: string, fill: string, stroke = "", line = 3) {
		const p = new Path2D(d);
		if (fill) {
			c.fillStyle = fill;
			c.fill(p);
		}
		if (stroke) {
			c.strokeStyle = stroke;
			c.lineWidth = line;
			c.stroke(p);
		}
	}
	function line(x: number, y: number, u: number, v: number, color: string, l = 2) {
		c.beginPath();
		c.moveTo(x, y);
		c.lineTo(u, v);
		c.strokeStyle = color;
		c.lineWidth = l;
		c.stroke();
	}
	function at(x: number, y: number, k: number, r: number, fn: () => void) {
		c.save();
		c.translate(x, y);
		c.rotate(r);
		c.scale(k, k);
		fn();
		c.restore();
	}
	function cloud(x: number, y: number, k: number) {
		at(x, y, k, 0, () => {
			oval(0, 0, 91, 14, "#ffe9c1");
			oval(-33, -10, 34, 22, "#ffe9c1");
			oval(6, -16, 39, 35, "#ffe9c1");
			oval(44, -6, 22, 15, "#ffe9c1");
			oval(31, 23, 42, 2, "#fff2d6");
		});
	}
	function capsule() {
		path("M-91 47 L-68 -28 Q-57 -69 0 -69 Q57 -69 68 -28 L91 47Z", cream, ink, 5);
		path("M34 -62 Q59 -52 68 -27 L89 46 H48 Q66 -19 34 -62", "#d3d4c6");
		path("M-87 30 H87 L92 48 Q0 73 -92 48Z", red, ink, 5);
		path("M-77 55 Q0 72 77 55 L68 65 Q0 80 -68 65Z", ink);
		line(-24, -69, 24, -69, ink, 9);
		line(-18, -75, 18, -75, orange, 5);
		oval(0, -5, 49, 49, ink);
		oval(0, -5, 44, 44, "#84b7bc");
		oval(0, -5, 39, 39, "#214461");
		// Pip's ears, muzzle and scarf stay legible as the camera pulls back.
		path("M-27 8 L-24 -29 L-9 -17 Q0 -20 10 -17 L25 -29 L28 7 Q24 26 0 26 Q-25 26 -27 8", orange, ink, 3);
		path("M-21 -21 L-15 -15 L-21 -12 M21 -21 L15 -15 L21 -12", red);
		oval(0, 12, 17, 12, cream);
		for (const x of [-12, 12]) {
			oval(x, 0, 3, 4, ink);
			oval(x * 1.5, 8, 4, 2, red);
		}
		path("M-4 7 H4 L0 11Z", ink);
		path("M-8 13 Q-5 17 0 12 Q5 17 8 13", "", ink, 2);
		path("M-18 22 Q0 28 18 22 L14 29 Q0 35 -14 29Z", red);
		for (const x of [-67, 67]) {
			line(x - 5, 8, x + 5, 8, ink, 3);
			line(x - 5, 16, x + 5, 16, ink, 3);
		}
	}
	function island() {
		path("M-230 0 Q-182 -49 -138 -36 L-74 -85 L-37 -63 L18 -93 L124 -27 L182 -15 L216 0Z", "#376679");
		path("M-189 -5 Q-103 -54 -68 -36 Q-1 -58 41 -23 Q105 -44 178 -5Z", "#358e80");
		path("M-221 0 Q-110 -18 0 -6 Q118 -16 212 0Z", "#ffd488");
		path("M66 -30 L72 -108 H92 L99 -30Z", cream, ink);
		path("M69 -72 H95 L97 -55 H68Z", red);
		path("M68 -106 V-126 H96 V-106Z", orange, ink);
		path("M60 -128 L82 -146 L104 -128Z", red, ink);
		line(62, -105, 101, -105, ink, 5);
	}
	const crash = outcome === "impact" || outcome === "breakup";
	const cx = crash ? impactX : pod.x,
		cy = crash ? s.impactY : pod.y;
	const high = smooth((-cy - 45) / 320);
	const sky = c.createLinearGradient(0, -h / 2, 0, h / 2);
	sky.addColorStop(0, tint([43, 147, 183], [12, 20, 53], high));
	sky.addColorStop(0.63, tint([255, 187, 134], [38, 41, 92], high));
	sky.addColorStop(1, tint([255, 226, 154], [115, 77, 132], high));
	c.fillStyle = sky;
	c.fillRect(-w / 2, -h / 2, w, h);
	const scroll = -cy * 3;
	c.save();
	c.globalAlpha = high;
	for (let i = 0; i < 185; i++) {
		const x = wrap(i * 0.61803399, 1) * w - w / 2,
			y = wrap(i * i * 2.37 + scroll * 0.1, h) - h / 2;
		oval(x, y, (i % 3) + 0.4, 1.1, cream);
		if (i % 17 === 0) line(x, y - 4, x, y + 4, cream, 1);
	}
	c.restore();
	const sunX = -w * 0.31,
		sunY = -h * 0.26;
	oval(sunX, sunY, 79, 79, "#fff0b421");
	oval(sunX, sunY, 63, 63, "#fff0b438");
	oval(sunX, sunY, 54, 54, cream);
	c.save();
	c.globalAlpha = high;
	oval(sunX - 21, sunY + 12, 11, 11, "#e1cfae");
	oval(sunX + 7, sunY - 23, 8, 8, "#e1cfae");
	oval(sunX + 26, sunY + 12, 16, 16, "#e1cfae");
	oval(0, h * 0.5 + 2 * w, 2.05 * w, 2.05 * w, mint);
	oval(0, h * 0.5 + 2 * w + 9, 2.05 * w, 2.05 * w, "#366b99");
	c.restore();
	c.save();
	c.globalAlpha = (1 - high) * 0.82;
	for (let i = 0; i < 14; i++)
		cloud(
			wrap(i * 347 + (wind * t - cx) * 2, w + 290) - w / 2 - 145,
			wrap(i * 127 + scroll, h + 170) - h / 2 - 85,
			0.42 + (i % 4) * 0.24,
		);
	c.restore();
	// Ease only framing. Every attached and discarded part uses its live transform.
	const speed = smooth(s.airspeed / 90);
	const targetZoom = crash ? 44 : wet ? 96 : (stage < 3 ? 43 : chute ? 49 : 72) * (1 - 0.35 * speed);
	const targetOffset =
		crash || wet
			? 15
			: chute
				? (pod.y - chute.y) * targetZoom * 0.55
				: stage < 3
					? -3.3 * Math.cos(pod.r) * targetZoom
					: -45 * Math.tanh(pod.vy / 24);
	const last = cameras.get(c);
	const blend = last && t >= last.t && stage ? 1 - Math.exp(-5 * (t - last.t)) : 1;
	const zoom = mix(last?.zoom ?? targetZoom, targetZoom, blend);
	const py = mix(last?.offset ?? targetOffset, targetOffset, blend);
	cameras.set(c, { t, zoom, offset: py });
	const X = (x: number) => (x - cx) * zoom,
		Y = (y: number) => py + (y - cy) * zoom;
	const sea = Y(0);
	if (sea < h / 2 + 300) {
		at(-w * 0.34 - cx * 1.1, sea, 0.88, 0, island);
		const water = c.createLinearGradient(0, sea, 0, sea + 360);
		water.addColorStop(0, "#259f9d");
		water.addColorStop(1, "#104061");
		c.fillStyle = water;
		c.fillRect(-w / 2, sea, w, Math.max(0, h / 2 - sea));
		line(-w / 2, sea, w / 2, sea, mint, 4);
		for (let i = 0; i < 100; i++) {
			const x = wrap(i * 191 + (0.65 * t - cx) * zoom, w) - w / 2,
				y = sea + wrap(i * i * 5.9, 400) + 6;
			line(x, y, x + 9 + (i % 31), y, i % 4 ? "#87eed467" : "#ffdb8a", 2);
		}
	}
	if (Math.abs(X(s.pad.x)) < w / 2 + 4 * zoom && sea < h / 2 + zoom * 2)
		at(X(s.pad.x), Y(s.pad.y - 0.5), zoom / 50, 0, () => {
			path("M-200 0H200V26H-200Z", ink);
			for (let x = -190; x < 190; x += 24) path(`M${x} 5h12l-8 13h-12Z`, orange);
			for (const x of [-156, 156]) line(x, 26, x, 54, ink, 16);
		});
	// Air streaks are advected by relative displacement, so they reverse on descent.
	if (!crash && speed > 0.01) {
		const angle = Math.atan2(-pod.vy, wind - pod.vx);
		const length = 12 + speed * 72;
		c.save();
		c.globalAlpha = speed * 0.62;
		for (let i = 0; i < 56; i++) {
			const x = wrap(431 * i + (wind * t - cx) * 13, w + 160) - w / 2 - 80,
				y = wrap(i * i * 197 - cy * 13, h + 160) - h / 2 - 80;
			line(x, y, x + length * Math.cos(angle), y + length * Math.sin(angle), cream, 1 + (i % 2));
		}
		c.restore();
	}
	if (booster)
		at(X(booster.x), Y(booster.y), zoom / 100, booster.r, () => {
			if (s.throttle && !crash) {
				for (let i = 0; i < 32; i++) {
					const f = wrap(t * 1.7 + i / 32, 1);
					c.globalAlpha = 1 - f;
					oval(
						Math.sin(i * 21) * f * 100,
						264 + f * 380,
						14 + f * 50,
						25 + f * 36,
						i % 2 ? "#ffe5ad" : "#fff7d5",
					);
				}
				c.globalAlpha = 1;
				path("M-51 240 Q-42 352 0 " + (440 + 20 * Math.sin(t * 40)) + " Q42 352 51 240Z", orange, red, 5);
				oval(0, 290, 25, 76, cream);
			}
			path("M-84 68Q-150 140 -146 246L-71 199 M84 68Q150 140 146 246L71 199", red, ink, 6);
			path("M-90 -250H90V178L61 215H-61L-90 178Z", cream, ink, 6);
			path("M52 -247H87V177L59 210H36Z", "#c4d1c4");
			path("M-87 -220H87V-174H-87Z M-87 132H87V167H-87Z", red);
			path("M-48 -64H48V3H-48Z", orange, ink, 5);
			path("M-48 -64L0 -25L48 -64", "", ink, 5);
			path("M-46 214H46L62 250H-62Z", ink);
			line(-42, 236, 42, 236, "#467083", 5);
			c.fillStyle = ink;
			c.font = "bold 36px monospace";
			c.textAlign = "center";
			c.fillText("01", 0, 66);
		});
	if (service)
		at(X(service.x), Y(service.y), zoom / 100, service.r, () => {
			path("M-90 -75H90V75H-90Z", ink);
			path("M-85 -55H85V55H-85Z", mint);
			for (let x = -64; x <= 64; x += 32) line(x, -40, x, 40, "#358e80", 12);
			line(-80, 62, 80, 62, orange, 6);
		});
	if (chute) {
		const main = stage === 6;
		const radius = main ? 3 : 1;
		const bloom = 0.18 + 0.82 * smooth((t - opened) / 0.4);
		for (const sign of [-1, 1]) {
			const a = pod.localToWorld({ x: sign * 0.55, y: -0.5 });
			for (const n of [0.34, 1]) {
				const b = chute.localToWorld({ x: sign * radius * 0.8 * n * bloom, y: 0 });
				line(X(a.x), Y(a.y), X(b.x), Y(b.y), cream, 1.8);
			}
		}
		at(X(chute.x), Y(chute.y), (zoom * radius) / 150, chute.r, () => {
			c.scale(bloom, 0.6 + 0.4 * bloom);
			path(
				"M-150 0 C-133 -147 133 -147 150 0 Q125 -18 100 0 Q75 -18 50 0 Q25 -18 0 0 Q-25 -18 -50 0 Q-75 -18 -100 0 Q-125 -18 -150 0Z",
				main ? red : mint,
				ink,
				4,
			);
			for (const sign of [-1, 1])
				at(0, 0, 1, 0, () => {
					c.scale(sign, 1);
					path("M0 -110 Q78 -97 100 0 Q75 -18 50 0 Q43 -87 0 -110Z", cream);
				});
		});
	}
	if (!crash) {
		const heat = smooth((s.q - 600) / 3200);
		if (heat > 0)
			at(X(pod.x), Y(pod.y), zoom, Math.atan2(pod.vy, pod.vx - wind), () => {
				c.globalAlpha = heat;
				const glow = c.createRadialGradient(0.5, 0, 0.2, 0.5, 0, 1.8);
				glow.addColorStop(0, "#fff6a8");
				glow.addColorStop(0.45, "#ff8039aa");
				glow.addColorStop(1, "#ff532000");
				c.fillStyle = glow;
				c.fillRect(-1.3, -1.8, 3.6, 3.6);
				for (const sign of [-1, 1])
					for (let i = 0; i < 8; i++) {
						const f = wrap(i * 0.137 + t * 2, 1),
							y = sign * (0.8 + f * 0.7);
						line(0.6 - f * 3, y, -f * 3, y + sign * 0.12, i % 2 ? orange : cream, 0.035);
					}
			});
		at(X(pod.x), Y(pod.y), zoom / 100, pod.r, capsule);
	}
	if (sea < h / 2) {
		c.fillStyle = "#096887ac";
		c.fillRect(-w / 2, sea, w, h);
	}
	if (wet) {
		const age = t - wet;
		for (let i = 0; i < 4; i++) {
			const r = wrap(age * 0.6 + i * 0.25, 1);
			c.strokeStyle = "rgba(172,255,231," + (1 - r) + ")";
			c.lineWidth = 3;
			c.beginPath();
			c.ellipse(0, sea + 4, zoom * (1 + r), 5 + r * 10, 0, 0, 2 * pi);
			c.stroke();
		}
		const force = crash ? 2.6 : 1;
		if (age < 3)
			for (let i = 0; i < 100; i++) {
				const dx = (i % 2 ? 1 : -1) * (1 + age * (1 + wrap(i * 0.618, 1) * 2.4) * force);
				const dy = age * (6 * age - (3 + wrap(i * i * 0.414, 1) * 4.3) * Math.sqrt(force));
				if (dy < 0) oval(X(impactX + dx), sea + dy * zoom, 2 + (i % 5), 4 + (i % 7), i % 3 ? mint : cream);
			}
	}
	if (crash) {
		const age = Math.max(0, t - s.ended);
		at(X(impactX), Y(s.impactY), zoom / 50, 0, () => {
			for (let i = 0; i < 46; i++) {
				const f = wrap(i * 0.618, 1),
					a = i * 2.4;
				const r = (25 + 100 * f) * (1 - Math.exp(-age * 4));
				const x = Math.cos(a) * r + wind * age * 5,
					y = Math.sin(a) * r * 0.7 - age * (28 + 40 * f);
				const size = 16 + f * 26 + age * 8;
				c.globalAlpha = 0.95 * (1 - smooth(age / 5));
				oval(x, y, size, size, i % 3 ? "#39445a" : "#637282");
				if (age < 1.1) oval(x, y, size * (1 - age / 1.1), size * (1 - age / 1.1), i % 3 ? orange : cream);
			}
			c.globalAlpha = 1;
			for (let i = 0; i < 24 && age < 2; i++) {
				const x = Math.cos(i * 5) * age * (110 + i * 12),
					y = age * (185 * age - 130 - i * 9);
				if (!wet || y < 0)
					at(x, y, 1, i + age * 6, () => path("M-6 -9L9 0L-2 7Z", i % 2 ? red : orange, ink, 2));
			}
		});
	}
	c.restore();
}
