import type { PhysicsEngineAdapter } from "../utils/physics-protocol";

export function pileRandom(seed: number) {
	return () => {
		seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
		return seed / 4294967296;
	};
}

export function fillHighDensity(adapter: PhysicsEngineAdapter, seed = 1) {
	const random = pileRandom(seed);
	adapter.createBox("ground", 0, 5, 12, 1, true, { color: "#333" });
	adapter.createBox("left", -6, 0, 1, 10, true, { color: "#333" });
	adapter.createBox("right", 6, 0, 1, 10, true, { color: "#333" });
	for (let i = 0; i < 500; i++) {
		adapter.createCircle(i + 1, (random() - 0.5) * 10, -random() * 10, 0.2, false, { color: "#00f2ff" });
	}
}

const STACKS = 8;
const LAYERS = 5;
export const STACK_BODY_COUNT = STACKS * LAYERS;

// Separated stacks can sleep independently. Small horizontal offsets vary the contacts.
export function fillStacks(adapter: PhysicsEngineAdapter, seed = 1, restitution = 0.3) {
	const random = pileRandom(seed);
	const material = { restitution, sFriction: 0.5, kFriction: 0.3, linearDamping: 0, angularDamping: 0 };
	adapter.createBox("ground", 0, 5, 16, 1, true, { ...material, color: "#333" });
	for (let stack = 0; stack < STACKS; stack++) {
		for (let layer = 0; layer < LAYERS; layer++) {
			adapter.createBox(
				1 + LAYERS * stack + layer,
				2 * stack - 7 + (random() - 0.5) * 0.12,
				3.8 - layer * 0.65,
				0.9,
				0.5,
				false,
				{ ...material, color: "#00f2ff" },
			);
		}
	}
}
