import { dot, cross, unit, smooth, hash, rad, clamp } from "./maths.js";
import { distance, giantRadius, newYearTotality } from "./core.js";
import { ROUND, roundKey } from "./round.js";
import { cloudRotation } from "./weather.js";

// ---- Tuning constants -------------------------------------------------------------
export const DIPOLE_TILT = 10 * rad          // field axis vs. the giant's spin axis (orbit normal)
export const DIPOLE_PHASE = 0                // magnetic longitude offset (rad) at rotation 0
export const BASELINE = .18                  // faint everyday brightness
export const SURGE_SLOT_DAYS = .5            // one surge chance per half day of simulation time
export const SURGE_PROBABILITY = .08         // chance that a slot holds a surge
export const SURGE_RISE_MINUTES = [10, 60]   // build-up time range
export const SURGE_DECAY_HOURS = [.5, 6]     // e-folding fade time range
export const SURGE_PEAK = [3, 8]             // peak brightness, multiples of baseline
export const SURGE_SEED = 7331
export const RIBBON_WIDTH_KM = 2000          // surface-view ribbon width
export const TUBE_POINTS = 48                // points per arc
export const AURORA_COLOR = [.55, .8, 1]
export const DAYLIGHT_FADE = .55             // fraction of brightness lost in full daylight

const lerp = (range, t) => range[0] + (range[1] - range[0]) * t

// Unit dipole axis in the orbit frame: tilted from the orbit normal, turning with the giant.
export function dipoleAxis(frame, time) {
  const north = [0, 0, 1], prime = unit(frame.moon), east = cross(north, prime)
  // Same longitude convention as the giant's clouds (handoff drakonSurface, lines 753–754):
  // a feature fixed on the giant has longitude (relative to the moon direction) that
  // decreases as cloudRotation(time) increases.
  const lon = DIPOLE_PHASE - cloudRotation(time)
  const c = Math.cos(DIPOLE_TILT), s = Math.sin(DIPOLE_TILT)
  return unit([0, 1, 2].map(i => c * north[i] + s * (Math.cos(lon) * prime[i] + Math.sin(lon) * east[i])))
}

// Field-line point at magnetic latitude lam on the dipole shell through the moon (km, giant-centred).
const fieldPoint = (lam, shell, equator, axis) => {
  const k = shell * Math.cos(lam) ** 2
  return [0, 1, 2].map(i => k * (Math.cos(lam) * equator[i] + Math.sin(lam) * axis[i]))
}

// Flux tube geometry: two arcs from the moon's centre to the giant's surface, one per pole.
export function fluxTube(frame, time) {
  const moon = frame.moon.map(value => value * distance)
  const axis = dipoleAxis(frame, time)
  const direction = unit(moon)
  const lamMoon = Math.asin(clamp(dot(direction, axis), -1, 1))
  const shell = Math.hypot(...moon) / (giantRadius * Math.cos(lamMoon) ** 2)
  const lamFoot = Math.acos(Math.sqrt(1 / shell))
  const equator = unit(direction.map((value, i) => value - dot(direction, axis) * axis[i]))
  const scale = shell * giantRadius
  const arc = lamEnd => Array.from({ length: TUBE_POINTS }, (_, i) =>
    fieldPoint(lamMoon + (lamEnd - lamMoon) * i / (TUBE_POINTS - 1), scale, equator, axis))
  const north = arc(lamFoot), south = arc(-lamFoot)
  // Tangent of the field line at the moon, d/dλ of K·cos²λ·(cosλ·e + sinλ·m) at λm, normalised.
  const c = Math.cos(lamMoon), s = Math.sin(lamMoon)
  const tangent = unit([0, 1, 2].map(i =>
    -3 * c * c * s * equator[i] + (c ** 3 - 2 * c * s * s) * axis[i]))
  return {
    north, south,
    footpoints: { north: north[TUBE_POINTS - 1], south: south[TUBE_POINTS - 1] },
    moon, axis,
    entry: { north: tangent, south: tangent.map(value => -value) },
  };
}

// Seeded surge events, one chance per slot; same simulation day → same value, and the same one Round apart.
const SLOTS_PER_ROUND = Math.round(ROUND / SURGE_SLOT_DAYS)
const FIRST_SLOT = Math.floor(newYearTotality / SURGE_SLOT_DAYS)
export function surge(simDay) {
  const slot = Math.floor(simDay / SURGE_SLOT_DAYS)
  let total = 1
  for (let k = slot - 4; k <= slot; k++) {        // an event is cut off after 5·decay ≤ 30 h; it can start
                                                  // anywhere in its slot, so look back 4 half-day slots
    const key = roundKey(k, SLOTS_PER_ROUND, FIRST_SLOT)   // the same surges every Round
    if (hash(key, SURGE_SEED) >= SURGE_PROBABILITY) continue
    const start = (k + hash(key, SURGE_SEED + 1)) * SURGE_SLOT_DAYS
    const rise = lerp(SURGE_RISE_MINUTES, hash(key, SURGE_SEED + 2)) / 1440
    const decay = lerp(SURGE_DECAY_HOURS, hash(key, SURGE_SEED + 3)) / 24
    const peak = lerp(SURGE_PEAK, hash(key, SURGE_SEED + 4) ** 2)
    const t = simDay - start
    if (t < 0 || t > rise + 5 * decay) continue
    const envelope = t < rise ? smooth(0, rise, t) : Math.exp(-(t - rise) / decay)
    total += (peak - 1) * envelope
  }
  return total
}

export const shimmer = seconds =>
  .82 + .10 * Math.sin(1.7 * seconds) + .05 * Math.sin(4.3 * seconds + 1.2) + .03 * Math.sin(9.1 * seconds + .4)

export const auroraIntensity = (simDay, wallSeconds) => BASELINE * shimmer(wallSeconds) * surge(simDay)

export const auroraDaylight = day => 1 - DAYLIGHT_FADE * smooth(.02, .6, day)

// The tube's look, shared by the surface view (gl/aurora.js) and the panels (diagrams.js, gl/globe.js). Colour along the
// tube, moon (0) to giant (1): teal-green, violet, rose.
export const TUBE_TEAL = [.30, 1, .72]
export const TUBE_VIOLET = [.62, .40, 1]
export const TUBE_ROSE = [1, .42, .70]
const mix3 = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t)
export const tubeColour = along => mix3(mix3(TUBE_TEAL, TUBE_VIOLET, smooth(.12, .5, along)), TUBE_ROSE, smooth(.55, .92, along))

// How strongly a surge is running, 0 to 1, for the tube's look (more and faster pulses, colours pushed toward rose).
export const surgeLevel = time => smooth(1.5, 6, surge(time))

// The panels' pulses: bright knots running moon to giant and back on wall-clock time, more and faster in a surge. A
// simpler cousin of the surface view's. Returns the summed brightness at `along`.
export function tubePulse(along, seconds, level) {
  const count = 2 + 3 * level, speed = .06 + .14 * level
  let total = 0
  for (let j = 0; j < 5; j++) {
    const on = clamp(count - j, 0, 1)
    if (on <= 0) break
    const phase = ((seconds * speed * (.8 + .4 * hash(j, 31)) + hash(j, 37)) % 1 + 1) % 1
    const position = 1 - Math.abs(2 * phase - 1)
    total += on * Math.exp(-(((along - position) / .05) ** 2))
  }
  return total
}
