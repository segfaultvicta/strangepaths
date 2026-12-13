import { test } from "node:test";
import assert from "node:assert/strict";

import { calendarRound as ROUND, newYearTotality as T0, locationFor, moonFrame, skyAt } from "../../js/oikoumene/sim/core.js";
import { sites } from "../../js/oikoumene/sim/sites.js";
import { cloudRotation } from "../../js/oikoumene/sim/weather.js";
import { dipoleAxis, surge } from "../../js/oikoumene/sim/aurora.js";
import { spellAt, highDayAt, snowAt, fogAt, climateAt, witchingAt } from "../../js/oikoumene/sim/alsos-mist.js";
import { seaWeatherAt } from "../../js/oikoumene/sim/sea-climate.js";
import { landYearAt } from "../../js/oikoumene/sim/land-year.js";
import { alsosSkyAt } from "../../js/oikoumene/sim/alsos-sky.js";
import { theoriaSeaAt } from "../../js/oikoumene/sim/theoria-sky.js";
import { longNightProgress, surgeBloom, newYearBloom } from "../../js/oikoumene/sim/flowers.js";
import { longNightIndex } from "../../js/oikoumene/sim/moss.js";
import { filigreeNightSeed } from "../../js/oikoumene/sim/filigree.js";
import { createItinerary } from "../../js/oikoumene/sim/egregore.js";
import { roundPeriodic } from "../../js/oikoumene/sim/round.js";

// The astrolabe wraps the clock from the Round's end to its start ("everything repeats every 52 years": user,
// 2026-12-11), so everything driven by the simulation clock must agree one Round apart, or it snaps at the turn. Each
// probe is compared at a time and one Round earlier, as the page sees it either side of a wrap.
const alsos = locationFor(sites.alsos.lat, sites.alsos.lon);
const itinerary = createItinerary(null);
const probes = {
  sky: t => skyAt(t, alsos).sun,
  "giant's rotation": t => cloudRotation(t),
  "flux tube axis": t => dipoleAxis(moonFrame(t), t),
  "aurora surges": t => surge(t),
  "Alsos spells": t => spellAt(t),
  "Alsos high days": t => highDayAt(t),
  "Alsos clouds": t => { const s = alsosSkyAt(t); return [s.cover, s.dark, s.base, s.rain, s.storm, s.humid, s.front.storm?.centre ?? 0]; },
  "Theoria's sea": t => { const s = theoriaSeaAt(t); return [s.cover, s.thickness, s.flat, s.heaps]; },
  "Alsos snow": t => snowAt(t),
  "Alsos fog": t => fogAt(t, s => skyAt(s, alsos)),
  "Alsos climate": t => climateAt(t).fog,
  "Synydron's sea": t => { const { month, ...sea } = seaWeatherAt(t); return Object.values(sea); },
  "Synydron's land": t => Object.values(landYearAt(t)).flat(2),
  "witching days": t => witchingAt(t),
  "Long Night index": t => longNightIndex(t),
  "Long Night progress": t => longNightProgress(t),
  "surge-flowers": t => surgeBloom(t),
  "singular bloom": t => newYearBloom(t),
  "filigree night": t => filigreeNightSeed(t),
  Egregore: t => itinerary.at(t).vector,
};
const times = [T0 + .1, T0 + 3.3, T0 + 1000.71, T0 + 7000.2, T0 + ROUND - 3.7, T0 + ROUND - .3, T0 + ROUND - .01];

for (const [name, f] of Object.entries(probes)) {
  test(`${name} repeats over the Round`, () => {
    for (const t of times) {
      const a = [f(t)].flat(), b = [f(t - ROUND)].flat();
      a.forEach((value, i) => assert.ok(Math.abs(value - b[i]) < 1e-6, `${name} at ${t}: ${value} vs ${b[i]}`));
    }
  });
}

test("the singular bloom stays closed at the Round's turn, either side of the wrap (people have to find it)", () => {
  assert.equal(newYearBloom(T0), 0);
  assert.equal(newYearBloom(T0 + ROUND - .2), 0);
  assert.ok(newYearBloom(T0 + 260) > .9, "the next Eclipse New Year opens it");
});

test("roundPeriodic leaves a function alone until its last days, then meets its start", () => {
  const f = t => t * 1e-4;
  assert.equal(roundPeriodic(f, T0 + 5000), f(T0 + 5000));
  assert.ok(Math.abs(roundPeriodic(f, T0 + ROUND - 1e-9) - f(T0)) < 1e-6);
});
