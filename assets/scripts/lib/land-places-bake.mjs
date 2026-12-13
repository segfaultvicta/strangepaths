// Where people live on Synydron, and what else is there (docs/design-plans/2026-12-12-synydron-land.md, step 2): the
// villages (where villages grow: by the river, at the valleys' mouths, between fields and vines, on the coast), the
// roads between them and the city (each the easiest way over the ground, joining a road already there when it can), the
// farmsteads, the harbour, the volcano's old lava. Grown, not planned (the user). Deterministic.
import { clamp, mix, smooth, noise, hash } from "../../js/oikoumene/sim/maths.js"
import { surfaceTerrainStyles } from "../../js/oikoumene/sim/sites.js"
import { islandShore, ISLAND_SEA_KM } from "../../js/oikoumene/sim/terrain.js"
import { anyderCourse } from "../../js/oikoumene/sim/anyder.js"
import { LAND_REACH, LAND_USE_SIZE, USE_AWAY, landHeight } from "../../js/oikoumene/sim/land.js"

const { island, city } = surfaceTerrainStyles.near, rad = Math.PI / 180, N = LAND_USE_SIZE, TEXEL = 2 * LAND_REACH / N
const cityAt = [city.range * Math.sin(city.bearing * rad), city.range * Math.cos(city.bearing * rad)]
const volcano = [island.volcano.range * Math.sin(island.volcano.bearing * rad), island.volcano.range * Math.cos(island.volcano.bearing * rad)]
const round = (v, d = 4) => Math.round(v * 10 ** d) / 10 ** d
const VILLAGES = 15

export function bakePlaces(land, use) {
  const high = (x, y) => landHeight(land, x, y)
  const inland = (x, y) => islandShore(island, Math.atan2(x, y)) - Math.hypot(x, y)
  const toCity = (x, y) => Math.hypot(x - cityAt[0], y - cityAt[1]) - city.radius
  const grade = (x, y, e = .09) => Math.hypot(high(x + e, y) - high(x - e, y), high(x, y + e) - high(x, y - e)) / (2 * e)
  const pixel = (x, y) => [clamp(Math.floor((x + LAND_REACH) / TEXEL), 0, N - 1), clamp(Math.floor((LAND_REACH - y) / TEXEL), 0, N - 1)]
  const used = (x, y) => { const [i, j] = pixel(x, y), o = (j * N * 2 + i) * 3, d = use.image.data; return { field: d[o] / 255, vine: d[o + 1] / 255, away: d[o + N * 3] / 255 * USE_AWAY } }
  const middle = (i, j) => [(i + .5) * TEXEL - LAND_REACH, LAND_REACH - (j + .5) * TEXEL]
  const reaches = anyderCourse().reaches
  const toWater = (x, y) => { let best = 99; for (const { points, half } of reaches) for (let k = 0; k < points.length; k += 2) best = Math.min(best, Math.hypot(x - points[k][0], y - points[k][1]) - half[k]); return best }

  // ---- The villages: the harbour first, two hamlets by the sea, then the best ground that is far enough from the rest.
  const villages = []
  const coast = (bearing, back) => { const b = bearing * rad, r = islandShore(island, b) - back; return [r * Math.sin(b), r * Math.cos(b)] }
  const settle = ([x, y], houses, kind) => villages.push({ x, y, houses, kind, reach: .029 * Math.sqrt(houses) + .04 })
  settle(coast(190.5, .26), 74, "harbour")
  settle(coast(94, .2), 22, "shore"); settle(coast(262, .2), 26, "shore")
  const places = []
  for (let j = 0; j < N; j += 2) for (let i = 0; i < N; i += 2) {
    const [x, y] = middle(i, j)
    if (inland(x, y) < .9 || toCity(x, y) < .75) continue
    const { field, vine, away } = used(x, y), slope = grade(x, y)
    if (slope > .13 || away < .16 || high(x, y) > 1.1) continue
    let around = 0
    for (let k = 0; k < 8; k++) { const u = used(x + .6 * Math.cos(k * .785), y + .6 * Math.sin(k * .785)); around += Math.max(u.field, u.vine) / 8 }
    places.push([around * 1.5 + .7 * Math.exp(-away / 1.1) + .5 * Math.min(field + .2, vine + .2) - slope * 3 + .5 * hash(i, j + 900), x, y])
  }
  places.sort((a, b) => b[0] - a[0])
  for (const [score, x, y] of places) {
    if (villages.length >= VILLAGES) break
    const apart = 1.9 + .22 * Math.max(0, toCity(x, y))
    if (villages.every(v => Math.hypot(v.x - x, v.y - y) > apart)) settle([x, y], Math.round(mix(24, 62, hash(villages.length, 41)) * clamp(score / 1.9, .5, 1.2)), "village")
  }

  // ---- The roads: from each village, the easiest way to the city's rim or a road already made.
  const road = new Uint8Array(N * N), open = new Float32Array(N * N)
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const [x, y] = middle(i, j), out = toCity(x, y), o = j * N + i
    if (inland(x, y) < .12) continue
    if (out < 0) continue
    if (out < TEXEL * 1.5) road[o] = 2
    const { away } = used(x, y)
    open[o] = (1 + .5 * noise(x / .5, y / .5)) * (away < .05 ? 9 : away < .12 ? 2 : 1)
  }
  const ground = new Float32Array(N * N)
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) ground[j * N + i] = high(...middle(i, j))
  const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [2, 1], [1, 2], [-2, 1], [-1, 2], [2, -1], [1, -2], [-2, -1], [-1, -2]]
  function way(from) {
    const [si, sj] = pixel(from.x, from.y), start = sj * N + si, cost = new Float32Array(N * N).fill(Infinity), back = new Int32Array(N * N).fill(-1)
    const heap = [[0, start]]
    cost[start] = 0
    while (heap.length) {
      const top = heap[0], last = heap.pop()
      if (heap.length) { let i = 0; heap[0] = last; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= heap[i][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c } }
      const [at, o] = top
      if (at > cost[o]) continue
      if (road[o] && o !== start) { const path = []; for (let p = o; p >= 0; p = back[p]) path.push(p); return path.reverse() }
      const i = o % N, j = (o / N) | 0
      for (const [di, dj] of STEPS) {
        const a = i + di, b = j + dj
        if (a < 0 || b < 0 || a >= N || b >= N) continue
        const p = b * N + a
        if (!open[p]) continue
        const length = Math.hypot(di, dj) * TEXEL, climb = Math.abs(ground[p] - ground[o]) / length
        const next = at + length * open[p] * (1 + (climb / .07) ** 2)
        if (next < cost[p]) { cost[p] = next; back[p] = o; heap.push([next, p]); let k = heap.length - 1; while (k && heap[(k - 1) >> 1][0] > heap[k][0]) { [heap[k], heap[(k - 1) >> 1]] = [heap[(k - 1) >> 1], heap[k]]; k = (k - 1) >> 1 } }
      }
    }
    return null
  }
  const lay = (points, wide, sunk = 0) => {
    // Smoothed, its ends kept; then a point about every 40 m, on the ground (over the river, on a bridge).
    let line = points
    for (let pass = 0; pass < 12; pass++) line = line.map((p, i) => (i && i < line.length - 1 ? [0, 1].map(k => (line[i - 1][k] + 2 * p[k] + line[i + 1][k]) / 4) : p))
    const out = []
    for (let i = 0; i < line.length - 1; i++) {
      const [a, b] = [line[i], line[i + 1]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / .04))
      for (let k = 0; k < n; k++) out.push([mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)])
    }
    out.push(line.at(-1))
    const z = out.map(([x, y]) => (inland(x, y) < 0 ? ISLAND_SEA_KM : high(x, y) + .003))
    out.forEach(([x, y], i) => { if (toWater(x, y) < .03) for (let k = -2; k <= 2; k++) if (z[i + k] !== undefined) z[i + k] = Math.max(z[i + k], high(x, y) + .012) })
    return { wide, sunk, points: out.flatMap(([x, y], i) => [round(x), round(y), round(z[i])]) }
  }
  const roads = []
  for (const village of [...villages].sort((a, b) => toCity(a.x, a.y) - toCity(b.x, b.y))) {
    const path = way(village)
    if (!path) continue
    path.forEach(o => { road[o] ||= 1 })
    const line = [[village.x, village.y], ...path.slice(1).map(o => middle(o % N, (o / N) | 0))]
    // (Those that reach the city come right up to its rim.)
    if (road[path.at(-1)] === 2) { const [x, y] = line.at(-1), k = (city.radius - .03) / Math.hypot(x - cityAt[0], y - cityAt[1]); line.push([mix(cityAt[0], x, k), mix(cityAt[1], y, k)]) }
    else {
      // (The rest end on the road they join, where its smoothing left it.)
      const [x, y] = line.at(-1)
      let best = Infinity
      for (const { points } of roads) for (let k = 0; k < points.length; k += 3) { const d = Math.hypot(points[k] - x, points[k + 1] - y); if (d < best) { best = d; line[line.length - 1] = [points[k], points[k + 1]] } }
    }
    roads.push(lay(line, village.houses > 40 ? .012 : .009))
  }

  // ---- Houses: [east, north, height, turn, width, length, wall height, roof height, kind]; kinds: 0 to 2 roofs of
  // tile, 3 blue, 4 green, 5 thatch, 6 bare stone, 7 timber, 8 sail, 9 a cypress.
  const houses = [], lamps = []
  const build = (x, y, turn, w, l, h, roof, kind, z = high(x, y)) => houses.push([x, y, z, turn, w, l, h, roof, kind].map(v => round(v)))
  villages.forEach((village, v) => {
    const { x, y, houses: count, kind } = village, e = .1
    const lie = Math.atan2(high(x, y + e) - high(x, y - e), high(x + e, y) - high(x - e, y)) + Math.PI / 2
    // The hall or temple in the middle, with the Akademia's colour on its roof.
    build(x, y, lie, .030, .050, .016, .012, 3 + v % 2)
    lamps.push([x, y, high(x, y) + .012, 1.5])
    let built = 0
    for (let i = 1; built < count && i < count * 3; i++) {
      const r = .045 + .026 * Math.sqrt(i) * (1 + .35 * (hash(i, v + 10) - .5)), a = i * 2.39996 + v, stretch = 1.35
      const u = r * Math.cos(a) * stretch, t = r * Math.sin(a) / stretch, hx = x + u * Math.cos(lie) - t * Math.sin(lie), hy = y + u * Math.sin(lie) + t * Math.cos(lie)
      if (hash(i, v + 20) < .16 || inland(hx, hy) < .07 || toWater(hx, hy) < .03 || toCity(hx, hy) < .1 || grade(hx, hy, .03) > .4) continue
      const w = mix(.014, .020, hash(i, v + 30)), l = w * mix(1.1, 1.9, hash(i, v + 40))
      build(hx, hy, lie + (hash(i, v + 50) > .6 ? Math.PI / 2 : 0) + .5 * (hash(i, v + 60) - .5), w, l, mix(.009, .015, hash(i, v + 70)), w * .36, hash(i, v + 80) > .93 ? 3 + i % 2 : kind === "shore" && hash(i, v + 90) > .5 ? 5 : i % 3)
      if (hash(i, v + 100) < .34) lamps.push([hx, hy, high(hx, hy) + .006, .5 + .6 * hash(i, v + 110)])
      built++
    }
  })
  // Farmsteads among the fields and vines.
  for (let i = 0, farms = 0; farms < 190 && i < 6000; i++) {
    const a = hash(i, 301) * 2 * Math.PI, r = 5 + 8.5 * Math.sqrt(hash(i, 302)), x = cityAt[0] + r * Math.cos(a), y = cityAt[1] + (r - 1) * Math.sin(a) - 2
    if (inland(x, y) < .6 || toCity(x, y) < .25) continue
    const { field, vine, away } = used(x, y)
    if (Math.max(field, vine) < .35 + .4 * hash(i, 303) || away < .09 || grade(x, y, .04) > .3 || villages.some(v => Math.hypot(v.x - x, v.y - y) < v.reach + .25)) continue
    const turn = hash(i, 304) * Math.PI, w = mix(.014, .019, hash(i, 305))
    build(x, y, turn, w, w * 1.9, .010, w * .36, i % 3)
    if (hash(i, 306) > .35) build(x + .032 * Math.cos(turn), y + .032 * Math.sin(turn), turn + Math.PI / 2, w * .85, w * 1.4, .005, w * .35, hash(i, 307) > .5 ? 5 : i % 3)
    if (hash(i, 308) < .6) lamps.push([x, y, high(x, y) + .006, .7])
    farms++
  }
  // Cypresses, in ones and twos: by the farms, about the villages, and here and there along the roads.
  const cypress = (x, y, key) => {
    if (inland(x, y) < .3 || toCity(x, y) < .08 || toWater(x, y) < .04) return
    const w = mix(.008, .011, hash(key, 701))
    build(x, y, hash(key, 702) * Math.PI, w, w, .006, mix(.020, .034, hash(key, 703)), 9)
  }
  houses.filter(([x, y, , , , l, , , kind]) => kind < 3 && l > .025 && villages.every(v => Math.hypot(v.x - x, v.y - y) > v.reach + .2)).forEach(([x, y, , turn], i) => {
    for (let k = 0; k < 2; k++) if (hash(i, 711 + k) < .62) { const a = turn + .9 + 3 * hash(i, 713 + k), r = .030 + .014 * hash(i, 715 + k); cypress(x + r * Math.cos(a), y + r * Math.sin(a), i * 2 + k) }
  })
  villages.forEach(({ x, y, reach }, v) => { for (let k = 0; k < 7; k++) { const a = hash(v, 721 + k) * 6.28, r = reach * mix(.55, 1.15, hash(v, 731 + k)); cypress(x + r * Math.cos(a), y + r * Math.sin(a), 900 + v * 9 + k) } })
  roads.forEach(({ points, wide }, v) => {
    for (let k = 4; k < points.length / 3 - 2; k++) {
      // (In short rows, with long gaps.)
      if (noise(k * .04 / .45, v * 5.3) < .63 || k % 2) continue
      const dx = points[k * 3 + 3] - points[k * 3], dy = points[k * 3 + 4] - points[k * 3 + 1], l = Math.hypot(dx, dy) || 1, side = hash(k, 741 + v) < .5 ? -1 : 1
      cypress(points[k * 3] - dy / l * side * (wide * .5 + .012), points[k * 3 + 1] + dx / l * side * (wide * .5 + .012), 2000 + v * 400 + k)
    }
  })
  // The harbour: a mole curving out to shelter it, jetties, boats at them and a few out on the water.
  {
    const b = 190.5 * rad, shore = islandShore(island, b), out = [Math.sin(b), Math.cos(b)], along = [out[1], -out[0]], sea = ISLAND_SEA_KM
    const place = (o, s) => [out[0] * (shore + o) + along[0] * s, out[1] * (shore + o) + along[1] * s]
    const facing = Math.atan2(out[1], out[0])
    for (let k = 0; k < 13; k++) {
      const t = k / 12, angle = t * 1.75, [x, y] = place(-.03 + .27 * Math.sin(angle), -.27 + .26 * (1 - Math.cos(angle)))
      build(x, y, facing - angle - Math.PI / 2, .020, .052, .005, 0, 6, sea - .001)
      if (k === 12) { build(x, y, 0, .012, .012, .026, .006, 6, sea); lamps.push([x, y, sea + .033, 2.2]) }
    }
    for (const s of [-.11, -.01, .09, .19]) {
      const [x, y] = place(.055, s)
      build(x, y, facing - Math.PI / 2, .006, .13, .0025, 0, 7, sea)
      for (const o of [.04, .075, .105]) if (hash(Math.round(s * 100), Math.round(o * 1000)) > .3) { const [bx, by] = place(o, s + .011); build(bx, by, facing, .004, .011, .002, .011, 8, sea) }
    }
    for (let i = 0; i < 11; i++) {
      const [x, y] = place(mix(.5, 3.2, hash(i, 401)), mix(-2.6, 2.6, hash(i, 402)))
      build(x, y, hash(i, 403) * 6.28, .006, .016, .003, .017, 8, sea)
      if (i % 2) lamps.push([x, y, sea + .012, .8])
    }
  }

  // Lanterns for the grape harvest: vineyards spread over the hills, a handful of pickers' lights in each, going along
  // the rows: [east, north, the rows' direction, how far, vineyard, number].
  const lanterns = [], yards = []
  for (let i = 0; i < 9000 && yards.length < 34; i++) {
    const a = hash(i, 601) * 2 * Math.PI, r = 4.6 + 8 * Math.sqrt(hash(i, 602)), x = cityAt[0] + r * Math.cos(a), y = cityAt[1] + r * Math.sin(a) - 1.5
    if (inland(x, y) < .8 || toCity(x, y) < .5 || used(x, y).vine < .6 || yards.some(([u, v]) => Math.hypot(u - x, v - y) < .95)) continue
    const e = .08, rows = Math.atan2(high(x, y + e) - high(x, y - e), high(x + e, y) - high(x - e, y)) + Math.PI / 2, count = 6 + Math.floor(7 * hash(i, 603))
    for (let k = 0; k < count; k++) {
      const u = .34 * (hash(i, 610 + k) - .5), t = .40 * (hash(i, 640 + k) - .5)
      lanterns.push([x + u * Math.cos(rows) - t * Math.sin(rows), y + u * Math.sin(rows) + t * Math.cos(rows), rows, .10 + .12 * hash(i, 670 + k), yards.length, yards.length * 20 + k].map(v => round(v)))
    }
    yards.push([x, y])
  }

  // ---- And the rest.
  const marks = []
  {
    const from = coast(71, .9), to = coast(74, -2.4), ease = []
    for (let k = 0; k <= 40; k++) ease.push([mix(from[0], to[0], k / 40), mix(from[1], to[1], k / 40)])
    roads.push(lay(ease, .036, 1))
  }
  {
    const start = [-6.4, 1.1], d = Math.atan2(volcano[1] - start[1], volcano[0] - start[0])
    for (let k = 0; k < 9; k++) {
      if (k === 5) continue
      const x = start[0] + .19 * k * Math.cos(d), y = start[1] + .19 * k * Math.sin(d)
      build(x, y, d, .011, .019, mix(.034, .044, hash(k, 501)), 0, 6, high(x, y) - .002)
    }
  }
  marks.push([4.9, -14.6, .135], [-9.6, -14.2, .34])
  { const a = 203 * rad, x = volcano[0] + 4.6 * Math.sin(a), y = volcano[1] + 4.6 * Math.cos(a); lamps.push([x, y, high(x, y) + .004, 1]) }

  // ---- Old lava: streams of it down the mountain by the steepest way, spreading as they slow. Into the land-use picture's
  // last channel: over 128 lava, under 128 the villages' trodden ground.
  const { data } = use.image, last = new Float32Array(N * N)
  const spread = (x, y, reach, value) => {
    const [i0, j0] = pixel(x - reach, y + reach), [i1, j1] = pixel(x + reach, y - reach)
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const [a, b] = middle(i, j), d = Math.hypot(a - x, b - y), o = j * N + i, v = value * smooth(reach, reach * .15, d); if (Math.abs(v) > Math.abs(last[o])) last[o] = v }
  }
  for (const [bearing, from, length, wide] of [[207, 2.6, 7.5, .3], [236, 3.4, 8.5, .36], [126, 2.2, 8, .34], [98, 3.6, 6.5, .28], [292, 2.8, 8, .33], [12, 3, 7, .33]]) {
    let x = volcano[0] + from * Math.sin(bearing * rad), y = volcano[1] + from * Math.cos(bearing * rad), hx = Math.sin(bearing * rad), hy = Math.cos(bearing * rad)
    for (let run = 0; run < length; run += .06) {
      const e = .14, gx = high(x + e, y) - high(x - e, y), gy = high(x, y + e) - high(x, y - e), g = Math.hypot(gx, gy) || 1
      hx = hx * .84 - gx / g * .16; hy = hy * .84 - gy / g * .16
      const l = Math.hypot(hx, hy); hx /= l; hy /= l; x += hx * .06; y += hy * .06
      if (inland(x, y) < .2 || toWater(x, y) < .6 || toCity(x, y) < .8) break
      spread(x, y, wide * mix(.75, 1.7, smooth(.3, 1, run / length)) * (.8 + .9 * noise(run * 1.3, bearing)) * mix(.5, 1, smooth(0, 1.6, run)), mix(.45, 1, smooth(0, 1.3, run)))
    }
  }
  for (const { x, y, reach } of villages) spread(x, y, reach * 1.5, -1)
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const o = (j * N * 2 + i) * 3, v = last[j * N + i]
    data[o + N * 3 + 2] = Math.round(128 + 127 * v)
    const clear = 1 - smooth(.1, .35, Math.abs(v))
    data[o] = Math.round(data[o] * clear); data[o + 1] = Math.round(data[o + 1] * clear)
  }
  return { villages: villages.map(v => [round(v.x), round(v.y), v.houses]), houses, roads, lamps: lamps.map(l => l.map(v => round(v))), marks, lanterns, shore: round(islandShore(island, 73 * rad)) }
}
