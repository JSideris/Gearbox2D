import gearbox from "gearbox2d";
import Example from "./engine-wrapper.js";

let elapsed = 0;

export const offCenterDrag = new Example({
	name: "Off-center drag",
	key: "off-center-drag",
	description:
		"Two identical rectangular boxes start tilted in the same wind. The gold dot marks each box’s center of mass. " +
		"The upper box has centered ballast and holds its angle. The lower box carries the same ballast near the marked end. " +
		"Drag on its shell turns that end into the wind. Each run lasts five seconds.",
	globalLines: ["let elapsed = 0;"],
	onInit: (world) => {
		elapsed = 0;
		world.setGravity(0, 0);
		world.setAir({ velocity: { x: 2, y: 0 }, density: 1.225 });
		gearbox.debug.showAabbs = false;
		for (const [i, label] of ["Centered ballast", "Offset ballast"].entries()) {
			const y = 3 + i * 3.5;
			const color = i ? "#62d6bc" : "#95b8ff";
			const body = world.createBody({
				id: i + 1,
				x: 2.4,
				y,
				r: -0.8,
				mass: 2,
				angularDamping: 0,
				color,
				fixtures: [
					{ shape: gearbox.shapes.BOX, width: 1.8, height: 0.32, density: 1 },
					{ shape: gearbox.shapes.BOX, width: 0.25, height: 0.24, density: 30, localX: i * -0.68 },
				],
				aerodynamics: true,
			});
			// Adding ballast recenters the body. Start both centers of mass on the release line.
			body.x = 2.4;
			body.y = y;
			gearbox.debug.addLabel({
				text: label,
				x: 0.6,
				y: y - 1.35,
				position: "right",
				color,
				fontSize: "22px sans-serif",
			});
		}
		gearbox.debug.addLabel({
			text: "Wind   →   2 m/s",
			x: 6,
			y: 1,
			position: "right",
			color: "#95d9ff",
			fontSize: "24px sans-serif",
		});
	},
	onTick: (world, dt) => {
		elapsed += dt;
		if (elapsed < 5) return;
		elapsed = 0;
		for (const id of [1, 2]) {
			const body = world.getBodyById(id);
			body.x = 2.4;
			body.y = 3 + (id - 1) * 3.5;
			body.r = -0.8;
			body.vx = body.vy = body.rs = 0;
		}
	},
	onRender: (world) => {
		const { ctx, zoom, offsetX, offsetY } = gearbox.debug;
		if (!ctx) return;
		ctx.save();
		ctx.translate(offsetX, offsetY);
		ctx.scale(100 * zoom, 100 * zoom);
		for (const id of [1, 2]) {
			const b = world.getBodyById(id);
			ctx.save();
			ctx.translate(b.x, b.y);
			ctx.rotate(b.r);
			const shell = b.fixtures[0];
			const markedEnd = shell.localX - shell.width / 2;
			ctx.fillStyle = "#f3f6fc";
			ctx.beginPath();
			ctx.moveTo(markedEnd + 0.03, 0);
			ctx.lineTo(markedEnd + 0.23, -0.11);
			ctx.lineTo(markedEnd + 0.23, 0.11);
			ctx.fill();
			ctx.fillStyle = "#ffce73";
			ctx.beginPath();
			ctx.arc(0, 0, 0.075, 0, 2 * Math.PI);
			ctx.fill();
			ctx.restore();
		}
		ctx.restore();
	},
});
