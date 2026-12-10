// The treeline around the Telesterion basin (glade step 6, decided 2026-11-29): no jungle in the basin itself, only
// silhouettes on the horizon, beyond every flower. Being far and dark gives a reason to be ambiguous, so it can be as
// weird as we like: lumpy canopy crowns and strange emergent giants (spires, bulbs on stalks, mushroom caps, hoops you
// can see the sky through, antler forks, frond fans).
//
// Three ranks at different distances (RANKS: near, middle, far), each on land rising a little higher than the one in
// front, so the far ranks peek over the near one's dips; the shader hazes each further rank toward the sky, which is
// what makes the distance read. Every outline is ragged: sample points are nudged by a lumpy noise scaled to each shape
// (so hoops, caps and spires come out irregular) and a fine one a couple of texels across (a leafy fringe).
//
// Pure and DOM-free. The silhouettes are rasterised once, seeded, into a mask over (azimuth, elevation) with one channel
// per rank: MASK_WIDTH columns round the compass and MASK_HEIGHT rows from ELEVATION_MIN to ELEVATION_MAX degrees, 3
// bytes per texel (near, middle, far). gl/treeline.js samples it with linear filtering. The worker builds it.
import { hash, noise, mix, smooth, wrap } from "./maths.js"

export const MASK_WIDTH = 8192
export const MASK_HEIGHT = 384
export const ELEVATION_MIN = -4
export const ELEVATION_MAX = 8
const EYE_M = 19.7
// The ranks: distance (m), the crowns' height relative to the basin floor there (the land rises away from the basin, so
// further ranks stand higher), how many emergents, and their angular scale. Channel order: near, middle, far.
export const RANKS = [
  { distance: 480, canopy: 24, emergents: 80, scale: .75, seed: 0 },
  { distance: 900, canopy: 46, emergents: 70, scale: .62, seed: 1 },
  { distance: 1800, canopy: 82, emergents: 60, scale: .36, seed: 2 },
]
export const SHAPES = ["spire", "bulb", "cap", "hoop", "antler", "fronds"]
// The near rank's foot: where the ground meets it (the basin below this is left clear).
export const BODY_FOOT = Math.atan2(-EYE_M, RANKS[0].distance) * 180 / Math.PI
// The fine ragged fringe on every outline: amplitude and frequency in degrees.
const FRINGE_DEG = .05
const FRINGE_FREQ = 9

const DEG = 180 / Math.PI
const degPerColumn = 360 / MASK_WIDTH
const degPerRow = (ELEVATION_MAX - ELEVATION_MIN) / MASK_HEIGHT
const rowOf = elevation => (elevation - ELEVATION_MIN) / degPerRow
const rankTop = rank => Math.atan2(rank.canopy - EYE_M, rank.distance) * DEG
// A rank's foot (degrees): where the ground meets it.
export const rankFoot = rank => Math.atan2(-EYE_M, rank.distance) * DEG

// A rank's crowns at an azimuth (degrees): broad swells, rounded crowns, then a ragged edge, so the top reads as crowns
// rather than a wall. Further ranks are smaller in angle, so their lumps are too.
// The noise doesn't repeat round the compass, so over the last SEAM_DEG degrees before north the line is eased into its
// own continuation past 0° (where it starts again): no step at north, where the White Tower stands (2026-12-09).
export const SEAM_DEG = 6
export function bodyTop(azimuth, rank = RANKS[0]) {
  const a = wrap(azimuth, 360), w = smooth(360 - SEAM_DEG, 360, a)
  return w > 0 ? mix(crownLine(a, rank), crownLine(a - 360, rank), w) : crownLine(a, rank)
}
function crownLine(azimuth, rank) {
  const s = rank.scale, k = 96 / s, seed = rank.seed * 17.3
  const x = azimuth / 360 * k
  const crowns = Math.abs(Math.sin(x * 2.9 + 3 * noise(x * .7, 5.5 + seed))) ** .6
  return rankTop(rank) + s * (.9 * (noise(x * .35, 3.7 + seed) - .5) + .55 * (crowns - .5) + .3 * (noise(x * 4.1, 9.1 + seed) - .5))
    + FRINGE_DEG * (noise(azimuth * FRINGE_FREQ, 1.3 + seed) - .5) * 2
}

// A rank's emergents: { azimuth, width, height (degrees above its crowns), shape, lean }, seeded.
export function emergents(rank = RANKS[0]) {
  const salt = 3100 + rank.seed * 1000
  return Array.from({ length: rank.emergents }, (_, i) => {
    const angularScale = (.7 + .6 * hash(i, salt + 5)) * rank.scale
    return {
      azimuth: 360 * (i + .9 * hash(i, salt + 1)) / rank.emergents,
      height: (1.2 + 3.6 * hash(i, salt + 3) ** 1.4) * angularScale,
      width: (.35 + .9 * hash(i, salt + 7)) * angularScale,
      shape: SHAPES[Math.floor(SHAPES.length * hash(i, salt + 9))],
      lean: (hash(i, salt + 11) - .5) * .35,
      seed: i + rank.seed * 1000,
    }
  })
}

// Whether a point (dx degrees from the emergent's axis, y degrees above its base) is inside the emergent. The point is
// first nudged by a lumpy noise scaled to the shape and the fine fringe, so no outline is geometric.
function inside(e, dx, y) {
  const h = e.height, w = e.width
  if (y < -.4 || y > h * 1.4) return false
  const lump = .16 * w
  const ox = lump * (noise(dx / w * 2.3 + e.seed, y / w * 2.3) - .5) + FRINGE_DEG * (noise(dx * FRINGE_FREQ * 1.7, y * FRINGE_FREQ * 1.7 + e.seed) - .5) * 2
  const oy = lump * (noise(dx / w * 2.3 - e.seed, y / w * 2.3 + 7) - .5) + FRINGE_DEG * (noise(dx * FRINGE_FREQ * 1.7 + 5, y * FRINGE_FREQ * 1.7) - .5) * 2
  dx += ox
  y += oy
  const t = y / h
  const x = dx - e.lean * y
  const stalk = half => Math.abs(x) < half
  switch (e.shape) {
    case "spire":
      return t <= 1 && stalk(w * .5 * Math.pow(1 - Math.max(t, 0), 1.6) + .02)
    case "bulb": {
      const r = h * .22
      return (t < .78 && stalk(w * .09 + .02)) || Math.hypot(x / 1.1, y - (h - r)) < r
    }
    case "cap": {
      const capY = h * .88
      return (y < capY && stalk(w * .1 + .02)) || (Math.abs(y - capY) < h * .08 * (1 - (x / (w * 1.3)) ** 2) && Math.abs(x) < w * 1.3)
    }
    case "hoop": {
      const r = h * .42, cy = h - r, d = Math.hypot(x, y - cy)
      return (y < cy - r * .85 && stalk(w * .1 + .02)) || (d < r && d > r * .78)
    }
    case "antler": {
      if (t < .45) return stalk(w * .12 + .02)
      const u = (t - .45) / .55
      const spread = w * .9 * u * u
      return t <= 1 && (Math.abs(x - spread) < w * .07 + .015 || Math.abs(x + spread) < w * .07 + .015 || stalk(w * .06 * (1 - u) + .015))
    }
    case "fronds": {
      if (t < .3) return stalk(w * .1 + .02)
      for (let k = -2; k <= 2; k++) {
        const angle = k * .32
        const along = (y - h * .3) * Math.cos(angle) + x * Math.sin(angle)
        const across = -(y - h * .3) * Math.sin(angle) + x * Math.cos(angle)
        if (along > 0 && along < h * .75 && Math.abs(across) < .025 + w * .04 * (1 - along / (h * .75))) return true
      }
      return false
    }
  }
  return false
}

// One rank into its channel of the mask.
function rasterRank(data, rank, channel) {
  const foot = Math.max(0, Math.floor(rowOf(rankFoot(rank))))
  for (let col = 0; col < MASK_WIDTH; col++) {
    const top = rowOf(bodyTop((col + .5) * degPerColumn, rank))
    const full = Math.floor(top)
    for (let row = foot; row < Math.min(MASK_HEIGHT, full); row++) data[(row * MASK_WIDTH + col) * 3 + channel] = 255
    if (full >= 0 && full < MASK_HEIGHT) data[(full * MASK_WIDTH + col) * 3 + channel] = Math.round(255 * (top - full))
  }
  for (const e of emergents(rank)) {
    const base = bodyTop(e.azimuth, rank) - .15 * rank.scale
    // Wide enough for whichever is broader: a cap's brim (width-based) or a hoop's ring (height-based), plus the lean,
    // the lumpy nudge and the fringe. (A width-only box clipped tall, thin hoops.)
    const reach = Math.max(e.width * 1.6, e.height * .55) + Math.abs(e.lean) * e.height * 1.4 + .3
    const c0 = Math.floor((e.azimuth - reach) / degPerColumn), c1 = Math.ceil((e.azimuth + reach) / degPerColumn)
    const r0 = Math.max(0, Math.floor(rowOf(base - .4))), r1 = Math.min(MASK_HEIGHT - 1, Math.ceil(rowOf(base + e.height * 1.4)))
    for (let c = c0; c <= c1; c++) {
      const col = ((c % MASK_WIDTH) + MASK_WIDTH) % MASK_WIDTH
      for (let row = r0; row <= r1; row++) {
        let hits = 0
        for (const [sx, sy] of [[.25, .25], [.75, .25], [.25, .75], [.75, .75]]) {
          const azimuth = (c + sx) * degPerColumn, elevation = ELEVATION_MIN + (row + sy) * degPerRow
          if (inside(e, azimuth - e.azimuth, elevation - base)) hits++
        }
        const i = (row * MASK_WIDTH + col) * 3 + channel
        data[i] = Math.max(data[i], Math.round(hits / 4 * 255))
      }
    }
  }
}

// The mask: Uint8Array MASK_WIDTH × MASK_HEIGHT × 3 (near, middle, far; row 0 at ELEVATION_MIN).
export function buildTreeline() {
  const data = new Uint8Array(MASK_WIDTH * MASK_HEIGHT * 3)
  RANKS.forEach((rank, channel) => rasterRank(data, rank, channel))
  return { width: MASK_WIDTH, height: MASK_HEIGHT, data, elevationMin: ELEVATION_MIN, elevationMax: ELEVATION_MAX }
}
