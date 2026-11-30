import { test } from "node:test";
import assert from "node:assert/strict";

import { observerLocal, auroraState, ribbonVertices, refineArc, ribbonWidthKm, createAurora, RIBBON_POINTS, RIBBON_SUBDIVISIONS, RIBBON_FOOT_FLARE } from "../../js/oikoumene/gl/aurora.js";
import { createSurface, VISTA_TEXEL_GLSL } from "../../js/oikoumene/gl/surface.js";
import { locationFor, moonFrame, newYearTotality, giantRadius, moonRadius, distance } from "../../js/oikoumene/sim/core.js";
import { TUBE_POINTS, RIBBON_WIDTH_KM } from "../../js/oikoumene/sim/aurora.js";
import { dot, cross } from "../../js/oikoumene/sim/maths.js";

// A WebGL2 stand-in that records every call. Uppercase names are enumerants with distinct values.
// Shader sources are kept so a test can read what was compiled. Programs link unless failLink says
// the fragment source contains that text, and createBuffer can be made to throw.
function fakeGL({ failLink = null, failBuffer = false } = {}) {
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
      return !(failLink !== null && source.includes(failLink));
    },
    getProgramInfoLog: () => "link failed",
    getUniformLocation: (_program, name) => ({ name }),
    createBuffer: () => {
      if (failBuffer) throw new Error("buffer failed");
      return {};
    },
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
  const shaders = () => [...sources.values()];
  return { gl, calls, shaders };
}

const sceneVista = { texture: { id: "vista" }, size: [1536, 596], rowScale: 297.5 };
const noVista = { texture: { id: "placeholder" }, size: [1, 1], rowScale: 0 };

// A synthetic arc with a non-trivial tangent and offset, so the side vectors are not degenerate.
const syntheticArc = Array.from({ length: TUBE_POINTS }, (_, i) =>
  [1000 + 10 * i, 5 * Math.sin(i / 7), 200 + 3 * i * i / 10]);

const norm = v => Math.hypot(...v);

test("observerLocal() takes the moon's centre below the observer by moonRadius plus height, in km", () => {
  // Hand-computed: identity body frame, observer 0.5 km above a moon of radius 6371 km at the moon's
  // zenith. Local coordinates are [east, north, zenith]; at (0,0) the zenith is +x, east +y and north +z.
  const frame = { toBody: v => v };
  const location = locationFor(0, 0, 0.5);
  const local = observerLocal([0, 0, 0], { moon: [0, 0, 1000], frame, location });
  assert.deepEqual(local.map(v => Math.round(v * 1e6) / 1e6), [0, -1000, -6371.5]);
});

test("observerLocal() applies the body-frame rotation before subtracting the observer", () => {
  // toBody rotates 90 degrees about z: (x, y, z) -> (-y, x, z). The moon sits at (1000, 0, 0) in the
  // orbit frame, so it is at (0, 1000, 0) in the body frame and the observer offset points along +x.
  const frame = { toBody: ([x, y, z]) => [-y, x, z] };
  const location = locationFor(0, 0, 0.5);
  const local = observerLocal([0, 0, 0], { moon: [1000, 0, 0], frame, location });
  // Relative to the observer: [-6371.5, -1000, 0]. East is +y, north +z, zenith +x.
  assert.deepEqual(local.map(v => Math.round(v * 1e6) / 1e6), [-1000, 0, -6371.5]);
});

test("auroraState() puts the giant's centre below the observer and both footpoints on its surface", () => {
  const time = newYearTotality + 3.7;
  const frame = moonFrame(time);
  const location = locationFor(-23.5, 10, 0);
  const state = auroraState({ time, wallSeconds: 12.5, frame, location, day: 0.6 });
  assert.equal(state.arcs.length, 2);
  for (const arc of state.arcs) assert.equal(arc.length, TUBE_POINTS);
  assert.ok(state.intensity > 0);
  for (const direction of state.footDirections) {
    assert.ok(Math.abs(norm(direction) - 1) < 1e-9, "footpoint directions are unit vectors");
  }
  // Each footpoint sits on the giant's surface, so the arc ends are one giant radius from its centre.
  for (const arc of state.arcs) {
    const end = arc[TUBE_POINTS - 1];
    const fromGiant = end.map((v, i) => v - state.giant[i]);
    assert.ok(Math.abs(norm(fromGiant) - giantRadius) <= 1e-6 * giantRadius, `footpoint ${norm(fromGiant)} km from centre`);
  }
  // The giant's range from the observer is the moon's centre distance (distance × |moon|, km, as in
  // sim giantAt) to within one moon radius, since the observer sits on the moon's surface.
  const moonKm = norm(frame.moon.map(value => value * distance))
  assert.ok(Math.abs(norm(state.giant) - moonKm) <= moonRadius + 1e-6, `giant range ${norm(state.giant)} km`);
});

test("ribbonVertices() packs 2 refined arcs × RIBBON_POINTS × 2 vertices of 5 floats, with s = ±1 and along = i/(N−1)", () => {
  const v = ribbonVertices([syntheticArc, syntheticArc]);
  assert.equal(v.length, 2 * RIBBON_POINTS * 2 * 5);
  assert.ok(v instanceof Float32Array);
  for (let a = 0; a < 2; a++) {
    for (let i = 0; i < RIBBON_POINTS; i++) {
      const plus = (a * RIBBON_POINTS * 2 + 2 * i) * 5;
      const minus = plus + 5;
      assert.equal(v[plus + 3], 1, "first vertex of the pair is on the +side");
      assert.equal(v[minus + 3], -1, "second vertex of the pair is on the -side");
      const along = i / (RIBBON_POINTS - 1);
      assert.ok(Math.abs(v[plus + 4] - along) < 1e-6);
      assert.ok(Math.abs(v[minus + 4] - along) < 1e-6);
    }
  }
});

test("ribbonVertices() side vectors are perpendicular to the tangent and to the point, with length half the width there", () => {
  const v = ribbonVertices([syntheticArc]);
  const refined = refineArc(syntheticArc);
  const N = RIBBON_POINTS;
  assert.equal(refined.length, N);
  for (let i = 1; i < N - 1; i++) {
    const plus = [v[10 * i], v[10 * i + 1], v[10 * i + 2]];
    const minus = [v[10 * i + 5], v[10 * i + 6], v[10 * i + 7]];
    const point = refined[i];
    const side = plus.map((x, k) => (x - minus[k]) / 2);
    const mid = plus.map((x, k) => (x + minus[k]) / 2);
    for (let k = 0; k < 3; k++) assert.ok(Math.abs(mid[k] - point[k]) < 1e-2, "the pair is centred on the point");
    assert.ok(Math.abs(norm(side) - ribbonWidthKm(i / (N - 1)) / 2) < 1e-2, `side length ${norm(side)}`);
    const tangent = refined[i + 1].map((x, k) => x - refined[i - 1][k]);
    const tangentUnit = tangent.map(x => x / norm(tangent));
    // Relative to the vector lengths, since the points are about 1000 km and float32 keeps ~1e-7 of that.
    assert.ok(Math.abs(dot(side, tangentUnit)) / norm(side) < 1e-4, "side is perpendicular to the tangent");
    assert.ok(Math.abs(dot(side, point)) / (norm(side) * norm(point)) < 1e-4, "side is perpendicular to the point");
    assert.ok(dot(side, cross(tangentUnit, point)) > 0, "side points along cross(tangent, point)");
  }
});

test("draw() uploads the ribbons and draws each arc as a strip, with additive blending", () => {
  const { gl, calls } = fakeGL();
  const aurora = createAurora(gl, { vistaDepth: () => sceneVista });
  calls.length = 0;
  aurora.draw({
    intensity: 0.5, giant: [0, 0, -1e5], arcs: [syntheticArc, syntheticArc],
    forward: [0, 1, 0], right: [1, 0, 0], up: [0, 0, 1], plane: 0.5, aspect: 1.5, seaHorizon: 0,
  });
  const blend = calls.find(([name]) => name === "blendFunc");
  assert.deepEqual(blend.slice(1), [gl.ONE, gl.ONE], "additive blending");
  const upload = calls.find(([name]) => name === "bufferSubData");
  assert.equal(upload[3].length, 2 * RIBBON_POINTS * 2 * 5);
  const strips = calls.filter(([name, mode]) => name === "drawArrays" && mode === gl.TRIANGLE_STRIP);
  assert.deepEqual(strips.map(c => c.slice(2)), [[0, RIBBON_POINTS * 2], [RIBBON_POINTS * 2, RIBBON_POINTS * 2]]);
  const order = calls.map(c => c[0]);
  assert.ok(order.indexOf("blendFunc") < order.indexOf("drawArrays"), "blending is set before drawing");
  assert.ok(calls.some(([name, location, value]) => name === "uniform1f" && location.name === "uIntensity" && value === 0.5));
});

test("draw() does nothing when the intensity is below .001", () => {
  const { gl, calls } = fakeGL();
  const aurora = createAurora(gl, { vistaDepth: () => sceneVista });
  calls.length = 0;
  const frame = { intensity: 0.0009, giant: [0, 0, -1e5], arcs: [syntheticArc, syntheticArc], forward: [0, 1, 0], right: [1, 0, 0], up: [0, 0, 1], plane: 0.5, aspect: 1, seaHorizon: 0 };
  aurora.draw(frame);
  aurora.draw({ ...frame, intensity: Number.NaN });
  assert.equal(calls.filter(([name]) => name === "drawArrays" || name === "bufferSubData").length, 0);
});

test("draw() binds the scene's vista depth texture and passes its lookup size", () => {
  const { gl, calls } = fakeGL();
  const aurora = createAurora(gl, { vistaDepth: () => noVista });
  calls.length = 0;
  aurora.draw({ intensity: 0.5, giant: [0, 0, -1e5], arcs: [syntheticArc, syntheticArc], forward: [0, 1, 0], right: [1, 0, 0], up: [0, 0, 1], plane: 0.5, aspect: 1, seaHorizon: 0 });
  assert.ok(calls.some(([name, target, texture]) => name === "bindTexture" && texture.id === "placeholder"));
  assert.ok(calls.some(([name, location, x, y]) => name === "uniform2i" && location.name === "uVistaSize" && x === 1 && y === 1));
});

test("destroy() deletes the program, buffer and vertex array it created", () => {
  const { gl, calls } = fakeGL();
  const aurora = createAurora(gl, { vistaDepth: () => sceneVista });
  calls.length = 0;
  aurora.destroy();
  const names = calls.map(c => c[0]);
  assert.ok(names.includes("deleteVertexArray"));
  assert.ok(names.includes("deleteBuffer"));
  assert.ok(names.includes("deleteProgram"));
});

test("createAurora() releases its program when the buffer cannot be created, then throws", () => {
  const { gl, calls } = fakeGL({ failBuffer: true });
  assert.throws(() => createAurora(gl, { vistaDepth: () => sceneVista }), /buffer failed/);
  assert.ok(calls.some(([name]) => name === "deleteProgram"), "the built program is released");
});

test("createAurora() throws on a link failure and leaves no program behind", () => {
  const { gl, calls } = fakeGL({ failLink: "vAlong" });
  assert.throws(() => createAurora(gl, { vistaDepth: () => sceneVista }), /link failed/);
  assert.ok(calls.some(([name]) => name === "deleteProgram"));
  assert.ok(!calls.some(([name]) => name === "createBuffer"), "nothing past the failed link is built");
});

test("the scene shader declares the footprint uniforms and the footprint glow in its giant branch", () => {
  const { gl, shaders } = fakeGL();
  createSurface(gl);
  const fragment = shaders().find(source => source.includes("#version 300 es") && source.includes("drakonSurface(n, limb, "));
  assert.ok(fragment, "the scene fragment shader was compiled");
  assert.ok(fragment.includes("uniform vec3 uFoot[2];"));
  assert.ok(fragment.includes("uniform float uAuroraI;"));
  assert.ok(fragment.includes("footprint(n, uFoot[0]) + footprint(n, uFoot[1])"));
  assert.ok(fragment.includes("uniform float uFootFlash;"));
  assert.ok(fragment.includes("float angle = acos(clamp(dot(n, foot), -1., 1.));"));
  assert.ok(fragment.includes("exp(-pow(angle / .05, 2.))"));
});

test("the scene and the aurora share one vista lookup, so both pick the same texel", () => {
  const { gl, shaders } = fakeGL();
  createSurface(gl);
  const { gl: auroraGL, shaders: auroraShaders } = fakeGL();
  createAurora(auroraGL, { vistaDepth: () => sceneVista });
  const scene = shaders().find(source => source.includes("drakonSurface(n, limb, "));
  const aurora = auroraShaders().find(source => source.includes("uIntensity"));
  assert.ok(scene.includes(VISTA_TEXEL_GLSL.trim()));
  assert.ok(aurora.includes(VISTA_TEXEL_GLSL.trim()));
});

// Vista depth is R32F, read with texelFetch. Without an explicit highp sampler the default lowp sampler
// precision can cut km depth precision on mobile, so both fragment shaders must declare it.
test("the aurora and scene fragment shaders declare highp sampler2D, so the R32F vista depth is not read at lowp", () => {
  const { gl: auroraGL, shaders: auroraShaders } = fakeGL();
  createAurora(auroraGL, { vistaDepth: () => sceneVista });
  const aurora = auroraShaders().find(source => source.includes("uIntensity"));
  assert.ok(aurora.includes("precision highp sampler2D;"), "aurora fragment shader");

  const { gl, shaders } = fakeGL();
  createSurface(gl);
  const scene = shaders().find(source => source.includes("drakonSurface(n, limb, "));
  assert.ok(scene.includes("precision highp sampler2D;"), "scene fragment shader");
});

test("refineArc() keeps the sim's points and puts smooth points between them", () => {
  const refined = refineArc(syntheticArc);
  for (let i = 0; i < syntheticArc.length; i++) {
    const kept = refined[i * RIBBON_SUBDIVISIONS];
    for (let k = 0; k < 3; k++) assert.ok(Math.abs(kept[k] - syntheticArc[i][k]) < 1e-9);
  }
});

test("ribbonWidthKm() keeps the moon end at RIBBON_WIDTH_KM and flares toward the giant", () => {
  assert.equal(ribbonWidthKm(0), RIBBON_WIDTH_KM);
  assert.equal(ribbonWidthKm(.3), RIBBON_WIDTH_KM);
  assert.ok(Math.abs(ribbonWidthKm(1) - RIBBON_WIDTH_KM * RIBBON_FOOT_FLARE) < 1e-9);
  for (let a = 0; a < 1; a += .05) assert.ok(ribbonWidthKm(a + .05) >= ribbonWidthKm(a));
});
