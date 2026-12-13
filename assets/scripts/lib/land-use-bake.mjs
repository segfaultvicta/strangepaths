// Where Synydron's land is worked (docs/design-plans/2026-12-12-synydron-land.md, step 2): from the baked land and the
// river's course, how well each place suits fields and vines, which way its strips run, and how the Anyder's water
// reaches it. Read by gl/land.js, which decides each parcel by the values at its middle. The user: thick round the city
// and along the river, thinning to wild country; grown over centuries, nothing laid out by the Akademia.
// The picture is two squares side by side (LAND_USE_SIZE each, the land's map at a quarter of its size):
//   left:  how well it suits fields, how well it suits vines, the strips' direction (0–255 for 0–π);
//   right: how far the river is (0–255 for 0 to USE_AWAY km), how far along it (0–255 for 0 to USE_ALONG km), unused.
import { clamp, smooth, noise } from "../../js/oikoumene/sim/maths.js"
import { surfaceTerrainStyles } from "../../js/oikoumene/sim/sites.js"
import { islandShore } from "../../js/oikoumene/sim/terrain.js"
import { anyderCourse } from "../../js/oikoumene/sim/anyder.js"
import { LAND_REACH, LAND_USE_SIZE, USE_AWAY, USE_ALONG, landHeight } from "../../js/oikoumene/sim/land.js"

const { island, city } = surfaceTerrainStyles.near, rad = Math.PI / 180
const cityAt = [city.range * Math.sin(city.bearing * rad), city.range * Math.cos(city.bearing * rad)]
const peaks = [[island.volcano.bearing, island.volcano.range, island.volcano.radius * .86], ...island.cones.map(([b, r, radius]) => [b, r, radius * .8])]
  .map(([b, r, radius]) => [r * Math.sin(b * rad), r * Math.cos(b * rad), radius])

export function bakeLandUse(land) {
  const n = LAND_USE_SIZE, data = new Uint8Array(n * 2 * n * 3), texel = 2 * LAND_REACH / n
  // The river's points (every fifth), with their places along it.
  const river = anyderCourse().reaches.filter(r => r.kind !== "lake").flatMap(r => r.points.map((p, i) => [p[0], p[1], r.s[i], r.half[i]]).filter((_, i) => i % 5 === 0))
  let fields = 0, vines = 0
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + .5) * texel - LAND_REACH, y = LAND_REACH - (j + .5) * texel
    const inland = islandShore(island, Math.atan2(x, y)) - Math.hypot(x, y)
    if (inland <= 0) continue
    let away = 99, along = 0, near = null
    for (const [rx, ry, s, half] of river) { const d = Math.hypot(x - rx, y - ry) - half; if (d < away) { away = d; along = s; near = [rx, ry] } }
    const e = .11, h = landHeight(land, x, y)
    const gx = (landHeight(land, x + e, y) - landHeight(land, x - e, y)) / (2 * e), gy = (landHeight(land, x, y + e) - landHeight(land, x, y - e)) / (2 * e)
    const slope = Math.hypot(gx, gy), toCity = Math.hypot(x - cityAt[0], y - cityAt[1]) - city.radius
    const up = Math.max(0, ...peaks.map(([px, py, r]) => 1 - Math.hypot(x - px, y - py) / r))
    // People's reach: from the city, and from the river below it.
    const settled = Math.max(smooth(8, .8, toCity), smooth(4.5, .6, away) * (y < cityAt[1] + city.radius + 1.5 ? 1 : .25))
    const patchy = .72 + .56 * noise(x / 2.3 + 31, y / 2.3 - 17)
    const open = smooth(.3, .7, inland) * smooth(.25, .08, up) * smooth(.04, .14, toCity)
    // (By the river the ground is too good for vines: fields, though it slopes a little.)
    const byRiver = smooth(1.5, .7, away)
    const field = settled * patchy * open * smooth(.15 + .13 * byRiver, .07 + .08 * byRiver, slope) * smooth(.04, .1, away)
    const vine = (1 - .55 * byRiver) * Math.min(1.15, settled * 1.15) * patchy * open * smooth(.06, .11, slope) * smooth(.5, .33, slope) * smooth(.9, .6, h)
    // Strips run back from the river where it is near, down the slope elsewhere, turned a little from place to place.
    const toRiver = near && away < 2.6 ? Math.atan2(y - near[1], x - near[0]) : slope > .01 ? Math.atan2(gy, gx) : 6 * noise(x / 3, y / 3)
    const angle = ((toRiver + (noise(x / .9 - 5, y / .9 + 3) - .5) * .7) % Math.PI + Math.PI) % Math.PI
    const o = (j * n * 2 + i) * 3, q = o + n * 3
    data[o] = Math.round(255 * clamp(field, 0, 1)); data[o + 1] = Math.round(255 * clamp(vine, 0, 1)); data[o + 2] = Math.round(255 * angle / Math.PI)
    data[q] = Math.round(255 * clamp(away / USE_AWAY, 0, 1)); data[q + 1] = Math.round(255 * clamp(along / USE_ALONG, 0, 1))
    if (field > .45) fields += texel * texel; if (vine > .45) vines += texel * texel
  }
  return { image: { width: n * 2, height: n, channels: 3, data }, fields, vines }
}
