import gearbox, { type Body, type World } from "gearbox2d";
import Example from "../engine-wrapper.js";
import "./quarry-drop.css";

let quarry: { tick(): void; render(): void; cleanup(): void } | undefined;
const quarryOptions = {
	name: "Quarry Drop",
	key: "quarry-drop",
	description:
		"Excavate three copper cores from a terraced hillside. Drag to dig or use **Cut a shaft** beneath a core. **Refill** switches the brush to placing rock. **Show fixtures** outlines the boxes Gearbox2D actually collides with. [How the terrain works](documentation.html#editable-terrain)",
	globalLines: ["let quarry;", "const showWork = false;"],
	onInit: (world: World, showWork = false) => {
		const columns = 48,
			rows = showWork ? 24 : 32,
			patch = 8,
			cell = 0.25;
		const radius = 0.43;
		const svgNS = "http://www.w3.org/2000/svg";

		world.setGravity(0, 9.8);
		const host = document.createElement("div");
		host.className = showWork ? "quarry-drop quarry-work quarry-fixtures" : "quarry-drop";
		const strata = `<defs><pattern id="quarry-strata" width="48" height="5" patternUnits="userSpaceOnUse">
		<rect width="48" height="5" fill="#85513e"/><path d="M-1 2 Q10 0 23 2 T49 2" fill="none" stroke="#be8055" stroke-width=".55"/>
		<path d="M-1 4 Q12 1.8 25 4 T49 4" fill="none" stroke="#673f34" stroke-width=".8"/></pattern></defs>`;
		host.innerHTML = showWork
			? `
        <div class="quarry-tools"><span>Drag to dig</span><button type="button" data-fill aria-pressed="false">Refill</button></div>
        <svg viewBox="-1 -1 50 26" aria-label="Editable dirt with collision fixtures outlined and rebuilt patches highlighted in gold.">
        ${strata}<g data-rock fill="url(#quarry-strata)"></g></svg>
        <p aria-live="polite"></p>`
			: `
		<div class="quarry-tools"><strong>Quarry Drop</strong><output aria-live="polite">0 / 3 recovered</output>
		<div><button type="button" data-cut>Cut a shaft</button>
		<button type="button" data-fill aria-pressed="false">Refill</button>
		<button type="button" data-mesh aria-pressed="false">Show fixtures</button></div></div>
		<svg viewBox="-2 -6 52 46" aria-label="Quarry cross-section. Drag to dig beneath the copper cores, or use Cut a shaft.">
		${strata}
		<path d="M-2 12V5L5 1 9 4 16 -1 21 3 31 -3 43 4 50 1V12Z" fill="#2d5054"/>
		<path d="M-2 12V8L9 3 17 7 26 1 35 5 42 2 50 7V12Z" fill="#426260"/>
		<g data-rock fill="url(#quarry-strata)"></g>
		<path d="M-1 0H0V32H-1ZM48 0H49V32H48Z" fill="#49686a"/>
		<path d="M0 30H48V32H0Z" fill="#33666a"/><path d="M0 30H48" stroke="#8aced0" stroke-width=".35"/>
		<text x="24" y="34.5" text-anchor="middle" fill="#c5e1da" font-family="monospace" font-size="1.65" letter-spacing=".4">RECOVERY BAY</text>
		<g data-cores></g></svg>
		<p>Drag through rock to release the copper cores.</p>`;
		document.getElementById("canvas-container")!.append(host);
		const svg = host.querySelector("svg")!;
		const rock = host.querySelector<SVGGElement>("[data-rock]")!;
		const mask = new Uint8Array(columns * rows);
		for (let x = 0; x < columns; x++) {
			const top = showWork ? 0 : Math.round(8 + 2 * Math.sin(x / 6) + Math.cos(x / 3));
			for (let y = top; y < 24; y++) mask[y * columns + x] = 1;
		}

		const cores = (showWork ? [] : [9, 24, 39]).map((x) => {
			const body = world.createBody({
				x: x * cell,
				y: cell,
				shape: gearbox.shapes.CIRCLE,
				radius,
				mass: 1,
				restitution: 0.05,
			});
			const sprite = document.createElementNS(svgNS, "g");
			sprite.innerHTML =
				'<circle r="1.72" fill="#eeb472" stroke="#532f27" stroke-width=".22"/><path d="m0 -1.2 1 .56v1.25l-1 .58-1-.58V-.64Z" fill="#a55037"/><path d="m0 -1.2 1 .56-1 .55-1-.55Z" fill="#ffdc99"/>';
			host.querySelector("[data-cores]")!.append(sprite);
			return { body, sprite, recovered: false };
		});
		if (!showWork) {
			world.createBody({
				type: gearbox.bodyTypes.FIXED_OBJECT,
				x: 24 * cell,
				y: 31 * cell,
				shape: gearbox.shapes.BOX,
				width: columns * cell,
				height: 2 * cell,
			});

			for (const x of [-0.5, columns + 0.5]) {
				world.createBody({
					type: gearbox.bodyTypes.FIXED_OBJECT,
					x: x * cell,
					y: (rows * cell) / 2,
					shape: gearbox.shapes.BOX,
					width: cell,
					height: rows * cell,
				});
			}
		}

		const patches = new Map<number, { body?: Body; group: SVGGElement; fixtureCount: number }>();
		const dirty = new Set<number>();
		const patchesAcross = columns / patch;
		function rebuild(id: number) {
			const left = (id % patchesAcross) * patch,
				top = Math.floor(id / patchesAcross) * patch;
			const old = patches.get(id);
			if (old?.body) world.removeBody(old.body);
			const group = old?.group ?? document.createElementNS(svgNS, "g");
			if (!old) rock.append(group);
			group.replaceChildren();
			// Merge matching horizontal runs vertically. Each displayed rectangle is one real fixture.
			const rectangles: { x: number; y: number; w: number; h: number }[] = [];
			let previous = new Map<number, number>();
			for (let y = top; y < top + patch; y++) {
				const current = new Map<number, number>();
				for (let x = left; x < left + patch; ) {
					if (!mask[y * columns + x]) {
						x++;
						continue;
					}
					const start = x++;
					while (x < left + patch && mask[y * columns + x]) x++;
					const key = start * (columns + 1) + x;
					let index = previous.get(key);
					if (index === undefined) {
						index = rectangles.length;
						rectangles.push({ x: start, y, w: x - start, h: 1 });
					} else rectangles[index].h++;
					current.set(key, index);
				}
				previous = current;
			}
			const fixtures = rectangles.map(({ x, y, w, h }) => {
				const rect = document.createElementNS(svgNS, "rect");
				for (const [name, value] of Object.entries({ x, y, width: w, height: h }))
					rect.setAttribute(name, String(value));
				group.append(rect);
				return {
					shape: gearbox.shapes.BOX,
					localX: (x + w / 2 - left) * cell,
					localY: (y + h / 2 - top) * cell,
					width: w * cell,
					height: h * cell,
				};
			});
			const body = fixtures.length
				? world.createBody({ type: gearbox.bodyTypes.FIXED_OBJECT, x: left * cell, y: top * cell, fixtures })
				: undefined;
			patches.set(id, { body, group, fixtureCount: fixtures.length });
		}
		for (let id = 0; id < (columns * rows) / (patch * patch); id++) rebuild(id);

		const footer = host.querySelector("p")!;
		const changedCells = new Set<number>();
		const fixtureCount = () => Array.from(patches.values()).reduce((sum, p) => sum + p.fixtureCount, 0);
		const highlights = document.createElementNS(svgNS, "g");
		if (showWork) {
			footer.textContent = `${columns * rows} solid cells · ${fixtureCount()} terrain fixtures`;
			svg.append(highlights);
		}
		let filling = false;
		function brush(cx: number, cy: number, fill: boolean) {
			for (let y = Math.max(0, Math.floor(cy - 3)); y <= Math.min(23, Math.ceil(cy + 3)); y++) {
				for (let x = Math.max(0, Math.floor(cx - 3)); x <= Math.min(columns - 1, Math.ceil(cx + 3)); x++) {
					if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) > 3 || mask[y * columns + x] === Number(fill)) continue;
					if (
						fill &&
						cores.some(
							({ body }) =>
								Math.abs(body.x / cell - x - 0.5) < radius / cell + 0.5 &&
								Math.abs(body.y / cell - y - 0.5) < radius / cell + 0.5,
						)
					)
						continue;
					mask[y * columns + x] = Number(fill);
					if (showWork) changedCells.add(y * columns + x);
					dirty.add(Math.floor(y / patch) * patchesAcross + Math.floor(x / patch));
				}
			}
		}
		let last: DOMPoint | undefined;
		function stroke(event: PointerEvent) {
			const transform = svg.getScreenCTM();
			if (!transform) return;
			const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse());
			const from = last ?? p,
				steps = Math.max(1, Math.ceil(Math.hypot(p.x - from.x, p.y - from.y)));
			for (let n = 1; n <= steps; n++)
				brush(from.x + ((p.x - from.x) * n) / steps, from.y + ((p.y - from.y) * n) / steps, filling);
			last = p;
		}
		svg.onpointerdown = (e) => {
			if (!e.isPrimary || e.button !== 0) return;
			svg.setPointerCapture(e.pointerId);
			last = undefined;
			stroke(e);
		};
		svg.onpointermove = (e) => {
			if (svg.hasPointerCapture(e.pointerId)) stroke(e);
		};
		svg.onlostpointercapture = () => {
			last = undefined;
		};
		const fillButton = host.querySelector<HTMLButtonElement>("[data-fill]")!;
		fillButton.onclick = () => {
			filling = !filling;
			fillButton.setAttribute("aria-pressed", String(filling));
			if (showWork)
				host.querySelector(".quarry-tools span")!.textContent = filling ? "Drag to refill" : "Drag to dig";
		};
		const mesh = host.querySelector<HTMLButtonElement>("[data-mesh]");
		if (mesh)
			mesh.onclick = () => mesh.setAttribute("aria-pressed", String(host.classList.toggle("quarry-fixtures")));
		const cut = host.querySelector<HTMLButtonElement>("[data-cut]");
		function hasRockBelow(body: Body) {
			const x = Math.floor(body.x / cell);
			for (let y = Math.max(0, Math.floor(body.y / cell)); y < 24; y++) {
				if (mask[y * columns + x]) return true;
			}
			return false;
		}
		if (cut)
			cut.onclick = () => {
				const core = cores.find(
					({ body, recovered }) => !recovered && body.y / cell < 24 && hasRockBelow(body),
				);
				if (core)
					for (let y = Math.max(0, Math.floor(core.body.y / cell)); y < 25; y++)
						brush(core.body.x / cell, y, false);
			};

		quarry = {
			tick() {
				const edited = showWork && dirty.size > 0;
				const before = edited ? fixtureCount() : 0;
				if (edited) highlights.replaceChildren();
				for (const id of dirty) {
					rebuild(id);
					const left = (id % patchesAcross) * patch,
						top = Math.floor(id / patchesAcross) * patch;
					if (edited) {
						const border = document.createElementNS(svgNS, "rect");
						for (const [name, value] of Object.entries({ x: left, y: top, width: patch, height: patch }))
							border.setAttribute(name, String(value));
						border.setAttribute("class", "quarry-rebuilt");
						highlights.append(border);
					}
					for (const { body } of cores) {
						const margin = radius / cell + 1;
						if (
							body.x / cell >= left - margin &&
							body.x / cell <= left + patch + margin &&
							body.y / cell >= top - margin &&
							body.y / cell <= top + patch + margin
						)
							body.wakeUp();
					}
				}
				if (edited) {
					footer.textContent = `${changedCells.size} cells changed · ${dirty.size} of ${patches.size} patches rebuilt · ${before} → ${fixtureCount()} terrain fixtures`;
					changedCells.clear();
				}
				dirty.clear();
				let changed = false;
				for (const core of cores) {
					if (
						!core.recovered &&
						core.body.y / cell >= 28 &&
						core.body.x >= 0 &&
						core.body.x <= columns * cell
					) {
						core.recovered = true;
						changed = true;
					}
				}
				if (changed && cut) {
					const count = cores.filter((c) => c.recovered).length;
					host.querySelector("output")!.textContent =
						count === 3 ? "All 3 cores recovered" : count + " / 3 recovered";
					cut.disabled = count === 3;
				}
			},
			render() {
				for (const { body, sprite } of cores)
					sprite.setAttribute(
						"transform",
						`translate(${body.x / cell} ${body.y / cell}) rotate(${(body.r * 180) / Math.PI})`,
					);
			},
			cleanup() {
				host.remove();
			},
		};
	},
	onTick: () => {
		quarry?.tick();
	},
	onRender: () => {
		quarry?.render();
	},
	onCleanup: () => {
		quarry?.cleanup();
		quarry = undefined;
	},
};
export const quarryDropExample = new Example(quarryOptions);
export const terrainWorkExample = new Example({
	...quarryOptions,
	globalLines: ["let quarry;", "const showWork = true;"],
	onInitRaw: quarryDropExample.onInitRaw,
	key: "local-terrain-rebuilds",
	name: "Local Terrain Rebuilds",
	description:
		"Each mint outline is one collision fixture covering a rectangle of solid cells. An edit rebuilds only the 8 × 8 patches it touches, highlighted in gold.",
	onInit: (world) => quarryOptions.onInit(world, true),
});
