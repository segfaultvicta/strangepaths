// Synydron's city floor (docs/design-plans/2026-12-01-synydron.md, step 3): the circle on the plain drawn as its own
// mesh with a baked texture (gl/city-floor.js), so its edge and everything inside it (the river's zigzag scratch, the
// ring, later the sigil) can be crisp and finer than the terrain vista resolves. Pure and DOM-free.
//
// Lengths are km in the observer's frame (x east, y north). The texture covers the city's square: texel (i, j) is
// at east = centre + (i + .5) / size · 2R − R, north likewise from the bottom row up.
import { surfaceTerrainStyles } from "./sites.js"
import { clamp, smooth, mix, noise } from "./maths.js"

const rad = Math.PI / 180

// The city's centre (east, north) and radius, from the site's style (sites.js `city`).
export function cityCircle(key = "near") {
  const city = surfaceTerrainStyles[key].city
  const b = city.bearing * rad
  return { east: city.range * Math.sin(b), north: city.range * Math.cos(b), radius: city.radius }
}

// The city's base stone (also the vista's placeholder colour under the mesh, so the two meet unseen).
export const CITY_STONE = [196, 188, 170]
// The river inside the city, and its stone quays.
const RIVER_WATER = [44, 104, 118]
const QUAY = [120, 112, 100]
// The ring road (step 3; the user: a ring road, "definitely no wall"): a boulevard just inside the rim. Its centre line
// `RING_IN` km in from the rim, `RING_WIDTH` km across: two carriageways, a planted median with a row of trees, pale
// kerbs and a thin gold inlay along each edge; bridges where it crosses the river.
const RING_IN = .11, RING_WIDTH = .16
const PAVING = [46, 36, 58]
const KERB = [214, 208, 194]
const MEDIAN = [82, 112, 62]
const TREE = [40, 74, 44]
const GOLD = [196, 160, 84]
const BRIDGE = [170, 162, 150]

// The sigil (step 4, 2026-12-01; the user chose a seed of life, the river part of it): seven circles of radius
// SEED_R (one at the centre, six round it at 30° + 60°i, each through its neighbours' centres) as avenues; the great
// circle round them (2·SEED_R) as a gold processional way; an outer circle at OUTER_R as an avenue. The rosette's six
// inner petals point at the circles' centres; four are eyes (a garden with a pool iris and a dark pupil), the two on
// the river's middle leg (30°, 210°) are gardens with the river as their midrib. Six outer petals between the circles
// (r to r√3, at 60°i, less the two the river cuts) and twelve eyes on the outer circle (at 15° + 30°i, lying along it) are eyes too. Three
// gold-ringed pools mark the river's course: one at each bend (the 30° and 210° circles' centres) and one at the heart.
// The river runs on the seed's lines (sites.js `river`). Lengths in km from the city's centre (east, north).
export const SEED_R = 1.35, OUTER_R = 3.0
// The roads by day (the user: "a much darker, like, obsidian-purple", to read against the white stone).
const AVENUE = [46, 36, 58]
const ROAD_KERB = [70, 58, 84]
const GARDEN = [86, 114, 70]
const PUPIL = [26, 32, 40]
const deg = Math.PI / 180
const seedCentres = [0, 1, 2, 3, 4, 5].map(i => [SEED_R * Math.cos((30 + 60 * i) * deg), SEED_R * Math.sin((30 + 60 * i) * deg)])
// Eyes and gardens: [centre u, v, axis angle, length, width, iris?].
const sigilLenses = [
  ...[0, 1, 2, 3, 4, 5].map(i => { const a = (30 + 60 * i) * deg; return [SEED_R / 2 * Math.cos(a), SEED_R / 2 * Math.sin(a), a, SEED_R * .98, SEED_R * .5, i !== 0 && i !== 3] }),
  // (The outer petals at 60° and 240° are left out: the river's entry and exit legs run down the lattice lines through
  // their tips and cut them.)
  ...[0, 2, 3, 5].map(i => { const a = 60 * i * deg, m = SEED_R * (1 + Math.sqrt(3)) / 2; return [m * Math.cos(a), m * Math.sin(a), a, SEED_R * (Math.sqrt(3) - 1) * .98, SEED_R * .36, true] }),
  ...Array.from({ length: 12 }, (_, i) => { const a = (15 + 30 * i) * deg; return [OUTER_R * Math.cos(a), OUTER_R * Math.sin(a), a + Math.PI / 2, .62, .26, true] }),
]
const sigilPools = [[0, 0, .3], [...seedCentres[0], .34], [...seedCentres[3], .34]]
// The lenses with their axes' sines and cosines and a bounding radius (squared), for the bake's inner loop.
const lensParts = sigilLenses.map(([cu, cv, a, len, wid, iris]) => ({ cu, cv, ca: Math.cos(a), sa: Math.sin(a), half: len / 2, wid, iris, reach2: (len / 2 + .02) ** 2 }))
const hyp = (a, b) => Math.sqrt(a * a + b * b)
// 1 within the band [a, b] (km), its edges softened by `edge`.
const inBand = (v, a, b, edge) => smooth(a - edge, a + edge, v) * (1 - smooth(b - edge, b + edge, v))
// Mixes colour `to` (times `k`) into `c` in place by `f` (skipped at 0).
function blend(c, to, f, k = 1) {
  if (f <= 0) return
  c[0] += (to[0] * k - c[0]) * f; c[1] += (to[1] * k - c[1]) * f; c[2] += (to[2] * k - c[2]) * f
}
// The sigil's colour at (u, v), mixed into `c`; `edge` softens a band's edges (about a texel).
function sigil(u, v, c, edge, x, y) {
  const fine = .96 + .08 * noise(x / .04 + 7, y / .04 - 5)
  const avenue = (d, w) => d > w + .01 || d < -w - .01 ? 0 : inBand(d, -w, w, edge)
  // Avenues: the seven circles and the outer circle, kerbed.
  const fromCentre = hyp(u, v)
  let on = avenue(fromCentre - SEED_R, .022)
  for (let i = 0; i < 6; i++) on = Math.max(on, avenue(hyp(u - seedCentres[i][0], v - seedCentres[i][1]) - SEED_R, .022))
  on = Math.max(on, avenue(fromCentre - OUTER_R, .018))
  blend(c, AVENUE, on, fine)
  // The gold processional way round the seed: gold between pale kerbs.
  const great = fromCentre - 2 * SEED_R
  if (great < .04 && great > -.04) { blend(c, AVENUE, avenue(great, .024), fine); blend(c, GOLD, avenue(great, .014), fine) }
  // Gardens and eyes.
  for (let i = 0; i < lensParts.length; i++) {
    const L = lensParts[i]
    const du = u - L.cu, dv = v - L.cv
    if (du * du + dv * dv > L.reach2) continue
    const t = (du * L.ca + dv * L.sa) / L.half
    if (t >= 1.02 || t <= -1.02) continue
    const n = Math.abs(-du * L.sa + dv * L.ca)
    // How far inside the lens (km, across): positive inside.
    const inside = (1 - t * t) * L.wid / 2 - n
    if (inside < -.01) continue
    blend(c, KERB, inBand(inside, -.006, .004, edge))
    blend(c, GARDEN, inBand(inside, 0, 1, edge), .85 + .3 * noise(x / .03 + L.cu * 9, y / .03 - L.cv * 9))
    if (L.iris) {
      const d = hyp(du, dv), ir = L.wid * .32
      if (d < ir + .01) {
        blend(c, RIVER_WATER, inBand(-d, -ir, 1, edge))
        blend(c, GOLD, inBand(d, ir - .006, ir + .004, edge))
        blend(c, PUPIL, inBand(-d, -L.wid * .13, 1, edge))
      }
    }
  }
}
// The three gold-ringed pools on the river, drawn over it.
function pools(u, v, c, edge) {
  for (let i = 0; i < 3; i++) {
    const [cu, cv, pr] = sigilPools[i]
    const d = hyp(u - cu, v - cv)
    if (d > pr + .03) continue
    blend(c, RIVER_WATER, inBand(-d, -pr, 1, edge))
    blend(c, GOLD, inBand(d, pr - .002, pr + .016, edge))
  }
}

// Distance from (x, y) to the river's course as drawn inside the city (its points as given: the course does not wander
// near the city; sim/terrain.js), and the half-width there.
// Only the segments that come near the city are measured (`segments`: from riverSegments).
function riverDistance(segments, x, y) {
  let best = Infinity
  for (let i = 0; i < segments.length; i++) {
    const [ax, ay, dx, dy, len2] = segments[i]
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / len2, 0, 1)
    const ex = x - ax - t * dx, ey = y - ay - t * dy
    best = Math.min(best, ex * ex + ey * ey)
  }
  return Math.sqrt(best)
}
// The river's segments within `reach` km of the city's circle: [ax, ay, dx, dy, length²].
function riverSegments(river, { east, north, radius }, reach = .3) {
  const out = []
  const pts = river.points
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1]
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy
    const t = clamp(((east - ax) * dx + (north - ay) * dy) / len2, 0, 1)
    if (Math.hypot(east - ax - t * dx, north - ay - t * dy) < radius + reach) out.push([ax, ay, dx, dy, len2])
  }
  return out
}

// The floor's texture: { size, data (RGBA8, alpha 255 inside the circle, 0 outside) }.
export function cityFloorTexture(key = "near", size = 2048) {
  const style = surfaceTerrainStyles[key]
  const { east, north, radius } = cityCircle(key)
  const river = style.river
  const half = river ? river.width / 2 : 0
  const quay = .012   // the quays' width (km)
  const data = new Uint8Array(size * size * 4)
  const texel = 2 * radius / size
  const segments = river ? riverSegments(river, { east, north, radius }) : []
  const edge = texel * .75
  const band = (v, a, b) => inBand(v, a, b, edge)
  for (let j = 0; j < size; j++) {
    const y = north - radius + (j + .5) * texel
    for (let i = 0; i < size; i++) {
      const x = east - radius + (i + .5) * texel
      const o = (j * size + i) * 4
      const r = hyp(x - east, y - north)
      // Soft by a texel at the rim (the mesh's own edge is smoothed in the shader too).
      const inside = 1 - smooth(radius - texel, radius, r)
      const stone = .96 + .06 * noise(x / .3 + 3, y / .3 - 2)
      const colour = [CITY_STONE[0] * stone, CITY_STONE[1] * stone, CITY_STONE[2] * stone]
      if (r < radius) sigil(x - east, y - north, colour, edge, x, y)
      if (river) {
        const d = riverDistance(segments, x, y)
        if (d < half + quay + edge) {
          blend(colour, QUAY, smooth(half - edge, half + edge, d) * (1 - smooth(half + quay - edge, half + quay + edge, d)))
          blend(colour, RIVER_WATER, 1 - smooth(half - edge, half + edge, d))
        }
      }
      pools(x - east, y - north, colour, edge)
      // The ring road, by distance across it from its centre line (negative toward the rim).
      const across = (radius - RING_IN) - r
      const w = RING_WIDTH / 2
      const road = band(across, -w, w)
      if (road > 0) {
        const kerbs = band(Math.abs(across), w - .006, w)
        const gold = band(Math.abs(across), w - .0095, w - .007)
        const median = band(Math.abs(across), 0, .016)
        // Trees along the median, one every 18 m round the ring.
        const around = Math.atan2(y - north, x - east) * (radius - RING_IN)
        const tree = median * (1 - smooth(.006, .0085, Math.hypot(Math.abs(across), ((around % .018) + .018) % .018 - .009)))
        const pave = .97 + .05 * noise(x / .05 + 1, y / .05 - 3)
        const surface = [PAVING[0] * pave, PAVING[1] * pave, PAVING[2] * pave]
        blend(surface, ROAD_KERB, kerbs); blend(surface, GOLD, gold); blend(surface, MEDIAN, median); blend(surface, TREE, tree)
        // Over the river: a bridge deck in pale stone, the road's lanes carried across, its parapets dark.
        if (river) {
          const d = riverDistance(segments, x, y)
          const over = 1 - smooth(half + quay - edge, half + quay + edge, d)
          blend(surface, BRIDGE, over * (1 - median) * .5)
          blend(surface, QUAY, band(Math.abs(across), w - .003, w + .002) * over, .6)
        }
        blend(colour, surface, road)
      }
      data[o] = colour[0]; data[o + 1] = colour[1]; data[o + 2] = colour[2]
      data[o + 3] = Math.round(255 * inside)
    }
  }
  return { size, data }
}

// The floor's mesh: a polar grid over the circle (`rings` × `segments`), z at the city's level relative to the eye
// (`levelZ`, km; the moon's curve is applied in the shader). { positions (x, y, z), indices }.
export function cityFloorMesh(key = "near", levelZ = 0, rings = 48, segments = 256) {
  const { east, north, radius } = cityCircle(key)
  const positions = new Float32Array((1 + rings * segments) * 3)
  positions.set([east, north, levelZ], 0)
  for (let k = 1; k <= rings; k++)
    for (let s = 0; s < segments; s++) {
      const a = s / segments * 2 * Math.PI, r = radius * k / rings
      positions.set([east + r * Math.cos(a), north + r * Math.sin(a), levelZ], (1 + (k - 1) * segments + s) * 3)
    }
  const indices = []
  const at = (k, s) => k === 0 ? 0 : 1 + (k - 1) * segments + (s % segments)
  for (let s = 0; s < segments; s++) indices.push(0, at(1, s), at(1, s + 1))
  for (let k = 1; k < rings; k++)
    for (let s = 0; s < segments; s++) indices.push(at(k, s), at(k + 1, s), at(k + 1, s + 1), at(k, s), at(k + 1, s + 1), at(k, s + 1))
  return { positions, indices: new Uint32Array(indices) }
}

// The academy (step 5, 2026-12-01; the user: keep the glyph legible, but "consider all of the stone space between the
// arcs as places we could put buildings, in rosettes and tessellations that would eventually become potential pathways
// for glyph-energy"; not pale stone; "be bold and we can scale back"). The city is an academy of magic.
//  - Four obsidian spires on the centres of the four circles the river doesn't use (where four of the rosette's eyes
//    point), and twelve bronze obelisks round the gold way.
//  - Everywhere else on the stone: rosettes of seven buildings (a taller centre, six around it) on a triangular lattice
//    turned to the seed's own directions (30°, 90°, 150°: the river's legs run along them), so the streets between
//    rosettes run parallel to the river. The lattice is three-coloured (lapis, verdigris and ivory roofs over dark
//    stone walls), so the tessellation shows from above. Any building that would touch an avenue, the gold way, an
//    eye, a pool, the river, the ring road or a landmark is left out: the glyph carves the city.
// Each part: { kind, x, y (km), angle (rad, its long axis), length, depth, height (km), steps, tone (0–2) }.
export const ROSETTE_SPACING = .26
export function academyParts(key = "near") {
  const { east, north, radius } = cityCircle(key)
  const river = surfaceTerrainStyles[key].river
  const segments = river ? riverSegments(river, { east, north, radius }) : []
  const parts = []
  const landmarks = []
  for (const i of [1, 2, 4, 5]) {
    const [x, y] = seedCentres[i]
    parts.push({ kind: "spire", x, y, angle: 0, length: .11, depth: .11, height: .8, steps: 6, tone: 0 })
    landmarks.push([x, y, .16])
  }
  for (let i = 0; i < 12; i++) {
    const a = i * 30 * deg, x = 2 * SEED_R * Math.cos(a), y = 2 * SEED_R * Math.sin(a)
    if (riverDistance(segments, x + east, y + north) < .2) continue
    parts.push({ kind: "obelisk", x, y, angle: a, length: .045, depth: .045, height: .2, steps: 4, tone: 0 })
    landmarks.push([x, y, .07])
  }
  // The confluences (step 6; the user): where two of the seed's circles cross at the outer tip of each of the four outer
  // eyes (r√3 out at 0°, 120°, 180°, 300°), a tetrapylon: four piers over the crossing, both avenues running through it,
  // under a stepped gold crown, in a plaza kept clear of the rosettes.
  for (const a of [0, 120, 180, 300]) {
    const x = SEED_R * Math.sqrt(3) * Math.cos(a * deg), y = SEED_R * Math.sqrt(3) * Math.sin(a * deg)
    parts.push({ kind: "confluence", x, y, angle: a * deg, length: .13, depth: .13, height: .14, steps: 1, tone: 0 })
    landmarks.push([x, y, .2])
  }
  // The spiral vortices over the river's two bend pools (step 6) keep the pools' surroundings clear.
  for (const i of [0, 3]) landmarks.push([seedCentres[i][0], seedCentres[i][1], .45])
  // Free of the glyph: a footprint of radius `foot` km at (u, v) touches nothing drawn on the floor.
  const free = (u, v, foot) => {
    const r = hyp(u, v)
    if (r + foot > radius - RING_IN - RING_WIDTH / 2 - .02) return false
    const clear = (d, w) => Math.abs(d) > w + foot + .012
    if (!clear(r - SEED_R, .022) || !clear(r - OUTER_R, .018) || !clear(r - 2 * SEED_R, .024)) return false
    for (const [cu, cv] of seedCentres) if (!clear(hyp(u - cu, v - cv) - SEED_R, .022)) return false
    for (const L of lensParts) {
      const du = u - L.cu, dv = v - L.cv
      if (du * du + dv * dv > (L.half + foot + .03) ** 2) continue
      const t = clamp((du * L.ca + dv * L.sa) / L.half, -1, 1)
      const n = Math.abs(-du * L.sa + dv * L.ca)
      if (n - (1 - t * t) * L.wid / 2 < foot + .02) return false
    }
    for (const [cu, cv, pr] of sigilPools) if (hyp(u - cu, v - cv) < pr + foot + .03) return false
    if (river && riverDistance(segments, u + east, v + north) < river.width / 2 + .012 + foot + .025) return false
    for (const [x, y, keep] of landmarks) if (hyp(u - x, v - y) < keep + foot) return false
    return true
  }
  // The lattice: a1 along 30°, a2 along 90°. Each rosette takes a character (the user: "significantly more height and
  // mass variance… this does not feel like a city"): a standard rosette, a courtyard college (four long ranges round
  // an open court), a tower rosette (a stepped deco skyscraper at its core) or an open plaza.
  const S = ROSETTE_SPACING
  const a1 = [S * Math.cos(30 * deg), S * Math.sin(30 * deg)], a2 = [0, S]
  const n = Math.ceil(radius / (S * .8)) + 2
  const rand = (i, j, k) => { let h = (i * 374761393 + j * 668265263 + k * 2246822519) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
  for (let i = -n; i <= n; i++)
    for (let j = -n; j <= n; j++) {
      const cx = i * a1[0] + j * a2[0], cy = i * a1[1] + j * a2[1]
      if (hyp(cx, cy) > radius) continue
      const tone = (((i - j) % 3) + 3) % 3
      // A sixfold swell across the city, about the seed's centre (taller where it is high).
      const around = Math.atan2(cy, cx), swell = .5 + .5 * Math.cos(6 * around) * Math.cos(hyp(cx, cy) * 2.2)
      const pick = rand(i, j, 1)
      const character = pick < .1 ? "plaza" : pick < .3 ? "college" : pick < .3 + .1 + .12 * swell ? "tower" : "rosette"
      if (character === "plaza") continue
      if (character === "college") {
        // Four ranges round a court, turned to the lattice.
        const side = .2, h = .03 + .035 * rand(i, j, 2) + .02 * swell
        for (let k = 0; k < 4; k++) {
          const a = (30 + 90 * k) * deg, px = cx + side / 2 * Math.cos(a), py = cy + side / 2 * Math.sin(a)
          if (free(px, py, .05)) parts.push({ kind: "petal", x: px, y: py, angle: a + Math.PI / 2, length: side + .04, depth: .04, height: h, steps: 1, tone })
        }
        continue
      }
      const tower = character === "tower"
      const coreHeight = tower ? .18 + .2 * rand(i, j, 3) + .05 * swell : .05 + .05 * rand(i, j, 3) + .03 * swell
      if (free(cx, cy, tower ? .05 : .045))
        parts.push({ kind: tower ? "tower" : "core", x: cx, y: cy, angle: 30 * deg, length: tower ? .065 : .06, depth: tower ? .065 : .06, height: coreHeight, steps: tower ? 5 : 3, tone })
      for (let k = 0; k < 6; k++) {
        const a = (30 + 60 * k) * deg, px = cx + .088 * Math.cos(a), py = cy + .088 * Math.sin(a)
        const h = (tower ? .03 : .02) + .035 * rand(i, j, 10 + k) + .012 * swell
        if (free(px, py, .04)) parts.push({ kind: "petal", x: px, y: py, angle: a, length: .07, depth: .045, height: h, steps: h > .045 ? 2 : 1, tone })
      }
    }
  return parts.map(p => ({ ...p, x: p.x + east, y: p.y + north }))
}

// The gold spirals (step 6, 2026-12-01; the user: "helices around the four spires, and then free-standing spiral
// structures over the two pools where the river bends"): paths of points [x, y, z] (km, z above the floor), each swept
// as a flat gold ribbon `width` tall and `thickness` deep. On each spire, a double helix winding up it, close in as the
// spire narrows, flaring outward near the crown; over each bend pool, three ribbons rising from its rim and whirling
// inward as they climb to about 450 m, curling back out at the top.
export function academySpirals(key = "near") {
  const { east, north } = cityCircle(key)
  const spirals = []
  // The spires' helices (revised twice; the user: thinner, "so the helix still shows through", and the crowns should
  // "thicken somewhat but bloom out into filigree flower-arcs"): three slim flanges coiling the spire (a path point's
  // fourth value scales its ribbon), thickening over the top fifth and sweeping outward; at the summit a filigree
  // flower of open gold petal-loops, twelve long outer petals arcing up, out and over, and eight shorter inner ones.
  const top = .8
  for (const i of [1, 2, 4, 5]) {
    const [cx, cy] = seedCentres[i]
    for (const strand of [0, 1, 2]) {
      const path = []
      for (let k = 0; k <= 240; k++) {
        const t = k / 240, a = strand * 2 * Math.PI / 3 + i + t * 2.75 * 2 * Math.PI
        const r = .066 - .036 * t + .03 * smooth(.8, 1, t)
        path.push([cx + r * Math.cos(a) + east, cy + r * Math.sin(a) + north, .02 + (top - .04) * t, 1 + 1.6 * smooth(.78, 1, t) ** 1.5])
      }
      spirals.push({ path, width: .01, thickness: .014, flange: true })
    }
    // The flower: petal loops, each out along one edge and back along the other.
    for (const [count, length, rise, lift, spread, offset] of [[12, .21, .1, 0, .11, 0], [8, .12, .09, .035, .17, .4]]) {
      for (let k = 0; k < count; k++) {
        const a0 = (k + offset) / count * 2 * Math.PI + i
        const path = []
        for (let m = 0; m <= 60; m++) {
          const u = m / 60, along = u < .5 ? 2 * u : 2 - 2 * u, side = u < .5 ? -1 : 1
          const a = a0 + side * spread * Math.sin(Math.PI * along)
          const r = .028 + length * along
          const z = top - .01 + lift + rise * Math.sin(Math.PI * along * .8) - .04 * along * along
          path.push([cx + r * Math.cos(a) + east, cy + r * Math.sin(a) + north, z, 1])
        }
        spirals.push({ path, width: .005, thickness: .005, flange: false })
      }
    }
  }
  for (const i of [0, 3]) {
    const [cx, cy] = seedCentres[i]
    for (const strand of [0, 1, 2]) {
      const path = []
      for (let k = 0; k <= 300; k++) {
        const t = k / 300, a = strand * 2 * Math.PI / 3 + (i ? Math.PI : 0) + t * 1.6 * 2 * Math.PI
        const r = .33 * (1 - t) ** 1.6 + .045 + .16 * smooth(.82, 1, t) ** 2
        path.push([cx + r * Math.cos(a) + east, cy + r * Math.sin(a) + north, .45 * t ** .85])
      }
      spirals.push({ path, width: .022, thickness: .007, flange: false })
    }
  }
  return spirals
}

// The academy as one mesh: each part a stack of `steps` boxes, each narrower, the last a short crown (stepped
// setbacks), flat-shaded. Per vertex: kind (0 spire, 1 obelisk, 2 core, 3 petal, 4 tower) + 10·tone + 100 on a crown (the top
// step of a stepped part; 4 is a tower rosette's skyscraper, 5 a gold spiral, 6 a confluence). z is height above the city floor (km); the shader adds the floor's level relative to the eye.
export function academyMesh(key = "near") {
  const KIND = { spire: 0, obelisk: 1, core: 2, petal: 3, tower: 4, spiral: 5, confluence: 6 }
  const positions = [], normals = [], kinds = [], indices = []
  const box = (cx, cy, a, len, dep, z0, z1, kind) => {
    const c = Math.cos(a), s = Math.sin(a)
    const corner = (u, v) => [cx + u * c - v * s, cy + u * s + v * c]
    const hl = len / 2, hd = dep / 2
    const q = [corner(-hl, -hd), corner(hl, -hd), corner(hl, hd), corner(-hl, hd)]
    const face = (pts, n) => {
      const base = positions.length / 3
      for (const p of pts) { positions.push(...p); normals.push(...n); kinds.push(kind) }
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
    }
    for (let k = 0; k < 4; k++) {
      const [ax, ay] = q[k], [bx, by] = q[(k + 1) % 4]
      const nx = by - ay, ny = -(bx - ax), nl = Math.hypot(nx, ny)
      face([[ax, ay, z0], [bx, by, z0], [bx, by, z1], [ax, ay, z1]], [nx / nl, ny / nl, 0])
    }
    face(q.map(([x, y]) => [x, y, z1]), [0, 0, 1])
  }
  // A path swept as a ribbon: a rectangle `width` tall (along the up direction in its own frame) and `thickness` deep
  // (outward from the path's local axis), four faces per segment.
  const quad = (a, b, c, d, n, kind) => {
    const base = positions.length / 3
    for (const p of [a, b, c, d]) { positions.push(...p); normals.push(...n); kinds.push(kind) }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  for (const { path, width, thickness, flange } of academySpirals(key)) {
    const rings = path.map((p, k) => {
      const q = path[Math.min(path.length - 1, k + 1)], o = path[Math.max(0, k - 1)]
      const tangent = [q[0] - o[0], q[1] - o[1], q[2] - o[2]], tl = Math.hypot(...tangent)
      const t = tangent.map(v => v / tl)
      // The ribbon's out direction: horizontal, square to the tangent; its up: square to both.
      let out = [t[1], -t[0], 0], ol = Math.hypot(...out)
      out = ol < 1e-6 ? [1, 0, 0] : out.map(v => v / ol)
      const up = [out[1] * t[2] - out[2] * t[1], out[2] * t[0] - out[0] * t[2], out[0] * t[1] - out[1] * t[0]]
      const at = (u, v) => [p[0] + out[0] * u + up[0] * v, p[1] + out[1] * u + up[1] * v, p[2] + out[2] * u + up[2] * v]
      const scale = p[3] ?? 1
      const hw = width / 2 * scale, ht = thickness / 2 * scale
      // A flange stands out from the spire: its depth outward from the path's inner edge, toward the axis away from it.
      const inner = flange ? ht : 0
      return { corners: [at(-ht + inner, -hw), at(ht + inner, -hw), at(ht + inner, hw), at(-ht + inner, hw)], out, up }
    })
    for (let k = 0; k < rings.length - 1; k++) {
      const A = rings[k].corners, B = rings[k + 1].corners, { out, up } = rings[k]
      const neg = v => v.map(x => -x)
      quad(A[1], B[1], B[2], A[2], out, KIND.spiral)
      quad(A[3], B[3], B[0], A[0], neg(out), KIND.spiral)
      quad(A[2], B[2], B[3], A[3], up, KIND.spiral)
      quad(A[0], B[0], B[1], A[1], neg(up), KIND.spiral)
    }
  }
  for (const p of academyParts(key)) {
    if (p.kind === "confluence") {
      // (Revised: "more ornate and tall and filigree".) Four tall piers with gold caps over the crossing, linked by
      // beams; above them an openwork stepped spire of gold square frames narrowing upward, tied by corner rods, a ring
      // turned 45°, four pinnacles on the piers, and a gold needle.
      const c = Math.cos(p.angle), s = Math.sin(p.angle)
      const at = (u, v) => [p.x + u * c - v * s, p.y + u * s + v * c]
      const GOLD_KIND = KIND.confluence + 100
      const h = p.length / 2, pier = .03, pierTop = .17
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const [x, y] = at(u * (h - pier / 2), v * (h - pier / 2))
        box(x, y, p.angle, pier, pier, 0, pierTop, KIND.confluence)
        box(x, y, p.angle, pier * 1.3, pier * 1.3, pierTop, pierTop + .008, GOLD_KIND)
        box(x, y, p.angle, .01, .01, pierTop + .008, pierTop + .1, GOLD_KIND)   // pinnacle
      }
      // Beams between the piers' heads.
      for (const [u, v, a] of [[0, -1, 0], [0, 1, 0], [-1, 0, 90], [1, 0, 90]]) {
        const [x, y] = at(u * (h - pier / 2), v * (h - pier / 2))
        box(x, y, p.angle + a * deg, p.length - pier, .014, pierTop - .022, pierTop, KIND.confluence)
      }
      // Six openwork tiers.
      const tiers = 6, base = pierTop + .01, rise = .036
      let prev = null
      for (let k = 0; k < tiers; k++) {
        const half = h * (.95 - .72 * k / tiers), z = base + k * rise
        for (const [u, v, a] of [[0, -1, 0], [0, 1, 0], [-1, 0, 90], [1, 0, 90]]) {
          const [x, y] = at(u * half, v * half)
          box(x, y, p.angle + a * deg, 2 * half + .01, .01, z, z + .01, GOLD_KIND)
        }
        if (prev !== null) for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          const mid = (half + prev) / 2
          const [x, y] = at(u * mid, v * mid)
          box(x, y, p.angle, .008, .008, z - rise, z, GOLD_KIND)
        }
        prev = half
      }
      // A ring turned 45° about the middle tiers.
      for (let k = 0; k < 16; k++) {
        const a = k / 16 * 2 * Math.PI, rr = h * .78
        const [x, y] = at(rr * Math.cos(a), rr * Math.sin(a))
        box(x, y, p.angle + a + Math.PI / 2, 2 * Math.PI * rr / 16 + .004, .008, base + 2.5 * rise, base + 2.5 * rise + .01, GOLD_KIND)
      }
      // The needle.
      box(p.x, p.y, p.angle + 45 * deg, .014, .014, base + (tiers - 1) * rise, base + tiers * rise + .16, GOLD_KIND)
      continue
    }
    let z = 0
    for (let k = 0; k < p.steps; k++) {
      const shrink = 1 - k / (p.steps + 1)
      const share = p.steps === 1 ? 1 : (k === p.steps - 1 ? .12 : .88 / (p.steps - 1))
      const top = z + p.height * share
      const crown = p.steps > 1 && k === p.steps - 1 ? 100 : 0
      box(p.x, p.y, p.angle, p.length * shrink, p.depth * shrink, z, top, KIND[p.kind] + 10 * p.tone + crown)
      z = top
    }
  }
  return { positions: new Float32Array(positions), normals: new Float32Array(normals), kinds: new Float32Array(kinds), indices: new Uint32Array(indices) }
}
