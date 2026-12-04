import type { Scenario } from "./scenarios";
import type { PhysicsEngineAdapter } from "../utils/physics-protocol";

const material = { restitution: 0.35, sFriction: 0.4, kFriction: 0.4, linearDamping: 0, angularDamping: 0 };
const binCount = 3;
const depth = 4.1;
const radius = 0.18;
const circlesPerRow = 8;
const waves = 12;
const settleSeconds = 12;
const stepsPerWave = settleSeconds * 60;

function binCenter(bin: number) {
	return (bin - 1) * 4;
}

function dropWave(adapter: PhysicsEngineAdapter, state: { count: number }, wave: number) {
	for (let bin = 0; bin < binCount; bin++) {
		for (let column = 0; column < circlesPerRow; column++) {
			const phase = column * 17 + bin * 11 + wave * 7;
			const x = binCenter(bin) + (column - (circlesPerRow - 1) / 2) * 0.37 + 0.003 * Math.sin(phase);
			const y = -depth + radius - 0.04 * Math.cos(phase);
			adapter.createCircle(++state.count, x, y, radius, false, material);
		}
	}
}

export const circlePile: Scenario = {
	name: "Circle Pile",
	help: "Eight circles drop into each of three bins every 12 seconds. After 12 drops, each bin holds 96 circles. The chart counts one awake body-step per awake circle per step, including the final 12 seconds of settling. Lower means less time spent awake.",
	metricLabel: "Cumulative awake body-steps",
	csvMetric: "awake_body_steps",
	compareKrb: true,
	captureDuration: waves * settleSeconds,
	viewWidth: 12.5,
	viewY: { top: -5, bottom: 1 },
	setup(adapter, state) {
		adapter.clear();
		adapter.setGravity(0, 9.8);
		adapter.enableSleeping?.();
		state.awakeSteps = 0;
		state.count = 0;
		for (let bin = 0; bin < binCount; bin++) {
			const x = binCenter(bin);
			adapter.createBox(`floor-${bin}`, x, 0.5, 3.8, 1, true, material);
			for (const side of [-1, 1]) {
				adapter.createBox(
					`wall-${bin}-${side}`,
					x + side * 1.7,
					(0.5 - depth) / 2,
					0.4,
					depth + 0.5,
					true,
					material,
				);
			}
		}
		dropWave(adapter, state, 0);
	},
	afterStep(adapter, state, step) {
		for (let id = 1; id <= state.count; id++) {
			if (!adapter.isBodySleeping(id)) state.awakeSteps++;
		}
		if (step % stepsPerWave === 0 && step < waves * stepsPerWave) {
			dropWave(adapter, state, step / stepsPerWave);
		}
	},
	getMetric: (_adapter, state) => state.awakeSteps,
};
