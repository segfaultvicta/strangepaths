// The open sea (Synydron, 2026-12-12; step 1 of the ocean plan: the exact sea surface, Fresnel, the sky and the giant
// reflected, the sun's glitter). The approach is Bruneton, Neyret & Holzschuch, "Real-time Realistic Ocean Lighting
// using Seamless Transitions from Geometry to BRDF" (2010): waves larger than a pixel tilt the surface; each wave is
// faded out as it shrinks below the pixel's footprint, and its slope is handed to a roughness (slope variance, along
// and across the wind) instead, so the sea never aliases into grain or moiré and its light stays the same on average.
// The sun's glitter is the reflection of the sun off that rough surface (a Gaussian slope distribution, Cox & Munk),
// the sky's is read from a small map of the upper sky blurred to match the roughness. (Not the giant: at Synydron it
// stands near the zenith, whose reflection would lie straight down, on land; the user, 2026-12-12: not worth it.)
// Wind patches (2026-12-12): gusts and calm slicks, a slowly drifting pattern streaked along the wind, scale the
// roughness, so the glitter breaks into bright and dark streaks as a real sea's does from a height.
// Twinkle (2026-12-12): the glitter is made of tiny facets that each catch the sun for a moment. In each small patch of
// sea (cells about a pixel wide, fixed to the world by bearing and distance) the number of facets catching it is drawn
// at random about its expectation (Poisson), redrawn a few times a second; the glitter is scaled by the count over the
// expectation, so on average it is unchanged. Where a cell holds many (far off), it is steady; where few (near, zoomed,
// and the path's edges), it sparkles.
// Foam (2026-12-12): surf, lines of breakers rolling in along the island's coast (seaSurf), and whitecaps, flecks that
// flash up and fade in the gusts (seaCaps). The coast itself is exact: the waterline by bearing is a table in uOcean's
// second row (oceanShore), and the scene decides land or sea near it from that, not from the vista's texels.
//
// Pure parts here (the parameters, the waves, the packing, the sky map's mapping; tested), the GLSL in OCEAN_GLSL.
// The values travel in a small float texture (uOcean), not uniforms: the scene's fragment uniforms are near the limit.
import { tau, wrap } from "../sim/maths.js"
import { islandShore, ISLE_SEA_DEEP, ISLE_SEA_SHALLOW, ISLE_SAND, ISLE_SHALLOWS_KM } from "../sim/terrain.js"
import { SEABED_REACH_KM, SEABED_DEEP_M } from "./seabed.js"

// The sky map: the upper sky, azimuth across (u = bearing / 360°, east of north), and the square root of the height
// up (v = sqrt(z)), so rows bunch toward the horizon, where the sea reflects from.
export const ENV_WIDTH = 512
export const ENV_HEIGHT = 128
export const ENV_TEXEL = tau / ENV_WIDTH

export const OCEAN_WAVES = 24
// The swell: long waves from far off, apart from the wind's own.
export const SWELL_WAVES = 4
export const OCEAN_TEXELS = 48
// The first wave's texel (those before carry the settings).
export const OCEAN_WAVE_TEXEL = 7
// After the waves: the seabed's settings (two texels).
export const OCEAN_SEABED_TEXEL = OCEAN_WAVE_TEXEL + OCEAN_WAVES + SWELL_WAVES
// uOcean's second row: the coast, by bearing (oceanShore). The texture is this wide.
export const SHORE_TEXELS = 1024
// A whitecap's life (s), and the whitecaps' share of the sea in a wind of `wind` m/s (Monahan & O'Muircheartaigh 1980).
const CAP_LIFE_S = 5
export const whitecapShare = wind => 3.84e-6 * wind ** 3.41
const GRAVITY = 9.81

// The lab's settings (ocean-lab.js) and their defaults. wind m/s; windBearing degrees east of north, the way it blows
// toward; spread degrees either side of it; longest and shortest wavelengths m; resolved the share of the wind's
// slope variance carried by the drawn waves (the rest is roughness from the start); roughness scales all of it; filter
// scales the pixel footprint the waves fade by (higher: smoother, sooner); sun, reflection and body scale the glitter,
// the reflected sky and the water's own colour; blur shifts the sky map's level (mip levels); gust the wind patches'
// strength (0 none: at 1 the roughness ranges about 6× either way); patchKm the patches' size (km across the wind,
// longer along it); facets the glinting facets per m² (as its base-10 logarithm: higher, steadier); twinkleHz how
// often each cell's count is redrawn; surf the breakers' strength, surfReach how far out they begin (km, on an exposed
// coast), surfSpacing m between lines, surfSpeed m/s;
// swell its height (1 an ordinary sea's), swellLength m, swellBearing the way it runs (the surf is strongest facing it); caps scales the whitecaps' natural share, capSize m across.
export const OCEAN_CONTROLS = [
  { key: "wind", label: "wind (m/s)", min: 0, max: 30, step: .1 },
  { key: "windBearing", label: "wind toward (°)", min: 0, max: 360, step: 1 },
  { key: "spread", label: "spread (°)", min: 0, max: 90, step: 1 },
  { key: "longest", label: "longest wave (m)", min: 20, max: 600, step: 1 },
  { key: "shortest", label: "shortest wave (m)", min: 1, max: 50, step: .5 },
  { key: "resolved", label: "drawn share", min: 0, max: 1, step: .01 },
  { key: "roughness", label: "roughness ×", min: .1, max: 3, step: .01 },
  { key: "filter", label: "filter ×", min: .25, max: 4, step: .05 },
  { key: "sun", label: "glitter ×", min: 0, max: 4, step: .05 },
  { key: "lowSun", label: "glitter, low sun ×", min: 1, max: 20, step: .5 },
  { key: "reflection", label: "sky reflection ×", min: 0, max: 2, step: .05 },
  { key: "body", label: "water colour ×", min: 0, max: 2, step: .05 },
  { key: "blur", label: "sky blur (levels)", min: -3, max: 3, step: .1 },
  { key: "gust", label: "wind patches", min: 0, max: 1, step: .01 },
  { key: "patchKm", label: "patch size (km)", min: .2, max: 8, step: .05 },
  { key: "facets", label: "facets (log₁₀ /m²)", min: -1, max: 5, step: .05 },
  { key: "twinkleHz", label: "twinkle (Hz)", min: 0, max: 15, step: .1 },
  { key: "swell", label: "swell ×", min: 0, max: 3, step: .05 },
  { key: "swellLength", label: "swell length (m)", min: 100, max: 800, step: 10 },
  { key: "swellBearing", label: "swell toward (°)", min: 0, max: 360, step: 1 },
  { key: "surf", label: "surf ×", min: 0, max: 2, step: .05 },
  { key: "surfReach", label: "surf reach (km)", min: .1, max: 3, step: .05 },
  { key: "surfSpacing", label: "surf spacing (m)", min: 40, max: 800, step: 10 },
  { key: "surfSpeed", label: "surf speed (m/s)", min: 0, max: 60, step: 1 },
  { key: "clearness", label: "water clearness ×", min: .2, max: 3, step: .05 },
  { key: "murk", label: "stirred-up sand", min: 0, max: 1, step: .01 },
  { key: "silt", label: "river silt", min: 0, max: 1, step: .01 },
  { key: "bloom", label: "coral bloom", min: 0, max: 1, step: .01 },
  { key: "cover", label: "cloud cover", min: 0, max: 1, step: .01 },
  { key: "dark", label: "cloud darkness", min: 0, max: 1, step: .01 },
  { key: "base", label: "cloud height over the eye (km)", min: .5, max: 6, step: .1 },
  { key: "rain", label: "rain", min: 0, max: 1, step: .01 },
  { key: "caps", label: "whitecaps ×", min: 0, max: 20, step: .1 },
  { key: "capSize", label: "whitecap size (m)", min: 3, max: 80, step: 1 },
]
// The user's settings from the lab (2026-12-12), for an ordinary breezy day. The page lays the calendar's weather over
// them (sim/sea-climate.js seaWeatherAt: wind, swell and surf by date).
export const OCEAN_DEFAULTS = Object.freeze({
  on: true, wind: 6.1, windBearing: 120, spread: 53, longest: 196, shortest: 5, resolved: .33, roughness: 2.02, filter: 4,
  sun: .35, lowSun: 12, reflection: 1.4, body: 1.35, blur: -1.3, gust: .6, patchKm: 5.3, facets: 1.5, twinkleHz: 1.7,
  swell: .5, swellLength: 290, swellBearing: 120, surf: 1, surfReach: .8, surfSpacing: 220, surfSpeed: 12, caps: 3, capSize: 18,
  clearness: 1, murk: 0, silt: .3, bloom: 0,
  cover: 0, dark: 0, base: 3, rain: 0,
})
// How fast the patches drift downwind, as shares of the wind (gusts and cat's paws run at about its speed): two layers
// at different speeds, so they change shape as they go rather than slide as one.
const PATCH_DRIFT = [.75, 1]

// A clean sea's slope variances along and across the wind (Cox & Munk 1954), for a wind of `wind` m/s.
export function coxMunk(wind) {
  // (Their measured floor across the wind, .003, is eased out below 3 m/s: a still sea goes to glass.)
  return { up: .00316 * wind, cross: .003 * Math.min(1, wind / 3) + .00192 * wind }
}

// The glitter's strength for the sun's height (the sine of its altitude) under the weather's clouds: lowSun times the
// setting with the sun on the horizon, easing to the setting itself by about 20° up (the user, 2026-12-12: the sea was
// too dark at sunset). Cloud takes it away, except that a low sun shines in under separate clouds.
export function glitterStrength({ sun, lowSun, cover, dark }, sunHeight) {
  const ease = (a, b) => { const t = Math.min(1, Math.max(0, (sunHeight - a) / (b - a))); return t * t * (3 - 2 * t) }
  const under = .2 + .8 * ease(.03, .22)
  return sun * (lowSun + (1 - lowSun) * ease(.04, .34)) * (1 - .95 * cover ** 2 * (under + (1 - under) * dark))
}

// What moves by wind and surf speed, carried forward on the wall clock: a product of speed and time would leap whenever
// the weather changed the speed. step(seconds, params) gives { drift: the two patch layers' (km), surfPhase (lines),
// clouds: the cloud layer's drift (km east, north) }.
// The clouds (gl/clouds.js) run faster than the wind at the sea, and quicker than life, so they are seen to move.
const CLOUD_SPEED = 5, CLOUD_LEAST_MS = 6
export function createSeaMotion() {
  const clouds = [0, 0]
  let last = null, run = 0, surfPhase = 0
  return (seconds, params) => {
    const dt = last === null ? 0 : Math.min(.25, Math.max(0, seconds - last))
    last = seconds
    run += params.wind * dt / 1000
    const bearing = params.windBearing * Math.PI / 180, aloft = Math.max(CLOUD_LEAST_MS, params.wind) * CLOUD_SPEED * dt / 1000
    clouds[0] += Math.sin(bearing) * aloft
    clouds[1] += Math.cos(bearing) * aloft
    surfPhase = wrap(surfPhase + dt * params.surfSpeed / params.surfSpacing, 1024)
    return { drift: PATCH_DRIFT.map(share => share * run), surfPhase, clouds: [...clouds] }
  }
}

// The swell's waves: nearly parallel and nearly alike, so they run in groups, as swell does.
const SWELL_SLOPE = .012
export function swellWaves({ swell, swellLength, swellBearing }) {
  return Array.from({ length: SWELL_WAVES }, (_, i) => {
    const length = swellLength * [1, .87, 1.16, .74][i], perMetre = tau / length
    const bearing = (swellBearing + [0, 7, -5, 12][i]) * Math.PI / 180
    return {
      length, k: [Math.sin(bearing) * perMetre * 1000, Math.cos(bearing) * perMetre * 1000],
      slope: SWELL_SLOPE * swell, omega: Math.sqrt(GRAVITY * perMetre), phase0: jitter(i, 4) * tau,
    }
  })
}

// A fixed pseudo-random number in [0, 1) per wave and purpose (the same sea every visit).
const jitter = (i, salt) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453
  return x - Math.floor(x)
}

// The drawn waves: wavelengths spread over the logarithm from the longest to the shortest, each jittered within its
// step (the ends exact), each pointing within the spread of the wind (most near it), each carrying an equal share of the
// drawn slope variance (an even slope spectrum per octave, as in a wind sea). Jittered so their sum never settles into
// a lattice (eight even ones drew diagonal stripes, 2026-12-12). k is the wavenumber (rad/km, east and north), slope the
// wave's steepness (amplitude × wavenumber), omega its angular speed (rad/s, deep water: ω² = g k), phase0 its start.
export function oceanWaves(params = OCEAN_DEFAULTS) {
  const { up, cross } = coxMunk(params.wind)
  const drawn = (up + cross) * params.roughness * params.resolved
  const slope = Math.sqrt(2 * drawn / OCEAN_WAVES)
  const longest = Math.max(params.longest, params.shortest)
  return Array.from({ length: OCEAN_WAVES }, (_, i) => {
    const step = i === 0 || i === OCEAN_WAVES - 1 ? i : i + (jitter(i, 1) - .5) * .9
    const length = longest * (params.shortest / longest) ** (step / (OCEAN_WAVES - 1))
    const side = jitter(i, 2) * 2 - 1
    const bearing = (params.windBearing + params.spread * Math.sign(side) * Math.abs(side) ** 1.5) * Math.PI / 180
    const perMetre = tau / length
    return {
      length,
      k: [Math.sin(bearing) * perMetre * 1000, Math.cos(bearing) * perMetre * 1000],
      slope,
      omega: Math.sqrt(GRAVITY * perMetre),
      phase0: jitter(i, 3) * tau,
    }
  })
}

// The texels of uOcean (RGBA, OCEAN_TEXELS wide):
//   0: on (0/1), the sea's height relative to the eye (km, negative), the curve's k (km⁻¹: the surface drops k d² at d),
//      the way the swell runs (rad)
//   1: the wind's direction (east, north), the roughness not drawn as waves, along and across the wind
//   2: glitter, reflection, body, blur
//   3: filter, the number of waves, the two patch layers' drift downwind (km)
//   4: gust, patch size (km), facets (log₁₀ per m²), twinkle (Hz)
//   5: surf, its reach (km), spacing (km), the lines' phase now (lines)
//   6: whitecaps' share of the sea, one's area (m²), its clock (lives), a slow clock for the surf's unevenness
//   OCEAN_SEABED_TEXEL: coral bloom, stirred sand, clearness, 1 once the seabed is baked; then the river's mouth (km), its silt
//   7…: each wave, the wind's then the swell's: wavenumber (east, north, rad/km), steepness, phase now (rad)
// Phases come from the wall clock here, in double precision, so the shader never multiplies a large time.
export function packOcean(params, { seaZ, curvatureK, seconds, motion = { drift: [0, 0], surfPhase: 0 }, mouth = [0, 0], seabed = false }) {
  const data = new Float32Array(OCEAN_TEXELS * 4)
  if (!params?.on) return data
  const { up, cross } = coxMunk(params.wind)
  const rest = params.roughness * (1 - params.resolved)
  const bearing = params.windBearing * Math.PI / 180
  data.set([1, seaZ, curvatureK, params.swellBearing * Math.PI / 180], 0)
  data.set([Math.sin(bearing), Math.cos(bearing), up * rest, cross * rest], 4)
  data.set([params.sun, params.reflection, params.body, params.blur], 8)
  data.set([params.filter, OCEAN_WAVES + SWELL_WAVES, ...motion.drift], 12)
  data.set([params.gust, params.patchKm, params.facets, params.twinkleHz], 16)
  data.set([params.surf, params.surfReach, params.surfSpacing / 1000, motion.surfPhase], 20)
  data.set([whitecapShare(params.wind) * params.caps, Math.PI / 4 * params.capSize ** 2, wrap(seconds / CAP_LIFE_S, 4096), seconds / 40], 24)
  ;[...oceanWaves(params), ...swellWaves(params)].forEach((wave, i) => {
    data.set([wave.k[0], wave.k[1], wave.slope, wrap(wave.phase0 - wave.omega * seconds, tau)], (OCEAN_WAVE_TEXEL + i) * 4)
  })
  data.set([params.bloom, params.murk, params.clearness, seabed ? 1 : 0, mouth[0], mouth[1], params.silt, 0], OCEAN_SEABED_TEXEL * 4)
  return data
}

// The coast for uOcean's second row: by bearing (texel i at i / SHORE_TEXELS of a turn), the waterline's distance (km)
// and its rate of change with bearing (km/rad), from which the shader takes distances square to the coast.
export function oceanShore(island) {
  const data = new Float32Array(SHORE_TEXELS * 4), step = tau / SHORE_TEXELS
  for (let i = 0; i < SHORE_TEXELS; i++) {
    const at = j => islandShore(island, j * step)
    data.set([at(i), (at(i + .5) - at(i - .5)) / step], i * 4)
  }
  return data
}

// The sky map's mapping (mirrored by envUV / envDir in OCEAN_GLSL).
export function envUV([x, y, z]) {
  const u = Math.atan2(x, y) / tau
  return [u - Math.floor(u), Math.sqrt(Math.min(1, Math.max(0, z)))]
}
export function envDir([u, v]) {
  const azimuth = u * tau, z = v * v, flat = Math.sqrt(Math.max(0, 1 - z * z))
  return [Math.sin(azimuth) * flat, Math.cos(azimuth) * flat, z]
}

// The horizontal distance (km) at which a ray (unit, eye frame) meets the sea, seaZ km below the eye on a surface
// that drops k d² at distance d; null if it misses (past the horizon) or looks up. Mirrors seaDistance in OCEAN_GLSL.
export function seaDistance([x, y, z], seaZ, k) {
  const across = Math.hypot(x, y)
  if (across < 1e-9 || seaZ >= 0) return null
  const s = z / across
  const disc = s * s + 4 * k * seaZ
  if (disc < 0 || s >= 0) return null
  return -2 * seaZ / (-s + Math.sqrt(disc))
}

// The direction a texel of the sky map shows (with TAU defined): also for the clouds drawn over it (gl/clouds.js).
export const OCEAN_GLSL_ENV = `vec3 envDir(vec2 uv) {
  float azimuth = uv.x * TAU, z = uv.y * uv.y, flat_ = sqrt(max(0., 1. - z * z));
  return vec3(sin(azimuth) * flat_, cos(azimuth) * flat_, z);
}`

export const OCEAN_GLSL = `
const float ENV_TEXEL = ${ENV_TEXEL.toFixed(7)};
// The sea's settings and waves (gl/ocean.js packOcean) and the sky map (the Drakon pass's sky mode).
uniform sampler2D uOcean, uEnv;
vec4 oceanAt(int i) { return texelFetch(uOcean, ivec2(i, 0), 0); }
bool oceanOn() { return oceanAt(0).x > .5; }

vec2 envUV(vec3 d) { return vec2(fract(atan(d.x, d.y) / TAU), sqrt(clamp(d.z, 0., 1.))); }
${OCEAN_GLSL_ENV}

// The coast at p (km): x how far offshore p is, square to the coast (km; negative on land), yz the way out to sea.
vec3 seaCoast(vec2 p) {
  float at = fract(atan(p.x, p.y) / TAU) * ${SHORE_TEXELS}.;
  int i = int(at);
  vec2 shore = mix(texelFetch(uOcean, ivec2(i % ${SHORE_TEXELS}, 1), 0).xy, texelFetch(uOcean, ivec2((i + 1) % ${SHORE_TEXELS}, 1), 0).xy, fract(at));
  float range = max(length(p), 1e-5);
  vec2 radial = p / range, onward = vec2(radial.y, -radial.x);   // onward: the way the bearing grows
  vec2 outward = normalize(radial - onward * shore.y / max(shore.x, 1e-3));
  return vec3((range - shore.x) * dot(outward, radial), outward);
}

// The exact coast: near the waterline, whether a pixel is sea or sand follows from where its ray meets sea level, not
// from the vista's texels (which drew the coast in steps). Returns the distance out (km) and what is there: 1 sea,
// 0 beach, −1 to leave the vista's answer. vistaDepth and water are the vista's.
const float ISLE_BEACH_KM = .4;
vec2 seaShore(vec3 r, float vistaDepth, bool water) {
  vec4 o = oceanAt(0);
  float across = length(r.xy), s = r.z / max(across, 1e-6);
  float disc = s * s + 4. * o.z * o.y;
  if (s >= 0. || disc < 0.) return vec2(vistaDepth, -1.);
  float d = -2. * o.y / (-s + sqrt(disc));
  vec2 ahead = r.xy / across;
  float off = seaCoast(ahead * d).x;
  if (off >= 0.) {
    // Past the waterline: sea, unless land standing further in hides it.
    if (water || seaCoast(ahead * vistaDepth).x > -ISLE_BEACH_KM) return vec2(d, 1.);
  } else if (water) return vec2(d, 0.);
  return vec2(vistaDepth, -1.);
}
const vec3 ISLE_SAND = vec3(${ISLE_SAND.map(v => (v / 255).toFixed(4)).join(", ")});
// What lies under the water at p (km), met by the ray r: the seabed (gl/seabed.js) seen down through it and the water's
// own blue (unlit). Each colour is lost with depth at its own rate (red first), over the way down and the slanting way
// back up to the eye; so sand is pale at the beach, turquoise in the lagoon, then blue. Stirred-up water (a rough sea
// near the beach, the river's silt) hides it. Also leaves the depth (m) in seabedDepth, for the surf on the reef.
uniform sampler2D uSeabed;
float seabedDepth = 1e3;
vec3 seaBody(vec3 r, float d) {
  vec4 o = oceanAt(${OCEAN_SEABED_TEXEL});   // bloom, murk, clearness, 1 once the map is baked
  vec4 m = oceanAt(${OCEAN_SEABED_TEXEL} + 1);   // the river's mouth (km), its silt
  float across = max(length(r.xy), 1e-5);
  vec2 ahead = r.xy / across, p = ahead * d;
  const vec3 DEEP = vec3(${ISLE_SEA_DEEP.map(v => (v / 255).toFixed(4)).join(", ")});
  vec3 coast = seaCoast(p);
  if (o.w < .5 || coast.x > ${SEABED_REACH_KM.toFixed(2)}) return mix(DEEP, vec3(${ISLE_SEA_SHALLOW.map(v => (v / 255).toFixed(4)).join(", ")}), (1. - o.w) * (1. - smoothstep(0., ${ISLE_SHALLOWS_KM.toFixed(2)}, coast.x)));
  // The map's place, and how it changes across a pixel and along it.
  float at = atan(p.x, p.y) / TAU, slant = max(-r.z, .02);
  vec2 shore = texelFetch(uOcean, ivec2(int(fract(at) * ${SHORE_TEXELS}.), 1), 0).xy;
  float lean = shore.y / shore.x;   // how fast the waterline's distance changes along the coast
  float pixelAcross = d / across * uPixel, pixelAlong = pixelAcross / slant;
  vec4 bed = textureGrad(uSeabed, vec2(at, coast.x / max(dot(coast.yz, ahead), .2) / ${SEABED_REACH_KM.toFixed(2)}),
    vec2(pixelAcross / (TAU * d), pixelAcross * lean / ${SEABED_REACH_KM.toFixed(2)}), vec2(0., pixelAlong / ${SEABED_REACH_KM.toFixed(2)}));
  seabedDepth = bed.r * bed.r * ${SEABED_DEEP_M.toFixed(1)};

  vec3 sand = vec3(.93, .88, .74);
  vec3 coral = mix(vec3(.27, .22, .14), vec3(.43, .35, .2), bed.a);
  // In bloom: rose, violet and gold, by the coral's kind.
  vec3 bloomed = bed.a < .5 ? mix(vec3(1., .34, .5), vec3(.7, .34, 1.), smoothstep(.25, .5, bed.a))
                            : mix(vec3(.7, .34, 1.), vec3(1., .72, .2), smoothstep(.5, .7, bed.a));
  coral = mix(coral, bloomed, o.x * .85);
  vec3 ground = mix(mix(sand, vec3(.13, .24, .1), bed.b * .8), coral, bed.g);

  // Down by the sun's way (nearly straight, once refracted), up by the view's.
  float path = 1.1 + 1. / sqrt(1. - across * across / 1.777);
  // (The bloom's colours carry up through the water better than they should, or rose and gold arrive as blue and green.)
  vec3 through = exp(-vec3(.3, .056, .04) * seabedDepth * path / max(o.z, .05) * mix(1., .22, o.x * bed.g));
  vec3 colour = ground * (.8 + .35 * o.x * bed.g) * through + DEEP * (1. - exp(-.11 * seabedDepth * path / max(o.z, .05)));
  float silt = m.z * exp(-dot(p - m.xy, p - m.xy) / 6.) * (.5 + noise(p / .6 + 4.));
  float stirred = o.y * (1. - smoothstep(.2, 2.6, coast.x)) * (.5 + .8 * noise(p / .8 - 2.));
  return mix(colour, vec3(.3, .42, .37), clamp(1. - (1. - min(silt, .75)) * (1. - min(stirred, .7)), 0., .85));
}

// Where the ray meets the sea (horizontal km), exactly, on the curved surface; the vista's own depth where that
// disagrees with it (inland water, or the ray passing the horizon), since the vista knows what is water.
float seaDistance(vec3 r, float vistaDepth) {
  vec4 o = oceanAt(0);
  float across = length(r.xy);
  if (across < 1e-6 || r.z >= 0.) return vistaDepth;
  float s = r.z / across;
  float disc = s * s + 4. * o.z * o.y;
  if (disc < 0.) return vistaDepth;
  float d = -2. * o.y / (-s + sqrt(disc));
  return abs(d - vistaDepth) < .25 * vistaDepth + .2 ? d : vistaDepth;
}

// The wind patches at p (km, east and north): a factor on the roughness, 1 on average, below 1 in calm slicks and above
// in gusts. Three octaves, streaked along the wind and drifting down it (two layers at different speeds); each fades to
// its mean once it is finer than a few of the pixel's footprints (pixel, km).
float seaGust(vec2 p, float pixel) {
  vec4 o3 = oceanAt(3), o4 = oceanAt(4);
  if (o4.x <= 0.) return 1.;
  vec2 wind = oceanAt(1).xy;
  vec2 q = vec2(dot(p, wind), dot(p, vec2(-wind.y, wind.x)));
  float n = 0.;
  float scale = o4.y;
  for (int i = 0; i < 3 * uOne; i++) {
    float f = float(i);
    vec2 at = q / (scale * vec2(2.5, 1.));
    float layered = .6 * noise(at - vec2(o3.z / (scale * 2.5), 0.) + f * 17.3)
                  + .4 * noise(at * 1.3 - vec2(o3.w * 1.3 / (scale * 2.5), 0.) + f * 5.1 + 40.);
    float shown = 1. - smoothstep(scale * .25, scale * .5, pixel);
    n += mix(.5, layered, shown) * (i == 0 ? .5 : i == 1 ? .3 : .2);
    scale *= .38;
  }
  return exp2(o4.x * 2.6 * (2. * smoothstep(.3, .7, n) - 1.));
}

// Sunlight through the air at the sun's height (sine sunZ): dimmer and redder as the air mass grows (Kasten & Young),
// 1 with the sun overhead; nothing once it has set.
vec3 seaSunlight(float sunZ) {
  float elevation = degrees(asin(clamp(sunZ, -1., 1.)));
  float mass = 1. / (max(sunZ, 0.) + .50572 * pow(max(elevation + 6.07995, .1), -1.6364));
  return exp(-vec3(.08, .14, .30) * max(mass - 1., 0.)) * smoothstep(-.01, .01, sunZ);
}

// A soft shoulder on the brightest channel, keeping the colour's hue: bright glitter stays gold instead of clipping
// to flat white.
vec3 seaShoulder(vec3 c) {
  float peak = max(max(c.r, c.g), c.b);
  if (peak <= .6) return c;
  return c * (.6 + .4 * (1. - exp(-(peak - .6) / .4))) / peak;
}

// Twinkle: integer hashing (pcg4d, Jarzynski & Olano 2020) and Poisson draws.
uint seaHash(uvec4 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z;
  v ^= v >> 16u;
  v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z;
  return v.x ^ v.y ^ v.z ^ v.w;
}
float seaRandom(uvec4 v) { return float(seaHash(v) >> 8u) / 16777216.; }
float seaPoisson(float mean, uvec4 key) {
  if (mean > 16.) {
    // Many: near enough normal.
    float u = max(seaRandom(key), 1e-7), w = seaRandom(key + uvec4(0u, 0u, 0u, 99991u));
    return max(0., mean + sqrt(mean) * sqrt(-2. * log(u)) * cos(TAU * w));
  }
  float u = seaRandom(key), term = exp(-mean), sum = term, k = 0.;
  for (int i = 0; i < 40 * uOne; i++) {
    if (u <= sum) break;
    k += 1.;
    term *= mean / k;
    sum += term;
  }
  return k;
}
// The cell of sea p lies in: by bearing and distance, each a power of two (so cells hold still as the view turns),
// about a pixel (p km, d km out, the ray's horizontal share across, the footprint along it pixelAlong km). Its key, and
// its area (m²).
uvec3 seaCell(vec2 p, float d, float across, float pixelAlong, out float area) {
  float levelA = ceil(log2(uPixel / across)), levelR = ceil(log2(pixelAlong));
  float sizeA = exp2(levelA), sizeR = exp2(levelR);
  vec2 cell = floor(vec2((atan(p.x, p.y) + PI) / sizeA, d / sizeR));
  area = d * sizeA * sizeR * 1e6;
  return uvec3(uvec2(cell), uint(levelA + 64.) * 256u + uint(levelR + 64.));
}
// The twinkle factor in a cell, where the slope density toward the sun is density at the half vector's cosine zH:
// count / expectation.
float seaTwinkle(uvec3 cell, float area, float density, float zH) {
  vec4 o4 = oceanAt(4);
  // Facets catching the sun: those whose normals lie within a quarter of the sun's disc (half its radius, 0.133°)
  // round the half vector, a patch of slope space π(α/2)² / zH³.
  float expected = pow(10., o4.z) * area * density * 1.698e-5 / (zH * zH * zH);
  float t = uChurnSeconds * o4.w + seaRandom(uvec4(cell, 7919u));
  uint slot = uint(floor(t));
  float now = seaPoisson(expected, uvec4(cell, slot));
  float next = seaPoisson(expected, uvec4(cell, slot + 1u));
  float count = mix(now, next, smoothstep(.35, .65, fract(t)));
  return min(count / max(expected, 1e-6), 80.);
}

// Whitecaps: the foam's share of a cell. Their number is a Poisson draw about the wind's whitecap share (more in the
// gusts), each flashing up and fading over its life; a cell much larger than one shows the thin average.
float seaCaps(uvec3 cell, float area, float gust) {
  vec4 o6 = oceanAt(6);
  if (o6.x <= 0.) return 0.;
  float t = o6.z + seaRandom(uvec4(cell, 104729u)), life = fract(t);
  float count = seaPoisson(min(o6.x * gust * gust, .5) * area / o6.y, uvec4(cell, uint(floor(t)) + 500009u));
  return min(count * o6.y / area, 1.) * smoothstep(0., .12, life) * (1. - life) * (1. - life);
}

// Surf: the foam's share at p, offshore coast.x (km) from a coast facing coast.yz; square the pixel's footprint square
// to the coast (km). Lines of breakers roll in, each sharp in front and trailing foam behind, broken along their
// length, beginning further out on the windward coast and unevenly from beach to beach; and a wash at the waterline.
// The lines are averaged exactly over the footprint (the integral of their profile), so they never alias.
float surfIntegral(float x) {
  const float FADE = 3.5;
  return (floor(x) * (1. - exp(-FADE)) + 1. - exp(-FADE * fract(x))) / FADE;
}
float seaSurf(vec2 p, vec3 coast, float square) {
  vec4 o5 = oceanAt(5);
  float off = coast.x;
  if (o5.x <= 0. || off > o5.y * 1.6) return 0.;
  float facing = .45 + .55 * smoothstep(-.7, .7, dot(coast.yz, -vec2(sin(oceanAt(0).w), cos(oceanAt(0).w))));
  float uneven = noise(p / 1.1 + 3.7);
  float reach = o5.y * facing * (.5 + uneven);
  float slow = oceanAt(6).w;
  float lines = off / o5.z + o5.w + (noise(p / .45 + slow * .2) - .5) * 1.4;
  float width = max(square / o5.z, 1e-3);
  float foam = (surfIntegral(lines + .5 * width) - surfIntegral(lines - .5 * width)) / width;
  // Each line is broken into stretches of its own, where the lines can be told apart.
  float stretch = smoothstep(.3, .6, noise(p / .5 + floor(lines) * 17.3));
  foam *= mix(.5, stretch, 1. - smoothstep(.5, 1.2, width)) * 2.2 * (1. - smoothstep(.3 * reach, reach, off));
  float wash = (1. - smoothstep(0., .05 + .06 * uneven + .5 * square, off)) * (.6 + .4 * facing);
  return clamp(max(foam, wash) * o5.x, 0., 1.);
}

float oceanErfc(float x) { return 2. * exp(-x * x) / (2.319 * x + sqrt(4. + 1.52 * x * x)); }
// Smith's shadowing for a Gaussian slope distribution of variance sigmaSq, seen at cosTheta from the mean normal.
float oceanLambda(float cosTheta, float sigmaSq) {
  float v = cosTheta / sqrt(max((1. - cosTheta * cosTheta) * 2. * sigmaSq, 1e-8));
  return max(0., (exp(-v * v) - v * 1.7724539 * oceanErfc(v)) / (2. * v * 1.7724539));
}
// The slope variance seen along a direction (unit tangent components c along the wind, s across).
float oceanSigmaAlong(vec3 d, vec3 tx, vec3 ty, vec2 sigma) {
  float c = dot(d, tx), s = dot(d, ty), sum = max(c * c + s * s, 1e-8);
  return (sigma.x * c * c + sigma.y * s * s) / sum;
}

// The sea's light along ray r meeting it d km out: the water's own colour (body, already lit) through the surface,
// the sky reflected, the sun's glitter, and foam over them in the light falling on it (light). Before haze.
vec3 seaShade(vec3 r, float d, vec3 body, float light) {
  vec4 o0 = oceanAt(0), o1 = oceanAt(1), o2 = oceanAt(2), o3 = oceanAt(3);
  float k = o0.z;
  float across = max(length(r.xy), 1e-5);
  vec2 ahead = r.xy / across, side = vec2(-ahead.y, ahead.x);
  vec2 p = ahead * d;
  // The surface tilts away with the world's curve.
  vec3 up = normalize(vec3(p * 2. * k, 1.));
  float grazing = max(dot(-r, up), .01);
  // The pixel's footprint on the water: across the view, and stretched along it by the grazing angle.
  float pixelAcross = d / across * uPixel, pixelAlong = pixelAcross / grazing;
  vec2 wind = o1.xy, crossWind = vec2(-wind.y, wind.x);
  // The wind patches scale the roughness, and the drawn waves' steepness to match.
  float gust = seaGust(p, pixelAlong);
  vec2 sigma = o1.zw * gust;
  float steep = sqrt(gust);
  vec2 slope = vec2(0.), swellSlope = vec2(0.);
  int count = int(o3.y + .5);
  for (int i = 0; i < count * uOne; i++) {
    vec4 w = oceanAt(${OCEAN_WAVE_TEXEL} + i);
    float kk = max(length(w.xy), 1e-4);
    vec2 dir = w.xy / kk;
    float footprint = length(vec2(dot(dir, ahead) * pixelAlong, dot(dir, side) * pixelAcross));
    // Kept while its wavelength spans more than sixteen footprints, gone at eight (finer, a few waves read as
    // stripes); its slope then becomes roughness.
    // The swell, a few clean lines, is kept down to four footprints, whatever the filter and the gusts.
    bool swell = i >= ${OCEAN_WAVES};
    float keep = swell ? 1. - smoothstep(.1, .25, footprint * kk / TAU)
                       : 1. - smoothstep(1. / 16., 1. / 8., footprint * o3.x * kk / TAU);
    if (swell) {
      if (keep > 0.) swellSlope += keep * w.z * cos(dot(w.xy, p) + w.w) * dir;
      w.z /= steep;
    } else if (keep > 0.) slope += keep * steep * w.z * cos(dot(w.xy, p) + w.w) * dir;
    float lost = (1. - keep) * gust * w.z * w.z * .5;
    float along = dot(dir, wind), athwart = dot(dir, crossWind);
    sigma += lost * vec2(along * along, athwart * athwart);
  }
  slope += swellSlope;
  sigma = max(sigma, vec2(2e-5));
  vec3 n = normalize(vec3(p * 2. * k - slope, 1.));
  vec3 tx = normalize(vec3(wind, 0.) - n * dot(vec3(wind, 0.), n));
  vec3 ty = cross(n, tx);
  vec3 v = -r, l = uSun;
  float zV = max(dot(v, n), .01), zL = max(dot(l, n), .01);
  float sigmaV = oceanSigmaAlong(v, tx, ty, sigma), sigmaL = oceanSigmaAlong(l, tx, ty, sigma);

  // The sun's glitter.
  vec3 h = normalize(l + v);
  float zH = max(dot(h, n), 1e-3);
  float zetaX = dot(h, tx) / zH, zetaY = dot(h, ty) / zH;
  float density = exp(-.5 * (zetaX * zetaX / sigma.x + zetaY * zetaY / sigma.y)) / (TAU * sqrt(sigma.x * sigma.y));
  float fresnelH = .02 + .98 * pow(1. - clamp(dot(v, h), 0., 1.), 5.);
  float zH2 = zH * zH;
  float glint = fresnelH * density / ((1. + oceanLambda(zL, sigmaL) + oceanLambda(zV, sigmaV)) * zV * zH2 * zH2 * 4.);
  float sunShown = smoothstep(-.01, .02, dot(l, up)) * (1. - uCoverage);
  // A low sun's path takes the rose of the sky round it and stays lit until it sets (by the air's dimming alone it went
  // a clashing orange, then out, with the sun still up).
  vec3 sunOnSea = seaSunlight(uSun.z);
  float low = 1. - smoothstep(.05, .28, uSun.z);
  sunOnSea = mix(sunOnSea, vec3(1., .6, .52) * max(sunOnSea.r, .3), low * .8);
  vec3 glitter = min(glint, 60.) * o2.x * sunOnSea * sunShown;
  float area;
  uvec3 cell = seaCell(p, d, across, pixelAlong, area);
  if (glitter.r > 1e-4) glitter *= seaTwinkle(cell, area, density, zH);
  // Its brightness eased off toward pale, so the path keeps its shape instead of filling in flat.
  glitter *= mix(1., 1. / (1. + 1.1 * glitter.r), low);
  glitter = mix(glitter, vec3(1., .84, .78) * glitter.r, low * smoothstep(.3, .9, glitter.r) * .7);

  // The sky reflected, blurred by the roughness: the reflected rays spread twice the slopes'.
  vec3 reflected = reflect(r, n);
  reflected = normalize(vec3(reflected.xy, max(reflected.z, 1e-4)));
  float spread = 2. * sqrt(.5 * (sigma.x + sigma.y));
  float level = max(0., log2(max(spread / ENV_TEXEL, 1.)) + o2.w);
  vec3 sky = textureLod(uEnv, envUV(reflected), level).rgb;
  // Fresnel averaged over the slopes (Bruneton's fit): a rough sea reflects less at grazing than a mirror would.
  float rough = sqrt(sigmaV);
  float fresnel = .02 + .98 * pow(1. - zV, 5. * exp(-2.69 * rough)) / (1. + 22.7 * pow(rough, 1.5));

  vec3 water = body * o2.z * (1. - fresnel) + sky * o2.y * fresnel + glitter;

  // Foam: white, warmed a little by a low sun.
  vec3 coast = seaCoast(p);
  float square = length(vec2(dot(coast.yz, ahead) * pixelAlong, dot(coast.yz, side) * pixelAcross));
  float foam = max(seaSurf(p, coast, square), seaCaps(cell, area, gust));
  // The swell breaking on the barrier reef, where it nearly dries: ragged, coming and going, strongest facing the swell.
  {
    vec4 o5 = oceanAt(5);
    vec2 from = -vec2(sin(o0.w), cos(o0.w));
    float shoal = smoothstep(3.2, 1.6, seabedDepth) * smoothstep(.5, 1., coast.x);
    float set = noise(p / .35 + oceanAt(6).w * vec2(1.3, -.9));
    foam = max(foam, clamp(shoal * o5.x * (.25 + .75 * smoothstep(-.4, .7, dot(coast.yz, from))) * smoothstep(.35, .75, set) * .9, 0., 1.));
  }
  vec3 sunlight = seaSunlight(uSun.z);
  float bright = max(sunlight.r, 1e-4);
  // (Only a low one: warmed with the sun 25° up, it looked like sand beside the turquoise.)
  vec3 foamLight = light * mix(vec3(1.), sunlight / bright, .35 * smoothstep(0., .1, bright) * (1. - smoothstep(.05, .3, uSun.z)));
  return seaShoulder(mix(water, vec3(.92, .95, .97) * foamLight, foam));
}
`
