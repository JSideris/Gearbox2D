import { selfShielding } from "../self-shielding.js";
import { trimGlider, currentFloat, dragRace } from "../fluid-labs.js";
import { asymmetricNoses } from "../asymmetric-noses.js";
import { offCenterDrag } from "../off-center-drag.js";
import { airWaterDrag } from "../air-water-drag.js";
import { aerodynamics } from "../aerodynamics.js";
import { buoyancyExamples } from "../buoyancy.js";

export const fluidDynamicsExamples = [
	aerodynamics,
	selfShielding,
	trimGlider,
	currentFloat,
	dragRace,
	offCenterDrag,
	asymmetricNoses,
	airWaterDrag,
	...buoyancyExamples,
];
