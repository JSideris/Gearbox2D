import assert from "node:assert/strict";
import { test } from "node:test";
import rawExamplesPlugin from "./vite-plugin-raw-examples.js";

test("each example keeps its explicit snippets and receives its missing ones", () => {
  const source = `[
    { onInitRaw: "handwritten", onInit(world) { world.start(); },
      onTick: (world) => { world.tick(); }, onTickRaw: "custom tick" },
    { onInit(world) { world.log("}"); }, onRender: function () { return 1; } }
  ]`;
  const transformed = rawExamplesPlugin().transform(source, "/site/examples/category.ts").code;
  assert.equal((transformed.match(/onInitRaw:/g) ?? []).length, 2);
  assert.equal((transformed.match(/onTickRaw:/g) ?? []).length, 1);
  const [first, second] = Function("return " + transformed)();
  assert.equal(first.onInitRaw, "handwritten");
  assert.equal(first.onTickRaw, "custom tick");
  assert.match(second.onInitRaw, /world\.log\("}"\);\s*}/);
  assert.match(second.onRenderRaw, /return 1/);
});
