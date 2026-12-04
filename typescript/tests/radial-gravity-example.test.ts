import { radialGravity } from "../../site/examples/radial-gravity";

test("the radial source gives equal accelerations to different masses and stays finite at its center", () => {
	const bodies = [1, 4, 2].map((mass, i) => ({
		x: i === 2 ? 5 : 6,
		y: 5,
		mass,
		applyForce: jest.fn(),
	}));
	const world = { queryRadius: () => bodies };
	radialGravity.onTick(world as any);
	const accelerations = bodies.slice(0, 2).map((b) => b.applyForce.mock.calls[0][0] / b.mass);
	expect(accelerations[0]).toBeLessThan(0);
	expect(accelerations[1]).toBe(accelerations[0]);
	expect(bodies[2].applyForce).not.toHaveBeenCalled();
});
