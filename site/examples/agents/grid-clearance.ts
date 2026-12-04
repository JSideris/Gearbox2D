import { NAV_STATUS } from "gearbox2d";
import Example from "../engine-wrapper.js";
import { BOARD_HEIGHT, BOARD_WIDTH, drawDisc, drawLabel, drawPath, mountLesson } from "../lesson-stage.js";

const cell = 0.25;
const start = { x: 1.5, y: 2.875 };
const goal = { x: 10.5, y: start.y };
const wideOpeningTop = 4.65;
const walls = [
	{ x: 6, y: 1.125, w: 0.75, h: 2.25 },
	{ x: 6, y: 4.075, w: 0.75, h: 1.15 },
	{ x: 6, y: 6.8, w: 0.75, h: 0.4 },
];

let stage: ReturnType<typeof mountLesson>;

export const gridClearanceExample = new Example({
	name: "Grid Clearance",
	key: "grid-clearance",
	description:
		"Change the agent radius to see which cells its center can occupy. The demo uses that radius as the navigation grid's clearance and keeps the walls and cell size fixed. As the amber blocked cells fill each gap, the planner first takes the wider route, then reports that no route is available.",
	onInit: (world) => {
		stage = mountLesson(
			"Increase the radius to close the shortcut. Amber cells are blocked for the agent’s center.",
		);
		const label = document.createElement("label");
		label.className = "lesson-range";
		label.innerHTML =
			'<span>Agent radius</span><input type="range" min="0.15" max="1.15" step="0.05" value="0.2"><span aria-hidden="true"></span>';
		stage.actions.append(label);
		const slider = label.querySelector("input")!;
		const value = label.lastElementChild!;
		const { ctx } = stage;

		const update = () => {
			const radius = slider.valueAsNumber;
			value.textContent = radius.toFixed(2);
			slider.setAttribute("aria-valuetext", `${radius.toFixed(2)} world units`);

			const nav = world.createNav(
				{ minX: 0, minY: 0, maxX: BOARD_WIDTH, maxY: BOARD_HEIGHT },
				{ cell, clearance: radius },
			);
			for (const wall of walls) nav.addBox(wall);
			const result = nav.findPath(start, goal);
			const blocked = nav.blocked;

			stage.drawBoard();
			for (let row = 0; row < nav.rows; row++) {
				for (let col = 0; col < nav.cols; col++) {
					ctx.fillStyle = blocked[row * nav.cols + col] ? "#936136" : "#122337";
					ctx.fillRect(col * cell, row * cell, cell - 0.016, cell - 0.016);
				}
			}
			for (const { x, y, w, h } of walls) {
				ctx.fillStyle = "#405871";
				ctx.fillRect(x - w / 2, y - h / 2, w, h);
				ctx.strokeStyle = "#9ab1c8";
				ctx.lineWidth = 0.02;
				ctx.strokeRect(x - w / 2, y - h / 2, w, h);
			}

			const hasPath = result.status === NAV_STATUS.PATH;
			if (hasPath) drawPath(ctx, [start, ...result.points], "#5eead4");

			drawDisc(ctx, start, radius, "#35c8c63b");
			ctx.strokeStyle = "#b9f9f1";
			ctx.lineWidth = 0.022;
			ctx.stroke();
			drawDisc(ctx, start, 0.07, "#eafcf9");
			drawDisc(ctx, goal, 0.2, "#5eead4");
			drawDisc(ctx, goal, 0.13, "#0b1725");
			drawLabel(ctx, "Start", { x: start.x, y: start.y - radius - 0.28 });
			drawLabel(ctx, "Goal", { x: goal.x, y: goal.y - 0.45 });

			const detour = hasPath && result.points.some(({ y }) => y >= wideOpeningTop);
			stage.status(!hasPath ? "No route at this radius" : detour ? "Taking the wider route" : "Shortcut open");
		};

		slider.addEventListener("input", update);
		update();
	},
	onCleanup: (world) => {
		world.nav?.destroy();
		stage.destroy();
	},
});
