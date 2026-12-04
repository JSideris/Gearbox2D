// Shared by the Node ST regression and the isolated-browser ST/MT checks.
export function checkTerrain(gearbox) {
	const expect = (truth, message) => {
		if (!truth) throw new Error(message);
	};
	const world = gearbox.createWorld();
	try {
		const terrain = world.createTerrain({ id: 41 });
		const point = (x, y) => ({ x, y });
		const a = point(4, 0),
			b = point(6, 0),
			c = point(6, 10),
			d = point(4, 10);
		const lower = {
			id: 1,
			vertices: [a, b, c],
			exteriorFaces: [
				[d, a, b, c],
				[a, b, c, d],
			],
		};
		const upper = {
			id: 2,
			vertices: [a, c, d],
			exteriorFaces: [
				[b, c, d, a],
				[c, d, a, b],
			],
		};
		const nav = world.createNav({ minX: 0, minY: 0, maxX: 10, maxY: 10 }, { cell: 0.5, rasterize: "centers" });
		nav.track(0xffffffff);
		function route() {
			nav.request(1, point(1, 5), point(9, 5));
			return world.findPaths(Infinity)[0].status === 1;
		}
		terrain.applyEdits({ upsert: [lower, upper] });
		expect(!route(), "wall must close route");
		expect(world.queryBodiesAtPoint(4.3, 5).includes(41), "point missed terrain interior");
		const handle = terrain.getFixture(1);
		// Append an unrelated fixture so removal compacts its native slot.
		const other = world.createBody({ type: 1, shape: gearbox.shapes.CIRCLE, x: 1, y: 1, radius: 0.2 });
		const unrelated = other.fixtures[0],
			oldSlot = unrelated.index;
		terrain.applyEdits({ remove: [1, 2] });
		expect(route(), "carving must open route");
		expect(!world.queryBodiesAtPoint(4.3, 5).includes(41), "point still blocked after carving");
		expect(
			unrelated.index < oldSlot && world.queryRadius(1, 1, 0.05).includes(other),
			"moved fixture lost its proxy",
		);
		terrain.applyEdits({ upsert: [lower, upper] });
		expect(!route(), "refill must close route");
		terrain.applyEdits({ remove: [2] });
		nav.syncStatic();
		const before = Array.from(nav.blocked);
		const kept = terrain.getFixture(1);
		kept.staticFriction = 0.75;
		kept.wantsEvents = true;
		terrain.applyEdits({ upsert: [{ ...upper, id: 1 }] });
		nav.syncStatic();
		expect(
			before.some((v, i) => v !== nav.blocked[i]),
			"same-bounds replacement left stale navigation cells",
		);
		expect(kept.staticFriction === 0.75 && kept.wantsEvents, "geometry edit reset fixture properties");
		expect(terrain.getFixture(1) === kept && kept !== handle, "fixture identity on replace/remove");
		expect(world.queryAABB(4.2, 8, 4.4, 8.2).includes(terrain.body), "solid area query missed replacement");
		const overlap = world.createTerrain();
		overlap.applyEdits({ upsert: [upper] });
		nav.syncStatic();
		const both = Array.from(nav.blocked);
		terrain.destroy();
		nav.syncStatic();
		expect(
			both.every((v, i) => v === nav.blocked[i]),
			"removal erased overlapping obstacle",
		);
		const survivor = overlap.getFixture(2);
		function rejected(batch) {
			let threw = false;
			try {
				overlap.applyEdits(batch);
			} catch {
				threw = true;
			}
			expect(threw && overlap.getFixture(2) === survivor, "rejected edit changed committed terrain");
		}
		rejected({ remove: [2], upsert: [{ ...lower, vertices: [a, b, b] }] });
		rejected({ remove: [2], upsert: [upper] });
		rejected({ upsert: Array.from({ length: 10001 }, (_, i) => ({ ...lower, id: 100 + i })) });
		overlap.destroy();
		nav.syncStatic();
		expect(
			nav.blocked.some((v, i) => v !== both[i]),
			"destroy left stale nav cells",
		);
		expect(route(), "destroy must reopen route");
		// Two rectangles share a join beneath the wheel. Only their top
		// edges can contact it, and the ghosts continue into the neighbor.
		const floor = world.createTerrain();
		const left = point(-4, 0),
			join = point(0, 0),
			right = point(4, 0);
		const bottomLeft = point(-4, 1),
			bottomJoin = point(0, 1),
			bottomRight = point(4, 1);
		floor.applyEdits({
			upsert: [
				{ id: 1, vertices: [left, join, bottomJoin], exteriorFaces: [[bottomLeft, left, join, right]] },
				{ id: 2, vertices: [left, bottomJoin, bottomLeft], exteriorFaces: [] },
				{ id: 3, vertices: [join, right, bottomRight], exteriorFaces: [[left, join, right, bottomRight]] },
				{ id: 4, vertices: [join, bottomRight, bottomJoin], exteriorFaces: [] },
			],
		});
		world.setGravity(0, 9.81);
		const wheel = world.createBody({
			type: 0,
			shape: gearbox.shapes.CIRCLE,
			x: -0.7,
			y: -0.4,
			radius: 0.4,
			vx: 2,
			rs: 5,
			linearDamping: 0,
			angularDamping: 0,
			sFriction: 0,
			kFriction: 0,
			canSleep: false,
		});
		for (let i = 0; i < 42; i++) {
			world.step();
			expect(Math.abs(wheel.vx - 2) < 0.01 && Math.abs(wheel.y + 0.4) < 0.03, "seam disturbed rolling body");
		}
		expect(wheel.x > 0.5, "wheel failed to cross the join");
		world.clear();
		const fresh = world.createTerrain();
		fresh.applyEdits({ upsert: [lower] });
		terrain.destroy();
		expect(fresh.getFixture(1) && world.world.getFixtureCount() === 1, "stale handle removed new body");
	} finally {
		world.destroy();
	}
}
