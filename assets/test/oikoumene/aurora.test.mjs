import { test } from "node:test";
import assert from "node:assert/strict";

import { dot, cross, unit, tau, wrap } from "../../js/oikoumene/sim/maths.js";
import { moonFrame, newYearTotality, giantRadius, moonRadius, earthHoursPerDay, calendarRound } from "../../js/oikoumene/sim/core.js";
import { civilDayAt, formatDate } from "../../js/oikoumene/sim/calendar.js";
import { cloudRotation } from "../../js/oikoumene/sim/weather.js";
import {
  fluxTube, dipoleAxis, surge, shimmer, auroraIntensity, TUBE_POINTS, DIPOLE_TILT, DIPOLE_PHASE,
} from "../../js/oikoumene/sim/aurora.js";

const sampleTimes = Array.from({ length: 50 }, (_, i) => newYearTotality + 30 * i / 49);

const norm = v => Math.hypot(...v);

test("AC3.1: both arcs start within the moon and end on the giant's surface", () => {
  for (const time of sampleTimes) {
    const frame = moonFrame(time);
    const tube = fluxTube(frame, time);
    for (const arc of [tube.north, tube.south]) {
      assert.equal(arc.length, TUBE_POINTS);
      const start = arc[0].map((v, i) => v - tube.moon[i]);
      assert.ok(norm(start) <= moonRadius, `start ${norm(start)} km from moon centre`);
      const end = arc[TUBE_POINTS - 1];
      assert.ok(Math.abs(norm(end) - giantRadius) <= 1e-6 * giantRadius,
        `end radius ${norm(end)} vs ${giantRadius}`);
    }
  }
});

test("AC3.2: footpoints lie in the northern and southern magnetic hemispheres", () => {
  for (const time of sampleTimes) {
    const tube = fluxTube(moonFrame(time), time);
    assert.ok(dot(tube.footpoints.north, tube.axis) > 0);
    assert.ok(dot(tube.footpoints.south, tube.axis) < 0);
  }
});

test("AC3.3: surge depends only on simulation day; shimmer only on wall clock", () => {
  for (let i = 0; i < 1000; i++) {
    const day = newYearTotality + i * 1.37 + (i % 3) * .25;
    assert.equal(surge(day), surge(day));
    const a = auroraIntensity(day, 1000), b = auroraIntensity(day, 5000);
    assert.equal(auroraIntensity(day, 1000), a);
    assert.ok(Math.abs(a / b - shimmer(1000) / shimmer(5000)) < 1e-12);
  }
});

test("AC3.4: surges above 3x occur over 10 years but in under 5% of sampled time", () => {
  const step = 10 / 1440, samples = 3650 * 144;
  let above = 0;
  for (let i = 0; i < samples; i++) {
    if (surge(newYearTotality + i * step) > 3) above++;
  }
  const fraction = above / samples;
  assert.ok(fraction > 0, "no surge above 3x in 10 years");
  assert.ok(fraction < .05, `surge above 3x for ${(fraction * 100).toFixed(2)}% of time`);
});

test("AC3.5: prints the five strongest surge dates", t => {
  const step = 10 / 1440, samples = 3650 * 144;
  const values = new Float64Array(samples);
  for (let i = 0; i < samples; i++) values[i] = surge(newYearTotality + i * step);

  const peaks = [];
  for (let i = 1; i < samples - 1; i++) {
    if (values[i] > 1 && values[i] > values[i - 1] && values[i] >= values[i + 1]) {
      peaks.push({ index: i, value: values[i] });
    }
  }
  peaks.sort((a, b) => b.value - a.value);

  const chosen = [];
  for (const peak of peaks) {
    if (chosen.length === 5) break;
    const time = newYearTotality + peak.index * step;
    if (chosen.every(other => Math.abs(other.time - time) >= 1)) {
      chosen.push({ time, value: peak.value });
    }
  }

  const diagnostics = chosen.map(({ time, value }) => {
    const label = formatDate(civilDayAt(time));
    return label.date + " " + label.clock + "  ×" + value.toFixed(1);
  });
  for (const line of diagnostics) t.diagnostic(line);

  assert.equal(diagnostics.length, 5);
  for (const line of diagnostics) assert.ok(line.length > 0);
});

// Chord direction from the first to the second point of an arc, the arc's direction of travel at the moon.
const chordAt = arc => unit(arc[1].map((value, i) => value - arc[0][i]));

test("the flux tube leaves the moon along the field line: the entry tangent points into each arc", () => {
  for (const time of sampleTimes) {
    const tube = fluxTube(moonFrame(time), time);
    assert.ok(dot(tube.entry.north, chordAt(tube.north)) > .99, "north entry follows the north arc");
    assert.ok(dot(tube.entry.south, chordAt(tube.south)) > .99, "south entry follows the south arc");
    tube.entry.north.forEach((value, i) => {
      assert.ok(Math.abs(tube.entry.south[i] + value) < 1e-15, "south entry is the negated north entry");
    });
  }
});

test("the dipole axis is tilted from the spin axis by DIPOLE_TILT at every sampled time", () => {
  for (const time of sampleTimes) {
    const axis = dipoleAxis(moonFrame(time), time);
    assert.ok(Math.abs(Math.acos(axis[2]) - DIPOLE_TILT) < 1e-12, `tilt ${Math.acos(axis[2])} vs ${DIPOLE_TILT}`);
  }
});

test("the dipole azimuth relative to the moon turns with cloudRotation: DIPOLE_PHASE - cloudRotation(t)", () => {
  // Days for a quarter turn of the giant: 14 hours, adjusted to a whole number of turns in the Round (sim/weather.js).
  const quarter = calendarRound / Math.round(calendarRound * earthHoursPerDay / 14) / 4;
  const wrapSigned = delta => wrap(delta + Math.PI, tau) - Math.PI;
  const azimuthAt = time => {
    const frame = moonFrame(time);
    const prime = unit(frame.moon), east = cross([0, 0, 1], prime);
    const axis = dipoleAxis(frame, time);
    return Math.atan2(dot(axis, east), dot(axis, prime));
  };
  for (const time of sampleTimes) {
    const expected = DIPOLE_PHASE - cloudRotation(time);
    assert.ok(Math.abs(wrapSigned(azimuthAt(time) - expected)) < 1e-9,
      `azimuth ${azimuthAt(time)} vs ${expected} at ${time}`);
    const later = time + quarter;
    const change = wrapSigned(cloudRotation(later) - cloudRotation(time));
    assert.ok(Math.abs(change - Math.PI / 2) < 1e-9, "a quarter day-period is a quarter turn");
    const azimuthChange = wrapSigned(azimuthAt(later) - azimuthAt(time));
    assert.ok(Math.abs(azimuthChange + Math.PI / 2) < 1e-9,
      `azimuth changed by ${azimuthChange}, expected ${-Math.PI / 2}`);
  }
});

test("tubeColour() runs teal at the moon, violet midway, rose at the giant; tubePulse() is bounded and busier in a surge", async () => {
  const { tubeColour, tubePulse, TUBE_TEAL, TUBE_ROSE } = await import("../../js/oikoumene/sim/aurora.js");
  assert.deepEqual(tubeColour(0), TUBE_TEAL);
  assert.deepEqual(tubeColour(1), TUBE_ROSE);
  const mid = tubeColour(.5);
  assert.ok(mid[2] > mid[0] && mid[2] > mid[1], "violet midway: blue leads");
  let quiet = 0, surging = 0;
  for (let s = 0; s < 200; s += .5) {
    for (let a = 0; a <= 1; a += .05) {
      const q = tubePulse(a, s, 0), v = tubePulse(a, s, 1);
      assert.ok(q >= 0 && q <= 5 && v >= 0 && v <= 5);
      quiet += q; surging += v;
    }
  }
  assert.ok(surging > 1.5 * quiet, "more pulses in a surge");
});

test("footFlash is 0 between landings and flares as a pulse reaches the giant's end of the tube", async () => {
  const { footFlash, tubePulses } = await import("../../js/oikoumene/gl/aurora.js");
  const values = Array.from({ length: 4000 }, (_, i) => footFlash(tubePulses(i * .05, 0)));
  for (const value of values) assert.ok(value >= 0 && value <= 1.5 && Number.isFinite(value));
  assert.ok(Math.max(...values) > .9, "a pulse lands within 200 s");
  assert.ok(values.filter(value => value < .01).length > values.length / 2, "most of the time nothing is landing");
});

test("the splash and the ribbon read one set of pulses: footFlash peaks exactly when a pulse's position is 1", async () => {
  const { footFlash, tubePulses, PULSES } = await import("../../js/oikoumene/gl/aurora.js");
  let best = { flash: 0, position: 0 };
  for (let i = 0; i < 20000; i++) {
    const pulses = tubePulses(i * .01, 0);
    const flash = footFlash(pulses);
    if (flash > best.flash) {
      let position = 0;
      for (let j = 0; j < PULSES; j++) if (pulses[3 * j] > 0) position = Math.max(position, pulses[3 * j + 1]);
      best = { flash, position };
    }
  }
  assert.ok(best.flash > .95);
  assert.ok(best.position > .98, `the strongest splash is when a pulse is at the giant (position ${best.position})`);
});
