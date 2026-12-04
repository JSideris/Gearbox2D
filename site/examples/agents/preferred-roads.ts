import { NAV_MODE, NAV_STATUS } from "gearbox2d";
import Example from "../engine-wrapper.js";
import { BOARD_HEIGHT, BOARD_WIDTH, drawDisc, drawLabel, drawPath, mountLesson, type Point } from "../lesson-stage.js";

const cell = 0.25;
const cluster = 8;
const first = 3;
const last = 44;
const center = (col: number, row: number) => ({ x: (col + 0.5) * cell, y: (row + 0.5) * cell });
const start = center(first, 14);
const goal = center(last, 14);

// Two winding, one-cell-wide roads connect the same depots.
function roadRow(col: number, north: boolean) {
	const offset = Math.min(col - first, last - col, 8, 4 + Math.abs(col - 24));
	return 14 + (north ? -offset : offset);
}

type Courier = Point & { id: number; speed: number; path: Point[]; next: number };

let tick: (dt: number) => void;
let render: () => void;
let cleanup: () => void;

export const preferredRoadsExample = new Example({
	name: "Preferred Roads",
	key: "preferred-roads",
	description:
		"Change the cost of either road or the open terrain while couriers are travelling. Drag the roadblock to compare how the two hierarchical planners handle a moving obstacle.",
	onInit: (world) => {
		const stage = mountLesson(
			"Lower a weight to attract couriers. Drag the roadblock onto a route. HPA follows static terrain; HPA corridor also routes around the block.",
		);
		const nav = world.createNav(
			{ minX: 0, minY: 0, maxX: BOARD_WIDTH, maxY: BOARD_HEIGHT },
			{ cell, blockEdges: false },
		);
		nav.buildHierarchy({ cluster });
		const weights = new Float64Array(nav.cols * nav.rows);
		const prices = { North: 1, South: 6, "Off-road": 16 };
		let terrainDirty = true;
		let replan = true;
		const planner = document.createElement("select");
		planner.setAttribute("aria-label", "Pathfinding mode");
		planner.add(new Option("HPA", String(NAV_MODE.HPA)));
		planner.add(new Option("HPA corridor", String(NAV_MODE.HPA_CORRIDOR)));
		planner.value = String(NAV_MODE.HPA_CORRIDOR);
		planner.onchange = () => {
			replan = true;
		};
		stage.actions.classList.add("road-controls");
		stage.actions.append(planner);
		for (const name of ["North", "South", "Off-road"] as const) {
			const label = document.createElement("label");
			const input = document.createElement("input");
			const value = document.createElement("span");
			input.type = "range";
			input.min = "1";
			input.max = "20";
			input.value = String(prices[name]);
			input.setAttribute("aria-label", name + " weight");
			value.textContent = "×" + input.value;
			input.oninput = () => {
				prices[name] = input.valueAsNumber;
				value.textContent = "×" + input.value;
				terrainDirty = true;
			};
			label.append(name, value, input);
			stage.actions.append(label);
		}

		const block = { ...center(16, roadRow(16, true)), r: 0.55 };
		nav.setDynamicObstacles([block]);
		stage.handle(
			"Move roadblock",
			"↔",
			block,
			(point) => {
				Object.assign(block, point);
				nav.setDynamicObstacles([block]);
				replan = true;
			},
			"#ff9979",
		);

		let departures = 0;
		function spawn(): Point {
			const angle = ++departures * 2.39996;
			const radius = Math.sqrt((((departures * 17) % 37) + 0.5) / 37);
			return { x: start.x + 0.64 * radius * Math.cos(angle), y: start.y + 1.3 * radius * Math.sin(angle) };
		}
		const agents: Courier[] = Array.from({ length: 36 }, (_, id) => ({
			...spawn(),
			id,
			speed: 0.65 + ((id * 7) % 19) / 20,
			path: [],
			next: 0,
		}));
		function plan() {
			if (terrainDirty) {
				weights.fill(prices["Off-road"]);
				for (let c = first; c <= last; c++) {
					weights[roadRow(c, true) * nav.cols + c] = prices.North;
					weights[roadRow(c, false) * nav.cols + c] = prices.South;
				}
				// Both roads share the depot cells.
				for (const c of [first, last]) weights[14 * nav.cols + c] = Math.min(prices.North, prices.South);
				nav.setTerrainWeights(weights);
				terrainDirty = false;
				replan = true;
			}
			let queued = false;
			for (const agent of agents) {
				if (!replan && agent.path.length) continue;
				nav.request(agent.id, agent, goal, { mode: Number(planner.value) });
				queued = true;
			}
			if (queued)
				for (const result of nav.findPaths(Infinity)) {
					const agent = agents[result.id];
					agent.path = result.status === NAV_STATUS.PATH ? result.points : [];
					agent.next = 0;
				}
			replan = false;
		}
		stage.status(agents.length + " couriers");
		tick = (dt) => {
			plan();
			for (const agent of agents) {
				let remaining = dt * agent.speed;
				while (remaining > 0 && agent.next < agent.path.length) {
					const target = agent.path[agent.next];
					const dx = target.x - agent.x,
						dy = target.y - agent.y;
					const distance = Math.hypot(dx, dy);
					if (remaining < distance) {
						agent.x += (dx * remaining) / distance;
						agent.y += (dy * remaining) / distance;
						break;
					}
					agent.x = target.x;
					agent.y = target.y;
					remaining -= distance;
					agent.next++;
					if (agent.next === agent.path.length) {
						if (Math.hypot(agent.x - goal.x, agent.y - goal.y) < 0.05) Object.assign(agent, spawn());
						else break;
						agent.path = [];
					}
				}
			}
		};
		render = () => {
			const { ctx } = stage;
			stage.drawBoard();
			for (const upper of [false, true]) {
				ctx.fillStyle = upper ? "#297a69" : "#705136";
				for (let c = first; c <= last; c++) ctx.fillRect(c * cell, roadRow(c, upper) * cell, cell, cell);
			}
			for (let x = cluster * cell; x < BOARD_WIDTH; x += cluster * cell)
				drawPath(
					ctx,
					[
						{ x, y: 0 },
						{ x, y: BOARD_HEIGHT },
					],
					"#8796aa55",
					true,
				);
			for (let y = cluster * cell; y < BOARD_HEIGHT; y += cluster * cell)
				drawPath(
					ctx,
					[
						{ x: 0, y },
						{ x: BOARD_WIDTH, y },
					],
					"#8796aa55",
					true,
				);
			drawLabel(ctx, "North ×" + prices.North, { x: 6, y: 0.65 });
			drawLabel(ctx, "South ×" + prices.South, { x: 6, y: 6.45 });
			drawLabel(ctx, "Off-road ×" + prices["Off-road"], { x: 6, y: 4.1 }, "#94a8bb");
			for (const agent of agents) {
				drawPath(ctx, [agent, ...agent.path.slice(agent.next)], "#89f5d020");
			}
			drawDisc(ctx, block, block.r, "#ed785180");
			for (const depot of [start, goal]) {
				drawDisc(ctx, depot, 0.22, "#c9ede5");
				drawDisc(ctx, depot, 0.14, "#193c38");
			}
			for (const agent of agents) drawDisc(ctx, agent, 0.075, "#fff2ae");
		};
		cleanup = () => {
			nav.destroy();
			stage.destroy();
		};
	},
	onTick: (_world, dt) => tick(dt),
	onRender: () => render(),
	onCleanup: () => cleanup(),
});
