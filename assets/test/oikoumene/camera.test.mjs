import { test } from "node:test";
import assert from "node:assert/strict";

import { tau, rad } from "../../js/oikoumene/sim/maths.js";
import {
  createSurfaceCamera, siteDefaults, nearestBearing, springStep, easeZoom, wheelPixels, pinchFov,
  clampFov, clampAltitude, wrapBearing, FOV_MIN, FOV_MAX, ALTITUDE_LIMIT, ZOOM_PER_PIXEL, PAN_WEIGHT_MS,
} from "../../js/oikoumene/camera.js";

const close = (actual, expected, epsilon = 1e-9) =>
  assert.ok(Math.abs(actual - expected) <= epsilon, `expected ${actual} to be within ${epsilon} of ${expected}`);

// Minimal canvas stand-in: records listeners, dispatches events, and fakes pointer capture.
function fakeCanvas({ clientHeight = 600 } = {}) {
  const listeners = new Map();
  const captured = [];
  return {
    clientHeight,
    captured,
    addEventListener(type, fn, options) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push({ fn, options });
    },
    removeEventListener(type, fn) {
      const list = listeners.get(type) ?? [];
      listeners.set(type, list.filter(entry => entry.fn !== fn));
    },
    setPointerCapture(id) { captured.push(id); },
    listeners(type) { return listeners.get(type) ?? []; },
    listenerCount(type) { return this.listeners(type).length; },
    dispatch(type, event = {}) {
      const e = { preventDefault() { e.prevented = true; }, ...event };
      for (const { fn } of listeners.get(type) ?? []) fn(e);
      return e;
    },
  };
}

const down = (pointerId, clientX, clientY, extra = {}) => ({ pointerId, clientX, clientY, button: 0, ...extra });

test("siteDefaults converts the site table's azimuth and elevation to radians", () => {
  // Teratourgeion can't see the giant, so it keeps the site table's view.
  const far = siteDefaults("far");
  close(far.bearing, 344 * rad);
  close(far.altitude, 4 * rad);
});

test("sites that can see the giant face it by default", () => {
  close(siteDefaults("near").bearing, 300 * rad);
  close(siteDefaults("pole").bearing, 181 * rad);
  close(siteDefaults("alsos").bearing, 265 * rad);
  close(siteDefaults("rim").bearing, 253 * rad);
});

test("siteDefaults throws for an unknown site", () => {
  assert.throws(() => siteDefaults("nowhere"), /Unknown observation site/);
});

test("constants match the observatory port", () => {
  assert.equal(ZOOM_PER_PIXEL, 0.02);
  assert.equal(PAN_WEIGHT_MS, 300);
  close(FOV_MIN, 20 * rad);
  close(FOV_MAX, 78 * rad);
  close(ALTITUDE_LIMIT, 89.9 * rad);
});

test("nearestBearing shifts the goal by whole turns to lie within pi of the state", () => {
  close(nearestBearing(0.1, tau - 0.1), tau + 0.1, 1e-12);
  close(nearestBearing(tau - 0.1, 0.1), -0.1, 1e-12);
  close(nearestBearing(1, 1.5), 1, 1e-12);
  const goal = nearestBearing(-5, 2);
  assert.ok(Math.abs(goal - 2) <= Math.PI + 1e-12);
  close(goal % tau, (-5 % tau + tau) % tau, 1e-9);
});

test("wrapBearing and clamps keep values inside their ranges", () => {
  close(wrapBearing(-0.5), tau - 0.5, 1e-12);
  close(wrapBearing(tau + 0.25), 0.25, 1e-12);
  close(clampFov(0), FOV_MIN);
  close(clampFov(10), FOV_MAX);
  close(clampFov(1), 1);
  close(clampAltitude(3), ALTITUDE_LIMIT);
  close(clampAltitude(-3), -ALTITUDE_LIMIT);
});

test("springStep moves towards the goal without overshooting and settles", () => {
  let position = 0, velocity = 0;
  let previous = position;
  for (let i = 0; i < 2000; i++) {
    ({ position, velocity } = springStep(position, velocity, 1, 16));
    assert.ok(position >= previous - 1e-12, "critically damped spring must not move backwards");
    assert.ok(position <= 1 + 1e-12, "critically damped spring must not overshoot");
    previous = position;
  }
  close(position, 1, 1e-6);
});

test("springStep with dt 0 leaves the position where it is", () => {
  const { position, velocity } = springStep(0.4, 0, 1, 0);
  close(position, 0.4, 1e-12);
  close(velocity, 0, 1e-12);
});

test("easeZoom moves a fraction per time constant and snaps within 0.01 degrees", () => {
  const oneTau = easeZoom(0, 1, 220);
  close(oneTau, 1 - Math.exp(-1), 1e-12);
  close(easeZoom(1, 1, 16), 1);
  const nearly = 1 - 0.005 * rad;
  assert.equal(easeZoom(nearly, 1, 0), 1, "within 0.01 degrees of the goal it snaps to the goal");
  assert.equal(easeZoom(0.5, 0.5, 100), 0.5);
});

test("wheelPixels normalises line and page deltas and clamps to ±150", () => {
  assert.equal(wheelPixels({ deltaY: 40, deltaMode: 0 }, 600), 40);
  assert.equal(wheelPixels({ deltaY: -3, deltaMode: 1 }, 600), -99);
  assert.equal(wheelPixels({ deltaY: 0.5, deltaMode: 2 }, 600), 150, "page mode uses the viewport height, then clamps");
  assert.equal(wheelPixels({ deltaY: 1000, deltaMode: 0 }, 600), 150);
  assert.equal(wheelPixels({ deltaY: -1000, deltaMode: 0 }, 600), -150);
});

test("pinchFov scales inversely with finger distance and clamps", () => {
  close(pinchFov(1, 100, 200), 0.5, 1e-12);
  close(pinchFov(.5, 100, 50), 1, 1e-12);
  close(pinchFov(1, 100, 10), FOV_MAX, 1e-12);
  close(pinchFov(60 * rad, 100, 100), 60 * rad, 1e-12);
});

test("createSurfaceCamera wraps and clamps its initial view", () => {
  const camera = createSurfaceCamera({ bearing: -0.25, altitude: 2, fieldOfView: 300 * rad });
  close(camera.state.bearing, tau - 0.25, 1e-12);
  close(camera.state.altitude, ALTITUDE_LIMIT, 1e-12);
  close(camera.state.fieldOfView, FOV_MAX, 1e-12);
});

test("reset moves bearing and altitude to the site and leaves the field of view alone", () => {
  const camera = createSurfaceCamera({ bearing: 0, altitude: 0, fieldOfView: 60 * rad });
  camera.reset("far");
  close(camera.state.bearing, 344 * rad, 1e-12);
  close(camera.state.altitude, 4 * rad, 1e-12);
  close(camera.state.fieldOfView, 60 * rad, 1e-12);
  camera.step(10000);
  close(camera.state.bearing, 344 * rad, 1e-9);
  close(camera.state.altitude, 4 * rad, 1e-9);
});

test("setView sets state and goal immediately, so a step does not move the view", () => {
  const camera = createSurfaceCamera({ bearing: 0, altitude: 0, fieldOfView: 60 * rad });
  camera.setView({ bearing: 1, altitude: 0.5, fieldOfView: 45 * rad });
  close(camera.state.bearing, 1, 1e-12);
  close(camera.state.altitude, 0.5, 1e-12);
  close(camera.state.fieldOfView, 45 * rad, 1e-12);
  camera.step(16);
  close(camera.state.bearing, 1, 1e-12);
  close(camera.state.fieldOfView, 45 * rad, 1e-12);
});

test("step pans the state towards the goal along the short way round the bearing circle", () => {
  const camera = createSurfaceCamera({ bearing: 0.1, altitude: 0, fieldOfView: 60 * rad });
  const canvas = fakeCanvas();
  camera.attach(canvas);
  canvas.dispatch("keydown", { key: "ArrowLeft" });   // goal moves to bearing -8°
  for (let i = 0; i < 4000; i++) camera.step(16);
  close(camera.state.bearing, wrapBearing(0.1 - 8 * rad), 1e-6);
  assert.ok(camera.state.bearing >= 0 && camera.state.bearing < tau);
});

test("step settles exactly on the goal and carries no momentum afterwards", () => {
  const camera = createSurfaceCamera({ bearing: 0, altitude: 0, fieldOfView: 60 * rad });
  const canvas = fakeCanvas();
  camera.attach(canvas);
  canvas.dispatch("keydown", { key: "ArrowUp" });
  for (let i = 0; i < 4000; i++) camera.step(16);
  assert.equal(camera.state.altitude, 8 * rad, "the spring snaps exactly onto the goal");
  const before = camera.state.altitude;
  camera.step(16);
  assert.equal(camera.state.altitude, before);
});

test("step eases the field of view towards the wheel goal", () => {
  const camera = createSurfaceCamera({ bearing: 0, altitude: 0, fieldOfView: 60 * rad });
  const canvas = fakeCanvas({ clientHeight: 600 });
  camera.attach(canvas);
  canvas.dispatch("wheel", { deltaY: 100, deltaMode: 0 });
  close(camera.state.fieldOfView, 60 * rad, 1e-12, "wheel changes the goal, not the state");
  camera.step(220);
  const partway = 60 * rad + (100 * ZOOM_PER_PIXEL * rad) * (1 - Math.exp(-1));
  close(camera.state.fieldOfView, partway, 1e-12, "one time constant moves 1 - 1/e of the way");
  for (let i = 0; i < 2000; i++) camera.step(16);
  close(camera.state.fieldOfView, 60 * rad + 100 * ZOOM_PER_PIXEL * rad, 1e-12);
});

test("wheel prevents the default page scroll and clamps the goal", () => {
  const camera = createSurfaceCamera({ bearing: 0, altitude: 0, fieldOfView: 60 * rad });
  const canvas = fakeCanvas();
  camera.attach(canvas);
  const event = canvas.dispatch("wheel", { deltaY: 150, deltaMode: 0 });
  assert.equal(event.prevented, true);
  for (let i = 0; i < 200; i++) canvas.dispatch("wheel", { deltaY: 150, deltaMode: 0 });
  for (let i = 0; i < 4000; i++) camera.step(16);
  close(camera.state.fieldOfView, FOV_MAX, 1e-12);
  assert.ok(canvas.listenerCount("wheel") === 1);
});

test("wheel listener is registered as non-passive so preventDefault works", () => {
  const camera = createSurfaceCamera({ bearing: 0, altitude: 0, fieldOfView: 60 * rad });
  const canvas = fakeCanvas();
  camera.attach(canvas);
  const [entry] = canvas.listeners("wheel");
  assert.equal(entry.options.passive, false);
});

test("primary-button drag grabs the sky: dragging right turns the bearing down, down raises the altitude", () => {
  const camera = createSurfaceCamera({ bearing: 1, altitude: 0, fieldOfView: 60 * rad });
  const canvas = fakeCanvas({ clientHeight: 600 });
  camera.attach(canvas);
  canvas.dispatch("pointerdown", down(7, 100, 100));
  assert.deepEqual(canvas.captured, [7]);
  canvas.dispatch("pointermove", { pointerId: 7, clientX: 160, clientY: 100 });
  for (let i = 0; i < 4000; i++) camera.step(16);
  close(camera.state.bearing, 1 - 60 * (60 * rad / 600), 1e-6);
  canvas.dispatch("pointermove", { pointerId: 7, clientX: 160, clientY: 130 });
  for (let i = 0; i < 4000; i++) camera.step(16);
  close(camera.state.altitude, 30 * (60 * rad / 600), 1e-6);
});

test("drag sensitivity is field of view over clientHeight, so a full-height drag turns by the field of view", () => {
  const camera = createSurfaceCamera({ bearing: 0, altitude: 0, fieldOfView: 60 * rad });
  const canvas = fakeCanvas({ clientHeight: 500 });
  camera.attach(canvas);
  canvas.dispatch("pointerdown", down(1, 0, 0));
  canvas.dispatch("pointermove", { pointerId: 1, clientX: 0, clientY: 500 });
  for (let i = 0; i < 4000; i++) camera.step(16);
  close(camera.state.altitude, Math.min(60 * rad, ALTITUDE_LIMIT), 1e-6, "turned by the field of view");
});

test("secondary buttons do not start a drag", () => {
  const camera = createSurfaceCamera({ bearing: 0, altitude: 0, fieldOfView: 60 * rad });
  const canvas = fakeCanvas();
  camera.attach(canvas);
  canvas.dispatch("pointerdown", down(2, 0, 0, { button: 2 }));
  assert.deepEqual(canvas.captured, []);
  canvas.dispatch("pointermove", { pointerId: 2, clientX: 200, clientY: 0 });
  for (let i = 0; i < 4000; i++) camera.step(16);
  close(camera.state.bearing, 0, 1e-12);
});

test("lostpointercapture ends the drag, so further moves do nothing", () => {
  const camera = createSurfaceCamera({ bearing: 0, altitude: 0, fieldOfView: 60 * rad });
  const canvas = fakeCanvas();
  camera.attach(canvas);
  canvas.dispatch("pointerdown", down(3, 0, 0));
  canvas.dispatch("lostpointercapture", { pointerId: 3 });
  canvas.dispatch("pointermove", { pointerId: 3, clientX: 300, clientY: 0 });
  for (let i = 0; i < 4000; i++) camera.step(16);
  close(camera.state.bearing, 0, 1e-12);
});

test("arrow keys step the goal by 8 degrees and prevent default; other keys are ignored", () => {
  const camera = createSurfaceCamera({ bearing: 0, altitude: 0, fieldOfView: 60 * rad });
  const canvas = fakeCanvas();
  camera.attach(canvas);
  assert.equal(canvas.dispatch("keydown", { key: "ArrowRight" }).prevented, true);
  assert.equal(canvas.dispatch("keydown", { key: "ArrowDown" }).prevented, true);
  assert.equal(canvas.dispatch("keydown", { key: "x" }).prevented, undefined);
  for (let i = 0; i < 4000; i++) camera.step(16);
  close(camera.state.bearing, 8 * rad, 1e-6);
  close(camera.state.altitude, -8 * rad, 1e-6);
});

test("+ and = narrow the field of view goal by 3 degrees, - widens it, both clamped", () => {
  const camera = createSurfaceCamera({ bearing: 0, altitude: 0, fieldOfView: 60 * rad });
  const canvas = fakeCanvas();
  camera.attach(canvas);
  canvas.dispatch("keydown", { key: "+" });
  canvas.dispatch("keydown", { key: "=" });
  for (let i = 0; i < 4000; i++) camera.step(16);
  close(camera.state.fieldOfView, 54 * rad, 1e-6);
  canvas.dispatch("keydown", { key: "-" });
  for (let i = 0; i < 4000; i++) camera.step(16);
  close(camera.state.fieldOfView, 57 * rad, 1e-6);
});

test("two pointers pinch: spreading narrows the field of view, closing widens it", () => {
  const camera = createSurfaceCamera({ bearing: 0, altitude: 0, fieldOfView: 60 * rad });
  const canvas = fakeCanvas();
  camera.attach(canvas);
  canvas.dispatch("pointerdown", down(1, 100, 100));
  canvas.dispatch("pointerdown", down(2, 200, 100));       // distance 100
  canvas.dispatch("pointermove", { pointerId: 2, clientX: 300, clientY: 100 });   // distance 200
  for (let i = 0; i < 4000; i++) camera.step(16);
  close(camera.state.fieldOfView, 30 * rad, 1e-6);
  canvas.dispatch("pointermove", { pointerId: 2, clientX: 150, clientY: 100 });   // distance 50
  for (let i = 0; i < 4000; i++) camera.step(16);
  close(camera.state.fieldOfView, clampFov(60 * rad * 100 / 50), 1e-6);
});

test("a third pointer is ignored and lifting a pinch finger ends the pinch", () => {
  const camera = createSurfaceCamera({ bearing: 0, altitude: 0, fieldOfView: 60 * rad });
  const canvas = fakeCanvas();
  camera.attach(canvas);
  canvas.dispatch("pointerdown", down(1, 0, 0));
  canvas.dispatch("pointerdown", down(2, 100, 0));
  canvas.dispatch("pointerdown", down(3, 500, 0));
  assert.deepEqual(canvas.captured, [1, 2]);
  canvas.dispatch("lostpointercapture", { pointerId: 2 });
  canvas.dispatch("pointermove", { pointerId: 1, clientX: 300, clientY: 0 });
  for (let i = 0; i < 4000; i++) camera.step(16);
  close(camera.state.fieldOfView, 60 * rad, 1e-6, "pinch ended, so the FoV stays put");
});

test("detach removes every listener and cancels a gesture in progress", () => {
  const camera = createSurfaceCamera({ bearing: 0, altitude: 0, fieldOfView: 60 * rad });
  const canvas = fakeCanvas();
  const detach = camera.attach(canvas);
  canvas.dispatch("pointerdown", down(1, 0, 0));
  detach();
  for (const type of ["pointerdown", "pointermove", "pointerup", "pointercancel", "lostpointercapture", "keydown", "wheel"]) {
    assert.equal(canvas.listenerCount(type), 0, `${type} listener should be removed`);
  }
  canvas.dispatch("keydown", { key: "ArrowRight" });
  for (let i = 0; i < 4000; i++) camera.step(16);
  close(camera.state.bearing, 0, 1e-12);
});

test("the Alsos defaults to looking west at Drakon, overriding the handoff's 72°", async () => {
  const { siteDefaults } = await import("../../js/oikoumene/camera.js");
  const view = siteDefaults("alsos");
  assert.ok(Math.abs(view.bearing - 265 * Math.PI / 180) < 1e-12);
});
