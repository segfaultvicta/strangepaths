import { test } from "node:test";
import assert from "node:assert/strict";

import { program, texture, updateTexture, fullscreenTriangle, imagePixels } from "../../js/oikoumene/gl/context.js";
import {
  starMatrix, namedStarVertices, paletteUniform, namedStarScale,
  namedVertexSource, NAMED_STAR_SIZE, NAMED_STAR_BRIGHTNESS,
} from "../../js/oikoumene/gl/stars.js";
import { packVista, packCloud, flattenLightning } from "../../js/oikoumene/gl/surface.js";

// Minimal WebGL2 stand-in that records calls, enough for the helpers under test.
function fakeGL({ compileOk = true, linkOk = true, log = "ERROR: 0:1: bad" } = {}) {
  const calls = [];
  const constants = {
    VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, COMPILE_STATUS: 3, LINK_STATUS: 4,
    LINEAR: 9729, NEAREST: 9728, CLAMP_TO_EDGE: 33071, REPEAT: 10497,
    TEXTURE_2D: 3553, TEXTURE_MIN_FILTER: 10241, TEXTURE_MAG_FILTER: 10240,
    TEXTURE_WRAP_S: 10242, TEXTURE_WRAP_T: 10243, UNPACK_ALIGNMENT: 3317,
    ARRAY_BUFFER: 34962, STATIC_DRAW: 35044, FLOAT: 5126, RG: 33319, RED: 6403, RGBA: 6408,
    UNSIGNED_BYTE: 5121, RG32F: 33328, R32F: 33326, RGBA8: 32856,
  };
  const gl = { ...constants, calls };
  for (const name of ["createShader", "shaderSource", "compileShader", "getShaderInfoLog", "getShaderParameter", "deleteShader",
    "createProgram", "attachShader", "linkProgram", "getProgramParameter", "getProgramInfoLog", "useProgram", "deleteProgram",
    "createTexture", "bindTexture", "texImage2D", "texSubImage2D", "texParameteri", "pixelStorei", "generateMipmap", "deleteTexture",
    "createVertexArray", "bindVertexArray", "deleteVertexArray", "createBuffer", "bindBuffer", "bufferData", "enableVertexAttribArray", "vertexAttribPointer", "deleteBuffer"]) {
    gl[name] = (...args) => { calls.push([name, ...args]); return name.startsWith("create") ? { name } : undefined };
  }
  gl.getShaderParameter = () => compileOk;
  gl.getShaderInfoLog = () => log;
  gl.getProgramParameter = () => linkOk;
  gl.getProgramInfoLog = () => "LINK: " + log;
  return gl;
}

test("program() compiles and links, throwing the shader info log on compile failure", () => {
  const ok = fakeGL();
  assert.ok(program(ok, "vs", "fs"));
  assert.ok(ok.calls.some(c => c[0] === "linkProgram"));

  assert.throws(() => program(fakeGL({ compileOk: false, log: "ERROR: frag" }), "vs", "fs"), /ERROR: frag/);
  assert.throws(() => program(fakeGL({ linkOk: false }), "vs", "fs"), /LINK: ERROR/);
});

test("texture() uploads with alignment 1, sets filters and wraps, and never mipmaps", () => {
  const gl = fakeGL();
  const data = new Uint8Array(4);
  texture(gl, { width: 1, height: 1, internalFormat: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, data, filter: gl.NEAREST, wrapS: gl.REPEAT });
  const names = gl.calls.map(c => c[0]);
  assert.ok(names.indexOf("pixelStorei") < names.indexOf("texImage2D"));
  assert.deepEqual(gl.calls.find(c => c[0] === "pixelStorei"), ["pixelStorei", gl.UNPACK_ALIGNMENT, 1]);
  assert.ok(!names.includes("generateMipmap"));
  const params = gl.calls.filter(c => c[0] === "texParameteri");
  assert.deepEqual(params.find(c => c[2] === gl.TEXTURE_MIN_FILTER), ["texParameteri", gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST]);
  assert.deepEqual(params.find(c => c[2] === gl.TEXTURE_MAG_FILTER), ["texParameteri", gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST]);
  assert.deepEqual(params.find(c => c[2] === gl.TEXTURE_WRAP_S), ["texParameteri", gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT]);
  assert.deepEqual(params.find(c => c[2] === gl.TEXTURE_WRAP_T), ["texParameteri", gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]);
});

test("texture() defaults to LINEAR and CLAMP_TO_EDGE", () => {
  const gl = fakeGL();
  texture(gl, { width: 2, height: 2, internalFormat: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, data: null });
  const params = gl.calls.filter(c => c[0] === "texParameteri").map(c => c[3]);
  assert.deepEqual(params, [gl.LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE]);
});

test("updateTexture() uses texSubImage2D at the origin with alignment 1", () => {
  const gl = fakeGL();
  const tex = { name: "t" };
  updateTexture(gl, tex, { width: 145, height: 73, format: gl.RG, type: gl.FLOAT, data: new Float32Array(2) });
  const sub = gl.calls.find(c => c[0] === "texSubImage2D");
  assert.equal(sub[1], gl.TEXTURE_2D);
  assert.deepEqual(sub.slice(2, 9), [0, 0, 0, 145, 73, gl.RG, gl.FLOAT]);
});

test("fullscreenTriangle() builds a VAO over the clip-space triangle", () => {
  const gl = fakeGL();
  const vao = fullscreenTriangle(gl);
  assert.ok(vao);
  assert.ok(gl.calls.some(c => c[0] === "bindVertexArray"));
  const data = gl.calls.find(c => c[0] === "bufferData")[2];
  assert.deepEqual([...data], [-1, -1, 3, -1, -1, 3]);
  assert.deepEqual(gl.calls.find(c => c[0] === "vertexAttribPointer").slice(1, 5), [0, 2, gl.FLOAT, false]);
});

test("imagePixels() decodes with colour conversion off and reads back RGBA pixels", async () => {
  const calls = [];
  // A real ImageBitmap reports 0×0 once closed; the stub does the same so reading the size late fails.
  const bitmap = { width: 3, height: 2, close() { calls.push("close"); this.width = 0; this.height = 0 } };
  const ctx = {
    drawImage(image, x, y) { calls.push(["drawImage", image === bitmap, x, y]) },
    getImageData(x, y, w, h) { calls.push(["getImageData", x, y, w, h]); return { data: new Uint8ClampedArray(3 * 2 * 4) } },
  };
  const canvas = { width: 0, height: 0, getContext(kind, options) { calls.push(["getContext", kind, options]); return ctx } };
  const blob = { blob: true };
  const savedBitmap = globalThis.createImageBitmap, savedDocument = globalThis.document;
  globalThis.createImageBitmap = async (b, options) => { calls.push(["createImageBitmap", b === blob, options]); return bitmap };
  globalThis.document = { createElement: kind => (kind === "canvas" ? canvas : null) };
  try {
    const pixels = await imagePixels(blob);
    assert.equal(pixels.width, 3);
    assert.equal(pixels.height, 2);
    assert.equal(pixels.data.length, 24);
    assert.deepEqual(calls[0], ["createImageBitmap", true, { colorSpaceConversion: "none", premultiplyAlpha: "none" }]);
    assert.deepEqual(calls[1], ["getContext", "2d", { willReadFrequently: true }]);
    assert.ok(calls.some(c => Array.isArray(c) && c[0] === "getImageData" && c[3] === 3 && c[4] === 2));
  } finally {
    globalThis.createImageBitmap = savedBitmap;
    globalThis.document = savedDocument;
  }
});

test("starMatrix() stores the images of the basis vectors as column-major columns", () => {
  const m = starMatrix(v => [2 * v[0], v[1] + v[2], 3 * v[2]]);
  assert.ok(m instanceof Float32Array);
  assert.deepEqual([...m], [2, 0, 0, 0, 1, 0, 0, 1, 3]);
});

test("namedStarVertices() lays out 6 vertices per star at a 48-byte stride with group 0", () => {
  const stars = [{ direction: [1, 2, 3], colour: [0.1, 0.2, 0.3], radius: 6.4, intensity: 1, sprite: 14 }];
  const v = namedStarVertices(stars);
  assert.equal(v.length, 6 * 12);
  assert.deepEqual([...v.slice(0, 12)], [1, 2, 3, 0.1, 0.2, 0.3, 6.4, 1, 0, -1, -1, 14].map(Math.fround));
  assert.deepEqual([...v.slice(12 + 9, 12 + 11)], [1, -1]);
  assert.equal(v[12 * 5 + 11], 14);
  assert.deepEqual([...v.slice(12 * 5 + 9, 12 * 5 + 11)], [1, 1]);
});

test("paletteUniform() pads the background palette to eight vec3 entries", () => {
  const u = paletteUniform([[1, 0, 0], [0, 1, 0]]);
  assert.equal(u.length, 24);
  assert.deepEqual([...u.slice(0, 6)], [1, 0, 0, 0, 1, 0]);
  assert.deepEqual([...u.slice(6)], new Array(18).fill(0));
});

test("packVista() interleaves colour with material and biases normals by 128", () => {
  const vista = {
    columns: 2, rows: 1,
    depths: new Float32Array([0, 5]),
    colors: new Uint8ClampedArray([1, 2, 3, 4, 5, 6]),
    normals: new Int8Array([0, 0, 127, -127, 0, 127]),
    material: new Uint8Array([0, 2]),
  };
  const packed = packVista(vista);
  assert.deepEqual([...packed.depth], [0, 5]);
  assert.deepEqual([...packed.color], [1, 2, 3, 0, 4, 5, 6, 2]);
  assert.deepEqual([...packed.normal], [128, 128, 255, 255, 1, 128, 255, 255]);
});

test("packCloud() makes RGBA8 colour with opaque alpha and RGBA8 lightning triples with alpha 0", () => {
  const cloud = {
    width: 2, height: 1,
    color: new Uint8ClampedArray([1, 2, 3, 4, 5, 6]),
    lightningMaps: [new Uint8Array([1, 2, 3, 4, 5, 6]), new Uint8Array(6), new Uint8Array(6)],
  };
  const packed = packCloud(cloud);
  assert.equal(packed.width, 2);
  assert.equal(packed.height, 1);
  assert.deepEqual([...packed.color], [1, 2, 3, 255, 4, 5, 6, 255]);
  assert.equal(packed.lightning.length, 3);
  assert.deepEqual([...packed.lightning[0]], [1, 2, 3, 0, 4, 5, 6, 0]);
});

test("flattenLightning() indexes variant * 10 + owner", () => {
  const table = [0, 1, 2].map(v => Float32Array.from({ length: 10 }, (_, o) => v * 10 + o));
  const flat = flattenLightning(table);
  assert.ok(flat instanceof Float32Array);
  assert.equal(flat.length, 30);
  assert.equal(flat[0], 0);
  assert.equal(flat[17], 17);
  assert.equal(flat[29], 29);
});

test("namedStarScale() folds DPR in exactly once: DPR 2 doubles the device scale and keeps the CSS-relative size", () => {
  const cssWidth = 800, cssHeight = 600, fov = 90;
  const viewportAt = dpr => [Math.round(cssWidth * dpr), Math.round(cssHeight * dpr)];
  const scale1 = namedStarScale(viewportAt(1), fov);
  const scale2 = namedStarScale(viewportAt(2), fov);
  assert.equal(scale2, scale1 * 2, "device-pixel scale doubles once between DPR 1 and 2");
  assert.equal(scale2 / 2, scale1, "CSS-relative size is unchanged");
  // The observatory formula in CSS pixels: dpr * min(W, H) / 900 * 0.72 * sqrt(90 / fov).
  const observatory = dpr => dpr * Math.min(cssWidth, cssHeight) / 900 * 0.72 * Math.sqrt(90 / fov);
  assert.ok(Math.abs(scale1 - observatory(1)) < 1e-12);
  assert.ok(Math.abs(scale2 - observatory(2)) < 1e-12);
});

test("namedStarScale() grows with the square root of the zoom, relative to the 90 degree field", () => {
  const viewport = [800, 600];
  assert.ok(Math.abs(namedStarScale(viewport, 22.5) - 2 * namedStarScale(viewport, 90)) < 1e-12);
  assert.ok(Math.abs(namedStarScale(viewport, 90) - 600 / 900 * 0.72) < 1e-12);
});

test("named stars use the tunable size and brightness constants in the shader", () => {
  assert.ok(NAMED_STAR_SIZE > 0 && NAMED_STAR_BRIGHTNESS > 0);
  assert.ok(namedVertexSource.includes(`const float CONSTELLATION_BRIGHTNESS = ${NAMED_STAR_BRIGHTNESS.toFixed(3)};`));
  assert.ok(namedVertexSource.includes(`const float NAMED_STAR_SIZE = ${NAMED_STAR_SIZE.toFixed(3)};`));
  assert.match(namedVertexSource, /float rawSize = aRadius \* uScale \* 2\.5 \* NAMED_STAR_SIZE;/);
  assert.ok(!namedVertexSource.includes("${"), "no placeholder left in the shader");
});
