import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { readPNG } from "../../scripts/lib/png.mjs";
import { createGlobe } from "../../js/oikoumene/gl/globe.js";
import {
  decodeHeightmapRG, newYearTotality, moonFrame, solarOrbitAt, starAt, distance, locationFor, skyAt,
  surfaceLight, globeStates, sites, globeRadiusAt, cameraBasis, alt, globeConstants,
} from "../../js/oikoumene/sim/index.js";
import { fluxTube } from "../../js/oikoumene/sim/aurora.js";

const repo = new URL("../../../", import.meta.url);
const mapFile = name => fileURLToPath(new URL(`priv/static/images/oikoumene/${name}`, repo));
const heightmap = readPNG(readFileSync(mapFile("heightmap-rg.png")));
const surface = readPNG(readFileSync(mapFile("surface-colors.png")));
const maps = {
  width: 1440,
  height: 720,
  elevation: decodeHeightmapRG(heightmap.data, 1440, 720, heightmap.channels),
  colors: new Uint8ClampedArray(surface.data),
};

const time = newYearTotality + 10;
const reading = skyAt(time, locationFor(0, 0));
const args = (overrides = {}) => ({ time, reading, frame: moonFrame(time), siteKey: "near", ...overrides });
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Recording WebGL2 stand-in: every call is pushed onto `calls` as [name, ...args].
// `linkStatus: false` makes every link fail. `failAfter: {name: n}` lets the first n calls to `name`
// succeed and makes each later call throw (a failure part-way through setup).
function fakeGL({ extension = true, linkStatus = true, failAfter = {} } = {}) {
  const calls = [];
  const constants = {
    VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, COMPILE_STATUS: 3, LINK_STATUS: 4, LINEAR: 9729, NEAREST: 9728,
    CLAMP_TO_EDGE: 33071, TEXTURE_2D: 3553, TEXTURE0: 33984, TEXTURE_MIN_FILTER: 10241, TEXTURE_MAG_FILTER: 10240,
    TEXTURE_WRAP_S: 10242, TEXTURE_WRAP_T: 10243, UNPACK_ALIGNMENT: 3317, ARRAY_BUFFER: 34962, STATIC_DRAW: 35044,
    FLOAT: 5126, RED: 6403, RGBA: 6408, UNSIGNED_BYTE: 5121, R32F: 33326, RGBA8: 32856,
    COLOR_BUFFER_BIT: 16384, TRIANGLES: 4,
  };
  const gl = { ...constants, calls };
  const names = ["createShader", "shaderSource", "compileShader", "deleteShader", "attachShader", "linkProgram",
    "createProgram", "useProgram", "deleteProgram", "createTexture", "bindTexture", "texImage2D", "texParameteri",
    "pixelStorei", "deleteTexture", "createVertexArray", "bindVertexArray", "deleteVertexArray", "createBuffer",
    "bindBuffer", "bufferData", "enableVertexAttribArray", "vertexAttribPointer", "deleteBuffer", "getUniformLocation",
    "uniform1i", "uniform1f", "uniform2f", "uniform3fv", "uniform4f", "activeTexture", "viewport", "clearColor", "clear", "drawArrays"];
  for (const name of names) {
    gl[name] = (...argv) => {
      const limit = failAfter[name];
      if (limit !== undefined && calls.filter(call => call[0] === name).length >= limit) {
        throw new Error(`${name} failed`);
      }
      calls.push([name, ...argv]);
      return name.startsWith("create") || name === "getUniformLocation" ? { name, argv } : undefined;
    };
  }
  gl.getShaderParameter = () => true;
  gl.getProgramParameter = () => linkStatus;
  gl.getShaderInfoLog = () => "";
  gl.getProgramInfoLog = () => "";
  const loseContext = () => calls.push(["loseContext"]);
  gl.getExtension = name => {
    calls.push(["getExtension", name]);
    return extension && name === "WEBGL_lose_context" ? { loseContext } : null;
  };
  return gl;
}

const count = (gl, name) => gl.calls.filter(call => call[0] === name).length;

// Canvas stand-in: getContext returns the given gl (or null), 2D-style event and focus support.
function fakeCanvas({ gl = fakeGL(), clientWidth = 300, clientHeight = 300, activeElement = null } = {}) {
  const listeners = new Map();
  const doc = { activeElement };
  const requests = [];
  const canvas = {
    clientWidth, clientHeight, width: 0, height: 0, requests, ownerDocument: doc,
    dataset: {
      labelTemplate: "Moon globe. Use arrow keys to rotate and reveal observation sites. The centre is in {state}. The selected site, {site}, is {visibility}.",
      labelStates: "night|daylight|partial eclipse|total eclipse",
      labelVisibility: "visible on the globe|hidden by the globe",
    },
    attributes: new Map(),
    captured: [],
    focusCalls: 0,
    setAttribute(name, value) { canvas.attributes.set(name, String(value)); },
    getAttribute(name) { return canvas.attributes.get(name); },
    getContext(type, options) { requests.push([type, options]); return gl; },
    setPointerCapture(id) { canvas.captured.push(id); },
    focus() { canvas.focusCalls += 1; },
    addEventListener(type, fn) { listeners.set(type, [...(listeners.get(type) ?? []), fn]); },
    removeEventListener(type, fn) { listeners.set(type, (listeners.get(type) ?? []).filter(f => f !== fn)); },
    dispatch(type, event = {}) {
      if (!event.preventDefault) event.preventDefault = () => { event.prevented = true; };
      for (const fn of [...(listeners.get(type) ?? [])]) fn(event);
    },
    listenerCount(type) { return (listeners.get(type) ?? []).length; },
  };
  return canvas;
}

function fakeButton(site, label) {
  const attributes = new Map([["aria-label", label]]);
  return {
    dataset: { site }, hidden: false, style: {},
    getAttribute: name => attributes.get(name),
    addEventListener(type, fn) { this[`on${type}`] = fn; },
    removeEventListener() {},
    click() { this.onclick?.({}); },
  };
}

const spotsFor = () => [
  fakeButton("near", "Synydron"), fakeButton("pole", "Telesterion"), fakeButton("rim", "Theoria Hypsiste"),
  fakeButton("far", "Teratourgeion"), fakeButton("alsos", "Alsos Machedatos"),
];

// Camera that looks straight at a site (view = its zenith), in degrees.
const lookingAt = key => ({ yaw: sites[key].lon, pitch: sites[key].lat });
const lookingAway = key => ({ yaw: sites[key].lon + 180, pitch: -sites[key].lat });

test("without WebGL2 every spot stays hidden, draw does nothing and destroy is safe", () => {
  const canvas = fakeCanvas({ gl: null });
  const spots = spotsFor();
  const globe = createGlobe({ canvas, spots, maps, camera: lookingAt("near"), onChange() {} });
  assert.ok(spots.every(spot => spot.hidden === true));
  assert.doesNotThrow(() => globe.draw(args()));
  assert.ok(spots.every(spot => spot.hidden === true));
  assert.equal(canvas.getAttribute("aria-label"), undefined);
  assert.doesNotThrow(() => globe.destroy());
  assert.doesNotThrow(() => globe.destroy());
});

test("the context is requested with the handoff's options", () => {
  const canvas = fakeCanvas();
  createGlobe({ canvas, spots: [], maps, camera: { yaw: 0, pitch: 14 } });
  assert.deepEqual(canvas.requests[0], ["webgl2", { alpha: true, antialias: false, premultipliedAlpha: false }]);
});

test("dirty tracking: unchanged draws issue no drawArrays; time, site, size, input or show redraw", () => {
  const gl = fakeGL();
  const canvas = fakeCanvas({ gl });
  const changes = [];
  const globe = createGlobe({ canvas, spots: spotsFor(), maps, camera: { yaw: 10, pitch: 0 }, onChange: () => changes.push(1), getDevicePixelRatio: () => 1 });

  globe.draw(args());
  assert.equal(count(gl, "drawArrays"), 1);
  globe.draw(args());
  assert.equal(count(gl, "drawArrays"), 1, "same inputs issue no draw");

  globe.draw(args({ time: time + 60 }));
  assert.equal(count(gl, "drawArrays"), 2, "time change redraws");

  globe.draw(args({ time: time + 60, siteKey: "pole" }));
  assert.equal(count(gl, "drawArrays"), 3, "site change redraws");

  canvas.clientWidth = 320;
  globe.draw(args({ time: time + 60, siteKey: "pole" }));
  assert.equal(count(gl, "drawArrays"), 4, "size change redraws");

  canvas.dispatch("keydown", { key: "ArrowLeft" });
  assert.equal(count(gl, "drawArrays"), 5, "arrow input redraws at once");
  assert.equal(changes.length, 1);
  globe.draw(args({ time: time + 60, siteKey: "pole" }));
  assert.equal(count(gl, "drawArrays"), 5, "a clean draw after input is skipped");

  globe.setVisible(false);
  globe.draw(args({ time: time + 120 }));
  assert.equal(count(gl, "drawArrays"), 5, "hidden globe does not draw");
  globe.setVisible(true);
  globe.draw(args({ time: time + 120 }));
  assert.equal(count(gl, "drawArrays"), 6, "showing redraws even with the same inputs");
  globe.draw(args({ time: time + 120 }));
  assert.equal(count(gl, "drawArrays"), 6);
});

test("dirty tracking: showing an already-visible globe does not redraw", () => {
  const gl = fakeGL();
  const globe = createGlobe({ canvas: fakeCanvas({ gl }), spots: [], maps, camera: { yaw: 0, pitch: 14 }, getDevicePixelRatio: () => 1 });
  globe.draw(args());
  globe.setVisible(true);
  globe.draw(args());
  assert.equal(count(gl, "drawArrays"), 1);
});

test("spot at the sub-camera point is visible and centred; a far-side spot is hidden", () => {
  const canvas = fakeCanvas();
  const spots = spotsFor();
  const globe = createGlobe({ canvas, spots, maps, camera: lookingAt("near"), getDevicePixelRatio: () => 1 });
  globe.draw(args());
  const near = spots.find(spot => spot.dataset.site === "near");
  assert.equal(near.hidden, false);
  assert.equal(near.style.left, "150px");
  assert.equal(near.style.top, "150px");
});

test("spot visibility follows the handoff rule against the real maps", () => {
  const canvas = fakeCanvas();
  const spots = spotsFor();
  const globe = createGlobe({ canvas, spots, maps, camera: lookingAway("near"), getDevicePixelRatio: () => 1 });
  globe.draw(args());
  const near = spots.find(spot => spot.dataset.site === "near");
  assert.equal(near.hidden, true, "a site on the far side is hidden");
  // Cross-check the rule directly: depth < 0 means behind the globe.
  const basis = cameraBasis(globe.camera.yaw * Math.PI / 180, globe.camera.pitch * Math.PI / 180);
  const direction = locationFor(sites.near.lat, sites.near.lon).zenith;
  const height = globeRadiusAt(alt(direction), Math.atan2(direction[1], direction[0]), maps);
  assert.ok(height * dot(direction, basis.view) < 0);
});

test("a spot that is hidden while focused moves focus to the canvas", () => {
  const far = fakeButton("near", "Synydron");
  const canvas = fakeCanvas({ activeElement: far });
  const globe = createGlobe({ canvas, spots: [far], maps, camera: lookingAway("near"), getDevicePixelRatio: () => 1 });
  globe.draw(args());
  assert.equal(far.hidden, true);
  assert.equal(canvas.focusCalls, 1);
});

test("aria-label is built from the template with state, site and visibility", () => {
  const canvas = fakeCanvas();
  const spots = spotsFor();
  const globe = createGlobe({ canvas, spots, maps, camera: lookingAt("near"), getDevicePixelRatio: () => 1 });
  globe.draw(args());
  const frame = moonFrame(time), solar = solarOrbitAt(time), sun = starAt(time, frame, solar);
  const giant = frame.toBody(frame.moon).map(value => -distance * value);
  const view = cameraBasis(sites.near.lon * Math.PI / 180, sites.near.lat * Math.PI / 180).view;
  const state = globeStates[surfaceLight(view[0], view[1], view[2], sun, giant, solar.radius, Math.sin(solar.radius))];
  assert.equal(canvas.getAttribute("aria-label"),
    `Moon globe. Use arrow keys to rotate and reveal observation sites. The centre is in ${state}. The selected site, Synydron, is visible on the globe.`);

  const away = fakeCanvas();
  const awaySpots = spotsFor();
  createGlobe({ canvas: away, spots: awaySpots, maps, camera: lookingAway("near"), getDevicePixelRatio: () => 1 })
    .draw(args());
  assert.match(away.getAttribute("aria-label"), /The selected site, Synydron, is hidden by the globe\.$/);
});

test("Reset restores {yaw 0, pitch 14} and calls onChange", () => {
  const gl = fakeGL();
  const canvas = fakeCanvas({ gl });
  const reset = fakeButton("reset", "Reset moon globe");
  let changes = 0;
  const globe = createGlobe({
    canvas, spots: [], maps, camera: { yaw: 95, pitch: -40 }, resetButton: reset,
    onChange: () => { changes += 1; }, getDevicePixelRatio: () => 1,
  });
  globe.draw(args());
  reset.click();
  assert.deepEqual(globe.camera, { yaw: 0, pitch: 14 });
  assert.equal(changes, 1);
  assert.equal(count(gl, "drawArrays"), 2, "reset redraws");
});

test("drag and arrow keys change the camera, mark dirty, call onChange and redraw", () => {
  const gl = fakeGL();
  const canvas = fakeCanvas({ gl, clientHeight: 300 });
  let changes = 0;
  const globe = createGlobe({
    canvas, spots: [], maps, camera: { yaw: 10, pitch: 0 }, onChange: () => { changes += 1; },
    getDevicePixelRatio: () => 1,
  });
  globe.draw(args());

  const sensitivity = (Math.PI / 2) / 300;
  canvas.dispatch("pointerdown", { button: 0, pointerId: 1, clientX: 100, clientY: 100 });
  assert.deepEqual(canvas.captured, [1]);
  canvas.dispatch("pointermove", { pointerId: 1, clientX: 110, clientY: 130 });
  // Dragging right decreases yaw; dragging down increases pitch.
  assert.ok(Math.abs(globe.camera.yaw - (10 - 10 * sensitivity / (Math.PI / 180))) < 1e-9);
  assert.ok(Math.abs(globe.camera.pitch - 30 * sensitivity / (Math.PI / 180)) < 1e-9);
  canvas.dispatch("lostpointercapture", { pointerId: 1 });
  canvas.dispatch("pointermove", { pointerId: 1, clientX: 200, clientY: 200 });
  assert.ok(Math.abs(globe.camera.yaw - (10 - 10 * sensitivity / (Math.PI / 180))) < 1e-9, "no drag after release");
  const afterDrag = count(gl, "drawArrays");
  assert.ok(afterDrag >= 2);

  const key = { key: "ArrowRight" };
  canvas.dispatch("keydown", key);
  assert.equal(key.prevented, true);
  assert.ok(Math.abs(globe.camera.yaw - (10 - 10 * sensitivity / (Math.PI / 180) + 8)) < 1e-9);

  const other = { key: "a" };
  canvas.dispatch("keydown", other);
  assert.equal(other.prevented, undefined, "other keys pass through");

  canvas.dispatch("keydown", { key: "ArrowUp" });
  for (let i = 0; i < 20; i++) canvas.dispatch("keydown", { key: "ArrowUp" });
  assert.equal(globe.camera.pitch, 90, "pitch clamps at +90");
  assert.ok(changes >= 3);
  assert.ok(count(gl, "drawArrays") > afterDrag);
});

test("yaw wraps into [0, 360) degrees", () => {
  const canvas = fakeCanvas();
  const globe = createGlobe({ canvas, spots: [], maps, camera: { yaw: 2, pitch: 0 }, getDevicePixelRatio: () => 1 });
  canvas.dispatch("keydown", { key: "ArrowLeft" });
  const yaw = globe.camera.yaw;
  assert.ok(Math.abs(yaw - 354) < 1e-9, `yaw ${yaw}`);
});

test("the canvas is sized once from clientSize x min(dpr, 2)", () => {
  const gl = fakeGL();
  const canvas = fakeCanvas({ gl });
  createGlobe({ canvas, spots: [], maps, camera: { yaw: 0, pitch: 14 }, getDevicePixelRatio: () => 3 })
    .draw(args());
  assert.equal(canvas.width, 600);
  assert.equal(canvas.height, 600);
  const centre = gl.calls.find(call => call[0] === "uniform2f");
  assert.equal(centre[1].argv[1], "uCentrePx");
  assert.deepEqual(centre.slice(2), [300, 300]);
  const radius = gl.calls.find(call => call[0] === "uniform1f" && call[1].argv[1] === "uRadiusPx");
  const Ro = globeConstants(maps).globeOuterRadius;
  assert.ok(Math.abs(radius[2] - Math.min(300 * .43, 300 * .44, .49 * 300 / Ro) * 2) < 1e-9, `radius ${radius[2]}`);
});

test("destroy deletes GL resources, loses the context and stops input and drawing", () => {
  const gl = fakeGL();
  const canvas = fakeCanvas({ gl });
  const spots = spotsFor();
  const globe = createGlobe({ canvas, spots, maps, camera: lookingAt("near"), getDevicePixelRatio: () => 1 });
  globe.draw(args());
  globe.destroy();
  assert.equal(count(gl, "deleteProgram"), 1);
  assert.equal(count(gl, "deleteTexture"), 3);
  assert.equal(count(gl, "deleteVertexArray"), 1);
  assert.equal(count(gl, "loseContext"), 1);
  assert.ok(spots.every(spot => spot.hidden === true));
  assert.equal(canvas.listenerCount("pointerdown"), 0);
  const drawn = count(gl, "drawArrays");
  globe.draw(args({ time: time + 1 }));
  globe.setVisible(true);
  assert.equal(count(gl, "drawArrays"), drawn);
  assert.doesNotThrow(() => globe.destroy());
  assert.equal(count(gl, "loseContext"), 1, "destroy is idempotent");
});

test("the shader is compiled as GLSL ES 3.00 and draws one fullscreen triangle", () => {
  const gl = fakeGL();
  createGlobe({ canvas: fakeCanvas({ gl }), spots: [], maps, camera: { yaw: 0, pitch: 14 } }).draw(args());
  const sources = gl.calls.filter(call => call[0] === "shaderSource").map(call => call[2]);
  assert.equal(sources.length, 2);
  assert.ok(sources.every(source => source.startsWith("#version 300 es")));
  assert.ok(sources[1].includes("texelFetch") && sources[1].includes("for (int i = 1; i <= 96 * uOne; i++)"));
  assert.deepEqual(gl.calls.find(call => call[0] === "drawArrays"), ["drawArrays", gl.TRIANGLES, 0, 3]);
});

// Silences the "Moon globe disabled" log for the tests that make setup fail on purpose.
function quietConsoleError(t) {
  const original = console.error;
  console.error = () => {};
  t.after(() => { console.error = original; });
}

test("the shader's map size is the size of the maps passed in, matching the textures", () => {
  const small = { ...maps, width: 16, height: 8 };
  const smallGL = fakeGL();
  createGlobe({ canvas: fakeCanvas({ gl: smallGL }), spots: [], maps: small, camera: { yaw: 0, pitch: 14 } });
  const smallSource = smallGL.calls.filter(call => call[0] === "shaderSource").map(call => call[2])[1];
  assert.ok(smallSource.includes("const int MAP_W = 16;"), "width comes from maps.width");
  assert.ok(smallSource.includes("const int MAP_H = 8;"), "height comes from maps.height");

  const realGL = fakeGL();
  createGlobe({ canvas: fakeCanvas({ gl: realGL }), spots: [], maps, camera: { yaw: 0, pitch: 14 } });
  const realSource = realGL.calls.filter(call => call[0] === "shaderSource").map(call => call[2])[1];
  assert.ok(realSource.includes("const int MAP_W = 1440;") && realSource.includes("const int MAP_H = 720;"));
  assert.ok(!realSource.includes("${"), "no template placeholder is left in the source");
});

test("a link failure deletes the program and loses the context, and the spots stay hidden", t => {
  quietConsoleError(t);
  const gl = fakeGL({ linkStatus: false });
  const spots = spotsFor();
  const globe = createGlobe({ canvas: fakeCanvas({ gl }), spots, maps, camera: lookingAt("near"), getDevicePixelRatio: () => 1 });
  assert.equal(count(gl, "deleteProgram"), 1, "the failed program is deleted");
  assert.equal(count(gl, "loseContext"), 1, "the context is lost");
  assert.equal(count(gl, "deleteTexture"), 0, "no texture was uploaded before the link failed");
  assert.ok(spots.every(spot => spot.hidden === true));
  globe.draw(args());
  assert.equal(count(gl, "drawArrays"), 0, "draw does nothing");
  assert.ok(spots.every(spot => spot.hidden === true));
  assert.doesNotThrow(() => globe.destroy());
  assert.equal(count(gl, "loseContext"), 1, "destroy does not lose the context a second time");
});

test("a failure part-way through setup releases the uploaded textures and the one in flight", t => {
  quietConsoleError(t);
  // The first two uploads succeed; the third throws inside texture(), which deletes its own texture.
  const gl = fakeGL({ failAfter: { texImage2D: 2 } });
  const spots = spotsFor();
  const globe = createGlobe({ canvas: fakeCanvas({ gl }), spots, maps, camera: lookingAt("near"), getDevicePixelRatio: () => 1 });
  assert.equal(count(gl, "deleteProgram"), 1, "the program built before the failure is deleted");
  assert.equal(count(gl, "deleteVertexArray"), 1, "the vertex array is deleted");
  assert.equal(count(gl, "deleteTexture"), 3, "two uploaded textures and the one in flight are deleted");
  assert.equal(count(gl, "loseContext"), 1, "the context is lost");
  assert.ok(spots.every(spot => spot.hidden === true));
  globe.draw(args());
  assert.equal(count(gl, "drawArrays"), 0);
  globe.destroy();
  assert.equal(count(gl, "loseContext"), 1);
});

test("a lost WebGL context stops drawing, hides every spot and moves focus off a hidden spot", () => {
  const gl = fakeGL();
  const spots = spotsFor();
  const canvas = fakeCanvas({ gl, activeElement: spots[0] });
  canvas.setAttribute("aria-label", "Static globe label");
  const globe = createGlobe({ canvas, spots, maps, camera: lookingAt("near"), getDevicePixelRatio: () => 1 });
  globe.draw(args());
  assert.equal(spots[0].hidden, false, "the focused spot is visible before the loss");
  assert.notEqual(canvas.getAttribute("aria-label"), "Static globe label", "drawing writes the live label");
  const drawn = count(gl, "drawArrays");

  const event = {};
  canvas.dispatch("webglcontextlost", event);
  assert.equal(canvas.getAttribute("aria-label"), "Static globe label", "the static label returns after the loss");
  assert.equal(event.prevented, true, "the default is prevented");
  assert.ok(spots.every(spot => spot.hidden === true), "no spot stays clickable over an empty globe");
  assert.equal(canvas.focusCalls, 1, "focus moves to the canvas from the spot that held it");

  globe.draw(args({ time: time + 60 }));
  globe.setVisible(false);
  globe.setVisible(true);
  globe.draw(args({ time: time + 120 }));
  canvas.dispatch("keydown", { key: "ArrowLeft" });
  assert.equal(count(gl, "drawArrays"), drawn, "nothing draws after the loss");
  assert.ok(spots.every(spot => spot.hidden === true), "no spot is revealed again");

  assert.equal(canvas.listenerCount("webglcontextlost"), 1);
  globe.destroy();
  assert.equal(canvas.listenerCount("webglcontextlost"), 0, "destroy removes the listener");
});

// ---- Aurora entry glow (phase 8 Task 5, panels-map §6) ----
// Draw arguments with an aurora: the tube is built from the same frame and time, and `now` is the
// rAF clock the cadence reads. Paused unless a `time` override is given.
const auroraArgs = ({ time: at = time, ...rest } = {}) => {
  const frame = moonFrame(at);
  return args({ time: at, frame, tube: fluxTube(frame, at), aurora: 0.5, now: 0, ...rest });
};
const close = (actual, expected, epsilon) =>
  assert.ok(Math.abs(actual - expected) <= epsilon, `expected ${actual} to be within ${epsilon} of ${expected}`);
const uniformCalls = (gl, method, name) =>
  gl.calls.filter(call => call[0] === method && call[1]?.argv?.[1] === name);
const lastUniform = (gl, method, name) => uniformCalls(gl, method, name).at(-1);
const globeWith = (gl, extra = {}) =>
  createGlobe({ canvas: fakeCanvas({ gl }), spots: [], maps, camera: { yaw: 0, pitch: 14 }, getDevicePixelRatio: () => 1, ...extra });

test("aurora uniforms: the two entry directions in the body frame, and the intensity", () => {
  const gl = fakeGL();
  const globe = globeWith(gl);
  globe.draw(auroraArgs({ aurora: 0.42 }));
  const frame = moonFrame(time);
  const tubeNow = fluxTube(frame, time);
  const expected = [...frame.toBody(tubeNow.entry.north), ...frame.toBody(tubeNow.entry.south)];
  const entry = Array.from(lastUniform(gl, "uniform3fv", "uAuroraEntry")[2]);
  assert.equal(entry.length, 6);
  entry.forEach((value, i) => close(value, expected[i], 1e-9));
  for (const offset of [0, 3]) close(Math.hypot(...entry.slice(offset, offset + 3)), 1, 1e-9);
  assert.equal(lastUniform(gl, "uniform1f", "uAuroraI")[2], 0.42);
  globe.destroy();
});

test("aurora uniforms: no tube or intensity at or below the floor sets uAuroraI to zero", () => {
  const gl = fakeGL();
  const globe = globeWith(gl);
  globe.draw(auroraArgs({ tube: null }));
  assert.equal(lastUniform(gl, "uniform1f", "uAuroraI")[2], 0);
  globe.draw(auroraArgs({ aurora: 0.001, now: 100 }));
  assert.equal(lastUniform(gl, "uniform1f", "uAuroraI")[2], 0);
  globe.destroy();
});

test("the shader adds the entry glow after the globeLight multiply, only on the hit point", () => {
  const gl = fakeGL();
  globeWith(gl).draw(auroraArgs());
  const source = gl.calls.filter(call => call[0] === "shaderSource").map(call => call[2])[1];
  assert.ok(source.includes("uniform vec3 uAuroraEntry[2];"));
  assert.ok(source.includes("uniform float uAuroraI;"));
  const multiply = source.indexOf("colour * mul * shading");
  const glow = source.indexOf("uAuroraEntry[i]");
  assert.ok(multiply > 0 && glow > multiply, "glow comes after the light multiply");
  assert.ok(source.indexOf("for (int i = 0; i < 2; i++)") > source.indexOf("if (!hit) discard;"),
    "glow is inside main after the hit test, so relief occludes it");
  assert.ok(source.includes("uAuroraI * 1.4"));
  assert.ok(source.includes("acos(clamp(dot(n, uAuroraEntry[i]), -1.0, 1.0))"));
});

test("aurora cadence: while paused with a visible glow the globe redraws at most every 33 ms", () => {
  const gl = fakeGL();
  const globe = globeWith(gl);
  globe.draw(auroraArgs({ now: 1000 }));
  assert.equal(count(gl, "drawArrays"), 1);
  globe.draw(auroraArgs({ now: 1020 }));
  assert.equal(count(gl, "drawArrays"), 1, "no redraw before 33 ms");
  globe.draw(auroraArgs({ now: 1033 }));
  assert.equal(count(gl, "drawArrays"), 2, "redraw at 33 ms");
  globe.draw(auroraArgs({ now: 1050 }));
  assert.equal(count(gl, "drawArrays"), 2);
  globe.draw(auroraArgs({ now: 1066 }));
  assert.equal(count(gl, "drawArrays"), 3);
  globe.destroy();
});

test("aurora cadence: during playback a visible glow is also throttled to 33 ms", () => {
  const gl = fakeGL();
  const globe = globeWith(gl);
  globe.draw(auroraArgs({ now: 0 }));
  globe.draw(auroraArgs({ time: time + 60, now: 20 }));
  assert.equal(count(gl, "drawArrays"), 1);
  globe.draw(auroraArgs({ time: time + 60, now: 40 }));
  assert.equal(count(gl, "drawArrays"), 2);
  globe.destroy();
});

test("aurora cadence: at or below the floor and unchanged, the globe does not redraw", () => {
  const gl = fakeGL();
  const globe = globeWith(gl);
  globe.draw(auroraArgs({ aurora: 0.001, now: 0 }));
  assert.equal(count(gl, "drawArrays"), 1);
  globe.draw(auroraArgs({ aurora: 0.0005, now: 5000 }));
  globe.draw(auroraArgs({ aurora: 0, now: 9000 }));
  assert.equal(count(gl, "drawArrays"), 1);
  globe.destroy();
});

test("aurora cadence: leaving the glow range redraws once to clear it", () => {
  const gl = fakeGL();
  const globe = globeWith(gl);
  globe.draw(auroraArgs({ now: 0 }));
  assert.equal(count(gl, "drawArrays"), 1);
  globe.draw(auroraArgs({ aurora: 0, now: 5 }));
  assert.equal(count(gl, "drawArrays"), 2, "the stale glow is cleared at once");
  assert.equal(lastUniform(gl, "uniform1f", "uAuroraI")[2], 0);
  globe.draw(auroraArgs({ aurora: 0, now: 100 }));
  assert.equal(count(gl, "drawArrays"), 2);
  globe.destroy();
});

test("aurora cadence: input redraws at once, even inside the 33 ms window", () => {
  const gl = fakeGL();
  const canvas = fakeCanvas({ gl });
  const globe = createGlobe({ canvas, spots: [], maps, camera: { yaw: 0, pitch: 14 }, getDevicePixelRatio: () => 1 });
  globe.draw(auroraArgs({ now: 0 }));
  canvas.dispatch("keydown", { key: "ArrowLeft" });
  assert.equal(count(gl, "drawArrays"), 2);
  globe.draw(auroraArgs({ now: 10 }));
  assert.equal(count(gl, "drawArrays"), 2, "the input draw starts a new window");
  globe.destroy();
});

test("aurora cadence: a hidden globe does not draw, even with a glow", () => {
  const gl = fakeGL();
  const globe = globeWith(gl);
  globe.setVisible(false);
  globe.draw(auroraArgs({ now: 5000 }));
  assert.equal(count(gl, "drawArrays"), 0);
  globe.setVisible(true);
  globe.draw(auroraArgs({ now: 5000 }));
  assert.equal(count(gl, "drawArrays"), 1, "showing draws at once");
  globe.destroy();
});

import { EGREGORE_TRAIL } from "../../js/oikoumene/gl/globe.js";

test("the Egregore: its direction and trail go to the shader; without it the marker is off", () => {
  const gl = fakeGL();
  const globe = globeWith(gl);
  const trail = Array.from({ length: EGREGORE_TRAIL }, (_, k) => [Math.cos(k * .01), Math.sin(k * .01), 0]);
  globe.draw(auroraArgs({ egregore: { vector: [0, 0, 1], trail } }));
  assert.deepEqual(lastUniform(gl, "uniform4f", "uEgregore").slice(2), [0, 0, 1, 1]);
  assert.equal(Array.from(lastUniform(gl, "uniform3fv", "uTrail")[2]).length, EGREGORE_TRAIL * 3);
  globe.draw(auroraArgs({ egregore: null, now: 200 }));
  assert.equal(lastUniform(gl, "uniform4f", "uEgregore")[5], 0);
  globe.destroy();
});
