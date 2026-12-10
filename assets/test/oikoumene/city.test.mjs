import { test } from "node:test"
import assert from "node:assert/strict"
import { gnosisNetwork, cityLenses, PUPIL_FRACTION, IRIS_FRACTION } from "../../js/oikoumene/sim/city.js"

test("the gnosis network reaches every circle sample from the pools", () => {
  const { cost, maxCost } = gnosisNetwork()
  assert.ok(cost.every(Number.isFinite), "some channel is cut off from every pool")
  assert.ok(maxCost > 1 && maxCost < 4, `longest channel ${maxCost} km`)
})

test("sluices run only to the nearest avenue: two per outer petal, one per outer eye", () => {
  const { sluices } = gnosisNetwork()
  assert.equal(sluices.length, 20)
  for (const s of sluices) assert.ok(s.len > 0 && s.len < .45)
})

test("the channels start at the pools' rims", () => {
  const { cost } = gnosisNetwork()
  assert.ok(cost.some(c => c === 0))
})

test("every iris has an obsidian lens", () => {
  const lenses = cityLenses()
  assert.equal(lenses.length, 20)
  assert.ok(PUPIL_FRACTION < IRIS_FRACTION)
})

import { gnosisState } from "../../js/oikoumene/gl/gnosis.js"

const sunAt = degrees => [0, Math.cos(degrees * Math.PI / 180), Math.sin(degrees * Math.PI / 180)]
const nightAt = degrees => gnosisState({ sun: sunAt(degrees), day: degrees > 0 ? 1 : 0, reading: { phase: 1 } })

test("by day nothing of the gnosis is lit", () => {
  const s = nightAt(30)
  assert.equal(s.wake, 0)
  assert.equal(s.netFront, 0)
  assert.deepEqual(s.spire, [0, 0, 0, 0])
})

test("the night runs in order: network, confluences, capillaries, then the spires", () => {
  const early = nightAt(-13)
  assert.ok(early.netFront > 0 && early.confluence.every(c => c < 1), "the front is out, the confluences not yet done")
  const mid = nightAt(-22)
  assert.ok(mid.confluence.every(c => c === 1) && mid.silverFront > 0, "confluences done, the silver spreading")
  assert.deepEqual(mid.spire, [0, 0, 0, 0])
  const late = nightAt(-38)
  assert.deepEqual(late.spire, [1, 1, 1, 1])
})

import { silverNetwork } from "../../js/oikoumene/sim/city.js"

test("the silver reaches every corner of the glyphwork, and has spread everywhere as the spires begin", () => {
  const { cost, maxCost } = silverNetwork()
  assert.ok(cost.every(Number.isFinite), "some street is cut off from every confluence")
  const atSpires = nightAt(-26)
  assert.ok(atSpires.silverFront >= maxCost)
  assert.deepEqual(atSpires.spire, [0, 0, 0, 0])
})
