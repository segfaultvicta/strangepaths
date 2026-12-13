import { test } from "node:test";
import assert from "node:assert/strict";

import { cloudNoise, cloudThreshold, cloudFlash, cloudDimming, FLASH_SLOT_S } from "../../js/oikoumene/gl/clouds.js";
import { seaWeatherAt, stormAt } from "../../js/oikoumene/sim/sea-climate.js";

test("cloudNoise(): evenly spread about .5, tiles without a seam, and averages down to .5", () => {
  const levels = cloudNoise(64), { size, data } = levels[0];
  assert.equal(levels.length, 7);
  for (let c = 0; c < 3; c++) {
    let inside = 0, seam = 0;
    for (let y = 0; y < size; y++) {
      for (let x = 1; x < size; x++) inside += Math.abs(data[(y * size + x) * 4 + c] - data[(y * size + x - 1) * 4 + c]);
      seam += Math.abs(data[y * size * 4 + c] - data[(y * size + size - 1) * 4 + c]);
    }
    assert.ok(seam / size < inside / size / (size - 1) * 1.6, `channel ${c}`);
    assert.ok(Math.abs(levels.at(-1).data[c] - .5) < 1e-3);
  }
});

test("cloudThreshold(): more cover, a lower cut; half at the middle", () => {
  assert.ok(Math.abs(cloudThreshold(.5) - .5) < 1e-9);
  assert.ok(cloudThreshold(.1) > .6 && cloudThreshold(.9) < .4);
});

test("cloudFlash(): none without a storm; brief, and dark most of the time, with one", () => {
  let lit = 0, peak = 0;
  for (let t = 0; t < 700; t += .02) {
    assert.equal(cloudFlash(t, 0).strength, 0);
    const { strength, x, y } = cloudFlash(t, .6);
    assert.ok(strength >= 0 && strength <= 1);
    if (strength > .05) { lit++; peak = Math.max(peak, strength); assert.ok(Math.hypot(x, y) >= 8 && Math.hypot(x, y) < 80); }
  }
  assert.ok(peak > .7);
  assert.ok(lit * .02 / 700 < .3);
  assert.ok(cloudFlash(5 * FLASH_SLOT_S, .6).strength < .05, "dark where slots meet");
});

test("the sky by date: Koralloessa clear, Typheion's storms under a whole dark ceiling with rain", () => {
  for (let d = 6; d < 14; d += .5) assert.ok(seaWeatherAt(365 + 8 * 20 + d).cover < .03);
  const storms = [];
  for (let t = 0; t < 365 * 12; t += 4) {
    const storm = stormAt(t), month = storm && seaWeatherAt(storm.centre).month;
    if (month === "Typheion") storms.push(seaWeatherAt(storm.centre));
  }
  assert.ok(storms.length > 5);
  for (const s of storms) assert.ok(s.cover > .95 && s.dark > .85 && s.rain > .85 && s.base < 1.2);
  assert.ok(cloudDimming(storms[0]) < .5);
  assert.equal(cloudDimming({ cover: 0, dark: 0 }), 1);
});
