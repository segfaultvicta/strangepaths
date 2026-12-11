import { test } from "node:test";
import assert from "node:assert/strict";

import { newYearTotality, calendarRound, epochLongitude } from "../../js/oikoumene/sim/core.js";
import { rad } from "../../js/oikoumene/sim/maths.js";
import { defaultState, restoreState, serializeState, DEFAULT_FOV, MAX_FOV } from "../../js/oikoumene/state.js";

test("restoreState returns defaults for unusable raw values without throwing", () => {
  const expected = defaultState();
  for (const raw of [undefined, null, "", "{", "null", "[]", "42", "\"text\""]) {
    assert.doesNotThrow(() => restoreState(raw));
    assert.deepEqual(restoreState(raw), expected, `raw ${JSON.stringify(raw)}`);
  }
});

test("wrong-type and out-of-range fields take their own defaults, keeping valid siblings", () => {
  const defaults = defaultState();
  const saved = {
    site: "moon",
    simDay: "late",
    notch: 2.5,
    rate: 0.5,
    view: { bearing: 10, altitude: 30, fieldOfView: 500 },
  };
  const restored = restoreState(JSON.stringify(saved));
  assert.equal(restored.site, defaults.site);
  assert.equal(restored.simDay, newYearTotality);
  // A fractional notch is not a notch; the old time bar's rate is ignored.
  assert.equal(restored.notch, defaults.notch);
  assert.equal("rate" in restored, false);
  assert.equal(restored.view.bearing, 10);
  assert.equal(restored.view.altitude, 30);
  // Too wide: brought in to the maximum.
  assert.equal(restored.view.fieldOfView, MAX_FOV);
});

test("a first visit runs forward at one second a second; notches outside -9..9 fall back to that", () => {
  assert.equal(defaultState().notch, 1);
  for (const notch of [10, -10, "1", null]) assert.equal(restoreState(JSON.stringify({ notch })).notch, 1);
  for (const notch of [-9, 0, 9]) assert.equal(restoreState(JSON.stringify({ notch })).notch, notch);
});

test("simDay wraps into the Round (it repeats every 52 years) and bearing is wrapped", () => {
  const late = restoreState(JSON.stringify({ simDay: newYearTotality + 3 * calendarRound + 10.25, view: { bearing: -90 } }));
  assert.ok(Math.abs(late.simDay - (newYearTotality + 10.25)) < 1e-6);
  assert.equal(late.view.bearing, 270);
  const early = restoreState(JSON.stringify({ simDay: newYearTotality - 1 }));
  assert.ok(Math.abs(early.simDay - (newYearTotality + calendarRound - 1)) < 1e-6);
});

test("unknown site falls back to the default site and its view defaults", () => {
  const restored = restoreState(JSON.stringify({ site: "moon" }));
  assert.equal(restored.site, defaultState().site);
  assert.deepEqual(restored.view, defaultState().view);
});

test("missing view uses the restored site's default view, with the user's overrides", () => {
  // Theoria: the handoff's table says 250°, -7°; the user's override (camera.js) faces Drakon at 253°, -3°.
  const restored = restoreState(JSON.stringify({ site: "rim" }));
  assert.equal(restored.view.bearing, 253);
  assert.equal(restored.view.altitude, -3);
  assert.equal(restored.view.fieldOfView, DEFAULT_FOV);
});

test("a first visit faces the default site's overridden view (Synydron faces Drakon)", () => {
  assert.equal(defaultState().site, "near");
  assert.equal(defaultState().view.bearing, 300);
  assert.equal(defaultState().view.altitude, 55);
});

test("narrow viewports default every panel to collapsed when nothing is saved", () => {
  assert.deepEqual(restoreState(undefined, { narrow: true }).panels,
    { eschara: false, drakon: false, oikoumene: false });
  assert.deepEqual(defaultState({ narrow: true }).panels,
    { eschara: false, drakon: false, oikoumene: false });
});

test("saved panel choices win over the narrow default", () => {
  const saved = JSON.stringify({ panels: { eschara: true, drakon: false, oikoumene: true } });
  assert.deepEqual(restoreState(saved, { narrow: true }).panels,
    { eschara: true, drakon: false, oikoumene: true });
});

test("non-boolean panel values fall back to the narrow default per panel", () => {
  const saved = JSON.stringify({ panels: { eschara: "yes", drakon: false } });
  assert.deepEqual(restoreState(saved, { narrow: false }).panels,
    { eschara: true, drakon: false, oikoumene: true });
});

test("a valid non-default state survives a serialize and restore round trip", () => {
  const state = {
    panels: { eschara: false, drakon: true, oikoumene: false },
    site: "rim",
    simDay: newYearTotality + 1234.5,
    notch: -4,
    view: { bearing: 10.5, altitude: -20, fieldOfView: 60 },
    cameras: {
      systemOrbit: { yaw: 10, pitch: 20 },
      moonOrbit: { yaw: 200, pitch: -5 },
      moonGlobe: { yaw: 0, pitch: 14 },
    },
    followMoon: true,
  };
  assert.deepEqual(restoreState(serializeState(state)), state);
});

test("defaults carry the handoff panel cameras in degrees and the near-side toggle off", () => {
  const { cameras, followMoon } = defaultState();
  assert.deepEqual(cameras.systemOrbit, { yaw: -90, pitch: 90 });
  assert.ok(Math.abs(cameras.moonOrbit.yaw - (epochLongitude / rad + 56)) < 1e-9);
  assert.equal(cameras.moonOrbit.pitch, 32);
  assert.deepEqual(cameras.moonGlobe, { yaw: 0, pitch: 14 });
  assert.equal(followMoon, false);
});

test("a malformed camera falls back per camera and keeps valid siblings", () => {
  const defaults = defaultState();
  const cases = [
    { cameras: "oops" },
    { cameras: null },
    { cameras: { systemOrbit: { yaw: 10, pitch: 200 }, moonOrbit: { yaw: "x", pitch: 5 }, moonGlobe: { yaw: 30, pitch: -20 } } },
  ];
  for (const saved of cases) {
    let restored;
    assert.doesNotThrow(() => { restored = restoreState(JSON.stringify(saved)); });
    if (saved.cameras && typeof saved.cameras === "object" && saved.cameras.moonGlobe) {
      assert.deepEqual(restored.cameras.systemOrbit, defaults.cameras.systemOrbit);
      assert.deepEqual(restored.cameras.moonOrbit, defaults.cameras.moonOrbit);
      assert.deepEqual(restored.cameras.moonGlobe, { yaw: 30, pitch: -20 });
    } else {
      assert.deepEqual(restored.cameras, defaults.cameras);
    }
  }
});

test("a valid camera yaw is wrapped to [0, 360) and pitch bounds are inclusive", () => {
  const restored = restoreState(JSON.stringify({
    cameras: { systemOrbit: { yaw: -90, pitch: 90 }, moonGlobe: { yaw: 725, pitch: -90 } },
  }));
  assert.deepEqual(restored.cameras.systemOrbit, { yaw: 270, pitch: 90 });
  assert.deepEqual(restored.cameras.moonGlobe, { yaw: 5, pitch: -90 });
});

test("followMoon must be a strict boolean", () => {
  assert.equal(restoreState(JSON.stringify({ followMoon: "yes" })).followMoon, false);
  assert.equal(restoreState(JSON.stringify({ followMoon: true })).followMoon, true);
});

test("cameras and followMoon survive a serialize/restore round trip", () => {
  const state = defaultState();
  // Restore wraps yaw into [0, 360), so the round trip uses in-range yaws (-90 restores as 270).
  state.cameras.systemOrbit = { yaw: 270, pitch: 90 };
  state.cameras.moonGlobe = { yaw: 123.5, pitch: -40 };
  state.followMoon = true;
  const restored = restoreState(serializeState(state));
  assert.deepEqual(restored.cameras, state.cameras);
  assert.equal(restored.followMoon, true);
});
