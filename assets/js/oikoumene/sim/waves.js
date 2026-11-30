// Light that spreads (glade step 5): slow swells of light starting at random places in the glade, on wall-clock time.
// Each swell is a soft ring that spreads outward and fades; lanterns and moss brighten as a ring passes over them, and
// so does the mist above them (through the light map). The aleatorics are the point: no pattern, no sources, just
// a new swell every so often somewhere in the glade. Pure and DOM-free.
import { hash, clamp } from "./maths.js"

// A new swell about every WAVE_EVERY_S seconds (jittered), anywhere within WAVE_REACH_KM of the tower.
export const WAVE_EVERY_S = 14
export const WAVE_REACH_KM = .33
// It spreads at WAVE_SPEED_KM_S (so it crosses the glade in about a minute) as a ring WAVE_WIDTH_KM wide, rising over
// its first seconds and fading over the second half of its WAVE_LIFE_S.
export const WAVE_SPEED_KM_S = .006
export const WAVE_WIDTH_KM = .03
export const WAVE_LIFE_S = 70
// How much a passing ring brightens a lantern or moss at its peak (1 + this).
export const WAVE_GAIN = 1.2
// At most this many swells are passed to the shaders (the oldest beyond it have faded).
export const MAX_WAVES = 8

const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

// The swells alive at a wall-clock time: [{ east, north, radius, strength }], newest first.
export function activeWaves(seconds) {
  const waves = []
  const newest = Math.floor(seconds / WAVE_EVERY_S)
  for (let j = newest; j > newest - Math.ceil(WAVE_LIFE_S / WAVE_EVERY_S) - 1 && waves.length < MAX_WAVES; j--) {
    const start = (j + .8 * hash(j, 2101)) * WAVE_EVERY_S
    const age = seconds - start
    if (age < 0 || age > WAVE_LIFE_S) continue
    const angle = 6.283185307179586 * hash(j, 2103)
    const range = WAVE_REACH_KM * Math.sqrt(hash(j, 2105))
    const strength = (.6 + .4 * hash(j, 2107)) * smooth(0, 5, age) * (1 - smooth(WAVE_LIFE_S * .5, WAVE_LIFE_S, age))
    waves.push({ east: Math.sin(angle) * range, north: Math.cos(angle) * range, radius: age * WAVE_SPEED_KM_S, strength })
  }
  return waves
}

// The brightening at a ground point (east, north, km) from the swells: 1 when none is near, up to 1 + WAVE_GAIN.
export function waveBoost(waves, east, north) {
  let sum = 0
  for (const wave of waves) {
    const off = Math.hypot(east - wave.east, north - wave.north) - wave.radius
    sum += wave.strength * Math.exp(-((off / WAVE_WIDTH_KM) ** 2))
  }
  return 1 + WAVE_GAIN * Math.min(1.5, sum)
}

// The swells packed for the shaders: MAX_WAVES × (east, north, radius, strength), unused slots zero.
export function packWaves(waves) {
  const out = new Float32Array(MAX_WAVES * 4)
  waves.slice(0, MAX_WAVES).forEach((wave, i) => out.set([wave.east, wave.north, wave.radius, wave.strength], i * 4))
  return out
}

// The same sum in GLSL, for the flower and moss shaders (they declare uniform vec4 uWaves[MAX_WAVES]).
export const WAVES_GLSL = `
float waveBoost(vec2 at) {
  float sum = 0.;
  for (int i = 0; i < ${MAX_WAVES}; i++) {
    vec4 w = uWaves[i];
    float off = (length(at - w.xy) - w.z) / ${WAVE_WIDTH_KM.toFixed(4)};
    sum += w.w * exp(-off * off);
  }
  return 1. + ${WAVE_GAIN.toFixed(3)} * min(1.5, sum);
}`
