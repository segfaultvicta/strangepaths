import { test } from "node:test";
import assert from "node:assert/strict";

import {
  buildMeadow, FLOWER_PATCHES, FLOWER_STEMS, POOL_RADIUS_KM,
} from "../../js/oikoumene/sim/flowers.js";
import { makeTerrainSampler } from "../../js/oikoumene/sim/terrain.js";
import { moonRadius } from "../../js/oikoumene/sim/core.js";

const MAP_WIDTH = 1440, MAP_HEIGHT = 720;

// A heightmap of uniform land (300 m), with water where `sea(row, col)` says so (elevation -100 m).
function makeMaps(sea = () => false) {
  const elevation = new Float32Array(MAP_WIDTH * MAP_HEIGHT);
  for (let row = 0; row < MAP_HEIGHT; row++) {
    for (let col = 0; col < MAP_WIDTH; col++) {
      elevation[row * MAP_WIDTH + col] = sea(row, col) ? -100 : 300;
    }
  }
  return { width: MAP_WIDTH, height: MAP_HEIGHT, elevation, colors: new Uint8ClampedArray(MAP_WIDTH * MAP_HEIGHT * 4) };
}

test("buildMeadow() is deterministic: the same maps give the same flowers, in the same order", () => {
  const maps = makeMaps((row, col) => col < 720 && row % 9 === 0);
  assert.deepEqual(buildMeadow(maps), buildMeadow(maps));
});

test("buildMeadow() makes one candidate per patch stem on land, and the stem count is denser than the overlay's 11", () => {
  assert.ok(FLOWER_STEMS > 11);
  const meadow = buildMeadow(makeMaps());
  assert.equal(meadow.count, FLOWER_PATCHES * FLOWER_STEMS, "every candidate stands on land");
  assert.equal(meadow.flowers.length, meadow.count);
  assert.ok(meadow.count >= 1500 && meadow.count <= 3000, `flower count ${meadow.count} is in the 1500–3000 range`);
});

test("buildMeadow() puts no flower on water, and a sea-only map has no flowers", () => {
  const partial = makeMaps((row, col) => col < 720);
  const meadow = buildMeadow(partial);
  assert.ok(meadow.count > 0 && meadow.count < FLOWER_PATCHES * FLOWER_STEMS, `some flowers stand on land (${meadow.count})`);
  const ground = makeTerrainSampler("pole", partial);
  for (const flower of meadow.flowers) {
    const [east, north] = flower.position;
    assert.equal(ground(east, north).water, false, `flower at ${east}, ${north} is on land`);
  }
  assert.equal(buildMeadow(makeMaps(() => true)).count, 0);
});

test("buildMeadow() places each flower just above the ground under it", () => {
  const maps = makeMaps((row, col) => col < 720 && row % 9 === 0);
  const ground = makeTerrainSampler("pole", maps);
  const eye = ground(0, 0).height + .00172;
  const { flowers } = buildMeadow(maps);
  assert.ok(flowers.length > 0);
  for (const flower of flowers) {
    const [east, north, up] = flower.position;
    const base = ground(east, north).height - eye - (east * east + north * north) / (2 * moonRadius);
    assert.ok(Math.abs(base - flower.base) < 1e-12, "the stored base is the ground under the flower");
    const stem = up - base;
    assert.ok(stem >= .00022 - 1e-12 && stem < .00022 + .0016, `stem height ${stem} km is in the expected band`);
    assert.equal(flower.range, Math.hypot(east, north));
    assert.ok(flower.petals >= 4 && flower.petals <= 7);
    assert.ok(flower.size > 0 && flower.size < .002, `petal radius ${flower.size} km`);
  }
});

test("buildMeadow() counts each flower's crowd: the flowers inside its pool radius, itself included", () => {
  const { flowers } = buildMeadow(makeMaps());
  for (const flower of flowers) assert.ok(Number.isInteger(flower.crowd) && flower.crowd >= 1, `crowd ${flower.crowd}`);
  // The tight patches (a few millimetres across, 28 stems each) put many flowers inside one pool radius.
  assert.ok(Math.max(...flowers.map(flower => flower.crowd)) >= 20, "a dense patch crowds its flowers");
  assert.ok(flowers.some(flower => flower.crowd === 1), "a lone flower is crowded by no one");
});

