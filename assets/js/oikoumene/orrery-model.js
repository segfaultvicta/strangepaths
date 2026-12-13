// The orrery and the globe's stand: the pure half (no DOM). Design: docs/design-plans/2026-12-11-orrery-and-globe.md;
// ported from its sketch (2026-12-11-orrery-and-globe-sketch.mjs, approved at version 5).
//
// The orrery is built like a tellurion: a slim stem under the sun with arms from collars at different heights; the
// giant rides a telescoping arm whose roller follows an eccentric track (the sun at its focus); the giant stands on a
// post and crank, on an axle tilted with the moon's orbit; the moon's ring is held from above the giant, the moon's
// arm comes from below, so nothing passes through anything. Scale is cheated, as orreries cheat it.
import { newYearTotality, calendarRound, distance, giantRadius, sunRadius, covered } from "./sim/core.js"
import { orbitGeometry } from "./sim/orbit-geometry.js"
import { cloudRotation, storms } from "./sim/weather.js"

export const TAU = Math.PI * 2
const mod = (x, m) => ((x % m) + m) % m
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k]
export const unit = a => scale(a, 1 / Math.hypot(...a))
export const lerp3 = (a, b, t) => add(a, scale(sub(b, a), t))
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
// How near a fraction of a turn is to zero, 1 at the mark and 0 beyond `deg` degrees.
export const nearMark = (turn, deg) => { const f = mod(turn, 1); return Math.max(0, 1 - Math.min(f, 1 - f) * 360 / deg) }

// ---- Geometry, in drawing units ----
export const ORBIT_A = 460    // the track, semi-major
// Its eccentricity, exaggerated (the giant's is 0.2): at perihelion (276) the moon's reach (about 182) still clears
// the sun (38) by about 50, checked over the Round in orrery-model.test.mjs.
export const ECC = .4
export const GIANT_R = 62
export const RING_R = 135     // the moon's ring
export const MOON_R = 22
export const MOON_OUT = RING_R + MOON_R * 1.15   // the moon rides just outside its ring
export const SUN_R = 38
export const ARM_Z = -150     // the giant's arm, below the orbit plane
export const TRACK_Z = -172   // the eccentric track its roller follows
export const CRANK = 1.45     // the axle's ends, in giant radii from its centre
export const ELEV = 34 * Math.PI / 180

// View: x right, y away, z up; the orbit plane is z = 0; perihelion points right, so the sun is at the right focus
// and the long, far winter side reaches left.
const sinE = Math.sin(ELEV), cosE = Math.cos(ELEV)
export const project = ([x, y, z]) => [x, -y * sinE - z * cosE]
export const depth = ([, y, z]) => -y * cosE + z * sinE          // larger is nearer
export const CAM_RIGHT = [1, 0, 0], CAM_UP = [0, sinE, cosE], CAM_TOWARD = [0, -cosE, sinE]
export const trackRadius = anomaly => ORBIT_A * (1 - ECC * ECC) / (1 + ECC * Math.cos(anomaly))
export const trackPoint = (anomaly, z = 0) => { const r = trackRadius(anomaly); return [r * Math.cos(anomaly), r * Math.sin(anomaly), z] }
// The stem's knot, where the drive comes in, hangs below the track's lowest point in the picture, so the drive from
// the crest crosses nothing; the stem's foot a little below that.
export const KNOT_Z = (() => {
  let low = -Infinity
  for (let i = 0; i < 180; i++) low = Math.max(low, project(trackPoint(i / 180 * TAU, TRACK_Z))[1])
  return -(low + 46) / cosE
})()
export const FOOT_Z = KNOT_Z - 40

// The orrery's extent in drawing units over the whole year, for fitting it to the window.
export const EXTENT = (() => {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  const take = v => { const [x, y] = project(v); minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y) }
  for (let i = 0; i < 72; i++) {
    const p = trackPoint(i / 72 * TAU)
    for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1]]) take(add(p, scale(d, MOON_OUT + MOON_R * 1.2)))
  }
  take([0, 0, FOOT_Z - 40])
  return { minX, maxX, minY, maxY }
})()

const turn = (a, [x, y, z]) => { const c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c, z] }

// The orrery at a simulation time, from sim/orbit-geometry.js (the old solar panel's frame, turned so perihelion
// points right). season: 0–1, the eclipse seasons of the astrolabe's eclipse ring (its shading).
export function orreryState(time) {
  const g = orbitGeometry(time)
  const apsis = g.solar.longitude - g.solar.anomaly + Math.PI
  const view = v => turn(-apsis, v)
  const giant = trackPoint(g.solar.anomaly)
  const sunDir = unit(scale(giant, -1))
  const inPlane = v => view(g.toSolarPlane(v))     // the moon's orbit frame → view
  const moonDir = unit(view(g.moon))
  const sep = Math.acos(clamp(dot(scale(moonDir, -1), sunDir), -1, 1))
  const shadow = covered(sep, Math.asin(giantRadius / (Math.hypot(...g.moon) * distance)), g.solar.radius ?? sunRadius)
  const eclipseDay = mod(mod(time - newYearTotality, calendarRound), 260)
  const season = Math.max(smooth(-4, 4, eclipseDay) * (1 - smooth(74, 82, eclipseDay)), smooth(126, 134, eclipseDay) * (1 - smooth(204, 212, eclipseDay)))
  const axes = g.drakonAxes
  return {
    time, g, apsis, view, anomaly: g.solar.anomaly, giant, sunDir, inPlane, axis: unit(inPlane([0, 0, 1])), moonDir, shadow, season,
    prime: view(axes.prime), east: view(axes.east), north: view(axes.north), rotation: cloudRotation(time),
    // the view frame → the moon's body frame (sim/core.js locationFor's), and back
    toBody: n => { const v = turn(apsis, n); return [dot(v, g.toSurfaceFrame([1, 0, 0])), dot(v, g.toSurfaceFrame([0, 1, 0])), dot(v, g.toSurfaceFrame([0, 0, 1]))] },
    fromBody: v => view(g.toSurfaceFrame(v)),
  }
}
// The angle of a direction in the ring's own frame (the moon's orbit frame).
export const ringAngle = (s, v) => Math.atan2(dot(v, s.inPlane([0, 1, 0])), dot(v, s.inPlane([1, 0, 0])))
// Where each part stood at the Round's turn: its marks light as it passes them.
export const ZERO = orreryState(newYearTotality)
export const ZERO_MOON_ANGLE = ringAngle(ZERO, ZERO.moonDir)
export function marks(s) {
  return {
    giant: nearMark((s.anomaly - ZERO.anomaly) / TAU, 5),
    moon: nearMark((ringAngle(s, s.moonDir) - ZERO_MOON_ANGLE) / TAU, 8),
  }
}
// The month studs: the giant's anomaly at each month's start (equal time, so they bunch where it is far).
export const MONTH_ANOMALY = Array.from({ length: 19 }, (_, m) => orreryState(newYearTotality + m * 20).anomaly)
// The solar ring's season colours on the astrolabe, three months each, then the year-end days.
export const SEASON = ["#bcd3d9", "#93b07e", "#6fa3a0", "#cf8648", "#c9a24a", "#77708f"]
export const YEAR_END = "#141a33"
export const SPOKES = [.35, 1.6, 2.85, 4.1, 5.35]   // the track's spokes, at fixed angles

// The closest the moon comes to the sun (surface to surface, drawing units) at a time.
export function sunClearance(s) {
  const m = add(s.giant, scale(s.moonDir, MOON_OUT))
  return Math.hypot(...m) - MOON_R - SUN_R
}

// ---- Enamel (cloisonné) ----
// A box-averaged downscale of an image (rows from the top; `channels` per pixel) to W × H RGB floats.
function shrink(data, width, height, channels, W, H) {
  const out = new Float32Array(W * H * 3), fx = width / W, fy = height / H
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0, n = 0
    const y0 = Math.min(height - 1, Math.floor(y * fy)), y1 = Math.max(y0 + 1, Math.floor((y + 1) * fy))
    const x0 = Math.min(width - 1, Math.floor(x * fx)), x1 = Math.max(x0 + 1, Math.floor((x + 1) * fx))
    for (let sy = y0; sy < y1; sy += 2) for (let sx = x0; sx < x1; sx += 2) {
      const k = (sy * width + sx) * channels; r += data[k]; g += data[k + 1]; b += data[k + 2]; n++
    }
    out[(y * W + x) * 3] = r / n; out[(y * W + x) * 3 + 1] = g / n; out[(y * W + x) * 3 + 2] = b / n
  }
  return out
}
// Box blurs that wrap in longitude: `along` passes along rows only, then `both` passes in both directions.
function blur(px, W, H, along, both) {
  for (let pass = 0; pass < along + both; pass++) {
    const next = new Float32Array(px.length), rows = pass < along ? 0 : 1, cols = pass < along ? 2 : 1
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let ch = 0; ch < 3; ch++) {
      let s = 0, n = 0
      for (let dy = -rows; dy <= rows; dy++) for (let dx = -cols; dx <= cols; dx++) {
        s += px[(Math.min(H - 1, Math.max(0, y + dy)) * W + mod(x + dx, W)) * 3 + ch]; n++
      }
      next[(y * W + x) * 3 + ch] = s / n
    }
    px = next
  }
  return px
}
const W_ENAMEL = 144, H_ENAMEL = 72

// The moon's enamels: five colours by k-means over its colour map (maps.colors, RGBA, rows north to south).
export function moonEnamel(maps, k = 5) {
  const px = blur(shrink(maps.colors, maps.width, maps.height, 4, W_ENAMEL, H_ENAMEL), W_ENAMEL, H_ENAMEL, 0, 2)
  const n = W_ENAMEL * H_ENAMEL, lum = i => px[i * 3] + px[i * 3 + 1] + px[i * 3 + 2]
  const sorted = Array.from({ length: n }, (_, i) => i).sort((a, b) => lum(a) - lum(b))
  let centres = Array.from({ length: k }, (_, j) => { const i = sorted[Math.floor((j + .5) / k * n)]; return [px[i * 3], px[i * 3 + 1], px[i * 3 + 2]] })
  for (let it = 0; it < 20; it++) {
    const sum = centres.map(() => [0, 0, 0, 0])
    for (let i = 0; i < n; i++) {
      const best = nearest(centres, px[i * 3], px[i * 3 + 1], px[i * 3 + 2])
      sum[best][0] += px[i * 3]; sum[best][1] += px[i * 3 + 1]; sum[best][2] += px[i * 3 + 2]; sum[best][3]++
    }
    centres = sum.map((s, j) => s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : centres[j])
  }
  // enamel is vivid: spread the colours apart a little from their mean
  const mean = [0, 1, 2].map(ch => centres.reduce((s, c) => s + c[ch], 0) / k)
  const palette = centres.map(c => c.map((v, ch) => Math.round(clamp(mean[ch] + (v - mean[ch]) * 1.25, 0, 255))))
  return { w: W_ENAMEL, h: H_ENAMEL, px, mode: "nearest", centres, palette, southUp: false }
}
function nearest(centres, r, g, b) {
  let best = 0, bd = Infinity
  for (let j = 0; j < centres.length; j++) { const m = centres[j], d = (r - m[0]) ** 2 + (g - m[1]) ** 2 + (b - m[2]) ** 2; if (d < bd) { bd = d; best = j } }
  return best
}
// The giant's enamels, chosen by hand from its character: four bands of violet by lightness quantile, peach for its
// warmest, brightest streaks (enamel 4), and rose for the big central storm (5, inlaid by stormInlay). Blurred
// along longitude so the enamel forms its bands. `cloud` is sim/weather.js's cloud map (RGB, rows south to north).
export function giantEnamel(cloud) {
  const px = blur(shrink(cloud.color, cloud.width, cloud.height, 3, W_ENAMEL, H_ENAMEL), W_ENAMEL, H_ENAMEL, 5, 1)
  const n = W_ENAMEL * H_ENAMEL
  const L = i => .3 * px[i * 3] + .55 * px[i * 3 + 1] + .15 * px[i * 3 + 2]
  const ls = Array.from({ length: n }, (_, i) => L(i)).sort((a, b) => a - b)
  const ws = Array.from({ length: n }, (_, i) => px[i * 3] - px[i * 3 + 2]).sort((a, b) => a - b)
  const q = (a, f) => a[Math.floor(f * (a.length - 1))]
  return {
    w: W_ENAMEL, h: H_ENAMEL, px, mode: "bands", southUp: true,
    bands: [q(ls, .3), q(ls, .6), q(ls, .85)], warm: q(ws, .93), warmL: q(ls, .55),
    palette: [[52, 40, 104], [96, 74, 160], [134, 128, 214], [196, 182, 236], [238, 172, 138], [214, 128, 146]],
  }
}
// The enamel at a longitude and latitude (radians): bilinear in the blurred colour, then classified.
export function enamelAt(e, lon, lat) {
  const fx = mod(lon / TAU + .5, 1) * e.w - .5, fy = clamp((e.southUp ? lat / Math.PI + .5 : .5 - lat / Math.PI) * e.h - .5, 0, e.h - 1.001)
  const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0
  const xa = mod(x0, e.w), xb = mod(x0 + 1, e.w), ya = y0 * e.w, yb = Math.min(e.h - 1, y0 + 1) * e.w
  const at = ch => {
    const a = e.px[(ya + xa) * 3 + ch], b = e.px[(ya + xb) * 3 + ch], c = e.px[(yb + xa) * 3 + ch], d = e.px[(yb + xb) * 3 + ch]
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty
  }
  const r = at(0), g = at(1), b = at(2)
  if (e.mode === "bands") {
    const l = .3 * r + .55 * g + .15 * b
    if (r - b > e.warm && l > e.warmL) return 4
    return l < e.bands[0] ? 0 : l < e.bands[1] ? 1 : l < e.bands[2] ? 2 : 3
  }
  return nearest(e.centres, r, g, b)
}
// The storm cluster, inlaid as cloisonné spirals (sim/weather.js storms: an eye at longitude x and latitude y,
// radians; w and h its half-size; turn its sense). The big central storm is rose, the warm ones peach, the rest
// lavender, each with a deep eye. Returns an enamel index, or -1 outside every storm.
export function stormInlay(lon, lat) {
  const latitudeScale = Math.max(.3, Math.cos(lat))
  for (let i = 0; i < storms.length; i++) {
    const eye = storms[i]
    const around = mod(lon - eye.x + Math.PI, TAU) - Math.PI
    const qx = around * latitudeScale / eye.w, qy = (lat - eye.y) / eye.h + .1 * qx
    const r = Math.hypot(qx, qy)
    if (r > .95) continue
    if (r < .2) return 0
    const arm = mod(r * 2.4 - eye.turn * Math.atan2(qy, qx) / TAU * 2, 1)
    return arm < .5 ? (i === 0 ? 5 : eye.warm > .5 ? 4 : 3) : (i === 0 ? 4 : 2)
  }
  return -1
}
// The giant's enamel at a surface normal in the view frame.
export function giantEnamelAt(e, s, n) {
  const lon = mod(Math.atan2(dot(n, s.east), dot(n, s.prime)) + s.rotation + Math.PI, TAU) - Math.PI
  const lat = Math.asin(clamp(dot(n, s.north), -1, 1))
  const storm = stormInlay(lon, lat)
  return storm >= 0 ? storm : enamelAt(e, lon, lat)
}
// The moon's enamel at a surface normal in the view frame.
export function moonEnamelAt(e, s, n) {
  const body = s.toBody(n)
  return enamelAt(e, Math.atan2(body[1], body[0]), Math.asin(clamp(body[2], -1, 1)))
}

// ---- Layout ----
// Where things go, in page px: `view` {width, height}; `device` and `readout` are the astrolabe's and its readout's
// rects. The orrery is tucked into the top-left corner (at most three-quarters of the height above the astrolabe and
// a third of the width); the drive runs from behind the crest to its knot. The globe stands bottom right, its stand's
// foot on the readout's axle. Returns { k, unitPx, origin, crest, knot, readoutRight, globe: { x, y, r, base, foot } }:
// origin is the sun's place, k the orrery's px per unit, unitPx the astrolabe's; globe r is its radius (px), base the
// axle's line, foot where the axle meets the stand.
export function layout(view, device, readout) {
  const unitPx = device.height / 1060                       // the astrolabe's drawing units
  const devX = u => device.left + (u + 500) * unitPx, devY = u => device.top + (u + 560) * unitPx
  const k = Math.max(.05, Math.min((device.top - 30) * .75 / (EXTENT.maxY - EXTENT.minY), view.width * .34 / (EXTENT.maxX - EXTENT.minX)))
  const origin = [6 - EXTENT.minX * k, 4 - EXTENT.minY * k]
  const crest = [devX(0), devY(-528)]
  const knot = [origin[0], origin[1] + project([0, 0, KNOT_Z])[1] * k]
  const base = readout.top + readout.height / 2
  const r = Math.max(30, Math.min(170 * unitPx * 1.5, (view.height - 40) * .19))
  // y: the globe's centre, high enough over its stand that the cup clears the gimbal round it (orrery.js drawStand).
  const x = view.width - 24 - r * 1.5, y = base - r * 2.28
  return { k, unitPx, origin, crest, knot, readoutRight: readout.right - 4, globe: { x, y, r, base, foot: x - r * .62 } }
}
