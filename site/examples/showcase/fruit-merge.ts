import { drawFruit } from "./fruit-art.js";
import Example from "../engine-wrapper.js";
import gearbox from "gearbox2d";

let nextId = 1;
let canvas: HTMLCanvasElement | null = null;

// Fruit Definitions
const FRUIT_LEVELS = [
	{ name: "Cherry", radius: 0.15, mass: 0.1, color: "#ff4444", score: 1 },
	{ name: "Strawberry", radius: 0.22, mass: 0.2, color: "#ff6666", score: 3 },
	{ name: "Grape", radius: 0.28, mass: 0.3, color: "#9933ff", score: 6 },
	{ name: "Dekopon", radius: 0.35, mass: 0.4, color: "#ff9933", score: 10 },
	{ name: "Persimmon", radius: 0.42, mass: 0.5, color: "#ff6600", score: 15 },
	{ name: "Apple", radius: 0.5, mass: 0.7, color: "#cc0000", score: 21 },
	{ name: "Pear", radius: 0.58, mass: 0.9, color: "#ffff66", score: 28 },
	{ name: "Peach", radius: 0.68, mass: 1.2, color: "#ff99cc", score: 36 },
	{ name: "Pineapple", radius: 0.8, mass: 1.6, color: "#ffff00", score: 45 },
	{ name: "Melon", radius: 0.95, mass: 2.2, color: "#99ff33", score: 55 },
	{ name: "Watermelon", radius: 1.15, mass: 3.0, color: "#006600", score: 66 },
];

// Game State
let gameState = {
	score: 0,
	nextFruitLevel: 0,
	isGameOver: false,
	lastDropTime: 0,
	dropCooldown: 500, // ms
	mouseX: 5,
	fruitIds: new Map<number, number>(), // id -> level
	mergingIds: new Set<number>(), // Prevents multiple merges in one frame
};

const resetGameState = () => {
	gameState.score = 0;
	gameState.nextFruitLevel = Math.floor(Math.random() * 5); // Only small fruits at start
	gameState.isGameOver = false;
	gameState.lastDropTime = 0;
	gameState.mouseX = 5;
	gameState.fruitIds.clear();
	gameState.mergingIds.clear();

	nextId = 1;
};

const screenToWorldX = (x: number) => {
	return (x - gearbox.debug.offsetX) / (gearbox.debug.zoom * 100);
};

export const fruitMergeExample = new Example({
	name: "Fruit Merge",
	key: "fruit-merge",
	description: [
		"A physics-based arcade game demonstrating dynamic object spawning and collision events.",
		"Drop fruits into the bucket. Identical fruits will **merge** into the next larger fruit tier on contact.",
		"### Controls",
		"- **Mouse Move**: Position the preview fruit",
		"- **Click**: Drop fruit",
		"**Game Over** occurs if any fruit falls out of the world boundaries.",
	].join("\n\n"),
	onInit: (world) => {
		world.clear();
		resetGameState();
		gearbox.debug.showAabbs = false;

		world.setGravity(0, 9.8);
		world.setHasRestitution(true);
		world.setHasFriction(true);

		// Bucket dimensions
		const bx = 5;
		const by = 6;
		const bw = 4;
		const bh = 5;
		const thickness = 0.2;

		// Bucket Bottom
		const bucketBottomId = nextId++;
		world
			.createBody({
				id: bucketBottomId,
				x: bx,
				y: by + bh / 2 + thickness / 2,
				type: gearbox.bodyTypes.FIXED_OBJECT,
				color: "#664422",
			})
			.createFixture({
				shape: gearbox.shapes.BOX,
				width: bw + thickness * 2,
				height: thickness,
			});

		// Left Wall
		const leftWallId = nextId++;
		world
			.createBody({
				id: leftWallId,
				x: bx - bw / 2 - thickness / 2,
				y: by,
				type: gearbox.bodyTypes.FIXED_OBJECT,
				color: "#664422",
			})
			.createFixture({
				shape: gearbox.shapes.BOX,
				width: thickness,
				height: bh,
			});

		// Right Wall
		const rightWallId = nextId++;
		world
			.createBody({
				id: rightWallId,
				x: bx + bw / 2 + thickness / 2,
				y: by,
				type: gearbox.bodyTypes.FIXED_OBJECT,
				color: "#664422",
			})
			.createFixture({
				shape: gearbox.shapes.BOX,
				width: thickness,
				height: bh,
			});

		const spawnFruit = (x: number, y: number, level: number, isInitial: boolean = false) => {
			if (level >= FRUIT_LEVELS.length) return null;

			const fruitDef = FRUIT_LEVELS[level];
			const id = nextId++;
			const fruit = world.createBody({ id: id, x, y, mass: fruitDef.mass, color: fruitDef.color });
			fruit.createFixture({
				shape: gearbox.shapes.CIRCLE,
				radius: fruitDef.radius,
				restitution: 0.2,
				sFriction: 0.5,
				kFriction: 0.3,
			});

			if (fruit) {
				fruit.wantsEvents = true;
				gameState.fruitIds.set(id, level);
				if (isInitial) {
					// Slight random kick for initial drop
					fruit.vx = (Math.random() - 0.5) * 0.1;
				}
			}
			return fruit;
		};

		// Collision logic for merging
		world.onCollisionStart = (idA, idB) => {
			if (gameState.isGameOver) return;

			const levelA = gameState.fruitIds.get(idA);
			const levelB = gameState.fruitIds.get(idB);

			if (levelA !== undefined && levelB !== undefined && levelA === levelB) {
				// Prevent same-frame double merging
				if (gameState.mergingIds.has(idA) || gameState.mergingIds.has(idB)) return;

				const level = levelA;
				if (level >= FRUIT_LEVELS.length - 1) {
					// Max level (Watermelon) - maybe just reward points?
					// For now, they just stay.
					return;
				}

				gameState.mergingIds.add(idA);
				gameState.mergingIds.add(idB);

				const objA = world.getBodyById(idA);
				const objB = world.getBodyById(idB);

				if (objA && objB) {
					const midX = (objA.x + objB.x) / 2;
					const midY = (objA.y + objB.y) / 2;

					// Schedule removal and spawn for next tick to avoid issues during physics step
					// In Gearbox2D, we can remove objects safely outside of step,
					// but we are currently IN the step via callback.
					// Actually, the engine might handle this, but let's be safe.
					setTimeout(() => {
						world.removeObject(idA);
						world.removeObject(idB);
						gameState.fruitIds.delete(idA);
						gameState.fruitIds.delete(idB);
						gameState.mergingIds.delete(idA);
						gameState.mergingIds.delete(idB);

						const newFruit = spawnFruit(midX, midY, level + 1);
						if (newFruit) {
							gameState.score += FRUIT_LEVELS[level + 1].score;
						}
					}, 0);
				}
			}
		};

		// Mouse Handlers
		canvas = document.getElementById("debug-canvas") as HTMLCanvasElement;

		gearbox.debug.disableDebugGraphics();
		canvas.parentElement?.classList.add("fruit-stage");
		// Remove existing listeners if they exist (prevents leakage on restart)
		if ((world as any)._onMouseMove) canvas.removeEventListener("mousemove", (world as any)._onMouseMove);
		if ((world as any)._onClick) canvas.removeEventListener("click", (world as any)._onClick);

		const onMouseMove = (e: MouseEvent) => {
			if (gameState.isGameOver) return;
			const rect = canvas!.getBoundingClientRect();
			gameState.mouseX = screenToWorldX(e.clientX - rect.left);

			// Constrain mouseX to bucket width
			const margin = FRUIT_LEVELS[gameState.nextFruitLevel].radius;
			gameState.mouseX = Math.max(bx - bw / 2 + margin, Math.min(bx + bw / 2 - margin, gameState.mouseX));
		};

		const onClick = (e: MouseEvent) => {
			if (gameState.isGameOver) {
				world.clear();
				resetGameState();
				// Re-setup bucket (simplified for demo, usually onInit handles this)
				fruitMergeExample.onInit!(world);
				return;
			}

			const now = Date.now();
			if (now - gameState.lastDropTime > gameState.dropCooldown) {
				onMouseMove(e);
				spawnFruit(gameState.mouseX, by - bh / 2 - 1, gameState.nextFruitLevel, true);
				gameState.nextFruitLevel = Math.floor(Math.random() * 5);
				gameState.lastDropTime = now;
				onMouseMove(e);
			}
		};

		(world as any)._onMouseMove = onMouseMove;
		(world as any)._onClick = onClick;

		canvas.addEventListener("mousemove", onMouseMove);
		canvas.addEventListener("click", onClick);
	},

	onTick(world) {
		if (gameState.isGameOver) return;
		world.iterateBodies((body) => {
			if (gameState.fruitIds.has(body.id) && body.y > 12) gameState.isGameOver = true;
		});
	},
	onRender(world) {
		if (!canvas) return;
		gearbox.debug.syncSize();
		const ctx = canvas.getContext("2d")!,
			w = canvas.width,
			h = canvas.height;
		const scale = Math.min(w / 6.6, h / 10.4);
		if (!scale) return;
		const ox = w / 2 - 5 * scale,
			oy = h / 2 - 5.15 * scale;
		Object.assign(gearbox.debug, { zoom: scale / 100, offsetX: ox, offsetY: oy });
		ctx.save();
		ctx.resetTransform();
		const sky = ctx.createLinearGradient(0, 0, 0, h);
		sky.addColorStop(0, "#fff7da");
		sky.addColorStop(1, "#f1d198");
		ctx.fillStyle = sky;
		ctx.fillRect(0, 0, w, h);
		ctx.translate(ox, oy);
		ctx.scale(scale, scale);
		function panel(x: number, y: number, width: number, height: number, r: number, color: string) {
			ctx!.beginPath();
			ctx!.roundRect(x, y, width, height, r);
			ctx!.fillStyle = color;
			ctx!.fill();
		}
		function label(text: string, x: number, y: number, size: number, color = "#38472a") {
			ctx!.fillStyle = color;
			ctx!.font = "bold " + size + "px system-ui";
			ctx!.textAlign = "center";
			ctx!.fillText(text, x, y);
		}
		const next = FRUIT_LEVELS[gameState.nextFruitLevel];
		label("SCORE", 2.95, 0.57, 0.19);
		label(String(gameState.score), 2.95, 1.05, 0.42);
		label("Fruit Merge", 5, 0.92, 0.36);
		label("DROP", 7.05, 0.57, 0.19);
		label(next.name, 7.05, 1.02, 0.25);
		panel(2.8, 3.5, 4.4, 5.29, 0.14, "#ac692c35");
		panel(2.8, 3.5, 4.4, 5.2, 0.13, "#91502c");
		ctx.fillStyle = "#fff7dd";
		ctx.fillRect(3, 3.49, 4, 5.01);
		for (const x of [2.81, 7.01]) {
			panel(x, 3.5, 0.16, 5.09, 0.06, "#daa15a");
			panel(x - 0.055, 3.45, 0.28, 0.14, 0.05, "#b16a34");
		}
		panel(2.83, 8.5, 4.34, 0.14, 0.05, "#daa15a");
		if (!gameState.isGameOver) {
			ctx.strokeStyle = "#99723465";
			ctx.lineWidth = 0.024;
			ctx.setLineDash([0.06, 0.1]);
			ctx.beginPath();
			ctx.moveTo(gameState.mouseX, 2.5 + next.radius);
			ctx.lineTo(gameState.mouseX, 8.49);
			ctx.stroke();
			ctx.setLineDash([]);
			drawFruit(ctx, next.name, gameState.mouseX, 2.5, next.radius);
		}
		const t = world.interpolationAlpha;
		for (const [id, level] of gameState.fruitIds) {
			const body = world.getBodyById(id);
			if (!body) continue;
			const fruit = FRUIT_LEVELS[level],
				angle = body.r - body.prevR;
			drawFruit(
				ctx,
				fruit.name,
				body.prevX + (body.x - body.prevX) * t,
				body.prevY + (body.y - body.prevY) * t,
				fruit.radius,
				body.prevR + Math.atan2(Math.sin(angle), Math.cos(angle)) * t,
			);
		}
		panel(1.95, 9.04, 6.1, 0.88, 0.42, "#fff9e7");
		FRUIT_LEVELS.forEach((fruit, i) => drawFruit(ctx, fruit.name, 2.35 + i * 0.53, 9.49, 0.18 + i * 0.005));
		if (gameState.isGameOver) {
			panel(3.35, 4.65, 3.3, 1.7, 0.2, "#344527f5");
			label("Game over", 5, 5.2, 0.41, "#fff7da");
			label("Score  " + gameState.score, 5, 5.65, 0.27, "#fff7da");
			label("Click to restart", 5, 6.05, 0.22, "#ffcc73");
		}
		ctx.restore();
	},
	onCleanup(world) {
		world.onCollisionStart = undefined;
		if (canvas) {
			canvas.parentElement?.classList.remove("fruit-stage");
			gearbox.debug.enableDebugGraphics(canvas, world);
			canvas.removeEventListener("mousemove", (world as any)._onMouseMove);
			canvas.removeEventListener("click", (world as any)._onClick);
			delete (world as any)._onMouseMove;
			delete (world as any)._onClick;
		}
	},
});
