import type { Scenario } from "./scenarios";

const springHz = 1.5;
const dampingRatio = 0.08;
const initialHeadSpeed = 0.6;
const spacing = 0.2;

// Three equal free masses with identical springs. The initial velocity pattern
// (-1/2, 1, -1/2) excites only the chain Laplacian's eigenmode of eigenvalue 3.
// Each joint's reduced mass is m/2, so x'' + 3 ζω x' + (3/2) ω² x = 0.
export function exactHeadX(seconds: number): number {
	const omega = 2 * Math.PI * springHz;
	const decay = 1.5 * dampingRatio * omega;
	const frequency = Math.sqrt(1.5 * omega ** 2 - decay ** 2);
	return (initialHeadSpeed * Math.exp(-decay * seconds) * Math.sin(frequency * seconds)) / frequency;
}

export const precisionStage: Scenario = {
	name: "Nozzle Accuracy",
	help: "A pick-and-place nozzle recoils between two spring-mounted carriages. Amber marks its exact damped trajectory. Three 1 kg masses and two identical 1.5 Hz springs (damping ratio 0.08) oscillate in one mode with a closed-form solution. The ruler shows the simulated miss. The score is RMS position error in millimetres over 120 frames at 60 Hz. Lower is better. Each engine takes one single-threaded step per frame. Matter.js uses physical spring forces and p2.js uses its linear spring.",
	metricLabel: "Nozzle position error · running RMS (mm)",
	setup(adapter) {
		if (!adapter.createSpringJoint) throw new Error("The positioning stage requires spring joints.");
		adapter.setGravity(0, 0);
		for (let i = 0; i < 3; i++) {
			adapter.createCircle(i + 1, (i - 1) * spacing, 0, 0.015, false, {
				mass: 1,
				linearDamping: 0,
				canSleep: false,
				vx: i === 1 ? initialHeadSpeed : -initialHeadSpeed / 2,
			});
		}
		for (let i = 1; i <= 2; i++) {
			adapter.createSpringJoint(i, i, i + 1, { length: spacing, frequencyHz: springHz, dampingRatio });
		}
	},
	getMetric(adapter, state) {
		state.measuredX = adapter.getPosition(2).x;
		state.expectedX = exactHeadX(state.time ?? 0);
		if (!state.step) return 0;
		const errorMm = 1000 * (state.measuredX - state.expectedX);
		state.sumSquared = (state.sumSquared ?? 0) + errorMm ** 2;
		return Math.sqrt(state.sumSquared / state.step);
	},
};

// Render the physical carriages on the rail and magnify the signed tracking
// error on a separate ruler. The drawing never feeds back into the simulation.
export function drawPrecisionStage(canvas: HTMLCanvasElement, xs: number[], time: number, rms: number) {
	const ctx = canvas.getContext("2d")!;
	const { width, height } = canvas;
	const scale = width / 0.54;
	const px = (x: number) => width / 2 + x * scale;
	const rail = height * 0.43;
	const target = exactHeadX(time);
	ctx.clearRect(0, 0, width, height);
	ctx.save();
	ctx.lineWidth = 2;
	ctx.font = "12px system-ui";
	ctx.textAlign = "center";
	ctx.fillStyle = "#cbd5e1";
	ctx.fillText("Nozzle tracking error", width / 2, height * 0.18);
	ctx.font = "bold 20px system-ui";
	ctx.fillStyle = "#fff";
	ctx.fillText(rms.toFixed(2) + " mm RMS", width / 2, height * 0.18 + 24);
	// Linear guide, tool carriage and circuit-board landing pads.
	ctx.fillStyle = "#1b2c38";
	ctx.fillRect(px(-0.25), rail - 12, scale * 0.5, 22);
	ctx.fillStyle = "#7091a3";
	ctx.fillRect(px(-0.25), rail - 12, scale * 0.5, 2);
	ctx.fillRect(px(-0.25), rail + 8, scale * 0.5, 2);
	for (let j = 0; j < 2; j++) {
		const left = px(xs[j]),
			right = px(xs[j + 1]);
		ctx.strokeStyle = "#bccbd3";
		ctx.beginPath();
		ctx.moveTo(left, rail);
		for (let k = 1; k < 20; k++) ctx.lineTo(left + ((right - left) * k) / 20, rail + (k % 2 ? -4 : 4));
		ctx.lineTo(right, rail);
		ctx.stroke();
	}
	for (const [i, x] of xs.entries()) {
		ctx.fillStyle = i === 1 ? "#00e5ef" : "#97a5b2";
		ctx.fillRect(px(x) - 11, rail - 10, 22, 20);
		ctx.fillStyle = "#162831";
		ctx.fillRect(px(x) - 7, rail - 6, 14, 4);
	}
	const tip = px(xs[1]);
	ctx.fillStyle = "#b5d9df";
	ctx.fillRect(tip - 5, rail + 10, 10, 9);
	ctx.beginPath();
	ctx.moveTo(tip - 5, rail + 19);
	ctx.lineTo(tip, rail + 26);
	ctx.lineTo(tip + 5, rail + 19);
	ctx.fill();
	ctx.fillStyle = "#245046";
	ctx.fillRect(px(-0.17), rail + 32, scale * 0.34, 7);
	ctx.fillStyle = "#c3aa67";
	for (let i = -4; i <= 4; i++) ctx.fillRect(px(i * 0.035) - 3, rail + 32, 6, 3);
	ctx.strokeStyle = "#ffc46b";
	ctx.setLineDash([3, 3]);
	ctx.beginPath();
	ctx.moveTo(px(target), rail - 18);
	ctx.lineTo(px(target), rail + 32);
	ctx.stroke();
	ctx.setLineDash([]);
	const y = height * 0.75;
	const mm = 1000 * (xs[1] - target);
	const ruler = (width * 0.36) / 25;
	ctx.font = "12px system-ui";
	ctx.fillStyle = "#ffc46b";
	ctx.fillText("Exact target", width / 2, y - 13);
	ctx.strokeStyle = "#758392";
	ctx.beginPath();
	ctx.moveTo(width / 2 - 25 * ruler, y);
	ctx.lineTo(width / 2 + 25 * ruler, y);
	for (let mark = -25; mark <= 25; mark += 5) {
		const x = width / 2 + mark * ruler;
		ctx.moveTo(x, y - 3);
		ctx.lineTo(x, y + 4);
	}
	ctx.stroke();
	ctx.fillStyle = "#cbd5e1";
	ctx.fillText("−25 mm", width / 2 - 25 * ruler, y + 20);
	ctx.fillText("+25 mm", width / 2 + 25 * ruler, y + 20);
	ctx.fillStyle = "#00e5ef";
	ctx.beginPath();
	ctx.arc(width / 2 + mm * ruler, y, 4, 0, 2 * Math.PI);
	ctx.fill();
	ctx.restore();
}
