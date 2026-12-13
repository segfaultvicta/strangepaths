// Bakes Synydron's land (js/oikoumene/sim/land.js reads it): the island's broad shape (the volcano, its cones, hills
// falling away to the coast), the Anyder's valley carved along its course (js/oikoumene/sim/anyder.js), and then rain:
// water gathers downhill into streams, and the streams cut the ground (stream-power erosion, solved outward from the
// river and the sea, which are the only places it can drain to). So every valley leads down to the river or the sea.
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { clamp, mix, smooth, noise } from "../../js/oikoumene/sim/maths.js"
import { surfaceTerrainStyles } from "../../js/oikoumene/sim/sites.js"
import { islandShore, ISLAND_SEA_KM } from "../../js/oikoumene/sim/terrain.js"
import { anyderCourse } from "../../js/oikoumene/sim/anyder.js"
import { LAND_SIZE, LAND_REACH, encodeHeight } from "../../js/oikoumene/sim/land.js"

const style = surfaceTerrainStyles.near, rad = Math.PI / 180
const city = { x: style.city.range * Math.sin(style.city.bearing * rad), y: style.city.range * Math.cos(style.city.bearing * rad), r: style.city.radius }
const ridge = (x, y) => 1 - Math.abs(2 * noise(x, y) - 1)

// What the bake is made from, to tell a stale one (land-bake.test.mjs).
export function landFingerprint() {
  const hash = createHash("sha256")
  for (const file of ["./land-bake.mjs", "./land-use-bake.mjs", "./land-places-bake.mjs", "../../js/oikoumene/sim/anyder.js", "../../js/oikoumene/sim/land.js"]) hash.update(readFileSync(new URL(file, import.meta.url)))
  const { island, city, river } = style
  return hash.update(JSON.stringify({ island, city, river })).digest("hex")
}

// The island before the rain (km): x east, y north.
function rawLand(x, y, shore) {
  const { island } = style, range = Math.hypot(x, y)
  const inland = shore - range
  const toCity = Math.hypot(x - city.x, y - city.y) / city.r
  // The ground falls away gently from the mountain's foot to the beach.
  let h = .03 + .3 * smooth(0, 13, inland)
  const roll = ridge(x / 5.2 + 4, y / 5.2 - 6) ** 1.6 * .62 + ridge(x / 2.1 - 3, y / 2.1 + 8) ** 1.8 * .3 + .1 * noise(x / .8, y / .8)
  h += island.hills * 1.7 * roll * smooth(1, 1.55, toCity) * smooth(0, 4.5, inland)
  const cone = (bearing, at, radius, height, power, crater, seed) => {
    const dx = x - at * Math.sin(bearing * rad), dy = y - at * Math.cos(bearing * rad), d = Math.hypot(dx, dy) / radius
    if (d >= 1) return
    const around = Math.atan2(dx, dy)
    const rib = ridge(Math.cos(around) * 3 + seed, Math.sin(around) * 3 - seed + d)
    const fall = height * (power ? 1 - d ** power : (1 - d) ** 1.25) * (1 + .09 * (rib - .5) * smooth(.05, .3, d)) * (power ? smooth(1, .8, d) : 1)
    // (A crater at its top, its rim broken on one side.)
    const bowl = crater * (1 - smooth(.35, 1, d / .085)) * (1 + .25 * Math.cos(around - seed))
    h = power ? Math.max(h, h * d + fall) : h + fall - bowl
    if (power) h -= bowl
  }
  h += rough(x, y, 2.4, .12) * .3 * smooth(1, 1.3, toCity) * smooth(0, 2.5, inland)
  const v = island.volcano
  cone(v.bearing, v.range, v.radius, v.height, v.power, .3, 3.2)
  { const d = Math.hypot(x - v.range * Math.sin(v.bearing * rad), y - v.range * Math.cos(v.bearing * rad)) / v.radius
    h += rough(x + 40, y, 1.6, .07) * .62 * smooth(1.05, .7, d) * smooth(.05, .25, d) }
  for (const [k, [bearing, at, radius, height]] of island.cones.entries()) cone(bearing, at, radius, height, 0, height * .16, 5 + k * 3)
  return h
}

// The river as the land sees it, at each point of a size² map: how far the nearest water's edge is (km, 99 where none is
// near) and that water's level; and the valley: how far its middle line is, its floor there (km), and how far down it
// that is (0 at the spring, 1 at the delta).
const VALLEY_REACH = [2.2, 5.4]
function riverMap(size) {
  const texel = 2 * LAND_REACH / size, { reaches, main, enter, leave, apex, mouth } = anyderCourse()
  const n = size * size, distance = new Float32Array(n).fill(99), level = new Float32Array(n)
  const out = new Float32Array(n).fill(99), floor = new Float32Array(n), along = new Float32Array(n)
  const spread = (x, y, reach, visit) => {
    const i0 = Math.max(0, Math.floor((x - reach + LAND_REACH) / texel)), i1 = Math.min(size - 1, Math.ceil((x + reach + LAND_REACH) / texel))
    const j0 = Math.max(0, Math.floor((LAND_REACH - y - reach) / texel)), j1 = Math.min(size - 1, Math.ceil((LAND_REACH - y + reach) / texel))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = Math.hypot((i + .5) * texel - LAND_REACH - x, LAND_REACH - (j + .5) * texel - y)
      if (d <= reach) visit(j * size + i, d)
    }
  }
  for (const { points, half, level: levels } of reaches) points.forEach(([x, y], k) =>
    spread(x, y, half[k] + .6, (o, d) => { if (d - half[k] < distance[o]) { distance[o] = d - half[k]; level[o] = levels[k] } }))
  // (Below the city a straight line from the city to the delta: averaging the bends left kinks, whose creases ran out
  // across the valley floor.)
  for (let k = 0; k <= mouth; k += 3) {
    let x = 0, y = 0
    const t = clamp((k - leave) / (apex - leave), 0, 1)
    if (k <= leave || k >= apex) {
      const w = k < enter ? Math.min(12, k) : 0
      for (let q = k - w; q <= k + w; q++) { x += main.points[q][0] / (2 * w + 1); y += main.points[q][1] / (2 * w + 1) }
    } else { x = mix(main.points[leave][0], main.points[apex][0], t); y = mix(main.points[leave][1], main.points[apex][1], t) }
    spread(x, y, VALLEY_REACH[k < leave ? 0 : 1], (o, d) => { if (d < out[o]) { out[o] = d; floor[o] = main.level[k]; along[o] = k / apex } })
  }
  return { distance, level, out, floor, along, enterAt: enter / apex, leaveAt: leave / apex }
}

// Rough ground at every scale down to about 2·`finest` km (turned between octaves, so no grid direction shows).
function rough(x, y, coarsest, finest) {
  let sum = 0, size = coarsest, weight = 1
  for (let k = 0; size > finest; k++, size /= 1.9, weight *= .56) {
    const c = Math.cos(k * 1.1 + .4), s = Math.sin(k * 1.1 + .4)
    sum += weight * (noise((x * c - y * s) / size + k * 7.3, (x * s + y * c) / size - k * 4.1) - .5)
  }
  return sum
}
// A repeatable scatter of numbers 0–1.
function scatter(n, seed) {
  const out = new Float32Array(n)
  let a = seed >>> 0
  for (let i = 0; i < n; i++) { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; out[i] = ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  return out
}

// One round of rain on a height map: drains every point downhill (over the lowest lip where it is in a hollow), counts
// the water through it, and cuts the streams' beds. fixed: 1 where the height can't change (river, city, sea).
const NEIGHBOURS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]]
function drain(height, fixed, size, wander) {
  // Outward from the fixed points in order of height (a heap), so each point is reached from where it drains to.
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
  // Then down the steepest way where that is steeper (the order still holds: it is lower). Which way is steepest is
  // nudged at random (wander, fresh each round): only eight ways lead out of a point, and water following them exactly
  // ran in straight lines along the grid.
  const area = new Float64Array(n).fill((2 * LAND_REACH / size) ** 2)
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
  for (let k = done - 1; k >= 0; k--) { const o = order[k]; if (!fixed[o]) area[to[o]] += area[o] }
  return { to, order: order.subarray(0, done), area, filled }
}
// firm: how little its slopes creep (bare rock keeps its edges). hard: how much slower each point wears (1 ordinary ground; the young cones' lava, less).
function wear(height, fixed, hard, firm, size, rounds, strength, creep) {
  const texel = 2 * LAND_REACH / size
  let last = null
  for (let round = 0; round < rounds; round++) {
    last = drain(height, fixed, size, scatter(1 << 20 | 7, 77 + round * 131 + size))
    const { to, order, area, filled } = last
    for (const o of order) {
      if (fixed[o]) continue
      const p = to[o], step = Math.abs(p - o) === 1 || Math.abs(p - o) === size ? texel : texel * Math.SQRT2
      const cut = strength * hard[o] * Math.sqrt(area[o]) / step
      height[o] = (filled[o] + cut * height[p]) / (1 + cut)
    }
    // The slopes between creep downhill, which rounds them.
    const before = Float32Array.from(height), k = Math.min(.2, creep / (texel * texel))
    for (let j = 1; j < size - 1; j++) for (let i = 1; i < size - 1; i++) {
      const o = j * size + i
      if (!fixed[o]) height[o] += k * hard[o] * (1 - .85 * firm[o]) * (before[o - 1] + before[o + 1] + before[o - size] + before[o + size] - 4 * before[o])
    }
  }
  return last
}

// { image: { width, height, channels, data }, meta }.
export function bakeLand({ log = () => {} } = {}) {
  let height = null, size = 0
  const sizes = [LAND_SIZE / 4, LAND_SIZE / 2, LAND_SIZE]
  let water = null, flow = null
  for (const [stage, next] of sizes.entries()) {
    const texel = 2 * LAND_REACH / next, grown = new Float32Array(next * next), fixed = new Uint8Array(next * next), hard = new Float32Array(next * next), firm = new Float32Array(next * next)
    water = riverMap(next)
    for (let j = 0; j < next; j++) for (let i = 0; i < next; i++) {
      const o = j * next + i, x = (i + .5) * texel - LAND_REACH, y = LAND_REACH - (j + .5) * texel
      const shore = islandShore(style.island, Math.atan2(x, y)), inland = shore - Math.hypot(x, y)
      let h
      if (!height) h = rawLand(x, y, shore)
      else {
        const a = clamp((i + .5) * size / next - .5, 0, size - 1.001), b = clamp((j + .5) * size / next - .5, 0, size - 1.001)
        const p = a | 0, q = b | 0, u = a - p, v = b - q, k = q * size + p
        h = mix(mix(height[k], height[k + 1], u), mix(height[k + size], height[k + size + 1], u), v)
        h += (noise(x / (texel * 5), y / (texel * 5)) - .5) * texel * .12 * smooth(.02, .3, inland) * smooth(.1, .6, water.distance[o])
      }
      const d = water.distance[o], out = water.out[o], along = water.along[o]
      if (out < 98) {
        // The valley: level water meadows as wide as the bends swing, then sides that steepen and meet the hills. A
        // gorge on the mountain, a broad plain below the city, flat in the delta.
        const mountain = along < water.enterAt, lower = smooth(water.leaveAt, 1, along)
        const plain = mountain ? .03 : mix(.12, .85, smooth(water.leaveAt, water.leaveAt + .16, along)) + .9 * smooth(.9, 1.05, along)
        const past = Math.max(0, out - plain), steep = mountain ? .6 : mix(.17, .085, lower)
        let valley = water.floor[o] + .008 + steep * past ** (mountain ? 1.3 : 1.7) + rough(x + 9, y, .7, .1) * .05 * smooth(0, .5, past)
        const soft = .06, t = clamp(.5 + (valley - h) / (2 * soft), 0, 1)
        valley = mix(valley, h, t) - soft * t * (1 - t)
        const reach = VALLEY_REACH[along < water.leaveAt ? 0 : 1]
        h = mix(h, Math.min(h, valley), smooth(reach, reach * .7, out))
      }
      // Down to the water's own level at its banks.
      if (d < .6) h = mix(water.level[o] + .004 + .05 * Math.max(0, d), h, smooth(.02, along < water.enterAt ? .2 : .34, d))
      const toCity = Math.hypot(x - city.x, y - city.y) / city.r
      h = mix(h, style.island.level, 1 - smooth(1, 1.07, toCity))
      // Down to the beach, and level with the sea at the waterline.
      h = mix(ISLAND_SEA_KM, Math.max(h, ISLAND_SEA_KM + .012), smooth(0, .42, inland) ** .8)
      if (d < 0 && toCity > 1) h = Math.min(h, water.level[o] - .003)
      if (inland <= 0) h = Math.min(ISLAND_SEA_KM, ISLAND_SEA_KM + inland * .03)
      if (inland <= 0 || d < 0 || toCity < 1.02) fixed[o] = 1
      grown[o] = h
      firm[o] = smooth(.9, 2, h)
      hard[o] = 1 - .92 * Math.max(...style.island.cones.map(([b, at, radius]) => smooth(1.1, .8, Math.hypot(x - at * Math.sin(b * rad), y - at * Math.cos(b * rad)) / radius)))
    }
    height = grown; size = next
    const [rounds, strength, creep] = [[60, .0045, .0003], [22, .003, .00009], [7, .0022, .00002]][stage]
    const { area } = wear(height, fixed, hard, firm, size, rounds, strength, creep)
    flow = { area, fixed }
    log(`rain on ${next}²`)
  }
  const data = new Uint8Array(size * size * 3)
  for (let o = 0; o < size * size; o++) {
    const code = encodeHeight(height[o]) & 0xfffc   // (steps of about half a metre: finer ones only swell the file)
    data[o * 3] = code >> 8; data[o * 3 + 1] = code & 255
    const wet = flow.fixed[o] ? 0 : clamp(Math.log2(flow.area[o] / .004) / 11, 0, 1)
    data[o * 3 + 2] = Math.round(wet * 31) * 8
  }
  return { image: { width: size, height: size, channels: 3, data }, meta: { size, reach: LAND_REACH, source: landFingerprint() } }
}
