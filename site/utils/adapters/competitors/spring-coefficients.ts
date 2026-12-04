import type { SpringOptions } from "../../physics-protocol";

// Centered axial springs. Both engines receive physical force coefficients.
export function springCoefficients(invMassA: number, invMassB: number, options: SpringOptions) {
	const reducedMass = invMassA + invMassB > 0 ? 1 / (invMassA + invMassB) : 0;
	const omega = 2 * Math.PI * options.frequencyHz;
	return { stiffness: reducedMass * omega * omega, damping: 2 * reducedMass * omega * options.dampingRatio };
}
