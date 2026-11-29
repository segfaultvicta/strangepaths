import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { rad, alt, az } from "../../js/oikoumene/sim/maths.js";
import {
  locationFor, skyAt, newYearTotality, calendarRound, solarYear, eclipseYear,
} from "../../js/oikoumene/sim/core.js";
import { civilDayAt, formatDate } from "../../js/oikoumene/sim/calendar.js";
import { sites } from "../../js/oikoumene/sim/sites.js";

const fixture = JSON.parse(readFileSync(
  new URL("../../../docs/reference/oikoumene/reference/reference-state.json", import.meta.url),
  "utf8",
));

const angleTol = fixture.tolerance.anglesDeg;
const discTol = fixture.tolerance.discCoveredFraction;
const phaseTol = 1e-6;
const dayTol = 1e-9;

// Smallest signed difference between two azimuths in degrees, so 359.99999 vs 0.00001 is ~0.
const azimuthDiff = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

const observerFor = sample => (
  sample.siteKey === "reference"
    ? locationFor(0, 0, sample.observerHeightKm)
    : locationFor(sites[sample.siteKey].lat, sites[sample.siteKey].lon, sample.observerHeightKm)
);

test("calendar constants match fixture", () => {
  assert.ok(Math.abs(newYearTotality - fixture.calendar.newYearTotalitySimulationDay) <= 1e-12);
  assert.equal(calendarRound, fixture.calendar.daysPerRound);
  assert.equal(solarYear, fixture.calendar.daysPerSolarYear);
  assert.equal(eclipseYear, fixture.calendar.daysPerEclipseYear);
});

test("site table matches fixture", () => {
  for (const [key, expected] of Object.entries(fixture.sites)) {
    const actual = sites[key];
    assert.ok(actual, `missing site ${key}`);
    assert.equal(actual.name, expected.name);
    assert.equal(actual.lat, expected.lat);
    assert.equal(actual.lon, expected.lon);
    assert.equal(actual.azimuth, expected.azimuth);
    assert.equal(actual.elevation, expected.elevation);
  }
});

for (const sample of fixture.samples) {
  test(sample.label, () => {
    const where = observerFor(sample);
    const r = skyAt(sample.simulationDay, where);

    // AC4.1: sun azimuth and altitude
    assert.ok(azimuthDiff(az(r.sun) / rad, sample.sun.azimuthDeg) <= 1e-4, "sun azimuth");
    assert.ok(Math.abs(alt(r.sun) / rad - sample.sun.altitudeDeg) <= 1e-4, "sun altitude");

    // AC4.2: Drakon azimuth, altitudes, angular radius, illuminated fraction
    const d = sample.drakon;
    assert.ok(azimuthDiff(az(r.giant) / rad, d.azimuthDeg) <= angleTol, "drakon azimuth");
    assert.ok(Math.abs(alt(r.giant) / rad - d.centerAltitudeDeg) <= angleTol, "drakon centre altitude");
    assert.ok(Math.abs((alt(r.giant) + r.radius) / rad - d.upperLimbAltitudeDeg) <= angleTol, "drakon upper limb");
    assert.ok(Math.abs(r.radius / rad - d.angularRadiusDeg) <= angleTol, "drakon angular radius");
    assert.ok(Math.abs(r.phase - d.illuminatedFraction) <= phaseTol, "illuminated fraction");

    // AC4.3: solar disc covered fraction
    assert.ok(Math.abs(r.coverage - sample.solarDiscCoveredFraction) <= discTol, "disc coverage");

    // AC4.4: civil day, date and clock strings
    const civil = civilDayAt(sample.simulationDay);
    assert.ok(Math.abs(civil - sample.civilDay) <= dayTol, "civil day");
    const formatted = formatDate(civil);
    assert.equal(formatted.date, sample.date);
    assert.equal(formatted.clock, sample.clock);
  });
}
