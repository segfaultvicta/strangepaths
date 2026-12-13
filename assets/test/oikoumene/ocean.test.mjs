import { test } from "node:test";
import assert from "node:assert/strict";

import {
  OCEAN_DEFAULTS, OCEAN_CONTROLS, OCEAN_WAVES, OCEAN_TEXELS, coxMunk, oceanWaves, packOcean, envUV, envDir, seaDistance,
  OCEAN_GLSL, OCEAN_WAVE_TEXEL, SHORE_TEXELS, SWELL_WAVES, createSeaMotion, glitterStrength, oceanShore, whitecapShare,
} from "../../js/oikoumene/gl/ocean.js";
import { restoreOceanParams, oceanLabWanted } from "../../js/oikoumene/ocean-lab.js";
import { makeTerrainSampler, islandShore, ISLAND_SEA_KM } from "../../js/oikoumene/sim/terrain.js";
import { surfaceTerrainStyles } from "../../js/oikoumene/sim/sites.js";
import { riverMouth } from "../../js/oikoumene/gl/seabed.js";

test("oceanWaves(): the drawn waves carry their share of the wind's slope variance, longest first", () => {
  const params = { ...OCEAN_DEFAULTS, wind: 8, resolved: .6, roughness: 1.5 };
  const waves = oceanWaves(params);
  assert.equal(waves.length, OCEAN_WAVES);
  const { up, cross } = coxMunk(8);
  const drawn = waves.reduce((sum, wave) => sum + wave.slope * wave.slope / 2, 0);
  assert.ok(Math.abs(drawn - (up + cross) * 1.5 * .6) < 1e-12);
  assert.ok(Math.abs(waves[0].length - params.longest) < 1e-9);
  assert.ok(Math.abs(waves.at(-1).length - params.shortest) < 1e-9);
  for (let i = 1; i < waves.length; i++) assert.ok(waves[i].length < waves[i - 1].length);
  for (const wave of waves) {
    // Wavenumber in rad/km, matching the wavelength in m; deep-water speed.
    const perKm = Math.hypot(...wave.k);
    assert.ok(Math.abs(perKm - 2 * Math.PI / wave.length * 1000) < 1e-6);
    assert.ok(Math.abs(wave.omega ** 2 - 9.81 * perKm / 1000) < 1e-9);
  }
});

test("oceanWaves(): jittered, but within the spread of the wind and the range of lengths", () => {
  const params = { ...OCEAN_DEFAULTS, windBearing: 0, spread: 40 };
  const waves = oceanWaves(params);
  const bearings = waves.map(wave => Math.atan2(wave.k[0], wave.k[1]) * 180 / Math.PI);
  assert.ok(bearings.every(b => Math.abs(b) <= 40 + 1e-9));
  assert.ok(new Set(bearings.map(b => b.toFixed(3))).size > OCEAN_WAVES * .8, "directions differ");
  assert.ok(waves.every(wave => wave.length <= params.longest + 1e-9 && wave.length >= params.shortest - 1e-9));
});

test("oceanWaves(): no spread points every wave with the wind", () => {
  const waves = oceanWaves({ ...OCEAN_DEFAULTS, spread: 0, windBearing: 90 });
  for (const wave of waves) {
    assert.ok(wave.k[0] > 0);
    assert.ok(Math.abs(wave.k[1]) < 1e-6 * wave.k[0]);
  }
});

test("packOcean(): off packs nothing; on, the layout the shader reads", () => {
  const off = packOcean({ ...OCEAN_DEFAULTS, on: false }, { seaZ: -7, curvatureK: 1e-4, seconds: 3 });
  assert.equal(off.length, OCEAN_TEXELS * 4);
  assert.ok(off.every(value => value === 0));
  const params = { ...OCEAN_DEFAULTS, windBearing: 0, resolved: .25, roughness: 1 };
  const data = packOcean(params, { seaZ: -7.5, curvatureK: 7.8e-5, seconds: 12.5, motion: { drift: [1.5, 2], surfPhase: 3.25 } });
  assert.deepEqual([...data.slice(0, 3)], [1, Math.fround(-7.5), Math.fround(7.8e-5)]);
  const { up, cross } = coxMunk(params.wind);
  assert.ok(Math.abs(data[5] - 1) < 1e-6, "wind toward north");
  assert.ok(Math.abs(data[6] - up * .75) < 1e-6 && Math.abs(data[7] - cross * .75) < 1e-6, "the rest is roughness");
  assert.equal(data[13], OCEAN_WAVES + SWELL_WAVES);
  // The patches drift downwind at two speeds; gust and patch size follow.
  assert.deepEqual([...data.slice(14, 16)], [1.5, 2]);
  assert.equal(data[23], 3.25);
  assert.deepEqual([...data.slice(16, 20)], [params.gust, params.patchKm, params.facets, params.twinkleHz].map(Math.fround));
  assert.ok((OCEAN_WAVE_TEXEL + OCEAN_WAVES + SWELL_WAVES) <= OCEAN_TEXELS);
  // Each wave's phase now, wrapped.
  oceanWaves(params).forEach((wave, i) => {
    const phase = data[(OCEAN_WAVE_TEXEL + i) * 4 + 3];
    assert.ok(phase >= 0 && phase < 2 * Math.PI + 1e-6);
    const expected = ((wave.phase0 - wave.omega * 12.5) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
    assert.ok(Math.abs(phase - expected) < 1e-5);
  });
});

test("the coast: the table follows the waterline, and whitecaps grow with the wind", () => {
  const { island } = surfaceTerrainStyles.near;
  const shore = oceanShore(island);
  assert.equal(shore.length, SHORE_TEXELS * 4);
  const step = 2 * Math.PI / SHORE_TEXELS;
  for (const i of [0, 100, 511, 1023]) {
    assert.equal(shore[i * 4], Math.fround(islandShore(island, i * step)));
    const next = shore[(i + 1) % SHORE_TEXELS * 4];
    assert.ok(Math.abs(next - shore[i * 4] - shore[i * 4 + 1] * step) < .01, "the slope leads to the next texel");
  }
  assert.ok(whitecapShare(6) < .003 && whitecapShare(15) > .03);
});

test("the island meets the sea at its waterline, level with it, behind a low beach", () => {
  const width = 8, height = 4;
  const sample = makeTerrainSampler("near", { width, height, elevation: new Float32Array(width * height), colors: new Uint8ClampedArray(width * height * 3) });
  const { island } = surfaceTerrainStyles.near;
  for (const bearing of [.3, 1.9, 3.3, 5]) {
    const shore = islandShore(island, bearing);
    const at = range => sample(range * Math.sin(bearing), range * Math.cos(bearing));
    assert.equal(at(shore + .01).water, true);
    assert.equal(at(shore - .01).water, false);
    assert.ok(Math.abs(at(shore + .01).height - ISLAND_SEA_KM) < 1e-6);
    // (The river's mouth aside, the beach stands only metres above the sea.)
    assert.ok(at(shore - .1).height - ISLAND_SEA_KM < .01);
  }
});

test("createSeaMotion(): a change of wind or surf never makes the patches or the lines leap", () => {
  const step = createSeaMotion();
  step(1000, OCEAN_DEFAULTS);
  const before = step(1000.1, OCEAN_DEFAULTS);
  const after = step(1000.2, { ...OCEAN_DEFAULTS, wind: 20, surfSpeed: 40 });
  assert.ok(after.drift[1] - before.drift[1] > 0 && after.drift[1] - before.drift[1] < .003);
  assert.ok(after.surfPhase > before.surfPhase && after.surfPhase - before.surfPhase < .05);
});

test("glitterStrength(): the setting itself under a high sun, stronger under a low one, gone under a storm", () => {
  const clear = { sun: .35, lowSun: 6, cover: 0, dark: 0 };
  assert.ok(Math.abs(glitterStrength(clear, .8) - .35) < 1e-9);
  assert.ok(Math.abs(glitterStrength(clear, 0) - 2.1) < 1e-9);
  assert.ok(glitterStrength({ ...clear, cover: .99, dark: 1 }, .02) < .2);
  assert.ok(glitterStrength({ ...clear, cover: .68 }, .02) > 1.8, "a low sun shines in under separate clouds");
});

test("envUV() and envDir(): the sky map's mapping round-trips over the upper sky", () => {
  for (const [u, v] of [[.1, .05], [.5, .5], [.93, .99], [.25, .001]]) {
    const back = envUV(envDir([u, v]));
    assert.ok(Math.abs(back[0] - u) < 1e-9 && Math.abs(back[1] - v) < 1e-9, `${u}, ${v}`);
  }
  // East is a quarter of the way round, the horizon at the bottom row.
  const [u, v] = envUV([1, 0, 0]);
  assert.ok(Math.abs(u - .25) < 1e-12 && v === 0);
});

test("seaDistance(): meets the curved sea; misses past the horizon or looking up", () => {
  const k = 1 / (2 * 6371);
  // Straight down-ish: nearly the flat answer.
  const steep = [0, Math.cos(-1), Math.sin(-1)];
  const flat = 7 / Math.tan(1);
  assert.ok(Math.abs(seaDistance(steep, -7, k) - flat) < .01);
  // The surface there lies on the curve.
  const ray = [0, Math.cos(-.05), Math.sin(-.05)];
  const d = seaDistance(ray, -7, k);
  assert.ok(Math.abs(Math.tan(-.05) * d - (-7 - k * d * d)) < 1e-9);
  // Just above the horizon's dip it misses.
  const dip = Math.sqrt(2 * 7 / 6371);
  assert.equal(seaDistance([0, Math.cos(-dip * .9), Math.sin(-dip * .9)], -7, k), null);
  assert.equal(seaDistance([0, 1, .1], -7, k), null);
});

test("the sea's GLSL reads its texels and the sky map, with every loop counted through uOne", () => {
  assert.match(OCEAN_GLSL, /uniform sampler2D uOcean, uEnv;/);
  assert.match(OCEAN_GLSL, /count \* uOne/);
  assert.match(OCEAN_GLSL, /vec3 seaShade\(vec3 r, float d, vec3 body, float light\)/);
  // The twinkle's Poisson loop is bounded and counted through uOne too.
  assert.match(OCEAN_GLSL, /i < 40 \* uOne/);
});

test("restoreOceanParams(): bad or missing settings take their defaults, numbers clamped", () => {
  assert.deepEqual(restoreOceanParams(null), { ...OCEAN_DEFAULTS, calendar: true });
  assert.deepEqual(restoreOceanParams("not json"), { ...OCEAN_DEFAULTS, calendar: true });
  const wind = OCEAN_CONTROLS.find(control => control.key === "wind");
  const params = restoreOceanParams(JSON.stringify({ on: false, wind: 999, spread: "wide", blur: -1 }));
  assert.equal(params.on, false);
  assert.equal(params.wind, wind.max);
  assert.equal(params.spread, OCEAN_DEFAULTS.spread);
  assert.equal(params.blur, -1);
});

test("oceanLabWanted(): only with ?oceanlab", () => {
  assert.equal(oceanLabWanted("?oceanlab"), true);
  assert.equal(oceanLabWanted("?x=1&oceanlab=1"), true);
  assert.equal(oceanLabWanted(""), false);
  assert.equal(oceanLabWanted("?ocean"), false);
});

test("riverMouth(): on the waterline, on the island's south side", () => {
  const { island } = surfaceTerrainStyles.near, [x, y] = riverMouth(surfaceTerrainStyles.near);
  assert.ok(Math.abs(Math.hypot(x, y) - islandShore(island, Math.atan2(x, y))) < 1e-4);
  assert.ok(y < -15 && Math.abs(x) < 3);
});
