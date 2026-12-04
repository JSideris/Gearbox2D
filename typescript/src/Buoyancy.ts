import type { Point } from "./polygon-utils.js";

export interface FlatWater {
	surfacePoint: Point;
	/** Fluid density in kg/m³. Defaults to 1000. */
	density?: number;
	/** Split automatic drag surfaces at the waterline. Defaults to false. */
	drag?: boolean;
	/** Uniform current in world m/s for water drag. Defaults to still water. */
	velocity?: Point;
}

export interface BuoyancyOptions {
	/** Out-of-plane depth in metres. Defaults to one. */
	depth?: number;
	/** Watertight convex outline, relative to the body's center of mass. */
	hull?: Point[];
}

export interface Submersion {
	area: number;
	volume: number;
	center: Point | null;
}

export function buoyancyParameters(options: true | BuoyancyOptions): [number, number[]] {
	const { depth = 1, hull } = options === true ? {} : options;
	if (!Number.isFinite(Math.fround(depth)) || Math.fround(depth) <= 0) throw new RangeError("Invalid buoyancy depth");
	if (hull && (hull.length < 3 || hull.length > 8)) throw new RangeError("Hull requires 3 to 8 vertices");
	const coordinates: number[] = [];
	for (const p of hull ?? []) coordinates.push(p.x, p.y);
	return [depth, coordinates];
}
