import Example from "../engine-wrapper.js";
import captures from "./wind-shadow.json";
import "./work-examples.css";

let panel: HTMLElement;
const scale = 42;
const cx = 252;
const cy = 116;
const pixel = ([x, y]: number[]) => [cx + x * scale, cy + y * scale];
const polygon = (points: number[][]) => points.map((p) => pixel(p).join(",")).join(" ");

export const windShadow = new Example({
	name: "The Wind Shadow",
	key: "wind-shadow",
	description:
		"Turn the wind across a wing made from six triangles. The two guides touch the outermost points. Their spacing is the projected width used by silhouette drag. Compare the vertices examined for the same wind direction.",
	onInit: () => {
		panel = document.createElement("section");
		panel.className = "work-replay wind-shadow";
		panel.innerHTML = `<header><span>Native engine replay</span><h2>The Wind Shadow</h2></header>
			<div class="work-controls">
				<label>Width calculation <select><option>Cached hull</option><option>Scan every piece</option></select></label>
				<label>Wind angle <input type="range" min="0" max="180" step="5" value="0"><b></b></label>
				<button type="button">Reshape wing</button>
			</div>
			<svg viewBox="0 -60 500 350" role="img"></svg>
			<output aria-live="polite"></output><p></p>`;
		document.getElementById("canvas-container")!.append(panel);
		const select = panel.querySelector("select")!;
		const angle = panel.querySelector("input")!;
		const button = panel.querySelector("button")!;
		const svg = panel.querySelector("svg")!;
		let stage = 0;
		function draw() {
			const record = captures[stage];
			const degrees = Number(angle.value);
			const radians = (degrees * Math.PI) / 180;
			const dx = Math.cos(radians),
				dy = Math.sin(radians);
			const nx = -dy,
				ny = dx;
			const cached = select.selectedIndex === 0;
			const points = cached ? record.hull : record.pieces.flat();
			const dots = points.map(([x, y]) => x * nx + y * ny);
			const lo = Math.min(...dots),
				hi = Math.max(...dots);
			const width = record.widths[degrees / 5][cached ? 1 : 0];
			const guides = [lo, hi]
				.map(
					(d) =>
						`<path d="M ${cx + nx * d * scale - dx * 160} ${cy + ny * d * scale - dy * 160} l ${dx * 320} ${dy * 320}" stroke="#95b7cb" stroke-dasharray="5 4"/>`,
				)
				.join("");
			const bracketX = cx + dx * 132 + nx * lo * scale;
			const bracketY = cy + dy * 132 + ny * lo * scale;
			const triangles = record.pieces
				.map((p) => `<polygon points="${polygon(p)}" fill="#214152" stroke="#89a6b2"/>`)
				.join("");
			const marks = points
				.map((p) => {
					const [x, y] = pixel(p);
					return `<circle cx="${x}" cy="${y}" r="3.5" fill="#ffbd7b"/>`;
				})
				.join("");
			svg.innerHTML = `<g fill="none">${triangles}
				${cached ? `<polygon points="${polygon(record.hull)}" stroke="#76e4cf" stroke-width="2.5"/>` : ""}
				${guides}<g stroke="#76e4cf" stroke-width="2">
				<path d="M ${bracketX} ${bracketY} l ${nx * (hi - lo) * scale} ${ny * (hi - lo) * scale}"/>
				${[lo, hi].map((d) => `<path d="M ${cx + dx * 127 + nx * d * scale} ${cy + dy * 127 + ny * d * scale} l ${dx * 10} ${dy * 10}"/>`).join("")}
				</g>${marks}</g>
				<g transform="translate(39 48) rotate(${degrees})" stroke="#a9cee5" fill="none" stroke-width="3">
					<path d="M -16 0 H 16 l -6 -5 M 16 0 l -6 5"/></g><text x="20" y="85" fill="#b6cbda">Wind</text>`;
			svg.setAttribute(
				"aria-label",
				`Wing outline and wind guides, ${degrees} degrees, width ${width.toFixed(2)} metres`,
			);
			panel.querySelector("b")!.textContent = `${degrees}°`;
			panel.querySelector("output")!.textContent =
				`${points.length} vertex projections · ${width.toFixed(2)} m projected width`;
			panel.querySelector("p")!.textContent = stage
				? `Two triangle fixtures changed before the next step. It rebuilt the outline once (build ${record.builds}). Turning the wind reuses it.`
				: "Orange dots mark the vertices examined. The scan counts shared corners once per triangle. Turn the wind to reuse the same outline.";
			button.textContent = stage ? "Replay original wing" : "Reshape wing";
		}
		select.onchange = draw;
		angle.oninput = draw;
		button.onclick = () => {
			stage = 1 - stage;
			draw();
		};
		draw();
	},
	onCleanup: () => panel.remove(),
});
