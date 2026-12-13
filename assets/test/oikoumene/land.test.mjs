// Synydron's land and the Anyder: the baked land is fresh, and the river lies in it and only ever runs down.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readPNG } from "../../scripts/lib/png.mjs";
import { landFingerprint } from "../../scripts/lib/land-bake.mjs";
import { decodeLand, landHeight } from "../../js/oikoumene/sim/land.js";
import { anyderCourse } from "../../js/oikoumene/sim/anyder.js";
import { makeTerrainSampler, islandShore, ISLAND_SEA_KM } from "../../js/oikoumene/sim/terrain.js";
import { surfaceTerrainStyles } from "../../js/oikoumene/sim/sites.js";
import { sectorsInView, sectorIndices, ringDistance, RINGS, SECTORS } from "../../js/oikoumene/gl/land.js";
import { HOUSE_MESH, roadRibbons, lampNight } from "../../js/oikoumene/gl/places.js";
import { createRiverLight, LIGHT_REACH, LIGHT_POINTS } from "../../js/oikoumene/gl/river-light.js";
import { riverRibbon, riverMouths, mouthFlows } from "../../js/oikoumene/gl/anyder.js";

const baked = name => new URL(`../../../priv/static/images/oikoumene/${name}`, import.meta.url);
const png = readPNG(readFileSync(baked("synydron-land.png")));
const land = decodeLand(png.data, png.channels);
const { island, river, city } = surfaceTerrainStyles.near;

test("the baked land is fresh (else: npm run bake:oikoumene --prefix assets -- --only land)", () => {
  assert.equal(JSON.parse(readFileSync(baked("synydron-land.json"), "utf8")).source, landFingerprint());
});

test("the river only ever runs down, every arm of it", () => {
  for (const { kind, level } of anyderCourse().reaches) {
    if (kind === "lake") continue;
    level.forEach((z, i) => { if (i) assert.ok(z <= level[i - 1] + 1e-9, `${kind} rises at ${i}`); });
  }
});

test("the river lies on the ground: no hill stands over it, and it isn't left up in the air", () => {
  for (const { kind, points, level } of anyderCourse().reaches) points.forEach(([x, y], i) => {
    if (islandShore(island, Math.atan2(x, y)) - Math.hypot(x, y) < .5) return;
    const ground = landHeight(land, x, y);
    assert.ok(ground < level[i] + .012, `${kind} ${i}: ground ${ground.toFixed(3)} over water ${level[i].toFixed(3)}`);
    assert.ok(ground > level[i] - .08, `${kind} ${i}: ground ${ground.toFixed(3)} far under water ${level[i].toFixed(3)}`);
  });
});

test("through the city the river keeps the sigil's own lines", () => {
  const { main, enter, leave } = anyderCourse(), [first, last] = river.scratch;
  for (const p of river.points.slice(first, last + 1)) {
    assert.ok(Math.min(...main.points.slice(enter - 1, leave + 2).map(q => Math.hypot(q[0] - p[0], q[1] - p[1]))) < .02);
  }
});

test("the vista's copy of the land lies under the surface, never above it, and the city is level", () => {
  const sample = makeTerrainSampler("near", { width: 8, height: 4, land });
  for (let i = 0; i < 4000; i++) {
    const bearing = i * 2.4, range = 22 * Math.sqrt((i + .5) / 4000), x = range * Math.sin(bearing), y = range * Math.cos(bearing);
    const { height, water } = sample(x, y);
    if (!water) assert.ok(height <= Math.max(landHeight(land, x, y), ISLAND_SEA_KM) + 1e-6);
  }
  const b = city.bearing * Math.PI / 180;
  for (const [dx, dy] of [[0, 0], [2, 2], [-3, 1]]) assert.ok(Math.abs(landHeight(land, city.range * Math.sin(b) + dx, city.range * Math.cos(b) + dy) - island.level) < .012);
});

test("the mesh ends at the waterline, its indices stay inside a sector, and only sectors in view are drawn", () => {
  assert.ok(Math.abs(ringDistance(RINGS, 21.3) - 21.3) < 1e-9);
  assert.ok(Math.max(...sectorIndices().filter((_, i) => i % 97 === 0)) < 33 * (RINGS + 1));
  const south = { forward: [0, -1, 0], right: [-1, 0, 0], up: [0, 0, 1], plane: .3, panini: 0 };
  const seen = sectorsInView(south, 1.6, 7.9);
  assert.ok(seen.includes(SECTORS / 2) && !seen.includes(0) && seen.length < SECTORS / 2);
});

test("the ribbon has a vertex pair per step, and the river's mouths lie on the waterline", () => {
  const { vertices, indices } = riverRibbon();
  assert.equal(vertices.length / 13, 2 * anyderCourse().reaches.reduce((n, r) => n + r.points.length, 0));
  assert.ok(indices.every(i => i < vertices.length / 13) && vertices.every(Number.isFinite));
  for (const [x, y] of riverMouths()) assert.ok(Math.abs(Math.hypot(x, y) - islandShore(island, Math.atan2(x, y))) < .05);
});

test("the river is dark until the heart is fed, then its light travels down to the sea, and runs out after", () => {
  const river = createRiverLight(), at = km => Math.round(km / LIGHT_REACH * LIGHT_POINTS);
  let light, seconds = 1000, charge = 0, arrived = 40, fed = false;
  const run = (duration, rate) => {
    for (const end = seconds + duration; seconds < end; seconds += 1 / 30) {
      const before = Math.floor(arrived); arrived += rate / 30; charge = charge * Math.exp(-.028 / 30) + Math.floor(arrived) - before;
      light = Float32Array.from(river.step(seconds, { charge, arrived: Math.floor(arrived), fed }));
    }
  };
  run(60, 0);
  assert.ok(light.every(v => v === 0), "dark, whatever the hour, until a spark arrives");
  fed = true;
  run(14, .5);
  assert.ok(light[at(1)] > .1 && light[at(8)] === 0, "lit near the heart, not yet in the valley");
  run(200, .5);
  assert.ok(light[at(19)] > .4, "lit to the sea");
  run(900, 0);
  assert.ok(light.every(v => v > .3), "still running into the day, while the heart keeps tonight's light");
  fed = false;
  run(200, 0);
  assert.ok(light.every(v => v < .05), "drained");
});

test("villages, houses and roads stand on dry land or the harbour, clear of the city and the river", () => {
  const places = JSON.parse(readFileSync(baked("synydron-places.json"), "utf8")), b = city.bearing * Math.PI / 180;
  const inland = (x, y) => islandShore(island, Math.atan2(x, y)) - Math.hypot(x, y);
  const toCity = (x, y) => Math.hypot(x - city.range * Math.sin(b), y - city.range * Math.cos(b)) - city.radius;
  assert.ok(places.villages.length >= 10);
  assert.ok(places.houses.flat().concat(places.lamps.flat(), places.roads.flatMap(r => r.points)).every(Number.isFinite));
  const river = anyderCourse().reaches;
  for (const [x, y, z, , , , , , kind] of places.houses) {
    if (kind >= 6) continue;                // (stone, jetties and boats)
    assert.ok(inland(x, y) > .05 && toCity(x, y) > .05, `house at ${x}, ${y}`);
    assert.ok(Math.abs(z - landHeight(land, x, y)) < .002);
    for (const { points, half } of river) points.forEach((p, i) => assert.ok(Math.hypot(p[0] - x, p[1] - y) > half[i]));
  }
  // Every village is joined to the rest: its road starts there, and ends at the city or on another road.
  const roads = places.roads.filter(r => !r.sunk);
  assert.equal(roads.length, places.villages.length);
  for (const { points } of roads) {
    const [x, y] = points.slice(-3), others = roads.filter(r => r.points !== points);
    const near = Math.min(...others.flatMap(r => Array.from({ length: r.points.length / 3 }, (_, i) => Math.hypot(r.points[i * 3] - x, r.points[i * 3 + 1] - y))));
    assert.ok(toCity(x, y) < .05 || near < .02, `road ends at ${x}, ${y}: ${near}`);
  }
});

test("the houses' mesh and the roads' strips are whole", () => {
  assert.equal(HOUSE_MESH.length % 18, 0);
  const { vertices, indices } = roadRibbons([{ wide: .01, sunk: 0, points: [0, 0, 0, 1, 0, 0, 2, 0, 0] }]);
  assert.equal(vertices.length, 6 * 7);
  assert.equal(Math.max(...indices), 5);
  assert.equal(lampNight(1), 0);
  assert.equal(lampNight(0), 1);
});

test("the delta: each arm leaves the way the water is going, and reaches the sea apart from the others", () => {
  const { reaches } = anyderCourse(), arms = reaches.filter(r => r.kind === "arm"), rivers = reaches.filter(r => r.kind !== "lake");
  for (const { points } of arms) {
    let k = 0, best = Infinity, from = null;
    for (const other of rivers) if (other.points !== points) other.points.forEach((p, i) => {
      const d = Math.hypot(p[0] - points[0][0], p[1] - points[0][1]);
      if (d < best) { best = d; k = i; from = other.points; }
    });
    const way = (line, i) => Math.atan2(line[i + 4][1] - line[i][1], line[i + 4][0] - line[i][0]);
    const turn = way(points, 0) - way(from, k);
    assert.ok(best < .02 && Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) < .35, `turns ${turn}`);
  }
  const mouths = riverMouths();
  assert.equal(mouths.length, arms.length + 1);
  mouths.forEach((a, i) => mouths.forEach((b, j) => { if (i < j) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > .5); }));
});

test("the light leaves each of the river's mouths, out to sea, when it gets there", () => {
  const { places, flows } = mouthFlows(), mouths = riverMouths();
  assert.equal(places.length, mouths.length * 4);
  mouths.forEach(([x, y], i) => {
    const [px, py, dx, dy] = places.slice(i * 4, i * 4 + 4), [along, half, left, reach] = flows.slice(i * 4, i * 4 + 4);
    assert.ok(Math.hypot(px - x, py - y) < 1e-4 && Math.abs(Math.hypot(dx, dy) - 1) < 1e-4);
    assert.ok((x * dx + y * dy) / Math.hypot(x, y) > .8, "runs out to sea");
    assert.ok(along > 0 && along < 60 && half > .02 && half < .3 && left > .1 && left <= 1 && reach > 0);
  });
});
