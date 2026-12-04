import { Body } from "./Body.js";
import { Fixture } from "./Fixture.js";
import { BODY_TYPES, FIXTURE_ID_OFFSET, MAX_FIXTURES, SHAPES } from "./constants.js";
import type { BodyOptions } from "./types.js";
import type { World } from "./world.js";

export interface TerrainPoint {
	x: number;
	y: number;
}

/** [previous contour vertex, start, end, next contour vertex], solid to the left. */
export type TerrainFace = readonly [TerrainPoint, TerrainPoint, TerrainPoint, TerrainPoint];
export interface TerrainPiece {
	id: number;
	vertices: readonly [TerrainPoint, TerrainPoint, TerrainPoint];
	exteriorFaces: readonly TerrainFace[];
}
export type TerrainOptions = Pick<BodyOptions, "id" | "x" | "y" | "r">;
export interface TerrainEdits {
	upsert?: readonly TerrainPiece[];
	remove?: readonly number[];
}

function same(a: TerrainPoint, b: TerrainPoint): boolean {
	return Math.fround(a.x) === Math.fround(b.x) && Math.fround(a.y) === Math.fround(b.y);
}

function checkPoint(p: TerrainPoint) {
	if (
		!p ||
		!Number.isFinite(p.x) ||
		!Number.isFinite(p.y) ||
		!Number.isFinite(Math.fround(p.x)) ||
		!Number.isFinite(Math.fround(p.y))
	) {
		throw new Error("Terrain coordinates must be finite float32 values");
	}
}

function checkPiece({ vertices, exteriorFaces }: TerrainPiece) {
	if (vertices.length !== 3 || exteriorFaces.length > 3) throw new Error("Expected a terrain triangle");
	for (const p of vertices) checkPoint(p);
	const [a, b, c] = vertices;
	const dx = (p: TerrainPoint) => Math.fround(p.x) - Math.fround(a.x);
	const dy = (p: TerrainPoint) => Math.fround(p.y) - Math.fround(a.y);
	const area = Math.fround(dx(b) * dy(c) - dy(b) * dx(c));
	if (!(area > 0) || !Number.isFinite(area)) throw new Error("Expected a counterclockwise terrain triangle");
	let used = 0;
	for (const face of exteriorFaces) {
		if (face.length !== 4) throw new Error("Expected four contour vertices per exterior face");
		for (const p of face) checkPoint(p);
		const [prev, start, end, next] = face;
		const i = vertices.findIndex((p) => same(p, start));
		if (i < 0 || !same(vertices[(i + 1) % 3], end) || used & (1 << i) || same(prev, start) || same(end, next))
			throw new Error("Invalid or duplicate directed terrain edge");
		used |= 1 << i;
	}
}

/** Editable fixed terrain. Coordinates are in metres in the owning body's frame. */
export class Terrain {
	readonly body: Body;
	private readonly pieces = new Map<number, Fixture>();
	private readonly positions = new WeakMap<Fixture, number>();

	/** @internal Use World.createTerrain(). */
	constructor(
		private readonly world: World,
		options: TerrainOptions = {},
	) {
		this.body = world.createBody({
			id: options.id,
			x: options.x,
			y: options.y,
			r: options.r,
			type: BODY_TYPES.FIXED_OBJECT,
		});
	}

	getFixture(id: number): Fixture | undefined {
		return this.live ? this.pieces.get(id) : undefined;
	}

	private get live() {
		return this.world.bodiesByInternalId[this.body.internalId] === this.body;
	}

	/** Apply between steps. A missing removal is harmless. Each ID may occur once per batch. */
	applyEdits({ upsert = [], remove = [] }: TerrainEdits) {
		if (!this.live || this.body.type !== BODY_TYPES.FIXED_OBJECT)
			throw new Error("Terrain requires a live fixed body");
		const ids = new Set<number>();
		const claim = (id: number) => {
			if (!Number.isSafeInteger(id) || ids.has(id)) throw new Error("Invalid or duplicate terrain piece ID");
			ids.add(id);
		};
		let count = this.world.world.getFixtureCount();
		for (const id of remove) {
			claim(id);
			if (this.pieces.has(id)) count--;
		}
		for (const piece of upsert) {
			claim(piece.id);
			checkPiece(piece);
			if (!this.pieces.has(piece.id)) count++;
		}
		if (count > MAX_FIXTURES) throw new Error("Terrain edit exceeds fixture capacity");
		for (const id of remove) this.removePiece(id);
		for (const piece of upsert) {
			const old = this.pieces.get(piece.id);
			const internalId = old?.internalId ?? this.world.getNextInternalFixtureId();
			const slot = this.world.world.editTerrainFixture(this.body.internalId, internalId, {
				shape: SHAPES.POLYGON,
				vertices: piece.vertices,
				exteriorFaces: piece.exteriorFaces,
			});
			if (slot < 0) throw new Error("Terrain fixture ownership mismatch");
			if (!old) {
				const fixture = new Fixture(slot, this.body, internalId, undefined);
				this.world.fixturesByInternalId[internalId] = fixture;
				this.pieces.set(piece.id, fixture);
				this.positions.set(fixture, this.body.fixtures.length - 1);
			}
		}
		this.world.refreshViews();
	}

	private removePiece(id: number) {
		const fixture = this.pieces.get(id);
		if (!fixture) return;
		const internalId = fixture.internalId;
		const slot = this.world.world.editTerrainFixture(this.body.internalId, internalId, undefined);
		if (slot < 0) throw new Error("Terrain removal failed");
		const pos = this.positions.get(fixture)!;
		const last = this.body.fixtures.pop()!;
		if (pos < this.body.fixtures.length) {
			this.body.fixtures[pos] = last;
			this.positions.set(last, pos);
		}
		this.pieces.delete(id);
		delete this.world.fixturesByInternalId[internalId];
		if (slot < this.world.world.getFixtureCount()) {
			const moved = this.world.fixtureInts.get(slot, FIXTURE_ID_OFFSET);
			this.world.fixturesByInternalId[moved].updateSubIndex(moved, slot);
		}
	}

	destroy() {
		if (this.live) {
			for (const id of this.pieces.keys()) this.removePiece(id);
			this.world.removeBody(this.body);
		}
		this.pieces.clear();
	}
}
