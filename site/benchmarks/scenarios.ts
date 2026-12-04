import { fillHighDensity, fillStacks, STACK_BODY_COUNT } from "./piles";
import { circlePile } from "./circle-pile";
import { ballReturn } from "./ball-return";
import { precisionStage } from "./precision-stage";
import { PhysicsEngineAdapter } from "../utils/physics-protocol";

export const SIM_DT = 1 / 60;

export interface Scenario {
	name: string;
	help?: string;
	/** Vertical camera bounds in world units, including visual padding. */
	viewY?: { top: number; bottom: number };
	viewWidth?: number;
	compareThreads?: boolean;
	compareKrb?: boolean;
	stepTiming?: boolean;
	captureDuration?: number;
	csvMetric?: string;
	sampleInterval?: number;
	xAxis?: { label: string; column: string; value(state: any): number };
	csvExtras?: Record<string, (state: any) => number>;
	setup(adapter: PhysicsEngineAdapter, state: any): void;
	afterStep?(adapter: PhysicsEngineAdapter, state: any, step: number): void;
	drawOverlay?(worldContext: CanvasRenderingContext2D, state: any): void;
	/** Instantaneous sample. `null` means the series ended (e.g. escaped); undefined means no measurement yet. */
	getMetric(adapter: PhysicsEngineAdapter, state: any): number | null | undefined;
	metricLabel: string;
	/** Dataset B energy scenes: chart/export as E/E0 vs simulation time. */
	tracksEnergy?: boolean;
}

const noDissipation = {
	restitution: 1.0,
	sFriction: 0,
	kFriction: 0,
	linearDamping: 0,
	angularDamping: 0,
	canSleep: false,
};

/** Translational E/E0. y increases downward; PE = m g (yRef - y). */
function energyRatio(
	adapter: PhysicsEngineAdapter,
	ids: (string | number)[],
	masses: number[],
	g: number,
	yRef: number,
	e0: number,
): number {
	let energy = 0;
	for (let i = 0; i < ids.length; i++) {
		const vel = adapter.getVelocity(ids[i]);
		const pos = adapter.getPosition(ids[i]);
		const mass = masses[i];
		energy += 0.5 * mass * (vel.x * vel.x + vel.y * vel.y);
		energy += mass * g * (yRef - pos.y);
	}
	return e0 > 0 ? energy / e0 : 0;
}

export const LargeStackScenario: Scenario = {
	name: "Large Stack",
	help: "Measures the time to step a stack of boxes under gravity.",
	metricLabel: "Avg Step Time (ms)",
	setup(adapter: PhysicsEngineAdapter) {
		adapter.clear();
		// Ground
		adapter.createBox("ground", 0, 5, 20, 1, true, { color: "#333" });

		// Stacks
		for (let x = -4; x <= 4; x += 1.2) {
			for (let y = 0; y < 15; y++) {
				adapter.createBox(`box-${x}-${y}`, x, 4 - y * 0.6, 1, 0.5, false, {
					color: `hsl(${y * 20}, 70%, 50%)`,
				});
			}
		}
	},
	getMetric(adapter, state) {
		return state.avgStepTime || 0;
	},
};

export const HighDensityScenario: Scenario = {
	name: "High Density",
	compareKrb: true,
	stepTiming: true,
	help: "Measures step time for 500 circles settling in a container.",
	metricLabel: "Avg Step Time (ms)",
	setup(adapter: PhysicsEngineAdapter) {
		adapter.clear();
		adapter.enableSleeping?.();
		fillHighDensity(adapter);
	},
	getMetric(adapter, state) {
		return state.avgStepTime || 0;
	},
};

export const NewtonsCradleScenario: Scenario = {
	name: "Newton's Cradle",
	help: "Tracks the ratio of current to initial energy as the hanging balls collide.",
	metricLabel: "Energy / E0",
	tracksEnergy: true,
	setup(adapter: PhysicsEngineAdapter) {
		adapter.clear();
		adapter.setGravity(0, 9.8);

		const count = 5;
		const radius = 0.4;
		const startY = -2;
		const length = 4;

		for (let i = 0; i < count; i++) {
			const x = (i - (count - 1) / 2) * radius * 2.01;
			const anchorId = `anchor-${i}`;
			const ballId = `ball-${i}`;

			adapter.createBox(anchorId, x, startY, 0.2, 0.2, true, { color: "#555" });

			const ballX = i === 0 ? x - 3 : x;
			const ballY = i === 0 ? startY + Math.sqrt(length * length - 3 * 3) : startY + length;

			adapter.createCircle(ballId, ballX, ballY, radius, false, {
				...noDissipation,
				color: i === 0 || i === count - 1 ? "#a855f7" : "#00f2ff",
				mass: 1.0,
			});

			adapter.createDistanceJoint(`joint-${i}`, anchorId, ballId, {
				length: length,
				anchorA: { x: 0, y: 0 },
				anchorB: { x: 0, y: 0 },
			});
		}
	},
	getMetric(adapter, state) {
		const g = 9.8;
		const yRef = 2;
		const ids = ["ball-0", "ball-1", "ball-2", "ball-3", "ball-4"];
		const masses = [1, 1, 1, 1, 1];
		if (state.initialEnergy === undefined) {
			let e0 = 0;
			for (let i = 0; i < ids.length; i++) {
				const pos = adapter.getPosition(ids[i]);
				e0 += masses[i] * g * (yRef - pos.y);
			}
			state.initialEnergy = e0;
		}
		return energyRatio(adapter, ids, masses, g, yRef, state.initialEnergy);
	},
};

export const ConservationOfEnergyScenario: Scenario = {
	compareKrb: true,
	name: "Conservation of Energy",
	help: "Tracks the maximum height in each two-second window.",
	metricLabel: "Max Height (2s)",
	setup(adapter: PhysicsEngineAdapter) {
		adapter.clear();
		adapter.setGravity(0, 1000);

		const thickness = 10;
		const width = 12;
		const height = 10;
		const color = "#333";

		// Container (4 fixed boxes)
		adapter.createBox("ground", 0, height / 2 + thickness / 2, width, thickness, true, {
			color,
			restitution: 1.0,
			sFriction: 0,
			kFriction: 0,
			linearDamping: 0,
			angularDamping: 0,
		});
		adapter.createBox("ceiling", 0, -height / 2 - thickness / 2, width, thickness, true, {
			color,
			restitution: 1.0,
			sFriction: 0,
			kFriction: 0,
			linearDamping: 0,
			angularDamping: 0,
		});
		adapter.createBox("left", -width / 2 - thickness / 2, 0, thickness, height, true, {
			color,
			restitution: 1.0,
			sFriction: 0,
			kFriction: 0,
			linearDamping: 0,
			angularDamping: 0,
		});
		adapter.createBox("right", width / 2 + thickness / 2, 0, thickness, height, true, {
			color,
			restitution: 1.0,
			sFriction: 0,
			kFriction: 0,
			linearDamping: 0,
			angularDamping: 0,
		});

		// Points dropped from max height (near ceiling)
		const nPoints = 40;
		const innerWidth = width;
		const startY = -height / 2 + 0.5;
		const spacing = innerWidth / (nPoints + 1);

		for (let i = 0; i < nPoints; i++) {
			const x = -innerWidth / 2 + spacing * (i + 1);
			adapter.createPoint(`p-${i}`, x, startY, false, {
				restitution: 1.0,
				sFriction: 0,
				kFriction: 0,
				linearDamping: 0,
				angularDamping: 0,
				color: "#00f2ff",
			});
		}
	},
	getMetric(adapter, state) {
		if (!state.heightHistory) state.heightHistory = [];
		const now = performance.now();

		let frameMaxHeight = -Infinity;
		for (let i = 0; i < 40; i++) {
			const pos = adapter.getPosition(`p-${i}`);
			// Height is -y (higher is smaller y)
			const height = -pos.y;
			if (height > frameMaxHeight) frameMaxHeight = height;
		}

		state.heightHistory.push({ time: now, height: frameMaxHeight });

		// Prune older than 2s (2000ms)
		while (state.heightHistory.length > 0 && now - state.heightHistory[0].time > 2000) {
			state.heightHistory.shift();
		}

		// Return max in history
		let maxInWindow = -Infinity;
		for (const entry of state.heightHistory) {
			if (entry.height > maxInWindow) maxInWindow = entry.height;
		}

		return maxInWindow === -Infinity ? 0 : Math.max(0, maxInWindow);
	},
};

const bounceMetric = {
	metricLabel: "Time-aligned energy / E0",
	csvMetric: "aligned_e_over_e0",
	csvExtras: { raw_e_over_e0: (state: any) => state.rawEnergyRatio },
	tracksEnergy: true,
};

function bounceEnergy(
	adapter: PhysicsEngineAdapter,
	state: any,
	id: string,
	gravity: number,
	referenceY: number,
	startY: number,
) {
	const velocity = adapter.getVelocity(id);
	const height = referenceY - adapter.getPosition(id).y;
	const initial = gravity * (referenceY - startY);
	const raw = (velocity.x ** 2 + velocity.y ** 2) / 2 + gravity * height;
	state.rawEnergyRatio = raw / initial;
	return (raw + (gravity * velocity.y * SIM_DT) / 2) / initial;
}

export const HighPressureBouncyCircleScenario: Scenario = {
	name: "High-Pressure Bouncy Circle",
	help: "Tracks the energy of a bouncing circle in a confined space. All engines use the same free-flight estimate: add m·g·vy·dt/2 (downward positive) to remove the half-step gravity offset. Impacts can still introduce error. CSV includes unadjusted energy.",
	...bounceMetric,
	setup(adapter: PhysicsEngineAdapter) {
		adapter.clear();

		// Short chamber + strong gravity: ~5 slams/s at ~40 units/s, under Box2D's 2m/step cap.
		const g = 400;
		const thickness = 1;
		const innerWidth = 10;
		const innerHeight = 3;
		const radius = 0.5;
		const startY = -0.85;
		const wallProps = { ...noDissipation, color: "#333" };

		adapter.setGravity(0, g);

		adapter.createBox("ground", 0, innerHeight / 2 + thickness / 2, innerWidth, thickness, true, wallProps);
		adapter.createBox("ceiling", 0, -innerHeight / 2 - thickness / 2, innerWidth, thickness, true, wallProps);
		adapter.createBox("left", -innerWidth / 2 - thickness / 2, 0, thickness, innerHeight, true, wallProps);
		adapter.createBox("right", innerWidth / 2 + thickness / 2, 0, thickness, innerHeight, true, wallProps);

		adapter.createCircle("bouncy-circle", 0, startY, radius, false, {
			...noDissipation,
			mass: 1.0,
			color: "#00f2ff",
		});
	},
	getMetric(adapter, state) {
		const g = 400;
		const innerWidth = 10;
		const innerHeight = 3;
		const startY = -0.85;
		const escapeMargin = 0.25;

		const pos = adapter.getPosition("bouncy-circle");
		if (Math.abs(pos.x) > innerWidth / 2 + escapeMargin || Math.abs(pos.y) > innerHeight / 2 + escapeMargin) {
			return null;
		}

		return bounceEnergy(adapter, state, "bouncy-circle", g, 0, startY);
	},
};

export const FloorBounceScenario: Scenario = {
	name: "Floor Bounce",
	help: "Tracks the ratio of current to initial energy for a ball bouncing on a floor. All engines use the same free-flight estimate: add m·g·vy·dt/2 (downward positive) to remove the half-step gravity offset. Impacts can still introduce error. CSV includes unadjusted energy.",
	viewY: { top: -1.5, bottom: 11.5 },
	...bounceMetric,
	setup(adapter: PhysicsEngineAdapter) {
		adapter.clear();
		adapter.setGravity(0, 10);

		const floorY = 10;
		const floorH = 1;
		adapter.createBox("ground", 0, floorY, 20, floorH, true, { ...noDissipation, color: "#333" });
		adapter.createCircle("ball", 0, 0, 0.5, false, {
			...noDissipation,
			mass: 1.0,
			color: "#00f2ff",
		});
	},
	getMetric(adapter, state) {
		const g = 10;
		const startY = 0;
		const yContact = 10 - 0.5 - 0.5;
		return bounceEnergy(adapter, state, "ball", g, yContact, startY);
	},
};

export const HeavyOnLightStackScenario: Scenario = {
	compareKrb: true,
	name: "Heavy-on-Light Stack",
	help: "Measures jitter in a stack with a heavy load on top.",
	metricLabel: "Total Jitter (px)",
	setup(adapter: PhysicsEngineAdapter) {
		adapter.clear();
		adapter.setGravity(0, 9.81);

		// Ground
		adapter.createBox("ground", 0, 5, 100, 1, true, { color: "#333", sFriction: 0.9, kFriction: 0.5 });

		const count = 10;
		const boxWidth = 1.0;
		const boxHeight = 0.6;

		// Stack of light boxes
		for (let y = 0; y < count - 1; y++) {
			adapter.createBox(`box-${y}`, 0, 4 - y * boxHeight, boxWidth, boxHeight, false, {
				mass: 1.0,
				color: `hsl(${y * 36}, 70%, 50%)`,
				sFriction: 0.5,
				kFriction: 0.9,
			});
		}

		// Heavy box on top
		adapter.createBox(`box-${count - 1}`, 0, 4 - (count - 1) * boxHeight, boxWidth, boxHeight, false, {
			mass: 100.0, // 100x heavier
			color: "#ff0000",
			sFriction: 1.0,
			kFriction: 1.0,
		});
	},
	getMetric(adapter, state) {
		if (state.totalDisplacement === undefined) state.totalDisplacement = 0;
		if (!state.lastPositions) state.lastPositions = {};

		const count = 10;
		for (let i = 0; i < count; i++) {
			const id = `box-${i}`;
			const pos = adapter.getPosition(id);
			if (state.lastPositions[id]) {
				const dx = pos.x - state.lastPositions[id].x;
				const dy = pos.y - state.lastPositions[id].y;
				const dist = Math.sqrt(dx * dx + dy * dy);
				// Accumulate movement as a measure of jitter/instability
				state.totalDisplacement += dist;
			}
			state.lastPositions[id] = pos;
		}
		return state.totalDisplacement;
	},
};

export const RagdollScenario: Scenario = {
	name: "Ragdoll Stress Test",
	help: "Measures step time for jointed ragdolls.",
	metricLabel: "Avg Step Time (ms)",
	setup(adapter: PhysicsEngineAdapter) {
		adapter.clear();
		adapter.setGravity(0, 10);

		// Ground
		adapter.createBox("ground", 0, 4, 20, 1, true, { color: "#444" });

		let nextId = 1;
		const createRagdoll = (cx: number, cy: number) => {
			const headId = `head-${nextId}`;
			const torsoId = `torso-${nextId}`;
			const currentId = nextId;
			nextId++;

			// Head
			adapter.createCircle(headId, cx, cy - 1.5, 0.3, false, { mass: 1.0, color: "#fed7aa" });
			// Torso
			adapter.createBox(torsoId, cx, cy, 0.6, 1.0, false, { mass: 2.0, color: "#93c5fd" });

			// Arms and Legs segments
			const createLimb = (x: number, y: number, w: number, h: number, color: string, name: string) => {
				const id = `${name}-${currentId}-${nextId++}`;
				adapter.createBox(id, x, y, w, h, false, { mass: 0.5, color });
				return id;
			};

			const lUpperArm = createLimb(cx - 0.6, cy - 0.3, 0.5, 0.2, "#fed7aa", "lua");
			const lLowerArm = createLimb(cx - 1.1, cy - 0.3, 0.5, 0.2, "#fed7aa", "lla");
			const rUpperArm = createLimb(cx + 0.6, cy - 0.3, 0.5, 0.2, "#fed7aa", "rua");
			const rLowerArm = createLimb(cx + 1.1, cy - 0.3, 0.5, 0.2, "#fed7aa", "rla");

			const lUpperLeg = createLimb(cx - 0.2, cy + 0.8, 0.2, 0.6, "#1e3a8a", "lul");
			const lLowerLeg = createLimb(cx - 0.2, cy + 1.5, 0.2, 0.6, "#fed7aa", "lll");
			const rUpperLeg = createLimb(cx + 0.2, cy + 0.8, 0.2, 0.6, "#1e3a8a", "rul");
			const rLowerLeg = createLimb(cx + 0.2, cy + 1.5, 0.2, 0.6, "#fed7aa", "rll");

			// Joint them up
			adapter.createHingeJoint(`h-head-${currentId}`, headId, torsoId, { worldAnchor: { x: cx, y: cy - 1.0 } });

			adapter.createHingeJoint(`h-lua-${currentId}`, torsoId, lUpperArm, {
				worldAnchor: { x: cx - 0.3, y: cy - 0.3 },
			});
			adapter.createHingeJoint(`h-lla-${currentId}`, lUpperArm, lLowerArm, {
				worldAnchor: { x: cx - 0.85, y: cy - 0.3 },
			});

			adapter.createHingeJoint(`h-rua-${currentId}`, torsoId, rUpperArm, {
				worldAnchor: { x: cx + 0.3, y: cy - 0.3 },
			});
			adapter.createHingeJoint(`h-rla-${currentId}`, rUpperArm, rLowerArm, {
				worldAnchor: { x: cx + 0.85, y: cy - 0.3 },
			});

			adapter.createHingeJoint(`h-lul-${currentId}`, torsoId, lUpperLeg, {
				worldAnchor: { x: cx - 0.2, y: cy + 0.5 },
			});
			adapter.createHingeJoint(`h-lll-${currentId}`, lUpperLeg, lLowerLeg, {
				worldAnchor: { x: cx - 0.2, y: cy + 1.15 },
			});

			adapter.createHingeJoint(`h-rul-${currentId}`, torsoId, rUpperLeg, {
				worldAnchor: { x: cx + 0.2, y: cy + 0.5 },
			});
			adapter.createHingeJoint(`h-rll-${currentId}`, rUpperLeg, rLowerLeg, {
				worldAnchor: { x: cx + 0.2, y: cy + 1.15 },
			});
		};

		// Spawn a grid of ragdolls
		for (let x = -5; x <= 5; x += 2.5) {
			for (let y = -9; y <= -2; y += 3) {
				createRagdoll(x, y);
			}
		}
	},
	getMetric(adapter, state) {
		return state.avgStepTime || 0;
	},
};

const independentPairs: Scenario = {
	name: "512 Independent Pairs",
	help: "Measures step time for independent pairs of bodies.",
	metricLabel: "Avg Step Time (ms)",
	stepTiming: true,
	viewWidth: 81,
	viewY: { top: -21, bottom: 21 },
	setup(adapter) {
		adapter.setGravity(0, 0);
		for (let pair = 0; pair < 512; pair++) {
			const x = ((pair % 32) - 15.5) * 2.5;
			const y = (Math.floor(pair / 32) - 7.5) * 2.5;
			const first = 2 * pair + 1;
			// Opposite tangential velocities keep each pair rotating about its own center.
			const options = { canSleep: false, linearDamping: 0 };
			adapter.createCircle(first, x - 0.5, y, 0.25, false, { ...options, vy: -0.5, color: "#00f2ff" });
			adapter.createCircle(first + 1, x + 0.5, y, 0.25, false, { ...options, vy: 0.5, color: "#a855f7" });
			adapter.createDistanceJoint(pair + 1, first, first + 1, { length: 1 });
		}
	},
	getMetric(_adapter, state) {
		return state.avgStepTime ?? null;
	},
};

const springChains: Scenario = {
	name: "Spring Chains",
	help: "Measures step time for 32 independent chains of 32 bodies. Compare worker scheduling with MT vs ST.",
	metricLabel: "Avg Step Time (ms)",
	compareThreads: true,
	stepTiming: true,
	viewWidth: 71,
	viewY: { top: -26, bottom: 26 },
	setup(adapter) {
		if (!adapter.createSpringJoint) throw new Error("This scenario requires spring joints.");
		adapter.setGravity(0, 0);
		const colors = ["#00f2ff", "#60a5fa", "#a78bfa", "#f472b6"];
		for (let chain = 0; chain < 32; chain++) {
			for (let link = 0; link < 32; link++) {
				const id = chain * 32 + link + 1;
				const x = ((chain % 2) - 0.5) * 35 + link - 15.5;
				const y = (Math.floor(chain / 2) - 7.5) * 3;
				adapter.createCircle(id, x, y, 0.2, false, {
					canSleep: false,
					linearDamping: 0,
					mass: 1,
					vx: link % 2 ? 0.5 : -0.5,
					color: colors[chain % colors.length],
				});
				if (link > 0)
					adapter.createSpringJoint(id, id - 1, id, { length: 1, frequencyHz: 5, dampingRatio: 0.7 });
			}
		}
	},
	getMetric(_adapter, state) {
		return state.avgStepTime ?? null;
	},
};

export const scenarios: Record<string, Scenario> = {
	"large-stack": LargeStackScenario,
	"independent-pairs": independentPairs,
	"spring-chains": springChains,
	"precision-stage": precisionStage,
	"high-density": HighDensityScenario,
	"circle-pile": circlePile,
	"arcade-ball-return": ballReturn,
	"pile-sleep": {
		name: "Pile Settling",
		help: "Eight stacks of five boxes settle for 30 simulated seconds. The chart counts sleeping boxes using each engine’s own sleep policy. Select KRB to compare the same Gearbox2D build on the same layout.",
		metricLabel: "Sleeping boxes (of 40)",
		compareKrb: true,
		captureDuration: 30,
		csvMetric: "sleeping_boxes",
		viewWidth: 17,
		viewY: { top: 0, bottom: 6 },
		setup(adapter) {
			adapter.clear();
			adapter.enableSleeping?.();
			adapter.setGravity(0, 9.8);
			fillStacks(adapter);
		},
		getMetric(adapter) {
			let sleeping = 0;
			for (let id = 1; id <= STACK_BODY_COUNT; id++) {
				if (adapter.isBodySleeping(id)) sleeping++;
			}
			return sleeping;
		},
	},
	"floor-bounce": FloorBounceScenario,
	"newtons-cradle": NewtonsCradleScenario,
	"bouncy-circle": HighPressureBouncyCircleScenario,
	"energy-conservation": ConservationOfEnergyScenario,
	"heavy-on-light": HeavyOnLightStackScenario,
	ragdoll: RagdollScenario,
};
