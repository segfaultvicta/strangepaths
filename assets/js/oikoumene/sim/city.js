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
// The eyes' pupils (the iris lenses' dark centres, radius 0.13 of the lens's width): the obsidian lenses, drawn exactly
// by the floor shader (gl/city-floor.js) over the baked dark disc. [east, north, radius] in km from the pillar.
export const PUPIL_FRACTION = .13, IRIS_FRACTION = .32
export function cityLenses(key = "near") {
  const { east, north } = cityCircle(key)
  return sigilLenses.filter(lens => lens[5]).map(([cu, cv, , , wid]) => [east + cu, north + cv, wid * PUPIL_FRACTION])
}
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
      const d = hyp(du, dv), ir = L.wid * IRIS_FRACTION
      if (d < ir + .01) {
        blend(c, RIVER_WATER, inBand(-d, -ir, 1, edge))
        blend(c, GOLD, inBand(d, ir - .006, ir + .004, edge))
        blend(c, PUPIL, inBand(-d, -L.wid * PUPIL_FRACTION, 1, edge))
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
        // Trees along the median, about one every 18 m round the ring: a whole number of them, so there's no seam where
        // the angle wraps (west).
        const ringLength = 2 * Math.PI * (radius - RING_IN), spacing = ringLength / Math.round(ringLength / .018)
        const around = (Math.atan2(y - north, x - east) + Math.PI) * (radius - RING_IN)
        const tree = median * (1 - smooth(.006, .0085, Math.hypot(Math.abs(across), (around % spacing) - spacing / 2)))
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

// The gnosis network (step 7, channels; 2026-12-09; the user agreed: twin canals along the avenues, a fill front slow
// enough to watch, capillaries later). Liquid light leaves the eyes and runs along the sigil's circles: the seven
// seed circles, the gold way and the outer circle, each carrying twin canals inlaid near its edges. Where a circle
// crosses an eye's iris pool (the four inner eyes sit across two arcs each; the twelve outer eyes lie on the outer
// circle) the light enters it at the pool's rim; where a circle passes near an eye without touching its pool, a
// straight sluice (twin canals too) runs from the rim to it. The network is the circles sampled every
// 2π/NET_SAMPLES, joined where they cross or touch; each sample's arrival distance (km of channel from the nearest
// pool) comes from Dijkstra. The front then moves along that distance (gl/city-floor.js).
const NET_SAMPLES = 1440
// A sluice is cut to any circle within this far (km) of an eye's centre that misses its pool.
const SLUICE_REACH = .45
// Each circle: centre, radius, the avenue's half-width w, the canals' offset from the centre line and half-width.
const netCircles = [
  { c: [0, 0], r: SEED_R, w: .022, off: .013, half: .0032 },
  ...seedCentres.map(c => ({ c, r: SEED_R, w: .022, off: .013, half: .0032 })),
  { c: [0, 0], r: 2 * SEED_R, w: .024, off: .019, half: .0026 },
  { c: [0, 0], r: OUTER_R, w: .018, off: .0105, half: .0028 },
]
const SLUICE = { w: .014, off: .0068, half: .0022 }
// The irises (pools) the light leaves from: centre and radius.
const irisPools = lensParts.filter(L => L.iris).map(L => ({ c: [L.cu, L.cv], r: L.wid * IRIS_FRACTION }))
// The four spires stand on the centres of the seed circles the river doesn't use, where the four inner eyes point
// (step 5); the four confluences where two seed circles cross at the outer petals' tips (step 6). Each spire is fed
// by a sluice from its eye along the eye's axis to its foot, SPIRE_FOOT km from its centre.
export const SPIRE_SEEDS = [1, 2, 4, 5]
export const CONFLUENCE_ANGLES = [0, 120, 180, 300]
// The academy's parts that carry gnosis (academyMesh's gnosis attribute: part, how far along its climb 0–1, which
// spire or confluence): a confluence's gold and its piers (the light rising from the crossing to the needle), a spire's
// helix (climbing) and its crown (blooming outward).
export const GNOSIS_PART = { none: 0, confluenceGold: 1, confluencePier: 2, helix: 3, crown: 4, woken: 5, vortex: 6 }
// (woken: a building the silver wakes; its "along" is the silver's arrival there in km, silverArrival.)
// A confluence's full height (km): its needle's tip (academyMesh), for the climb's fraction.
const CONFLUENCE_TOP = .556
const SPIRE_FOOT = .075
// The silver capillaries (2026-12-09; the user: "more capillaries spilling out from the confluences… spreading out
// over a wider distance"; then, on the whole: "the spill-over is organic and then gets channeled into the glyphwork,
// the ENTIRE city and all of its architecture is a complicated magic circle"; silver everywhere by the peak, waking
// the structures as it goes). Each confluence spills SPILL_COUNT wandering, branching tendrils from SPILL_START km out,
// kept off the avenues, up to SPILL_LENGTH km long. Where one touches the glyphwork, it catches: the glyphwork is the
// honeycomb of streets between the rosettes (a hexagon round each lattice point, its corners in the triangles
// between three rosettes, HEX_R from each), and the silver runs on through it, beneath the avenues, the eyes and the
// river, until it reaches the ring road. No honeycomb within SILVER_PLAZA of a confluence: its plaza is the spill's.
const SPILL_START = .075, SPILL_LENGTH = .34, SPILL_COUNT = 72
const SILVER_PLAZA = .2
// The glyphwork's line width (km).
const SILVER_LINE = .0034

// Min-heap Dijkstra over adjacency lists ([to, cost] pairs, flat). `start` maps node → initial cost.
function shortestPaths(count, adjacency, start) {
  const best = new Float64Array(count).fill(Infinity)
  const heap = []
  const push = (d, n) => {
    heap.push([d, n])
    let i = heap.length - 1
    while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p }
  }
  const pop = () => {
    const top = heap[0], last = heap.pop()
    if (heap.length) {
      heap[0] = last
      let i = 0
      for (;;) {
        const l = 2 * i + 1, r = l + 1
        let m = i
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r
        if (m === i) break
        ;[heap[m], heap[i]] = [heap[i], heap[m]]; i = m
      }
    }
    return top
  }
  for (const [n, d] of start) if (d < best[n]) { best[n] = d; push(d, n) }
  while (heap.length) {
    const [d, n] = pop()
    if (d > best[n]) continue
    const edges = adjacency[n]
    for (let e = 0; e < edges.length; e += 2) {
      const to = edges[e], nd = d + edges[e + 1]
      if (nd < best[to]) { best[to] = nd; push(nd, to) }
    }
  }
  return best
}

// The network: { circles, sluices: [{ s, dir, len }], cost (per circle sample), maxCost }. Lengths in km from the
// city's centre.
export function gnosisNetwork() {
  const N = NET_SAMPLES, count = netCircles.length * N
  const adjacency = Array.from({ length: count }, () => [])
  const link = (a, b, cost) => { adjacency[a].push(b, cost); adjacency[b].push(a, cost) }
  const nodeAt = (k, x, y) => {
    const { c } = netCircles[k]
    const f = Math.atan2(y - c[1], x - c[0]) / (2 * Math.PI) * N
    return k * N + ((Math.round(f) % N) + N) % N
  }
  netCircles.forEach(({ r }, k) => { for (let j = 0; j < N; j++) link(k * N + j, k * N + (j + 1) % N, 2 * Math.PI * r / N) })
  // Crossings and tangencies.
  for (let k = 0; k < netCircles.length; k++) for (let l = k + 1; l < netCircles.length; l++) {
    const A = netCircles[k], B = netCircles[l]
    const dx = B.c[0] - A.c[0], dy = B.c[1] - A.c[1], d = hyp(dx, dy)
    if (d < 1e-9) continue
    const ux = dx / d, uy = dy / d
    const points = []
    if (Math.abs(d - (A.r + B.r)) < 1e-6 || Math.abs(d - Math.abs(A.r - B.r)) < 1e-6) {
      for (const sgn of [1, -1]) {
        const x = A.c[0] + sgn * A.r * ux, y = A.c[1] + sgn * A.r * uy
        if (Math.abs(hyp(x - B.c[0], y - B.c[1]) - B.r) < 1e-6) points.push([x, y])
      }
    } else if (d < A.r + B.r && d > Math.abs(A.r - B.r)) {
      const along = (d * d + A.r * A.r - B.r * B.r) / (2 * d), h = Math.sqrt(Math.max(0, A.r * A.r - along * along))
      const mx = A.c[0] + along * ux, my = A.c[1] + along * uy
      points.push([mx - h * uy, my + h * ux], [mx + h * uy, my - h * ux])
    }
    for (const [x, y] of points) link(nodeAt(k, x, y), nodeAt(l, x, y), 0)
  }
  // Sources: where circles cross the pools' rims, and sluices from the rims to circles nearby.
  const start = new Map()
  const seed = (n, d) => { if (!(start.get(n) <= d)) start.set(n, d) }
  const sluices = []
  for (const pool of irisPools) {
    netCircles.forEach((C, k) => {
      const dx = pool.c[0] - C.c[0], dy = pool.c[1] - C.c[1], d = hyp(dx, dy)
      const gap = Math.abs(d - C.r)
      if (gap < pool.r) {
        // The circle crosses the pool: it enters at the two points where it meets the rim.
        const along = (d * d + C.r * C.r - pool.r * pool.r) / (2 * d), h = Math.sqrt(Math.max(0, C.r * C.r - along * along))
        const ux = dx / d, uy = dy / d, mx = C.c[0] + along * ux, my = C.c[1] + along * uy
        seed(nodeAt(k, mx - h * uy, my + h * ux), 0)
        seed(nodeAt(k, mx + h * uy, my - h * ux), 0)
      } else if (gap < SLUICE_REACH) {
        const px = C.c[0] + C.r * dx / d, py = C.c[1] + C.r * dy / d
        const ex = px - pool.c[0], ey = py - pool.c[1], el = hyp(ex, ey)
        const dir = [ex / el, ey / el], len = el - pool.r
        // Only to the nearest avenue that way: none that would cross another circle on its way.
        const sx = pool.c[0] + dir[0] * pool.r, sy = pool.c[1] + dir[1] * pool.r
        const crosses = netCircles.some((O, m) => {
          if (m === k) return false
          const side = t => hyp(sx + dir[0] * len * t - O.c[0], sy + dir[1] * len * t - O.c[1]) - O.r
          let last = side(0)
          for (let q = 1; q <= 32; q++) { const now = side(q / 32); if (now * last < 0) return true; last = now }
          return false
        })
        if (crosses) return
        sluices.push({ s: [pool.c[0] + dir[0] * pool.r, pool.c[1] + dir[1] * pool.r], dir, len })
        seed(nodeAt(k, px, py), len)
      }
    })
  }
  const cost = shortestPaths(count, adjacency, start)
  let maxCost = 0
  for (const v of cost) if (v < Infinity && v > maxCost) maxCost = v
  // When the front reaches each confluence: the least arrival among the circles through it.
  const confluences = CONFLUENCE_ANGLES.map(a => {
    const x = SEED_R * Math.sqrt(3) * Math.cos(a * deg), y = SEED_R * Math.sqrt(3) * Math.sin(a * deg)
    let arrive = Infinity
    netCircles.forEach((C, k) => { if (Math.abs(hyp(x - C.c[0], y - C.c[1]) - C.r) < 1e-6) arrive = Math.min(arrive, cost[nodeAt(k, x, y)]) })
    return { x, y, arrive }
  })
  // The spires' sluices, from each inner eye's pool rim along its axis to the spire's foot (filled later, by the
  // spires' own clock, not the front).
  const spires = SPIRE_SEEDS.map(i => {
    const [x, y] = seedCentres[i], l = hyp(x, y), dir = [x / l, y / l]
    const pool = irisPools.find(P => Math.abs(P.c[0] - x / 2) < 1e-9 && Math.abs(P.c[1] - y / 2) < 1e-9)
    const s0 = l / 2 + pool.r
    return { x, y, sluice: { s: [dir[0] * s0, dir[1] * s0], dir, len: l - SPIRE_FOOT - s0 } }
  })
  return { circles: netCircles, sluices, cost, maxCost, confluences, spires }
}

// A small deterministic generator (mulberry32), so the capillaries are the same on every machine.
function seededRandom(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
// The silver network: { nodes (x, y pairs), edges ([a, b] node pairs, drawn), cost (per node: km from the
// confluence along spill and glyphwork), spill (segments [ax, ay, bx, by, along at a, along at b, width]), maxCost }.
// Lengths in km from the city's centre. Computed once per site.
const silverCache = new Map()
export function silverNetwork(key = "near") {
  if (silverCache.has(key)) return silverCache.get(key)
  const { radius } = cityCircle(key)
  const inner = radius - RING_IN - RING_WIDTH / 2 - .015
  const S = ROSETTE_SPACING, hexR = S / Math.sqrt(3)
  const a1 = [S * Math.cos(30 * deg), S * Math.sin(30 * deg)], a2 = [0, S]
  const confluences = CONFLUENCE_ANGLES.map(a => [SEED_R * Math.sqrt(3) * Math.cos(a * deg), SEED_R * Math.sqrt(3) * Math.sin(a * deg)])
  // The honeycomb's corners and streets, deduplicated.
  const ids = new Map(), xs = [], ys = []
  const nodeId = (x, y) => {
    const k = Math.round(x * 2000) + "," + Math.round(y * 2000)
    let id = ids.get(k)
    if (id === undefined) { id = xs.length; ids.set(k, id); xs.push(x); ys.push(y) }
    return id
  }
  const edgeKeys = new Set(), edges = []
  const n = Math.ceil(radius / (S * .8)) + 2
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const px = i * a1[0] + j * a2[0], py = i * a1[1] + j * a2[1]
    if (hyp(px, py) > inner + hexR) continue
    for (let k = 0; k < 6; k++) {
      const ax = px + hexR * Math.cos(k * 60 * deg), ay = py + hexR * Math.sin(k * 60 * deg)
      const bx = px + hexR * Math.cos((k + 1) * 60 * deg), by = py + hexR * Math.sin((k + 1) * 60 * deg)
      if (hyp(ax, ay) > inner || hyp(bx, by) > inner) continue
      const mx = (ax + bx) / 2, my = (ay + by) / 2
      if (confluences.some(([cx, cy]) => hyp(mx - cx, my - cy) < SILVER_PLAZA)) continue
      const a = nodeId(ax, ay), b = nodeId(bx, by)
      const key2 = a < b ? a + ":" + b : b + ":" + a
      if (edgeKeys.has(key2)) continue
      edgeKeys.add(key2)
      edges.push([a, b])
    }
  }
  const count = xs.length
  const adjacency = Array.from({ length: count }, () => [])
  for (const [a, b] of edges) { const l = hyp(xs[a] - xs[b], ys[a] - ys[b]); adjacency[a].push(b, l); adjacency[b].push(a, l) }
  // The spill: tendrils wander out from each confluence until they catch on a street.
  const onAvenue = (x, y) => netCircles.some(C => Math.abs(hyp(x - C.c[0], y - C.c[1]) - C.r) < C.w + .006)
  const start = new Map()
  const seed = (id, d) => { if (!(start.get(id) <= d)) start.set(id, d) }
  const spill = []
  confluences.forEach(([cx, cy], index) => {
    const random = seededRandom(9137 + index * 7919)
    const near = edges.filter(([a, b]) => hyp((xs[a] + xs[b]) / 2 - cx, (ys[a] + ys[b]) / 2 - cy) < SPILL_START + SPILL_LENGTH + .2)
    const catchAt = (x, y) => {
      for (const [a, b] of near) {
        const dx = xs[b] - xs[a], dy = ys[b] - ys[a], l2 = dx * dx + dy * dy
        const t = clamp(((x - xs[a]) * dx + (y - ys[a]) * dy) / l2, 0, 1)
        if (hyp(x - xs[a] - t * dx, y - ys[a] - t * dy) < .005) return [a, b, t]
      }
      return null
    }
    const step = .004
    const grow = (x, y, heading, along, limit, width, depth) => {
      let turn = (random() - .5) * .5
      while (along < limit) {
        turn = turn * .85 + (random() - .5) * .35
        heading += turn
        // Kept roughly outward: drawn back if it turns toward the confluence.
        const out = Math.atan2(y - cy, x - cx)
        let off = Math.atan2(Math.sin(heading - out), Math.cos(heading - out))
        if (Math.abs(off) > 1.2) heading = out + Math.sign(off) * 1.2
        const nx = x + step * Math.cos(heading), ny = y + step * Math.sin(heading)
        if (onAvenue(nx, ny) || hyp(nx, ny) > inner) return
        const w = width * (1 - .55 * (along - SPILL_START) / SPILL_LENGTH)
        spill.push([x, y, nx, ny, along, along + step, w])
        x = nx; y = ny; along += step
        const caught = catchAt(x, y)
        if (caught) {
          // Channelled into the glyphwork at both ends of the street it touched.
          const [a, b, t] = caught, l = Math.sqrt((xs[b] - xs[a]) ** 2 + (ys[b] - ys[a]) ** 2)
          seed(a, along + t * l); seed(b, along + (1 - t) * l)
          return
        }
        if (depth < 2 && random() < .06) grow(x, y, heading + (random() < .5 ? -1 : 1) * (.5 + .4 * random()), along, along + (limit - along) * (.45 + .35 * random()), w * .7, depth + 1)
      }
    }
    for (let k = 0; k < SPILL_COUNT; k++) {
      const a = (k + random() * .7) / SPILL_COUNT * 2 * Math.PI
      const x = cx + SPILL_START * Math.cos(a), y = cy + SPILL_START * Math.sin(a)
      if (onAvenue(x, y)) continue
      grow(x, y, a, SPILL_START, SPILL_START + SPILL_LENGTH * (.6 + .4 * random()), .0036, 0)
    }
  })
  const cost = shortestPaths(count, adjacency, start)
  let maxCost = 0
  for (const s0 of spill) maxCost = Math.max(maxCost, s0[5])
  for (const v of cost) if (v < Infinity) maxCost = Math.max(maxCost, v)
  const nodes = new Float64Array(count * 2)
  for (let k = 0; k < count; k++) { nodes[2 * k] = xs[k]; nodes[2 * k + 1] = ys[k] }
  const network = { nodes, edges, cost, spill, maxCost }
  silverCache.set(key, network)
  return network
}
// When the silver reaches (x, y) (km from the city's centre): its nearest honeycomb corner's arrival.
// (The corners are bucketed in a grid of SILVER_CELL km, searched outward ring by ring: a building's nearest corner is
// at most a street away, so this looks at a handful instead of all of them.)
const SILVER_CELL = .2
const silverGrids = new Map()
export function silverArrival(x, y, site = "near") {
  const { nodes, cost } = silverNetwork(site)
  let silverGrid = silverGrids.get(site)
  if (!silverGrid) {
    silverGrid = new Map()
    silverGrids.set(site, silverGrid)
    for (let k = 0; k < cost.length; k++) {
      if (!(cost[k] < Infinity)) continue
      const key = Math.floor(nodes[2 * k] / SILVER_CELL) + "," + Math.floor(nodes[2 * k + 1] / SILVER_CELL)
      if (!silverGrid.has(key)) silverGrid.set(key, [])
      silverGrid.get(key).push(k)
    }
  }
  const ci = Math.floor(x / SILVER_CELL), cj = Math.floor(y / SILVER_CELL)
  let best = Infinity, arrive = Infinity
  for (let ring = 0; ring < 40; ring++) {
    for (let i = ci - ring; i <= ci + ring; i++) for (let j = cj - ring; j <= cj + ring; j++) {
      if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== ring) continue
      for (const k of silverGrid.get(i + "," + j) ?? []) {
        const d = (nodes[2 * k] - x) ** 2 + (nodes[2 * k + 1] - y) ** 2
        if (d < best) { best = d; arrive = cost[k] }
      }
    }
    // Anything in a ring further out is at least `ring` cells away.
    if (best < (ring * SILVER_CELL) ** 2) break
  }
  return arrive
}

// The network's textures, over the floor's square (texel layout as cityFloorTexture): `masks` RGBA8 (R the canals,
// G the glow on the avenue round them, B the silver (the spill and the glyphwork), A unused; mipmapped in the
// shader) and `distance` RGBA8 (read texel-exact). RG (high byte then low): below SPIRE_CODE the canals' arrival
// distance in km over `scale`; from SPIRE_CODE, a spire's sluice (SPIRE_CODE + spire · SPIRE_SPAN + the fraction
// along it · (SPIRE_SPAN − 1)); 65535 where no channel is near. BA likewise: the silver's arrival over `silverScale`,
// 65535 where none is near. Each is spread a little past its lines (the nearest one's), so a mipmapped line never
// reads an empty distance at a distance.
export const SPIRE_CODE = 50000, SPIRE_SPAN = 3000
export function cityGnosisTexture(key = "near", size = 2048) {
  const style = surfaceTerrainStyles[key]
  const { east, north, radius } = cityCircle(key)
  const river = style.river
  const half = river ? river.width / 2 : 0
  const segments = river ? riverSegments(river, { east, north, radius }) : []
  const { circles, sluices, cost, maxCost, spires } = gnosisNetwork()
  const scale = maxCost + SLUICE_REACH
  const N = NET_SAMPLES
  const masks = new Uint8Array(size * size * 4)
  const distance = new Uint8Array(size * size * 4)
  const texel = 2 * radius / size, edge = texel * .75
  const REACH = .12
  const netCode = d => Math.min(SPIRE_CODE - 1, Math.round(d / scale * (SPIRE_CODE - 1)))
  const canalAt = (a, off, h) => 1 - smooth(h - edge, h + edge, Math.abs(a - off))
  const glowAt = (a, w) => 1 - smooth(w * .5, w * 1.5, a)
  for (let j = 0; j < size; j++) {
    const v = -radius + (j + .5) * texel
    for (let i = 0; i < size; i++) {
      const u = -radius + (i + .5) * texel
      const o = j * size + i
      let canal = 0, glow = 0, nearest = REACH, code = 65535
      for (let k = 0; k < circles.length; k++) {
        const C = circles[k]
        const du = u - C.c[0], dv = v - C.c[1]
        const a = Math.abs(hyp(du, dv) - C.r)
        if (a > REACH) continue
        canal = Math.max(canal, canalAt(a, C.off, C.half))
        glow = Math.max(glow, glowAt(a, C.w))
        if (a < nearest) {
          const f = ((Math.atan2(dv, du) / (2 * Math.PI) * N) % N + N) % N
          const j0 = Math.floor(f) % N, j1 = (j0 + 1) % N, t = f - Math.floor(f)
          const c0 = cost[k * N + j0], c1 = cost[k * N + j1]
          if (c0 < Infinity && c1 < Infinity) { nearest = a; code = netCode(c0 + (c1 - c0) * t) }
        }
      }
      for (let k = 0; k < sluices.length; k++) {
        const S = sluices[k]
        const ru = u - S.s[0], rv = v - S.s[1]
        const t = ru * S.dir[0] + rv * S.dir[1]
        if (t < -REACH || t > S.len + REACH) continue
        const n = Math.abs(ru * S.dir[1] - rv * S.dir[0])
        if (n > REACH) continue
        // Along the sluice, faded at its ends (it starts at the pool's rim and ends in the avenue).
        const inLength = smooth(-edge, edge, t) * (1 - smooth(S.len - edge, S.len + edge, t))
        canal = Math.max(canal, canalAt(n, SLUICE.off, SLUICE.half) * inLength)
        glow = Math.max(glow, glowAt(n, SLUICE.w) * inLength)
        const off = Math.hypot(n, Math.max(0, -t, t - S.len))
        if (off < nearest) { nearest = off; code = netCode(clamp(t, 0, S.len)) }
      }
      // The spires' sluices: twin canals too, their own code.
      for (let k = 0; k < spires.length; k++) {
        const S = spires[k].sluice
        const ru = u - S.s[0], rv = v - S.s[1]
        const t = ru * S.dir[0] + rv * S.dir[1]
        if (t < -REACH || t > S.len + REACH) continue
        const n = Math.abs(ru * S.dir[1] - rv * S.dir[0])
        if (n > REACH) continue
        const inLength = smooth(-edge, edge, t) * (1 - smooth(S.len - edge, S.len + edge, t))
        canal = Math.max(canal, canalAt(n, SLUICE.off, SLUICE.half) * inLength)
        glow = Math.max(glow, glowAt(n, SLUICE.w) * inLength)
        const off = Math.hypot(n, Math.max(0, -t, t - S.len))
        if (off < nearest) { nearest = off; code = SPIRE_CODE + k * SPIRE_SPAN + Math.round(clamp(t / S.len, 0, 1) * (SPIRE_SPAN - 1)) }
      }
      if (canal > 0 || glow > 0) {
        // None inside the pools (the eyes' own light) or under the river and its pools.
        let keep = 1
        for (const P of irisPools) keep *= smooth(P.r - edge, P.r + .004, hyp(u - P.c[0], v - P.c[1]))
        for (const [cu, cv, pr] of sigilPools) keep *= smooth(pr + .01, pr + .02, hyp(u - cu, v - cv))
        if (river && keep > 0) keep *= smooth(half + .006, half + .014, riverDistance(segments, u + east, v + north))
        canal *= keep; glow *= keep
      }
      masks[o * 4] = Math.round(255 * canal)
      masks[o * 4 + 1] = Math.round(255 * glow)
      const q = code
      distance[o * 4] = q >> 8
      distance[o * 4 + 1] = q & 255
      distance[o * 4 + 2] = 255
      distance[o * 4 + 3] = 255
    }
  }
  // The silver, stamped over a few texels each: B its strength, BA of the distance its arrival (the nearest line's).
  const silver = silverNetwork(key)
  const silverScale = silver.maxCost + .05
  const silverBest = new Float32Array(size * size).fill(Infinity)
  // The glyphwork runs beneath the avenues, eyes, pools, river and the landmarks' plazas (drawn only between them).
  const landmarkPlazas = [...SPIRE_SEEDS.map(i => [...seedCentres[i], .12]), [...seedCentres[0], .45], [...seedCentres[3], .45]]
  const silverShows = (u, v) => {
    for (const C of netCircles) if (Math.abs(hyp(u - C.c[0], v - C.c[1]) - C.r) < C.w + .004) return 0
    for (const L of lensParts) {
      const du = u - L.cu, dv = v - L.cv
      if (du * du + dv * dv > L.reach2) continue
      const t = (du * L.ca + dv * L.sa) / L.half
      if (t >= 1.02 || t <= -1.02) continue
      if ((1 - t * t) * L.wid / 2 - Math.abs(-du * L.sa + dv * L.ca) > -.004) return 0
    }
    for (const [cu, cv, pr] of [...sigilPools, ...landmarkPlazas]) if (hyp(u - cu, v - cv) < pr + .01) return 0
    if (river && riverDistance(segments, u + east, v + north) < half + .016) return 0
    return 1
  }
  const stamp = (ax, ay, bx, by, la, lb, w, check) => {
    const reach = w / 2 + 2.5 * texel
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - reach + radius) / texel)), i1 = Math.min(size - 1, Math.ceil((Math.max(ax, bx) + reach + radius) / texel))
    const j0 = Math.max(0, Math.floor((Math.min(ay, by) - reach + radius) / texel)), j1 = Math.min(size - 1, Math.ceil((Math.max(ay, by) + reach + radius) / texel))
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const u = -radius + (i + .5) * texel, v = -radius + (j + .5) * texel
      const t = clamp(((u - ax) * dx + (v - ay) * dy) / l2, 0, 1)
      const d = hyp(u - ax - t * dx, v - ay - t * dy)
      if (d > reach) continue
      const o = j * size + i
      const strength = Math.round(255 * (1 - smooth(w / 2 - edge, w / 2 + edge, d)) * (check ? silverShows(u, v) : 1))
      if (strength > masks[o * 4 + 2]) masks[o * 4 + 2] = strength
      if (d < silverBest[o]) {
        silverBest[o] = d
        const q = Math.min(65534, Math.round((la + (lb - la) * t) / silverScale * 65534))
        distance[o * 4 + 2] = q >> 8
        distance[o * 4 + 3] = q & 255
      }
    }
  }
  for (const [ax, ay, bx, by, la, lb, w] of silver.spill) stamp(ax, ay, bx, by, la, lb, w, false)
  const { nodes, edges, cost: arrive } = silver
  for (const [a, b] of edges) {
    if (!(arrive[a] < Infinity && arrive[b] < Infinity)) continue
    // A street's arrival runs from its nearer corner; where both ends arrive together the middle is last.
    const ax = nodes[2 * a], ay = nodes[2 * a + 1], bx = nodes[2 * b], by = nodes[2 * b + 1]
    const l = hyp(bx - ax, by - ay), meet = clamp((arrive[b] - arrive[a] + l) / 2, 0, l)
    const mx = ax + (bx - ax) * meet / l, my = ay + (by - ay) * meet / l
    stamp(ax, ay, mx, my, arrive[a], arrive[a] + meet, SILVER_LINE, true)
    stamp(mx, my, bx, by, arrive[b] + (l - meet), arrive[b], SILVER_LINE, true)
  }
  return { size, masks, distance, scale, maxCost, silverScale }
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
    const spire = SPIRE_SEEDS.indexOf(i)
    for (const strand of [0, 1, 2]) {
      const path = []
      for (let k = 0; k <= 240; k++) {
        const t = k / 240, a = strand * 2 * Math.PI / 3 + i + t * 2.75 * 2 * Math.PI
        const r = .066 - .036 * t + .03 * smooth(.8, 1, t)
        path.push([cx + r * Math.cos(a) + east, cy + r * Math.sin(a) + north, .02 + (top - .04) * t, 1 + 1.6 * smooth(.78, 1, t) ** 1.5])
      }
      // The climb (gnosis): how far up the helix each point is.
      spirals.push({ path, width: .01, thickness: .014, flange: true, gnosis: { type: GNOSIS_PART.helix, index: spire, along: path.map((_, k) => k / 240) } })
    }
    // The flower: petal loops, each out along one edge and back along the other.
    for (const [count, length, rise, lift, spread, offset] of [[12, .21, .1, 0, .11, 0], [8, .12, .09, .035, .17, .4]]) {
      for (let k = 0; k < count; k++) {
        const a0 = (k + offset) / count * 2 * Math.PI + i
        const path = [], alongs = []
        for (let m = 0; m <= 60; m++) {
          const u = m / 60, along = u < .5 ? 2 * u : 2 - 2 * u, side = u < .5 ? -1 : 1
          const a = a0 + side * spread * Math.sin(Math.PI * along)
          const r = .028 + length * along
          const z = top - .01 + lift + rise * Math.sin(Math.PI * along * .8) - .04 * along * along
          path.push([cx + r * Math.cos(a) + east, cy + r * Math.sin(a) + north, z, 1])
          alongs.push(along)
        }
        // The bloom (gnosis) opens outward along each petal from the crown's heart.
        spirals.push({ path, width: .005, thickness: .005, flange: false, gnosis: { type: GNOSIS_PART.crown, index: spire, along: alongs } })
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
      // (gnosis: the vortex flares as it eats the filigree; `along` is how far up its ribbon.)
      spirals.push({ path, width: .022, thickness: .007, flange: false, gnosis: { type: GNOSIS_PART.vortex, index: i === 0 ? 0 : 1, along: path.map((_, k) => k / 300) } })
    }
  }
  return spirals
}

// The academy as one mesh: each part a stack of `steps` boxes, each narrower, the last a short crown (stepped
// setbacks), flat-shaded. Per vertex: kind (0 spire, 1 obelisk, 2 core, 3 petal, 4 tower) + 10·tone + 100 on a crown (the top
// step of a stepped part; 4 is a tower rosette's skyscraper, 5 a gold spiral, 6 a confluence). z is height above the city floor (km); the shader adds the floor's level relative to the eye.
export function academyMesh(key = "near") {
  const KIND = { spire: 0, obelisk: 1, core: 2, petal: 3, tower: 4, spiral: 5, confluence: 6 }
  const positions = [], normals = [], kinds = [], gnosis = [], indices = []
  // The gnosis attribute for the next vertices: [part, along (or −1: the height over CONFLUENCE_TOP), index].
  let part = [GNOSIS_PART.none, 0, 0]
  const box = (cx, cy, a, len, dep, z0, z1, kind) => {
    const c = Math.cos(a), s = Math.sin(a)
    const corner = (u, v) => [cx + u * c - v * s, cy + u * s + v * c]
    const hl = len / 2, hd = dep / 2
    const q = [corner(-hl, -hd), corner(hl, -hd), corner(hl, hd), corner(-hl, hd)]
    const face = (pts, n) => {
      const base = positions.length / 3
      for (const p of pts) {
        positions.push(...p); normals.push(...n); kinds.push(kind)
        gnosis.push(part[0], part[1] < 0 ? Math.min(1, p[2] / CONFLUENCE_TOP) : part[1], part[2])
      }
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
  // `along`: the gnosis climb at the quad's two ends (its vertices go end, other end, other end, end).
  const quad = (a, b, c, d, n, kind, along = [0, 0]) => {
    const base = positions.length / 3
    const at = [along[0], along[1], along[1], along[0]]
    ;[a, b, c, d].forEach((p, k) => { positions.push(...p); normals.push(...n); kinds.push(kind); gnosis.push(part[0], at[k], part[2]) })
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  for (const { path, width, thickness, flange, gnosis: g } of academySpirals(key)) {
    part = g ? [g.type, 0, g.index] : [GNOSIS_PART.none, 0, 0]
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
      const along = g ? [g.along[k], g.along[k + 1]] : [0, 0]
      quad(A[1], B[1], B[2], A[2], out, KIND.spiral, along)
      quad(A[3], B[3], B[0], A[0], neg(out), KIND.spiral, along)
      quad(A[2], B[2], B[3], A[3], up, KIND.spiral, along)
      quad(A[0], B[0], B[1], A[1], neg(up), KIND.spiral, along)
    }
  }
  part = [GNOSIS_PART.none, 0, 0]
  const centre = cityCircle(key)
  for (const p of academyParts(key)) {
    part = ["core", "petal", "tower", "obelisk"].includes(p.kind) ? [GNOSIS_PART.woken, silverArrival(p.x - centre.east, p.y - centre.north, key), 0] : [GNOSIS_PART.none, 0, 0]
    if (p.kind === "confluence") {
      const index = CONFLUENCE_ANGLES.findIndex(a => Math.abs(Math.cos(a * deg) - Math.cos(p.angle)) < 1e-9 && Math.abs(Math.sin(a * deg) - Math.sin(p.angle)) < 1e-9)
      const gold = [GNOSIS_PART.confluenceGold, -1, index], stone = [GNOSIS_PART.confluencePier, -1, index]
      // (Revised: "more ornate and tall and filigree".) Four tall piers with gold caps over the crossing, linked by
      // beams; above them an openwork stepped spire of gold square frames narrowing upward, tied by corner rods, a ring
      // turned 45°, four pinnacles on the piers, and a gold needle.
      const c = Math.cos(p.angle), s = Math.sin(p.angle)
      const at = (u, v) => [p.x + u * c - v * s, p.y + u * s + v * c]
      const GOLD_KIND = KIND.confluence + 100
      const h = p.length / 2, pier = .03, pierTop = .17
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const [x, y] = at(u * (h - pier / 2), v * (h - pier / 2))
        part = stone
        box(x, y, p.angle, pier, pier, 0, pierTop, KIND.confluence)
        part = gold
        box(x, y, p.angle, pier * 1.3, pier * 1.3, pierTop, pierTop + .008, GOLD_KIND)
        box(x, y, p.angle, .01, .01, pierTop + .008, pierTop + .1, GOLD_KIND)   // pinnacle
      }
      // Beams between the piers' heads.
      for (const [u, v, a] of [[0, -1, 0], [0, 1, 0], [-1, 0, 90], [1, 0, 90]]) {
        const [x, y] = at(u * (h - pier / 2), v * (h - pier / 2))
        part = stone
        box(x, y, p.angle + a * deg, p.length - pier, .014, pierTop - .022, pierTop, KIND.confluence)
      }
      part = gold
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
  return { positions: new Float32Array(positions), normals: new Float32Array(normals), kinds: new Float32Array(kinds), gnosis: new Float32Array(gnosis), indices: new Uint32Array(indices) }
}

// Synydron's city textures from the offline bake (scripts/lib/city-bake.mjs): four opaque RGB images, decoded as RGBA
// (alpha ignored; opaque images decode byte-exact everywhere, where the canvas would premultiply a real alpha): the
// floor's colours (its rim alpha recomputed here, exactly as cityFloorTexture makes it), the masks (canal, glow,
// silver), and the canal and silver distances (high byte, low byte). `meta` is the bake's city-textures.json. Returns
// { texture, gnosis } as cityFloorTexture and cityGnosisTexture would.
export function assembleCityTextures({ floor, masks, canals, silver }, meta, key = "near") {
  const size = meta.size, n = size * size
  const { east, north, radius } = cityCircle(key)
  const texel = 2 * radius / size
  const data = new Uint8Array(n * 4), maskData = new Uint8Array(n * 4), distance = new Uint8Array(n * 4)
  for (let j = 0; j < size; j++) {
    const y = north - radius + (j + .5) * texel
    for (let i = 0; i < size; i++) {
      const x = east - radius + (i + .5) * texel
      const o = (j * size + i) * 4
      const r = hyp(x - east, y - north)
      const inside = 1 - smooth(radius - texel, radius, r)
      data[o] = floor[o]; data[o + 1] = floor[o + 1]; data[o + 2] = floor[o + 2]
      data[o + 3] = Math.round(255 * inside)
      maskData[o] = masks[o]; maskData[o + 1] = masks[o + 1]; maskData[o + 2] = masks[o + 2]
      distance[o] = canals[o]; distance[o + 1] = canals[o + 1]; distance[o + 2] = silver[o]; distance[o + 3] = silver[o + 1]
    }
  }
  return {
    texture: { size, data },
    gnosis: { size, masks: maskData, distance, scale: meta.scale, maxCost: meta.maxCost, silverScale: meta.silverScale },
  }
}
