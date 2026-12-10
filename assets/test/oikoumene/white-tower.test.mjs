import { test } from "node:test"
import assert from "node:assert/strict"
import { WHITE_TOWER, crownOf, towerBounds, footBelowEye } from "../../js/oikoumene/sim/white-tower.js"
import { skyAt, siteLocation } from "../../js/oikoumene/sim/index.js"

test("the tower stands opposite Drakon from the pole", () => {
  const where = siteLocation("pole")
  for (let time = 0; time < 50; time += .37) {
    const [x, y] = skyAt(time, where).giant
    const giant = Math.atan2(x, y) * 180 / Math.PI
    // The angle between Drakon's bearing and the tower's: within 3° of a half turn.
    const between = Math.abs(((giant - WHITE_TOWER.bearing + 540) % 360) - 180)
    assert.ok(between > 177, `${between}° apart`)
  }
})

test("the marched patch of sky holds the crown and the spires", () => {
  const b = towerBounds(), eye = footBelowEye(), D = WHITE_TOWER.distance * 1000
  const { top } = crownOf()
  assert.ok(Math.atan2(top - eye, D) < b.high)
  assert.ok(b.low < Math.atan2(-eye, D))
  assert.ok(b.azimuth > 22 * Math.PI / 180)
  // The crown stands well clear of the treeline (a few degrees high).
  assert.ok(Math.atan2(top - eye, D) * 180 / Math.PI > 15)
})

import { discAboveHorizon, drakonLight } from "../../js/oikoumene/sim/white-tower.js"

test("Drakon's light follows how much of it is lit and risen", () => {
  const r = 35 * Math.PI / 180
  assert.ok(Math.abs(discAboveHorizon(0, r) - .5) < 1e-9)
  assert.equal(discAboveHorizon(r * 1.01, r), 1)
  assert.equal(discAboveHorizon(-r * 1.01, r), 0)
  const giant = [0, -1, 0]
  assert.equal(drakonLight({ giant, radius: r, phase: 0 }).strength, 0)
  assert.ok(Math.abs(drakonLight({ giant, radius: r, phase: 1 }).strength - .5) < 1e-9)
  const { direction } = drakonLight({ giant, radius: r, phase: 1 })
  assert.ok(direction[1] < -.8 && direction[2] > .1, "from the south, from the risen part of the disc")
})
