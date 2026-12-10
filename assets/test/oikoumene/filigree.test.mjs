import { test } from "node:test"
import assert from "node:assert/strict"
import {
  traceStrand, filigreeNight, filigreeNightSeed, pulsePlan, FILIGREE, FILIGREE_VORTICES, FILIGREE_MAX_POINTS,
  CROWN_Z, LAYER_Z, WELL,
} from "../../js/oikoumene/sim/filigree.js"

const night = filigreeNight(27)
const strands = []
for (let crown = 0; crown < 4; crown++) for (let pulse = 0; pulse < 10; pulse++) strands.push(traceStrand(night, { crown, pulse, index: 0 }))
const at = (s, i) => Array.from(s.points.subarray(i * 4, i * 4 + 4))

test("every strand is eaten by a vortex", () => {
  for (const s of strands) {
    assert.notEqual(s.end, null)
    const [x, y] = at(s, s.points.length / 4 - 1), [vx, vy] = FILIGREE_VORTICES[s.end]
    assert.ok(Math.hypot(x - vx, y - vy) < .5, "ends at its vortex (within its loops)")
  }
})

test("a strand is deterministic for its night, crown and pulse", () => {
  const again = traceStrand(filigreeNight(27), { crown: 2, pulse: 3, index: 0 })
  assert.deepEqual(Array.from(again.points), Array.from(strands[23].points))
  assert.notDeepEqual(Array.from(traceStrand(filigreeNight(28), { crown: 2, pulse: 3, index: 0 }).points), Array.from(again.points))
})

test("heights: from the crown, settling to the layer above the roofs, down through the vortex to the water", () => {
  for (const s of strands) {
    const n = s.points.length / 4
    assert.ok(Math.abs(at(s, 0)[2] - CROWN_Z) < 1e-6)
    for (let i = 0; i < n; i++) { const z = at(s, i)[2]; assert.ok(z >= 0 && z <= CROWN_Z + 1e-6, `z ${z}`) }
    assert.ok(at(s, n - 1)[2] < .02, "reaches the water")
  }
  // Mid-journey (well outside the wells) it flies at about the layer's height.
  const s = strands.find(s => s.points.length > 2000)
  const mid = at(s, Math.floor(s.points.length / 8))
  if (FILIGREE_VORTICES.every(([x, y]) => Math.hypot(mid[0] - x, mid[1] - y) > WELL)) assert.ok(Math.abs(mid[2] - LAYER_Z) < .05)
})

test("time runs forward along a strand and matches its head speed until summoned", () => {
  const s = strands[5], n = s.points.length / 4
  for (let i = 1; i < n; i++) assert.ok(at(s, i)[3] >= at(s, i - 1)[3])
  assert.equal(s.travel, at(s, n - 1)[3])
  assert.ok(s.points.length / 4 <= FILIGREE_MAX_POINTS)
})

test("last call: identical up to the summons, then eaten sooner", () => {
  const plain = traceStrand(night, { crown: 1, pulse: 4, index: 1, raw: true })
  const summonAt = plain.travel * .3
  const called = traceStrand(night, { crown: 1, pulse: 4, index: 1, summonAt, raw: true })
  let i = 0
  for (; i < plain.raw.length / 4 && plain.raw[i * 4 + 3] <= summonAt; i++)
    for (let c = 0; c < 4; c++) assert.equal(called.raw[i * 4 + c], plain.raw[i * 4 + c])
  assert.ok(i > 10)
  assert.ok(called.travel < plain.travel)
  assert.notEqual(called.end, null)
})

test("the night's seed changes at local noon, not during the night", () => {
  assert.equal(filigreeNightSeed(10.9), filigreeNightSeed(11.2))   // evening to the small hours
  assert.notEqual(filigreeNightSeed(11.4), filigreeNightSeed(11.6)) // across noon
})

test("the crowns flood an empty city and ease off as it fills", () => {
  assert.equal(pulsePlan(0).count, FILIGREE.perPulse)
  assert.ok(pulsePlan(0).wait < pulsePlan(FILIGREE.target).wait)
  assert.equal(pulsePlan(FILIGREE.target * 1.5).count, 0)
})

import { bloomRings, FILIGREE_CROWNS } from "../../js/oikoumene/sim/filigree.js"

test("the blooms: nested rings and a seal border at each crown, closed, at crown height, new each night", () => {
  const rings = bloomRings(27)
  assert.equal(rings.length, 4 * (FILIGREE.layers + (FILIGREE.seals ? 2 : 0)))
  for (const { crown, points } of rings) {
    const n = points.length / 4, [cx, cy] = FILIGREE_CROWNS[crown]
    // (Simplifying once collapsed every closed ring to two points: its ends coincide, so it had no chord.)
    assert.ok(n > 60, `${n} points survive simplifying`)
    assert.ok(Math.hypot(points[0] - points[(n - 1) * 4], points[1] - points[(n - 1) * 4 + 1]) < .01, "closed")
    for (let i = 0; i < n; i++) {
      assert.ok(Math.abs(points[i * 4 + 2] - CROWN_Z) < .05)
      assert.ok(Math.hypot(points[i * 4] - cx, points[i * 4 + 1] - cy) < 1.3)
    }
  }
  assert.notDeepEqual(Array.from(bloomRings(28)[0].points), Array.from(rings[0].points))
})

import { simplifyIndices } from "../../js/oikoumene/sim/filigree.js"

test("simplifying keeps a closed loop's shape", () => {
  const pts = []
  for (let i = 0; i <= 400; i++) { const a = 2 * Math.PI * i / 400; pts.push(Math.cos(a), Math.sin(a)) }
  const keep = simplifyIndices(new Float32Array(pts), 2, .001)
  assert.ok(keep.length > 20)
})
