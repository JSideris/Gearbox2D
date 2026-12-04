import Example from "../engine-wrapper.js";
import gearbox from "gearbox2d";

import { windShadow } from "../optimizations/wind-shadow.js";
import { layerExample, jointExample, rayExample } from "../optimizations/work-examples.js";
import { terrainWorkExample } from "../showcase/quarry-drop.js";

let simulationTime = 0;
let nextId = 1;

export const optimizationExamples = [
	new Example({
		name: "Sleep and Islands",
		key: "sleep-and-islands",
		description: [
			"Watch the stack as each new box lands. Awake bodies connected by joints or contacts form an **island** that the solver can process together.",
			"Once the stack settles, sleeping bodies drop out of the active solve. A new impact can wake connected bodies and bring them back into the solver.",
		].join("\n\n"),
		globalLines: ["let simulationTime = 0;", "let nextId = 1;"],
		onInit: (world) => {
			world.setGravity(0, 10);
			simulationTime = 3;
			nextId = 0;

			world
				.createBody({
					id: nextId++,
					x: 5,
					y: 8.5,
					vx: 0.0,
					vy: 0.0,
					type: gearbox.bodyTypes.FIXED_OBJECT,
					mass: 2,
				})
				.createFixture({
					shape: gearbox.shapes.AABB,
					width: 20,
					height: 1,
				});
		},
		onTick: (world, dt) => {
			const nObjects = 10;
			simulationTime += dt * 2;
			let numbSeconds = Math.floor(simulationTime / 3);
			if (numbSeconds >= nextId) {
				if (nextId < nObjects) {
					const bodyId = nextId++;
					world
						.createBody({
							id: bodyId,
							x: 5,
							y: 0,
							r: (Math.random() - 0.5) * 0.1, // Add small random rotation
							vx: 0,
							vy: 0,
							type: gearbox.bodyTypes.DYNAMIC_OBJECT,
							mass: 0.2,
						})
						.createFixture({
							shape: gearbox.shapes.BOX,
							width: 6,
							height: 0.5,
							sFriction: 10,
							kFriction: 10,
						});
				}
			}
		},
	}),
	new Example({
		name: "Shrink Wrap",
		key: "shrink-wrap",
		description: [
			"Watch the rectangles around the moving circles. These padded bounds give a fixture room to move before the collision tree needs updating.",
			"When a circle sleeps, its rectangle shrinks to its exact bounds. Nearby objects can pass through the former margin without becoming candidates for a collision check.",
		].join("\n\n"),
		globalLines: [],
		onInit: (world) => {
			world
				.createBody({
					id: 1,
					x: 10,
					y: 10,
					vx: -5.0,
					vy: -5.0,
					type: gearbox.bodyTypes.DYNAMIC_OBJECT,
					mass: 0.2,
				})
				.createFixture({
					shape: gearbox.shapes.CIRCLE,
					radius: 1,
					restitution: 0,
				});
			world
				.createBody({ id: 2, x: 0, y: 0, vx: 5.0, vy: 5.0, type: gearbox.bodyTypes.DYNAMIC_OBJECT, mass: 0.2 })
				.createFixture({
					shape: gearbox.shapes.CIRCLE,
					radius: 1,
					restitution: 0,
				});
		},
	}),
	layerExample,
	jointExample,
	rayExample,
	windShadow,
	terrainWorkExample,
];
