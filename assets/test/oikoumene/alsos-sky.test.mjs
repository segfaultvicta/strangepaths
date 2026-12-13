// The Alsos's clouds by date: smooth over every moment (a storm's edge passes overhead in about 45 minutes, which bounds
// the darkness and rain per step) (the year's turn too), always above the gallery, and in season.
import { test } from "node:test";
import assert from "node:assert/strict";
import { alsosSkyAt, plainSkyAt, ALSOS_SKY, stormFront, stormOver, STORM_SPEED } from "../../js/oikoumene/sim/alsos-sky.js";
import { solarMonths, monthLength } from "../../js/oikoumene/sim/calendar.js";

test("the table follows the calendar", () => {
  assert.deepEqual(ALSOS_SKY.map(([name]) => name), [...solarMonths, "year-end"]);
});

test("never jumps, and the layer always stays above the gallery", () => {
  let last = alsosSkyAt(400);
  for (let t = 400.002; t < 800; t += .002) {
    const now = alsosSkyAt(t);
    for (const key of ["cover", "dark", "base", "rain"]) assert.ok(Math.abs(now[key] - last[key]) < .1, `${key} at ${t.toFixed(3)}: ${last[key]} to ${now[key]}`);
    assert.ok(now.base >= .3 && now.cover >= 0 && now.cover <= .95 && now.rain >= 0 && now.rain <= 1);
    last = now;
  }
  // The weather between storms changes more gently still.
  let plain = plainSkyAt(400);
  for (let t = 400.002; t < 800; t += .002) {
    const now = plainSkyAt(t);
    for (const key of ["cover", "dark", "base", "rain"]) assert.ok(Math.abs(now[key] - plain[key]) < .04, `plain ${key} at ${t.toFixed(3)}`);
    plain = now;
  }
});

test("the hot months heap up cloud in the afternoon, and bring thunderstorms; the wet months are low and grey", () => {
  const mean = (month, from, to, key) => {
    let sum = 0, n = 0;
    for (let year = 0; year < 6; year++) for (let d = 0; d < monthLength; d++) for (let h = from; h < to; h += .01) {
      sum += alsosSkyAt(365 * (2 + year) + solarMonths.indexOf(month) * monthLength + d + h)[key]; n++;
    }
    return sum / n;
  };
  // (Hours here are of the calendar's day, whatever they are at the Alsos: compare the whole day's spread instead.)
  const spread = month => { const hours = Array.from({ length: 24 }, (_, i) => mean(month, i / 24, i / 24 + .04, "cover")); return Math.max(...hours) - Math.min(...hours); };
  assert.ok(spread("Kaumateion") > .15, "heaps by day in the hot months");
  assert.ok(spread("Glaukon") < .1, "not in winter");
  let storms = 0;
  for (let d = 0; d < 400; d++) for (let h = 0; h < 1; h += .02) if (alsosSkyAt(365 * 3 + solarMonths.indexOf("Typheion") * monthLength + (d % 20) + Math.floor(d / 20) * 365 + h).storm > .9) { storms++; break; }
  assert.ok(storms > 60 && storms < 260, `thunderstorm afternoons in Typheion: ${storms} of 400`);
  assert.ok(mean("Ombroessa", 0, 1, "base") < .7 && mean("Glaukon", 0, 1, "base") > 1.8);
});

test("a storm comes up from upwind and passes off downwind, never appearing on the spot", () => {
  let checked = 0;
  for (let t = 400; t < 1200 && checked < 20; t += .01) {
    const front = stormFront(t);
    if (!front || Math.abs(front.centre) > 1) continue;
    checked++;
    // Hours before it is overhead it is upwind (negative), out of reach of the observer; after, downwind.
    assert.ok(stormFront(t - .25).centre < -STORM_SPEED * .2 && stormOver(stormFront(t - .25)) === 0);
    assert.ok(stormFront(t + .25).centre > STORM_SPEED * .2 && stormOver(stormFront(t + .25)) === 0);
    // It takes over an hour to come over the observer, from its first edge to full.
    let first = t; while (stormOver(stormFront(first - .001)) > 0) first -= .001;
    assert.ok(t - first > 1.2 / 24, `came over in ${((t - first) * 24).toFixed(2)} h`);
    t += 1;
  }
  assert.ok(checked >= 5, `found ${checked} storms`);
});
