// Theoria's massif (docs/design-plans/2026-12-13-theoria-terrain.md): the bake is fresh, and its composition holds.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readPNG } from "../../scripts/lib/png.mjs";
import { massifFingerprint } from "../../scripts/lib/massif-bake.mjs";
import { decodeMassifMap, decodeRiverMap, massifHeight, massifSummit, MASSIF_REACH, MASSIF_FAR_REACH } from "../../js/oikoumene/sim/massif.js";

const baked = name => new URL(`../../../priv/static/images/oikoumene/${name}`, import.meta.url);
const map = (name, reach, kind) => { const png = readPNG(readFileSync(baked(name))); return decodeMassifMap(png.data, reach, kind, png.channels) };
const massif = { near: map("theoria-massif.png", MASSIF_REACH, "near"), far: map("theoria-far.png", MASSIF_FAR_REACH, "far") };
const at = (bearing, km) => massifHeight(massif, km * Math.sin(bearing * Math.PI / 180), km * Math.cos(bearing * Math.PI / 180));

test("the baked massif is fresh (else: npm run bake:oikoumene --prefix assets -- --only massif)", () => {
  assert.equal(JSON.parse(readFileSync(baked("theoria-massif.json"), "utf8")).fingerprint, massifFingerprint());
});

test("the summit stands under the eye at the world map's height, and nothing near it is higher", () => {
  assert.ok(Math.abs(massifSummit(massif) - 8.36) < .05, `summit ${massifSummit(massif)}`);
  for (let b = 0; b < 360; b += 15) for (const km of [1, 3, 8, 20]) assert.ok(at(b, km) < massifSummit(massif) + .02, `${b}° ${km} km`);
});

test("the sea lies only to the south-west (the inlet and beyond); west and east are land to the horizon", () => {
  for (const b of [0, 45, 90, 135, 280, 315]) for (const km of [60, 150, 300]) assert.ok(at(b, km) > 0, `land at ${b}° ${km} km`);
  for (const b of [195, 210, 225]) assert.ok(at(b, 120) <= 0, `sea at ${b}° 120 km`);
  assert.ok(at(196, 25) <= 0, "the inlet reaches in");
});

test("the far side is high and dry ground; the west falls to low forest", () => {
  for (const km of [60, 120]) assert.ok(at(100, km) > 3, `plateau at 100° ${km} km`);
  for (const km of [60, 120]) assert.ok(at(290, km) < 1.5, `lowland at 290° ${km} km`);
});

test("the near and far maps meet at the near map's edge", () => {
  for (let b = 0; b < 360; b += 10) {
    const r = MASSIF_REACH - .3, x = r * Math.sin(b * Math.PI / 180), y = r * Math.cos(b * Math.PI / 180), scale = 1 / Math.max(Math.abs(Math.sin(b * Math.PI / 180)), Math.abs(Math.cos(b * Math.PI / 180)));
    const ex = x * scale * .999, ey = y * scale * .999, near = massifHeight(massif, ex, ey);
    const far = massifHeight({ near: { ...massif.near, reach: 0 }, far: massif.far }, ex, ey);
    assert.ok(Math.abs(near - far) < .8, `${b}°: near ${near.toFixed(2)} far ${far.toFixed(2)}`);
  }
});

test("the rivers are baked: offsets to their lines, near and far", () => {
  for (const name of ["theoria-rivers.png", "theoria-far-rivers.png"]) {
    const png = readPNG(readFileSync(baked(name))), rivers = decodeRiverMap(png.data, png.channels);
    let on = 0;
    for (let i = 0; i < rivers.data.length; i += 4) if (Math.abs(rivers.data[i] - 127.5) < 3 && Math.abs(rivers.data[i + 1] - 127.5) < 3) on++;
    assert.ok(on > 1000, `${name}: ${on} points on a river`);
  }
});

test("the clouds' floor: smooth ground over the land, valleys below their surroundings, the sea marked", async () => {
  const { cloudFloor, FLOOR_REACH, FLOOR_SIZE } = await import("../../js/oikoumene/sim/cloud-floor.js");
  const floor = cloudFloor(massif), at = (east, north) => {
    const i = Math.floor((east + FLOOR_REACH) / (2 * FLOOR_REACH) * FLOOR_SIZE), j = Math.floor((north + FLOOR_REACH) / (2 * FLOOR_REACH) * FLOOR_SIZE);
    return floor.data.subarray((j * FLOOR_SIZE + i) * 4, (j * FLOOR_SIZE + i) * 4 + 4);
  };
  assert.ok(at(0, 0)[0] > 6, "high round the summit");
  assert.ok(at(-100, 0)[0] < 1.5 && at(100, 0)[0] > 3, "low west, high east");
  assert.equal(at(-120 * Math.sin(Math.PI / 9), -120 * Math.cos(Math.PI / 9))[2], 1, "sea to the south-south-west");
  let valleys = 0;
  for (let o = 1; o < floor.data.length; o += 4) if (floor.data[o] > .1) valleys++;
  assert.ok(valleys > 2000, `${valleys} valley texels`);
});

test("the clouds' floor keeps the summit at its full height for its shadow", async () => {
  const { cloudFloor, FLOOR_REACH, FLOOR_SIZE } = await import("../../js/oikoumene/sim/cloud-floor.js");
  const floor = cloudFloor(massif), mid = FLOOR_SIZE / 2;
  let most = 0;
  for (const j of [mid - 1, mid]) for (const i of [mid - 1, mid]) most = Math.max(most, floor.data[(j * FLOOR_SIZE + i) * 4 + 3]);
  assert.ok(most > massifSummit(massif) - .25, `top ${most.toFixed(2)} by the summit`);
  assert.ok(FLOOR_REACH > 100);
});
