import gearbox from "gearbox2d";
import Example from "./engine-wrapper.js";

let elapsed = 0;
const tips = [-0.45, 0, 0.45];
const paths: { x: number; y: number }[][] = [[], [], []];

export const asymmetricNoses = new Example({
	name: "Asymmetric noses",
	key: "asymmetric-noses",
	description:
		"Three bodies coast upward at 3 m/s through still air, with gravity off. Only the position of the nose tip changes. " +
		"Unequal pressure on the sloping faces pushes the outer bodies sideways and turns them. " +
		"The colored trails follow their centers of mass. The dashed lines show the original headings. The numbers show sideways displacement from release. Each run repeats after 2.5 seconds.",
	globalLines: ["let elapsed = 0;", "const tips = [-0.45, 0, 0.45];", "const paths = [[], [], []];"],
	onInit: (world) => {
		elapsed = 0;
		world.setGravity(0, 0);
		world.setAir({ velocity: { x: 0, y: 0 }, density: 1.225 });
		gearbox.debug.showAabbs = false;
		for (let i = 0; i < 3; i++) {
			const tip = tips[i];
			const body = world.createBody({
				id: i + 1,
				mass: 1,
				vy: -3,
				linearDamping: 0,
				angularDamping: 0,
				color: ["#61daca", "#b4c6ff", "#ffbf72"][i],
				fixtures: [
					{ shape: gearbox.shapes.BOX, width: 1, height: 1.25 },
					{
						shape: gearbox.shapes.POLYGON,
						vertices: [
							{ x: -0.5, y: -0.625 },
							{ x: tip, y: -1.525 },
							{ x: 0.5, y: -0.625 },
						],
					},
				],
				aerodynamics: true,
			});
			// Align the centers of mass after the fixtures have been combined.
			body.x = 5 + (i - 1) * 1.9;
			body.y = 6.8;
			paths[i] = [{ x: body.x, y: body.y }];
		}
	},
	onTick: (world, dt) => {
		elapsed += dt;
		for (const [i, path] of paths.entries()) {
			const body = world.getBodyById(i + 1);
			if (!body) continue;
			if (elapsed >= 2.5) {
				body.x = path[0].x;
				body.y = path[0].y;
				body.r = body.rs = body.vx = 0;
				body.vy = -3;
				path.length = 1;
			} else {
				path.push({ x: body.x, y: body.y });
			}
		}
		if (elapsed >= 2.5) elapsed = 0;
	},
	onRender: (world) => {
		const { ctx, zoom, offsetX, offsetY } = gearbox.debug;
		if (!ctx) return;
		ctx.save();
		ctx.translate(offsetX, offsetY);
		ctx.scale(100 * zoom, 100 * zoom);
		ctx.textAlign = "center";
		for (const [i, path] of paths.entries()) {
			const body = world.getBodyById(i + 1);
			if (!body) continue;
			const start = path[0];
			const color = body.color || "#ffffff";
			ctx.strokeStyle = "#8292ab66";
			ctx.lineWidth = 0.015;
			ctx.setLineDash([0.08, 0.1]);
			ctx.beginPath();
			ctx.moveTo(start.x, start.y);
			ctx.lineTo(start.x, 1);
			ctx.stroke();
			ctx.setLineDash([]);
			ctx.strokeStyle = color;
			ctx.lineWidth = 0.032;
			ctx.beginPath();
			ctx.moveTo(start.x, start.y);
			for (const point of path) ctx.lineTo(point.x, point.y);
			ctx.stroke();

			// Keep the original nose profiles visible as the bodies rotate.
			ctx.fillStyle = color;
			ctx.beginPath();
			ctx.moveTo(start.x - 0.22, 8);
			ctx.lineTo(start.x + tips[i] * 0.44, 8 - 0.9 * 0.44);
			ctx.lineTo(start.x + 0.22, 8);
			ctx.fill();

			ctx.beginPath();
			ctx.arc(body.x, body.y, 0.055, 0, 2 * Math.PI);
			ctx.fill();
			ctx.font = "600 0.24px sans-serif";
			ctx.fillText(["Left tip", "Centered", "Right tip"][i], start.x, 8.4);
			const drift = body.x - start.x;
			ctx.font = "0.21px monospace";
			ctx.fillText((Math.abs(drift) < 0.005 ? "0.00" : drift.toFixed(2)) + " m", start.x, 8.78);
		}
		ctx.restore();
	},
});
