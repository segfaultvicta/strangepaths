// Synydron's bloom filigree (sim/filigree.js; docs/design-plans/2026-12-01-synydron.md). At the night's peak, once
// a spire's crown has bloomed, it pulses: each pulse asks the worker to trace a few strands, and each strand is drawn
// as a glowing ribbon above the rooftops whose head flies along it (wall-clock time), leaving a trail that fades.
// Strands are coloured by their age (vivid purple at launch, through blue, to silver as a vortex eats them). The
// crowns regulate the field (sim/filigree.js pulsePlan). When the spires' bloom recedes before dawn: last call, every
// strand in flight re-traced and summoned to its nearest vortex. A new night (its seed changes at noon) starts afresh.
//
// Each strand has a slot in one buffer of [x, y, z, t] points, uploaded once; a draw per strand reads its slot as
// segments (instanced), each a screen-facing quad at least MIN_PX wide (thinner lines are dimmed to their true
// width instead of drawn thinner, so they never twinkle). Depth-tested against the academy (towers hide what is
// behind them), additive.
import { PROJECTION_GLSL } from "./projection.js"
import { program } from "./context.js"
import { cityCircle } from "../sim/city.js"
import { moonRadius } from "../sim/core.js"
import { FILIGREE, FILIGREE_MAX_POINTS, FILIGREE_CROWNS, filigreeNightSeed, pulsePlan, bloomRings } from "../sim/filigree.js"
import { gnosisState, SPIRE_CLIMB } from "./gnosis.js"

const MAX_STRANDS = 96
// Slots after the strands' for the bloom rings (4 crowns × up to 4 layers and 2 seal circles).
const MAX_RINGS = 32
// A trail's core width (km) and its least width on screen (device pixels); the bloom rings a little wider.
const WIDTH_KM = .005, MIN_PX = 1.3, RING_WIDTH_KM = .008
// The bloom rings' brightness at rest, and how much more at the height of a pulse's flare (the user, 2026-12-09:
// brighter, "bright enough to shine through the noise of a bunch of active trails", but not a lot: with the extra
// width, about 1.75 times as bright as before at rest and about twice at a flare).
const RING_REST = .6, RING_FLARE = 1.8
// The academy's near plane (gl/academy.js), so depths agree.
const NEAR_KM = 1
// A requested trace that has not come back in this long (s) is given up (only to recover from a lost reply: the worker
// can be busy for seconds, e.g. building the city, and a given-up trace is still computed there, 2026-12-09).
const TRACE_TIMEOUT = 30
// At last call each spark is re-traced to turn off this far (s) ahead of its head, so the reply can arrive first; a
// reply that arrives after its head has passed that point is ignored (the spark keeps its path and fades out with the
// rest), so no head ever jumps.
const SUMMON_AHEAD = 1
// The drain: an eaten spark sends a drop from its vortex's pool down the river's middle leg to the heart over
// DRAIN_S seconds; the heart's glow from each drop fades over about 1/HEART_FADE s; a vortex flares as it eats,
// fading over about 1/FLARE_FADE s. At most MAX_DROPS drops in the river at once.
export const DRAIN_S = 6, FLARE_FADE = 1.2, MAX_DROPS = 16
// The heart (the user: fade "much slower … until dawn rises properly, but … retain some shimmer into the daytime"):
// each drop's glow would fade over about 1/HEART_FADE s (about two minutes), and once fed that night it keeps at least
// HEART_REST until the night's seed changes at noon (daylight dims it further in the floor shader).
// The Anyder draws its light from it and carries it to the sea (gl/anyder.js): RIVER_DRAW a second of what it holds.
const HEART_FADE = .008, RIVER_DRAW = .02, HEART_REST = .3
// The spark-heads (the user: "some little firefly of the current trail colour dependent on age"): a soft glowing
// point at each head, HEAD_PX across on screen at any distance, flickering gently.
const HEAD_PX = 9
// Colour by age: hue, saturation, lightness stops over a strand's life (0 launch, 1 eaten), as in the sketch.
const AGE_STOPS = [[0, 275, 100, 62], [.5, 222, 92, 66], [1, 228, 30, 86]]
const hslToRgb = (h, s, l) => {
  s /= 100; l /= 100
  const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l)
  return [0, 8, 4].map(n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))))
}
const AGE_RGB = AGE_STOPS.map(([t, h, s, l]) => [t, ...hslToRgb(h, s, l)])
const f = v => v.toFixed(4)

const vertexSource = `#version 300 es
precision highp float;
uniform vec3 uForward, uRight, uUp;
uniform float uPlane, uAspect, uLevelZ;
uniform vec2 uCentre, uResolution;
uniform float uAge, uTravel, uFade, uWidthKm;
// Since last call (s; negative before it): from then on every trail fades over uCallFade.
uniform float uCallAge, uCallFade;
// A bloom ring: scaled about its crown as the crown blooms (uBloom 0–1, which also fades it in), flaring with each
// pulse (uBoost). Strands draw with uBloom 1, uBoost 1.
uniform vec2 uBloomCentre;
uniform float uBloom, uBoost;
layout(location = 0) in vec4 aA;
layout(location = 1) in vec4 aB;
out float vAlpha;
out float vSide;
out float vLife;
out float vPx;
out float vDepth;
${PROJECTION_GLSL}
vec3 place(vec4 p) {
  vec2 q = p.xy + uCentre;
  return vec3(q, uLevelZ + p.z - dot(q, q) / ${(2 * moonRadius).toFixed(1)});
}
vec4 project(vec3 p) {
  float w = paniniDepth(p);
  return vec4(dot(p, uRight) / (uPlane * uAspect), dot(p, uUp) / uPlane, w - 2. * ${NEAR_KM.toFixed(4)}, w);
}
void main() {
  // The quad's corner: 0, 1 at A; 2, 3 at B; even on one side, odd on the other.
  bool atB = gl_VertexID >= 2;
  float side = (gl_VertexID & 1) == 0 ? -1. : 1.;
  vec4 ra = vec4(uBloomCentre + (aA.xy - uBloomCentre) * uBloom, aA.zw), rb = vec4(uBloomCentre + (aB.xy - uBloomCentre) * uBloom, aB.zw);
  vec3 pa = place(ra), pb = place(rb);
  vec4 ca = project(pa), cb = project(pb);
  if (ca.w <= ${NEAR_KM.toFixed(4)} || cb.w <= ${NEAR_KM.toFixed(4)}) {
    gl_Position = vec4(2., 2., 2., 1.); vAlpha = 0.; vSide = 0.; vLife = 0.; vPx = 1.; vDepth = 0.; return;
  }
  vec2 sa = ca.xy / ca.w * uResolution * .5, sb = cb.xy / cb.w * uResolution * .5;
  vec2 d = sb - sa;
  float l = length(d);
  vec2 n = l > 1e-4 ? vec2(-d.y, d.x) / l : vec2(0., 1.);
  vec4 c = atB ? cb : ca;
  // Its true width on screen, and the least it is drawn at (dimmed to match when thinner).
  float px = uWidthKm / c.w * uResolution.y * .5 / uPlane;
  float drawn = max(px, ${MIN_PX.toFixed(2)});
  // Half-width with room for the soft halo (the core is the middle third).
  float halfWidth = drawn * 1.5;
  c.xy += n * side * halfWidth / (uResolution * .5) * c.w;
  gl_Position = c;
  // Fade by the time since the head passed this point; nothing ahead of the head.
  float t = atB ? aB.w : aA.w;
  float age = uAge - t;
  vAlpha = age < 0. ? 0. : pow(max(0., 1. - age / uFade), 1.5) * min(1., px / ${MIN_PX.toFixed(2)}) * uBloom * uBoost;
  // After last call: faded fast from when the call came, or from when the head passed, whichever is later.
  if (uCallAge >= 0. && age >= 0.) vAlpha *= pow(max(0., 1. - min(age, uCallAge) / uCallFade), 1.5);
  vSide = side;
  vLife = t / max(uTravel, 1e-3);
  vPx = drawn;
  vDepth = length(atB ? pb : pa);
}`

const fragmentSource = `#version 300 es
precision highp float;
uniform float uGlow, uDay;
in float vAlpha;
in float vSide;
in float vLife;
in float vPx;
in float vDepth;
out vec4 fragColor;
vec3 ageColour(float t) {
  t = clamp(t, 0., 1.);
  vec3 a = vec3(${AGE_RGB[0].slice(1).map(f).join(", ")}), b = vec3(${AGE_RGB[1].slice(1).map(f).join(", ")}), c = vec3(${AGE_RGB[2].slice(1).map(f).join(", ")});
  return t < .5 ? mix(a, b, t * 2.) : mix(b, c, t * 2. - 1.);
}
void main() {
  if (vAlpha <= 0.) discard;
  // Across the ribbon: a crisp core (a third of the width, its edges softened over a pixel) and a soft halo.
  float v = abs(vSide) * 1.5;
  float aa = .75 / vPx;
  float core = 1. - smoothstep(.5 - aa, .5 + aa, v);
  float halo = exp(-v * v * 4.) * .3;
  float haze = (1. - exp(-vDepth * .009)) * (.24 + .32 * uDay);
  fragColor = vec4(ageColour(vLife) * (core + halo) * vAlpha * uGlow * (1. - haze * .6), 1.);
}`

const UNIFORMS = ["uForward", "uRight", "uUp", "uPlane", "uAspect", "uPanini", "uLevelZ", "uCentre", "uResolution", "uAge",
  "uTravel", "uFade", "uGlow", "uDay", "uBloomCentre", "uBloom", "uBoost", "uCallAge", "uCallFade", "uWidthKm"]

// The spark-heads: an instanced screen-facing quad per live head ([x, y, z, life 0–1] per instance, km from the
// city's centre), a soft glowing point in its trail's colour.
const headVertexSource = `#version 300 es
precision highp float;
uniform vec3 uForward, uRight, uUp;
uniform float uPlane, uAspect, uLevelZ;
uniform vec2 uCentre, uResolution;
layout(location = 0) in vec4 aHead;
out vec2 vCorner;
out float vLife;
out float vDepth;
out float vFlicker;
${PROJECTION_GLSL}
void main() {
  vec2 q = aHead.xy + uCentre;
  vec3 p = vec3(q, uLevelZ + aHead.z - dot(q, q) / ${(2 * moonRadius).toFixed(1)});
  float w = paniniDepth(p);
  if (w <= ${NEAR_KM.toFixed(4)}) { gl_Position = vec4(2., 2., 2., 1.); vCorner = vec2(0.); vLife = 0.; vDepth = 0.; vFlicker = 0.; return; }
  vCorner = vec2((gl_VertexID & 1) == 0 ? -1. : 1., gl_VertexID >= 2 ? 1. : -1.);
  vec4 c = vec4(dot(p, uRight) / (uPlane * uAspect), dot(p, uUp) / uPlane, w - 2. * ${NEAR_KM.toFixed(4)}, w);
  c.xy += vCorner * ${(HEAD_PX / 2).toFixed(1)} / (uResolution * .5) * c.w;
  gl_Position = c;
  // w packs the spark's id (whole part, for a steady flicker phase) and its life 0–1 (the fraction).
  vLife = fract(aHead.w) / .999;
  vDepth = length(p);
  vFlicker = floor(aHead.w);
}`
const headFragmentSource = `#version 300 es
precision highp float;
uniform float uGlow, uDay, uSeconds;
in vec2 vCorner;
in float vLife;
in float vDepth;
in float vFlicker;
out vec4 fragColor;
vec3 ageColour(float t) {
  t = clamp(t, 0., 1.);
  vec3 a = vec3(${AGE_RGB[0].slice(1).map(f).join(", ")}), b = vec3(${AGE_RGB[1].slice(1).map(f).join(", ")}), c = vec3(${AGE_RGB[2].slice(1).map(f).join(", ")});
  return t < .5 ? mix(a, b, t * 2.) : mix(b, c, t * 2. - 1.);
}
void main() {
  float r = length(vCorner);
  if (r >= 1.) discard;
  // A hot core and a soft glow, flickering a little, each head on its own phase.
  float flicker = .82 + .18 * sin(uSeconds * 9. + vFlicker * 2.4) * sin(uSeconds * 5.3 + vFlicker * 1.7);
  float light = (exp(-r * r * 14.) * 1.6 + exp(-r * r * 3.5) * .45) * flicker;
  float haze = (1. - exp(-vDepth * .009)) * (.24 + .32 * uDay);
  vec3 col = mix(ageColour(vLife), vec3(1.), .25 * exp(-r * r * 30.));
  fragColor = vec4(col * light * uGlow * (1. - haze * .6), 1.);
}`
const HEAD_UNIFORMS = ["uForward", "uRight", "uUp", "uPlane", "uAspect", "uPanini", "uLevelZ", "uCentre", "uResolution", "uGlow", "uDay", "uSeconds"]

// Returns { draw(frame, view), receive(reply), destroy() }. `trace(spec)` sends a trace request to the worker
// (spec: { id, seed, crown, pulse, index, summonAt, speed }); its reply comes back through receive. view is
// { site, width, height, eye, seconds (wall clock), time (sim days) }.
export function createFiligree(gl, options = {}) {
  // All-or-nothing: each object is recorded as it is made, so a failure part-way releases exactly what exists.
  const built = []
  try {
    return buildFiligree(gl, options, built)
  } catch (error) {
    for (const release of built.reverse()) {
      try { release() } catch (releaseError) { console.error(releaseError) }
    }
    throw error
  }
}

function buildFiligree(gl, { trace, key = "near", settings = FILIGREE } = {}, built) {
  const prog = program(gl, vertexSource, fragmentSource)
  built.push(() => gl.deleteProgram(prog))
  const U = Object.fromEntries(UNIFORMS.map(name => [name, gl.getUniformLocation(prog, name)]))
  const headProg = program(gl, headVertexSource, headFragmentSource)
  built.push(() => gl.deleteProgram(headProg))
  const HU = Object.fromEntries(HEAD_UNIFORMS.map(name => [name, gl.getUniformLocation(headProg, name)]))
  const headBuffer = gl.createBuffer()
  built.push(() => gl.deleteBuffer(headBuffer))
  gl.bindBuffer(gl.ARRAY_BUFFER, headBuffer)
  gl.bufferData(gl.ARRAY_BUFFER, MAX_STRANDS * 16, gl.DYNAMIC_DRAW)
  const headVao = gl.createVertexArray()
  built.push(() => gl.deleteVertexArray(headVao))
  gl.bindVertexArray(headVao)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0)
  gl.vertexAttribDivisor(0, 1)
  gl.bindVertexArray(null)
  const heads = new Float32Array(MAX_STRANDS * 4)
  const buffer = gl.createBuffer()
  built.push(() => gl.deleteBuffer(buffer))
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, (MAX_STRANDS + MAX_RINGS) * FILIGREE_MAX_POINTS * 16, gl.DYNAMIC_DRAW)
  const vao = gl.createVertexArray()
  built.push(() => gl.deleteVertexArray(vao))
  gl.bindVertexArray(vao)
  gl.enableVertexAttribArray(0)
  gl.enableVertexAttribArray(1)
  gl.vertexAttribDivisor(0, 1)
  gl.vertexAttribDivisor(1, 1)
  gl.bindVertexArray(null)
  const circle = cityCircle(key)

  // The field: slots hold strands { id, born (wall s), travel, count, crown, pulse, index, speed }.
  const slots = new Array(MAX_STRANDS).fill(null)
  const pending = new Map()           // id → { spec, asked (wall s), slot (for a re-trace) }
  let nextId = 1, seed = null, now = 0
  const nextPulse = [Infinity, Infinity, Infinity, Infinity]
  const pulses = [0, 0, 0, 0]
  let open = [false, false, false, false], lastCall = false
  // Sparks eaten: { vortex, at (wall s) }, kept while their drop lasts. The heart's charge (each drop arriving adds
  // one, fading slowly), whether it has been fed tonight, and when last call came (wall s, or null).
  let heartFed = 0   // (how many sparks have reached the heart since the page opened)
  let arrivals = [], heartCharge = 0, fed = false, lastCallAt = null, lastUpdate = null
  // Tonight's bloom rings ({ crown, count } per slot after the strands'), and when each crown last pulsed.
  let rings = []
  const pulsedAt = [-Infinity, -Infinity, -Infinity, -Infinity]
  const setRings = s => {
    rings = bloomRings(s, settings).slice(0, MAX_RINGS).map(({ crown, points }, i) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.bufferSubData(gl.ARRAY_BUFFER, (MAX_STRANDS + i) * FILIGREE_MAX_POINTS * 16, points)
      return { crown, count: points.length / 4 }
    })
  }

  const inFlight = () => slots.reduce((n, s) => n + (s && now - s.born < s.travel ? 1 : 0), 0)
  const ask = (spec, slot = null) => {
    const id = nextId++
    pending.set(id, { spec, asked: now, slot })
    trace({ id, seed, ...spec })
  }
  const clear = () => { slots.fill(null); pending.clear(); arrivals = []; heartCharge = 0; fed = false; lastCallAt = null }

  function receive({ id, points, travel, end }) {
    const wait = pending.get(id)
    if (!wait) return
    pending.delete(id)
    const count = points.length / 4
    let slot = wait.slot
    // A re-trace whose strand has gone meanwhile is dropped.
    if (slot !== null && (!slots[slot] || slots[slot].id !== wait.spec.replaces)) return
    // A re-trace that arrives after its head has passed the turn would jump it: ignored.
    if (slot !== null && now - slots[slot].born > wait.spec.summonAt) return
    if (slot === null) {
      // A new strand: a free slot, or failing that the most faded one.
      slot = slots.indexOf(null)
      if (slot < 0) {
        let oldest = -Infinity
        slots.forEach((s, i) => { const gone = now - s.born - s.travel; if (gone > oldest) { oldest = gone; slot = i } })
      }
      slots[slot] = { id, born: now, travel, count, end, ...wait.spec }
    } else {
      // A re-trace at last call: the same strand and birth, its path from here on changed.
      Object.assign(slots[slot], { travel, count, end, summoned: true })
    }
    // A copy for finding the head each frame.
    slots[slot].points = points
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferSubData(gl.ARRAY_BUFFER, slot * FILIGREE_MAX_POINTS * 16, points)
  }

  // The crowns, per frame: open when their spire has bloomed; pulse while open (regulated); last call when the
  // bloom recedes.
  function update(frame, time) {
    const s = filigreeNightSeed(time)
    if (s !== seed) { seed = s; clear(); lastCall = false; nextPulse.fill(Infinity); pulses.fill(0); setRings(s) }
    for (const [id, w] of pending) if (now - w.asked > TRACE_TIMEOUT) pending.delete(id)
    const night = gnosisState(frame)
    const wasOpen = open.some(Boolean)
    open = night.spire.map(v => v >= .999 && night.wake > 0)
    if (open.some(Boolean)) {
      if (lastCall) { lastCall = false; lastCallAt = null; nextPulse.fill(Infinity) }
      let alive = inFlight() + [...pending.values()].filter(w => w.slot === null).length
      open.forEach((isOpen, crown) => {
        if (!isOpen) { nextPulse[crown] = Infinity; return }
        if (nextPulse[crown] === Infinity) nextPulse[crown] = now + crown * .3
        while (now >= nextPulse[crown]) {
          const { count, wait } = pulsePlan(alive, settings, Math.random())
          for (let index = 0; index < count; index++) { ask({ crown, pulse: pulses[crown], index, speed: settings.speed }); alive++ }
          pulses[crown]++
          if (count) pulsedAt[crown] = now
          nextPulse[crown] += wait
        }
      })
    } else if (wasOpen && !lastCall) {
      // Last call: every strand still in flight is summoned to its nearest vortex (re-traced, identical up to just
      // ahead of its head).
      lastCall = true
      lastCallAt = now
      slots.forEach((st, slot) => {
        if (!st || st.summoned || now - st.born >= st.travel) return
        ask({ crown: st.crown, pulse: st.pulse, index: st.index, speed: st.speed, summonAt: now - st.born + SUMMON_AHEAD, replaces: st.id }, slot)
      })
    }
    slots.forEach((st, i) => {
      if (!st) return
      // Eaten: its head has reached its vortex.
      if (!st.eaten && now - st.born >= st.travel && st.end !== null && st.end !== undefined) { st.eaten = true; arrivals.push({ vortex: st.end, at: st.born + st.travel }) }
      const life = lastCallAt === null ? settings.fade : Math.min(settings.fade, Math.max(0, lastCallAt - st.born - st.travel) + settings.lastCallFade)
      if (now - st.born > st.travel + life) slots[i] = null
    })
    // The heart: charged by each drop that reaches it, fading slowly.
    const dt = lastUpdate === null ? 0 : Math.max(0, now - lastUpdate)
    heartCharge *= Math.exp(-dt * (HEART_FADE + RIVER_DRAW))
    for (const a of arrivals) { const reach = a.at + DRAIN_S; if (reach <= now && reach > now - dt) { heartCharge += 1; heartFed++; fed = true } }
    lastUpdate = now
    arrivals = arrivals.filter(a => now - a.at < DRAIN_S + 1 / FLARE_FADE * 6)
  }

  // The drain for this moment (for the floor and the academy): drops in the river ({ vortex, f: 0 at its pool to 1
  // at the heart, strength }), each vortex's flare, and the heart's glow (0–1).
  function drain() {
    const drops = [], flare = [0, 0]
    for (const a of arrivals) {
      const age = now - a.at
      if (age < 0) continue
      flare[a.vortex] += Math.exp(-age * FLARE_FADE)
      if (age < DRAIN_S) { const f = age / DRAIN_S; drops.push({ vortex: a.vortex, f: f ** 1.4, strength: 1 - .3 * f }) }
    }
    const heart = Math.max(1 - Math.exp(-heartCharge * .6), fed ? HEART_REST : 0)
    return { drops: drops.slice(-MAX_DROPS), flare: flare.map(v => Math.min(1.5, v)), heart, charge: heartCharge, arrived: heartFed, fed }
  }

  return {
    receive,
    drain,
    draw(frame, { site, width, height, eye, seconds, time }) {
      if (site !== key || eye === undefined) { if (slots.some(Boolean) || pending.size) clear(); return }
      now = seconds
      update(frame, time)
      const night = gnosisState(frame)
      // (Not gated by the wake: a spark in flight always finishes its course, even into the dawn.)
      const glow = night.brightness
      // Each crown's bloom: its spire's crown phase (gl/gnosis.js), eased.
      const bloomOf = crown => { const b = Math.max(0, Math.min(1, (night.spire[crown] - SPIRE_CLIMB) / (1 - SPIRE_CLIMB))); return b * b * (3 - 2 * b) }
      if (glow <= 0 || (!slots.some(Boolean) && ![0, 1, 2, 3].some(c => bloomOf(c) > 0))) return
      gl.useProgram(prog)
      gl.bindVertexArray(vao)
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.uniform3fv(U.uForward, frame.forward)
      gl.uniform3fv(U.uRight, frame.right)
      gl.uniform3fv(U.uUp, frame.up)
      gl.uniform1f(U.uPlane, frame.plane)
      gl.uniform1f(U.uAspect, width / height)
      gl.uniform1f(U.uPanini, frame.panini ?? 0)
      gl.uniform1f(U.uLevelZ, eye.level - eye.height)
      gl.uniform2f(U.uCentre, circle.east, circle.north)
      gl.uniform2f(U.uResolution, width, height)
      gl.uniform1f(U.uFade, settings.fade)
      gl.uniform1f(U.uGlow, glow)
      gl.uniform1f(U.uDay, frame.day)
      gl.uniform2f(U.uBloomCentre, 0, 0)
      gl.uniform1f(U.uBloom, 1)
      gl.uniform1f(U.uBoost, 1)
      gl.uniform1f(U.uCallAge, lastCallAt === null ? -1 : now - lastCallAt)
      gl.uniform1f(U.uCallFade, settings.lastCallFade)
      gl.uniform1f(U.uWidthKm, WIDTH_KM)
      gl.enable(gl.DEPTH_TEST)
      gl.depthFunc(gl.LEQUAL)
      gl.depthMask(false)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE)
      slots.forEach((st, slot) => {
        if (!st || st.count < 2) return
        const base = slot * FILIGREE_MAX_POINTS * 16
        gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, base)
        gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 16, base + 16)
        gl.uniform1f(U.uAge, now - st.born)
        gl.uniform1f(U.uTravel, st.travel)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, st.count - 1)
      })
      // The bloom rings: never fading (age 0), opening with their crown, flaring as it pulses.
      gl.uniform1f(U.uAge, 0)
      gl.uniform1f(U.uTravel, 1)
      gl.uniform1f(U.uWidthKm, RING_WIDTH_KM)
      rings.forEach(({ crown, count }, i) => {
        const bloom = bloomOf(crown)
        if (bloom <= 0 || count < 2) return
        const base = (MAX_STRANDS + i) * FILIGREE_MAX_POINTS * 16
        gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, base)
        gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 16, base + 16)
        gl.uniform2fv(U.uBloomCentre, FILIGREE_CROWNS[crown])
        gl.uniform1f(U.uBloom, bloom)
        gl.uniform1f(U.uBoost, RING_REST * (1 + RING_FLARE * Math.exp(-(now - pulsedAt[crown]) * 2)))
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count - 1)
      })
      // The spark-heads: where each live head is now (between the points it lies between), coloured by its age.
      let n = 0
      slots.forEach(st => {
        if (!st || !st.points) return
        const age = now - st.born, pts = st.points, count = pts.length / 4
        if (age <= 0 || age >= st.travel) return
        let lo = 0, hi = count - 1
        while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m * 4 + 3] <= age) lo = m; else hi = m }
        const t0 = pts[lo * 4 + 3], t1 = pts[hi * 4 + 3], k = Math.min(1, Math.max(0, (age - t0) / ((t1 - t0) || 1)))
        for (let c = 0; c < 3; c++) heads[n * 4 + c] = pts[lo * 4 + c] + (pts[hi * 4 + c] - pts[lo * 4 + c]) * k
        heads[n * 4 + 3] = st.id % 997 + Math.min(1, age / st.travel) * .999
        n++
      })
      if (n) {
        gl.useProgram(headProg)
        gl.bindVertexArray(headVao)
        gl.bindBuffer(gl.ARRAY_BUFFER, headBuffer)
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, heads.subarray(0, n * 4))
        gl.uniform3fv(HU.uForward, frame.forward)
        gl.uniform3fv(HU.uRight, frame.right)
        gl.uniform3fv(HU.uUp, frame.up)
        gl.uniform1f(HU.uPlane, frame.plane)
        gl.uniform1f(HU.uAspect, width / height)
        gl.uniform1f(HU.uPanini, frame.panini ?? 0)
        gl.uniform1f(HU.uLevelZ, eye.level - eye.height)
        gl.uniform2f(HU.uCentre, circle.east, circle.north)
        gl.uniform2f(HU.uResolution, width, height)
        gl.uniform1f(HU.uGlow, glow)
        gl.uniform1f(HU.uDay, frame.day)
        gl.uniform1f(HU.uSeconds, now)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n)
      }
      gl.depthMask(true)
      gl.disable(gl.DEPTH_TEST)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.bindVertexArray(null)
    },
    destroy() {
      gl.deleteBuffer(buffer)
      gl.deleteVertexArray(vao)
      gl.deleteProgram(prog)
      gl.deleteBuffer(headBuffer)
      gl.deleteVertexArray(headVao)
      gl.deleteProgram(headProg)
    },
  }
}
