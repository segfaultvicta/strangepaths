import { test } from "node:test";
import assert from "node:assert/strict";

import {
  orreryState, sunClearance, layout, EXTENT, KNOT_Z, FOOT_Z, TRACK_Z, trackRadius, ORBIT_A, ECC,
  moonEnamel, giantEnamel, enamelAt, stormInlay, giantEnamelAt, moonEnamelAt, CAM_TOWARD, marks,
} from "../../js/oikoumene/orrery-model.js";
import { newYearTotality, calendarRound } from "../../js/oikoumene/sim/core.js";

test("the moon never touches the sun's crystal over three years, perihelion included", () => {
  let least = Infinity;
  for (let day = 0; day < 3 * 365; day += .25) least = Math.min(least, sunClearance(orreryState(newYearTotality + day)));
  assert.ok(least > 40, `closest approach ${least.toFixed(1)} units`);
});

test("the year is eccentric: the giant is nearest the sun about mid-year, farthest at the year's opening", () => {
  const distanceAt = day => Math.hypot(...orreryState(newYearTotality + day).giant);
  const aphelion = ORBIT_A * (1 + ECC), perihelion = ORBIT_A * (1 - ECC);
  assert.ok(distanceAt(0) > aphelion * .97, "the year opens far from the sun");
  assert.ok(distanceAt(189) < perihelion * 1.03, "near the sun about day 189");
  assert.ok(Math.abs(trackRadius(0) - perihelion) < 1e-9, "perihelion points right, at anomaly 0");
});

test("the orrery repeats at the Round's turn, and its marks light there", () => {
  const a = orreryState(newYearTotality + 10), b = orreryState(newYearTotality + 10 + calendarRound);
  for (const key of ["giant", "moonDir", "axis"]) a[key].forEach((v, i) => assert.ok(Math.abs(v - b[key][i]) < 1e-6, key));
  const lit = marks(orreryState(newYearTotality));
  assert.ok(lit.giant > .99 && lit.moon > .99);
});

test("the stem's knot hangs below the track and its foot below the knot", () => {
  assert.ok(KNOT_Z < TRACK_Z && FOOT_Z < KNOT_Z);
  assert.ok(EXTENT.maxX > EXTENT.minX && EXTENT.maxY > EXTENT.minY);
});

test("layout keeps the orrery in the top-left corner and the globe on the readout's axle, at common sizes", () => {
  for (const [width, height] of [[1024, 768], [1366, 768], [1920, 1080], [2560, 1440]]) {
    const deviceHeight = Math.min(height * .42, 480);
    const device = { left: 8, top: height - 8 - deviceHeight, width: deviceHeight * 1400 / 1060, height: deviceHeight };
    const readout = { left: device.width, top: height - 52, right: width * .6, width: width * .6 - device.width, height: 44 };
    const place = layout({ width, height }, device, readout);
    const right = place.origin[0] + EXTENT.maxX * place.k, bottom = place.origin[1] + EXTENT.maxY * place.k;
    assert.ok(place.origin[0] + EXTENT.minX * place.k >= 0 && place.origin[1] + EXTENT.minY * place.k >= 0, `${width}: on the page`);
    assert.ok(right <= width * .36 && bottom < device.top, `${width}×${height}: in the corner, above the astrolabe`);
    assert.ok(place.globe.x + place.globe.r < width && place.globe.y - place.globe.r > 0, `${width}: the globe is on the page`);
    assert.ok(Math.abs(place.globe.base - (readout.top + readout.height / 2)) < 1e-9, "the stand's foot is on the axle's line");
  }
});

test("enamels: a flat map gives one enamel everywhere, and the storm cluster is inlaid", () => {
  const width = 360, height = 180;
  const colors = new Uint8ClampedArray(width * height * 4).fill(120);
  const moon = moonEnamel({ width, height, colors });
  const ids = new Set();
  for (let lat = -1.4; lat <= 1.4; lat += .2) for (let lon = -3; lon <= 3; lon += .3) ids.add(enamelAt(moon, lon, lat));
  assert.equal(ids.size, 1);
  const giant = giantEnamel({ width, height, color: new Uint8Array(width * height * 3).fill(90) });
  assert.equal(giant.palette.length, 6);
  const s = orreryState(newYearTotality);
  for (const n of [CAM_TOWARD, [1, 0, 0], [0, 0, 1]]) {
    assert.ok(Number.isInteger(giantEnamelAt(giant, s, n)));
    assert.ok(Number.isInteger(moonEnamelAt(moon, s, n)));
  }
  let inlaid = 0;
  for (let lat = -1.4; lat <= 1.4; lat += .02) for (let lon = -3.1; lon <= 3.1; lon += .02) if (stormInlay(lon, lat) >= 0) inlaid++;
  assert.ok(inlaid > 0, "some of the giant is storm");
});
