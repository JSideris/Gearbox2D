import"./modulepreload-polyfill-B5Qt9EMX.js";/* empty css                        */import{M as g}from"./markdown-oLTTx95D.js";const f="# Documentation Structure: Gearbox2D\n\n## Getting Started\n- `introduction.md`: Introduction\n- `installation.md`: Setup\n- `core-concepts.md`: Core Concepts\n- `first-simulation.md`: First Simulation\n- `game-loop.md`: The Simulation Loop\n- `development.md`: Engine Development\n- `plan.md`: Project Roadmap\n\n## Core Architecture\n- `architecture-world.md`: Engine & World Lifecycle\n- `architecture-wasm-memory.md`: WASM & Shared Memory\n- `architecture-coordinates.md`: Coordinates & Units\n\n## Bodys\n- `objects-body-types.md`: Body Types\n- `objects-lifecycle.md`: Object Lifecycle\n- `objects-properties.md`: Body Properties\n\n## Shapes & Geometry\n- `shapes.md`: Supported Shapes\n- `editable-terrain.md`: Editable Terrain\n\n## Constraints & Joints\n- `joints-overview.md`: Joints Overview\n- `joints-hinge.md`: Hinge Joints\n- `joints-distance.md`: Distance Joints\n- `joints-spring.md`: Spring Joints\n- `joints-gear.md`: Gear Joints\n\n## Collision System\n- `collision-broad-phase.md`: Broad Phase\n- `collision-narrow-phase.md`: Narrow Phase\n- `collision-filtering.md`: Collision Filtering\n\n## Events\n- `events.md`: Body Events\n\n## Spatial Queries & Interaction\n- `interaction-queries.md`: Spatial Queries\n- `navigation.md`: Navigation (Pathfinding)\n\n## Graphics & Debugging\n- `graphics-debug.md`: Debug Graphics\n\n## Performance & Optimization\n- `performance-tips.md`: Performance Tips\n- `performance-optimizations.md`: Optimizations\n\n## Advanced & Planned Features\n- `planned-fluid-dynamics.md`: Aerodynamics and Buoyancy\n- `planned-ccd.md`: Continuous Collision Detection (Planned)\n\n",h=Object.freeze(Object.defineProperty({__proto__:null,default:f},Symbol.toStringTag,{value:"Module"})),b='# Parallelism Architecture in Gearbox2D\n\nGearbox2D supports both Multithreaded (MT) and Single-threaded (ST) modes using a single C++ codebase. This document outlines the architecture and guidelines for maintaining and extending this functionality.\n\n## Core Principles\n\n1.  **Conditional Compilation**: We use the `GEARBOX_MT` preprocessor macro to distinguish between MT and ST builds.\n2.  **DRY Codebase**: Use abstractions to keep the core physics logic identical across both modes.\n3.  **Thread Safety**: All shared resources must be protected when `GEARBOX_MT` is defined.\n4.  **Data-Parallelism (SIMD)**: Prefer Structure-of-Arrays (SoA) over Array-of-Structures (AoS) for global data processing to enable WASM SIMD optimizations.\n\n## Data-Parallelism (SIMD)\n\nGearbox2D uses **Google Highway** to provide portable SIMD support (WASM SIMD128, AVX2, NEON). This requires a specific data layout and access pattern.\n\n### Structure-of-Arrays (SoA)\n\nUnlike traditional physics engines that store data in `Body` objects (Array-of-Structures), Gearbox2D stores performance-critical data in flat, contiguous vectors within the `World` class:\n*   `liveBodyFloatData` / `liveBodyIntData`\n*   `liveFixtureFloatData` / `liveFixtureIntData`\n\nThis layout allows the CPU to load multiple values into a single SIMD register (128-bit, holding 4 floats or 4 integers) and process them in parallel.\n\n### Indexing and Macros\n\nTo access data in the SoA layout, you must use the indexing macros defined in `cpp/include/constants.h`:\n*   `GET_BODY_FDATA_INDEX(index, offset)`\n*   `GET_BODY_IDATA_INDEX(index, offset)`\n*   `GET_FIXTURE_FDATA_INDEX(index, offset)`\n*   `GET_FIXTURE_IDATA_INDEX(index, offset)`\n\nThe formula used is `(offset * MAX_CAPACITY + index)`. This ensures that data for the same attribute (e.g., `X` position) is stored contiguously for all bodies, enabling efficient SIMD loads.\n\n### Fixed Capacity\n\nBecause the SoA indexing depends on a fixed stride, the engine uses pre-defined capacities:\n*   `MAX_BODIES`: 10,000\n*   `MAX_FIXTURES`: 10,000\n\nThese must match exactly between C++ (`constants.h`) and TypeScript (`constants.ts`).\n\n### Centralized SIMD Helpers (`simd-math.h`)\n\nAll SIMD operations should use the macros defined in `cpp/include/simd-math.h`. This header provides a portable abstraction layer built on **Google Highway**:\n1.  **Highway Macros**: Wrappers like `v128_add_f32`, `v128_load_f32`, and `v128_select` that map to `hn::` operations.\n2.  **Multi-Platform Support**: Automatically targets WASM SIMD, AVX2, NEON, or SSE depending on the compilation target.\n3.  **Automatic Fallbacks**: Highway provides its own optimized scalar fallbacks when SIMD is unavailable.\n\n### SIMD Implementation Pattern\n\nWhen implementing a vectorized loop, always follow the "4-way processing + tail handling" pattern:\n\n```cpp\nint vectorizedCount = (count / 4) * 4;\n\nfor (int i = 0; i < vectorizedCount; i += 4) {\n    // 1. Load 4 values at once\n    V128 vx = v128_load_f32(&liveBodyFloatData[GET_BODY_FDATA_INDEX(i, BODY_FDATA_VX)]);\n    \n    // 2. Perform SIMD math\n    V128 res = v128_add_f32(vx, some_other_v128);\n    \n    // 3. Store results back\n    v128_store_f32(&liveBodyFloatData[GET_BODY_FDATA_INDEX(i, BODY_FDATA_X)], res);\n}\n\n// 4. Handle remaining elements (tail) sequentially\nfor (int i = vectorizedCount; i < count; ++i) {\n    // Scalar logic...\n}\n```\n\n### SIMD Math Library Guidelines\n\nTo maintain consistency and performance, all agents must use the centralized math macros in `cpp/include/simd-math.h` instead of manual intrinsic calls for common operations.\n\n#### 1. The 4-Way SoA Pattern\nThe math library is designed for Structure-of-Arrays (SoA) layouts. This means geometric operations expect vectors to be split across registers:\n-   **Register A (X)**: Contains the X components of 4 vectors.\n-   **Register A (Y)**: Contains the Y components of 4 vectors.\n\n```cpp\n// Example: Dot product of 4 pairs of vectors\nV128 ax = v128_load_f32(&x_array[i]);\nV128 ay = v128_load_f32(&y_array[i]);\nV128 bx = v128_load_f32(&other_x[i]);\nV128 by = v128_load_f32(&other_y[i]);\n\nV128 results = v128_dot_f32(ax, ay, bx, by); // Result contains 4 dot products\n```\n\n#### 2. Available High-Level Macros\n| Macro | Description | Logic |\n| :--- | :--- | :--- |\n| `v128_dot_f32(ax, ay, bx, by)` | 4-way Dot Product | `ax*bx + ay*by` |\n| `v128_cross_f32(ax, ay, bx, by)` | 4-way 2D Cross Product | `ax*by - ay*bx` |\n| `v128_mag_sq_f32(vx, vy)` | 4-way Magnitude Squared | `vx*vx + vy*vy` |\n| `v128_mag_f32(vx, vy)` | 4-way Magnitude | `sqrt(vx*vx + vy*vy)` |\n| `v128_rotate_x_f32(vx, vy, cosA, sinA)` | 4-way Rotation (X component) | `vx*cosA - vy*sinA` |\n| `v128_rotate_y_f32(vx, vy, cosA, sinA)` | 4-way Rotation (Y component) | `vx*sinA + vy*cosA` |\n\n#### 3. Usage Strategies\n-   **Global Passes**: Use for operations that touch every body (e.g., integration, gravity).\n-   **1-vs-4 Batching**: When testing one object against many (e.g., broad-phase or narrow-phase), splat the single object\'s properties to a register and load 4 neighbors into other registers.\n-   **Constraint Solvers**: Group constraints into batches of 4 that share no common bodies to avoid race conditions.\n\n#### 4. Implementation Rules\n1.  **Prefer Highway Ops**: When adding new functionality, use `hwy::HWY_NAMESPACE` (`hn::`) operations directly in `simd-math.h`.\n2.  **Avoid SIMD Branching**: Use comparison macros (e.g., `v128_gt_f32`) and `v128_select` to handle logic instead of `if` statements inside vectorized loops.\n3.  **Use Sqrt sparingly**: Sqrt is expensive even in SIMD. Prefer `v128_mag_sq_f32` for threshold checks.\n4.  **Alignment**: Ensure data arrays are aligned to 16-byte boundaries for optimal SIMD performance.\n\n---\n\n## C++ Implementation Details (Multithreading)\n\n### The `GEARBOX_MT` Macro\n\nWhen building for MT (WASM or Native), `-DGEARBOX_MT` is defined. This enables:\n*   Inclusion of `<mutex>` and `<future>`.\n*   Threading primitives like `std::mutex` and `std::async`.\n*   Atomic-safe data structures.\n\n### Island Solving\n\nThe primary point of parallelism is the Island Solver.\n*   **MT Mode**: Islands are collected and enqueued to a persistent `ThreadPool`. We use `threadPool->wait()` to synchronize before moving to the next physics phase.\n*   **ST Mode**: Islands are processed sequentially in the same loop.\n\n> **WARNING**: `std::async(std::launch::async, ...)` is **FORBIDDEN**. It causes Emscripten to dynamically spawn new Web Workers, leading to excessive HTTP requests and browser crashes.\n\n```cpp\n#ifdef GEARBOX_MT\n    for (auto& isl : islands) {\n        threadPool->enqueue([this, &isl, dt, substepIndex]() {\n            this->_solveIsland(isl, dt, substepIndex);\n        });\n    }\n    threadPool->wait();\n#else\n    for (auto& isl : islands) {\n        _solveIsland(isl, dt, substepIndex);\n    }\n#endif\n```\n\n### Job System (ThreadPool)\n\nGearbox2D uses a persistent `ThreadPool` (defined in `cpp/include/thread-pool.h`) to manage a fixed set of worker threads.\n\n- **Initialization**: The pool is initialized once in the `World` constructor with a size matching `PTHREAD_POOL_SIZE` (default 4).\n- **Enqueueing**: Use `threadPool->enqueue(callback)` to submit work.\n- **Synchronization**: Always call `threadPool->wait()` to block the main thread until all enqueued tasks are finished. This is essential for maintaining physics consistency between substeps.\n- **Task Granularity**: Avoid enqueuing thousands of tiny tasks. If processing many small objects, batch them (e.g., 100 objects per task) to minimize queue overhead.\n\n### Common Pitfalls & Deadlocks\n\n1.  **Dynamic Spawning**: Do not use `std::thread` or `std::async`. These bypass our pool and cause the browser to freeze while it attempts to spin up new Web Workers on-the-fly.\n2.  **The "Main Thread" Rule**: Worker threads **MUST NOT** call functions that proxy back to JavaScript (e.g., `emscripten::val` methods or `console.log`) while the Main Thread is blocked on `threadPool->wait()`. This will cause an immediate deadlock because the Main Thread is unavailable to process the incoming proxy request from the worker.\n3.  **Shared State**: Always initialize shared data structures on the Main Thread before enqueuing parallel work.\n\n### Shared Resource Protection\n\nCurrently, `eventData` is the main shared resource modified during the parallel solve phase (via `wakeUp()` or `sleep()`). It is protected by `eventMutex` when `GEARBOX_MT` is defined.\n\n```cpp\nvoid World::addEvent(...) {\n#ifdef GEARBOX_MT\n    std::lock_guard<std::mutex> lock(eventMutex);\n#endif\n    eventData.push_back(...);\n}\n```\n\n## Guidelines for Future Parallelization (LLM Prompt)\n\nIf you are an AI assistant tasked with parallelizing a new part of the codebase (e.g., Narrow-Phase Detection or Global Integrators), follow these rules:\n\n1.  **Always wrap threading logic**: Use `#ifdef GEARBOX_MT` for any header includes or member variables related to threading.\n2.  **Use the ThreadPool**: Never spawn threads manually. Use `world->threadPool->enqueue` and `world->threadPool->wait()`.\n3.  **Maintain ST parity**: Ensure that the code still builds and runs correctly in Single-threaded mode. The ST path should be a direct, sequential equivalent of the MT path.\n4.  **Use `std::uint8_t` for flags**: Avoid `std::vector<bool>` for shared flags, as bit-packing is not thread-safe. Use `std::vector<uint8_t>` instead.\n5.  **Pre-initialize shared state**: If multiple threads need to read from a shared structure, initialize it fully on the main thread before starting parallel tasks.\n6.  **Minimize lock contention**: Keep critical sections (protected by mutexes) as small as possible to avoid bottlenecking the parallel execution.\n7.  **No JS proxying**: Ensure parallel code is pure C++ and does not call back into JS via `emscripten::val` to avoid deadlocks.\n8.  **Maintain SoA Parity**: When adding new physical properties, add them to the SoA layout in `constants.h` and `constants.ts`.\n9.  **Prefer SIMD for Global Passes**: Use SIMD for operations that affect all bodies (gravity, damping, integration). Use ThreadPool for operations that are naturally partitioned (islands).\n10. **Build Flags**: Ensure `-msimd128` is present in the `Makefile` for WASM builds.\n11. **No JS proxying in SIMD**: Just like with worker threads, ensure SIMD loops are pure C++ and do not call back into JS to avoid performance degradation.\n\n## Build System\n\nThe `Makefile` is configured to produce two sets of WASM artifacts:\n*   `gearbox-module-mt.js/wasm`: Compiled with `-pthread` and `-DGEARBOX_MT`.\n*   `gearbox-module-st.js/wasm`: Compiled without threading flags.\n\nTypeScript initialization logic (`engine.ts`) automatically detects the environment and loads the appropriate version.\n',v=Object.freeze(Object.defineProperty({__proto__:null,default:b},Symbol.toStringTag,{value:"Module"})),w=`# Coordinate System and Units

Gearbox2D uses a 2D Cartesian coordinate system and is fundamentally **unitless**. This means the engine does not care if a unit represents a meter, a kilometer, or a pixel. However, due to floating-point precision and fixed internal constants, there are significant practical considerations for stability and performance.

## The Coordinate System

- **X-Axis**: Increases to the right.
- **Y-Axis**: Increases upwards.
- **Rotation**: Measured in **radians**. Positive rotation is **counter-clockwise**.
- **Origin**: (0, 0) is the default reference point for the world.

## Recommended Units (MKS)

For the best numerical stability, it is strongly recommended to use the **MKS (Meters-Kilogram-Seconds)** system:
- **Length**: Meters (m)
- **Mass**: Kilograms (kg)
- **Time**: Seconds (s)

### Why MKS?
The engine is tuned for objects roughly between **0.1 and 10.0 units** in size. If you use pixels as units (where a typical character might be 64 or 128 units tall), the physics solver may struggle with:
1.  **Penetration Slop**: The engine allows a small overlap (\`PENETRATION_SLOP = 0.008\`) to prevent jitter. If your objects are very small (e.g., 0.01 units), this slop becomes a significant percentage of their size.
2.  **Stability**: Large coordinates and velocities can lead to floating-point precision loss.

## Best Practices for Scaling

### 1. Object Sizes
- **Dynamic Bodies**: Keep between 0.1 and 10 units. A human-sized character should be ~1.8 units tall.
- **Static Bodies**: Can be much larger (e.g., a 500-unit ground plane), but avoid extreme aspect ratios or scales compared to dynamic objects.

### 2. Mass and Density
- Aim for a **Density** around 1.0. 
- Avoid extremely light objects (mass < 0.01) or extremely heavy objects (mass > 1000) interacting with each other, as this creates a high mass ratio that can make the solver converge slowly or become unstable.

### 3. Simulation Speed
- The \`World::step(dt)\` function expects \`dt\` in seconds (e.g., \`1.0 / 60.0\`). 
- Avoid using very large or very small time steps.

## Large worlds

Create a separate physics world for each active area of interest, with its origin near the bodies simulated there. Keep each area's origin in game coordinates. With shared axes and units, subtract the area origin from a game position before creating a body or issuing a query. Add the origin back when reading a body position for rendering or gameplay.

For example, a room centered at game position (1,000,000, 40) can place a crate at local position (3, 2). Its game position is (1,000,003, 42). Choose local units so typical interacting bodies remain in the 0.1–10 unit range.

Contacts, joints, and spatial queries operate within one world. Keep bodies that need to interact in the same world. When an object moves between areas, the game can recreate it between steps using the destination's local position. With fixed origins and shared axes and units, preserve its orientation and linear and angular velocities.

## Summary Table

| Property | Recommended Unit | Convention |
| :--- | :--- | :--- |
| Position | Meters | X right, Y up |
| Angle | Radians | Counter-clockwise |
| Mass | Kilograms | Positive non-zero |
| Velocity | Meters / Second | |
| Angular Velocity | Radians / Second | |
| Force | Newtons (kg·m/s²) | |
| Gravity | Meters / Second² | (0, -9.8) for Earth-like |

> [!TIP]
> Use a conversion factor (e.g., \`pixels_per_meter = 30\`) when translating between physics units and your rendering engine. Only convert to pixels in your draw call; keep the internal logic in physics units.
`,x=Object.freeze(Object.defineProperty({__proto__:null,default:w},Symbol.toStringTag,{value:"Module"})),A=`# WASM & Shared Memory

Gearbox2D achieve its industry-leading performance by leveraging a hybrid memory architecture. The core physics calculations happen in highly optimized C++ compiled to WebAssembly (WASM), while the high-level API is provided in TypeScript.

## The WASM Heap

Unlike standard JavaScript objects, which are managed by a garbage collector, Gearbox2D objects live in a dedicated block of memory called the **WASM Heap**.

### Manual Allocation
When you call \`world.createBody()\` or \`world.createJoint()\`, the engine allocates space on the C++ heap. This memory **persists** even if you lose all JavaScript references to the object. 

### Manual Disposal
Because WASM cannot see JS references and JS cannot automatically free WASM memory, you must manage the lifecycle of your physics world:
*   Use \`world.clear()\` to empty a world.
*   Use \`world.destroy()\` to delete the world and its heap allocation.

## Zero-Copy State Access

The "WASM Bottleneck" in most web engines is the cost of copying data (like positions and rotations) between the WASM memory and JS objects every frame. Gearbox2D solves this with **Shared Data Buffers** and zero-copy abstractions.

### How it works:
1.  The C++ core maintains data in a **Structure-of-Arrays (SoA)** layout. Instead of an array of objects, each property (like \`x\`, \`y\`, or \`vx\`) has its own contiguous array within a large shared buffer.
2.  The TypeScript \`World\` object creates \`TypedArray\` views (like \`liveBodyFloatData\`) directly over these memory addresses.
3.  This layout is designed for **WASM SIMD** (Single Instruction, Multiple Data), allowing the engine to process 4 objects simultaneously in a single CPU instruction.
4.  When the C++ engine updates a position, it is **instantly available** to TypeScript with zero copying.

### Property Accessors
To provide a clean API while maintaining performance, Gearbox2D uses internal **RowViews**. Each \`Body\` and \`Fixture\` instance is a lightweight wrapper that points to its specific index in the shared SoA buffers.

\`\`\`typescript
// Under the hood, body.x is a property getter using a RowView.
// It calculates the memory offset as (property_offset * MAX_BODIES + body_index).
const x = body.x; 
\`\`\`

## Memory Access Abstractions

To prevent bugs from manual offset calculations, Gearbox2D provides two primary abstractions for shared memory access:

### 1. BufferView
A \`BufferView\` manages a full typed array with a **fixed stride**. In the SoA architecture, the stride is always \`MAX_BODIES\` (10,000) for body data and \`MAX_FIXTURES\` (10,000) for fixture data.

\`\`\`typescript
// Accessing the 'x' position of the 5th body manually:
const x = world.bodyFloats.get(5, BODY_X_OFFSET);
\`\`\`

### 2. RowView
A \`RowView\` is bound to a specific object and its index. It provides a localized view of the object's properties across the SoA arrays.

\`\`\`typescript
// RowViews support get, set, and add operations
this.floats.add(BODY_NFX_OFFSET, forceX);
\`\`\`

## Fixed Capacity & Engine Limits

To maximize SIMD performance and minimize heap fragmentation, Gearbox2D uses a **fixed-capacity** memory model.

*   **MAX_BODIES**: 10,000 per world.
*   **MAX_FIXTURES**: 10,000 per world.

These limits are pre-allocated upon world creation. If your simulation requires more objects, you may need to distribute them across multiple \`World\` instances.

## Direct Buffer Access

For advanced users or performance-critical tasks, you can access both the new views and the underlying raw buffers via the \`World\` instance:

### Structured Views (Recommended)
*   \`world.bodyFloats\`: \`BufferView<Float32Array>\` for body state.
*   \`world.bodyInts\`: \`BufferView<Int32Array>\` for flags and IDs.
*   \`world.fixtureFloats\`: \`BufferView<Float32Array>\` for shape data.
*   \`world.fixtureInts\`: \`BufferView<Int32Array>\` for shape properties.

### Raw Data Buffers
*   \`world.liveBodyFloatData\`
*   \`world.liveBodyIntData\`
*   \`world.liveFixtureFloatData\`
*   \`world.liveFixtureIntData\`

### Performance Tip: GPU Uploads
If you are building a custom high-performance renderer (e.g., using WebGL or WebGPU), read \`world.liveBodyFloatData\` again on each upload. The single-threaded WASM heap starts near 16 MiB and grows, up to 256 MiB, when more worlds or objects are allocated. Growth replaces the heap \`ArrayBuffer\`. A \`Float32Array\` kept from an earlier read is then detached. Property access such as \`body.x\` refreshes the engine's views on the next read; a buffer you captured yourself does not.

## Memory Safety Best Practices

1.  **Don't "New" in Loops**: Avoid creating worlds inside frequent events or animation frames.
2.  **Recycle IDs**: Use a consistent ID mapping strategy to avoid confusion when bodies are removed and added.
3.  **Re-read after heap growth**: The single-threaded heap grows up to 256 MiB. Views refresh the next time they are read. Read \`world.liveBodyFloatData\` again after any allocation before uploading it. Frequent resizing can cause small performance hitches.
`,S=Object.freeze(Object.defineProperty({__proto__:null,default:A},Symbol.toStringTag,{value:"Module"})),T=`# World Object

The \`World\` object is the central container for all physical entities in Gearbox2D. It manages the lifecycle of bodys and joints, orchestrates the simulation steps, and handles global physics settings like gravity and collision resolution.

## Introduction

In Gearbox2D, the \`World\` acts as the coordinator for the entire physics simulation. It maintains internal data structures (like the BVH for spatial partitioning) and provides the interface for creating, querying, and manipulating the physical environment.

Key responsibilities include:
- **Entity Management**: Creating and removing bodys and joints.
- **Simulation Control**: Stepping the physics forward in time.
- **Global Settings**: Configuring gravity and toggleable physics features (restitution, friction, etc.).
- **Spatial Queries**: Performing point queries and broad-phase checks.

## Engine & World Lifecycle

Understanding the lifecycle of Gearbox2D is critical for managing memory effectively and ensuring high performance, especially in long-running applications or those with multiple scenes.

### 1. Engine Initialization

Before any physics can happen, the WebAssembly module must be loaded and initialized. This should only be done **once** per page load.

\`\`\`typescript
import gearbox from 'gearbox2d';

async function start() {
    // One-time initialization
    await gearbox.init();
    
    // Now you can create worlds
    const world = gearbox.createWorld();
}
\`\`\`

### 2. World Creation

\`gearbox.createWorld()\` allocates a new physics world in the WebAssembly heap. For large maps, create a world for each active area of interest and keep its origin near the action. Each world consumes WASM memory and steps independently. [Coordinate system and units](#architecture-coordinates)

### 3. Stepping the Simulation

The simulation progresses in discrete time intervals called "steps". Typically, you call \`world.step()\` within your application's main loop (e.g., inside \`requestAnimationFrame\`).

\`\`\`typescript
function update() {
    // Advance the simulation by one time step
    world.step();
    
    // Request the next frame
    requestAnimationFrame(update);
}
\`\`\`

By default, the engine uses a fixed time step (60Hz). For maximum stability, it is recommended to use a fixed time step. You can adjust this using \`setTimeStep(dt)\`. See [The Simulation Loop](game-loop.md) for advanced implementation details.

### 4. Resetting vs. Destroying

When moving between levels or scenes, you have two options for managing world memory:

#### Option A: World Recycling (Recommended)
If you are simply restarting a level or moving to a new scene with similar requirements, use \`world.clear()\`.

*   **Action**: \`world.clear()\`
*   **Result**: Removes all bodies, fixtures, and joints from the simulation.
*   **Behavior**: Instead of freeing memory, it **zero-fills the existing pre-allocated data buffers**, keeping the \`World\` object and its memory pool ready for immediate reuse.
*   **Best for**: Fast scene transitions and preventing heap fragmentation.

#### Option B: Explicit Destruction
If you are moving to a part of your application that no longer requires physics, or if you need to create a completely different world configuration, use \`world.destroy()\`.

*   **Action**: \`world.destroy()\`
*   **Result**: Calls the C++ destructor and **immediately frees the underlying WASM memory**.
*   **Best for**: Freeing resources when physics is no longer needed.

## Simulation Mechanics

The \`world.step()\` method executes several distinct phases to resolve physics for the current frame:

1.  **Kinematics (Integration)**: Updates positions and velocities based on current forces, gravity, and damping.
2.  **Broad Phase (BVH)**: Uses a Bounding Volume Hierarchy to quickly identify pairs of objects whose AABBs overlap.
3.  **Narrow Phase**: Performs precise collision detection for the pairs identified in the broad phase to find contact points and penetration depths.
4.  **Contact Management**: Tracks collisions over time, triggering \`onCollisionStart\` and \`onCollisionEnd\` events.
5.  **Constraint Solving**: Resolves impulses for collisions and joints using an iterative solver.

### Time Steps

Stability in physics simulations depends heavily on the consistency of the time step. Gearbox2D is optimized for a fixed time step.

\`\`\`typescript
// Set the simulation to 120Hz for higher precision
world.setTimeStep(1 / 120);
\`\`\`

## Physics Configuration

The \`World\` provides global toggles and settings that affect all objects within it.

### Gravity

Gravity is a global force applied to all dynamic objects.

\`\`\`typescript
// Set gravity (x, y)
world.setGravity(0, 9.81);
\`\`\`

### Feature Toggles

You can enable or disable specific parts of the physics solver to optimize performance or achieve specific behaviors:

- **Penetration Resolution**: \`setHasPenetrationResolution(bool)\` - Toggles whether objects should push each other out when overlapping.
- **Restitution**: \`setHasRestitution(bool)\` - Toggles bounciness calculation.
- **Friction**: \`setHasFriction(bool)\` - Toggles friction calculation.

\`\`\`typescript
world.setHasRestitution(true);
world.setHasFriction(true);
world.setHasPenetrationResolution(true);
\`\`\`

## ID Management

In Gearbox2D, every body, fixture, and joint can be assigned a unique **ID** at creation time. These IDs are primarily for your own tracking and convenience.

### IDs are Optional
Providing an ID is completely optional. The physics engine operates perfectly fine without user-provided IDs, as it manages its own internal identifiers for simulation purposes.

You should provide an ID if:
- You need to look up an object later using methods like \`world.getBodyById(id)\` or \`world.getJointById(id)\`.
- You want to identify specific objects in global event handlers (like \`onCollisionStart\`).
- You need to remove specific objects by ID via \`world.removeObject(id)\` or \`world.removeJoint(id)\`.

If you do not provide an ID:
- Registry lookup methods will return \`undefined\`.
- Event handlers will receive \`undefined\` for the ID parameters of that object.
- You must maintain your own direct reference to the object returned by the creation method if you need to manipulate or remove it later.

## Object and Joint Management

The \`World\` provides a registry for managing entities. This allows for efficient lookups across the JavaScript and WebAssembly boundary.

### Bodys

Objects are created with an optional unique ID and a specification object. You can attach fixtures (shapes) atomically during creation or add them later.

\`\`\`typescript
// Atomic creation with multiple fixtures
const obj = world.createBody({ 
    id: 101, // Optional user-provided ID
    type: gearbox.bodyTypes.DYNAMIC_OBJECT,
    x: 0,
    y: 0,
    fixtures: [
        { shape: gearbox.shapes.CIRCLE, radius: 1, localX: -1 },
        { shape: gearbox.shapes.CIRCLE, radius: 1, localX: 1 }
    ]
});

// Adding a fixture at runtime
obj.createFixture({
    id: 201, // Optional
    shape: gearbox.shapes.BOX,
    width: 2,
    height: 1
});

// Remove an object by ID (only if an ID was provided)
world.removeObject(101);
\`\`\`

### Joints

Joints are created through factory methods on the \`World\` instance. They connect two \`Body\` instances. All joint creation methods take an optional \`id\` within the \`options\` object.

- **Hinge Joint**: \`createHingeJoint(bodyA, bodyB, options)\`
- **Distance Joint**: \`createDistanceJoint(bodyA, bodyB, options)\`
- **Spring Joint**: \`createSpringJoint(bodyA, bodyB, options)\`
- **Gear Joint**: \`createGearJoint(joint1, joint2, options)\`

\`\`\`typescript
const hinge = world.createHingeJoint(boxA, boxB, {
    id: 301, // Optional
    worldAnchor: { x: 5, y: 5 }
});

// Remove a joint by ID
world.removeJoint(301);
\`\`\`

## Interaction and Queries

### Spatial Queries

You can query the world to find objects at specific coordinates. There are two levels of granularity:

#### 1. Body Queries (High-Level)
Use \`queryBodiesAtPoint\` to find which physical bodies exist at a given point. This automatically filters out duplicates if multiple shapes on the same body are hit.

\`\`\`typescript
// Find all unique bodies at (x, y) matching a collision mask
const bodyHits = world.queryBodiesAtPoint(5.5, 10.2, 0xFFFF);
bodyHits.forEach(id => {
    // Note: getBodyById returns undefined if the body has no ID
    const body = world.getBodyById(id);
    if (body) {
        console.log(\`Hit body: \${id}\`);
    }
});
\`\`\`

#### 2. Fixture Queries (Fine-Grained)
Use \`queryFixturesAtPoint\` to find exactly which shapes were hit. This is useful for detecting hits on specific parts of a complex object.

\`\`\`typescript
// Find all specific fixtures at (x, y)
const fixtureHits = world.queryFixturesAtPoint(5.5, 10.2, 0xFFFF);
fixtureHits.forEach(fixtureId => {
    const fixture = world.fixturesById[fixtureId];
    console.log(\`Hit fixture: \${fixtureId} on body \${fixture.body.id}\`);
});
\`\`\`

### Collision Events

The \`World\` provides hooks for responding to collision events.

\`\`\`typescript
world.onCollisionStart = (idA, idB, fIdA, fIdB, impulse) => {
    console.log(\`Collision started between \${idA} and \${idB}\`);
};

world.onCollisionEnd = (idA, idB, fIdA, fIdB) => {
    console.log(\`Collision ended between \${idA} and \${idB}\`);
};
\`\`\`

## Performance: Live Data Buffers

A key architectural feature of Gearbox2D is the use of shared memory buffers for performance.

When a \`World\` is created, it exposes four primary \`TypedArrays\` that map directly to the underlying C++ data structures in WASM memory:

*   \`world.liveBodyFloatData\`: Position, velocity, and damping.
*   \`world.liveBodyIntData\`: IDs, types, and flags.
*   \`world.liveFixtureFloatData\`: Shape dimensions and physical properties.
*   \`world.liveFixtureIntData\`: Shape IDs and hierarchy mapping.

Instead of calling expensive getter/setter functions for every object's position every frame, the engine updates these buffers directly in a **Structure-of-Arrays (SoA)** layout. The TypeScript \`Body\` wrappers use these buffers to provide high-performance access to object state.

\`\`\`typescript
// Accessing live data directly (via Body)
const x = obj.x; // Reads from liveBodyFloatData at (BODY_X_OFFSET * MAX_BODIES + obj.index)
obj.x = 10;      // Writes to liveBodyFloatData
\`\`\`

## Multiple World Support

Gearbox2D fully supports multiple independent \`World\` instances running simultaneously. 

Each world has its own:
- Object and Joint registries.
- BVH spatial index.
- Physics settings (gravity, time step, etc.).
- Event listeners.

This is useful for scenarios like:
- **Simulating sub-scenes**: Running a separate UI or inventory physics simulation alongside the main game world.
- **Parallel simulations**: Running multiple "what-if" simulations for AI pathfinding or prediction.
- **Multi-room environments**: Managing different rooms or levels that don't interact with each other physically.

\`\`\`typescript
const gameWorld = gearbox.createWorld();
const uiWorld = gearbox.createWorld();

// These worlds are completely isolated
gameWorld.setGravity(0, 9.81);
uiWorld.setGravity(0, 0);gameWorld.step();
uiWorld.step();
\`\`\`

## Memory Safety and Cleanup

Gearbox2D is backed by C++, which does not have automatic garbage collection for WASM heap allocations.

*   **Never leave worlds dangling**: If you call \`createWorld()\` repeatedly without calling \`destroy()\`, your application will eventually crash with an **Out of Memory (OOM)** error.
*   **Reference Cleanup**: When you call \`world.destroy()\`, ensure you also nullify any JavaScript references to that world to allow the JS garbage collector to clean up the wrapper object.
`,_=Object.freeze(Object.defineProperty({__proto__:null,default:T},Symbol.toStringTag,{value:"Module"})),I=`# Broad Phase

Gearbox2D uses a Dynamic Bounding Volume Hierarchy (BVH) for its broad phase collision detection. To maximize performance, the BVH employs several "logical biasing" techniques during object insertion. These heuristics encourage objects with similar physical properties to cluster together, allowing the engine to prune entire subtrees of potential collisions early in the detection process.

## Biasing Optimizations

The insertion cost is calculated using a Surface Area Heuristic (SAH) combined with several experimental weights.

### 1. Spatial Fit (SAH)
The fundamental heuristic. Objects prefer to be inserted into branches where they cause the smallest increase in total surface area.

### 2. Sleep Biasing
Sleeping objects are biased to group with other sleeping objects. 
*   **Why?** The engine can skip self-collision checks for subtrees containing only sleeping objects ($O(1)$ pruning).

### 3. Mask & Category Biasing
Objects with similar collision filters (user-defined categories and masks) prefer to cluster.
*   **Why?** If a dynamic object is spatially near a static object but their masks don't allow interaction, logical biasing keeps them in separate branches to avoid unnecessary AABB tests.

### 4. Static Island Biasing
Static level geometry is strongly encouraged to form "pure" static branches.
*   **Why?** Static-vs-Static checks are common and entirely unnecessary. Pure static branches can be skipped globally during broadphase.

### 5. Body Biasing
Multiple fixtures belonging to the same physical \`Body\` are biased to stay together.
*   **Why?** Fixtures on the same body almost never collide with each other. Grouping them allows for massive early pruning.

### 6. Sensor Biasing
Triggers and sensors are grouped separately from rigid physical bodies.
*   **Why?** Sensors often have unique collision rules (e.g., they might ignore environment tiles but look for players).

### 7. Velocity Biasing
Objects moving in similar directions or at similar speeds are encouraged to cluster.
*   **Why?** This improves the efficiency of "Fat AABBs" and can be a precursor to advanced continuous collision detection (CCD) optimizations.

## Experimental Tuning

All bias weights are internally adjustable, allowing for fine-grained performance tuning based on the specific needs of a simulation (e.g., high body counts vs. high particle counts).
`,k=Object.freeze(Object.defineProperty({__proto__:null,default:I},Symbol.toStringTag,{value:"Module"})),j=`# Collision Filtering
TODO

`,B=Object.freeze(Object.defineProperty({__proto__:null,default:j},Symbol.toStringTag,{value:"Module"})),D=`# Narrow Phase
TODO

`,P=Object.freeze(Object.defineProperty({__proto__:null,default:D},Symbol.toStringTag,{value:"Module"})),C=`# Core Concepts

Understanding these three fundamental concepts will help you build stable and predictable simulations in Gearbox2D.

## 1. The World
The \`World\` is the heart of your simulation. It is the container for all bodys, joints, and global settings like gravity.

\`\`\`javascript
const world = gearbox.createWorld();
world.setGravity(0, 9.8); // Set gravity to 9.8 m/s² downwards
\`\`\`

Think of the World as the "universe" of your physics scene. It handles:
- **Collision Detection**: Finding which objects are touching.
- **Constraint Solving**: Making sure joints (like hinges) stay connected.
- **Integration**: Calculating new positions based on velocities and forces.

## 2. Steps and Ticks
Physics engines don't simulate time continuously. Instead, they move forward in small, discrete "ticks" or "steps."

\`\`\`javascript
// Progress the simulation by 1/60th of a second
world.step(1/60);
\`\`\`

### The Importance of a Fixed Timestep
For the most stable results, you should ideally step the world at a **fixed frequency** (like 60Hz). While Gearbox2D can handle variable time steps (e.g., using your game loop's \`dt\`), huge spikes in time can cause objects to tunnel through walls or joints to explode.

**Pro-tip:** If your game's frame rate drops, it's better to run multiple small physics steps than one giant one.

## 3. Forces vs. Impulses
There are two primary ways to move objects manually beyond gravity and collisions.

### Forces
A **Force** is applied over a period of time. Think of it like a rocket engine firing or wind blowing.
- **Method**: \`object.applyForce(x, y)\`
- **Behavior**: It is added to the object's acceleration. You must call it every frame you want the force to persist.
- **Unit**: Newtons ($kg \\cdot m/s^2$).

### Impulses
An **Impulse** is an instantaneous change in momentum. Think of it like a hammer blow, a jump, or an explosion.
- **Method**: \`object.applyImpulse(x, y, contactX, contactY)\`
- **Behavior**: It immediately changes the object's velocity. You usually call it only once for a specific event.
- **Unit**: $kg \\cdot m/s$.

| Feature | Force | Impulse |
| :--- | :--- | :--- |
| **Duration** | Continuous (must be reapplied) | Instantaneous (one-off) |
| **Effect** | Gradual acceleration | Immediate velocity change |
| **Common Use** | Walking, flying, gravity | Jumping, collisions, firing |

### Angular Impulses
If you want to spin an object instantly without hitting a specific point, use \`applyAngularImpulse(torque)\`.

`,O=Object.freeze(Object.defineProperty({__proto__:null,default:C},Symbol.toStringTag,{value:"Module"})),M=`# Development & Contributing

Follow these instructions to build Gearbox2D from source or contribute to the C++ core. If you just want to use the engine in your project, see [Installation](#installation).

## Prerequisites

To build Gearbox2D, you'll need the following dependencies installed.

### Required Dependencies

1.  **Node.js and npm** (v18 or higher recommended)
    - Download from [nodejs.org](https://nodejs.org/)
    - Verify with: \`node --version\` and \`npm --version\`

2.  **Emscripten SDK** (for WebAssembly compilation)
    - Install via [emsdk](https://emscripten.org/docs/getting_started/downloads.html):
    \`\`\`bash
    git clone https://github.com/emscripten-core/emsdk.git
    cd emsdk
    ./emsdk install latest
    ./emsdk activate latest
    source ./emsdk_env.sh  # On Windows: emsdk_env.bat
    \`\`\`
    - Verify with: \`emcc --version\`

3.  **GNU Make** (for build automation)
    - **Linux/macOS**: Usually pre-installed.
    - **Windows**: Install via WSL, MinGW, or use \`nmake\`.

4.  **C++ Compiler** (for running native tests)
    - **Linux**: \`g++\`
    - **macOS**: \`xcode-select --install\`
    - **Windows**: MinGW or WSL

5.  **Google Test** (for C++ unit tests)
    - The \`Makefile\` expects it at \`/usr/src/googletest/googletest\` by default. You can override this by setting the \`GTEST_DIR\` environment variable.

### Optional Dependencies

- **Live Server**: For running examples: \`npm install -g live-server\` or use \`npx http-server\`.

## Building from Source

1.  **Clone the repository**:
    \`\`\`bash
    # Ensure you use --recursive to fetch submodules (e.g., Google Highway)
    git clone --recursive https://github.com/JSideris/Gearbox2D.git
    cd Gearbox2D
    \`\`\`
    *If you already cloned the repo without submodules, run:*
    \`\`\`bash
    git submodule update --init --recursive
    \`\`\`

2.  **Install Node.js dependencies**:
    \`\`\`bash
    npm install
    \`\`\`

3.  **Build the Project**:
    You can build the entire project or individual components:
    \`\`\`bash
    # Build everything (C++ to WASM + TypeScript + Standalone)
    npm run build

    # Build WebAssembly module only
    npm run build:cpp

    # Build TypeScript interface only
    npm run build:ts
    \`\`\`

## Running Tests

Gearbox2D includes both C++ and TypeScript test suites:

\`\`\`bash
# Run all tests
npm test

# Run only C++ tests
npm run test:cpp

# Run only TypeScript tests
npm run test:ts
\`\`\`

For a **research-only** native build with KRB disabled (algorithm ablation, not for release), see [Research builds (KRB ablation)](../readme.md#research-builds-krb-ablation).

## Troubleshooting

- **Emscripten not found**: Ensure you have run \`source ./emsdk_env.sh\` in your current terminal session.
- **WASM loading errors**: Ensure you are serving files via a web server (HTTP/HTTPS), as browsers block WASM loading from \`file://\` URLs.
- **Build failures**: Try \`npm run clean && npm run build\` to rebuild from scratch.

`,E=Object.freeze(Object.defineProperty({__proto__:null,default:M},Symbol.toStringTag,{value:"Module"})),F=`# Editable terrain

In **Quarry Drop**, three copper cores rest on an uneven hillside. Drag a tunnel under a core and gravity pulls it into the recovery bay. Turn on **Show fixtures** before digging to see which boxes support the core. Use **Refill** to add material or **Cut a shaft** to release a core with the keyboard. [Play Quarry Drop](showcase.html#quarry-drop)

## How a cut reaches the physics world

The example stores rock in a 48 × 32 grid of quarter-metre cells. Each 8 × 8 patch owns at most one fixed body. Within a patch, consecutive solid cells form horizontal runs. Runs with matching endpoints on successive rows combine into a single box fixture. A completely solid patch therefore needs just one box.

A brush stroke changes the cells it touches. Between physics steps, the example rebuilds each affected patch once with \`world.removeBody\` and \`world.createBody\`. An empty patch releases its fixed body. Nearby cores wake so they respond when support disappears. Refill skips cells that overlap a core's bounding box. The fixture overlay uses the same rectangles supplied to Gearbox2D.

## Continuous surfaces with editable triangles

Use \`world.createTerrain()\` for a fixed body made of editable triangles. The caller owns the source geometry. Pass an optional body ID to include the terrain in ID-based point queries, and an optional x, y or rotation (r) for its pose. Piece IDs belong to this terrain handle. Each exterior face lists four contour vertices in order (previous, start, end, next), with solid material to the left of the directed edge. Share the actual adjacent contour vertices across patch boundaries. Omit internal seams from the face list. An empty face list still contributes solid volume to queries and navigation.

This CPU-only example refills and digs a triangular mound in an initialized world.

\`\`\`js
const terrain = world.createTerrain();
const a = { x: -2, y: 1 }, b = { x: 0, y: 0 }, c = { x: 2, y: 1 };
const mound = {
  id: 1,
  vertices: [a, b, c],
  exteriorFaces: [[c, a, b, c], [a, b, c, a], [b, c, a, b]],
};
terrain.applyEdits({ upsert: [mound] });
world.step();
terrain.applyEdits({ remove: [1] });
world.step();
terrain.applyEdits({ upsert: [mound] });
\`\`\`

Call \`applyEdits\` between steps with counterclockwise triangles in local metres. Reusing a piece ID updates the existing fixture. \`terrain.getFixture(id)\` returns its proxy. Supply all changed pieces and any neighbors whose contour directions changed in the same batch. Geometry, duplicate IDs and available fixture capacity are checked before mutation. The fixed body is available as \`terrain.body\` for query comparisons. Call \`terrain.destroy()\` when its pieces are no longer needed.

With navigation tracking enabled, the next \`nav.syncStatic()\` or path search applies the old and new footprints, including edits that preserve the bounding box. [Navigation](navigation.md)
`,W=Object.freeze(Object.defineProperty({__proto__:null,default:F},Symbol.toStringTag,{value:"Module"})),R=`# Events

Gearbox2D provides an event system to react to changes in the physics world, such as collisions and sleep state transitions.

## Enabling Events

To improve performance, events are opt-in per object. You must set \`wantsEvents: true\` on either a \`Body\` or a specific \`Fixture\` to receive events for it.

### Body Opt-in

If you set \`wantsEvents: true\` on a body, you will receive events for all collisions involving any of its fixtures.

\`\`\`typescript
const obj = world.createBody({ id: id, 
  type: gearbox.bodyTypes.DYNAMIC_OBJECT,
  x: 5, y: 5,
  wantsEvents: true // Enable for all fixtures on this body
});
obj.createFixture({
  shape: gearbox.shapes.CIRCLE,
  radius: 1,
});
\`\`\`

### Fixture Opt-in

Alternatively, you can enable events only for specific fixtures. This is useful for large objects where you only care about certain parts (e.g., a car bumper or a character's feet).

\`\`\`typescript
const obj = world.createBody({ id: id,  x: 5, y: 5 });
obj.createFixture({
  shape: gearbox.shapes.CIRCLE,
  radius: 1,
  wantsEvents: true // Only collisions with this fixture trigger events
});
\`\`\`

### Collision Logic

A collision event is generated if **any** of the participants have opted in:
- Body A OR Fixture A has \`wantsEvents: true\`
- OR Body B OR Fixture B has \`wantsEvents: true\`

### Dynamic Toggling

You can enable or disable events at any time after creation:

\`\`\`typescript
obj.wantsEvents = true; // Start receiving events
fixture.wantsEvents = false; // Stop receiving events for this part
\`\`\`

## Global Event Handlers

You can set global handlers on the \`World\` instance to listen for events from all objects that have opted in.

### Collision Events

*   \`onCollisionStart(idA, idB, fIdA, fIdB, impulse)\`: Fired when two fixtures begin colliding.
*   \`onCollisionEnd(idA, idB, fIdA, fIdB)\`: Fired when two fixtures stop colliding.

For ordinary contacts, the fifth start argument is the scalar normal impulse in N·s, summed over solved contact points and velocity substeps in the public step. A collision that ends before the last substep can still contribute. The value excludes friction and can be zero for sensors or contacts that need no impulse. Special chain restitution can overwrite velocities and clear impulses, so this field does not reliably measure chain impacts. No additional callbacks are emitted for persistent contacts.

> **Note on IDs**: If a body or fixture was created without an ID, the corresponding \`id\` or \`fId\` parameter will be \`undefined\`.

\`\`\`typescript
world.onCollisionStart = (idA, idB, fIdA, fIdB, impulse) => {
  if (idA !== undefined && idB !== undefined) {
    console.log(\`Body \${idA} (Fixture \${fIdA}) and Body \${idB} (Fixture \${fIdB}) started colliding.\`);
  }
};
\`\`\`

### Sleep and Wake Events

*   \`onSleep(id)\`: Fired when an object enters the sleeping state.
*   \`onWake(id)\`: Fired when an object wakes up from the sleeping state.

> **Note on IDs**: The \`id\` parameter will be \`undefined\` if the body was created without an ID.

\`\`\`typescript
world.onSleep = (id) => {
  console.log(\`Object \${id} is now sleeping.\`);
};

world.onWake = (id) => {
  console.log(\`Object \${id} has woken up.\`);
};
\`\`\`

## Per-Object Event Handlers

Alternatively, you can set event handlers directly on \`Body\` instances.

\`\`\`typescript
const obj = world.createBody({ id: id,  x: 5, y: 5, wantsEvents: true });
obj.createFixture({ shape: gearbox.shapes.CIRCLE, radius: 1 });

obj.onSleep = () => {
  console.log("I am going to sleep!");
};

obj.onWake = () => {
  console.log("I am waking up!");
};
\`\`\`

## Events vs. Polling

While you can always check the \`isSleeping\` state of an object by reading its properties, using events is generally more efficient and easier for reactive logic:

1.  **Efficiency**: Events are only fired when a transition occurs, avoiding the need to poll every frame.
2.  **Timing**: \`onSleep\` and \`onWake\` are fired at the exact moment the state change is detected within the physics step.
3.  **Integration**: Events fit well into reactive UI frameworks or state management systems.

Note: Reading \`obj.isSleeping\` is still useful for logic that needs to know the current state at any time without tracking transitions.
`,q=Object.freeze(Object.defineProperty({__proto__:null,default:R},Symbol.toStringTag,{value:"Module"})),G=`# Your First Simulation

This guide will walk you through creating a simple physics simulation: a box falling onto a static floor.

## 1. Basic HTML Template

Create an \`index.html\` file. We will use a \`<canvas>\` element to render our simulation.

\`\`\`html
<!DOCTYPE html>
<html>
<head>
    <title>Gearbox2D Hello World</title>
    <style>
        body { margin: 0; overflow: hidden; background: #1a1a1a; }
        canvas { display: block; width: 100vw; height: 100vh; }
    </style>
</head>
<body>
    <canvas id="canvas"></canvas>

    <!-- OPTION A: Using the Standalone CDN (Easiest for this guide) -->
    <script src="https://unpkg.com/gearbox2d/dist/standalone/gearbox.js"><\/script>
    <script src="main.js"><\/script>

    <!-- OPTION B: Using NPM/Bundlers (Vite, Webpack, etc.) -->
    <!-- <script type="module" src="main.js"><\/script> -->
</body>
</html>
\`\`\`

## 2. The Simulation Code

Create a \`main.js\` file. This script initializes the engine, sets up the world, and runs the simulation loop.

\`\`\`javascript
/**
 * 1. ACCESS THE ENGINE
 * 
 * If you used the CDN script tag in index.html, 'gearbox2d' is already 
 * available globally. If you are using NPM/Vite, uncomment the line below:
 */
// import gearbox from 'gearbox2d';

async function start() {
    // 2. Initialize the engine
    await gearbox.init();

    // 2. Create the physics world
    const world = gearbox.createWorld();
    world.setGravity(0, 9.8); // 9.8 m/s² downwards

    // 3. Create a static floor
    // ID: 1, Position: (5, 9), Size: 10x1
    world.createBody({ id: 1, 
        x: 5,
        y: 9,
        type: gearbox.bodyTypes.FIXED_OBJECT,
        color: "#444"
    }).createFixture({ id: 1, 
        shape: gearbox.shapes.BOX,
        width: 10,
        height: 1,
    });

    // 4. Create a dynamic falling box
    // ID: 2, Position: (5, 2), Size: 1x1
    const box = world.createBody({ id: 2, 
        x: 5,
        y: 2,
        color: "#ff4444"
    });
    box.createFixture({ id: 2, 
        shape: gearbox.shapes.BOX,
        width: 1,
        height: 1,
    });

    // 5. Setup Rendering (using debug graphics)
    const canvas = document.getElementById('canvas');
    const ctx = canvas.getContext('2d');
    
    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    window.addEventListener('resize', resize);
    resize();

    // 6. Simulation Loop
    let lastTime = performance.now();

    function loop() {
        const now = performance.now();
        const dt = (now - lastTime) / 1000; // Delta time in seconds
        lastTime = now;

        // Step the physics world
        // We cap dt to avoid huge jumps if the tab loses focus
        world.step(Math.min(dt, 0.1));

        // Render using debug helper
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // The debug helper draws the world in "meters"
        // We scale the context so 1 meter = 50 pixels
        ctx.save();
        ctx.scale(50, 50); 
        gearbox.debug.drawWorld(ctx, world);
        ctx.restore();

        requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
}

start().catch(console.error);
\`\`\`

## Key Concepts

To build more complex simulations, it is important to understand how the engine handles time and forces.

-   **Meters, not Pixels**: Gearbox2D calculates everything in meters. 
-   **The World**: The container for all your physics objects.
-   **Steps and Ticks**: How time progresses in the simulation.
-   **Forces vs. Impulses**: The different ways to move objects.

For a deep dive into these topics, see the **[Core Concepts](#core-concepts)** guide.

## Running the Example

### If using the Standalone CDN
You can simply open \`index.html\` in your browser! Because the WASM core is inlined in the standalone build, it doesn't suffer from the usual \`file://\` protocol restrictions.

### If using NPM/Bundlers
You must serve your files using a web server to allow the browser to load the \`.wasm\` file:

\`\`\`bash
npx http-server .
\`\`\`Open your browser to \`http://localhost:8080\`, and you should see a red box fall and bounce on the floor!
`,z=Object.freeze(Object.defineProperty({__proto__:null,default:G},Symbol.toStringTag,{value:"Module"})),H=`# The Simulation Loop

For a physics engine, how you advance time is just as important as the physics calculations themselves. This guide covers the best practices for setting up a stable and smooth simulation loop in Gearbox2D.

## Why use \`requestAnimationFrame\`?

While you might be tempted to use \`setTimeout\` or \`setInterval\` for a "fixed" interval, \`requestAnimationFrame\` (rAF) is the superior choice for web-based physics:

1.  **V-Sync Alignment**: rAF is synchronized with the browser's display refresh rate. This ensures that every physics step you calculate results in a visual update that aligns perfectly with the monitor, eliminating screen tearing and micro-stutter.
2.  **Resource Management**: rAF automatically pauses or slows down when the tab is backgrounded, saving CPU cycles and battery life.
3.  **High Precision**: rAF provides a high-resolution timestamp (accurate to microseconds) as an argument to its callback, which is essential for accurate timing.

## The "Fixed Timestep with Accumulator" Pattern

Physics simulations are most stable when the time step ($dt$) is consistent. If $dt$ fluctuates (variable timestep), objects might "tunnel" through walls or joints might become unstable during frame rate drops.

The **Accumulator Pattern** allows you to maintain a fixed physics step regardless of the monitor's refresh rate or minor lag spikes.

### Implementation

\`\`\`javascript
let lastTime = performance.now();
let accumulator = 0;
const physicsStep = 1/60; // 60Hz physics

function loop(now) {
    // 1. Calculate time since last frame
    let dt = (now - lastTime) / 1000; // convert to seconds
    lastTime = now;

    // 2. "Spiral of Death" Protection
    // If the browser stalls (or the user returns from a backgrounded tab),
    // we cap the delta time to prevent the loop from trying to run
    // thousands of steps in a single frame.
    if (dt > 0.25) dt = 0.25; 

    accumulator += dt;

    // 3. Consume accumulated time in fixed chunks
    while (accumulator >= physicsStep) {
        world.step(); // Uses the internal fixed step (default 1/60)
        accumulator -= physicsStep;
    }

    // 4. Render the world
    // Update the engine's interpolation value for the renderer
    world.interpolationAlpha = accumulator / physicsStep;
    render();

    requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
\`\`\`

## Smoothing Visuals: Interpolation vs. Extrapolation

Even with a fixed timestep, visual jitter can occur if your screen's refresh rate (e.g., 144Hz) doesn't match your physics rate (60Hz). There are two main ways to solve this:

### 1. Interpolation (Recommended)
Interpolation blends between the **previous** physics state and the **current** one. This results in perfectly smooth motion but introduces exactly one frame of visual latency (16.6ms at 60Hz).

**The Math:**
\\[ \\text{RenderPos} = (\\text{CurrentPos} \\times \\alpha) + (\\text{PreviousPos} \\times (1 - \\alpha)) \\]
*Where $\\alpha$ is \`accumulator / physicsStep\`.*

Gearbox2D supports this natively in its \`DebugGraphics\` and stores previous states in shared memory for zero-overhead access.

### 2. Extrapolation
Extrapolation predicts where an object **will be** in the future based on its current velocity. This has zero visual latency but can cause "jitter" or "overshoot" (e.g., an object appearing to pass through a wall for a split second before snapping back).

**The Math:**
\\[ \\text{RenderPos} = \\text{CurrentPos} + (\\text{Velocity} \\times \\text{remainderTime}) \\]

### Which should I use?
*   **Use Interpolation** for most objects, background physics, and complex mechanical systems (like gears).
*   **Use Extrapolation** for the local player's character or projectiles in competitive shooters where minimizing input-to-pixel latency is more important than visual perfection.

## Choosing a Physics Step

By default, Gearbox2D is tuned for **60Hz** (\`1/60\` seconds).

*   **1/60 (Default)**: Balanced performance and stability for most games.
*   **1/120+**: Higher precision for fast-moving objects or complex joint systems.
*   **1/30**: Better performance for low-end devices, but can lead to "squishy" physics or tunneling.

### Changing the Engine Timestep

If you decide to run your physics at a different rate than 60Hz, you **must** inform the engine so it can scale internal damping and decay rates correctly:

\`\`\`javascript
// Run physics at 120Hz
const hz = 120;
const dt = 1 / hz;

world.setTimeStep(dt);

// In your loop, match the accumulator consumption:
while (accumulator >= dt) {
    world.step();
    accumulator -= dt;
}
\`\`\`

## Engine Specifics: Internal Damping

Gearbox2D uses a precomputed \`decayMap\` to ensure that velocities decay consistently regardless of the chosen timestep. When you call \`world.setTimeStep(dt)\`, the engine recalculates these multipliers so that "10% friction per second" feels the same at 60Hz as it does at 120Hz.
`,L=Object.freeze(Object.defineProperty({__proto__:null,default:H},Symbol.toStringTag,{value:"Module"})),U=`# Debug Graphics
TODO

`,N=Object.freeze(Object.defineProperty({__proto__:null,default:U},Symbol.toStringTag,{value:"Module"})),J=`# Installation

Gearbox2D is a high-performance 2D physics engine. Because it is powered by WebAssembly, there are a few specific ways to include it in your project.

## 1. Using NPM (Recommended)

If you are using a modern build tool (Vite, Webpack, esbuild, etc.), install the package via npm:

\`\`\`bash
npm install gearbox2d
\`\`\`

### Basic Usage with a Bundler

\`\`\`typescript
import gearbox from 'gearbox2d';

async function startPhysics() {
    // 1. Initialize the WASM core
    await gearbox.init();

    // 2. Create your physics world
    const world = gearbox.createWorld();
    
    // ... setup simulation ...
}

startPhysics();
\`\`\`

---

## 2. Using a Script Tag (CDN / Standalone)

For simple projects, prototyping, or environments without a build step, use the **standalone** build. This version has the WebAssembly core built-in as a Base64 string, so it requires no extra files or fetch requests.

\`\`\`html
<!-- 1. Include the engine via CDN -->
<script src="https://unpkg.com/gearbox2d/dist/standalone/gearbox.js"><\/script>

<script>
  async function init() {
    // 2. Initialize the engine (it already has the WASM inside!)
    await gearbox.init();
    
    // 3. Create your physics world
    const world = gearbox.createWorld();
    console.log("Physics World Created:", world);
  }

  init();
<\/script>
\`\`\`

---

## 3. WebAssembly & Multi-Threading

Gearbox2D is compiled with **Multi-Threading** support (using SharedArrayBuffer) and **SIMD** instructions to achieve maximum performance. This requires specific browser security headers to be set on your web server.

### Required Security Headers
For the multi-threaded WASM build to function correctly, your server **must** send the following HTTP headers:

*   \`Cross-Origin-Opener-Policy: same-origin\`
*   \`Cross-Origin-Embedder-Policy: require-corp\`

These headers enable **SharedArrayBuffer**, which allows the physics engine to run its solvers across multiple CPU cores. Without these headers, the engine will fall back to a single-threaded mode, significantly reducing performance for large simulations.

### Local Development
Most modern development servers (like Vite, Webpack Dev Server, or Browsersync) provide a simple way to enable these headers.

**Vite Example (\`vite.config.js\`):**
\`\`\`javascript
export default {
  server: {
    headers: {
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cross-Origin-Embedder-Policy": "require-corp",
    },
  },
};
\`\`\`

## 4. WebAssembly & Local Servers

**Standalone/CDN Users:** 
If you are using the \`dist/standalone/gearbox.js\` file, you can likely run your project by simply opening an \`.html\` file from your file explorer, because the WASM is inlined.

**NPM/Standard Users:**
If you are using the standard build (npm package), you **must** serve your project via a local web server because browsers block the loading of external \`.wasm\` files over the \`file://\` protocol.

If you don't have a local server, you can use \`npx\`:

\`\`\`bash
# Start a simple server in your project folder
npx http-server .
\`\`\`

---

## Next Steps

Once you have the engine installed, check out [Your First Simulation](#first-simulation) to build a falling box demo.

`,V=Object.freeze(Object.defineProperty({__proto__:null,default:J},Symbol.toStringTag,{value:"Module"})),X='# Spatial Queries\n\nEvery query walks the BVH broadphase first and then runs an exact shape test on its few candidates. None of them iterate every body, so they stay cheap as the world grows. Use them instead of scanning your own body list.\n\n| Query | Finds |\n|---|---|\n| `queryBodiesAtPoint(x, y, mask)` / `queryFixturesAtPoint` | shapes containing a point |\n| `queryAABB(minX, minY, maxX, maxY, opts)` | bodies overlapping an axis-aligned box |\n| `queryRadius(x, y, radius, opts)` | bodies overlapping a circle |\n| `raycast(x1, y1, x2, y2, opts)` | the closest hit along a segment, or `null` |\n| `raycastAll(x1, y1, x2, y2, opts)` | every hit along a segment, nearest first |\n| `queryRadiusBatch(queries, exclude?, opts)` | many radius queries in **one** WASM call |\n\nFor paths (grid A* / HPA*, batched once per tick) see [Navigation](navigation.md).\n\n## Filters\n\nAll queries take `{ mask, skipSensors }`. A fixture matches when `(categoryBits & mask) != 0`, the same rule as `queryBodiesAtPoint`. `skipSensors: true` ignores sensor fixtures (usually what you want for line of sight). Raycasts also take `exclude` (a body to ignore, such as the shooter) and, for `raycastAll`, `uniqueBodies`.\n\n```js\nconst nearby = world.queryRadius(ship.x, ship.y, 25, { mask: CATEGORY_SHIPS });\nconst crates = world.queryAABB(0, 0, 10, 10);\n\nconst hit = world.raycast(gun.x, gun.y, aimX, aimY, { exclude: ship, skipSensors: true });\nif (hit) console.log(hit.body.id, hit.fraction, hit.x, hit.y, hit.nx, hit.ny);\n```\n\nA raycast hit has `fraction` (0..1 along the segment), the hit point and the surface normal. A ray that starts inside a shape hits it at `fraction` 0 with the normal pointing back along the ray. `POINT` fixtures have no area, so rays never hit them (box and radius queries still find them).\n\nResults are deterministic: hits are ordered by fixture creation order (rays: by distance, then fixture order), independent of how the BVH tree happens to be shaped.\n\nSetting a body’s `x`, `y`, or `r` updates its fixture bounds immediately. Spatial queries see the new transform before the next `world.step()`.\n\n## Batched neighbour queries\n\n`queryRadiusBatch` runs one radius query per centre in a single call into WASM, for example every agent\'s neighbours each tick:\n\n```js\nconst queries = [];\nfor (const a of agents) queries.push(a.body.x, a.body.y, 30);\nconst neighbours = world.queryRadiusBatch(queries, agents.map((a) => a.body)); // exclude self\n// neighbours[i] is a Body[] for agents[i]\n```\n\n## Allocation-free API\n\nThe `*Raw` methods return a hit count and leave the results in reused typed arrays inside WASM memory, so a hot loop allocates nothing:\n\n- `world.queryHits`: `[internalFixtureId, internalBodyId]` pairs. Map with `world.bodyByInternalId(id)` / `world.fixtureByInternalId(id)`, or compare against `body.internalId`.\n- `world.rayHits`: `[fraction, x, y, nx, ny]` per hit (raycasts only).\n- `world.batchOffsets`: hits of batch query `i` are pairs `batchOffsets[i]` to `batchOffsets[i + 1]`.\n\n```js\nconst n = world.queryRadiusRaw(x, y, 20, mask, QUERY_FLAGS.UNIQUE_BODIES);\nfor (let i = 0; i < n; i++) handle(world.queryHits[i * 2 + 1]);\n\nconst { centers, exclude } = world.batchInput(agents.length); // [x, y, radius] per query\n// ...fill centers / exclude (internal body id or -1)...\nconst total = world.queryRadiusBatchRaw(agents.length, mask, QUERY_FLAGS.UNIQUE_BODIES);\n```\n\n`QUERY_FLAGS` are `UNIQUE_BODIES` (one hit per body), `SKIP_SENSORS` and `RAY_ALL`. The arrays are only valid until the next query on that world; re-read `world.queryHits` after each call, and call `batchInput()` again before filling a new batch.\n\n## Sensor-vs-sensor contacts\n\nBy default two sensors never report contacts with each other. Opt a sensor in with the fixture option `sensorContacts: true` (or `fixture.sensorContacts = true` at runtime). A pair of sensors reports `onCollisionStart` / `onCollisionEnd` only when **both** opted in and their category/mask filters allow it. Nothing changes for fixtures that don\'t opt in. Sensors still never push each other.\n\n```js\nworld.createBody({ ..., isSensor: true, wantsEvents: true, sensorContacts: true });\n```\n\nA fixed (static) sensor and a moving sensor already reported contacts before this option existed; that is unchanged.\n\nOpted-in sensor pairs take part in the contact graph like any other pair (narrow phase every step, start/end events), so opt in only the sensors that need it. Toggling `fixture.isSensor` at runtime works too (it calls the native `setSensor`).\n\n## Caveats\n\n- **Raw views are short-lived.** `world.queryHits`, `world.rayHits`, `world.batchOffsets` and the `batchInput()` arrays are only valid until the next query on that world. The object-returning methods (`queryAABB`, `queryRadius`, `raycast`, ...) copy their results, so you can keep those.\n- **Buffers never shrink.** The hit and batch buffers grow to the largest result you have asked for and keep that size for the life of the world. One huge query (say, `queryAABB` over the whole map) sets the high-water mark.\n- **Ellipses are tested as 16-gons.** `ELLIPSE` fixtures are approximated by an inscribed 16-sided polygon for box, radius and ray tests, so a hit right on the curved edge can be off by up to about 2 % of the radius (the polygon sits inside the ellipse).\n- **`POINT` fixtures are never hit by rays.** They have no area. Box and radius queries still find them.\n- **Hand-moved bodies lag one step.** Queries see the broadphase as of the last `world.step()` (above). [Navigation](navigation.md) tracking is not affected, because it reads the fixture\'s real pose.\n- **Use queries, not scans.** For "is anything touching X" or "who is near X", a query or a sensor\'s contact events cost about as much as the few candidates they return. Looping over every body costs as much as the whole world.\n\n## Persistent force zones\n\nUse a field for a constant world-space force, in newtons. The world samples each dynamic body\'s center at the start of every velocity substep. The boundary is inclusive, and overlapping fields add. A body with several fixtures receives the force once. An optional mask selects bodies with at least one matching fixture category. Omitting the mask includes fixtureless dynamic bodies with positive mass.\n\n```ts\nconst fan = world.createForceField({\n    region: { shape: "box", minX: 0, minY: -2, maxX: 8, maxY: 2 },\n    force: { x: 12, y: 0 },\n});\n\nfan.update({\n    region: { shape: "circle", x: 4, y: 0, radius: 2 },\n    force: { x: 0, y: 6 },\n    mask: 0x02,\n});\nfan.remove();\n```\n\nUpdates replace the full definition. Changes to a body\'s net field force wake it on the next substep. Bodies can sleep under a steady supported load. Clearing or destroying a world invalidates its field handles.\n\nFor a position-dependent effect, query the region on each fixed tick and apply the game-defined force to each recipient. The **Radial Gravity** showcase uses a softened attraction with force proportional to mass, giving different masses the same acceleration at a given position. The showcase uses the default single velocity substep.\n',Y=Object.freeze(Object.defineProperty({__proto__:null,default:X},Symbol.toStringTag,{value:"Module"})),$=`# Introduction

**Gearbox2D** is a high-performance 2D physics and AI engine written in C++, compiled to WebAssembly, and designed for the modern web. 

Unlike traditional ports of physics libraries, Gearbox2D is engineered specifically for the performance characteristics and architectural requirements of the browser, eliminating the performance bottlenecks of the JS-WASM bridge.

## Why Gearbox2D?

*   **Zero-Copy Interop**: Access physical state (position, rotation) with O(1) overhead. The TypeScript wrapper reads directly from WASM memory buffers.
*   **Integrated Intelligence**: Queue path requests for multiple agents and advance them together with a per-tick search budget.
*   **Authoritative Synchronization**: Native support for real-time state updates and rollback, optimized for multiplayer architectures.

## Core Features

### Performance
- **Data-Oriented Architecture**: Optimized for CPU caches and massive object counts.
- **BVH Spatial Partitioning**: Sub-millisecond queries for raycasting and area checks.
- **Shared Memory Model**: No serialization or copying across the WASM-JS bridge.

### AI and Robotics
- **Grid navigation**: Choose grid A*, hierarchical A*, or a hierarchical corridor search. Track fixtures to update the grid as obstacles move.
- **Local steering**: Games can use batched radius queries to find nearby agents and apply their own avoidance rules.
- **Agent Perception**: High-efficiency raycast and area sensor queries.

### Constraints and Joints
- Stable implementations of Hinge, Distance, Spring, and Gear joints for complex mechanical systems.

## Unique Innovations

Gearbox2D introduces several architectural advancements designed for modern, large-scale web applications:

*   **Novel BVH Biasing**: Our spatial partitioning engine uses **Collision Mask Biasing** and **Sleep Biasing** to dynamically restructure the Bounding Volume Hierarchy. This significantly reduces intersection tests in complex scenes where many objects occupy the same space but belong to different collision layers.
*   **Soft springs** use frequency and damping ratio to control how quickly a joint returns to its rest length.
*   **Speed-adaptive bounds** expand broad-phase candidates along a body's predicted motion so the narrow phase can consider fast-moving pairs.
*   **Kinematic Restitution Balancing (KRB)** is enabled by default. For bouncing contacts, it accounts for velocity added by external forces during the step and adjusts rebound speed for the displacement expected from position correction.

## Project Status
Gearbox2D has been in development since 2023 and was first published to npm in January 2026.

[View the Development Roadmap →](#plan)

---

## Quick Start
1.  **[Installation Guide](#installation)** - Get the engine running in your project.
2.  **[Core Concepts](#core-concepts)** - Learn about the World, Ticks, and Forces.
3.  **[Your First Simulation](#first-simulation)** - Build a basic world in minutes.
`,K=Object.freeze(Object.defineProperty({__proto__:null,default:$},Symbol.toStringTag,{value:"Module"})),Q="# Distance Joint\n\nA **Distance Joint** maintains a fixed distance between two points on two separate bodys. It prevents the objects from moving closer together or further apart than the specified length.\n\nFor general information on how joints work in Gearbox2D, see the [Joints Overview](./joints-overview.md).\n\n## Creation\n\nTo create a distance joint, use the `world.createDistanceJoint` method.\n\n```javascript\nconst joint = world.createDistanceJoint(bodyA, bodyB, {\n    id: 101, // Optional\n    worldAnchorA: { x: 2, y: 5 },\n    worldAnchorB: { x: 8, y: 5 }\n});\n```\n\n### Options\n\n| Property | Type | Description |\n| :--- | :--- | :--- |\n| `id` | `number` | (Optional) A unique ID for tracking and lookup. |\n| `worldAnchorA` | `Vec2` | World coordinate for anchor on `bodyA`. |\n| `worldAnchorB` | `Vec2` | World coordinate for anchor on `bodyB`. |\n| `anchorA` | `Vec2` | Local anchor relative to `bodyA`. |\n| `anchorB` | `Vec2` | Local anchor relative to `bodyB`. |\n| `length` | `number` | The target distance. If omitted, it's calculated from anchors at creation. |\n\n## Properties\n\nIn addition to the [common joint properties](./joints-overview.md#common-properties), the Distance Joint provides:\n\n| Property | Type | Access | Description |\n| :--- | :--- | :--- | :--- |\n| `length` | `number` | Read/Write | The current target distance for the joint. |\n| `localAnchorA` | `Vec2` | Read/Write | Local anchor point on `bodyA`. |\n| `localAnchorB` | `Vec2` | Read/Write | Local anchor point on `bodyB`. |\n\n## Example: Rigid Rod\n\n```javascript\nconst ball1 = world.createBody({ id: 1,  x: 5, y: 5 });\nconst ball2 = world.createBody({ id: 2,  x: 10, y: 5 });// Connect with a 5m rigid rod\nball1.createFixture({ id: 1,  shape: gearbox.shapes.CIRCLE, radius: 0.5 });\nball2.createFixture({ id: 2,  shape: gearbox.shapes.CIRCLE, radius: 0.5 });\nworld.createDistanceJoint(ball1, ball2, {\n    id: 101,\n    length: 5\n});\n```\n",Z=Object.freeze(Object.defineProperty({__proto__:null,default:Q},Symbol.toStringTag,{value:"Module"})),ee=`# Gear Joint

A **Gear Joint** links the rotation of two bodys by constraining their relative angles via two existing [Hinge Joints](./joints-hinge.md).

For general information on how joints work in Gearbox2D, see the [Joints Overview](./joints-overview.md).

## Creation

A gear joint requires two existing hinge joints.

\`\`\`javascript
const hinge1 = world.createHingeJoint(bodyA, bodyB, { id: 1, ... });
const hinge2 = world.createHingeJoint(bodyC, bodyD, { id: 2, ... });

const gear = world.createGearJoint(hinge1, hinge2, {
    id: 101, // Optional
    ratio: 2.0
});
\`\`\`

### Parameters

| Parameter | Type | Description |
| :--- | :--- | :--- |
| \`joint1\` | \`HingeJoint\` | The first hinge joint to link. |
| \`joint2\` | \`HingeJoint\` | The second hinge joint to link. |
| \`options\` | \`JointOptions\`| Configuration object. |

### Options

| Property | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| \`id\` | \`number\` | - | (Optional) A unique ID for tracking and lookup. |
| \`ratio\` | \`number\` | \`1.0\` | The gear ratio. |

## Mechanics

The gear joint enforces the following constraint:
\\[ \\theta_2 + \\text{ratio} \\times \\theta_1 = \\text{constant} \\]

- **Ratio**: If the ratio is \`2.0\`, then \`joint1\` rotating by 1° causes \`joint2\` to rotate by -2°.

## Properties

In addition to the [common joint properties](./joints-overview.md#common-properties), the Gear Joint provides:

| Property | Type | Access | Description |
| :--- | :--- | :--- | :--- |
| \`ratio\` | \`number\` | Read/Write | The gear ratio between the two joints. |
| \`reactionTorque\` | \`number\` | Read-only | The torque applied to maintain the gear constraint. |

## Example: Simple Gear Train

\`\`\`javascript
// Large gear
const gear1 = world.createBody({ id: 1,  x: 5, y: 5 });
gear1.createFixture({ id: 1,  shape: gearbox.shapes.CIRCLE, radius: 1.0 });
const hinge1 = world.createHingeJoint(staticBody, gear1, { 
    id: 10,
    worldAnchor: { x: 5, y: 5 } 
});

// Small gear
const gear2 = world.createBody({ id: 2,  x: 7, y: 5 });
gear2.createFixture({ id: 2,  shape: gearbox.shapes.CIRCLE, radius: 0.5 });
const hinge2 = world.createHingeJoint(staticBody, gear2, { 
    id: 11,
    worldAnchor: { x: 7, y: 5 } 
});

// Link them with a 2:1 ratio
world.createGearJoint(hinge1, hinge2, {
    id: 101,
    ratio: 2.0
});
\`\`\`
`,ne=Object.freeze(Object.defineProperty({__proto__:null,default:ee},Symbol.toStringTag,{value:"Module"})),te=`# Hinge Joint

A **Hinge Joint** (also known as a **Revolute Joint**) constrains two bodys to share a common point, allowing them to rotate freely around that point. This is similar to a pin or a hinge on a door.

For general information on how joints work in Gearbox2D, see the [Joints Overview](./joints-overview.md).

## Creation

To create a hinge joint, use the \`world.createHingeJoint\` method. 

\`\`\`javascript
const joint = world.createHingeJoint(bodyA, bodyB, {
    id: 101, // Optional
    worldAnchor: { x: 5, y: 5 }
});
\`\`\`

### Options

| Property | Type | Description |
| :--- | :--- | :--- |
| \`id\` | \`number\` | (Optional) A unique ID for tracking and lookup. |
| \`worldAnchor\` | \`Vec2\` | The point in world coordinates where the two bodies are joined. |
| \`anchorA\` | \`Vec2\` | Local anchor relative to \`bodyA\` (used if \`worldAnchor\` is not provided). |
| \`anchorB\` | \`Vec2\` | Local anchor relative to \`bodyB\` (used if \`worldAnchor\` is not provided). |

## Properties

In addition to the [common joint properties](./joints-overview.md#common-properties), the Hinge Joint provides:

| Property | Type | Access | Description |
| :--- | :--- | :--- | :--- |
| \`localAnchorA\` | \`Vec2\` | Read/Write | The anchor point relative to \`bodyA\`. |
| \`localAnchorB\` | \`Vec2\` | Read/Write | The anchor point relative to \`bodyB\`. |
| \`reactionTorque\` | \`number\` | Read-only | Always \`0\` for basic 2D hinges (no rotational constraint). |

## Example: Creating a Pendulum

A common use for a hinge joint is creating a pendulum by connecting a dynamic object to a fixed point in the world.

\`\`\`javascript
// 1. Create a static anchor
const anchor = world.createBody({ id: 1, 
    x: 10, y: 2,
    type: gearbox.bodyTypes.FIXED_OBJECT
});
anchor.createFixture({ id: 1,  shape: gearbox.shapes.CIRCLE, radius: 0.2 });

// 2. Create a dynamic weight
const weight = world.createBody({ id: 2, 
    x: 15, y: 2,
});
weight.createFixture({ id: 2,  shape: gearbox.shapes.BOX, width: 1, height: 1 });// 3. Connect them with a hinge at the anchor's position
world.createHingeJoint(anchor, weight, {
    id: 101,
    worldAnchor: { x: 10, y: 2 }
});
\`\`\`
`,oe=Object.freeze(Object.defineProperty({__proto__:null,default:te},Symbol.toStringTag,{value:"Module"})),ae=`# Joints Overview

Joints in Gearbox2D are used to constrain the movement of bodys relative to each other or to the world. By connecting bodies with joints, you can create complex mechanisms like pendulums, ragdolls, cars, and gear trains.

## Common Features

All joints in the engine share several fundamental concepts and API patterns.

### Creation and Removal

Joints are created through the \`World\` instance. You can optionally provide a unique ID within the \`options\` object. 

\`\`\`javascript
// Creation pattern
const joint = world.createHingeJoint(bodyA, bodyB, {
    id: 101, // Optional
    worldAnchor: { x: 5, y: 5 }
});

// Removal pattern (only if an ID was provided)
world.removeJoint(101);
\`\`\`

### The Anchor System

Most joints are defined by **Anchor Points**. These are points on the bodies where the joint is "attached."

1.  **World Anchor**: During creation, you often specify a \`worldAnchor\`. The engine automatically converts this into local coordinates for both bodies so that the joint is perfectly aligned at that moment.
2.  **Local Anchors (\`localAnchorA\`, \`localAnchorB\`)**: These define the attachment point relative to each body's center of mass. You can modify these at runtime to shift the pivot point of a joint.

### Common Properties

Every joint object provides access to the following:

| Property | Type | Description |
| :--- | :--- | :--- |
| \`id\` | \`number\` | (Optional) The unique ID provided at creation. |
| \`bodyA\` | \`Body\` | The first body connected by the joint. |
| \`bodyB\` | \`Body\` | The second body connected by the joint. |
| \`reactionForce\` | \`Vec2\` | The force (in Newtons) being applied by the joint to maintain the constraint. |
| \`reactionTorque\` | \`number\` | The torque being applied by the joint. |

---

## Choosing a Joint

Use this table to decide which joint is best for your specific use case:

| Joint Type | Behavior | Common Use Cases |
| :--- | :--- | :--- |
| **[Hinge Joint](./joints-hinge.md)** | Constraints two points to overlap, allowing rotation. | Doors, wheels, pendulums, limbs. |
| **[Distance Joint](./joints-distance.md)** | Maintains a rigid distance between two points. | Rigid rods, elevators, simple bridges. |
| **[Spring Joint](./joints-spring.md)** | A distance joint with elastic mass-spring-damper physics. | Suspension, ropes, soft connections. |
| **[Gear Joint](./joints-gear.md)** | Links the rotation of two hinge joints via a ratio. | Mechanical gears, transmission, pullies. |

## Tips for Working with Joints

- **Waking Up**: Modifying joint properties (like \`localAnchor\` or \`length\`) will automatically "wake up" the connected bodies if they were sleeping.
- **Breakable Joints**: You can simulate breakable connections by checking the magnitude of \`reactionForce\` every frame and calling \`world.removeJoint()\` if it exceeds a threshold.
- **Static Anchors**: To anchor an object to a fixed point in space, connect it to a \`FIXED_OBJECT\` body at the desired world location.

`,ie=Object.freeze(Object.defineProperty({__proto__:null,default:ae},Symbol.toStringTag,{value:"Module"})),se="# Spring Joint\n\nA **Spring Joint** (also known as a soft distance joint) maintains a target distance between two objects while allowing for elastic movement. It simulates a physical spring-damper system.\n\nFor general information on how joints work in Gearbox2D, see the [Joints Overview](./joints-overview.md).\n\n## Creation\n\nTo create a spring joint, use the `world.createSpringJoint` method.\n\n```javascript\nconst joint = world.createSpringJoint(bodyA, bodyB, {\n    id: 101, // Optional\n    worldAnchorA: { x: 5, y: 2 },\n    worldAnchorB: { x: 5, y: 5 },\n    frequencyHz: 2.0,\n    dampingRatio: 0.5\n});\n```\n\n### Options\n\n| Property | Type | Default | Description |\n| :--- | :--- | :--- | :--- |\n| `id` | `number` | - | (Optional) A unique ID for tracking and lookup. |\n| `frequencyHz` | `number` | `5.0` | Stiffness (Hertz). `0` makes it rigid. |\n| `dampingRatio` | `number` | `0.7` | Oscillation decay (`0` to `1+`). |\n| `length` | `number` | *auto* | Rest length of the spring. |\n| `worldAnchorA/B` | `Vec2` | - | World coordinates for anchors. |\n\n## Properties\n\nIn addition to the [common joint properties](./joints-overview.md#common-properties), the Spring Joint provides:\n\n| Property | Type | Access | Description |\n| :--- | :--- | :--- | :--- |\n| `frequencyHz` | `number` | Read/Write | Adjusts the stiffness. |\n| `dampingRatio` | `number` | Read/Write | Adjusts the oscillation decay. |\n| `length` | `number` | Read/Write | The rest length of the spring. |\n\n## Dynamics\n\n- **Frequency (`frequencyHz`)**: Higher values make the spring stiffer.\n- **Damping (`dampingRatio`)**: `0.0` is undamped (never stops), `1.0` is critically damped (stops quickly).\n\n## Example: Suspension System\n\n```javascript\nconst chassis = world.createBody({ id: 1,  x: 10, y: 5 });\nconst wheel = world.createBody({ id: 2,  x: 10, y: 6 });// Soft suspension\nchassis.createFixture({ id: 1,  shape: gearbox.shapes.BOX, width: 2, height: 1 });\nwheel.createFixture({ id: 2,  shape: gearbox.shapes.CIRCLE, radius: 0.5 });\nworld.createSpringJoint(chassis, wheel, {\n    id: 101,\n    anchorA: { x: 0, y: 1 },\n    frequencyHz: 3.0,\n    dampingRatio: 0.5\n});\n```\n",re=Object.freeze(Object.defineProperty({__proto__:null,default:se},Symbol.toStringTag,{value:"Module"})),le='# Navigation (Pathfinding)\n\nGearbox2D can plan paths for many agents natively. Each world has one nav grid of cells, each blocked or free. Path requests queue up during the tick, and `world.findPaths(budget)` runs all of them in **one** WASM call. Results come back through a shared `Float64Array`.\n\nThe planner is a C++ port of gear3engine\'s g3e-ai `NavGrid` (typed-array A*) and `NavHierarchy` (HPA*). On unweighted grids, it uses the same rasterisation, neighbour order, tie-breaking and smoothing as the JS version. `scripts/nav-parity-test.mjs` checks this on 30 seeded worlds.\n\nTo see it running, open the **Nav Arena** showcase (`showcase.html#nav-arena`). Twelve bots cross a maze, sliding gates and drifting crates, with one batched `findPaths` call per tick. Its source is `site/examples/showcase/nav-arena.ts`.\n\n```js\nimport gearbox, { NAV_MODE, NAV_STATUS } from "gearbox2d";\n```\n\n## Creating the grid\n\n```js\nconst nav = world.createNav({ minX: 0, minY: 0, maxX: 32, maxY: 20 }, { cell: 0.25, clearance: 0.4 });\nnav.cols; // 128\nnav.rows; // 80\n```\n\n`world.createNav(bounds, options)` makes the world\'s grid and returns a `Nav`. A world has one grid, and calling `createNav` again replaces it, dropping its obstacles, hierarchy, tracking and queued requests. `world.nav` returns the current grid, or `null` if there is none.\n\n| Option | Default | Meaning |\n|---|---|---|\n| `cell` | `1` | Cell size in world units. |\n| `clearance` | `0` | Obstacles are inflated by this much. Use the agent radius plus a margin, so a path through free cells keeps the agent\'s whole body clear. |\n| `blockEdges` | `true` | Also keep `clearance` away from the bounds. |\n| `rasterize` | `"touching"` | `"touching"`: every cell an obstacle overlaps, plus cells within the clearance. `"centers"`: only cells whose centre lies within it. |\n| `atGoal` | `"goal"` | Start and goal in the same cell: `"goal"` returns `[goal]`, `"empty"` returns no points. |\n| `nearestFreeOutside` | `"center"` | For a point outside the bounds next to a free cell, the nearest free spot is that cell\'s centre, or with `"point"`, the point itself. |\n| `astarTies` | `"lowerH"` | How A* breaks ties between equal-f nodes: `"lowerH"` or `"heap"` (plain binary-heap order). |\n\n`nav.indexOf({ x, y })` gives the row-major cell index of a point, or `-1` outside the bounds. `nav.cell` and `nav.bounds` are read-only copies of what you passed.\n\n## Static obstacles\n\nThere are three ways to block cells, and they can be mixed.\n\n**Shapes.** These are rasterised natively, with the same rules as `NavGrid`:\n\n```js\nnav.addBox({ x: 10, y: 4, w: 6, h: 0.5, angle: 0.3 }); // centre, size, rotation in radians\nnav.addDisc({ x: 20, y: 12, r: 1.5, keepOut: 0.5 });   // keepOut: extra inflation beyond the clearance\n```\n\n**Physics bodies.** Use `nav.track(mask)` to block the cells of every fixture whose `categoryBits & mask` is non-zero, inflated by the clearance. Fixtures created later are picked up automatically, and removed bodies free their cells. Sensors are skipped unless you pass `{ sensors: true }`, and `nav.track(0)` turns tracking off.\n\n```js\nconst WALLS = 1, DOORS = 2;\nnav.track(WALLS | DOORS);\nworld.createBody({ type: gearbox.bodyTypes.FIXED_OBJECT, x: 5, y: 5, shape: gearbox.shapes.BOX, width: 4, height: 0.3, categoryBits: WALLS });\n```\n\nTracking is how a door or a moving platform works: move the body (a kinematic body with a velocity, or set `x`/`y`), and its cells follow. `world.step()` only notes which tracked fixtures moved. Their cells, and the hierarchy clusters they touch, are updated at the start of the next `findPaths`, or when you call `nav.syncStatic()`, so physics steps never pay for pathfinding. Cells are tested against the fixture\'s real shape at its current pose, not its broadphase AABB. That means a hand-moved body is placed correctly at the next sync, even though [spatial queries](interaction-queries.md) only see it after the next step.\n\n**A mask.** `nav.setStaticMask(mask)` copies a finished `cols * rows` array (1 = blocked) into the base layer, for example a JS `NavGrid`\'s `blocked`. For partial edits, write into `nav.base` and then call `nav.commitBase(c0, r0, c1, r1)` with the inclusive cell rectangle you changed. Called with no arguments, it commits the whole grid.\n\n```js\nconst base = nav.base;              // Uint8Array view into WASM memory\nbase[nav.indexOf({ x: 3, y: 3 })] = 1;\nnav.commitBase();                   // applied at the next sync\n```\n\n`nav.blocked` is what A* treats as static (base layer plus tracked fixtures), as of the last sync. Call `nav.syncStatic()` first if you need it up to date right after creating bodies, for example to flood-fill the reachable area before picking spawn points.\n\n## Terrain weights\n\nUse `nav.setTerrainWeights(weights)` to give each cell a traversal multiplier for `GRID`, `HPA`, and `HPA_CORRIDOR`. Pass a row-major array of exactly `nav.cols * nav.rows` finite numbers of at least `1`. The setter copies the array. For example, assign grass a weight of `2` and road cells a weight of `1`:\n\n```js\nconst weights = new Float64Array(nav.cols * nav.rows).fill(2);\nfor (const index of roadCellIndices) weights[index] = 1;\nnav.setTerrainWeights(weights);\n```\n\nA grid step costs its distance times the average of the two cell weights. Smoothing checks the terrain crossed by each shortcut and keeps the detour when the shortcut would cost more. The result\'s `length` still reports geometric distance. Blocked cells remain impassable at every weight.\n\nHierarchical routing uses the same costs inside clusters and across their boundaries. Each opening can gain up to two entrances at cheap crossings. The route is approximate. Use weighted `GRID` as the quality reference. Plain `HPA` checks static obstacles. Corridor refinement and smoothing also check moving and request-local obstacles.\n\nTerrain edits take effect at the next search or explicit `nav.syncStatic()`. That sync rebuilds affected cluster routes, including the other side of an edited boundary, before the request expansion budget starts. Batch repaints before syncing. A changed map restarts unfinished searches on their next slice. Invalid input preserves the current map. A uniform map or `null` restores ordinary distance routing. Switching between uniform and weighted costs, or changing the global normalization for extreme weights, rebuilds the whole hierarchy.\n\nTry **Preferred Roads** in **Agents & Navigation** (`showcase.html#preferred-roads`). Adjust the north road, south road, and off-road weights to reroute the couriers in transit. Drag the roadblock to compare HPA with corridor refinement.\n\n## Moving obstacles\n\nMoving obstacles are discs, inflated by the clearance, with the same semantics as `NavGrid.setDynamicObstacles` / `pushDynamicObstacles` / `popDynamicObstacles`. Use them for things that move every tick, such as crates, other units or a fire zone. They cost nothing until a search reads them, and they never touch the hierarchy.\n\n```js\n// every tick, before findPaths:\nnav.setDynamicObstacles(crates.map((c) => ({ x: c.x, y: c.y, r: 0.57 })));\n\nnav.pushDynamicObstacles([fireZone]); // a temporary extra layer\nnav.popDynamicObstacles();            // removes the last pushed layer\nnav.dynamicLayers;                    // how many layers are on\n```\n\n`setDynamicObstacles` replaces everything, including pushed layers. Plain grid A* and the HPA corridor avoid moving obstacles, but plain HPA ignores them (see the modes below).\n\nA request can also carry its own `discs`, which are pushed only while that request searches, for example a detour around one threat:\n\n```js\nnav.request(bot.id, bot.pos, bot.goal, { discs: [{ x: enemy.x, y: enemy.y, r: 3 }] });\n```\n\nCall `setDynamicObstacles` / `pushDynamicObstacles` **before** you queue requests that carry discs in the same tick. They share one staging buffer, so the order is enforced and the wrong order throws.\n\n## Hierarchy (HPA*)\n\n```js\nnav.buildHierarchy({ cluster: 16, wideEntrance: 6 });\nnav.hierarchyStats; // { nodes, edges } — entrance nodes and directed edges, 0 before buildHierarchy\n```\n\n`buildHierarchy` splits the grid into `cluster × cluster` cell blocks and links their entrances. An entrance at least `wideEntrance` cells wide gets a node at each end instead of one in the middle. Long routes are then searched on that small graph and only refined at the cell level near the ends, which costs far fewer expansions than grid A* across a big map.\n\nThe hierarchy covers the static cells only. When they change (tracked fixtures move, `addBox`/`addDisc` are called, or you commit `base`), only the clusters that touch the changed cells are rebuilt, at the next sync. In the arena example a sliding gate costs about 0.1 ms per rebuild. Calling `buildHierarchy` again rebuilds everything, and requests in flight start over on the new hierarchy.\n\n## Requests and `findPaths`\n\n```js\n// During the tick. Nothing crosses into WASM yet.\nnav.request(bot.id, bot.pos, bot.target);                                     // plain A*\nnav.request(scout.id, scout.pos, flag, { mode: NAV_MODE.HPA });               // hierarchical, walls only\nnav.request(runner.id, runner.pos, base, { mode: NAV_MODE.HPA_CORRIDOR, maxExpanded: 50000 });\n\n// Once per tick, after world.step():\nfor (const r of world.findPaths(6000, 150)) {\n	if (r.status === NAV_STATUS.PATH) bots.get(r.id).follow(r.points);\n	else bots.get(r.id).pickAnotherGoal();\n}\n```\n\n| Mode | Same as | Sees | Use for |\n|---|---|---|---|\n| `NAV_MODE.GRID` | `NavGrid.findPath` | walls, moving obstacles, the request\'s `discs` and optional terrain weights | short hops, small grids, or a full-grid quality reference |\n| `NAV_MODE.HPA` | `NavHierarchy.findPath` | walls and optional terrain weights | long routes where moving things don\'t matter (strategic planning) |\n| `NAV_MODE.HPA_CORRIDOR` | `NavHierarchy.findPath(.., { dynamic: "corridor" })` | terrain weights and walls, then moving and request-local obstacles in the corridor | long routes that must dodge moving things |\n\nAn HPA or corridor request made before `buildHierarchy` returns `NO_HIERARCHY`.\n\n**Budget.** `world.findPaths(budget, minSlice = 0)` (or `nav.findPaths`) runs queued requests oldest first, until `budget` A* node expansions have been spent across the whole call. A request that runs out of budget keeps its search state and **continues next tick**, so a long route spreads over several ticks instead of causing a spike. `minSlice` gives every queued request at least that many expansions even after the budget is spent, so new requests are never starved by one huge search. Pass `Infinity` to finish everything now. `maxExpanded` (default 200 000) gives up on a single search, like the JS planner, and the request finishes with `NO_PATH`.\n\n**Results.** Each result is `{ id, status, expanded, length, points }`:\n\n- `id` is the number you passed to `request`. Ids are yours, so a sequence number per request makes it easy to drop a stale answer.\n- `status` is `NAV_STATUS.PATH`, `NO_PATH`, `NO_HIERARCHY`, or `BAD_REQUEST` (unknown mode). The exported `TERRAIN_UNSUPPORTED` value is retained for compatibility.\n- `points` are the waypoints after the start, ending at the goal, or at the free spot nearest to it when the goal is blocked. A blocked start is moved to the nearest free cell the same way.\n- `length` is the polyline length from the start through every point.\n- `expanded` counts the nodes this request expanded, over every slice and restart.\n\nOnly requests that finished in this call are returned. Unfinished ones carry over.\n\n**Managing the queue.**\n\n```js\nnav.cancel(id);        // drop one queued request (no result is reported)\nnav.clearRequests();   // drop all of them\nnav.queued;            // requests waiting in WASM (not counting ones staged since the last findPaths)\nnav.lastExpanded;      // nodes expanded by the last findPaths / findPath call\n```\n\nIf you re-plan an agent while its previous request is still in flight, either `cancel` the old id or ignore results whose id is no longer the agent\'s latest.\n\n**One path right now.** `nav.findPath(from, to, { mode, maxExpanded })` runs a single search to completion in its own WASM call and leaves the queue alone. It\'s handy in tools and tests, but in a game loop prefer the queue.\n\n## Allocation-free results\n\n`nav.findPathsRaw(budget, minSlice)` returns only the count of finished requests. Read them straight from `nav.out`:\n\n```js\nconst n = nav.findPathsRaw(6000);\nconst out = nav.out; // out[0] = count, then per result [id, status, expanded, length, nPoints, x0, y0, x1, y1, ...]\nfor (let k = 0, at = 1; k < n; k++) {\n	const id = out[at], status = out[at + 1], nPoints = out[at + 4];\n	for (let i = 0; i < nPoints; i++) follow(id, out[at + 5 + 2 * i], out[at + 6 + 2 * i]);\n	at += 5 + 2 * nPoints;\n}\n```\n\n`nav.results()` decodes the same view into objects. That is what `findPaths` returns.\n\n## Freeing\n\n`nav.destroy()` frees the grid, its hierarchy, tracking and queue. `world.clear()` keeps the grid but forgets the cleared bodies, so tracked cells free themselves at the next sync. A new `world.createNav` replaces the old grid, which you don\'t need to destroy first. Destroying the world frees everything.\n\n## Caveats\n\n- **Views are short-lived.** `nav.out`, `nav.base` and `nav.blocked` point into WASM memory. They are valid until the next nav call, or anything that can grow the heap. Re-read the property instead of keeping the array.\n- **Buffers never shrink.** Request, disc and result buffers grow to the largest batch you have used, and stay that size until the grid is destroyed. The same goes for the query buffers.\n- **Tracked moves apply lazily.** A moved door is in the grid only after the next `findPaths` / `syncStatic`. Paths planned before that still go through it, so re-plan the agents whose route crosses it (the arena example replans everyone when a gate starts or stops).\n- **HPA ignores moving obstacles.** Use `HPA_CORRIDOR` or `GRID` when they matter.\n- **Grid paths are not steering.** Paths keep `clearance` from walls and moving discs, but not from other agents. Agents still need local avoidance, which a batched [`queryRadiusBatch`](interaction-queries.md) makes cheap.\n\n## Performance\n\nOn the Saucers ctf map (400 × 400 cells, 150 routes over 150 m), native plain A* runs about 1.1–1.15× faster than the JS typed-array A* in V8. HPA and the HPA corridor run about 1.3× faster, and building the hierarchy is about 3× faster (about 11 ms vs 35 ms). The search is limited by heap and memory traffic, which V8 already handles well. The bigger gains come from batching: one crossing per tick (about 0.1 µs for an empty call), and time-sliced requests that spread the work across ticks. `scripts/nav-bench.mjs` reproduces these numbers.\n\n## Door Trials\n\nIn [Door Trials](showcase.html#door-trials), three agents approach from each side of a 1.10-unit opening. Each agent is 0.60 units wide and keeps its assigned destination. **Yield on** gives the first arrival the doorway until its body clears the exit. Waiting agents move aside to leave room for outgoing traffic.\n\nChoose **Yield off** to run the same queues with closest-approach steering alone. Amber rings mark agents touching near the doorway. **Reset trial** restarts the current setting. Run `node scripts/nav-arena-smoke.mjs` to compare arrivals, stalls, and direction reversals.\n\n## Grid Clearance\n\nIn [Grid Clearance](showcase.html#grid-clearance), the agent radius sets `clearance` on a fixed-resolution grid. Amber cells show where the planner rules out placing the agent\'s center. Increase the radius to close the shortcut, send the route through the wider gap, then close that gap too. The exact cutoff depends on the gap, the cell size, and the rasterization mode.\n',de=Object.freeze(Object.defineProperty({__proto__:null,default:le},Symbol.toStringTag,{value:"Module"})),ce=`# Body Types

In Gearbox2D, every body has a body type that determines how it interacts with the physics world. You can set the body type when creating an object using the \`type\` property.

## Available Body Types

### Rigid Body (Dynamic)
\`gearbox.bodyTypes.DYNAMIC_OBJECT\`

Dynamic bodies are fully simulated by the physics engine. They are affected by gravity, external forces, impulses, and collisions with other objects. This is the default type for most interactive objects like players, boxes, or debris.

\`\`\`typescript
const bodyId = nextId++;
const body = world.createBody({ id: bodyId, 
    x: 5, y: 5,
    mass: 1.0,
    type: gearbox.bodyTypes.DYNAMIC_OBJECT
});

body.createFixture({
    shape: gearbox.shapes.CIRCLE,
    radius: 0.5
});
\`\`\`

### Fixed Object (Static)
\`gearbox.bodyTypes.FIXED_OBJECT\`

Fixed objects have infinite mass and are immovable by the physics simulation. They do not respond to forces or impulses. They are typically used for static environment elements like ground, walls, or platforms. While they can be moved manually by setting their position, they do not have velocity-based movement.

\`\`\`typescript
const bodyId = nextId++;
const body = world.createBody({ id: bodyId, 
    x: 5, y: 9,
    type: gearbox.bodyTypes.FIXED_OBJECT
});

body.createFixture({
    shape: gearbox.shapes.AABB,
    width: 10, height: 1
});
\`\`\`

### Kinematic Object
\`gearbox.bodyTypes.KINEMATIC_OBJECT\`

Kinematic objects are a hybrid between dynamic and fixed objects. Like fixed objects, they have infinite mass and are unaffected by forces or collisions. However, they can have velocity and will move based on that velocity. This makes them ideal for moving platforms, elevators, or character-controlled objects that should "push" other objects without being pushed back.

\`\`\`typescript
const bodyId = nextId++;
const body = world.createBody({ id: bodyId, 
    x: 2, y: 5,
    vx: 2.0, // Moves horizontally
    type: gearbox.bodyTypes.KINEMATIC_OBJECT
});

body.createFixture({
    shape: gearbox.shapes.BOX,
    width: 2, height: 0.5
});
\`\`\`

## Sensors vs. Body Types

It is important to distinguish between **Body Types** (which define movement behavior) and **Sensors** (which define collision response).

A **Sensor** is a property of a **Fixture**, not a body type. This allows you to attach sensors to any type of body:
- **Static Sensor:** A fixed trigger zone (Fixed Body).
- **Moving Sensor:** An elevator or platform trigger (Kinematic Body).
- **Attached Sensor:** A vision cone or proximity alert attached to a player (Dynamic Body).

To create a sensor, set the \`isSensor\` property to \`true\` on the fixture options.

### Example: Static Trigger Zone
\`\`\`typescript
const bodyId = nextId++;
world.createBody({ id: bodyId, 
    x: 5, y: 5,
    type: gearbox.bodyTypes.FIXED_OBJECT,
}).createFixture({
    shape: gearbox.shapes.CIRCLE,
    radius: 2.0,
    isSensor: true // This fixture will trigger events but not block movement
});
\`\`\`

### Example: Attached Vision Cone
\`\`\`typescript
const player = world.createBody({ id: nextId++, 
    x: 5, y: 5,
    type: gearbox.bodyTypes.DYNAMIC_OBJECT
});

// Physical body
player.createFixture({
    shape: gearbox.shapes.CIRCLE,
    radius: 0.5
});

// Vision cone (sensor)
player.createFixture({
    shape: gearbox.shapes.BOX,
    width: 4, height: 2,
    localX: 2.5, // Positioned in front of the player
    isSensor: true
});
\`\`\`
`,he=Object.freeze(Object.defineProperty({__proto__:null,default:ce},Symbol.toStringTag,{value:"Module"})),ue=`# Body Lifecycle

Understanding the lifecycle of a \`Body\` is crucial for efficient simulation management. This page covers how objects are created, updated during the simulation loop, transitioned into sleep states, and eventually removed.

## Creation

Bodies are instantiated using the \`world.createBody()\` method. You can create a body with an initial shape, or add fixtures later using \`body.createFixture()\`.

### Engine Capacity Limits

To achieve maximum performance via SoA and WASM SIMD, Gearbox2D uses a fixed-capacity memory model. Each \`World\` instance has the following limits:

*   **Maximum Bodies**: 10,000
*   **Maximum Fixtures**: 10,000

Attempting to create more objects than these limits will result in an error. If your application requires more objects, consider using multiple \`World\` instances to partition your simulation.

### Atomic Creation
You can provide an array of fixtures during body creation.

\`\`\`typescript
const obj = world.createBody({ id: id, 
    x: 10,
    y: 20,
    type: gearbox.bodyTypes.DYNAMIC_OBJECT,
    fixtures: [
        { shape: gearbox.shapes.CIRCLE, radius: 1, localX: -1 },
        { shape: gearbox.shapes.CIRCLE, radius: 1, localX: 1 }
    ]
});
\`\`\`

### Runtime Additions
Fixtures can also be added to an existing body.

\`\`\`typescript
const fixture = obj.createFixture({
    shape: gearbox.shapes.BOX,
    width: 2,
    height: 0.5,
    restitution: 0.8
});
\`\`\`

> **Note on Concave Polygons**: When you add a concave polygon fixture, Gearbox2D decomposes it into multiple convex pieces internally. However, \`createFixture\` will still return a **single proxy Fixture object**. This proxy manages all the internal pieces transparently.

Upon creation, the engine:
1. Allocates space in the **Live Data Buffers**.
2. Computes the initial **AABB** (Axis-Aligned Bounding Box).
3. Inserts the fixture(s) into the **BVH** (Bounding Volume Hierarchy) for spatial tracking.

## Simulation Step (Integration)

Each time \`world.step()\` is called, every active (awake) object undergoes a movement update:

1.  **Impulse Application**: Any impulses applied during the frame are integrated into the velocity.
2.  **Force Integration**: Forces (including gravity and damping) are converted into acceleration and added to the velocity.
3.  **Position Update**: The object's position is updated based on its current velocity and the time step ($dt$).
4.  **AABB Update**: If the object moved significantly, its AABB is recomputed and its position in the BVH is updated.

## Sleeping and Waking

To maintain high performance with large numbers of objects, Gearbox2D implements an automatic "sleep" mechanism.

### Automatic Sleeping
An object will automatically enter a sleep state if its activity remains below certain thresholds for a sustained period (default is 1 second).

- **Velocity Threshold**: Linear velocity must be below \`0.005\`.
- **Angular Velocity Threshold**: Rotational speed must be below \`0.005\`.

When an object sleeps:
- It is no longer included in the kinematics integration step.
- Its AABB is "shrink-wrapped" to its exact bounds to minimize unnecessary collision checks.
- It is flagged in the data buffer with the \`IS_SLEEPING\` bit.

### Waking Up
An object is "woken up" when:
- It is hit by another active object.
- An impulse or force is applied via \`applyForce()\` or \`applyImpulse()\`.
- A property like \`x\`, \`y\`, or \`vx\` is changed via the JavaScript API.
- When an object wakes up, it automatically wakes up all objects it is currently in contact with.

### Manual Sleep Control
While Gearbox2D handles sleeping automatically, you can also take manual control of an object's state:

- **\`body.sleep()\`**: Immediately puts the object to sleep, zeroing out its velocity and removing it from the active simulation loop.
- **\`body.wakeUp()\`**: Wakes the object up if it was sleeping.
- **\`body.forceWakeUp()\`**: Wakes the object up and resets its internal sleep timer to zero, ensuring it stays awake for at least another full \`sleepTimeRequired\` period (even if it's not moving).

### Configuration
You can fine-tune how an object sleeps using these properties:

- **\`canSleep\`**: Set to \`false\` to prevent an object from ever entering a sleep state automatically. Useful for player characters or important dynamic elements.
- **\`sleepTimeRequired\`**: The amount of time (in seconds) an object must stay below the movement thresholds before it falls asleep. Default is \`1.0\`.

## Removal

When an object is no longer needed, it must be removed from the world.

\`\`\`typescript
world.removeObject(obj.id);
\`\`\`

During removal, the engine:
1. Removes all associated fixtures from the **BVH**.
2. Destroys any **Joints** connected to the body.
3. Clears contact tracking state.
4. Reorganizes the **SoA (Structure-of-Arrays)** buffers using a **swap-and-pop strategy** for $O(1)$ removal. This ensures that live data remains contiguous for efficient SIMD processing.

> **Warning**: After calling \`removeObject()\`, any JavaScript \`Body\` and \`Fixture\` wrappers pointing to the removed object or the one that was swapped into its place are **automatically updated** by the engine. However, you should avoid storing stale references to objects you've explicitly removed.
`,pe=Object.freeze(Object.defineProperty({__proto__:null,default:ue},Symbol.toStringTag,{value:"Module"})),me=`# Object Properties

This page provides a detailed reference for the properties you can set on **Bodies** and **Fixtures** in Gearbox2D.

## Body Properties

Body properties define the state and movement of an object in the world.

### Position & Rotation
- \`x\`, \`y\`: The current position of the body's center of mass.
- \`r\`: The current rotation of the body in radians.

### Velocity
- \`vx\`, \`vy\`: Linear velocity in world units per second.
- \`vr\`: Angular velocity in radians per second.

### Mass & Inertia

A dynamic body normally gets its mass from the sum of its fixture masses (density times area). Assigning a positive \`body.mass\` in JavaScript or calling \`Body::setMass\` with a positive value in C++ overrides the total immediately. A positive mass at creation has the same effect.

While the override is active, changing a fixture’s density keeps the total mass fixed. The engine recalculates the center of mass and rotational inertia using the fixtures’ relative masses and scales the inertia to the overridden total. With no positive fixture mass, the override still determines the linear impulse response and the angular impulse response is zero.

Assign zero or a negative mass to clear the override. Mass and inertia immediately reflect the current fixture densities and follow subsequent density edits. Fixed and kinematic bodies ignore mass assignments.

### Damping
- \`linearDamping\`: Applies a force proportional to world-space velocity. Defaults to 0.05.
- \`angularDamping\`: Simulates rotational friction (0.0 to 1.0).

### Aerodynamics

Set \`aerodynamics: true\` on a dynamic body to generate drag from its exposed shape. The defaults are 1 m of out-of-plane depth and a drag coefficient of 1. Passing only \`depth\` or \`dragCoefficient\` also selects automatic geometry, as does \`surfaces: "auto"\`. Depth must be positive. The coefficient is a nonnegative, developer-set multiplier shared by the body’s surfaces. Shape affects the load through surface area, orientation, and position. Aerodynamics replaces linear damping while enabled. Call \`body.setAerodynamics(false)\` to restore the body's configured linear damping. Angular damping is independent.

\`\`\`typescript
world.setAir({ velocity: { x: 12, y: 0 }, density: 1.225 });
const plate = world.createBody({
    shape: gearbox.shapes.BOX, width: 4, height: 0.2, mass: 2,
    aerodynamics: true,
});
plate.setAerodynamics({ depth: 0.4, dragCoefficient: 1.1 });
\`\`\`

For generated surfaces, each substep samples air velocity and density along the outline. A windward sample feels a normal force proportional to \`0.5 * density * dragCoefficient * area * normalSpeed²\`. Its area is its share of outline length times depth. The local speed includes rotation, so the total force can turn an asymmetric body or slow a spinning plate. The center of pressure can move as wind or orientation changes. The off-center drag example shows how shifting ballast inside a box changes its turning response in the same wind. [Run Off-center drag](showcase.html#off-center-drag)

Enable [waterline drag](planned-fluid-dynamics.md#crossing-the-waterline) with \`world.setWater({ surfacePoint, drag: true })\` to apply water pressure on submerged portions of automatic surfaces. Buoyancy is independent.

#### Tangential resistance

Use \`body.setAerodynamics({ shearCoefficient: 0.01 })\` to resist sliding along each surface. The dimensionless coefficient defaults to zero and must be finite and nonnegative. The example value is illustrative. Calibrate it for the intended fluid and speed range. If an existing drag coefficient already includes skin friction, revisit it when adding shear.

Shear opposes local tangential slip on both windward and trailing surfaces. Before finite-step scaling its magnitude is \`0.5 * density * shearCoefficient * area * slipSpeed²\`. A spinning disk slows even though normal pressure produces no torque. Set \`dragCoefficient: 0\` to isolate shear and disable angular damping when measuring spin decay. Pressure and shear share a timestep correction to prevent energy gain in still fluid.

Generated surfaces use the same shear coefficient in air and water when waterline drag is enabled. Manual plates apply shear once over their stated area in air. Explicit silhouettes and proxies reject positive shear. Automatic geometry that falls back to silhouette drag for a solid AABB has no shear until surface geometry is available again.

#### Automatic geometry

- Boxes, polygons, circles, ellipses and capsules can share a body. Automatic drag samples the exterior of their solid union. Internal seams, enclosed ballast, sealed cavities, points and sensors add no area. Disconnected outlines and open recesses are included. By default each sample sees the prescribed wind independently, even behind another surface. Other bodies also leave the wind unchanged.
- Curved compounds use locally refined chords to locate exposed intervals, then sample positions and normals on the curves. Gaps or overlaps near float-coordinate precision can change topology. Radial pressure produces zero torque on a disk centered at the center of mass.
- **Migration for curved compounds.** Automatic drag now produces torque and costs more, especially on the first step after geometry edits. For the previous center-applied model, select \`surfaces: "silhouette"\`. A solid world-aligned AABB still selects that model for the whole body.
- Body translation and rotation reuse the cached local geometry. Fixture setters invalidate it, and the next substep rebuilds once after a batch of changes. Depth and coefficient edits reuse the samples. After changing geometry or sensor flags through raw WASM buffers, call \`body.invalidateAerodynamicGeometry()\` before stepping.

#### Geometric self-shielding

Use \`body.setAerodynamics({ selfShielding: true })\` to shelter parts of an automatic outline behind other edges of the same body. This is useful for open recesses, narrow gaps and separated panels. The engine traces upstream along each point’s fluid-relative motion, including spin, and integrates normal pressure and torque over the exposed segments. A convex outline keeps the existing fast path. Shape edits rebuild the blocker cache. Turning or translating reuses it.

This option models direct exposure with the geometry frozen at the current instant. It assumes complete shelter regardless of gap distance. It leaves tangential shear and other bodies alone. It does not predict wake recovery, reversed pressure or turbulence. Speed curves apply at local sample speeds. Set the option to false or omit it to resume independent pressure.

Boxes, polygons, disks, ellipses and capsules can share a shielded body. Curved compounds approximate shadow boundaries with short chords and vary the pressure normal along each chord. Small openings and grazing shadows can be sensitive to this approximation. Building and evaluating blockers costs more on detailed outlines. With grid air, each exposed point uses its local wind and density. The upstream ray stays straight even if the wind changes farther along it. Fine grids cost more when an edge crosses many cells. With water drag, both the receiver and blockers are clipped to the same medium. A dry surface cannot shelter a submerged one. Wet pressure uses the current and ignores airspeed curves. Shear remains independent of visibility. Hydrostatic buoyancy alone works with shielding. Authored plates, wings and explicit silhouettes reject this option.

Shielding stops at the body boundary, even for bodies connected by joints. Large curved compounds can be expensive to rotate and especially to rebuild. Batch fixture edits before stepping. Detailed outlines share a body-local blocker hierarchy that survives rotation. Small outlines cache projected blockers directly.

#### Advanced drag definitions

Use \`body.setAerodynamics({ surfaces: "silhouette" })\` for drag through the center of mass. This mode samples wind once per substep and opposes air-relative velocity. Its drag area is the width perpendicular to the flow times depth. With fixture geometry, that width spans the outermost solid projections, including gaps. An explicit proxy also selects this model, for example \`{ proxy: { shape: "capsule", width: 1, height: 4 } }\`. Box, ellipse and vertical capsule proxies take full dimensions. A circle takes a diameter.

To place drag surfaces yourself, supply a nonempty list. The list replaces automatic geometry. Each plate supplies its own area, so omit the body-wide \`depth\` and \`proxy\` options. Positions are body-local offsets from the current center of mass, \`normalAngle\` is in radians from local +x, and \`area\` is in m² including depth. Each authored plate feels flow from either side. Overlapping authored plates each contribute their own force.

\`\`\`typescript
body.setAerodynamics({
    surfaces: [{ x: 0.6, y: 0, normalAngle: Math.PI / 2, area: 1.6 }],
});
body.setAerodynamics(true); // Resume automatic geometry.
\`\`\`

#### Lifting surfaces

Use \`wings\` for a glider with an authored lift and drag curve (a polar). Wings replace **all** automatic pressure, plate and shear loads on that body. Include fuselage resistance in your coefficients or add a separate drag-only wing. Buoyancy remains independent. Wings sample air even underwater. Use automatic surfaces for waterline pressure.

\`\`\`typescript
// Illustrative symmetric polar. Add samples near stall for finer control.
const polar = [
    [-180, 0, 0.08], [-90, 0, 1.4], [-25, -0.5, 0.35], [-14, -1.1, 0.08],
    [0, 0, 0.02], [14, 1.1, 0.08], [25, 0.5, 0.35], [90, 0, 1.4],
].map(([degrees, lift, drag]) => ({ angle: degrees * Math.PI / 180, lift, drag }));

body.setAerodynamics({ wings: [
    { x: 0, y: 0, area: 2, chordAngle: 0.08, polar },
    { x: -1.2, y: 0, area: 0.3, polar },
] });
\`\`\`

Each wing samples wind and rotational motion at its body-local center of pressure \`(x, y)\` in metres from the center of mass. Use positive reference \`area\` in m². The forward chord points along local +x by default. Rotate it by \`chordAngle\` radians. Angle of attack is the signed angle **from the point's air-relative velocity to the forward chord**. Positive lift turns that velocity toward its positive perpendicular \`(-vy, vx)\`. For motion along +x this means +y. Check your screen's y convention when authoring the curve.

Provide at least two samples in strictly increasing radians from −π inclusive to π exclusive. The engine copies them and interpolates linearly, wrapping from the last to the first through reverse flight. Include broadside and reverse samples for tumbling. Lift is signed, drag is nonnegative and both are dimensionless. Each multiplies half the air density times reference area times squared relative speed. A falling lift coefficient beyond its peak models static stall. There is no built-in stall angle or history. The finite-step update couples all wings to preserve energy under pure lift in uniform air within rounding. Check timestep sensitivity on light, fast-turning bodies.

#### Speed-dependent coefficients

Add a \`speedCurve\` to any aerodynamic definition. This illustrative game curve increases drag near Mach 1. Supply your own measurements for the shape and atmosphere.

\`\`\`typescript
world.setAir({ density: 1.2, speedOfSound: 340 });
body.setAerodynamics({
    speedCurve: {
        unit: "mach",
        points: [
            { speed: 0.7, drag: 1 },
            { speed: 1.05, drag: 1.8 },
            { speed: 1.4, drag: 1.3 },
        ],
    },
});
\`\`\`

Use \`unit: "m/s"\` for airspeed directly. Mach divides local airspeed by \`speedOfSound\` in m/s, a positive atmosphere-wide value for uniform or grid air. It defaults to 343 m/s unless you supply temperature or pressure for uniform air. Speed includes spin and local wind at each surface. Silhouettes use the center of mass.

Supply at least two strictly increasing nonnegative speeds. Each point has optional nonnegative \`drag\` and \`lift\` multipliers, both defaulting to one. Drag scales air pressure and shear, or wing drag. Lift scales signed wing lift. The engine copies the table, interpolates linearly and holds the endpoints. Water loads keep their original coefficients. Replacing aerodynamics without a curve restores constant multipliers.

Place more samples near rapid changes. Check that a substep does not skip a narrow peak. All surfaces share one table, so this model cannot shift stall angle with speed or predict shock waves.

#### Temperature and pressure

For uniform dry air, pass temperature in °C and **absolute** pressure in Pa. The engine calculates density and sound speed once when you set the air. The same helper is available for readouts and unit conversions.

\`\`\`ts
import { uniformAirProperties } from "gearbox2d";

const air = { temperatureC: 15, pressurePa: 101325 };
world.setAir(air);
const { density, speedOfSound } = uniformAirProperties(air);
// About 1.225 kg/m³ and 340.3 m/s
\`\`\`

Supplying either input enables the dry ideal gas model. The other defaults to 15 °C or 101325 Pa. Temperature must exceed −273.15 °C and pressure must be nonnegative. Explicit \`density\` and \`speedOfSound\` independently override derived values. Omitting both atmospheric inputs preserves the original defaults. Grids still take density per sample and one shared sound speed.

For absolute temperature T in kelvin, density is pressure divided by 287.05 T and sound speed is √(1.4 × 287.05 T). At fixed temperature, lower pressure reduces drag while the Mach peak stays at the same speed. A curve authored in m/s stays fixed unless you convert its points again. The model omits humidity and changes in gas composition. [Try Crossing Mach 1](showcase.html#drag-rise).

#### Wind and density

Air defaults to still air at 1.225 kg/m³. Set \`world.setAir({ density: 0 })\` for vacuum. Replace the air definition between steps to change wind over time. For a spatially varying atmosphere, supply a grid:

\`\`\`typescript
world.setAir({
    origin: { x: 0, y: 0 }, spacing: 100, columns: 2, rows: 1,
    samples: new Float32Array([12, 0, 1.225, 20, 0, 0.8]),
});
\`\`\`

The grid stores triples of world-space x velocity, y velocity and density. The first sample is at the origin. Columns advance along +x, rows along +y. WASM copies the data on update and interpolates bilinearly at each sampling point, clamping to edge values outside the grid. World clear resets the air to its default.

### Buoyancy

Enable \`buoyancy: true\` on a dynamic body and call \`world.setWater({ surfacePoint: { x: 0, y: 5 } })\` to float it in flat water. Optional depth and hull settings describe its displaced volume. [Units, geometry, and runtime API](planned-fluid-dynamics.md#flat-water)

### Sleep Configuration
- \`canSleep\` (boolean): Whether the body can automatically go to sleep when inactive.
- \`isSleeping\` (boolean, read-only): Returns \`true\` if the body is currently in a sleep state.
- \`sleepTimeRequired\` (number): The number of seconds of inactivity required before the body sleeps. Default is \`1.0\`.

---

## Fixture Properties

Fixture properties define the physical behavior of a body's shape.

### Restitution (Bounciness)
\`restitution\`: A value typically between \`0.0\` and \`1.0\`.
- \`0.0\`: Perfectly inelastic collision (no bounce).
- \`1.0\`: Perfectly elastic collision (full bounce).
- Values greater than \`1.0\` are possible and will result in objects gaining energy during collisions.

### Friction
- \`staticFriction\`: Resistance to starting motion between two surfaces.
- \`kineticFriction\`: Resistance to maintaining motion between two surfaces.

Friction is typically set between \`0.0\` (perfectly slippery) and \`1.0\` (high friction). When two fixtures collide, each coefficient is mixed independently using the geometric mean of the two fixture values: mixed static friction is \`sqrt(staticFriction_A × staticFriction_B)\`, and mixed kinetic friction is \`sqrt(kineticFriction_A × kineticFriction_B)\`.

### Density
\`density\`: Used for automatic mass and inertia calculations.
The mass of a fixture is calculated as \`density * area\`. A density of \`1.0\` is recommended for standard objects.

### Sensor Mode
\`isSensor\`: A boolean property.
If \`true\`, the fixture will still trigger collision events but will **not** produce a physical response (objects will pass through it).

\`\`\`typescript
const fixture = body.createFixture({
    shape: gearbox.shapes.CIRCLE,
    radius: 0.5,
    isSensor: true,
    restitution: 0.5,
    density: 1.0
});
\`\`\`

---

## Property Synchronization for Concave Polygons

When a concave polygon is added to a body, it is internally decomposed into multiple convex sub-fixtures. To ensure a consistent user experience, Gearbox2D automatically synchronizes properties across all these sub-fixtures.

When you modify a property on a proxy fixture (the \`Fixture\` object returned by \`createFixture\` for a concave polygon), the engine:
1.  **Iterates** through all internal sub-fixtures.
2.  **Updates** the corresponding property in the Live Data Buffers for each sub-fixture.
3.  **Refreshes** internal C++ state if necessary (e.g., updating the sensor flag in the core engine).

This ensures that the entire concave shape behaves as a single cohesive unit, with uniform friction, restitution, and density across all its parts.

### Example: Updating a Concave Shape
\`\`\`typescript
const star = world.createBody({ id: nextId++,  x: 0, y: 0 });
const starFixture = star.createFixture({
    shape: gearbox.shapes.POLYGON,
    vertices: gearbox.polygon.makeStar(5, 1.0, 0.4)
});

// Setting restitution on the proxy fixture updates all internal pieces
starFixture.restitution = 0.8;
starFixture.staticFriction = 0.5;
\`\`\`

## Common Options

When creating a **Body**, **Fixture**, or **Joint**, you can pass an optional \`id\` property within the configuration object.

| Property | Type | Description |
| :--- | :--- | :--- |
| \`id\` | \`number\` | (Optional) A unique ID for tracking, lookups, and identifying objects in event handlers. |

For more information on how IDs are managed, see [ID Management in the World Object](architecture-world.md#id-management).
`,ye=Object.freeze(Object.defineProperty({__proto__:null,default:me},Symbol.toStringTag,{value:"Module"})),ge=`# Performance Optimizations

Gearbox2D achieves high performance through several key architectural choices. This document provides an overview of the core technologies that make it fast.

## WebAssembly (WASM) & C++

The core physics engine is written in performance-critical C++ and compiled to **WebAssembly (WASM)**. This allows the engine to run at near-native speeds directly in the browser, bypassing the traditional overhead of JavaScript's garbage collection and dynamic typing.

## Structure-of-Arrays (SoA) Data Layout

Unlike traditional physics engines that use an **Array-of-Structures (AoS)** layout (where each object is a single struct containing its properties), Gearbox2D uses a **Structure-of-Arrays (SoA)** layout.

### Why SoA?
In an AoS layout, properties like \`x\` and \`y\` are interleaved with other data like \`mass\` or \`damping\`. This often results in "cache misses" when the CPU performs a global operation (like updating all positions).

In Gearbox2D's SoA layout:
- All \`x\` coordinates are stored in one contiguous array.
- All \`y\` coordinates are stored in another contiguous array.
- All \`vx\` (velocity) components are stored together, and so on.

### Benefits:
1.  **Cache Locality**: When the engine updates positions, it reads from a contiguous block of memory, which the CPU can pre-fetch into its cache extremely efficiently.
2.  **Zero-Copy Memory Access**: This layout allows the TypeScript API to create \`TypedArray\` views directly over specific property arrays, enabling zero-copy state access.
3.  **SIMD Readiness**: This is the primary requirement for efficient SIMD processing.

## WASM SIMD (Single Instruction, Multiple Data)

Gearbox2D leverages **WASM SIMD** (Single Instruction, Multiple Data) to perform 4-way parallel processing on compatible browsers.

### How it works:
Instead of processing objects one-by-one, the engine's global integrators use 128-bit SIMD registers to process **four objects simultaneously** in a single CPU instruction.

*   **Vectorized Position Integration**: Updates the \`x\` and \`y\` of 4 bodies at once.
*   **Vectorized Velocity Integration**: Applies gravity and damping to 4 bodies at once.

### Performance Impact:
Global kinematics and integration passes see up to a **4x performance increase** when SIMD is enabled. This allows the engine to handle thousands of dynamic objects while maintaining a smooth 60fps.

## Multi-Threaded Island Solving

Gearbox2D uses a sophisticated multi-threaded solver for resolving collisions and joints.

1.  **Island Partitioning**: The engine identifies independent "islands" of objects that are in contact.
2.  **ThreadPool Processing**: These islands are distributed across multiple Web Worker threads.
3.  **Lock-Free Synchronization**: Independent islands are solved in parallel without the need for expensive cross-thread locks.

## Spatial Partitioning: BVH

For broad-phase collision detection, Gearbox2D uses a high-performance **Bounding Volume Hierarchy (BVH)**. This spatial index allows the engine to quickly discard thousands of object pairs that are too far apart to collide, focusing the expensive narrow-phase calculations only on objects that are likely to be interacting.
`,fe=Object.freeze(Object.defineProperty({__proto__:null,default:ge},Symbol.toStringTag,{value:"Module"})),be=`# Performance Tips

Gearbox2D is designed for high-performance physics, but how you use the engine can significantly impact your application's frame rate and stability. Follow these best practices to get the most out of the engine.

## 1. World Recycling (Scene Management)

Creating and destroying worlds is an expensive operation that involves allocating memory on the WebAssembly heap.

*   **Tip**: Instead of creating a \`new gearbox.createWorld()\` every time you change a level, use \`world.clear()\`.
*   **Benefit**: This reuses the same memory pool and avoids the overhead of WASM memory allocation and fragmentation.

## 2. Batch State Access

Accessing object properties (like \`body.x\`) is fast, but doing it thousands of times per frame in a tight loop still carries some JavaScript overhead.

*   **Tip**: If you need to iterate over all bodies for custom logic or rendering, use the shared buffers directly (\`world.liveBodyFloatData\`).
*   **SoA Advantage**: Because of the **Structure-of-Arrays (SoA)** layout, all \`x\` positions are stored contiguously, followed by all \`y\` positions, etc. This makes it extremely fast to upload specific properties to a GPU or process them in bulk.
*   **Tip**: Use \`world.iterateBodies(callback)\` for a cleaner but slightly slower alternative to direct buffer indexing.

## 3. SIMD-Friendly Scenes

Gearbox2D uses **WASM SIMD** to accelerate global integration and kinematics passes.

*   **Strategy**: To get the most out of SIMD, prefer many simple objects over a few extremely complex ones.
*   **How it works**: The engine's global integrators process bodies in batches of 4. Contiguous, active bodies in the SoA buffers benefit the most from these vectorized operations.
*   **Benefit**: Vectorized position and velocity integration can be up to 4x faster than traditional scalar loops.

## 3. Solver Iterations

The stability of your simulation depends on how many iterations the constraint solver performs.

*   **Tip**: If your simulation feels "mushy" or stacks are collapsing, increase the step frequency (e.g., \`1/120\`) rather than just cranking up solver iterations.
*   **Balance**: Higher iterations improve stability but increase CPU usage linearly.

## 4. Sleeping Objects

Physics engines spend most of their time checking collisions between objects that aren't even moving.

*   **Tip**: Ensure objects that have come to rest are marked as "Sleeping". Gearbox2D handles this automatically by default.
*   **Benefit**: Sleeping bodies are skipped during the most expensive parts of the physics loop, allowing for much larger worlds.

## 5. Collision Filtering

Reducing the number of collision checks is the most effective way to optimize large simulations.

*   **Tip**: Use \`categoryBits\` and \`maskBits\` to prevent collision checks between objects that you know should never interact (e.g., bullets and the player who fired them).
*   **Benefit**: This reduces the workload on both the Broad Phase (BVH) and Narrow Phase solvers.

## 6. Shape Selection

Different shapes have different performance costs:

*   **POINT**: Fastest (essentially zero cost).
*   **CIRCLE**: Very fast (simple distance check).
*   **AABB**: Fast (axis-aligned checks only).
*   **BOX**: Slower (requires full SAT or GJK/EPA resolution).

**Strategy**: Use \`CIRCLE\` or \`AABB\` fixtures for simple collision logic whenever possible, reserving \`BOX\` for objects where rotation-aligned collision is essential.
`,ve=Object.freeze(Object.defineProperty({__proto__:null,default:be},Symbol.toStringTag,{value:"Module"})),we=`# Continuous Collision Detection (Planned)
TODO

`,xe=Object.freeze(Object.defineProperty({__proto__:null,default:we},Symbol.toStringTag,{value:"Module"})),Ae=`# Aerodynamics and buoyancy

Gearbox2D applies both models as optional external loads during velocity integration. Enabling aerodynamics generates drag surfaces from the exposed outline of supported bodies. Local wind and surface motion determine force and torque. Alternatives include center-applied silhouette drag, manual plates and [authored wings with lift, drag and static stall](objects-properties.md#lifting-surfaces). Hydrostatic buoyancy depends on the volume of water a hull displaces, including at rest. A body can opt into either or both.

For a vehicle validation example, compare a steady glider’s horizontal range per metre of descent with its lift-to-drag ratio. For water entry, vary the starting height slightly and compare momentum changes over the same time window. A flat face crossing all at once makes peak load sensitive to the exact step of impact.

## Interactive examples

- [Homebound · Island Post](showcase.html#homebound) simulates a cat courier’s flight from liftoff to splashdown. Steer with A/D, the arrow keys or touch. Press Space or tap STAGE for ignition, engine cutoff, booster separation, capsule release, drogue deployment and main canopy deployment. Fuel consumption changes the booster mass. Excessive sideways air loads can break the stack apart. Each canopy is a rigid drag surface on two distance joints. A gentle splashdown releases the canopy and leaves the capsule floating in the current. Time warp runs extra fixed steps.

- [Rotor field](showcase.html#rotor-field) stress-tests up to 1,800 hinged rotors in alternating bands of wind. Reverse the flow or switch self-shielding off. The rotor panel measures time inside the physics step separately from drawing. Throughput includes frame overhead. Above the frame budget the demo limits catch-up to two fixed steps per frame and drops excess elapsed time.
- [Self-shielding](showcase.html#self-shielding) compares two packed frames in reversing wind. Hold them upright for a matched comparison or release them to see how the measured force and torque change as they turn.
- [Trim and stall](showcase.html#trim-glider) follows a two-wing glider. Change tail trim and compare angle of attack, speed and height loss.
- [Tumbling float](showcase.html#current-float) drops a rotating compound body into a current. Change surface shear and watch the submerged centroid move during entry.
- [Crossing Mach 1](showcase.html#drag-rise) compares constant drag with an illustrative speed curve. Adjust dry air temperature and absolute pressure to replay the launch. Switching between Mach and m/s converts the curve using the current sound speed.

## Flat water

\`\`\`typescript
world.setGravity(0, 9.81);
world.setWater({ surfacePoint: { x: 0, y: 5 }, density: 1000 });

const box = world.createBody({
    x: 3, y: 4.75, mass: 500,
    shape: gearbox.shapes.BOX, width: 2, height: 1,
    buoyancy: { depth: 1 },
});
world.step();
const { area, volume, center } = box.submersion;
\`\`\`

The surface passes through the world-space point and is perpendicular to world gravity. Water fills the gravity-facing half-plane. Density defaults to 1,000 kg/m³. Out-of-plane depth defaults to 1 m. Each velocity substep applies the weight of displaced fluid, opposite world gravity, at the centroid of the submerged area. Body gravity scale controls body weight independently. With zero gravity the water plane has no defined down direction and the sample is empty.

In the example, the box displaces 0.5 m³ at a draft of 0.25 m. A tilted box develops torque as its submerged centroid moves sideways. Full immersion gives constant displacement in uniform-density water. Water drag is optional and independent of displacement.

## Crossing the waterline

\`\`\`typescript
world.setWater({
    surfacePoint: { x: 0, y: 5 },
    drag: true,
    velocity: { x: 1.5, y: 0 },
});
box.setAerodynamics(true);
\`\`\`

With \`drag: true\`, automatic pressure surfaces above the plane sample the atmosphere. Below it they use the water density and uniform current (world m/s, zero by default). The same pressure coefficient, optional [shear coefficient](objects-properties.md#tangential-resistance) and aerodynamic depth apply in both media. Set air density to zero for water resistance alone. Enable buoyancy separately for flotation, usually with the same depth. An explicit buoyancy hull changes displacement only.

Straight faces split at the waterline, so the center of pressure moves during oblique entry and emergence. Independent curved samples use their submerged angular fraction and retain the sampled normal and lever. With [geometric self-shielding](objects-properties.md#geometric-self-shielding), pressure on nonconvex or disconnected outlines clips both receiving and blocking segments to the same medium. Curved pressure then uses short chords with varying normals. Shear keeps independent samples. Rays stop at the interface. A flat face exactly parallel to the waterline changes medium all at once, with a coincident face treated as dry. Fast crossings can be sensitive to timestep. The model omits impact slamming, added mass, waves and feedback into the fluid.

Only automatic outlines have the geometry required to split surfaces. Authored point plates, silhouettes, proxies and the AABB fallback retain air-only drag. Calling \`setWater\` without \`drag: true\`, clearing water, setting density to zero or using zero world gravity restores air-only drag.

## Displacement shapes and runtime edits

Set \`buoyancy: true\` for a dynamic body with one solid box, axis-aligned box, convex polygon, circle, ellipse or capsule. Points and sensors contribute zero displacement. An empty body may enroll before its fixture is added. Dimensions and sensor edits refresh automatic displacement. If later edits leave multiple solid pieces, automatic displacement pauses until there is a single piece again or an explicit hull is supplied.

Use a body-local convex outline for a compound collider, a hollow hull, or a collision shape that decomposes into multiple pieces. Supply 3–8 distinct vertices in boundary order, in either winding. Collinear vertices along a side are supported. Coordinates are relative to the body's current center of mass.

\`\`\`typescript
box.setBuoyancy({ depth: 1.5, hull: [
    { x: -1, y: -0.4 }, { x: 1, y: -0.4 },
    { x: 0.7, y: 0.4 }, { x: -0.7, y: 0.4 },
] });
\`\`\`

\`body.submersion\` returns the most recent physics sample, with area in m², volume in m³ and centroid in world metres. An empty sample has zero area and volume and a null center. The centroid corresponds to the pose at force evaluation, before position integration. Read it on demand for UI or diagnostics.

Call \`body.clearBuoyancy()\` to remove enrollment, \`world.setWater(...)\` to replace the surface or density, and \`world.clearWater()\` to remove the water while keeping body enrollment. World clear resets both. A world with no active water/body pair takes the existing velocity path.

[Wind and drag API](objects-properties.md#aerodynamics)
`,Se=Object.freeze(Object.defineProperty({__proto__:null,default:Ae},Symbol.toStringTag,{value:"Module"})),Te=`# Supported Shapes & Geometry

In Gearbox2D, geometry is defined using **Fixtures**. A single **Body** can have multiple fixtures attached to it, allowing you to create complex composite shapes.

## Fixtures vs. Bodies

- **Body**: Represents a physical object in the world with a position, rotation, and velocity. It handles the integration of forces and movement.
- **Fixture**: Defines the shape, density, and friction of a part of a body. A body's total mass and inertia are calculated based on all its attached fixtures.

## Shape Types

### POINT
\`gearbox.shapes.POINT\`
A zero-radius marker. Points are useful for simple particles or as anchors. They have very low mass and can collide with other shapes, but do not collide with other points.

\`\`\`typescript
body.createFixture({
    shape: gearbox.shapes.POINT
});
\`\`\`

### CIRCLE
\`gearbox.shapes.CIRCLE\`
An optimized circular shape defined by a radius. Circles are the most computationally efficient shape for collision detection.

\`\`\`typescript
body.createFixture({
    shape: gearbox.shapes.CIRCLE,
    radius: 0.5
});
\`\`\`

### ELLIPSE
\`gearbox.shapes.ELLIPSE\`
An elliptical shape defined by \`radiusX\` and \`radiusY\`. Ellipses are useful for representing non-uniform circular bodies. Like the \`BOX\` shape, an ellipse **rotates with the body**.

\`\`\`typescript
body.createFixture({
    shape: gearbox.shapes.ELLIPSE,
    radiusX: 0.8,
    radiusY: 0.4
});
\`\`\`

### AABB
\`gearbox.shapes.AABB\`
An Axis-Aligned Bounding Box. It is defined by a \`width\` and \`height\`. Unlike other shapes, an AABB **does not rotate** even if the parent body rotates. It always remains aligned with the world axes.

\`\`\`typescript
body.createFixture({
    shape: gearbox.shapes.AABB,
    width: 2.0,
    height: 1.0
});
\`\`\`

### BOX
\`gearbox.shapes.BOX\`
An Oriented Bounding Box (OBB). Like an AABB, it is defined by \`width\` and \`height\`, but it **rotates with the body**.

\`\`\`typescript
body.createFixture({
    shape: gearbox.shapes.BOX,
    width: 2.0,
    height: 1.0
});
\`\`\`

### CAPSULE
\`gearbox.shapes.CAPSULE\`
A pill-shaped geometry defined by a \`radius\` and a \`height\`. The total height includes the hemispherical caps at both ends. Capsules are excellent for character controllers as they slide smoothly over edges.

\`\`\`typescript
body.createFixture({
    shape: gearbox.shapes.CAPSULE,
    radius: 0.25,
    height: 1.5
});
\`\`\`

### POLYGON
\`gearbox.shapes.POLYGON\`
A polygon defined by an array of vertices. Gearbox2D supports both **convex** and **concave** polygons.

\`\`\`typescript
body.createFixture({
    shape: gearbox.shapes.POLYGON,
    vertices: [
        { x: -0.5, y: 0.5 },
        { x: 0.5, y: 0.5 },
        { x: 0, y: -0.5 }
    ]
});
\`\`\`

#### Concave Polygons & Automatic Decomposition
Internally, the physics engine core only supports convex polygons. When you add a concave polygon in the TypeScript wrapper, Gearbox2D automatically decomposes it into multiple convex pieces using **Bayazit's algorithm**.

From the user's perspective, this remains a **single Fixture**. Property changes (like friction or restitution) made to this fixture are automatically synchronized across all internal convex parts.

## Geometry Helpers

Gearbox2D provides procedural helpers to generate vertex arrays for common shapes. These are found under the \`gearbox.polygon\` namespace.

### Regular Polygons
Generates vertices for an equilateral shape with N sides.

\`\`\`typescript
// Create a hexagon
const hexVertices = gearbox.polygon.makeRegularPolygon(6, 0.5);

body.createFixture({
    shape: gearbox.shapes.POLYGON,
    vertices: hexVertices
});
\`\`\`

### Stars
Generates vertices for a star shape. Stars are concave and will be automatically decomposed by the engine.

\`\`\`typescript
// Create a 5-pointed star
const starVertices = gearbox.polygon.makeStar(5, 0.5, 0.2);

body.createFixture({
    shape: gearbox.shapes.POLYGON,
    vertices: starVertices
});
\`\`\`
`,_e=Object.freeze(Object.defineProperty({__proto__:null,default:Te},Symbol.toStringTag,{value:"Module"})),Ie=`# Gearbox2D roadmap

## Work driven by game requirements

**Navigation and agents.** Extend the batched grid planner when a game exposes a specific routing limitation. Local steering, goals, and tactics stay with the game.

**Serialization.** Define which world state a game needs to preserve across a save/load or rollback round trip when a concrete use case comes up. The engine has no world snapshot and restore API today.

**Continuous collision detection.** The engine uses speculative contacts and motion-padded bounds to prevent tunneling in cases such as a fast circle hitting a thin wall. Prioritize broader CCD when a collision required by a game still tunnels at supported settings. [Thin-wall regression](cpp/tests/repro_aabb_issue.cpp)

## Companion systems

General fluid simulation and continuously deforming matter belong in companion systems. Defer evolving wakes and turbulence until a game needs them.

## Current architecture

The C++/WASM engine uses a sequential-impulse solver with hard contacts, velocity-space springs, and Kinematic Restitution Balancing enabled by default. The broad phase pads fixture bounds for linear and angular motion. Bodies can hold multiple fixtures, and the wrapper decomposes concave polygons into convex pieces. Games can query the spatial index and batch grid A* or hierarchical path requests. See the [world guide](https://github.com/JSideris/Gearbox2D/blob/master/docs/architecture-world.md), [shape guide](https://github.com/JSideris/Gearbox2D/blob/master/docs/shapes.md), and [navigation guide](https://github.com/JSideris/Gearbox2D/blob/master/docs/navigation.md).
`,ke=Object.freeze(Object.defineProperty({__proto__:null,default:Ie},Symbol.toStringTag,{value:"Module"})),je=Object.assign({"../docs/structure.md":h})["../docs/structure.md"].default,d=Object.assign({"../docs/DEVELOPER_PARALLELISM.md":v,"../docs/architecture-coordinates.md":x,"../docs/architecture-wasm-memory.md":S,"../docs/architecture-world.md":_,"../docs/collision-broad-phase.md":k,"../docs/collision-filtering.md":B,"../docs/collision-narrow-phase.md":P,"../docs/core-concepts.md":O,"../docs/development.md":E,"../docs/editable-terrain.md":W,"../docs/events.md":q,"../docs/first-simulation.md":z,"../docs/game-loop.md":L,"../docs/graphics-debug.md":N,"../docs/installation.md":V,"../docs/interaction-queries.md":Y,"../docs/introduction.md":K,"../docs/joints-distance.md":Z,"../docs/joints-gear.md":ne,"../docs/joints-hinge.md":oe,"../docs/joints-overview.md":ie,"../docs/joints-spring.md":re,"../docs/navigation.md":de,"../docs/objects-body-types.md":he,"../docs/objects-lifecycle.md":pe,"../docs/objects-properties.md":ye,"../docs/performance-optimizations.md":fe,"../docs/performance-tips.md":ve,"../docs/planned-ccd.md":xe,"../docs/planned-fluid-dynamics.md":Se,"../docs/shapes.md":_e,"../docs/structure.md":h,"../plan.md":ke});function Be(n){const o=n.split(`
`),a=[];let e=null;for(const t of o)if(t.startsWith("##"))e={name:t.replace(/^##\s+/,"").trim(),pages:[]},a.push(e);else if(t.startsWith("-")){const s=t.match(/- `([^`]+\.md)`:\s*(.*)/);s&&e&&e.pages.push({file:s[1],title:s[2].trim().replace(/\.$/,"")})}return a}const u=Be(je),c=document.getElementById("docs-list"),De=document.getElementById("doc-title"),l=document.getElementById("doc-content");function Pe(){u.forEach(n=>{const o=document.createElement("li");o.className="section",o.textContent=n.name,c.appendChild(o),n.pages.forEach(a=>{const e=document.createElement("li"),t=document.createElement("a");t.className="sidebar-link",t.textContent=a.title,t.href=`#${a.file.replace(".md","")}`,t.dataset.file=a.file,e.appendChild(t),c.appendChild(e)})}),document.querySelectorAll(".sidebar-link").forEach(n=>{n.addEventListener("click",()=>{r()&&i.classList.add("collapsed")})})}async function p(){const n=window.location.hash.substring(1),o=n?`${n}.md`:u[0]?.pages[0]?.file||"";if(!o)return;document.querySelectorAll(".sidebar-link").forEach(e=>{e.getAttribute("href")===`#${o.replace(".md","")}`?(e.classList.add("active"),De.textContent=e.textContent):e.classList.remove("active")});let a=d[`../docs/${o}`]?.default;!a&&o==="plan.md"&&(a=d["../plan.md"]?.default),a?(l.innerHTML=g.parse(a),l.querySelectorAll("pre code").forEach(e=>{const t=e.parentElement,s=Array.from(e.classList).find(y=>y.startsWith("language-"));s&&t.setAttribute("data-lang",s.replace("language-","")),hljs.highlightElement(e)})):l.innerHTML=`<p>Error: Could not load documentation file "${o}".</p>`,document.getElementById("main").scrollTop=0}window.addEventListener("hashchange",p);Pe();p();const r=()=>window.innerWidth<=768,i=document.getElementById("sidebar"),m=document.getElementById("sidebar-toggle");m.addEventListener("click",()=>{i.classList.toggle("collapsed")});r()&&i.classList.add("collapsed");window.addEventListener("resize",()=>{r()&&!i.classList.contains("collapsed")&&i.classList.add("collapsed")});window.addEventListener("click",n=>{r()&&!i.classList.contains("collapsed")&&!i.contains(n.target)&&!m.contains(n.target)&&i.classList.add("collapsed")});
