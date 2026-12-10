import { test } from "node:test"
import assert from "node:assert/strict"
import { createItinerary, buildTour, tourStops, DOCK_DAY, EGREGORE, egregoreFrom, toVector } from "../../js/oikoumene/sim/egregore.js"
import { solarYear, calendarRound, moonRadius, locationFor } from "../../js/oikoumene/sim/core.js"
import { sites } from "../../js/oikoumene/sim/sites.js"

const it = createItinerary()
const km = (a, b) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * moonRadius

test("docked at the south pole through the five named days, and setting out at the new year", () => {
  for (const year of [0, 3, 17]) {
    for (const day of [DOCK_DAY, DOCK_DAY + 2.5, solarYear - .01]) {
      const p = it.at(year * solarYear + day)
      assert.ok(p.docked && p.lat < -89.9)
    }
    assert.ok(!it.at(year * solarYear + .5).docked)
    assert.ok(it.at(year * solarYear + .5).lat < -85, "just leaving the dock")
  }
})

test("it moves smoothly and at a ponderous pace", () => {
  let worst = 0
  for (let t = 0; t < 3 * solarYear; t += 1 / 24) worst = Math.max(worst, km(it.at(t).vector, it.at(t + 1 / 24).vector))
  assert.ok(worst < 12, `${worst} km in an hour`)
  for (let year = 0; year < 52; year++) {
    const { kmPerDay } = buildTour(year)
    assert.ok(kmPerDay >= 60 && kmPerDay <= 170, `year ${year}: ${kmPerDay} km/day`)
  }
})

test("every site is visited, the lowland ones every other year or so, Telesterion now and then", () => {
  const visits = it.visitsBetween(0, calendarRound)
  const count = key => visits.filter(v => v.key === key).length
  for (const key of ["near", "alsos", "rim", "far"]) assert.ok(count(key) >= 26, `${key}: ${count(key)}`)
  assert.ok(count("pole") >= 10, `pole: ${count("pole")}`)
  // Lingering nearby, not overhead, for the whole visit.
  const v = visits[0], p = it.at(v.arrive + EGREGORE.dwellDays / 2)
  assert.equal(p.over, v.key)
  const off = km(p.vector, toVector(sites[v.key].lat, sites[v.key].lon))
  assert.ok(off >= EGREGORE.lingerKm[0] - .01 && off <= EGREGORE.lingerKm[1] + .01, `${off} km off`)
})

test("seen from a site it is visiting, it stands nearby, well up from the horizon", () => {
  for (const v of it.visitsBetween(0, 4 * solarYear)) {
    const where = locationFor(sites[v.key].lat, sites[v.key].lon, 0)
    const { local } = egregoreFrom(where, it.at(v.arrive + 1))
    const across = Math.hypot(local[0], local[1])
    assert.ok(across > 11 && across < 26, `${across} km off`)
    assert.ok(Math.atan2(local[2], across) * 180 / Math.PI > 8, "its centre well up")
  }
})

test("a year's tour is the same every time", () => {
  assert.deepEqual(tourStops(5), tourStops(5))
  assert.deepEqual(buildTour(5).legs.map(l => l.points), buildTour(5).legs.map(l => l.points))
})
