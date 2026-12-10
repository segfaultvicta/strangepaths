import { test, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";

import { createOikoumene } from "../../js/oikoumene/index.js";
import { defaultSite, sites } from "../../js/oikoumene/sim/sites.js";
import { newYearTotality } from "../../js/oikoumene/sim/core.js";
import { civilDayAt, formatDate } from "../../js/oikoumene/sim/calendar.js";
import { rateFromSlider } from "../../js/oikoumene/timeline.js";
import { STORAGE_KEY } from "../../js/oikoumene/state.js";

// A 2D context stand-in for the overlay canvas. It records every call, so tests can see the clears.
function fake2D() {
  const calls = [];
  const ctx = { calls };
  const methods = [
    "clearRect", "save", "restore", "beginPath", "moveTo", "lineTo", "stroke", "fill", "fillText", "fillRect",
    "arc", "ellipse", "closePath", "quadraticCurveTo",
  ];
  for (const name of methods) ctx[name] = (...args) => { calls.push([name, ...args]); };
  ctx.createRadialGradient = (...args) => { calls.push(["createRadialGradient", ...args]); return { addColorStop() {} }; };
  return ctx;
}

// A 2D context that records every call made on it, for the diagram canvases. Properties (fillStyle and
// the like) are stored as set; any other method name is recorded and does nothing.
function fakeDrawing2D() {
  const target = {
    calls: [],
    createRadialGradient: () => ({ addColorStop() {} }),
    createImageData: (width, height) => ({ data: new Uint8ClampedArray(width * height * 4) }),
  };
  return new Proxy(target, {
    get(object, name) {
      if (typeof name !== "string" || name in object) return object[name];
      // stroke and fill record the style in force, so a test can tell the aurora strokes apart.
      if (name === "stroke") return () => { object.calls.push(["stroke", object.strokeStyle, object.lineWidth]); };
      if (name === "fill") return () => { object.calls.push(["fill", object.fillStyle]); };
      return (...args) => { object.calls.push([name, ...args]); };
    },
  });
}

// A stub root with the hook elements and the time bar controls. getContext returns null for WebGL2, as
// on a browser without it. The overlay canvas returns a recording 2D context, or null when overlay2D is
// false. Each element records its listeners in `handlers` so tests can fire them, and its attributes in
// `attributes`. The panel elements are returned in `dom`: the two diagram canvases draw into recording
// 2D contexts, and the globe canvas has no WebGL2 context.
function stubRoot({ overlay2D = true } = {}) {
  const contextRequests = [];
  const element = (props = {}) => {
    const handlers = {};
    const attributes = {};
    return {
      hidden: false, dataset: {}, width: 0, height: 0, textContent: "", value: "0", clientWidth: 0,
      handlers, attributes,
      addEventListener(type, fn) { (handlers[type] ??= []).push(fn); },
      removeEventListener(type, fn) { handlers[type] = (handlers[type] ?? []).filter(f => f !== fn); },
      setAttribute(name, value) { attributes[name] = String(value); },
      getAttribute(name) { return name in attributes ? attributes[name] : null; },
      setPointerCapture() {},
      focus() {},
      contains(node) { return node === this; },
      getContext(kind, options) { contextRequests.push([kind, options]); return null; },
      ...props,
    };
  };
  const surface = element();
  const overlay = element();
  const overlayContext = fake2D();
  overlay.getContext = kind => (kind === "2d" && overlay2D ? overlayContext : null);
  const fallback = element({ hidden: true });
  const message = element({
    hidden: true,
    dataset: { labelLoading: "Preparing the sky…", labelFailed: "Part of the sky could not be loaded." },
  });
  const controls = {
    date: element(),
    clock: element(),
    track: element({
      clientWidth: 800,
      ownerDocument: { createElement: () => ({ style: {}, className: "" }) },
      replaceChildren() {},
    }),
    scrub: element({ dataset: { labelNewYear: ", Eclipse New Year" } }),
    rate: element(),
    rateValue: element(),
    zoom: element(),
    zoomValue: element(),
    siteSelect: element({ value: "near" }),
  };
  const drawing = (props = {}) => {
    const context = fakeDrawing2D();
    return element({ clientWidth: 338, clientHeight: 134, getContext: kind => (kind === "2d" ? context : null), context, ...props });
  };
  const dom = {
    solar: drawing({ dataset: { diagram: "systemOrbit" } }),
    moon: drawing({
      dataset: {
        diagram: "moonOrbit",
        labelShadows: "Direct Sun|Sun below horizon|Partial eclipse|Total eclipse",
        labelTemplate: "View centred on the giant. {shadow}.",
      },
    }),
    globe: element({
      clientWidth: 300, clientHeight: 300,
      dataset: {
        labelStates: "night|daylight|partial eclipse|total eclipse",
        labelVisibility: "visible on the globe|hidden by the globe",
        labelTemplate: "Moon globe. The centre is in {state}. The selected site, {site}, is {visibility}.",
      },
    }),
    follow: element({ dataset: { followMoon: "" } }),
    resets: Object.fromEntries(["systemOrbit", "moonOrbit", "moonGlobe"].map(key => [key, element({ dataset: { reset: key } })])),
    toggles: Object.fromEntries(["eschara", "drakon", "oikoumene"].map(key => [key, element({ dataset: { toggle: key } })])),
    panels: Object.fromEntries(["eschara", "drakon", "oikoumene"].map(key => [key, element({ dataset: { panel: key } })])),
  };
  const parts = {
    "[data-surface]": surface,
    "[data-overlay]": overlay,
    "[data-fallback]": fallback,
    "[data-message]": message,
    "[data-calendar-date]": controls.date,
    "[data-calendar-clock]": controls.clock,
    "[data-track]": controls.track,
    "[data-scrub]": controls.scrub,
    "[data-rate]": controls.rate,
    "[data-rate-value]": controls.rateValue,
    "[data-zoom]": controls.zoom,
    "[data-zoom-value]": controls.zoomValue,
    "[data-site-select]": controls.siteSelect,
    "[data-diagram='systemOrbit']": dom.solar,
    "[data-diagram='moonOrbit']": dom.moon,
    "[data-globe]": dom.globe,
    "[data-follow-moon]": dom.follow,
    "[data-reset='moonGlobe']": dom.resets.moonGlobe,
  };
  const lists = {
    "[data-reset]": Object.values(dom.resets),
    "[data-toggle]": Object.values(dom.toggles),
    "[data-panel]": Object.values(dom.panels),
  };
  const root = {
    dataset: {
      sky: "/sky.json", background: "/bg.bin", starAtlas: "/atlas.png",
      colors: "/colors.png", heightmap: "/heightmap.png", worker: "/worker.js",
      clouds: "/clouds.png", lightning: "/lightning.png",
    },
    clientWidth: 800, clientHeight: 600, style: {},
    ownerDocument: { createElement: () => drawing(), getElementById: () => null },
    querySelector: selector => parts[selector] ?? null,
    querySelectorAll: selector => lists[selector] ?? [],
  };
  return { root, surface, overlay, overlayContext, fallback, message, contextRequests, controls, dom };
}

// Saved state as localStorage would hand it back. `saved` is an object, or null for an empty store.
function fakeStorage(saved = null) {
  const items = new Map(saved === null ? [] : [[STORAGE_KEY, JSON.stringify(saved)]]);
  return {
    items,
    getItem: key => items.get(key) ?? null,
    setItem: (key, value) => { items.set(key, String(value)); },
  };
}

const savedAfter = storage => JSON.parse(storage.items.get(STORAGE_KEY));

// Runs the listeners registered on an element for an event type, as the browser would. `event`
// supplies the fields the listener reads (button, pointerId, clientX, key, ...).
function fire(element, type, event = {}) {
  const init = { type, target: element, preventDefault() {}, ...event };
  for (const handler of element.handlers[type] ?? []) handler(init);
}

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

let frames, cancelled, observers, savedGlobals;

beforeEach(() => {
  frames = new Map();
  cancelled = [];
  observers = [];
  savedGlobals = {
    fetch: globalThis.fetch,
    ResizeObserver: globalThis.ResizeObserver,
    requestAnimationFrame: globalThis.requestAnimationFrame,
    cancelAnimationFrame: globalThis.cancelAnimationFrame,
    devicePixelRatio: globalThis.devicePixelRatio,
    localStorage: globalThis.localStorage,
    Worker: globalThis.Worker,
  };
  let nextId = 1;
  globalThis.requestAnimationFrame = callback => { const id = nextId++; frames.set(id, callback); return id; };
  globalThis.cancelAnimationFrame = id => { cancelled.push(id); frames.delete(id); };
  globalThis.ResizeObserver = class {
    constructor(callback) { this.callback = callback; this.disconnected = false; this.targets = []; observers.push(this); }
    observe(target) { this.targets.push(target); }
    disconnect() { this.disconnected = true; }
  };
  globalThis.fetch = async () => { throw new TypeError("network down"); };
  globalThis.devicePixelRatio = 1;
  mock.method(console, "error", () => {});
});

afterEach(() => {
  for (const [name, value] of Object.entries(savedGlobals)) {
    if (value === undefined) delete globalThis[name];
    else globalThis[name] = value;
  }
  mock.restoreAll();
});

test("without WebGL2 or assets the fallback shows and the failure message shows, without throwing", async () => {
  const { root, fallback, message, contextRequests } = stubRoot();
  const oikoumene = createOikoumene(root);
  await flush();
  assert.deepEqual(
    contextRequests.find(([kind]) => kind === "webgl2"),
    ["webgl2", { alpha: false, antialias: false, premultipliedAlpha: false }],
  );
  assert.equal(fallback.hidden, false);
  assert.equal(message.hidden, false);
  assert.equal(message.textContent, "Part of the sky could not be loaded.");
  oikoumene.destroy();
});

test("the rAF loop runs without GL and stops on destroy", async () => {
  const { root } = stubRoot();
  const oikoumene = createOikoumene(root);
  assert.equal(frames.size, 1);
  // Behave like the browser: a frame is consumed when it runs, then the callback schedules the next.
  const runFrame = time => {
    const [[id, callback]] = [...frames];
    frames.delete(id);
    callback(time);
  };
  runFrame(0);
  runFrame(16);
  runFrame(1000);
  assert.equal(frames.size, 1, "each frame schedules the next");
  const [pending] = frames.keys();
  oikoumene.destroy();
  assert.ok(cancelled.includes(pending), "destroy cancels the pending frame");
  assert.equal(frames.size, 0);
});

test("destroy is safe before assets arrive and again afterwards", async () => {
  const { root } = stubRoot();
  const oikoumene = createOikoumene(root);
  oikoumene.destroy();
  await flush();
  assert.doesNotThrow(() => oikoumene.destroy());
});

test("destroy after failed loads disconnects every observer and runs cleanly", async () => {
  const { root } = stubRoot();
  const oikoumene = createOikoumene(root);
  await flush();
  assert.ok(observers.length >= 1);
  oikoumene.destroy();
  assert.ok(observers.every(observer => observer.disconnected));
});

test("the canvases are sized to the root at device resolution, capped at 2x", () => {
  globalThis.devicePixelRatio = 1.5;
  const { root, surface, overlay } = stubRoot();
  const oikoumene = createOikoumene(root);
  assert.equal(surface.width, 1200);
  assert.equal(surface.height, 900);
  assert.equal(overlay.width, 1200);
  oikoumene.destroy();

  globalThis.devicePixelRatio = 3;
  const second = stubRoot();
  const instance = createOikoumene(second.root);
  assert.equal(second.surface.width, 1600, "device pixel ratio is capped at 2");
  instance.destroy();
});

// A WebGL2 stand-in for the surface path. It records every call so tests can read what a frame sent.
// Enumeration names get distinct values, so draw modes can be told apart. With failSurfaceLink, the
// scene program fails to link (its fragment source is the only one that declares uBolt); the star
// program is untouched.
// With failAuroraLink, the aurora program fails to link (only its shaders declare vAlong).
function fakeWebGL2({ failSurfaceLink = false, failAuroraLink = false, failFlowerLink = false } = {}) {
  const calls = [];
  const constants = new Map();
  const sources = new Map();
  const shadersOf = new Map();
  const methods = {
    createShader: () => ({}),
    shaderSource: (shader, source) => { sources.set(shader, source); },
    createProgram: () => { const program = {}; shadersOf.set(program, []); return program; },
    attachShader: (program, shader) => { shadersOf.get(program).push(shader); },
    getShaderParameter: () => true,
    getShaderInfoLog: () => "",
    getProgramParameter: program => {
      const source = shadersOf.get(program).map(shader => sources.get(shader)).join("\n");
      return !(failSurfaceLink && source.includes("uBolt")) && !(failAuroraLink && source.includes("vAlong"))
        && !(failFlowerLink && source.includes("aQuadCorner"));
    },
    getProgramInfoLog: () => "link failed",
    getUniformLocation: (_program, name) => ({ name }),
    getExtension: () => null,
  };
  const gl = new Proxy({}, {
    get(_target, name) {
      if (typeof name !== "string") return undefined;
      if (Object.hasOwn(methods, name)) return (...args) => { calls.push([name, ...args]); return methods[name](...args); };
      if (/^[A-Z][A-Z0-9_]*$/.test(name)) {
        if (!constants.has(name)) constants.set(name, constants.size + 1);
        return constants.get(name);
      }
      return (...args) => { calls.push([name, ...args]); return name.startsWith("create") ? {} : undefined; };
    },
  });
  return { gl, calls };
}

// Mounts the hook with successful asset fetches (or failing ones), a recording Worker stub and the
// given saved state. withGL: false leaves getContext returning null. settle: false mounts without
// waiting for the loads, so a test can drive frames before the maps arrive. The rAF stub is the one
// from beforeEach; runFrame drives one frame of it.
async function mountWithFakeGL(t, {
  failSurfaceLink = false, failAuroraLink = false, failFlowerLink = false, failLoad = false, failWorker = false, withGL = true, settle = true, storage = fakeStorage(), overlay2D = true, holdClouds = false,
  sky = { stars: [], background: { palette: [[0, 0, 0]], count: 0 } },
} = {}) {
  const { root, surface, fallback, message, controls, overlayContext, dom } = stubRoot({ overlay2D });
  const { gl, calls } = fakeWebGL2({ failSurfaceLink, failAuroraLink, failFlowerLink });
  if (withGL) surface.getContext = kind => (kind === "webgl2" ? gl : null);
  const workers = [];
  const saved = {
    createImageBitmap: globalThis.createImageBitmap,
    document: globalThis.document,
  };
  // holdClouds: the baked cloud images stay in flight until releaseClouds() (the surface waits for them).
  let releaseClouds = async () => {};
  const cloudsHeld = holdClouds ? new Promise(resolve => { releaseClouds = async () => { resolve(); await flush(); }; }) : null;
  globalThis.fetch = failLoad
    ? async () => { throw new TypeError("network down"); }
    : async url => {
      if (cloudsHeld && (url === "/clouds.png" || url === "/lightning.png")) await cloudsHeld;
      return {
        ok: true,
        json: async () => sky,
        arrayBuffer: async () => new ArrayBuffer(0),
        blob: async () => ({}),
      };
    };
  globalThis.createImageBitmap = async () => ({ width: 1440, height: 720, close() {} });
  globalThis.document = {
    createElement: () => ({
      getContext: () => ({ drawImage() {}, getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }),
    }),
  };
  globalThis.Worker = class {
    constructor(url) {
      if (failWorker) throw new DOMException("Worker blocked by policy", "SecurityError");
      this.url = url; this.posted = []; this.terminated = false; this.onmessage = null; this.onerror = null;
      workers.push(this);
    }
    postMessage(message) { this.posted.push(message); }
    terminate() { this.terminated = true; }
  };
  globalThis.localStorage = storage;
  t.after(() => {
    for (const [name, value] of Object.entries(saved)) {
      if (value === undefined) delete globalThis[name];
      else globalThis[name] = value;
    }
  });
  const oikoumene = createOikoumene(root);
  if (settle) await flush();
  const runFrame = time => {
    const [[id, callback]] = [...frames];
    frames.delete(id);
    callback(time);
  };
  return { oikoumene, fallback, message, surface, gl, calls, workers, runFrame, controls, storage, overlayContext, dom, releaseClouds };
}

test("a scene program that fails to link leaves no star layer drawing behind the fallback", async t => {
  const { oikoumene, fallback, calls, runFrame } = await mountWithFakeGL(t, { failSurfaceLink: true });
  assert.equal(fallback.hidden, false, "the fallback shows");
  assert.ok(calls.some(([name]) => name === "deleteVertexArray"), "the star layer built before the failure is released");
  calls.length = 0;
  runFrame(0);
  runFrame(16);
  assert.ok(!calls.some(([name]) => name === "drawArrays"), "no frame draws stars");
  oikoumene.destroy();
});

test("an aurora program that fails to link leaves no layer drawing behind the fallback", async t => {
  const { oikoumene, fallback, calls, runFrame } = await mountWithFakeGL(t, { failAuroraLink: true });
  assert.equal(fallback.hidden, false, "the fallback shows");
  assert.ok(calls.some(([name]) => name === "deleteVertexArray"), "the star and scene layers built before the failure are released");
  calls.length = 0;
  runFrame(0);
  runFrame(16);
  assert.ok(!calls.some(([name]) => name === "drawArrays"), "no frame draws stars, the scene or the aurora");
  oikoumene.destroy();
});

// Site renderers (the flowers among them) are built the first time their site is shown (2026-12-10); one that fails
// is left out and the rest of the sky carries on, rather than the whole sky giving way to the fallback.
test("a flower program that fails to link is left out at the pole: no fallback, and the rest of the sky keeps drawing", async t => {
  const storage = fakeStorage({ site: "pole", panels: { eschara: false, drakon: false, oikoumene: false } });
  const errors = [];
  t.mock.method(console, "error", error => errors.push(error));
  const { oikoumene, gl, fallback, calls, runFrame } = await mountWithFakeGL(t, { storage, failFlowerLink: true });
  for (let k = 0; k < 4; k++) runFrame(16 * k);
  assert.equal(fallback.hidden, true, "no fallback: only the flowers are missing");
  assert.ok(errors.some(error => /link/i.test(String(error?.message ?? error))), "the failure is logged");
  calls.length = 0;
  runFrame(80);
  assert.ok(calls.some(([name, mode]) => name === "drawArrays" && mode === gl.TRIANGLES), "the scene still draws");
  assert.ok(!calls.some(([name]) => name === "drawArraysInstanced"), "no flowers are drawn");
  oikoumene.destroy();
});

test("at the pole site the scene keeps drawing, and the flower pass draws nothing over a sea-only heightmap", async t => {
  const storage = fakeStorage({ site: "pole", panels: { eschara: false, drakon: false, oikoumene: false } });
  const { oikoumene, gl, calls, workers, controls, runFrame } = await mountWithFakeGL(t, { storage });
  const worker = workers[0];
  const pixels = 1440 * 720;
  worker.onmessage({
    data: {
      type: "vista",
      key: "pole",
      vista: {
        columns: 1, rows: 1, rowScale: 1,
        depths: new Float32Array([1]), colors: new Uint8Array(3), normals: new Uint8Array(3), material: new Uint8Array(1),
      },
    },
  });
  calls.length = 0;
  runFrame(0);
  assert.ok(calls.some(([name, mode]) => name === "drawArrays" && mode === gl.TRIANGLES), "the scene draws at the pole");
  assert.ok(!calls.some(([name]) => name === "drawArraysInstanced"), "the test heightmap is all water, so no flower is drawn");

  controls.siteSelect.value = "near";
  fire(controls.siteSelect, "change");
  calls.length = 0;
  runFrame(16);
  assert.ok(calls.some(([name, mode]) => name === "drawArrays" && mode === gl.TRIANGLES), "the scene still draws away from the pole");
  oikoumene.destroy();
});

test("the aurora ribbons wait for the cloud map, as the scene does: no strip is drawn before the surface is ready", async t => {
  const { oikoumene, gl, calls, runFrame, releaseClouds } = await mountWithFakeGL(t, { holdClouds: true });
  const strips = () => calls.filter(([name, mode]) => name === "drawArrays" && mode === gl.TRIANGLE_STRIP).length;
  calls.length = 0;
  runFrame(0);
  assert.equal(strips(), 0, "no ribbons over the bare star field while the surface is loading");
  await releaseClouds();
  calls.length = 0;
  runFrame(16);
  assert.ok(strips() > 0, "the ribbons are drawn once the cloud map is applied");
  oikoumene.destroy();
});

test("a frame draws the scene, then the aurora ribbons as additive strips, with the footprint uniform set", async t => {
  const { oikoumene, gl, calls, workers, runFrame } = await mountWithFakeGL(t);
  calls.length = 0;
  runFrame(0);
  const sceneAt = calls.findIndex(([name, mode]) => name === "drawArrays" && mode === gl.TRIANGLES);
  const ribbonAt = calls.findIndex(([name, mode]) => name === "drawArrays" && mode === gl.TRIANGLE_STRIP);
  assert.ok(sceneAt >= 0 && ribbonAt > sceneAt, "the scene is drawn before the ribbons");
  const blend = calls.findIndex(([name, src, dst]) => name === "blendFunc" && src === gl.ONE && dst === gl.ONE);
  assert.ok(blend > sceneAt && blend < ribbonAt, "the ribbons are blended additively between the scene and their strips");
  assert.ok(calls.some(([name, location, value]) => name === "uniform1f" && location?.name === "uAuroraI" && value > 0),
    "the scene receives a positive footprint intensity");
  oikoumene.destroy();
});

test("the surface draws once the baked cloud images are in; uHasVista is 1 only while the current site's vista is on the GPU", async t => {
  const { oikoumene, gl, calls, workers, runFrame } = await mountWithFakeGL(t);
  const worker = workers[0];
  const pixels = 1440 * 720;
  const triangleDraws = () => calls.filter(([name, mode]) => name === "drawArrays" && mode === gl.TRIANGLES).length;
  const uHasVistaValues = () => calls.filter(([name, location]) => name === "uniform1i" && location?.name === "uHasVista").map(call => call[2]);

  calls.length = 0;
  runFrame(0);
  // The Drakon pass and the surface (2026-12-10: Drakon's disc has its own program), and the default site's pillar
  // (Synydron has one since 2026-12-01). Both surface programs get the same uniforms.
  assert.equal(triangleDraws(), 3, "the surface draws with the cloud map and no vista yet");
  assert.deepEqual(uHasVistaValues(), [0, 0], "no vista for the current site: uHasVista is 0");

  worker.onmessage({
    data: {
      type: "vista",
      key: defaultSite,
      vista: {
        columns: 1, rows: 1, rowScale: 1,
        depths: new Float32Array([1]), colors: new Uint8Array(3), normals: new Uint8Array(3), material: new Uint8Array(1),
      },
    },
  });
  calls.length = 0;
  runFrame(16);
  assert.deepEqual(uHasVistaValues(), [1, 1], "the current site's vista is on the GPU: uHasVista is 1");
  oikoumene.destroy();
});

test("a restored state is applied at mount: the site, time and view stay as saved, with no reset", async t => {
  const storage = fakeStorage({
    panels: { eschara: true, drakon: false, oikoumene: true },
    site: "rim", simDay: newYearTotality + 40, rate: 0, zoom: 0.5,
    view: { bearing: 10, altitude: 5, fieldOfView: 60 },
  });
  const { oikoumene, controls, runFrame } = await mountWithFakeGL(t, { withGL: false, storage });
  assert.equal(controls.siteSelect.value, "rim", "the saved site is selected");
  runFrame(0);
  assert.equal(controls.date.textContent, formatDate(civilDayAt(newYearTotality + 40)).date, "the saved time is shown");

  // A user change forces a save. The saved view must still be the restored one: a reset would
  // have moved the camera to the rim site's defaults (250°, -7°).
  controls.rate.value = "0";
  fire(controls.rate, "input");
  runFrame(0);
  oikoumene.destroy();

  const saved = savedAfter(storage);
  assert.equal(saved.site, "rim");
  assert.equal(saved.simDay, newYearTotality + 40);
  assert.equal(saved.zoom, 0.5);
  assert.ok(Math.abs(saved.view.bearing - 10) < 0.05, `bearing kept, got ${saved.view.bearing}`);
  assert.ok(Math.abs(saved.view.altitude - 5) < 0.05, `altitude kept, got ${saved.view.altitude}`);
  assert.ok(Math.abs(saved.view.fieldOfView - 60) < 0.05, `field of view kept, got ${saved.view.fieldOfView}`);
});

test("a site change keeps the simulated time and requests one vista, not a second for a pending key", async t => {
  const storage = fakeStorage();
  const { oikoumene, controls, workers, runFrame } = await mountWithFakeGL(t, { withGL: false, storage });
  const [vistaWorker] = workers;
  const vistaRequests = key => vistaWorker.posted.filter(m => m.type === "vista" && m.key === key).length;
  assert.equal(vistaRequests(defaultSite), 1, "the restored or default site's vista is requested at startup");

  controls.siteSelect.value = "rim";
  fire(controls.siteSelect, "change");
  fire(controls.siteSelect, "change");
  // The worker is asked after the browser cache misses (one async step).
  await flush();
  assert.equal(vistaRequests("rim"), 1, "a key already pending is not requested again");
  runFrame(0);
  oikoumene.destroy();

  const saved = savedAfter(storage);
  assert.equal(saved.site, "rim");
  assert.equal(saved.simDay, newYearTotality, "the simulated time is untouched by a site change");
});

test("events requested before the maps load are queued, then sent to a second worker", async t => {
  const { oikoumene, workers, runFrame } = await mountWithFakeGL(t, { withGL: false, settle: false });
  runFrame(0);
  assert.equal(workers.length, 0, "no worker exists before the maps load");
  await flush();
  assert.equal(workers.length, 2, "the vista worker, then a second worker for events");
  const requests = workers[1].posted.filter(m => m.type === "events");
  assert.ok(requests.length > 0, "the queued requests are sent after loading");
  for (const request of requests) {
    assert.equal(request.site, defaultSite);
    assert.equal(request.lat, sites[defaultSite].lat);
    assert.equal(request.lon, sites[defaultSite].lon);
    assert.equal(request.height, 0);
  }
  oikoumene.destroy();
});

test("after a failed load, queued events are sent with height 0 and frames do not throw", async t => {
  const { oikoumene, workers, runFrame } = await mountWithFakeGL(t, {
    withGL: false, failLoad: true, settle: false, storage: fakeStorage({ site: "rim" }),
  });
  runFrame(0);
  await flush();
  assert.equal(workers.length, 1, "only the events worker: there are no maps for a vista worker");
  const requests = workers[0].posted.filter(m => m.type === "events");
  assert.ok(requests.length > 0, "the queued requests are sent after the failed load");
  for (const request of requests) {
    assert.equal(request.site, "rim");
    assert.equal(request.height, 0, "the observer height is 0 without the heightmap");
  }
  assert.doesNotThrow(() => runFrame(16));
  oikoumene.destroy();
});

test("a saved non-zero speed advances the simulated time in the loop", async t => {
  const start = newYearTotality + 10;
  const storage = fakeStorage({ site: defaultSite, simDay: start, rate: 0.5 });
  const { oikoumene, runFrame } = await mountWithFakeGL(t, { withGL: false, storage });
  runFrame(0);
  runFrame(1000);
  oikoumene.destroy();
  // Frames are capped at 120 ms, so a 1000 ms gap advances the time by 0.12 s at the saved speed.
  assert.ok(
    Math.abs(savedAfter(storage).simDay - (start + rateFromSlider(0.5) * 0.12)) < 1e-9,
    "a frame advances the time by its capped step at the saved speed",
  );
});

test("every save writes the full snapshot: panels, site, time, speed, zoom and view", async t => {
  const storage = fakeStorage();
  const { oikoumene, controls, runFrame } = await mountWithFakeGL(t, { withGL: false, storage });
  controls.siteSelect.value = "alsos";
  fire(controls.siteSelect, "change");
  runFrame(0);
  oikoumene.destroy();

  const saved = savedAfter(storage);
  assert.deepEqual(Object.keys(saved).sort(), ["cameras", "followMoon", "panels", "rate", "simDay", "site", "view", "zoom"]);
  assert.deepEqual(Object.keys(saved.cameras).sort(), ["moonGlobe", "moonOrbit", "systemOrbit"]);
  assert.deepEqual(Object.keys(saved.view).sort(), ["altitude", "bearing", "fieldOfView"]);
  assert.equal(saved.site, "alsos");
  assert.deepEqual(saved.panels, { eschara: true, drakon: true, oikoumene: true });
});

test("destroy terminates both workers and flushes the pending save", async t => {
  const storage = fakeStorage();
  const { oikoumene, controls, workers, runFrame } = await mountWithFakeGL(t, { storage });
  assert.equal(workers.length, 2);
  controls.siteSelect.value = "pole";
  fire(controls.siteSelect, "change");
  runFrame(0);
  assert.equal(storage.items.has(STORAGE_KEY), false, "the save waits for its coalescing timer");

  oikoumene.destroy();
  assert.ok(workers.every(worker => worker.terminated), "both workers are terminated");
  assert.equal(savedAfter(storage).site, "pole", "destroy flushes the pending save");
});

test("without WebGL the time bar, site selector and persistence still run", async t => {
  const storage = fakeStorage();
  const { oikoumene, controls, fallback, runFrame } = await mountWithFakeGL(t, { withGL: false, storage });
  assert.equal(fallback.hidden, false);
  runFrame(0);
  assert.equal(controls.date.textContent, formatDate(civilDayAt(newYearTotality)).date);

  controls.rate.value = "0.5";
  fire(controls.rate, "input");
  runFrame(0);
  runFrame(1000);
  oikoumene.destroy();
  assert.ok(savedAfter(storage).simDay > newYearTotality, "playback runs without the GL draws");
});

// A sky that covers the whole celestial sphere with a Fibonacci lattice of stars, joined in a chain. Whatever
// the default view looks at, some of these edges lie above the horizon and inside the view.
function latticeSky(count = 400) {
  const stars = Array.from({ length: count }, (_, i) => {
    const z = 1 - 2 * (i + 0.5) / count, r = Math.sqrt(1 - z * z), phi = i * Math.PI * (3 - Math.sqrt(5));
    return { id: `s${i}`, direction: [r * Math.cos(phi), r * Math.sin(phi), z], colour: [1, 1, 1], radius: 1, intensity: 1, sprite: 0 };
  });
  const edges = stars.slice(1).map((_, i) => [`s${i}`, `s${i + 1}`]);
  return {
    stars,
    background: { palette: [[0, 0, 0]], count: 0 },
    constellations: [{ id: "lattice", name: "Lattice", edges, label: [0, 0, 1] }],
  };
}

test("the sky overlay is cleared each frame without GL once the maps are in, and draws no constellation lines", async t => {
  // The default time is daylight at the default site, where starVisibility is 0. A saved night (simDay 474.98 at
  // the near site, starVisibility 1 and day 0) with playback paused keeps the figures visible through every frame.
  const storage = fakeStorage({
    panels: { eschara: true, drakon: false, oikoumene: true },
    site: "near", simDay: 474.98, rate: 0, zoom: 0.5,
    view: { bearing: 174, altitude: 24, fieldOfView: 60 },
  });
  const { oikoumene, overlayContext, runFrame } = await mountWithFakeGL(t, { withGL: false, sky: latticeSky(), storage });
  const names = () => overlayContext.calls.map(([name]) => name);
  const clears = () => overlayContext.calls.filter(([name]) => name === "clearRect");
  overlayContext.calls.length = 0;
  runFrame(0);
  runFrame(16);
  assert.equal(clears().length, 2, "one clear per frame");
  assert.deepEqual(clears()[0], ["clearRect", 0, 0, 800, 600], "the clear covers the whole overlay canvas");
  assert.ok(!names().includes("stroke"), "no constellation lines are drawn, with or without GL");
  oikoumene.destroy();
});

test("a missing 2D context on the overlay canvas is skipped and frames do not throw", async t => {
  const { oikoumene, runFrame } = await mountWithFakeGL(t, { withGL: false, overlay2D: false });
  assert.doesNotThrow(() => { runFrame(0); runFrame(16); });
  oikoumene.destroy();
});


// ---- Panels (Phase 7): toggles, hidden panels, draw cadence, and the saved cameras ----

const drawCalls = canvas => canvas.context.calls.filter(([name]) => name === "clearRect").length;

test("the toggles and sections show the restored panel state", async t => {
  const storage = fakeStorage({ panels: { eschara: true, drakon: false, oikoumene: false } });
  const { oikoumene, dom } = await mountWithFakeGL(t, { withGL: false, storage });
  assert.equal(dom.toggles.eschara.getAttribute("aria-pressed"), "true");
  assert.equal(dom.toggles.drakon.getAttribute("aria-pressed"), "false");
  assert.equal(dom.toggles.oikoumene.getAttribute("aria-pressed"), "false");
  assert.equal(dom.panels.eschara.hidden, false);
  assert.equal(dom.panels.drakon.hidden, true);
  assert.equal(dom.panels.oikoumene.hidden, true);
  oikoumene.destroy();
});

test("panels hidden at restore never draw, over several frames of moving time", async t => {
  const storage = fakeStorage({ panels: { eschara: false, drakon: false, oikoumene: false }, rate: 0.5 });
  const { oikoumene, dom, runFrame } = await mountWithFakeGL(t, { withGL: false, storage });
  for (const time of [0, 16, 80, 200, 400]) runFrame(time);
  assert.deepEqual(dom.solar.context.calls, [], "the sun orbit draws nothing");
  assert.deepEqual(dom.moon.context.calls, [], "the giant and moon draw nothing");
  oikoumene.destroy();
});

test("a toggle hides its panel, saves the state, and stops that panel drawing", async t => {
  const storage = fakeStorage({ panels: { eschara: true, drakon: true, oikoumene: true } });
  const { oikoumene, dom, controls, runFrame } = await mountWithFakeGL(t, { withGL: false, storage });
  fire(dom.toggles.drakon, "click");
  assert.equal(dom.toggles.drakon.getAttribute("aria-pressed"), "false");
  assert.equal(dom.panels.drakon.hidden, true);

  dom.moon.context.calls.length = 0;
  dom.solar.context.calls.length = 0;
  controls.rate.value = "0.5";
  fire(controls.rate, "input");
  runFrame(0);
  runFrame(100);
  assert.deepEqual(dom.moon.context.calls, [], "the hidden giant panel does not draw");
  assert.ok(dom.solar.context.calls.length > 0, "the visible sun panel still draws");
  oikoumene.destroy();
  assert.equal(savedAfter(storage).panels.drakon, false, "the hidden state is saved");
});

test("showing a hidden panel draws it on the next frame, not in the click", async t => {
  const storage = fakeStorage({ panels: { eschara: true, drakon: false, oikoumene: true } });
  const { oikoumene, dom, runFrame } = await mountWithFakeGL(t, { withGL: false, storage });
  runFrame(0);
  dom.moon.context.calls.length = 0;
  fire(dom.toggles.drakon, "click");
  assert.equal(dom.panels.drakon.hidden, false);
  assert.deepEqual(dom.moon.context.calls, [], "the click itself draws nothing");
  runFrame(16);
  assert.ok(drawCalls(dom.moon) > 0, "the next frame draws the giant panel");
  oikoumene.destroy();
});

test("the moon-orbit diagram gets the aurora: halo strokes are drawn with no WebGL", async t => {
  const storage = fakeStorage({ panels: { eschara: false, drakon: true, oikoumene: false } });
  const { oikoumene, dom, runFrame } = await mountWithFakeGL(t, { withGL: false, storage });
  runFrame(0);
  const halo = dom.moon.context.calls.filter(([name, style, width]) =>
    name === "stroke" && width >= 5 && width <= 7 && String(style).startsWith("rgba("));
  assert.ok(halo.length > 0, "the moon-orbit diagram draws aurora segments");
  oikoumene.destroy();
});

test("diagrams: discrete changes redraw at once, and playback time is throttled to every 65 ms", async t => {
  const storage = fakeStorage({ panels: { eschara: true, drakon: false, oikoumene: false } });
  const { oikoumene, dom, controls, runFrame } = await mountWithFakeGL(t, { withGL: false, storage });
  const sizeObserver = observers.find(observer => observer.targets.includes(dom.solar));

  runFrame(0);
  assert.equal(drawCalls(dom.solar), 1, "the first frame draws");
  runFrame(16);
  runFrame(32);
  runFrame(48);
  assert.equal(drawCalls(dom.solar), 1, "unchanged, under 65 ms: no redraw");
  runFrame(70);
  assert.equal(drawCalls(dom.solar), 2, "65 ms have passed: redraw");
  runFrame(80);
  assert.equal(drawCalls(dom.solar), 2);

  // Playback moves time on every frame, but the diagrams draw at most once per 65 ms.
  controls.rate.value = "0.5";
  fire(controls.rate, "input");
  for (const now of [90, 100, 110, 120, 130]) runFrame(now);
  assert.equal(drawCalls(dom.solar), 2, "playing: time moves each frame, but no redraw under 65 ms");
  runFrame(140);
  assert.equal(drawCalls(dom.solar), 3, "65 ms of playback: one redraw");
  runFrame(150);
  runFrame(160);
  assert.equal(drawCalls(dom.solar), 3, "still throttled while playing");

  // A seek while playing draws on the next frame, not on the throttle.
  controls.scrub.value = "0.5";
  fire(controls.scrub, "input");
  runFrame(165);
  assert.equal(drawCalls(dom.solar), 4, "seek while playing: the next frame redraws");

  // Pausing stops the time advance; the throttle applies again.
  controls.rate.value = "0";
  fire(controls.rate, "input");
  runFrame(170);
  assert.equal(drawCalls(dom.solar), 4, "paused and under 65 ms since the seek: no redraw");

  // While paused, a seek draws at once.
  controls.scrub.value = "0.25";
  fire(controls.scrub, "input");
  runFrame(175);
  assert.equal(drawCalls(dom.solar), 5, "paused seek: redraw at once");

  controls.siteSelect.value = "rim";
  fire(controls.siteSelect, "change");
  runFrame(180);
  assert.equal(drawCalls(dom.solar), 6, "site changed: redraw at once");

  sizeObserver.callback([]);
  runFrame(185);
  assert.equal(drawCalls(dom.solar), 7, "panel resized: redraw at once");
  runFrame(190);
  assert.equal(drawCalls(dom.solar), 7);

  // Diagram input redraws inside the diagram, at once, without waiting for a frame.
  fire(dom.solar, "pointerdown", { button: 0, pointerId: 1, clientX: 0, clientY: 0 });
  fire(dom.solar, "pointermove", { pointerId: 1, clientX: 10, clientY: 0 });
  assert.equal(drawCalls(dom.solar), 8, "a drag on the diagram redraws at once");
  oikoumene.destroy();
});

test("before the maps load, the saved state keeps the restored panel cameras and near-side flag", async t => {
  const cameras = {
    systemOrbit: { yaw: 10, pitch: 5 }, moonOrbit: { yaw: 20, pitch: -5 }, moonGlobe: { yaw: 30, pitch: 10 },
  };
  const storage = fakeStorage({ cameras, followMoon: true });
  const { oikoumene, controls } = await mountWithFakeGL(t, { withGL: false, settle: false, storage });
  controls.siteSelect.value = "rim";
  fire(controls.siteSelect, "change");
  oikoumene.destroy();
  const saved = savedAfter(storage);
  assert.deepEqual(saved.cameras, cameras, "no globe yet: its camera comes from the restored state");
  assert.equal(saved.followMoon, true);
});

test("after the globe exists, its camera and the near-side flag are saved", async t => {
  const cameras = {
    systemOrbit: { yaw: 10, pitch: 5 }, moonOrbit: { yaw: 20, pitch: -5 }, moonGlobe: { yaw: 30, pitch: 10 },
  };
  const storage = fakeStorage({ cameras });
  const { oikoumene, dom } = await mountWithFakeGL(t, { withGL: false, storage });
  fire(dom.globe, "keydown", { key: "ArrowRight" });
  fire(dom.follow, "click");
  oikoumene.destroy();
  const saved = savedAfter(storage);
  assert.equal(saved.cameras.moonGlobe.yaw, 38, "the globe turned one step (8 degrees) from 30");
  assert.equal(saved.cameras.moonGlobe.pitch, 10);
  assert.deepEqual(saved.cameras.systemOrbit, cameras.systemOrbit);
  assert.equal(saved.followMoon, true);
});

test("a drag on a diagram saves the full state, with the moved camera", async t => {
  const storage = fakeStorage();
  const { oikoumene, dom, runFrame } = await mountWithFakeGL(t, { withGL: false, storage });
  runFrame(0);
  fire(dom.solar, "pointerdown", { button: 0, pointerId: 1, clientX: 100, clientY: 50 });
  fire(dom.solar, "pointermove", { pointerId: 1, clientX: 130, clientY: 50 });
  oikoumene.destroy();
  const saved = savedAfter(storage);
  assert.deepEqual(Object.keys(saved).sort(), ["cameras", "followMoon", "panels", "rate", "simDay", "site", "view", "zoom"]);
  assert.notEqual(saved.cameras.systemOrbit.yaw, -90, "the drag turned the sun camera");
  assert.equal(saved.cameras.systemOrbit.pitch, 90, "a horizontal drag leaves the pitch");
  assert.ok(Object.hasOwn(saved, "view"), "the full state, not only the camera, is saved");
});

test("destroy removes the panel, globe and toggle listeners, so their events do nothing", async t => {
  const storage = fakeStorage();
  const { oikoumene, dom, runFrame } = await mountWithFakeGL(t, { withGL: false, storage });
  runFrame(0);
  const listenerCount = element => Object.values(element.handlers).flat().length;
  for (const element of [dom.solar, dom.moon, dom.globe, dom.follow, dom.resets.moonGlobe, dom.toggles.eschara]) {
    assert.ok(listenerCount(element) > 0, "a listener is wired before destroy");
  }
  oikoumene.destroy();
  for (const element of [dom.solar, dom.moon, dom.globe, dom.follow, dom.resets.moonGlobe, dom.toggles.eschara]) {
    assert.equal(listenerCount(element), 0);
  }
});

// ---- Failure paths: a lost WebGL context, a failing events worker, a Worker constructor that throws ----

test("a lost WebGL context shows the fallback and stops the GL draws, while the overlay and diagrams keep running", async t => {
  const storage = fakeStorage({
    panels: { eschara: true, drakon: true, oikoumene: false },
    site: "near", simDay: 474.98, rate: 0, zoom: 0.5,
    view: { bearing: 174, altitude: 24, fieldOfView: 60 },
  });
  const { oikoumene, fallback, surface, calls, workers, overlayContext, dom, runFrame } = await mountWithFakeGL(t, { sky: latticeSky(), storage });
  assert.equal(fallback.hidden, true, "the fallback is hidden while the context works");
  runFrame(0);
  const drawsBefore = calls.filter(([name]) => name === "drawArrays").length;
  assert.ok(drawsBefore > 0, "the sky draws before the loss");

  let prevented = false;
  fire(surface, "webglcontextlost", { preventDefault: () => { prevented = true; } });
  assert.equal(prevented, true, "the loss event's default is prevented, so the context may be restored later");
  assert.equal(fallback.hidden, false, "the fallback shows");

  const glCallsAtLoss = calls.length;
  overlayContext.calls.length = 0;
  dom.solar.context.calls.length = 0;
  dom.moon.context.calls.length = 0;
  for (const time of [100, 200, 300]) runFrame(time);

  assert.equal(calls.length, glCallsAtLoss, "no GL call is made after the loss: the stars, scene and aurora stop");
  assert.equal(calls.filter(([name]) => name === "drawArrays").length, drawsBefore, "the draw count stops growing");
  assert.equal(overlayContext.calls.filter(([name]) => name === "clearRect").length, 3, "the overlay still clears every frame");
  assert.ok(!overlayContext.calls.some(([name]) => name === "stroke"), "the overlay draws no constellation lines");
  assert.ok(drawCalls(dom.solar) > 0, "the sun diagram still draws");
  assert.ok(drawCalls(dom.moon) > 0, "the giant diagram still draws");

  assert.doesNotThrow(() => oikoumene.destroy());
  assert.equal(console.error.mock.calls.length, 0, "destroy after the loss logs no errors");
});

test("an events worker error is logged, and its requested site:year is asked again on the next window change", async t => {
  const storage = fakeStorage();
  const { oikoumene, workers, controls, runFrame } = await mountWithFakeGL(t, { withGL: false, storage });
  const eventsWorker = workers[1];
  const eventRequests = () => eventsWorker.posted.filter(m => m.type === "events").length;
  runFrame(0);
  const requested = eventRequests();
  assert.ok(requested > 0, "the events are requested");

  const failure = new Error("eclipseEvents failed");
  eventsWorker.onerror({ message: failure.message, error: failure });
  assert.equal(console.error.mock.calls.length, 1, "the worker error is logged");
  assert.equal(console.error.mock.calls[0].arguments[0], failure, "the logged value is the worker's error");

  runFrame(16);
  assert.equal(eventRequests(), requested, "no re-request on an unchanged frame: nothing spins");

  controls.zoom.value = "0.6";
  fire(controls.zoom, "input");
  assert.ok(eventRequests() > requested, "the window change asks the worker again for the failed key");
  oikoumene.destroy();
});

test("a Worker constructor that throws shows the failure message, and the sky, overlay, diagrams and globe still run", async t => {
  const storage = fakeStorage({
    panels: { eschara: true, drakon: true, oikoumene: true },
    site: "near", simDay: 474.98, rate: 0, zoom: 0.5,
    view: { bearing: 174, altitude: 24, fieldOfView: 60 },
  });
  const { oikoumene, fallback, message, calls, overlayContext, dom, runFrame } = await mountWithFakeGL(t, {
    sky: latticeSky(), storage, failWorker: true,
  });
  assert.equal(message.hidden, false, "the failure message shows");
  assert.equal(message.textContent, "Part of the sky could not be loaded.");
  assert.ok(console.error.mock.calls.length >= 1, "the constructor error is logged");
  assert.equal(fallback.hidden, true, "the GL setup still ran: the context is in use, no fallback");

  overlayContext.calls.length = 0;
  dom.solar.context.calls.length = 0;
  runFrame(0);
  runFrame(100);
  assert.ok(calls.some(([name]) => name === "drawArrays"), "the star layer draws without the cloud map");
  assert.ok(overlayContext.calls.some(([name]) => name === "clearRect"), "the overlay still runs each frame");
  assert.ok(!overlayContext.calls.some(([name]) => name === "stroke"), "the overlay draws no constellation lines");
  assert.ok(drawCalls(dom.solar) > 0, "the sun diagram still draws");
  assert.ok(dom.globe.handlers.keydown?.length > 0, "the globe was created and wired to its keys");
  assert.doesNotThrow(() => oikoumene.destroy());
});

test("a site's own renderers are compiled only once that site is shown (2026-12-10)", async t => {
  const { oikoumene, calls, controls, runFrame } = await mountWithFakeGL(t);
  const compiled = marker => calls.some(([name, , source]) => name === "shaderSource" && typeof source === "string" && source.includes(marker));
  calls.length = 0;
  for (let k = 0; k < 4; k++) runFrame(16 * k);
  assert.ok(!compiled("A veilbell's cup"), "the Telesterion's flowers are not compiled at Synydron");
  controls.siteSelect.value = "pole";
  fire(controls.siteSelect, "change");
  for (let k = 4; k < 8; k++) runFrame(16 * k);
  assert.ok(compiled("A veilbell's cup"), "they are compiled once the Telesterion is shown");
  oikoumene.destroy();
});
