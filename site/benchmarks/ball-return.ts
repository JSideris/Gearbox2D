import type { Scenario } from "./scenarios";
import type { PhysicsEngineAdapter } from "../utils/physics-protocol";

const heights = [0.05, 0.25, 1, 2];
const pads = [-2.6, 0, 2.6];
const gravity = 9.8;
const restitution = 0.8;
const radius = 0.12;
const horizontalSpeed = 1;
const waveSteps = 240;
const material = { restitution, sFriction: 0, kFriction: 0, linearDamping: 0, angularDamping: 0 };

interface Trial {
	id: number;
	pad: number;
	rising: boolean;
	done: boolean;
	peak: number;
}

interface ReturnState {
	wave: number;
	trials: Trial[];
	awakeSteps: number;
}

function release(adapter: PhysicsEngineAdapter, state: ReturnState, wave: number) {
	state.wave = wave;
	state.trials = pads.map((pad, lane) => {
		const id = wave * pads.length + lane + 1;
		// Start at three phases of the same free-fall trajectory, preserving its energy.
		const phase = lane / (pads.length * 60);
		const flight = Math.sqrt((2 * heights[wave]) / gravity);
		adapter.createCircle(
			id,
			pad - horizontalSpeed * (flight - phase),
			-radius - heights[wave] + 0.5 * gravity * phase * phase,
			radius,
			false,
			{ ...material, vx: horizontalSpeed, vy: gravity * phase },
		);
		return { id, pad, rising: false, done: false, peak: 0 };
	});
}

export const ballReturn: Scenario = {
	name: "Arcade Ball Return",
	help: "Three balls approach separate pads at different phases of a 60 Hz step. Each wave raises the release height. Gold stripes mark the target center height for restitution 0.8; cyan ticks mark the measured first apex. The chart averages absolute errors across each wave as percentage points of drop height. A missed bounce scores zero rebound. Balls then fall into the shared bin.",
	metricLabel: "Mean absolute rebound error (percentage points)",
	csvMetric: "mean_abs_rebound_error_pp",
	xAxis: { label: "Release height (m)", column: "release_height_m", value: (state) => heights[state.wave] },
	csvExtras: { awake_body_steps: (state) => state.awakeSteps },
	sampleInterval: waveSteps,
	captureDuration: (heights.length * waveSteps) / 60,
	compareKrb: true,
	viewWidth: 9.8,
	viewY: { top: -2.7, bottom: 3.7 },
	setup(adapter, state) {
		adapter.clear();
		adapter.enableSleeping?.();
		adapter.setGravity(0, gravity);
		state.awakeSteps = 0;
		// A dissipative catch bin; the scored impacts occur only on the upper pads.
		const bin = { ...material, restitution: 0.1, sFriction: 0.4, kFriction: 0.3 };
		adapter.createBox("bin-floor", 0, 3.25, 9.4, 0.4, true, bin);
		for (const side of [-1, 1]) adapter.createBox(`rail-${side}`, side * 4.6, 1.7, 0.2, 3, true, bin);
		for (const [lane, x] of pads.entries())
			adapter.createBox(`pad-${lane}`, x - 0.2, 0.1, 0.85, 0.2, true, material);
		release(adapter, state, 0);
	},
	afterStep(adapter, state: ReturnState, step) {
		for (let id = 1; id <= (state.wave + 1) * pads.length; id++) {
			if (!adapter.isBodySleeping(id)) state.awakeSteps++;
		}
		// Spawn immediately after a sample boundary's following step. The previous
		// wave and its apexes remain available to the sampler at the boundary.
		if (step % waveSteps === 1 && step > 1) {
			release(adapter, state, Math.floor(step / waveSteps));
			return;
		}
		for (const trial of state.trials) {
			if (trial.done) continue;
			const pos = adapter.getPosition(trial.id);
			const vy = adapter.getVelocity(trial.id).y;
			if (vy < 0) trial.rising = true;
			if (trial.rising) {
				trial.peak = Math.max(trial.peak, -pos.y - radius);
				if (vy >= 0) trial.done = true;
			} else if (pos.y > 0 || pos.x > trial.pad + 0.225 + radius || adapter.isBodySleeping(trial.id)) {
				trial.done = true;
			}
		}
	},
	getMetric(_adapter, state: ReturnState) {
		if (state.trials.some((trial) => !trial.done)) return undefined;
		const height = heights[state.wave];
		return (
			(100 * state.trials.reduce((sum, trial) => sum + Math.abs(trial.peak / height - restitution ** 2), 0)) /
			pads.length
		);
	},
	drawOverlay(ctx, state: ReturnState) {
		const target = -radius - heights[state.wave] * restitution ** 2;
		for (const trial of state.trials) {
			ctx.fillStyle = "#fbbf24";
			ctx.fillRect(trial.pad - 0.25, target - 0.012, 1.1, 0.024);
			if (trial.rising || trial.done) {
				ctx.fillStyle = "#22d3ee";
				ctx.fillRect(trial.pad + 0.25, -radius - trial.peak - 0.015, 0.42, 0.03);
			}
		}
	},
};
