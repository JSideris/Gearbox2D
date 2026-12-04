# Gearbox2D roadmap

## Work driven by game requirements

**Navigation and agents.** Extend the batched grid planner when a game exposes a specific routing limitation. Local steering, goals, and tactics stay with the game.

**Serialization.** Define which world state a game needs to preserve across a save/load or rollback round trip when a concrete use case comes up. The engine has no world snapshot and restore API today.

**Continuous collision detection.** The engine uses speculative contacts and motion-padded bounds to prevent tunneling in cases such as a fast circle hitting a thin wall. Prioritize broader CCD when a collision required by a game still tunnels at supported settings. [Thin-wall regression](cpp/tests/repro_aabb_issue.cpp)

## Companion systems

General fluid simulation and continuously deforming matter belong in companion systems. Defer evolving wakes and turbulence until a game needs them.

## Current architecture

The C++/WASM engine uses a sequential-impulse solver with hard contacts, velocity-space springs, and Kinematic Restitution Balancing enabled by default. The broad phase pads fixture bounds for linear and angular motion. Bodies can hold multiple fixtures, and the wrapper decomposes concave polygons into convex pieces. Games can query the spatial index and batch grid A* or hierarchical path requests. See the [world guide](https://github.com/JSideris/Gearbox2D/blob/master/docs/architecture-world.md), [shape guide](https://github.com/JSideris/Gearbox2D/blob/master/docs/shapes.md), and [navigation guide](https://github.com/JSideris/Gearbox2D/blob/master/docs/navigation.md).
