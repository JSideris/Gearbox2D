import type { CppWorld } from "./wasm-types.js";
import { SHAPES } from "./constants.js";

/** World-space velocity in m/s and volumetric density in kg/m³. */
export interface UniformAir {
	/** Dry-air temperature above absolute zero. Supplying either atmospheric input
	 * enables ideal gas defaults of 15 °C and 101325 Pa for omitted inputs. */
	temperatureC?: number;
	/** Absolute pressure in Pa, including zero for vacuum. */
	pressurePa?: number;
	/** Overrides the derived sound speed. Defaults to 343 m/s without atmospheric inputs. */
	speedOfSound?: number;
	velocity?: { x: number; y: number };
	density?: number;
}

/** Resolve uniform air once when configuring the world or displaying its properties. */
export function uniformAirProperties({ temperatureC, pressurePa, density, speedOfSound }: UniformAir = {}) {
	if (temperatureC !== undefined || pressurePa !== undefined) {
		const kelvin = (temperatureC ?? 15) + 273.15;
		const pressure = pressurePa ?? 101325;
		if (!Number.isFinite(kelvin) || kelvin <= 0) throw new RangeError("Temperature must exceed absolute zero");
		if (!Number.isFinite(pressure) || pressure < 0)
			throw new RangeError("Absolute pressure must be finite and nonnegative");
		const rt = 287.05 * kelvin;
		density ??= pressure / rt;
		speedOfSound ??= Math.sqrt(1.4 * rt);
	}
	const rho = finite(density ?? 1.225);
	if (rho < 0) throw new RangeError("Air density must be nonnegative");
	return { density: rho, speedOfSound: positiveSoundSpeed(speedOfSound) };
}

export function positiveSoundSpeed(value = 343) {
	const sound = finite(value);
	if (sound <= 0) throw new RangeError("Speed of sound must be positive");
	return sound;
}

export interface AirGrid {
	/** Uniform speed of sound in m/s. Defaults to 343. */
	speedOfSound?: number;
	columns: number;
	rows: number;
	origin: { x: number; y: number };
	/** Distance between adjacent sample centers in metres. */
	spacing: number;
	/** Row-major triples of vx, vy and density. Copied when set. */
	samples: Float32Array;
}

export interface DragSurface {
	/** Body-local offset from the center of mass, in metres. */
	x: number;
	y: number;
	/** Angle of the two-sided surface normal from local +x, in radians. */
	normalAngle: number;
	/** Broadside area in square metres, including out-of-plane depth. */
	area: number;
}

/** One sample of a periodic lift and drag curve. */
export interface PolarPoint {
	/** Angle of attack in radians, increasing from -π inclusive to π exclusive. */
	angle: number;
	lift: number;
	drag: number;
}

export interface LiftingSurface {
	/** Body-local center of pressure relative to the center of mass, in metres. */
	x: number;
	y: number;
	/** Forward chord direction from local +x in radians. Defaults to zero. */
	chordAngle?: number;
	/** Reference area in square metres. */
	area: number;
	/** At least two ordered samples. Interpolation wraps around reverse flight. */
	polar: readonly PolarPoint[];
}

export interface SpeedCurve {
	unit: "m/s" | "mach";
	/** Increasing nonnegative speeds. Multipliers default to one and hold at the endpoints. */
	points: readonly { speed: number; drag?: number; lift?: number }[];
}

export interface AerodynamicsOptions {
	/** Account for geometric shelter within automatic outlines, separately in air and water. Defaults to false. */
	selfShielding?: boolean;
	/** Scale air drag (including shear) and wing lift at local relative speed. */
	speedCurve?: SpeedCurve;
	/** Replaces automatic pressure and authored plates on this body. Air only. */
	wings?: readonly LiftingSurface[];
	dragCoefficient?: number;
	/** Dimensionless tangential resistance on automatic or authored surfaces. Defaults to zero. */
	shearCoefficient?: number;
	/** Out-of-plane depth in metres for generated surfaces or silhouette drag. Defaults to one. */
	depth?: number;
	proxy?:
		| { shape: "circle"; diameter: number }
		| { shape: "box" | "ellipse" | "capsule"; width: number; height: number };
	/** Defaults to automatic exterior surfaces. Authored plates specify their own area and position. */
	surfaces?: "auto" | "silhouette" | readonly DragSurface[];
}

export function finite(value: number): number {
	if (!Number.isFinite(Math.fround(value))) throw new RangeError("Air and drag parameters must be finite");
	return Math.fround(value);
}

/** @internal Validate before allocating a body or modifying an existing definition. */
export function prepareAerodynamics(options: true | AerodynamicsOptions): (world: CppWorld, id: number) => boolean {
	const configure = prepareGeometry(options);
	if (options === true || options.speedCurve === undefined) return configure;
	const { unit, points } = options.speedCurve;
	if ((unit !== "m/s" && unit !== "mach") || !Array.isArray(points) || points.length < 2)
		throw new RangeError("A speed curve needs m/s or mach and at least two points");
	const data: number[] = [];
	let last = -1;
	for (const point of points) {
		const speed = finite(point.speed),
			drag = finite(point.drag ?? 1),
			lift = finite(point.lift ?? 1);
		if (speed < 0 || speed <= last || drag < 0 || lift < 0)
			throw new RangeError("Speeds must increase and speeds and multipliers must be nonnegative");
		data.push(speed, drag, lift);
		last = speed;
	}
	return (world, id) => configure(world, id) && world.setSpeedCurve(id, unit === "mach", data);
}

function prepareGeometry(options: true | AerodynamicsOptions): (world: CppWorld, id: number) => boolean {
	if (
		options !== true &&
		options.selfShielding &&
		(options.wings || options.proxy || (options.surfaces !== undefined && options.surfaces !== "auto"))
	)
		throw new RangeError("Self-shielding requires automatic pressure surfaces");
	if (options !== true && options.wings !== undefined) {
		const { wings, depth, proxy, surfaces, dragCoefficient, shearCoefficient } = options;
		if (
			!Array.isArray(wings) ||
			!wings.length ||
			[depth, proxy, surfaces, dragCoefficient, shearCoefficient].some((v) => v !== undefined)
		)
			throw new RangeError("Wings replace pressure and shear options");
		const data: number[] = [];
		const pi = Math.fround(Math.PI);
		for (const { x, y, chordAngle = 0, area, polar } of wings) {
			if (finite(area) <= 0 || !Array.isArray(polar) || polar.length < 2)
				throw new RangeError("Each wing needs positive area and at least two polar samples");
			data.push(finite(x), finite(y), finite(chordAngle), finite(area), polar.length);
			let last = -Infinity;
			for (const point of polar) {
				const angle = finite(point.angle),
					drag = finite(point.drag);
				if (angle < -pi || angle >= pi || angle <= last || drag < 0)
					throw new RangeError("Polar angles must increase in [-π, π) and drag must be nonnegative");
				data.push(angle, finite(point.lift), drag);
				last = angle;
			}
		}
		return (world, id) => world.setLiftingSurfaces(id, data);
	}
	const shear = options === true ? 0 : finite(options.shearCoefficient ?? 0);
	if (shear < 0) throw new RangeError("Shear coefficient must be nonnegative");
	if (
		options !== true &&
		options.surfaces !== undefined &&
		options.surfaces !== "auto" &&
		options.surfaces !== "silhouette"
	) {
		const cd = finite(options.dragCoefficient ?? 1);
		if (
			cd < 0 ||
			!Array.isArray(options.surfaces) ||
			!options.surfaces.length ||
			options.depth !== undefined ||
			options.proxy !== undefined
		)
			throw new RangeError("Drag surfaces require a nonempty list and define their own area");
		const data: number[] = [];
		for (const { x, y, normalAngle, area } of options.surfaces) {
			if (finite(area) <= 0) throw new RangeError("Drag surface area must be positive");
			data.push(finite(x), finite(y), finite(normalAngle), area);
		}
		return (world, id) => world.setDragSurfaces(id, cd, data, shear);
	}
	const { depth = 1, dragCoefficient = 1, proxy } = options === true ? {} : options;
	if (finite(depth) <= 0 || finite(dragCoefficient) < 0) throw new RangeError("Invalid depth or drag coefficient");
	if (options === true || options.surfaces === "auto" || (!proxy && options.surfaces !== "silhouette")) {
		if (proxy) throw new RangeError("Automatic surfaces use the body fixtures");
		return (world, id) =>
			world.setAutomaticDrag(id, dragCoefficient, depth, shear, options !== true && !!options.selfShielding);
	}
	if (shear > 0) throw new RangeError("Shear requires automatic or authored surfaces");
	if (!proxy) return (world, id) => world.setAerodynamics(id, dragCoefficient, depth, SHAPES.POINT, 0, 0);
	const shapes = { circle: SHAPES.CIRCLE, box: SHAPES.BOX, ellipse: SHAPES.ELLIPSE, capsule: SHAPES.CAPSULE };
	const width = finite(proxy.shape === "circle" ? proxy.diameter : proxy.width);
	const height = proxy.shape === "circle" ? width : finite(proxy.height);
	if (
		!Object.prototype.hasOwnProperty.call(shapes, proxy.shape) ||
		width <= 0 ||
		height <= 0 ||
		(proxy.shape === "capsule" && height < width)
	)
		throw new RangeError("Invalid aerodynamic proxy dimensions or shape");
	const shape = shapes[proxy.shape];
	return (world, id) => world.setAerodynamics(id, dragCoefficient, depth, shape, width, height);
}
