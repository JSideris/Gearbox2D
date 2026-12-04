import Example from "../engine-wrapper.js";
import traces from "./traces.json";
import "./work-examples.css";

const colors = ["#79dfcb", "#edaa6c", "#bea1fa", "#71bafb"];
const names = ["A", "B", "C", "D"];

function replay(name: string, key: string, description: string, controls: string, mount: (host: HTMLElement) => void) {
	let panel: HTMLElement;
	return new Example({
		name,
		key,
		description,
		onInit: () => {
			panel = document.createElement("section");
			panel.className = "work-replay";
			panel.innerHTML = `<header><span>Native engine replay</span><h2>${name}</h2></header>
			<div class="work-controls">${controls}</div><svg viewBox="0 0 600 250" role="img"></svg>
			<output aria-live="polite"></output><p></p>`;
			document.getElementById("canvas-container")!.append(panel);
			mount(panel);
		},
		onCleanup: () => panel.remove(),
	});
}

function writeFrame(host: HTMLElement, drawing: string, stats: string, caption: string, alt: string) {
	const svg = host.querySelector("svg")!;
	svg.setAttribute("aria-label", alt);
	svg.innerHTML = drawing;
	host.querySelector("output")!.textContent = stats;
	host.querySelector("p")!.textContent = caption;
}

function text(x: number, y: number, value: string, color = "#deecee", size = 16) {
	return `<text x="${x}" y="${y}" fill="${color}" font-size="${size}">${value}</text>`;
}

export const layerExample = replay(
	"Collision Mask Biasing",
	"collision-mask-biasing",
	"Two trees receive the same 96 awake boxes in the same order. Each layer collides only with itself. Both trees use collision masks during traversal. **Mask bias** also considers layers when choosing where to insert a box, which can place whole incompatible groups in separate branches. Compare the work at each density.",
	`<label>Box spacing <select><option>Dense</option><option>Medium</option><option>Sparse</option></select></label>
	<button data-mode aria-pressed="true">Mask bias on</button><button data-next>Next rejected pair</button>`,
	(host) => {
		const spacing = host.querySelector("select")!;
		const bias = host.querySelector<HTMLButtonElement>("[data-mode]")!;
		let index = 0;
		function draw() {
			const pair = traces.layers.slice(spacing.selectedIndex * 2, spacing.selectedIndex * 2 + 2);
			const enabled = bias.getAttribute("aria-pressed") === "true";
			const chosen = pair[Number(enabled)];
			const [a, b, na, nb, ia, ib] = chosen.examples[index % chosen.examples.length];
			let drawing = text(20, 24, "Node pairs tested", "#deecee", 19);
			for (const [i, data] of pair.entries()) {
				const y = 52 + i * 35;
				drawing += text(20, y, i ? "Bias on" : "Bias off");
				const w = (300 * data.visits) / Math.max(...pair.map((d) => d.visits));
				drawing +=
					`<rect x="112" y="${y - 14}" width="${w}" height="15" rx="3" fill="${i ? colors[0] : "#7792a1"}"/>` +
					text(425, y, String(data.visits));
			}
			// Depth-first leaf order makes every branch a contiguous strip.
			for (const [j, layer] of chosen.leaves.entries())
				drawing += `<rect x="${20 + j * 5.8}" y="101" width="5.2" height="16" fill="${colors[layer]}"/>`;
			for (const [start, count] of [
				[ia, na],
				[ib, nb],
			])
				drawing += `<rect x="${19 + start * 5.8}" y="98" width="${count * 5.8 + 1}" height="22" fill="none" stroke="#fff" stroke-width="2"/>`;
			drawing += text(20, 148, "Two rejected branches in tree order", "#deecee", 19);
			for (const [i, mask] of [a, b].entries()) {
				const x = 20 + i * 285;
				drawing += `<rect x="${x}" y="157" width="270" height="77" rx="6" fill="#1b3242"/>`;
				drawing += text(x + 12, 182, `${i ? nb : na} boxes · layers present`);
				let column = 0;
				for (let k = 0; k < 4; k++)
					if (mask & (1 << k)) drawing += text(x + 13 + 36 * column++, 216, names[k], colors[k], 23);
			}
			writeFrame(
				host,
				drawing,
				`${chosen.pairs} matching pairs in both trees`,
				`Each stripe is a box, colored by layer. The outlined branches share no layer, so one check rules out all ${na} × ${nb} pairings. Mask bias groups similar layers when it builds the tree.`,
				`Bias off tests ${pair[0].visits} node pairs. Bias on tests ${pair[1].visits}.`,
			);
		}
		spacing.onchange = () => {
			index = 0;
			draw();
		};
		bias.onclick = () => {
			const enabled = bias.getAttribute("aria-pressed") !== "true";
			bias.setAttribute("aria-pressed", String(enabled));
			bias.textContent = enabled ? "Mask bias on" : "Mask bias off";
			index = 0;
			draw();
		};
		host.querySelector<HTMLButtonElement>("[data-next]")!.onclick = () => {
			index++;
			draw();
		};
		draw();
	},
);

export const jointExample = replay(
	"Four Joints at Once",
	"four-joints-at-once",
	"Step through one velocity iteration for 12 distance joints. Each highlighted group is one solver call. A four-lane SIMD call updates four independent joints together. Any remaining joints run individually. In the hub every spoke writes to the same moving body, so the solver handles them one at a time.",
	`<label>Mechanism <select><option>Chain</option><option>Hub and spokes</option></select></label><button>Next solver call</button>`,
	(host) => {
		const mechanism = host.querySelector("select")!;
		let step = 0;
		function draw() {
			const hub = mechanism.selectedIndex === 1;
			const groups = traces.mechanisms[Number(hub)];
			const active = groups[step];
			const points = Array.from({ length: 13 }, (_, i) => {
				if (hub)
					return i === 0
						? [300, 125]
						: [300 + 110 * Math.cos((i * Math.PI) / 6), 125 + 110 * Math.sin((i * Math.PI) / 6)];
				return [36 + i * 44, 90 + 54 * Math.sin((i * Math.PI) / 12)];
			});
			let drawing = "";
			for (let j = 1; j < points.length; j++) {
				const [x, y] = points[hub ? 0 : j - 1],
					[u, v] = points[j];
				const lane = active.indexOf(j);
				drawing += `<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${lane < 0 ? "#546d7d" : colors[lane]}" stroke-width="${lane < 0 ? 3 : 8}"/>`;
				if (lane >= 0) drawing += text((x + u) / 2 - 5, (y + v) / 2 - 10, String(j), colors[lane]);
			}
			for (const [x, y] of points) drawing += `<circle cx="${x}" cy="${y}" r="6" fill="#d6e5eb"/>`;
			const packs = groups.filter((g) => g.length === 4).length;
			writeFrame(
				host,
				drawing,
				`12 joints · ${packs} four-lane calls · ${groups.length - packs} scalar calls`,
				`Call ${step + 1} of ${groups.length} updates ${active.length === 1 ? "joint" : "joints"} ${active.join(", ")}. ${hub ? "Every spoke needs the center body's velocity." : "Links in a four-lane call have no moving body in common."}`,
				`Schematic of the ${hub ? "hub" : "chain"}. Highlighted joints: ${active.join(", ")}.`,
			);
		}
		mechanism.onchange = () => {
			step = 0;
			draw();
		};
		host.querySelector("button")!.onclick = () => {
			step = (step + 1) % traces.mechanisms[mechanism.selectedIndex].length;
			draw();
		};
		draw();
	},
);

export const rayExample = replay(
	"Closest-Hit Raycasts",
	"closest-hit-raycasts",
	"Eleven rays cross the same shelves. Gearbox visits nearer bounds first. Each exact hit shortens the ray used for subsequent bounds checks. Move the wall across the emitter, then inspect a ray to see which bounds were visited and which fixtures needed an exact shape test.",
	`<label>Wall height <input data-wall type="range" min="-5" max="5" value="-5"></label>
	<label>Inspect ray <input data-ray type="range" min="0" max="10" value="3"></label>`,
	(host) => {
		const wall = host.querySelector<HTMLInputElement>("[data-wall]")!;
		const selected = host.querySelector<HTMLInputElement>("[data-ray]")!;
		const svg = host.querySelector("svg")!;
		function draw() {
			const height = Number(wall.value);
			const { rays: fan, fixtures } = traces.walls[height + 5];
			const index = Number(selected.value);
			const ray = fan[index];
			let drawing = '<g transform="translate(35 125) scale(23 17)">';
			for (const [x, y, u, v] of ray.bounds)
				drawing += `<rect x="${x}" y="${y}" width="${u - x}" height="${v - y}" fill="none" stroke="#496278" stroke-width=".065"/>`;
			for (const [id, x, y, w, h, angle] of fixtures) {
				const fill = ray.shapes.includes(id) ? colors[1] : "#a5b7c5";
				drawing += `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" transform="translate(${x} ${y}) rotate(${(angle * 180) / Math.PI})" fill="${fill}"/>`;
			}
			for (const [i, r] of fan.entries())
				drawing += `<line x1="0" y1="0" x2="${r.hit[0]}" y2="${r.hit[1]}" stroke="${i === index ? colors[0] : "#4a827d"}" stroke-width="${i === index ? 0.15 : 0.065}"/>`;
			drawing += '<circle r=".16" fill="white"/></g>';
			const total = fan.reduce((n, r) => n + r.shapes.length, 0);
			writeFrame(
				host,
				drawing,
				`Ray ${index + 1} · ${ray.bounds.length} node bounds visited · ${ray.shapes.length} exact shape tests`,
				`The bright ray visits the outlined bounds and tests the amber fixtures. A closer hit shortens the remaining search. All 11 rays together needed ${total} exact tests at this wall position.`,
				`Warehouse ray fan with wall at height ${height}. Ray ${index + 1} visits ${ray.bounds.length} bounds.`,
			);
		}
		wall.oninput = selected.oninput = draw;
		function moveWall(e: PointerEvent) {
			const matrix = svg.getScreenCTM();
			if (!matrix) return;
			const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
			wall.value = String(Math.round((p.y - 125) / 17));
			draw();
		}
		svg.onpointerdown = (e) => {
			svg.setPointerCapture(e.pointerId);
			moveWall(e);
		};
		svg.onpointermove = (e) => {
			if (svg.hasPointerCapture(e.pointerId)) moveWall(e);
		};
		draw();
	},
);
