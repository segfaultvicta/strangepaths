// The orrery (top left, driven from the astrolabe's crest) and the globe's stand and rings (bottom right, on the
// readout's axle), drawn in Canvas 2D. Design: docs/design-plans/2026-12-11-orrery-and-globe.md; the pure half is
// orrery-model.js. Three canvases: `machine` covers the page behind the astrolabe and the globe (the drive, the
// orrery, the readout's axle, the stand); `ringsBack` and `rings` share a box round the globe, behind and in front of
// it (the far halves of the rings that cross at the Egregore; the near halves and their loops). The orrery is for
// show: no input.
import {
  TAU, smooth, dot, add, sub, scale, unit, lerp3, cross, project, depth, CAM_RIGHT, CAM_UP, CAM_TOWARD,
  trackPoint, KNOT_Z, FOOT_Z, ARM_Z, TRACK_Z, ORBIT_A, ECC, GIANT_R, RING_R, MOON_R, MOON_OUT, SUN_R, CRANK,
  orreryState, ZERO, ZERO_MOON_ANGLE, marks, MONTH_ANOMALY, SEASON, YEAR_END, SPOKES,
  giantEnamelAt, moonEnamelAt,
} from "./orrery-model.js"
import { locationFor } from "./sim/core.js"
import { sites } from "./sim/sites.js"

const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const SPEC = unit([-.4, .5, 1])

// ---- Brass, crystal and enamel ----
function brassAcross(ctx, a, b, w) {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len * w / 2, ny = dx / len * w / 2
  const g = ctx.createLinearGradient(a[0] + nx, a[1] + ny, a[0] - nx, a[1] - ny)
  g.addColorStop(0, "#5a3f17"); g.addColorStop(.3, "#f6e3ac"); g.addColorStop(.55, "#c89a52"); g.addColorStop(1, "#4d3612")
  return g
}
function rod(ctx, a, b, w, cap = "round") {
  ctx.lineCap = cap
  ctx.strokeStyle = "#3a2a0e"; ctx.lineWidth = w + 1.2; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke()
  ctx.strokeStyle = brassAcross(ctx, a, b, w); ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke()
}
function ball(ctx, x, y, r, light = "#fff6d6", mid = "#c89a52", dark = "#4d3612") {
  const g = ctx.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r)
  g.addColorStop(0, light); g.addColorStop(.45, mid); g.addColorStop(1, dark)
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill()
}
function crystal(ctx, x, y, r, glow = 0, tint = [191, 243, 255]) {
  if (glow > .01) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 4)
    g.addColorStop(0, `rgba(${tint},${.6 * glow})`); g.addColorStop(1, `rgba(${tint},0)`)
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 4, 0, TAU); ctx.fill()
  }
  ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * .7, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * .7, y); ctx.closePath()
  const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r)
  g.addColorStop(0, "#f4feff"); g.addColorStop(.5, "#9fd6ea"); g.addColorStop(1, "#8a7de0")
  ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = "rgba(234,252,255,.9)"; ctx.lineWidth = .8; ctx.stroke()
}
// A universal joint: a ball with a ring cut in it.
function knuckle(ctx, p, r) { ball(ctx, p[0], p[1], r); ctx.strokeStyle = "#3a2a0e"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p[0], p[1], r * .55, 0, TAU); ctx.stroke() }

// An enamelled sphere: sample(n) gives an enamel index for a surface normal (view frame), light(n) 0–1; gold wire
// where neighbouring pixels' enamels differ; a gloss highlight. Drawn through a small offscreen canvas per size, at
// device resolution. Returns false when it cannot draw (no offscreen 2D canvas), so the caller draws a plain sphere.
function createEnamelSpheres(doc, ratio) {
  const cache = new Map()
  return function enamelSphere(ctx, x, y, radius, palette, sample, light, dark) {
    const size = Math.max(4, Math.ceil(radius * 2 * ratio()))
    let entry = cache.get(size)
    if (!entry) {
      const canvas = doc.createElement("canvas"); canvas.width = canvas.height = size
      const c2 = canvas.getContext?.("2d")
      if (!c2?.createImageData || !c2.putImageData) return false
      entry = { canvas, ctx: c2, image: c2.createImageData(size, size), ids: new Int16Array(size * size), lit: new Float32Array(size * size), spec: new Float32Array(size * size) }
      cache.set(size, entry)
    }
    const { image, ids, lit, spec } = entry, data = image.data
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const u = (i + .5) / size * 2 - 1, v = 1 - (j + .5) / size * 2, rr = u * u + v * v, k = j * size + i
      if (rr > 1) { ids[k] = -1; continue }
      const w = Math.sqrt(1 - rr)
      const n = [0, 1, 2].map(a => CAM_RIGHT[a] * u + CAM_UP[a] * v + CAM_TOWARD[a] * w)
      ids[k] = sample(n); lit[k] = light(n)
      spec[k] = Math.pow(Math.max(0, u * SPEC[0] + v * SPEC[1] + w * SPEC[2]), 90)
    }
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const k = j * size + i, p = k * 4, id = ids[k]
      if (id < 0) { data[p + 3] = 0; continue }
      const right = i + 1 < size ? ids[k + 1] : -1, down = j + 1 < size ? ids[k + size] : -1
      const wire = (right >= 0 && right !== id) || (down >= 0 && down !== id)
      const base = wire ? [226, 190, 112] : palette[id]
      const l = lit[k], sp = spec[k] * (.35 + .65 * l)
      for (let ch = 0; ch < 3; ch++) data[p + ch] = clamp(base[ch] * (.14 + .86 * l) + dark[ch] * (1 - l) + 150 * sp, 0, 255)
      const u = (i + .5) / size * 2 - 1, v = 1 - (j + .5) / size * 2, rr = u * u + v * v
      data[p + 3] = rr > .9 ? 255 * clamp((1 - rr) / .1, 0, 1) : 255
    }
    entry.ctx.putImageData(image, 0, 0)
    ctx.drawImage(entry.canvas, x - radius, y - radius, radius * 2, radius * 2)
    ctx.strokeStyle = "rgba(240,215,154,.7)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, radius - .5, 0, TAU); ctx.stroke()
    return true
  }
}

// ---- The orrery, back to front: every part cut into pieces, each drawn at its own depth ----
function drawOrrery(ctx, s, o, k, now, line, siteKey, enamel, enamelSphere) {
  const P = v => { const [x, y] = project(v); return [o[0] + x * k, o[1] + y * k] }
  const items = []
  const put = (d, draw) => items.push({ d, draw })
  // one piece of a rod or band: butt ends stretched half a pixel each way, so neighbours meet flush
  const flush = (p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1; return [[p[0] - dx / len * .6, p[1] - dy / len * .6], [q[0] + dx / len * .6, q[1] + dy / len * .6]] }
  const rod3 = (a, b, w, pieces = 6) => {
    for (let i = 0; i < pieces; i++) {
      const p = lerp3(a, b, i / pieces), q = lerp3(a, b, (i + 1) / pieces)
      put(depth(lerp3(p, q, .5)), () => { const [pp, qq] = flush(P(p), P(q)); rod(ctx, pp, qq, w * k, "butt") })
    }
  }
  const band = (a, b, w, dark, light) => put(depth(lerp3(a, b, .5)), () => {
    const [p, q] = flush(P(a), P(b))
    ctx.lineCap = "butt"
    ctx.strokeStyle = dark; ctx.lineWidth = w * k; ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.stroke()
    ctx.strokeStyle = light; ctx.lineWidth = w * k * .42; ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.stroke()
  })
  const knob = (v, r, colours = []) => put(depth(v) + .01, () => { const [x, y] = P(v); ball(ctx, x, y, r * k, ...colours) })
  const lit = marks(s)

  // The stem, its collars, the knot where the drive comes in and a finial; the sun on top.
  rod3([0, 0, FOOT_Z], [0, 0, -SUN_R * .8], 11, 10)
  for (const z of [ARM_Z, TRACK_Z]) knob([0, 0, z], 10)
  put(depth([0, 0, FOOT_Z]) - 1, () => {
    const [x, y] = P([0, 0, KNOT_Z]); ball(ctx, x, y, 16 * k)
    ctx.strokeStyle = "#3a2a0e"; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y, 16 * k, 5 * k, 0, 0, TAU); ctx.stroke()
    const [fx, fy] = P([0, 0, FOOT_Z])
    ctx.fillStyle = brassAcross(ctx, [fx, fy - 10 * k], [fx, fy + 20 * k], 12 * k)
    ctx.beginPath(); ctx.moveTo(fx - 7 * k, fy - 6 * k); ctx.lineTo(fx + 7 * k, fy - 6 * k); ctx.lineTo(fx, fy + 18 * k); ctx.closePath(); ctx.fill()
    crystal(ctx, fx, fy + 22 * k, 5 * k, .2)
  })
  put(depth([0, 0, 0]), () => {   // the sun: a faceted crystal, haloed; it flares with the astrolabe's realignment
    const [x, y] = P([0, 0, 0]), R = SUN_R * k
    const glow = ctx.createRadialGradient(x, y, 0, x, y, R * (3 + 2 * line))
    glow.addColorStop(0, `rgba(255,236,190,${.55 + .4 * line})`); glow.addColorStop(.35, `rgba(255,210,140,${.18 + .3 * line})`); glow.addColorStop(1, "rgba(255,200,120,0)")
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, R * (3 + 2 * line), 0, TAU); ctx.fill()
    for (let i = 0; i < 8; i++) {
      const a0 = i / 8 * TAU + now * .00004, a1 = (i + 1) / 8 * TAU + now * .00004
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a0) * R, y + Math.sin(a0) * R * .92); ctx.lineTo(x + Math.cos(a1) * R, y + Math.sin(a1) * R * .92); ctx.closePath()
      const l = .55 + .45 * Math.cos(a0 - 2.2)
      ctx.fillStyle = `rgb(255,${Math.round(200 + 50 * l)},${Math.round(120 + 110 * l)})`; ctx.fill()
      ctx.strokeStyle = "rgba(255,250,230,.8)"; ctx.lineWidth = .7; ctx.stroke()
    }
  })

  // The track, with enamel month studs (cool far, warm near), on spokes from the stem's lower collar.
  for (let i = 0; i < 96; i++) band(trackPoint(i / 96 * TAU, TRACK_Z), trackPoint((i + 1) / 96 * TAU, TRACK_Z), 7, "#5a3f17", "#e6c784")
  for (const a of SPOKES) rod3([0, 0, TRACK_Z], trackPoint(a, TRACK_Z), 4, 8)
  MONTH_ANOMALY.forEach((an, m) => {
    const v = trackPoint(an, TRACK_Z + 4)
    put(depth(v) + .02, () => {
      const [x, y] = P(v), r = (m % 3 ? 4 : 6) * k
      ctx.fillStyle = m < 18 ? SEASON[Math.floor(m / 3)] : YEAR_END
      ctx.strokeStyle = "#f0d79a"; ctx.lineWidth = 1
      ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, TAU); ctx.fill(); ctx.stroke()
    })
  })
  { const v = trackPoint(ZERO.anomaly, TRACK_Z), w = add(v, scale(unit([v[0], v[1], 0]), 20)); put(depth(w) + .02, () => { const [x, y] = P(w); crystal(ctx, x, y, 7 * k, lit.giant) }) }

  // The arm: a sleeve from the upper collar, a rod sliding in it to the carriage, a roller down onto the track.
  const G = s.giant, carriage = [G[0], G[1], ARM_Z]
  { const f = ORBIT_A * (1 - ECC) * .8 / Math.hypot(G[0], G[1]); rod3([0, 0, ARM_Z], [G[0] * f, G[1] * f, ARM_Z], 12, 4) }
  rod3([0, 0, ARM_Z], carriage, 6, 10)
  knob(carriage, 9)
  rod3(carriage, [G[0], G[1], TRACK_Z + 3], 4, 1)
  knob([G[0], G[1], TRACK_Z + 2], 6, ["#fff6d6", "#9b7a3e", "#3a2a0e"])

  // The giant's mount: a post from the carriage, a crank to the axle's lower end, the axle through the giant.
  const A = sub(G, scale(s.axis, GIANT_R * CRANK)), T = add(G, scale(s.axis, GIANT_R * CRANK))
  const lowerEnd = A[2] < T[2] ? A : T, upperEnd = A[2] < T[2] ? T : A
  const postTop = [G[0], G[1], Math.min(lowerEnd[2] - 18, -GIANT_R * .9)]
  rod3(carriage, postTop, 8, 3)
  knob(postTop, 7)
  rod3(postTop, lowerEnd, 6, 3)
  knob(lowerEnd, 7)
  rod3(lowerEnd, add(G, scale(unit(sub(lowerEnd, G)), GIANT_R)), 5, 2)
  rod3(add(G, scale(unit(sub(upperEnd, G)), GIANT_R)), upperEnd, 5, 2)
  knob(upperEnd, 7)
  put(depth(upperEnd) + .03, () => { const [x, y] = P(add(upperEnd, scale(unit(sub(upperEnd, G)), 12))); crystal(ctx, x, y, 6 * k, .2) })

  // The ring (the moon's orbit) on three spokes from the axle's upper end; its node jewels light through the eclipse
  // seasons; a small crystal marks where the moon stood at the Round's turn.
  const ringAt = a => add(G, scale(s.inPlane([Math.cos(a), Math.sin(a), 0]), RING_R))
  for (let i = 0; i < 64; i++) band(ringAt(i / 64 * TAU), ringAt((i + 1) / 64 * TAU), 5, "#6b4c1e", "#f0d79a")
  for (const a of [Math.PI / 2, Math.PI / 2 + TAU / 3, Math.PI / 2 + 2 * TAU / 3]) rod3(upperEnd, ringAt(a), 3, 8)
  for (const a of [0, Math.PI]) { const v = ringAt(a); put(depth(v) + .05, () => { const [x, y] = P(v); crystal(ctx, x, y, 9 * k, .2 + .95 * s.season, [255, 226, 170]) }) }
  { const v = ringAt(ZERO_MOON_ANGLE); put(depth(v) + .04, () => { const [x, y] = P(v); crystal(ctx, x, y, 5 * k, lit.moon) }) }

  // The moon's arm from the axle's lower end, out past the ring.
  const M = add(G, scale(s.moonDir, MOON_OUT))
  rod3(lowerEnd, sub(M, scale(unit(sub(M, lowerEnd)), MOON_R * .8)), 3.5, 8)

  // The giant, enamelled from its cloud map with the storm cluster inlaid, turning every 14 hours.
  put(depth(G), () => {
    const [x, y] = P(G)
    if (!enamel.giant || !enamelSphere(ctx, x, y, GIANT_R * k, enamel.giant.palette, n => giantEnamelAt(enamel.giant, s, n), n => smooth(-.1, .3, dot(n, s.sunDir)), [16, 10, 40])) ball(ctx, x, y, GIANT_R * k, "#b8a8e8", "#6a52a8", "#1c1438")
    const behind = clamp(dot(s.sunDir, scale(CAM_TOWARD, -1)), 0, 1)
    if (behind > .05) { ctx.strokeStyle = `rgba(255,226,180,${.6 * behind})`; ctx.lineWidth = 1.8 * k; ctx.beginPath(); ctx.arc(x, y, GIANT_R * k - 1, 0, TAU); ctx.stroke() }
  })

  // The moon: enamelled, the chosen site's pin, a violet halo while it is in the giant's shadow.
  put(depth(M), () => {
    const [x, y] = P(M), R = MOON_R * k
    if (s.shadow > .01) {
      const gr = ctx.createRadialGradient(x, y, R * .9, x, y, R * 2.6)
      gr.addColorStop(0, `rgba(190,170,255,${.55 * s.shadow})`); gr.addColorStop(1, "rgba(190,170,255,0)")
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, R * 2.6, 0, TAU); ctx.fill()
    }
    if (!enamel.moon || !enamelSphere(ctx, x, y, R, enamel.moon.palette, n => moonEnamelAt(enamel.moon, s, n), n => smooth(-.08, .2, dot(n, s.sunDir)) * (1 - .85 * s.shadow), [18, 14, 46])) ball(ctx, x, y, R, "#cfe0d0", "#5d7f78", "#141a2e")
    const site = sites[siteKey]
    if (!site) return
    const dir = s.fromBody(locationFor(site.lat, site.lon).zenith)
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

// ---- The globe's stand: a filigree tripod; the globe floats over its cup ----
function drawStand(ctx, { x, y, r, base }, now) {
  // The cup sits below the gimbal's outer ring (1.5 globe radii, the globe being about .91 r: orrery-model.js layout).
  const u = r / 150, cupY = y + r * 1.52, knotY = y + r * 1.8
  const floatGlow = ctx.createRadialGradient(x, cupY - r * .1, 0, x, cupY - r * .1, r * .7)
  floatGlow.addColorStop(0, `rgba(190,170,255,${.35 + .08 * Math.sin(now * .002)})`); floatGlow.addColorStop(1, "rgba(190,170,255,0)")
  ctx.fillStyle = floatGlow; ctx.beginPath(); ctx.ellipse(x, cupY - r * .08, r * .75, r * .3, 0, 0, TAU); ctx.fill()
  const wire = (path, w = 1) => {
    ctx.lineCap = "round"; ctx.lineJoin = "round"
    for (const [lw, col] of [[3.4 * u * w, "#4d3612"], [1.6 * u * w, "#f0d79a"]]) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); path(); ctx.stroke() }
  }
  const curl = (cx, cy, r0, sense, turns = 1.6) => () => {
    for (let i = 0; i <= 48; i++) {
      const t = i / 48, a = sense * t * turns * TAU + Math.PI / 2 * sense, rr = r0 * t
      const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)
    }
  }
  for (const sg of [-1, 1]) {
    const footX = x + sg * r * .62, footY = base - r * .07
    wire(() => { ctx.moveTo(x, knotY); ctx.bezierCurveTo(x + sg * r * .05, knotY + r * .3, x + sg * r * .6, knotY + r * .05, footX, footY) }, 1.3)
    wire(curl(footX + sg * r * .06, footY - r * .03, r * .07, sg))
    ball(ctx, footX, footY + r * .02, 3.6 * u)
    wire(() => { ctx.moveTo(x + sg * r * .28, knotY + r * .2); ctx.quadraticCurveTo(x + sg * r * .2, knotY + r * .38, x + sg * r * .1, knotY + r * .34) })
    wire(curl(x + sg * r * .1, knotY + r * .3, r * .04, -sg, 1.2))
    wire(() => { ctx.moveTo(x, knotY - r * .06); ctx.bezierCurveTo(x + sg * r * .12, knotY - r * .04, x + sg * r * .38, cupY + r * .2, x + sg * r * .4, cupY + r * .03) })
    wire(curl(x + sg * r * .36, cupY + r * .1, r * .045, sg, 1.3))
  }
  wire(() => { ctx.moveTo(x, knotY + r * .02); ctx.lineTo(x, knotY + r * .2) }, .8)
  wire(() => { ctx.arc(x, knotY + r * .3, r * .1, 0, TAU) })
  crystal(ctx, x, knotY + r * .3, 6 * u, .45 + .1 * Math.sin(now * .0021))
  rod(ctx, [x, cupY + r * .03], [x, knotY], 7 * u)
  ball(ctx, x, knotY, 8 * u)
  crystal(ctx, x, knotY, 4 * u, .2)
  ctx.fillStyle = brassAcross(ctx, [x - r * .5, cupY], [x + r * .5, cupY], r)
  ctx.beginPath(); ctx.ellipse(x, cupY, r * .4, r * .1, 0, 0, Math.PI); ctx.lineTo(x - r * .4, cupY); ctx.closePath(); ctx.fill()
  ctx.strokeStyle = "#f0d79a"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(x, cupY, r * .4, r * .1, 0, 0, TAU); ctx.stroke()
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; if (Math.sin(a) < -.2) continue; ball(ctx, x + Math.cos(a) * r * .4, cupY + Math.sin(a) * r * .1, 2.2 * u) }
}

// ---- The gimbal round the globe ----
// Three brass bands on mutually orthogonal great circles, nested like a gimbal's rings, the innermost clear of the
// globe's highest relief (globeOuterRadius about 1.256 radii; user, 2026-12-11). The inner ring is the Egregore's
// meridian and turns inside the middle one on the Egregore's own axis; at the Egregore each carries an open loop round
// the crystal, set a little along its own ring (the inner ring's under the middle's), and at the anti-Egregore point
// a brass compass rose; both rings open round both points. The middle ring is the circle
// at right angles to the meridian there; it turns inside the outer ring on the axis at right angles to both, on solid
// pins. The outer ring has the Egregore as its pole, and is engraved every 15°. Each ring is a bar of rectangular
// section, lit face by face; the parts are drawn back to front, the far ones on the canvas under the globe and the
// near ones on the one over it. Units: the globe's radius.
// crystal: the height gl/globe.js hovers the Egregore's crystal at (globeOuterRadius + .01): the loops and the rose
// sit there, so they line up with it from every angle, and the inner and middle rings stop short of both points.
export const GIMBAL = { inner: 1.32, middle: 1.41, outer: 1.5, width: .05, depth: .026, loop: .15, loopOffset: .055, crystal: 1.266 }
const ROSE_R = GIMBAL.loop * 1.1   // the anti-Egregore rose's ring
const SEGMENTS = 72   // 5° facets: flat faces, so this is smooth at the sizes drawn

function gimbalParts(P) {
  const north = unit(Math.abs(P[2]) > .999 ? [1, 0, 0] : sub([0, 0, 1], scale(P, P[2])))
  const east = cross(P, north)
  return {
    north, east,
    rings: [
      { u: P, v: north, r: GIMBAL.inner, ticks: false },
      { u: P, v: east, r: GIMBAL.middle, ticks: false },
      { u: north, v: east, r: GIMBAL.outer, ticks: true },
    ],
  }
}

const mixRGB = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t))
const BRASS_DARK = [58, 40, 14], BRASS_MID = [176, 132, 64], BRASS_LIGHT = [248, 230, 176]
const brassShade = l => l < .5 ? mixRGB(BRASS_DARK, BRASS_MID, l * 2) : mixRGB(BRASS_MID, BRASS_LIGHT, (l - .5) * 2)

function drawGimbal(backCtx, frontCtx, g, P) {
  const { centre, radius, basis } = g
  const scr = v => [centre[0] + dot(v, basis.right) * radius, centre[1] - dot(v, basis.up) * radius]
  const toward = v => dot(v, basis.view)
  const light = unit(add(add(scale(basis.up, .5), scale(basis.right, -.35)), scale(basis.view, .8)))
  const w = Math.max(.7, radius / 150)
  const items = []
  const put = (d, draw) => items.push({ d, draw })
  const { east, rings } = gimbalParts(P)

  // Each ring is a bar of rectangular section (GIMBAL.width across the ring's plane, GIMBAL.depth along its axis):
  // per segment, the flat face and the edge face toward the viewer (adjacent faces of a convex bar never overlap).
  const hw = GIMBAL.width / 2, hd = GIMBAL.depth / 2
  const quad = (corners, shade) => ctx => {
    const fill = `rgb(${brassShade(shade)})`
    ctx.fillStyle = fill; ctx.strokeStyle = fill; ctx.lineWidth = .7; ctx.lineJoin = "round"
    ctx.beginPath(); ctx.moveTo(...corners[0]); for (const c of corners.slice(1)) ctx.lineTo(...c); ctx.closePath(); ctx.fill(); ctx.stroke()
  }
  const faceShade = (normal, base) => { const lit = Math.max(0, dot(normal, light)); return clamp(base + .6 * lit + .4 * Math.pow(lit, 30), 0, 1) }
  for (const ring of rings) {
    const n = cross(ring.u, ring.v), r = ring.r
    // The rings through the Egregore open round it and round its opposite point, so no bar crosses either: just past
    // the loop on each side (more on the side its loop is set toward) and the rose, joined to them by stems.
    const through = ring.u === P
    const reach = d => Math.asin(Math.min(1, d / r))
    const ahead = reach(GIMBAL.loopOffset + GIMBAL.loop), behind = reach(GIMBAL.loop - GIMBAL.loopOffset), rose = reach(ROSE_R)
    const cuts = through ? [[0, ahead], [TAU - behind, TAU], [Math.PI - rose, Math.PI + rose]] : []
    const pieces = (a0, a1) => {
      let parts = [[a0, a1]]
      for (const [c0, c1] of cuts) parts = parts.flatMap(([s0, s1]) => [[s0, Math.min(s1, c0)], [Math.max(s0, c1), s1]].filter(([x, y]) => y - x > 1e-6))
      return parts
    }
    const side = toward(n) >= 0 ? 1 : -1                     // the flat face we see
    const flatNormal = scale(n, side)
    const at = a => add(scale(ring.u, Math.cos(a)), scale(ring.v, Math.sin(a)))
    for (let i = 0; i < SEGMENTS; i++) {
      for (const [a0, a1] of pieces(i / SEGMENTS * TAU, (i + 1) / SEGMENTS * TAU)) {
        const e0 = at(a0), e1 = at(a1), mid = at((a0 + a1) / 2)
        const p = (e, radial, axial) => scr(add(scale(e, radial), scale(n, axial)))
        const flat = [p(e0, r - hw, side * hd), p(e0, r + hw, side * hd), p(e1, r + hw, side * hd), p(e1, r - hw, side * hd)]
        const out = toward(mid) >= 0 ? 1 : -1                  // the outer edge, or the inner one
        const rim = r + out * hw
        const edge = [p(e0, rim, hd), p(e1, rim, hd), p(e1, rim, -hd), p(e0, rim, -hd)]
        const edgeNormal = scale(mid, out)
        const flatFirst = Math.abs(toward(flatNormal)) < Math.abs(toward(edgeNormal))
        const faces = [[flat, faceShade(flatNormal, .26)], [edge, faceShade(edgeNormal, out > 0 ? .14 : .06) * .82]]
        if (!flatFirst) faces.reverse()
        const tick = ring.ticks && i % (SEGMENTS / 24) === 0 && a0 === i / SEGMENTS * TAU
        put(toward(scale(mid, r)), ctx => {
          for (const [corners, shade] of faces) quad(corners, shade)(ctx)
          if (tick) {
            ctx.strokeStyle = "#3a2a0e"; ctx.lineWidth = .9 * w; ctx.lineCap = "butt"
            ctx.beginPath(); ctx.moveTo(...p(e0, r - hw * .7, side * hd)); ctx.lineTo(...p(e0, r + hw * .7, side * hd)); ctx.stroke()
          }
        })
      }
    }
    if (!through) continue
    // the stems: from each cut end of the bar down to the rim of its loop, or of the rose
    const loopCentre = add(scale(P, GIMBAL.crystal), scale(ring.v, GIMBAL.loopOffset)), roseCentre = scale(P, -GIMBAL.crystal)
    for (const [angle, target] of [
      [ahead, add(loopCentre, scale(ring.v, GIMBAL.loop))], [-behind, sub(loopCentre, scale(ring.v, GIMBAL.loop))],
      [Math.PI - rose, add(roseCentre, scale(ring.v, ROSE_R))], [Math.PI + rose, sub(roseCentre, scale(ring.v, ROSE_R))],
    ]) {
      const from = scale(at(angle), r)
      put(toward(lerp3(from, target, .5)) + .15, ctx => rod(ctx, scr(from), scr(target), 2.6 * w))
    }
  }

  // The middle ring's pins in the outer ring, at ±east: an axle from one band to the other, a boss on each, a stub
  // past the outer ring.
  for (const s of [1, -1]) {
    const X = scale(east, s)
    const a = scale(X, GIMBAL.middle), b = scale(X, GIMBAL.outer + .05)
    put(toward(scale(X, (GIMBAL.middle + GIMBAL.outer) / 2)) + .001, ctx => rod(ctx, scr(a), scr(b), 4.2 * w))
    for (const [r, size] of [[GIMBAL.middle, 5.2], [GIMBAL.outer, 6.4], [GIMBAL.outer + .05, 4]]) {
      put(toward(scale(X, r)) + .002, ctx => { const [x, y] = scr(scale(X, r)); ball(ctx, x, y, size * w) })
    }
  }

  // At the Egregore, a loop for each of the inner and middle rings round the crystal, set a little along its own ring,
  // the inner ring's under the middle's, at the crystal's own height so they line up with it: open, so the crystal
  // shows (user, 2026-12-11).
  const { north } = gimbalParts(P)
  const loop = (centre, size) => Array.from({ length: 49 }, (_, i) => { const a = i / 48 * TAU; return scr(add(centre, add(scale(north, size * Math.cos(a)), scale(east, size * Math.sin(a))))) })
  ;[[GIMBAL.inner, north], [GIMBAL.middle, east]].forEach(([r, along], k) => {
    const c = add(scale(P, GIMBAL.crystal), scale(along, GIMBAL.loopOffset)), pts = loop(c, GIMBAL.loop)
    put(toward(scale(P, r)) + .2 + k * .001, ctx => {
      ctx.lineJoin = "round"
      for (const [lw, col] of [[3.6 * w, "#2e200a"], [2.2 * w, "#c89a52"], [.9 * w, "#f6e3ac"]]) {
        ctx.strokeStyle = col; ctx.lineWidth = lw
        ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p)); ctx.closePath(); ctx.stroke()
      }
    })
  })

  // The anti-Egregore point, where the inner and middle rings would cross again (the Telesterion, at every New Year):
  // an eight-pointed compass rose in brass like the one inlaid in the Telesterion's floor (gl/shrine.js rose: a ring;
  // cardinal points reaching it, intercardinal ones .62 as long; a boss at the centre), its points hollow so the ground
  // shows, with a faint violet glint at its heart. At the crystal's height, like the loops.
  {
    const c = scale(P, -GIMBAL.crystal), R = ROSE_R / .96
    const at = (a, r) => scr(add(c, add(scale(north, r * Math.cos(a)), scale(east, r * Math.sin(a)))))
    const points = Array.from({ length: 8 }, (_, k) => {
      const a = k * Math.PI / 4, len = (k % 2 ? .57 : .925) * R, half = (k % 2 ? .069 : .106) * R
      const base = Math.atan2(half, 0)                       // the point's base: across its direction at the centre
      return [at(a + base, half), at(a, len), at(a - base, half)]
    })
    const ring = Array.from({ length: 49 }, (_, i) => at(i / 48 * TAU, .96 * R))
    put(toward(scale(P, -GIMBAL.inner)) + .2, ctx => {
      const [x, y] = scr(c), glow = ctx.createRadialGradient(x, y, 0, x, y, R * radius * .5)
      glow.addColorStop(0, "rgba(214,196,255,.7)"); glow.addColorStop(1, "rgba(190,170,255,0)")
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, R * radius * .5, 0, TAU); ctx.fill()
      ctx.lineJoin = "miter"
      for (const [lw, col] of [[2.6 * w, "#2e200a"], [1.5 * w, "#c89a52"], [.6 * w, "#f6e3ac"]]) {
        ctx.strokeStyle = col; ctx.lineWidth = lw
        ctx.beginPath(); ring.forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p)); ctx.closePath(); ctx.stroke()
        ctx.beginPath()
        for (const [b0, tip, b1] of points) { ctx.moveTo(...b0); ctx.lineTo(...tip); ctx.lineTo(...b1) }
        ctx.stroke()
      }
      ball(ctx, x, y, Math.max(1.2, .07 * R * radius), "#fff6d6", "#c89a52", "#3a2a0e")
    })
  }

  items.sort((a, b) => a.d - b.d)
  for (const it of items) {
    const ctx = it.d >= 0 ? frontCtx : backCtx
    if (ctx) it.draw(ctx)
  }
}

// Creates the orrery. `machine` and `rings` are the two canvases (either may be missing: then it draws nothing
// there). Returns { draw, setEnamel, destroy }.
export function createOrrery({ machine, rings, ringsBack = null, getDevicePixelRatio = () => globalThis.devicePixelRatio || 1 }) {
  const ctx = machine?.getContext?.("2d") ?? null
  const ringsCtx = rings?.getContext?.("2d") ?? null
  const backCtx = ringsBack?.getContext?.("2d") ?? null
  const doc = machine?.ownerDocument ?? globalThis.document
  const ratio = () => Math.min(getDevicePixelRatio() || 1, 2)
  const enamelSphere = doc?.createElement ? createEnamelSpheres(doc, ratio) : () => false
  const enamel = { moon: null, giant: null }
  let tracked = null
  let ringsKey = null

  // Sizes a canvas's backing store to its CSS box at the device ratio; returns false when it has no size.
  function fit(canvas, context) {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return false
    const dpr = ratio()
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr)
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph }
    context.setTransform(dpr, 0, 0, dpr, 0, 0)
    context.clearRect(0, 0, w, h)
    return true
  }

  // The orrery, the drive, the readout's axle and the globe's stand. place: orrery-model.js layout();
  // showOrrery / showGlobe: the panels' state.
  function draw({ time, now, siteKey, line = 0, place, showOrrery = true, showGlobe = true }) {
    if (!ctx || !fit(machine, ctx) || !place) return
    const { k, unitPx, origin, crest, knot } = place
    if (showOrrery) {
      rod(ctx, crest, knot, 9 * unitPx)
      if (line > .01) { ctx.strokeStyle = `rgba(191,243,255,${.85 * line})`; ctx.lineWidth = 3 * unitPx; ctx.beginPath(); ctx.moveTo(...crest); ctx.lineTo(...knot); ctx.stroke() }
      knuckle(ctx, crest, 9 * unitPx)
      drawOrrery(ctx, orreryState(time), origin, k, now, line, siteKey, enamel, enamelSphere)
      knuckle(ctx, knot, 9 * unitPx)
      if (line > .01) { ctx.strokeStyle = `rgba(255,236,190,${.7 * line})`; ctx.lineWidth = 3 * unitPx; ctx.beginPath(); ctx.moveTo(...knot); ctx.lineTo(...origin); ctx.stroke() }
    }
    if (showGlobe) {
      drawStand(ctx, place.globe, now)
      rod(ctx, [place.readoutRight, place.globe.base], [place.globe.foot, place.globe.base], 12 * unitPx)
    }
  }

  // The rings round the globe, every frame (not under the orrery's throttle, so they keep up with the globe as it
  // turns): the far halves on the canvas behind the globe, the near halves and their loops on the one in front. Both
  // share one box. globe: the globe's geometry in that box's px ({ centre, radius, basis }) or null; egregore: its
  // unit vector (body frame) or null, followed with weight over dt seconds. Redraws only when something moved.
  function drawRings({ globe = null, egregore = null, dt = 0, show = true }) {
    if (egregore) tracked = unit(tracked ? lerp3(tracked, egregore, 1 - Math.exp(-dt / .6)) : egregore)
    // Hidden (the panel with it) or with nothing to draw round yet: leave the canvases as they are.
    if (!show || !globe || !tracked) { ringsKey = null; return }
    const key = [...globe.centre, globe.radius, ...globe.basis.view, ...globe.basis.up, ...tracked, rings?.clientWidth, rings?.clientHeight, ratio()]
      .map(v => Math.round(v * 1e4)).join(",")
    if (key === ringsKey) return
    ringsKey = key
    const front = ringsCtx && fit(rings, ringsCtx), back = backCtx && fit(ringsBack, backCtx)
    drawGimbal(back ? backCtx : null, front ? ringsCtx : null, globe, tracked)
  }

  return {
    draw,
    drawRings,
    // The enamels, built by orrery-model.js moonEnamel / giantEnamel once the maps and clouds load.
    setEnamel(which, value) { enamel[which] = value },
    destroy() {},
  }
}
