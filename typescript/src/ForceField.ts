import type { World } from "./world.js";
import type { CppForceFieldDef } from "./wasm-types.js";

export type ForceFieldRegion =
	| { shape: "circle"; x: number; y: number; radius: number }
	| { shape: "box"; minX: number; minY: number; maxX: number; maxY: number };

export interface ForceFieldOptions {
	region: ForceFieldRegion;
	/** World-space force in newtons, applied at the body's center. */
	force: { x: number; y: number };
	/** If supplied, at least one fixture's category bits must match. */
	mask?: number;
}

function definition({ region, force, mask }: ForceFieldOptions): CppForceFieldDef {
	const circle = region.shape === "circle";
	const [x, y, endX, endY] = circle
		? [region.x, region.y, region.radius, 0]
		: [region.minX, region.minY, region.maxX, region.maxY];
	if (![x, y, endX, endY, force.x, force.y].every((v) => Number.isFinite(Math.fround(v)))) {
		throw new RangeError("Force and region coordinates must be finite");
	}
	if (circle ? endX < 0 : endX < x || endY < y) throw new RangeError("Invalid force field bounds");
	if (mask !== undefined && (!Number.isInteger(mask) || mask < -0x80000000 || mask > 0xffffffff)) {
		throw new RangeError("Field mask must be a 32-bit integer");
	}
	return { circle, x, y, endX, endY, fx: force.x, fy: force.y, filtered: mask !== undefined, mask: mask >>> 0 };
}

export class ForceField {
	private id: number;

	/** @internal Create fields through World.createForceField. */
	constructor(
		private owner: World,
		options: ForceFieldOptions,
	) {
		this.id = owner.world.createForceField(definition(options));
	}

	/** Replace the complete definition before the next physics step. */
	update(options: ForceFieldOptions): void {
		if (!this.id || !this.owner.world?.updateForceField(this.id, definition(options))) {
			throw new Error("Force field is no longer in its world");
		}
	}

	remove(): void {
		if (this.id) this.owner.world?.removeForceField(this.id);
		this.id = 0;
	}
}
