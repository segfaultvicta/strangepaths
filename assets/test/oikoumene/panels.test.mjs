import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Structural tests for the Phase 7 pure additions to sim/. They run on the
// shipped baked maps and never touch the DOM.

import { readPNG } from "../../scripts/lib/png.mjs";
import {
  decodeHeightmapRG, newYearTotality, cycle, moonFrame, solarOrbitAt, starAt, distance,
  orbitGeometry, surfaceLight, terrainShade, globeRay, cameraBasis, drakonSurface,
  buildCloudMap, createWeather, cloudRotation, globeStates,
} from "../../js/oikoumene/sim/index.js";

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

const fixtureTimes = [newYearTotality, newYearTotality + 37.5, newYearTotality + 180, cycle / 3];

test("terrainShade stays in [0.42, 1.52] and is exactly 1 on every sea cell", () => {
  const shade = terrainShade(maps);
  assert.equal(shade.length, maps.width * maps.height);
  let seaCells = 0;
  for (let i = 0; i < shade.length; i++) {
    // Float32Array rounds the 0.42 clamp to 0.41999998, so allow one float32 ulp.
    assert.ok(shade[i] >= 0.42 - 1e-6 && shade[i] <= 1.52 + 1e-6, `shade[${i}] = ${shade[i]}`);
    if (maps.elevation[i] < 0) {
      seaCells++;
      assert.equal(shade[i], 1, `sea cell ${i}`);
    }
  }
  assert.ok(seaCells > 0, "fixture has sea cells");
});

test("surfaceLight returns an integer state 0..3 for sampled normals at each fixture time", () => {
  assert.equal(globeStates.length, 4);
  for (const time of fixtureTimes) {
    const frame = moonFrame(time);
    const solar = solarOrbitAt(time);
    const sun = starAt(time, frame, solar);
    const giant = frame.toBody(frame.moon).map(value => -distance * value);
    const sineRadius = Math.sin(solar.radius);
    for (let lat = -80; lat <= 80; lat += 20) {
      for (let lon = -180; lon < 180; lon += 30) {
        const phi = lat * Math.PI / 180, lam = lon * Math.PI / 180;
        const n = [Math.cos(phi) * Math.cos(lam), Math.cos(phi) * Math.sin(lam), Math.sin(phi)];
        const state = surfaceLight(n[0], n[1], n[2], sun, giant, solar.radius, sineRadius);
        assert.ok(Number.isInteger(state) && state >= 0 && state <= 3, `state ${state} at t=${time}`);
      }
    }
  }
});

test("orbitGeometry exposes the moon vector and orthonormal Drakon axes", () => {
  const geometry = orbitGeometry(newYearTotality + 10);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  assert.ok(Math.abs(Math.hypot(...geometry.moon) - 1) < 0.05);
  assert.ok(Math.abs(dot(geometry.drakonAxes.prime, geometry.drakonAxes.north)) < 1e-9);
  assert.ok(Math.abs(Math.hypot(...geometry.drakonAxes.north) - 1) < 1e-9);
});

test("globeRay hits the centre of the disc and misses a point outside it", () => {
  const basis = cameraBasis(0, 0);
  const hit = globeRay(0, 0, basis, maps);
  assert.ok(hit, "centre ray hits");
  assert.ok(Number.isFinite(hit.depth) && Number.isFinite(hit.lat) && Number.isFinite(hit.lon));
  assert.equal(globeRay(5, 5, basis, maps), null);
});

test("drakonSurface returns a per-pixel closure writing three finite channels", () => {
  const time = newYearTotality + 10;
  const geometry = orbitGeometry(time);
  const cloud = buildCloudMap();
  const weather = createWeather();
  weather.update(1.25);
  const shade = drakonSurface(geometry.drakonAxes, [1, 0, 0], 0.065, {
    rotation: cloudRotation(time), cloud, weather,
  });
  assert.equal(typeof shade, "function");
  const rgb = [0, 0, 0];
  shade(1, 0, 0, 1, rgb);
  for (const channel of rgb) assert.ok(Number.isFinite(channel));
});
