import { test } from "node:test";
import assert from "node:assert/strict";

import { NEAR_GIANTS } from "../../js/oikoumene/sim/forest.js";

test("the near giants are ten firs around the pillar: 60–420 m out, 18–26 m crowns, 52–62 m tall", () => {
  assert.equal(NEAR_GIANTS.length, 10);
  for (const [east, north, radius, top] of NEAR_GIANTS) {
    const range = Math.hypot(east, north);
    assert.ok(range > 50 && range < 440, `range ${range}`);
    assert.ok(radius >= 9 && radius <= 13, `radius ${radius}`);
    assert.ok(top >= 52 && top <= 62, `top ${top}`);
  }
  // Spread around the pillar: some in every quarter.
  const quarters = new Set(NEAR_GIANTS.map(([east, north]) => Math.floor(((Math.atan2(east, north) + 2 * Math.PI) % (2 * Math.PI)) / (Math.PI / 2))));
  assert.equal(quarters.size, 4);
});
