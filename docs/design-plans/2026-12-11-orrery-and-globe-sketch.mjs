// The orrery and globe sketch (docs/design-plans/2026-12-11-orrery-and-globe.md), built into
// 2026-12-11-orrery-and-globe-sketch.html by 2026-12-11-orrery-and-globe-build.mjs. It runs the real astrolabe
// (assets/js/oikoumene/astrolabe.js) and draws the orrery (top left, driven from the chronometer) and the globe
// (bottom right, on the readout's axle) from the real simulation, on one canvas behind the device.
//
// Version 2: the orrery is built like a tellurion (a Trippensee planetarium, a Rowley orrery): a slim pillar under
// the sun with arms radiating from collars at different heights; the giant rides a telescoping arm whose roller
// follows an eccentric track (the sun at its focus); the giant stands on a post and crank, on an axle tilted with the
// moon's orbit; the moon's ring is held from above the giant, the moon's arm comes from below, so nothing passes
// through anything. Bodies are cloisonné enamel. The globe levitates over its pedestal, with a filigree
// pair of gold rings crossing at the Egregore (version 3).
import { createAstrolabe } from "../../assets/js/oikoumene/astrolabe.js"
import { realignment } from "../../assets/js/oikoumene/astrolabe-model.js"
import { decodeEclipseTable } from "../../assets/js/oikoumene/sim/eclipse-table.js"
import { newYearTotality, calendarRound, starAt, moonFrame, locationFor, distance, giantRadius, moonRadius, sunRadius, covered } from "../../assets/js/oikoumene/sim/core.js"
import { orbitGeometry } from "../../assets/js/oikoumene/sim/orbit-geometry.js"
import { cloudRotation, storms } from "../../assets/js/oikoumene/sim/weather.js"
import { createItinerary } from "../../assets/js/oikoumene/sim/egregore.js"
import { sites, siteOrder } from "../../assets/js/oikoumene/sim/sites.js"

const T0 = newYearTotality, ROUND = calendarRound
const TAU = Math.PI * 2
const mod = (x, m) => ((x % m) + m) % m
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const near = (f, deg) => Math.max(0, 1 - Math.min(f, 1 - f) * 360 / deg)   // f: fraction of a turn from a mark
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k]
const unit = a => scale(a, 1 / Math.hypot(...a))
const lerp3 = (a, b, t) => add(a, scale(sub(b, a), t))

// ---- The orrery's geometry (cheated in scale, as orreries are), in drawing units ----
const ORBIT_A = 460          // the track, semi-major
const E = .4                 // its eccentricity, exaggerated (the giant's is 0.2; the solar panel draws 0.46): at
                             // perihelion (276) the moon's reach (about 182) still clears the sun (38) by 50
const GIANT_R = 62
const RING_R = 135           // the moon's ring
const MOON_R = 22
const SUN_R = 38
const ARM_Z = -150           // the giant's arm, below the orbit plane
const TRACK_Z = -172         // the eccentric track its roller follows
const CRANK = 1.45           // the axle's ends, in giant radii from its centre
const ELEV = 34 * Math.PI / 180

// View: x right, y away, z up; the orbit plane is z = 0; perihelion points right, so the sun is at the right focus
// and the long, far winter side reaches left.
const sinE = Math.sin(ELEV), cosE = Math.cos(ELEV)
const project = ([x, y, z]) => [x, -y * sinE - z * cosE]
const depth = ([, y, z]) => -y * cosE + z * sinE          // larger is nearer
const CAM_RIGHT = [1, 0, 0], CAM_UP = [0, sinE, cosE], CAM_TOWARD = [0, -cosE, sinE]
const trackRadius = anomaly => ORBIT_A * (1 - E * E) / (1 + E * Math.cos(anomaly))
const trackPoint = (anomaly, z = 0) => { const r = trackRadius(anomaly); return [r * Math.cos(anomaly), r * Math.sin(anomaly), z] }
// The pillar's knot, where the drive comes in, hangs below the track's nearest point (in the picture), so the drive
// crosses nothing; its foot a little below that.
const KNOT_Z = (() => {
  let low = -Infinity
  for (let i = 0; i < 180; i++) low = Math.max(low, project(trackPoint(i / 180 * TAU, TRACK_Z))[1])
  return -(low + 46) / cosE
})()
const FOOT_Z = KNOT_Z - 40

// Frames: the view frame is the solar panel's frame (sim/orbit-geometry.js) turned so perihelion points right.
const apsisOf = g => g.solar.longitude - g.solar.anomaly + Math.PI
const turn = (a, [x, y, z]) => { const c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c, z] }
// The moon body ↔ solar plane: toSurfaceFrame is body → solar plane, a rotation; its transpose goes back.
function bodyFromSolar(g, v) {
  return [dot(v, g.toSurfaceFrame([1, 0, 0])), dot(v, g.toSurfaceFrame([0, 1, 0])), dot(v, g.toSurfaceFrame([0, 0, 1]))]
}

function orreryState(civil) {
  const time = T0 + mod(civil, ROUND)
  const g = orbitGeometry(time)
  const apsis = apsisOf(g)
  const view = v => turn(-apsis, v)
  const giant = trackPoint(g.solar.anomaly)
  const sunDir = unit(scale(giant, -1))
  const inPlane = v => view(g.toSolarPlane(v))     // the moon's orbit frame → view frame
  const moonDir = unit(view(g.moon))
  const moonDistance = Math.hypot(...g.moon) * distance
  const sep = Math.acos(clamp(dot(scale(moonDir, -1), sunDir), -1, 1))
  const shadow = covered(sep, Math.asin(giantRadius / moonDistance), g.solar.radius ?? sunRadius)
  const eclipseDay = mod(mod(civil, ROUND), 260)
  const season = Math.max(smooth(-4, 4, eclipseDay) * (1 - smooth(74, 82, eclipseDay)), smooth(126, 134, eclipseDay) * (1 - smooth(204, 212, eclipseDay)))
  const axes = g.drakonAxes
  return { time, g, apsis, view, anomaly: g.solar.anomaly, giant, sunDir, inPlane, axis: unit(inPlane([0, 0, 1])), moonDir, shadow, season,
    prime: view(axes.prime), east: view(axes.east), north: view(axes.north), rotation: cloudRotation(time) }
}
const ZERO = orreryState(0)
const angleIn = (s, v) => Math.atan2(dot(v, s.inPlane([0, 1, 0])), dot(v, s.inPlane([1, 0, 0])))   // in the ring's frame

// ---- Drawing helpers ----
function brassAcross(ctx, a, b, w) {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len * w / 2, ny = dx / len * w / 2
  const g = ctx.createLinearGradient(a[0] + nx, a[1] + ny, a[0] - nx, a[1] - ny)
  g.addColorStop(0, "#5a3f17"); g.addColorStop(.3, "#f6e3ac"); g.addColorStop(.55, "#c89a52"); g.addColorStop(1, "#4d3612")
  return g
}
function rod2(ctx, a, b, w) {   // a brass rod between screen points
  ctx.lineCap = "round"
  ctx.strokeStyle = "#3a2a0e"; ctx.lineWidth = w + 1.2; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke()
  ctx.strokeStyle = brassAcross(ctx, a, b, w); ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke()
}
function ball(ctx, x, y, r, light = "#fff6d6", mid = "#c89a52", dark = "#4d3612") {
  const g = ctx.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r)
  g.addColorStop(0, light); g.addColorStop(.45, mid); g.addColorStop(1, dark)
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill()
}
function crystal(ctx, x, y, r, glow = 0, tint = [191, 243, 255], squeeze = 1) {
  if (glow > .01) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 4)
    g.addColorStop(0, `rgba(${tint},${.6 * glow})`); g.addColorStop(1, `rgba(${tint},0)`)
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 4, 0, TAU); ctx.fill()
  }
  const w = r * .7 * squeeze
  ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + w, y); ctx.lineTo(x, y + r); ctx.lineTo(x - w, y); ctx.closePath()
  const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r)
  g.addColorStop(0, "#f4feff"); g.addColorStop(.5, "#9fd6ea"); g.addColorStop(1, "#8a7de0")
  ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = "rgba(234,252,255,.9)"; ctx.lineWidth = .8; ctx.stroke()
}

// ---- Enamel (cloisonné): palette indices from the build, gold wire where neighbouring pixels differ ----
const enamels = JSON.parse(document.getElementById("enamels").textContent)
for (const e of Object.values(enamels)) e.px = Uint8Array.from(atob(e.rgb), ch => ch.charCodeAt(0))
// southUp: the giant's cloud map runs south to north (sim/weather.js drakonSurface); the moon's north to south.
const enamelAt = (e, lon, lat, southUp) => {
  // bilinear in the blurred colour (wrapping in longitude), then the nearest enamel
  const fx = mod(lon / TAU + .5, 1) * e.w - .5, fy = clamp((southUp ? lat / Math.PI + .5 : .5 - lat / Math.PI) * e.h - .5, 0, e.h - 1.001)
  const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0
  const xa = mod(x0, e.w), xb = mod(x0 + 1, e.w), ya = y0 * e.w, yb = Math.min(e.h - 1, y0 + 1) * e.w
  let best = 0, bd = Infinity
  const c = [0, 1, 2].map(ch => {
    const a = e.px[(ya + xa) * 3 + ch], b = e.px[(ya + xb) * 3 + ch], cc = e.px[(yb + xa) * 3 + ch], d = e.px[(yb + xb) * 3 + ch]
    return (a * (1 - tx) + b * tx) * (1 - ty) + (cc * (1 - tx) + d * tx) * ty
  })
  if (e.mode === "bands") {
    const l = .3 * c[0] + .55 * c[1] + .15 * c[2]
    if (c[0] - c[2] > e.warm && l > e.warmL) return 4
    return l < e.bands[0] ? 0 : l < e.bands[1] ? 1 : l < e.bands[2] ? 2 : 3
  }
  e.centres.forEach((m, j) => { const dd = (c[0] - m[0]) ** 2 + (c[1] - m[1]) ** 2 + (c[2] - m[2]) ** 2; if (dd < bd) { bd = dd; best = j } })
  return best
}
const enamelCache = new Map()
const SPEC = unit([-.4, .5, 1])
// sample(n) → palette index and light(n) → 0–1, for n the surface normal in the view frame; dark: the night colour.
function enamelSphere(ctx, x, y, radius, e, sample, light, dark) {
  const size = Math.max(4, Math.ceil(radius * 2))
  let entry = enamelCache.get(size)
  if (!entry) {
    const canvas = document.createElement("canvas"); canvas.width = canvas.height = size
    entry = { canvas, ctx: canvas.getContext("2d"), image: new ImageData(size, size), ids: new Int16Array(size * size), lit: new Float32Array(size * size), spec: new Float32Array(size * size) }
    enamelCache.set(size, entry)
  }
  const { image, ids, lit, spec } = entry, data = image.data
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const u = (i + .5) / size * 2 - 1, v = 1 - (j + .5) / size * 2, rr = u * u + v * v, k = j * size + i
    if (rr > 1) { ids[k] = -1; continue }
    const w = Math.sqrt(1 - rr)
    const n = [CAM_RIGHT[0] * u + CAM_UP[0] * v + CAM_TOWARD[0] * w, CAM_RIGHT[1] * u + CAM_UP[1] * v + CAM_TOWARD[1] * w, CAM_RIGHT[2] * u + CAM_UP[2] * v + CAM_TOWARD[2] * w]
    ids[k] = sample(n); lit[k] = light(n)
    spec[k] = Math.pow(Math.max(0, u * SPEC[0] + v * SPEC[1] + w * SPEC[2]), 90)
  }
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const k = j * size + i, p = k * 4, id = ids[k]
    if (id < 0) { data[p + 3] = 0; continue }
    const right = i + 1 < size ? ids[k + 1] : -1, down = j + 1 < size ? ids[k + size] : -1
    const wire = (right >= 0 && right !== id) || (down >= 0 && down !== id)
    const base = wire ? [226, 190, 112] : e.palette[id]
    const l = lit[k], sp = spec[k] * (.35 + .65 * l)
    for (let ch = 0; ch < 3; ch++) data[p + ch] = clamp(base[ch] * (.14 + .86 * l) + dark[ch] * (1 - l) + 150 * sp, 0, 255)
    const u = (i + .5) / size * 2 - 1, v = 1 - (j + .5) / size * 2, rr = u * u + v * v
    data[p + 3] = rr > .9 ? 255 * clamp((1 - rr) / .1, 0, 1) : 255
  }
  entry.ctx.putImageData(image, 0, 0)
  ctx.drawImage(entry.canvas, x - size / 2, y - size / 2)
  ctx.strokeStyle = "rgba(240,215,154,.7)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, size / 2 - .5, 0, TAU); ctx.stroke()
}

// The storm cluster, inlaid as cloisonné spirals (sim/weather.js storms: eye at longitude x, latitude y, radians;
// w and h its half-size; turn its sense). The big central storm is rose, the warm ones peach, the rest lavender, each
// with a deep eye. Returns an enamel index, or -1 outside every storm.
function stormInlay(lon, lat) {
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

// ---- The colour map, for the globe ----
let map = null
function loadMap(src) {
  const img = new Image()
  img.onload = () => {
    const c = document.createElement("canvas"); c.width = img.width; c.height = img.height
    const cx = c.getContext("2d"); cx.drawImage(img, 0, 0)
    map = { w: img.width, h: img.height, data: cx.getImageData(0, 0, img.width, img.height).data }
  }
  img.src = src
}
function mapAt(n) {
  if (!map) return [90, 100, 90]
  const lat = Math.asin(clamp(n[2], -1, 1)), lon = Math.atan2(n[1], n[0])
  const x = Math.floor(mod(lon / TAU + .5, 1) * map.w), y = Math.floor(clamp(.5 - lat / Math.PI, 0, .9999) * map.h)
  const k = (y * map.w + x) * 4
  return [map.data[k], map.data[k + 1], map.data[k + 2]]
}

// ---- The orrery, drawn back to front: every part is cut into pieces, each with its depth ----
const SEASON = ["#bcd3d9", "#93b07e", "#6fa3a0", "#cf8648", "#c9a24a", "#77708f"]
const MONTH_ANOMALY = Array.from({ length: 19 }, (_, m) => orreryState(m * 20).anomaly)
const SPOKES = [.35, 1.6, 2.85, 4.1, 5.35]   // the track's spokes, at fixed angles

function drawOrrery(ctx, s, o, k, now, line, site) {
  const P = v => { const [x, y] = project(v); return [o[0] + x * k, o[1] + y * k] }
  const items = []
  const put = (d, draw) => items.push({ d, draw })
  const rod = (a, b, w, pieces = 6) => {
    for (let i = 0; i < pieces; i++) {
      const p = lerp3(a, b, i / pieces), q = lerp3(a, b, (i + 1) / pieces)
      put(depth(lerp3(p, q, .5)), () => piece(P(p), P(q), w * k))
    }
  }
  // one piece of a rod: butt ends, stretched half a pixel each way so neighbours meet flush
  const piece = (a, b, w) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, ex = dx / len * .6, ey = dy / len * .6
    const p = [a[0] - ex, a[1] - ey], q = [b[0] + ex, b[1] + ey]
    ctx.lineCap = "butt"
    ctx.strokeStyle = "#3a2a0e"; ctx.lineWidth = w + 1.2; ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.stroke()
    ctx.strokeStyle = brassAcross(ctx, p, q, w); ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.stroke()
  }
  const band = (a, b, w, dark, light) => {   // a piece of a ring or track, flush the same way
    const p = P(a), q = P(b), dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1, ex = dx / len * .6, ey = dy / len * .6
    ctx.lineCap = "butt"
    ctx.strokeStyle = dark; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(p[0] - ex, p[1] - ey); ctx.lineTo(q[0] + ex, q[1] + ey); ctx.stroke()
    ctx.strokeStyle = light; ctx.lineWidth = w * .42; ctx.beginPath(); ctx.moveTo(p[0] - ex, p[1] - ey); ctx.lineTo(q[0] + ex, q[1] + ey); ctx.stroke()
  }
  const knob = (v, r, colours = []) => put(depth(v) + .01, () => { const [x, y] = P(v); ball(ctx, x, y, r * k, ...colours) })
  const markGiant = near(mod(s.anomaly - ZERO.anomaly, TAU) / TAU, 5)
  const moonAngle = angleIn(s, s.moonDir), zeroMoonAngle = angleIn(ZERO, ZERO.moonDir)
  const markMoon = near(mod(moonAngle - zeroMoonAngle, TAU) / TAU, 8)

  // The pillar, its collars and its foot; the sun on top.
  rod([0, 0, FOOT_Z], [0, 0, -SUN_R * .8], 11, 10)
  for (const z of [ARM_Z, TRACK_Z]) knob([0, 0, z], 10)
  put(depth([0, 0, FOOT_Z]) - 1, () => {   // the knot (a gear housing) and a finial below it
    const [x, y] = P([0, 0, KNOT_Z]); ball(ctx, x, y, 16 * k)
    ctx.strokeStyle = "#3a2a0e"; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y, 16 * k, 5 * k, 0, 0, TAU); ctx.stroke()
    const [fx, fy] = P([0, 0, FOOT_Z])
    ctx.fillStyle = brassAcross(ctx, [fx, fy - 10 * k], [fx, fy + 20 * k], 12 * k)
    ctx.beginPath(); ctx.moveTo(fx - 7 * k, fy - 6 * k); ctx.lineTo(fx + 7 * k, fy - 6 * k); ctx.lineTo(fx, fy + 18 * k); ctx.closePath(); ctx.fill()
    crystal(ctx, fx, fy + 22 * k, 5 * k, .2)
  })
  put(depth([0, 0, 0]), () => {
    const [x, y] = P([0, 0, 0]), R = SUN_R * k
    const glow = ctx.createRadialGradient(x, y, 0, x, y, R * (3 + 2 * line))
    glow.addColorStop(0, `rgba(255,236,190,${.55 + .4 * line})`); glow.addColorStop(.35, `rgba(255,210,140,${.18 + .3 * line})`); glow.addColorStop(1, "rgba(255,200,120,0)")
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, R * (3 + 2 * line), 0, TAU); ctx.fill()
    ctx.save(); ctx.translate(x, y)
    for (let i = 0; i < 8; i++) {
      const a0 = i / 8 * TAU + now * .00004, a1 = (i + 1) / 8 * TAU + now * .00004
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a0) * R, Math.sin(a0) * R * .92); ctx.lineTo(Math.cos(a1) * R, Math.sin(a1) * R * .92); ctx.closePath()
      const l = .55 + .45 * Math.cos(a0 - 2.2)
      ctx.fillStyle = `rgb(255,${Math.round(200 + 50 * l)},${Math.round(120 + 110 * l)})`; ctx.fill()
      ctx.strokeStyle = "rgba(255,250,230,.8)"; ctx.lineWidth = .7; ctx.stroke()
    }
    ctx.restore()
  })

  // The track: an eccentric brass band (the sun at its focus) with enamel month studs, cool where the giant is far
  // (winter), warm where it is near (summer). Held by spokes from the pillar's lower collar.
  const N = 96
  for (let i = 0; i < N; i++) {
    const a = trackPoint(i / N * TAU, TRACK_Z), b = trackPoint((i + 1) / N * TAU, TRACK_Z)
    put(depth(lerp3(a, b, .5)), () => band(a, b, 7 * k, "#5a3f17", "#e6c784"))
  }
  for (const a of SPOKES) rod([0, 0, TRACK_Z], trackPoint(a, TRACK_Z), 4, 8)
  MONTH_ANOMALY.forEach((an, m) => {
    const v = trackPoint(an, TRACK_Z + 4)
    put(depth(v) + .02, () => {
      const [x, y] = P(v), r = (m % 3 ? 4 : 6) * k
      ctx.fillStyle = m < 18 ? SEASON[Math.floor(m / 3)] : "#141a33"
      ctx.strokeStyle = "#f0d79a"; ctx.lineWidth = 1
      ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, TAU); ctx.fill(); ctx.stroke()
    })
  })
  { const v = trackPoint(ZERO.anomaly, TRACK_Z), w = add(v, scale(unit([v[0], v[1], 0]), 20)); put(depth(w) + .02, () => { const [x, y] = P(w); crystal(ctx, x, y, 7 * k, markGiant) }) }

  // The arm: a sleeve from the upper collar, a rod sliding in it to the carriage, a roller down onto the track.
  const G = s.giant
  const carriage = [G[0], G[1], ARM_Z]
  { const f = ORBIT_A * (1 - E) * .8 / Math.hypot(G[0], G[1]); rod([0, 0, ARM_Z], [G[0] * f, G[1] * f, ARM_Z], 12, 4) }
  rod([0, 0, ARM_Z], carriage, 6, 10)
  knob(carriage, 9)
  rod(carriage, [G[0], G[1], TRACK_Z + 3], 4, 1)
  knob([G[0], G[1], TRACK_Z + 2], 6, ["#fff6d6", "#9b7a3e", "#3a2a0e"])

  // The giant's mount: a post up from the carriage, a crank to the axle's lower end, the axle through the giant.
  const A = sub(G, scale(s.axis, GIANT_R * CRANK)), T = add(G, scale(s.axis, GIANT_R * CRANK))
  const lowerEnd = A[2] < T[2] ? A : T, upperEnd = A[2] < T[2] ? T : A
  const postTop = [G[0], G[1], Math.min(lowerEnd[2] - 18, -GIANT_R * .9)]
  rod(carriage, postTop, 8, 3)
  knob(postTop, 7)
  rod(postTop, lowerEnd, 6, 3)
  knob(lowerEnd, 7)
  rod(lowerEnd, add(G, scale(unit(sub(lowerEnd, G)), GIANT_R)), 5, 2)
  rod(add(G, scale(unit(sub(upperEnd, G)), GIANT_R)), upperEnd, 5, 2)
  knob(upperEnd, 7)
  put(depth(upperEnd) + .03, () => { const [x, y] = P(add(upperEnd, scale(unit(sub(upperEnd, G)), 12))); crystal(ctx, x, y, 6 * k, .2) })

  // The ring, the moon's orbit, held by three spokes from the axle's upper end (over the giant's pole). Its node
  // jewels light through the eclipse seasons; a small crystal marks where the moon stood at the Round's turn.
  const ringAt = a => add(G, scale(s.inPlane([Math.cos(a), Math.sin(a), 0]), RING_R))
  const RN = 64
  for (let i = 0; i < RN; i++) {
    const a = ringAt(i / RN * TAU), b = ringAt((i + 1) / RN * TAU)
    put(depth(lerp3(a, b, .5)), () => band(a, b, 5 * k, "#6b4c1e", "#f0d79a"))
  }
  for (const a of [Math.PI / 2, Math.PI / 2 + TAU / 3, Math.PI / 2 + 2 * TAU / 3]) rod(upperEnd, ringAt(a), 3, 8)
  for (const a of [0, Math.PI]) {
    const v = ringAt(a)
    put(depth(v) + .05, () => { const [x, y] = P(v); crystal(ctx, x, y, 9 * k, .2 + .95 * s.season, [255, 226, 170]) })
  }
  { const v = ringAt(zeroMoonAngle); put(depth(v) + .04, () => { const [x, y] = P(v); crystal(ctx, x, y, 5 * k, markMoon) }) }

  // The moon's arm from the axle's lower end, out past the ring; the moon rides just outside it.
  const M = add(G, scale(s.moonDir, RING_R + MOON_R * 1.15))
  rod(lowerEnd, sub(M, scale(unit(sub(M, lowerEnd)), MOON_R * .8)), 3.5, 8)

  // The giant: enamelled from its cloud map (the storm cluster and all), turning every 14 hours, lit from the sun.
  put(depth(G), () => {
    const [x, y] = P(G)
    enamelSphere(ctx, x, y, GIANT_R * k, enamels.giant,
      n => {
        const lon = mod(Math.atan2(dot(n, s.east), dot(n, s.prime)) + s.rotation + Math.PI, TAU) - Math.PI, lat = Math.asin(clamp(dot(n, s.north), -1, 1))
        const storm = stormInlay(lon, lat)
        return storm >= 0 ? storm : enamelAt(enamels.giant, lon, lat, true)
      },
      n => smooth(-.1, .3, dot(n, s.sunDir)), [16, 10, 40])
    const behind = clamp(dot(s.sunDir, scale(CAM_TOWARD, -1)), 0, 1)
    if (behind > .05) { ctx.strokeStyle = `rgba(255,226,180,${.6 * behind})`; ctx.lineWidth = 1.8 * k; ctx.beginPath(); ctx.arc(x, y, GIANT_R * k - 1, 0, TAU); ctx.stroke() }
  })

  // The moon: enamelled, the chosen site's pin, a violet halo in the giant's shadow.
  put(depth(M), () => {
    const [x, y] = P(M), R = MOON_R * k
    if (s.shadow > .01) {
      const gr = ctx.createRadialGradient(x, y, R * .9, x, y, R * 2.6)
      gr.addColorStop(0, `rgba(190,170,255,${.55 * s.shadow})`); gr.addColorStop(1, "rgba(190,170,255,0)")
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, R * 2.6, 0, TAU); ctx.fill()
    }
    enamelSphere(ctx, x, y, R, enamels.moon, n => {
      const body = bodyFromSolar(s.g, turn(s.apsis, n))
      return enamelAt(enamels.moon, Math.atan2(body[1], body[0]), Math.asin(clamp(body[2], -1, 1)), false)
    }, n => smooth(-.08, .2, dot(n, s.sunDir)) * (1 - .85 * s.shadow), [18, 14, 46])
    const dir = s.view(s.g.toSurfaceFrame(locationFor(sites[site].lat, sites[site].lon).zenith))
    const facing = dot(dir, CAM_TOWARD)
    if (facing > -.1) {
      const tip = P(add(M, scale(dir, MOON_R * 1.6))), at = P(add(M, scale(dir, MOON_R)))
      ctx.globalAlpha = smooth(-.1, .25, facing)
      ctx.strokeStyle = "#f0d79a"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(...at); ctx.lineTo(...tip); ctx.stroke()
      crystal(ctx, tip[0], tip[1], 5 * k, .7)
      ctx.globalAlpha = 1
    }
  })

  items.sort((a, b) => a.d - b.d)
  for (const it of items) it.draw()
}

// Extent of the orrery in drawing units, over the whole year, for fitting it to the screen.
const EXTENT = (() => {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  const take = v => { const [x, y] = project(v); minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y) }
  for (let i = 0; i < 72; i++) {
    const p = trackPoint(i / 72 * TAU)
    for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1]]) take(add(p, scale(d, RING_R + MOON_R * 2.3)))
  }
  take([0, 0, FOOT_Z - 40])
  return { minX, maxX, minY, maxY }
})()

// ---- The globe: levitating over its pedestal, two gold rings crossing at the Egregore ----
const itinerary = createItinerary(null)
let globeYaw = 20 * Math.PI / 180, globePitch = 14 * Math.PI / 180
let tracked = null
let faceEgregore = new URLSearchParams(location.search).has("face")   // sketch only: start turned to it
const pinHits = []
function globeBasis() {
  const cy = Math.cos(globeYaw), sy = Math.sin(globeYaw), cp = Math.cos(globePitch), sp = Math.sin(globePitch)
  return { c: [cp * cy, cp * sy, sp], right: [-sy, cy, 0], up: [-sp * cy, -sp * sy, cp] }
}
let globeImage = null, globeKey = ""
function drawGlobe(ctx, s, g, R, now, dt, site) {
  const { c, right, up } = globeBasis()
  const size = Math.ceil(R * 2)
  const key = `${size}|${globeYaw.toFixed(3)}|${globePitch.toFixed(3)}|${Math.floor(s.time * 1440 / 4)}|${map ? 1 : 0}`
  if (key !== globeKey || !globeImage) {
    globeKey = key
    if (!globeImage || globeImage.width !== size) { globeImage = document.createElement("canvas"); globeImage.width = globeImage.height = size }
    const gx = globeImage.getContext("2d"), img = gx.createImageData(size, size), d = img.data
    const mf = moonFrame(s.time), sun = starAt(s.time, mf), center = mf.toBody(mf.moon), sunRadiusNow = s.g.solar.radius ?? sunRadius
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const u = (i + .5) / size * 2 - 1, v = 1 - (j + .5) / size * 2, rr = u * u + v * v, k = (j * size + i) * 4
      if (rr > 1) { d[k + 3] = 0; continue }
      const w = Math.sqrt(1 - rr)
      const n = [right[0] * u + up[0] * v + c[0] * w, right[1] * u + up[1] * v + c[1] * w, right[2] * u + up[2] * v + c[2] * w]
      const col = mapAt(n)
      const day = smooth(-.06, .12, dot(n, sun))
      let cover = 0
      if (day > 0) {
        const off = [-distance * center[0] - moonRadius * n[0], -distance * center[1] - moonRadius * n[1], -distance * center[2] - moonRadius * n[2]]
        const range = Math.hypot(...off), toGiant = scale(off, 1 / range)
        // the giant can only cover the sun from the sun's side (no horizon test: the giant is large in the sky)
        if (dot(toGiant, sun) > 0) cover = covered(Math.acos(clamp(dot(toGiant, sun), -1, 1)), Math.asin(giantRadius / range), sunRadiusNow)
      }
      const lit = day * (1 - .9 * cover), rim = Math.pow(1 - w, 3)
      d[k] = col[0] * (.1 + .9 * lit) + 8 * (1 - lit) + 60 * rim
      d[k + 1] = col[1] * (.1 + .9 * lit) + 10 * (1 - lit) + 80 * rim
      d[k + 2] = col[2] * (.1 + .9 * lit) + 30 * (1 - lit) + 110 * rim
      d[k + 3] = rr > .97 ? 255 * (1 - rr) / .03 : 255
    }
    gx.putImageData(img, 0, 0)
  }
  const [x, y] = g
  const scr = v => [x + dot(v, right) * R, y - dot(v, up) * R]
  const front = v => dot(v, c)

  // The stand: a filigree tripod. A shallow cup the globe floats over; a stem down to a crystal knot; from it, two
  // legs in long S-scrolls out to curled feet on the axle's line (the drive comes in at the left foot); C-scrolls
  // bracketing the cup; a small ring with a crystal hung between the legs.
  const u = R / 150, base = y + R * 2.08, cupY = y + R * 1.32, knotY = y + R * 1.6
  const floatGlow = ctx.createRadialGradient(x, cupY - R * .1, 0, x, cupY - R * .1, R * .7)
  floatGlow.addColorStop(0, `rgba(190,170,255,${.35 + .08 * Math.sin(now * .002)})`); floatGlow.addColorStop(1, "rgba(190,170,255,0)")
  ctx.fillStyle = floatGlow; ctx.beginPath(); ctx.ellipse(x, cupY - R * .08, R * .75, R * .3, 0, 0, TAU); ctx.fill()
  const wire = (path, w = 1) => {   // a filigree wire: dark under, gold over
    ctx.lineCap = "round"; ctx.lineJoin = "round"
    for (const [lw, col] of [[3.4 * u * w, "#4d3612"], [1.6 * u * w, "#f0d79a"]]) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); path(); ctx.stroke() }
  }
  const curl = (cx, cy, r0, sense, turns = 1.6) => () => {   // a spiral, opening from its centre to r0
    for (let i = 0; i <= 48; i++) {
      const t = i / 48, a = sense * t * turns * TAU, rr = r0 * t
      const px = cx + Math.cos(a + Math.PI / 2 * sense) * rr, py = cy + Math.sin(a + Math.PI / 2 * sense) * rr
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)
    }
  }
  for (const sg of [-1, 1]) {
    const footX = x + sg * R * .62, footY = base - R * .07
    // the leg: an S from the knot out and down to the foot
    wire(() => { ctx.moveTo(x, knotY); ctx.bezierCurveTo(x + sg * R * .05, knotY + R * .3, x + sg * R * .6, knotY + R * .05, footX, footY) }, 1.3)
    wire(curl(footX + sg * R * .06, footY - R * .03, R * .07, sg))
    ball(ctx, footX, footY + R * .02, 3.6 * u)
    // an inner scroll off each leg, curling back in
    wire(() => { ctx.moveTo(x + sg * R * .28, knotY + R * .2); ctx.quadraticCurveTo(x + sg * R * .2, knotY + R * .38, x + sg * R * .1, knotY + R * .34) })
    wire(curl(x + sg * R * .1, knotY + R * .3, R * .04, -sg, 1.2))
    // C-scrolls bracketing the cup from the stem
    wire(() => { ctx.moveTo(x, knotY - R * .06); ctx.bezierCurveTo(x + sg * R * .12, knotY - R * .04, x + sg * R * .38, cupY + R * .2, x + sg * R * .4, cupY + R * .03) })
    wire(curl(x + sg * R * .36, cupY + R * .1, R * .045, sg, 1.3))
  }
  // the hanging ring and its crystal
  wire(() => { ctx.moveTo(x, knotY + R * .02); ctx.lineTo(x, knotY + R * .2) }, .8)
  wire(() => { ctx.arc(x, knotY + R * .3, R * .1, 0, TAU) })
  crystal(ctx, x, knotY + R * .3, 6 * u, .45 + .1 * Math.sin(now * .0021))
  // the stem and its knot
  rod2(ctx, [x, cupY + R * .03], [x, knotY], 7 * u)
  ball(ctx, x, knotY, 8 * u)
  crystal(ctx, x, knotY, 4 * u, .2)
  // the cup: a shallow brass dish with a beaded rim
  ctx.fillStyle = brassAcross(ctx, [x - R * .5, cupY], [x + R * .5, cupY], R)
  ctx.beginPath(); ctx.ellipse(x, cupY, R * .4, R * .1, 0, 0, Math.PI); ctx.lineTo(x - R * .4, cupY); ctx.closePath(); ctx.fill()
  ctx.strokeStyle = "#f0d79a"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(x, cupY, R * .4, R * .1, 0, 0, TAU); ctx.stroke()
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; if (Math.sin(a) < -.2) continue; ball(ctx, x + Math.cos(a) * R * .4, cupY + Math.sin(a) * R * .1, 2.2 * u) }

  // The Egregore, and the armature following it with weight: two thin gold rings round the globe crossing at it (a
  // meridian, and the great circle at right angles to that one there), each carrying a small circle round the
  // crystal, set a little along its own ring so the two overlap, the meridian's always under the other's.
  const eg = itinerary.at(s.time)
  if (!tracked) tracked = eg.vector
  if (faceEgregore) { globeYaw = Math.atan2(eg.vector[1], eg.vector[0]) + .35; globePitch = clamp(Math.asin(eg.vector[2]) * .8, -1.2, 1.2); faceEgregore = false; globeKey = "" }
  tracked = unit(lerp3(tracked, eg.vector, 1 - Math.exp(-dt / .6)))
  const P = tracked
  const north = unit(sub([0, 0, 1], scale(P, P[2])))                    // along the meridian at P
  const east = [P[1] * north[2] - P[2] * north[1], P[2] * north[0] - P[0] * north[2], P[0] * north[1] - P[1] * north[0]]
  const RING = 1.1, LOOP = .15, OFFSET = .055
  const greatCircle = along => Array.from({ length: 121 }, (_, i) => { const a = i / 120 * TAU; return scale(add(scale(P, Math.cos(a)), scale(along, Math.sin(a))), RING) })
  const rings = [greatCircle(north), greatCircle(east)]
  const drawRings = wantFront => {   // each visible run of a ring as one path, so it has no joins
    for (const pts of rings) {
      const runs = []
      let run = null
      for (let i = 0; i < 120; i++) {
        const m = lerp3(pts[i], pts[i + 1], .5)
        const keep = Math.hypot(...sub(m, scale(P, RING))) >= LOOP * .9 && (front(m) >= 0) === wantFront
        if (keep) { if (!run) { run = [pts[i]]; runs.push(run) } run.push(pts[i + 1]) } else run = null
      }
      for (const [w, col] of [[2.6 * R / 150, "#6b4c1e"], [1.1 * R / 150, "#f0d79a"]]) {
        ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = "round"; ctx.lineJoin = "round"
        for (const r of runs) { ctx.beginPath(); r.forEach((p, i) => i ? ctx.lineTo(...scr(p)) : ctx.moveTo(...scr(p))); ctx.stroke() }
      }
    }
  }
  const loop = (centre, w) => {   // a circle in the tangent plane at the crossing, round the crystal
    const pts = Array.from({ length: 65 }, (_, i) => { const a = i / 64 * TAU; return add(centre, add(scale(north, LOOP * Math.cos(a)), scale(east, LOOP * Math.sin(a)))) })
    const seen = front(centre)
    if (seen < -.05) return
    ctx.globalAlpha = smooth(-.05, .15, seen)
    ctx.lineCap = "round"
    ctx.strokeStyle = "#6b4c1e"; ctx.lineWidth = w * 2.6; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(...scr(p)) : ctx.moveTo(...scr(p))); ctx.stroke()
    ctx.strokeStyle = "#f6e3ac"; ctx.lineWidth = w; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(...scr(p)) : ctx.moveTo(...scr(p))); ctx.stroke()
    ctx.globalAlpha = 1
  }
  const loops = () => {
    loop(add(scale(P, RING), scale(north, OFFSET)), 1.4 * R / 150)   // the meridian's, under
    loop(add(scale(P, RING), scale(east, OFFSET)), 1.4 * R / 150)    // the other's, over
  }
  const filigree = wantFront => { drawRings(wantFront); if (wantFront) loops() }
  filigree(false)
  ctx.drawImage(globeImage, x - R, y - R, R * 2, R * 2)
  for (let d = 1; d <= 12; d++) {   // the Egregore's trail: dust a day apart, fading
    const v = itinerary.at(s.time - d).vector, w = front(v)
    if (w < 0) continue
    const [sx, sy] = scr(scale(v, 1.005))
    ctx.fillStyle = `rgba(214,236,255,${.7 * (1 - d / 13) * smooth(0, .2, w)})`
    ctx.beginPath(); ctx.arc(sx, sy, 1.6 * R / 150 + .6, 0, TAU); ctx.fill()
  }
  pinHits.length = 0
  for (const key of siteOrder) {
    const z = locationFor(sites[key].lat, sites[key].lon).zenith, w = front(z)
    if (w < -.05) continue
    const chosen = key === site, len = chosen ? .14 : .08
    const [bx, by] = scr(z), [tx, ty] = scr(scale(z, 1 + len))
    ctx.globalAlpha = smooth(-.05, .2, w)
    ctx.strokeStyle = "#f0d79a"; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(tx, ty); ctx.stroke()
    ball(ctx, tx, ty, (chosen ? 5 : 3.6) * R / 150, chosen ? "#ffffff" : "#fff6d6", chosen ? "#f0d79a" : "#c89a52")
    ctx.globalAlpha = 1
    pinHits.push({ key, x: tx, y: ty })
  }
  {   // the Egregore: a crystal hovering over the surface (its height exaggerated), turning
    const v = eg.vector, w = front(v)
    if (w > -.1) {
      const [sx, sy] = scr(scale(v, 1.07))
      ctx.globalAlpha = smooth(-.1, .15, w)
      crystal(ctx, sx, sy, 8 * R / 150, .8 + .2 * Math.sin(now * .003), [214, 200, 255], .35 + .65 * Math.abs(Math.cos(eg.turn)))
      ctx.globalAlpha = 1
    }
  }
  filigree(true)
}

// ---- Page ----
let currentSite = "near"
const root = document.getElementById("oikoumene")
const canvas = document.getElementById("machine")
const ctx = canvas.getContext("2d")
loadMap(root.dataset.map)
const table = decodeEclipseTable(JSON.parse(document.getElementById("eclipses").textContent))
const params = new URLSearchParams(location.search)
const astrolabe = createAstrolabe(root, { civil: Number(params.get("civil") ?? 100.3), notch: Number(params.get("notch") ?? 1), getSiteKey: () => currentSite })
astrolabe.setEclipses(table)
window.astrolabe = astrolabe

function chooseSite(key) { currentSite = key; astrolabe.syncSite(); globeKey = ""; document.getElementById("site-name").textContent = sites[key].name }

let globeDrag = null, globeGeom = null
canvas.addEventListener("pointerdown", event => {
  const hit = pinHits.find(p => Math.hypot(p.x - event.clientX, p.y - event.clientY) < 14)
  if (hit) { chooseSite(hit.key); return }
  if (globeGeom && Math.hypot(event.clientX - globeGeom.x, event.clientY - globeGeom.y) < globeGeom.R) {
    globeDrag = { x: event.clientX, y: event.clientY }
    canvas.setPointerCapture?.(event.pointerId)
  }
})
canvas.addEventListener("pointermove", event => {
  if (globeDrag) {
    globeYaw -= (event.clientX - globeDrag.x) * .008
    globePitch = clamp(globePitch + (event.clientY - globeDrag.y) * .008, -1.3, 1.3)
    globeDrag = { x: event.clientX, y: event.clientY }
    return
  }
  const overPin = pinHits.some(p => Math.hypot(p.x - event.clientX, p.y - event.clientY) < 14)
  const overGlobe = globeGeom && Math.hypot(event.clientX - globeGeom.x, event.clientY - globeGeom.y) < globeGeom.R
  canvas.style.cursor = overPin ? "pointer" : overGlobe ? "grab" : ""
})
canvas.addEventListener("pointerup", () => { globeDrag = null })
document.getElementById("to-turn").addEventListener("click", () => { astrolabe.setTime(ROUND - 0.42); astrolabe.setNotch(3) })
document.getElementById("to-season").addEventListener("click", () => { astrolabe.ringKey("eclipse", "PageDown", false); astrolabe.setNotch(6) })

// A universal joint: a ball with a little ring cut in it.
function knuckle(ctx, p, r) { ball(ctx, p[0], p[1], r); ctx.strokeStyle = "#3a2a0e"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p[0], p[1], r * .55, 0, TAU); ctx.stroke() }

let last = performance.now()
function frame(now) {
  const dt = Math.min(.12, (now - last) / 1000); last = now
  const civil = astrolabe.step(dt, now)
  const dpr = window.devicePixelRatio || 1, Wd = innerWidth, Hd = innerHeight
  if (canvas.width !== Math.round(Wd * dpr) || canvas.height !== Math.round(Hd * dpr)) { canvas.width = Math.round(Wd * dpr); canvas.height = Math.round(Hd * dpr) }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, Wd, Hd)

  const device = root.querySelector("[data-astrolabe]").getBoundingClientRect()
  const k = device.height / 1060
  const devX = u => device.left + (u + 500) * k, devY = u => device.top + (u + 560) * k
  const s = orreryState(civil)
  const line = realignment(civil).line

  // The drive runs from behind the crest, through a universal joint
  // at each end, to the knot on the orrery's stem, which hangs below the track so the drive crosses nothing.
  // Tucked into the top-left corner: at most three-quarters of the height above the astrolabe and a third of the
  // width, whichever is smaller.
  const ko = Math.min((device.top - 30) * .75 / (EXTENT.maxY - EXTENT.minY), Wd * .34 / (EXTENT.maxX - EXTENT.minX))
  const o = [6 - EXTENT.minX * ko, 4 - EXTENT.minY * ko]
  const crest = [devX(0), devY(-528)]
  const knot = [o[0], o[1] + project([0, 0, KNOT_Z])[1] * ko]
  rod2(ctx, crest, knot, 9 * k)
  if (line > .01) { ctx.strokeStyle = `rgba(191,243,255,${.85 * line})`; ctx.lineWidth = 3 * k; ctx.beginPath(); ctx.moveTo(...crest); ctx.lineTo(...knot); ctx.stroke() }
  knuckle(ctx, crest, 9 * k)
  drawOrrery(ctx, s, o, ko, now, line, currentSite)
  if (line > .01) {   // the realignment light runs on up the stem into the sun
    ctx.strokeStyle = `rgba(255,236,190,${.7 * line})`; ctx.lineWidth = 3 * k; ctx.beginPath(); ctx.moveTo(...knot); ctx.lineTo(o[0], o[1]); ctx.stroke()
  }

  // The globe, bottom right, its pedestal on the readout's axle.
  const readout = root.querySelector("[data-readout]").getBoundingClientRect()
  const axleY = readout.top + readout.height / 2
  const R = Math.min(170 * k * 1.5, (Hd - 40) * .19)
  const gx = Wd - 24 - R * 1.3, gy = axleY - R * 2.08
  globeGeom = { x: gx, y: gy, R }
  drawGlobe(ctx, s, [gx, gy], R, now, dt, currentSite)
  rod2(ctx, [readout.right - 4, axleY], [gx - R * .62, axleY], 12 * k)   // into the stand's left foot
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
chooseSite("near")
document.querySelectorAll("[data-site-button]").forEach(b => b.addEventListener("click", () => chooseSite(b.dataset.siteButton)))
