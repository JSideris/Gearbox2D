import gearbox from "gearbox2d";
import Example from "./engine-wrapper.js";

const windSpeed = 1.5; // World-space metres per second.
let windTravel = 0;

export const aerodynamics = new Example({
	name: "Aerodynamics · Wind tunnel",
	key: "aerodynamics",
	description:
		"Two identical plates start at rest in a steady wind blowing right at **1.5 m/s**. " +
		"The broadside plate catches more air and accelerates faster. " +
		"The third plate starts at wind speed, so its airspeed and translational drag are zero. " +
		"All three have the same mass, dimensions and drag coefficient. Each run lasts five seconds.",
	onInit: (world) => {
		world.setGravity(0, 0);
		windTravel = 0;
		world.setAir({ velocity: { x: windSpeed, y: 0 }, density: 1.225 });
		gearbox.debug.showAabbs = false;
		gearbox.debug.showForceVectors = false;
		gearbox.debug.showImpulseVectors = false;
		gearbox.debug.addLabel({
			text: `WIND   →   ${windSpeed} m/s`,
			x: 5,
			y: 1,
			position: "on-top",
			fontSize: "26px sans-serif",
			color: "#95d9ff",
		});
		for (const [i, label] of ["Broadside · released", "Edge-on · released", "Coasting with the wind"].entries()) {
			const y = 3 + i * 2.3;
			const color = ["#62d6bc", "#f4b96b", "#95b8ff"][i];
			world.createBody({
				id: i + 1,
				x: 1.4,
				y,
				shape: gearbox.shapes.BOX,
				width: 1.4,
				height: 0.12,
				r: i === 0 ? Math.PI / 2 : 0,
				vx: i === 2 ? windSpeed : 0,
				mass: 1,
				aerodynamics: true,
				color,
			});
			gearbox.debug.addLabel({
				text: label,
				x: 0.4,
				y: y - 0.95,
				position: "right",
				offset: 0,
				color,
				fontSize: "22px sans-serif",
			});
		}
	},
	onTick: (world, dt) => {
		windTravel = (windTravel + windSpeed * dt) % 12;
		// The coasting plate travels 7.5 m in five seconds.
		if (world.getBodyById(3).x >= 8.9) {
			for (const id of [1, 2, 3]) {
				const plate = world.getBodyById(id);
				plate.x = 1.4;
				plate.vx = id === 3 ? windSpeed : 0;
			}
		}
	},
	onRender: () => {
		const { ctx, zoom, offsetX, offsetY } = gearbox.debug;
		if (!ctx) return;
		ctx.save();
		ctx.translate(offsetX, offsetY);
		ctx.scale(100 * zoom, 100 * zoom);
		ctx.globalCompositeOperation = "destination-over";
		ctx.strokeStyle = "rgba(149, 217, 255, 0.24)";
		ctx.lineWidth = 0.017;
		ctx.lineCap = "round";
		ctx.beginPath();
		for (let i = 0; i < 36; i++) {
			// Stagger the traces across the tunnel and wrap beyond its visible ends.
			const x = ((i * 4.583 + windTravel) % 12) - 1.3;
			const y = 1.45 + i * 0.205;
			const length = 0.23 + (i % 5) * 0.09;
			ctx.moveTo(x, y);
			ctx.bezierCurveTo(x + length * 0.4, y, x + length * 0.65, y - 0.035, x + length, y - 0.035);
		}
		ctx.stroke();
		ctx.restore();
	},
});
