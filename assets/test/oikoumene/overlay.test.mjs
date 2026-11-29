import { test } from "node:test";
import assert from "node:assert/strict";

import { createOverlay } from "../../js/oikoumene/overlay.js";

const deg = Math.PI / 180;

// A camera looking north (+Y) over a flat world, Z up, 90° vertical field of view, 800x600 device pixels.
const WIDTH = 800, HEIGHT = 600;
function cameraFrame(overrides = {}) {
  const plane = Math.tan(45 * deg);
  return {
    forward: [0, 1, 0], right: [1, 0, 0], up: [0, 0, 1],
    plane, pixel: 2 * plane / HEIGHT,
    giant: [0, -1, 0], exactLimb: Math.sqrt(1 - 1e-4),
    seaHorizon: -1, starVisibility: 1, day: 0, floralNight: 0,
    ...overrides,
  };
}

// A 2D context stand-in that records every call the overlay makes.
function recordingContext() {
  const calls = [];
  const ctx = new Proxy({}, {
    get: (target, name) => (name in target ? target[name] : (...args) => calls.push([name, ...args])),
    set: (target, name, value) => { target[name] = value; return true; },
  });
  return { ctx, calls };
}

const view = (f, extra = {}) => ({
  f, vista: null, maps: null, site: "near", dpr: 1, width: WIDTH, height: HEIGHT, ...extra,
});

test("the overlay draws no constellation lines or names, even on a clear night with the stars out", () => {
  const { draw } = createOverlay();
  const { ctx, calls } = recordingContext();
  draw(ctx, view(cameraFrame({ starVisibility: 1, seaHorizon: 0 })));
  assert.deepEqual(calls, [], "nothing is drawn away from the tree and flower sites");
});

test("without the heightmap the plant sites draw nothing and do not throw", () => {
  const { draw } = createOverlay();
  for (const site of ["alsos", "pole"]) {
    const { ctx, calls } = recordingContext();
    assert.doesNotThrow(() => draw(ctx, view(cameraFrame({ floralNight: 1 }), { site })));
    assert.deepEqual(calls, [], `${site} draws nothing until the maps arrive`);
  }
});

test("the overlay draws no Telesterion flowers: they are in WebGL now, so the pole draws nothing here", () => {
  const { draw } = createOverlay();
  const { ctx, calls } = recordingContext();
  draw(ctx, view(cameraFrame({ floralNight: 1 }), { site: "pole", maps: {} }));
  assert.deepEqual(calls, [], "no flower is drawn on the 2D overlay at the pole, at night, with maps");
});

test("destroy can be called more than once", () => {
  const { destroy } = createOverlay();
  assert.doesNotThrow(() => { destroy(); destroy(); });
});
