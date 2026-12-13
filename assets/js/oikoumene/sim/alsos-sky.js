// The Alsos's clouds through the year (2026-12-13; docs/design-plans/2026-12-10-alsos-seasons.md, "The sky"): the
// weather for gl/clouds.js, on the simulation clock, so the same date always has the same sky. Pure.
//
// Winter: high thin veils and long flat banks, crisp clear nights. Auxesis to Ombroessa, the wet months: low grey cloud
// just over the canopy, drizzle. The hot months: clear mornings, heaped cloud building over the hills through the
// afternoon and gone by evening, and now and then a thunderstorm afternoon. Late in the year it closes in again, lowest
// in Omichlokrypta, with the fog. The layer always stays above the gallery: Theoria is the only site above the clouds.
import { solarMonths, monthLength } from "./calendar.js"
import { solarYear } from "./core.js"
import { clamp, smooth, mix, hash } from "./maths.js"
import { roundDay } from "./round.js"
import { spellAt, highDayAt, LOCAL_NOON, MIST_WIND_HEADING } from "./alsos-mist.js"

// By month and for the year-end days: cover (0–1), dark (0–1), base (km over the gallery), heap (how much cloud the
// afternoon builds), storm (the chance of a thunderstorm afternoon), drizzle (0–1), humid (0–1: how thick the damp air
// lies toward the horizon, veiling the giant's lower part).
export const ALSOS_SKY = [
  ["Pachnon",       .35, .2,  2.6, 0,   0,   0, .2],
  ["Glaukon",       .35, .2,  2.6, 0,   0,   0, .15],
  ["Selason",       .4,  .25, 2.2, .05, 0,   0, .25],
  ["Auxesis",       .45, .3,  1.5, .2,  0,   .1, .4],
  ["Epiklysis",     .72, .55, .55, .25, .05, .5, .75],
  ["Ardeusis",      .75, .6,  .45, .3,  .1,  .6, .85],
  ["Ombroessa",     .78, .6,  .4,  .3,  .12, .6, .9],
  ["Anthoessa",     .5,  .35, .9,  .55, .15, .15, .75],
  ["Koralloessa",   .25, .2,  1.4, .8,  .2,  0, .6],
  ["Eschareion",    .12, .2,  1.7, 1,   .35, 0, .55],
  ["Typheion",      .15, .22, 1.6, 1,   .4,  0, .6],
  ["Kaumateion",    .12, .2,  1.7, 1,   .35, 0, .55],
  ["Sykophoria",    .2,  .25, 1.4, .8,  .25, 0, .5],
  ["Botryophoria",  .3,  .3,  1.2, .5,  .1,  0, .45],
  ["Stachyophoria", .4,  .35, 1.0, .3,  .05, .05, .45],
  ["Phyllokrypta",  .55, .45, .7,  .1,  0,   .2, .55],
  ["Omichlokrypta", .8,  .55, .35, 0,   0,   .35, .8],
  ["Spodokrypta",   .55, .4,  .8,  0,   0,   .15, .5],
  ["year-end",      .5,  .4,  .9,  0,   0,   .1, .4],
]
const KEYS = ["cover", "dark", "base", "heap", "storm", "drizzle", "humid"]
const MIDDLES = ALSOS_SKY.map((_, i) => i < solarMonths.length ? (i + .5) * monthLength : (solarMonths.length * monthLength + solarYear) / 2)
function byMonth(time) {
  const day = ((time % solarYear) + solarYear) % solarYear
  const next = MIDDLES.findIndex(m => m > day), to = next < 0 ? 0 : next, from = (to - 1 + MIDDLES.length) % MIDDLES.length
  const start = MIDDLES[from] - (next === 0 ? solarYear : 0), end = MIDDLES[to] + (next < 0 ? solarYear : 0)
  const t = smooth(start, end, day)
  return Object.fromEntries(KEYS.map((key, k) => [key, mix(ALSOS_SKY[from][k + 1], ALSOS_SKY[to][k + 1], t)]))
}

// The hour of the Alsos's own day (0 midnight, .5 noon).
const localHour = time => (((time - LOCAL_NOON + .5) % 1) + 1) % 1

// Weather travels with the prevailing breeze (MIST_WIND_HEADING, toward east-northeast): a storm is a band across the
// wind, coming up over the upwind horizon (west-southwest, behind the giant) and passing off downwind; the ordinary
// weather slides in the same way, the sky upwind showing what the observer will have later. FRONT_DIRECTION is
// downwind (east, north); speeds in km a day.
export const FRONT_DIRECTION = [Math.cos(MIST_WIND_HEADING), Math.sin(MIST_WIND_HEADING)]
export const STORM_SPEED = 22 * 24
// A storm band: half its depth along the wind at full strength (each storm's own, between these), and its soft edges
// (km). Its edges bulge and lag along their length (gl/clouds.js stormShift), but not where the observer is, so the
// timing here holds.
export const STORM_HALF_KM = [30, 60], STORM_EDGE_KM = 22
// How far (km) inside its leading edge the storm's ceiling begins: its towers stand there first (gl/storm-volume.js), and
// the sky overhead turns to storm grey only once they are nearly over (user decision 2026-12-13: at the edge itself the
// grey came early, and the fade looked artificial).
export const STORM_CEILING_LAG_KM = 8
// When a storm is overhead (local hour, 0 midnight); the day's storm is chosen half a day either side of it, when
// it is far off.
const STORM_HOUR = .62
// How far the ordinary weather's slide reaches (km): the sky that far upwind is the observer's FRONT_LEAD days on.
export const FRONT_LEAD = 2.5 / 24, FRONT_REACH_KM = STORM_SPEED * FRONT_LEAD
// A storm's own sky.
export const STORM_SKY = { cover: .9, dark: .88, base: .8, rain: .85 }

// The weather that is not a storm, at the observer: { cover, dark, base, rain, humid, build (the afternoon's heaping, 0–1) }.
export function plainSkyAt(time) {
  const m = byMonth(time), hour = localHour(time)
  // Spells of cloudier and clearer days (the fog's own), and the high days, which come clear.
  // (A high day is decided noon to noon: eased over the hours after noon, so the sky never clears at a stroke.)
  const since = (((time - LOCAL_NOON) % 1) + 1) % 1
  const clear = mix(highDayAt(time - .2), highDayAt(time), smooth(0, .15, since))
  const spell = (spellAt(time) - .35) / 1.3
  let cover = m.cover * mix(.45, 1.35, spell) * (1 - .7 * clear)
  let dark = m.dark * mix(.6, 1.2, spell) * (1 - .5 * clear)
  const base = m.base * mix(1.15, .85, spell)
  // The afternoon's heaped cloud: building from late morning, tallest mid-afternoon, gone by nightfall.
  const build = smooth(.42, .62, hour) * (1 - smooth(.7, .85, hour)) * m.heap
  cover = mix(cover, .3 + .4 * m.heap, build * .8)
  dark = Math.max(dark, .35 * build)
  // Drizzle under the wet months' low grey.
  const drizzle = m.drizzle * smooth(.45, .75, dark) * (1 - clear)
  // The damp air: thicker in a misty spell and in the mornings, before the sun has warmed it.
  const morning = 1 - smooth(.3, .55, hour) * (1 - smooth(.85, 1, hour))
  const humid = clamp(m.humid * mix(.8, 1.25, spell) * (1 + .35 * morning), 0, 1)
  return { cover: clamp(cover, 0, .95), dark: clamp(dark, 0, 1), base: Math.max(.3, base), rain: drizzle * .45, humid, build }
}

// Today's storm, if any: where its middle is (km downwind of the observer; negative while it is still coming), or null.
// Decided by the local day; it passes overhead in the afternoon, so it is far off (hundreds of km) at the day's turn.
export function stormFront(time) {
  const midnight = LOCAL_NOON - .5, day = Math.round(time - midnight - STORM_HOUR), m = byMonth(day + LOCAL_NOON)
  const keyed = roundDay(day, midnight)
  if (hash(keyed, 4421) >= m.storm || highDayAt(day + LOCAL_NOON)) return null
  const overhead = day + midnight + STORM_HOUR + .06 * (hash(keyed, 977) - .5)
  const half = STORM_HALF_KM[0] + (STORM_HALF_KM[1] - STORM_HALF_KM[0]) * hash(keyed, 1291)
  // It surges and stalls: two slow swings about its steady travel (never backwards: together they take at most
  // about two fifths of its speed), meeting at nothing when it is overhead, so it keeps its time.
  const since = time - overhead, phase = [hash(keyed, 31), hash(keyed, 57)].map(h => h * 2 * Math.PI)
  const swing = (km, perDay, phase) => km * (Math.sin(2 * Math.PI * perDay * since + phase) - Math.sin(phase))
  return { centre: since * STORM_SPEED + swing(6, 3, phase[0]) + swing(2, 7, phase[1]), half }
}

// How much of a storm is over a point `along` km downwind of the observer (0–1).
// (Its arriving side lags by STORM_CEILING_LAG_KM; the change of side is deep inside the storm, where it is whole.)
export const stormOver = (front, along = 0) => {
  if (!front) return 0
  const from = along - front.centre
  return 1 - smooth(front.half, front.half + STORM_EDGE_KM, Math.abs(from) + (from > 0 ? STORM_CEILING_LAG_KM : 0))
}

// The sky at a time (days), at the observer: { cover, dark, base, rain } for gl/clouds.js and the gallery, storm (0–1,
// overhead), and for the cloud layer the front: its storm (or null) and the plain weather now, FRONT_LEAD later (upwind)
// and earlier (downwind).
export function alsosSkyAt(time) {
  const plain = plainSkyAt(time), front = stormFront(time), storm = stormOver(front)
  const at = Object.fromEntries(Object.keys(STORM_SKY).map(key => [key, mix(plain[key], STORM_SKY[key], storm)]))
  return {
    ...at, storm, humid: plain.humid,
    front: { storm: front, now: plain, up: plainSkyAt(time + FRONT_LEAD), down: plainSkyAt(time - FRONT_LEAD) },
  }
}
