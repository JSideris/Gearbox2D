import gearbox, { NAV_STATUS } from "gearbox2d";
import type { Body, Nav } from "gearbox2d";
import Example from "../engine-wrapper.js";
import {
	BOARD_HEIGHT,
	BOARD_WIDTH,
	drawDisc,
	drawLabel,
	drawPath,
	mountLesson,
	velocityTo,
	type Point,
} from "../lesson-stage.js";

const start = { x: 1.1, y: 1.2 };
const goal = { x: 10.9, y: 1.2 };
const wall = { x: 6, y: 3.5, width: 0.65, height: 2.5 };
const crateSize = 1.3;
const clearance = 0.34;
const obstacleRadius = crateSize / Math.SQRT2;
const wallCategory = 1;
const routeColor = "#5eead4";

type Route = "Short route" | "Long route" | "No route" | "Route to goal";

let demo: {
	stage: ReturnType<typeof mountLesson>;
	nav: Nav;
	bot: Body;
	crates: Point[];
	run: HTMLButtonElement;
	running: boolean;
	dirty: boolean;
	route: Route;
	path: Point[];
	waypoint: number;
	previous: Point[];
	fade: number;
};

function describeRoute(origin: Point, path: Point[]): Route {
	if (!path.length) return "No route";
	let from = origin;
	for (const to of path) {
		if (from.x < wall.x && to.x >= wall.x) {
			const y = from.y + ((wall.x - from.x) / (to.x - from.x)) * (to.y - from.y);
			return y < wall.y ? "Short route" : "Long route";
		}
		from = to;
	}
	return "Route to goal";
}

export const liveReplanningExample = new Example({
	name: "Live Replanning",
	key: "live-replanning",
	description:
		"One agent has a fixed destination and two ways around a wall. Drag a crate into a passage to change the route. The crates are moving obstacles on the native navigation grid. The demo requests a fresh path when a crate moves. Block both passages before the agent crosses the wall to make it wait.",
	onInit: (world) => {
		const stage = mountLesson(
			"Drag either crate into a passage. Block both before the agent crosses to make it wait.",
		);
		const nav = world.createNav(
			{ minX: 0, minY: 0, maxX: BOARD_WIDTH, maxY: BOARD_HEIGHT },
			{ cell: 0.2, clearance },
		);
		world.createBody({
			...wall,
			type: gearbox.bodyTypes.FIXED_OBJECT,
			shape: gearbox.shapes.AABB,
			categoryBits: wallCategory,
		});
		nav.track(wallCategory);

		const bot = world.createBody({
			id: 1,
			...start,
			type: gearbox.bodyTypes.KINEMATIC_OBJECT,
			shape: gearbox.shapes.CIRCLE,
			radius: 0.23,
		});
		const run = document.createElement("button");
		run.type = "button";
		run.textContent = "Start trip";
		stage.actions.append(run);
		const crates = [
			{ x: 4.25, y: 3.5 },
			{ x: 7.75, y: 3.5 },
		];
		demo = {
			stage,
			nav,
			bot,
			crates,
			run,
			running: false,
			dirty: true,
			route: "No route",
			path: [],
			waypoint: 0,
			previous: [],
			fade: 0,
		};
		crates.forEach((crate, i) =>
			stage.handle(
				`Crate ${i + 1}`,
				String(i + 1),
				crate,
				(point) => {
					crate.x = Math.max(crateSize / 2, Math.min(BOARD_WIDTH - crateSize / 2, point.x));
					crate.y = Math.max(crateSize / 2, Math.min(BOARD_HEIGHT - crateSize / 2, point.y));
					demo.dirty = true;
					bot.vx = bot.vy = 0;
				},
				"#ffc682",
			),
		);
		run.addEventListener("click", () => {
			bot.x = start.x;
			bot.y = start.y;
			bot.vx = bot.vy = 0;
			demo.path = [];
			demo.previous = [];
			demo.fade = 0;
			demo.dirty = true;
			demo.running = true;
			run.textContent = "Restart trip";
		});
	},
	onTick: (world, dt) => {
		const { bot, crates, nav, stage } = demo;
		if (demo.dirty) {
			nav.setDynamicObstacles(crates.map((crate) => ({ ...crate, r: obstacleRadius })));
			nav.request(bot.id, { x: bot.x, y: bot.y }, goal);
			const [result] = world.findPaths(Infinity);
			const path = result?.status === NAV_STATUS.PATH ? result.points : [];
			const end = path[path.length - 1];
			// The planner can return a nearby free point when a crate covers the goal.
			if (end && Math.hypot(end.x - goal.x, end.y - goal.y) >= 0.03) path.length = 0;
			const route = describeRoute(bot, path);
			if (route !== demo.route && demo.path.length > demo.waypoint) {
				demo.previous = [{ x: bot.x, y: bot.y }, ...demo.path.slice(demo.waypoint)];
				demo.fade = 1.5;
			}
			demo.route = route;
			demo.path = path;
			demo.waypoint = 0;
			demo.dirty = false;
		}
		demo.fade = Math.max(0, demo.fade - dt);
		const arrived = Math.hypot(goal.x - bot.x, goal.y - bot.y) < 0.03;
		if (arrived) {
			demo.running = false;
			demo.run.textContent = "Replay trip";
		}
		let target = demo.path[demo.waypoint];
		while (target && Math.hypot(target.x - bot.x, target.y - bot.y) < 0.025) {
			target = demo.path[++demo.waypoint];
		}
		const velocity = demo.running && target ? velocityTo(bot, target, 1.5, dt) : { x: 0, y: 0 };
		bot.vx = velocity.x;
		bot.vy = velocity.y;
		stage.status(arrived ? "Arrived" : demo.route === "No route" ? "No route · Waiting" : demo.route);
	},
	onRender: () => {
		const { stage, crates, bot } = demo;
		const { ctx } = stage;
		stage.drawBoard();
		ctx.fillStyle = "#405871";
		ctx.fillRect(wall.x - wall.width / 2, wall.y - wall.height / 2, wall.width, wall.height);
		drawLabel(ctx, "Short passage", { x: 6, y: 0.47 });
		drawLabel(ctx, "Long passage", { x: 6, y: 6.55 });
		for (const crate of crates) {
			drawDisc(ctx, crate, obstacleRadius + clearance, "#ffb97424");
			ctx.fillStyle = "#8e5d30";
			ctx.fillRect(crate.x - crateSize / 2, crate.y - crateSize / 2, crateSize, crateSize);
			ctx.strokeStyle = "#df9f5c";
			ctx.lineWidth = 0.03;
			ctx.strokeRect(crate.x - crateSize / 2, crate.y - crateSize / 2, crateSize, crateSize);
		}
		if (demo.fade > 0) {
			ctx.globalAlpha = demo.fade / 1.5;
			drawPath(ctx, demo.previous, "#b7c7d8", true);
			ctx.globalAlpha = 1;
		}
		drawPath(ctx, [bot, ...demo.path.slice(demo.waypoint)], routeColor);
		drawDisc(ctx, goal, 0.28, routeColor);
		drawDisc(ctx, goal, 0.19, "#0b1725");
		drawLabel(ctx, "Goal", { x: goal.x, y: goal.y - 0.55 });
		drawDisc(ctx, bot, 0.23, "#edfaff");
	},
	onCleanup: () => {
		demo.nav.destroy();
		demo.stage.destroy();
	},
});
