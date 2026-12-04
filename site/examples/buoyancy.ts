import gearbox, { type Body, type World } from "gearbox2d";
import Example from "./engine-wrapper.js";

const level = 5;
const { BOX, CIRCLE, ELLIPSE, CAPSULE, POLYGON } = gearbox.shapes;
const hull = [
	{ x: -1.3, y: -0.35 },
	{ x: 1.3, y: -0.35 },
	{ x: 0.85, y: 0.5 },
	{ x: -0.85, y: 0.5 },
];

function tank(world: World) {
	world.setGravity(0, 9.81);
	world.setWater({ surfacePoint: { x: 0, y: level }, density: 1000 });
	const debug = gearbox.debug;
	debug.showAabbs = debug.showForceVectors = debug.showImpulseVectors = false;
	const canvas = debug.canvas;
	if (canvas) debug.zoom = Math.min(canvas.width / 1020, canvas.height / 750, 1);
	debug.centerCamera(5, 5);
}

interface Specimen<T> {
	body: T;
	label: string;
	draft?: number;
}

function tankExample(
	key: string,
	name: string,
	description: string,
	definitions: Specimen<Parameters<World["createBody"]>[0]>[],
	floor?: Parameters<World["createBody"]>[0],
) {
	let specimens: Specimen<Body>[] = [];
	const bodies = [...(floor ? [floor] : []), ...definitions.map((s) => s.body)];
	const creationCode = bodies.map((options) => "    world.createBody(" + JSON.stringify(options) + ");").join("\n");
	return new Example({
		key: "buoyancy-" + key,
		name: "Buoyancy · " + name,
		description,
		onInitRaw: `(world) => {
    world.setGravity(0, 9.81);
    world.setWater({ surfacePoint: { x: 0, y: ${level} }, density: 1000 });
${creationCode}
}`,
		onInit(world) {
			tank(world);
			if (floor) world.createBody(floor);
			specimens = definitions.map((s) => ({ ...s, body: world.createBody({ ...s.body, color: "transparent" }) }));
		},
		onCleanup() {
			specimens = [];
		},
		onRender() {
			const { ctx, zoom, offsetX, offsetY } = gearbox.debug;
			if (!ctx) return;
			ctx.save();
			ctx.translate(offsetX, offsetY);
			ctx.scale(100 * zoom, 100 * zoom);
			ctx.fillStyle = "rgba(54, 144, 183, .14)";
			ctx.fillRect(-100, level, 200, 100);
			ctx.strokeStyle = "#60bed2";
			ctx.lineWidth = 0.015;
			ctx.beginPath();
			ctx.moveTo(-100, level);
			ctx.lineTo(100, level);
			ctx.stroke();
			ctx.font = ".19px sans-serif";
			ctx.textAlign = "center";
			for (const { body, label, draft } of specimens) {
				// Clip the same outline used for the rigid fixture to the tank waterline.
				ctx.save();
				ctx.translate(body.x, body.y);
				ctx.rotate(body.r);
				const fixture = body.fixtures[0];
				const { shape, width, height, radius } = fixture;
				ctx.translate(fixture.localX, fixture.localY);
				ctx.rotate(fixture.localR);
				ctx.beginPath();
				if (shape === BOX) ctx.rect(-width / 2, -height / 2, width, height);
				else if (shape === CIRCLE) ctx.arc(0, 0, radius, 0, 2 * Math.PI);
				else if (shape === ELLIPSE) ctx.ellipse(0, 0, width / 2, height / 2, 0, 0, 2 * Math.PI);
				else if (shape === CAPSULE) {
					const half = height / 2 - radius;
					ctx.arc(0, half, radius, 0, Math.PI);
					ctx.arc(0, -half, radius, Math.PI, 2 * Math.PI);
				} else
					for (const [i, p] of fixture.vertices.entries()) {
						if (i === 0) ctx.moveTo(p.x, p.y);
						else ctx.lineTo(p.x, p.y);
					}
				ctx.closePath();
				ctx.restore();
				ctx.strokeStyle = "#cad8df";
				ctx.stroke();
				ctx.save();
				ctx.clip();
				ctx.fillStyle = "rgba(72, 204, 210, .45)";
				ctx.fillRect(-100, level, 200, 100);
				ctx.restore();

				const sample = body.submersion;
				ctx.fillStyle = "#f3b562";
				ctx.beginPath();
				ctx.arc(body.x, body.y, 0.045, 0, 2 * Math.PI);
				ctx.fill();
				if (sample.center) {
					const { x, y } = sample.center;
					const tip = y - 0.85 * sample.volume;
					ctx.strokeStyle = ctx.fillStyle = "#59d6c1";
					ctx.lineWidth = 0.025;
					ctx.beginPath();
					ctx.moveTo(x, y);
					ctx.lineTo(x, tip);
					ctx.stroke();
					ctx.beginPath();
					ctx.moveTo(x, tip - 0.06);
					ctx.lineTo(x - 0.055, tip + 0.04);
					ctx.lineTo(x + 0.055, tip + 0.04);
					ctx.fill();
					ctx.beginPath();
					ctx.arc(x, y, 0.045, 0, 2 * Math.PI);
					ctx.fill();
				}
				ctx.fillStyle = "#d8e6ed";
				ctx.fillText(label, body.x, 2.25);
				ctx.fillStyle = "#87cdde";
				if (draft !== undefined) {
					const targetBottom = level + draft;
					ctx.fillText("Target " + draft.toFixed(2) + " m", body.x, 2.55);
					ctx.fillText("Draft " + (body.y + fixture.height / 2 - level).toFixed(2) + " m", body.x, 2.85);
					ctx.strokeStyle = "#f3b562";
					ctx.beginPath();
					ctx.moveTo(body.x + 1.05, targetBottom);
					ctx.lineTo(body.x + 1.27, targetBottom);
					ctx.stroke();
				} else ctx.fillText(sample.volume.toFixed(2) + " m³ displaced", body.x, 2.55);
			}
			ctx.restore();
		},
	});
}

export const buoyancyExamples = [
	tankExample(
		"draft",
		"Draft tank",
		"Both boxes are 2 m wide and 1 m deep out of plane. The 500 kg box starts at its predicted draft. The 1,000 kg box starts high and bobs around its target. Gold ticks mark the predicted keel depths.",
		[500, 1000].map((mass, i) => ({
			body: {
				x: 2.8 + 4.4 * i,
				y: level - 0.25,
				shape: BOX,
				width: 2,
				height: 1,
				mass,
				buoyancy: true,
			},
			label: mass + " kg",
			draft: mass / 2000,
		})),
	),
	tankExample(
		"roll",
		"Hull roll",
		"Identical hulls start tilted in opposite directions. Gold marks the center of mass. The green arrow shows buoyancy acting through the submerged centroid. Watch its line of action move as each hull rolls.",
		[-1, 1].map((sign, i) => ({
			body: {
				x: 2.75 + 4.5 * i,
				y: level - 0.1,
				r: sign * 0.27,
				mass: 750,
				fixtures: [{ shape: POLYGON, vertices: hull }],
				buoyancy: true,
			},
			label: i ? "Clockwise release" : "Counterclockwise release",
		})),
	),
	tankExample(
		"curves",
		"Curved waterlines",
		"A circle, ellipse and capsule fall through the surface. The tinted slice shows the immersed outline. At full immersion the displaced volume reaches a plateau, even as the body continues downward.",
		[
			{ shape: CIRCLE, radius: 0.54 },
			{ shape: ELLIPSE, width: 1.65, height: 0.8 },
			{ shape: CAPSULE, radius: 0.37, height: 1.65 },
		].map((geometry, i) => ({
			body: {
				...geometry,
				x: 2 + 3 * i,
				y: 3.65,
				r: 0.55,
				mass: 630,
				buoyancy: true,
				canSleep: false,
			},
			label: ["Circle", "Ellipse", "Capsule"][i],
		})),
	),
	tankExample(
		"density",
		"Float, suspend, sink",
		"Each block displaces 1 m³ when fully immersed. In water at 1,000 kg/m³ the light block floats, the equal-density block stays suspended, and the heavy block rests on the tank floor.",

		[500, 1000, 1500].map((mass, i) => ({
			body: {
				x: 2 + i * 3,
				y: i === 0 ? level : level + 1,
				shape: BOX,
				width: 1,
				height: 1,
				mass,
				restitution: 0,
				buoyancy: true,
			},
			label: mass + " kg",
		})),
		{
			type: gearbox.bodyTypes.FIXED_OBJECT,
			x: 5,
			y: 7.5,
			shape: BOX,
			width: 10,
			height: 0.25,
			restitution: 0,
		},
	),
];
