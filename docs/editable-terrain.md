# Editable terrain

In **Quarry Drop**, three copper cores rest on an uneven hillside. Drag a tunnel under a core and gravity pulls it into the recovery bay. Turn on **Show fixtures** before digging to see which boxes support the core. Use **Refill** to add material or **Cut a shaft** to release a core with the keyboard. [Play Quarry Drop](showcase.html#quarry-drop)

## How a cut reaches the physics world

The example stores rock in a 48 × 32 grid of quarter-metre cells. Each 8 × 8 patch owns at most one fixed body. Within a patch, consecutive solid cells form horizontal runs. Runs with matching endpoints on successive rows combine into a single box fixture. A completely solid patch therefore needs just one box.

A brush stroke changes the cells it touches. Between physics steps, the example rebuilds each affected patch once with `world.removeBody` and `world.createBody`. An empty patch releases its fixed body. Nearby cores wake so they respond when support disappears. Refill skips cells that overlap a core's bounding box. The fixture overlay uses the same rectangles supplied to Gearbox2D.

## Continuous surfaces with editable triangles

Use `world.createTerrain()` for a fixed body made of editable triangles. The caller owns the source geometry. Pass an optional body ID to include the terrain in ID-based point queries, and an optional x, y or rotation (r) for its pose. Piece IDs belong to this terrain handle. Each exterior face lists four contour vertices in order (previous, start, end, next), with solid material to the left of the directed edge. Share the actual adjacent contour vertices across patch boundaries. Omit internal seams from the face list. An empty face list still contributes solid volume to queries and navigation.

This CPU-only example refills and digs a triangular mound in an initialized world.

```js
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
```

Call `applyEdits` between steps with counterclockwise triangles in local metres. Reusing a piece ID updates the existing fixture. `terrain.getFixture(id)` returns its proxy. Supply all changed pieces and any neighbors whose contour directions changed in the same batch. Geometry, duplicate IDs and available fixture capacity are checked before mutation. The fixed body is available as `terrain.body` for query comparisons. Call `terrain.destroy()` when its pieces are no longer needed.

With navigation tracking enabled, the next `nav.syncStatic()` or path search applies the old and new footprints, including edits that preserve the bounding box. [Navigation](navigation.md)
