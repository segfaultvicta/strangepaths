import { test } from "node:test";
import assert from "node:assert/strict";

import {
  buildTreeline, emergents, bodyTop, MASK_WIDTH, MASK_HEIGHT, ELEVATION_MIN, ELEVATION_MAX, BODY_FOOT, RANKS, SHAPES,
} from "../../js/oikoumene/sim/treeline.js";

const mask = buildTreeline();
const rowOf = elevation => Math.floor((elevation - ELEVATION_MIN) / (ELEVATION_MAX - ELEVATION_MIN) * MASK_HEIGHT);
const colOf = azimuth => Math.floor(((azimuth % 360) + 360) % 360 / 360 * MASK_WIDTH);
const at = (azimuth, elevation, rank = 0) => mask.data[(rowOf(elevation) * MASK_WIDTH + colOf(azimuth)) * 3 + rank];

test("the treeline fills from the ring's foot up to the crowns, and never down into the basin", () => {
  assert.equal(mask.data.length, MASK_WIDTH * MASK_HEIGHT * 3);
  for (const azimuth of [0, 47, 133, 222, 300]) {
    assert.equal(at(azimuth, BODY_FOOT + .1), 255, `body at ${azimuth}`);
    assert.equal(at(azimuth, BODY_FOOT - .3), 0, `the basin below the ring's foot at ${azimuth}`);
    assert.ok(bodyTop(azimuth) > 0 && bodyTop(azimuth) < 2.5, "the canopy body rises just above the horizon");
  }
});

test("the emergents are many and varied, and rise above the horizon", () => {
  const list = emergents();
  assert.equal(list.length, RANKS[0].emergents);
  for (const shape of SHAPES) assert.ok(list.some(e => e.shape === shape), shape);
  const tall = list.filter(e => bodyTop(e.azimuth) + e.height > 1);
  assert.ok(tall.length > RANKS[0].emergents / 2);
  let above = 0;
  for (let col = 0; col < MASK_WIDTH; col += 4) if (mask.data[(rowOf(1) * MASK_WIDTH + col) * 3] > 127) above++;
  assert.ok(above > 0, "something stands against the sky");
});

test("a hoop has sky through its middle", () => {
  const hoop = emergents().find(e => e.shape === "hoop");
  const base = bodyTop(hoop.azimuth) - .15;
  const r = hoop.height * .42, cy = base + hoop.height - r;
  assert.equal(at(hoop.azimuth + hoop.lean * (cy - base), cy), 0, "the middle is open");
  // The ring itself is solid somewhere above the hole (its outline is ragged, so look along a short span).
  let solid = 0;
  for (let k = .7; k <= 1.1; k += .02) solid = Math.max(solid, at(hoop.azimuth + hoop.lean * (cy + r * k - base), cy + r * k));
  assert.ok(solid > 0, "the ring itself is solid");
});

test("the treeline is the same every time", () => {
  assert.deepEqual(buildTreeline().data.slice(0, 50000), mask.data.slice(0, 50000));
});

test("three ranks: each further one stands a little higher, so it can peek over the nearer one's dips", () => {
  assert.equal(RANKS.length, 3);
  for (let k = 1; k < RANKS.length; k++) {
    assert.ok(RANKS[k].distance > RANKS[k - 1].distance);
    let higher = 0;
    for (let a = 0; a < 360; a += 3) if (bodyTop(a, RANKS[k]) > bodyTop(a, RANKS[k - 1])) higher++;
    assert.ok(higher > 10, `rank ${k} shows over rank ${k - 1} in places (${higher})`);
  }
  // Each rank's channel has something in it.
  for (let rank = 0; rank < 3; rank++) {
    let filled = 0;
    for (let i = rank; i < mask.data.length; i += 3 * 97) if (mask.data[i] > 127) filled++;
    assert.ok(filled > 0, `rank ${rank}`);
  }
});

import { bodyTop as seamTop, RANKS as seamRanks } from "../../js/oikoumene/sim/treeline.js"
test("the treeline has no seam at north, where the White Tower stands", () => {
  for (const rank of seamRanks) {
    assert.ok(Math.abs(seamTop(359.999, rank) - seamTop(0, rank)) < .01)
    assert.ok(Math.abs(seamTop(359.99, rank) - seamTop(359.98, rank)) < .05)
  }
})
