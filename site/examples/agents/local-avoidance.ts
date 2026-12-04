import gearbox from "gearbox2d";
import type { Body } from "gearbox2d";
import Example from "../engine-wrapper.js";
import { drawDisc, drawLabel, drawPath, mountLesson, velocityTo, type Point } from "../lesson-stage.js";

const radius = 0.32;
const neighbourRange = 3;
const speed = 2.1;
const routes = [
	{ start: { x: 2.6, y: 3.5 }, goal: { x: 9.4, y: 3.5 }, color: "#5eead4", label: "A" },
	{ start: { x: 6, y: 0.7 }, goal: { x: 6, y: 6.3 }, color: "#c6a8ff", label: "B" },
];

type Runner = { body: Body; sideTime: number; trail: Point[] };
let demo: {
	stage: ReturnType<typeof mountLesson>;
	runners: Runner[];
	running: boolean;
	avoidance: boolean;
	contacts: number;
	step: number;
};

// Project the two preferred velocities forward and measure their closest separation.
function predictsContact(body: Body, velocity: Point, neighbour: Body, otherVelocity: Point) {
	const x = neighbour.x - body.x;
	const y = neighbour.y - body.y;
	const vx = otherVelocity.x - velocity.x;
	const vy = otherVelocity.y - velocity.y;
	const relativeSpeedSquared = vx * vx + vy * vy;
	if (relativeSpeedSquared < 0.0001) return false;
	const t = -(x * vx + y * vy) / relativeSpeedSquared;
	return t > 0 && t < 1 && Math.hypot(x + vx * t, y + vy * t) < 2 * radius + 0.25;
}

export const localAvoidanceExample = new Example({
	name: "Local Avoidance",
	key: "local-avoidance",
	description:
		"Two agents cross an open intersection on fixed routes. Turn avoidance on to let each agent use a batched radius query to find the other and steer aside before their paths meet. The dotted lines show the planned routes. The solid trails show where the bodies actually went.",
	onInit: (world) => {
		const stage = mountLesson(
			"Play the same crossing with avoidance on and off. Compare the trails and body contacts.",
		);
		const play = document.createElement("button");
		play.type = "button";
		play.textContent = "Play crossing";
		const toggle = document.createElement("button");
		toggle.type = "button";
		toggle.textContent = "Avoidance on";
		toggle.setAttribute("aria-pressed", "true");
		stage.actions.append(play, toggle);
		demo = { stage, runners: [], running: false, avoidance: true, contacts: 0, step: 0 };

		const reset = (running: boolean) => {
			for (const { body } of demo.runners) world.removeBody(body);
			demo.runners = routes.map(({ start }) => ({
				body: world.createBody({
					...start,
					shape: gearbox.shapes.CIRCLE,
					radius,
					mass: 1,
					restitution: 0,
					wantsEvents: true,
				}),
				sideTime: 0,
				trail: [start],
			}));
			demo.contacts = 0;
			demo.step = 0;
			demo.running = running;
			stage.status(running ? "Crossing · 0 contacts" : "Ready");
		};
		reset(false);
		world.onCollisionStart = () => {
			if (demo.running) demo.contacts++;
		};
		play.addEventListener("click", () => {
			play.textContent = "Replay crossing";
			reset(true);
		});
		toggle.addEventListener("click", () => {
			demo.avoidance = !demo.avoidance;
			toggle.textContent = `Avoidance ${demo.avoidance ? "on" : "off"}`;
			toggle.setAttribute("aria-pressed", String(demo.avoidance));
			play.textContent = "Replay crossing";
			reset(true);
		});
	},
	onTick: (world, dt) => {
		if (!demo.running) return;
		const bodies = demo.runners.map(({ body }) => body);
		const preferred = bodies.map((body, i) => velocityTo(body, routes[i].goal, speed, dt));
		const neighbours = demo.avoidance
			? world.queryRadiusBatch(
					bodies.flatMap(({ x, y }) => [x, y, neighbourRange]),
					bodies,
				)
			: [[], []];
		const sample = ++demo.step % 5 === 0;
		let allArrived = true;
		for (const [i, runner] of demo.runners.entries()) {
			const { body } = runner;
			const { goal } = routes[i];
			if (sample) runner.trail.push({ x: body.x, y: body.y });
			if (Math.hypot(goal.x - body.x, goal.y - body.y) < 0.02) {
				body.vx = body.vy = 0;
				continue;
			}
			allArrived = false;
			const velocity = preferred[i];
			const neighbour = neighbours[i][0];
			if (neighbour && predictsContact(body, velocity, neighbour, preferred[1 - i])) {
				runner.sideTime = 0.5;
			}
			const steer = Math.min(1, runner.sideTime * 5) * 0.65;
			runner.sideTime = Math.max(0, runner.sideTime - dt);
			// Steer to the right of the preferred direction, then converge on the original goal.
			body.vx = velocity.x - velocity.y * steer;
			body.vy = velocity.y + velocity.x * steer;
		}
		demo.running = !allArrived;
		demo.stage.status(
			`${allArrived ? "Both arrived" : "Crossing"} · ${demo.contacts} ${demo.contacts === 1 ? "contact" : "contacts"}`,
		);
	},
	onRender: () => {
		const { stage } = demo;
		const { ctx } = stage;
		stage.drawBoard();
		for (const [i, { body, trail }] of demo.runners.entries()) {
			const { start, goal, color, label } = routes[i];
			drawPath(ctx, [start, goal], color, true);
			drawPath(ctx, [...trail, body], color);
			drawDisc(ctx, goal, 0.24, color);
			drawDisc(ctx, goal, 0.16, "#0b1725");
			drawDisc(ctx, body, radius, color);
			drawLabel(ctx, label, body, "#102032");
		}
	},
	onCleanup: (world) => {
		world.onCollisionStart = undefined;
		demo.stage.destroy();
	},
});
