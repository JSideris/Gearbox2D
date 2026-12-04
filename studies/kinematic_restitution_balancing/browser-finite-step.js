// Serve with studies/kinematic_restitution_balancing/run-browser.py and two ST release module directories.
const ball = {
    type: 0, shape: 1, mass: 1, radius: 0.4, restitution: 1,
    sFriction: 0, kFriction: 0, linearDamping: 0, angularDamping: 0, canSleep: false
};

function rod(world, id, a, b, length) {
    if (world.createDistanceJoint(id, a, b, 0, 0, 0, 0, length) !== id) {
        throw new Error("Distance joint creation failed");
    }
}

function populate(world, scene) {
    world.setGravity(0, ["pairs", "free", "impacts"].includes(scene) ? 0 : 9.8);
    if (scene === "cradle") {
        for (let i = 0; i < 5; ++i) {
            const x = (i - 2) * 0.804;
            world.createBody(i + 1, {type: 1, shape: 2, width: 0.2, height: 0.2, x, y: -2});
            world.createBody(10 + i, {...ball, x: i ? x : x - 3, y: i ? 2 : Math.sqrt(7) - 2});
            rod(world, 100 + i, i + 1, 10 + i, 4);
        }
    } else if (scene === "pile") {
        world.createBody(1, {type: 1, shape: 2, x: 0, y: 1, width: 30, height: 1});
        for (let i = 0; i < 256; ++i) {
            world.createBody(i + 2, {shape: 2, width: 0.9, height: 0.9, canSleep: false,
                x: (i % 16 - 8) * 0.91, y: -Math.floor(i / 16) * 0.91});
        }
    } else if (scene === "impacts") {
        // Independent rows between two perfectly elastic walls. Both incoming bodies move.
        for (const [id, x] of [[1, -3], [2, 3]]) {
            world.createBody(id, {...ball, type: 1, shape: 2, width: 1, height: 520, x, y: 255});
        }
        for (let i = 0; i < 256; ++i) {
            world.createBody(3 + 2*i, {...ball, x: -1, y: 2*i, vx: 4});
            world.createBody(4 + 2*i, {...ball, x:  1, y: 2*i, vx: -2});
        }
    } else {
        for (let i = 0; i < 256; ++i) {
            const x = (i % 32) * 6, y = Math.floor(i / 32) * 8;
            const a = 2*i + 1, b = a + 1;
            const length = scene === "pins" ? 0 : 1;
            world.createBody(a, {...ball, type: ["pairs", "free"].includes(scene) ? 0 : 1,
                x, y, maskBits: 0});
            world.createBody(b, {...ball, x: x + length, y, vy: 1, maskBits: 0});
            if (scene === "springs") {
                if (world.createSpringJoint(i + 1, a, b, 0, 0, 0, 0, 1, 4, 0.6) !== i + 1) {
                    throw new Error("Spring creation failed");
                }
            } else if (scene !== "free") {
                rod(world, i + 1, a, b, length);
            }
        }
    }
}

// Count changes in horizontal velocity in a separate replay, outside all timed intervals.
// The two walls occupy body indices 0 and 1. The body SoA stride is MAX_BODIES.
function impactActivity(module) {
    const world = new module.World();
    try {
        populate(world, "impacts");
        const data = world.getLiveBodyFloatData();
        const vx = data.subarray(30002, 30002 + 512);
        const initialKE = vx.reduce((sum, v) => sum + 0.5 * v*v, 0);
        if (!(initialKE > 0)) throw new Error("Impact meter could not read body velocities");
        const previous = vx.slice();
        let changes = 0;
        for (let i = 0; i < 376; ++i) {
            world.step();
            for (let j = 0; j < vx.length; ++j) {
                if (i >= 120 && Math.abs(vx[j] - previous[j]) > 0.0001) ++changes;
            }
            previous.set(vx);
        }
        return {changes, endRatio: vx.reduce((sum, v) => sum + 0.5 * v*v, 0) / initialKE};
    } finally {
        world.delete();
    }
}

// Each timing includes one complete step with the same 256 approaching pairs.
// Initial positions overlap by 0.001. Setup and teardown are outside the timer.
function firstImpact(module) {
    let total = 0;
    for (let trial = 0; trial < 16; ++trial) {
        const world = new module.World();
        try {
            world.setGravity(0, 0);
            for (let i = 0; i < 256; ++i) {
                const x = (i % 32) * 6, y = Math.floor(i / 32) * 3;
                world.createBody(2*i + 1, {...ball, x, y, vx: 4});
                world.createBody(2*i + 2, {...ball, x: x + 0.799, y, vx: -2});
            }
            const start = performance.now();
            world.step();
            total += performance.now() - start;
        } finally {
            world.delete();
        }
    }
    return total / 16;
}

// Time one step from identical incoming states, before the two cradle trajectories diverge.
function firstCradleImpact(module) {
    let elapsed = 0;
    const groups = 32, trials = 16;
    let launches = 0;
    for (let trial = 0; trial < trials; ++trial) {
        const world = new module.World();
        try {
            world.setGravity(0, 9.8);
            for (let group = 0; group < groups; ++group) {
                for (let i = 0; i < 5; ++i) {
                    const x = group * 10 + i * 0.804;
                    const pivot = 10 * group + 2 * i + 1;
                    world.createBody(pivot, {type: 1, shape: 2, width: 0.2, height: 0.2, x, y: -2});
                    world.createBody(pivot + 1, {...ball, x: x + (i === 0 ? 0.01 : 0), y: 2,
                        vx: i === 0 ? 4 : 0});
                    rod(world, pivot, pivot, pivot + 1, 4);
                }
            }
            const start = performance.now();
            world.step();
            elapsed += performance.now() - start;
            const floats = world.getLiveBodyFloatData();
            for (let group = 0; group < groups; ++group) {
                if (floats[30000 + 10 * group + 9] > 2) ++launches;
            }
        } finally {
            world.delete();
        }
    }
    if (launches !== groups * trials) throw new Error("Matched cradle control missed a far-end launch");
    return elapsed / trials;
}

async function benchmark() {
    const modules = {};
    for (const build of ["baseline", "candidate"]) {
        const factory = await import("./" + build + "/gearbox-module-st.js");
        modules[build] = await factory.default();
    }
    const rows = [];
    for (const scene of ["cradle", "rods", "pairs", "pins", "springs", "pile", "free", "impacts"]) {
        for (let repeat = 0; repeat < 12; ++repeat) {
            const order = repeat % 2 ? ["candidate", "baseline"] : ["baseline", "candidate"];
            for (const build of order) {
                const world = new modules[build].World();
                try {
                    populate(world, scene);
                    for (let i = 0; i < 120; ++i) world.step();
                    let elapsed = 0;
                    for (let block = 0; block < 16; ++block) {
                        const start = performance.now();
                        for (let i = 0; i < 16; ++i) world.step();
                        elapsed += performance.now() - start;
                    }
                    rows.push({scene, repeat, build, ms: elapsed / 256});
                } finally {
                    world.delete();
                }
            }
        }
    }
    const activity = {};
    for (const build of ["baseline", "candidate"]) {
        activity[build] = impactActivity(modules[build]);
        firstCradleImpact(modules[build]);
        firstImpact(modules[build]); // warm this entry point before collecting samples
    }
    for (let repeat = 0; repeat < 12; ++repeat) {
        const order = repeat % 2 ? ["candidate", "baseline"] : ["baseline", "candidate"];
        for (const build of order) {
            rows.push({scene: "firstCradleImpact", repeat, build, ms: firstCradleImpact(modules[build])});
            rows.push({scene: "firstImpact", repeat, build, ms: firstImpact(modules[build])});
        }
    }
    // Recheck the smallest workload after module warm-up, with a longer timing interval.
    for (let repeat = 0; repeat < 12; ++repeat) {
        const order = repeat % 2 ? ["candidate", "baseline"] : ["baseline", "candidate"];
        for (const build of order) {
            const world = new modules[build].World();
            try {
                populate(world, "cradle");
                for (let i = 0; i < 1200; ++i) world.step();
                const start = performance.now();
                for (let i = 0; i < 4096; ++i) world.step();
                rows.push({scene: "cradleSteady", repeat, build, ms: (performance.now() - start) / 4096});
            } finally {
                world.delete();
            }
        }
    }
    return {rows, activity, userAgent: navigator.userAgent};
}

benchmark().then(result => fetch("/result", {method: "POST", body: JSON.stringify(result)}))
    .catch(error => fetch("/result", {method: "POST", body: JSON.stringify({error: String(error.stack || error)})}));
