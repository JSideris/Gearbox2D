# Gearbox2D - High-Speed 2D Physics Engine

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.24869863.svg)](https://doi.org/10.5281/zenodo.24869863)

Gearbox2D is a blazing-fast, **web-first** 2D physics engine engineered from the ground up for the modern browser. Built in C++ and compiled to WebAssembly (WASM), it provides a high-performance core with a developer-friendly TypeScript wrapper.

Part of [Gearbox Physics](https://gearboxphysics.com/), alongside [Gearbox3D](https://gearboxphysics.com/3d/).

Website: https://gearboxphysics.com/2d/

Software: [ISC License](LICENSE). Name and logo: [trademark policy](TRADEMARKS.md).

## Changes in 1.1.1

- Fixed deep penetration when a box pivots on one end of a contacting face. The solver now limits how far the opposite corner can move into the other box while allowing the gap to close without an early bounce.
- The public API is unchanged. Box contact trajectories can change, so keep the engine version fixed for deterministic replays.

## Changes in 1.1.0

- For ordinary contacts, `onCollisionStart` now reports the total normal impulse for the fixture pair across all velocity substeps in the current step. Previously, an impact that finished early could report zero. Native applications using multiple substeps may see larger values for damage or sound effects.
- The callback signature and the TypeScript default of one substep are unchanged. This fix changes reporting only. See [collision events](docs/events.md) for the limits of the impulse measurement.

## Changes in 1.0.5

- Site and package homepage URLs now point to https://gearboxphysics.com/2d/ under the Gearbox Physics umbrella.

## Changes in 1.0.4

- Mixing automatic and explicit fixture IDs could report a collision between a body and itself. The native and raw WASM creation APIs now preserve live IDs. If a requested ID is already taken, the new fixture receives a free ID. The TypeScript wrapper already manages IDs separately.

## Changes in 1.0.3

- Isolated boxes can now clear a finite edge without receiving a speculative impulse when their swept projections rule out contact. Uncertain motion and competing constraints retain the existing response.
- Scalar and SIMD resting KRB now measure the wake window in public timesteps. With multiple substeps, unrelated contacts could previously change overlap repair by changing SIMD batching.

The public API is unchanged. Pin the engine version for deterministic replays.

## Changes in 1.0.2

- Contacts that become frictionless now discard cached friction impulses. This prevents a sliding body from losing sideways speed while separated from a surface.
- The solver now uses a stable traversal order when an impact wakes connected bodies. Previously, creating an unrelated world could change the result by changing memory allocation order.

The public API is unchanged. Simulations can follow different trajectories after upgrading. Keep the engine version fixed when replaying recorded inputs.

## Why Gearbox2D?

1.  **Web-First Performance**: Zero-copy memory sharing between WASM and JavaScript via shared buffers.
2.  **Authoritative Synchronization**: Designed for real-time multiplayer with stable state injection.
3.  **Integrated AI**: Native grid A* and hierarchical pathfinding with batched, time-sliced requests.

## Refreshing homepage benchmarks

Install dependencies and run `npx playwright install chromium` once (or set `CHROME_BIN` to a Chrome executable).
Build the current release WASM with `npm run build:cpp`, then run `npm run bench:homepage` on an idle reference machine.
Review and commit `site/public/measurements.json`. Vite serves it automatically; rebuild and deploy the site as usual.

The runner uses the live benchmark scenarios in headless Chromium, single-threaded with KRB, at 60 steps per simulated second.
It discards one warm-up per scene and records five runs. Sleep is sampled every six steps and bounce energy every step, including time zero.
For the two single-ball bounce tests, all engines report a discrete free-flight energy estimate.
With downward-positive velocity, add `m g vy dt / 2` to kinetic plus potential energy before dividing by the initial energy.
This cancels the half-step offset for constant-gravity, velocity-first integration. It is not an exact impact model
or a universal correction for other integrators. The live CSV also includes the conventional unadjusted ratio.
The homepage plots signed deviation in parts per million and reports the largest absolute deviation, not cumulative loss.

Timing samples cover consecutive blocks of twelve steps, excluding setup and rendering. Compare timings on the same machine and browser.

## Getting Started

### 1. Installation

#### Via NPM
```bash
npm install gearbox2d
```

#### From Source (for Development)
If you want to build the engine from source, ensure you clone with submodules:
```bash
git clone --recursive https://github.com/JSideris/Gearbox2D.git
```

For more ways to install (including CDN usage), see the [Installation Guide](docs/installation.md).

### 2. Quick Start

```typescript
import gearbox from 'gearbox2d';

async function init() {
    await gearbox.init();
    const world = gearbox.createWorld();
    world.setGravity(0, 9.8);
    
    // ... setup world ...
    
    function loop() {
        world.step(1/60);
        requestAnimationFrame(loop);
    }
    loop();
}
```

Check out [Your First Simulation](docs/first-simulation.md) for a full, copy-pasteable example.

## Documentation

- [Introduction](docs/introduction.md) - Core pillars and architecture.
- [Installation](docs/installation.md) - NPM, CDN, and WebAssembly requirements.
- [Your First Simulation](docs/first-simulation.md) - Build a falling box demo.
- [Spatial Queries](docs/interaction-queries.md) - Picking, raycasts, area searches, and batched queries.
- [Wind and drag](docs/objects-properties.md#aerodynamics) - Set `aerodynamics: true` to generate drag from a body’s exposed outline.
- [Navigation](docs/navigation.md) - Grid setup, obstacles, and path requests.
- [Development Guide](docs/development.md) - How to build from source and contribute.

Try [Quarry Drop](https://gearboxphysics.com/2d/showcase.html#quarry-drop) to excavate a hillside and inspect the collision fixtures as it changes. The [editable terrain guide](docs/editable-terrain.md) explains how the standalone example uses the public API.

## Project Status & Roadmap

The next release will mark the Gearbox2D launch. See the [project roadmap](plan.md) for completed features and future work.

## Contributing

We welcome contributions! If you want to build the engine from source or modify the C++ core, please follow the [Development & Contributing Guide](docs/development.md).

## Research builds (KRB ablation)

For **benchmarking and research only** (not a supported product build), you can compile a native binary with Kinematic Restitution Balancing (KRB) disabled:

```bash
make test GEARBOX_DISABLE_KRB=1
make benchmark GEARBOX_DISABLE_KRB=1
make log-energy
make log-energy GEARBOX_DISABLE_KRB=1
./logEnergy --out studies/kinematic_restitution_balancing/data --seconds 600
./logEnergy-nokrb --out studies/kinematic_restitution_balancing/data --seconds 600
```

`make log-energy` writes `logEnergy` (KRB on) or `logEnergy-nokrb` (flag set). It does not run the gtest suite. In standard builds, each world starts with KRB enabled. For a runtime comparison in the same build, call `world.setHasKrb(false)` on the comparison world. The no-KRB test binary skips KRB energy gtests; full test green is required on the default build only.

## Citing

If you use Gearbox2D, please cite it. See [CITATION.cff](CITATION.cff) for citation metadata. The software DOI is [10.5281/zenodo.24869863](https://doi.org/10.5281/zenodo.24869863); this concept DOI always resolves to the latest archived version.

## License

ISC
