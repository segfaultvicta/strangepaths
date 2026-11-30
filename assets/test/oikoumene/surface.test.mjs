import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { rad } from "../../js/oikoumene/sim/maths.js";
import { locationFor, newYearTotality } from "../../js/oikoumene/sim/core.js";
import { sites } from "../../js/oikoumene/sim/sites.js";
import { createWeather, buildCloudMap } from "../../js/oikoumene/sim/weather.js";
import { surfaceFrame } from "../../js/oikoumene/sim/surface-frame.js";

const fixture = JSON.parse(readFileSync(
  new URL("../../../docs/reference/oikoumene/reference/reference-state.json", import.meta.url), "utf8"));

const camera = { bearing: 174 * rad, altitude: 24 * rad, fieldOfView: 90 * rad };

// Collects every number in a nested result (objects, arrays, typed arrays).
const numbersIn = value => {
  if (typeof value === "number") return [value];
  if (ArrayBuffer.isView(value) || Array.isArray(value)) return Array.from(value).flatMap(numbersIn);
  if (value && typeof value === "object") return Object.values(value).flatMap(numbersIn);
  return [];
};

test("two weather instances fed the same moments end identical", () => {
  const first = createWeather();
  const second = createWeather();
  let sawLightning = false;
  for (let i = 0; i <= 625; i++) {
    const moment = i * 0.016;
    first.update(moment);
    second.update(moment);
    if (first.lightningSheet.some(row => row.some(value => value > 0))) sawLightning = true;
  }
  assert.deepEqual(first.flow, second.flow);
  assert.deepEqual(first.lightningSheet, second.lightningSheet);
  assert.deepEqual(first.lightningFork, second.lightningFork);
  assert.equal(first.seconds, second.seconds);
  assert.ok(sawLightning, "some lightning fires within 10 s");
});

test("buildCloudMap returns a 1440x720 colour map and three lightning maps", () => {
  const cloud = buildCloudMap();
  assert.equal(cloud.width, 1440);
  assert.equal(cloud.height, 720);
  assert.equal(cloud.color.length, 1440 * 720 * 3);
  assert.equal(cloud.lightningMaps.length, 3);
  for (const map of cloud.lightningMaps) assert.equal(map.length, 1440 * 720 * 3);
});

for (const sample of fixture.samples) {
  test(`surfaceFrame returns finite values for "${sample.label}"`, () => {
    const siteKey = sample.siteKey in sites ? sample.siteKey : "near";
    const location = sample.siteKey === "reference"
      ? locationFor(0, 0, sample.observerHeightKm)
      : locationFor(sites[siteKey].lat, sites[siteKey].lon, sample.observerHeightKm);
    const frame = surfaceFrame({ time: sample.simulationDay, siteKey, location, camera, heightPx: 800 });
    const values = numbersIn(frame);
    assert.ok(values.length > 0);
    for (const value of values) assert.ok(Number.isFinite(value), `non-finite value ${value}`);
    assert.ok(frame.day >= 0 && frame.day <= 1, `day ${frame.day} outside [0, 1]`);
  });
}

test("seaHorizon is -0.0512 at the Theoria Hypsiste rim and exactly 0 at Synydron at sea level", () => {
  const rim = sites.rim;
  const rimFrame = surfaceFrame({
    time: newYearTotality, siteKey: "rim",
    location: locationFor(rim.lat, rim.lon, 8.36), camera, heightPx: 800,
  });
  assert.ok(Math.abs(rimFrame.seaHorizon - -0.0512) <= 1e-4, `rim seaHorizon ${rimFrame.seaHorizon}`);

  const near = sites.near;
  const nearFrame = surfaceFrame({
    time: newYearTotality, siteKey: "near",
    location: locationFor(near.lat, near.lon, 0), camera, heightPx: 800,
  });
  assert.equal(nearFrame.seaHorizon, 0);
});

test("buildCloudMap supersamples colour without lightning, and cloudFromImages unstacks the baked images", async () => {
  const { cloudFromImages } = await import("../../js/oikoumene/sim/weather.js");
  const fine = buildCloudMap({ width: 48, height: 24, samples: 3, lightning: false });
  assert.equal(fine.color.length, 48 * 24 * 3);
  assert.equal(fine.lightningMaps.length, 0);
  const rgba = (width, height, fill) => ({ width, height, data: Uint8Array.from({ length: width * height * 4 }, (_, i) => fill(Math.floor(i / 4), i % 4)) });
  const cloud = cloudFromImages(rgba(4, 2, (_, c) => c * 10), rgba(2, 3, (texel, c) => c === 0 ? Math.floor(texel / 2) : 0));
  assert.deepEqual([cloud.width, cloud.height, cloud.lightningWidth, cloud.lightningHeight], [4, 2, 2, 1]);
  assert.deepEqual([...cloud.color.slice(0, 3)], [0, 10, 20]);
  assert.deepEqual(cloud.lightningMaps.map(map => map[0]), [0, 1, 2]);
});
