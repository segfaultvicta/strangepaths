import { test } from "node:test";
import assert from "node:assert/strict";

import {
  buildMeadow, kindOpenness, longNightProgress, surgeBloom, eclipseBloom, ECLIPSE_CLUSTERS, ECLIPSE_PER_CLUSTER, VEILBELL_PEAK, SURGE_DRIFTS, SURGE_PER_DRIFT, FLOWER_PATCHES, FLOWER_STEMS, POOL_RADIUS_KM, KIND, VEILBELL_GROUPS,
} from "../../js/oikoumene/sim/flowers.js";
import { makeTerrainSampler } from "../../js/oikoumene/sim/terrain.js";
import { moonRadius, newYearTotality, eclipseYear, calendarRound } from "../../js/oikoumene/sim/core.js";
import { eyeAboveGroundKm, underShrine } from "../../js/oikoumene/sim/shrine.js";

const MAP_WIDTH = 1440, MAP_HEIGHT = 720;

// A heightmap of uniform land (300 m), with water where `sea(row, col)` says so (elevation -100 m).
function makeMaps(sea = () => false) {
  const elevation = new Float32Array(MAP_WIDTH * MAP_HEIGHT);
  for (let row = 0; row < MAP_HEIGHT; row++) {
    for (let col = 0; col < MAP_WIDTH; col++) {
      elevation[row * MAP_WIDTH + col] = sea(row, col) ? -100 : 300;
    }
  }
  return { width: MAP_WIDTH, height: MAP_HEIGHT, elevation, colors: new Uint8ClampedArray(MAP_WIDTH * MAP_HEIGHT * 4) };
}

test("buildMeadow() is deterministic: the same maps give the same flowers, in the same order", () => {
  const maps = makeMaps((row, col) => col < 720 && row % 9 === 0);
  assert.deepEqual(buildMeadow(maps), buildMeadow(maps));
});

test("buildMeadow() keeps every candidate on land outside the shrine, and the stem count is denser than the overlay's 11", () => {
  assert.ok(FLOWER_STEMS > 11);
  const meadow = buildMeadow(makeMaps());
  const lanterns = meadow.flowers.filter(flower => flower.kind === KIND.LANTERN).length;
  const veilbells = meadow.flowers.filter(flower => flower.kind === KIND.VEILBELL).length;
  assert.ok(lanterns <= FLOWER_PATCHES * FLOWER_STEMS);
  assert.ok(veilbells >= VEILBELL_GROUPS && veilbells <= 3 * VEILBELL_GROUPS, `${veilbells} veilbells`);
  const surges = meadow.flowers.filter(flower => flower.kind === KIND.SURGE).length;
  assert.ok(surges > .8 * SURGE_DRIFTS * SURGE_PER_DRIFT && surges <= SURGE_DRIFTS * SURGE_PER_DRIFT, `${surges} surge-flowers`);
  for (const { position: [east, north] } of meadow.flowers) {
    assert.ok(!underShrine(east, north), `flower at ${east}, ${north} is outside the shrine`);
  }
  assert.equal(meadow.flowers.length, meadow.count);
  assert.ok(meadow.count >= 1000 && meadow.count <= 3000, `flower count ${meadow.count} is in the 1000–3000 range`);
});

test("buildMeadow() puts no flower on water: near the pole the ground is the polar rows' mean, so water is all or nothing", () => {
  // The terrain sampler averages the polar map rows over every longitude (sim/terrain.js), so the whole meadow stands
  // on that mean: mostly sea gives no flowers, mostly land gives every candidate.
  const mostlySea = makeMaps((row, col) => col < 1200);
  assert.equal(buildMeadow(mostlySea).count, 0);
  const mostlyLand = makeMaps((row, col) => col < 400);
  const meadow = buildMeadow(mostlyLand);
  assert.ok(meadow.count > 0);
  const ground = makeTerrainSampler("pole", mostlyLand);
  for (const flower of meadow.flowers) {
    const [east, north] = flower.position;
    assert.equal(ground(east, north).water, false, `flower at ${east}, ${north} is on land`);
  }
  assert.equal(buildMeadow(makeMaps(() => true)).count, 0);
});

test("buildMeadow() places each flower just above the ground under it", () => {
  const maps = makeMaps((row, col) => col < 720 && row % 9 === 0);
  const ground = makeTerrainSampler("pole", maps);
  const eye = ground(0, 0).height + eyeAboveGroundKm("pole");
  const { flowers } = buildMeadow(maps);
  assert.ok(flowers.length > 0);
  for (const flower of flowers) {
    const [east, north, up] = flower.position;
    const base = ground(east, north).height - eye - (east * east + north * north) / (2 * moonRadius);
    assert.ok(Math.abs(base - flower.base) < 1e-12, "the stored base is the ground under the flower");
    const stem = up - base;
    const [low, high] = flower.kind === KIND.VEILBELL ? [.0015, .0029]
      : flower.kind === KIND.SURGE ? [.0008, .0016]
      : flower.kind === KIND.ECLIPSE ? [.0005, .0012]
      : flower.kind === KIND.SINGULAR ? [.0024, .0043] : [.00022, .00022 + .0016];
    assert.ok(stem >= low - 1e-12 && stem < high, `stem height ${stem} km is in the expected band`);
    assert.equal(flower.range, Math.hypot(east, north));
    const [fewest, most] = flower.kind === KIND.SURGE ? [9, 14] : flower.kind === KIND.ECLIPSE ? [5, 8] : flower.kind === KIND.SINGULAR ? [7, 7] : [4, 7];
    assert.ok(flower.petals >= fewest && flower.petals <= most);
    assert.ok(flower.size > 0 && flower.size < (flower.kind === KIND.SINGULAR ? .01 : flower.kind === KIND.SURGE ? .003 : .002), `petal radius ${flower.size} km`);
  }
});

test("buildMeadow() counts each flower's crowd: the flowers inside its pool radius, itself included", () => {
  const { flowers } = buildMeadow(makeMaps());
  for (const flower of flowers) assert.ok(Number.isInteger(flower.crowd) && flower.crowd >= 1, `crowd ${flower.crowd}`);
  // The tight patches (a few millimetres across, 28 stems each) put many flowers inside one pool radius.
  assert.ok(Math.max(...flowers.map(flower => flower.crowd)) >= 20, "a dense patch crowds its flowers");
  assert.ok(flowers.some(flower => flower.crowd === 1), "a lone flower is crowded by no one");
});


test("kindOpenness(): lanterns open at dusk; veilbells open slowly over the whole Long Night; both closed by day", () => {
  const at = (floralNight, nightProgress) => kindOpenness({ floralNight, nightProgress });
  assert.deepEqual(at(0, 0), [0, 0, 0, 0, 0]);
  assert.equal(at(1, .05)[KIND.LANTERN], 1, "lanterns are open early in the night");
  assert.ok(at(1, .05)[KIND.VEILBELL] < .05, "veilbells are still shut early in the night");
  // Slowly and steadily over the night, fully open by VEILBELL_PEAK.
  let last = -1;
  for (let p = 0; p <= 1; p += .05) {
    const open = at(1, p)[KIND.VEILBELL];
    assert.ok(open >= last - 1e-12, `veilbells never close as the night goes on (${p})`);
    last = open;
  }
  assert.ok(at(1, .5)[KIND.VEILBELL] > .2 && at(1, .5)[KIND.VEILBELL] < .5, "half open at midnight");
  assert.equal(at(1, VEILBELL_PEAK)[KIND.VEILBELL], 1);
  // The dawn twilight fades them with the rest of the night.
  assert.equal(at(0, .99)[KIND.VEILBELL], 0);
});

test("longNightProgress() runs 0 to 1 over the Long Night, which follows the eclipse year, and is 0 by day", () => {
  const progress = day => longNightProgress(newYearTotality + day);
  // Measured at the pole (sun altitude): dusk near day 171, deepest near day 230, dawn near day 293.
  assert.ok(progress(100) === 0, "the Long Day");
  assert.ok(progress(175) < .1, "just after dusk");
  assert.ok(Math.abs(progress(231) - .5) < .06, "midnight");
  assert.ok(progress(288) > .85, "just before dawn");
  // One eclipse year later it repeats (to within the solar year's small wobble in the sun's seasonal position).
  for (const day of [175, 231, 288]) assert.ok(Math.abs(progress(day) - progress(day + eclipseYear)) < .03, `day ${day}`);
});

test("surgeBloom() opens the surge-flowers only on the strongest surges, a few times a Long Night, night or day", () => {
  // Over four eclipse years, count the openings (bloom above .5) and when they happen.
  const events = [];
  let open = false;
  for (let d = 0; d < 4 * eclipseYear; d += .01) {
    const time = newYearTotality + d, bloom = surgeBloom(time);
    assert.ok(bloom >= 0 && bloom <= 1);
    if (!open && bloom > .5) { open = true; events.push(longNightProgress(time) > 0 ? "night" : "day"); }
    if (open && bloom < .1) open = false;
  }
  const perYear = events.length / 4;
  assert.ok(perYear >= 4 && perYear <= 20, `${perYear} openings per eclipse year`);
  assert.ok(events.includes("day") && events.includes("night"), "both by day and by night");
  // Fixed by the date.
  assert.equal(surgeBloom(newYearTotality + 201.9), surgeBloom(newYearTotality + 201.9));
});

test("surgeBloom() answers a few minutes behind the sky and lingers for hours after", () => {
  const time = newYearTotality + 201.79;   // an opening found by the count above
  assert.ok(surgeBloom(time + .05) > .5, "open soon after");
  let closed = time + .05;
  while (surgeBloom(closed) > .1) closed += .01;
  assert.ok(closed - time > 3 / 24, `stays open over three hours (${((closed - time) * 24).toFixed(1)} h)`);
});

test("eclipseBloom() opens only in a near-total eclipse with the sun above the horizon", () => {
  assert.equal(eclipseBloom({ coverage: 1, sunSine: .3 }), 1);
  assert.equal(eclipseBloom({ coverage: .5, sunSine: .3 }), 0, "a partial eclipse");
  assert.equal(eclipseBloom({ coverage: 1, sunSine: -.3 }), 0, "an eclipse during the Long Night cannot be seen");
  assert.equal(eclipseBloom({ coverage: 0, sunSine: .3 }), 0, "no eclipse");
  assert.equal(kindOpenness({ floralNight: 0, eclipseOpen: 1 })[KIND.ECLIPSE], 1);
});

test("buildMeadow() places the eclipse-blooms in clusters", () => {
  const eclipses = buildMeadow(makeMaps()).flowers.filter(flower => flower.kind === KIND.ECLIPSE).length;
  assert.ok(eclipses > .8 * ECLIPSE_CLUSTERS * ECLIPSE_PER_CLUSTER && eclipses <= ECLIPSE_CLUSTERS * ECLIPSE_PER_CLUSTER, `${eclipses} eclipse-blooms`);
});

test("eclipseBloomAt() fades in over the first minutes of an eclipse and out much more slowly after it", async () => {
  const { eclipseBloomAt, eclipseBloom } = await import("../../js/oikoumene/sim/flowers.js");
  const { locationFor, skyAt } = await import("../../js/oikoumene/sim/core.js");
  const pole = locationFor(90, 0, .0187);
  const level = time => { const reading = skyAt(time, pole); return eclipseBloom({ coverage: reading.coverage, sunSine: reading.sun[2] }); };
  // A daytime eclipse in the Selason run: find where it starts and ends.
  let start = 51.3;
  while (level(start) < .5) start += .0005;
  let end = start;
  while (level(end) > .5) end += .0005;
  const at = minutes => eclipseBloomAt(start + minutes / 1440, pole);
  assert.ok(at(-15) < .05, "shut before");
  assert.ok(at(3) > .1 && at(3) < .8, `part open a few minutes in (${at(3)})`);
  assert.ok(at(30) > .95, "fully open well into it");
  const after = minutes => eclipseBloomAt(end + minutes / 1440, pole);
  assert.ok(after(20) > .3, `still glowing twenty minutes after (${after(20)})`);
  assert.ok(after(20) > after(60) && after(60) > after(120), "fading");
  assert.ok(after(150) < .05, "gone a couple of hours after");
});

test("the New Year's blooms: the first toward the giant, the rest wherever there is room, never crowded", async () => {
  const { SINGULAR_PLACE, SINGULAR_MORE, SINGULAR_CLEAR_KM, SINGULAR_SPACING_KM } = await import("../../js/oikoumene/sim/flowers.js");
  const { flowers } = buildMeadow(makeMaps());
  const blooms = flowers.filter(flower => flower.kind === KIND.SINGULAR);
  assert.ok(blooms.length > 20 && blooms.length <= SINGULAR_MORE + 1, `${blooms.length} blooms`);
  assert.ok(blooms.some(bloom => bloom.position[0] === SINGULAR_PLACE[0] && bloom.position[1] === SINGULAR_PLACE[1]), "the first stays where it was");
  const bearing = (Math.atan2(...SINGULAR_PLACE) * 180 / Math.PI + 360) % 360;
  assert.ok(bearing > 165 && bearing < 185);
  const others = flowers.filter(flower => flower.kind !== KIND.SINGULAR);
  blooms.forEach((bloom, i) => {
    const [e, n] = bloom.position;
    for (const other of blooms.slice(i + 1)) assert.ok(Math.hypot(other.position[0] - e, other.position[1] - n) >= SINGULAR_SPACING_KM - 1e-12);
    const first = e === SINGULAR_PLACE[0] && n === SINGULAR_PLACE[1];
    if (!first) for (const other of others) assert.ok(Math.hypot(other.position[0] - e, other.position[1] - n) >= SINGULAR_CLEAR_KM - 1e-12);
  });
});

test("newYearBloom(): open through the evening before Eclipse New Year, fully at its stroke, closed by morning", async () => {
  const { newYearBloom } = await import("../../js/oikoumene/sim/flowers.js");
  // Not at the Round's turn, where the simulation opens: people have to find them. The clock wraps there, so the
  // Round's last Eclipse New Year (the next Round's first) is closed too.
  assert.equal(newYearBloom(newYearTotality), 0);
  assert.equal(newYearBloom(newYearTotality + .1), 0);
  assert.equal(newYearBloom(newYearTotality + calendarRound - .2), 0);
  for (const year of [1, 2, 5]) {
    const stroke = newYearTotality + year * eclipseYear;
    assert.equal(newYearBloom(stroke), 1);
    assert.equal(newYearBloom(stroke - 1), 0, "the day before");
    assert.ok(newYearBloom(stroke - .3) > 0 && newYearBloom(stroke - .3) < 1, "opening through the evening");
    assert.equal(newYearBloom(stroke + .5), 0, "closed by morning");
    assert.equal(newYearBloom(stroke + eclipseYear / 2), 0, "the rest of the year");
  }
});
