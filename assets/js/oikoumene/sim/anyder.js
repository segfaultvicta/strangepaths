// The Anyder, Synydron's river (2026-12-12, docs/design-plans/2026-12-12-synydron-land.md): its course, width and water
// level, from its spring on the volcano through the city to a small delta. The land is shaped round this course (the
// bake, scripts/lib/land-bake.mjs, carves its valley and lets the rain drain into it), and the water is drawn along it
// (gl/anyder.js), so the river can only ever lie in the bottom of its own valley, and only ever runs down.
// Pure: no DOM, no GL. Lengths in km; (east, north) from the observer; heights on the terrain's scale.
import { clamp, mix, smooth, noise } from "./maths.js"
import { surfaceTerrainStyles } from "./sites.js"
import { islandShore, ISLAND_SEA_KM } from "./terrain.js"

// The mountain reach: from the spring down to where the city's straight lines begin.
const SPRING = [[2.35, 4.9], [2.05, 4.1], [1.35, 3.35], [1.5, 2.5], [2.05, 1.7], [1.75, .75], [1.1, .1], [1.3, -.85], [1.35, -1.6], [.95, -2.35]]
// Its waterfalls: how far down the mountain reach (0–1), and the drop (km).
export const FALLS = [[.16, .16], [.37, .22], [.6, .14]]
// The bends below the city: how many, their greatest swing (radians of heading), and where they end.
const BENDS = 3.5, SWING = 1.4, APEX = [-.75, -19.2]
// Where the river divides. Each arm leaves the reach `of` (0 the river, 1 the first arm…) the way the water is already
// going and parts from it slowly, so a long point of land lies between them: where (steps of STEP past the delta's head
// for the river, a share of its length for an arm), its end (km east of the river's own mouth, at the coast), its
// half-width, and how it wanders.
const ARMS = [
  { of: 0, leaves: -26, aside: 1.5, width: .074, phase: .4 },
  { of: 0, leaves: 16, aside: -1.75, width: .064, phase: 2.6 },
  { of: 2, leaves: .34, aside: -.8, width: .036, phase: 5.2 },
  { of: 1, leaves: .42, aside: .68, width: .030, phase: 1.1 },
]
// Bends the river has cut off and left as still, curved lakes: which bend (0 the first), and the side it lies to.
const OXBOWS = [2, 3]
const STEP = .02

const at = (points, k) => points[clamp(k, 0, points.length - 1)]
// Catmull-Rom through points, sampled about every STEP km.
function spline(points) {
  const out = []
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [at(points, i - 1), points[i], points[i + 1], at(points, i + 2)]
    const n = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / STEP))
    for (let k = 0; k < n; k++) {
      const t = k / n
      out.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)))
    }
  }
  out.push(points.at(-1))
  return out
}
// Points evenly STEP apart along a line of points (whose corners stay within a step).
function even(points) {
  const out = [points[0]]
  let left = STEP
  for (let i = 1; i < points.length; i++) {
    let [ax, ay] = points[i - 1]
    const [bx, by] = points[i]
    let length = Math.hypot(bx - ax, by - ay)
    while (length >= left) {
      const t = left / length
      ax = mix(ax, bx, t); ay = mix(ay, by, t)
      out.push([ax, ay])
      length -= left; left = STEP
    }
    left -= length
  }
  return out
}
// The bends: a heading that swings from side to side as the river goes (a sine-generated curve, the shape real
// meanders take), carried straight to its end.
function meander(from, to) {
  const n = 900, straight = Math.hypot(to[0] - from[0], to[1] - from[1])
  let x = 0, y = 0
  const path = [[0, 0]]
  for (let i = 0; i < n; i++) {
    const t = (i + .5) / n
    const swing = SWING * smooth(0, .16, t) * (1 - .75 * smooth(.86, 1, t)) * (.82 + .36 * noise(t * 5 + 3, 8.5))
    const heading = -Math.PI / 2 + swing * Math.sin(2 * Math.PI * (BENDS * t + .22 * (noise(t * 4 + 1, 2.5) - .5)))
    x += Math.cos(heading) / n; y += Math.sin(heading) / n
    path.push([x, y])
  }
  const scale = straight / Math.hypot(x, y)
  const ex = to[0] - from[0] - x * scale, ey = to[1] - from[1] - y * scale
  return path.map(([px, py], i) => [from[0] + px * scale + ex * i / n, from[1] + py * scale + ey * i / n])
}
const shorePast = (island, [x, y]) => Math.hypot(x, y) - islandShore(island, Math.atan2(x, y))

// A reach of water: { points: [[east, north]], s: km along from the spring (or from its own start), half: half-width,
// level: the water's height, kind }.
let course = null
export function anyderCourse(key = "near") {
  if (course) return course
  const { island, river } = surfaceTerrainStyles[key]
  const [first, last] = river.scratch
  const inCity = river.points.slice(first, last + 1)
  const upper = spline([...SPRING, inCity[0]])
  const below = meander(inCity.at(-1), APEX)
  // Through the delta and out past the waterline.
  const heading = [below.at(-1)[0] - below.at(-12)[0], below.at(-1)[1] - below.at(-12)[1]]
  const turn = Math.hypot(...heading)
  const toSea = spline([APEX, [APEX[0] + heading[0] / turn * .7, APEX[1] + heading[1] / turn * .7 - .2], [-.7, -20.9], [-.62, -22.2], [-.6, -25.5]])
  const line = even([...upper, ...inCity, ...below.slice(1), ...toSea.slice(1)])
  const points = []
  for (const p of line) { points.push(p); if (shorePast(island, p) > .9) break }
  // (Below the delta's head the river sways a little, as its arms do.)
  {
    const [head, sea] = [points.findIndex(p => p[1] < APEX[1]), points.findIndex(p => shorePast(island, p) >= 0)]
    for (let i = head; i < points.length; i++) { const t = clamp((i - head) / (sea - head), 0, 1); points[i] = [points[i][0] - .1 * Math.sin(t * 8.5) * smooth(0, .3, t) * smooth(1, .75, t), points[i][1]] }
  }
  const s = points.map((_, i) => i * STEP)
  const nearest = ([x, y]) => {
    let best = Infinity, index = 0
    points.forEach(([px, py], i) => { const d = Math.hypot(px - x, py - y); if (d < best) { best = d; index = i } })
    return index
  }
  const enter = nearest(inCity[0]), leave = nearest(inCity.at(-1)), apex = nearest(APEX)
  const mouth = points.findIndex(p => shorePast(island, p) >= 0)
  // The water's level, always falling: down the mountain in a concave curve with the falls let into it; a hair's slope
  // through the city, level with its floor; steeper rapids below it, easing out over the flood plain to the sea.
  const city = island.level, sea = ISLAND_SEA_KM
  const drop = FALLS.reduce((sum, [, height]) => sum + height, 0)
  const top = river.spring
  const level = points.map((_, i) => {
    if (i <= enter) {
      const t = i / enter
      const falls = FALLS.reduce((sum, [where, height]) => sum + height * (1 - smooth(where - .004, where + .004, t)), 0)
      return city + .002 + (top - city - drop) * (1 - t) ** 1.75 + falls
    }
    if (i <= leave) return mix(city + .002, city - .004, (i - enter) / (leave - enter))
    const t = clamp((i - leave) / (mouth - leave), 0, 1)
    return sea + .001 + (city - .005 - sea) * (1 - t) ** 2.1
  })
  // (A mouth opens as it meets the sea.)
  const flare = (i, end) => 1 + .9 * smooth(end - 26, end + 12, i)
  const half = points.map((_, i) => {
    if (i <= enter) return river.width / 2 * mix(.2, 1, smooth(0, .9, i / enter))
    if (i <= leave) return river.width / 2
    const t = (i - leave) / (mouth - leave)
    return river.width / 2 * (1 + .75 * smooth(.04, .6, t)) * (1 - .3 * smooth(apex - 5, apex + 30, i)) * flare(i, mouth)
  })
  const main = { kind: "river", points, s, level, half }
  // The delta's other arms: from the water they leave, along its way, round to run straight out at the coast.
  const reaches = [main]
  for (const { of, leaves, aside, width, phase } of ARMS) {
    const parent = reaches[of], parentEnd = parent.points.findIndex(p => shorePast(island, p) >= 0)
    const from = of ? Math.round(leaves * parentEnd) : apex + leaves
    const [ax, ay] = parent.points[from], [px, py] = parent.points[from - 4], run = Math.hypot(ax - px, ay - py)
    const bearing = Math.atan2(points[mouth][0] + aside, points[mouth][1]), r = islandShore(island, bearing)
    const end = [r * Math.sin(bearing), r * Math.cos(bearing)], far = Math.hypot(end[0] - ax, end[1] - ay)
    const u = [(ax - px) / run * far * 1.05, (ay - py) / run * far * 1.05], v = [Math.sin(bearing) * far * .9, Math.cos(bearing) * far * .9]
    const side = [-(end[1] - ay) / far, (end[0] - ax) / far]
    const line = []
    for (let k = 0; k <= 60; k++) {
      const t = k / 60, a = 2 * t ** 3 - 3 * t * t + 1, b = t ** 3 - 2 * t * t + t, d = t ** 3 - t * t
      const wander = .042 * far * Math.sin(t * 11 + phase) * Math.sin(Math.PI * t) ** 2
      line.push([0, 1].map(j => a * [ax, ay][j] + b * u[j] + (1 - a) * end[j] + d * v[j] + side[j] * wander))
    }
    const arm = []
    for (const p of even([...line, [0, 1].map(j => end[j] * (1 + 2 / r))])) { arm.push(p); if (shorePast(island, p) > .9) break }
    const last = arm.findIndex(p => shorePast(island, p) >= 0)
    reaches.push({
      kind: "arm", points: arm, s: arm.map((_, i) => parent.s[from] + i * STEP),
      level: arm.map((_, i) => mix(parent.level[from], sea + .001, clamp(i / last, 0, 1))),
      half: arm.map((_, i) => width * flare(i, last)),
    })
  }
  // The lakes: an arc lying outside a bend, its ends just short of the river.
  const turns = []
  for (let i = leave + 20; i < apex; i++) {
    const bend = k => Math.atan2(points[k + 6][1] - points[k - 6][1], points[k + 6][0] - points[k - 6][0])
    const now = bend(i) - bend(i - 1), next = bend(i + 1) - bend(i)
    if (now * next < 0) turns.push(i)
  }
  const lakes = OXBOWS.filter(k => turns[k + 1]).map(k => {
    const middle = Math.round((turns[k] + turns[k + 1]) / 2), p = points[middle], q = points[middle + 1]
    const a = points[turns[k]], b = points[turns[k + 1]]
    const out = [p[0] - (a[0] + b[0]) / 2, p[1] - (a[1] + b[1]) / 2], far = Math.hypot(...out)
    const u = [out[0] / far, out[1] / far], v = [q[0] - p[0], q[1] - p[1]], n = Math.hypot(...v)
    const r = .36, centre = [p[0] + u[0] * .5, p[1] + u[1] * .5]
    const line = Array.from({ length: 61 }, (_, i) => {
      const angle = (i / 60 - .5) * 3.5
      return [0, 1].map(j => centre[j] + u[j] * r * Math.cos(angle) * 1.1 + v[j] / n * r * Math.sin(angle))
    })
    return { kind: "lake", points: line, s: line.map((_, i) => i * STEP), level: line.map(() => level[middle] + .002), half: line.map((_, i) => .05 * Math.sqrt(Math.max(0, 1 - ((i - 30) / 30) ** 2))) }
  })
  course = { main, reaches: [...reaches, ...lakes], enter, leave, apex, mouth, step: STEP }
  return course
}
