import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import {
  bakeSky, mulberry32, toCelestial, angleBetween, poleDistance, towardPole,
  applyMatrix, inTriangle, inEmptySpace, uniformInCap, rotationAbout,
} from "../../scripts/lib/sky-bake.mjs";
import { decodeBackground, starLocal } from "../../js/oikoumene/sky.js";
import { moonFrame, locationFor, newYearTotality, cycle } from "../../js/oikoumene/sim/core.js";
import { alt, dot, cross, unit, rad, tau } from "../../js/oikoumene/sim/maths.js";

const repo = new URL("../../../", import.meta.url);
const repoPath = (p) => fileURLToPath(new URL(p, repo));

const catalogue = JSON.parse(readFileSync(repoPath("priv/static/images/observatory/sky-catalogue.json"), "utf8"));
const committedSkyText = readFileSync(repoPath("priv/static/images/oikoumene/oikoumene-sky.json"), "utf8");
const committedSky = JSON.parse(committedSkyText);
const committedBin = readFileSync(repoPath("priv/static/images/oikoumene/background-stars.bin"));
const referenceState = JSON.parse(readFileSync(
  repoPath("docs/reference/oikoumene/reference/reference-state.json"), "utf8",
));

const seed = committedSky.seed;
const { sky, background } = bakeSky(catalogue, { seed });
const bakedById = new Map(sky.stars.map((s) => [s.id, s]));
const bakedConstellation = (id) => sky.constellations.find((c) => c.id === id);

const degToRad = deg => deg * rad;
const CAP = degToRad(45);
const MARGIN = degToRad(1.5);
const starsById = new Map(catalogue.stars.map((s) => [s.id, s]));
const catDir = (id) => toCelestial(starsById.get(id).direction);
const bStars = catalogue.stars.filter((s) => s.id.startsWith("b"));
const density = bStars.length / tau;
const emptySpace = {
  direction: toCelestial(catalogue.emptySpace.direction),
  boundary: catalogue.emptySpace.boundary.map(toCelestial),
};
const T = ["f00", "f01", "f02"].map(catDir);
// Independent of the bake: the jaguar rotates f00 about the axis perpendicular to its
// meridian (cross with the pole) by the remaining pole distance, so the tip lands 8 deg out
// along the meridian. Built from the generic rotation primitive, not the bake's jaguarMatrix.
const J = rotationAbout(cross(T[0], [0, 0, 1]), poleDistance(T[0]) - 8 * rad);
const Tprime = T.map((v) => applyMatrix(J, v));

const decoded = decodeBackground(
  background.buffer.slice(background.byteOffset, background.byteOffset + background.byteLength),
  sky.background.palette,
);
const decodedPos = (i) => [decoded.positions[3 * i], decoded.positions[3 * i + 1], decoded.positions[3 * i + 2]];
const decodedRecords = Array.from({ length: decoded.count }, (_, i) => decodedPos(i));

const near = (a, b, tol, what) => {
  for (let i = 0; i < 3; i++) assert.ok(Math.abs(a[i] - b[i]) <= tol, `${what}: component ${i} ${a[i]} vs ${b[i]}`);
};

const collectSimulationDays = (node, out = []) => {
  if (Array.isArray(node)) node.forEach((n) => collectSimulationDays(n, out));
  else if (node && typeof node === "object") {
    for (const [key, value] of Object.entries(node)) {
      if (key === "simulationDay" && typeof value === "number") out.push(value);
      else collectSimulationDays(value, out);
    }
  }
  return out;
};

const scatteredIds = Array.from({ length: 12 }, (_, i) => `constellation-${String(i).padStart(2, "0")}`);

test("AC2.1: Auxanyr stays at Telesterion's zenith at every sampled time", () => {
  const where = locationFor(90, 0, 0);
  const auxDir = bakedById.get("auxanyr").direction;
  const times = [];
  for (let i = 0; i < 200; i++) times.push(newYearTotality + ((cycle - newYearTotality) * i) / 199);
  times.push(...collectSimulationDays(referenceState));
  assert.ok(times.length > 200);
  for (const t of times) {
    const altitude = alt(starLocal(auxDir, moonFrame(t), where));
    assert.ok(altitude >= degToRad(89.99), `altitude ${altitude / rad} deg at t=${t}`);
  }
});

test("AC2.2: fixed stars, figures 12-13, Empty Space and cap background match the catalogue", () => {
  const tol = 1e-6;
  near(bakedById.get("auxanyr").direction, [0, 0, 1], tol, "auxanyr");
  for (const id of ["constellation-12", "constellation-13"]) {
    for (const starId of bakedConstellation(id).starIds) {
      near(bakedById.get(starId).direction, catDir(starId), tol, starId);
    }
  }
  near(sky.emptySpace.direction, emptySpace.direction, tol, "empty space direction");
  sky.emptySpace.boundary.forEach((p, i) => near(p, emptySpace.boundary[i], tol, `boundary ${i}`));

  const candidates = bStars
    .map((s) => ({ id: s.id, direction: toCelestial(s.direction) }))
    .filter((s) => poleDistance(s.direction) <= CAP
      && !inTriangle(s.direction, T[0], T[1], T[2], MARGIN)
      && !inTriangle(s.direction, Tprime[0], Tprime[1], Tprime[2], MARGIN));
  const removedByEmptySpace = [];
  const kept = candidates.filter((s) => {
    if (inEmptySpace(s.direction, emptySpace)) { removedByEmptySpace.push(s.id); return false; }
    return true;
  });
  assert.deepEqual(removedByEmptySpace, ["b04589"]);
  assert.ok(kept.length <= decoded.count);
  kept.forEach((s, i) => near(decodedPos(i), s.direction, tol, `kept cap star ${s.id} at record ${i}`));
});

test("AC2.3: all scattered figures stay clear of the Tetrad, lie above Telesterion's horizon, and are pairwise apart", () => {
  // Telesterion sits under the pole, so its horizon is the circle 90° from Auxanyr.
  const horizon = degToRad(sky.params.horizonDeg) - degToRad(sky.params.figureMarginDeg);
  const clearance = degToRad(sky.params.tetradClearanceDeg);
  // Keep-out objects, read back from the baked sky rather than from the bake's own code.
  const tetradStars = sky.constellations.filter((c) => c.tetrad).flatMap((c) => c.starIds.map((id) => bakedById.get(id).direction));
  const jaguarStars = sky.stars.filter((s) => s.kind === "asterism").map((s) => s.direction);
  const Tbaked = ["f00", "f01", "f02"].map((id) => bakedById.get(id).direction);
  const keepOut = [[0, 0, 1], ...tetradStars, ...jaguarStars, ...sky.emptySpace.boundary];
  for (const id of scatteredIds) {
    const figure = bakedConstellation(id);
    for (const starId of figure.starIds) {
      const p = bakedById.get(starId).direction;
      const distance = poleDistance(p);
      assert.ok(distance <= horizon + 1e-12, `${starId} ${distance / rad} deg from the pole, below Telesterion's horizon`);
      const nearest = Math.min(...keepOut.map((k) => angleBetween(p, k)));
      assert.ok(nearest >= clearance - 1e-12, `${starId} only ${nearest / rad} deg from a Tetrad, jaguar or Empty Space point`);
      assert.ok(!inTriangle(p, Tbaked[0], Tbaked[1], Tbaked[2], clearance), `${starId} inside the jaguar's triangle`);
      assert.ok(!inEmptySpace(p, sky.emptySpace), `${starId} inside the Empty Space`);
    }
  }
  const minSeparation = degToRad(sky.params.minSeparationDeg);
  for (let i = 0; i < scatteredIds.length; i++) {
    for (let j = i + 1; j < scatteredIds.length; j++) {
      const separation = angleBetween(bakedConstellation(scatteredIds[i]).centre, bakedConstellation(scatteredIds[j]).centre);
      assert.ok(separation >= minSeparation - 1e-12, `${scatteredIds[i]} / ${scatteredIds[j]} ${separation / rad} deg`);
    }
  }
});

test("some scattered figures sit well inside the northern sky, not all near the horizon", () => {
  const centres = scatteredIds.map((id) => poleDistance(bakedConstellation(id).centre) / rad);
  assert.ok(centres.filter((d) => d < 55).length >= 3, `centres: ${centres.map((d) => d.toFixed(1)).join(", ")}`);
});

test("scattered figures keep the catalogue's order around the pole", () => {
  // The catalogue lists constellation-00…11 in increasing azimuth around Auxanyr; the bake keeps that ring order.
  const azimuth = v => Math.atan2(v[1], v[0]);
  const ringTurns = centres => {
    let total = 0;
    for (let i = 0; i < centres.length; i++) {
      const step = (azimuth(centres[(i + 1) % centres.length]) - azimuth(centres[i]) + 2 * Math.PI) % (2 * Math.PI);
      assert.ok(step > 0, `centres ${i} and ${(i + 1) % centres.length} share an azimuth`);
      total += step;
    }
    return total / (2 * Math.PI);
  };
  const catalogueCentres = scatteredIds.map((id) => unit(toCelestial(catalogue.constellations.find((c) => c.id === id).direction)));
  assert.ok(Math.abs(ringTurns(catalogueCentres) - 1) < 1e-9, "the catalogue's ids run once around the pole");
  const bakedCentres = scatteredIds.map((id) => bakedConstellation(id).centre);
  assert.ok(Math.abs(ringTurns(bakedCentres) - 1) < 1e-9, "baked centres run once around the pole in catalogue order");
});

test("AC2.4: figure shapes keep their pairwise angular distances", () => {
  for (const id of scatteredIds) {
    const ids = bakedConstellation(id).starIds;
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const before = angleBetween(catDir(ids[i]), catDir(ids[j]));
        const after = angleBetween(bakedById.get(ids[i]).direction, bakedById.get(ids[j]).direction);
        assert.ok(Math.abs(before - after) <= 1e-6, `${id} ${ids[i]}-${ids[j]}`);
      }
    }
  }
});

test("AC2.5: each figure keeps its signed angle to the pole", () => {
  const tangentAngle = (centre, point) => {
    const pole = towardPole(centre);
    const projected = dot(point, centre);
    const raw = [0, 1, 2].map((k) => point[k] - projected * centre[k]);
    const length = Math.hypot(...raw);
    if (length < 1e-9) return null;
    const tangent = raw.map((value) => value / length);
    return Math.atan2(dot(cross(pole, tangent), centre), dot(pole, tangent));
  };
  for (const id of scatteredIds) {
    const figure = bakedConstellation(id);
    const oldCentre = toCelestial(catalogue.constellations.find((c) => c.id === id).direction);
    const newCentre = figure.centre;
    for (const starId of figure.starIds) {
      const before = tangentAngle(oldCentre, catDir(starId));
      const after = tangentAngle(newCentre, bakedById.get(starId).direction);
      if (before === null || after === null) continue;
      let diff = Math.abs(before - after) % tau;
      diff = Math.min(diff, tau - diff);
      assert.ok(diff <= degToRad(0.5), `${id} ${starId} turned by ${diff / rad} deg`);
    }
  }
});

test("AC2.6: same seed gives identical outputs; another seed moves figures", () => {
  assert.equal(committedSky.seed, 1);
  const again = bakeSky(catalogue, { seed });
  assert.equal(JSON.stringify(again.sky), JSON.stringify(sky));
  assert.ok(again.background.equals(background));
  assert.equal(committedSkyText, JSON.stringify(sky) + "\n");
  assert.ok(committedBin.equals(background));

  const other = bakeSky(catalogue, { seed: seed + 1 });
  const moved = scatteredIds.some((id) =>
    angleBetween(bakedConstellation(id).centre, other.sky.constellations.find((c) => c.id === id).centre) > degToRad(1));
  assert.ok(moved);
});

test("AC2.7: background density outside the cap, and nothing inside the Empty Space", () => {
  const outside = decodedRecords.filter((p) => poleDistance(p) > CAP).length;
  const expected = density * tau * (1 + Math.cos(CAP));
  assert.ok(Math.abs(outside - expected) <= 0.05 * expected, `outside ${outside} vs expected ${expected}`);
  for (const p of decodedRecords) {
    assert.ok(!inEmptySpace(p, emptySpace), `background star inside Empty Space at ${p}`);
  }
});

test("decodeBackground rejects a byte length that is not a whole number of 16-byte records", () => {
  assert.throws(
    () => decodeBackground(new ArrayBuffer(17), sky.background.palette),
    /byte length 17 is not a multiple of 16/,
  );
});

test("decodeBackground rejects a palette index with no palette entry", () => {
  const palette = sky.background.palette;
  const bytes = new Uint8Array(16);
  bytes[13] = palette.length << 5; // first index past the end of the palette
  assert.throws(
    () => decodeBackground(bytes.buffer, palette),
    new RegExp(`record 0 uses palette index ${palette.length}, but the palette has ${palette.length} entries`),
  );
});

test("AC2.8: jaguar moves rigidly; its vacated triangle holds background at density", () => {
  const f00 = bakedById.get("f00").direction;
  assert.ok(Math.abs(poleDistance(f00) - degToRad(8)) <= degToRad(0.01), `tip at ${poleDistance(f00) / rad} deg`);
  // Toward the pole, not away from it.
  assert.ok(poleDistance(f00) < poleDistance(catDir("f00")), "tip did not move toward the pole");
  // Direction, not just distance: the tip stays on its original meridian (same azimuth in the
  // celestial frame), so a turn about the pole axis would fail here even at the same 8 deg.
  const azimuth = (v) => Math.atan2(v[1], v[0]);
  const azimuthGap = Math.atan2(
    Math.sin(azimuth(f00) - azimuth(catDir("f00"))),
    Math.cos(azimuth(f00) - azimuth(catDir("f00"))),
  );
  assert.ok(Math.abs(azimuthGap) <= 1e-9, `tip azimuth changed by ${azimuthGap / rad} deg`);

  for (const id of ["f00", "f01", "f02", "f03", "f04", "f05", "f06", "f07", "f08"]) {
    near(bakedById.get(id).direction, applyMatrix(J, catDir(id)), 1e-6, `${id} moved by J`);
  }

  const Tb = ["f00", "f01", "f02"].map((id) => bakedById.get(id).direction);
  const expectedField = bStars
    .map((s) => toCelestial(s.direction))
    .filter((v) => inTriangle(v, T[0], T[1], T[2], MARGIN))
    .map((v) => applyMatrix(J, v));
  const inMoved = decodedRecords.filter((p) => inTriangle(p, Tb[0], Tb[1], Tb[2], MARGIN));
  assert.equal(inMoved.length, expectedField.length);
  inMoved.forEach((p, i) => near(p, expectedField[i], 1e-6, `field star ${i}`));

  const centre = unit([0, 1, 2].map((k) => T[0][k] + T[1][k] + T[2][k]));
  const radius = Math.max(...T.map((v) => angleBetween(centre, v))) + MARGIN;
  const inVacated = (p) => inTriangle(p, T[0], T[1], T[2], MARGIN)
    && !inTriangle(p, Tb[0], Tb[1], Tb[2], MARGIN)
    && poleDistance(p) <= CAP
    && !inEmptySpace(p, emptySpace);
  const rng = mulberry32(12345);
  const samples = 200000;
  let hits = 0;
  for (let i = 0; i < samples; i++) if (inVacated(uniformInCap(rng, centre, radius))) hits++;
  const area = (hits / samples) * tau * (1 - Math.cos(radius));
  const count = decodedRecords.filter(inVacated).length;
  assert.ok(Math.abs(count / area - density) <= 0.15 * density, `density ${count / area} vs ${density}`);
});

// ---- Southern asterisms: unnamed constellation-like groups south of the celestial equator ----

const southernStars = sky.stars.filter((s) => s.kind === "southern");
const southernGroups = [...new Set(southernStars.map((s) => s.group))].map((group) => ({
  group,
  stars: southernStars.filter((s) => s.group === group),
}));

test("southern asterisms: the configured number of groups, each of 4–10 stars, all south of the equator", () => {
  assert.equal(southernGroups.length, sky.params.southernAsterisms);
  const southOf = Math.PI / 2 + degToRad(sky.params.figureMarginDeg);
  for (const { group, stars } of southernGroups) {
    assert.ok(stars.length >= 4 && stars.length <= 10, `${group} has ${stars.length} stars`);
    for (const s of stars) {
      assert.ok(poleDistance(s.direction) >= southOf - 1e-12, `${s.id} is ${poleDistance(s.direction) / rad} deg from the pole`);
      assert.equal(s.constellation, null);
    }
  }
});

test("southern asterisms have no lines and no name: no constellation lists their stars", () => {
  const listed = new Set(sky.constellations.flatMap((c) => c.starIds));
  for (const s of southernStars) assert.ok(!listed.has(s.id), `${s.id} belongs to a constellation`);
  assert.equal(sky.constellations.length, 14);
});

test("each southern asterism is compact and its stars are spaced apart", () => {
  const maxRadius = degToRad(sky.params.asterismMaxRadiusDeg);
  const spacing = degToRad(sky.params.asterismMinStarSpacingDeg);
  for (const { group, stars } of southernGroups) {
    const centre = unit([0, 1, 2].map((k) => stars.reduce((sum, s) => sum + s.direction[k], 0)));
    for (const s of stars) assert.ok(angleBetween(centre, s.direction) <= maxRadius + degToRad(1), `${s.id} strays from ${group}`);
    for (let i = 0; i < stars.length; i++) {
      for (let j = i + 1; j < stars.length; j++) {
        const gap = angleBetween(stars[i].direction, stars[j].direction);
        assert.ok(gap >= spacing - 1e-9, `${stars[i].id} / ${stars[j].id} only ${gap / rad} deg apart`);
      }
    }
  }
});

test("southern asterism groups are pairwise apart", () => {
  const minSeparation = degToRad(sky.params.minSeparationDeg);
  const centres = southernGroups.map(({ stars }) => unit([0, 1, 2].map((k) => stars.reduce((sum, s) => sum + s.direction[k], 0))));
  for (let i = 0; i < centres.length; i++) {
    for (let j = i + 1; j < centres.length; j++) {
      // Shapes are centred on their mean in the flat plane; on the sphere the mean drifts by well under a degree.
      assert.ok(angleBetween(centres[i], centres[j]) >= minSeparation - degToRad(1), `${southernGroups[i].group} / ${southernGroups[j].group}`);
    }
  }
});

test("southern asterism stars look like constellation stars, with a bright star in every group", () => {
  const figureStars = catalogue.constellations.flatMap((c) => c.starIds.map((id) => starsById.get(id)));
  const radii = figureStars.map((s) => s.radius).sort((a, b) => a - b);
  const sprites = new Set(figureStars.map((s) => s.sprite));
  const colours = new Set(figureStars.map((s) => s.colour.join(",")));
  const quartile = radii[radii.length - Math.ceil(radii.length / 3)]; // smallest radius in the brightest third
  for (const s of southernStars) {
    assert.ok(s.radius >= radii[0] && s.radius <= radii[radii.length - 1], `${s.id} radius ${s.radius}`);
    assert.ok(sprites.has(s.sprite), `${s.id} sprite ${s.sprite}`);
    assert.ok(colours.has(s.colour.join(",")), `${s.id} colour`);
  }
  for (const { group, stars } of southernGroups) {
    assert.ok(stars.some((s) => s.radius >= quartile), `${group} has no bright anchor`);
  }
});

test("most southern asterisms are two-dimensional shapes, not lines", () => {
  // Project each group onto its tangent plane and compare its spread along its narrowest and widest axes.
  const spreadRatio = (stars) => {
    const centre = unit([0, 1, 2].map((k) => stars.reduce((sum, s) => sum + s.direction[k], 0)));
    const helper = Math.abs(centre[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    const t = unit(cross(helper, centre)), n = cross(centre, t);
    const flat = stars.map((s) => [dot(s.direction, t) / dot(s.direction, centre), dot(s.direction, n) / dot(s.direction, centre)]);
    const mean = [0, 1].map((k) => flat.reduce((sum, p) => sum + p[k], 0) / flat.length);
    let xx = 0, xy = 0, yy = 0;
    for (const [x, y] of flat) { xx += (x - mean[0]) ** 2; xy += (x - mean[0]) * (y - mean[1]); yy += (y - mean[1]) ** 2; }
    const half = (xx + yy) / 2, gap = Math.sqrt(((xx - yy) / 2) ** 2 + xy * xy);
    return Math.sqrt((half - gap) / (half + gap));
  };
  const ratios = southernGroups.map(({ stars }) => spreadRatio(stars));
  const broad = ratios.filter((r) => r > 0.35).length;
  assert.ok(broad >= Math.ceil(southernGroups.length / 2), `narrow/wide spread ratios: ${ratios.map((r) => r.toFixed(2)).join(", ")}`);
});

test("adding the southern asterisms leaves the background star field unchanged", () => {
  // They draw their random numbers after the background; a bake without them gives the same background bytes.
  const { background: withoutThem } = bakeSky(catalogue, { seed, southernAsterisms: 0 });
  assert.ok(Buffer.compare(withoutThem, background) === 0);
});
