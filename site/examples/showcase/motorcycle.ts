import { createTrail, touchesTrail } from "./motorcycle-trail.js";
import { createRideRenderer } from "./motorcycle-art.js";
import Example from "../engine-wrapper.js";
import gearbox from "gearbox2d";

let nextId = 1;
let chassis = null;
let engine = null;
let frontWheel = null;
let rearWheel = null;
let frontArm = null;
let rearArm = null;
let jumpPending = false;
let streamTrail;
let renderRide;
let keys = {};
let mouseAnchor = null;
let dragJoint = null;
let canvas = null;

const CAT_CHASSIS = 0x0004;
const CAT_WHEEL = 0x0002;
const CAT_TERRAIN = 0x0001;

const screenToWorld = (x, y) => {
	return {
		x: (x - gearbox.debug.offsetX) / (gearbox.debug.zoom * 100),
		y: (y - gearbox.debug.offsetY) / (gearbox.debug.zoom * 100),
	};
};

const onMouseDown = (e, world) => {
	if (e.button !== 0) return;
	const rect = canvas.getBoundingClientRect();
	const pos = screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
	const hits = world.queryBodiesAtPoint(pos.x, pos.y);
	if (hits.length > 0) {
		const targetId = hits[0];
		const target = world.getBodyById(targetId);
		if (target && target.type !== gearbox.bodyTypes.FIXED_OBJECT) {
			mouseAnchor = world.createBody({
				id: 999999,
				x: pos.x,
				y: pos.y,
				type: gearbox.bodyTypes.FIXED_OBJECT,
				color: "transparent",
			});
			mouseAnchor.createFixture({ id: 999999, shape: gearbox.shapes.CIRCLE, radius: 0.05, maskBits: 0 });
			dragJoint = world.createSpringJoint(mouseAnchor, target, {
				id: 999998,
				worldAnchor: pos,
				frequencyHz: 5.0,
				dampingRatio: 1.0,
				length: 0,
			});
		}
	}
};

const onMouseMove = (e) => {
	if (mouseAnchor) {
		const rect = canvas.getBoundingClientRect();
		const pos = screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
		mouseAnchor.x = pos.x;
		mouseAnchor.y = pos.y;
	}
};

const onMouseUp = (e, world) => {
	if (dragJoint) {
		world.removeJoint(dragJoint.id);
		dragJoint = null;
	}
	if (mouseAnchor) {
		world.removeObject(mouseAnchor.id);
		mouseAnchor = null;
	}
};

export const motorcycleExample = new Example({
	name: "Motorcycle Trials",
	key: "motorcycle",
	description: [
		"Ride the canyon trail. Build speed on the downslopes and balance the bike in the air. The camera looks ahead in either direction.",
		"### Controls",
		"- **D / A**: Throttle / Reverse",
		"- **W / S**: Lean / Balance",
		"- **Space**: Jump while either tire touches the trail",
		"- **R**: Reset Simulation",
		"### Technical Features",
		"- **Power Transfer**: Engine-to-wheel torque transfer using `GearJoint` constraints.",
		"- **Suspension**: A network of `SpringJoint` constraints for authentic front/rear suspension travel.",
		"- **Procedural Terrain**: Connected terrain triangles form rolling hills, takeoffs and landings in both directions.",
	].join("\n\n"),
	onInit: (world) => {
		world.clear();
		gearbox.debug.showAabbs = false;
		gearbox.debug.showForceVectors = false;
		nextId = 1;
		mouseAnchor = dragJoint = null;
		keys = {};
		jumpPending = false;

		const cx = 5;
		const cy = 5;
		world.setGravity(0, 9.81);
		world.setHasRestitution(true);
		world.setHasFriction(true);

		// --- 1. Motorcycle Construction ---

		// Chassis
		const chassisId = nextId++;
		chassis = world.createBody({ id: chassisId, x: cx, y: cy, mass: 10.0, color: "#ff4444" });
		chassis.createFixture({
			id: chassisId,
			shape: gearbox.shapes.BOX,
			width: 1.2,
			height: 0.4,
			categoryBits: CAT_CHASSIS,
			maskBits: CAT_TERRAIN,
		});
		chassis.angularDamping = 1.0;

		// Engine (internal spinning mass to drive wheels)
		const engineId = nextId++;
		engine = world.createBody({ id: engineId, x: cx, y: cy - 0.15, mass: 5.0, color: "#444" });
		engine.createFixture({
			id: engineId,
			shape: gearbox.shapes.CIRCLE,
			radius: 0.25,
			categoryBits: 0, // No collision
			maskBits: 0,
		});
		const engineHinge = world.createHingeJoint(chassis, engine, {
			id: nextId++,
			worldAnchor: { x: cx, y: cy - 0.15 },
		});

		// Rear Suspension Arm (Swingarm)
		const rearArmId = nextId++;
		rearArm = world.createBody({ id: rearArmId, x: cx - 0.6, y: cy + 0.2, mass: 1.0, color: "#666" });
		rearArm.createFixture({
			shape: gearbox.shapes.BOX,
			width: 0.6,
			height: 0.1,
			categoryBits: CAT_CHASSIS,
			maskBits: CAT_TERRAIN,
		});
		rearArm.angularDamping = 1.0;
		const rearArmHinge = world.createHingeJoint(chassis, rearArm, {
			id: nextId++,
			anchorA: { x: -0.4, y: 0.1 },
			anchorB: { x: 0.3, y: 0 },
		});
		world.createSpringJoint(chassis, rearArm, {
			id: nextId++,
			anchorA: { x: -0.7, y: -0.2 },
			anchorB: { x: -0.3, y: 0 },
			frequencyHz: 25.0,
			dampingRatio: 0.8,
		});

		// Rear Wheel
		const rearWheelId = nextId++;
		rearWheel = world.createBody({
			id: rearWheelId,
			x: cx - 0.9,
			y: cy + 0.2, // Aligned with arm anchor
			mass: 2.0,
			color: "#333",
		});
		rearWheel.createFixture({
			id: rearWheelId,
			shape: gearbox.shapes.CIRCLE,
			radius: 0.4,
			categoryBits: CAT_WHEEL,
			maskBits: CAT_TERRAIN,
		});
		rearWheel.fixtures[0].kineticFriction = 2.5;
		rearWheel.fixtures[0].staticFriction = 3.0;
		rearWheel.angularDamping = 0.5;
		const rearWheelHinge = world.createHingeJoint(rearArm, rearWheel, {
			id: nextId++,
			anchorA: { x: -0.3, y: 0 },
			anchorB: { x: 0, y: 0 },
		});

		// Drive Chain (Engine to Rear Wheel)
		world.createGearJoint(engineHinge, rearWheelHinge, { id: nextId++, ratio: 2.0 });

		// Front Suspension Arm (Forks)
		const frontArmId = nextId++;
		frontArm = world.createBody({ id: frontArmId, x: cx + 0.7, y: cy + 0.2, r: 0.3, mass: 1.0, color: "#666" });
		frontArm.createFixture({
			shape: gearbox.shapes.BOX,
			width: 0.1,
			height: 0.8,
			categoryBits: CAT_CHASSIS,
			maskBits: CAT_TERRAIN,
		});
		frontArm.angularDamping = 1.0;
		const frontArmHinge = world.createHingeJoint(chassis, frontArm, {
			id: nextId++,
			anchorA: { x: 0.5, y: 0 },
			anchorB: { x: 0, y: -0.3 },
		});
		world.createSpringJoint(chassis, frontArm, {
			id: nextId++,
			anchorA: { x: 0.2, y: 0.2 },
			anchorB: { x: 0, y: 0.3 },
			frequencyHz: 20.0,
			dampingRatio: 0.9,
		});

		// Front Wheel
		const frontWheelId = nextId++;
		frontWheel = world.createBody({
			id: frontWheelId,
			x: cx + 0.8,
			y: cy + 0.5, // Aligned with fork anchor
			mass: 2.0,
			color: "#333",
		});
		frontWheel.createFixture({
			id: frontWheelId,
			shape: gearbox.shapes.CIRCLE,
			radius: 0.4,
			categoryBits: CAT_WHEEL,
			maskBits: CAT_TERRAIN,
		});
		frontWheel.fixtures[0].kineticFriction = 2.0;
		frontWheel.fixtures[0].staticFriction = 2.5;
		frontWheel.angularDamping = 0.5;
		const frontWheelHinge = world.createHingeJoint(frontArm, frontWheel, {
			id: nextId++,
			anchorA: { x: 0, y: 0.4 },
			anchorB: { x: 0, y: 0 },
		});

		streamTrail = createTrail(world, nextId++);
		streamTrail(cx);
		renderRide = createRideRenderer();

		// Input listeners
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.code !== "Space") {
				keys[e.code] = true;
				return;
			}
			e.preventDefault();
			if (e.repeat || jumpPending) return;
			if (![rearWheel, frontWheel].some((wheel) => touchesTrail(wheel.x, wheel.y, wheel.fixtures[0].radius)))
				return;
			// Give every part the same upward velocity change so the jump
			// preserves wheel spin, pitch and suspension motion.
			const jumpSpeed = 4.5;
			for (const part of [chassis, engine, rearArm, frontArm, rearWheel, frontWheel]) {
				part.applyImpulse(0, -part.mass * jumpSpeed);
			}
			jumpPending = true;
		};
		const onKeyUp = (e) => (keys[e.code] = false);

		// Mouse interaction
		canvas = document.getElementById("debug-canvas");
		canvas.parentElement?.classList.add("motorcycle-stage");
		if (canvas.getContext) gearbox.debug.disableDebugGraphics();
		const mouseDownHandler = (e) => onMouseDown(e, world);
		const mouseMoveHandler = (e) => onMouseMove(e);
		const mouseUpHandler = (e) => onMouseUp(e, world);

		// Remove existing listeners if they exist (prevents leakage on restart)
		const oldListeners = (world as any)._motorcycleListeners;
		if (oldListeners) {
			window.removeEventListener("keydown", oldListeners.onKeyDown);
			window.removeEventListener("keyup", oldListeners.onKeyUp);
			if (canvas) {
				canvas.removeEventListener("mousedown", oldListeners.mouseDownHandler);
			}
			window.removeEventListener("mousemove", oldListeners.mouseMoveHandler);
			window.removeEventListener("mouseup", oldListeners.mouseUpHandler);
		}

		window.addEventListener("keydown", onKeyDown);
		window.addEventListener("keyup", onKeyUp);

		canvas.addEventListener("mousedown", mouseDownHandler);
		window.addEventListener("mousemove", mouseMoveHandler);
		window.addEventListener("mouseup", mouseUpHandler);

		// Store listeners for cleanup
		(world as any)._motorcycleListeners = {
			onKeyDown,
			onKeyUp,
			mouseDownHandler,
			mouseMoveHandler,
			mouseUpHandler,
		};
	},
	onTick: (world, dt) => {
		if (!chassis) return;

		jumpPending = false;
		// --- 3. Controls & Engine ---
		const throttlePower = 25.0;
		const leanPower = 100.0;
		const maxEngineSpeed = 30.0; // rad/s

		if (keys["KeyD"]) {
			if (engine.rs > -maxEngineSpeed) {
				engine.applyAngularImpulse(-throttlePower * dt);
			}
		}
		if (keys["KeyA"]) {
			if (engine.rs < maxEngineSpeed) {
				engine.applyAngularImpulse(throttlePower * dt);
			}
		}
		if (keys["KeyW"]) {
			chassis.applyAngularImpulse(-leanPower * dt);
		}
		if (keys["KeyS"]) {
			chassis.applyAngularImpulse(leanPower * dt);
		}
		if (keys["KeyR"]) {
			motorcycleExample.init(world);
			return;
		}

		streamTrail(chassis.x);
	},
	onRender(world) {
		gearbox.debug.syncSize();
		renderRide(canvas, world.interpolationAlpha, chassis, rearWheel, frontWheel);
	},
	onCleanup: (world) => {
		const listeners = (world as any)._motorcycleListeners;
		if (listeners) {
			window.removeEventListener("keydown", listeners.onKeyDown);
			window.removeEventListener("keyup", listeners.onKeyUp);
			if (canvas) {
				canvas.removeEventListener("mousedown", listeners.mouseDownHandler);
			}
			window.removeEventListener("mousemove", listeners.mouseMoveHandler);
			window.removeEventListener("mouseup", listeners.mouseUpHandler);
			delete (world as any)._motorcycleListeners;
		}

		if (dragJoint) {
			world.removeJoint(dragJoint.id);
			dragJoint = null;
		}
		if (mouseAnchor) {
			world.removeObject(mouseAnchor.id);
			mouseAnchor = null;
		}

		canvas.parentElement?.classList.remove("motorcycle-stage");
		if (canvas?.getContext) gearbox.debug.enableDebugGraphics(canvas, world);
		streamTrail = renderRide = null;
		gearbox.debug.zoom = 1;
		gearbox.debug.offsetX = 0;
		gearbox.debug.offsetY = 0;
	},
});
