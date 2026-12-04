import "./homebound.css";
import { sideLimit, type FlightState } from "./homebound-flight.js";

const stages = ["Ignition", "MECO", "Separate booster", "Release capsule", "Drogue chute", "Main canopy"];
const readings = ["Altitude", "Vertical", "Airspeed", "Pressure (Q)", "Fuel"];
const directions: Record<string, number> = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };

function write(node: Element, text: string) {
	if (node.textContent !== text) node.textContent = text;
}

export function createUI(actions: { stage(): void; reset(): void; wind(value: number): void }) {
	const root = document.createElement("section");
	root.className = "homebound";
	root.innerHTML = `
 <div class="hb-bar"><b>ISLAND POST <span>/ 01</span></b><time></time><span class="hb-keys">Steer A / D or ← → &nbsp; · &nbsp; Stage Space</span>
 <label>Wind <select aria-label="Wind"><option value="0">Calm</option><option value="4" selected>East</option><option value="-4">West</option></select></label>
 <label>Warp <select aria-label="Time warp">${[1, 2, 4, 8].map((n) => `<option value="${n}">${n}×</option>`).join("")}</select></label></div>
 <div class="hb-view">
 <canvas role="img" aria-label="Pip's flight above the island sea"></canvas>
 <dl class="hb-panel hb-data">${readings.map((label) => `<dt>${label}</dt><dd></dd>`).join("")}
 <dd><meter aria-label="Fuel remaining" min="0" max="1"></meter></dd></dl>
 <ol aria-label="Staging queue" class="hb-panel hb-queue">${stages.map((name, i) => `<li title="${i === 1 ? "Main engine cutoff" : name}"><b>${i + 1}</b>${name}</li>`).join("")}</ol>
 </div>
 <div class="hb-controls">
 <button type="button" aria-label="Steer left" title="Steer left (A or ←)" aria-keyshortcuts="A ArrowLeft">←</button>
 <button type="button" aria-label="Steer right" title="Steer right (D or →)" aria-keyshortcuts="D ArrowRight">→</button>
 <div class="hb-message" role="status"><strong></strong><span></span></div>
 <button type="button" class="hb-stage" aria-keyshortcuts="Space">STAGE</button></div>`;
	document.getElementById("canvas-container")!.append(root);
	const canvas = root.querySelector("canvas")!,
		clock = root.querySelector("time")!,
		meter = root.querySelector("meter")!,
		status = root.querySelector("strong")!,
		hint = root.querySelector(".hb-message span")!;
	const [wind, warp] = root.querySelectorAll("select"),
		[left, right, stage] = root.querySelectorAll("button");
	const values = root.querySelectorAll("dd"),
		queue = root.querySelectorAll("li");
	wind.onchange = () => actions.wind(+wind.value);
	// Return keyboard controls to flight after a pointer selection.
	for (const select of [wind, warp]) {
		let pointer = false;
		select.onpointerdown = () => {
			pointer = true;
		};
		select.onkeydown = () => {
			pointer = false;
		};
		select.addEventListener("change", () => {
			if (pointer) select.blur();
		});
	}
	let finished = false;
	stage.onclick = () => (finished ? actions.reset() : actions.stage());
	let steering = 0;
	const held = new Map<string | number, number>();
	function steer(key: string | number, value: number) {
		if (value) held.set(key, value);
		else held.delete(key);
		const inputs = Array.from(held.values());
		steering = Number(inputs.includes(1)) - Number(inputs.includes(-1));
		left.classList.toggle("held", inputs.includes(-1));
		right.classList.toggle("held", inputs.includes(1));
	}
	for (const [button, sign] of [
		[left, -1],
		[right, 1],
	] as const) {
		button.onpointerdown = (e) => {
			if (e.button !== 0) return;
			e.preventDefault();
			button.setPointerCapture(e.pointerId);
			steer(e.pointerId, sign);
		};
		button.onlostpointercapture = (e) => steer(e.pointerId, 0);
		button.oncontextmenu = (e) => e.preventDefault();
	}
	const events = new AbortController(),
		opts = { signal: events.signal };
	window.addEventListener(
		"keydown",
		(e) => {
			if (e.altKey || e.metaKey || e.ctrlKey || e.defaultPrevented) return;
			const target = e.target;
			if (
				target instanceof HTMLElement &&
				(target.isContentEditable ||
					target.closest(
						"input,textarea,select,button:not(.homebound button),[role=textbox],.monaco-editor,.cm-editor",
					))
			)
				return;
			if (e.code === "Space") {
				e.preventDefault();
				if (!e.repeat) stage.click();
			} else if (directions[e.code]) {
				e.preventDefault();
				steer(e.code, directions[e.code]);
			}
		},
		opts,
	);
	window.addEventListener(
		"keyup",
		(e) => {
			if (directions[e.code]) steer(e.code, 0);
		},
		opts,
	);
	window.addEventListener(
		"blur",
		() => {
			held.clear();
			steer("", 0);
		},
		opts,
	);
	return {
		canvas,
		get steer() {
			return steering;
		},
		get wind() {
			return +wind.value;
		},
		get warp() {
			return +warp.value;
		},
		render(s: FlightState) {
			finished = s.outcome !== "flying";
			write(clock, `T+${s.t.toFixed(1)}s`);
			write(values[0], `${Math.max(0, -s.pod.y).toFixed(0)} m`);
			write(values[1], `${(Math.abs(s.pod.vy) < 0.05 ? 0 : -s.pod.vy).toFixed(1)} m/s`);
			write(values[2], `${s.airspeed.toFixed(1)} m/s`);
			write(values[3], `${(s.q / 1000).toFixed(2)} kPa`);
			write(values[4], `${Math.round(100 * s.fuel)}%`);
			if (meter.value !== s.fuel) meter.value = s.fuel;
			queue.forEach((item, i) => {
				const state = i < s.stage ? "done" : !finished && i === s.stage ? "next" : "";
				if (item.className !== state) {
					item.className = state;
					if (state === "next") item.setAttribute("aria-current", "step");
					else item.removeAttribute("aria-current");
					write(item.firstElementChild!, state === "done" ? "✓" : String(i + 1));
				}
			});
			const titles = [
				"Ready for launch",
				s.fuel > 0 ? "Powered ascent" : "Fuel depleted",
				"Engine cutoff",
				"Booster away",
				"Capsule free",
				"Under drogue",
				"Under main canopy",
			];
			const next = [
				"Ignite the engine",
				"Main engine cutoff",
				"Separate the booster",
				"Release the capsule",
				"Deploy the drogue",
				"Open the main canopy",
				"Watch for splashdown",
			];
			write(
				status,
				finished
					? s.outcome === "safe"
						? "Home safe"
						: s.outcome === "breakup"
							? "Broke apart"
							: "Hard impact"
					: titles[s.stage],
			);
			const warning = !finished && s.stage > 0 && s.stage < 3 && s.sideLoad > 0.4 * sideLimit;
			hint.classList.toggle("hb-warning", warning);
			write(
				hint,
				finished
					? s.outcome === "breakup"
						? "Excessive side load"
						: `Impact · ${s.impactSpeed.toFixed(1)} m/s`
					: warning
						? "High side load · Ease steering"
						: next[s.stage],
			);
			write(stage, finished ? "RESET" : "STAGE");
			const disabled = !finished && s.stage >= stages.length;
			if (stage.disabled !== disabled) stage.disabled = disabled;
			const title = finished ? "Reset flight" : next[s.stage] + " (Space)";
			if (stage.title !== title) stage.title = title;
		},
		cleanup() {
			events.abort();
			root.remove();
		},
	};
}
