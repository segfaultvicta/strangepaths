import { test } from "node:test";
import assert from "node:assert/strict";

import { rad, tau } from "../../js/oikoumene/sim/maths.js";
import { locationFor, skyAt, epochLongitude, moonFrame, distance } from "../../js/oikoumene/sim/core.js";
import { orbitGeometry } from "../../js/oikoumene/sim/orbit-geometry.js";
import { flowWidth, flowHeight } from "../../js/oikoumene/sim/weather.js";
import { cameraBasis } from "../../js/oikoumene/sim/globe.js";
import { fluxTube, BASELINE, tubeColour } from "../../js/oikoumene/sim/aurora.js";
import { createDiagrams, shadowIndex, viewDefaults } from "../../js/oikoumene/diagrams.js";

const close = (actual, expected, epsilon = 1e-9) =>
  assert.ok(Math.abs(actual - expected) <= epsilon, `expected ${actual} to be within ${epsilon} of ${expected}`);

// Recording 2D context: every drawing call is pushed onto `calls` as [name, ...args].
function fakeContext() {
  const calls = [];
  const record = name => (...args) => { calls.push([name, ...args]); };
  const ctx = {
    calls,
    fillStyle: "", strokeStyle: "", lineWidth: 1, globalAlpha: 1, font: "", lineJoin: "", lineCap: "",
    setTransform: record("setTransform"),
    clearRect: record("clearRect"),
    fillRect: record("fillRect"),
    beginPath: record("beginPath"),
    arc: record("arc"),
    // stroke and fill also record the style in force, so tests can tell the aurora strokes apart.
    fill: () => { calls.push(["fill", ctx.fillStyle]); },
    stroke: () => { calls.push(["stroke", ctx.strokeStyle, ctx.lineWidth]); },
    moveTo: record("moveTo"),
    lineTo: record("lineTo"),
    setLineDash: record("setLineDash"),
    putImageData: record("putImageData"),
    drawImage: record("drawImage"),
    createRadialGradient: (...args) => { calls.push(["createRadialGradient", ...args]); return { addColorStop: record("addColorStop") }; },
    createImageData: (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
  };
  return ctx;
}

// Minimal element: attributes, dataset, listeners, pointer capture and a 2D context.
function fakeElement({ clientWidth = 338, clientHeight = 134, dataset = {} } = {}) {
  const listeners = new Map();
  const attributes = new Map();
  const captured = [];
  const ctx = fakeContext();
  const element = {
    clientWidth, clientHeight, width: 0, height: 0, dataset, ctx, captured,
    setAttribute(name, value) { attributes.set(name, String(value)); },
    getAttribute(name) { return attributes.get(name); },
    getContext() { return ctx; },
    setPointerCapture(id) { captured.push(id); },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      listeners.set(type, (listeners.get(type) ?? []).filter(f => f !== fn));
    },
    listenerCount(type) { return (listeners.get(type) ?? []).length; },
    totalListeners() { return [...listeners.values()].reduce((sum, list) => sum + list.length, 0); },
    dispatch(type, event = {}) { for (const fn of [...(listeners.get(type) ?? [])]) fn(event); },
  };
  return element;
}

const pointer = (x, y, extra = {}) => ({ button: 0, pointerId: 1, clientX: x, clientY: y, ...extra });
const key = (name) => { const event = { key: name, prevented: false, preventDefault() { this.prevented = true; } }; return event; };

const sampleTime = 100;
const location = locationFor(-22.125, 125.125);
const reading = skyAt(sampleTime, location);
const geometry = orbitGeometry(sampleTime, reading.solar);

// Smallest cloud map drakonSurface can index: 4×4 colour and lightning, a 144×73 flow field.
const cloud = {
  width: 4, height: 4,
  color: new Uint8Array(4 * 4 * 3).fill(128),
  lightningMaps: [0, 1, 2].map(() => new Uint8Array(4 * 4 * 3)),
};
const weather = {
  flow: new Float32Array(2 * flowWidth * flowHeight),
  lightningSheet: [0, 1, 2].map(() => new Float32Array(256)),
  lightningFork: [0, 1, 2].map(() => new Float32Array(256)),
};

function makeDiagrams(overrides = {}) {
  const solar = fakeElement({ clientWidth: 338, clientHeight: 134 });
  const moon = fakeElement({
    clientWidth: 338, clientHeight: 134,
    dataset: {
      labelTemplate: "View centred on the giant. {shadow}.",
      labelShadows: "Direct Sun|Sun below horizon|Partial eclipse|Total eclipse",
    },
  });
  const follow = fakeElement();
  const resets = ["systemOrbit", "moonOrbit", "moonGlobe"].map(id => fakeElement({ dataset: { reset: id } }));
  const changes = [];
  const offscreens = [];
  const options = {
    solarCanvas: solar,
    moonCanvas: moon,
    followButton: follow,
    resetButtons: resets,
    cameras: {
      systemOrbit: { yaw: -90, pitch: 90 },
      moonOrbit: { yaw: epochLongitude / rad + 56, pitch: 32 },
      moonGlobe: { yaw: 0, pitch: 14 },
    },
    followMoon: false,
    onChange: () => changes.push("change"),
    getDevicePixelRatio: () => 1,
    makeOffscreen: () => { const canvas = fakeElement(); offscreens.push(canvas); return canvas; },
    ...overrides,
  };
  const diagrams = createDiagrams(options);
  return { diagrams, solar, moon, follow, resets, changes, offscreens };
}

const drawAll = (diagrams, extra = {}) =>
  diagrams.draw({ time: sampleTime, reading, geometry, location, cloud, weather, ...extra });

test("draw() skips invisible diagrams: no context calls on either canvas or its raster", () => {
  const { diagrams, solar, moon, offscreens } = makeDiagrams();
  diagrams.setVisible("eschara", false);
  diagrams.setVisible("drakon", false);
  drawAll(diagrams);
  assert.deepEqual(solar.ctx.calls, []);
  assert.deepEqual(moon.ctx.calls, []);
  assert.deepEqual(offscreens.map(canvas => canvas.ctx.calls), [[], []]);
  assert.equal(moon.getAttribute("aria-label"), undefined);
  assert.equal(solar.width, 0);
  diagrams.destroy();
});

test("draw() renders only the visible diagram", () => {
  const { diagrams, solar, moon } = makeDiagrams();
  diagrams.setVisible("eschara", false);
  drawAll(diagrams);
  assert.deepEqual(solar.ctx.calls, []);
  assert.ok(moon.ctx.calls.length > 0);
  diagrams.destroy();
});

test("cameras getter returns degrees from restored input", () => {
  const { diagrams } = makeDiagrams({
    cameras: {
      systemOrbit: { yaw: 30, pitch: -20 },
      moonOrbit: { yaw: 200, pitch: 45 },
      moonGlobe: { yaw: 0, pitch: 14 },
    },
  });
  const cameras = diagrams.cameras;
  close(cameras.systemOrbit.yaw, 30);
  close(cameras.systemOrbit.pitch, -20);
  close(cameras.moonOrbit.yaw, 200);
  close(cameras.moonOrbit.pitch, 45);
  diagrams.destroy();
});

test("pointer drag changes yaw and pitch in degrees, wraps yaw, and calls onChange", () => {
  const { diagrams, solar, changes } = makeDiagrams();
  // Height 134 px gives 90° per canvas height. Dragging 50 px left adds 50·(90/134)° of yaw.
  const perPixel = (Math.PI / 2) / 134;
  solar.dispatch("pointerdown", pointer(100, 100));
  assert.deepEqual(solar.captured, [1]);
  solar.dispatch("pointermove", pointer(50, 100));
  close(diagrams.cameras.systemOrbit.yaw, wrapDegrees(-90 + 50 * perPixel / rad));
  assert.equal(changes.length, 1);
  // Dragging down 10 px raises the pitch; the upper limit clamps at 90°.
  solar.dispatch("pointermove", pointer(50, 300));
  close(diagrams.cameras.systemOrbit.pitch, 90);
  assert.equal(changes.length, 2);
  // A pointer that is not the captured one is ignored.
  solar.dispatch("pointermove", pointer(0, 0, { pointerId: 2 }));
  assert.equal(changes.length, 2);
  // Non-primary buttons do not start a drag.
  solar.dispatch("lostpointercapture");
  solar.dispatch("pointerdown", pointer(0, 0, { button: 2 }));
  solar.dispatch("pointermove", pointer(-100, 0));
  assert.equal(changes.length, 2);
  diagrams.destroy();
});

test("pitch drag clamps at -90° and yaw drag wraps past 360°", () => {
  const { diagrams, solar } = makeDiagrams({
    cameras: { systemOrbit: { yaw: 350, pitch: -80 }, moonOrbit: { yaw: 0, pitch: 0 }, moonGlobe: { yaw: 0, pitch: 0 } },
  });
  solar.dispatch("pointerdown", pointer(100, 100));
  solar.dispatch("pointermove", pointer(100, 1000)); // large downward move: pitch += big amount, clamped to +90
  close(diagrams.cameras.systemOrbit.pitch, 90);
  solar.dispatch("pointermove", pointer(100, -1000)); // large upward move back to -90
  close(diagrams.cameras.systemOrbit.pitch, -90);
  solar.dispatch("pointermove", pointer(-1000, -1000)); // large leftward move: yaw wraps
  const yaw = diagrams.cameras.systemOrbit.yaw;
  assert.ok(yaw >= 0 && yaw < 360, `yaw ${yaw} should be in [0, 360)`);
  diagrams.destroy();
});

test("arrow keys turn the view by 8° with preventDefault, clamped and wrapped", () => {
  const { diagrams, solar, changes } = makeDiagrams({
    cameras: { systemOrbit: { yaw: 355, pitch: 88 }, moonOrbit: { yaw: 0, pitch: 0 }, moonGlobe: { yaw: 0, pitch: 0 } },
  });
  const right = key("ArrowRight");
  solar.dispatch("keydown", right);
  assert.equal(right.prevented, true);
  close(diagrams.cameras.systemOrbit.yaw, 3);
  const up = key("ArrowUp");
  solar.dispatch("keydown", up);
  close(diagrams.cameras.systemOrbit.pitch, 90);
  const down = key("ArrowDown");
  solar.dispatch("keydown", down);
  close(diagrams.cameras.systemOrbit.pitch, 82);
  const left = key("ArrowLeft");
  solar.dispatch("keydown", left);
  close(diagrams.cameras.systemOrbit.yaw, 355);
  assert.equal(changes.length, 4);
  // Other keys are not handled and pass through.
  const other = key("a");
  solar.dispatch("keydown", other);
  assert.equal(other.prevented, false);
  assert.equal(changes.length, 4);
  diagrams.destroy();
});

test("drag or key on the moon orbit turns following off; on the solar orbit it does not", () => {
  const { diagrams, solar, moon, follow } = makeDiagrams({ followMoon: true });
  assert.equal(diagrams.followMoon, true);
  solar.dispatch("keydown", key("ArrowRight"));
  assert.equal(diagrams.followMoon, true);
  assert.equal(follow.getAttribute("aria-pressed"), "true");

  moon.dispatch("keydown", key("ArrowRight"));
  assert.equal(diagrams.followMoon, false);
  assert.equal(follow.getAttribute("aria-pressed"), "false");

  follow.dispatch("click");
  assert.equal(diagrams.followMoon, true);
  moon.dispatch("pointerdown", pointer(100, 100));
  moon.dispatch("pointermove", pointer(120, 100));
  assert.equal(diagrams.followMoon, false);
  diagrams.destroy();
});

test("follow button toggles followMoon and aria-pressed", () => {
  const { diagrams, follow, changes } = makeDiagrams();
  assert.equal(follow.getAttribute("aria-pressed"), "false");
  follow.dispatch("click");
  assert.equal(diagrams.followMoon, true);
  assert.equal(follow.getAttribute("aria-pressed"), "true");
  follow.dispatch("click");
  assert.equal(diagrams.followMoon, false);
  assert.equal(follow.getAttribute("aria-pressed"), "false");
  assert.equal(changes.length, 2);
  diagrams.destroy();
});

test("following writes the camera from the moon's direction on draw", () => {
  const { diagrams, moon } = makeDiagrams({ followMoon: true });
  drawAll(diagrams);
  const [x, y, z] = geometry.moon;
  // The follow write stores atan2 unwrapped, as the handoff does.
  close(diagrams.cameras.moonOrbit.yaw, Math.atan2(y, x) / rad, 1e-9);
  close(diagrams.cameras.moonOrbit.pitch, Math.atan2(z, Math.hypot(x, y)) / rad, 1e-9);
  assert.ok(moon.ctx.calls.length > 0);
  diagrams.destroy();
});

test("each Reset restores its default; moon-orbit Reset also turns following off", () => {
  const { diagrams, resets, follow, changes } = makeDiagrams({ followMoon: true });
  const [solarReset, moonReset, globeReset] = resets;
  // Solar Reset restores its default and leaves following alone.
  solarReset.dispatch("click");
  assert.equal(diagrams.followMoon, true);
  close(diagrams.cameras.systemOrbit.yaw, -90);
  close(diagrams.cameras.systemOrbit.pitch, 90);

  // Following is still on here (initial state), so the moon Reset must turn it off.
  assert.equal(follow.getAttribute("aria-pressed"), "true");
  moonReset.dispatch("click");
  assert.equal(diagrams.followMoon, false);
  assert.equal(follow.getAttribute("aria-pressed"), "false");
  close(diagrams.cameras.moonOrbit.yaw, epochLongitude / rad + 56, 1e-9);
  close(diagrams.cameras.moonOrbit.pitch, 32, 1e-9);

  // Moon-globe Reset belongs to a different panel and must not change diagram state.
  const before = changes.length;
  globeReset.dispatch("click");
  assert.equal(changes.length, before);
  diagrams.destroy();
});

test("Reset replaces both cameras with the handoff defaults", () => {
  const { diagrams, resets } = makeDiagrams({
    cameras: { systemOrbit: { yaw: 10, pitch: 10 }, moonOrbit: { yaw: 10, pitch: 10 }, moonGlobe: { yaw: 0, pitch: 0 } },
  });
  resets[0].dispatch("click");
  resets[1].dispatch("click");
  const cameras = diagrams.cameras;
  close(cameras.systemOrbit.yaw, viewDefaults.systemOrbit.yaw / rad);
  close(cameras.systemOrbit.pitch, viewDefaults.systemOrbit.pitch / rad);
  close(cameras.moonOrbit.yaw, viewDefaults.moonOrbit.yaw / rad);
  close(cameras.moonOrbit.pitch, viewDefaults.moonOrbit.pitch / rad);
  close(viewDefaults.systemOrbit.yaw, -tau / 4);
  close(viewDefaults.moonOrbit.pitch, 32 * rad);
  diagrams.destroy();
});

test("moon-orbit aria-label uses the shadow index rule", () => {
  const base = { sun: [0, 0, 1], solar: { radius: 0.01 } };
  // coverage >= .999 is total (3); > .001 is partial (2).
  assert.equal(shadowIndex({ ...base, coverage: 1 }), 3);
  assert.equal(shadowIndex({ ...base, coverage: 0.999 }), 3);
  assert.equal(shadowIndex({ ...base, coverage: 0.5 }), 2);
  assert.equal(shadowIndex({ ...base, coverage: 0.0011 }), 2);
  // Otherwise: sun altitude above -radius is 0 (direct), below is 1 (sun below horizon).
  assert.equal(shadowIndex({ ...base, coverage: 0.001 }), 0);
  assert.equal(shadowIndex({ ...base, coverage: 0, sun: [0, 0, -1] }), 1);

  // End to end: the label is written from the template and the index picks the shadow text.
  const { diagrams, moon } = makeDiagrams();
  diagrams.draw({ time: sampleTime, reading: { ...reading, coverage: 0.5 }, geometry, location, cloud, weather });
  assert.equal(moon.getAttribute("aria-label"), "View centred on the giant. Partial eclipse.");
  diagrams.draw({ time: sampleTime, reading: { ...reading, coverage: 0, sun: [0, 0, -1] }, geometry, location, cloud, weather });
  assert.equal(moon.getAttribute("aria-label"), "View centred on the giant. Sun below horizon.");
  diagrams.destroy();
});

test("cloud null draws a plain lit sphere without throwing", () => {
  const { diagrams, moon } = makeDiagrams();
  assert.doesNotThrow(() => drawAll(diagrams, { cloud: null, weather: null }));
  assert.ok(moon.ctx.calls.some(([name]) => name === "drawImage"));
  diagrams.destroy();
});

test("inputs redraw only their own diagram, and only if visible", () => {
  const { diagrams, solar, moon } = makeDiagrams();
  drawAll(diagrams);
  solar.ctx.calls.length = 0;
  moon.ctx.calls.length = 0;

  moon.dispatch("keydown", key("ArrowUp"));
  assert.deepEqual(solar.ctx.calls, []);
  assert.ok(moon.ctx.calls.length > 0);

  moon.ctx.calls.length = 0;
  diagrams.setVisible("drakon", false);
  moon.dispatch("keydown", key("ArrowUp"));
  assert.deepEqual(moon.ctx.calls, []);

  solar.dispatch("keydown", key("ArrowUp"));
  assert.ok(solar.ctx.calls.length > 0);
  assert.deepEqual(moon.ctx.calls, []);
  diagrams.destroy();
});

test("destroy removes every listener and later events do nothing", () => {
  const { diagrams, solar, moon, follow, resets, changes } = makeDiagrams();
  diagrams.destroy();
  for (const element of [solar, moon]) {
    for (const type of ["pointerdown", "pointermove", "lostpointercapture", "keydown"]) {
      assert.equal(element.listenerCount(type), 0, `${type} still attached`);
    }
  }
  assert.equal(follow.totalListeners(), 0);
  assert.equal(resets[0].totalListeners(), 0);
  solar.dispatch("keydown", key("ArrowRight"));
  follow.dispatch("click");
  resets[0].dispatch("click");
  assert.equal(changes.length, 0);
  close(diagrams.cameras.systemOrbit.yaw, -90);
});

// Degrees helper: wraps into [0, 360).
function wrapDegrees(degrees) {
  return ((degrees % 360) + 360) % 360;
}

// ---- Aurora on the moon-orbit diagram (phase 8 Task 4, panels-map §6) ----
const auroraTime = sampleTime;
const auroraFrame = moonFrame(auroraTime);
const tube = fluxTube(auroraFrame, auroraTime);
const moonCamera = { yaw: epochLongitude / rad + 56, pitch: 32 };
const basis = cameraBasis(moonCamera.yaw * rad, moonCamera.pitch * rad);
// Same mapping as the diagram: tube km → distance units → solar plane; depth along the view.
const toDiagram = point => geometry.toSolarPlane(point.map(value => value / distance));
const depthOf = vector => vector[0] * basis.view[0] + vector[1] * basis.view[1] + vector[2] * basis.view[2];
const arcsOf = tubeNow => [tubeNow.north, tubeNow.south].map(arc => arc.map(toDiagram));
// The tube's strokes take its colour along its length (sim/aurora.js tubeColour); a pulse widens the halo up to 7 px.
const isHalo = ([name, style, width]) => name === "stroke" && width >= 5 && width <= 7 && String(style).startsWith("rgba(");
const isCore = ([name, style, width]) => name === "stroke" && width === 1.2 && String(style).startsWith("rgba(");
// The footprint takes the tube's colour at the giant: rose.
const footColour = tubeColour(1).map(value => Math.round(255 * value)).join(",");
const isFootFill = ([name, style]) => name === "fill" && typeof style === "string" && style.startsWith(`rgba(${footColour},`);
const alphaOf = style => parseFloat(style.split(",")[3]);

function expectedSegments() {
  const back = [], front = [];
  for (const arc of arcsOf(tube)) {
    for (let i = 1; i < arc.length; i++) {
      const pair = [arc[i - 1], arc[i]];
      (depthOf(pair[0]) + depthOf(pair[1]) <= 0 ? back : front).push(pair);
    }
  }
  return { back, front };
}

test("aurora: back segments are stroked before drawDrakon and front segments after it", () => {
  const { diagrams, moon } = makeDiagrams();
  drawAll(diagrams, { tube, aurora: 0.2 });
  const calls = moon.ctx.calls;
  const drawImage = calls.findIndex(([name]) => name === "drawImage");
  const halo = calls.map((call, i) => (isHalo(call) ? i : -1)).filter(i => i >= 0);
  const { back, front } = expectedSegments();
  assert.ok(back.length > 0 && front.length > 0, "the sample time has segments on both sides of the giant");
  assert.equal(halo.filter(i => i < drawImage).length, back.length);
  assert.equal(halo.filter(i => i > drawImage).length, front.length);
  diagrams.destroy();
});

test("aurora: each segment is a wide halo then a thin core, with the handoff alphas (raised where a pulse passes)", () => {
  const { diagrams, moon } = makeDiagrams();
  const intensity = 0.2;
  drawAll(diagrams, { tube, aurora: intensity });
  const strokes = moon.ctx.calls.filter(call => isHalo(call) || isCore(call));
  const { back, front } = expectedSegments();
  assert.equal(strokes.length, 2 * (back.length + front.length));
  strokes.forEach((call, k) => {
    assert.ok(k % 2 === 0 ? isHalo(call) : isCore(call), `stroke ${k} is ${k % 2 ? "core" : "halo"}`);
  });
  // A pulse multiplies a segment's alpha by up to 1 + 1.5 × (summed pulses), so the handoff alpha is the floor.
  const halo = .18 * intensity / BASELINE * .5, core = .55 * intensity / BASELINE * .5;
  for (let k = 0; k < strokes.length; k += 2) {
    assert.ok(alphaOf(strokes[k][1]) >= halo - 1e-9 && alphaOf(strokes[k][1]) <= Math.min(1, halo * 9) + 1e-9);
    assert.ok(alphaOf(strokes[k + 1][1]) >= core - 1e-9 && alphaOf(strokes[k + 1][1]) <= 1 + 1e-9);
  }
  assert.ok(strokes.some((call, k) => k % 2 === 0 && Math.abs(alphaOf(call[1]) - halo) < 1e-9), "away from the pulses, the handoff alpha");
  diagrams.destroy();
});

test("aurora: alphas clamp to 1 at high intensity", () => {
  const { diagrams, moon } = makeDiagrams();
  drawAll(diagrams, { tube, aurora: 5 });
  const strokes = moon.ctx.calls.filter(call => isHalo(call) || isCore(call));
  assert.ok(strokes.length > 0);
  for (const call of strokes) assert.equal(alphaOf(call[1]), 1);
  diagrams.destroy();
});

test("aurora: footprint discs are drawn only for footpoints on the near side, after drawDrakon", () => {
  const { diagrams, moon } = makeDiagrams();
  drawAll(diagrams, { tube, aurora: 0.2 });
  const calls = moon.ctx.calls;
  const drawImage = calls.findIndex(([name]) => name === "drawImage");
  const visible = [tube.footpoints.north, tube.footpoints.south].filter(point => depthOf(toDiagram(point)) >= 0);
  const fills = calls.map((call, i) => (isFootFill(call) ? i : -1)).filter(i => i >= 0);
  assert.equal(fills.length, visible.length);
  for (const i of fills) assert.ok(i > drawImage, "footprints come after the giant is drawn");
  for (const i of fills) close(alphaOf(calls[i][1]), Math.min(1, .6 * 0.2 / BASELINE * .5), 1e-9);
  diagrams.destroy();
});

test("aurora: nothing is drawn without a tube or with zero intensity", () => {
  for (const extra of [{}, { aurora: 0.2 }, { tube: null, aurora: 0.2 }, { tube, aurora: 0 }]) {
    const { diagrams, moon } = makeDiagrams();
    drawAll(diagrams, extra);
    assert.equal(moon.ctx.calls.filter(call => isHalo(call) || isCore(call) || isFootFill(call)).length, 0,
      JSON.stringify(Object.keys(extra)));
    diagrams.destroy();
  }
});
