// The sea at Synydron through the year (2026-12-12; docs/design-plans/2026-12-12-ocean.md): the wind, swell, surf and
// clouds at a time, for gl/ocean.js and gl/clouds.js. Pure, on the simulation clock: the same date always has the same weather, and it repeats over
// the Round (sim/round.js).
//
// The year (agreed with the user): Koralloessa is glassy calm. In Eschareion it is still calm, but a long swell arrives
// from the south with no wind to explain it: the warning. Typheion is the storm season: violent, short-lived storms with
// calm between. Kaumateion, heavy and still; Sykophoria and Botryophoria, the second, breezy calm. Then the wind rises
// into winter (Omichlokrypta to Glaukon): rough most days, with gales; and eases, changeable, through the spring.
import { solarYear, newYearTotality } from "./core.js"
import { solarMonths, monthLength } from "./calendar.js"
import { clamp, hash, mix, noise, smooth, wrap } from "./maths.js"
import { ROUND, roundPeriodic } from "./round.js"

// One entry per month and one for the year-end days. wind m/s on an ordinary day; gust the wind patches' strength (0–1);
// swell its height (1 an ordinary sea's); length its wavelength (m); from the way it runs, degrees toward (east of
// north); chance that a storm comes in a slot of STORM_SLOT_DAYS; storm its wind (m/s).
// cover the share of the sky under cloud, dark how heavy it is (0–1), base its height over the gallery (km).
const TABLE = [
  //               wind gust swell length toward chance storm cover dark base
  ["Pachnon",       9.5, .65, 1.3,  330, 140, .4,  16, .72, .35, 2.2],
  ["Glaukon",       9,   .65, 1.2,  330, 140, .35, 15, .68, .3, 2.2],
  ["Selason",       7.5, .6,  1,    300, 130, .25, 14, .55, .2, 2.5],
  ["Auxesis",       6.5, .6,  .85,  290, 120, .15, 12, .42, .1, 2.8],
  ["Epiklysis",     7,   .7,  .85,  280, 120, .3,  14, .55, .2, 2.4],
  ["Ardeusis",      6,   .6,  .75,  280, 120, .15, 12, .42, .1, 2.8],
  ["Ombroessa",     6.5, .7,  .7,   260, 120, .25, 13, .5, .2, 2.5],
  ["Anthoessa",     4.5, .55, .4,   240, 120, .05, 10, .25, 0, 3.4],
  ["Koralloessa",   .8,  .8,  .08,  240, 100, 0,   0, 0, 0, 4],
  ["Eschareion",    2.2, .7,  1.15, 480, 10,  0,   0, .1, 0, 4],
  ["Typheion",      3,   .6,  1.4,  440, 10,  .75, 23, .35, .1, 2.8],
  ["Kaumateion",    2.5, .6,  .7,   380, 20,  .08, 16, .2, 0, 3.6],
  ["Sykophoria",    4,   .5,  .35,  260, 90,  0,   0, .16, 0, 3.8],
  ["Botryophoria",  4.5, .5,  .4,   250, 120, 0,   0, .22, 0, 3.5],
  ["Stachyophoria", 6.5, .6,  .75,  270, 120, .12, 13, .4, .1, 2.9],
  ["Phyllokrypta",  8,   .65, 1,    300, 130, .25, 14, .52, .2, 2.5],
  ["Omichlokrypta", 9,   .6,  1.2,  320, 140, .35, 15, .65, .3, 2.2],
  ["Spodokrypta",   10,  .65, 1.4,  340, 140, .45, 17, .75, .4, 2],
  ["year-end",      9.5, .6,  1.3,  330, 140, .35, 16, .72, .35, 2.1],
]
const KEYS = ["wind", "gust", "swell", "length", "toward", "chance", "storm", "cover", "dark", "base"]
export const SEA_CLIMATE = TABLE.map(([name, ...values]) => ({ name, ...Object.fromEntries(KEYS.map((key, i) => [key, values[i]])) }))

const YEAR_END = solarMonths.length * monthLength
const MIDDLES = SEA_CLIMATE.map((_, i) => i < solarMonths.length ? (i + .5) * monthLength : (YEAR_END + solarYear) / 2)

// The month's climate at a time (days). Each month keeps its own character through its middle half and eases into the
// next over the rest (eased from middle to middle, Koralloessa was glassy for only a day or two).
export function seaClimateAt(time) {
  const day = wrap(time, solarYear)
  const next = MIDDLES.findIndex(middle => middle > day)
  const to = next < 0 ? 0 : next, from = wrap(to - 1, MIDDLES.length)
  const start = MIDDLES[from] - (next === 0 ? solarYear : 0), end = MIDDLES[to] + (next < 0 ? solarYear : 0)
  const f = smooth(.25, .75, (day - start) / (end - start))
  const a = SEA_CLIMATE[from], b = SEA_CLIMATE[to]
  const out = { name: f < .5 ? a.name : b.name }
  for (const key of KEYS) out[key] = mix(a[key], b[key], f)
  // Months without storms say nothing about how strong one would be.
  if (!a.storm || !b.storm) out.storm = a.storm || b.storm
  return out
}

// Storms: the days are cut into slots, each holding at most one, wholly inside it (a whole number of slots in a Round).
// A storm blows for 1–2 days; its swell begins before it and outlasts it.
export const STORM_SLOT_DAYS = 4
const SLOTS = ROUND / STORM_SLOT_DAYS
const SWELL_MARGIN_DAYS = .6, SKY_MARGIN_DAYS = .35

// A swell of wind up to `edge` of the way in from either end, 0 at the ends and 1 in the middle (x −1 to 1).
const bump = (x, edge) => smooth(0, edge, 1 - Math.abs(x))

// The New Year's clear sky (the user, 2026-12-12: the first thing a visitor sees is the giant, and it should "hit like a
// truck"): 0–1, whole from the witching days (the year's last five) through the first week of Pachnon, easing either
// side. Not cloudless, but remarkably clear for winter; and no storm comes.
export function newYearClear(time) {
  const day = wrap(time + solarYear / 2, solarYear) - solarYear / 2   // days from the year's turn, either side
  return smooth(-9, -5.5, day) * (1 - smooth(7, 13, day))
}

// The storm of the slot a time falls in, or null: { centre (days), half (days), wind (m/s), turn (±1) }.
export function stormAt(time) {
  const slot = Math.floor((time - newYearTotality) / STORM_SLOT_DAYS), key = wrap(slot, SLOTS)
  const centre = newYearTotality + (slot + .4 + .2 * hash(key, 4211)) * STORM_SLOT_DAYS
  const climate = seaClimateAt(centre)
  if (newYearClear(centre) > .02 || hash(key, 7703) >= climate.chance) return null
  return {
    centre, half: .5 + .5 * hash(key, 1931), wind: climate.storm * (.85 + .3 * hash(key, 5557)),
    turn: hash(key, 3067) < .5 ? -1 : 1,
  }
}

// The sea's weather at a time (days), as settings for gl/ocean.js (OCEAN_CONTROLS), with `month` and `storm` (0–1, how
// much of a storm is blowing) for the lab.
export function seaWeatherAt(time) {
  const climate = seaClimateAt(time)
  // Day to day: the wind rises and falls by up to a third or so and wanders about its usual way.
  const varied = roundPeriodic(t => noise(t / 1.7, 31.7), time) * 2 - 1
  const wander = roundPeriodic(t => noise(t / 2.6, -12.3), time) * 2 - 1
  let wind = climate.wind * (1 + .4 * varied), swell = climate.swell * (1 + .2 * varied)
  let bearing = 120 + 30 * wander, gust = climate.gust, blowing = 0
  // Mostly open sky, broken by overcast spells of a day or three (the user: keep very cloudy periods, but the giant
  // should be seen more, Synydron being the place with an unobscured view of it). cover in the table is a spell's.
  const spell = smooth(.56, .8, roundPeriodic(t => noise(t / 2.3, 77.1), time))
  const patchy = roundPeriodic(t => noise(t / .9, -41.9), time)
  let cover = clamp(mix(climate.cover * (.1 + .45 * patchy), climate.cover * 1.25, spell), 0, .92)
  let dark = climate.dark * (.4 + .6 * spell), base = climate.base, rain = 0
  const clear = newYearClear(time)
  cover *= 1 - .75 * clear
  dark *= 1 - .8 * clear
  const storm = stormAt(time)
  if (storm) {
    const x = time - storm.centre
    blowing = bump(x / storm.half, .6)
    wind = mix(wind, storm.wind, blowing)
    gust = mix(gust, .75, blowing)
    swell = Math.max(swell, mix(swell, Math.max(swell, storm.wind / 10), bump(x / (storm.half + SWELL_MARGIN_DAYS), .7)))
    // Its ceiling comes over before the wind and leaves after it: whole, low and dark, in proportion to its strength.
    const force = clamp(storm.wind / 21, 0, 1), over = bump((time - storm.centre) / (storm.half + SKY_MARGIN_DAYS), .6)
    cover = mix(cover, .86 + .13 * force, smooth(0, .7, over))
    dark = mix(dark, force, over)
    base = mix(base, mix(1.8, .9, force), over)
    rain = force * smooth(.35, .9, over)
    // The wind goes round as the storm passes.
    bearing += storm.turn * 70 * blowing * clamp(x / storm.half, -1, 1)
  }
  // The damp in the air (0-1, gl/clouds.js: the haze toward the horizon and the glow round a low sun; user,
  // 2026-12-13): damper in the cloudier months, with rain, and on still days; wind clears it, and the New Year's
  // clear sky thins it.
  const still = 1 - smooth(7, 16, wind)
  const humid = clamp((.25 + .5 * climate.cover + .1 * varied + .35 * rain) * (.7 + .3 * still) * (1 - .5 * clear), 0, 1)
  // Passing showers (0-1, gl/clouds.js weatherAt): rain cells under the heavier clouds of a part-cloudy day, more in
  // the cloudier months; none under a whole ceiling (that is rain), in a storm, or at the New Year (for rainbows after
  // showers, user 2026-12-13).
  const showers = clamp(climate.cover * 1.3 - .2 + .3 * varied, 0, 1) * (1 - smooth(.55, .85, cover)) * (1 - blowing) * (1 - .9 * clear)
  const spacing = climate.length * .75
  // The reefs bloom in Koralloessa: opening in its first days, at their height through it, fading into Eschareion.
  const day = wrap(time, solarYear), koralloessa = solarMonths.indexOf("Koralloessa") * monthLength
  const bloom = smooth(koralloessa - 2, koralloessa + 7, day) * (1 - smooth(koralloessa + 17, koralloessa + 31, day))
  return {
    month: climate.name, storm: blowing,
    wind, windBearing: wrap(bearing, 360), gust,
    swell, swellLength: climate.length, swellBearing: wrap(climate.toward, 360),
    surf: Math.min(1.6, .3 + .7 * swell), surfReach: .12 + .7 * swell, surfSpacing: spacing,
    surfSpeed: 12 * Math.sqrt(spacing / 220),
    cover, dark, base, rain, humid, showers,
    // A rough sea stirs the sand up; rain brings the river's silt down.
    bloom, murk: smooth(.8, 2.6, swell), silt: clamp(.25 + .6 * rain, 0, 1), clearness: 1.15 - .3 * smooth(.3, 1.4, swell),
  }
}
