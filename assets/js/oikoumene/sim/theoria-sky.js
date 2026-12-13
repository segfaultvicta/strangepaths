// Theoria's sea of clouds through the year (2026-12-13, the Theoria pass step 2): the weather of the lowlands on the
// Alsos's side, seen from above. It is the Alsos's own weather (sim/alsos-sky.js plainSkyAt), read at the same hour of
// Theoria's day, so the sea and the forest's sky agree: the wet months' low grey is an unbroken, level undercast; the
// hot months' clear mornings leave a thin, broken sea, and their afternoons heap it into tall cumulus; winter's high
// days leave it sparse. On the simulation clock, so a date always has the same sea. Pure.
import { skyAt, locationFor, newYearTotality } from "./core.js"
import { sites } from "./sites.js"
import { clamp, mix } from "./maths.js"
import { plainSkyAt } from "./alsos-sky.js"
import { LOCAL_NOON as ALSOS_NOON } from "./alsos-mist.js"

// Theoria's local noon as a fraction of the calendar day (as the Alsos's in sim/alsos-mist.js).
const THEORIA_NOON = (() => {
  const where = locationFor(sites.rim.lat, sites.rim.lon, 0)
  let best = -2, at = 0
  for (let m = 0; m < 1440; m += 5) {
    const z = skyAt(newYearTotality + 100 + m / 1440, where).sun[2]
    if (z > best) { best = z; at = m / 1440 }
  }
  return ((newYearTotality + 100 + at) % 1 + 1) % 1
})()
// Add to a time to read the Alsos's weather at the same hour of its day (within half a day).
const HOUR_SHIFT = (() => { const d = ALSOS_NOON - THEORIA_NOON; return d - Math.round(d) })()

// The sea at a time (days): cover (0–1), thickness (km of view over the base for the tallest heaps), flat (0–1: level,
// stratiform tops), heaps (0–1: how unequal the heaps are).
export function theoriaSeaAt(time) {
  const sky = plainSkyAt(time + HOUR_SHIFT)
  // Low grey over the Alsos is a level, unbroken sea from above; the afternoon's heaps break it into cumulus.
  const flat = clamp((sky.dark - .25) * 2.2, 0, 1) * (1 - sky.build)
  // The share of the sea under cloud: the Alsos's own (gl/cloud-sea.js seaThreshold means it as gl/clouds.js does), so
  // the forest's gaps are the sea's (user report 2026-12-13: an unbroken sea above a broken sky). Even a clear day keeps
  // some fair-weather cloud below; the afternoon's heaps stand in fields with gaps between.
  const cover = clamp(.08 + .92 * sky.cover - .1 * sky.build, .2, .95)
  const thickness = mix(mix(5, 3.5, flat), 14, sky.build)
  const heaps = clamp(.35 + .65 * sky.build - .3 * flat, 0, 1)
  return { cover, thickness, flat, heaps }
}

// The weather travels (as the Alsos's does, user decision 2026-12-13: never change the whole sky in place): the sea at
// the hours either side of a time, so the shader can read it upwind (earlier) and downwind (later), each patch of heaps
// a little out of step with the next. SEA_TABLE_HOURS each way, one entry an hour.
export const SEA_TABLE_HOURS = 12
export function theoriaSeaTable(time) {
  const table = []
  for (let h = -SEA_TABLE_HOURS; h <= SEA_TABLE_HOURS; h++) table.push(theoriaSeaAt(time + h / 24))
  return table
}

