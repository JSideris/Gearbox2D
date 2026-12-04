import type { World } from "../../typescript/src/world";

// The showcase also extracts this callback's source for its runnable code panel.
export const radialGravity = {
	onTick: (world: World) => {
		for (const body of world.queryRadius(5, 5, 4)) {
			const dx = 5 - body.x;
			const dy = 5 - body.y;
			const distanceSquared = dx * dx + dy * dy;
			if (body.mass <= 0 || distanceSquared === 0 || distanceSquared > 16) continue;
			const forceScale = (body.mass * 24) / Math.pow(distanceSquared + 0.25, 1.5);
			body.applyForce(dx * forceScale, dy * forceScale);
		}
	},
};
