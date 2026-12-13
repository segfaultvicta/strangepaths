// Bakes Theoria's massif (2026-12-13, the Theoria pass: the terrain): the land round the summit in real kilometres, as
// Synydron's land is baked (scripts/lib/land-bake.mjs), with ice. A raw shape first: the summit a pyramid where three
// arêtes meet (the main ridge out to the north-north-east, stepping down to the highland range; one toward the Alsos;
// one to the south-east), satellite peaks, deep low ground toward the Alsos (west, the wet side) and a high, dry
// plateau on the far side. Then rain: streams cut it (stream-power erosion, draining off the map's edges). Then ice:
// snow gathers above the snowline (lower on the wet side), flows down the drainage as glaciers, and the glaciers carve
// their valleys into troughs.
// The procedural bake (bakeMassif) was superseded the same day by real elevation data composed into the plan's land
// (bakeComposedMassif, bakeTheoria: user decision 2026-12-13, the procedural one read as soft hills).
import { clamp, mix, smooth, noise } from "../../js/oikoumene/sim/maths.js"
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { encodeMassifHeight, encodeIceRiver, MASSIF_ICE, MASSIF_FAR_REACH, RIVER_RANGE } from "../../js/oikoumene/sim/massif.js"

export const MASSIF = {
  reach: 48,          // km from the summit to the map's edge
  summit: 8.36,       // km (the world map's height at the summit)
  // The arêtes: bearing (°), and the crest's height (km) at distances (km) along it.
  ridges: [
    { bearing: 24, crest: [[0, 8.36], [3, 7.9], [6, 7.55], [9, 7.75], [13, 7.1], [18, 7.35], [24, 6.7], [31, 6.9], [40, 6.3], [52, 6.1]], bend: 6 },
    { bearing: 252, crest: [[0, 8.36], [2.5, 7.6], [6, 6.6], [10, 6.0], [16, 5.1], [24, 4.0], [34, 3.0], [52, 2.0]], bend: 9 },
    { bearing: 148, crest: [[0, 8.36], [2.5, 7.9], [5, 8.0], [8, 7.2], [14, 6.4], [22, 5.8], [32, 5.3], [52, 4.8]], bend: 7 },
  ],
  // Satellite peaks: bearing, km out, height (km), reach of its own spurs (km).
  peaks: [[195, 9, 7.45, 4], [300, 12, 7.1, 4], [70, 14, 7.2, 5], [118, 19, 6.9, 4], [340, 22, 6.8, 4], [225, 21, 6.2, 4], [40, 34, 7.0, 5], [270, 30, 5.6, 4], [165, 30, 6.3, 4]],
  // The ground far from the ridges: low toward the Alsos (west), a high plateau beyond (east).
  low: 1.1, plateau: 4.7, divide: 24,     // the divide's bearing (the main ridge's)
  // The snowline (km): on the wet (Alsos) side and the dry side.
  snowline: [5.35, 5.85],
}

const rad = Math.PI / 180
const ridgeNoise = (x, y) => 1 - Math.abs(2 * noise(x, y) - 1)
function rough(x, y, coarsest, finest) {
  let sum = 0, size = coarsest, weight = 1
  for (let k = 0; size > finest; k++, size /= 1.9, weight *= .56) {
    const c = Math.cos(k * 1.1 + .4), s = Math.sin(k * 1.1 + .4)
    sum += weight * (noise((x * c - y * s) / size + k * 7.3, (x * s + y * c) / size - k * 4.1) - .5)
  }
  return sum
}
function scatter(n, seed) {
  const out = new Float32Array(n)
  let a = seed >>> 0
  for (let i = 0; i < n; i++) { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; out[i] = ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  return out
}
const along = (crest, d) => {
  for (let k = 1; k < crest.length; k++) if (d <= crest[k][0]) {
    const [d0, h0] = crest[k - 1], [d1, h1] = crest[k], t = (d - d0) / (d1 - d0)
    return mix(h0, h1, t * t * (3 - 2 * t))
  }
  return crest.at(-1)[1]
}

// How far east of the divide (km, signed: positive on the dry side), for the base and the snowline.
const dryness = (x, y) => {
  const b = MASSIF.divide * rad
  return x * Math.cos(b) - y * Math.sin(b)
}
export const snowlineAt = (x, y) => mix(MASSIF.snowline[0], MASSIF.snowline[1], smooth(-30, 30, dryness(x, y)))

// The raw massif (km) at (x east, y north) km from the summit.
function rawMassif(x, y) {
  const side = dryness(x, y)
  let h = mix(MASSIF.low, MASSIF.plateau, smooth(-8, 30, side)) + rough(x, y, 14, .6) * .9
  // Each arête: its crest along a wandering line, falling away steeply (steeper high up) to either side.
  const raise = (crest, d, off, spread) => {
    const top = along(crest, d)
    const fall = top - h
    if (fall <= 0) return
    // Narrow near the top (a pyramid, not a dome), spreading lower down.
    const w = spread * mix(.35, 1.2, smooth(0, 22, d))
    const t = Math.abs(off) / w
    h = Math.max(h, h + fall * Math.exp(-(t ** 1.15)))
  }
  for (const [k, r] of MASSIF.ridges.entries()) {
    const b = r.bearing * rad, ax = Math.sin(b), ay = Math.cos(b)
    const d = x * ax + y * ay
    if (d < -2) continue
    // The crest line wanders side to side.
    const off = (x * ay - y * ax) - r.bend * (noise(d / 11 + k * 5.1, k) - .5) * smooth(0, 8, d)
    raise(r.crest, Math.max(d, 0), off + (d < 0 ? -d * 3 : 0), 3.2 + 2.4 * ridgeNoise(d / 6 + k, k * 2.3))
  }
  for (const [k, [bearing, at, top, spur]] of MASSIF.peaks.entries()) {
    const px = at * Math.sin(bearing * rad), py = at * Math.cos(bearing * rad), dx = x - px, dy = y - py
    const d = Math.hypot(dx, dy), around = Math.atan2(dx, dy)
    // Three or four spurs of its own, so it stands as a pyramid, not a cone.
    const arms = Math.max(0, Math.cos((around + k * 1.7) * (3 + (k % 2))))
    const crest = [[0, top], [spur, top - 1.2 - .5 * (1 - arms)], [spur * 3, top - 3.2]]
    raise(crest, d * 2.2, d * (1 - arms) * .9, 1.4 + 1.6 * arms)
  }
  // Rock everywhere: rough down to a few hundred metres, more on the high ground.
  h += rough(x + 30, y - 11, 4, .25) * mix(.25, .6, smooth(3, 7, h))
  return h
}

const NEIGHBOURS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]]
function drain(height, fixed, size, texel, wander) {
  const n = size * size, to = new Int32Array(n).fill(-1), order = new Int32Array(n), filled = Float64Array.from(height), heap = new Int32Array(n + 1)
  let count = 0, done = 0
  const push = o => { let i = ++count; while (i > 1 && filled[heap[i >> 1]] > filled[o]) { heap[i] = heap[i >> 1]; i >>= 1 } heap[i] = o }
  const pop = () => {
    const top = heap[1], last = heap[count--]
    let i = 1
    for (;;) { let c = 2 * i; if (c > count) break; if (c < count && filled[heap[c + 1]] < filled[heap[c]]) c++; if (filled[heap[c]] >= filled[last]) break; heap[i] = heap[c]; i = c }
    heap[i] = last
    return top
  }
  const seen = new Uint8Array(n)
  for (let o = 0; o < n; o++) if (fixed[o]) { seen[o] = 1; to[o] = o; push(o) }
  while (count) {
    const o = pop(), i = o % size, j = (o / size) | 0
    order[done++] = o
    for (const [di, dj] of NEIGHBOURS) {
      const a = i + di, b = j + dj
      if (a < 0 || b < 0 || a >= size || b >= size) continue
      const p = b * size + a
      if (seen[p]) continue
      seen[p] = 1
      to[p] = o
      if (filled[p] <= filled[o]) filled[p] = filled[o] + 1e-6
      push(p)
    }
  }
  for (let o = 0; o < n; o++) {
    if (fixed[o]) continue
    const i = o % size, j = (o / size) | 0
    let best = 0
    for (const [di, dj, length] of NEIGHBOURS) {
      const a = i + di, b = j + dj
      if (a < 0 || b < 0 || a >= size || b >= size) continue
      const p = b * size + a, slope = (filled[o] - filled[p]) / length * (.45 + wander[(o * 8 + di * 3 + dj + 4) % wander.length])
      if (slope > best) { best = slope; to[o] = p }
    }
  }
  order.subarray(0, done).sort((a, b) => filled[a] - filled[b])
  const area = new Float64Array(n).fill(texel * texel)
  for (let k = done - 1; k >= 0; k--) { const o = order[k]; if (!fixed[o]) area[to[o]] += area[o] }
  return { to, order: order.subarray(0, done), area, filled }
}
function wear(height, fixed, size, texel, rounds, strength, creep, rock) {
  let last = null
  for (let round = 0; round < rounds; round++) {
    last = drain(height, fixed, size, texel, scatter(1 << 20 | 7, 91 + round * 131 + size))
    const { to, order, area, filled } = last
    for (const o of order) {
      if (fixed[o]) continue
      const p = to[o], step = Math.abs(p - o) === 1 || Math.abs(p - o) === size ? texel : texel * Math.SQRT2
      const cut = strength * Math.sqrt(area[o]) / step
      height[o] = (filled[o] + cut * height[p]) / (1 + cut)
    }
    // Slopes creep, but high rock keeps its edges.
    const before = Float32Array.from(height), k = Math.min(.2, creep / (texel * texel))
    for (let j = 1; j < size - 1; j++) for (let i = 1; i < size - 1; i++) {
      const o = j * size + i
      if (!fixed[o]) height[o] += k * (1 - .8 * rock[o]) * (before[o - 1] + before[o + 1] + before[o - size] + before[o + size] - 4 * before[o])
    }
  }
  return last
}

// The glaciers on a height map: snow gathers above the snowline and the ice runs down the drainage, wasting below it.
// Returns the ice's thickness (km) per point.
// melt (optional, Float32Array): filled with how much ice melts at each point (the tongues' meltwater, for the rivers).
function glaciate(height, size, texel, fixed, melt = null) {
  const { to, order } = drain(height, fixed, size, texel, scatter(1 << 20 | 7, 4242))
  const n = size * size, flux = new Float64Array(n), ice = new Float32Array(n)
  // Highest first: each point passes its ice (the snow it gathers, less what melts) downhill.
  for (let k = order.length - 1; k >= 0; k--) {
    const o = order[k], i = o % size, j = (o / size) | 0
    const x = (i + .5) * texel - MASSIF.reach, y = MASSIF.reach - (j + .5) * texel
    // Snow gathers above the snowline; below it the ice melts faster the lower it reaches (tongues end some hundreds of
    // metres to a kilometre or so below the line, as real ones do).
    const over = height[o] - snowlineAt(x, y)
    const balance = over > 0 ? Math.min(over, 1.4) * .6 : -6 * over * over - 1.5 * -over
    // (A tongue melts over its whole width, though the ice is followed down a line one point wide.)
    const across = balance < 0 && flux[o] > 0 ? Math.max(1, 2 * (.12 + .16 * flux[o] ** .4) / texel) : 1
    const before = flux[o]
    flux[o] = Math.max(0, flux[o] + balance * texel * texel * across)
    if (melt && flux[o] < before) melt[o] = before - flux[o]
    if (!fixed[o] && flux[o] > 0) flux[to[o]] += flux[o]
  }
  // Each point the ice runs through fills its valley up to the ice's surface (thicker and wider downstream): every point
  // within the glacier's half-width that lies below that surface is under ice. Above the snowline, every gentle enough
  // point is under ice or firn anyway (the accumulation basins), which the flux alone would leave as threads.
  const surface = new Float32Array(n).fill(-1)
  for (let o = 0; o < n; o++) {
    if (flux[o] <= 0) continue
    const thick = Math.min(.45, .04 * flux[o] ** .35), half = Math.min(1.6, .12 + .16 * flux[o] ** .4)
    const top = height[o] + thick, reach = Math.ceil(half / texel), i = o % size, j = (o / size) | 0
    for (let dj = -reach; dj <= reach; dj++) for (let di = -reach; di <= reach; di++) {
      const a = i + di, b = j + dj
      if (a < 0 || b < 0 || a >= size || b >= size || (di * di + dj * dj) * texel * texel > half * half) continue
      const p = b * size + a
      if (top > surface[p]) surface[p] = top
    }
  }
  for (let o = 0; o < n; o++) ice[o] = surface[o] > height[o] ? Math.min(.5, surface[o] - height[o]) : 0
  return ice
}
// Where ice lies, the valley is ground into a trough: its floor lowered and smoothed across (a U, not a V).
function carve(height, ice, size, texel, rounds) {
  for (let r = 0; r < rounds; r++) {
    const before = Float32Array.from(height)
    const reach = Math.max(1, Math.round(.35 / texel))
    for (let j = reach; j < size - reach; j++) for (let i = reach; i < size - reach; i++) {
      const o = j * size + i
      // The ice's strength here: its own and its neighbours' (troughs are wider than the ice's line).
      let sum = 0, weight = 0, near = 0
      for (let dj = -reach; dj <= reach; dj += reach) for (let di = -reach; di <= reach; di += reach) {
        const p = o + dj * size + di
        sum += before[p]; weight++
        near = Math.max(near, ice[p])
      }
      if (near <= 0) continue
      const flat = sum / weight
      height[o] = mix(before[o], Math.min(before[o], flat) - near * .12, clamp(near * 3, 0, .5))
    }
  }
}

const baseAt = (x, y) => mix(MASSIF.low, MASSIF.plateau, smooth(-8, 30, dryness(x, y)))
// The slope rock stands at (rise per km): steeper ground slides down to it.
const ROCK_SLOPE = 1.25

// Uplift against rain (after Cordonnier et al. 2016, "Large scale terrain generation from tectonic uplift and fluvial
// erosion"): the ground rises where the massif is to stand (the raw shape, sim above, as a rate), streams cut it
// (stream power, solved implicitly from the outlets up), and no slope stands steeper than rock can (ROCK_SLOPE), which
// makes the arêtes. At balance the heights are proportional to the uplift, so they are scaled at the end to put the
// summit at its true height.
function upliftAndErode(height, uplift, base, fixed, size, texel, rounds, rate, strength, slope) {
  for (let round = 0; round < rounds; round++) {
    for (let o = 0; o < height.length; o++) if (!fixed[o]) height[o] += uplift[o] * rate
    const { to, order, area, filled } = drain(height, fixed, size, texel, scatter(1 << 20 | 7, 91 + round * 131 + size))
    for (const o of order) {
      if (fixed[o]) continue
      const p = to[o], step = Math.abs(p - o) === 1 || Math.abs(p - o) === size ? texel : texel * Math.SQRT2
      const cut = strength * Math.sqrt(area[o]) / step
      let h = (filled[o] + cut * height[p]) / (1 + cut)
      // Rock slides where it would stand steeper than it can.
      h = Math.min(h, height[p] + slope[o] * step)
      height[o] = Math.max(h, base[o])
    }
  }
}

// The scale that puts the highest point at the summit's height, over the base.
function summitScale(height, base) {
  let best = -1, at = 0
  for (let o = 0; o < height.length; o++) if (height[o] - base[o] > best) { best = height[o] - base[o]; at = o }
  return { scale: (MASSIF.summit - base[at]) / Math.max(best, 1e-3), at }
}

// { size, reach, height, ice } (Float32Arrays, km).
export function bakeMassif({ size: finalSize = 1024, log = () => {} } = {}) {
  let height = null, size = 0, scale = 1
  const sizes = [finalSize / 8, finalSize / 4, finalSize / 2, finalSize]
  let base = null, fixed = null, texel = 0
  for (const [stage, next] of sizes.entries()) {
    texel = 2 * MASSIF.reach / next
    const grown = new Float32Array(next * next), uplift = new Float32Array(next * next), rockSlope = new Float32Array(next * next)
    base = new Float32Array(next * next); fixed = new Uint8Array(next * next)
    for (let j = 0; j < next; j++) for (let i = 0; i < next; i++) {
      const o = j * next + i, x = (i + .5) * texel - MASSIF.reach, y = MASSIF.reach - (j + .5) * texel
      base[o] = baseAt(x, y)
      // The uplift: how far the raw shape stands over the base (0–1), and a little everywhere for the hills.
      // (Under steady uplift the middle of a long ridge stands highest: the uplift is strongest at the summit itself, so the
      // summit is the top of the world.)
      const r = Math.hypot(x, y)
      uplift[o] = (.06 + clamp((rawMassif(x, y) - base[o]) / (MASSIF.summit - MASSIF.plateau), 0, 1.3)) * (1 + 1.6 * Math.exp(-((r / 9) ** 2)))
      // The angle the rock stands at varies (harder and softer beds), so faces break into buttresses and gullies
      // instead of planes.
      rockSlope[o] = ROCK_SLOPE * (.7 + .65 * noise(x / 1.3 + 7, y / 1.3 - 2) + .25 * noise(x / .45, y / .45))
      let h = base[o]
      if (height) {
        const a = clamp((i + .5) * size / next - .5, 0, size - 1.001), b = clamp((j + .5) * size / next - .5, 0, size - 1.001)
        const p = a | 0, q = b | 0, u = a - p, v = b - q, k = q * size + p
        h = mix(mix(height[k], height[k + 1], u), mix(height[k + size], height[k + size + 1], u), v)
        h += (noise(x / (texel * 3), y / (texel * 3)) - .5) * texel * .3
      } else h += (noise(x / 3, y / 3) - .5) * .3
      if (i === 0 || j === 0 || i === next - 1 || j === next - 1) { fixed[o] = 1; h = base[o] }
      grown[o] = h
    }
    height = grown; size = next
    // (In the bake's own units until the end: the slope rock stands at is divided by the scale found so far.)
    const [rounds, rate, strength] = [[160, .05, .004], [80, .03, .004], [40, .02, .004], [16, .012, .004]][stage]
    upliftAndErode(height, uplift, base, fixed, size, texel, rounds, rate, strength, rockSlope.map(v => v / scale))
    scale = summitScale(height, base).scale
    log(`massif on ${next}²: scale ${scale.toFixed(2)}`)
  }
  // (Scaled so the highest point is at the summit's height; then the summit's own top raised over everything near:
  // under uplift, heights follow the drainage, and the top of the world came out a few km off along a ridge.)
  const { at } = summitScale(height, base)
  for (let o = 0; o < height.length; o++) height[o] = base[o] + (height[o] - base[o]) * scale * .94
  {
    const c = (size / 2 - .5) | 0, centre = c * size + c, reach = Math.ceil(6 / texel)
    let near = 0
    for (let dj = -reach; dj <= reach; dj++) for (let di = -reach; di <= reach; di++) if (Math.hypot(di, dj) * texel > 1.2) near = Math.max(near, height[centre + dj * size + di] - Math.hypot(di, dj) * texel * .08)
    // The summit stands over the ground round it by its pyramid's own rise.
    const lift = Math.max(0, MASSIF.summit - height[centre])
    for (let dj = -reach; dj <= reach; dj++) for (let di = -reach; di <= reach; di++) {
      const d = Math.hypot(di, dj) * texel, o = centre + dj * size + di
      height[o] += lift * Math.exp(-((d / 2.4) ** 1.2) * 1.7)
    }
    void near; void at
  }
  // Then the ice, and the troughs it grinds.
  const iceFirst = glaciate(height, size, texel, fixed)
  carve(height, iceFirst, size, texel, 4)
  const ice = glaciate(height, size, texel, fixed)
  return { size, reach: MASSIF.reach, height, ice }
}

// The massif from real elevation data (2026-12-13, user decision: the procedural bake read as soft hills): a high
// glaciated range, its highest peak put under the pillar and the whole turned `turn`° clockwise, so its main crest runs
// out north-north-east (the ridge building up to the summit), its wet, deep-valleyed side faces the Alsos (west) and its
// dry high plateau the Teratourgeion (east). Scaled so the top is the summit's height. `tiles`: GeoTIFFs as read by
// scripts/lib/geotiff.mjs. `peak`: [lat, lon] of the top.
// The elevation data: Copernicus DEM GLO-90 (four 1° tiles), fetched by the bake into an ignored cache. Its licence asks
// for this notice wherever it is used:
export const DEM_ATTRIBUTION = "Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved"
export const DEM_TILES = ["N27_00_E086_00", "N28_00_E086_00", "N27_00_E087_00", "N28_00_E087_00"]
export const demTileUrl = tile => `https://copernicus-dem-90m.s3.amazonaws.com/Copernicus_DSM_COG_30_${tile}_DEM/Copernicus_DSM_COG_30_${tile}_DEM.tif`
export const DEM_SOURCE = { peak: [27.98875, 86.92625], turn: 90 }
export function bakeMassifFromDEM(tiles, { size = 1024, log = () => {}, glaciers = true } = {}) {
  // One grid over all the tiles (they share a spacing and abut), so samples blend across their joins.
  const step = tiles[0].transform.scaleX
  const west = Math.min(...tiles.map(t => t.transform.originX)), north = Math.max(...tiles.map(t => t.transform.originY))
  const east = Math.max(...tiles.map(t => t.transform.originX + t.width * step)), south = Math.min(...tiles.map(t => t.transform.originY - t.height * step))
  const W = Math.round((east - west) / step), Hgt = Math.round((north - south) / step), grid = new Float32Array(W * Hgt)
  for (const t of tiles) {
    const ox = Math.round((t.transform.originX - west) / step), oy = Math.round((north - t.transform.originY) / step)
    for (let j = 0; j < t.height; j++) grid.set(t.data.subarray(j * t.width, (j + 1) * t.width), (oy + j) * W + ox)
  }
  const elevation = (lat, lon) => {
    const fx = (lon - west) / step - .5, fy = (north - lat) / step - .5
    if (fx < 0 || fy < 0 || fx >= W - 1 || fy >= Hgt - 1) return NaN
    const i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, k = j * W + i
    return (grid[k] * (1 - u) + grid[k + 1] * u) * (1 - v) + (grid[k + W] * (1 - u) + grid[k + W + 1] * u) * v
  }
  const [lat0, lon0] = DEM_SOURCE.peak, kmLat = 111.32, kmLon = 111.32 * Math.cos(lat0 * rad)
  const turn = DEM_SOURCE.turn * rad, top = elevation(lat0, lon0) / 1000
  const texel = 2 * MASSIF.reach / size, height = new Float32Array(size * size)
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const x = (i + .5) * texel - MASSIF.reach, y = MASSIF.reach - (j + .5) * texel
    // Back to the source: turned the other way about the peak.
    const sx = x * Math.cos(turn) + y * Math.sin(turn), sy = -x * Math.sin(turn) + y * Math.cos(turn)
    const h = elevation(lat0 + sy / kmLat, lon0 + sx / kmLon)
    height[j * size + i] = (Number.isFinite(h) ? h / 1000 : 0) * MASSIF.summit / top
  }
  log(`massif from elevation data on ${size}²`)
  if (!glaciers) return { size, reach: MASSIF.reach, height }
  const fixed = new Uint8Array(size * size)
  for (let o = 0; o < size * size; o++) { const i = o % size, j = (o / size) | 0; if (i === 0 || j === 0 || i === size - 1 || j === size - 1) fixed[o] = 1 }
  const ice = glaciate(height, size, texel, fixed)
  return { size, reach: MASSIF.reach, height, ice }
}

// The composed massif (docs/design-plans/2026-12-13-theoria-terrain.md): one ridge, not mountains every way. A designed
// base (the crest stepping down north-north-east; the west falling to forested lowland toward the Alsos; the east
// dropping to a high plateau; the south falling to a close coast and a bay) carries the real data: its broad shape only in
// a corridor along the crest and round the summit, its fine relief everywhere (softened away from the crest).
export const COMPOSE = {
  crest: 24,                              // the crest's bearing (°)
  crestHeight: { far: 5.2, fall: 30 },    // the base's crest: summit height easing to `far` (km), e-folding `fall` km out
  corridor: { summit: 12, along: 7, fade: 6, south: 6 },   // half-widths (km) round the summit and along the crest; fade
  west: { foot: .45, fall: 9, lower: 2 },   // lower: how far (km) the real valleys come down, away from the crest          // (user, 2026-12-13: the mountains turn swiftly into forested foothills)          // the lowland's height (km); the fall's distance from the crest (km)
  east: { plateau: 4.5, fall: 7, roll: .35 },
  // The coast: its distance (km) by bearing, a bay reaching in at `bay` (bearing, depth km, width °).
  // (User, 2026-12-13, on the page: the sea only to the south-west, an inlet reaching in with land either side of it;
  // land to the horizon west, under the giant, and east, toward the Teratourgeion.)
  coast: [[152, 900], [174, 110], [186, 74], [200, 60], [215, 64], [229, 95], [241, 200], [250, 900]],
  bay: [196, 38, 6],
  sea: -.35, rise: .75,                   // the sea floor (km); how much of the way in from the coast the ground rises
  detail: { blur: 3, crest: 1, high: .45, low: .32 },   // the real data's fine relief (scale off the crest, by height)
}
const coastAt = b => {
  const t = COMPOSE.coast
  let r = t.at(-1)[1]
  for (let k = 1; k < t.length; k++) if (b <= t[k][0]) { const [b0, r0] = t[k - 1], [b1, r1] = t[k]; r = b < b0 ? r0 : mix(r0, r1, smooth(b0, b1, b)); break }
  const [bb, depth, width] = COMPOSE.bay
  return r - depth * Math.exp(-(((b - bb) / width) ** 2))
}
// The crest's frame: distance along the crest and across it (positive east, the dry side).
// Past the corridor the crest wanders (up to some tens of km) and its height rises and falls, peaks and saddles.
const crestFrame = (x, y) => {
  const b = COMPOSE.crest * rad, cx = Math.sin(b), cy = Math.cos(b), a = x * cx + y * cy
  const wander = smooth(25, 90, a) * (60 * (noise(a / 140 + 3.7, 1.3) - .5) + 22 * (noise(a / 45 - 1.1, 5.2) - .5))
  return [a, x * cy - y * cx - wander]
}
// Which side of the crest (km, positive east, the dry side).
export const crestSide = (x, y) => crestFrame(x, y)[1]
// The designed base (km) at (x east, y north) km from the summit, before any real relief.
export function composedBase(x, y) {
  const C = COMPOSE, [a, s] = crestFrame(x, y)
  const swell = smooth(20, 60, a) * (1.4 * (noise(a / 38 + 9.1, 2.2) - .5) + .6 * (noise(a / 13 - 4.4, 7.7) - .5)) - .6 * smooth(120, 300, a)
  const crest = a >= 0 ? C.crestHeight.far + swell + (MASSIF.summit - C.crestHeight.far) * Math.exp(-a / C.crestHeight.fall) : MASSIF.summit + .5 * a
  // (South of the summit there is no plateau: the far side falls toward the sea too.)
  const bearing = ((Math.atan2(x, y) / rad) + 360) % 360
  const plateau = mix(C.west.foot * 2, C.east.plateau, (1 - smooth(148, 172, bearing)) * smooth(-30, -8, a + 30 * smooth(60, 140, bearing))) + C.east.roll * (rough(x + 400, y, 90, 25) * 1.6) - .9 * smooth(70, 160, s)
  // The far crest's own peaks and saddles: a narrow ridged line riding the crest.
  const peaks = smooth(25, 55, a) * (1 - smooth(200, 320, a)) * Math.exp(-((s / 3.5) ** 2))
    * (1.6 * ridgeNoise(a / 7 + 2.3, 4.1) ** 2 + .7 * ridgeNoise(a / 2.6 - 7.7, 1.9) ** 2 - .7)
  let h = peaks + (s < 0
    ? C.west.foot + (crest - C.west.foot) * Math.exp(-((-s / C.west.fall) ** 1.2))
    : plateau + (crest - plateau) * Math.exp(-((s / C.east.fall) ** 2)))
  h = Math.max(h, C.west.foot * .5)
  // The fall to the sea: from far inland the ground comes down to the coast, steepest at the bay.
  // (The coast frayed: headlands and coves, larger farther out.)
  const r = Math.hypot(x, y), b = ((Math.atan2(x, y) / rad) + 360) % 360, coast = coastAt(b)
  const inland = coast - r + (3 + .12 * Math.min(coast, 200)) * rough(x - 200, y + 90, 40, 2) * 2.2
  if (coast < 800) h = mix(C.sea, h, smooth(-1.5, coast * C.rise, inland) ** .8)
  return h
}
// How much of the real data's broad shape a point keeps (1 in the corridor and round the summit).
function corridorAt(x, y) {
  const C = COMPOSE.corridor, [a, s] = crestFrame(x, y)
  const half = mix(C.along, C.summit, Math.exp(-Math.max(a, 0) / 10)) * (s < 0 ? .65 : 1)
  const along = (1 - smooth(half, half + C.fade, Math.abs(s))) * smooth(-C.south - 2, -C.south + 2, a)
  // (Less of it to the south, where the summit falls straight toward the sea.)
  const radius = C.summit * mix(.4, .6, smooth(-8, 0, a))
  const round = 1 - smooth(radius, radius + C.fade * mix(.6, 1, smooth(-8, 0, a)), Math.hypot(x, y))
  return Math.max(along, round)
}
// A separable blur (three box passes, about Gaussian) of radius `r` points.
function blur(src, size, r) {
  let a = Float32Array.from(src), b = new Float32Array(src.length)
  for (let pass = 0; pass < 3; pass++) for (const horizontal of [true, false]) {
    for (let line = 0; line < size; line++) {
      let sum = 0
      const at = k => { const c = Math.min(size - 1, Math.max(0, k)); return horizontal ? a[line * size + c] : a[c * size + line] }
      for (let k = -r; k <= r; k++) sum += at(k)
      for (let k = 0; k < size; k++) {
        b[horizontal ? line * size + k : k * size + line] = sum / (2 * r + 1)
        sum += at(k + r + 1) - at(k - r)
      }
    }
    ;[a, b] = [b, a]
  }
  return a
}
// The fine relief the far land carries where there is no real data (ridged, like worn hill country).
const farRelief = (x, y) => rough(x, y, 22, 1.2) + .5 * (ridgeNoise(x / 9 + 31, y / 9 - 17) - .5)
const reliefScale = h => mix(COMPOSE.detail.low, COMPOSE.detail.high, smooth(.8, 5.5, h)) * smooth(-.1, .4, h)

export function bakeComposedMassif(tiles, { size = 1024, log = () => {} } = {}) {
  const real = bakeMassifFromDEM(tiles, { size, glaciers: false })
  const texel = 2 * MASSIF.reach / size, n = size * size
  const broad = blur(real.height, size, Math.round(COMPOSE.detail.blur / texel / 1.73))
  const height = new Float32Array(n)
  for (let o = 0; o < n; o++) {
    const i = o % size, j = (o / size) | 0, x = (i + .5) * texel - MASSIF.reach, y = MASSIF.reach - (j + .5) * texel
    // (The corridor gives way to the base before the map's edge, where the far map, all base, takes over.)
    const fade = 1 - smooth(MASSIF.reach - 15, MASSIF.reach - 5, Math.max(Math.abs(x), Math.abs(y)))
    const base = composedBase(x, y), w = corridorAt(x, y) * fade, fine = real.height[o] - broad[o]
    // (On the wet side the real valleys are brought down toward forest away from the crest, the summit's own faces kept:
    // user, 2026-12-13, the western valley lush, the mountains turning swiftly into foothills.)
    const side = crestSide(x, y), lower = COMPOSE.west.lower * smooth(1, 12, -side) * smooth(3, 9, Math.hypot(x, y))
    const ground = mix(base, broad[o] - lower, w)
    // Toward the edge the real relief gives way to the far land's, so the two grids meet.
    const edge = smooth(MASSIF.reach - 12, MASSIF.reach - 2, Math.max(Math.abs(x), Math.abs(y)))
    const relief = mix(fine * mix(reliefScale(ground) / .6, 1, w), farRelief(x, y) * reliefScale(ground), edge)
    height[o] = ground + relief
  }
  log(`composed on ${size}²`)
  const fixed = new Uint8Array(n)
  for (let o = 0; o < n; o++) { const i = o % size, j = (o / size) | 0; if (i === 0 || j === 0 || i === size - 1 || j === size - 1 || height[o] < 0) fixed[o] = 1 }
  const melt = new Float32Array(n)
  const ice = glaciate(height, size, texel, fixed, melt)
  log("glaciers")
  const rivers = riverNetwork(height, fixed, size, MASSIF.reach, { melt, ice, wet: wetAt, log })
  // (Each river cut a little into the ground, more the more it carries.)
  const river = new Float32Array(n)
  for (let o = 0; o < n; o++) if (rivers.isRiver[o]) {
    river[o] = smooth(RIVERS.least, RIVERS.least * 40, rivers.water[o])
    height[o] -= mix(RIVERS.carve[0], RIVERS.carve[1], river[o])
  }
  return { size, reach: MASSIF.reach, height, ice, river, melt, rivers }
}
// The land beyond the bake out past the horizon (coarse: `reach` km each way on `size` points): the same base and
// a made-up fine relief.
export function bakeFarLand({ size = 720, reach = 360, melt = null, log = () => {} } = {}) {
  const texel = 2 * reach / size, height = new Float32Array(size * size)
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const x = (i + .5) * texel - reach, y = reach - (j + .5) * texel, base = composedBase(x, y)
    height[j * size + i] = base + farRelief(x, y) * reliefScale(base)
  }
  if (!melt) return { size, reach, height }
  // Its rivers, with the near glaciers' meltwater poured in where it melts.
  const n = size * size, poured = new Float32Array(n), fixed = new Uint8Array(n)
  const nearTexel = 2 * melt.reach / melt.size
  for (let o = 0; o < melt.values.length; o++) {
    if (!melt.values[o]) continue
    const x = (o % melt.size + .5) * nearTexel - melt.reach, y = melt.reach - (((o / melt.size) | 0) + .5) * nearTexel
    const i = Math.floor((x + reach) / texel), j = Math.floor((reach - y) / texel)
    poured[j * size + i] += melt.values[o]
  }
  for (let o = 0; o < n; o++) { const i = o % size, j = (o / size) | 0; if (i === 0 || j === 0 || i === size - 1 || j === size - 1 || height[o] < 0) fixed[o] = 1 }
  const rivers = riverNetwork(height, fixed, size, reach, { melt: poured, wet: wetAt, log })
  return { size, reach, height, rivers }
}

// The bake's two maps as pictures (sim/massif.js reads them): red and green the height, blue the ice (near) or the wet
// side (far). Three channels: browsers premultiply alpha.
const wetAt = (x, y) => 1 - smooth(-8, 8, crestSide(x, y))
function massifImage(size, reach, height, ice, river) {
  const data = new Uint8Array(size * size * 3), texel = 2 * reach / size
  for (let o = 0; o < size * size; o++) {
    const x = (o % size + .5) * texel - reach, y = reach - (((o / size) | 0) + .5) * texel, h = encodeMassifHeight(height[o])
    data[o * 3] = h >> 8; data[o * 3 + 1] = h & 255
    data[o * 3 + 2] = ice ? encodeIceRiver(ice[o], river[o]) : Math.round(wetAt(x, y) * 255)
  }
  return { width: size, height: size, channels: 3, data }
}
// What the bake depends on (its code, the reader's encoding): theoria-massif.json records it, and the test fails while
// the bake is stale.
export function massifFingerprint() {
  const hash = createHash("sha256")
  for (const file of ["./massif-bake.mjs", "./geotiff.mjs", "../../js/oikoumene/sim/massif.js"]) hash.update(readFileSync(new URL(file, import.meta.url)))
  return hash.digest("hex")
}
export function bakeTheoria(tiles, { log = () => {} } = {}) {
  const near = bakeComposedMassif(tiles, { size: 1024, log })
  const far = bakeFarLand({ size: 720, reach: MASSIF_FAR_REACH, melt: { values: near.melt, size: near.size, reach: near.reach }, log })
  log("far land")
  let top = -Infinity; for (const h of near.height) top = Math.max(top, h)
  return {
    near: massifImage(near.size, near.reach, near.height, near.ice, near.river), far: massifImage(far.size, far.reach, far.height, null),
    nearRivers: riverImage(near.size, near.rivers), farRivers: riverImage(far.size, far.rivers),
    meta: { near: { size: near.size, reach: near.reach }, far: { size: far.size, reach: far.reach }, top: +top.toFixed(3), fingerprint: massifFingerprint(), attribution: DEM_ATTRIBUTION },
  }
}

// Rivers (user, 2026-12-13: the glaciers turn into big meltwater rivers, visible from far off). Each point's water is the
// rain on the land above it (more on the wet side) plus the ice melting above it (glaciate's melt), followed down the
// drainage. Where `least` has gathered there is a river, wider the more it carries (`width`: half-width km at `least`,
// growing with the square root, up to `widest`); below the glaciers, where the floor is flat and the water mostly melt,
// it spreads into a braided bed of gravel (`braid`: its half-width over the river's). Given to the shader as a field it
// draws crisply at any distance: each point's offset (km) from the nearest river's middle line, that river's half-width,
// and whether it is a braided bed (sim/massif.js decodeRiverMap).
export const RIVERS = { rain: [.2, 1], melt: 30, least: 25, leastFar: 150, width: .012, widest: .32, braid: 3.2, carve: [.015, .05] }
// (How far, km, the offsets reach each way: sim/massif.js RIVER_RANGE.)
function riverNetwork(height, fixed, size, reach, { melt = null, ice = null, wet, log = () => {} }) {
  const texel = 2 * reach / size, n = size * size, R = RIVERS
  const { to, order } = drain(height, fixed, size, texel, scatter(1 << 20 | 7, 977))
  const centre = o => [(o % size + .5) * texel - reach, reach - (((o / size) | 0) + .5) * texel]
  const water = new Float64Array(n), melted = new Float64Array(n)
  for (let o = 0; o < n; o++) {
    if (height[o] <= 0) continue
    const [x, y] = centre(o)
    water[o] = mix(R.rain[0], R.rain[1], wet(x, y)) * texel * texel
    if (melt) { melted[o] = melt[o] * R.melt; water[o] += melted[o] }
  }
  for (let k = order.length - 1; k >= 0; k--) {
    const o = order[k], t = to[o]
    if (fixed[o] || t < 0 || t === o) continue
    water[t] += water[o]; melted[t] += melted[o]
  }
  const isRiver = new Uint8Array(n)
  const least = reach > 100 ? R.leastFar : R.least
  for (let o = 0; o < n; o++) if (height[o] > 0 && water[o] >= least && !(ice && ice[o] > .01)) isRiver[o] = 1
  // Each river point's main source upstream (the one carrying most), so a course can be smoothed along itself.
  const up = new Int32Array(n).fill(-1)
  for (let o = 0; o < n; o++) if (isRiver[o] && isRiver[to[o]] && to[o] !== o && (up[to[o]] < 0 || water[o] > water[up[to[o]]])) up[to[o]] = o
  const px = new Float64Array(n), py = new Float64Array(n)
  for (let o = 0; o < n; o++) if (isRiver[o]) [px[o], py[o]] = centre(o)
  for (let pass = 0; pass < 5; pass++) {
    const nx = Float64Array.from(px), ny = Float64Array.from(py)
    for (let o = 0; o < n; o++) {
      if (!isRiver[o] || up[o] < 0 || !isRiver[to[o]] || to[o] === o) continue
      nx[o] = (px[up[o]] + 2 * px[o] + px[to[o]]) / 4; ny[o] = (py[up[o]] + 2 * py[o] + py[to[o]]) / 4
    }
    px.set(nx); py.set(ny)
  }
  // Width, and the braided beds: flat ground a little way downstream, water mostly melt.
  const half = new Float32Array(n), bed = new Float32Array(n)
  for (let o = 0; o < n; o++) {
    if (!isRiver[o]) continue
    let t = o, drop = 0, run = 0
    for (let k = 0; k < 6 && !fixed[t] && to[t] !== t; k++) { const next = to[t]; drop += height[t] - height[next]; run += texel; t = next }
    const slope = run ? drop / run : 0
    const wide = Math.min(R.widest, R.width * Math.sqrt(water[o] / R.least))
    bed[o] = smooth(.35, .65, melted[o] / water[o]) * (1 - smooth(.03, .09, slope)) * smooth(R.least * 2, R.least * 8, water[o])
    half[o] = wide * mix(1, R.braid, bed[o])
  }
  // The field: each point near a river takes its offset from the nearest segment of a course (a point to the one below).
  const range = reach > 100 ? RIVER_RANGE.far : RIVER_RANGE.near
  const best = new Float32Array(n).fill(Infinity), offX = new Float32Array(n).fill(range), offY = new Float32Array(n).fill(range)
  const widthAt = new Float32Array(n), bedAt = new Float32Array(n)
  for (let o = 0; o < n; o++) {
    if (!isRiver[o]) continue
    const t = to[o], [ax, ay] = [px[o], py[o]], [bx, by] = isRiver[t] ? [px[t], py[t]] : centre(t)
    const hb = isRiver[t] ? half[t] : half[o], eb = isRiver[t] ? bed[t] : bed[o]
    const reachKm = Math.max(half[o], hb) * 1.6 + 2.5 * texel
    const i0 = Math.floor((Math.min(ax, bx) - reachKm + reach) / texel), i1 = Math.ceil((Math.max(ax, bx) + reachKm + reach) / texel)
    const j0 = Math.floor((reach - Math.max(ay, by) - reachKm) / texel), j1 = Math.ceil((reach - Math.min(ay, by) + reachKm) / texel)
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy || 1e-9
    for (let j = Math.max(0, j0); j <= Math.min(size - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(size - 1, i1); i++) {
      const p = j * size + i, x = (i + .5) * texel - reach, y = reach - (j + .5) * texel
      const s = clamp(((x - ax) * dx + (y - ay) * dy) / len2, 0, 1), qx = ax + dx * s, qy = ay + dy * s, d = Math.hypot(x - qx, y - qy)
      if (d >= best[p]) continue
      best[p] = d; offX[p] = clamp(x - qx, -range, range); offY[p] = clamp(y - qy, -range, range)
      widthAt[p] = mix(half[o], hb, s); bedAt[p] = mix(bed[o], eb, s)
    }
  }
  let count = 0, widest = 0
  for (let o = 0; o < n; o++) if (isRiver[o]) { count++; widest = Math.max(widest, half[o]) }
  log(`rivers: ${count} points, widest ${(widest * 2000).toFixed(0)} m`)
  return { isRiver, water, half, offX, offY, widthAt, bedAt, range }
}
// The river field as a picture: red and green the offset (±range), blue the half-width (square root over 0–0.6 km, 7
// bits) and whether a braided bed (the top bit).
function riverImage(size, field) {
  const data = new Uint8Array(size * size * 3), { offX, offY, widthAt, bedAt, range } = field
  for (let o = 0; o < size * size; o++) {
    data[o * 3] = Math.round((offX[o] / range * .5 + .5) * 255)
    data[o * 3 + 1] = Math.round((offY[o] / range * .5 + .5) * 255)
    data[o * 3 + 2] = Math.round(Math.sqrt(clamp(widthAt[o] / .6, 0, 1)) * 127) | (bedAt[o] > .5 ? 128 : 0)
  }
  return { width: size, height: size, channels: 3, data }
}
