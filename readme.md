# Gearbox2D - High-Speed 2D Physics Engine

Gearbox2D is a blazing-fast, **web-first** 2D physics engine engineered from the ground up for the modern browser. Built in C++ and compiled to WebAssembly (WASM), it provides a high-performance core with a developer-friendly TypeScript wrapper.

## Why Gearbox2D?

1.  **Web-First Performance**: Zero-copy memory sharing between WASM and JavaScript via shared buffers.
2.  **Authoritative Synchronization**: Designed for real-time multiplayer with stable state injection.
3.  **Integrated AI**: Native grid A* and hierarchical pathfinding with batched, time-sliced requests.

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

Try [Quarry Drop](https://jsideris.github.io/Gearbox2D/showcase.html#quarry-drop) to excavate a hillside and inspect the collision fixtures as it changes. The [editable terrain guide](docs/editable-terrain.md) explains how the standalone example uses the public API.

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

## License

ISC
