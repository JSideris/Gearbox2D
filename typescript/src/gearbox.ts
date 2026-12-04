export { uniformAirProperties } from "./Aerodynamics.js";
export type { FlatWater, BuoyancyOptions, Submersion } from "./Buoyancy.js";
export type {
	AerodynamicsOptions,
	SpeedCurve,
	LiftingSurface,
	PolarPoint,
	DragSurface,
	AirGrid,
	UniformAir,
} from "./Aerodynamics.js";
export * from "./Terrain.js";
export * from "./ForceField.js";
export * from "./constants.js";
export * from "./Body.js";
export * from "./Fixture.js";
export * from "./joints.js";
export * from "./world.js";
export * from "./nav.js";
export * from "./engine.js";
export * from "./debug-graphics.js";

import gearbox from "./engine.js";
export default gearbox;
