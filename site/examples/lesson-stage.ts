import "./lesson-stage.css";

export type Point = { x: number; y: number };
export const BOARD_WIDTH = 12;
export const BOARD_HEIGHT = 7;

const arrowKeys: Record<string, Point> = {
	ArrowLeft: { x: -1, y: 0 },
	ArrowRight: { x: 1, y: 0 },
	ArrowUp: { x: 0, y: -1 },
	ArrowDown: { x: 0, y: 1 },
};

export function mountLesson(instructions: string) {
	const root = document.createElement("div");
	root.className = "lesson-stage";
	root.innerHTML = `
		<div class="lesson-card">
			<div class="lesson-tools"><div class="lesson-actions"></div><output class="lesson-status"></output></div>
			<div class="lesson-board"><canvas width="1200" height="700" aria-hidden="true"></canvas></div>
			<p class="lesson-instructions"></p>
		</div>`;
	const board = root.querySelector<HTMLDivElement>(".lesson-board")!;
	const canvas = board.querySelector("canvas")!;
	const ctx = canvas.getContext("2d")!;
	ctx.scale(canvas.width / BOARD_WIDTH, canvas.height / BOARD_HEIGHT);
	const actions = root.querySelector(".lesson-actions")!;
	const output = root.querySelector("output")!;
	root.querySelector(".lesson-instructions")!.textContent = instructions;
	document.getElementById("canvas-container")!.append(root);

	return {
		ctx,
		actions,
		status(text: string) {
			if (output.textContent !== text) output.textContent = text;
		},
		drawBoard() {
			ctx.fillStyle = "#0b1725";
			ctx.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);
			ctx.beginPath();
			for (let x = 1; x < BOARD_WIDTH; x++) {
				ctx.moveTo(x, 0);
				ctx.lineTo(x, BOARD_HEIGHT);
			}
			for (let y = 1; y < BOARD_HEIGHT; y++) {
				ctx.moveTo(0, y);
				ctx.lineTo(BOARD_WIDTH, y);
			}
			ctx.strokeStyle = "#1d3045";
			ctx.lineWidth = 0.012;
			ctx.stroke();
		},
		handle(name: string, glyph: string, position: Point, move: (point: Point) => void, color: string) {
			const handle = document.createElement("button");
			handle.type = "button";
			handle.className = "lesson-handle";
			handle.style.setProperty("--handle-color", color);
			handle.setAttribute("aria-label", name);
			handle.title = name + " (drag or use arrow keys)";
			handle.textContent = glyph;
			const place = () => {
				handle.style.left = `${(position.x / BOARD_WIDTH) * 100}%`;
				handle.style.top = `${(position.y / BOARD_HEIGHT) * 100}%`;
			};
			let grab: { id: number; offset: Point } | undefined;
			const pointerPosition = (event: PointerEvent) => {
				const rect = board.getBoundingClientRect();
				return {
					x: ((event.clientX - rect.left) / rect.width) * BOARD_WIDTH,
					y: ((event.clientY - rect.top) / rect.height) * BOARD_HEIGHT,
				};
			};
			const update = (x: number, y: number) => {
				move({
					x: Math.max(0.4, Math.min(BOARD_WIDTH - 0.4, x)),
					y: Math.max(0.4, Math.min(BOARD_HEIGHT - 0.4, y)),
				});
				place();
			};
			handle.addEventListener("pointerdown", (event) => {
				if (grab || event.button !== 0) return;
				const point = pointerPosition(event);
				grab = { id: event.pointerId, offset: { x: position.x - point.x, y: position.y - point.y } };
				handle.setPointerCapture(event.pointerId);
			});
			handle.addEventListener("pointermove", (event) => {
				if (grab?.id !== event.pointerId) return;
				const point = pointerPosition(event);
				update(point.x + grab.offset.x, point.y + grab.offset.y);
			});
			handle.addEventListener("lostpointercapture", () => {
				grab = undefined;
			});
			handle.addEventListener("keydown", (event) => {
				const direction = arrowKeys[event.key];
				if (!direction) return;
				event.preventDefault();
				const step = event.shiftKey ? 1 : 0.2;
				update(position.x + direction.x * step, position.y + direction.y * step);
			});
			board.append(handle);
			place();
		},
		destroy() {
			root.remove();
		},
	};
}

export function drawPath(ctx: CanvasRenderingContext2D, points: Point[], color: string, dashed = false) {
	if (points.length < 2) return;
	ctx.beginPath();
	ctx.moveTo(points[0].x, points[0].y);
	for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
	ctx.strokeStyle = color;
	ctx.lineWidth = 0.045;
	ctx.setLineDash(dashed ? [0.12, 0.12] : []);
	ctx.stroke();
	ctx.setLineDash([]);
}

export function drawDisc(ctx: CanvasRenderingContext2D, point: Point, radius: number, fill: string) {
	ctx.fillStyle = fill;
	ctx.beginPath();
	ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
	ctx.fill();
}

export function drawLabel(ctx: CanvasRenderingContext2D, text: string, point: Point, color = "#d4e1ee") {
	ctx.fillStyle = color;
	const scale = ctx.canvas.clientWidth / BOARD_WIDTH;
	ctx.font = `600 ${Math.max(0.29, scale ? 11 / scale : 0)}px system-ui`;
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	ctx.fillText(text, point.x, point.y);
}

export function velocityTo(from: Point, to: Point, topSpeed: number, dt: number): Point {
	const x = to.x - from.x;
	const y = to.y - from.y;
	const gain = Math.min(1 / dt, topSpeed / (Math.hypot(x, y) || 1));
	return { x: x * gain, y: y * gain };
}
