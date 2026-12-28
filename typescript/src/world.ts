import type { FlatWater } from "./Buoyancy.js";
import { finite, positiveSoundSpeed, uniformAirProperties, type AirGrid, type UniformAir } from "./Aerodynamics.js";
import { BODY_ID_OFFSET, FIXTURE_ID_OFFSET, MAX_BODIES, MAX_FIXTURES } from "./constants.js";
import { BufferView } from "./BufferAccessor.js";
import { Body } from "./Body.js";
import { ForceField, type ForceFieldOptions } from "./ForceField.js";
import { Terrain, type TerrainOptions } from "./Terrain.js";
import { Fixture } from "./Fixture.js";
import { HingeJoint, DistanceJoint, SpringJoint, GearJoint } from "./joints.js";
import type { BodyOptions, FixtureOptions, JointOptions, QueryOptions, RaycastHit, RaycastOptions } from "./types.js";
import { QUERY_FLAGS } from "./constants.js";
import type { CppWorld, WasmVector } from "./wasm-types.js";
import { JS_OVERHEAD, estimateMapMemory } from "./MemoryEstimator.js";
import { Nav, type NavBounds, type NavGridOptions, type NavPathResult } from "./nav.js";

export type Joint = HingeJoint | DistanceJoint | SpringJoint | GearJoint;

export class World {
	world: CppWorld;
	private _liveBodyFloatData!: Float32Array;
	private _liveBodyIntData!: Int32Array;
	private _liveFixtureFloatData!: Float32Array;
	private _liveFixtureIntData!: Int32Array;

	private _bodyFloats!: BufferView<Float32Array>;
	private _bodyInts!: BufferView<Int32Array>;
	private _fixtureFloats!: BufferView<Float32Array>;
	private _fixtureInts!: BufferView<Int32Array>;

	/** Heap byte length when the views were last built. 0 when no wasm getter is installed. */
	private _heapBytes = 0;

	// Spatial query buffers (views into WASM memory, re-fetched only when the generation changes).
	private _qHeader: Int32Array | null = null;
	private _qGeneration = -1;
	private _qHits: Int32Array = new Int32Array(0);
	private _rayHits: Float32Array = new Float32Array(0);
	private _batchOffsets: Int32Array = new Int32Array(0);
	private _batchInput: Float32Array = new Float32Array(0);
	private _batchExclude: Int32Array = new Int32Array(0);

	bodiesById: { [key: number]: Body } = {};
	bodiesByInternalId: { [key: number]: Body } = {};
	fixturesById: { [key: number]: Fixture } = {};
	fixturesByInternalId: { [key: number]: Fixture } = {};
	jointsById: { [key: number]: Joint } = {};
	jointsByInternalId: { [key: number]: Joint } = {};

	nextInternalBodyId: number = 1;
	nextInternalFixtureId: number = 1;
	nextInternalJointId: number = 1;
	maxInternalIdThreshold: number = 0x7fffffff - 100000;

	interpolationAlpha: number = 1.0;
	stepCount: number = 0;
	invDt: number = 60.0;

	/** @internal */
	_wasmMemoryGetter: (() => number) | null = null;

	/** For ordinary contacts, impulse is the fixture pair's total normal impulse (N·s) over this step. */
	onCollisionStart?: (
		idA: number | undefined,
		idB: number | undefined,
		fixtureIdA: number | undefined,
		fixtureIdB: number | undefined,
		impulse: number,
	) => void;
	onCollisionEnd?: (
		idA: number | undefined,
		idB: number | undefined,
		fixtureIdA: number | undefined,
		fixtureIdB: number | undefined,
	) => void;
	onSleep?: (id: number | undefined) => void;
	onWake?: (id: number | undefined) => void;

	constructor(world: CppWorld) {
		this.world = world;
		this.refreshViews();
	}

	get liveBodyFloatData(): Float32Array {
		this.ensureViews();
		return this._liveBodyFloatData;
	}
	get liveBodyIntData(): Int32Array {
		this.ensureViews();
		return this._liveBodyIntData;
	}
	get liveFixtureFloatData(): Float32Array {
		this.ensureViews();
		return this._liveFixtureFloatData;
	}
	get liveFixtureIntData(): Int32Array {
		this.ensureViews();
		return this._liveFixtureIntData;
	}

	get bodyFloats(): BufferView<Float32Array> {
		this.ensureViews();
		return this._bodyFloats;
	}
	get bodyInts(): BufferView<Int32Array> {
		this.ensureViews();
		return this._bodyInts;
	}
	get fixtureFloats(): BufferView<Float32Array> {
		this.ensureViews();
		return this._fixtureFloats;
	}
	get fixtureInts(): BufferView<Int32Array> {
		this.ensureViews();
		return this._fixtureInts;
	}

	/** Rebuild SoA views when another allocation has replaced the wasm heap buffer. */
	private ensureViews() {
		if (!this._wasmMemoryGetter) return;
		const bytes = this._wasmMemoryGetter();
		// A detached view reports byteLength 0. That covers a getter that cannot see the new heap.
		const detached = this._liveBodyFloatData.byteLength === 0;
		if (bytes !== this._heapBytes || detached) this.refreshViews();
	}

	refreshViews() {
		this._liveBodyFloatData = this.world.getLiveBodyFloatData();
		this._liveBodyIntData = this.world.getLiveBodyIntData();
		this._liveFixtureFloatData = this.world.getLiveFixtureFloatData();
		this._liveFixtureIntData = this.world.getLiveFixtureIntData();

		this._bodyFloats = new BufferView(this._liveBodyFloatData, MAX_BODIES);
		this._bodyInts = new BufferView(this._liveBodyIntData, MAX_BODIES);
		this._fixtureFloats = new BufferView(this._liveFixtureFloatData, MAX_FIXTURES);
		this._fixtureInts = new BufferView(this._liveFixtureIntData, MAX_FIXTURES);

		this._heapBytes = this._wasmMemoryGetter?.() ?? 0;
	}

	clear() {
		this.world.clear();
		this.bodiesById = {};
		this.bodiesByInternalId = {};
		this.fixturesById = {};
		this.fixturesByInternalId = {};
		this.jointsById = {};
		this.jointsByInternalId = {};
		this.nextInternalBodyId = 1;
		this.nextInternalFixtureId = 1;
		this.nextInternalJointId = 1;
		this.refreshViews();
	}

	destroy() {
		if (this.world) {
			this.world.delete();
			(this as any).world = null;
		}
		this.bodiesById = {};
		this.bodiesByInternalId = {};
		this.fixturesById = {};
		this.fixturesByInternalId = {};
		this.jointsById = {};
		this.jointsByInternalId = {};
	}

	setDefragThreshold(threshold: number) {
		this.maxInternalIdThreshold = threshold;
	}

	/** @internal */
	getNextInternalBodyId(): number {
		if (this.nextInternalBodyId >= this.maxInternalIdThreshold) {
			this.defragmentInternalIds();
		}
		return this.nextInternalBodyId++;
	}

	/** @internal */
	getNextInternalFixtureId(): number {
		if (this.nextInternalFixtureId >= this.maxInternalIdThreshold) {
			this.defragmentInternalIds();
		}
		return this.nextInternalFixtureId++;
	}

	/** @internal */
	getNextInternalJointId(): number {
		if (this.nextInternalJointId >= this.maxInternalIdThreshold) {
			this.defragmentInternalIds();
		}
		return this.nextInternalJointId++;
	}

	defragmentInternalIds() {
		const oldBodies = Object.values(this.bodiesByInternalId);
		const oldFixtures = Object.values(this.fixturesByInternalId);
		const oldJoints = Object.values(this.jointsByInternalId);

		this.bodiesByInternalId = {};
		this.fixturesByInternalId = {};
		this.jointsByInternalId = {};

		let nextBodyId = 1;
		for (const body of oldBodies) {
			const oldId = body.internalId;
			const newId = nextBodyId++;
			this.world.updateBodyId(oldId, newId);
			body.internalId = newId;
			this.bodiesByInternalId[newId] = body;
		}

		let nextFixtureId = 1;
		const uniqueFixtures = new Set(oldFixtures);
		for (const fixture of uniqueFixtures) {
			for (const sub of fixture.subFixtures) {
				const oldId = sub.id;
				const newId = nextFixtureId++;
				this.world.updateFixtureId(oldId, newId);
				sub.id = newId;
				this.fixturesByInternalId[newId] = fixture;
			}
		}

		let nextJointId = 1;
		for (const joint of oldJoints) {
			const oldId = joint.internalId;
			const newId = nextJointId++;
			this.world.updateJointId(oldId, newId);
			joint.internalId = newId;
			this.jointsByInternalId[newId] = joint;
		}

		this.world.syncDefragmentedIds();

		this.nextInternalBodyId = nextBodyId;
		this.nextInternalFixtureId = nextFixtureId;
		this.nextInternalJointId = nextJointId;
	}

	/** Replace the gravity-aligned water plane and optional current. */
	setWater({ surfacePoint, density = 1000, drag = false, velocity = { x: 0, y: 0 } }: FlatWater) {
		if (!this.world.setWater(surfacePoint.x, surfacePoint.y, density, drag, velocity.x, velocity.y))
			throw new RangeError(
				"Water requires a finite surface point, finite current and nonnegative finite density",
			);
	}

	clearWater() {
		this.world.clearWater();
	}

	/** Replace the atmosphere. Grid samples interpolate bilinearly and clamp at the edges. */
	setAir(air: UniformAir | AirGrid) {
		if ("samples" in air) {
			const sound = positiveSoundSpeed(air.speedOfSound);
			const { columns, rows, origin, spacing, samples } = air;
			if (
				!Number.isSafeInteger(columns) ||
				!Number.isSafeInteger(rows) ||
				columns < 1 ||
				rows < 1 ||
				columns * rows * 3 !== samples.length ||
				finite(spacing) <= 0 ||
				!this.world.setAirGrid(columns, rows, finite(origin.x), finite(origin.y), spacing, samples, sound)
			)
				throw new RangeError("Invalid air grid dimensions, spacing, velocity or density");
		} else {
			const { velocity = { x: 0, y: 0 } } = air;
			const { density, speedOfSound: sound } = uniformAirProperties(air);
			this.world.setAir(finite(velocity.x), finite(velocity.y), density, sound);
		}
	}

	createForceField(options: ForceFieldOptions): ForceField {
		return new ForceField(this, options);
	}

	createTerrain(options?: TerrainOptions): Terrain {
		return new Terrain(this, options);
	}

	createBody(options: BodyOptions): Body {
		const internalId = this.getNextInternalBodyId();
		const externalId = options.id;
		const body = Body.create(this, internalId, externalId, options);
		this.bodiesByInternalId[internalId] = body;
		if (externalId !== undefined) {
			this.bodiesById[externalId] = body;
		}

		return body;
	}

	createFixture(bodyId: number, options: FixtureOptions): Fixture {
		const body = this.bodiesById[bodyId];
		if (!body) throw new Error(`Body with id ${bodyId} not found`);
		return Fixture.create(body, options);
	}

	removeBody(body: Body) {
		for (const fixture of body.fixtures) {
			if (fixture.id !== undefined) {
				delete this.fixturesById[fixture.id];
			}
			for (const sub of fixture.subFixtures) {
				delete this.fixturesByInternalId[sub.id];
			}
		}
		// Clean up joints connected to this body
		for (const joint of [...body.joints]) {
			this.removeJointInternal(joint);
		}
		this.world.removeObject(body.internalId);
		delete this.bodiesByInternalId[body.internalId];
		if (body.id !== undefined) {
			delete this.bodiesById[body.id];
		}
		this.refreshViews();
		this.syncIndices();
	}

	removeObject(id: number) {
		const body = this.bodiesById[id];
		if (body) {
			this.removeBody(body);
		}
	}

	private removeJointInternal(joint: Joint) {
		// Remove from world maps
		delete this.jointsByInternalId[joint.internalId];
		if (joint._externalId !== undefined) {
			delete this.jointsById[joint._externalId];
		}
		// Remove from bodies' joints lists
		const bodies = joint.getConnectedBodies();
		for (const b of bodies) {
			const idx = b.joints.indexOf(joint);
			if (idx !== -1) b.joints.splice(idx, 1);
		}
	}

	syncIndices() {
		const bodyCount = this.world.getBodyCount();
		for (let i = 0; i < bodyCount; i++) {
			const internalId = this.bodyInts.get(i, BODY_ID_OFFSET);
			if (this.bodiesByInternalId[internalId]) {
				this.bodiesByInternalId[internalId].index = i;
			}
		}
		const fixtureCount = this.world.getFixtureCount();
		for (let i = 0; i < fixtureCount; i++) {
			const internalId = this.fixtureInts.get(i, FIXTURE_ID_OFFSET);
			const fixture = this.fixturesByInternalId[internalId];
			if (fixture) {
				fixture.updateSubIndex(internalId, i);
			}
		}
	}

	getBodyById(id: number): Body | undefined {
		return this.bodiesById[id];
	}

	getBodyCount(): number {
		return this.world.getBodyCount();
	}

	iterateBodies(callback: (body: Body) => void) {
		const count = this.world.getBodyCount();
		for (let i = 0; i < count; i++) {
			const internalId = this.bodyInts.get(i, BODY_ID_OFFSET);
			const body = this.bodiesByInternalId[internalId];
			if (body) {
				callback(body);
			}
		}
	}

	createHingeJoint(bodyA: Body, bodyB: Body, options: JointOptions): HingeJoint {
		const internalId = this.getNextInternalJointId();
		const externalId = options.id;

		const anchorA = options.anchorA || { x: 0, y: 0 };
		const anchorB = options.anchorB || { x: 0, y: 0 };

		if (options.worldAnchor) {
			const worldAnchor = options.worldAnchor;
			const cosA = Math.cos(-bodyA.r),
				sinA = Math.sin(-bodyA.r);
			const ax = worldAnchor.x - bodyA.x,
				ay = worldAnchor.y - bodyA.y;
			anchorA.x = ax * cosA - ay * sinA;
			anchorA.y = ax * sinA + ay * cosA;

			const cosB = Math.cos(-bodyB.r),
				sinB = Math.sin(-bodyB.r);
			const bx = worldAnchor.x - bodyB.x,
				by = worldAnchor.y - bodyB.y;
			anchorB.x = bx * cosB - by * sinB;
			anchorB.y = bx * sinB + by * cosB;
		}

		this.world.createHingeJoint(
			internalId,
			bodyA.internalId,
			bodyB.internalId,
			anchorA.x,
			anchorA.y,
			anchorB.x,
			anchorB.y,
		);
		const joint = new HingeJoint(internalId, this, bodyA, bodyB, anchorA, anchorB, externalId);
		this.jointsByInternalId[internalId] = joint;
		if (externalId !== undefined) {
			this.jointsById[externalId] = joint;
		}
		return joint;
	}

	createDistanceJoint(bodyA: Body, bodyB: Body, options: JointOptions): DistanceJoint {
		const internalId = this.getNextInternalJointId();
		const externalId = options.id;

		const anchorA = options.anchorA || { x: 0, y: 0 };
		const anchorB = options.anchorB || { x: 0, y: 0 };

		let length = options.length;
		if (options.worldAnchor) {
			// Both anchors denote the same point, even if rotating them back to
			// world space would leave a floating-point residual.
			length ??= 0;
			const worldAnchor = options.worldAnchor;
			const cosA = Math.cos(-bodyA.r),
				sinA = Math.sin(-bodyA.r);
			const ax = worldAnchor.x - bodyA.x,
				ay = worldAnchor.y - bodyA.y;
			anchorA.x = ax * cosA - ay * sinA;
			anchorA.y = ax * sinA + ay * cosA;

			const cosB = Math.cos(-bodyB.r),
				sinB = Math.sin(-bodyB.r);
			const bx = worldAnchor.x - bodyB.x,
				by = worldAnchor.y - bodyB.y;
			anchorB.x = bx * cosB - by * sinB;
			anchorB.y = bx * sinB + by * cosB;
		}

		if (length === undefined) {
			const wa = bodyA.localToWorld(anchorA);
			const wb = bodyB.localToWorld(anchorB);
			const dx = wb.x - wa.x,
				dy = wb.y - wa.y;
			length = Math.sqrt(dx * dx + dy * dy);
		}

		this.world.createDistanceJoint(
			internalId,
			bodyA.internalId,
			bodyB.internalId,
			anchorA.x,
			anchorA.y,
			anchorB.x,
			anchorB.y,
			length,
		);
		const joint = new DistanceJoint(internalId, this, bodyA, bodyB, anchorA, anchorB, length, externalId);
		this.jointsByInternalId[internalId] = joint;
		if (externalId !== undefined) {
			this.jointsById[externalId] = joint;
		}
		return joint;
	}

	createSpringJoint(bodyA: Body, bodyB: Body, options: JointOptions): SpringJoint {
		const internalId = this.getNextInternalJointId();
		const externalId = options.id;

		const anchorA = options.anchorA || { x: 0, y: 0 };
		const anchorB = options.anchorB || { x: 0, y: 0 };
		const frequencyHz = options.frequencyHz !== undefined ? options.frequencyHz : 5.0;
		const dampingRatio = options.dampingRatio !== undefined ? options.dampingRatio : 0.7;

		if (options.worldAnchor) {
			const worldAnchor = options.worldAnchor;
			const cosA = Math.cos(-bodyA.r),
				sinA = Math.sin(-bodyA.r);
			const ax = worldAnchor.x - bodyA.x,
				ay = worldAnchor.y - bodyA.y;
			anchorA.x = ax * cosA - ay * sinA;
			anchorA.y = ax * sinA + ay * cosA;

			const cosB = Math.cos(-bodyB.r),
				sinB = Math.sin(-bodyB.r);
			const bx = worldAnchor.x - bodyB.x,
				by = worldAnchor.y - bodyB.y;
			anchorB.x = bx * cosB - by * sinB;
			anchorB.y = bx * sinB + by * cosB;
		}

		let length = options.length;
		if (length === undefined) {
			const wa = bodyA.localToWorld(anchorA);
			const wb = bodyB.localToWorld(anchorB);
			const dx = wb.x - wa.x,
				dy = wb.y - wa.y;
			length = Math.sqrt(dx * dx + dy * dy);
		}

		this.world.createSpringJoint(
			internalId,
			bodyA.internalId,
			bodyB.internalId,
			anchorA.x,
			anchorA.y,
			anchorB.x,
			anchorB.y,
			length,
			frequencyHz,
			dampingRatio,
		);
		const joint = new SpringJoint(
			internalId,
			this,
			bodyA,
			bodyB,
			anchorA,
			anchorB,
			length,
			frequencyHz,
			dampingRatio,
			externalId,
		);
		this.jointsByInternalId[internalId] = joint;
		if (externalId !== undefined) {
			this.jointsById[externalId] = joint;
		}
		return joint;
	}

	createGearJoint(joint1: HingeJoint, joint2: HingeJoint, options: JointOptions): GearJoint {
		const internalId = this.getNextInternalJointId();
		const externalId = options.id;
		const ratio = options.ratio !== undefined ? options.ratio : 1.0;

		this.world.createGearJoint(internalId, joint1.internalId, joint2.internalId, ratio);
		const joint = new GearJoint(internalId, this, joint1, joint2, ratio, externalId);
		this.jointsByInternalId[internalId] = joint;
		if (externalId !== undefined) {
			this.jointsById[externalId] = joint;
		}
		return joint;
	}

	removeJoint(id: number) {
		const joint = this.jointsById[id] || this.jointsByInternalId[id];
		if (joint) {
			this.world.removeJoint(joint.internalId);
			this.removeJointInternal(joint);
		}
	}

	getJointById(id: number): Joint | undefined {
		return this.jointsById[id];
	}

	setTimeStep(dt: number) {
		this.world.setTimeStep(dt);
		this.invDt = dt > 0 ? 1.0 / dt : 0;
	}

	setGravity(x: number, y: number) {
		this.world.setGravity(x, y);
	}

	setHasPenetrationResolution(v: boolean) {
		this.world.setHasPenetrationResolution(v);
	}

	setHasRestitution(v: boolean) {
		this.world.setHasRestitution(v);
	}

	setHasFriction(v: boolean) {
		this.world.setHasFriction(v);
	}

	setHasKrb(v: boolean) {
		this.world.setHasKrb(v);
	}

	setSpeculativeMargin(v: number) {
		this.world.setSpeculativeMargin(v);
	}

	getSpeculativeMargin(): number {
		return this.world.getSpeculativeMargin();
	}

	getMemoryUsage(): number {
		// 1. WASM Heap (C++ objects and buffers)
		const wasmHeap = this._wasmMemoryGetter?.() || 0;

		// 2. JS Wrapper Estimates
		let jsOverhead = JS_OVERHEAD.OBJECT_BASE; // World object itself

		// Internal Maps (Registry overhead)
		jsOverhead += estimateMapMemory(this.bodiesById);
		jsOverhead += estimateMapMemory(this.bodiesByInternalId);
		jsOverhead += estimateMapMemory(this.fixturesById);
		jsOverhead += estimateMapMemory(this.fixturesByInternalId);
		jsOverhead += estimateMapMemory(this.jointsById);
		jsOverhead += estimateMapMemory(this.jointsByInternalId);

		// BufferViews
		jsOverhead += JS_OVERHEAD.BUFFER_VIEW * 4;

		// Bodies
		for (const id in this.bodiesById) {
			jsOverhead += this.bodiesById[id].getMemoryUsage();
		}

		// Fixtures (avoiding double-counting multi-ID fixtures)
		const uniqueFixtures = new Set<Fixture>();
		for (const id in this.fixturesById) {
			uniqueFixtures.add(this.fixturesById[id]);
		}
		for (const fixture of uniqueFixtures) {
			jsOverhead += fixture.getMemoryUsage();
		}

		// Joints (avoiding double-counting multi-ID joints)
		const uniqueJoints = new Set<Joint>();
		for (const id in this.jointsById) {
			uniqueJoints.add(this.jointsById[id]);
		}
		for (const id in this.jointsByInternalId) {
			uniqueJoints.add(this.jointsByInternalId[id]);
		}
		for (const joint of uniqueJoints) {
			jsOverhead += joint.getMemoryUsage();
		}

		return wasmHeap + jsOverhead;
	}

	queryBodiesAtPoint(x: number, y: number, mask: number = 0xffffffff): number[] {
		const hits = this.convertWasmVectorToArray(this.world.queryBodiesAtPoint(x, y, mask));
		return hits
			.map((internalId) => this.bodiesByInternalId[internalId]?.id)
			.filter((id) => id !== undefined) as number[];
	}

	queryFixturesAtPoint(x: number, y: number, mask: number = 0xffffffff): number[] {
		const hits = this.convertWasmVectorToArray(this.world.queryFixturesAtPoint(x, y, mask));
		return hits
			.map((internalId) => this.fixturesByInternalId[internalId]?.id)
			.filter((id) => id !== undefined) as number[];
	}

	// --- Spatial queries (PER-856) -------------------------------------------------------
	// Every query walks the BVH broadphase and then runs an exact shape test; nothing scans all
	// bodies. The *Raw methods are allocation-free: they return a hit count and leave the hits in
	// `queryHits` ([internal fixture id, internal body id] pairs), `rayHits` ([fraction, x, y, nx, ny]
	// per hit) and `batchOffsets`. Map ids with bodyByInternalId / fixtureByInternalId.

	/** Hits of the last query: [internalFixtureId, internalBodyId] pairs. Valid until the next query. */
	get queryHits(): Int32Array {
		return this._qHits;
	}
	/** Ray hits of the last raycast: [fraction, x, y, nx, ny] per hit. */
	get rayHits(): Float32Array {
		return this._rayHits;
	}
	/** Last batch: hits of query i are pairs [batchOffsets[i], batchOffsets[i + 1]). */
	get batchOffsets(): Int32Array {
		return this._batchOffsets;
	}

	bodyByInternalId(internalId: number): Body | undefined {
		return this.bodiesByInternalId[internalId];
	}
	fixtureByInternalId(internalId: number): Fixture | undefined {
		return this.fixturesByInternalId[internalId];
	}

	private static queryFlags(
		opts: { skipSensors?: boolean; uniqueBodies?: boolean } | undefined,
		uniqueDefault: boolean,
	) {
		let flags = 0;
		if (opts?.uniqueBodies ?? uniqueDefault) flags |= QUERY_FLAGS.UNIQUE_BODIES;
		if (opts?.skipSensors) flags |= QUERY_FLAGS.SKIP_SENSORS;
		return flags;
	}

	/** Re-fetches the query views when a buffer moved or the heap grew (detached views have length 0). */
	private syncQueryViews() {
		if (!this._qHeader || this._qHeader.length === 0) {
			this._qHeader = this.world.getQueryHeader();
			this._qGeneration = -1;
		}
		const gen = this._qHeader[0];
		// Heap growth detaches every view, including the header, which forces a full refresh above.
		if (gen !== this._qGeneration) {
			this._qHits = this.world.getQueryHitsView();
			this._rayHits = this.world.getRayHitsView();
			this._batchOffsets = this.world.getBatchOffsetsView();
			this._batchInput = this.world.getBatchInputView();
			this._batchExclude = this.world.getBatchExcludeView();
			this._qGeneration = gen;
		}
	}

	queryAABBRaw(
		minX: number,
		minY: number,
		maxX: number,
		maxY: number,
		mask: number = 0xffffffff,
		flags: number = 0,
	): number {
		const n = this.world.queryAABB(minX, minY, maxX, maxY, mask >>> 0, flags);
		this.syncQueryViews();
		return n;
	}

	queryRadiusRaw(x: number, y: number, radius: number, mask: number = 0xffffffff, flags: number = 0): number {
		const n = this.world.queryRadius(x, y, radius, mask >>> 0, flags);
		this.syncQueryViews();
		return n;
	}

	raycastRaw(
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		mask: number = 0xffffffff,
		flags: number = 0,
		excludeInternalBodyId: number = -1,
	): number {
		const n = this.world.raycast(x1, y1, x2, y2, mask >>> 0, flags, excludeInternalBodyId);
		this.syncQueryViews();
		return n;
	}

	/**
	 * Input buffers for queryRadiusBatchRaw, sized for at least `count` queries:
	 * `centers` holds [x, y, radius] per query, `exclude` an internal body id to skip (-1 = none).
	 * Write into them, then call queryRadiusBatchRaw(count). Re-get them after any other world call.
	 */
	batchInput(count: number): { centers: Float32Array; exclude: Int32Array } {
		this.syncQueryViews();
		if (this._batchExclude.length < count) {
			this.world.reserveQueryBatch(count);
			this.syncQueryViews();
		}
		return { centers: this._batchInput, exclude: this._batchExclude };
	}

	/** Runs `count` radius queries from batchInput() in one WASM call. Returns the total hit count. */
	queryRadiusBatchRaw(count: number, mask: number = 0xffffffff, flags: number = 0): number {
		const n = this.world.queryRadiusBatch(count, mask >>> 0, flags);
		this.syncQueryViews();
		return n;
	}

	private collectBodies(n: number): Body[] {
		const out: Body[] = [];
		const hits = this._qHits;
		for (let i = 0; i < n; i++) {
			const body = this.bodiesByInternalId[hits[i * 2 + 1]];
			if (body) out.push(body);
		}
		return out;
	}

	/** Bodies with a fixture overlapping the box, ordered by fixture creation. */
	queryAABB(minX: number, minY: number, maxX: number, maxY: number, opts?: QueryOptions): Body[] {
		return this.collectBodies(
			this.queryAABBRaw(minX, minY, maxX, maxY, opts?.mask ?? 0xffffffff, World.queryFlags(opts, true)),
		);
	}

	/** Bodies with a fixture overlapping the circle. */
	queryRadius(x: number, y: number, radius: number, opts?: QueryOptions): Body[] {
		return this.collectBodies(
			this.queryRadiusRaw(x, y, radius, opts?.mask ?? 0xffffffff, World.queryFlags(opts, true)),
		);
	}

	private rayHit(i: number): RaycastHit<Body, Fixture> | null {
		const body = this.bodiesByInternalId[this._qHits[i * 2 + 1]];
		const fixture = this.fixturesByInternalId[this._qHits[i * 2]];
		if (!body || !fixture) return null;
		const r = this._rayHits;
		return {
			body,
			fixture,
			fraction: r[i * 5],
			x: r[i * 5 + 1],
			y: r[i * 5 + 2],
			nx: r[i * 5 + 3],
			ny: r[i * 5 + 4],
		};
	}

	/** Closest hit along (x1, y1) -> (x2, y2), or null. */
	raycast(x1: number, y1: number, x2: number, y2: number, opts?: RaycastOptions): RaycastHit<Body, Fixture> | null {
		const n = this.raycastRaw(
			x1,
			y1,
			x2,
			y2,
			opts?.mask ?? 0xffffffff,
			World.queryFlags(opts, false),
			opts?.exclude?.internalId ?? -1,
		);
		return n > 0 ? this.rayHit(0) : null;
	}

	/** Every hit along the ray, nearest first. */
	raycastAll(x1: number, y1: number, x2: number, y2: number, opts?: RaycastOptions): RaycastHit<Body, Fixture>[] {
		const n = this.raycastRaw(
			x1,
			y1,
			x2,
			y2,
			opts?.mask ?? 0xffffffff,
			World.queryFlags(opts, false) | QUERY_FLAGS.RAY_ALL,
			opts?.exclude?.internalId ?? -1,
		);
		const out: RaycastHit<Body, Fixture>[] = [];
		for (let i = 0; i < n; i++) {
			const h = this.rayHit(i);
			if (h) out.push(h);
		}
		return out;
	}

	/**
	 * Many radius queries in one WASM call. `queries` holds [x, y, radius] per query; `exclude[i]`
	 * (optional) is a body to leave out of query i, e.g. the querying body itself.
	 * Returns one Body[] per query (unique bodies).
	 */
	queryRadiusBatch(
		queries: ArrayLike<number>,
		exclude?: ArrayLike<Body | null | undefined>,
		opts?: QueryOptions,
	): Body[][] {
		const count = Math.floor(queries.length / 3);
		const input = this.batchInput(count);
		for (let i = 0; i < count * 3; i++) input.centers[i] = queries[i];
		for (let i = 0; i < count; i++) input.exclude[i] = exclude?.[i]?.internalId ?? -1;
		this.queryRadiusBatchRaw(count, opts?.mask ?? 0xffffffff, World.queryFlags(opts, true));
		const out: Body[][] = [];
		const off = this._batchOffsets,
			hits = this._qHits;
		for (let q = 0; q < count; q++) {
			const list: Body[] = [];
			for (let i = off[q]; i < off[q + 1]; i++) {
				const body = this.bodiesByInternalId[hits[i * 2 + 1]];
				if (body) list.push(body);
			}
			out.push(list);
		}
		return out;
	}

	// --- Navigation (PER-871) ------------------------------------------------------------
	private _nav: Nav | null = null;

	/**
	 * Creates this world's nav grid (replacing any previous one). Path requests queue on it with
	 * nav.request(...) and run with world.findPaths(budget), once per tick after step().
	 */
	createNav(bounds: NavBounds, options: NavGridOptions = {}): Nav {
		this._nav = new Nav(this.world, bounds, options);
		return this._nav;
	}

	/** The nav grid made by createNav, or null. */
	get nav(): Nav | null {
		return this._nav;
	}

	/**
	 * Runs every queued nav request within `budget` A* node expansions in one WASM call (see Nav.findPaths).
	 * Call it once per tick, after step(); unfinished requests carry over.
	 */
	findPaths(budget: number, minSlice = 0): NavPathResult[] {
		if (!this._nav) throw new Error("World.findPaths: call createNav() first");
		return this._nav.findPaths(budget, minSlice);
	}

	step() {
		this.world.step();
		this.stepCount++;

		// Always refresh views after step because eventData growth might have triggered heap growth or vector reallocation
		this.refreshViews();

		// Process events. Copy scalars out first: a callback that allocates can grow the heap and detach eventData.
		const eventCount = this.world.getEventCount();
		if (eventCount > 0) {
			const eventData = this.world.getEventData();
			const events = new Float32Array(eventCount * 6);
			for (let i = 0; i < events.length; i++) events[i] = eventData[i];

			for (let i = 0; i < eventCount; i++) {
				const type = events[i * 6];
				const internalIdA = events[i * 6 + 1];
				const internalIdB = events[i * 6 + 2];
				const internalFIdA = events[i * 6 + 3];
				const internalFIdB = events[i * 6 + 4];
				const impulse = events[i * 6 + 5];

				const bodyA = this.bodiesByInternalId[internalIdA];
				const bodyB = this.bodiesByInternalId[internalIdB];
				const fixtureA = this.fixturesByInternalId[internalFIdA];
				const fixtureB = this.fixturesByInternalId[internalFIdB];

				if (!bodyA || (internalIdB !== 0 && !bodyB)) continue;

				const idA = bodyA.id;
				const idB = bodyB?.id;
				const fIdA = fixtureA?.id;
				const fIdB = fixtureB?.id;

				if (type === 0 && this.onCollisionStart) this.onCollisionStart(idA, idB, fIdA, fIdB, impulse);
				else if (type === 1 && this.onCollisionEnd) this.onCollisionEnd(idA, idB, fIdA, fIdB);
				else if (type === 2 && this.onSleep) this.onSleep(idA);
				else if (type === 3 && this.onWake) this.onWake(idA);
			}
		}
	}

	private convertWasmVectorToArray(hits: WasmVector): number[] {
		const results: number[] = [];
		for (let i = 0; i < hits.size(); i++) {
			results.push(hits.get(i));
		}
		hits.delete();
		return results;
	}
}
