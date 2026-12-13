// Synydron's farming year: what stands in the fields follows the calendar, and never jumps, the year's turn included.
import { test } from "node:test";
import assert from "node:assert/strict";
import { landYearAt, LAND_YEAR, CROP_SHARES } from "../../js/oikoumene/sim/land-year.js";
import { solarMonths, monthLength } from "../../js/oikoumene/sim/calendar.js";

const middle = name => landYearAt(365 * 3 + (solarMonths.indexOf(name) + .5) * monthLength);

test("the table follows the calendar, and the crops' shares make a whole", () => {
  assert.deepEqual(LAND_YEAR.map(([name]) => name), [...solarMonths, "year-end"]);
  assert.ok(Math.abs(CROP_SHARES.reduce((a, b) => a + b) - 1) < 1e-9);
});

test("the land changes smoothly all year, over the year's turn too", () => {
  // What is seen: colours of uncut and cut grain by how much is cut, leaves by how far turned, and the rest.
  const seen = t => {
    const y = landYearAt(t);
    return [y.lush, y.snow, y.leaf, y.leaf * y.turned, y.blossom, y.fruit, (1 - y.bare) * y.fall, y.bare, y.flowers, y.broom, y.heather, y.harvest, ...y.fields,
      ...[0, 1, 4].flatMap(k => y.crops[k].map((v, i) => v + (y.stubble[i] - v) * y.cut)), ...y.crops[2], ...y.crops[3], ...y.crops[5]];
  };
  let last = seen(365);
  for (let t = 365.05; t < 735; t += .05) {
    const now = seen(t);
    now.forEach((v, i) => assert.ok(Math.abs(v - last[i]) < .03, `value ${i} at day ${(t - 365).toFixed(2)}: ${last[i]} to ${v}`));
    last = now;
  }
});

test("each harvest is in its month", () => {
  assert.ok(middle("Sykophoria").fruit > .95 && middle("Koralloessa").fruit === 0);
  const grapes = middle("Botryophoria"), grain = middle("Stachyophoria"), winter = middle("Pachnon");
  assert.ok(grapes.harvest === 1 && grapes.turned > .7 && grapes.leaf === 1 && grapes.cut === 0);
  assert.ok(grain.harvest === 0 && grain.cut > .3 && grain.cut < .7);
  assert.ok(landYearAt(280).fields[0] > landYearAt(280).fields[1] && landYearAt(130).fields[0] < landYearAt(130).fields[1], "gold, then green");
  assert.ok(middle("Phyllokrypta").heather === 1 && middle("Phyllokrypta").broom === 0 && middle("Ardeusis").broom === 1 && middle("Ardeusis").heather === 0);
  assert.ok(winter.leaf === 0 && winter.snow > .8 && middle("Ombroessa").lush > .95 && middle("Kaumateion").lush < -.8);
});
