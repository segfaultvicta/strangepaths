import { test } from "node:test";
import assert from "node:assert/strict";

import { shrineHit, towerParts, eyeAboveGroundKm, underShrine, towerCentre, EYE_KM, TOWER } from "../../js/oikoumene/sim/shrine.js";

const rad = Math.PI / 180;
// A unit ray at a bearing (degrees from north, clockwise) and an altitude (degrees above level).
const ray = (bearing, altitude) => [
  Math.sin(bearing * rad) * Math.cos(altitude * rad), Math.cos(bearing * rad) * Math.cos(altitude * rad), Math.sin(altitude * rad),
];

test("the eye stands EYE_KM above the gallery floor at every pillar site", () => {
  assert.ok(Math.abs(eyeAboveGroundKm("pole") - (TOWER.floorKm + EYE_KM)) < 1e-12);
  assert.ok(Math.abs(eyeAboveGroundKm("near") - (7 + EYE_KM)) < 1e-12, "Synydron's gallery floats 7 km up");
  const [ce, cn] = towerCentre();
  assert.ok(underShrine(ce, cn) && underShrine(ce + .002, cn) && !underShrine(ce + .003, cn));
  // A corner of the eight-sided base is closer than its flat face.
  assert.ok(!underShrine(ce + .002, cn + .002));
});

test("straight down lands on the floor at the eye's height; level and upward rays see nothing", () => {
  const down = shrineHit([0, 0, -1]);
  assert.equal(down.part, "floor");
  assert.deepEqual(down.normal, [0, 0, 1]);
  assert.ok(Math.abs(down.distance - EYE_KM) < 1e-12);
  for (const bearing of [0, 45, 173, 300]) {
    assert.equal(shrineHit(ray(bearing, 0)), null);
    assert.equal(shrineHit(ray(bearing, 20)), null);
  }
});

// The parapet is switched off by default (TOWER.parapet); these tests build the tower with it, so it still works when
// it is switched back on.
// The parapet's tests use the earlier placement (eye near the south parapet), which eyeAtCentre: false restores.
const withParapet = towerParts({ ...TOWER, parapet: true, eyeAtCentre: false });

test("by default the gallery has no parapet: nothing stands above the floor", () => {
  assert.equal(TOWER.parapet, false);
  assert.equal(towerParts().parapet, null);
  for (let bearing = 0; bearing < 360; bearing += 15) assert.notEqual(shrineHit(ray(bearing, -20))?.part, "parapet");
});

test("with the parapet: across the gallery it is in view just below level, facing the eye", () => {
  for (let bearing = -60; bearing <= 60; bearing += 7.5) {
    const d = ray(bearing, -20);
    const face = shrineHit(d, withParapet);
    assert.equal(face?.part, "parapet", `bearing ${bearing}`);
    assert.ok(face.normal[0] * d[0] + face.normal[1] * d[1] + face.normal[2] * d[2] < 0, "the face looks back at the eye");
  }
  assert.equal(shrineHit(ray(0, -60), withParapet)?.part, "floor", "the floor behind the observer");
});

test("with the parapet: the eye stands near the south parapet: looking out that way it clears the edge sooner than looking north", () => {
  // South, 30° down: over the near parapet to the ground.
  assert.equal(shrineHit(ray(180, -30), withParapet), null);
  // North, 30° down: the far side of the gallery.
  assert.notEqual(shrineHit(ray(0, -30), withParapet), null);
  // Over the parapet top the ray clears the tower: its body is hidden below the gallery.
  for (const bearing of [0, 22.5, 45, 173]) assert.equal(shrineHit(ray(bearing, -8), withParapet), null);
});

test("the eye stands at the centre of the compass rose", () => {
  assert.deepEqual(towerCentre(TOWER), [0, 0]);
});

test("the gallery floor's top outer edges are bevelled, visibly from the centre of the rose", () => {
  // A point halfway across the sloping rim, seen from the eye: the hit is the bevel, with its outward-and-up normal.
  const flat = TOWER.galleryApothemKm - TOWER.floorBevelKm;
  const reach = flat + .5 * TOWER.floorBevelKm;
  const altitude = -Math.atan2(EYE_KM + .5 * TOWER.floorBevelDropKm, reach) * 180 / Math.PI;
  const hit = shrineHit(ray(90, altitude));
  assert.equal(hit?.part, "floor");
  const length = Math.hypot(TOWER.floorBevelKm, TOWER.floorBevelDropKm);
  assert.ok(Math.abs(hit.normal[0] - TOWER.floorBevelDropKm / length) < 1e-9, `normal ${hit.normal}`);
  assert.ok(Math.abs(hit.normal[2] - TOWER.floorBevelKm / length) < 1e-9, `normal ${hit.normal}`);
  // Nearer in, the flat top.
  const inner = shrineHit(ray(90, -Math.atan2(EYE_KM, .5 * flat) * 180 / Math.PI));
  assert.deepEqual(inner.normal, [0, 0, 1]);
});

test("the Alsos has its own pillar, its gallery well above the canopy; Theoria the Telesterion's, raised over its summit; other sites stand on the ground", async () => {
  const { ALSOS_TOWER, THEORIA_TOWER, hasShrine } = await import("../../js/oikoumene/sim/shrine.js");
  assert.ok(hasShrine("alsos") && hasShrine("pole") && hasShrine("rim") && hasShrine("far") && hasShrine("near"));
  assert.ok(Math.abs(eyeAboveGroundKm("rim") - (THEORIA_TOWER.floorKm + EYE_KM)) < 1e-12);
  assert.ok(THEORIA_TOWER.floorKm > .035, "over the summit's own top, 15 m above the pillar's foot");
  assert.ok(Math.abs(eyeAboveGroundKm("alsos") - (ALSOS_TOWER.floorKm + EYE_KM)) < 1e-12);
  assert.ok(ALSOS_TOWER.floorKm > .05, "above old-growth crowns");
});
