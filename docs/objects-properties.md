# Object Properties

This page provides a detailed reference for the properties you can set on **Bodies** and **Fixtures** in Gearbox2D.

## Body Properties

Body properties define the state and movement of an object in the world.

### Position & Rotation
- `x`, `y`: The current position of the body's center of mass.
- `r`: The current rotation of the body in radians.

### Velocity
- `vx`, `vy`: Linear velocity in world units per second.
- `vr`: Angular velocity in radians per second.

### Mass & Inertia

A dynamic body normally gets its mass from the sum of its fixture masses (density times area). Assigning a positive `body.mass` in JavaScript or calling `Body::setMass` with a positive value in C++ overrides the total immediately. A positive mass at creation has the same effect.

While the override is active, changing a fixture’s density keeps the total mass fixed. The engine recalculates the center of mass and rotational inertia using the fixtures’ relative masses and scales the inertia to the overridden total. With no positive fixture mass, the override still determines the linear impulse response and the angular impulse response is zero.

Assign zero or a negative mass to clear the override. Mass and inertia immediately reflect the current fixture densities and follow subsequent density edits. Fixed and kinematic bodies ignore mass assignments.

### Damping
- `linearDamping`: Applies a force proportional to world-space velocity. Defaults to 0.05.
- `angularDamping`: Simulates rotational friction (0.0 to 1.0).

### Aerodynamics

Set `aerodynamics: true` on a dynamic body to generate drag from its exposed shape. The defaults are 1 m of out-of-plane depth and a drag coefficient of 1. Passing only `depth` or `dragCoefficient` also selects automatic geometry, as does `surfaces: "auto"`. Depth must be positive. The coefficient is a nonnegative, developer-set multiplier shared by the body’s surfaces. Shape affects the load through surface area, orientation, and position. Aerodynamics replaces linear damping while enabled. Call `body.setAerodynamics(false)` to restore the body's configured linear damping. Angular damping is independent.

```typescript
world.setAir({ velocity: { x: 12, y: 0 }, density: 1.225 });
const plate = world.createBody({
    shape: gearbox.shapes.BOX, width: 4, height: 0.2, mass: 2,
    aerodynamics: true,
});
plate.setAerodynamics({ depth: 0.4, dragCoefficient: 1.1 });
```

For generated surfaces, each substep samples air velocity and density along the outline. A windward sample feels a normal force proportional to `0.5 * density * dragCoefficient * area * normalSpeed²`. Its area is its share of outline length times depth. The local speed includes rotation, so the total force can turn an asymmetric body or slow a spinning plate. The center of pressure can move as wind or orientation changes. The off-center drag example shows how shifting ballast inside a box changes its turning response in the same wind. [Run Off-center drag](showcase.html#off-center-drag)

Enable [waterline drag](planned-fluid-dynamics.md#crossing-the-waterline) with `world.setWater({ surfacePoint, drag: true })` to apply water pressure on submerged portions of automatic surfaces. Buoyancy is independent.

#### Tangential resistance

Use `body.setAerodynamics({ shearCoefficient: 0.01 })` to resist sliding along each surface. The dimensionless coefficient defaults to zero and must be finite and nonnegative. The example value is illustrative. Calibrate it for the intended fluid and speed range. If an existing drag coefficient already includes skin friction, revisit it when adding shear.

Shear opposes local tangential slip on both windward and trailing surfaces. Before finite-step scaling its magnitude is `0.5 * density * shearCoefficient * area * slipSpeed²`. A spinning disk slows even though normal pressure produces no torque. Set `dragCoefficient: 0` to isolate shear and disable angular damping when measuring spin decay. Pressure and shear share a timestep correction to prevent energy gain in still fluid.

Generated surfaces use the same shear coefficient in air and water when waterline drag is enabled. Manual plates apply shear once over their stated area in air. Explicit silhouettes and proxies reject positive shear. Automatic geometry that falls back to silhouette drag for a solid AABB has no shear until surface geometry is available again.

#### Automatic geometry

- Boxes, polygons, circles, ellipses and capsules can share a body. Automatic drag samples the exterior of their solid union. Internal seams, enclosed ballast, sealed cavities, points and sensors add no area. Disconnected outlines and open recesses are included. By default each sample sees the prescribed wind independently, even behind another surface. Other bodies also leave the wind unchanged.
- Curved compounds use locally refined chords to locate exposed intervals, then sample positions and normals on the curves. Gaps or overlaps near float-coordinate precision can change topology. Radial pressure produces zero torque on a disk centered at the center of mass.
- **Migration for curved compounds.** Automatic drag now produces torque and costs more, especially on the first step after geometry edits. For the previous center-applied model, select `surfaces: "silhouette"`. A solid world-aligned AABB still selects that model for the whole body.
- Body translation and rotation reuse the cached local geometry. Fixture setters invalidate it, and the next substep rebuilds once after a batch of changes. Depth and coefficient edits reuse the samples. After changing geometry or sensor flags through raw WASM buffers, call `body.invalidateAerodynamicGeometry()` before stepping.

#### Geometric self-shielding

Use `body.setAerodynamics({ selfShielding: true })` to shelter parts of an automatic outline behind other edges of the same body. This is useful for open recesses, narrow gaps and separated panels. The engine traces upstream along each point’s fluid-relative motion, including spin, and integrates normal pressure and torque over the exposed segments. A convex outline keeps the existing fast path. Shape edits rebuild the blocker cache. Turning or translating reuses it.

This option models direct exposure with the geometry frozen at the current instant. It assumes complete shelter regardless of gap distance. It leaves tangential shear and other bodies alone. It does not predict wake recovery, reversed pressure or turbulence. Speed curves apply at local sample speeds. Set the option to false or omit it to resume independent pressure.

Boxes, polygons, disks, ellipses and capsules can share a shielded body. Curved compounds approximate shadow boundaries with short chords and vary the pressure normal along each chord. Small openings and grazing shadows can be sensitive to this approximation. Building and evaluating blockers costs more on detailed outlines. With grid air, each exposed point uses its local wind and density. The upstream ray stays straight even if the wind changes farther along it. Fine grids cost more when an edge crosses many cells. With water drag, both the receiver and blockers are clipped to the same medium. A dry surface cannot shelter a submerged one. Wet pressure uses the current and ignores airspeed curves. Shear remains independent of visibility. Hydrostatic buoyancy alone works with shielding. Authored plates, wings and explicit silhouettes reject this option.

Shielding stops at the body boundary, even for bodies connected by joints. Large curved compounds can be expensive to rotate and especially to rebuild. Batch fixture edits before stepping. Detailed outlines share a body-local blocker hierarchy that survives rotation. Small outlines cache projected blockers directly.

#### Advanced drag definitions

Use `body.setAerodynamics({ surfaces: "silhouette" })` for drag through the center of mass. This mode samples wind once per substep and opposes air-relative velocity. Its drag area is the width perpendicular to the flow times depth. With fixture geometry, that width spans the outermost solid projections, including gaps. An explicit proxy also selects this model, for example `{ proxy: { shape: "capsule", width: 1, height: 4 } }`. Box, ellipse and vertical capsule proxies take full dimensions. A circle takes a diameter.

To place drag surfaces yourself, supply a nonempty list. The list replaces automatic geometry. Each plate supplies its own area, so omit the body-wide `depth` and `proxy` options. Positions are body-local offsets from the current center of mass, `normalAngle` is in radians from local +x, and `area` is in m² including depth. Each authored plate feels flow from either side. Overlapping authored plates each contribute their own force.

```typescript
body.setAerodynamics({
    surfaces: [{ x: 0.6, y: 0, normalAngle: Math.PI / 2, area: 1.6 }],
});
body.setAerodynamics(true); // Resume automatic geometry.
```

#### Lifting surfaces

Use `wings` for a glider with an authored lift and drag curve (a polar). Wings replace **all** automatic pressure, plate and shear loads on that body. Include fuselage resistance in your coefficients or add a separate drag-only wing. Buoyancy remains independent. Wings sample air even underwater. Use automatic surfaces for waterline pressure.

```typescript
// Illustrative symmetric polar. Add samples near stall for finer control.
const polar = [
    [-180, 0, 0.08], [-90, 0, 1.4], [-25, -0.5, 0.35], [-14, -1.1, 0.08],
    [0, 0, 0.02], [14, 1.1, 0.08], [25, 0.5, 0.35], [90, 0, 1.4],
].map(([degrees, lift, drag]) => ({ angle: degrees * Math.PI / 180, lift, drag }));

body.setAerodynamics({ wings: [
    { x: 0, y: 0, area: 2, chordAngle: 0.08, polar },
    { x: -1.2, y: 0, area: 0.3, polar },
] });
```

Each wing samples wind and rotational motion at its body-local center of pressure `(x, y)` in metres from the center of mass. Use positive reference `area` in m². The forward chord points along local +x by default. Rotate it by `chordAngle` radians. Angle of attack is the signed angle **from the point's air-relative velocity to the forward chord**. Positive lift turns that velocity toward its positive perpendicular `(-vy, vx)`. For motion along +x this means +y. Check your screen's y convention when authoring the curve.

Provide at least two samples in strictly increasing radians from −π inclusive to π exclusive. The engine copies them and interpolates linearly, wrapping from the last to the first through reverse flight. Include broadside and reverse samples for tumbling. Lift is signed, drag is nonnegative and both are dimensionless. Each multiplies half the air density times reference area times squared relative speed. A falling lift coefficient beyond its peak models static stall. There is no built-in stall angle or history. The finite-step update couples all wings to preserve energy under pure lift in uniform air within rounding. Check timestep sensitivity on light, fast-turning bodies.

#### Speed-dependent coefficients

Add a `speedCurve` to any aerodynamic definition. This illustrative game curve increases drag near Mach 1. Supply your own measurements for the shape and atmosphere.

```typescript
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
```

Use `unit: "m/s"` for airspeed directly. Mach divides local airspeed by `speedOfSound` in m/s, a positive atmosphere-wide value for uniform or grid air. It defaults to 343 m/s unless you supply temperature or pressure for uniform air. Speed includes spin and local wind at each surface. Silhouettes use the center of mass.

Supply at least two strictly increasing nonnegative speeds. Each point has optional nonnegative `drag` and `lift` multipliers, both defaulting to one. Drag scales air pressure and shear, or wing drag. Lift scales signed wing lift. The engine copies the table, interpolates linearly and holds the endpoints. Water loads keep their original coefficients. Replacing aerodynamics without a curve restores constant multipliers.

Place more samples near rapid changes. Check that a substep does not skip a narrow peak. All surfaces share one table, so this model cannot shift stall angle with speed or predict shock waves.

#### Temperature and pressure

For uniform dry air, pass temperature in °C and **absolute** pressure in Pa. The engine calculates density and sound speed once when you set the air. The same helper is available for readouts and unit conversions.

```ts
import { uniformAirProperties } from "gearbox2d";

const air = { temperatureC: 15, pressurePa: 101325 };
world.setAir(air);
const { density, speedOfSound } = uniformAirProperties(air);
// About 1.225 kg/m³ and 340.3 m/s
```

Supplying either input enables the dry ideal gas model. The other defaults to 15 °C or 101325 Pa. Temperature must exceed −273.15 °C and pressure must be nonnegative. Explicit `density` and `speedOfSound` independently override derived values. Omitting both atmospheric inputs preserves the original defaults. Grids still take density per sample and one shared sound speed.

For absolute temperature T in kelvin, density is pressure divided by 287.05 T and sound speed is √(1.4 × 287.05 T). At fixed temperature, lower pressure reduces drag while the Mach peak stays at the same speed. A curve authored in m/s stays fixed unless you convert its points again. The model omits humidity and changes in gas composition. [Try Crossing Mach 1](showcase.html#drag-rise).

#### Wind and density

Air defaults to still air at 1.225 kg/m³. Set `world.setAir({ density: 0 })` for vacuum. Replace the air definition between steps to change wind over time. For a spatially varying atmosphere, supply a grid:

```typescript
world.setAir({
    origin: { x: 0, y: 0 }, spacing: 100, columns: 2, rows: 1,
    samples: new Float32Array([12, 0, 1.225, 20, 0, 0.8]),
});
```

The grid stores triples of world-space x velocity, y velocity and density. The first sample is at the origin. Columns advance along +x, rows along +y. WASM copies the data on update and interpolates bilinearly at each sampling point, clamping to edge values outside the grid. World clear resets the air to its default.

### Buoyancy

Enable `buoyancy: true` on a dynamic body and call `world.setWater({ surfacePoint: { x: 0, y: 5 } })` to float it in flat water. Optional depth and hull settings describe its displaced volume. [Units, geometry, and runtime API](planned-fluid-dynamics.md#flat-water)

### Sleep Configuration
- `canSleep` (boolean): Whether the body can automatically go to sleep when inactive.
- `isSleeping` (boolean, read-only): Returns `true` if the body is currently in a sleep state.
- `sleepTimeRequired` (number): The number of seconds of inactivity required before the body sleeps. Default is `1.0`.

---

## Fixture Properties

Fixture properties define the physical behavior of a body's shape.

### Restitution (Bounciness)
`restitution`: A value typically between `0.0` and `1.0`.
- `0.0`: Perfectly inelastic collision (no bounce).
- `1.0`: Perfectly elastic collision (full bounce).
- Values greater than `1.0` are possible and will result in objects gaining energy during collisions.

### Friction
- `staticFriction`: Resistance to starting motion between two surfaces.
- `kineticFriction`: Resistance to maintaining motion between two surfaces.

Friction is typically set between `0.0` (perfectly slippery) and `1.0` (high friction). When two fixtures collide, each coefficient is mixed independently using the geometric mean of the two fixture values: mixed static friction is `sqrt(staticFriction_A × staticFriction_B)`, and mixed kinetic friction is `sqrt(kineticFriction_A × kineticFriction_B)`.

### Density
`density`: Used for automatic mass and inertia calculations.
The mass of a fixture is calculated as `density * area`. A density of `1.0` is recommended for standard objects.

### Sensor Mode
`isSensor`: A boolean property.
If `true`, the fixture will still trigger collision events but will **not** produce a physical response (objects will pass through it).

```typescript
const fixture = body.createFixture({
    shape: gearbox.shapes.CIRCLE,
    radius: 0.5,
    isSensor: true,
    restitution: 0.5,
    density: 1.0
});
```

---

## Property Synchronization for Concave Polygons

When a concave polygon is added to a body, it is internally decomposed into multiple convex sub-fixtures. To ensure a consistent user experience, Gearbox2D automatically synchronizes properties across all these sub-fixtures.

When you modify a property on a proxy fixture (the `Fixture` object returned by `createFixture` for a concave polygon), the engine:
1.  **Iterates** through all internal sub-fixtures.
2.  **Updates** the corresponding property in the Live Data Buffers for each sub-fixture.
3.  **Refreshes** internal C++ state if necessary (e.g., updating the sensor flag in the core engine).

This ensures that the entire concave shape behaves as a single cohesive unit, with uniform friction, restitution, and density across all its parts.

### Example: Updating a Concave Shape
```typescript
const star = world.createBody({ id: nextId++,  x: 0, y: 0 });
const starFixture = star.createFixture({
    shape: gearbox.shapes.POLYGON,
    vertices: gearbox.polygon.makeStar(5, 1.0, 0.4)
});

// Setting restitution on the proxy fixture updates all internal pieces
starFixture.restitution = 0.8;
starFixture.staticFriction = 0.5;
```

## Common Options

When creating a **Body**, **Fixture**, or **Joint**, you can pass an optional `id` property within the configuration object.

| Property | Type | Description |
| :--- | :--- | :--- |
| `id` | `number` | (Optional) A unique ID for tracking, lookups, and identifying objects in event handlers. |

For more information on how IDs are managed, see [ID Management in the World Object](architecture-world.md#id-management).
