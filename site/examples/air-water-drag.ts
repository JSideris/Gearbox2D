import gearbox from "gearbox2d";
import Example from "./engine-wrapper.js";

let elapsed = 0;

export const airWaterDrag = new Example({
	name: "Drag · Air and water",
	key: "air-water-drag",
	description:
		"Two identical 100 kg plates enter still fluid at **3 m/s**. Each presents 1 m² to the flow with the same drag coefficient. " +
		"The upper lane samples air density and the lower lane samples freshwater density. Watch the speed and distance in each lane. " +
		"Gravity is off to isolate horizontal drag. Each plate stays entirely in its own medium, and the launch repeats every 2.5 seconds.",
	globalLines: ["let elapsed = 0;"],
	onInit: (world) => {
		elapsed = 0;
		world.setGravity(0, 0);
		world.setAir({
			columns: 1,
			rows: 2,
			origin: { x: 0, y: 3 },
			spacing: 4,
			// Each row holds fluid velocity x, velocity y, and density in kg/m³.
			samples: new Float32Array([0, 0, 1.225, 0, 0, 1000]),
		});
		for (let i = 0; i < 2; ++i) {
			world.createBody({
				id: i + 1,
				x: 1,
				y: 3 + i * 4,
				vx: 3,
				mass: 100,
				shape: gearbox.shapes.BOX,
				width: 0.3,
				height: 1,
				// Sample at the lane center so the two densities stay independent.
				aerodynamics: { surfaces: "silhouette", depth: 1, dragCoefficient: 1 },
				canSleep: false,
				color: i === 0 ? "#f4b96b" : "#67d9e5",
			});
		}
		const debug = gearbox.debug;
		debug.showAabbs = debug.showForceVectors = debug.showImpulseVectors = false;
		if (debug.canvas) debug.zoom = Math.min(debug.canvas.width / 1000, debug.canvas.height / 750, 1);
		debug.centerCamera(5, 5);
	},
	onTick: (world, dt) => {
		elapsed += dt;
		if (elapsed + 1e-9 < 2.5) return;
		for (const id of [1, 2]) {
			const plate = world.getBodyById(id);
			plate.x = 1;
			plate.vx = 3;
		}
		elapsed = 0;
	},
	onRender: (world) => {
		const { ctx, zoom, offsetX, offsetY } = gearbox.debug;
		if (!ctx) return;
		ctx.save();
		ctx.translate(offsetX, offsetY);
		ctx.scale(100 * zoom, 100 * zoom);
		for (const id of [1, 2]) {
			const plate = world.getBodyById(id);
			const air = id === 1;
			ctx.fillStyle = air ? "rgba(244,185,107,.07)" : "rgba(75,185,206,.15)";
			ctx.fillRect(0.5, plate.y - 0.65, 9, 1.3);
			ctx.fillStyle = air ? "#f4b96b" : "#67d9e5";
			ctx.font = ".24px sans-serif";
			ctx.fillText(air ? "Air · 1.225 kg/m³" : "Fresh water · 1,000 kg/m³", 0.6, plate.y - 0.87);
			ctx.fillText(
				plate.vx.toFixed(2) + " m/s    " + (plate.x - 1).toFixed(2) + " m traveled",
				0.6,
				plate.y + 1.04,
			);
		}
		ctx.restore();
	},
});
