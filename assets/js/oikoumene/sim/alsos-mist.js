// The Alsos's valley fog through the day (2026-12-10, docs/design-plans/2026-12-10-alsos-seasons.md step 3), on the
// simulation clock: fog builds while it is dark (night, or the darkness when the sun is behind Drakon: in eclipse
// seasons the Alsos sees it in the late afternoon, the sun about 15° up, for about an hour, an early dusk) and burns
// off under the sun, faster the higher it stands. It is integrated over the last FOG_HISTORY_HOURS
// of the sun at the Alsos, sampled afresh from the simulation each time, so it depends on the time alone (scrubbing the
// time bar finds the same fog), and dusk, long nights and the eclipse refill all follow from the sun. Pure; DOM-free.
import { skyAt, locationFor, solarYear, newYearTotality } from "./core.js"
import { monthLength, solarMonths } from "./calendar.js"
import { sites } from "./sites.js"
import { clamp, smooth, mix, noise, hash } from "./maths.js"
import { roundDay, roundPeriodic } from "./round.js"

// The fog's budget: how fast it builds in full darkness and burns under a high sun (per hour, as a share of what is
// left to build or burn), how far back it is integrated, and the step (hours).
export const FOG_BUILD_PER_HOUR = .22
export const FOG_BURN_PER_HOUR = .9
export const FOG_HISTORY_HOURS = 30
export const FOG_STEP_HOURS = .25
// An eclipse chills the air fast: fog builds this many times faster in its darkness than at night.
export const FOG_ECLIPSE_BOOST = 2.5
// The fog's top, km relative to the pillar's foot: from the deepest valleys (none to speak of) up to the month's
// height after a long night (CLIMATE top); and how much the fog shows (0–1) as it grows.
export const FOG_LOW_KM = -.45
// A high day's top (km above the pillar's foot): up into the crowns round the pillar (the gallery is 70 m up).
export const HIGH_DAY_TOP_KM = .035

const alsos = sites.alsos
const where = locationFor(alsos.lat, alsos.lon, 0)

// The climate through the solar year (step 5, 2026-12-10), one entry per month and one for the five year-end days,
// each at its middle, interpolated between: fog, how readily fog forms (× the build); burn, how readily it burns off
// (× the burn: the wet months' fogs linger); top, how high a full fog reaches (km from the pillar's foot); haze, the
// summer's blue haze on the ridges (0–1, the Smokies' "smoke"); wind, the breeze (m/s) and gust (0–1, how much it
// gusts and swings); high, the chance a night brings a high day; floor, how much fog the sun
// cannot burn (winter: it never fully clears, most round Omichlokrypta, trailing off through Auxesis; the user,
// 2026-12-10); tone, the fog's character from cold (−1: crisp silver-white, sharp-topped) to wet (1: heavy grey low
// cloud, soft-topped). Cold months: thin crisp dawn fogs that burn off fast.
// The wet months (Epiklysis to Ombroessa): fogs that linger, brisk gusty winds. The hot months: little fog, blue haze.
// The harvests: fogs returning. Phyllokrypta to Spodokrypta: deep fogs; Omichlokrypta (mist-hidden): the deepest,
// still air, and most of the high days.
export const CLIMATE = [
  //             fog   burn  top    haze  wind gust  high   floor tone
  ["Pachnon",      .8,  1.4, -.12,  .0,   3,   .3,  .005,  .25, -1],
  ["Glaukon",      .8,  1.3, -.10,  .05,  3.5, .35, .005,  .2,  -.9],
  ["Selason",      .9,  1.1, -.08,  .1,   4,   .4,  .01,   .12, -.6],
  ["Auxesis",     1.0,  1.0, -.06,  .2,   4.5, .45, .015,  .05, -.1],
  ["Epiklysis",   1.3,  .55, -.035, .25,  5.5, .65, .03,   0,   .8],
  ["Ardeusis",    1.3,  .55, -.035, .35,  5,   .6,  .03,   0,   .9],
  ["Ombroessa",   1.35, .5,  -.03,  .3,   6.5, .75, .04,   0,   1],
  ["Anthoessa",   1.0,  .8,  -.05,  .55,  4,   .45, .01,   0,   .4],
  ["Koralloessa",  .6,  1.1, -.09,  .8,   3.5, .4,  .003,  0,   0],
  ["Eschareion",   .35, 1.4, -.13, 1,     3,   .35, 0,     0,   0],
  ["Typheion",     .4,  1.3, -.12, 1,     4,   .5,  0,     0,   0],
  ["Kaumateion",   .35, 1.4, -.13,  .95,  3,   .35, 0,     0,   0],
  ["Sykophoria",   .6,  1.1, -.09,  .8,   3.5, .4,  .003,  0,   0],
  ["Botryophoria", .8,  1.0, -.07,  .6,   4,   .45, .01,   0,   .1],
  ["Stachyophoria", 1.0, .9, -.06,  .45,  4.5, .5,  .015,  0,   .2],
  ["Phyllokrypta", 1.25, .7, -.04,  .3,   3.5, .4,  .06,   .15, .3],
  ["Omichlokrypta", 1.5, .5, -.025, .2,   1.8, .15, .3,    .35, .5],
  ["Spodokrypta",  1.3,  .65, -.04, .1,   2.5, .25, .08,   .3,  -.4],
  ["year-end",     1.3,  .6, -.035, .05,  1.5, .15, .08,   .3,  -.5],
].map(([name, fog, burn, top, haze, wind, gust, high, floor, tone]) => ({ name, fog, burn, top, haze, wind, gust, high, floor, tone }))
export const CLIMATE_KEYS = ["fog", "burn", "top", "haze", "wind", "gust", "high", "floor", "tone"]
// Each entry's middle (days into the solar year).
const CLIMATE_DAYS = CLIMATE.map((_, i) => i < solarMonths.length ? (i + .5) * monthLength
  : solarMonths.length * monthLength + (solarYear - solarMonths.length * monthLength) / 2)

// The climate at a time (days): the entries either side of it, eased between their middles.
export function climateAt(time) {
  const day = ((time % solarYear) + solarYear) % solarYear
  let i = CLIMATE_DAYS.findIndex(d => d > day) - 1
  if (i === -2) i = CLIMATE.length - 1   // past the last middle: between the year-end days and Pachnon
  const from = i < 0 ? CLIMATE.length - 1 : i, to = (from + 1) % CLIMATE.length
  const start = CLIMATE_DAYS[from] - (i < 0 ? solarYear : 0)
  const end = CLIMATE_DAYS[to] + (to === 0 && i >= 0 ? solarYear : 0)
  const f = smooth(0, 1, (day - start) / (end - start))
  const out = { name: f < .5 ? CLIMATE[from].name : CLIMATE[to].name }
  for (const key of CLIMATE_KEYS) out[key] = mix(CLIMATE[from][key], CLIMATE[to][key], f)
  return out
}

// Weather spells: how readily fog forms, varying slowly over days (runs of misty and clear days), 0.35–1.65.
export function spellAt(time) {
  // Repeats over the Round (sim/round.js), so the spells meet their start when the clock wraps.
  return roundPeriodic(t => .35 + 1.3 * clamp(.7 * noise(t / 3.2, 17.3) + .3 * noise(t / 1.1, -4.1), 0, 1), time)
}

// The Alsos's local noon as a fraction of the calendar day (the clock is not the Alsos's), so a night's key runs from
// one noon to the next.
export const LOCAL_NOON = (() => {
  let best = -2, at = 0
  for (let m = 0; m < 1440; m += 5) {
    const z = skyAt(newYearTotality + 100 + m / 1440, where).sun[2]
    if (z > best) { best = z; at = m / 1440 }
  }
  return ((newYearTotality + 100 + at) % 1 + 1) % 1
})()

// Whether the night before a time (days) brings a high day: 0 or 1, by a hash of the night and the month's chance.
export function highDayAt(time) {
  const night = Math.floor(time - LOCAL_NOON)
  return hash(roundDay(night, LOCAL_NOON), 9157) < climateAt(night + LOCAL_NOON + .5).high ? 1 : 0
}

// How strongly the sun burns the fog (0–1): nothing at the horizon, full once it is about 35° up; none while covered.
export function burning(sky) {
  return smooth(0, .57, sky.sun[2]) * (1 - clamp(sky.coverage ?? 0, 0, 1))
}

// The fog's amount (0–1) at a time (days), integrated over the hours before it. sky(time) gives the sky at the Alsos.
export function fogAt(time, sky = t => skyAt(t, where)) {
  let fog = 0
  for (let hours = FOG_HISTORY_HOURS; hours > 0; hours -= FOG_STEP_HOURS) {
    const s = sky(time - hours / 24)
    const night = 1 - smooth(-.06, .05, s.sun[2])
    const eclipse = Math.max(0, clamp(s.coverage ?? 0, 0, 1) - night)
    const at = time - hours / 24
    const climate = climateAt(at), spell = spellAt(at)
    // A high day's night builds as the deepest fogs do, whatever the spell.
    // The witching days' fog forms as the deepest does, and the sun burns less of it.
    const witching = witchingAt(at)
    const readiness = Math.max(climate.fog * spell, highDayAt(at) * 1.6, witching * 1.8)
    const floor = Math.max(climate.floor, .45 * witching)
    const build = FOG_BUILD_PER_HOUR * readiness * (night + FOG_ECLIPSE_BOOST * eclipse)
    fog += FOG_STEP_HOURS * (build * (1 - fog) - FOG_BURN_PER_HOUR * climate.burn * burning(s) * Math.max(0, fog - floor))
    fog = clamp(fog, 0, 1)
  }
  return fog
}

// A dusting of snow (Alsos seasons, 2026-12-10; the user asked for it with the winter crowns): some cold nights bring
// it, by a hash of the night against the month's chance, falling in the small hours (SNOW_FALLS, days after the
// night's noon key) and fading over the next couple of days (SNOW_FADE_DAYS). 0–1, how much lies.
export const SNOW_CHANCE = { Pachnon: .25, Glaukon: .15, Selason: .05, Spodokrypta: .1, "year-end": .1 }
export const SNOW_FALLS = .55
export const SNOW_FADE_DAYS = .9
export function snowAt(time) {
  let lying = 0
  const latest = Math.floor(time - LOCAL_NOON)
  for (let night = latest; night > latest - 4; night--) {
    const chance = SNOW_CHANCE[climateAt(night + LOCAL_NOON + .5).name] ?? 0
    if (!(hash(roundDay(night, LOCAL_NOON), 4421) < chance)) continue
    const age = time - (night + LOCAL_NOON + SNOW_FALLS)
    lying = Math.max(lying, age < 0 ? smooth(-.1, 0, age) : Math.exp(-age / SNOW_FADE_DAYS))
  }
  return lying
}

// The witching days (Alsos seasons step 7, 2026-12-10): the five year-end days as one span, rising through Kenōsis,
// strongest on Zētēsis, falling away through Nostos. 0–1.
export function witchingAt(time) {
  const day = ((time % solarYear) + solarYear) % solarYear
  const start = solarMonths.length * monthLength, span = solarYear - start
  if (day < start) return 0
  return Math.pow(Math.sin(Math.PI * (day - start) / span), .6)
}

// The fog as the scene draws it at a time (days), given its amount: its top (km relative to the pillar's foot; the
// month's, a little higher in a misty spell, or a high day's), how much of it shows (0–1), the blue haze (0–1, by
// day: the sun burns the fog and raises the haze), and the climate (for the breeze).
export function fogState(fog, time) {
  const climate = climateAt(time)
  const spell = spellAt(time)
  const high = highDayAt(time)
  const top = high ? HIGH_DAY_TOP_KM : climate.top + .02 * (spell - 1)
  return {
    level: mix(FOG_LOW_KM, top, Math.pow(fog, .8)), amount: smooth(.02, .3, fog),
    haze: climate.haze * clamp(1.25 - .5 * spell, 0, 1), tone: climate.tone, climate, spell, high,
    // The day of the solar year (for the canopy's seasons), and rime on the crowns: cold months, while a thick fog
    // lies (it goes as the fog burns).
    solarDay: ((time % solarYear) + solarYear) % solarYear,
    rime: clamp(-1.5 * climate.tone - .5, 0, 1) * smooth(.45, .85, fog),
    snow: snowAt(time),
    witching: witchingAt(time),
  }
}

// One fog reading per simulation time (the frame loop asks every frame; paused, the time doesn't change).
export function createFogClock(sky) {
  let lastTime = null, last = null
  return time => {
    if (time !== lastTime) { lastTime = time; last = fogState(fogAt(time, sky), time) }
    return last
  }
}

// The breeze the fog rolls on (step 4, 2026-12-10), on wall-clock seconds: a direction (radians, the way it blows,
// counterclockwise from east) swinging slowly about MIST_WIND_HEADING, and a speed (km/s) gusting about MIST_WIND_SPEED.
export const MIST_WIND_HEADING = 0.6
export const MIST_WIND_SWING = 0.45
export const MIST_WIND_SPEED = .0045
// The drift (km) wraps here: far beyond any visible repeat, and keeps the shader's noise coordinates small.
export const MIST_DRIFT_WRAP = 2000

// The season's breeze (climate: CLIMATE's wind in m/s and gust 0–1) sets the mean speed and how much it gusts and
// swings; without one, MIST_WIND_SPEED with a middling gust.
export function windAt(seconds, climate = null) {
  const gust = climate?.gust ?? .4
  const mean = climate ? climate.wind / 1000 : MIST_WIND_SPEED
  const heading = MIST_WIND_HEADING + MIST_WIND_SWING * (.5 + gust) / .9 * 2 * (noise(seconds / 700, 3.1) - .5)
  const speed = mean * (1 - gust + 2 * gust * noise(seconds / 90, 7.7))
  return { direction: [Math.cos(heading), Math.sin(heading)], speed }
}

// The fog's drift (km east, north) carried by the breeze: step(seconds) once per frame. Frames further apart than
// a quarter of a second (a hidden tab) move it no further than one.
// On the witching days (witching 0–1) the fog drifts against the breeze: slowing, stalling, then running backwards.
export function createMistWind() {
  let last = null
  const drift = [0, 0]
  return (seconds, climate = null, witching = 0) => {
    const wind = windAt(seconds, climate)
    const dt = last === null ? 0 : clamp(seconds - last, 0, .25)
    last = seconds
    const along = 1 - 2 * witching
    drift[0] = (drift[0] + along * wind.direction[0] * wind.speed * dt) % MIST_DRIFT_WRAP
    drift[1] = (drift[1] + along * wind.direction[1] * wind.speed * dt) % MIST_DRIFT_WRAP
    return { drift: [drift[0], drift[1]], direction: wind.direction, speed: wind.speed }
  }
}
