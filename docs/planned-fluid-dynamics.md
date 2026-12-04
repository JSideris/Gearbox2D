# Aerodynamics and buoyancy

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

```typescript
world.setGravity(0, 9.81);
world.setWater({ surfacePoint: { x: 0, y: 5 }, density: 1000 });

const box = world.createBody({
    x: 3, y: 4.75, mass: 500,
    shape: gearbox.shapes.BOX, width: 2, height: 1,
    buoyancy: { depth: 1 },
});
world.step();
const { area, volume, center } = box.submersion;
```

The surface passes through the world-space point and is perpendicular to world gravity. Water fills the gravity-facing half-plane. Density defaults to 1,000 kg/m³. Out-of-plane depth defaults to 1 m. Each velocity substep applies the weight of displaced fluid, opposite world gravity, at the centroid of the submerged area. Body gravity scale controls body weight independently. With zero gravity the water plane has no defined down direction and the sample is empty.

In the example, the box displaces 0.5 m³ at a draft of 0.25 m. A tilted box develops torque as its submerged centroid moves sideways. Full immersion gives constant displacement in uniform-density water. Water drag is optional and independent of displacement.

## Crossing the waterline

```typescript
world.setWater({
    surfacePoint: { x: 0, y: 5 },
    drag: true,
    velocity: { x: 1.5, y: 0 },
});
box.setAerodynamics(true);
```

With `drag: true`, automatic pressure surfaces above the plane sample the atmosphere. Below it they use the water density and uniform current (world m/s, zero by default). The same pressure coefficient, optional [shear coefficient](objects-properties.md#tangential-resistance) and aerodynamic depth apply in both media. Set air density to zero for water resistance alone. Enable buoyancy separately for flotation, usually with the same depth. An explicit buoyancy hull changes displacement only.

Straight faces split at the waterline, so the center of pressure moves during oblique entry and emergence. Independent curved samples use their submerged angular fraction and retain the sampled normal and lever. With [geometric self-shielding](objects-properties.md#geometric-self-shielding), pressure on nonconvex or disconnected outlines clips both receiving and blocking segments to the same medium. Curved pressure then uses short chords with varying normals. Shear keeps independent samples. Rays stop at the interface. A flat face exactly parallel to the waterline changes medium all at once, with a coincident face treated as dry. Fast crossings can be sensitive to timestep. The model omits impact slamming, added mass, waves and feedback into the fluid.

Only automatic outlines have the geometry required to split surfaces. Authored point plates, silhouettes, proxies and the AABB fallback retain air-only drag. Calling `setWater` without `drag: true`, clearing water, setting density to zero or using zero world gravity restores air-only drag.

## Displacement shapes and runtime edits

Set `buoyancy: true` for a dynamic body with one solid box, axis-aligned box, convex polygon, circle, ellipse or capsule. Points and sensors contribute zero displacement. An empty body may enroll before its fixture is added. Dimensions and sensor edits refresh automatic displacement. If later edits leave multiple solid pieces, automatic displacement pauses until there is a single piece again or an explicit hull is supplied.

Use a body-local convex outline for a compound collider, a hollow hull, or a collision shape that decomposes into multiple pieces. Supply 3–8 distinct vertices in boundary order, in either winding. Collinear vertices along a side are supported. Coordinates are relative to the body's current center of mass.

```typescript
box.setBuoyancy({ depth: 1.5, hull: [
    { x: -1, y: -0.4 }, { x: 1, y: -0.4 },
    { x: 0.7, y: 0.4 }, { x: -0.7, y: 0.4 },
] });
```

`body.submersion` returns the most recent physics sample, with area in m², volume in m³ and centroid in world metres. An empty sample has zero area and volume and a null center. The centroid corresponds to the pose at force evaluation, before position integration. Read it on demand for UI or diagnostics.

Call `body.clearBuoyancy()` to remove enrollment, `world.setWater(...)` to replace the surface or density, and `world.clearWater()` to remove the water while keeping body enrollment. World clear resets both. A world with no active water/body pair takes the existing velocity path.

[Wind and drag API](objects-properties.md#aerodynamics)
