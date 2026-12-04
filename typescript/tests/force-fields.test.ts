import { World } from "../src/world";

test("a force field updates and removes its own native definition", () => {
	const cpp: any = {
		getLiveBodyFloatData: () => new Float32Array(0),
		getLiveBodyIntData: () => new Int32Array(0),
		getLiveFixtureFloatData: () => new Float32Array(0),
		getLiveFixtureIntData: () => new Int32Array(0),
		createForceField: jest.fn(() => 7),
		updateForceField: jest.fn(() => true),
		removeForceField: jest.fn(),
	};
	const world = new World(cpp);
	const box = { shape: "box" as const, minX: -1, minY: -2, maxX: 1, maxY: 2 };
	const field = world.createForceField({ region: box, force: { x: 4, y: 0 } });
	expect(cpp.createForceField.mock.calls[0][0]).toMatchObject({ circle: false, filtered: false, fx: 4 });
	field.update({ region: { shape: "circle", x: 1, y: 2, radius: 3 }, force: { x: 0, y: 2 }, mask: 0 });
	expect(cpp.updateForceField.mock.calls[0]).toEqual([
		7,
		expect.objectContaining({ filtered: true, mask: 0, circle: true }),
	]);
	field.update({ region: box, force: { x: 1, y: 0 }, mask: 1 << 31 });
	expect(cpp.updateForceField.mock.calls[1][1].mask).toBe(0x80000000);
	field.remove();
	field.remove();
	expect(cpp.removeForceField.mock.calls).toEqual([[7]]);
	expect(() => field.update({ region: box, force: { x: 0, y: 0 } })).toThrow();
});

test("rejects invalid definitions before calling the engine", () => {
	const world = Object.assign(Object.create(World.prototype), { world: { createForceField: jest.fn() } }) as World;
	for (const radius of [-1, NaN, Infinity]) {
		expect(() =>
			world.createForceField({ region: { shape: "circle", x: 0, y: 0, radius }, force: { x: 1, y: 2 } }),
		).toThrow(RangeError);
	}
});
