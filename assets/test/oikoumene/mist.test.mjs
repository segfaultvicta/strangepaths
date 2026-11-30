import { test } from "node:test";
import assert from "node:assert/strict";

import { buildLightMap, lightMapCell, LIGHT_MAP_SIZE, LIGHT_MAP_REACH_KM } from "../../js/oikoumene/sim/mist.js";
import { packLightMap, LIGHT_MAP_SCALE } from "../../js/oikoumene/gl/mist.js";
import { KIND } from "../../js/oikoumene/sim/flowers.js";

const at = (map, east, north) => {
  const [x, y] = lightMapCell(east, north).map(Math.round);
  const i = (y * LIGHT_MAP_SIZE + x) * 3;
  return [map[i], map[i + 1], map[i + 2]];
};
const flower = (kind, east, north, color = [255, 255, 255]) => ({ kind, position: [east, north, 0], color });

test("lightMapCell() maps the reach onto the grid, the observer at its centre", () => {
  const [x, y] = lightMapCell(0, 0);
  assert.ok(Math.abs(x - (LIGHT_MAP_SIZE / 2 - .5)) < 1e-9 && Math.abs(y - (LIGHT_MAP_SIZE / 2 - .5)) < 1e-9);
  assert.ok(Math.abs(lightMapCell(LIGHT_MAP_REACH_KM, 0)[0] - (LIGHT_MAP_SIZE - .5)) < 1e-9);
});

test("buildLightMap(): light lands where the flower is, in its colour, and only when it is open", () => {
  const flowers = [flower(KIND.LANTERN, .1, -.05, [255, 0, 0])];
  const lit = buildLightMap({ flowers, open: [1, 0, 0, 0, 0], night: 1 });
  const [r, g, b] = at(lit, .1, -.05);
  assert.ok(r > 0 && g === 0 && b === 0, "red light under a red lantern");
  assert.deepEqual(at(lit, -.2, .2), [0, 0, 0], "and none far from it");
  assert.equal(Math.max(...buildLightMap({ flowers, open: [0, 0, 0, 0, 0], night: 1 })), 0, "a shut flower gives none");
  assert.equal(Math.max(...buildLightMap({ flowers, open: [1, 0, 0, 0, 0], night: 0 })), 0, "nor a lantern by day");
});

test("buildLightMap(): eclipse-blooms and New Year's blooms light the mist by their openness alone", () => {
  for (const kind of [KIND.ECLIPSE, KIND.SINGULAR]) {
    const open = [0, 0, 0, 0, 0];
    open[kind] = 1;
    assert.ok(Math.max(...buildLightMap({ flowers: [flower(kind, 0, -.1)], open, night: 0 })) > 0);
  }
});

test("packLightMap() stores value / LIGHT_MAP_SCALE in 8 bits, clamped", () => {
  const map = new Float32Array(LIGHT_MAP_SIZE * LIGHT_MAP_SIZE * 3);
  map[0] = LIGHT_MAP_SCALE / 2; map[1] = LIGHT_MAP_SCALE * 3;
  const packed = packLightMap(map);
  assert.equal(packed[0], 128);
  assert.equal(packed[1], 255);
  assert.equal(packed[3], 255);
});
