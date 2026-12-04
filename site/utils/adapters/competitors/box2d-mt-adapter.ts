import { DebugFrame, JointType, ShapeType, SpringOptions } from "../../physics-protocol";

interface Box2DModule {
	_resetWorld(): void;
	_setGravity(x: number, y: number): void;
	_addCircle(x: number, y: number, radius: number, mass: number, vx: number, vy: number): number;
	_addSpring(a: number, b: number, length: number, hz: number, damping: number): void;
	_stepWorld(dt: number): void;
	_bodyX(index: number): number;
	_bodyY(index: number): number;
}

const modules = new Map<string, Promise<Box2DModule>>();

// This adapter exposes only the primitives used by the threaded benchmark.
export class ThreadedBox2DAdapter {
	constructor(private readonly mode: "mt" | "st" = "mt") {}
	private wasm!: Box2DModule;
	private indices = new Map<number, number>();
	private frame: DebugFrame = { bodies: [], joints: [], interpolationAlpha: 1 };

	async init() {
		const url = new URL(`box2d-${this.mode}/box2d.js`, document.baseURI).href;
		if (!modules.has(url))
			modules.set(
				url,
				import(/* @vite-ignore */ url).then((module) => module.default()),
			);
		this.wasm = await modules.get(url)!;
	}

	clear() {
		this.wasm._resetWorld();
		this.indices.clear();
		this.frame.bodies.length = this.frame.joints.length = 0;
	}

	setGravity(x: number, y: number) {
		this.wasm._setGravity(x, y);
	}
	step(dt: number) {
		this.wasm._stepWorld(dt);
	}
	getPosition(id: number) {
		const i = this.indices.get(id)!;
		return { x: this.wasm._bodyX(i), y: this.wasm._bodyY(i) };
	}
	getBodyCount() {
		return this.frame.bodies.length;
	}

	createCircle(
		id: number,
		x: number,
		y: number,
		radius: number,
		isStatic: boolean,
		options: { mass: number; vx?: number; vy?: number },
	) {
		if (isStatic) throw new Error("The threaded benchmark supports dynamic circles only.");
		this.indices.set(id, this.wasm._addCircle(x, y, radius, options.mass, options.vx ?? 0, options.vy ?? 0));
		this.frame.bodies.push({
			id,
			x,
			y,
			r: 0,
			fixtures: [{ shape: ShapeType.CIRCLE, radius, localX: 0, localY: 0, localR: 0 }],
		});
	}

	createSpringJoint(id: number, bodyAId: number, bodyBId: number, options: SpringOptions) {
		const a = this.indices.get(bodyAId)!;
		const b = this.indices.get(bodyBId)!;
		this.wasm._addSpring(a, b, options.length, options.frequencyHz, options.dampingRatio);
		this.frame.joints.push({
			id,
			type: JointType.SPRING,
			bodyAId,
			bodyBId,
			anchorA: this.frame.bodies[a],
			anchorB: this.frame.bodies[b],
			...options,
		});
	}

	getDebugFrame() {
		this.frame.bodies.forEach((body, index) => {
			body.x = this.wasm._bodyX(index);
			body.y = this.wasm._bodyY(index);
		});
		return this.frame;
	}
}
