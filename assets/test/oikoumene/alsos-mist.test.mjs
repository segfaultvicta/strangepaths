import test from "node:test"
import assert from "node:assert/strict"
import { fogAt, fogState, createFogClock, climateAt, spellAt, highDayAt, CLIMATE, CLIMATE_KEYS, FOG_LOW_KM, HIGH_DAY_TOP_KM } from "../../js/oikoumene/sim/alsos-mist.js"
import { solarMonths, monthLength } from "../../js/oikoumene/sim/calendar.js"
import { solarYear } from "../../js/oikoumene/sim/core.js"
import { skyAt, locationFor, newYearTotality } from "../../js/oikoumene/sim/core.js"
import { sites } from "../../js/oikoumene/sim/sites.js"

const where = locationFor(sites.alsos.lat, sites.alsos.lon, 0)
const sunUp = t => skyAt(t, where).sun[2]
// The next time after t (days) when the sun crosses the horizon going up (rising) or down (setting).
function crossing(t, rising) {
  for (let m = 0; m < 2880; m += 2) {
    const a = sunUp(t + m / 1440), b = sunUp(t + (m + 2) / 1440)
    if (rising ? a <= 0 && b > 0 : a > 0 && b <= 0) return t + (m + 2) / 1440
  }
  throw new Error("no crossing")
}

// A time (days) in the first year after the epoch whose solar day is `solarDay`.
const onSolarDay = solarDay => newYearTotality + ((solarDay - newYearTotality) % solarYear + solarYear) % solarYear

test("the fog builds through the night, is thick at sunrise, and has burned off by mid-morning (a harvest month, with no winter floor)", () => {
  const day = onSolarDay(solarMonths.indexOf("Stachyophoria") * monthLength + 3)
  const sunrise = crossing(day, true)
  const atDawn = fogAt(sunrise)
  assert.ok(atDawn > .7, `thick at sunrise (${atDawn.toFixed(2)})`)
  const midMorning = fogAt(sunrise + 4 / 24)
  assert.ok(midMorning < .15, `mostly gone four hours later (${midMorning.toFixed(2)})`)
  const sunset = crossing(sunrise, false)
  assert.ok(fogAt(sunset + 2 / 24) > fogAt(sunset - 1 / 24), "it gathers again after dusk")
})

test("in winter the fog never fully burns off, most of all round Omichlokrypta; in summer it does", () => {
  const afternoon = (month, day) => {
    const sunrise = crossing(onSolarDay(solarMonths.indexOf(month) * monthLength + day), true)
    return fogAt(sunrise + 7 / 24)
  }
  for (let day = 2; day < 20; day += 4) {
    assert.ok(afternoon("Omichlokrypta", day) > .3, `Omichlokrypta ${day}: ${afternoon("Omichlokrypta", day)}`)
    assert.ok(afternoon("Pachnon", day) > .15, `Pachnon ${day}: ${afternoon("Pachnon", day)}`)
    assert.ok(afternoon("Eschareion", day) < .02, `Eschareion ${day}: ${afternoon("Eschareion", day)}`)
  }
})

test("in the wet months the morning fog lingers longer than in the cold months", () => {
  const morning = month => {
    const sunrise = crossing(onSolarDay(solarMonths.indexOf(month) * monthLength + 3), true)
    return fogAt(sunrise + 3 / 24)
  }
  assert.ok(morning("Ombroessa") > morning("Glaukon") + .15, `${morning("Ombroessa")} vs ${morning("Glaukon")}`)
})

test("in an eclipse season, the sun going behind Drakon brings the fog on early", () => {
  // Year 1, Koralloessa: the sun goes behind Drakon in the late afternoon at the Alsos.
  const day = newYearTotality + 169
  let start = null
  for (let m = 0; m < 1440 && start === null; m += 2) {
    const s = skyAt(day + m / 1440, where)
    if (s.sun[2] > .1 && s.coverage > .9) start = day + m / 1440
  }
  assert.ok(start !== null, "an eclipse while the sun is up")
  const before = fogAt(start), during = fogAt(start + 40 / 1440)
  assert.ok(during > before + .1, `the fog rises in the eclipse's darkness (${before.toFixed(2)} → ${during.toFixed(2)})`)
})

test("the fog depends on the time alone, and its level and amount rise together", () => {
  const t = newYearTotality + 37.3
  assert.equal(fogAt(t), fogAt(t))
  const clock = createFogClock()
  assert.deepEqual(clock(t), fogState(fogAt(t), t))
  assert.equal(fogState(0, t).amount, 0)
  assert.equal(fogState(0, t).level, FOG_LOW_KM)
  assert.ok(fogState(.5, t).level > fogState(.2, t).level && fogState(.5, t).amount > fogState(.2, t).amount)
})

test("the climate runs smoothly through the year, across its turn too, with an entry for every month and the year-end days", () => {
  assert.equal(CLIMATE.length, solarMonths.length + 1)
  for (let d = 0; d < 2 * solarYear; d += .25) {
    const a = climateAt(d), b = climateAt(d + .25)
    for (const key of CLIMATE_KEYS)
      assert.ok(Math.abs(a[key] - b[key]) < .1, `${key} jumps at day ${d}: ${a[key]} → ${b[key]}`)
  }
})

test("high days come mostly in Omichlokrypta, almost never in summer, and lift the fog above the pillar's foot", () => {
  const count = month => {
    let n = 0
    for (let year = 0; year < 40; year++) for (let d = 0; d < monthLength; d++) n += highDayAt(year * solarYear + month * monthLength + d + .9)
    return n
  }
  const mist = count(solarMonths.indexOf("Omichlokrypta")), summer = count(solarMonths.indexOf("Eschareion"))
  assert.ok(mist > 150 && summer <= 2, `Omichlokrypta ${mist}, Eschareion ${summer}`)
  let high = null
  for (let t = 16 * monthLength; t < 17 * monthLength && high === null; t += .1) if (highDayAt(t)) high = t
  assert.ok(fogState(1, high).level >= HIGH_DAY_TOP_KM - 1e-9 && HIGH_DAY_TOP_KM > 0)
})

test("the hot months have the blue haze and little fog; the mist-hidden month the reverse", () => {
  const summer = climateAt(solarMonths.indexOf("Eschareion") * monthLength + 10)
  const mist = climateAt(solarMonths.indexOf("Omichlokrypta") * monthLength + 10)
  assert.ok(summer.haze > .9 && mist.haze <= .2)
  assert.ok(summer.fog < .5 && mist.fog > 1.4 && mist.top > summer.top)
})

test("weather spells vary over days within their bounds", () => {
  const values = []
  for (let d = 0; d < 200; d += .5) values.push(spellAt(d))
  assert.ok(Math.min(...values) >= .35 && Math.max(...values) <= 1.65)
  assert.ok(Math.max(...values) - Math.min(...values) > .6)
})

import { windAt, createMistWind, MIST_WIND_HEADING, MIST_WIND_SWING, MIST_WIND_SPEED } from "../../js/oikoumene/sim/alsos-mist.js"

test("the breeze swings about its heading and gusts about its speed", () => {
  for (let s = 0; s < 20000; s += 37) {
    const { direction, speed } = windAt(s)
    const heading = Math.atan2(direction[1], direction[0])
    assert.ok(Math.abs(heading - MIST_WIND_HEADING) <= MIST_WIND_SWING + 1e-9)
    assert.ok(speed >= MIST_WIND_SPEED * .6 - 1e-12 && speed <= MIST_WIND_SPEED * 1.4 + 1e-12)
  }
})

test("the fog drifts with the breeze, and a long gap between frames moves it no further than one", () => {
  const wind = createMistWind()
  wind(100)
  let state
  for (let s = 100; s < 160; s += 1 / 60) state = wind(s)
  const travelled = Math.hypot(...state.drift)
  assert.ok(travelled > 60 * MIST_WIND_SPEED * .55 && travelled < 60 * MIST_WIND_SPEED * 1.45, `${travelled}`)
  const before = state.drift, after = wind(10000).drift
  assert.ok(Math.hypot(after[0] - before[0], after[1] - before[1]) <= .25 * MIST_WIND_SPEED * 1.4 + 1e-12)
})

import { snowAt, SNOW_CHANCE } from "../../js/oikoumene/sim/alsos-mist.js"

test("snow falls only in the cold months, on some nights, and fades over the following days", () => {
  let pachnonNights = 0, summer = 0
  for (let year = 0; year < 20; year++) {
    for (let d = 0; d < monthLength; d++) {
      if (snowAt(year * solarYear + d + .99) > .5) pachnonNights++
      summer += snowAt(year * solarYear + solarMonths.indexOf("Eschareion") * monthLength + d + .5)
    }
  }
  assert.equal(summer, 0)
  assert.ok(pachnonNights > 20 && pachnonNights < 20 * monthLength * .8, `${pachnonNights}`)
  assert.ok(SNOW_CHANCE.Pachnon > SNOW_CHANCE.Selason)
  // After a snowfall it fades and doesn't come back without another night's snow.
  let fall = null
  for (let t = 0; t < 400 && fall === null; t += .05) if (snowAt(t) > .95) fall = t
  assert.ok(fall !== null)
  assert.ok(snowAt(fall + 3) < snowAt(fall + .5) || snowAt(fall + 3) > .95)
})

import { witchingAt } from "../../js/oikoumene/sim/alsos-mist.js"

test("the witching days are one span over the five year-end days, strongest in the middle", () => {
  const start = solarMonths.length * monthLength
  assert.equal(witchingAt(start - .01), 0)
  assert.equal(witchingAt(10), 0)
  const middle = witchingAt(start + 2.5)
  assert.ok(middle > .99, `${middle}`)
  assert.ok(witchingAt(start + .5) < middle && witchingAt(start + 4.5) < middle && witchingAt(start + .5) > 0)
  assert.ok(witchingAt(solarYear + start + 2.5) > .99, "every year")
})

test("on the witching days the fog never clears, and drifts against the breeze", () => {
  const start = solarMonths.length * monthLength
  for (let h = 0; h < 24; h += 3) assert.ok(fogAt(start + 2 + h / 24) > .4, `hour ${h}: ${fogAt(start + 2 + h / 24)}`)
  const calm = createMistWind(), witching = createMistWind()
  calm(0); witching(0, null, 1)
  let a, b
  for (let s = 0; s < 30; s += 1 / 30) { a = calm(s); b = witching(s, null, 1) }
  assert.ok(a.drift[0] * b.drift[0] + a.drift[1] * b.drift[1] < 0, "opposite ways")
})
