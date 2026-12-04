import gearbox, { type Body } from "gearbox2d";
import Example from "../engine-wrapper.js";
import { drawDisc, mountLesson, type Point } from "../lesson-stage.js";

const radius = 0.145;
const rows = 18;
const columns = 16;
const walls = [
	{ x: 6, y: 0.1, width: 12, height: 0.2 },
	{ x: 6, y: 6.9, width: 12, height: 0.2 },
	{ x: 0.1, y: 3.5, width: 0.2, height: 6.6 },
	{ x: 11.9, y: 3.5, width: 0.2, height: 6.6 },
	{ x: 6, y: 1.6, width: 0.2, height: 2.8 },
	{ x: 6, y: 5.4, width: 0.2, height: 2.8 },
];

let stage: ReturnType<typeof mountLesson>;
let crowd: { body: Body; goal?: Point }[] = [];
let crossed = 0;
let elapsed = 0;

export const doorwayCrowd = new Example({
	name: "Doorway Crowd",
	key: "doorway-crowd",
	description:
		"288 agents share one doorway just over three agents wide. Each steers toward the opening while rigid-body contacts decide who gets through. Watch the queue compress against the divider and spread out on the other side.",
	onInit(world) {
		stage = mountLesson(
			"Amber agents are waiting to cross. Teal agents have cleared the doorway. Replay to watch the queue form again.",
		);
		for (const wall of walls)
			world.createBody({
				...wall,
				type: gearbox.bodyTypes.FIXED_OBJECT,
				shape: gearbox.shapes.AABB,
				friction: 0,
				restitution: 0,
			});
		const reset = () => {
			for (const { body } of crowd) world.removeBody(body);
			crossed = elapsed = 0;
			crowd = Array.from({ length: rows * columns }, (_, i) => ({
				body: world.createBody({
					x: 0.55 + Math.floor(i / rows) * 0.33,
					y: 0.61 + (i % rows) * 0.34,
					shape: gearbox.shapes.CIRCLE,
					radius,
					mass: 1,
					friction: 0,
					restitution: 0,
				}),
			}));
		};
		const replay = document.createElement("button");
		replay.type = "button";
		replay.textContent = "Replay";
		replay.onclick = reset;
		stage.actions.append(replay);
		reset();
	},
	onTick(_world, dt) {
		if (crossed < crowd.length) elapsed += dt;
		const response = Math.min(1, dt * 7);
		for (const agent of crowd) {
			const { body } = agent;
			const { x, y } = body;
			if (!agent.goal && x > 6.1 + radius) {
				// Fill the far side first so arrivals leave space at the threshold.
				agent.goal = { x: 11.45 - Math.floor(crossed / rows) * 0.31, y: 0.61 + (crossed % rows) * 0.34 };
				crossed++;
			}
			const dx = agent.goal ? agent.goal.x - x : Math.max(0.18, 5.85 - x);
			const dy = (agent.goal?.y ?? 3.5) - y;
			const scale = Math.min(4, 1.65 / Math.hypot(dx, dy));
			body.vx += (dx * scale - body.vx) * response;
			body.vy += (dy * scale - body.vy) * response;
		}
	},
	onRender() {
		stage.status(`${crossed} / ${crowd.length} through · ${elapsed.toFixed(1)} s`);
		stage.drawBoard();
		const { ctx } = stage;
		ctx.fillStyle = "#12333980";
		ctx.fillRect(6.1, 0.2, 5.7, 6.6);
		ctx.fillStyle = "#92a6be";
		for (const { x, y, width, height } of walls) ctx.fillRect(x - width / 2, y - height / 2, width, height);
		for (const { body, goal } of crowd) drawDisc(ctx, body, radius - 0.012, goal ? "#5eead4" : "#ffbb60");
	},
	onCleanup() {
		stage.destroy();
		crowd = [];
	},
});
