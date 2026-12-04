import type { World } from "gearbox2d";
import Example from "../engine-wrapper.js";
import { paint } from "./homebound-art.js";
import { createFlight } from "./homebound-flight.js";
import { createUI } from "./homebound-ui.js";

function flight(world: World) {
	let sim: ReturnType<typeof createFlight>;
	const ui = createUI({
		stage: () => sim.stage(),
		wind: (value) => sim.breeze(value),
		reset() {
			sim.cleanup();
			sim = createFlight(world, ui.wind);
		},
	});
	sim = createFlight(world, ui.wind);
	const canvas = ui.canvas,
		ctx = canvas.getContext("2d")!;
	return {
		tick(dt: number) {
			// The host already advanced one fixed step. Every extra step samples controls and loads too.
			for (let i = 0; i < ui.warp; i++) {
				if (i) world.step();
				sim.tick(dt, ui.steer);
			}
		},
		render() {
			ui.render(sim.state);
			const w = canvas.clientWidth,
				h = canvas.clientHeight;
			if (!w || !h) return;
			const d = Math.min(2, devicePixelRatio);
			if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) {
				canvas.width = Math.round(w * d);
				canvas.height = Math.round(h * d);
			}
			ctx.setTransform(d, 0, 0, d, 0, 0);
			paint(ctx, w, h, sim.state);
		},
		cleanup() {
			sim.cleanup();
			ui.cleanup();
		},
	};
}
let active: ReturnType<typeof flight> | undefined;
export const homeboundExample = new Example({
	key: "homebound",
	name: "Homebound · Island Post",
	description:
		"Fly Pip home. Tap STAGE or press Space for each action, including engine cutoff. Steer with the arrows or A/D. Watch fuel and air loads, release the capsule, then stage the drogue and main canopy for a gentle landing. Time warp runs extra fixed physics steps.",
	onInit(world) {
		active = flight(world);
	},
	onTick(_world, dt) {
		active?.tick(dt);
	},
	onRender() {
		active?.render();
	},
	onCleanup() {
		active?.cleanup();
		active = undefined;
	},
	onInitRaw:
		"(world) => { /* Full vehicle, staging and air loads live in site/examples/showcase/homebound-flight.ts. */ }",
	onTickRaw: "() => { /* Each fixed step samples steering, fuel, aerodynamic load and landing speed. */ }",
	onRenderRaw: "() => { /* See homebound-art.ts and homebound-ui.ts for artwork and controls. */ }",
});
