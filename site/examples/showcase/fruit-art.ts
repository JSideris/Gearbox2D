// Paint each variety once. Coordinates use a 100-unit collision radius.
const sprites = new Map<string, HTMLCanvasElement>();
function illustrate(name: string) {
	const sprite = document.createElement("canvas");
	sprite.width = sprite.height = 320;
	const c = sprite.getContext("2d")!;
	c.translate(160, 160);
	c.scale(1.25, 1.25);
	c.lineCap = "round";
	c.lineJoin = "round";
	function path(d: string, fill: string | CanvasGradient, edge = "", width = 4) {
		const p = new Path2D(d);
		c.fillStyle = fill;
		c.fill(p);
		if (edge) {
			c.strokeStyle = edge;
			c.lineWidth = width;
			c.stroke(p);
		}
	}
	function oval(x: number, y: number, rx: number, ry: number, color: string | CanvasGradient, angle = 0) {
		c.beginPath();
		c.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
		c.fillStyle = color;
		c.fill();
	}
	function shade(light: string, mid: string, dark: string, x = -39, y = -45, r = 148) {
		const g = c.createRadialGradient(x, y, 2, x, y, r);
		g.addColorStop(0, light);
		g.addColorStop(0.61, mid);
		g.addColorStop(1, dark);
		return g;
	}
	function leaf(x: number, y: number, a: number, size = 1) {
		c.save();
		c.translate(x, y);
		c.rotate(a);
		c.scale(size, size);
		path("M0 0 Q14 -49 72 -32 Q59 15 0 0", "#539639", "#28592d");
		path("M0 0 Q23 -24 63 -30 Q26 -13 0 0", "#bade62");
		c.restore();
	}
	const stem = () => path("M0 -60 Q-1 -91 15 -110", "transparent", "#694125", 10);
	const shine = () => {
		oval(-49, -36, 9, 19, "#ffffff91", 0.54);
		oval(-31, -57, 5, 5, "#fff9");
	};
	const round = "M-98 0 A98 98 0 1 0 98 0 A98 98 0 1 0 -98 0";
	const cap = () => {
		for (let i = 0; i < 5; i++) leaf(0, -68, i * 1.257 + 0.36, 0.74);
	};
	switch (name) {
		case "Cherry":
			path(
				"M0 -64 C-106 -118 -134 52 -42 87 C56 130 127 23 78 -46 Q50 -89 0 -64",
				shade("#ff7571", "#e61442", "#90032e"),
				"#850e30",
			);
			path("M0 -53 Q13 -104 52 -119", "transparent", "#684528", 11);
			leaf(32, -105, 3.95, 0.93);
			shine();
			break;
		case "Strawberry":
			path(
				"M0 99 C-35 96 -107 8 -89 -49 C-73 -104 73 -104 89 -49 C107 8 35 96 0 99",
				shade("#ff9282", "#fa3943", "#bd1534"),
				"#b92536",
			);
			for (let j = 0; j < 4; j++)
				for (let i = 0; i < 5 - j; i++) oval((i - (4 - j) / 2) * 31, -40 + j * 33, 4, 7, "#ffe29a");
			cap();
			break;
		case "Grape":
			stem();
			leaf(7, -88, 0.28);
			for (const [x, y] of [
				[0, 62],
				[-31, 30],
				[31, 30],
				[-59, -16],
				[57, -16],
				[0, -48],
				[-32, -32],
				[31, -28],
				[0, 9],
			]) {
				oval(x, y, 39, 39, "#492461");
				oval(x, y, 36, 36, shade("#d49fff", "#9552c5", "#59227e", x - 14, y - 16, 53));
				oval(x - 13, y - 14, 5, 8, "#fff9", 0.7);
			}
			break;
		case "Dekopon":
			path(
				"M-29 -80 Q-28 -112 0 -108 Q29 -109 29 -80 C133 -57 113 97 0 97 C-113 97 -133 -57 -29 -80",
				shade("#ffdf66", "#ffa213", "#db5609"),
				"#c7650e",
			);
			for (let i = 1; i < 105; i++) {
				const r = 87 * Math.sqrt(i / 105);
				oval(r * Math.cos(i * 2.4), r * Math.sin(i * 2.4), 2, 2, i % 2 ? "#ba490846" : "#fff29099");
			}
			leaf(0, -104, 0.6, 0.68);
			shine();
			break;
		case "Persimmon":
			oval(0, 6, 100, 86, "#bb4114");
			oval(0, 5, 97, 83, shade("#ffb544", "#ff621b", "#ce3012"));
			cap();
			shine();
			break;
		case "Apple":
			path(
				"M0 -70 C-80 -119 -124 -23 -78 60 Q-49 115 0 86 Q49 115 78 60 C124 -23 80 -119 0 -70",
				shade("#ff8971", "#ec2332", "#9b0c24"),
				"#991b24",
			);
			stem();
			leaf(4, -84, 0.14);
			shine();
			break;
		case "Pear":
			path(
				"M0 -99 C55 -99 43 -55 73 -14 C144 96 33 99 0 96 C-33 99 -144 96 -73 -14 C-43 -55 -55 -99 0 -99",
				shade("#fff69c", "#c7d848", "#7ba533"),
				"#78942b",
			);
			stem();
			leaf(11, -104, 0.65, 0.8);
			for (let i = 1; i < 46; i++)
				oval(
					69 * Math.sin(i * 17) * Math.sqrt(i / 46),
					27 + 52 * Math.cos(i * 17) * Math.sqrt(i / 46),
					1.6,
					1.6,
					"#99682c88",
				);
			break;
		case "Peach":
			leaf(0, -66, 0.13, 1.2);
			leaf(0, -67, 3.84);
			path(
				"M0 -69 C-98 -128 -151 35 0 102 C151 35 98 -128 0 -69",
				shade("#ffe2a2", "#ff9682", "#e94c69"),
				"#cf5260",
			);
			path("M0 -69 Q59 -12 5 81 Q43 -15 0 -69", "#cf435888");
			shine();
			break;
		case "Pineapple":
			for (let i = -2; i <= 2; i++) leaf(0, -45, -1.15 + i * 0.46, 1.04);
			oval(0, 11, 87, 89, "#af6416");
			oval(0, 11, 84, 86, shade("#ffe66f", "#ffbb27", "#dc7617"));
			c.save();
			c.clip();
			for (let i = -180; i <= 180; i += 35)
				for (const sign of [-1, 1])
					path(`M${i - 100 * sign} -100 l${220 * sign} 220`, "transparent", "#a65d2188", 4);
			c.restore();
			break;
		case "Melon":
			path(round, shade("#f3f9ac", "#aed067", "#649747"), "#548446");
			c.save();
			c.clip(new Path2D(round));
			for (let i = -200; i <= 200; i += 19)
				for (const sign of [-1, 1])
					path(`M${i} -110 q${sign * 55} 110 ${sign * 200} 220`, "transparent", "#fff2b994", 2.6);
			c.restore();
			stem();
			path("M-16 -111 L41 -104", "transparent", "#526c2e", 9);
			break;
		case "Watermelon":
			path(round, shade("#b9e861", "#67b748", "#257044"), "#19583b");
			c.save();
			c.clip(new Path2D(round));
			for (let i = -2; i <= 2; i++) {
				const x = i * 61;
				path(
					`M${i * 9 - 5} -102 Q${x * 2 - 22} 0 ${i * 9 - 4} 102 Q${x * 2 + 22} 0 ${i * 9 + 5} -102`,
					"#16583bc9",
				);
			}
			c.restore();
			shine();
			break;
	}
	return sprite;
}

export function drawFruit(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, r: number, angle = 0) {
	let sprite = sprites.get(name);
	if (!sprite) {
		sprite = illustrate(name);
		sprites.set(name, sprite);
	}
	ctx.save();
	ctx.translate(x, y);
	ctx.rotate(angle);
	const half = r * 1.28;
	ctx.drawImage(sprite, -half, -half, 2 * half, 2 * half);
	ctx.restore();
}
