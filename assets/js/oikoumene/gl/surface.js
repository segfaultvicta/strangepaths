// Scene shader for the surface view: sky, Drakon disc and halo, and terrain, in one
// full-screen pass. Output is premultiplied so it composites over the star layer drawn first
// (render-map.md §2.3). The fragment shader is a port of §1.4, §3 and §6 with the constants
// kept verbatim. Handoff line numbers are cited in the shader comments.
import { PROJECTION_GLSL } from "./projection.js"
import { program, texture, updateTexture, fullscreenTriangle, startProgram, programReady, finishProgram, reportStep, withDefines } from "./context.js"
import { cloudRotation, storms } from "../sim/weather.js"
import { tau, wrap } from "../sim/maths.js"
import { TUBE_ROSE } from "../sim/aurora.js"
import { VISTA_ROW_BEND, volcanoProfile } from "../sim/terrain.js"
import { ALSOS_TOWER, TOWER, EYE_KM } from "../sim/shrine.js"
import { surfaceTerrainStyles } from "../sim/sites.js"
import { giantRadius, moonRadius } from "../sim/core.js"
import { OCEAN_GLSL, ENV_WIDTH, ENV_HEIGHT, OCEAN_TEXELS, SHORE_TEXELS, packOcean } from "./ocean.js"
import { bakeSeabed } from "./seabed.js"

// Backscatter on the giant's sunlit clouds about the observer's antisolar point (2026-12-09; the user wanted the
// moon's shadow, the Brocken spectre and the heiligenschein "as appropriate for the vistas that would experience
// them"). The heiligenschein: the clouds brighten by up to HEILIGENSCHEIN toward that point, over about
// HEILIGENSCHEIN_WIDTH degrees. The glory: rings GLORY_SPACING degrees apart for red, green and blue (spacing scales
// with wavelength, so blue rings lie innermost and red outermost), fading over GLORY_FADE degrees and gone by
// GLORY_REACH, GLORY_STRENGTH strong. (The giant's droplet sizes are a lore choice; these suit droplets of about
// 10–20 µm, like Earth's cloud tops.)
// Exaggerated past the physical at the user's request (2026-12-09: "even beyond the point at which it would be
// -strictly- physically visible"): stronger and wider. (A ghost of it inside the moon's shadow was tried and dropped:
// "it hangs TOO MUCH of a lampshade on it". It shows on sunlit cloud only.)
const HEILIGENSCHEIN = .8, HEILIGENSCHEIN_WIDTH = 1.4
const GLORY_SPACING = [2.35, 2.0, 1.65], GLORY_FADE = 3.2, GLORY_REACH = 11, GLORY_STRENGTH = .8

// Churning storms (tier 2, wall-clock): each storm turns about its eye, fastest at the core and still at its edge, in
// the sense its spiral winds. STORM_SPIN is the eye's angular speed (rad/s) for a storm STORM_SPIN_WIDTH wide; wider
// storms turn more slowly. Turning forever would wind the spirals up without end, so the map is read through two copies
// of the turn, each reset every CHURN_PERIOD seconds and cross-faded so the reset is never seen (the flow-map trick);
// each storm resets at its own time.
export const STORM_SPIN = .03
export const STORM_SPIN_WIDTH = .15
export const CHURN_PERIOD = 30
// The central storm (storms[0], the largest) turns this much faster than its width alone would give (user, 2026-11-30).
export const CENTRAL_SPIN_BOOST = 1.6
// Band eddies (tier 2): a slowly changing swirl field nudges where the map is read, so band edges curl into small eddies
// that form and fade (EDDY_CELLS across the map's width, cells twice as wide as tall; EDDY_TEXELS is the largest nudge in
// colour-map texels at the baked size; EDDY_PERIOD the seconds for one field to dissolve into the next). Faded out inside
// storms, which have their own turning.
export const EDDY_CELLS = 30
export const EDDY_TEXELS = 5
export const EDDY_PERIOD = 24
// Wisps (tier 1): fine streaks along the clouds' own direction, finer than the map, faded in only once each octave is
// coarser than a screen pixel (so they appear as you zoom in and never alias). WISP_FREQUENCIES in cycles per colour-map
// texel; WISP_GAIN the brightness swing; WISP_PERIOD the seconds for one pattern to dissolve into the next.
export const WISP_FREQUENCIES = [.75, 1.5, 3]
export const WISP_GAIN = .22
export const WISP_PERIOD = 14
// The shaders' wall clock (uChurnSeconds) wraps here, for float precision. It is a whole number of every periodic
// cycle that reads it (churn 30 s, eddy slices 24 s, wisp slices 14 s, glitter 20 s: 3360 = 4 × lcm(30, 24, 14)), so
// those wrap unseen; a few slow free-running drifts (the Alsos mist, Theoria's haze, small sine flickers) still jump
// once an hour.
export const CLOCK_WRAP = 3360
// The water's glitter: its noise drifts and is cross-faded between two copies reset every GLITTER_PERIOD (the
// flow-map trick), so it never pops.
export const GLITTER_PERIOD = 20
// Height and light (tier 3). Bright cloud stands high and dark lanes lie low; storm eyes sink into pits inside a raised
// wall (STORM_WALL per storm, the central one tallest). Shading only: the disc's limb stays the exact sphere the eclipse
// maths uses. RELIEF tilts the surface by the cloud's slope (the day-side embossing); TERMINATOR_REACH is how far past
// the flat sphere's terminator, as a sine of the sun's depression, the tallest tops still catch light (and the deepest
// lanes go dark that much before it); GRAZING_WARMTH tints the low light on those tops toward sunset.
export const RELIEF = 2.5
export const TERMINATOR_REACH = .2
export const GRAZING_WARMTH = [1.22, .86, .66]
// Shadows (tier 3, step 4), near the terminator only: from each point, SHADOW_STEPS steps across the map toward the sun,
// out to SHADOW_LENGTH giant radii of arc, checking whether the cloud there stands above the sunlight's ray (which rises
// with the sun and as the sphere curves away). Cloud heights use the scale TERMINATOR_REACH implies (tops that reach
// that far past the terminator are TERMINATOR_REACH² / 2 radii tall), so the shadows match the ragged terminator.
// SHADOW_DARKNESS is how much light a full shadow takes away.
export const SHADOW_LENGTH = .12
export const SHADOW_STEPS = 10
export const SHADOW_DARKNESS = .85
// Lightning glow (tier 4, step 1). Light inside the deck at three depths (sim/weather.js lightningLayers: deep, middle,
// top). Deeper light reaches the tops more diffused: the deep layer is a wide, muffled glow tinted by the cloud, the
// middle tighter and paler, and the top layer sharp and white, bright through thin cloud and on the rims of tall tops.
// Each is read from the lightning map with parallax for its depth (FLASH_DEPTHS, in cloud heights) along the line of
// sight, so the deeper glows sit visibly beneath the tops. FLASH_RADII: each layer's blur (lightning-map texels).
export const FLASH_DEPTHS = [12, 6, .1]
export const FLASH_RADII = [24, 16, 0]
export const FLASH_COLOUR = [.62, .72, 1.15]
export const FLASH_GAIN = 4
// Bolts (tier 4, step 2): crisp, branching lightning drawn per pixel in each storm's frame, on the strike arcs the bake
// uses for the forks, with jagged detail at BOLT_OCTAVES scales so it stays sharp at any zoom. BOLT_WIDTH is the
// channel's half-width in storm units (it never goes below about a pixel; thinner than that it dims instead), BOLT_GLOW
// the sheath's reach in widths, BOLT_BRANCHES how many branches split off, BOLT_GAIN its brightness.
// The flash parallax's largest slant (the tangent of the angle between the line of sight and the local vertical), and a
// soft cap on how far (giant radii of arc) any layer is displaced: a deep layer seen at a slant slid more than a storm's
// width from the bolt it belongs to. Small shifts pass almost unchanged; large ones level off at FLASH_MAX_SHIFT, deeper
// layers still shifting further than shallow ones.
export const FLASH_MAX_SLANT = 1.4
export const FLASH_MAX_SHIFT = .06
export const BOLT_WIDTH = .0035
export const BOLT_GLOW = 6
export const BOLT_BRANCHES = 4
export const BOLT_GAIN = 1.6
// The baked canopy (step 1 of the speed work, 2026-11-30): crowns rendered once into two RGBA8 textures (R height over
// CANOPY_BAKE_TOP m; G species, layer and a 5-bit crown id; B, A the offset from the crown's centre), near and far.
export const CANOPY_BAKE_SIZE = 2048
export const CANOPY_NEAR_M = 1, CANOPY_NEAR_HALF = 1024
export const CANOPY_FAR_M = 6, CANOPY_FAR_HALF = 6144
export const CANOPY_BAKE_TOP = 64
// The Alsos's air (step 6, 2026-11-30): aerial perspective (ALSOS_HAZE per km of view distance: each ridge paler and
// bluer than the one before, which is what makes rolling hills read) and mist pooling in the valleys below a level
// that changes through the day (sim/alsos-mist.js, uMist; 2026-12-10), wispy, drifting on wall-clock time, thicker and
// warm-lit when the sun is low.
export const ALSOS_HAZE = .05
// The summer's blue haze, per km of view distance at full strength (sim/alsos-mist.js CLIMATE haze).
export const ALSOS_BLUE_HAZE = .25
// Theoria's cloud deck (sim/sites.js, the rim style's clouds).
const RIM_CLOUDS = surfaceTerrainStyles.rim.clouds
const RIM_PLUME = surfaceTerrainStyles.rim.plume
// The Teratourgeion's mountain (sim/sites.js, the far style's volcano).
const TERA = surfaceTerrainStyles.far.volcano
const TERA_PROFILE = volcanoProfile(TERA)
// The Teratourgeion's fumaroles (step 5): vents on the open slopes facing the park, placed once from a fixed seed,
// each (east, north, height relative to the eye, km; its seed 0–1). The mountain's profile is the shader's cityShape.
// The black towers behind the park (step 6): [east, north (km), height (km), half-width at the foot (km)], from
// [bearing°, range km, height km, half-width km] (sim/sites.js, the far style's towers).
const TERA_TOWERS = surfaceTerrainStyles.far.towers.map(([bearing, range, height, half, stages, lantern]) =>
  [range * Math.sin(bearing * Math.PI / 180), range * Math.cos(bearing * Math.PI / 180), height, half, stages, lantern])
const TERA_VENTS = (() => {
  const { shape } = TERA_PROFILE
  const b = TERA.bearing * Math.PI / 180
  const centre = [TERA.range * Math.sin(b), TERA.range * Math.cos(b)]
  const toEye = Math.atan2(-centre[0], -centre[1])
  let seed = 7
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const vents = []
  while (vents.length < 10) {
    const d = .18 + .5 * next(), turn = (next() - .5) * 2.2
    if (TERA.tiers.some(at => d > at - .01 && d < at + TERA.ledge + TERA.wall + .01)) continue
    const angle = toEye + turn, r = d * TERA.radius
    vents.push([centre[0] + r * Math.sin(angle), centre[1] + r * Math.cos(angle),
      -(TOWER.floorKm + EYE_KM) + TERA.height * shape(d), next()])
  }
  return vents
})()
// The fog's top is soft over this depth (km): fully fog this far below the level sim/alsos-mist.js gives (uMist).
export const MIST_SOFT_KM = .06
export const STORM_WALL = [1, .55, .45, .55, .45, .55, .45, .5, .45, .45]
export const FLOW_WIDTH = 144
export const FLOW_HEIGHT = 73

// Vista depth (R32F), colour with material in alpha (RGBA8), normal bytes int8+128 (RGBA8).
// The vista packing lives in its own small module (the worker uses it too); re-exported here for the tests.
export { packVista, VISTA_BAND_ROWS } from "./vista-pack.js"
import { packVista, VISTA_BAND_ROWS } from "./vista-pack.js"

// Cloud colour as RGBA8 with opaque alpha; each lightning map's (owner, sheet, fork) triples
// become RGBA8 texels with alpha 0.
export function packCloud({ width, height, color, lightningMaps, lightningWidth = width, lightningHeight = height }) {
  const count = width * height, lightningCount = lightningWidth * lightningHeight
  const colour = new Uint8Array(count * 4)
  for (let i = 0; i < count; i++) {
    for (let channel = 0; channel < 3; channel++) colour[4 * i + channel] = color[3 * i + channel]
    colour[4 * i + 3] = 255
  }
  const lightning = lightningMaps.map(map => {
    const packed = new Uint8Array(lightningCount * 4)
    for (let i = 0; i < lightningCount; i++) {
      for (let channel = 0; channel < 3; channel++) packed[4 * i + channel] = map[3 * i + channel]
    }
    return packed
  })
  return { width, height, color: colour, lightningWidth, lightningHeight, lightning }
}

// lightningSheet[variant][owner] and lightningFork[variant][owner] flattened to variant * 10 + owner.
export function flattenLightning(table) {
  const flat = new Float32Array(30)
  table.forEach((row, variant) => row.forEach((value, owner) => { flat[variant * 10 + owner] = value }))
  return flat
}

// Vista cell of a ray (handoff 969–975): column = floor(azimuth), row = round(z). Shared with the
// aurora program so both look up the same texel. The caller checks that a vista is present, and
// needs uVistaSize, uVistaRowScale and the sampler declared.
export const VISTA_TEXEL_GLSL = `
ivec2 vistaTexel(vec3 r) {
  float s = fract(atan(r.x, r.y) / 6.283185307179586);
  int column = clamp(int(floor(s * float(uVistaSize.x))), 0, uVistaSize.x - 1);
  // Rows bunched near the horizon (sim/terrain.js vistaRowCoord).
  float g = asinh(r.z / ${VISTA_ROW_BEND.toFixed(4)}) / ${Math.asinh(1 / VISTA_ROW_BEND).toFixed(6)};
  int row = clamp(int(floor((g + 1.) * uVistaRowScale + .5)), 0, uVistaSize.y - 1);
  return ivec2(column, row);
}`

// Footprint glow colour, from the aurora constants (render-map / phase 8 Task 3).
// The tube's colour where it meets the giant: its rose end (sim/aurora.js tubeColour).
const AURORA_GLSL = TUBE_ROSE.map(value => value.toFixed(3)).join(", ")

const vertexSource = `#version 300 es
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0., 1.); }`

const fragmentSource = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

const float TAU = 6.283185307179586;
const float PI = 3.141592653589793;
const float AMBIENT = .065;
const int FLOW_W = ${FLOW_WIDTH};
const int FLOW_H = ${FLOW_HEIGHT};

// Always 1: loop counts are multiplied by it so the shader compiler cannot unroll them. Unrolled, the forest's nested
// loops took Direct3D's compiler (ANGLE, on Windows) so long that Firefox and Edge hung on load (2026-11-30).
uniform int uOne;
uniform vec2 uResolution;
uniform float uPixel, uPlane;
uniform vec3 uForward, uRight, uUp;
uniform vec3 uSun, uGiant;
uniform vec3 uPrime, uEast, uNorth;
uniform float uCloudRotation, uWeatherPhase, uChurnSeconds;
uniform float uSize, uGiantLimit, uExactLimb;
// The moon's shadow on the giant (2026-12-09; docs/design-plans/2026-11-28-oikoumene-observatory.md, Later Ideas): the
// moon's centre below the observer (its z, in units of the distance to the giant's centre), the moon's radius in those
// units, and the tangent of the sun's angular radius. Packed in one vector: the fragment uniforms are near the limit.
uniform vec4 uMoonShadow;
uniform float uSunLimit, uSinLimit, uGlareFalloff, uGlareBrightness;
uniform float uDay, uBlush, uCoverage, uFarSkylight, uFloralNight, uSeaHorizon, uFarRingZ;
uniform sampler2D uFarRing;
// Drakon's surface, drawn this frame by the Drakon pass (DRAKON_PASS, below) at this same pixel.
uniform sampler2D uDisc;
// The Alsos's fog (sim/alsos-mist.js): its top (km from the pillar's foot), how much shows (0–1).
uniform vec4 uMist;
// The Alsos's season: x the day of the solar year (0–365), y rime on the crowns (0–1), z snow lying (0–1), w the
// witching days (0–1, the five year-end days).
uniform vec4 uSeason;
// The breeze it rolls on: the way it blows (xy, unit, east and north); z the season's blue haze (0–1); w the fog's
// character (−1 cold to 1 wet).
uniform vec4 uMistWind;
uniform vec3 uSkyColor, uLowColor;
uniform bool uRim, uPolar, uForest, uHasVista, uFarSite;
uniform ivec2 uVistaSize;
uniform float uVistaRowScale;
uniform sampler2D uVistaDepth, uVistaColor, uVistaNormal;
uniform sampler2D uCloudColor;
// The colour map's size, and the lightning maps' (the baked colour is larger than the lightning).
uniform ivec2 uCloudSize, uLightningSize;
uniform sampler2D uLightning0, uLightning1, uLightning2;
uniform sampler2D uFlow;
// Each slot's light by depth layer (deep core, middle, wide): sim/weather.js lightningLayers.
uniform vec3 uLayers[30];
uniform float uFork[30];
// Aurora footprints on the disc: unit local normals of the two footpoints, and the intensity.
uniform vec3 uFoot[2];
uniform float uAuroraI;
// A pulse landing at the foot (gl/aurora.js footFlash): the footprint flares brighter and wider.
uniform float uFootFlash;
const vec3 AURORA_COLOR = vec3(${AURORA_GLSL});

out vec4 fragColor;

// Integer hash and value noise (render-map.md §11). Bit-exact with the handoff's integer hash.
float hash(int x, int y) {
  uint v = uint(x) * 374761393u + uint(y) * 668265263u;
  v = (v ^ (v >> 13u)) * 1274126177u;
  return float(v ^ (v >> 16u)) / 4294967296.;
}
float noise(vec2 p) {
  vec2 cell = floor(p);
  ivec2 i = ivec2(cell);
  vec2 f = p - cell;
  vec2 w = f * f * (3. - 2. * f);
  return mix(mix(hash(i.x, i.y), hash(i.x + 1, i.y), w.x),
             mix(hash(i.x, i.y + 1), hash(i.x + 1, i.y + 1), w.x), w.y);
}

${VISTA_TEXEL_GLSL}

struct VistaHit { bool hit; float depth; vec3 normal; vec3 color; int material; float valley; };

// Handoff 969-975: hit iff depth > 0.
VistaHit sampleVista(vec3 r) {
  VistaHit h;
  h.hit = false; h.depth = 0.; h.normal = vec3(0., 0., 1.); h.color = vec3(0.); h.material = 0; h.valley = 0.;
  if (!uHasVista || r.z > 1.) return h;
  ivec2 texel = vistaTexel(r);
  h.depth = texelFetch(uVistaDepth, texel, 0).r;
  if (h.depth <= 0.) return h;
  h.hit = true;
  vec4 colour = texelFetch(uVistaColor, texel, 0);
  h.color = colour.rgb;
  // The low three bits are the material (water 1, canopy 2); above them, how far down a valley the hit is (0–15).
  int packedMaterial = int(floor(colour.a * 255. + .5));
  h.material = packedMaterial % 8;
  h.valley = float(packedMaterial / 8) / 15.;
  vec3 bytes = floor(texelFetch(uVistaNormal, texel, 0).rgb * 255. + .5);
  h.normal = (bytes - 128.) / 127.;
  return h;
}

// The flash at a point of the lightning maps (texel coordinates, centre offset removed): the light of each depth layer
// (deep, middle, wide) and the fork, summed over the three strike variants, from the nearest texel, wrapping in
// longitude and clamped in latitude.
vec4 flashAt(vec2 at) {
  ivec2 t = ivec2(floor(at + .5));
  t.x = t.x < 0 ? t.x + uLightningSize.x : (t.x >= uLightningSize.x ? t.x - uLightningSize.x : t.x);
  t.y = clamp(t.y, 0, uLightningSize.y - 1);
  vec4 light = vec4(0.);
  for (int variant = 0; variant < (3) * uOne; variant++) {
    vec4 texel = variant == 0 ? texelFetch(uLightning0, t, 0) : (variant == 1 ? texelFetch(uLightning1, t, 0) : texelFetch(uLightning2, t, 0));
    int slot = variant * 10 + clamp(int(floor(texel.r * 255. + .5)), 0, 9);
    light += vec4(uLayers[slot] * texel.g, uFork[slot] * texel.b);
  }
  return light;
}

// The flash, smoothly between texels: the light values of the four nearest texels, interpolated (each texel's owner
// is looked up first, since a storm index cannot be interpolated). The nearest texel alone showed as squares up close.
vec4 flashSmooth(vec2 at) {
  vec2 base = floor(at), f = at - base;
  return mix(mix(flashAt(base), flashAt(base + vec2(1., 0.)), f.x),
             mix(flashAt(base + vec2(0., 1.)), flashAt(base + vec2(1., 1.)), f.x), f.y);
}

// A soft flash: the mean light of six taps on a ring (radius in texels), turned by spin, for one depth layer.
float flashRing(vec2 at, float radius, float spin, int layer) {
  float sum = 0.;
  for (int k = 0; k < (6) * uOne; k++) {
    float angle = spin + float(k) * 1.0471976;
    sum += flashAt(at + radius * vec2(cos(angle), sin(angle)))[layer];
  }
  return sum / 6.;
}

// The cloud map at texel coordinates (texel centres at integer + .5 offsets already removed: x = u·W − .5), with a cubic
// B-spline, as four bilinear taps (the texture wraps in longitude and clamps in latitude).
vec3 cloudCubic(vec2 at) {
  vec2 base = floor(at);
  vec2 t = at - base;
  vec2 t2 = t * t, t3 = t2 * t;
  vec2 w0 = (1. - 3. * t + 3. * t2 - t3) / 6.;
  vec2 w1 = (4. - 6. * t2 + 3. * t3) / 6.;
  vec2 w2 = (1. + 3. * t + 3. * t2 - 3. * t3) / 6.;
  vec2 w3 = t3 / 6.;
  vec2 g0 = w0 + w1, g1 = w2 + w3;
  vec2 size = vec2(uCloudSize);
  vec2 p0 = (base + w1 / g0 - .5) / size, p1 = (base + w3 / g1 + 1.5) / size;
  return g0.y * (g0.x * textureLod(uCloudColor, vec2(p0.x, p0.y), 0.).rgb + g1.x * textureLod(uCloudColor, vec2(p1.x, p0.y), 0.).rgb)
       + g1.y * (g0.x * textureLod(uCloudColor, vec2(p0.x, p1.y), 0.).rgb + g1.x * textureLod(uCloudColor, vec2(p1.x, p1.y), 0.).rgb);
}

// The storms (sim/weather.js): eye longitude, latitude, width, height (radians), and turn (+1 / -1).
const vec4 STORM_SHAPE[${storms.length}] = vec4[${storms.length}](${storms.map(e => `vec4(${[e.x, e.y, e.w, e.h].map(v => v.toFixed(4)).join(", ")})`).join(", ")});
const float STORM_TURN[${storms.length}] = float[${storms.length}](${storms.map(e => e.turn.toFixed(1)).join(", ")});
// Each storm's spin relative to STORM_SPIN: wider storms turn more slowly; the central one is boosted.
const float STORM_SPIN_SCALE[${storms.length}] = float[${storms.length}](${storms.map((e, i) => (Math.min(2, STORM_SPIN_WIDTH / e.w) * (i === 0 ? CENTRAL_SPIN_BOOST : 1)).toFixed(4)).join(", ")});
const float STORM_SPIN = ${STORM_SPIN.toFixed(4)};
const float STORM_SPIN_WIDTH = ${STORM_SPIN_WIDTH.toFixed(4)};
const float CHURN_PERIOD = ${CHURN_PERIOD.toFixed(2)};

// A storm's own frame at a point of the map: q as the cloud recipe lays it out (weather.js buildCloudMap), and the
// turning profile (1 at the eye, 0 by its edge). Returns false when the point is outside the storm.
bool stormFrame(int i, float lon, float lat, float latitudeScale, out vec2 q, out float around, out float across, out float profile) {
  vec4 eye = STORM_SHAPE[i];
  around = lon - eye.x;
  around = around > PI ? around - TAU : (around < -PI ? around + TAU : around);
  across = lat - eye.y;
  if (abs(across) > eye.w * 2.3 || abs(around) * latitudeScale > eye.z * 2.) return false;
  q = vec2(around * latitudeScale / eye.z, 0.);
  q.y = across / eye.w + .10 * q.x;
  float r = length(q);
  profile = exp(-r * r * .95) * (1. - smoothstep(.84, 1.88, r));
  return profile > 0.;
}

// Value noise that repeats every period cells in x (so it wraps with the map's longitude). Cell indices are kept
// non-negative before the modulo, which GLSL ES 3.00 leaves undefined for negative operands.
float pnoise(vec2 p, int period) {
  p.x += float(period * 4);
  vec2 cell = floor(p);
  ivec2 i = ivec2(cell);
  vec2 f = p - cell;
  vec2 w = f * f * (3. - 2. * f);
  int x0 = i.x % period, x1 = (i.x + 1) % period;
  return mix(mix(hash(x0, i.y), hash(x1, i.y), w.x), mix(hash(x0, i.y + 1), hash(x1, i.y + 1), w.x), w.y);
}

const float EDDY_CELLS = ${EDDY_CELLS.toFixed(1)};
const float EDDY_TEXELS = ${EDDY_TEXELS.toFixed(2)};
const float EDDY_PERIOD = ${EDDY_PERIOD.toFixed(2)};
const vec3 WISP_FREQUENCIES = vec3(${WISP_FREQUENCIES.map(f => f.toFixed(3)).join(", ")});
const float WISP_GAIN = ${WISP_GAIN.toFixed(3)};
const float WISP_PERIOD = ${WISP_PERIOD.toFixed(2)};
const float CLOCK_WRAP = ${CLOCK_WRAP.toFixed(2)};
const float GLITTER_PERIOD = ${GLITTER_PERIOD.toFixed(2)};
const float RELIEF = ${RELIEF.toFixed(3)};
const float TERMINATOR_REACH = ${TERMINATOR_REACH.toFixed(4)};
const float SHADOW_LENGTH = ${SHADOW_LENGTH.toFixed(4)};
const int SHADOW_STEPS = ${SHADOW_STEPS};
const float SHADOW_DARKNESS = ${SHADOW_DARKNESS.toFixed(3)};
const vec3 FLASH_DEPTHS = vec3(${FLASH_DEPTHS.map(v => v.toFixed(3)).join(", ")});
const vec3 FLASH_RADII = vec3(${FLASH_RADII.map(v => v.toFixed(3)).join(", ")});
const vec3 FLASH_COLOUR = vec3(${FLASH_COLOUR.map(v => v.toFixed(3)).join(", ")});
const float FLASH_GAIN = ${FLASH_GAIN.toFixed(3)};
const float FLASH_MAX_SLANT = ${FLASH_MAX_SLANT.toFixed(3)};
const float FLASH_MAX_SHIFT = ${FLASH_MAX_SHIFT.toFixed(4)};
const float BOLT_WIDTH = ${BOLT_WIDTH.toFixed(5)};
const float BOLT_GLOW = ${BOLT_GLOW.toFixed(2)};
const int BOLT_BRANCHES = ${BOLT_BRANCHES};
const float BOLT_GAIN = ${BOLT_GAIN.toFixed(3)};
// Each slot's bolt brightness and shape seed (variant * 10 + storm), and whether any bolt is lit.
uniform vec2 uBolt[30];
uniform float uBolting;
uniform float uFlashing;
const vec3 GRAZING_WARMTH = vec3(${GRAZING_WARMTH.map(v => v.toFixed(3)).join(", ")});
const float STORM_WALL[${storms.length}] = float[${storms.length}](${STORM_WALL.map(v => v.toFixed(3)).join(", ")});

// A swirl field's stream function at map point m (0–1 across, 0–1 up), for time slice k: two octaves.
float eddyStream(vec2 m, float k) {
  // The slice wraps with the clock (CLOCK_WRAP is a whole number of slices), so the last slice cross-dissolves into
  // the first and the wrap is never seen.
  vec2 p = vec2(m.x * EDDY_CELLS, m.y * EDDY_CELLS * 2.) + vec2(0., 977. * mod(k, CLOCK_WRAP / EDDY_PERIOD));
  int period = int(EDDY_CELLS);
  return pnoise(p, period) + .5 * pnoise(p * 2. + vec2(0., 31.), period * 2);
}

// The band eddies' nudge (colour-map texels) at a point of the map: the curl of the stream function, so the flow swirls
// without bunching, cross-dissolved between time slices so it changes without ever winding up.
vec2 bandEddies(vec2 at) {
  vec2 size = vec2(uCloudSize);
  vec2 m = (at + .5) / size;
  float slice = uChurnSeconds / EDDY_PERIOD;
  float k = floor(slice), blend = smoothstep(0., 1., slice - k);
  // A small step, .04 of a cell each way (cells are twice as wide as tall).
  vec2 e = vec2(.04 / EDDY_CELLS, .04 / (EDDY_CELLS * 2.));
  vec2 curl = vec2(0.);
  for (int j = 0; j < (2) * uOne; j++) {
    float kj = k + float(j);
    float dx = eddyStream(m + vec2(e.x, 0.), kj) - eddyStream(m - vec2(e.x, 0.), kj);
    float dy = eddyStream(m + vec2(0., e.y), kj) - eddyStream(m - vec2(0., e.y), kj);
    // The curl in texel space: a cell spans twice as many texels across as up, so the across slope counts half.
    curl += (j == 0 ? 1. - blend : blend) * vec2(dy, -.5 * dx) / (2. * .04);
  }
  // Scaled from the baked size, so the nudge is the same on the map whatever its resolution.
  return curl * EDDY_TEXELS * size.x / 2880.;
}

// The wisps' brightness swing (about -1..1, 0 where none show) at a point of the map, streaked along direction
// (unit, colour-map texels) by averaging noise along it; each octave weighted by how far above the pixel scale it is.
float wisps(vec2 at, vec2 direction, float texelsPerPixel) {
  float total = 0.;
  float slice = uChurnSeconds / WISP_PERIOD;
  float k = floor(slice), blend = smoothstep(0., 1., slice - k);
  for (int o = 0; o < (3) * uOne; o++) {
    float f = WISP_FREQUENCIES[o];
    float shown = 1. - smoothstep(.2, .5, f * texelsPerPixel);
    if (shown <= 0.) continue;
    int period = int(float(uCloudSize.x) * f + .5);
    float sum = 0.;
    for (int j = 0; j < (2) * uOne; j++) {
      float acc = 0.;
      for (int t = -2; t <= (2) * uOne; t++) {
        vec2 p = (at + direction * (float(t) * .9 / f)) * f + vec2(0., 613. * mod(k + float(j), CLOCK_WRAP / WISP_PERIOD) + 97. * float(o));
        acc += pnoise(p, period);
      }
      sum += (j == 0 ? 1. - blend : blend) * (acc / 5. - .5);
    }
    // Averaging five taps narrows the noise's spread, so it is scaled back up; finer octaves are fainter.
    total += shown * sum * 2.6 / (1. + float(o) * .6);
  }
  return total;
}

// The storms' turning at a point of the map (texel coordinates): the displacement (texels) of the two copies of the
// turn (xy, zw), and in weight the share of the first copy. Every storm at a point uses one reset phase there (a blend
// of the nearby storms' own offsets, weighted by their profiles), so the cross-fade weight is smooth across the map
// and each copy jumps only where its weight is 0: no seams where storms overlap, no visible resets.
vec4 churn(vec2 at, out float weight, out float stormy, out float eyeHeight) {
  float lon = (at.x + .5) / float(uCloudSize.x) * TAU - PI;
  float lat = (at.y + .5) / float(uCloudSize.y) * PI - .5 * PI;
  float latitudeScale = max(.24, cos(lat));
  vec2 q;
  float around, across, profile;
  float total = 0., offset = 0.;
  for (int i = 0; i < (${storms.length}) * uOne; i++) {
    if (!stormFrame(i, lon, lat, latitudeScale, q, around, across, profile)) continue;
    total += profile;
    offset += profile * fract(.37 * float(i));
  }
  weight = 1.;
  stormy = total;
  eyeHeight = 0.;
  if (total <= 0.) return vec4(0.);
  float phase = fract(uChurnSeconds / CHURN_PERIOD + offset / total);
  weight = 1. - abs(2. * phase - 1.);
  vec2 times = CHURN_PERIOD * (vec2(phase, fract(phase + .5)) - .5);
  vec4 shift = vec4(0.);
  for (int i = 0; i < (${storms.length}) * uOne; i++) {
    if (!stormFrame(i, lon, lat, latitudeScale, q, around, across, profile)) continue;
    vec4 eye = STORM_SHAPE[i];
    // The eye's pit and the wall around it (height, about -1..1, before STORM_WALL).
    float r = length(q);
    eyeHeight += STORM_WALL[i] * (exp(-pow((r - .42) / .16, 2.)) - .9 * exp(-pow(r / .2, 2.)));
    float spin = STORM_TURN[i] * STORM_SPIN * STORM_SPIN_SCALE[i] * profile;
    for (int k = 0; k < (2) * uOne; k++) {
      float angle = spin * times[k];
      float c = cos(angle), s = sin(angle);
      vec2 turned = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
      vec2 moved = vec2(turned.x * eye.z / latitudeScale - around, (turned.y - .10 * turned.x) * eye.w - across);
      vec2 texels = moved * vec2(float(uCloudSize.x) / TAU, float(uCloudSize.y) / PI);
      if (k == 0) shift.xy += texels; else shift.zw += texels;
    }
  }
  return shift;
}

// Handoff 747-794. n is the outward surface normal (local ENU), limb is 0 at disc centre, 1 at the limb.
// A jagged offset along a bolt: piecewise-linear random steps at four scales (lightning is zig-zag, not smooth).
float boltHash(float n) { return fract(sin(n * 127.1) * 43758.5453) - .5; }
float zigzag(float x, float seed) {
  float total = 0., frequency = 14., amplitude = .045;
  for (int o = 0; o < (4) * uOne; o++) {
    float cell = floor(x * frequency), f = x * frequency - cell;
    total += amplitude * mix(boltHash(cell + seed * 13.1 + float(o) * 71.), boltHash(cell + 1. + seed * 13.1 + float(o) * 71.), f);
    frequency *= 2.6;
    amplitude *= .42;
  }
  return total;
}

// The light of one bolt at a point of its storm's frame (along, across: the strike arc's own axes), given the size of a
// pixel in storm units: a white-hot channel at least about a pixel wide (dimmer if it would be thinner) in a glowing
// sheath, with branches splitting off and tapering.
float boltLight(vec2 p, float seed, float pixel, int storm, int variant) {
  float width = max(BOLT_WIDTH, .7 * pixel);
  float dim = min(1., BOLT_WIDTH / (.7 * pixel) + .25);
  float light = 0.;
  // The main channel: along .34–1.12 of the storm's radius, on the bake's fork path plus the zig-zag.
  if (p.x > .3 && p.x < 1.16) {
    float path = .075 * sin(25. * p.x + float(storm) + float(variant)) + .024 * sin(68. * p.x) + zigzag(p.x, seed);
    float d = abs(p.y - path);
    float ends = smoothstep(.3, .38, p.x) * (1. - smoothstep(1.06, 1.16, p.x));
    light += ends * (smoothstep(width, 0., d) + .35 * exp(-d / (BOLT_GLOW * width)));
  }
  // Branches: from a random point on the channel, off to one side at a slant, tapering.
  for (int b = 0; b < (BOLT_BRANCHES) * uOne; b++) {
    float fb = float(b);
    float start = .42 + .55 * (boltHash(seed + fb * 3.7) + .5);
    float startPath = .075 * sin(25. * start + float(storm) + float(variant)) + .024 * sin(68. * start) + zigzag(start, seed);
    float side = boltHash(seed * 1.3 + fb * 5.1) < 0. ? -1. : 1.;
    float slant = side * (.5 + .5 * (boltHash(seed + fb * 9.3) + .5));
    float reach = .12 + .2 * (boltHash(seed * 2.1 + fb) + .5);
    vec2 dir = normalize(vec2(1., slant));
    vec2 rel = p - vec2(start, startPath);
    float t = dot(rel, dir);
    if (t < 0. || t > reach) continue;
    float off = dot(rel, vec2(-dir.y, dir.x)) - zigzag(t * 2.3 + start, seed + fb * 17.);
    float taper = 1. - t / reach;
    float w = width * (.4 + .6 * taper);
    light += taper * (smoothstep(w, 0., abs(off)) + .3 * exp(-abs(off) / (BOLT_GLOW * w)));
  }
  return light * dim;
}

// Every lit bolt at a point of the lightning maps (texel coordinates), given a pixel's size in lightning texels.
float bolts(vec2 at, float pixelTexels) {
  float lon = (at.x + .5) / float(uLightningSize.x) * TAU - PI;
  float lat = (at.y + .5) / float(uLightningSize.y) * PI - .5 * PI;
  float latitudeScale = max(.24, cos(lat));
  float total = 0.;
  for (int i = 0; i < (${storms.length}) * uOne; i++) {
    vec2 q;
    float around, across, profile;
    bool inside = false;
    for (int variant = 0; variant < (3) * uOne; variant++) {
      vec2 slot = uBolt[variant * 10 + i];
      float lit = slot.x;
      if (lit <= 0.) continue;
      if (!inside) {
        if (!stormFrame(i, lon, lat, latitudeScale, q, around, across, profile)) break;
        inside = true;
      }
      float angle = .75 + float(i) * 2.293 + float(variant) * 2.1;
      vec2 axes = vec2(cos(angle), sin(angle));
      vec2 p = vec2(dot(q, axes), q.y * axes.x - q.x * axes.y);
      // A pixel in storm units: lightning texels are π / H of latitude; the storm's unit is its width (radians).
      float pixel = pixelTexels * PI / float(uLightningSize.y) / STORM_SHAPE[i].z;
      total += lit * boltLight(p, slot.y, pixel, i, variant);
    }
  }
  return total;
}

// How much of the sun's disc a point of the giant's surface (unit normal n) sees past the moon: 1 in the open, 0 in
// the umbra, between in the penumbra. The point and the moon's centre in units of the distance to the giant's centre.
float moonSunlight(vec3 n) {
  vec3 point = uGiant + n * uSize;
  vec3 away = -uSun;
  vec3 v = point - vec3(0., 0., uMoonShadow.x);
  float along = dot(v, away);
  if (along <= 0.) return 1.;
  float off = length(v - away * along);
  float umbra = uMoonShadow.y - along * uMoonShadow.z, penumbra = uMoonShadow.y + along * uMoonShadow.z;
  return smoothstep(umbra, penumbra, off);
}
// The heiligenschein and the glory about the observer's antisolar point (r the view ray; lit the cloud's sunlight past
// the moon: both show on sunlit cloud only). Glory rings scale with wavelength (blue rings nearest, red outermost),
// fading outward over several degrees.
vec3 backscatter(vec3 rgb, vec3 r, float lit) {
  float theta = acos(clamp(-dot(r, uSun), -1., 1.)) * ${(180 / Math.PI).toFixed(4)};
  if (theta > ${GLORY_REACH.toFixed(1)} || lit <= 0.) return rgb;
  float surge = 1. + ${HEILIGENSCHEIN.toFixed(3)} * exp(-theta / ${HEILIGENSCHEIN_WIDTH.toFixed(3)}) * min(1., lit * 2.);
  vec3 spacing = vec3(${GLORY_SPACING.map(v => v.toFixed(3)).join(", ")});
  vec3 rings = .5 + .5 * cos(6.2832 * theta / spacing);
  float envelope = exp(-theta / ${GLORY_FADE.toFixed(3)}) * smoothstep(${GLORY_REACH.toFixed(1)}, ${(GLORY_REACH * .6).toFixed(1)}, theta);
  return rgb * surge + rings * envelope * ${GLORY_STRENGTH.toFixed(3)} * min(1., lit * 2.) * .7;
}
// texelsPerPixel: how many colour-map texels one screen pixel spans here (for the wisps).
vec3 drakonSurface(vec3 n, float limb, float texelsPerPixel, vec3 r) {
#ifdef LAB_NO_DRAKON
  return vec3(.5);
#endif
  float latitude = asin(clamp(dot(n, uNorth), -1., 1.));
  float longitude = atan(dot(n, uEast), dot(n, uPrime));
  float u = fract((longitude + uCloudRotation) / TAU + .5);
  float v = latitude / PI + .5;

  // Flow: node-aligned bilinear over the 144×73 grid (handoff 756–763).
  float fxGrid = u * float(FLOW_W), fyGrid = v * float(FLOW_H - 1);
  int col = min(int(floor(fxGrid)), FLOW_W - 1);
  int row = min(int(floor(fyGrid)), FLOW_H - 1);
  int nextCol = (col + 1) % FLOW_W;
  int nextRow = min(row + 1, FLOW_H - 1);
  float du = fxGrid - float(col), dv = fyGrid - float(row);
  vec2 fa = texelFetch(uFlow, ivec2(col, row), 0).xy;
  vec2 fb = texelFetch(uFlow, ivec2(nextCol, row), 0).xy;
  vec2 fc = texelFetch(uFlow, ivec2(col, nextRow), 0).xy;
  vec2 fd = texelFetch(uFlow, ivec2(nextCol, nextRow), 0).xy;
  vec2 flow = mix(mix(fa, fb, du), mix(fc, fd, du), dv);
  float drift = flow.x, lift = flow.y;

  // Cloud colour coordinates in texels, wrapping in s, clamped in t (handoff 764–770, texel-centre convention).
  float x = fract(u + drift / TAU) * float(uCloudSize.x) - .5;
  float y = clamp((v + lift / PI) * float(uCloudSize.y) - .5, 0., float(uCloudSize.y - 1));
  // Smooth cubic (B-spline) reconstruction of the cloud map: Drakon is often magnified two or three times on screen,
  // where bilinear filtering turned the map's fine grain into a dotty lattice.
  float churnWeight, stormy, eyeHeight;
  vec4 shift = churn(vec2(x, y), churnWeight, stormy, eyeHeight);
  // The band eddies, away from the storms' own turning.
  shift += bandEddies(vec2(x, y)).xyxy * (1. - smoothstep(.05, .5, stormy));
  vec3 cloud = mix(cloudCubic(vec2(x, y) + shift.zw), cloudCubic(vec2(x, y) + shift.xy), churnWeight);
  // Downstream tap: three lightning-map (runtime-size) texels along the drift, sampled smoothly (handoff 784 took the
  // nearest colour texel; the baked colour map is larger, so the step is scaled to keep the same distance).
  float sgn = drift > 0. ? 1. : (drift < 0. ? -1. : 0.);
  float stride = 3. * float(uCloudSize.x) / float(uLightningSize.x);
  vec2 down = vec2(x + stride * sgn, y) + .5;
  vec3 downstream = mix(textureLod(uCloudColor, (down + shift.zw) / vec2(uCloudSize), 0.).rgb,
                        textureLod(uCloudColor, (down + shift.xy) / vec2(uCloudSize), 0.).rgb, churnWeight);
  float mixing = min(.14, 2. * abs(drift) + 2. * abs(lift));
  vec3 rgb = mix(cloud, downstream, mixing);

  // The brightness over a 3 × 3 patch around where the cloud was read: its slope (for the relief) and its structure
  // tensor (for the wisps' direction). The patch is spaced at least two texels and at least the pixel's own footprint,
  // so the relief never embosses detail finer than a pixel (that read as wiggly fringes along every band edge).
  // Read through both copies of the storms' turning and blended like the colour: taking only the stronger copy jumped
  // where the two are half and half, a seam that swept across the disc as the cross-fade ran.
  vec2 atA = vec2(x, y) + shift.xy, atB = vec2(x, y) + shift.zw;
  float spacing = clamp(1.5 * texelsPerPixel, 2., 16.);
  vec2 size = vec2(uCloudSize);
  vec3 luma = vec3(.3, .59, .11);
  float L[9];
  for (int j = 0; j < (3) * uOne; j++)
    for (int i = 0; i < (3) * uOne; i++)
    {
      vec2 offset = .5 + spacing * vec2(float(i - 1), float(j - 1));
      L[j * 3 + i] = dot(mix(textureLod(uCloudColor, (atB + offset) / size, 0.).rgb, textureLod(uCloudColor, (atA + offset) / size, 0.).rgb, churnWeight), luma);
    }
  vec3 tensor = vec3(0.);
  vec2 slope = vec2(0.);
  for (int j = 0; j < (2) * uOne; j++)
    for (int i = 0; i < (2) * uOne; i++) {
      int c = j * 3 + i;
      float gx = .5 * (L[c + 1] - L[c] + L[c + 4] - L[c + 3]);
      float gy = .5 * (L[c + 3] - L[c] + L[c + 4] - L[c + 1]);
      tensor += vec3(gx * gx, gy * gy, gx * gy);
      slope += .25 * vec2(gx, gy);
    }

  // Wisps, streaked along the clouds' direction here. The direction comes from the structure tensor: it keeps the
  // orientation without the sign, so it stays smooth across bright and dark ridges (a plain gradient flips there and
  // left a seam along every ridge). Where the patch is flat it leans east–west, along the bands.
  float swing = 0.;
  if (texelsPerPixel * WISP_FREQUENCIES.x < .5) {
    vec2 doubled = vec2(tensor.x - tensor.y, 2. * tensor.z) + vec2(-.0004, 0.);
    float gradientAngle = .5 * atan(doubled.y, doubled.x);
    vec2 streak = vec2(-sin(gradientAngle), cos(gradientAngle));
    // Each copy's wisps, blended; a copy with almost no weight is skipped (the wisps are the costly part).
    if (churnWeight > .02) swing += churnWeight * wisps(atA, streak, texelsPerPixel);
    if (churnWeight < .98) swing += (1. - churnWeight) * wisps(atB, streak, texelsPerPixel);
    rgb *= 1. + WISP_GAIN * swing;
  }

  // Height and light. The local east and north on the disc (the map's +x and +y).
  vec3 eastward = normalize(cross(uNorth, n) + 1e-6 * uEast);
  vec3 northward = cross(n, eastward);
  // The slope per unit of arc (giant radii): a texel step (2 texels apart, so halved above) is 2π/W of longitude, shrunk
  // by cos(latitude), and π/H of latitude.
  float arcEast = TAU / size.x * max(cos(latitude), .08);
  float arcNorth = PI / size.y;
  vec2 tilt = RELIEF * vec2(slope.x / arcEast, slope.y / arcNorth) * (.008 / spacing);
  // Kept to a modest lean, so steep band edges emboss rather than turn to glossy ridges.
  tilt *= min(1., .3 / max(length(tilt), 1e-5));
  vec3 bumped = normalize(n - tilt.x * eastward - tilt.y * northward);
  // How high the cloud stands here, about 0 (deep lane) to 1 (tall top): brightness, the storms' eyes and walls, and
  // a little of the wisps when they show.
  float centre = L[4];
  float height = clamp(smoothstep(.22, .78, centre) + .35 * eyeHeight + .25 * swing, 0., 1.);
  float sunUp = dot(n, uSun);
  // The flat sphere's sunlight, tilted by the relief and shifted by the height: tall tops reach past the terminator,
  // deep lanes fall short of it.
  float lit = max(0., dot(bumped, uSun) + TERMINATOR_REACH * (2. * height - 1.));
  // The moon's own shadow on the clouds: an umbra about 8° across from here, a soft penumbra round it.
  float moonLit = moonSunlight(n);
  lit *= moonLit;

  // Shadows from taller cloud toward the sun, only where the light is low (near the terminator) and something is lit.
#ifdef LAB_NO_CLOUD_SHADOWS
  if (false) {
#else
  if (lit > 0. && sunUp < .3) {
#endif
    vec2 sunFlat = vec2(dot(uSun, eastward), dot(uSun, northward));
    float across = max(length(sunFlat), 1e-3);
    vec2 toward = sunFlat / across;
    float rise = sunUp / across;
    float tall = .5 * TERMINATOR_REACH * TERMINATOR_REACH;
    float start = tall * height;
    float shade = 0.;
    for (int k = 0; k < (SHADOW_STEPS) * uOne; k++) {
      // Steps bunched toward the point, where nearby tops cast the sharpest shadows.
      float arc = SHADOW_LENGTH * pow((float(k) + 1.) / float(SHADOW_STEPS), 1.5);
      vec2 reach = arc * vec2(toward.x / arcEast, toward.y / arcNorth);
      float there = smoothstep(.22, .78, dot(mix(textureLod(uCloudColor, (atB + reach + .5) / size, 0.).rgb,
                                                 textureLod(uCloudColor, (atA + reach + .5) / size, 0.).rgb, churnWeight), luma));
      float ray = start + arc * rise + .5 * arc * arc;
      shade = max(shade, smoothstep(0., .25 * tall, tall * there - ray));
    }
    // Fade the shadows in toward the terminator, so the day side is untouched.
    lit *= 1. - SHADOW_DARKNESS * shade * (1. - smoothstep(.15, .3, sunUp));
  }
  float sunlit = max(0., sunUp) * moonLit;
  // Low light on the tops near the terminator turns warm.
  float grazing = (1. - smoothstep(0., .22, sunUp + TERMINATOR_REACH)) * smoothstep(0., .02, lit);
  vec3 lighting = AMBIENT + (1.025 - AMBIENT) * pow(lit, .69) * mix(vec3(1.), GRAZING_WARMTH, grazing);
  float edge = .29 * limb * limb * limb * limb * sunlit;
  rgb *= lighting;

  rgb.r = mix(rgb.r, .63, edge);
  rgb.g = mix(rgb.g, .32, edge);
  rgb.b = mix(rgb.b, .81, edge);
  // Round the point opposite the sun from the observer (on sunlit cloud only): the heiligenschein, a brightening of
  // the clouds toward it, and the glory, coloured rings about it. At night that point lies inside the moon's shadow,
  // so they show only when it is near the shadow's rim (evening and morning): a Brocken spectre on the giant.
  rgb = backscatter(rgb, r, lit);

  // Lightning (only while a flash is lit anywhere). Its position follows the clouds: the storms' turning (both copies
  // blended, so it never jumps), the eddies and the drift.
#ifdef LAB_NO_LIGHTNING
  if (false) {
#else
  if (uFlashing > 0.) {
#endif
    vec2 lightningScale = vec2(uLightningSize) / vec2(uCloudSize);
    vec2 base = vec2(fract(u + drift / TAU) * float(uLightningSize.x) - .5,
                     clamp((v + lift / PI) * float(uLightningSize.y) - .5, 0., float(uLightningSize.y - 1)))
              + mix(shift.zw, shift.xy, churnWeight) * lightningScale;
    // Parallax: a light at depth d below the tops shows displaced along the line of sight's slant, in lightning texels.
    vec2 slantFlat = vec2(dot(r, eastward), dot(r, northward));
    vec2 slant = slantFlat / max(-dot(r, n), .3);
    slant *= min(1., FLASH_MAX_SLANT / max(length(slant), 1e-5));
    float tall = .5 * TERMINATOR_REACH * TERMINATOR_REACH;
    vec2 arcPerTexel = vec2(TAU / float(uLightningSize.x) * max(cos(latitude), .08), PI / float(uLightningSize.y));
    // Each layer's displacement (lightning texels), softly capped at FLASH_MAX_SHIFT of arc.
    vec2 arcShift = tall * slant;
    float arcLength = length(arcShift);
    vec3 shifts = arcLength * FLASH_DEPTHS;
    shifts = FLASH_MAX_SHIFT * shifts / (shifts + FLASH_MAX_SHIFT) / max(arcLength, 1e-6);
    vec2 deepAt = base + arcShift * shifts.x / arcPerTexel;
    float deep = .5 * flashRing(deepAt, .55 * FLASH_RADII.x, 0., 0) + .5 * flashRing(deepAt, FLASH_RADII.x, .52, 0);
    vec2 middleAt = base + arcShift * shifts.y / arcPerTexel;
    float middle = .4 * flashSmooth(middleAt).y + .6 * flashRing(middleAt, FLASH_RADII.y, .26, 1);
    vec2 topAt = base + arcShift * shifts.z / arcPerTexel;
    vec4 top = flashSmooth(topAt);
    // Thin cloud lets the light through; tall tops block the sharp light but their edges catch it (backlit rims).
    float thin = 1. - height;
    float rim = smoothstep(.01, .06, length(slope)) * height;
    vec3 tint = clamp(cloud * 1.8, 0., 1.4);
    vec3 glow = tint * min(1., deep) * .8
              + mix(FLASH_COLOUR, tint, .4) * min(1., middle) * (.35 + .65 * thin)
              + FLASH_COLOUR * min(1., top.z) * (1.2 * pow(thin, 1.2) + rim + .25);
    // The bolts, at the top layer's depth: white-hot, in a sheath of the flash colour, a little muffled under tall tops.
    if (uBolting > 0.) {
      float bolt = bolts(topAt, texelsPerPixel * float(uLightningSize.y) / float(uCloudSize.y));
      glow += mix(FLASH_COLOUR, vec3(1.3), min(1., bolt)) * min(2., bolt) * BOLT_GAIN * (.55 + .45 * thin);
    }
    rgb += FLASH_GAIN * glow;
  }
  return rgb;
}

// The Alsos's old-growth canopy (2026-11-30, docs/design-plans/2026-11-30-alsos-machedatos.md step 4), drawn per pixel
// on the forested ground: packed crowns (a cellular pattern, CROWN_M across), each a dome lit on its sunward side, dark
// gaps between them where loam and moss show, finer leaf clumps on each crown, drifting patches of deep green,
// blue-green and mossy olive, and now and then a pale old crown. Each layer fades into its mean once it is smaller
// than a pixel, so far forest is an even, slightly darkened green rather than speckle.
const float CROWN_M = 14.;
const vec3 FOREST_DEEP = vec3(.12, .26, .13);
const vec3 FOREST_BLUE = vec3(.10, .24, .22);
const vec3 FOREST_OLIVE = vec3(.26, .29, .12);
const vec3 FOREST_OLD = vec3(.42, .44, .30);
const vec3 FOREST_GAP = vec3(.035, .045, .028);
const vec3 FOREST_CONIFER = vec3(.11, .23, .20);
const vec3 FOREST_ASPEN = vec3(.30, .36, .15);
vec3 forestTilt = vec3(0.);
// The night sky's light on the forest, from straight above (step 7): dim, cool blue-green.
const vec3 NIGHT_SKY = vec3(.075, .11, .13);
// The forest floor's glowing moss and the lichen on the crowns' lower sides, by night (step 7): their light, set by
// forestCanopy for the pixel (forestGlow) and added in main where the night is dark enough.
const vec3 MOSS_GLOW = vec3(.43, .60, .565);
const vec3 FOXFIRE = vec3(.42, .72, .62);   // the witching days' foxfire: a cool, soft sea-glass green
const vec3 LICHEN_GLOW = vec3(.435, .365, .57);
vec3 forestGlow = vec3(0.);
// How bare the forest is where the ray met it (0–1; forestCanopy): the land's relief shows through more in winter.
float forestBare = 0.;

float forestHash(vec2 p) {
  p = fract(p * vec2(.1031, .1030));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x);
}

const float CANOPY_M = 34.;   // the tallest crowns above the forest floor
// The march's depth (m; it was set above the near giant firs, removed 2026-12-10, and kept so the canopy's look holds).
const float MARCH_M = 64.;

// Leaf clusters about "size" across: (the cluster's dome 0–1 here, falling to 0 in the crevices between; its hash), and
// the offset from its centre over its radius in out (for the light).
vec2 leafCluster(vec2 m, float size, out vec2 offset) {
  vec2 cell = floor(m / size);
  float best = 1e9, id = 0.;
  offset = vec2(0.);
  for (int j = -1; j <= uOne; j++)
    for (int i = -1; i <= uOne; i++) {
      vec2 c = cell + vec2(i, j);
      vec2 centre = (c + vec2(forestHash(c + 3.1), forestHash(c + 8.9))) * size;
      vec2 d = (m - centre) / (size * .75);
      float dist = dot(d, d);
      if (dist < best) { best = dist; id = forestHash(c + 1.7); offset = d; }
    }
  return vec2(clamp(1. - best, 0., 1.), id);
}

// The canopy's height (m) over point m, read from the baked canopy (FOREST_BAKE: the crowns rendered once into two
// textures when the forest is first drawn, near ±1 km at 1 m per texel, far ±6 km at 6 m): the height interpolated
// between texels, the crown's info from the nearest. info: x the crown's hash, y its species * 2 + (1 for a big crown),
// zw its offset from its centre over its radius. 0 (the floor) outside the baked area.
uniform sampler2D uCanopyNear, uCanopyFar;
vec4 canopyTexel(bool nearBake, ivec2 t) {
  t = clamp(t, ivec2(0), ivec2(${CANOPY_BAKE_SIZE - 1}));
  return nearBake ? texelFetch(uCanopyNear, t, 0) : texelFetch(uCanopyFar, t, 0);
}
float canopyHeight(vec2 m, out vec4 info) {
  float extent = max(abs(m.x), abs(m.y));
  bool nearBake = extent < ${CANOPY_NEAR_HALF.toFixed(1)} - 2.;
  if (!nearBake && extent > ${CANOPY_FAR_HALF.toFixed(1)} - 12.) { info = vec4(0.); return 0.; }
  float perTexel = nearBake ? ${CANOPY_NEAR_M.toFixed(2)} : ${CANOPY_FAR_M.toFixed(2)};
  float halfSpan = nearBake ? ${CANOPY_NEAR_HALF.toFixed(1)} : ${CANOPY_FAR_HALF.toFixed(1)};
  vec2 t = (m + halfSpan) / perTexel - .5;
  vec2 cell = floor(t), f = t - cell;
  ivec2 base = ivec2(cell);
  vec4 a = canopyTexel(nearBake, base), b = canopyTexel(nearBake, base + ivec2(1, 0));
  vec4 c = canopyTexel(nearBake, base + ivec2(0, 1)), d = canopyTexel(nearBake, base + ivec2(1, 1));
  float height = mix(mix(a.r, b.r, f.x), mix(c.r, d.r, f.x), f.y) * ${CANOPY_BAKE_TOP.toFixed(1)};
  vec4 nearest = f.y < .5 ? (f.x < .5 ? a : b) : (f.x < .5 ? c : d);
  float packed = floor(nearest.g * 255. + .5);
  info = vec4((mod(packed, 32.) + .5) / 32., floor(packed / 32.), (nearest.ba - .5) / .4);
  return height;
}

// The canopy through the solar year (Alsos seasons step 6, 2026-12-10): a broadleaf's (or aspen's) colour and (w) how
// leafy it is (0 bare – 1 full) on day d of the solar year (its own date: the real one shifted per crown, per patch and
// by height). Bare until Selason's red bud haze, Auxesis's pale green-up deepening to the summer colour by Koralloessa,
// dulling through the harvests, Phyllokrypta's autumn colour, browning and thinning in Omichlokrypta, bare again.
vec4 leafSeason(vec3 summer, float d, vec3 autumn, vec3 bare) {
  d = mod(d, 365.);
  vec3 c = mix(bare, vec3(.36, .15, .11), smoothstep(40., 52., d));
  float leaf = .12 * smoothstep(40., 52., d);
  c = mix(c, vec3(.40, .50, .18), smoothstep(54., 66., d));
  leaf = mix(leaf, .6, smoothstep(54., 66., d));
  c = mix(c, vec3(.24, .42, .15), smoothstep(68., 90., d));
  leaf = mix(leaf, 1., smoothstep(68., 90., d));
  c = mix(c, summer, smoothstep(100., 170., d));
  c = mix(c, summer * vec3(1.3, 1.12, .75), smoothstep(245., 290., d));
  c = mix(c, autumn, smoothstep(292., 308., d));
  c = mix(c, vec3(.33, .22, .13), smoothstep(318., 332., d));
  leaf = mix(leaf, .45, smoothstep(320., 336., d));
  c = mix(c, bare, smoothstep(334., 348., d));
  leaf = mix(leaf, 0., smoothstep(334., 350., d));
  return vec4(c, leaf);
}
const vec3 BARE_BROADLEAF = vec3(.22, .19, .16), BARE_ASPEN = vec3(.46, .45, .41), ASPEN_GOLD = vec3(.78, .6, .12);
// A broadleaf's autumn colour by its pick (0–1): red, orange or yellow.
vec3 autumnColour(float pick) {
  return pick < .3 ? vec3(.56, .11, .07) : (pick < .65 ? vec3(.64, .30, .06) : vec3(.62, .49, .09));
}
// Just the leafiness of leafSeason (0 bare – 1 full), cheaply, for the march.
float leafiness(float d) {
  d = mod(d, 365.);
  float leaf = mix(mix(.12 * smoothstep(40., 52., d), .6, smoothstep(54., 66., d)), 1., smoothstep(68., 90., d));
  return mix(mix(leaf, .45, smoothstep(320., 336., d)), 0., smoothstep(334., 350., d));
}
// Winter crowns (Alsos seasons, 2026-12-10): what of a bare crown is solid at a point (m; info as canopyHeight):
// 0 a hole, 1 a twig clump, 2 a limb or the trunk. The trunk and five to seven limbs radiating from it (curving a
// little), and clumps of twigs between, as columns through the crown (they depend on the place alone, so the march's
// coarse steps can't skip through them); bareness (0–1) opens the rest. Conifers are always solid.
const vec3 FOREST_LIMB = vec3(.26, .235, .225), FOREST_LITTER = vec3(.21, .15, .11), FOREST_SNOW = vec3(.86, .88, .92);
// fp: the pixel's footprint (m): limbs stay at least about a pixel wide and the fine twigs fade, so neither speckles.
float crownSolid(vec2 p, vec4 info, float bareness, float fp) {
  if (bareness <= 0. || floor(info.y / 2.) == 1.) return 1.;
  float rr = length(info.zw);
  if (rr < .07) return 2.;
  float limbs = 5. + floor(info.x * 3.);
  float a = fract(atan(info.w, info.z) / 6.2832 * limbs + info.x * 5.3 + rr * .35);
  float across = abs(a - .5) / limbs * 6.2832 * rr * CROWN_M * .5;
  if (across < max(mix(.55, .16, rr), min(fp * .3, .35))) return 2.;
  float fine = 1. - smoothstep(.12, .35, fp);
  float twig = (.6 * noise(p / .55 + info.x * 31.) + .4 * mix(.5, noise(p / .2 - info.x * 17.), fine));
  return twig >= bareness * .74 ? 1. : 0.;
}

// The canopy's colour at a ground hit, and (in forestTilt) how the crowns tilt the surface. r: the view ray; depth: the
// hit's horizontal distance (km); mapped: the map's colour there (a hint of the region's greenness).
vec4 forestCanopy(vec3 r, float depth, vec3 normal, vec3 mapped, float valley) {
#ifdef LAB_NO_CANOPY
  return vec4(mapped, 1.);
#endif
  float horizontal = max(length(r.xy), 1e-4);
  vec2 m = r.xy / horizontal * depth * 1000.;
  // A pixel's footprint on the ground (m): wider at a grazing view (the geometric mean of across and along).
  float footprint = depth * 1000. * uPixel * inversesqrt(max(-r.z / length(r), .02));

  // Drifting patches of colour across the forest, and a broad light and dark mottling.
  float patchA = noise(m / 160. + 3.1), patchB = noise(m / 95. - 7.4);
  vec3 tone = mix(mix(FOREST_DEEP, FOREST_BLUE, smoothstep(.35, .7, patchA)), FOREST_OLIVE, smoothstep(.55, .85, patchB) * .8);
  float mottle = .8 + .4 * noise(m / 55. + 11.);
  // The season (uSeason.x, the day of the solar year). The ground's height (km from the pillar's foot) sets a lead:
  // in spring the green climbs from the valleys (high crowns lag), in autumn the colour comes down from the ridges
  // (high crowns lead); and each patch keeps its own date, so whole hillsides turn together, unevenly.
  float elevation = r.z / horizontal * depth + ${(ALSOS_TOWER.floorKm + EYE_KM).toFixed(5)}
    + ${(surfaceTerrainStyles.alsos.curvature ?? 1).toFixed(2)} * depth * depth / (2. * 6371.);
  float lead = clamp(elevation, -.6, 1.) * 30. * (2. * smoothstep(150., 210., uSeason.x) - 1.);
  float patchDay = uSeason.x + lead + (patchA - .5) * 12.;
  float winter = max(smoothstep(330., 350., uSeason.x), 1. - smoothstep(45., 70., uSeason.x));
  // Blossom in Anthoessa; rime on the crowns on cold foggy mornings (uSeason.y).
  float blossom = smoothstep(136., 142., uSeason.x) * (1. - smoothstep(156., 164., uSeason.x));
  vec3 summerTone = tone;   // the crowns start from this; the far average (tone) takes the season below
  vec4 farSeason = leafSeason(tone, patchDay, autumnColour(patchB), vec3(.27, .22, .25));
  // The far average: broadleaves about two thirds of it, conifers (darker in winter) the rest; bare, the floor shows
  // through (leaf litter, or snow: uSeason.z), and the winter green gathers in the valley bottoms (hemlock coves).
  float patchBare = 1. - farSeason.w;
  vec3 floorColour = mix(mix(FOREST_GAP, FOREST_LITTER, patchBare), FOREST_SNOW, uSeason.z * .85);
  tone = mix(tone * mix(1., .82, winter), farSeason.rgb * (.85 + .15 * farSeason.w), .68);
  tone = mix(tone, floorColour, .35 * patchBare);
  tone = mix(tone, FOREST_CONIFER * .9, valley * winter * .55);
  tone = mix(tone, FOREST_SNOW * .9, uSeason.z * (.15 + .3 * patchBare));
  forestBare = patchBare;
  tone = mix(tone, vec3(.75, .62, .66), blossom * .06);
  tone = mix(tone, vec3(.74, .79, .85), uSeason.y * .45);

  // Crowns, in depth: the ray steps down into the canopy's height field (parallax occlusion) until it meets a crown or
  // the floor, so crowns hide what lies behind them, gaps are holes, and the surface shifts with the view. Shown while
  // crowns are larger than a few pixels; faded to the average below that.
  float crownShown = 1. - smoothstep(.25, .7, footprint / CROWN_M);
  bool marched = crownShown > 0.;
  vec3 albedo = tone * mottle * .7;   // the far average: crowns, shaded sides, shadows and gaps together
  forestTilt = vec3(0.);
  forestGlow = vec3(0.);
  // The ground's slope under the hit (its rise per metre east and north, from the vista's normal): the crowns are
  // draped on it (step 2 of the Alsos seasons plan, 2026-12-10), the canopy's heights measured above the slope's plane
  // rather than level ground, so the march neither enters too early on a slope facing the view nor too late on one
  // falling away (which streaked the crowns on the hills).
  vec2 grade = -normal.xy / max(normal.z, .3);
  if (crownShown > 0.) {
    vec3 dir = r / length(r);
    // How fast the ray closes on the slope's plane, per unit of its length.
    float sink = max(-dir.z + dot(grade, dir.xy), .01);
    // Where the view grazes, the canopy is flattened (scale) so the march spans at most a few crowns: ten steps over
    // hundreds of metres skipped whole crowns and smeared them into streaks.
    float scale = min(1., 70. * sink / MARCH_M);
    float depthM = MARCH_M * scale;
    // Horizontal metres per metre of descent along the ray, and the ray's entry at the canopy's top.
    vec2 across = dir.xy / sink;
    vec2 entry = m - across * depthM;
    vec4 info;
    float t = 1.;   // fraction of the descent from the top (0) to the floor (1)
    float previous = 0.;
    // Winter: bare crowns are mostly holes (crownSolid), shown only where a pixel is finer than a twig clump; each
    // crown bare by its own date.
    float porous = 1. - smoothstep(.7, 1.8, footprint);
    bool through = true;
    for (int k = 1; k <= (14) * uOne; k++) {
      float f = float(k) / 14.;
      vec2 p = entry + across * depthM * f;
      float height = scale * canopyHeight(p, info);
      if (height >= depthM * (1. - f)) {
        float bare = porous * (1. - leafiness(patchDay + (forestHash(vec2(info.x * 37.1, info.y + 11.)) - .5) * 12.
                                              + (floor(info.y / 2.) == 2. ? 6. : 0.)));
        if (crownSolid(p, info, bare, footprint) > 0.) { t = f; through = false; break; }
      }
      previous = f;
    }
    // Refine between the last step above and the first below.
    float lo = previous, hi = t;
    for (int k = 0; k < (3) * uOne; k++) {
      float mid = .5 * (lo + hi);
      vec2 p = entry + across * depthM * mid;
      bool solid = scale * canopyHeight(p, info) >= depthM * (1. - mid);
      if (solid && !through) {
        float bare = porous * (1. - leafiness(patchDay + (forestHash(vec2(info.x * 37.1, info.y + 11.)) - .5) * 12.
                                              + (floor(info.y / 2.) == 2. ? 6. : 0.)));
        solid = crownSolid(p, info, bare, footprint) > 0.;
      }
      if (solid) hi = mid; else lo = mid;
    }
    vec2 at = entry + across * depthM * hi;
    float here = canopyHeight(at, info);
    // How far below its crown's top the ray landed (m): on a crown's side, which falls into the understorey's dark.
    float below = max(0., here - depthM * (1. - hi) / scale);

    float floorHit = 1. - smoothstep(.5, 3., here);
    // Through a bare crown to the floor.
    if (through && marched) floorHit = 1.;

    // Shadows: a few steps toward the sun from where the ray landed; a taller crown in the way shades it.
    float shadow = 0.;
    vec2 sunFlat = uSun.xy;
    float sunAcross = length(sunFlat);
#ifdef LAB_NO_CANOPY_SHADOW
    if (false) {
#else
    if (uSun.z > 0. && sunAcross > 1e-3) {
#endif
      vec2 toward = sunFlat / sunAcross;
      // The sun's ray rises above the slope's plane, not level ground.
      float rise = uSun.z / sunAcross - dot(grade, toward);
      vec4 unused;
      // Steps lengthening from 4 m to about 48 m, so the giants' shadows reach across the canopy.
      for (int k = 1; k <= (6) * uOne; k++) {
        float s = 4. * float(k) * (1. + .3 * float(k));
        float there = canopyHeight(at + toward * s, unused);
        shadow = max(shadow, smoothstep(0., 4., there - (here + s * rise)));
      }
    }

    // Bare crowns cast thin shadows.
    shadow *= mix(.35, 1., farSeason.w);
    float dome = clamp(1. - dot(info.zw, info.zw), 0., 1.);
    float big = mod(info.y, 2.), species = floor(info.y / 2.);
    vec3 own = summerTone * (.8 + .4 * forestHash(vec2(info.x * 91.7, info.y + 3.)));
    // The species' colours: conifers darker blue-green, aspens a lighter yellow-green.
    vec3 speciesTone = species == 1. ? FOREST_CONIFER : FOREST_ASPEN;
    own = mix(own, speciesTone * (.85 + .3 * forestHash(vec2(info.x * 17.3, 5.))), species > 0. ? .65 : 0.);
    own = mix(own, FOREST_OLD, big * (species == 0. ? 1. : 0.) * step(.96, info.x) * .6);
    // The crown's season: its own date about a week either side of its patch's.
    float crownPick = forestHash(vec2(info.x * 37.1, info.y + 11.));
    float crownDay = patchDay + (crownPick - .5) * 12.;
    float leafy = 1.;
    if (species == 0.) {
      vec4 season = leafSeason(own, crownDay, autumnColour(crownPick), BARE_BROADLEAF);
      own = season.rgb; leafy = season.w;
    } else if (species == 2.) {
      vec4 season = leafSeason(own, crownDay + 6., ASPEN_GOLD * (.9 + .2 * crownPick), BARE_ASPEN);
      own = season.rgb; leafy = season.w;
    } else own *= mix(1., .82, winter);
    // Leaf texture: clusters about a metre across, each a small dome lit on its sunward side, with dark crevices between
    // and a fine grain. On a crown's side the texture wraps around the crown and runs down it (laid flat on the ground
    // it stretched into stripes there).
    float wall = smoothstep(.5, 2.5, below);
    vec2 aroundCrown = vec2(atan(info.w, info.z) * CROWN_M * .55, below);
    vec2 leafAt = mix(at, aroundCrown + info.x * 53., wall);
    vec2 leafOffset;
    // Leaf size by species: broadleaf clusters about 1.1 m, conifer tufts about .55 m, aspen leaves about .7 m.
    float leafSize = species == 1. ? .55 : (species == 2. ? .7 : 1.1);
    vec2 leaf = leafCluster(leafAt, leafSize, leafOffset);
    float leafShown = 1. - smoothstep(.3, .75, footprint / leafSize);
    float grain = noise(leafAt / .3 + 5.);
    float leaves = (.5 + .5 * leaf.x) * (.8 + .4 * leaf.y) * (.85 + .3 * grain);
    // Conifers: branch whorls radiating from the leader. Aspens: leaves that quake, shimmering on wall-clock time.
    // Conifers: stacked skirts of branches, tiered by height down the cone and its sides, with only a hint of the
    // branches radiating from the leader (strong radiating stripes running down the steep cone read as a cactus's ribs).
    if (species == 1.) leaves *= (.5 + .5 * smoothstep(.1, .55, fract((here - below) / 2.4 + info.x * 3.)))
                               * (.92 + .08 * sin(atan(info.w, info.z) * 22. + info.x * 40.));
    if (species == 2.) leaves *= 1. + leafy * (.24 * sin(uChurnSeconds * (5. + 4. * leaf.y) + leaf.y * 60.) - .12);
    float clumps = mix(.8, leaves, leafShown);
    // Bare crowns: a fine tangle of twigs instead of leaf clusters.
    float twigs = noise(leafAt / .16 + info.x * 13.);
    clumps = mix(mix(.75, .5 + .65 * twigs, leafShown), clumps, leafy);
    // Lower crowns sit in the gloom of their taller neighbours.
    float gloom = .5 + .5 * smoothstep(0., CANOPY_M, here);
    // Bare crowns are no domes: their shading flattens.
    float bareCrown = 1. - leafy;
    vec3 crownColour = own * clumps * mix((.6 + .4 * dome) * gloom * exp(-below / 7.), .8, bareCrown);
    // Past where the march opens bare crowns (porous < 1: the pixel wider than a twig clump), the holes it no longer
    // draws, and their limbs, are blended in as colour: the lit floor seen through them, at the same share of the
    // crown, so near and far average alike and no line shows where one hands over to the other (it moved with the
    // field of view). The holes' share: crownSolid's twig threshold against its noise, less the limbs.
    vec3 floorSeen = mix(FOREST_GAP, floorColour, max(patchBare, bareCrown));
    float holes = .85 * smoothstep(.2, .8, bareCrown * .74);
    float drawnHoles = .85 * smoothstep(.2, .8, bareCrown * porous * .74);
    crownColour = mix(crownColour, FOREST_LIMB * .8, .3 * bareCrown * (1. - porous));
    crownColour = mix(crownColour, floorSeen, max(0., holes - drawnHoles));
    // What a bare crown's ray met: a limb or the trunk (bark), or a twig clump; snow lies on them.
    float part = crownSolid(at, info, porous * (1. - leafy), footprint);
    if (part == 2. && leafy < 1.) crownColour = mix(crownColour, FOREST_LIMB * (.85 + .3 * twigs), 1. - leafy);
    crownColour = mix(crownColour, FOREST_SNOW * (.6 + .4 * dome), uSeason.z * (part == 2. ? .6 : .35) * (1. - leafy));
    // Conifers hold snow on their tops.
    if (species == 1.) crownColour = mix(crownColour, FOREST_SNOW * (.7 + .3 * dome), uSeason.z * dome * .5);
    // Anthoessa's blossom: white and pink flecks on about three crowns in ten.
    if (species == 0. && blossom > 0. && crownPick > .7) {
      float fleck = smoothstep(.7, .85, noise(leafAt / .35 + info.x * 7.)) * leafShown;
      crownColour = mix(crownColour, mix(vec3(.92, .9, .88), vec3(.9, .62, .72), fract(crownPick * 7.)) * (.6 + .4 * dome),
                        fleck * blossom * .85);
    }
    // Rime on the crowns' tops.
    crownColour = mix(crownColour, vec3(.8, .85, .9) * (.7 + .3 * dome), uSeason.y * dome * .65);
    vec3 near = mix(crownColour, floorSeen, floorHit) * (1. - .7 * shadow);
    albedo = mix(albedo, near * mottle, crownShown);
    // The light follows the canopy's real surface: its slope from two more samples where the ray landed (so lobes,
    // lumps and clumps catch the sun and shade like foliage), or outward on a crown's side; leaf clusters tilt it more.
    vec4 unusedInfo;
    float e = max(.35, footprint);
    float hx = canopyHeight(at + vec2(e, 0.), unusedInfo), hy = canopyHeight(at + vec2(0., e), unusedInfo);
    vec3 surfaceNormal = normalize(vec3(-(hx - here) / e, -(hy - here) / e, 1.));
    vec3 sideNormal = normalize(vec3(info.zw, .35));
    vec3 canopyNormal = normalize(mix(surfaceNormal, sideNormal, wall) + vec3(leafOffset * .5, 0.) * leafShown);
    // A bare crown's dome doesn't shade like foliage either.
    canopyNormal = normalize(mix(canopyNormal, vec3(0., 0., 1.), .75 * bareCrown));
    forestTilt = (canopyNormal - vec3(0., 0., 1.)) * crownShown * (1. - floorHit);
    // The glow, seen only through the gaps (the floor) and low on the crowns' sides: mottled patches of moss a few
    // metres across, brightening and dimming in slow ripples that wander across the floor, and sparse flecks of lichen.
    // The witching days (uSeason.w, Alsos seasons step 7): the moss gives way to foxfire, snakes of it weaving through
    // the floor (the half-way contour of a warped noise: meandering lines about 20 cm wide), coming and going in
    // stretches, each brighter or dimmer; blended to their average where a pixel is wider than a line. Rotten limbs of
    // the bare crowns glow faintly.
    float witch = uSeason.w;
    float mossPatch = smoothstep(.42, .72, noise(at / 3.5 + 1.3)) * (.45 + .55 * noise(at / .9 - 4.));
    if (witch > 0.) {
      vec2 q = at / 7.;
      q += 1.2 * (vec2(noise(q * .5 + 3.1), noise(q * .5 - 8.4)) - .5);
      float snake = 1. - smoothstep(.012, .045, abs(noise(q) - .5));
      float stretch = smoothstep(.35, .62, noise(at / 23. + 4.4)) * (.35 + .65 * noise(at / 11. - 2.7));
      float snakes = mix(snake, .08, smoothstep(.12, .45, footprint)) * stretch * 4.8;
      mossPatch = mix(mossPatch, snakes, witch);
    }
    float ripple = .5 + .5 * sin(noise(at / 14. + 2.) * 11. + dot(at, vec2(.045, .03)) - uChurnSeconds * .5);
    // Ordinary nights: small flecks low on the crowns' sides (flecks finer than a pixel blend to their average share,
    // or they speckle).
    float lichenFleck = mix(smoothstep(.68, .9, noise(leafAt / .45 + 7.)), .12, smoothstep(.15, .5, footprint));
    float lichen = lichenFleck * wall * smoothstep(2., 8., below);
    // The witching days: the lichen's purple pulses in waves passing from tree to tree (timed by each crown's centre,
    // so a tree lights whole): fronts about 80 m apart, every 12 s, bent and ragged by noise.
    vec2 crownCentre = at - info.zw * CROWN_M * (.35 + .25 * big);
    float wavePhase = dot(crownCentre, vec2(.6, .8)) / 80. * 6.2832 + noise(crownCentre / 90. + 2.2) * 9. + crownPick * .8
                    - uChurnSeconds * ${(2 * Math.PI / 12).toFixed(6)};
    float lichenPulse = pow(max(0., sin(wavePhase)), 6.);
    // Then the lichen grows in soft patches about 2 m across over each crown (placed by position on the crown, not by
    // the leaf texture, and blended to their average where a pixel is wider than about a metre), and as a wave passes
    // the whole crown glows too, shaped by its dome, so a tree flares as one shape. Both follow the crown the ray is in,
    // not whether it met a twig, a hole or the floor (the bare crowns' porosity speckled the flecks).
    if (witch > 0.) {
      float lichenPatch = mix(smoothstep(.35, .75, noise(at / 2.2 + crownPick * 13.)), .4, smoothstep(.6, 1.6, footprint));
      float witchLichen = lichenPatch * (.5 + .5 * dome) * (.6 + 1.6 * lichenPulse) + dome * 1.1 * lichenPulse;
      // Near the crown's top: faded with depth below it (the bare crowns' twig columns have tall sides, which lit
      // evenly read as a city of violet pillars), and faint on the floor seen through the holes.
      witchLichen *= mix(exp(-below / 6.), .3, floorHit);
      lichen = mix(lichen, witchLichen, witch);
    }
    // Waking through twilight, patch by patch: each patch comes on at its own depth of the sun below the horizon
    // (sine 0 to .2, about 0° to 12°), fading up over a few degrees.
    float dusk = -uSun.z;
    float waking = noise(at / 9. + 6.4);
    float awake = smoothstep(waking * .16 - .01, waking * .16 + .05, dusk);
    float lichenAwake = smoothstep(.06, .2, dusk);
    forestGlow = (mix(MOSS_GLOW, FOXFIRE, witch) * mossPatch * (.35 + .65 * ripple) * floorHit * awake
      + LICHEN_GLOW * lichen * (.7 + .3 * ripple) * lichenAwake
      + FOXFIRE * witch * .15 * (part == 2. ? 1. : 0.) * smoothstep(.55, .8, noise(at / 2.1 + 3.3)) * lichenAwake) * crownShown;
  }
  // Foxfire far off, where crowns are too small to march: a faint green over the forest, most in the valleys.
  forestGlow += FOXFIRE * uSeason.w * (.3 + .7 * valley) * smoothstep(.4, .75, patchA) * .018 * (1. - crownShown)
              * smoothstep(.06, .2, -uSun.z);
  return vec4(albedo, 1.);
}

// Will-o'-the-wisps (the witching days, Alsos seasons step 7): steady pale lights hovering about 7 m over the low
// ground, breathing slowly and drifting a dozen metres about their places over a minute or two (too slow and steady
// to be fireflies). As the fireflies: the ray's crossing of their layer (above this pixel's ground, taken as level),
// the 3×3 cells of WISP_CELL m around it, one wisp in a few cells. Each a core at least about a pixel across and a
// wide halo, dimmed only gently when smaller than a pixel. Every period divides CLOCK_WRAP. Only over low ground (the
// pixel's ground well below the pillar's foot): a wisp over a valley is seen against ground some way behind it, often
// the far slope, so gating on the valley-bottom measure hid all but a few near ones.
const vec3 WISP_LIGHT = vec3(.55, .95, .85);
const float WISP_CELL = 45.;
vec3 willOWisps(vec3 r, float groundKm) {
  vec3 dir = r / length(r);
  float horizontal = length(dir.xy);
  float ground = r.z / max(length(r.xy), 1e-4) * groundKm + ${(ALSOS_TOWER.floorKm + EYE_KM).toFixed(5)}
    + ${(surfaceTerrainStyles.alsos.curvature ?? 1).toFixed(2)} * groundKm * groundKm / (2. * 6371.);
  float low = 1. - smoothstep(-.14, -.05, ground);
  if (dir.z > -.002 || horizontal < 1e-4 || low <= 0.) return vec3(0.);
  float fall = -dir.z / horizontal;
  float layer = -fall * groundKm * 1000. + 7.;
  float s = -layer / fall;
  if (s <= 0.) return vec3(0.);
  vec2 along = dir.xy / horizontal;
  vec2 base = floor(along * s / WISP_CELL);
  float t = uChurnSeconds;
  vec3 glow = vec3(0.);
  for (int j = -1; j <= uOne; j++)
    for (int i = -1; i <= uOne; i++) {
      vec2 c = base + vec2(i, j);
      float h = forestHash(c * 1.37 + 91.1);
      if (h > .035) continue;   // rare: about one in a 250 m square of low ground
      float h2 = forestHash(c + 3.7), h3 = forestHash(c - 55.1);
      vec2 wander = 12. / WISP_CELL * vec2(sin(t * ${(2 * Math.PI / 112).toFixed(6)} * (1. + floor(h2 * 3.)) + h * 40.),
                                          cos(t * ${(2 * Math.PI / 168).toFixed(6)} * (1. + floor(h3 * 2.)) + h2 * 23.));
      vec3 at = vec3((c + .5 + wander) * WISP_CELL, layer + 3. * sin(t * ${(2 * Math.PI / 80).toFixed(6)} + h3 * 9.));
      float away = length(at);
      vec3 toward = at / away;
      if (dot(toward, dir) <= 0.) continue;
      float angle = length(cross(toward, dir));
      float size = 2.4 / away;
      float shown = max(size, uPixel * 1.3);
      float breathe = .75 + .25 * sin(t * ${(2 * Math.PI / 24).toFixed(6)} + h * 30.);
      float seen = sqrt(min(1., size / shown));
      glow += WISP_LIGHT * breathe * (1.6 * exp(-pow(angle / shown, 2.)) * seen + .22 * exp(-angle / (shown * 5.)) * seen);
    }
  // Faint lights: gone by a few kilometres (there, cells of low ground crowd the view by the thousand).
  return glow * low * (1. - smoothstep(2000., 4500., s));
}

// Fireflies (Alsos, step 7): blinking points drifting a few metres above the treetops near the pillar. The ray's
// crossing of their layer (about 22–36 m above its ground, taken as level) is found; the 3×3 cells of 5 m around it
// may each hold one firefly, wandering about its cell on wall-clock time and blinking on and off. Each is a soft
// point at least about a pixel across, dimmer when it is smaller than that. groundKm: the ray's ground (horizontal km).
const vec3 FIREFLY = vec3(1., .95, .45);
const float FIREFLY_CELL = 5.;
vec3 fireflies(vec3 r, float groundKm) {
#ifdef LAB_NO_FIREFLIES
  return vec3(0.);
#endif
  vec3 dir = r / length(r);
  float horizontal = length(dir.xy);
  if (dir.z > -.005 || horizontal < 1e-4) return vec3(0.);
  float fall = -dir.z / horizontal;
  float groundZ = -fall * groundKm * 1000.;
  float layer = groundZ + 29.;
  float s = -layer / fall;
  if (s <= 0. || s > 450.) return vec3(0.);
  vec2 along = dir.xy / horizontal;
  vec2 base = floor(along * s / FIREFLY_CELL);
  float t = uChurnSeconds;
  vec3 glow = vec3(0.);
  for (int j = -1; j <= uOne; j++)
    for (int i = -1; i <= uOne; i++) {
      vec2 c = base + vec2(i, j);
      float h = forestHash(c + 17.3);
      if (h > .3) continue;
      float h2 = forestHash(c + 41.9), h3 = forestHash(c - 8.2);
      vec2 wander = .38 * vec2(sin(t * (.21 + .2 * h2) + h * 40.), cos(t * (.17 + .2 * h3) + h2 * 23.));
      vec3 at = vec3((c + .5 + wander) * FIREFLY_CELL, layer + 12. * (h3 - .5) + 1.5 * sin(t * .5 + h * 9.));
      float away = length(at);
      vec3 toward = at / away;
      float ahead = dot(toward, dir);
      if (ahead <= 0.) continue;
      float angle = length(cross(toward, dir));
      float size = .09 / away;
      float shown = max(size, uPixel * .8);
      // Blinking: a slow pulse on, then dark for a while.
      float blink = pow(max(0., sin(t * (.55 + .5 * h2) + h3 * 60.)), 8.);
      glow += FIREFLY * blink * exp(-pow(angle / shown, 2.)) * min(1., size / shown) * 1.6;
    }
  return glow * (1. - smoothstep(320., 450., s));
}

// Aurora footprint glow on the disc (phase 8 Task 3): a Gaussian in angle from the footpoint.
vec3 footprint(vec3 n, vec3 foot) {
  float angle = acos(clamp(dot(n, foot), -1., 1.));
  float glow = exp(-pow(angle / .05, 2.));
  // The splash: a hot core and a wider, fainter ring of light spreading round it.
  float splash = uFootFlash * (1.8 * exp(-pow(angle / .035, 2.)) + .9 * exp(-pow(angle / (.05 + .05 * uFootFlash), 2.)));
  return AURORA_COLOR * uAuroraI * 1.6 * (glow + splash) + vec3(1.) * uAuroraI * .25 * uFootFlash * exp(-pow(angle / .025, 2.));
}

#ifdef CLOUDS
// Theoria's sea of clouds (2026-11-30, docs/design-plans/2026-11-30-theoria-hypsiste.md): a lumpy deck below km under
// the eye, curving up with distance as the diorama's ground does, its top billowing up to amplitude km (puffs about
// size km across, domain-warped, with sparse towering billows up to towers km more). The ray is marched through
// the billows' height down to the deck's base; a billow it meets is lit from its own slope (bright sunlit tops, blue
// shadowed troughs, warm at a low sun); where it slips through a gap to the base, the ground below shows faintly
// through. Terrain standing above the deck (the range's peaks, the summit's bulk) hides it.
const float DECK_BELOW = ${RIM_CLOUDS.below.toFixed(2)};
const float DECK_AMPLITUDE = ${RIM_CLOUDS.amplitude.toFixed(2)};
const float DECK_SIZE = ${RIM_CLOUDS.size.toFixed(2)};
const float DECK_TOWERS = ${RIM_CLOUDS.towers.toFixed(2)};
const float DECK_GAPS = ${RIM_CLOUDS.gaps.toFixed(2)};
const vec3 DECK_HAZE = vec3(${RIM_CLOUDS.haze.map(v => v.toFixed(2)).join(", ")});
const float DECK_BOWL = ${(-(surfaceTerrainStyles.rim.curvature ?? 1) / (2 * 6371)).toExponential(6)};
// Where the ray (rise per km across) meets the surface z0 + DECK_BOWL·d² (km across; the stable root).
float deckCross(float rise, float z0) {
  return -2. * z0 / (sqrt(max(rise * rise - 4. * DECK_BOWL * z0, 0.)) - rise);
}
// The cloud masses (no billows: swelling and towering heaps read as odd humps): sheets of fairly even thickness
// (DECK_AMPLITUDE), thinning only at their feathered edges, with holes and channels between (tens of km). The whole
// pattern drifts as a mass, slowly bending as it goes (its domain warp drifting too), so fields of cloud move, part
// and merge. Coordinates moving with the masses (deckFlow), for the surface texture to ride along.
vec2 deckFlow(vec2 p) {
  float t = uChurnSeconds;
  return p / DECK_SIZE + vec2(t * .03, -t * .017);
}
float deckHeight(vec2 p, float footprint) {
  float t = uChurnSeconds;
  vec2 q = deckFlow(p);
  vec2 c = q / 3.6;
  c += (vec2(noise(c * 1.3 + 2.4 + t * .004), noise(c * 1.3 - 8.1 - t * .003)) - .5) * .9;
  float edge = noise(q * .9 + 4.2) * .6 + noise(q * 2.1 - 1.3) * .4 * (1. - smoothstep(.3, 1., footprint / DECK_SIZE * 2.1));
  float cover = smoothstep(DECK_GAPS - .08, DECK_GAPS + .3, noise(c + 5.5) * .8 + edge * .2);
  // Bumpy, cumulus-like tops (rounded lumps a few km across, riding with the masses, never swelling in place), so
  // the light finds sunlit flanks and shadowed hollows on them.
  vec2 b = q * 1.5;
  b += (vec2(noise(b * .5 + 6.1), noise(b * .5 - 2.8)) - .5) * 1.1;
  // Rounded lumps only (a finer octave made the tops crunchy).
  float lumps = noise(b) * .8 + noise(b * 1.9 + 3.) * .2 * (1. - smoothstep(.3, 1., footprint / DECK_SIZE * 3.));
  float round_ = smoothstep(.2, .85, lumps);
  return cover * DECK_AMPLITUDE * (.55 + .6 * round_ * round_ * (3. - 2. * round_));
}
// The sheets' surface texture (0–1), moving with them: soft wisps and streaks at a few scales, for the light only.
float deckTexture(vec2 p, float footprint) {
  vec2 q = deckFlow(p) * 2.6;
  vec2 warp = vec2(noise(q * .6 + 1.7), noise(q * .6 - 3.9)) - .5;
  q += warp * 1.2;
  float fade = 1. - smoothstep(.3, 1., footprint / DECK_SIZE * 6.);
  // Broad, soft wisps only (the finest layer read as grit).
  return noise(q * .7) * .7 + noise(q * vec2(1.6, .9) + 5.) * .3 * fade;
}
// The density (0–1) at p, above km over the deck's base: cloud fills the column up to the clouds' height, its top
// thinning out softly over about a kilometre (no hard surface: hard tops read as salt piles).
float deckDensity(vec2 p, float above, float footprint) {
  // None at all where the sheets are absent (a thin film at the base there showed in the gaps as grainy haze).
  float h = deckHeight(p, footprint);
  return smoothstep(-2., .5, h - above) * smoothstep(-.5, .3, above) * smoothstep(0., 1.2, h);
}
// The deck as a soft slab: the ray samples the density at points through it (each pixel's points offset a little, so
// the steps don't terrace), building up opacity; each sample is lit by how much cloud lies toward the sun; light that
// gets through the whole slab meets a thin fog floor. Returns (colour, opacity).
// Theoria's own shadow (2026-11-30, low-sun effects step 1): whether sunlight reaching the point (horizontal km from
// the eye; height km relative to the eye) passes through the summit's mass, modelled as the measured profile (about
// 1.3 km down at 1 km out, 5 km at 10 km, then plunging) plus the crest along 60°, falling slowly. 0–1, softened.
// At a low sun it lays a long, pointed shadow across the cloud sea away from the sun.
float massifTop(vec2 at) {
  float d = length(at);
  float top = -1.3 * pow(max(d, .01), .55) - 70. * smoothstep(9., 30., d);
  float along = dot(at, vec2(.866, .5)), across = dot(at, vec2(-.5, .866));
  if (along > 0.) top = max(top, -(1.3 * pow(max(along, .01), .55) + .12 * along) - pow(abs(across) / (1.5 + along * .08), 2.) * 6.);
  return top;
}
float theoriaShadow(vec2 at, float z) {
  vec2 sunFlat = uSun.xy;
  float flatLength = length(sunFlat);
  if (flatLength < 1e-3 || uSun.z > .5) return 0.;
  vec2 toward = sunFlat / flatLength;
  float rise = uSun.z / flatLength;
  // Along the sunward line, densely around where it passes closest to the summit (spread over the whole line, the
  // samples stepped over the narrow summit cone, so the shadow's tip, which must reach the glory at the point opposite
  // the sun, was missing), and out along it for the crest.
  float closest = max(dot(-at, toward), 0.);
  float shade = 0.;
  for (int k = 0; k < 11 * uOne; k++) {
    float offset = float(k - 5);
    float sAt = max(closest + sign(offset) * offset * offset * 1.2, 0.);
    vec2 q = at + toward * sAt;
    shade = max(shade, smoothstep(-.4, .6, massifTop(q) - (z + rise * sAt)));
  }
  return shade;
}

// The glory (2026-11-30, low-sun effects step 2): looking straight down-sun onto the cloud sea, the pillar's shadow at
// the point opposite the sun, ringed by small rainbow halos (blue inside, red outside, repeating fainter outward).
// The real shadow would be a speck at this distance; it is drawn about a degree tall, as a Brocken spectre seems far
// larger than life: a column with the wider gallery on top, standing on the point (the eye's own shadow, at the
// gallery) and reaching down toward the shadow of the tower's foot. Returns (light to add, how much to darken).
vec4 glory(vec3 r) {
#ifdef LAB_NO_GLORY
  return vec4(0.);
#endif
  vec3 anti = -uSun;
  float sunUp = smoothstep(-.02, .06, uSun.z);
  float angle = acos(clamp(dot(r, anti), -1., 1.)) * 57.29578;   // degrees from the point opposite the sun
  if (angle > 9. || sunUp <= 0.) return vec4(0.);
  // The rings: three orders, hue running blue to red outward within each.
  vec3 rings = vec3(0.);
  for (int k = 0; k < 3 * uOne; k++) {
    float radius = 1.6 + float(k) * 1.55, width = .55 + float(k) * .12;
    float x = (angle - radius) / width;   // −1 inside edge, +1 outside
    float band = exp(-x * x * 2.2);
    vec3 hue = clamp(vec3(.5 + 1.2 * x, 1. - abs(x) * 1.3, .5 - 1.2 * x), 0., 1.);
    rings += hue * band * (.42 / (1. + float(k) * .9));
  }
  rings += vec3(1., .97, .9) * .22 * exp(-angle * angle / .9);   // a bright core around the shadow
  // The pillar's shadow, in the view's own up and across around the point.
  vec3 upAxis = normalize(vec3(0., 0., 1.) - anti * anti.z);
  vec3 acrossAxis = normalize(cross(anti, upAxis));
  float u = dot(r - anti, acrossAxis) * 57.29578, v = dot(r - anti, upAxis) * 57.29578;
  float gallery = step(abs(u), .42) * step(-.16, v) * step(v, .1);
  float column = step(abs(u), .16) * step(-1.3, v) * step(v, 0.);
  float plinth = step(abs(u), .26) * step(-1.42, v) * step(v, -1.28);
  float figure = max(gallery, max(column, plinth));
  return vec4(rings * sunUp, figure * .75 * sunUp);
}

// Low-sun effects step 4, the terminator crossing the clouds: the sun's height as seen from a point of the deck (km
// from the eye): lower than from the summit (the deck lies far below it), and lower still the further it lies away
// from the sun, so as the sun sinks the line between day and night sweeps across the cloud sea toward the summit.
float deckSun(vec2 at) {
  vec2 sunFlat = uSun.xy;
  float flatLength = max(length(sunFlat), 1e-3);
  return uSun.z + dot(at, sunFlat / flatLength) * .0011 - .035;
}
// The colour of sunlight at a given sun height: white high up, gold, then crimson at the very last, then none.
vec3 lowLight(float sunZ) {
  vec3 colour = mix(vec3(1., .36, .22), vec3(1., .72, .46), smoothstep(.0, .07, sunZ));
  colour = mix(colour, vec3(1., .98, .94), smoothstep(.07, .3, sunZ));
  return colour * smoothstep(-.012, .02, sunZ);
}

vec4 cloudDeck(vec3 r, float hitKm) {
#ifdef LAB_NO_DECK
  return vec4(0.);
#endif
  float horizontal = max(length(r.xy), 1e-4);
  vec2 along = r.xy / horizontal;
  float rise = r.z / horizontal;
  float top = deckCross(rise, -DECK_BELOW + DECK_AMPLITUDE + DECK_TOWERS);
  float base = deckCross(rise, -DECK_BELOW);
  if (top >= hitKm || top < 0.) return vec4(0.);
  float end = min(base, hitKm);
  float footprint = top * uPixel / max(-r.z / length(r), .05);
  float lowSun = 1. - smoothstep(.04, .35, uSun.z);
  float sunUp = smoothstep(-.06, .04, uSun.z);
  vec3 sunLight = mix(vec3(1., .98, .94), vec3(1., .7, .46), lowSun) * sunUp;
  vec3 shade = mix(vec3(.4, .48, .6), vec3(.36, .34, .48), lowSun) * (.07 + .9 * uDay);
  vec3 toSun = normalize(vec3(uSun.xy, max(uSun.z, .05)));
  // A fixed random offset per pixel (changing it every frame fizzed like static; an interleaved pattern hatched).
  float jitter = forestHash(gl_FragCoord.xy * 1.37 + 11.);
  vec3 colour = vec3(0.);
  float through = 1.;
  const float STEPS = 16.;
  float stride = (end - top) / STEPS;
  // The slab's thickness along the ray, in km, sets how dense each step is.
  float sigma = .5;
  for (int k = 0; k < 16 * uOne; k++) {
    float d = top + (float(k) + jitter) * stride;
    vec2 p = along * d;
    float above = rise * d - (-DECK_BELOW + DECK_BOWL * d * d);
    float density = deckDensity(p, above, footprint);
    if (density < .01) continue;
    float alpha = 1. - exp(-density * sigma * min(stride, 6.));
    // Light: how much cloud lies a couple of km toward the sun; tops and sunlit flanks glow, the insides go blue.
    // Looking further toward the sun, gently: light wraps around the lumps (short, strong, it gave every lump a crisp
    // shadow).
    float toward = deckDensity(p + toSun.xy * 3.5, above + toSun.z * 3.5, footprint);
    float lit = exp(-toward * 1.6) * (.6 + .55 * smoothstep(0., DECK_AMPLITUDE, above));
    // The surface texture: brighter wisps and darker streaks on the tops, riding with the sheets.
    lit *= .72 + .56 * deckTexture(p, footprint);
    // The sunlight where this sample is (deckSun), so the terminator crosses the deck.
    vec3 here = lowLight(deckSun(p)) * (1.15 - .15 * lowSun);
    vec3 sample_ = shade + here * lit * (.25 + .95 * uDay + .45 * lowSun * sunUp) * (1. - .85 * theoriaShadow(p, rise * d));
    colour += through * alpha * sample_;
    through *= 1. - alpha;
    if (through < .03) break;
  }
  // A milky haze below the clouds (DECK_HAZE: how far under the deck's base, and its opacity's range), over the gaps
  // as well as under the sheets, its opacity drifting between thin and thick in broad, slow patches.
  // Anything the ray reaches under the deck's base gets it, even ground standing up between the base and the haze
  // (a lowland hill showed there unveiled, streaked by its compressed slopes).
  float hazeAt = min(deckCross(rise, -DECK_BELOW - DECK_HAZE.x), hitKm);
  if (base < hitKm || hazeAt < hitKm) {
    vec2 q = along * hazeAt / (DECK_SIZE * 5.) + vec2(uChurnSeconds * .014, uChurnSeconds * .009);
    float swell = noise(q + 3.3) * .65 + noise(q * 2.2 - vec2(uChurnSeconds * .022, 0.) - 1.7) * .35;
    float milk = mix(DECK_HAZE.y, DECK_HAZE.z, smoothstep(.25, .75, swell));
    float hazeShadow = theoriaShadow(along * hazeAt, rise * hazeAt);
    colour += through * milk * mix(shade * 1.15, lowLight(deckSun(along * hazeAt) - .01) * .7 * (1. - .8 * hazeShadow) + shade * .4, .55);
    through *= 1. - milk;
  }
  float coverage = 1. - through;
  if (coverage < .002) return vec4(0.);
  float haze = 1. - exp(-top * .004);
  return vec4(mix(colour / coverage, uSkyColor + uLowColor * .4, haze * .85), coverage);
}

// The Teratourgeion's plume (2026-11-30): its real summit is about 7,900 km away at bearing 96°, far below the horizon,
// so the column is placed by hand on that bearing, rising from behind the horizon: in the view's own angles (bearing,
// and elevation above the dipped horizon), widening as it rises, leaning downwind and spreading at its top into a
// flattened smear; dark ash churning upward on wall-clock time, its sunward side lit, glowing dull orange at its base
// by night. Returns (colour, opacity).
const vec4 PLUME = vec4(${RIM_PLUME.bearing.toFixed(2)}, ${RIM_PLUME.height.toFixed(2)}, ${RIM_PLUME.base.toFixed(2)}, ${RIM_PLUME.top.toFixed(2)});
const float PLUME_LEAN = ${RIM_PLUME.lean.toFixed(2)};
vec4 plume(vec3 r) {
#ifdef LAB_NO_PLUME
  return vec4(0.);
#endif
  float deg = 57.29578;
  float bearing = atan(r.x, r.y) * deg;
  float up = (asin(clamp(r.z, -1., 1.)) - asin(clamp(uSeaHorizon, -1., 1.))) * deg;   // degrees above the horizon
  float height = PLUME.y;
  if (up < -.5 || up > height * 1.5) return vec4(0.);
  float h = clamp(up / height, 0., 1.5);
  // The column's centre leans downwind with height; its width grows, then the top spreads into a smear.
  float centre = PLUME.x + PLUME_LEAN * pow(h, 1.6);
  float across = bearing - centre;
  across -= 360. * floor((across + 180.) / 360.);
  float spread = smoothstep(.55, 1.05, h);
  // The top spreads into a broad smear, further downwind than up-wind.
  float width = mix(PLUME.z, PLUME.w, smoothstep(0., .8, h)) + PLUME.w * 3.2 * spread * (.75 + .25 * sign(across));
  float t = uChurnSeconds;
  // Churning ash rising: noise across the column and up it, scrolled upward.
  // In plain degrees across, not scaled by the width (stretched with it, the spreading top came out combed into
  // streaks): the puffs keep their roundness as the plume opens out.
  vec2 q = vec2(across * 1.5, up * 1.1 - t * .12);
  q += (vec2(noise(q * .6 + 3.), noise(q * .6 - 7.)) - .5) * 1.5;
  float churn = noise(q) * .5 + noise(q * 2.3 + 5.) * .3 + noise(q * 4.7 - 2.) * .2;
  // Billowing edges: the column's width wanders with the churn.
  float profile = exp(-pow(across / max(width * (.75 + .5 * churn), .05), 2.) * 1.6);
  float vertical = smoothstep(-.5, .1, up) * (1. - smoothstep(1.05, 1.45, h));
  // The top smear thins out into a flattened sheet.
  float smear = mix(1., smoothstep(.0, .3, 1.4 - h) * .8, spread);
  float density = clamp(profile * vertical * smear * (.55 + .9 * churn), 0., 1.);
  float alpha = smoothstep(.08, .6, density);
  if (alpha < .002) return vec4(0.);
  // Lit on its sunward side.
  float sunBearing = atan(uSun.x, uSun.y) * deg;
  float toward = sunBearing - centre;
  toward -= 360. * floor((toward + 180.) / 360.);
  float side = clamp(across / max(width, .05), -1., 1.) * sign(toward);
  // Its upper parts stay in sunlight after the sun has set here (they stand far higher), lit red from below.
  float plumeSun = uSun.z + .05 * h;
  float sunUp = smoothstep(-.012, .03, plumeSun);
  vec3 ash = vec3(.2, .17, .15) * (.25 + .75 * uDay);
  vec3 tint = mix(vec3(1., .42, .22), vec3(1., .87, .74), smoothstep(.0, .12, plumeSun));
  vec3 lit = vec3(.62, .54, .46) * tint * sunUp * (.3 + .7 * smoothstep(-.6, .8, side)) * (.6 + .4 * churn);
  vec3 colour = ash + lit * (.55 + .45 * uDay);
  // A dull orange glow at its base by night.
  float night = 1. - smoothstep(0., .3, uDay);
  colour += night * vec3(.9, .35, .1) * exp(-max(up, 0.) / (height * .12)) * (.5 + .5 * churn) * profile;
  // Haze toward the horizon, where it rises from.
  colour = mix(colour, uSkyColor + uLowColor * .6, .35 * exp(-max(up, 0.) / (height * .25)));
  return vec4(colour, alpha * .92);
}
#endif

#ifdef CITY
// The Teratourgeion's memorial city (2026-11-30, docs/design-plans/2026-11-30-teratourgeion.md step 3), drawn on the
// red mountain (material 3) as a pattern in the mountain's own coordinates: how far up (its distance from the centre,
// over its radius) and how far around. Terraces along the contours, each a lit flat top over a shadowed facade with
// rows of dark apertures; every sixth a broad pale avenue set with metal that glints in the sun; switchback ramps
// zig-zagging between terraces. Each part fades to its average once smaller than a pixel. Returns the colour, and in
// cityTilt how the terraces tilt the surface for the light.
const vec2 CITY_CENTRE = vec2(${(TERA.range * Math.sin(TERA.bearing * Math.PI / 180)).toFixed(4)}, ${(TERA.range * Math.cos(TERA.bearing * Math.PI / 180)).toFixed(4)});
const float CITY_RADIUS = ${TERA.radius.toFixed(3)};
const float CITY_HEIGHT = ${TERA.height.toFixed(3)};
// The steepest slope of the mountain's profile (km up per km across), with a margin, for mountainHit's steps.
const float CITY_STEEPEST = ${(() => { let m = 0; for (let i = 0; i < 4000; i++) { const d = i / 4000, e = 1 / 8000; m = Math.max(m, Math.abs(TERA_PROFILE.shape(d + e) - TERA_PROFILE.shape(d - e)) / (2 * e)) } return (m * TERA.height / TERA.radius * 1.3).toFixed(3) })()};
const float CITY_BASE = ${(-(TOWER.floorKm + EYE_KM)).toFixed(5)};   // the mountain's foot relative to the eye (km)
const float TIERS[${TERA.tiers.length}] = float[${TERA.tiers.length}](${TERA.tiers.map(v => v.toFixed(3)).join(", ")});
const float TIER_LEDGE = ${TERA.ledge.toFixed(4)};
const float TIER_WALL = ${TERA.wall.toFixed(4)};
// The profile's warped distance (sim/terrain.js, the volcano block): held on each tier's ledge, hurried down its wall.
float cityWarp(float d) {
  float w = d;
  for (int k = 0; k < ${TERA.tiers.length} * uOne; k++)
    w += -clamp(d - TIERS[k], 0., TIER_LEDGE) + TIER_LEDGE / TIER_WALL * clamp(d - TIERS[k] - TIER_LEDGE, 0., TIER_WALL);
  return w;
}
// The mountain's height over its foot (0–1) at a fraction d of its radius from the centre, without its ribs and
// roughness (sim/terrain.js volcanoProfile: straight flanks between the tiers' edges).
const vec2 TERA_KNOTS[${TERA_PROFILE.knots.length}] = vec2[${TERA_PROFILE.knots.length}](${TERA_PROFILE.knots.map(([w, h]) => `vec2(${w.toFixed(5)}, ${h.toFixed(5)})`).join(", ")});
float cityShape(float d) {
  float w = cityWarp(d);
  if (w <= ${TERA.caldera.toFixed(3)})
    return TERA_KNOTS[0].y - ${TERA.calderaDepth.toFixed(3)} * (1. - pow(w / ${TERA.caldera.toFixed(3)}, 2.));
  for (int k = 1; k < ${TERA_PROFILE.knots.length} * uOne; k++)
    if (w <= TERA_KNOTS[k].x) {
      vec2 a = TERA_KNOTS[k - 1], b = TERA_KNOTS[k];
      return mix(a.y, b.y, (w - a.x) / max(b.x - a.x, 1e-6));
    }
  return 0.;
}
// A carved rock front in a cell (x across 0–1, y down 0–1, sun the sun's side as −1–1): a pale carved surround (jambs
// and lintel), a tall doorway with a rounded arch and a threshold, its inside darkest at the back with one sunlit
// reveal, and small windows above some. Returns (colour multiplier over the rock, how much is carved front).
// The last front's doorway and window masks, for the lights by night.
float frontDoor = 0., frontWindow = 0.;
vec2 carvedFront(vec2 q, float seed, float sun) {
  float frame = step(.12, q.x) * step(q.x, .88) * step(.08, q.y);
  // The doorway: centred, its arch's top a third of the way down, its foot at the bottom.
  float dx = (q.x - .5) / .13;
  float archTop = .36 + .1 * (1. - sqrt(max(1. - dx * dx, 0.)));
  float door = step(abs(dx), 1.) * step(archTop, q.y);
  // The surround: a band just outside the doorway, and a lintel above it.
  float surround = step(abs(dx), 1.45) * step(archTop - .06, q.y) * (1. - door);
  // Inside: darkest at the back, a sunlit reveal down one jamb.
  float reveal = smoothstep(.55, 1., dx * sign(sun + 1e-3)) * abs(sun);
  float inside = .08 + .14 * reveal + .05 * (1. - smoothstep(.5, 1., q.y));
  // A threshold step at the foot.
  float threshold = step(abs(dx), 1.7) * step(.93, q.y);
  // Windows above some doorways.
  float windows = step(.5, seed) * step(.16, q.y) * step(q.y, .26) * step(.5, fract(q.x * 3. + .5)) * step(.2, q.x) * step(q.x, .8);
  float shade = 1.;
  shade = mix(shade, 1.12, frame);
  shade = mix(shade, 1.3, surround + threshold);
  shade = mix(shade, .22, windows);
  shade = mix(shade, inside, door);
  frontDoor = door * frame;
  frontWindow = windows * frame;
  return vec2(shade, frame);
}
// The city's lights by night (step 4): warm, steady, coming on one by one through dusk and breathing very slowly,
// a memorial, not a bustle. Set by cityCity, added in main after the light.
vec3 cityGlow = vec3(0.);
const vec3 CITY_AMBER = vec3(1., .58, .26);
const vec3 CITY_GOLD = vec3(1., .82, .55);
// How lit one light is now (0–1): awake once the sun is deep enough for it (its own threshold, 0–9° down), breathing.
float cityLamp(float seed) {
  // Spread over the sun's first 17° below the horizon, each switching on crisply, so they come on one by one.
  float awake = smoothstep(seed * .29, seed * .29 + .012, -uSun.z + .005);
  return awake * (.82 + .18 * sin(uChurnSeconds * (.1 + .08 * seed) + seed * 40.));
}
// The mountain's exact outline (sawtooth fix, 2026-11-30): where the line of sight first meets the shader's copy of
// the mountain (horizontal km), or −1. Stepped through the mountain's bounds and refined by halving. The terrain
// grid sawed the near-vertical tier walls along the skyline into steps; this decides the outline instead.
float mountainHit(vec3 r) {
#ifdef LAB_NO_MOUNTAIN_EDGE
  return -2.;
#endif
  float horizontal = max(length(r.xy), 1e-4);
  vec2 along = r.xy / horizontal;
  float rise = r.z / horizontal;
  float a = dot(CITY_CENTRE, along), miss2 = dot(CITY_CENTRE, CITY_CENTRE) - a * a;
  if (miss2 > CITY_RADIUS * CITY_RADIUS) return -1.;
  float half_ = sqrt(CITY_RADIUS * CITY_RADIUS - miss2);
  float s0 = max(a - half_, 0.), s1 = a + half_;
  // Quickly out if the ray passes above the summit.
  if (rise * s0 > CITY_BASE + CITY_HEIGHT * 1.02 && rise >= 0.) return -1.;
  // Steps sized by the gap above the surface over the mountain's steepest slope (CITY_STEEPEST, km up per km across),
  // so no step can pass through a tier wall (sized by the gap alone, steps under a ledge jumped through the wall
  // inward of it, and those pixels fell back to plain hillside), never more than 400 m nor less than 30 m.
  float prev = s0, sAt = s0;
  for (int k = 1; k <= 220 * uOne; k++) {
    float d0 = length(along * sAt - CITY_CENTRE) / CITY_RADIUS;
    float gap = rise * sAt - (CITY_BASE + CITY_HEIGHT * cityShape(d0));
    prev = sAt;
    sAt += clamp(gap / (CITY_STEEPEST + abs(rise)), .03, .4);
    if (sAt > s1) return -1.;
    float d = length(along * sAt - CITY_CENTRE) / CITY_RADIUS;
    if (rise * sAt <= CITY_BASE + CITY_HEIGHT * cityShape(d)) {
      float lo = prev, hi = sAt;
      for (int m = 0; m < 10 * uOne; m++) {
        float mid = .5 * (lo + hi);
        float dm = length(along * mid - CITY_CENTRE) / CITY_RADIUS;
        if (rise * mid <= CITY_BASE + CITY_HEIGHT * cityShape(dm)) hi = mid; else lo = mid;
      }
      return hi;
    }
  }
  // Out of steps (a ray grazing the mountain for kilometres): undecided, so the terrain grid's answer stands.
  return -2.;
}

vec3 cityTilt = vec3(0.);
// The mountain's exact surface direction where the ray met it (the vista's normals vary column by column on the steep
// walls and streaked their light).
vec3 cityNormal = vec3(0., 0., 1.);
vec3 cityCity(vec3 r, float depthKm, vec3 rock) {
#ifdef LAB_NO_CITY_SURFACE
  return rock;
#endif
  cityTilt = vec3(0.);
  cityGlow = vec3(0.);
  float horizontal = max(length(r.xy), 1e-4);
  vec2 along2 = r.xy / horizontal;
  float rise = r.z / horizontal;
  // Where the ray meets the mountain itself, refined near the vista's depth (whose rows quantise depth).
  float lo = depthKm * .8, hi = depthKm * 1.2;
  for (int k = 0; k < 14 * uOne; k++) {
    float mid = .5 * (lo + hi);
    float d = length(along2 * mid - CITY_CENTRE) / CITY_RADIUS;
    if (rise * mid <= CITY_BASE + CITY_HEIGHT * cityShape(d)) hi = mid; else lo = mid;
  }
  float hitKm = hi;
  vec2 rel = along2 * hitKm - CITY_CENTRE;
  float fromCentre = length(rel);
  vec2 outward = rel / max(fromCentre, 1e-4);
  float d = fromCentre / CITY_RADIUS;
  float e = .0015;
  float slope = CITY_HEIGHT * (cityShape(d + e) - cityShape(d - e)) / (2. * e * CITY_RADIUS);
  cityNormal = normalize(vec3(-slope * outward, 1.));
  vec2 toEye = -CITY_CENTRE;
  float eyeAngle = atan(toEye.x, toEye.y);
  // Measured from the line toward the eye (angle × radius slants with height far round the mountain: everything
  // drawn along the contours leaned).
  float angle = atan(rel.x, rel.y);
  float turn = angle - eyeAngle;
  turn -= TAU * floor((turn + PI) / TAU);
  float around = turn * fromCentre;           // km along the contour
  float up = CITY_RADIUS - fromCentre;        // km up from the foot, across the ground
  // The caldera's rim, catching the pit's red light (stronger by night).
  // Only its very lip (spread over the outer cone, it painted the summit as a red disc).
  cityGlow = vec3(1., .2, .07) * .9 * exp(-pow((d - ${TERA.caldera.toFixed(3)}) / .006, 2.)) * (.3 + .7 * (1. - smoothstep(0., .3, uDay)));
  if (up < .05 || d < .11) return rock;
  vec3 view = r / length(r);
  // The mountain's own palette (sim/sites.js volcano colour and top), not the vista's colour: on the steep walls that
  // changed from one vista column to the next and streaked them like a barcode.
  rock = mix(vec3(${TERA.colour.map(v => (v / 255).toFixed(3)).join(", ")}), vec3(${TERA.top.map(v => (v / 255).toFixed(3)).join(", ")}), smoothstep(.8, .1, d));
  float footprint = hitKm * uPixel * inversesqrt(max(abs(dot(view, vec3(outward, 0.))) + .05, .05));
  float sunUp = smoothstep(-.02, .05, uSun.z);
  // The bare mountain: red rock with natural strata and mottling.
  float strata = noise(vec2(angle * 9., d * 70.)) * .6 + noise(vec2(angle * 31., d * 210.)) * .4;
  vec3 colour = rock * (.88 + .24 * strata);
  float shown = 1. - smoothstep(.3, .9, footprint / .12);   // detail about 120 m across
  float fine = 1. - smoothstep(.3, .9, footprint / .035);   // detail about 35 m across
  // The great tiers: which one (if any) this is on, and where on its ledge or wall.
  float ledge = 0., wall = 0., wallV = 0., ledgeU = 0., wallRadius = 1.;
  for (int k = 0; k < ${TERA.tiers.length} * uOne; k++) {
    float into = d - TIERS[k];
    if (into >= 0. && into < TIER_LEDGE) { ledge = 1.; ledgeU = into / TIER_LEDGE; }
    else if (into >= TIER_LEDGE && into < TIER_LEDGE + TIER_WALL) { wall = 1.; wallV = (into - TIER_LEDGE) / TIER_WALL; wallRadius = (TIERS[k] + TIER_LEDGE) * CITY_RADIUS; }
  }
  // Ledges: paved plazas, set with metal domes.
  if (ledge > 0.) {
    colour = mix(colour, rock * vec3(1.25, 1.12, 1.) * (.92 + .08 * strata), .8);
    vec2 cellAt = vec2(around / .3, ledgeU * TIER_LEDGE * CITY_RADIUS / .3);
    vec2 cell = floor(cellAt), inCell = fract(cellAt) - .5;
    float has = step(.55, forestHash(cell + 21.));
    float r2 = dot(inCell, inCell) / .09;
    if (has > 0. && r2 < 1.) {
      vec3 n = normalize(vec3(outward * inCell.y + vec2(outward.y, -outward.x) * inCell.x, sqrt(1. - r2) * .3));
      float glint = pow(max(0., dot(reflect(view, n), uSun)), 30.) * sunUp;
      colour = mix(colour, vec3(.7, .62, .46) * (.6 + .4 * max(dot(n, uSun), 0.)), fine * .9) + glint * vec3(2.2, 1.9, 1.3) * max(fine, .4);
    }
  }
  // Walls: rock-cut fronts with doorways and columns, a metal lip along the top.
  if (wall > 0.) {
    // A fixed grid of cells, each front a varying width centred in its cell (widths chosen per block and used to lay
    // out the cells jumped at every block's edge and left sliver fronts: a barcode).
    // Along the wall by bearing from the eye (scaled to km at the wall's nearest point), so a front's sides stand
    // plumb in the view: the walls slope, and laid out round the mountain the doorways leaned off to the sides.
    vec2 hitAt = along2 * hitKm;
    float fromEye = atan(hitAt.x, hitAt.y) - atan(CITY_CENTRE.x, CITY_CENTRE.y);
    fromEye -= TAU * floor((fromEye + PI) / TAU);
    float wallAround = fromEye * (length(CITY_CENTRE) - wallRadius);
    float cell = floor(wallAround / .4);
    float seed = forestHash(vec2(cell, 7.));
    float width = .45 + .4 * forestHash(vec2(cell, 3.));
    vec2 q = vec2((fract(wallAround / .4) - .5) / width + .5, wallV);
    float sunSide = dot(uSun.xy, vec2(outward.y, -outward.x)) / max(length(uSun.xy), 1e-3);
    vec2 front = carvedFront(q, seed, sunSide) * step(.6, seed) * step(0., q.x) * step(q.x, 1.);
    float fronted = step(.6, seed);
    // Lit doorways and windows; far off, their average.
    float doorLit = cityLamp(forestHash(vec2(cell, 31.))) * step(.15, forestHash(vec2(cell, 17.)));
    // Far off, an even mean (per front, it came out as patchy bars).
    float glowDoor = mix(.035, frontDoor * fronted * doorLit, fine);
    float glowWindow = mix(.008, frontWindow * fronted * doorLit, fine);
    // Lamps along the wall's metal lip, every 150 m.
    float lampX = (fract(wallAround / .15) - .5) * .15, lampY = (wallV - .06) * .3;
    // Pinpoints at least a pixel across, keeping most of their brightness far off (averaged, they vanished).
    float lampW = max(.012, uPixel * .9 * hitKm);
    float lamp = exp(-(lampX * lampX + lampY * lampY) / (lampW * lampW)) * mix(.65, 1., min(1., .012 / lampW))
      * cityLamp(forestHash(vec2(floor(wallAround / .15), 53.)));
    cityGlow += CITY_AMBER * (1.4 * glowDoor + .9 * glowWindow) + CITY_GOLD * 1.6 * lamp;
    colour = rock * .7;
    colour = mix(colour, rock * .7 * front.x, front.y * fine);
    float lip = 1. - smoothstep(.06, .12, wallV);
    float lipGlint = pow(max(0., dot(reflect(view, normalize(vec3(outward * .6, .8))), uSun)), 25.) * sunUp;
    colour = mix(colour, vec3(.74, .64, .45), lip * .85) + lip * lipGlint * vec3(2., 1.7, 1.1);
  }
  // Between the tiers: patches of inbuilt edifices, carved fronts and dark burrow mouths, ending raggedly.
  if (ledge == 0. && wall == 0.) {
    float quarter = smoothstep(.6, .7, noise(vec2(angle * 3.2 + 4., d * 13.)) + .15 * noise(vec2(angle * 14., d * 60.)));
    if (quarter > 0.) {
      float rowH = .14 + .1 * forestHash(vec2(floor(angle * 3.2), floor(d * 13.)));
      float rowAt = up / rowH;
      float along_ = around / .3 + floor(rowAt) * .37;
      float cell = floor(along_);
      float seed = forestHash(vec2(cell, floor(rowAt)));
      float width = .5 + .4 * forestHash(vec2(cell + 9., floor(rowAt)));
      vec2 q = vec2((fract(along_) - .5) / width + .5, fract(rowAt));
      float sunSide = dot(uSun.xy, vec2(outward.y, -outward.x)) / max(length(uSun.xy), 1e-3);
      vec2 front = carvedFront(vec2(q.x, 1. - q.y), seed, sunSide) * step(.55, seed) * step(0., q.x) * step(q.x, 1.);
      colour = mix(colour, colour * front.x, front.y * quarter * fine);
      // Burrow mouths between the fronts.
      vec2 b = vec2(around / .05, up / .05);
      float burrow = step(.88, forestHash(floor(b))) * step(length(fract(b) - .5), .3);
      colour = mix(colour, rock * .12, burrow * quarter * fine * (1. - front.y));
      // Some fronts and burrow mouths glow; far off, a soft glow over the inhabited quarter.
      float frontLit = cityLamp(forestHash(vec2(cell, floor(rowAt) + 71.))) * step(.3, forestHash(vec2(cell, floor(rowAt) + 13.)));
      float burrowLit = cityLamp(forestHash(floor(b) + 5.)) * step(.65, forestHash(floor(b) - 3.));
      float near = mix(.03, (frontDoor + .6 * frontWindow) * step(.55, seed) * frontLit, fine) + mix(.006, burrow * (1. - front.y) * burrowLit, fine);
      cityGlow += CITY_AMBER * 1.3 * near * quarter;
      // Metal bands across some fronts.
      float band = step(.75, seed) * step(.12, q.y) * step(q.y, .18) * front.y;
      float bandGlint = pow(max(0., dot(reflect(view, normalize(vec3(outward * .5, .85))), uSun)), 25.) * sunUp;
      colour = mix(colour, vec3(.72, .63, .46), band * quarter * shown) + band * quarter * bandGlint * vec3(1.8, 1.5, 1.);
    }
    // Fumaroles: sulphur-stained crusts around dark vents, mostly higher up.
    // Small, broken crusts (a few hundred metres), each torn by finer noise, around a dark vent.
    float ventField = noise(vec2(angle * 16. - 2., d * 75.));
    float torn = noise(vec2(angle * 70. + 5., d * 320.));
    float vent = smoothstep(.78, .86, ventField) * smoothstep(.35, .6, torn) * (1. - smoothstep(.45, .75, d));
    float ventCore = smoothstep(.93, .96, ventField) * (1. - smoothstep(.45, .75, d));
    colour = mix(colour, vec3(.8, .74, .42) * (.75 + .25 * strata), vent * .65 * fine);
    colour = mix(colour, rock * .35, ventCore * fine * .8);
  }
  // The grand stair, straight up from the park's path, and three switchback roads zig-zagging up the faces.
  float stairOff = abs(turn) * fromCentre;
  // Narrow, with darker parapet edges and a paler landing every few hundred metres.
  // About 28 m wide, as the processional way that leads to it (sim/sites.js park.way).
  float stair = 1. - smoothstep(.0135, .0155, stairOff);
  float parapet = smoothstep(.0118, .0128, stairOff) * stair;
  float landing = step(.85, fract(up / .35));
  vec3 steps = rock * vec3(1.28, 1.15, 1.02) * (.9 + .1 * step(.5, fract(up / .015))) * (1. + .08 * landing);
  colour = mix(colour, mix(steps, rock * .55, parapet), stair * shown);
  // Paired lamps at each landing up the stair.
  float stairLampY = (fract(up / .35) - .92) * .35, stairLampX = stairOff - .0145;
  float stairW = max(.004, uPixel * .9 * hitKm);
  float stairLamp = exp(-(stairLampX * stairLampX + stairLampY * stairLampY) / (stairW * stairW)) * mix(.65, 1., min(1., .01 / stairW));
  cityGlow += CITY_GOLD * 1.8 * stairLamp * cityLamp(forestHash(vec2(floor(up / .35), 91.)));
  // Two switchback roads, one either side of the stair, climbing in broad zig-zags: legs about 1.6 km side to side,
  // five per radius, 150 m wide, pale stone with a dark cut along the uphill side (so they
  // read as terraces carved into the slope, not paint) and a kerb on the other; where a road meets a tier wall it
  // passes under it; by night lamps every 150 m along it.
  float road = 0., cut = 0., kerb = 0., portal = 0., roadLamp = 0.;
  for (int k = 0; k < 2 * uOne; k++) {
    float side = k == 0 ? -1. : 1.;
    float phase = d * 5. + (side > 0. ? .25 : .75);
    float tri = abs(fract(phase) - .5) * 2.;
    float dPdD = (fract(phase) < .5 ? -1. : 1.) * 5. * 2. * 2.6 * CITY_RADIUS / CITY_RADIUS;   // the leg's slant
    // About 9° round the mountain from the stair either side (the park is so close to the foot that further round
    // they were out of view), zig-zagging 1.6 km side to side.
    float path = side * .16 * fromCentre + (tri - .5) * 1.6;
    float off = around - path;
    float a = abs(off);
    float onRoad = 1. - smoothstep(.09, .1, a);
    float uphill = step(0., off * sign(dPdD));
    road = max(road, onRoad);
    cut = max(cut, uphill * smoothstep(.092, .1, a) * (1. - smoothstep(.1, .13, a)));
    kerb = max(kerb, (1. - uphill) * smoothstep(.092, .1, a) * (1. - smoothstep(.1, .108, a)));
    // Lamps along the middle of the road, every 150 m, pinpoints at least a pixel across.
    float lampX = (fract(around / .15) - .5) * .15, lampY = off;
    float lampW = max(.012, uPixel * .9 * hitKm);
    roadLamp = max(roadLamp, exp(-(lampX * lampX + lampY * lampY) / (lampW * lampW)) * (1. - wall) * (1. - ledge)
      * cityLamp(forestHash(vec2(floor(around / .15), floor(d * 40.) + side * 7.))));
  }
  float open_ = (1. - wall) * (1. - ledge);
  colour = mix(colour, rock * .32, cut * shown * open_);
  colour = mix(colour, rock * .62, kerb * shown * open_);
  colour = mix(colour, vec3(.62, .46, .36) * (.94 + .06 * step(.5, fract(up / .02))), road * shown * open_);
  cityGlow += CITY_GOLD * 1.5 * roadLamp;
  return colour;
}

// The fumes (step 5): vapour from the vents and the summit's ash plume, each a column in the eye's frame (base, height,
// lean), met by the view ray at its closest approach; density across the column, fading up it, churning upward on
// wall-clock time; hidden where the ground is nearer than the column. Returns (colour, opacity).
const vec4 VENTS[${TERA_VENTS.length}] = vec4[${TERA_VENTS.length}](${TERA_VENTS.map(v => "vec4(" + v.map(x => x.toFixed(4)).join(", ") + ")").join(", ")});
const vec2 FUME_WIND = vec2(.55, .35);   // lean per km of rise (east, north)
// Closest approach of the view ray (from the eye, unit dir) to the segment base→top: (distance, along the segment
// 0–1, along the ray km).
vec3 fumeApproach(vec3 dir, vec3 base, vec3 top) {
  vec3 u = top - base;
  float b = dot(dir, u), c = dot(u, u), d = dot(dir, base), e = dot(u, base);
  float denom = max(c - b * b, 1e-6);
  float sAt = clamp((b * d - e) / denom, 0., 1.);
  float tAt = max(dot(dir, base + u * sAt), 0.);
  return vec3(length(dir * tAt - (base + u * sAt)), sAt, tAt);
}
vec4 fumeColumn(vec3 dir, float hitKm, vec3 base, float rise, float width, float seed, float spread) {
  vec3 top = base + vec3(FUME_WIND * rise, rise);
  vec3 a = fumeApproach(dir, base, top);
  float horizontalT = a.z * length(dir.xy);
  if (horizontalT > hitKm + .05) return vec4(0.);
  float w = width * (1. + spread * a.y);
  float across = a.x / w;
  if (across > 2.2) return vec4(0.);
  float t = uChurnSeconds;
  vec2 q = vec2(across * 1.3 + seed * 17., a.y * rise / w * 1.2 - t * .25 / (1. + spread));
  q += (vec2(noise(q * .6 + 3.), noise(q * .6 - 7.)) - .5) * 1.4;
  float churn = noise(q) * .5 + noise(q * 2.3 + 5.) * .3 + noise(q * 5.1 - 2.) * .2;
  // Billowing edges: the column's width wanders with the churn.
  float density = exp(-across * across * 1.4 / (.75 + .5 * churn)) * smoothstep(0., .06, a.y) * (1. - smoothstep(.6, 1., a.y)) * (.45 + .9 * churn);
  return vec4(churn, a.y, density, 0.);
}
vec4 fumeColumnStraight(vec3 dir, float hitKm, vec3 base, vec3 top, float width, float seed, float spread) {
  vec3 a = fumeApproach(dir, base, top);
  if (a.z * length(dir.xy) > hitKm + .05) return vec4(0.);
  float rise = length(top - base);
  float w = width * (1. + spread * a.y);
  float across = a.x / w;
  if (across > 2.2) return vec4(0.);
  float t = uChurnSeconds;
  vec2 q = vec2(across * 1.3 + seed * 17., a.y * rise / w * 1.2 - t * .25 / (1. + spread));
  q += (vec2(noise(q * .6 + 3.), noise(q * .6 - 7.)) - .5) * 1.4;
  float churn = noise(q) * .6 + noise(q * 2.3 + 5.) * .4;
  float density = exp(-across * across * 1.6) * (.45 + .9 * churn);
  return vec4(churn, a.y, density, 0.);
}
vec4 cityFumes(vec3 r, float hitKm) {
#ifdef LAB_NO_FUMES
  return vec4(0.);
#endif
  vec3 dir = r / length(r);
  float sunUp = smoothstep(-.04, .05, uSun.z);
  float night = 1. - smoothstep(0., .3, uDay);
  vec3 colour = vec3(0.);
  float clear = 1.;
  // The vents: pale vapour, sunlit by day, faintly amber from the city by night.
  for (int k = 0; k < ${TERA_VENTS.length} * uOne; k++) {
    vec4 v = VENTS[k];
    vec4 f = fumeColumn(dir, hitKm, v.xyz, .9 + 1.2 * v.w, .07 + .06 * v.w, v.w, 3.);
    float alpha = clamp(f.z * .55, 0., .8);
    if (alpha < .003) continue;
    vec3 vapour = vec3(.86, .85, .82) * (.18 + .8 * uDay + .15 * sunUp * f.x) + CITY_AMBER * .22 * night * (1. - f.y);
    colour += clear * alpha * vapour;
    clear *= 1. - alpha;
  }
  // The summit's ash plume: from the caldera, rising high, widening and leaning; dark, lit sunward, glowing orange
  // from the caldera at its foot by night.
  // It rises straight out of the pit first, wide and heavy (leaning from the ground, it came out of the caldera
  // already slanting off to one side), then bends downwind higher up. Lit red from the pit below.
  vec3 pit = vec3(CITY_CENTRE, CITY_BASE + CITY_HEIGHT * cityShape(0.));
  float rimZ = CITY_BASE + CITY_HEIGHT * cityShape(${TERA.caldera.toFixed(3)});
  vec3 bend = pit + vec3(0., 0., rimZ - pit.z + 7.);
  // Denser and smokier (the user, 2026-12-01): wider, more opaque, darker cores.
  vec4 lower = fumeColumnStraight(dir, hitKm, pit, bend, 2.6, .37, 1.3);
  vec4 upper = fumeColumn(dir, hitKm, bend - vec3(0., 0., 1.5), 30., 5.5, .61, 2.4);
  for (int k = 0; k < 2 * uOne; k++) {
    vec4 f = k == 0 ? lower : upper;
    float height = k == 0 ? f.y * (bend.z - pit.z) : bend.z - pit.z - 1.5 + f.y * 30.;
    float plumeAlpha = clamp(f.z * 1.5, 0., .97);
    if (plumeAlpha < .003) continue;
    vec3 ash = vec3(.17, .14, .13) * (.2 + .8 * uDay) * (.7 + .5 * f.x) + vec3(.55, .47, .4) * sunUp * (.15 + .5 * f.x * f.x) * (.4 + .6 * uDay);
    // The pit's red light on its underside, by day and stronger by night.
    float underlit = exp(-max(height - (rimZ - pit.z), 0.) / 4.) * (.35 + .65 * night);
    ash += vec3(1., .18, .06) * 1.1 * underlit * (.55 + .45 * f.x);
    colour += clear * plumeAlpha * ash;
    clear *= 1. - plumeAlpha;
  }
  // The pit's glow welling up above the rim: a red halo, day and night.
  vec3 toRim = vec3(CITY_CENTRE, rimZ + .6);
  float rimAngle = acos(clamp(dot(dir, normalize(toRim)), -1., 1.));
  float halo = exp(-pow(rimAngle / .045, 2.)) * .8 + exp(-rimAngle / .03) * .5;
  // Air above the pit: hidden by the mountain's face in front of it (painted over the face, it read as a red disc).
  halo *= step(length(toRim.xy) - 1.5, hitKm) * (.35 + .65 * night);
  colour += clear * vec3(1., .2, .07) * halo;
  clear *= 1. - clamp(halo * .4, 0., .5);
  float opacity = 1. - clear;
  return vec4(opacity > 1e-4 ? colour / opacity : vec3(0.), opacity);
}

// The black stone towers (step 6): colossal, in and beyond the hills behind the park, rising from them (their feet
// hidden by the ridges in front). Each rises in stages, narrowing at every setback, to a gold crown band and a
// pyramidal pinnacle; some carry an open lantern stage below the crown. Polished black stone reflecting the sky, with
// shallow vertical ribs and a fine gold inlay at each setback; by night thin lit slits up the faces and the lanterns
// glowing. Found by stepping the line of sight through each tower's bounds and refining by halving (setbacks and a
// pyramid have no simple exact meeting). Returns whether a tower is met before the ground, and its colour in out.
const vec4 BLACK_TOWERS[${TERA_TOWERS.length}] = vec4[${TERA_TOWERS.length}](${TERA_TOWERS.map(t => "vec4(" + t.slice(0, 4).map(x => x.toFixed(4)).join(", ") + ")").join(", ")});
const vec3 BLACK_TOWER_FORM[${TERA_TOWERS.length}] = vec3[${TERA_TOWERS.length}](${TERA_TOWERS.map((t, i) => "vec3(" + [.3 + i * .7, t[4], t[5]].map(x => x.toFixed(3)).join(", ") + ")").join(", ")});   // turn, stages, lantern
const float BLACK_TOWER_FOOT = -2.;   // km relative to the eye: where the stages are measured from (well below the hills)
// The half-width (km) at height z of tower k (its foot half-width w, top zt, stages n); 0 above the pinnacle.
float towerWidth(float z, float w, float zt, float n) {
  float f = (z - BLACK_TOWER_FOOT) / (zt - BLACK_TOWER_FOOT);
  if (f < 1.) {
    float stage = floor(max(f, 0.) * n);
    return w * (1. - .22 * stage) * (1. - .05 * fract(max(f, 0.) * n));
  }
  // Art deco: a stepped crown (three quick setbacks, each half its width tall) and then a slender needle spire.
  float topW = w * (1. - .22 * (n - 1.)) * .95;
  float above = (z - zt) / topW;
  if (above < 1.5) return topW * (.78 - .2 * floor(above / .5));
  if (above < 5.5) return topW * .045 * (1. - (above - 1.5) / 4.4);
  return 0.;
}
bool towerInside(vec3 p, vec4 tw, vec3 form, mat2 rot) {
  vec2 q = rot * (p.xy - tw.xy);
  float hw = towerWidth(p.z, tw.w, CITY_BASE + tw.z, form.y);
  return max(abs(q.x), abs(q.y)) < hw;
}
bool blackTower(vec3 r, float hitKm, out vec3 colour) {
#ifdef LAB_NO_BLACK_TOWERS
  return false;
#endif
  colour = vec3(0.);
  vec3 dir = r / length(r);
  float best = 1e9;
  int which = -1;
  for (int k = 0; k < ${TERA_TOWERS.length} * uOne; k++) {
    vec4 tw = BLACK_TOWERS[k];
    vec3 form = BLACK_TOWER_FORM[k];
    mat2 rot = mat2(cos(form.x), sin(form.x), -sin(form.x), cos(form.x));
    // The bounds: a circle round the widest stage, crossed by the ray (horizontally).
    vec2 c = tw.xy;
    float reach = tw.w * 1.5;
    vec2 d2 = dir.xy / max(length(dir.xy), 1e-5);
    float along = dot(c, d2), miss2 = dot(c, c) - along * along;
    if (miss2 > reach * reach) continue;
    float half_ = sqrt(reach * reach - miss2);
    float s0 = max(along - half_, 0.), s1 = along + half_;   // horizontal km
    float rise = dir.z / max(length(dir.xy), 1e-5);
    float prev = s0;
    for (int j = 0; j <= 20 * uOne; j++) {
      float sAt = mix(s0, s1, float(j) / 20.);
      vec3 p = vec3(d2 * sAt, rise * sAt);
      if (towerInside(p, tw, form, rot)) {
        float lo = prev, hi = sAt;
        for (int m = 0; m < 6 * uOne; m++) {
          float mid = .5 * (lo + hi);
          if (towerInside(vec3(d2 * mid, rise * mid), tw, form, rot)) hi = mid; else lo = mid;
        }
        if (hi < best) { best = hi; which = k; }
        break;
      }
      prev = sAt;
    }
  }
  if (which < 0 || best > hitKm) return false;
  vec4 tw = BLACK_TOWERS[which];
  vec3 form = BLACK_TOWER_FORM[which];
  mat2 rot = mat2(cos(form.x), sin(form.x), -sin(form.x), cos(form.x));
  mat2 back = mat2(cos(form.x), -sin(form.x), sin(form.x), cos(form.x));
  float rise = dir.z / max(length(dir.xy), 1e-5);
  vec2 d2 = dir.xy / max(length(dir.xy), 1e-5);
  vec3 p = vec3(d2 * best, rise * best);
  vec2 q = rot * (p.xy - tw.xy);
  float zt = CITY_BASE + tw.z;
  float hw = max(towerWidth(p.z, tw.w, zt, form.y), 1e-4);
  bool xFace = abs(q.x) > abs(q.y);
  vec2 nLocal = xFace ? vec2(sign(q.x), 0.) : vec2(0., sign(q.y));
  float across = (xFace ? q.y : q.x) / hw;   // −1–1 across the face
  float topW = tw.w * (1. - .22 * (form.y - 1.)) * .95;
  float above = (p.z - zt) / topW;            // crown steps 0–1.5, needle above
  float needle = step(1.5, above);
  vec3 normal = normalize(vec3(back * nLocal, 0.));
  float f = (p.z - BLACK_TOWER_FOOT) / (zt - BLACK_TOWER_FOOT);
  float stageF = fract(f * form.y);
  float sunUp = smoothstep(-.02, .05, uSun.z);
  float night = 1. - smoothstep(0., .3, uDay);
  float awake = cityLamp(fract(float(which) * .37 + .2));
  // Polished black stone: the sky mirrored, a sharp glint of sun.
  vec3 reflected = reflect(dir, normal);
  float fresnel = .05 + .45 * pow(1. - max(dot(-dir, normal), 0.), 4.);
  vec3 skyIn = uSkyColor + uLowColor * exp(-max(0., reflected.z) * 7.);
  float glint = pow(max(dot(reflected, uSun), 0.), 90.) * sunUp;
  colour = vec3(.022, .02, .026) * (.3 + .7 * uDay) + skyIn * fresnel + vec3(1., .95, .85) * glint * 2.5;
  vec3 gold = vec3(.72, .58, .3) * (.25 + .9 * max(dot(normal, uSun), 0.) * sunUp) + vec3(1., .9, .6) * glint * 2.;
  // A pixel across the face, in the face's own units (across: half-widths; up: stages), so thin lines keep at least a
  // pixel's width and dim to match (thinner, they broke into dashes far off).
  // (Seen at an angle, a face is squeezed across: its lines come closer than its width suggests.)
  float pxAcross = uPixel * best / hw / max(abs(dot(dir, normal)), .08);
  // Once its lines are only a pixel or two apart, a face's detail fades to its average glow (drawn apart, they
  // flickered into each other far off).
  float faceDetail = 1. - smoothstep(.12, .35, pxAcross);
  float pxUp = uPixel * best / (zt - BLACK_TOWER_FOOT) * form.y;
  // A line of half-width w at distance x from its centre, widened to a pixel and dimmed to keep its light.
  #define TOWER_LINE(x, w, px) ((1. - smoothstep(max(w, (px) * .7) * .6, max(w, (px) * .7), (x))) * min(1., (w) / max(w, (px) * .7)))
  // Strong verticals: corner piers, slightly paler, edged in gold; two fine gold lines up every stage.
  float aa = abs(across);
  float pier = smoothstep(.8, .84, aa);
  float pierEdge = TOWER_LINE(abs(aa - .82), .03, pxAcross);
  float lines = TOWER_LINE(abs(aa - .4), .025, pxAcross);
  colour = mix(colour, colour * 1.6 + vec3(.012), pier);
  colour = mix(colour, gold, mix(.12, max(pierEdge, lines * (1. - pier)), faceDetail) * (1. - needle));
  // Gold inlay at each setback, and gilded crown steps' edges.
  float inlay = TOWER_LINE(stageF, .025, pxUp) * step(f, 1.) * step(.5, f * form.y);
  float crownEdge = step(0., above) * (1. - needle) * (1. - smoothstep(.0, .06, fract(above / .5)));
  colour = mix(colour, gold, max(inlay, crownEdge));
  colour = mix(colour, gold * .9, needle);
  // The lantern: an open band near the top of the last stage, between the piers.
  // The lantern: most of the last stage open between its corner piers (large enough for its deco grille to read):
  // seven gold mullions, two transoms, and a stepped head rising to the middle, each line at least a pixel wide.
  float lanternStage = form.z * step(1. - 1. / form.y, f) * step(f, 1.);
  float lanternOpen = lanternStage * step(aa, .76) * step(.16, stageF) * step(stageF, .86);
  float slot = fract((across + .76) / 1.52 * 7.);
  float mullion = TOWER_LINE(abs(slot - .5) * 1.52 / 7., .022, pxAcross);
  float transom = max(TOWER_LINE(abs(stageF - .4), .01, pxUp), TOWER_LINE(abs(stageF - .62), .01, pxUp));
  // The head: stepped down from the centre in three steps (a ziggurat of gold bars above the glass).
  float headLine = .86 - .06 * min(floor(aa / .25), 3.);
  float head = step(headLine, stageF);
  float grille = mix(.35 * lanternOpen, max(max(mullion, transom), head) * lanternOpen, faceDetail);
  // Warm glass, brighter toward the bottom, as if lit from within.
  vec3 glass = mix(vec3(.012, .01, .014) + skyIn * .1, vec3(1., .8, .48) * (.6 + .5 * (1. - stageF)), night * awake);
  colour = mix(colour, glass, lanternOpen);
  colour = mix(colour, gold * (1. - .5 * night) + vec3(.35, .22, .08) * night * awake, grille);
  float strip = TOWER_LINE(aa, .07, pxAcross) * step(f, 1.) * (1. - lanternOpen) * step(.04, stageF);
  colour += vec3(1., .84, .55) * mix(.1 * step(f, 1.) * (1. - lanternOpen), strip, faceDetail) * night * awake * (.35 + .9 * f);
  float crownLit = step(0., above) * (1. - needle) * (1. - fract(above / .5));
  colour += vec3(1., .78, .45) * crownLit * night * awake * .55;
  float beacon = needle * smoothstep(5.1, 5.45, above);
  colour += vec3(1., .9, .7) * beacon * night * awake * 2.5;
  float hz = (1. - exp(-best * .009)) * (.24 + .32 * uDay) * .5;
  colour = mix(colour, uSkyColor + uLowColor * .35, hz);
  return true;
}

#endif

// The Teratourgeion's air (2026-12-01): a slightly reddish cast to its sky and haze, the forge's smoke in it.
vec3 farAir(vec3 c) {
  if (!uFarSite) return c;
  return mix(c, c * vec3(1.4, .74, .6) + vec3(.07, .012, 0.) * (.15 + uDay), .7);
}

${OCEAN_GLSL}
${PROJECTION_GLSL}

// The open sky along r, without the sun's disc (handoff 1210–1233): shared by the scene and the Drakon pass's sky map
// (the sea reflects it, gl/ocean.js).
vec3 skyColour(vec3 r) {
  float sunCos = dot(r, uSun);
  float horizon = exp(-max(0., r.z) * 7.);
  float dusk = uBlush * horizon * (.17 + .83 * pow(max(0., sunCos), 5.));
  float glare = exp(-max(0., 1. - sunCos) * uGlareFalloff) * (1. - uCoverage * .94) * .60 * uGlareBrightness;
  vec3 sky = farAir(uSkyColor + uLowColor * horizon + dusk * vec3(.61, .23, .14) + glare * vec3(1., .65, .38));
  // Theoria's high-altitude sky (2026-11-30): darker and deeper overhead, toward violet, and a brighter, narrower band
  // along the horizon, where the view crosses the most air.
  if (uRim) {
    float overhead = smoothstep(.04, .7, r.z);
    sky = mix(sky, sky * vec3(.42, .45, .62), overhead * (.4 + .6 * uDay));
    sky += uLowColor * .3 * exp(-max(0., r.z - uSeaHorizon) * 22.);
    // Low-sun effects step 3: opposite the sinking sun, the planet's shadow rises from the horizon as a blue-grey band,
    // taller as the sun goes down, with the Belt of Venus glowing pink-violet above it; and the summit's own shadow
    // carries on up into the sky as a darker wedge, its tip at the point opposite the sun (above the horizon once the
    // sun has set).
    vec2 antiFlat = -uSun.xy;
    float antiLength = length(antiFlat);
    if (antiLength > 1e-3 && uSun.z < .16) {
      float deg = 57.29578;
      float up = (asin(clamp(r.z, -1., 1.)) - asin(clamp(uSeaHorizon, -1., 1.))) * deg;   // degrees above the horizon
      float facing = dot(normalize(r.xy), antiFlat / antiLength);
      float opposite = smoothstep(-.35, .75, facing);
      float sinking = smoothstep(.16, .02, uSun.z);
      float shadowTop = mix(.5, 14., smoothstep(.06, -.18, uSun.z));
      float inShadow = 1. - smoothstep(shadowTop - 1.5, shadowTop + 1.5, up);
      float belt = exp(-pow((up - shadowTop - 4.) / 4.5, 2.)) * (1. - smoothstep(-.06, -.16, uSun.z));
      float strength = opposite * sinking * smoothstep(-.3, -.12, uSun.z + .1);
      sky = mix(sky, sky * vec3(.55, .6, .78) + vec3(.02, .03, .07), inShadow * strength * .85);
      sky += vec3(.5, .26, .36) * .42 * belt * strength;
      // The summit's shadow in the sky: a wedge narrowing to the point opposite the sun.
      float antiUp = (asin(clamp(-uSun.z, -1., 1.)) - asin(clamp(uSeaHorizon, -1., 1.))) * deg;
      float bearingOff = acos(clamp(facing, -1., 1.)) * deg;
      float half_ = max(antiUp - up, 0.) * .45;
      float wedge = (1. - smoothstep(half_ * .7, half_ + .4, bearingOff)) * step(up, antiUp) * step(0., up);
      sky = mix(sky, sky * vec3(.5, .55, .75), wedge * strength * .6);
    }
  }
  return sky;
}

#ifdef DRAKON_PASS
// The Drakon pass (2026-12-10): this same source with DRAKON_PASS defined compiles to a program that only shades
// Drakon's disc, into a texture the scene then reads (uDisc). Direct3D's compiler (Windows, through ANGLE) took about
// 4 s over Drakon in the plain scene shader and over 13 s in a site variant (its time grows much faster than the
// code), and every variant compiled it again; now it compiles once. Each pixel the scene will read is written here:
// the same conditions as the scene's giant branch (in front of the exact limb, above Theoria's sea horizon, not behind
// terrain; at the Teratourgeion its mountain's exact outline can bring back sky where the grid has a hit, so there it
// is shaded regardless).
// Sky mode (uEnvMode 1, 2026-12-12): the same pass draws the sky map the sea reflects (gl/ocean.js: the upper sky by
// bearing and height, without the sun's disc, whose reflection is the sea's glitter). Not the giant: at Synydron it
// stands near the zenith and its reflection would lie on land (the user: not worth it).
uniform int uEnvMode;
void main() {
  if (uEnvMode == 1) {
    fragColor = vec4(skyColour(envDir(gl_FragCoord.xy / vec2(${ENV_WIDTH}., ${ENV_HEIGHT}.))), 1.);
    return;
  }
  vec2 uv = (gl_FragCoord.xy - .5 * uResolution) * uPixel;
  vec3 r = paniniRay(uv);
  float giantCos = dot(r, uGiant);
  fragColor = vec4(0.);
  if (giantCos <= uGiantLimit || giantCos <= uExactLimb || (uRim && r.z <= uSeaHorizon)) return;
  if (!uFarSite && sampleVista(r).hit) return;
  float miss = max(0., 1. - giantCos * giantCos);
  float intercept = giantCos - sqrt(max(0., uSize * uSize - miss));
  vec3 n = (intercept * r - uGiant) / uSize;
  float limb = clamp(1. + dot(n, r), 0., 1.);
  // One pixel's footprint on the disc, in giant radii (foreshortened toward the limb), then in map texels (latitude).
  float pixelOnDisc = uPixel * intercept / uSize / max(.05, 1. - limb);
  fragColor = vec4(drakonSurface(n, limb, pixelOnDisc * float(uCloudSize.y) / PI, r), 1.);
}
#else
void main() {
  vec2 uv = (gl_FragCoord.xy - .5 * uResolution) * uPixel;
  vec3 r = paniniRay(uv);
  float sunCos = dot(r, uSun);
  float giantCos = dot(r, uGiant);
  float vx = uv.x / uPlane * .51, vy = uv.y / uPlane * .66;
  float vig = 1. - .10 * min(1., vx * vx + vy * vy);

  // A. Terrain (render-map §1.4, handoff 1180–1204).
  VistaHit h = sampleVista(r);
#ifdef CITY
  // The mountain's outline from its exact shape (mountainHit), not the terrain grid's steps.
  if (uFarSite) {
    float m = mountainHit(r);
    // The exact mountain wins wherever it is met (the grid's own rougher copy poked through the walls as stray
    // triangles), unless something else (the park, a nearer hill) stands in front.
    if (m > 0. && (!h.hit || h.material == 3 || h.depth > m)) {
      h.hit = true; h.depth = m; h.material = 3; h.valley = 0.; h.color = vec3(.5, .22, .15);
    } else if (m > -1.5 && m < 0. && h.hit && h.material == 3) {
      // A grid tooth past the true edge: what lies behind it is what the grid shows just above (sky or a farther hill).
      vec3 upward = normalize(vec3(0., 0., 1.) - r * r.z);
      VistaHit behind;
      behind.hit = false;
      for (int k = 1; k <= 8 * uOne; k++) {
        behind = sampleVista(normalize(r + upward * uPixel * 2. * float(k)));
        if (!behind.hit || behind.material != 3) break;
      }
      // Still the grid's mountain above: this is where its foothills merge into the mountain's foot (the grid's copy
      // is wider there than the exact one); draw it as plain hillside, not city (city patterns on it came out as a
      // garbled band where the tiers meet the hills).
      if (behind.hit && behind.material == 3) { behind = h; behind.material = 0; }
      h = behind;
    }
  }
#endif
#ifdef CITY
  {
    vec3 towerColour;
    if (blackTower(r, h.hit ? h.depth : 1e9, towerColour)) { fragColor = vec4(vig * towerColour, 1.); return; }
  }
#endif
  // The heaviest site parts are called once each, here, for every pixel that uses them: Direct3D's compiler copies a
  // function into each place it is called, and these were called from two places (measured 2026-12-10: that cost
  // about 6 s of compiling for Theoria and 4.5 s for the Teratourgeion in Firefox).
#ifdef CLOUDS
  // Theoria's sea of clouds and its glory: over its terrain and over the far ground below its sea horizon. Its plume:
  // over the sky and Drakon above that horizon.
  vec4 deck = vec4(0.), deckHalo = vec4(0.), smoke = vec4(0.);
  if (uRim) {
    if (h.hit || r.z < uSeaHorizon) {
      deck = cloudDeck(r, h.hit ? h.depth : 1e9);
      deckHalo = glory(r) * deck.a;
    } else smoke = plume(r);
  }
#endif
#ifdef CITY
  // The Teratourgeion's fumes: over its terrain and over the open sky (not over Drakon's disc).
  vec4 fume = vec4(0.);
  if (h.hit || giantCos <= uGiantLimit) fume = cityFumes(r, h.hit ? h.depth : 1e9);
#endif
  if (h.hit) {
    // The open sea (gl/ocean.js), where the lab or the site has it on: met exactly on its curved surface, not at the
    // vista texel's depth.
    // Near the island's coast, sea or beach by the exact waterline.
    bool openSea = false;
    if (oceanOn()) {
      vec2 shore = seaShore(r, h.depth, h.material == 1);
      if (shore.y == 1.) { h.material = 1; h.depth = shore.x; }
      else if (shore.y == 0.) { h.material = 0; h.depth = shore.x; h.color = ISLE_SAND; }
      openSea = h.material == 1;
      if (openSea) {
        h.depth = seaDistance(r, h.depth);
        h.normal = vec3(0., 0., 1.);
        h.color = seaBody(r, h.depth);
      }
    }
    // The Alsos forest: crowns over the canopy ground (forestCanopy), which also tilt the surface for the light.
    vec3 groundColour = h.color;
    // Only in the forest variant of this shader (FOREST defined): the forest code is otherwise never called, so the
    // compiler drops it and the other sites never pay for it.
#ifdef CITY
    if (h.material == 3) {
      cityNormal = h.normal;
      groundColour = cityCity(r, h.depth, h.color);
      h.normal = cityNormal;
    }
#endif
#ifdef FOREST
    if (uForest && h.material == 2) {
      vec4 canopy = forestCanopy(r, h.depth, h.normal, h.color, h.valley);
      groundColour = canopy.rgb;
      h.normal = normalize(h.normal + forestTilt);
    }
#endif
    float diffuse = max(0., dot(h.normal, uSun));
#ifdef FOREST
    // Bare winter forest shows the land's shape: its relief shading stronger.
    if (uForest && h.material == 2) diffuse = mix(diffuse, smoothstep(0., .9, diffuse) * 1.15, forestBare);
#endif
    float skylight = .24 * uDay * smoothstep(18., 82., h.depth) + uFarSkylight;
    float light = .14 + .38 * uDay + .46 * uDay * diffuse + skylight;
    // Thinner air at Theoria: less haze over its terrain.
    // Thinner air at Theoria, and less at the Teratourgeion too (its highlands should keep their red).
    float haze = (1. - exp(-h.depth * .009)) * (.24 + .32 * uDay) * (uRim ? .55 : (uFarSite ? .5 : 1.));
    vec3 lit = groundColour * light;
    if (uForest) {
      // The Alsos by night (step 7): instead of the flat grey ambient, a dim, cool light from the sky overhead, so crown
      // tops catch a little and the gaps and crown sides fall to near black.
      float night = 1. - smoothstep(0., .5, uDay);
      float fromAbove = .25 + .75 * pow(max(h.normal.z, 0.), 3.);
      vec3 nightLit = groundColour * NIGHT_SKY * fromAbove;
      lit = mix(lit, nightLit + groundColour * (light - .14), night);
    }
#ifdef FOREST
    // The moss and lichen glow by night, under the haze and mist.
    if (uForest) lit += forestGlow;
#endif
#ifdef CITY
    // The memorial city's lights.
    if (h.material == 3) lit += cityGlow;
#endif
    // Alpenglow (low-sun effects step 4): Theoria's summit keeps the last light after the clouds below have gone into
    // shadow, its snow and rock glowing rose on the faces toward the sunset.
    if (uRim) {
      float glow = smoothstep(-.06, -.005, uSun.z) * (1. - smoothstep(.02, .09, uSun.z)) * (1. - smoothstep(6., 20., h.depth));
      vec3 sunward = normalize(vec3(uSun.xy, .35));
      lit += groundColour * vec3(1., .45, .42) * glow * (.2 + .9 * max(dot(h.normal, sunward), 0.));
    }
    // The sea: its own colour through the surface, the sky reflected and the sun's glitter, hazed like the land.
    if (openSea) lit = seaShade(r, h.depth, lit, light);
    vec3 col = mix(lit, farAir(uSkyColor + uLowColor * .35), haze);
    if (uForest) {
      // Aerial perspective: each ridge paler and bluer than the one in front.
      float aerial = 1. - exp(-h.depth * ${ALSOS_HAZE.toFixed(4)});
      // The sea keeps more of its own darker blue (hazed as fully as the land, the far sea, land and mist all became
      // one pale band at the horizon).
      float aerialGain = h.material == 1 ? .45 : 1.;
      // Thinner air up high: the haze thins over the high peaks (km above the pillar's foot, the diorama's bowl taken
      // out), so Theoria and the high crests keep their rock, snow and shading at a distance.
      float altitude = r.z / max(length(r.xy), 1e-4) * h.depth + ${(ALSOS_TOWER.floorKm + EYE_KM).toFixed(5)}
        + ${(surfaceTerrainStyles.alsos.curvature ?? 1).toFixed(2)} * h.depth * h.depth / (2. * 6371.);
      aerialGain *= mix(1., .35, smoothstep(1., 7., altitude));
      vec3 seaDeep = vec3(.05, .11, .17) * (.35 + .65 * uDay);
      if (h.material == 1) col = mix(col, seaDeep, .6);
      col = mix(col, uSkyColor + uLowColor * .45, aerial * (.5 + .35 * uDay) * aerialGain);
      // The hot months' blue haze (step 5, 2026-12-10; uMistWind.z from the climate, sim/alsos-mist.js): the
      // Smokies' "smoke", a soft blue veil thickening with distance, by day, so each ridge behind is bluer still.
      float blueHaze = uMistWind.z * (1. - exp(-h.depth * ${ALSOS_BLUE_HAZE.toFixed(4)})) * smoothstep(.05, .45, uDay) * aerialGain;
      col = mix(col, mix(uSkyColor, vec3(.34, .5, .76), .7) * (.45 + .55 * uDay), blueHaze * .9);
      // The fog's character (uMistWind.w, the climate's tone): cold (crisp silver-white, a sharp top) or wet (heavy
      // grey low cloud, a soft deep top, a grey veil over the far ridges).
      float cold = max(-uMistWind.w, 0.), wet = max(uMistWind.w, 0.);
      col = mix(col, vec3(.5, .53, .57) * (.25 + .75 * uDay) + uFarSkylight,
                wet * (1. - exp(-h.depth * .08)) * (.25 + .45 * uMist.y) * aerialGain);
      // Valley mist, below the pillar's foot. The hit's height relative to that foot (km), with the diorama's upward
      // curve taken back out (sim/sites.js curvature) so far valleys pool too.
      float across = max(length(r.xy), 1e-4);
      float above = r.z / across * h.depth + ${(ALSOS_TOWER.floorKm + EYE_KM).toFixed(5)}
        + ${(surfaceTerrainStyles.alsos.curvature ?? 1).toFixed(2)} * h.depth * h.depth / (2. * 6371.);
      vec2 where = r.xy / across * h.depth;
      // Rolling (step 4, 2026-12-10), on wall-clock time: the fog's pattern carried on the breeze (uMist.zw, the drift
      // in km; uMistWind.xy, the way it blows, sim/alsos-mist.js), its shapes billowing (a warped domain), its top
      // heaving 20–30 m in slow swells that travel with the wind, so it spills over saddles and sinks back, and
      // tendrils streaming up off its edge along the wind.
      // The billows' warp drifts at under half the body's pace, so the shapes churn as they go rather than slide as
      // one; the fine wisps ride the gusts at about twice it. Detail finer than a vista column (each column has one
      // depth, so finer noise hung off the far ridges in one-column drips) fades out.
      vec2 wind = uMistWind.xy, side = vec2(-wind.y, wind.x);
      float column = h.depth * 6.2832 / float(uVistaSize.x);
      float fine = 1. - smoothstep(.25, .6, column / .07), mid = 1. - smoothstep(.25, .6, column / .15);
      vec2 flow = where - uMist.zw;
      vec2 billowAt = (where - uMist.zw * .4) / .9;
      vec2 billow = vec2(noise(billowAt + 1.3), noise(billowAt - 7.1)) - .5;
      vec2 swirl = flow + billow * .4;
      vec2 gusted = where - uMist.zw * 2.1 + billow * .25;
      // Swells every 48 s (a whole number of them in CLOCK_WRAP, so the wrap doesn't show).
      float heave = sin(uChurnSeconds * ${(2 * Math.PI / 48).toFixed(5)} + noise(swirl / 1.6) * 6.283) * .016
                  + (noise(swirl / .5) - .5) * .03 + (noise(gusted / .15 + 3.) - .5) * .012 * mid;
      float streak = mix(.5, noise(vec2(dot(gusted, wind) / .6, dot(gusted, side) / .07) + 11.), fine);
      above -= heave + .03 * streak * streak * streak * fine;
      // The witching days: the fog creeps up the slopes toward the pillar (up to about 250 m higher near it), in fronts
      // rolling in toward it (a wave about 800 m long every 96 s, ragged), most by night.
      float witchNight = 1. - smoothstep(0., .5, uDay);
      float front = sin(uChurnSeconds * ${(2 * Math.PI / 96).toFixed(6)} + h.depth * ${(2 * Math.PI / .8).toFixed(4)} + noise(swirl / .8) * 2.5);
      above -= uSeason.w * (.6 + .4 * witchNight) * (1. - smoothstep(.4, 4., h.depth)) * (.17 + .07 * front);
      // Pooled by height (far valleys and the mountains' feet), and in the hills' own valleys near at hand, unevenly.
      float valleyPool = h.valley * clamp(.6 + .8 * (noise(swirl / .3 + 9.) - .3), 0., 1.);
      // The fog's top through the day (sim/alsos-mist.js, uMist.x km from the pillar's foot), soft over MIST_SOFT_KM
      // below it; and how much of it shows (uMist.y), the valleys' own pooling with it.
      valleyPool *= uMist.y;
      float pool = max(smoothstep(uMist.x, uMist.x - ${MIST_SOFT_KM.toFixed(4)} * (1. + 1.5 * wet - .5 * cold), above), valleyPool);
      // Treetops poking through where the mist is thin (near its top), crown-sized; faded out with distance before
      // they would shrink to speckle.
      float tops = smoothstep(.55, .8, noise(where / .022 + 5.)) * (1. - smoothstep(3., 9., h.depth));
      pool *= 1. - .75 * tops * (1. - smoothstep(.35, .8, pool));
      // Near at hand too, since the hills (2026-12-10) put valleys close below the pillar; not on the gallery's own
      // crowns.
      float reach = smoothstep(.08, .6, h.depth) * (1. - smoothstep(30., 60., h.depth));
      // Thin and thick in the moving pattern, and torn along the wind at its edge (where it is neither full nor gone).
      float wisp = .55 + .45 * noise(swirl / .7) * (.6 + .4 * mix(.5, noise(gusted / .25 + 4.), mid));
      wisp *= mix(1., .45 + 1.1 * streak, 4. * pool * (1. - pool) * fine);
      wisp = mix(wisp, 1., .45 * wet);   // wet fog: dense and even
      float lowSun = 1. - smoothstep(.06, .4, uSun.z);
      // Not over the sea: it is the lowest ground of all, and pooled full it ran on from the misty valleys unbroken.
      float mist = h.material == 1 ? 0. : clamp(pool * reach * wisp * (.55 + .4 * lowSun + .3 * wet) * uMist.y, 0., .85 + .1 * wet);
      // Cold fog silver-white, keeping a little of the low sun's rose-gold; wet fog grey, under an overcast that
      // takes most of the gold.
      vec3 mistBase = mix(mix(vec3(.66, .71, .78), vec3(.84, .9, .99), cold), vec3(.55, .58, .61), wet);
      vec3 mistLight = mix(mistBase, vec3(.98, .8, .64) * mix(1., 1.05, cold),
                           lowSun * smoothstep(-.04, .08, uSun.z) * (1. - .6 * cold - .8 * wet));
      mistLight *= 1. + .15 * cold - .1 * wet;
      // By night the mist holds a pale blue-grey: often the brightest thing in a moonless forest.
      float mistNight = 1. - smoothstep(0., .5, uDay);
      mistLight = mix(mistLight, vec3(.55, .64, .78), mistNight);
      col = mix(col, mistLight * (.1 + .06 * mistNight + .85 * uDay) + uFarSkylight, mist);
      // The witching days: the fog faintly lit from within, foxfire-green, by night.
      col += FOXFIRE * mist * uSeason.w * mistNight * .05;
#ifdef FOREST
      // Fireflies, waking a little after the moss (the sun 6–14° down).
      // Only in summer (Anthoessa to Sykophoria, by the day of the solar year).
      float fireflyNight = smoothstep(.1, .24, -uSun.z) * smoothstep(132., 150., uSeason.x) * (1. - smoothstep(245., 262., uSeason.x));
      if (fireflyNight > 0.) col += fireflies(r, h.depth) * fireflyNight;
      // The witching days' will-o'-the-wisps, by night.
      float wispNight = uSeason.w * smoothstep(.05, .2, -uSun.z);
      if (wispNight > 0.) col += willOWisps(r, h.depth) * wispNight;
#endif
    }
    if (h.material == 1 && !openSea) {
      float ripple = sin(r.x * h.depth * 22. + r.y * h.depth * 36. + uWeatherPhase);
      float shine = .010 * (.25 + .75 * uDay) * (1. + ripple);
      float back = max(0., 1. - abs(r.z));
      float reflected = .22 * back * back * back * uDay;
      col = mix(col, uSkyColor, reflected) + shine * vec3(.73, .94, 1.);
      // The sun on the water (2026-11-30): a glittering path where the sea mirrors the sun, from a surface tilted by
      // small waves that sparkle on wall-clock time, and a broad sheen around it at grazing angles.
      vec2 at = r.xy * h.depth;
      // The noise drifts on the wrapped clock, cross-faded between two copies (each reset unseen at zero weight).
      // (Each copy drifts 2 noise units a second, as the noise did before.)
      float glitter = fract(uChurnSeconds / GLITTER_PERIOD), shift = 2. * GLITTER_PERIOD;
      float wA = 1. - abs(2. * glitter - 1.);
      vec2 drift = vec2(glitter, fract(glitter + .5)) * shift;
      float nx = wA * noise(at * 3.1 + drift.x) + (1. - wA) * noise(at * 3.1 + drift.y + 17.);
      float ny = wA * noise(at * 2.7 - drift.x + 9.) + (1. - wA) * noise(at * 2.7 - drift.y + 29.);
      vec3 wave = normalize(vec3(.06 * (nx - .5) + .04 * sin(at.x * 9. + uWeatherPhase * 2.),
                                 .06 * (ny - .5) + .04 * sin(at.y * 11. - uWeatherPhase * 3.), 1.));
      float mirror = max(0., dot(reflect(r, wave), uSun));
      float sunUp = smoothstep(-.02, .06, uSun.z);
      col += sunUp * (2.2 * pow(mirror, 900.) + .25 * pow(mirror, 40.)) * vec3(1., .95, .82);
    } else if (uPolar && h.material == 2) {
      float glow = uFloralNight * smoothstep(.58, .88, noise(vec2(154. * r.x * h.depth + 3., 171. * r.y * h.depth - 6.)))
        * (.25 + .75 * noise(vec2(27. * r.x * h.depth, 35. * r.y * h.depth)))
        * (1. - smoothstep(3., 18., h.depth));
      col += glow * vec3(.055, .22, .19);
    }
#ifdef CITY
    col = mix(col, fume.rgb, fume.a);
#endif
#ifdef CLOUDS
    if (uRim) {
      col = mix(col, deck.rgb, deck.a);
      col = col * (1. - deckHalo.a) + deckHalo.rgb;
    }
#endif
    fragColor = vec4(vig * col, 1.);
    return;
  }

  // B. Distant sea below the rim's dipped horizon (handoff 1205–1209). Where the site has a far ring
  // (sim/terrain.js buildFarRing: uFarRingZ the ray's upward component at the vista's edge, below −1.5 for none), the
  // ground past that edge is painted from the map instead: land and sea by bearing and distance, fading into the haze
  // toward the horizon.
  if (uRim && r.z < uSeaHorizon) {
    vec3 far = uSkyColor + uLowColor * vec3(.28, .36, .43);
    if (uFarRingZ > -1.5) {
      float v = clamp((r.z - uFarRingZ) / max(uSeaHorizon - uFarRingZ, 1e-4), 0., 1.);
      vec4 ground = textureLod(uFarRing, vec2(fract(atan(r.x, r.y) / TAU), v), 0.);
      vec3 land = ground.rgb * (.14 + .62 * uDay + .2 * uDay * max(uSun.z, 0.));
      // The sea: darker, with a sheen toward the sun.
      land = mix(land, ground.rgb * (.1 + .45 * uDay), ground.a);
      far = mix(land, far, mix(.3, .9, v * v));
    }
#ifdef CLOUDS
    far = mix(far, deck.rgb, deck.a);
    far = far * (1. - deckHalo.a) + deckHalo.rgb;
#endif
    fragColor = vec4(vig * far, 1.);
    return;
  }

  // C. Open sky, sun disc, Drakon disc and halo (handoff 1210–1233).
  vec3 sky = skyColour(r);
  // A dither of about one step of the screen's 256, so the open sky's smooth gradients don't show bands.
  { ivec2 q = ivec2(gl_FragCoord.xy); sky += (hash(q.x, q.y) + hash(q.x + 7919, q.y + 104729) - 1.) / 255.; }
  sky = mix(sky, vec3(1., .96, .78), smoothstep(uSunLimit - uPixel * .5 * uSinLimit, uSunLimit, sunCos));

  if (giantCos > uGiantLimit && (!uRim || r.z > uSeaHorizon)) {
    float miss = max(0., 1. - giantCos * giantCos);
    float alpha = 0.;
    vec3 surface = sky;
    if (giantCos > uExactLimb) {
      float intercept = giantCos - sqrt(max(0., uSize * uSize - miss));
      vec3 n = (intercept * r - uGiant) / uSize;
      float limb = clamp(1. + dot(n, r), 0., 1.);
      // Shaded by the Drakon pass a moment ago, into uDisc (its own program, so no site variant compiles it again).
      vec3 disc = texelFetch(uDisc, ivec2(gl_FragCoord.xy), 0).rgb;
      disc += footprint(n, uFoot[0]) + footprint(n, uFoot[1]);
      alpha = smoothstep(0., max(.000045, uPixel * uSize * .52), giantCos - uExactLimb);
      surface = mix(sky, disc, alpha);
    }
    float distanceFromEdge = abs(sqrt(miss) / uSize - 1.);
    float halo = exp(-distanceFromEdge * 96.) * (.12 + .5 * exp(-max(0., 1. - sunCos) * 170.));
    vec3 seen = surface + halo * vec3(.61, .24, .88);
#ifdef CLOUDS
    if (uRim) { seen = mix(seen, smoke.rgb, smoke.a); alpha = max(alpha, smoke.a); }
#endif
    fragColor = vec4(vig * seen, alpha);
    return;
  }

#ifdef CLOUDS
  if (uRim) { fragColor = vec4(vig * mix(sky, smoke.rgb, smoke.a), smoke.a); return; }
#endif
#ifdef CITY
  fragColor = vec4(vig * mix(sky, fume.rgb, fume.a), fume.a); return;
#endif
  fragColor = vec4(vig * sky, 0.);
}
#endif`

const UNIFORM_NAMES = [
  "uResolution", "uPixel", "uPlane", "uForward", "uRight", "uUp", "uSun", "uGiant", "uPrime", "uEast", "uNorth",
  "uCloudRotation", "uWeatherPhase", "uChurnSeconds", "uCloudSize", "uLightningSize", "uSize", "uGiantLimit", "uExactLimb", "uSunLimit", "uSinLimit",
  "uGlareFalloff", "uGlareBrightness", "uDay", "uBlush", "uCoverage", "uFarSkylight", "uFloralNight",
  "uSeaHorizon", "uFarRingZ", "uFarRing", "uSkyColor", "uLowColor", "uRim", "uFarSite", "uPolar", "uForest", "uHasVista", "uVistaSize", "uVistaRowScale",
  "uVistaDepth", "uVistaColor", "uVistaNormal", "uCloudColor", "uLightning0", "uLightning1", "uLightning2",
  "uFlow", "uFork", "uLayers", "uFlashing", "uOne", "uMoonShadow", "uCanopyNear", "uCanopyFar", "uBolt", "uBolting", "uFoot", "uAuroraI", "uFootFlash", "uPanini", "uDisc", "uMist", "uMistWind", "uSeason",
  "uOcean", "uEnv", "uEnvMode", "uSeabed",
]
const SAMPLERS = { uVistaDepth: 0, uVistaColor: 1, uVistaNormal: 2, uCloudColor: 3, uLightning0: 4, uLightning1: 5, uLightning2: 6, uFlow: 7, uCanopyNear: 8, uCanopyFar: 9, uFarRing: 10, uDisc: 11, uOcean: 12, uEnv: 13, uSeabed: 14 }

const placeholder = gl => texture(gl, { width: 1, height: 1, internalFormat: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, data: new Uint8Array(4), filter: gl.NEAREST })


// The canopy bake: each texel of a bake texture is a point of the forest (m east and north of the eye); its crowns,
// procedurally (the crown code the scene shader used to run per pixel, about 26 times over), encoded for canopyHeight.
const canopyBakeSource = `#version 300 es
precision highp float;
precision highp int;
uniform float uPerTexel, uHalfSpan;
uniform int uOne;
out vec4 fragColor;
float hash(int x, int y) {
  uint v = uint(x) * 374761393u + uint(y) * 668265263u;
  v = (v ^ (v >> 13u)) * 1274126177u;
  return float(v ^ (v >> 16u)) / 4294967296.;
}
float noise(vec2 p) {
  vec2 cell = floor(p);
  ivec2 i = ivec2(cell);
  vec2 f = p - cell;
  vec2 w = f * f * (3. - 2. * f);
  return mix(mix(hash(i.x, i.y), hash(i.x + 1, i.y), w.x),
             mix(hash(i.x, i.y + 1), hash(i.x + 1, i.y + 1), w.x), w.y);
}
float forestHash(vec2 p) {
  p = fract(p * vec2(.1031, .1030));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x);
}
const float CROWN_M = 14.;
const float CANOPY_M = 34.;
// The crowns of one layer in a jittered grid of cells "size" across: the tallest crown over point m, as (its height
// fraction 0–1 there: 0 outside every crown; its hash; its species), with the offset from its centre over its radius in
// out. Crowns wander anywhere in their cell, vary in size, and some cells are empty, so the layout and the gaps are
// irregular (a small jitter left a visible grid).
//
// Species (2026-11-30, at the user's request: speciated, but not weird): 0 broadleaf (broad, billowy cauliflower caps:
// most of the forest), 1 conifer (narrower, pointed cones standing a little taller, in stands), 2 aspen (smaller,
// rounder, lower crowns, in groves). Each crown takes its species from gentle fields across the forest, evaluated at
// its own centre so a crown is one species throughout, plus its own randomness, so stands and groves fade into the
// broadleaf with strays mixed in.
vec3 crownLayer(vec2 m, float size, float empty, float salt, out vec2 offset) {
  vec2 cell = floor(m / size);
  float best = 0., id = 0., species = 0.;
  offset = vec2(0.);
  for (int j = -1; j <= uOne; j++)
    for (int i = -1; i <= uOne; i++) {
      vec2 c = cell + vec2(i, j) + salt;
      float h = forestHash(c);
      if (h < empty) continue;
      vec2 centre = (c - salt + vec2(forestHash(c + 17.31), forestHash(c + 41.7))) * size;
      vec2 from = m - centre;
      if (dot(from, from) > size * size * 1.3) continue;
      float stray = forestHash(c + 23.9) - .5;
      float stand = noise(centre / 300. + 71.) + .3 * stray, grove = noise(centre / 140. - 29.) - .3 * stray;
      float kind = stand < .42 ? 1. : (grove > .6 ? 2. : 0.);
      float radius = size * (.42 + .38 * forestHash(c + 5.7)) * (kind == 1. ? .62 : (kind == 2. ? .7 : 1.));
      vec2 d = from / radius;
      // A lobed outline: the edge bulges and dents around the crown (gently for the conifers and aspens).
      float lobe = noise(vec2(atan(d.y, d.x) * 1.6 + h * 31., h * 7.));
      d /= kind == 0. ? .82 + .36 * lobe : .9 + .2 * lobe;
      float dome = 1. - dot(d, d);
      if (dome <= 0.) continue;
      float tall;
      if (kind == 1.) {
        // A pointed cone, a little taller, with fine tufts.
        tall = .58 + .26 * forestHash(c + 9.3) + .4 * (1. - sqrt(1. - dome)) + .03 * noise(m / .9 + h * 13.);
      } else if (kind == 2.) {
        // A small round crown, lower, with fine lumps.
        float fine = abs(2. * noise(m / 1.6 + h * 19.) - 1.);
        tall = .42 + .2 * forestHash(c + 9.3) + (.15 + .08 * fine) * sqrt(dome);
      } else {
        // A broad, flattish cap (about a third of its radius deep) on a trunk of its own height, its top lumpy like a
        // cauliflower (in the height itself, so silhouettes and shadows have the lumps too): billowy, rounded bulges
        // with sharp creases between (|2n − 1|), at about 3 m and 1.4 m.
        float lumps = abs(2. * noise(m / 3.2 + h * 19.) - 1.) * .7 + abs(2. * noise(m / 1.4 - h * 7.) - 1.) * .3;
        tall = .55 + .27 * forestHash(c + 9.3) + (.12 + .14 * lumps) * sqrt(dome);
      }
      if (tall > best) { best = tall; id = h; species = kind; offset = d; }
    }
  return vec3(best, id, species);
}

// The canopy's height (m) over point m: the taller of the big and small crown layers (0 is the forest floor). info:
// x the crown's hash, y its species * 2 + (1 for a big crown), zw its offset from its centre over its radius.
float canopyField(vec2 m, out vec4 info) {
  vec2 warp = 3.2 * vec2(noise(m / 9. + 4.), noise(m / 9. - 13.)) - 1.6;
  vec2 bigOffset, smallOffset;
  vec3 big = crownLayer(m + warp, CROWN_M * 1.5, .2, 0., bigOffset);
  vec3 small = crownLayer(m + warp * .6, CROWN_M * .7, .35, 37., smallOffset);
  float bigH = big.x * CANOPY_M, smallH = small.x * CANOPY_M * .7;
  // info.y packs the species and the layer: species * 2 + (1 for a big crown).
  if (bigH >= smallH) { info = vec4(big.y, big.z * 2. + 1., bigOffset); return bigH; }
  info = vec4(small.y, small.z * 2., smallOffset);
  return smallH;
}


void main() {
  vec2 m = gl_FragCoord.xy * uPerTexel - uHalfSpan;
  vec4 info;
  float height = canopyField(m, info);
  float packed = info.y * 32. + min(floor(info.x * 32.), 31.);
  fragColor = vec4(clamp(height / ${CANOPY_BAKE_TOP.toFixed(1)}, 0., 1.), packed / 255., clamp(info.zw * .4 + .5, 0., 1.));
}`

// Measuring switches (2026-12-10), set only by the shader lab (never by the page), to time the scene shader with parts
// left out: LAB_NO_DRAKON, LAB_NO_LIGHTNING, LAB_NO_CLOUD_SHADOWS (Drakon); LAB_NO_CANOPY,
// LAB_NO_CANOPY_SHADOW, LAB_NO_FIREFLIES (forest); LAB_NO_DECK, LAB_NO_GLORY, LAB_NO_PLUME (clouds); LAB_NO_CITY_SURFACE,
// LAB_NO_FUMES, LAB_NO_BLACK_TOWERS, LAB_NO_MOUNTAIN_EDGE (city). The Drakon ones apply to the Drakon pass
// (DRAKON_PASS), which alone shades the disc since 2026-12-10.
// The scene's shader sources, for the shader lab (perf.js): the base fragment shader, the #define of each site variant,
// and the canopy bake.
export function sceneShaderSources() {
  return { vertex: vertexSource, fragment: fragmentSource, variants: { forest: "FOREST", clouds: "CLOUDS", city: "CITY" }, canopyBake: canopyBakeSource }
}

export function createSurface(gl) {
  // Two variants of the scene program: the base one (no forest), built now, and the forest one (FOREST defined),
  // built the first time the Alsos is drawn, in the background where the browser can, falling back to the base one
  // until it is ready or if it fails.
  const locate = built => {
    const locations = Object.fromEntries(UNIFORM_NAMES.map(name => [name, gl.getUniformLocation(built, name)]))
    gl.useProgram(built)
    for (const [name, unit] of Object.entries(SAMPLERS)) gl.uniform1i(locations[name], unit)
    return { prog: built, U: locations }
  }
  const base = locate(program(gl, vertexSource, fragmentSource, "scene (base)"))
  // The Drakon pass (DRAKON_PASS in the shader): Drakon's surface shaded into disc.texture, which the scene reads at the
  // same pixel. Half-float where it can be rendered to (EXT_color_buffer_float), so lightning and bright cloud above 1
  // blend exactly as before; otherwise 8-bit.
  const drakon = locate(program(gl, vertexSource, withDefines(fragmentSource, ["DRAKON_PASS"]), "Drakon"))
  const disc = { texture: null, framebuffer: null, width: 0, height: 0, float: Boolean(gl.getExtension("EXT_color_buffer_float")) }
  function sizeDisc(width, height) {
    if (disc.texture && disc.width === width && disc.height === height) return
    if (disc.texture) gl.deleteTexture(disc.texture)
    disc.texture = texture(gl, disc.float
      ? { width, height, internalFormat: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT, data: null, filter: gl.NEAREST }
      : { width, height, internalFormat: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, data: null, filter: gl.NEAREST })
    disc.framebuffer ??= gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, disc.framebuffer)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, disc.texture, 0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    disc.width = width
    disc.height = height
  }
  // The sea (gl/ocean.js): its settings and waves, and the sky map it reflects (the Drakon pass in sky mode, drawn each
  // frame the sea is on, mipmapped so the sea can read it blurred to its roughness). Half-float where it can be drawn
  // into, so the sun's aureole keeps its brightness in the reflection.
  const oceanData = new Float32Array(OCEAN_TEXELS * 4)
  // Its first row the settings, each frame; its second the coast (oceanShore), when it changes.
  const oceanTexture = texture(gl, { width: SHORE_TEXELS, height: 2, internalFormat: gl.RGBA32F, format: gl.RGBA, type: gl.FLOAT, data: new Float32Array(SHORE_TEXELS * 8), filter: gl.NEAREST })
  let shoreUp = null
  // The seabed (gl/seabed.js), baked the first time the open sea is drawn; null until then, false if it can't be.
  let seabed = null
  const env = { texture: null, framebuffer: null }
  function sizeEnv() {
    if (env.texture) return
    env.texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, env.texture)
    gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(ENV_WIDTH, ENV_HEIGHT))) + 1, disc.float ? gl.RGBA16F : gl.RGBA8, ENV_WIDTH, ENV_HEIGHT)
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value)
    env.framebuffer = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, env.framebuffer)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, env.texture, 0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }
  // Variants of the scene program, each with one site's heavy code compiled in (#define), built in the background the
  // first time that site is drawn: FOREST (the Alsos's canopy), CLOUDS (Theoria's cloud deck). The base program draws
  // until a variant is ready, or if it fails.
  const variants = {}   // name: { pending } while compiling, then { prog, U }, or { failed: true }
  // allowCompile false holds back starting a variant (index.js waits until its loading message has painted: where the
  // browser can't compile in the background, Firefox, finishing one blocks the page for seconds).
  function variant(name, define, allowCompile = true) {
    let entry = variants[name]
    if (!entry && !allowCompile) return null
    if (!entry) {
      entry = variants[name] = { pending: startProgram(gl, vertexSource, withDefines(fragmentSource, [define]), `scene (${name} variant)`) }
    }
    if (entry.pending && programReady(gl, entry.pending)) {
      try {
        variants[name] = entry = locate(finishProgram(gl, entry.pending))
      } catch (error) { console.error(error); variants[name] = entry = { failed: true } }
    }
    return entry.prog ? entry : null
  }
  let { prog, U } = base
  const vao = fullscreenTriangle(gl)

  const flow = texture(gl, {
    width: FLOW_WIDTH, height: FLOW_HEIGHT, internalFormat: gl.RG32F, format: gl.RG, type: gl.FLOAT,
    data: new Float32Array(FLOW_WIDTH * FLOW_HEIGHT * 2), filter: gl.NEAREST,
  })
  let vista = null
  let vistaTextures = [placeholder(gl), placeholder(gl), placeholder(gl)]
  // A vista part-way up (setVista / pumpVista): { next, packed, row, textures }.
  let upload = null
  let vistaSize = [1, 1], vistaRowScale = 0
  let cloudTextures = { color: placeholder(gl), lightning: [placeholder(gl), placeholder(gl), placeholder(gl)] }
  let cloudSize = [1, 1, 1, 1]
  let farRing = null   // { capZ, texture }: the far ground past the vista's edge (setFarRing)
  // The baked canopy: two textures, rendered the first time the forest is drawn.
  const canopyBake = { program: null, textures: null, framebuffer: null, done: false }
  // If the bake can't be built the Alsos is drawn without its crowns (failed), rather than reading other textures.
  // Its program compiles in the background first (where the browser can), then the bake is issued on a later frame;
  // the forest draws only once it is done.
  function bakeCanopy() {
    try {
      if (!canopyBake.pending) { canopyBake.pending = startProgram(gl, vertexSource, canopyBakeSource, "canopy bake"); return }
      if (!programReady(gl, canopyBake.pending)) return
      const pending = canopyBake.pending
      canopyBake.pending = null
      canopyBake.done = true
      canopyBake.program = finishProgram(gl, pending)
      issueCanopyBake()
    } catch (error) {
      canopyBake.done = true
      canopyBake.pending = null
      console.error(error)
      canopyBake.failed = true
      if (canopyBake.textures) release(canopyBake.textures)
      if (canopyBake.framebuffer) gl.deleteFramebuffer(canopyBake.framebuffer)
      if (canopyBake.program) gl.deleteProgram(canopyBake.program)
      Object.assign(canopyBake, { program: null, textures: null, framebuffer: null })
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
    }
  }
  function issueCanopyBake() {
    const started = performance.now()
    const make = () => texture(gl, {
      width: CANOPY_BAKE_SIZE, height: CANOPY_BAKE_SIZE, internalFormat: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE,
      data: null, filter: gl.NEAREST,
    })
    canopyBake.textures = [make(), make()]
    canopyBake.framebuffer = gl.createFramebuffer()
    const saved = gl.getParameter(gl.VIEWPORT)
    gl.useProgram(canopyBake.program)
    gl.bindVertexArray(vao)
    gl.disable(gl.BLEND)
    gl.uniform1i(gl.getUniformLocation(canopyBake.program, "uOne"), 1)
    gl.bindFramebuffer(gl.FRAMEBUFFER, canopyBake.framebuffer)
    gl.viewport(0, 0, CANOPY_BAKE_SIZE, CANOPY_BAKE_SIZE)
      ;[[CANOPY_NEAR_M, CANOPY_NEAR_HALF], [CANOPY_FAR_M, CANOPY_FAR_HALF]].forEach(([perTexel, halfSpan], i) => {
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, canopyBake.textures[i], 0)
        gl.uniform1f(gl.getUniformLocation(canopyBake.program, "uPerTexel"), perTexel)
        gl.uniform1f(gl.getUniformLocation(canopyBake.program, "uHalfSpan"), halfSpan)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
      })
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    if (saved && saved.length === 4) gl.viewport(saved[0], saved[1], saved[2], saved[3])
    gl.enable(gl.BLEND)
    gl.bindVertexArray(null)
    // (The GPU work is queued: this is only the time to issue it; its compile is timed by finishProgram.)
    reportStep("canopy bake issued", performance.now() - started)
  }

  function release(textures) {
    for (const tex of textures) gl.deleteTexture(tex)
  }

  return {
    // A site's vista. Uploaded a band of rows at a time (pumpVista, each frame), not in one go: one ~44 MB upload froze
    // the page for a long moment when a site arrived. Until it is all up, the scene draws without terrain.
    setVista(next) {
      if (upload) { release(upload.textures); upload = null }
      if (!next) {
        vista = null
        release(vistaTextures)
        vistaTextures = [placeholder(gl), placeholder(gl), placeholder(gl)]
        // The placeholder is 1×1, so the lookup size must be 1×1 too: the aurora reads the depth
        // texture without a presence flag (a texel with depth 0 is no hit).
        vistaSize = [1, 1]
        vistaRowScale = 0
        return
      }
      // The worker packs it (vista.packed); packed here otherwise.
      const packed = next.packed ?? packVista(next)
      const make = internalFormat => {
        const tex = gl.createTexture()
        gl.bindTexture(gl.TEXTURE_2D, tex)
        gl.texStorage2D(gl.TEXTURE_2D, 1, internalFormat, next.columns, next.rows)
        for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST],
          [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value)
        return tex
      }
      upload = { next, packed, row: 0, textures: [make(gl.R32F), make(gl.RGBA8), make(gl.RGBA8)] }
    },
    // Uploads the next band of the pending vista; true on the call that finishes it (the scene then draws it).
    pumpVista(rows = VISTA_BAND_ROWS) {
      if (!upload) return false
      const { next, packed, textures } = upload, columns = next.columns
      const r0 = upload.row, r1 = Math.min(next.rows, r0 + rows)
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
      const band = (tex, format, type, data, per) => {
        gl.bindTexture(gl.TEXTURE_2D, tex)
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, r0, columns, r1 - r0, format, type, data.subarray(r0 * columns * per, r1 * columns * per))
      }
      band(textures[0], gl.RED, gl.FLOAT, packed.depth, 1)
      band(textures[1], gl.RGBA, gl.UNSIGNED_BYTE, packed.color, 4)
      band(textures[2], gl.RGBA, gl.UNSIGNED_BYTE, packed.normal, 4)
      upload.row = r1
      if (r1 < next.rows) return false
      release(vistaTextures)
      vistaTextures = textures
      vista = next
      vistaSize = [next.columns, next.rows]
      vistaRowScale = next.rowScale
      upload = null
      return true
    },
    // Whether the shader variant this frame's site needs (if any) is ready, or has failed (the base draws then).
    settled(frame) {
      const name = frame.forest ? "forest" : frame.rim ? "clouds" : frame.far ? "city" : null
      if (name === "forest" && !canopyBake.done) return false
      return !name || Boolean(variants[name]?.prog || variants[name]?.failed) || (name === "forest" && canopyBake.failed)
    },
    // The vista depth texture and its lookup size, for the aurora's occlusion test. Depth 0 is no hit.
    vistaState() {
      return { texture: vistaTextures[0], size: vistaSize, rowScale: vistaRowScale }
    },
    // The far ground past the vista's edge (sim/terrain.js buildFarRing), or null.
    setFarRing(ring) {
      if (farRing) release([farRing.texture])
      farRing = ring ? {
        capZ: ring.capZ,
        texture: texture(gl, { width: ring.width, height: ring.height, internalFormat: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, data: ring.data, wrapS: gl.REPEAT }),
      } : null
    },
    setCloudMap(cloud) {
      const packed = packCloud(cloud)
      release([cloudTextures.color, ...cloudTextures.lightning])
      const color = texture(gl, { width: packed.width, height: packed.height, internalFormat: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, data: packed.color, wrapS: gl.REPEAT })
      const lightning = packed.lightning.map(data => texture(gl, { width: packed.lightningWidth, height: packed.lightningHeight, internalFormat: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, data, filter: gl.NEAREST }))
      cloudTextures = { color, lightning }
      cloudSize = [packed.width, packed.height, packed.lightningWidth, packed.lightningHeight]
    },
    // aurora: { footDirections: two unit local vectors, intensity } from gl/aurora.js auroraState.
    // ocean: { params (gl/ocean.js OCEAN_CONTROLS), seaZ, curvatureK, seconds, shore (oceanShore) } where the site has open sea, or null.
    // overSky: draws the clouds over the sky map the sea reflects (gl/clouds.js), into the framebuffer bound.
    draw(frame, weather, { time, width, height, aurora, allowCompile = true, mist = null, ocean = null, overSky = null }) {
      if (frame.forest && !canopyBake.done && allowCompile) bakeCanopy()
      // Until the canopy is baked, or if it can't be, the Alsos is drawn as plain ground.
      const forest = frame.forest && canopyBake.done && !canopyBake.failed
        ; ({ prog, U } = (forest && variant("forest", "FOREST", allowCompile)) || (frame.rim && variant("clouds", "CLOUDS", allowCompile))
          || (frame.far && variant("city", "CITY", allowCompile)) || base)
      const sheets = flattenLightning(weather.lightningSheet), forks = flattenLightning(weather.lightningFork)
      // Layers per slot (variant * 10 + storm), three each.
      const layers = new Float32Array(90)
      weather.lightningLayers?.forEach((row, variant) => row.forEach((value, k) => { layers[(variant * 10 + Math.floor(k / 3)) * 3 + k % 3] = value }))
      const bolt = flattenLightning(weather.lightningBolt ?? [[], [], []])
      const boltSeed = flattenLightning(weather.lightningBoltSeed ?? [[], [], []])
      const boltPairs = Float32Array.from({ length: 60 }, (_, k) => (k % 2 ? boltSeed : bolt)[k >> 1])
      const flashing = Math.max(...sheets, ...forks, ...(weather.lightningBolt ?? []).flatMap(row => [...row]))
      const cloudTurn = cloudRotation(time)
      const footDirections = Float32Array.from(aurora.footDirections.flat())
      // The same uniforms go to the Drakon pass and the scene.
      const setUniforms = U => {
        gl.uniform2f(U.uResolution, width, height)
        gl.uniform1f(U.uPixel, frame.pixel)
        gl.uniform1f(U.uPlane, frame.plane)
        gl.uniform3fv(U.uForward, frame.forward)
        gl.uniform3fv(U.uRight, frame.right)
        gl.uniform3fv(U.uUp, frame.up)
        gl.uniform1f(U.uPanini, frame.panini ?? 0)
        gl.uniform3fv(U.uSun, frame.sun)
        gl.uniform3fv(U.uGiant, frame.giant)
        gl.uniform3fv(U.uPrime, frame.prime)
        gl.uniform3fv(U.uEast, frame.east)
        gl.uniform3fv(U.uNorth, frame.north)
        gl.uniform1f(U.uCloudRotation, cloudTurn)
        gl.uniform2i(U.uCloudSize, cloudSize[0], cloudSize[1])
        gl.uniform2i(U.uLightningSize, cloudSize[2], cloudSize[3])
        gl.uniform1f(U.uWeatherPhase, wrap(2 * weather.seconds, tau))
        // Kept small for float precision (see CLOCK_WRAP).
        gl.uniform1f(U.uChurnSeconds, weather.seconds % CLOCK_WRAP)
        gl.uniform1f(U.uSize, frame.size)
        // The moon's shadow: lengths in units of the distance to the giant's centre (giantRadius / size).
        {
          const range = giantRadius / frame.size
          const sunRadius = frame.reading?.solar?.radius ?? .265 * Math.PI / 180
          // The moon's centre is below the eye by the world's radius plus the observer's height.
          gl.uniform4f(U.uMoonShadow, -(moonRadius + (frame.observerHeight ?? 0)) / range, moonRadius / range, Math.tan(sunRadius), 0)
        }
        gl.uniform1f(U.uGiantLimit, frame.giantLimit)
        gl.uniform1f(U.uExactLimb, frame.exactLimb)
        gl.uniform1f(U.uSunLimit, frame.sunLimit)
        gl.uniform1f(U.uSinLimit, frame.sinLimit)
        gl.uniform1f(U.uGlareFalloff, frame.glareFalloff)
        gl.uniform1f(U.uGlareBrightness, frame.glareBrightness)
        gl.uniform1f(U.uDay, frame.day)
        gl.uniform1f(U.uBlush, frame.blush)
        gl.uniform1f(U.uCoverage, frame.coverage)
        gl.uniform1f(U.uFarSkylight, frame.farSkylight)
        gl.uniform1f(U.uFloralNight, frame.floralNight)
        gl.uniform1f(U.uSeaHorizon, frame.seaHorizon)
        gl.uniform3fv(U.uSkyColor, frame.skyColor)
        gl.uniform3fv(U.uLowColor, frame.lowColor)
        gl.uniform1i(U.uRim, frame.rim ? 1 : 0)
        gl.uniform1i(U.uFarSite, frame.far ? 1 : 0)
        gl.uniform1f(U.uFarRingZ, farRing && frame.rim ? farRing.capZ : -2)
        gl.uniform1i(U.uPolar, frame.polar ? 1 : 0)
        gl.uniform1i(U.uForest, forest ? 1 : 0)
        gl.uniform1i(U.uOne, 1)
        gl.uniform1i(U.uHasVista, vista ? 1 : 0)
        gl.uniform2i(U.uVistaSize, vistaSize[0], vistaSize[1])
        gl.uniform1f(U.uVistaRowScale, vistaRowScale)
        gl.uniform1fv(U.uFork, forks)
        gl.uniform3fv(U.uLayers, layers)
        gl.uniform2fv(U.uBolt, boltPairs)
        gl.uniform1f(U.uBolting, Math.max(...bolt))
        // The lightning pass in the shader runs only while some flash is lit.
        gl.uniform1f(U.uFlashing, flashing)
        gl.uniform3fv(U.uFoot, footDirections)
        gl.uniform1f(U.uAuroraI, aurora.intensity)
        gl.uniform1f(U.uFootFlash, aurora.footFlash ?? 0)
        gl.uniform4f(U.uMist, mist?.level ?? -1, mist?.amount ?? 0, mist?.drift?.[0] ?? 0, mist?.drift?.[1] ?? 0)
        gl.uniform4f(U.uSeason, mist?.solarDay ?? 200, mist?.rime ?? 0, mist?.snow ?? 0, mist?.witching ?? 0)
        gl.uniform4f(U.uMistWind, mist?.direction?.[0] ?? 1, mist?.direction?.[1] ?? 0, mist?.haze ?? 0, mist?.tone ?? 0)
        gl.uniform1i(U.uEnvMode, 0)
      }

      updateTexture(gl, flow, { width: FLOW_WIDTH, height: FLOW_HEIGHT, format: gl.RG, type: gl.FLOAT, data: weather.flow })
      const bakedCanopy = canopyBake.textures ?? [vistaTextures[0], vistaTextures[0]]
      const seaOn = Boolean(ocean?.params?.on)
      if (seaOn && seabed === null && allowCompile && ocean.shore && ocean.mouth) {
        try {
          seabed = bakeSeabed(gl, { shore: ocean.shore, mouth: ocean.mouth })
        } catch (error) {
          console.error(error)
          seabed = false
        }
        gl.viewport(0, 0, width, height)
      }
      updateTexture(gl, oceanTexture, { width: OCEAN_TEXELS, height: 1, format: gl.RGBA, type: gl.FLOAT, data: seaOn ? packOcean(ocean.params, { ...ocean, seabed: Boolean(seabed) }) : oceanData })
      if (seaOn && ocean.shore && ocean.shore !== shoreUp) {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 1, SHORE_TEXELS, 1, gl.RGBA, gl.FLOAT, ocean.shore)
        shoreUp = ocean.shore
      }
      if (seaOn) sizeEnv()
      const bound = [vistaTextures[0], vistaTextures[1], vistaTextures[2], cloudTextures.color, ...cloudTextures.lightning, flow, ...bakedCanopy, farRing?.texture ?? vistaTextures[1], null, oceanTexture, null]
      bound.forEach((tex, unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit)
        gl.bindTexture(gl.TEXTURE_2D, tex)
      })
      gl.bindVertexArray(vao)
      // The sea's sky map, by the Drakon pass in sky mode, then its mip levels (its unit is still unbound).
      if (seaOn) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, env.framebuffer)
        gl.viewport(0, 0, ENV_WIDTH, ENV_HEIGHT)
        gl.disable(gl.BLEND)
        gl.useProgram(drakon.prog)
        setUniforms(drakon.U)
        gl.uniform1i(drakon.U.uEnvMode, 1)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        overSky?.()
        gl.bindVertexArray(vao)
        gl.bindFramebuffer(gl.FRAMEBUFFER, null)
        gl.viewport(0, 0, width, height)
        gl.activeTexture(gl.TEXTURE0 + SAMPLERS.uEnv)
        gl.bindTexture(gl.TEXTURE_2D, env.texture)
        gl.generateMipmap(gl.TEXTURE_2D)
      }
      // The Drakon pass first, into the disc texture (the same size as the canvas, so the viewport stands). Its unit
      // is bound only afterwards: a texture drawn into while bound for reading is a feedback loop.
      sizeDisc(width, height)
      gl.activeTexture(gl.TEXTURE0 + SAMPLERS.uDisc)
      gl.bindTexture(gl.TEXTURE_2D, null)
      gl.bindFramebuffer(gl.FRAMEBUFFER, disc.framebuffer)
      gl.disable(gl.BLEND)
      gl.useProgram(drakon.prog)
      setUniforms(drakon.U)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      // Then the scene, reading it.
      gl.bindTexture(gl.TEXTURE_2D, disc.texture)
      gl.activeTexture(gl.TEXTURE0 + SAMPLERS.uEnv)
      gl.bindTexture(gl.TEXTURE_2D, env.texture)
      // (Bound only now: the clouds drawn into the sky map use this unit.)
      gl.activeTexture(gl.TEXTURE0 + SAMPLERS.uSeabed)
      gl.bindTexture(gl.TEXTURE_2D, seabed || vistaTextures[1])
      gl.useProgram(prog)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      setUniforms(U)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.bindVertexArray(null)
    },
    destroy() {
      release([...vistaTextures, cloudTextures.color, ...cloudTextures.lightning, flow, ...(farRing ? [farRing.texture] : [])])
      if (upload) release(upload.textures)
      if (canopyBake.pending) gl.deleteProgram(canopyBake.pending.prog)
      if (canopyBake.textures) release(canopyBake.textures)
      if (canopyBake.framebuffer) gl.deleteFramebuffer(canopyBake.framebuffer)
      if (canopyBake.program) gl.deleteProgram(canopyBake.program)
      gl.deleteVertexArray(vao)
      gl.deleteProgram(base.prog)
      gl.deleteProgram(drakon.prog)
      if (disc.texture) gl.deleteTexture(disc.texture)
      if (disc.framebuffer) gl.deleteFramebuffer(disc.framebuffer)
      gl.deleteTexture(oceanTexture)
      if (seabed) gl.deleteTexture(seabed)
      if (env.texture) gl.deleteTexture(env.texture)
      if (env.framebuffer) gl.deleteFramebuffer(env.framebuffer)
      for (const entry of Object.values(variants)) {
        if (entry.prog) gl.deleteProgram(entry.prog)
        else if (entry.pending) gl.deleteProgram(entry.pending.prog)
      }
    },
  }
}
