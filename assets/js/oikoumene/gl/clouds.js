// The clouds over Synydron (2026-12-12; docs/design-plans/2026-12-12-ocean.md): one layer, always above the gallery
// (the user: Theoria is the only site above the cloudtops), from scattered patches to a storm's ceiling, its rain and
// the lightning inside it. Its weather comes by date from sim/sea-climate.js (cover, dark, base, rain).
//
// Its own full-screen pass, so the scene shader (slow to compile on Windows) knows nothing of it. Premultiplied alpha,
// which can both cover and darken, in three uses of one program:
//   sky     over the sky, the giant and the aurora, before anything near (draw, part "sky")
//   ground  over land, sea and the city: the layer's shadow (darkening by alpha alone), murk and rain (part "ground")
//   env     over the sky map the sea reflects (drawEnv; gl/ocean.js)
// It reads its textures from units 14 and 15, which the scene leaves free, so it can draw in the middle of the scene's.
import { PROJECTION_GLSL } from "./projection.js"
import { program, fullscreenTriangle } from "./context.js"
import { VISTA_TEXEL_GLSL } from "./surface.js"
import { OCEAN_GLSL_ENV, ENV_WIDTH, ENV_HEIGHT } from "./ocean.js"
import { clamp, hash, wrap, smooth } from "../sim/maths.js"
import { VISTA_ROW_BEND } from "../sim/terrain.js"
import { STORM_VOLUME, STORM_VOLUME_GLSL, createStormNoise } from "./storm-volume.js"
import { STORM_CEILING_LAG_KM } from "../sim/alsos-sky.js"

export const CLOUD_NOISE_SIZE = 256
// The layer's shapes: three reads of the noise, each a tile this wide (km) with this share. No whole ratios between them,
// so the tiling never shows.
const TILES = [61, 23, 7.3], SHARES = [.55, .3, .15]
// The noise's channels each have mean .5 and this deviation; the mixed shapes' follows.
const NOISE_DEVIATION = .18
const SHAPE_DEVIATION = NOISE_DEVIATION * Math.hypot(...SHARES)

// Where to cut the shapes so that about `cover` (0–1) of the sky is cloud (the logistic's quantile, near a normal's).
export function cloudThreshold(cover) {
  const c = clamp(cover, .002, .998)
  return .5 - Math.log(c / (1 - c)) * .5513 * SHAPE_DEVIATION
}

// Tiling noise, three channels (broad, billowed, fine), with its mip levels: [{ size, data (RGBA floats) }, …].
export function cloudNoise(size = CLOUD_NOISE_SIZE) {
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10)
  const gradient = (x, y, period, salt) => {
    const angle = hash(wrap(x, period) + salt * 17.3, wrap(y, period) - salt * 5.9) * Math.PI * 2
    return [Math.cos(angle), Math.sin(angle)]
  }
  const layers = [[4, 5, false], [5, 5, true], [6, 5, false]].map(([first, octaves, billow], channel) => {
    const out = new Float32Array(size * size)
    for (let octave = 0, period = first, gain = 1; octave < octaves; octave++, period *= 2, gain *= .52) {
      const corners = Array.from({ length: period * period }, (_, i) => gradient(i % period, Math.floor(i / period), period, channel * 10 + octave))
      for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
        const x = i / size * period, y = j / size * period, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0
        const at = (a, b) => { const g = corners[(y0 + b) % period * period + (x0 + a) % period]; return g[0] * (fx - a) + g[1] * (fy - b) }
        const u = fade(fx), v = fade(fy)
        const value = (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v
        out[j * size + i] += gain * (billow ? -Math.abs(value) * 2 : value)
      }
    }
    const mean = out.reduce((sum, value) => sum + value, 0) / out.length
    const deviation = Math.sqrt(out.reduce((sum, value) => sum + (value - mean) ** 2, 0) / out.length)
    return out.map(value => .5 + (value - mean) / deviation * NOISE_DEVIATION)
  })
  let level = { size, data: Float32Array.from({ length: size * size * 4 }, (_, i) => i % 4 === 3 ? 1 : layers[i % 4][i >> 2]) }
  const levels = [level]
  while (level.size > 1) {
    const from = level, half = from.size / 2
    level = { size: half, data: Float32Array.from({ length: half * half * 4 }, (_, i) => {
      const c = i % 4, x = (i >> 2) % half * 2, y = Math.floor((i >> 2) / half) * 2
      const at = (a, b) => from.data[((y + b) * from.size + x + a) * 4 + c]
      return (at(0, 0) + at(1, 0) + at(0, 1) + at(1, 1)) / 4
    }) }
    levels.push(level)
  }
  return levels
}

// Lightning inside the layer, by the wall clock: at most one flash in each FLASH_SLOT_S, two or three soft strokes in one
// place, as { x, y (km), strength (0–1), bolt (0–1), seed }. `rate` 0–1 is how often a slot holds one. Most throw a bolt down
// to the sea: those flashes are the stronger. Never more than three strokes in a second, for eyes that mind flicker.
export const FLASH_SLOT_S = 3.5
export function cloudFlash(seconds, rate) {
  const slot = Math.floor(seconds / FLASH_SLOT_S), key = wrap(slot, 65536)
  if (!(rate > 0) || hash(key, 811) >= rate) return { x: 0, y: 0, strength: 0, bolt: 0, seed: 0 }
  const bearing = hash(key, 127) * Math.PI * 2, bolt = hash(key, 1523) < .65 ? 1 : 0
  const distance = (bolt ? 14 : 8) + 55 * hash(key, 389) ** 1.5
  const since = seconds - (slot + .1 + .3 * hash(key, 541)) * FLASH_SLOT_S
  let strength = 0
  for (const [at, size] of [[0, .55], [.38 + .1 * hash(key, 673), 1], [.85 + .2 * hash(key, 977), hash(key, 61) < .5 ? .6 : 0]]) {
    const t = since - at
    if (t > 0) strength = Math.max(strength, size * Math.min(1, t / .04) * Math.exp(-Math.max(0, t - .04) / .22))
  }
  return { x: Math.sin(bearing) * distance, y: Math.cos(bearing) * distance, strength: strength * (.55 + .25 * bolt + .2 * hash(key, 233)), bolt, seed: hash(key, 4099) }
}

// How much of the daylight the layer lets through on the whole (0–1), for what is drawn without the ground pass's shadow
// (the gallery): as that pass does it, at the mean cover.
export const cloudDimming = ({ cover, dark }) => 1 - cover * (SHADE + (SHADE_DARK - SHADE) * dark)
// The daylight lost in the layer's shadow: ordinary cloud, and a storm's.
const SHADE = .4, SHADE_DARK = .62
// The mip level a storm's bending edge is read from (gentle bends only).
const SHIFT_LEVEL = 3
// How far (km) the storm travels while its bends change by one tile of the noise. (At 90 the bends changed faster than
// the storm moved: the edges lurched about a kilometre per kilometre of travel, back and forth at each texel, and the
// storm volume's towers, which grow by their distance behind the edge, spasmed in motion.)
const BEND_TRAVEL = 1800
// The damp air's depth straight up, from the driest air to the dampest (sim/alsos-sky.js humid 0 to 1).
const HUMID_DEPTH = [.012, .075]
// The aureole round the sun: its tight core and its wide glow (gl/clouds.js aureole).
const AUREOLE = [.55, .3]
// The storm's towering wall (stormFace) is off: the face was not acceptable in motion (user decision 2026-12-13). The
// storm volume (gl/storm-volume.js) stands on the layer instead, where the clouds are drawn with `volume`.
const STORM_WALL = false

const f = value => value.toFixed(5)
const vertexSource = `#version 300 es
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0., 1.); }`

const fragmentSource = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform vec2 uResolution;
uniform float uPixel, uVistaRowScale, uDay, uBlush, uCoverage, uK, uSeaZ, uSeconds;
uniform vec3 uForward, uRight, uUp, uSun, uSkyColor, uLowColor, uFlash;
uniform float uRainbow;       // the rainbows' strength (0 for none)
uniform float uShowers;       // passing showers (Synydron's: sim/sea-climate.js showers)
uniform vec2 uBolt;           // 1 with a bolt, its seed
uniform ivec2 uVistaSize;
uniform int uOne, uPart;      // 0 sky, 1 ground, 2 env, 3 lightning's light on the ground, 4 open sky (gl/sun-rays.js mask)
uniform int uFlatSea;         // 1 where the ground below is the sea's flat level (Synydron), 0 over land (the Alsos)
uniform vec4 uCloud;          // threshold, darkness, base (km above the eye), rain
uniform vec3 uDrift;          // km east and north; and the cover (0–1)
// Weather that travels (the Alsos, sim/alsos-sky.js): downwind (east, north) and the slide's reach (km; 0 for none);
// the plain weather that far upwind and downwind (as uCloud); a storm band (middle km downwind, half depth, edge,
// present 0/1) and its own sky.
uniform vec3 uFront;
uniform vec4 uCloudUp, uCloudDown, uStorm, uStormCloud;
uniform vec2 uStormHere;      // stormShift's own value where the observer is (leading, trailing), from the CPU
uniform vec4 uHumid_;
#define uHumid uHumid_.x        // the damp air's depth straight up (0 for none): veils the low sky and the giant there
#define uRays uHumid_.y         // the aureole's strength
#define uVeilCover uHumid_.z    // how much the veil hides what is behind it (1: wholly; less, it lightens it instead)
#define uSunward uHumid_.w      // how much the veil brightens toward the sun (none at Synydron, user 2026-12-13)
uniform sampler2D uVistaDepth, uNoise;
out vec4 fragColor;
const float TAU = 6.283185307179586;
${VISTA_TEXEL_GLSL}
${PROJECTION_GLSL}
${OCEAN_GLSL_ENV}

vec3 noiseAt(vec2 p, float tile, float footprint) {
  return textureLod(uNoise, p / tile, max(0., log2(footprint / tile * ${f(CLOUD_NOISE_SIZE)}))).rgb;
}
// The layer's shape at a point (km, east and north), about .5 ± ${f(SHAPE_DEVIATION)}; the cloud is where it passes the threshold.
float cloudShape(vec2 p, float footprint) {
  vec2 q = p - uDrift.xy;
  // The smaller shapes ride a little faster, so the layer changes as it goes rather than sliding as one.
  vec2 turned = mat2(.8, .6, -.6, .8) * (p - uDrift.xy * 1.13);
  return noiseAt(q, ${f(TILES[0])}, footprint).r * ${f(SHARES[0])} + noiseAt(turned, ${f(TILES[1])}, footprint).g * ${f(SHARES[1])}
       + noiseAt(p.yx - uDrift.yx * 1.3, ${f(TILES[2])}, footprint).b * ${f(SHARES[2])};
}
// How far a storm's edge (0 its leading, 1 its trailing) stands ahead of a straight line, across the wind (km): broad
// bulges and lags, changing as the storm travels; none where the observer is, so the storm keeps its time overhead.
// Gentle (read from a coarse mip level, about ±10 km over 100–200 km): the face is found by stepping from the straight
// line, which only settles while the edge bends gently (sharper, the drawing broke into streaks).
float stormShift(float across, float side) {
  float slow = uStorm.x / ${f(BEND_TRAVEL)} + side * 3.7;
  float at = (textureLod(uNoise, vec2(across / 170., slow), ${f(SHIFT_LEVEL)}).r - .5) * 60.
           + (textureLod(uNoise, vec2(across / 90. + 9.3, slow * 1.6 + 2.1), ${f(SHIFT_LEVEL)}).g - .5) * 20.;
  return at - (side < .5 ? uStormHere.x : uStormHere.y);
}
// The weather over a point (km east and north): threshold, darkness, base, rain, as uCloud.
vec4 weatherAt(vec2 p) {
  if (uFront.z <= 0.) {
    if (uShowers <= 0.) return uCloud;
    // Passing showers: cells of heavier, darker cloud raining, riding with the clouds.
    // (Broad and soft: sharp cells cut the clouds into hard dark slivers.)
    float cell = smoothstep(.5, .8, textureLod(uNoise, (p - uDrift.xy) / 41., 3.5).g) * uShowers;
    vec4 w = uCloud;
    w.x -= .25 * cell;
    w.y = max(w.y, .35 * cell);
    w.w = max(w.w, cell);
    return w;
  }
  float along = dot(p, uFront.xy), k = clamp(-along / uFront.z, -1., 1.);
  vec4 w = k > 0. ? mix(uCloud, uCloudUp, k) : mix(uCloud, uCloudDown, -k);
  if (uStorm.w <= 0.) return w;
  // Its edges bulge and lag along their length, each its own way; and they are ragged, the rags riding with the clouds.
  float across = dot(p, vec2(-uFront.y, uFront.x));
  float rag = (textureLod(uNoise, (p - uDrift.xy) / ${f(TILES[0])}, 3.).r - .5) * .8 * uStorm.z;
  // (The ceiling begins a little inside the leading edge, behind the first towers: sim/alsos-sky.js STORM_CEILING_LAG_KM.)
  float lead = uStorm.x + uStorm.y + stormShift(across, 0.) - ${f(STORM_CEILING_LAG_KM)}, trail = uStorm.x - uStorm.y + stormShift(across, 1.);
  float over = (1. - smoothstep(lead, lead + uStorm.z, along + rag)) * smoothstep(trail - uStorm.z, trail, along + rag);
  return mix(w, uStormCloud, over);
}
// The share of sky under cloud at a weather (cloudThreshold undone), counting a storm's whole ceiling.
float coverOf(vec4 w) {
  float c = 1. / (1. + exp((w.x - .5) / ${f(.5513 * SHAPE_DEVIATION)}));
  return max(c, clamp((w.y - .55) / .3, 0., 1.));
}
// A storm's ceiling is whole (its few thin places showed as bright blue specks toward the horizon).
float cloudAmount(float shape, float soft, vec4 w) {
  return max(smoothstep(w.x - .035 - soft, w.x + .06 + soft, shape), smoothstep(.55, .85, w.y));
}

// The air toward the horizon: the open sky's own colour there, or a storm's murk.
vec3 murk(float dark) {
  vec3 open = uSkyColor + uLowColor * .8;
  vec3 storm = vec3(.33, .375, .4) * (.04 + .8 * uDay) + uLowColor * .12;
  return mix(open, storm, dark);
}
${STORM_VOLUME_GLSL}

// Where the ray meets the layer (km across), or the sea; the layer curves with the world.
float layerDistance(float slope, float height) { return 2. * height / (slope + sqrt(slope * slope + 4. * uK * height)); }

// Rain under the layer, along a ray out to a distance: vertical shafts standing on the sea, in fields a few km to tens
// of km wide. Returns how much they hide.
float rainAlong(vec2 ahead, float slope, float far) {
  float from = 6., to = min(far, 90.);
  if ((uCloud.w <= 0. && uStorm.w <= 0. && uFront.z <= 0. && uShowers <= 0.) || to <= from) return 0.;
  const int STEPS = 14;
  float ratio = pow(to / from, 1. / float(STEPS)), d = from, depth = 0.;
  for (int i = 0; i < STEPS * uOne; i++) {
    float stride = d * (ratio - 1.);
    vec2 at = ahead * (d + stride * .5);
    float shaft = noiseAt(at - uDrift.xy, 37., stride * .6).r;
    depth += smoothstep(.58, .8, shaft) * stride * weatherAt(at).w;
    d *= ratio;
  }
  // Falling streaks, by bearing (whole tiles round the horizon).
  float bearing = atan(ahead.x, ahead.y) / TAU;
  float streak = textureLod(uNoise, vec2(bearing * 24. + slope * .5, slope * .9 + uSeconds * .05), 1.).b;
  return 1. - exp(-depth * .14 * (.55 + .9 * streak));
}

// A bolt from the layer to the sea, d km out along its bearing: a jagged line with branches, at least a pixel wide. The
// plane it stands in faces the eye. behind: how far the ray goes before it meets the ground (km; large for the sky).
float jag(float h, float seed) {
  float sum = 0., gain = 1., scale = 4.;
  for (int i = 0; i < 4 * uOne; i++) {
    float x = h * scale, at = floor(x);
    vec2 ends = fract(sin(vec2(at, at + 1.) * 12.9898 + seed * 78.233 + float(i) * 37.7) * 43758.5453);
    sum += (mix(ends.x, ends.y, x - at) - .5) * gain;
    gain *= .5; scale *= 2.3;
  }
  return sum;
}
float boltLight(vec2 ahead, float slope, float across, float pixel, float behind) {
  if (uFlash.z <= 0. || uBolt.x <= 0.) return 0.;
  float far = length(uFlash.xy);
  vec2 toward = uFlash.xy / far;
  float facing = dot(ahead, toward);
  if (facing < .3) return 0.;
  float d = far / facing;
  if (behind < d * .985) return 0.;
  float z = slope * d + uK * d * d, x = dot(ahead, vec2(toward.y, -toward.x)) * d;
  float h = (z - uSeaZ) / (weatherAt(uFlash.xy).z - uSeaZ);
  if (h < -.01 || h > 1.02) return 0.;
  float seed = uBolt.y * 97., wide = max(pixel * d / across * .75, .022);
  float line = jag(h, seed) * 2.4;
  float off = abs(x - line);
  float light = exp(-off * off / (wide * wide)) + .16 * exp(-off / .22) + .05 * exp(-off / 1.1);
  // Branches, leaving downward and dying out.
  for (int i = 0; i < 5 * uOne; i++) {
    vec3 u = fract(sin(vec3(1., 2., 3.) * 17.17 + seed * 3.1 + float(i) * 9.73) * 43758.5453);
    float from = .3 + .65 * u.x, run = .14 + .25 * u.y, t = (from - h) / run;
    if (t < 0. || t > 1.) continue;
    float lean = (u.z < .5 ? -1. : 1.) * (1.6 + 3. * u.y);
    float branch = jag(from, seed) * 2.4 + lean * t * run * 2.6 + (jag(h * 1.7, seed + 5. + float(i)) - jag(from * 1.7, seed + 5. + float(i))) * 1.1;
    off = abs(x - branch);
    light += (1. - t) * (.55 * exp(-off * off / (wide * wide * .5)) + .06 * exp(-off / .16));
  }
  return light * smoothstep(1.02, .97, h);
}

// A storm away from the observer stands as a wall: its near face, across the wind and gently bent (stormShift),
// towering from its base to billowing tops, with rain beneath. The towers belong to the ground under the face (a field
// fixed to the world), so as the face reaches a place a tower rises there, peaks and sinks: the storm grows forward
// rather than sliding. Its billows climb as it comes. Premultiplied colour and cover; t: how far along the ground (km).
vec4 stormFace(vec2 ahead, float slope, float pixel, out float t) {
  t = 1e9;
  float reach = uStorm.y + .5 * uStorm.z, edgeSide = uStorm.x < 0. ? 0. : 1.;
  if (uStorm.w <= 0. || abs(uStorm.x) < reach) return vec4(0.);
  float straight = uStorm.x - sign(uStorm.x) * reach, facing = dot(ahead, uFront.xy);
  if (facing * straight <= 0. || abs(facing) < .02) return vec4(0.);
  vec2 perp = vec2(-uFront.y, uFront.x);
  float faceAt = straight;
  t = faceAt / facing;
  for (int i = 0; i < 4 * uOne; i++) {
    faceAt = straight + stormShift(dot(ahead * t, perp), edgeSide);
    if (faceAt * straight <= 0.) return vec4(0.);
    t = faceAt / facing;
  }
  vec2 ground = ahead * t;
  float z = slope * t + uK * t * t, across = dot(ground, perp);
  float base = uStormCloud.z, foot = pixel * t;
  if (z < base - 1.5 || z > 15.) return vec4(0.);
  // The towers: heights from a broad field over the ground (towers some 5 to 15 km across), read where the face
  // stands now. (Finer, they stood up as spires.)
  float tower = textureLod(uNoise, ground / ${f(TILES[0])} + vec2(.31, .77), 2.).r;
  float top = 6. + 6. * smoothstep(.25, .75, tower);
  // Billows across the face and up it, climbing as the storm comes (by its own travel, so scrubbing agrees).
  vec2 q = vec2(across, z * 1.6 - abs(uStorm.x) * .35) * .45 - uDrift.xy * .05;
  float billow = noiseAt(q, ${f(TILES[1])}, foot * .45).g * .75 + noiseAt(q * 1.9, ${f(TILES[1])}, foot * .85).g * .25;
  float edge = top + (billow - .5) * 4.;
  float cover = smoothstep(edge + .3 + foot, edge - .3 - foot, z);
  // Beneath its base: the rain, a greyer, thinner curtain.
  float under = smoothstep(base + .2, base - .3, z);
  float rain = .55 + .35 * noiseAt(vec2(across * 3., uSeconds * .03), 7.3, foot).b;
  cover = mix(cover, rain * .8, under);
  // Dark at the base, sunlit toward the tops; bulges lit from the sun's side; a low sun's red on the tops.
  float up = smoothstep(base, top, z);
  vec2 q2 = q + vec2(0., .35);
  float side = billow - noiseAt(q2, ${f(TILES[1])}, foot * .45).g * .75 - noiseAt(q2 * 1.9, ${f(TILES[1])}, foot * .85).g * .25;
  float sunward = dot(-sign(facing) * uFront.xy, uSun.xy);
  vec3 low = vec3(.07, .085, .1), high = vec3(.86, .87, .9);
  vec3 colour = mix(low, high, pow(up, 2.2) * (.5 + .5 * clamp(sunward + .5, 0., 1.))) * clamp(1. + side * 1.6, .75, 1.25) * uDay;
  colour += uLowColor * (.08 + .15 * up) + vec3(.85, .34, .17) * uBlush * up * up;
  colour = mix(colour, murk(.88) * .8, under);
  // Lightning within it.
  float near = length(ground - uFlash.xy);
  colour += vec3(.72, .74, 1.) * uFlash.z * 2.2 * exp(-near * near / 150.) * (.4 + up);
  // Into the air with distance.
  colour = mix(colour, murk(0.), 1. - exp(-t * .006));
  // (Out to 160 km: the day's storm is chosen when it is further off than that. Gone as its face reaches the
  // observer: there the layer's own storm takes over.)
  cover *= (1. - smoothstep(110., 160., t)) * smoothstep(0., 8., abs(faceAt));
  return vec4(colour * cover, cover);
}

// The aureole: sunlight scattered forward in the damp air round the sun, stronger the more air lies toward it (a low
// sun's), and hidden by the cloud before it, the more so the thicker and darker. (It replaced shafts gathered under
// the layer, which never showed as beams at the Alsos, where the layer is low; their bias glowed round a low sun,
// which the user liked, but swelled into a blinding blot behind thick cloud.)
vec3 aureole(vec3 r) {
  if (uHumid <= 0. || uSun.z < -.03) return vec3(0.);
  float c = max(dot(r, uSun), 0.);
  float e = max(uSun.z, 0.), mass = 1. / (e + .15 * pow(degrees(asin(e)) + 3.885, -1.253));
  float air = 1. - exp(-uHumid * mass * 1.5);
  vec2 q = uSun.xy / max(uSun.z, .035) * uCloud.z;
  vec4 w = weatherAt(q);
  // (Even thin cloud before the sun takes most of it: the sun behind thin cloud was a blinding blot.)
  float through = 1. - min(1., cloudAmount(cloudShape(q, 4.), .15, w) * (1.4 + .6 * w.y));
  // Above all round a low sun, through the most air.
  float low = .25 + .75 * (1. - smoothstep(.06, .4, uSun.z));
  float sunUp = smoothstep(-.03, .05, uSun.z);
  vec3 sun = (vec3(1., .86, .66) * uDay + vec3(.85, .4, .2) * uBlush * 1.5) * sunUp;
  return sun * air * low * through * through * through * (${f(AUREOLE[0])} * pow(c, 60.) + ${f(AUREOLE[1])} * pow(c, 10.)) * uRays;
}

// How much sunlight reaches the air about the observer: the cloud where the sun's ray meets the layer, as the aureole
// reads it. (Rainbows need the sun on the rain.)
float sunOnUs() {
  if (uSun.z <= 0.) return 0.;
  vec2 q = uSun.xy / max(uSun.z, .035) * uCloud.z;
  vec4 w = weatherAt(q);
  return 1. - min(1., cloudAmount(cloudShape(q, 4.), .15, w) * (1.4 + .6 * w.y));
}

// The colours of a bow, across it from its violet edge (0) to its red one (1), and a little beyond either.
vec3 bowColours(float t) {
  float r = smoothstep(.4, .8, t) + .35 * (1. - smoothstep(-.1, .12, t));
  float g = clamp(1. - abs(t - .48) / .32, 0., 1.);
  float b = 1. - smoothstep(.15, .5, t);
  float edges = smoothstep(-.15, .05, t) * (1. - smoothstep(.95, 1.15, t));
  return vec3(r, g, b) * edges;
}

// Rainbows (2026-12-13; the Alsos and Synydron): in falling rain, lit by the sun, round the point opposite it. The
// primary bow from about 40.6° (violet, inside) to 42.4° (red, outside), the sky brighter inside it; the secondary,
// fainter, from about 50.4° (red, inside) to 53.5° (violet). Its rain is measured along the view from close by out to
// far (the ground, or the cloud base), smoother than the rain's shafts (rainAlong starts 6 km out, and under a low
// base that left the bow only slivers by the horizon). Called once, in main.
vec3 rainbow(vec3 r, vec2 ahead, float slope, float far, float lit) {
  if (uRainbow <= 0. || lit <= 0. || uSun.z <= -.01) return vec3(0.);
  float theta = acos(clamp(-dot(r, uSun), -1., 1.));
  if (theta > .96 || theta < .45) return vec3(0.);
  float from = .5, to = min(far, 60.), depth = 0.;
  if (to <= from) return vec3(0.);
  float ratio = pow(to / from, 1. / 10.), d = from;
  for (int i = 0; i < 10 * uOne; i++) {
    float stride = d * (ratio - 1.);
    vec2 at = ahead * (d + stride * .5);
    float shaft = textureLod(uNoise, (at - uDrift.xy) / 37., 2.).r;
    depth += weatherAt(at).w * stride * (.5 + smoothstep(.4, .75, shaft));
    d *= ratio;
  }
  float rain = 1. - exp(-depth * .2);
  vec3 primary = bowColours((theta - .7086) / .0314);
  vec3 secondary = bowColours((.9338 - theta) / .054) * .38;
  // (Brighter inside the primary bow, toward it.)
  vec3 inside = vec3(.16) * smoothstep(.5, .7, theta) * (1. - smoothstep(.70, .72, theta));
  float sunlight = uDay * lit * smoothstep(-.01, .04, uSun.z);
  vec3 tint = vec3(1., .94, .84) + vec3(.2, -.05, -.25) * uBlush;
  return (primary + secondary + inside) * tint * sunlight * rain * uRainbow * .5;
}

void main() {
  vec3 r = uPart == 2 ? envDir(gl_FragCoord.xy / vec2(${f(ENV_WIDTH)}, ${f(ENV_HEIGHT)}))
                      : paniniRay((gl_FragCoord.xy - .5 * uResolution) * uPixel);
  float pixel = uPart == 2 ? TAU / ${f(ENV_WIDTH)} : uPixel;
  float across = max(length(r.xy), 1e-4), slope = r.z / across;
  vec2 ahead = r.xy / across;
  fragColor = vec4(0.);

  float ground = uPart == 2 ? 0. : texelFetch(uVistaDepth, vistaTexel(r), 0).r;
  // (Blended between the vista's rows, which straight down are wide rings about the observer: read from the nearest
  // one, the shadow jumped from ring to ring as the clouds drifted, and rippled outward. Where a row is sky, the nearest.)
  if (ground > 0.) {
    float g = asinh(r.z / ${VISTA_ROW_BEND.toFixed(4)}) / ${Math.asinh(1 / VISTA_ROW_BEND).toFixed(6)};
    // (Row i is centred where (g + 1) · scale is i: vistaTexel rounds.)
    float at = clamp((g + 1.) * uVistaRowScale, 0., float(uVistaSize.y - 1));
    ivec2 k = vistaTexel(r);
    int r0 = int(floor(at)), r1 = min(r0 + 1, uVistaSize.y - 1);
    float d0 = texelFetch(uVistaDepth, ivec2(k.x, r0), 0).r, d1 = texelFetch(uVistaDepth, ivec2(k.x, r1), 0).r;
    if (d0 > 0. && d1 > 0.) ground = mix(d0, d1, fract(at));
  }
  // The open-sky mask (gl/sun-rays.js): land is closed.
  if (uPart == 4 && ground > 0.) { fragColor = vec4(0., 0., 0., 1.); return; }
  // (Once here, for the sky and the ground both: Direct3D copies a function into every place it is called.)
  vec4 rays = vec4(uPart <= 1 ? aureole(r) : vec3(0.), 0.);
  float lit = uPart <= 1 && uRainbow > 0. ? sunOnUs() : 0.;
  vec3 bow = rainbow(r, ahead, slope, ground > 0. ? ground : (slope > 0. ? layerDistance(slope, uCloud.z) : 60.), lit);
  if (uPart == 1 || uPart == 3) {
    if (ground <= 0.) return;
    // The sea exactly, not the vista's coarse steps.
    float reach = slope * slope + 4. * uK * uSeaZ;
    if (uFlatSea == 1 && slope < 0. && reach > 0.) {
      float sea = (-slope - sqrt(reach)) / (2. * uK);
      // (Eased from one to the other: at a sharp limit the far scene's rows fell on either side of it, and striped the land.)
      ground = mix(sea, ground, smoothstep(.05, .22, abs(sea - ground) / sea));
    }
    // The layer's shadow: up the sun's ray from here to it. Broad and soft, and only while the sun lights the ground.
    vec2 p = ahead * ground;
    float struck = length(p - uFlash.xy);
    // Lightning's light on what is there: drawn to multiply it (blend DST_COLOR, ONE).
    if (uPart == 3) {
      float wide = uFront.z > 0. ? .25 * exp(-struck / 30.) : .25;
      fragColor = vec4(vec3(.8, .86, 1.) * min(1., uFlash.z * (wide + 1.1 * exp(-struck / 14.))), 0.);
      return;
    }
    vec4 here = weatherAt(p);
    float height = here.z - (slope * ground + uK * ground * ground);
    vec2 above = p + uSun.xy / max(uSun.z, .12) * height;
    vec4 aloft = weatherAt(above);
    float shadow = cloudAmount(cloudShape(above, max(1.2, ground * uPixel * 4.)), .03, aloft);
    // Separate shadows only under a sun well up: a low one's lie too long and soft to tell apart, and far ones merge.
    float mean = uFront.z > 0. ? coverOf(aloft) : uDrift.z;
    shadow = mix(mean, shadow, smoothstep(.04, .3, uSun.z) * (1. - smoothstep(120., 260., ground)));
    float lost = shadow * mix(${f(SHADE)}, ${f(SHADE_DARK)}, aloft.y) * smoothstep(0., .3, uDay);
    // A low sun shines in under separate clouds (not under a storm's, whole to the horizon).
    lost *= mix(mix(.25, 1., smoothstep(.03, .22, uSun.z)), 1., aloft.y);
    float through = 1. - lost;
    // A storm's murk with distance (the darker of here and the observer's), and its rain.
    float dark = uFront.z > 0. ? here.y : uCloud.y;
    vec3 air = murk(dark), wet = mix(air, air * .5, dark);
    float veil = dark * (1. - exp(-ground * .012));
    float rain = rainAlong(ahead, slope, ground);
    float clear = (1. - veil) * (1. - rain);
    // Lightning lights the murk and the rain round about it.
    vec3 flash = vec3(.72, .74, 1.) * uFlash.z * .6 * exp(-struck / 25.) * (1. - clear);
    flash += vec3(.86, .88, 1.) * boltLight(ahead, slope, across, pixel, ground) * uFlash.z * 1.5 * (1. - .5 * rain);
    vec4 seenHere = vec4(air * veil * (1. - rain) + wet * rain + flash + bow, 1. - through * clear);
    // The rays in front of it all.
    fragColor = vec4(seenHere.rgb * (1. - rays.a) + rays.rgb, 1. - (1. - seenHere.a) * (1. - rays.a));
    return;
  }

  if (ground > 0.) return;
  // The layer's base sags where it is thick: met again at the lowered height (twice is enough at this scale).
  vec4 w = uCloud;
  float d = layerDistance(slope, w.z), shape = .5, footprint = 1.;
  for (int i = 0; i < 2 * uOne; i++) {
    w = weatherAt(ahead * d);
    float grazing = max((slope + 2. * uK * d) * across, .004);
    float range = length(vec2(d, w.z));
    // Nearly the stretched length along the view: filtered by less, far cloud broke into fine level stripes.
    footprint = range * pixel / pow(grazing, .85);
    // At the very edge the broad noise's own tile spans only a few pixels: smoothed out altogether.
    footprint *= mix(1., 3., smoothstep(2.5, 7., footprint));
    shape = cloudShape(ahead * d, footprint);
    // (Not where the view grazes the layer: there a small sag moves the meeting point by kilometres, and the cloud
    // broke into specks.)
    float sag = clamp((shape - w.x) * 2., 0., 1.) * smoothstep(.08, .4, slope);
    d = layerDistance(slope, w.z * (1. - .3 * sag));
  }
  vec2 p = ahead * d;
  w = weatherAt(p);
  vec3 air = murk(w.y), wet = mix(air, air * .5, w.y);
  // (Over land, softer edges toward the horizon: flattened by perspective, hard ones read as level slivers.)
  float amount = cloudAmount(shape, min(footprint * .015, .12) + (uFlatSea == 0 ? .09 * (1. - smoothstep(.04, .4, slope)) : 0.), w);
  float thick = max(0., shape - w.x + .05) * 5.;
  // Its underside: bright where thin, dark where thick, its folds lit from the sun's side.
  vec2 sunward = uSun.xy / max(length(uSun.xy), 1e-3);
  float fold = (shape - cloudShape(p + sunward * max(.5, footprint), footprint)) * 5. * (1. - smoothstep(60., 160., d));
  float light = exp(-thick * (.55 + 1.1 * w.y));
  vec3 bright = vec3(.84, .87, .92) * uDay + uLowColor * .25;
  vec3 deep = mix(vec3(.42, .46, .53), vec3(.13, .16, .175), w.y) * uDay + uLowColor * .1;
  vec3 colour = mix(deep, bright, light) * clamp(1. + fold * .9, .55, 1.6);
  // The sun behind it, through its thin parts; and a low sun's red on its underside. Wide round a low sun (the
  // burst over the giant's limb in an eclipse, which the user loved), a few degrees round a high one: there the wide
  // cone, about 14 degrees, clipped any cloud near the sun to a huge flat white ball (user, 2026-12-13).
  float toSun = max(dot(r, uSun), 0.), highSun = smoothstep(.12, .35, uSun.z);
  vec2 behind = mix(vec2(24., 300.), vec2(150., 1500.), highSun);
  colour += vec3(1., .86, .66) * uDay * (1. - uCoverage) * light * mix(1., light, highSun)
          * (mix(.5, .3, highSun) * pow(toSun, behind.x) + mix(.9, .8, highSun) * pow(toSun, behind.y));
  colour += vec3(.85, .34, .17) * uBlush * (.15 + .5 * pow(toSun, 3.)) * (1. - .75 * w.y) * (.6 + clamp(fold, -.35, .6));
  // Lightning within it.
  float near = length(p - uFlash.xy);
  colour += vec3(.72, .74, 1.) * uFlash.z * 2.4 * (exp(-near * near / 60.) + .3 * exp(-near / 22.) + .05) * (.35 + 1.3 * light + fold);
  colour = max(colour, 0.);
  // Into the air with distance, and the rain in front of it.
  colour = mix(colour, air, 1. - exp(-d * mix(.0065, .012, w.y)));
  float alpha = amount * mix(1. - .25 * light, 1., w.y);
  // Over land (the Alsos), the layer seen nearly edge-on piles into a soft bank, as distant cloud does, rather than
  // breaking into level stripes across the giant: there its own shapes give way to the cover's mean, shaded mid-tone.
  if (uFlatSea == 0) {
    float low = 1. - smoothstep(.015, .2, slope);
    float bank = smoothstep(0., .9, coverOf(w)) * (.85 + .3 * (cloudShape(ahead * d, footprint * 8.) - .5));
    colour = mix(colour, mix(mix(deep, bright, .55), air, .35), low);
    alpha = mix(alpha, clamp(bank, 0., 1.), low);
  }
  // Far off, separate clouds go into the haze and the sky's own colour is left: there the noise's tiles, a few pixels
  // apart, drew even stripes and arcs along the horizon. A storm's ceiling is whole, and goes to murk instead.
  alpha *= mix(1. - smoothstep(70., 190., d), 1., smoothstep(.55, .85, w.y));
  float rain = rainAlong(ahead, slope, d);
  wet += vec3(.72, .74, 1.) * uFlash.z * .5 * exp(-near / 25.);
  vec3 seen = colour * alpha * (1. - rain) + wet * rain + bow;
  seen += vec3(.86, .88, 1.) * boltLight(ahead, slope, across, pixel, 1e6) * uFlash.z * 1.5 * (1. - .5 * rain);
  float cover = 1. - (1. - alpha) * (1. - rain);
  // The storm's towers and anvil: what lies nearer than the layer in front of it, the rest behind.
  vec4 before, beyond;
  marchStorm(r, d, pixel, before, beyond);
  seen = before.rgb + before.a * (seen + (1. - cover) * beyond.rgb);
  cover = 1. - before.a * (1. - cover) * beyond.a;
  // The open-sky mask: how much the clouds and storm leave open (the damp air is no screen).
  if (uPart == 4) { fragColor = vec4(1. - cover, 0., 0., 1.); return; }
  // The damp air beyond the clouds: thickening toward the horizon by the air's length there (Kasten and Young's air
  // mass), milky, and brighter toward the sun. It veils the giant's lower part, which is beyond all the air.
  if (uHumid > 0. && uPart == 0) {
    float e = max(r.z, 0.), mass = 1. / (e + .15 * pow(degrees(asin(e)) + 3.885, -1.253));
    float veil = 1. - exp(-uHumid * mass);
    vec3 milk = mix(murk(0.), vec3(.7, .74, .78) * uDay + uLowColor * .5, .45)
              + vec3(1., .88, .7) * uDay * uSunward * (.35 * pow(max(dot(r, uSun), 0.), 8.) + .15 * pow(max(dot(r, uSun), 0.), 2.));
    // (Where it hides less of what is behind, it adds less of itself too, or it would only brighten.)
    seen += (1. - cover) * milk * veil * mix(.55, 1., uVeilCover);
    cover = 1. - (1. - cover) * (1. - veil * uVeilCover);
  }
  // A storm's wall: in front of the layer where it is nearer, else behind it.
  float faceT;
  vec4 face = ${STORM_WALL ? "stormFace(ahead, slope, pixel, faceT)" : "vec4(0.); faceT = 1e9"};
  if (face.a > 0.) {
    // (Eased between in front and behind over a few km: a sharp switch drew blocks along the horizon.)
    float ahead_ = smoothstep(4., -4., faceT - d);
    seen = mix(seen + (1. - cover) * face.rgb, face.rgb + (1. - face.a) * seen, ahead_);
    cover = 1. - (1. - cover) * (1. - face.a);
  }
  fragColor = vec4(seen * (1. - rays.a) + rays.rgb, 1. - (1. - cover) * (1. - rays.a));
}`

// The pass's source, for compile checks.
export const cloudShaderSources = () => ({ vertex: vertexSource, fragment: fragmentSource })

const UNIFORM_NAMES = ["uResolution", "uPixel", "uVistaRowScale", "uDay", "uBlush", "uCoverage", "uK", "uSeaZ", "uSeconds", "uForward",
  "uRight", "uUp", "uSun", "uSkyColor", "uLowColor", "uFlash", "uBolt", "uVistaSize", "uOne", "uPart", "uCloud", "uDrift", "uVistaDepth", "uNoise", "uPanini", "uFlatSea", "uFront", "uCloudUp", "uCloudDown", "uStorm", "uStormCloud", "uStormHere",
  "uHumid_", "uRainbow", "uShowers", "uVolume", "uVolumeShape", "uVolumeSteps", "uStormBase", "uStormDetail"]
// (The storm volume's 3D textures sit on units of their own: a 2D and a 3D sampler may not share one. Binding a 3D
// texture leaves the scene's 2D bindings on those units as they are.)
const VISTA_UNIT = 14, NOISE_UNIT = 15, STORM_BASE_UNIT = 12, STORM_DETAIL_UNIT = 13
const PARTS = { sky: 0, ground: 1, env: 2, light: 3, open: 4 }

export function createClouds(gl, { vistaDepth }) {
  const built = []
  try {
    const prog = program(gl, vertexSource, fragmentSource, "clouds")
    built.push(() => gl.deleteProgram(prog))
    const vao = fullscreenTriangle(gl)
    built.push(() => gl.deleteVertexArray(vao))
    const noise = gl.createTexture()
    built.push(() => gl.deleteTexture(noise))
    const levels = cloudNoise()
    // The noise as the shader reads it at SHIFT_LEVEL (bilinear, repeating), for stormShift's value at the observer.
    const top = levels[SHIFT_LEVEL]
    const noiseAt = (u, v, c) => {
      const x = wrap(u * top.size - .5, top.size), y = wrap(v * top.size - .5, top.size)
      const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0
      const at = (i, j) => top.data[(wrap(y0 + j, top.size) * top.size + wrap(x0 + i, top.size)) * 4 + c]
      return (at(0, 0) * (1 - fx) + at(1, 0) * fx) * (1 - fy) + (at(0, 1) * (1 - fx) + at(1, 1) * fx) * fy
    }
    const shiftHere = (centre, side) => {
      const slow = centre / BEND_TRAVEL + side * 3.7
      return (noiseAt(0, slow, 0) - .5) * 60 + (noiseAt(9.3, slow * 1.6 + 2.1, 1) - .5) * 20
    }
    gl.activeTexture(gl.TEXTURE0 + NOISE_UNIT)
    gl.bindTexture(gl.TEXTURE_2D, noise)
    gl.texStorage2D(gl.TEXTURE_2D, levels.length, gl.RGBA16F, CLOUD_NOISE_SIZE, CLOUD_NOISE_SIZE)
    levels.forEach(({ size, data }, level) => gl.texSubImage2D(gl.TEXTURE_2D, level, 0, 0, size, size, gl.RGBA, gl.FLOAT, data))
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, key, value)
    gl.activeTexture(gl.TEXTURE0)
    const U = Object.fromEntries(UNIFORM_NAMES.map(name => [name, gl.getUniformLocation(prog, name)]))
    gl.useProgram(prog)
    gl.uniform1i(U.uVistaDepth, VISTA_UNIT)
    gl.uniform1i(U.uNoise, NOISE_UNIT)
    gl.uniform1i(U.uStormBase, STORM_BASE_UNIT)
    gl.uniform1i(U.uStormDetail, STORM_DETAIL_UNIT)
    // The storm volume's noise, made the first time a volume storm is drawn.
    let stormNoise = null
    // Its look, tunable from the console (window.observatory.stormVolume).
    const volume = { ...STORM_VOLUME }

    return {
      // frame: the surface frame; part: "sky", "ground", "env" or "open" (the sunbeams' mask) (into whatever framebuffer is bound); u: { width, height,
      // weather ({ cover, dark, base, rain }), drift (km), seaZ, curvatureK, seconds }.
      draw(frame, part, u) {
        // A travelling weather (u.front: sim/alsos-sky.js) draws its plain weather here and its storm as a band.
        const { front } = u
        const { cover, dark, base, rain } = front ? front.now : u.weather
        const storm = front?.storm
        // The damp air's depth straight up (the Alsos: sim/alsos-sky.js humid).
        const humid = (part === "sky" || part === "ground") && u.weather.humid > 0 ? (HUMID_DEPTH[0] + (HUMID_DEPTH[1] - HUMID_DEPTH[0]) * u.weather.humid) * volume.humid : 0
        if (part !== "open" && cover < .01 && rain <= 0 && !(u.weather.showers > 0) && !storm && !(front && front.up.cover >= .01) && humid <= 0) return
        let flash
        if (front) {
          // Lightning in the storm, wherever it is (most often while it is near), never out of a clear sky.
          flash = cloudFlash(u.seconds, storm ? .6 * (1 - smooth(40, 120, Math.abs(storm.centre) - storm.half)) : 0)
          if (flash.strength > 0) {
            const along = storm.centre + (flash.seed - .5) * 2 * front.half, across = (hash(Math.floor(flash.seed * 1e6), 71) - .5) * 90
            const [e, n] = front.direction
            flash = { ...flash, x: e * along - n * across, y: n * along + e * across }
          }
        } else flash = cloudFlash(u.seconds, rain * dark * .75)
        const vista = vistaDepth()
        gl.useProgram(prog)
        gl.bindVertexArray(vao)
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
        gl.uniform2f(U.uResolution, u.width, u.height)
        gl.uniform1f(U.uPixel, frame.pixel)
        gl.uniform1f(U.uPanini, frame.panini ?? 0)
        for (const [name, value] of [["uForward", frame.forward], ["uRight", frame.right], ["uUp", frame.up], ["uSun", frame.sun],
          ["uSkyColor", frame.skyColor], ["uLowColor", frame.lowColor]]) gl.uniform3fv(U[name], value)
        gl.uniform1f(U.uDay, frame.day)
        gl.uniform1f(U.uBlush, frame.blush)
        gl.uniform1f(U.uCoverage, frame.coverage)
        gl.uniform1f(U.uK, u.curvatureK)
        gl.uniform1f(U.uSeaZ, u.seaZ)
        gl.uniform1i(U.uFlatSea, u.flatSea === false ? 0 : 1)
        const packed = w => [cloudThreshold(w.cover), w.dark, w.base, w.rain]
        gl.uniform3f(U.uFront, ...(front ? [...front.direction, front.reach] : [0, 0, 0]))
        gl.uniform4f(U.uCloudUp, ...packed(front ? front.up : u.weather))
        gl.uniform4f(U.uCloudDown, ...packed(front ? front.down : u.weather))
        gl.uniform4f(U.uStorm, storm ? storm.centre : 0, front?.half ?? 0, front?.edge ?? 1, storm ? 1 : 0)
        gl.uniform4f(U.uStormCloud, ...packed(front?.sky ?? u.weather))
        gl.uniform2f(U.uStormHere, storm ? shiftHere(storm.centre, 0) : 0, storm ? shiftHere(storm.centre, 1) : 0)
        gl.uniform1f(U.uSeconds, wrap(u.seconds, 1200))
        gl.uniform1i(U.uOne, 1)
        gl.uniform1i(U.uPart, PARTS[part])
        gl.uniform1f(U.uRainbow, part === "env" ? 0 : volume.rainbow)
        gl.uniform1f(U.uShowers, front ? 0 : u.weather.showers ?? 0)
        gl.uniform4f(U.uHumid_, humid, volume.rays * (u.haze?.glow ?? 1), u.haze?.cover ?? 1, u.haze?.sunward ?? 1)
        const volumeOn = !!(u.volume && storm && (part === "sky" || part === "open"))
        if (volumeOn && !stormNoise) { stormNoise = createStormNoise(gl); built.push(() => stormNoise.destroy()); gl.useProgram(prog); gl.bindVertexArray(vao) }
        gl.uniform4f(U.uVolume, volumeOn ? 1 : 0, volume.top, volume.cell, volume.density)
        gl.uniform4f(U.uVolumeShape, volume.anvil, volume.grow, volume.billow, volume.erode)
        gl.uniform2i(U.uVolumeSteps, volume.steps, volume.lightSteps)
        if (volumeOn) {
          gl.activeTexture(gl.TEXTURE0 + STORM_BASE_UNIT)
          gl.bindTexture(gl.TEXTURE_3D, stormNoise.base)
          gl.activeTexture(gl.TEXTURE0 + STORM_DETAIL_UNIT)
          gl.bindTexture(gl.TEXTURE_3D, stormNoise.detail)
        }
        gl.uniform4f(U.uCloud, cloudThreshold(cover), dark, base, rain)
        gl.uniform3f(U.uDrift, u.drift[0], u.drift[1], Math.max(cover, clamp((dark - .55) / .3, 0, 1)))
        gl.uniform2f(U.uBolt, flash.bolt, flash.seed)
        gl.uniform3f(U.uFlash, flash.x, flash.y, flash.strength)
        gl.uniform2i(U.uVistaSize, vista.size[0], vista.size[1])
        gl.uniform1f(U.uVistaRowScale, vista.rowScale)
        gl.activeTexture(gl.TEXTURE0 + VISTA_UNIT)
        gl.bindTexture(gl.TEXTURE_2D, vista.texture)
        gl.activeTexture(gl.TEXTURE0 + NOISE_UNIT)
        gl.bindTexture(gl.TEXTURE_2D, noise)
        // Before the ground's murk and rain, what a flash lights up: twice, since each draw can at most double it.
        if (part === "ground" && flash.strength > .01) {
          gl.uniform1i(U.uPart, PARTS.light)
          gl.blendFunc(gl.DST_COLOR, gl.ONE)
          gl.drawArrays(gl.TRIANGLES, 0, 3)
          gl.drawArrays(gl.TRIANGLES, 0, 3)
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
          gl.uniform1i(U.uPart, PARTS.ground)
        }
        // (The open-sky mask is written as it is, not blended.)
        if (part === "open") gl.disable(gl.BLEND)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        if (part === "open") gl.enable(gl.BLEND)
        gl.activeTexture(gl.TEXTURE0)
        gl.bindVertexArray(null)
      },
      volume,
      destroy() {
        for (const release of built) release()
      },
    }
  } catch (error) {
    for (const release of built.reverse()) {
      try { release() } catch (releaseError) { console.error(releaseError) }
    }
    throw error
  }
}
