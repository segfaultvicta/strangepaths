import { test } from "node:test";
import assert from "node:assert/strict";

import {
  activeWaves, waveBoost, packWaves, WAVE_EVERY_S, WAVE_LIFE_S, WAVE_SPEED_KM_S, WAVE_REACH_KM, WAVE_GAIN, MAX_WAVES,
} from "../../js/oikoumene/sim/waves.js";

test("activeWaves(): swells begin at random places in the glade, spread slowly and fade", () => {
  let seen = new Set();
  for (let s = 0; s < 600; s += 1) {
    const waves = activeWaves(s);
    assert.ok(waves.length <= MAX_WAVES);
    for (const wave of waves) {
      assert.ok(Math.hypot(wave.east, wave.north) <= WAVE_REACH_KM + 1e-9);
      assert.ok(wave.radius >= 0 && wave.radius <= WAVE_LIFE_S * WAVE_SPEED_KM_S + 1e-9);
      assert.ok(wave.strength >= 0 && wave.strength <= 1);
      seen.add(`${wave.east.toFixed(5)},${wave.north.toFixed(5)}`);
    }
  }
  // About one new swell per WAVE_EVERY_S, each somewhere different.
  assert.ok(seen.size > 600 / WAVE_EVERY_S * .7, `${seen.size} distinct swells`);
  // Slow: crossing the glade takes about a minute.
  assert.ok(.3 / WAVE_SPEED_KM_S > 40 && .3 / WAVE_SPEED_KM_S < 80);
});

test("waveBoost(): brightest on a passing ring, nothing far from any", () => {
  const ring = [{ east: 0, north: 0, radius: .1, strength: 1 }];
  assert.ok(Math.abs(waveBoost(ring, .1, 0) - (1 + WAVE_GAIN)) < 1e-9, "on the ring");
  assert.ok(waveBoost(ring, 0, 0) < 1.01, "inside it, well behind the front");
  assert.equal(waveBoost([], .2, .1), 1);
});

test("packWaves() fills MAX_WAVES slots of four floats", () => {
  const packed = packWaves([{ east: .1, north: -.2, radius: .05, strength: .5 }]);
  assert.equal(packed.length, MAX_WAVES * 4);
  assert.deepEqual(Array.from(packed.slice(0, 4)).map(v => +v.toFixed(5)), [.1, -.2, .05, .5]);
  assert.deepEqual(Array.from(packed.slice(4, 8)), [0, 0, 0, 0]);
});
