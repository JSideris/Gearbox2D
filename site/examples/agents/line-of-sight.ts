import gearbox from "gearbox2d";
import type { Body } from "gearbox2d";
import Example from "../engine-wrapper.js";
import { drawDisc, drawLabel, drawPath, mountLesson } from "../lesson-stage.js";

const cover = { x: 5.5, y: 3.5, width: 1.35, height: 1.8 };
const visibleColor = "#5eead4";
const occludedColor = "#ffc682";

let demo: { stage: ReturnType<typeof mountLesson>; observer: Body; target: Body };

export const lineOfSightExample = new Example({
	name: "Line of Sight",
	key: "line-of-sight",
	description:
		"Drag the target behind cover. The observer casts a segment toward the target and checks which body it hits first. The ray ends at the first hit, and the dashed segment shows the rest of the sightline when cover blocks it.",
	onInit: (world) => {
		const stage = mountLesson(
			"Drag the target into or out of cover. You can also focus it and use the arrow keys.",
		);
		const observer = world.createBody({
			x: 1.5,
			y: 3.5,
			type: gearbox.bodyTypes.FIXED_OBJECT,
			shape: gearbox.shapes.CIRCLE,
			radius: 0.27,
		});
		const target = world.createBody({
			x: 10.2,
			y: 3.5,
			type: gearbox.bodyTypes.KINEMATIC_OBJECT,
			shape: gearbox.shapes.CIRCLE,
			radius: 0.27,
		});
		world.createBody({ ...cover, type: gearbox.bodyTypes.FIXED_OBJECT, shape: gearbox.shapes.AABB });
		stage.handle(
			"Target",
			"T",
			target,
			(point) => {
				target.x = point.x;
				target.y = point.y;
			},
			"#d2e3f5",
		);
		demo = { stage, observer, target };
	},
	onRender: (world) => {
		const { stage, observer, target } = demo;
		const { ctx } = stage;
		const hit = world.raycast(observer.x, observer.y, target.x, target.y, {
			exclude: observer,
			skipSensors: true,
		});
		const visible = hit?.body === target;
		const color = visible ? visibleColor : occludedColor;

		stage.drawBoard();
		ctx.fillStyle = "#405871";
		ctx.fillRect(cover.x - cover.width / 2, cover.y - cover.height / 2, cover.width, cover.height);
		drawLabel(ctx, "Cover", { x: cover.x, y: cover.y - cover.height / 2 - 0.27 });
		drawPath(ctx, [observer, target], "#8295a9", true);
		drawPath(ctx, [observer, hit ?? target], color);
		if (hit) drawDisc(ctx, hit, 0.09, color);
		drawDisc(ctx, observer, 0.25, color);
		drawLabel(ctx, "Observer", { x: observer.x, y: observer.y - 0.52 });
		stage.status(
			visible ? "Visible · Target is the first hit" : hit ? "Occluded · Cover is the first hit" : "No hit",
		);
	},
	onCleanup: () => demo.stage.destroy(),
});
