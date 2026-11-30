import { test } from "node:test";
import assert from "node:assert/strict";

import {
  stepLife, buildMossPatches, createMossField, longNightIndex, mossNight, MOSS_PATCHES, SPARK_BELOW,
} from "../../js/oikoumene/sim/moss.js";
import { longNightProgress } from "../../js/oikoumene/sim/flowers.js";
import { underShrine } from "../../js/oikoumene/sim/shrine.js";
import { newYearTotality, eclipseYear } from "../../js/oikoumene/sim/core.js";
import { mossAtlas, mossMesh } from "../../js/oikoumene/gl/moss.js";

const grid = (width, height, live) => {
  const cells = new Uint8Array(width * height);
  for (const [x, y] of live) cells[y * width + x] = 1;
  return cells;
};
const liveOf = (cells, width) => [...cells].flatMap((c, i) => (c ? [[i % width, Math.floor(i / width)]] : []));
const full = n => new Uint8Array(n).fill(1);

test("stepLife() is Life: a blinker blinks, a block holds, a glider glides one cell diagonally in four steps", () => {
  const w = 8, h = 8, mask = full(w * h);
  const blinker = grid(w, h, [[2, 3], [3, 3], [4, 3]]);
  assert.deepEqual(liveOf(stepLife(blinker, mask, w, h), w), [[3, 2], [3, 3], [3, 4]]);
  assert.deepEqual(stepLife(stepLife(blinker, mask, w, h), mask, w, h), blinker);
  const block = grid(w, h, [[1, 1], [2, 1], [1, 2], [2, 2]]);
  assert.deepEqual(stepLife(block, mask, w, h), block);
  let glider = grid(w, h, [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]]);
  for (let i = 0; i < 4; i++) glider = stepLife(glider, mask, w, h);
  assert.deepEqual(liveOf(glider, w), [[2, 1], [3, 2], [1, 3], [2, 3], [3, 3]]);
});

test("stepLife() leaves cells outside the mask dead", () => {
  const w = 6, h = 6, mask = full(w * h);
  mask[3 * w + 3] = 0;   // the blinker's turned cells would include (3, 2) and (3, 4); mask out the middle instead
  const cells = grid(w, h, [[2, 3], [3, 3], [4, 3]]);
  const next = stepLife(cells, mask, w, h);
  assert.equal(next[3 * w + 3], 0);
});

// A heightmap of uniform land, so every patch can grow.
function makeMaps() {
  const width = 1440, height = 720;
  return { width, height, elevation: new Float32Array(width * height).fill(300), colors: new Uint8ClampedArray(width * height * 4) };
}

test("buildMossPatches() makes the patches, ragged-edged, off the tower, with a ground mesh", () => {
  const patches = buildMossPatches(makeMaps());
  assert.equal(patches.length, MOSS_PATCHES);
  for (const patch of patches) {
    assert.ok(!underShrine(...patch.centre));
    const inside = patch.mask.reduce((sum, m) => sum + m, 0);
    assert.ok(inside > .3 * patch.cells ** 2 && inside < patch.cells ** 2, "an irregular blob, not the whole square");
    assert.equal(patch.mesh.nodes.length, (patch.mesh.size + 1) ** 2);
  }
});

test("a Long Night's soup is fixed by its date, and each Long Night's differs", () => {
  const patches = buildMossPatches(makeMaps());
  const a = createMossField(patches), b = createMossField(patches), c = createMossField(patches);
  a.reseed(3); b.reseed(3); c.reseed(4);
  assert.deepEqual(a.state[0].cells, b.state[0].cells);
  assert.notDeepEqual(a.state[0].cells, c.state[0].cells);
  for (let i = 0; i < 5; i++) { a.step(true); b.step(true); }
  assert.deepEqual(a.state[0].cells, b.state[0].cells, "and then runs the same");
});

test("a patch whose light dies out sparks up again during the night, and not by day", () => {
  const patches = buildMossPatches(makeMaps());
  const field = createMossField(patches);
  field.reseed(1);
  for (const s of field.state) s.cells.fill(0);
  field.step(false);
  assert.equal(field.alive(0), 0, "by day it stays dark");
  field.step(true);
  assert.ok(field.alive(0) > SPARK_BELOW * field.state[0].live, "by night it sparks");
});

test("brightness: a birth flashes, a living cell holds, a dying cell's light fades", () => {
  const patches = buildMossPatches(makeMaps());
  const field = createMossField(patches);
  field.reseed(2);
  field.step(true);
  const s = field.state[0];
  for (let i = 0; i < s.cells.length; i++) {
    if (s.cells[i]) assert.ok(s.bright[i] >= 170);
    else assert.ok(s.bright[i] < 170);
  }
});

test("longNightIndex() changes in the middle of the Long Day, never during the Long Night", () => {
  let last = longNightIndex(newYearTotality);
  let changes = 0;
  for (let d = 0; d < 3 * eclipseYear; d += .25) {
    const time = newYearTotality + d;
    const index = longNightIndex(time);
    if (index !== last) {
      changes++;
      assert.equal(longNightProgress(time), 0, `day ${d}: a new index only by day`);
      assert.equal(index, last + 1);
      last = index;
    }
  }
  assert.ok(changes >= 2 && changes <= 4);
});

test("mossNight() follows the lanterns' ramp", () => {
  assert.equal(mossNight(0), 0);
  assert.equal(mossNight(1), 1);
});

test("mossAtlas() and mossMesh() give each patch a bordered slot and a mesh that reaches its corners", () => {
  const patches = buildMossPatches(makeMaps()).slice(0, 3);
  const atlas = mossAtlas(patches);
  assert.equal(atlas.width, patches.reduce((sum, patch) => sum + patch.cells + 2, 0));
  const mesh = mossMesh(patches, atlas);
  assert.equal(mesh.vertices.length / 5, patches.reduce((sum, patch) => sum + (patch.mesh.size + 1) ** 2, 0));
  // The first patch's last vertex reaches its far corner cell.
  const last = (patches[0].mesh.size + 1) ** 2 - 1;
  assert.equal(mesh.vertices[last * 5 + 3], 1 + patches[0].cells);
  assert.ok(Math.max(...mesh.indices) < mesh.vertices.length / 5);
});
