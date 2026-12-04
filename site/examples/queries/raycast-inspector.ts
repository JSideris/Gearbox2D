import gearbox from "gearbox2d";
import Example from "../engine-wrapper.js";
import { drawDisc, drawLabel, drawPath, mountLesson, type Point } from "../lesson-stage.js";

const circle = { x: 3, y: 3.3, radius: 0.72 };
const boxes = [
	{ x: 6, y: 3.6, width: 1.25, height: 1.65, r: 0.28 },
	{ x: 9, y: 3.7, width: 1.4, height: 1.1, r: -0.4 },
];

let demo: {
	stage: ReturnType<typeof mountLesson>;
	start: Point;
	end: Point;
	mode: HTMLSelectElement;
};

function drawNormal(ctx: CanvasRenderingContext2D, hit: Point & { nx: number; ny: number }) {
	const tip = { x: hit.x + hit.nx * 0.64, y: hit.y + hit.ny * 0.64 };
	const base = { x: tip.x - hit.nx * 0.17, y: tip.y - hit.ny * 0.17 };
	drawPath(ctx, [hit, tip], "#ffc682");
	drawPath(
		ctx,
		[
			{ x: base.x - hit.ny * 0.1, y: base.y + hit.nx * 0.1 },
			tip,
			{ x: base.x + hit.ny * 0.1, y: base.y - hit.nx * 0.1 },
		],
		"#ffc682",
	);
}

export const raycastInspectorExample = new Example({
	name: "Raycast Inspector",
	key: "raycast-inspector",
	description:
		"Drag either endpoint across the shapes and switch between `world.raycast()` and `world.raycastAll()`. The markers are numbered from nearest to farthest along the segment. Amber arrows show the surface normals returned by the engine.",
	onInit: (world) => {
		const stage = mountLesson(
			"Drag A or B to aim. Switch hit modes to compare the numbered hits and surface normals.",
		);
		const start = { x: 1, y: 3.4 };
		const end = { x: 11, y: 3.6 };
		const mode = document.createElement("select");
		mode.setAttribute("aria-label", "Raycast mode");
		mode.add(new Option("Closest hit", "closest"));
		mode.add(new Option("All hits", "all"));
		stage.actions.append(mode);
		stage.handle("Ray start", "A", start, (point) => Object.assign(start, point), "#5eead4");
		stage.handle("Ray end", "B", end, (point) => Object.assign(end, point), "#d2e3f5");

		const type = gearbox.bodyTypes.FIXED_OBJECT;
		world.createBody({ ...circle, type, shape: gearbox.shapes.CIRCLE });
		for (const box of boxes) world.createBody({ ...box, type, shape: gearbox.shapes.BOX });
		demo = { stage, start, end, mode };
	},
	onRender: (world) => {
		const { stage, start, end, mode } = demo;
		const { ctx } = stage;
		const all = mode.value === "all";
		const hasLength = Math.hypot(end.x - start.x, end.y - start.y) > 0.001;
		const hits = [];
		if (hasLength) {
			if (all) {
				hits.push(...world.raycastAll(start.x, start.y, end.x, end.y));
			} else {
				const hit = world.raycast(start.x, start.y, end.x, end.y);
				if (hit) hits.push(hit);
			}
		}

		stage.drawBoard();
		drawDisc(ctx, circle, circle.radius, "#405871");
		for (const box of boxes) {
			ctx.save();
			ctx.translate(box.x, box.y);
			ctx.rotate(box.r);
			ctx.fillStyle = "#405871";
			ctx.fillRect(-box.width / 2, -box.height / 2, box.width, box.height);
			ctx.restore();
		}

		drawPath(ctx, [start, end], "#8295a9", true);
		drawPath(ctx, [start, all ? end : (hits[0] ?? end)], "#5eead4");
		for (const [i, hit] of hits.entries()) {
			drawNormal(ctx, hit);
			drawDisc(ctx, hit, 0.09, "#ffc682");
			const marker = { x: hit.x, y: hit.y - 0.34 };
			drawDisc(ctx, marker, 0.19, "#122133");
			drawLabel(ctx, String(i + 1), marker, "#ffc682");
		}
		stage.status(
			hasLength ? `${hits.length} ${hits.length === 1 ? "hit" : "hits"}` : "Separate A and B to cast a ray",
		);
	},
	onCleanup: () => demo.stage.destroy(),
});
