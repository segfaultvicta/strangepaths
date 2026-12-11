// Telesterion Long Night flowers: the deterministic flower list at the pole site, ported from the 2D overlay
// (overlay.js, makeTelesterionFlowers) with more stems per patch. Pure and DOM-free: it runs in Node and in
// the worker, and the WebGL renderer (gl/flowers.js) reads it.
import { tau, hash, clamp, wrap } from "./maths.js"
import { moonRadius, seasonalLongitude, skyAt, newYearTotality, eclipseYear, calendarRound } from "./core.js"
import { makeTerrainSampler } from "./terrain.js"
import { eyeAboveGroundKm, underShrine } from "./shrine.js"
import { surge } from "./aurora.js"

const sin = Math.sin, cos = Math.cos

// Flower colours as 0–255 RGB (the overlay's palette).
export const FLOWER_COLORS = [
  [83, 244, 223], [255, 97, 194], [255, 185, 84], [176, 121, 255],
  [167, 255, 111], [255, 125, 111], [119, 166, 255],
]
// The kinds of flower (glade step 3). Each kind has its own shape, size, colours and opening schedule (kindOpenness).
// The GL pass draws a kind by its index.
export const KIND = { LANTERN: 0, VEILBELL: 1, SURGE: 2, ECLIPSE: 3, SINGULAR: 4 }
export const KIND_COUNT = 5

// Lanterns: the common glow, in patches around the pole observer. Candidate stems per patch (the overlay used 11;
// sparser than the first meadow's 28, to leave room for the other kinds; 15 since veilbells tripled).
export const FLOWER_PATCHES = 72
export const FLOWER_STEMS = 15

// Veilbells: tall, sparse stems with downturned glowing cups, alone or in twos and threes. They open slowly over the
// whole Long Night and are brightest at its end. Cold blue-white to pale violet.
export const VEILBELL_GROUPS = 90
export const VEILBELL_COLORS = [[196, 226, 255], [170, 190, 255], [214, 196, 255], [226, 244, 255]]

// Surge-flowers: big starbursts of filaments in loose drifts, shut until one of the strongest aurora surges, when
// they burst open (night or day) a few minutes behind the sky and close slowly after it fades. The aurora's colours.
export const SURGE_DRIFTS = 9
export const SURGE_PER_DRIFT = 20
export const SURGE_COLORS = [[140, 205, 255], [110, 255, 210], [90, 230, 255], [170, 150, 255]]
// They open between these surge levels (multiples of the aurora's baseline; surges peak at 3–8): only the strongest,
// about one surge in six, a few times in a Long Night.
export const SURGE_OPEN_LEVELS = [5.5, 6.8]
// They answer this long after the sky (days), and stay open, fading, this long after it (e-folding, days).
export const SURGE_DELAY_DAYS = 8 / 1440
export const SURGE_AFTERGLOW_DAYS = 3 / 24
// Eclipse-blooms: corona rings, clustered, that open only while the sun is behind the giant and above the horizon. At
// Telesterion that is once a day for about five weeks around each dawn and dusk of the Long Night (the eclipse seasons),
// for one to four and a half hours each time, and they are the only lights in the darkened daytime glade.
export const ECLIPSE_CLUSTERS = 30
export const ECLIPSE_PER_CLUSTER = 18
export const ECLIPSE_COLORS = [[255, 236, 190], [255, 226, 214], [255, 246, 222], [250, 214, 170]]
const SURGE_LOOKBACK_STEPS = 16

// The New Year's blooms (KIND.SINGULAR, named for the first of them): iridescent, translucent, lotus-like cups 8–14 m
// across with glowing hearts, that open only on the night of Eclipse New Year (which at Telesterion always falls deep
// in the Long Night), and then the glade goes wild. The first stands toward the giant at SINGULAR_PLACE; the rest go
// wherever there is room, never crowded. Nothing points to them; the time bar's Page Up and Page Down land exactly on
// the moment.
export const SINGULAR_PLACE = [.0058, -.0657]     // east, north (km): bearing 175°, 66 m out, 11 m from any flower
export const SINGULAR_SIZE_KM = .006              // head radius (petal tips), so about 12 m across
export const SINGULAR_COLOR = [236, 242, 255]
// The others: up to SINGULAR_MORE of them, each at least SINGULAR_CLEAR_KM from any other flower and
// SINGULAR_SPACING_KM from each other, between SINGULAR_RANGE_KM from the tower.
export const SINGULAR_MORE = 40
export const SINGULAR_CLEAR_KM = .009
export const SINGULAR_SPACING_KM = .03
export const SINGULAR_RANGE_KM = [.02, .33]
const SURGE_STEP_DAYS = .5 / 24

// Each flower's ground pool: its radius in km (3 m). Flowers that share a pool radius are crowded: the GL pass
// weights each flower's light by how many flowers its pool radius holds (its crowd, itself included).
export const POOL_RADIUS_KM = .003
// The narrowest a patch is, in km (6 m across). The tight near patches were a few millimetres across, which put
// all of their stems on one point; this spreads them into a visible cluster.
export const MIN_PATCH_SPREAD_KM = .006
// A petal's on-screen minor axis is never below this fraction of its major axis (the gl squash).
export const FLOWER_MIN_ASPECT = .45

const smoothstep = (edge0, edge1, x) => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

// How far through the Long Night it is at Telesterion: 0 at dusk (and all through the Long Day) to 1 at dawn. The
// polar day and night follow the eclipse year (260 days), not the solar year: the moon's orbit is tilted 45°, so the
// sun's height at the pole is set by its seasonal longitude, below the horizon from π to 2π. Dusk and dawn fall in the
// eclipse seasons.
export function longNightProgress(time) {
  return clamp(wrap(seasonalLongitude(time), tau) / Math.PI - 1, 0, 1)
}

// Veilbells open slowly through the whole Long Night, fully open at VEILBELL_PEAK of the way through, just before the
// dawn twilight (which then fades them with the rest of the night).
export const VEILBELL_PEAK = .9

// How open each kind is, 0 (a closed bud) to 1. Indexed by KIND. floralNight is the strength of the night
// (frame.floralNight); nightProgress is longNightProgress(time). Simulation time decides when a kind opens; the motion
// while it is open runs on wall-clock time.
export function kindOpenness({ floralNight, nightProgress = 1, surgeOpen = 0, eclipseOpen = 0, singularOpen = 0 }) {
  const open = new Array(KIND_COUNT).fill(0)
  const dark = smoothstep(.02, .35, floralNight)
  open[KIND.LANTERN] = dark
  open[KIND.VEILBELL] = dark * Math.min(1, (nightProgress / VEILBELL_PEAK) ** 1.8)
  open[KIND.SURGE] = surgeOpen
  open[KIND.ECLIPSE] = eclipseOpen
  open[KIND.SINGULAR] = singularOpen
  return open
}

// How open the singular bloom is: it opens through the evening before Eclipse New Year, is fully open at its stroke,
// and has closed by morning (simulation time).
// Not on the very first Eclipse New Year, the moment the simulation opens on: people have to go and find them.
export function newYearBloom(time) {
  // Not at the Round's turn, where a first visit opens: people have to find them. The astrolabe wraps the clock there
  // (sim/round.js), so it is every Round's turn (the 73rd Eclipse New Year is the next Round's first), never a snap.
  const year = Math.round((time - newYearTotality) / eclipseYear)
  if (year % (calendarRound / eclipseYear) === 0) return 0
  const newYear = newYearTotality + year * eclipseYear
  const since = time - newYear
  return smoothstep(-.5, -.1, since) * (1 - smoothstep(.2, .45, since))
}

// How open the eclipse-blooms are, 0 to 1: the eclipse's coverage of the sun (frame.coverage), while the sun is above
// the horizon (sunSine is the sine of its altitude, frame.sun[2]). An eclipse during the Long Night cannot be seen, and
// they stay shut.
export function eclipseBloom({ coverage, sunSine }) {
  return smoothstep(.8, .98, coverage) * smoothstep(-.02, .02, sunSine)
}

// Eclipse-blooms fade in over the first ECLIPSE_FADE_IN_DAYS of an eclipse and fade out much more slowly after it
// (e-folding ECLIPSE_FADE_OUT_DAYS), in simulation time. The real-time fade on screen is in index.js.
export const ECLIPSE_FADE_IN_DAYS = 15 / 1440
export const ECLIPSE_FADE_OUT_DAYS = 30 / 1440
const ECLIPSE_STEP_DAYS = 5 / 1440
const ECLIPSE_IN_STEPS = Math.round(ECLIPSE_FADE_IN_DAYS / ECLIPSE_STEP_DAYS)
const ECLIPSE_LOOKBACK_STEPS = 30   // two and a half hours: the fade-out is below 1% by then

// How open the eclipse-blooms are at a simulation time for an observer (core.js locationFor): eclipseBloom smoothed by
// the fade in and the slower fade out. The fade in is the mean of eclipseBloom over the last ECLIPSE_FADE_IN_DAYS;
// the fade out keeps the strongest recent value, decayed by how long ago it was.
export function eclipseBloomAt(time, location) {
  const levels = []
  for (let k = 0; k < ECLIPSE_LOOKBACK_STEPS + ECLIPSE_IN_STEPS; k++) {
    const reading = skyAt(time - k * ECLIPSE_STEP_DAYS, location)
    levels.push(eclipseBloom({ coverage: reading.coverage, sunSine: reading.sun[2] }))
  }
  let open = 0
  for (let k = 0; k <= ECLIPSE_LOOKBACK_STEPS; k++) {
    let fadeIn = 0
    for (let j = 0; j < ECLIPSE_IN_STEPS; j++) fadeIn += levels[k + j]
    open = Math.max(open, fadeIn / ECLIPSE_IN_STEPS * Math.exp(-k * ECLIPSE_STEP_DAYS / ECLIPSE_FADE_OUT_DAYS))
  }
  return open
}

// How open the surge-flowers are at a simulation time, 0 to 1: the strongest surges of the aurora (sim/aurora.js
// surge), seen SURGE_DELAY_DAYS late and lingering with an e-folding of SURGE_AFTERGLOW_DAYS. Fixed by the date, like
// the surge itself, night or day.
export function surgeBloom(time) {
  let open = 0
  for (let step = 0; step <= SURGE_LOOKBACK_STEPS; step++) {
    const ago = step * SURGE_STEP_DAYS
    const level = smoothstep(SURGE_OPEN_LEVELS[0], SURGE_OPEN_LEVELS[1], surge(time - SURGE_DELAY_DAYS - ago))
    open = Math.max(open, level * Math.exp(-ago / SURGE_AFTERGLOW_DAYS))
  }
  return open
}

// Flower list for the pole site. Each flower: position [east, north, up] in km in the observer's frame
// (z up, Telesterion at the origin); base is the ground height under it (same frame); range is the horizontal
// distance; size is the petal radius in km; color is 0–255 RGB; phase and petals are per stem; crowd is the number
// of flowers inside its pool radius (itself included). Water cells carry no flower.
export function buildMeadow(maps) {
  const ground = makeTerrainSampler("pole", maps)
  // The eye is on the shrine's top terrace, and no flower grows under the shrine (sim/shrine.js).
  const eye = ground(0, 0).height + eyeAboveGroundKm("pole")
  const flowers = []
  for (let patch = 0; patch < FLOWER_PATCHES; patch++) {
    const bearing = tau * (patch + .85 * hash(patch, 411)) / FLOWER_PATCHES
    const range = patch % 3 === 0 ? .006 + hash(patch, 413) * .028
      : patch % 3 === 1 ? .026 + hash(patch, 413) * .066 : .072 + hash(patch, 413) * .31
    const centerEast = sin(bearing) * range, centerNorth = cos(bearing) * range
    const spread = Math.max(range * .22, MIN_PATCH_SPREAD_KM)
    const palette = Math.floor(FLOWER_COLORS.length * hash(patch, 415))
    for (let stem = 0; stem < FLOWER_STEMS; stem++) {
      const seed = patch * FLOWER_STEMS + stem
      const east = centerEast + (hash(seed, 417) - .5) * spread
      const north = centerNorth + (hash(seed, 419) - .5) * spread
      if (underShrine(east, north)) continue
      const under = ground(east, north)
      if (under.water) continue
      const base = under.height - eye - (east * east + north * north) / (2 * moonRadius)
      const up = base + .00022 + .0016 * hash(seed, 421)
      const size = (.0002 + .00047 * hash(seed, 423)) * (range > .072 ? 2.2 : 1)
      const color = FLOWER_COLORS[(palette + (stem % 4 === 0 ? 1 : 0)) % FLOWER_COLORS.length]
      flowers.push({
        kind: KIND.LANTERN, position: [east, north, up], base, range: Math.hypot(east, north), size,
        color, phase: tau * hash(seed, 425), petals: 4 + Math.floor(4 * hash(seed, 427)),
        crowd: 1,
      })
    }
  }
  // Veilbells: scattered groups of one to three tall stems, 15–260 m out.
  for (let group = 0; group < VEILBELL_GROUPS; group++) {
    const bearing = tau * hash(group, 731)
    const range = .015 + .245 * hash(group, 733) ** 1.4
    const stems = 1 + Math.floor(3 * hash(group, 735))
    for (let stem = 0; stem < stems; stem++) {
      const seed = 5000 + group * 4 + stem
      const east = sin(bearing) * range + (hash(seed, 737) - .5) * .004
      const north = cos(bearing) * range + (hash(seed, 739) - .5) * .004
      if (underShrine(east, north)) continue
      const under = ground(east, north)
      if (under.water) continue
      const base = under.height - eye - (east * east + north * north) / (2 * moonRadius)
      flowers.push({
        kind: KIND.VEILBELL, position: [east, north, base + .0015 + .0014 * hash(seed, 741)], base,
        range: Math.hypot(east, north), size: .0003 + .00016 * hash(seed, 743),
        color: VEILBELL_COLORS[Math.floor(VEILBELL_COLORS.length * hash(seed, 745))],
        phase: tau * hash(seed, 747), petals: 5, crowd: 1,
      })
    }
  }
  // Surge-flowers: drifts of about twenty, 20–200 m out, each drift 25–45 m across. They are rare, so they are big and
  // a little silly: heads 3–5 m across on stems up to 1.6 m.
  for (let drift = 0; drift < SURGE_DRIFTS; drift++) {
    const bearing = tau * (drift + .7 * hash(drift, 811)) / SURGE_DRIFTS
    const range = .02 + .18 * hash(drift, 813)
    const spread = .025 + .02 * hash(drift, 815)
    const palette = Math.floor(SURGE_COLORS.length * hash(drift, 817))
    for (let stem = 0; stem < SURGE_PER_DRIFT; stem++) {
      const seed = 9000 + drift * SURGE_PER_DRIFT + stem
      const east = sin(bearing) * range + (hash(seed, 819) - .5) * spread
      const north = cos(bearing) * range + (hash(seed, 821) - .5) * spread
      if (underShrine(east, north)) continue
      const under = ground(east, north)
      if (under.water) continue
      const base = under.height - eye - (east * east + north * north) / (2 * moonRadius)
      flowers.push({
        kind: KIND.SURGE, position: [east, north, base + .0008 + .0008 * hash(seed, 823)], base,
        range: Math.hypot(east, north), size: .0015 + .001 * hash(seed, 825),
        color: SURGE_COLORS[(palette + (stem % 3 === 0 ? 1 : 0)) % SURGE_COLORS.length],
        phase: tau * hash(seed, 827), petals: 9 + Math.floor(6 * hash(seed, 829)), crowd: 1,
      })
    }
  }
  // Eclipse-blooms: thirty clusters of about eighteen, 15–220 m out, each cluster 12–24 m across; rings 1–1.6 m across.
  for (let cluster = 0; cluster < ECLIPSE_CLUSTERS; cluster++) {
    const bearing = tau * (cluster + .8 * hash(cluster, 911)) / ECLIPSE_CLUSTERS + 1.3
    const range = .015 + .205 * hash(cluster, 913)
    const spread = .012 + .012 * hash(cluster, 915)
    for (let stem = 0; stem < ECLIPSE_PER_CLUSTER; stem++) {
      const seed = 12000 + cluster * ECLIPSE_PER_CLUSTER + stem
      const east = sin(bearing) * range + (hash(seed, 917) - .5) * spread
      const north = cos(bearing) * range + (hash(seed, 919) - .5) * spread
      if (underShrine(east, north)) continue
      const under = ground(east, north)
      if (under.water) continue
      const base = under.height - eye - (east * east + north * north) / (2 * moonRadius)
      flowers.push({
        kind: KIND.ECLIPSE, position: [east, north, base + .0005 + .0007 * hash(seed, 921)], base,
        range: Math.hypot(east, north), size: .0005 + .0003 * hash(seed, 923),
        color: ECLIPSE_COLORS[Math.floor(ECLIPSE_COLORS.length * hash(seed, 925))],
        phase: tau * hash(seed, 927), petals: 5 + Math.floor(4 * hash(seed, 929)), crowd: 1,
      })
    }
  }
  // The New Year's blooms: the first at SINGULAR_PLACE, then the rest wherever there is room, chosen in a seeded
  // order from a grid of candidates. Each cup's base is on the ground.
  {
    const others = flowers.slice()
    const placed = []
    const clear = (east, north) => others.every(({ position: [e, n] }) => Math.hypot(e - east, n - north) >= SINGULAR_CLEAR_KM)
      && placed.every(([e, n]) => Math.hypot(e - east, n - north) >= SINGULAR_SPACING_KM)
    const place = (east, north, size, phase) => {
      const under = ground(east, north)
      if (under.water || underShrine(east, north)) return
      const base = under.height - eye - (east * east + north * north) / (2 * moonRadius)
      placed.push([east, north])
      flowers.push({
        kind: KIND.SINGULAR, position: [east, north, base + .6 * size], base, range: Math.hypot(east, north), size,
        color: SINGULAR_COLOR, phase, petals: 7, crowd: 1,
      })
    }
    place(...SINGULAR_PLACE, SINGULAR_SIZE_KM, 0)
    const candidates = []
    const step = .006
    for (let east = -SINGULAR_RANGE_KM[1]; east <= SINGULAR_RANGE_KM[1]; east += step) {
      for (let north = -SINGULAR_RANGE_KM[1]; north <= SINGULAR_RANGE_KM[1]; north += step) {
        const range = Math.hypot(east, north)
        if (range >= SINGULAR_RANGE_KM[0] && range <= SINGULAR_RANGE_KM[1]) candidates.push([east, north])
      }
    }
    candidates.forEach((candidate, i) => candidate.push(hash(i, 1501)))
    candidates.sort((a, b) => a[2] - b[2])
    for (const [east, north, order] of candidates) {
      if (placed.length > SINGULAR_MORE) break
      // A little jitter off the grid.
      const e = east + (hash(Math.floor(order * 1e6), 1503) - .5) * step, n = north + (hash(Math.floor(order * 1e6), 1505) - .5) * step
      if (!clear(e, n)) continue
      place(e, n, .004 + .003 * hash(Math.floor(order * 1e6), 1507), tau * order)
    }
  }
  // Crowding: count the flowers inside each one's pool radius (itself included).
  const reach2 = POOL_RADIUS_KM * POOL_RADIUS_KM
  for (const flower of flowers) {
    let crowd = 0
    for (const other of flowers) {
      const dx = other.position[0] - flower.position[0], dy = other.position[1] - flower.position[1]
      if (dx * dx + dy * dy < reach2) crowd++
    }
    flower.crowd = crowd
  }
  flowers.sort((a, b) => b.range - a.range)
  return { flowers, count: flowers.length }
}
