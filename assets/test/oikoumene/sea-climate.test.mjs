import { test } from "node:test";
import assert from "node:assert/strict";

import { seaWeatherAt, stormAt, SEA_CLIMATE } from "../../js/oikoumene/sim/sea-climate.js";
import { solarMonths, monthLength } from "../../js/oikoumene/sim/calendar.js";
import { OCEAN_CONTROLS } from "../../js/oikoumene/gl/ocean.js";

// Every sample of a month over several years (days into the simulation), `from`–`to` of the way through it.
function samples(name, { from = 0, to = 1, years = 12 } = {}) {
  const month = solarMonths.indexOf(name), out = [];
  for (let year = 1; year <= years; year++) {
    for (let d = from * monthLength; d < to * monthLength; d += .25) out.push(seaWeatherAt(year * 365 + month * monthLength + d));
  }
  return out;
}
const mean = (list, key) => list.reduce((sum, item) => sum + item[key], 0) / list.length;

test("the table follows the calendar", () => {
  assert.deepEqual(SEA_CLIMATE.map(entry => entry.name), [...solarMonths, "year-end"]);
});

test("Koralloessa is glassy calm, with never a storm", () => {
  const sea = samples("Koralloessa", { from: .25, to: .75 });
  assert.ok(sea.every(s => s.storm === 0 && s.wind < 1.3 && s.swell < .12));
});

test("Eschareion: hardly any wind, but a long swell from the south", () => {
  const sea = samples("Eschareion", { from: .25, to: .75 });
  assert.ok(sea.every(s => s.storm === 0 && s.wind < 4 && s.swell > .9 && s.swellLength > 400));
  assert.ok(mean(sea, "swellBearing") < 30, "running north");
});

test("Typheion: violent storms, with calm between", () => {
  const sea = samples("Typheion");
  assert.ok(Math.max(...sea.map(s => s.wind)) > 22);
  const blowing = sea.filter(s => s.storm > .5).length / sea.length;
  assert.ok(blowing > .12 && blowing < .5, `blowing ${blowing}`);
  assert.ok(sea.filter(s => s.wind < 5).length > sea.length * .4);
});

test("winter is the rough season, day in, day out; the harvests are calm", () => {
  const winter = samples("Spodokrypta"), harvest = samples("Botryophoria", { to: .7 });
  assert.ok(mean(winter, "wind") > 9 && winter.filter(s => s.wind > 6).length > winter.length * .85);
  assert.ok(mean(harvest, "wind") < 5.5 && harvest.every(s => s.storm === 0));
});

test("the weather is fixed by the date, changes smoothly, and stays in the sea's range", () => {
  const range = Object.fromEntries(OCEAN_CONTROLS.map(control => [control.key, control]));
  let last = null;
  for (let t = 400; t < 800; t += .01) {
    const sea = seaWeatherAt(t);
    if (last) {
      assert.ok(Math.abs(sea.wind - last.wind) < 2, `wind at ${t}`);
      assert.ok(Math.abs(sea.swell - last.swell) < .15, `swell at ${t}`);
      const turn = Math.abs(sea.windBearing - last.windBearing);
      assert.ok(Math.min(turn, 360 - turn) < 12, `bearing at ${t}`);
    }
    for (const [key, value] of Object.entries(sea)) if (range[key] && key !== "wind") assert.ok(value >= range[key].min - 1e-9 && value <= range[key].max + 1e-9, `${key} ${value}`);
    last = sea;
  }
  assert.deepEqual(seaWeatherAt(512.3), seaWeatherAt(512.3));
  assert.ok(stormAt(365 + 10.5 * 20) === null || stormAt(365 + 10.5 * 20).half <= 1);
});

test("the New Year opens under a clear sky, with never a storm, and the reefs bloom in Koralloessa alone", () => {
  for (let year = 1; year < 52; year++) {
    for (let d = -5; d < 7; d += .25) {
      const sea = seaWeatherAt(year * 365 + d);
      assert.ok(sea.cover < .3 && sea.storm === 0 && sea.rain === 0, `day ${d} of year ${year}: ${sea.cover}`);
    }
  }
  assert.ok(samples("Koralloessa", { from: .4, to: .8 }).every(s => s.bloom === 1));
  assert.ok([...samples("Typheion"), ...samples("Spodokrypta"), ...samples("Ombroessa")].every(s => s.bloom === 0));
});

test("the sky is mostly open through the year, with overcast days still to be had in winter", () => {
  let open = 0, all = 0;
  for (let t = 365; t < 365 * 21; t += .5) { all++; if (seaWeatherAt(t).cover < .35) open++; }
  assert.ok(open / all > .65, `${open / all}`);
  const winter = samples("Spodokrypta");
  assert.ok(winter.filter(s => s.cover > .7).length > winter.length * .15);
});
