// Synydron's bloom filigree (docs/design-plans/2026-12-01-synydron.md; designed in the top-down sketch
// docs/design-plans/2026-12-09-synydron-filigree-sketch.html, whose behaviour this ports). At the night's peak the
// four bloomed spire crowns pulse; each pulse sends sparks that trace intricate looping paths above the rooftops,
// riding the glyph's circles and drawn at last into the two vortices, which eat them. Pure and DOM-free: the worker
// traces strands; gl/filigree.js draws and times them.
//
// Lengths are km from the city's centre (x east, y north); z is height above the city floor (km). A strand's points
// are [x, y, z, t]: t the seconds after its birth at which its head passes there.
import { SEED_R, OUTER_R, SPIRE_SEEDS } from "./city.js"
import { roundDay } from "./round.js"

const deg = Math.PI / 180
const seedCentres = [0, 1, 2, 3, 4, 5].map(i => [SEED_R * Math.cos((30 + 60 * i) * deg), SEED_R * Math.sin((30 + 60 * i) * deg)])
// The glyph's circles (the same order as sim/city.js netCircles: the central seed circle, the six, the gold way, the
// outer circle), the four crowns (on the spires, SPIRE_SEEDS) and the two vortices (over the river's bend pools).
export const FILIGREE_CIRCLES = [[0, 0, SEED_R], ...seedCentres.map(([x, y]) => [x, y, SEED_R]), [0, 0, 2 * SEED_R], [0, 0, OUTER_R]]
export const FILIGREE_CROWNS = SPIRE_SEEDS.map(i => seedCentres[i])
export const FILIGREE_VORTICES = [seedCentres[0], seedCentres[3]]

// The user's settings from the sketch (2026-12-09), in its units: see the plan for what each does.
export const FILIGREE = {
  target: 30,          // strands in flight the crowns aim for
  perPulse: 5,         // most strands a pulse sends (all on an empty field, none well over the target)
  interval: 10,        // seconds between a crown's pulses at the target (a fifth of it on an empty field)
  speed: .2,           // head speed, km/s
  fade: 18,            // seconds a trail lasts after its head passes (the user, 2026-12-09: faster than the sketch's 55)
  lastCallFade: 4,     // seconds every trail lasts from last call on (the user: "significantly faster")
  spread: 1,           // launch divergence
  range: 30,           // km: a strand's expected journey (the glyph's three stages run over it)
  wander: 1,           // turbulence
  loop: 1,             // loop size
  tempo: .1,           // loop tempo
  cycles: 2,           // epicycles per strand
  ratio: 1,            // ratio wildness
  glyph: [0, .21, 0],  // glyph pull early, middle, late in a strand's journey
  rail: 1,             // rail tightness
  hunger: .25,         // pull toward the vortices after 10 km (it grows with the square of the distance flown)
  orbit: .3,           // orbit drift
  wanderlust: .7,      // the young's pull out to the edge country
  youth: 5,            // km over which the wanderlust fades
  dawn: .45,           // dawn pull (last call)
  layers: 4,           // bloom ring layers at each crown
  ringSize: 1.16,      // bloom size
  seals: true,         // seal borders round the blooms
}

// Fixed shape constants (km, s), as the sketch has them.
export const WELL = .4                  // the vortices' gravity wells
const EDGE_BAND = 3.0                   // the edge country the young are drawn to (on the outer circle)
const DAWN_ACCEL = 1.2                  // a summoned spark's speed-up, per second, per unit of dawn pull
const STEP = .008                       // the base path's step
const EAT = .06                         // eaten this close to a vortex's centre
// Heights: a strand leaves its crown's flower and settles to a layer above the rooftops over DESCENT km; inside a
// vortex's well it falls with the vortex's ribbons to the water.
export const CROWN_Z = .8, LAYER_Z = .25
const DESCENT = 2
// A strand's points are simplified to stay within this of the true curve (km; a quarter pixel at about the closest
// zoom, 8 km off), and capped (the tolerance doubles until they fit).
export const FILIGREE_TOLERANCE = .0008
export const FILIGREE_MAX_POINTS = 8192

// The night's seed: it changes at local noon, never during a night (sim time is in days, noon at the half day).
// It repeats over the Round (sim/round.js), so the same night is drawn alike when the clock wraps.
export const filigreeNightSeed = time => roundDay(Math.floor(time - .5), .5)

// A small deterministic generator (mulberry32), the same on every machine.
export function seededRandom(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Tonight's choices: each circle's direction of flow, the whole circle's turning, and the turbulence.
export function filigreeNight(seed) {
  const r = seededRandom(Math.imul(seed, 2654435761))
  const table = new Float32Array(4096).map(() => r())
  const h = (i, j) => table[((i * 73856093) ^ (j * 19349663)) & 4095]
  const noise = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y)
    let u = x - i, v = y - j
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v)
    return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v
  }
  const spin = FILIGREE_CIRCLES.map(() => r() < .5 ? -1 : 1)
  const turning = r() < .5 ? -1 : 1
  return { seed, noise, spin, turning, nx: r() * 100, ny: r() * 100 }
}

// Douglas–Peucker on a flat [x, y, …] array of `stride`: the indices needed to stay within `tol` (in x, y).
export function simplifyIndices(points, stride, tol) {
  const n = points.length / stride
  const keep = new Uint8Array(n); keep[0] = 1; keep[n - 1] = 1
  const stack = [[0, n - 1]]
  while (stack.length) {
    const [i0, i1] = stack.pop()
    if (i1 <= i0 + 1) continue
    const ax = points[i0 * stride], ay = points[i0 * stride + 1], dx = points[i1 * stride] - ax, dy = points[i1 * stride + 1] - ay
    const l = Math.hypot(dx, dy)
    let worst = -1, wi = -1
    for (let i = i0 + 1; i < i1; i++) {
      // Distance from the chord; where its ends coincide (a closed ring) there is no chord, so from the end itself.
      const ex = points[i * stride] - ax, ey = points[i * stride + 1] - ay
      const d = l > 1e-9 ? Math.abs(ex * dy - ey * dx) / l : Math.hypot(ex, ey)
      if (d > worst) { worst = d; wi = i }
    }
    if (worst > tol) { keep[wi] = 1; stack.push([i0, wi], [wi, i1]) }
  }
  const out = []
  for (let i = 0; i < n; i++) if (keep[i]) out.push(i)
  return out
}

// One strand: from crown `crown` (0–3), its randomness from the night, its pulse number and index in the pulse.
// `summonAt` (s): from then on it is summoned to its nearest vortex (last call) and speeds up as it falls.
// Returns { points: Float32Array of [x, y, z, t], end (the vortex that ate it, or null), hue, travel (s) } and, with
// `raw`, the unsimplified points too (for tests).
export function traceStrand(night, { crown, pulse, index, summonAt = Infinity, speed, settings = FILIGREE, raw = false }) {
  const P = settings
  speed = speed ?? P.speed
  const { noise, spin, turning, nx, ny } = night
  const circles = FILIGREE_CIRCLES, vortices = FILIGREE_VORTICES
  const band = .45 - .33 * P.rail, stiff = 2 + 14 * P.rail
  const field = (x, y, vortex, drift) => {
    let vx = 0, vy = 0
    for (const [cx, cy] of vortices) {
      const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy) || 1e-6, s = vortex * 3 / (d + .25)
      vx += s * (-dx / d * .9 - dy / d * 1.3); vy += s * (-dy / d * .9 + dx / d * 1.3)
    }
    // Turbulence, drifting along the strand's journey so its swirls can't hold a strand in a closed orbit for long.
    const e = .02, sc = 1.1, n = (a, b) => noise(a * sc + nx + drift, b * sc + ny - drift * .6)
    vx += P.wander * (n(x, y + e) - n(x, y - e)) / (2 * e * sc); vy -= P.wander * (n(x + e, y) - n(x - e, y)) / (2 * e * sc)
    const rr = Math.hypot(x, y)
    if (rr > 3.6) { vx -= x / rr * (rr - 3.6) * 20; vy -= y / rr * (rr - 3.6) * 20 }
    // Orbit drift: a gentle current round the city, stronger outward, so the whole circle turns slowly.
    if (P.orbit > 0 && rr > 1e-6) { const o = P.orbit * .9 * Math.min(1, rr / 3) * turning; vx += -y / rr * o; vy += x / rr * o }
    return [vx, vy]
  }
  // A rail: along circle k in tonight's direction, and back onto its line. (Riding one rail at a time; summed, the
  // circles' pulls made every crossing a sink where strands stalled.)
  const railAt = (k, x, y) => {
    const [cx, cy, cr] = circles[k], dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy) || 1e-6, off = d - cr
    return { off, tx: -dy / d * spin[k], ty: dx / d * spin[k], nx: -dx / d * off * stiff, ny: -dy / d * off * stiff }
  }
  const ease = t => t * t * (3 - 2 * t)
  const lerp3 = (a, t) => { t = Math.min(1, Math.max(0, t)); return t < .5 ? a[0] + (a[1] - a[0]) * ease(t * 2) : a[1] + (a[2] - a[1]) * ease(t * 2 - 1) }

  const r = seededRandom((night.seed * 7919 + crown * 104729 + pulse * 1299709 + index * 15485863) >>> 0)
  const [sx, sy] = FILIGREE_CROWNS[crown]
  const out = r() * 2 * Math.PI
  const launch = out + (r() - .5) * 2 * 2.6 * P.spread
  let x = sx + .16 * Math.cos(out), y = sy + .16 * Math.sin(out), along = 0
  const L = P.range * (.6 + .8 * r()), coast = .2 + 1.4 * P.spread * r()
  const base = 2 * Math.PI / (.08 + .5 * (1 - P.tempo) * (.5 + r()))
  const cyc = []
  for (let c = 0; c < P.cycles; c++) {
    const ratio = c === 0 ? 1 : (r() < .5 ? -1 : 1) * (1 + (r() * 4.5) * P.ratio + (1 - P.ratio) * c)
    cyc.push({ rho: (.04 + .42 * r()) * P.loop / (1 + c * .8), om: base * ratio, ph: r() * 6.3 })
  }
  // The loops sampled finely enough to turn no more than about 3.5° a point.
  const subs = Math.max(1, Math.ceil(cyc.reduce((t, c) => t + Math.abs(c.om), 0) * STEP / .06))
  const pts = []
  const height = (s, wellZ) => Math.min(LAYER_Z + (CROWN_Z - LAYER_Z) * Math.exp(-s / DESCENT * 3), wellZ)
  const emit = (bx, by, s, damp, t, wellZ) => {
    let ox = 0, oy = 0
    for (const c of cyc) { ox += c.rho * Math.cos(c.om * s + c.ph); oy += c.rho * Math.sin(c.om * s + c.ph) }
    pts.push(bx + ox * damp, by + oy * damp, height(s, wellZ), t)
  }
  let end = null, rail = -1, crossedAt = null, caught = -1, summoned = false, time = 0, summonedAt = null
  let hx = Math.cos(launch), hy = Math.sin(launch), px = x, py = y, pdamp = 1, pwell = Infinity
  emit(x, y, 0, 1, 0, Infinity)
  for (let step = 0; step < 12000; step++) {
    const tau = along / L, late = Math.max(0, tau - 1)
    // Hunger grows with the square of the distance flown: gentle while young, ever harder with age.
    const glyph = lerp3(P.glyph, tau) * (1 - Math.min(1, late * 2)), vortex = P.hunger * (along / 10) ** 2
    let [fx, fy] = field(x, y, vortex, along * .12)
    // Wanderlust: the young are drawn out to the edge country (a spring toward the band), fading over their youth.
    if (P.wanderlust > 0) {
      const youth = Math.max(0, 1 - along / P.youth), young = youth * youth * (3 - 2 * youth)
      const rr = Math.hypot(x, y) || 1e-6, pull = P.wanderlust * young * 3 * Math.max(-1, Math.min(1, (EDGE_BAND - rr) / .8))
      fx += x / rr * pull; fy += y / rr * pull
    }
    if (rail < 0) {
      // Free: board the nearest rail if it runs onward, more readily the stronger the glyph's pull.
      let best = -1, bo = band
      for (let m = 0; m < circles.length; m++) { const R2 = railAt(m, x, y); if (Math.abs(R2.off) < bo && R2.tx * hx + R2.ty * hy > .2) { bo = Math.abs(R2.off); best = m } }
      if (best >= 0 && r() < glyph * .06) { rail = best; crossedAt = [x, y] }
    } else {
      const R1 = railAt(rail, x, y)
      // Off it as the glyph's pull weakens, if pushed too far, or as soon as it is pushed backward along it.
      if (Math.abs(R1.off) > band * 1.6 || R1.tx * hx + R1.ty * hy < 0 || r() < Math.max(0, .5 - glyph) * .04) rail = -1
      else {
        const g3 = glyph * 3; fx += g3 * (R1.tx + R1.nx); fy += g3 * (R1.ty + R1.ny)
        // At a crossing, perhaps take the other rail: only one that leads onward, never doubling back.
        if (!crossedAt || Math.hypot(x - crossedAt[0], y - crossedAt[1]) > .15) for (let m = 0; m < circles.length; m++) {
          if (m === rail) continue
          const R2 = railAt(m, x, y)
          if (Math.abs(R2.off) < .012) { crossedAt = [x, y]; if (R2.tx * hx + R2.ty * hy > .3 && r() < .5) rail = m }
        }
      }
    }
    // The heart lies midway between the vortices, where their pulls cancel (an L1 point): free strands are eased off.
    if (rail < 0) { const hr = Math.hypot(x, y) || 1e-6; if (hr < .7) { const push = (.7 - hr) * 4; fx += x / hr * push; fy += y / hr * push } }
    // The gravity wells: a strand entering one, whenever in its journey, is caught, spirals in and is eaten.
    if (caught < 0) vortices.forEach(([cx, cy], i) => { if (Math.hypot(x - cx, y - cy) < WELL) caught = i })
    // Last call: summoned to the nearest vortex, turning toward it from wherever it is.
    if (caught < 0 && time >= summonAt) {
      summonedAt = time; summoned = true
      let best = Infinity
      vortices.forEach(([cx, cy], i) => { const d = Math.hypot(x - cx, y - cy); if (d < best) { best = d; caught = i } })
    }
    let take = Math.min(1, along / coast) * .22
    if (caught >= 0) {
      rail = -1
      const [cx, cy] = vortices[caught], dx = cx - x, dy = cy - y, d = Math.hypot(dx, dy) || 1e-6
      const inward = summoned && d > WELL ? .55 + .4 * P.dawn : .55, around = Math.sqrt(1 - inward * inward)
      fx = dx / d * inward + dy / d * around; fy = dy / d * inward - dx / d * around
      take = summoned && d > WELL ? .06 + .3 * P.dawn : .35
    }
    const fl = Math.hypot(fx, fy) || 1
    hx = hx * (1 - take) + fx / fl * take; hy = hy * (1 - take) + fy / fl * take
    const hl = Math.hypot(hx, hy); hx /= hl; hy /= hl
    px = x; py = y; x += hx * STEP; y += hy * STEP
    let vd = Infinity, vi = 0
    vortices.forEach(([cx, cy], i) => { const d = Math.hypot(x - cx, y - cy); if (d < vd) { vd = d; vi = i } })
    const damp = Math.min(1, vd / .7)
    // Inside a well it falls with the vortex to the water (0 at the centre).
    const wellZ = caught >= 0 ? LAYER_Z * Math.max(0, (vd - EAT) / (WELL - EAT)) : Infinity
    const boost = summonedAt === null ? 1 : 1 + DAWN_ACCEL * P.dawn * (time - summonedAt)
    const dt = STEP / (speed * boost)
    for (let q = 1; q <= subs; q++) {
      const f = q / subs
      const wz = pwell === Infinity || wellZ === Infinity ? wellZ : pwell + (wellZ - pwell) * f
      emit(px + (x - px) * f, py + (y - py) * f, along + STEP * f, pdamp + (damp - pdamp) * f, time + dt * f, wz)
    }
    time += dt; along += STEP; pdamp = damp; pwell = wellZ
    if (vd < EAT && (caught >= 0 || tau > .35)) { end = vi; break }
    if (tau > 2.5) break
  }
  const all = new Float32Array(pts)
  let tol = FILIGREE_TOLERANCE, keep = simplifyIndices(all, 4, tol)
  while (keep.length > FILIGREE_MAX_POINTS) { tol *= 2; keep = simplifyIndices(all, 4, tol) }
  const points = new Float32Array(keep.length * 4)
  keep.forEach((k, j) => points.set(all.subarray(k * 4, k * 4 + 4), j * 4))
  const result = { points, end, hue: r(), travel: all[all.length - 1] }
  if (raw) result.raw = all
  return result
}

// The crowns' regulator (the user's idea): from how many strands are in flight against the target, how many a pulse
// sends (all of `perPulse` on an empty field, fewer near the target, none well over it) and the wait until the next
// pulse (a fifth of `interval` when empty, `interval` at the target, longer above it; jittered by `jitter` 0–1).
export function pulsePlan(inFlight, settings = FILIGREE, jitter = .5) {
  const fill = inFlight / settings.target
  const count = Math.max(0, Math.min(settings.perPulse, Math.round(settings.perPulse * (1.15 - fill))))
  const wait = settings.interval * (.2 + .8 * Math.min(2.5, fill) ** 1.5) * (.8 + .4 * jitter)
  return { count, wait }
}

// The blooms (the sketch's spirograph rings): at each crown, `layers` nested rings rolled alternately outside and
// inside (an epitrochoid, a hypotrochoid, …), petal counts and depths chosen per night, flat at the crown's height,
// with a seal border (two thin circles) round the outermost. Returns [{ crown, points: Float32Array [x, y, z, 0] }].
export function bloomRings(seed, settings = FILIGREE) {
  const r = seededRandom(Math.imul(seed, 2246822519) ^ 0x5bd1e995)
  const rings = []
  const ring = (crown, fn, z) => {
    const pts = []
    // An exact whole number of steps round, so the last point is the first and the ring closes.
    const n = Math.ceil(2 * Math.PI / .004)
    for (let i = 0; i <= n; i++) { const [x, y] = fn(2 * Math.PI * i / n); pts.push(x, y, z, 0) }
    const all = new Float32Array(pts), keep = simplifyIndices(all, 4, FILIGREE_TOLERANCE)
    const points = new Float32Array(keep.length * 4)
    keep.forEach((k, j) => points.set(all.subarray(k * 4, k * 4 + 4), j * 4))
    rings.push({ crown, points })
  }
  FILIGREE_CROWNS.forEach(([sx, sy], crown) => {
    for (let l = 0; l < settings.layers; l++) {
      const R1 = (.12 + .5 * settings.ringSize) * (1 - .2 * l), k = [5, 6, 7, 8, 9, 11, 12, 13][Math.floor(r() * 8)]
      const d = R1 * (.25 + .5 * r()), sign = l % 2 ? 1 : -1, turn = r() * 2 * Math.PI, q = R1 / k * (k + sign)
      // Layered a little apart in height, the outermost lowest.
      const z = CROWN_Z + .012 * l
      ring(crown, t => { const u = t + turn; return [sx + q * Math.cos(u) - sign * d * Math.cos((k + sign) * u), sy + q * Math.sin(u) - d * Math.sin((k + sign) * u)] }, z)
      if (l === 0 && settings.seals) for (const rr of [R1 * 1.08 + d, R1 * 1.13 + d]) ring(crown, t => [sx + rr * Math.cos(t), sy + rr * Math.sin(t)], z)
    }
  })
  return rings
}
