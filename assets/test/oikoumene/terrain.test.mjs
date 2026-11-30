import { test } from "node:test";
import assert from "node:assert/strict";

// Structural smoke tests only: no AC covers terrain. These prove the terrain
// modules run DOM-free on supplied maps and return the documented shapes.

const width = 1440, height = 720;
const cells = width * height;

const summitCell = (lat, lon) => {
  const col = Math.floor(((lon / 360 + 0.5) % 1 + 1) % 1 * width);
  const row = Math.floor((0.5 - lat / 180) * height);
  return row * width + col;
};

const makeMaps = elevationValue => {
  const colors = new Uint8ClampedArray(cells * 4);
  for (let i = 0; i < cells; i++) {
    colors[i * 4] = 120;
    colors[i * 4 + 1] = 120;
    colors[i * 4 + 2] = 120;
    colors[i * 4 + 3] = 255;
  }
  return { width, height, elevation: new Float32Array(cells).fill(elevationValue), colors };
};

const flatMaps = makeMaps(100);
const summitMaps = makeMaps(100);
summitMaps.elevation[summitCell(-22.125, 125.125)] = 8360;

test("decodeHeightmapRG decodes RGBA and RGB buffers identically", async () => {
  const { decodeHeightmapRG } = await import("../../js/oikoumene/sim/index.js");
  const rgba = Uint8Array.from([0x80, 0x00, 0, 255, 0xC1, 0x50, 0, 255, 0x00, 0x00, 0, 255]);
  const rgb = Uint8Array.from([0x80, 0x00, 0, 0xC1, 0x50, 0, 0x00, 0x00, 0]);
  assert.deepEqual(Array.from(decodeHeightmapRG(rgba, 3, 1, 4)), [0, 8360, -16384]);
  assert.deepEqual(Array.from(decodeHeightmapRG(rgb, 3, 1, 3)), [0, 8360, -16384]);
});

test("theoriaHeight reads the summit cell; only the rim observes from altitude", async () => {
  const { theoriaHeight, observerHeightKm, siteLocation } = await import("../../js/oikoumene/sim/index.js");
  assert.equal(theoriaHeight(summitMaps), 8360);
  assert.equal(observerHeightKm("rim", summitMaps), 8.36);
  assert.equal(observerHeightKm("near", summitMaps), 0);
  assert.equal(siteLocation("rim", summitMaps).height, 8.36);
});

test("buildSurfaceVista returns the documented shapes and a hit on flat ground", async () => {
  const { buildSurfaceVista, surfaceVistaSample } = await import("../../js/oikoumene/sim/index.js");
  const vista = buildSurfaceVista("near", flatMaps);
  assert.equal(vista.columns, 3072);
  assert.equal(vista.rows, 1200);
  assert.equal(vista.depths.length, 3072 * 1200);
  assert.equal(vista.colors.length, 3072 * 1200 * 3);
  assert.equal(vista.normals.length, 3072 * 1200 * 3);
  assert.equal(vista.material.length, 3072 * 1200);
  const row0 = vista.depths.subarray(0, vista.columns);
  assert.ok(row0.some(depth => depth > 0), "expected at least one depth > 0 in row 0");
  assert.equal(surfaceVistaSample(0, 1, 1.5, vista), -1);
});

test("sim/index.js imports without a DOM", async () => {
  assert.equal(globalThis.document, undefined);
  assert.equal(globalThis.window, undefined);
  const mod = await import("../../js/oikoumene/sim/index.js");
  assert.equal(typeof mod.buildSurfaceVista, "function");
});
