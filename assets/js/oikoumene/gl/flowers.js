// Telesterion flowers, drawn in WebGL. Several kinds (sim/flowers.js KIND) share one instance buffer; each kind has its
// own head shape, and an openness from 0 (a closed bud) to 1 that the simulation clock sets per frame
// (kindOpenness). The motion of an open flower runs on wall-clock time.
//
// Passes, all over the same instances:
//   pool (PASS_POOL): a faint soft pool of the flower's colour on the ground, flat on the ground plane (glow only);
//   stem (PASS_STEM): a thin stem from the ground to the head, for kinds that have one (veilbells);
//   petals (PASS_PETALS): the head: a lantern's lobed petal shape, a veilbell's downturned cup, or a surge-flower's
//     starburst of filaments, which lengthen as it opens and flicker on wall-clock time like the aurora, or an
//     eclipse-bloom's corona: a dark centre, a pale gold rim, faint streamers and deep red flickers at its edge.
// Eclipse-blooms glow by the eclipse, not the night: their light ignores floralNight, so in a daytime eclipse they are
// the only lights in the glade.
// Two modes:
//   glow (MODE_GLOW, additive): the Long Night's light. Pools, then stems, then heads.
//   pigment (MODE_PIGMENT, alpha-blended, premultiplied): by day the flowers are closed buds in plain colour, lit by
//     the daylight, not glowing; a surge-flower opened by a daytime surge shows its starburst unlit. Stems, then
//     heads. Drawn first, so a twilight glow sits on top.
//
// A lantern head is a screen-space ellipse, not a quad on the ground. Its radius in device pixels is the flower's size
// over its depth (so DPR is counted once, through the pixel size). Its minor axis is squashed by the sine of the view's
// depression of the flower, clamped to FLOWER_MIN_ASPECT, so a flower below the observer is round and a distant one is
// a flat ellipse. The minor axis points along the screen projection of local up, so the ellipse lies flat even when
// the camera rolls. A veilbell hangs, so it is not squashed: its cup stands upright along the projected up.
//
// Occlusion is once per flower, in the vertex shader, against the vista depth along its base ray (the VISTA_TEXEL_GLSL
// lookup), feathered over OCCLUSION_FEATHER_KM. A head that projects below DOT_PX_HIGH device pixels blends into a
// round glow dot; a distant bud simply fades out.
//
// Crowding: each flower carries its crowd (the number of flowers inside its pool radius). The wide halo is weighted
// most, so dense patches keep their colour and only the small centre approaches white.
//
// flowerInstances() is pure and testable without a GL context. createFlowers builds all-or-nothing.
import { PROJECTION_GLSL } from "./projection.js"
import { program } from "./context.js"
import { VISTA_TEXEL_GLSL } from "./surface.js"
import { POOL_RADIUS_KM, FLOWER_MIN_ASPECT, KIND, KIND_COUNT } from "../sim/flowers.js"
import { WAVES_GLSL, MAX_WAVES } from "../sim/waves.js"

// Petal shape and colour.
export const PETAL_GAIN = 1.8
// Colour is pushed from its grey by this, so a petal reads as colour, not as a pastel.
export const SATURATION = 1.5
// The tight bloom falls off within about 1.2 petal radii.
export const BLOOM_GAIN = .55
export const BLOOM_FALLOFF = 2.5
// The wide faint halo.
export const HALO_GAIN = .25
export const HALO_FALLOFF = .9
// The small hot centre.
export const CENTRE_GAIN = 1.2
export const CENTRE_FALLOFF = 30
// Quad half-width in petal radii: the halo reaches about 2.6 radii.
export const QUAD_HALO = 2.6
// Smallest drawn half-width in device pixels, so distant petals stay visible as points.
export const MIN_PIXELS = 1.5
// Largest petal radius in device pixels. A flower close to the eye would otherwise fill the screen.
export const MAX_PETAL_PX = 24
// Surge-flowers are the showiest: their cap is much larger.
export const SURGE_MAX_PX = 110
// Eclipse-blooms are between the two.
export const ECLIPSE_MAX_PX = 48
// The singular bloom is the biggest of all, and its pool of light is wide (km).
export const SINGULAR_MAX_PX = 160
export const SINGULAR_POOL_KM = .015
// A petal whose radius is below DOT_PX_HIGH device pixels blends into a glow dot of DOT_RADIUS_PX half-width (a full
// dot below DOT_PX_LOW).
export const DOT_PX_LOW = 2
export const DOT_PX_HIGH = 3
export const DOT_RADIUS_PX = 7
export const DOT_GAIN = .9
export const DOT_FALLOFF = 4
// The ground pool: a soft disc of the flower's colour, faint on purpose so dense patches never wash the ground. Its
// gain once a distant pool has become a dot.
export const POOL_GAIN = .06
export const POOL_DOT_GAIN = .5
// Crowding exponents: a flower's weight is crowd^-exponent.
export const POOL_CROWDING = .6
export const PETAL_CROWDING = .5
export const BLOOM_CROWDING = .5
export const HALO_CROWDING = 1
export const CENTRE_CROWDING = .5
// Near clip for the flower quads (km, 0.3 m).
export const NEAR_KM = .0003
// Flowers sit on the terrain, so the occlusion test allows this much slack (km, 1.7 m).
export const OCCLUSION_TOLERANCE_KM = .0017
// The occlusion test fades over this further depth band (km, 1.5 m), so vista texel steps blend instead of cutting.
export const OCCLUSION_FEATHER_KM = .0015
// Below this night strength nothing glows; below DAY_FLOOR no bud is drawn.
export const NIGHT_FLOOR = .005
export const DAY_FLOOR = .02
// A closed head is this fraction of the open one's size.
export const BUD_SCALE = .4
// A closed surge-flower is much smaller than its burst, so the glade keeps the secret until a surge.
export const SURGE_BUD_SCALE = .15
// How much a closed flower still glows at night, per kind: lanterns barely, veilbells a little (a hint before they
// open).
export const CLOSED_GLOW = [.06, .12, .03, 0, 0]
// Each kind's glow when fully open: veilbells at the end of the Long Night outshine the lanterns.
export const KIND_GAIN = [1, 1.8, 2.2, 1.6, 1.4]
// Stem half-width in device pixels.
export const STEM_HALF_PX = .8

export const PASS_PETALS = 0
export const PASS_POOL = 1
export const PASS_STEM = 2
export const MODE_GLOW = 0
export const MODE_PIGMENT = 1
// Drawn in this order within each mode.
const GLOW_ORDER = [PASS_POOL, PASS_STEM, PASS_PETALS]
const PIGMENT_ORDER = [PASS_STEM, PASS_PETALS]

// Per instance, 12 floats (48-byte stride): centre xyz @0, base @12, size @16 (petal radius, km), colour rgb (0–1) @20,
// phase @32, petals @36, crowd @40, kind @44.
const INSTANCE_FLOATS = 12
const STRIDE_BYTES = INSTANCE_FLOATS * 4
// [attribute location, components, byte offset]
const INSTANCE_ATTRIBUTES = [[1, 3, 0], [2, 1, 12], [3, 1, 16], [4, 3, 20], [5, 1, 32], [6, 1, 36], [7, 1, 40], [8, 1, 44]]

// The head's screen-space shape, as the vertex shader computes it (the same maths, for tests in Node). Returns the
// head's depth, the petal radius in device pixels, the squash (the minor axis as a fraction of the major), the unit
// screen direction of the minor axis, and the dot blend. `pixel` is frame.pixel, so DPR is counted once. A veilbell
// (kind KIND.VEILBELL) is not squashed.
export function petalShape({ centre, size, pixel, forward, right, up, kind = KIND.LANTERN }) {
  const depth = Math.max(dot3(centre, forward), NEAR_KM)
  const petalPx = Math.min(size / (depth * pixel), MAX_PETAL_PX)
  const length = Math.max(Math.hypot(...centre), NEAR_KM)
  const squash = kind === KIND.VEILBELL ? 1 : Math.min(1, Math.max(FLOWER_MIN_ASPECT, -centre[2] / length))
  const [mx, my] = [right[2], up[2]]
  const minorLength = Math.hypot(mx, my)
  const minorDir = minorLength > 1e-4 ? [mx / minorLength, my / minorLength] : [0, 1]
  const dotness = 1 - smoothstep(DOT_PX_LOW, DOT_PX_HIGH, petalPx)
  return { depth, petalPx, squash, minorDir, majorDir: [-minorDir[1], minorDir[0]], dotness }
}

const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const smoothstep = (edge0, edge1, x) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

// One row per flower, in the layout above.
export function flowerInstances(meadow) {
  const out = new Float32Array(meadow.flowers.length * INSTANCE_FLOATS)
  meadow.flowers.forEach((flower, i) => {
    const base = i * INSTANCE_FLOATS
    out.set(flower.position, base)
    out[base + 3] = flower.base
    out[base + 4] = flower.size
    out[base + 5] = flower.color[0] / 255
    out[base + 6] = flower.color[1] / 255
    out[base + 7] = flower.color[2] / 255
    out[base + 8] = flower.phase
    out[base + 9] = flower.petals
    out[base + 10] = flower.crowd
    out[base + 11] = flower.kind ?? KIND.LANTERN
  })
  return out
}

const vertexSource = `#version 300 es
precision highp float;
precision highp int;
uniform vec3 uForward, uRight, uUp;
uniform float uPlane, uAspect, uPixel, uNight, uSeconds, uVistaRowScale;
uniform ivec2 uVistaSize;
uniform sampler2D uVistaDepth;
uniform int uPass, uMode;
// Kind filter: draw only the kind uOnlyKind (when >= 0), and never uSkipKind (when >= 0).
uniform int uOnlyKind, uSkipKind;
uniform float uOpen[${KIND_COUNT}];
// Swells of light (sim/waves.js): lanterns brighten as one passes.
uniform vec4 uWaves[${MAX_WAVES}];
layout(location = 0) in vec2 aQuadCorner;
layout(location = 1) in vec3 aCenter;
layout(location = 2) in float aBase;
layout(location = 3) in float aSize;
layout(location = 4) in vec3 aColor;
layout(location = 5) in float aPhase;
layout(location = 6) in float aPetals;
layout(location = 7) in float aCrowd;
layout(location = 8) in float aKind;
out vec2 vLocal;
out vec2 vDotLocal;
out float vDot;
out vec3 vColor;
out float vIntensity;
out float vPetals;
out float vRotation;
out float vCrowd;
out float vVisible;
out float vRange;
out float vOpen;
out float vHeadPx;
flat out int vKind;
const float NEAR_KM = ${NEAR_KM.toFixed(6)};
const float QUAD_HALO = ${QUAD_HALO.toFixed(4)};
const float MIN_PIXELS = ${MIN_PIXELS.toFixed(4)};
const float MAX_PETAL_PX = ${MAX_PETAL_PX.toFixed(3)};
const float POOL_RADIUS = ${POOL_RADIUS_KM.toFixed(6)};
const float OCCLUSION_TOLERANCE = ${OCCLUSION_TOLERANCE_KM.toFixed(6)};
const float OCCLUSION_FEATHER = ${OCCLUSION_FEATHER_KM.toFixed(6)};
const float DOT_PX_LOW = ${DOT_PX_LOW.toFixed(3)};
const float DOT_PX_HIGH = ${DOT_PX_HIGH.toFixed(3)};
const float DOT_RADIUS_PX = ${DOT_RADIUS_PX.toFixed(3)};
const float FLOWER_MIN_ASPECT = ${FLOWER_MIN_ASPECT.toFixed(4)};
const float BUD_SCALE = ${BUD_SCALE.toFixed(3)};
const float STEM_HALF_PX = ${STEM_HALF_PX.toFixed(3)};
const float SURGE_MAX_PX = ${SURGE_MAX_PX.toFixed(3)};
const float SURGE_BUD_SCALE = ${SURGE_BUD_SCALE.toFixed(3)};
const float ECLIPSE_MAX_PX = ${ECLIPSE_MAX_PX.toFixed(3)};
const float SINGULAR_MAX_PX = ${SINGULAR_MAX_PX.toFixed(3)};
const float SINGULAR_POOL = ${SINGULAR_POOL_KM.toFixed(6)};
const int VEILBELL = ${KIND.VEILBELL};
const int SURGE = ${KIND.SURGE};
const int ECLIPSE = ${KIND.ECLIPSE};
const int SINGULAR = ${KIND.SINGULAR};
const int LANTERN = ${KIND.LANTERN};

${VISTA_TEXEL_GLSL}
${WAVES_GLSL}

${PROJECTION_GLSL}
vec2 project(vec3 p, out float depth) {
  depth = max(paniniDepth(p), NEAR_KM);
  return vec2(dot(p, uRight) / (uPlane * uAspect), dot(p, uUp) / uPlane) / depth;
}

void main() {
  vKind = int(aKind + .5);
  if ((uOnlyKind >= 0 && vKind != uOnlyKind) || vKind == uSkipKind) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float open = uOpen[vKind];
  vOpen = open;

  // Occlusion of the whole flower: the vista depth along its base ray is the horizontal range of the ground there
  // (0 is no hit). Land in front hides it, fading over a feather band.
  float baseRange = length(aCenter.xy);
  float terrain = texelFetch(uVistaDepth, vistaTexel(normalize(vec3(aCenter.xy, aBase))), 0).r;
  float gap = baseRange - terrain - OCCLUSION_TOLERANCE;
  vVisible = terrain > 0. ? 1. - smoothstep(0., OCCLUSION_FEATHER, gap) : 1.;
  vRange = baseRange;

  float depth;
  vec2 headNdc = project(aCenter, depth);
  // NDC per device pixel: one pixel is uPixel / plane in NDC height and uPixel / (plane · aspect) in NDC width.
  vec2 ndcPerPixel = uPixel * vec2(1. / (uPlane * uAspect), 1. / uPlane);
  // A closed head is smaller: a bud.
  float budScale = vKind == SURGE || vKind == SINGULAR ? SURGE_BUD_SCALE : BUD_SCALE;
  float headSize = aSize * (uMode == ${MODE_PIGMENT} && vKind != SURGE ? budScale : mix(budScale, 1., open));
  float petalPx = min(headSize / (depth * uPixel), vKind == SURGE ? SURGE_MAX_PX : vKind == ECLIPSE ? ECLIPSE_MAX_PX
    : vKind == SINGULAR ? SINGULAR_MAX_PX : MAX_PETAL_PX);
  vHeadPx = petalPx;

  vec4 clip;
  vDotLocal = aQuadCorner;
  vDot = 0.;
  if (uPass == ${PASS_PETALS}) {
    // A head behind the view is dropped (its clamped depth would put it anywhere).
    if (paniniDepth(aCenter) <= NEAR_KM) { gl_Position = vec4(2., 2., 2., 1.); return; }
    // The screen-space ellipse. Its minor axis is the screen projection of local up; a lantern's squash is the sine of
    // the depression of the view ray to the flower, clamped to FLOWER_MIN_ASPECT. A veilbell hangs upright.
    float sinDepression = vKind == VEILBELL || vKind == ECLIPSE || vKind == SINGULAR ? 1. : clamp(-aCenter.z / max(length(aCenter), NEAR_KM), FLOWER_MIN_ASPECT, 1.);
    vec2 minorDir = vec2(uRight.z, uUp.z);
    float minorLength = length(minorDir);
    minorDir = minorLength > 1e-4 ? minorDir / minorLength : vec2(0., 1.);
    vec2 majorDir = vec2(-minorDir.y, minorDir.x);
    float majorPx = max(QUAD_HALO * petalPx, MIN_PIXELS);
    float minorPx = majorPx * sinDepression;
    vec2 ellipsePx = majorDir * (aQuadCorner.x * majorPx) + minorDir * (aQuadCorner.y * minorPx);
    // Dot blend: below DOT_PX_HIGH the head becomes a round, unsquashed glow of DOT_RADIUS_PX.
    vDot = 1. - smoothstep(DOT_PX_LOW, DOT_PX_HIGH, petalPx);
    vec2 offsetPx = uMode == ${MODE_PIGMENT} ? ellipsePx : mix(ellipsePx, aQuadCorner * DOT_RADIUS_PX, vDot);
    // Local coordinates in head radii, unsquashed: x across, y along the projected up.
    vLocal = aQuadCorner * (majorPx / petalPx);
    vec2 ndc = headNdc + offsetPx * ndcPerPixel;
    clip = vec4(ndc * depth, depth - 2. * NEAR_KM, depth);
  } else if (uPass == ${PASS_STEM}) {
    // A thin line from the ground to the head, a fixed width on screen. Only veilbells have one.
    if (vKind != VEILBELL) { gl_Position = vec4(2., 2., 2., 1.); return; }
    float s = (aQuadCorner.y + 1.) * .5;
    vec3 foot = vec3(aCenter.xy, aBase);
    // A stem with either end behind the view is dropped: clamping that end's depth would fling the line across the
    // whole screen.
    if (min(paniniDepth(foot), paniniDepth(aCenter)) <= NEAR_KM) { gl_Position = vec4(2., 2., 2., 1.); return; }
    float footDepth;
    vec2 footNdc = project(foot, footDepth);
    vec2 alongPx = (headNdc - footNdc) / ndcPerPixel;
    vec2 across = length(alongPx) > 1e-4 ? normalize(vec2(-alongPx.y, alongPx.x)) : vec2(1., 0.);
    float pointDepth;
    vec2 pointNdc = project(mix(foot, aCenter, s), pointDepth);
    vec2 ndc = pointNdc + across * aQuadCorner.x * STEM_HALF_PX * ndcPerPixel;
    clip = vec4(ndc * pointDepth, pointDepth - 2. * NEAR_KM, pointDepth);
    vLocal = vec2(aQuadCorner.x, s);
    // A stem too short to see is dropped.
    vDot = 1. - smoothstep(1., 4., length(alongPx));
  } else {
    // The pool: flat on the ground, under the flower. Its quad lies in the horizontal plane, with the second axis
    // toward the observer; a distant pool becomes a dot.
    vec3 centre = aCenter;
    centre.z = aBase;
    float horizontalLength = length(centre.xy);
    vec3 horizontal = horizontalLength > 0. ? vec3(-centre.xy / horizontalLength, 0.) : vec3(0., -1., 0.);
    vec3 axisA = vec3(-horizontal.y, horizontal.x, 0.);
    float poolRadius = vKind == SINGULAR ? SINGULAR_POOL : POOL_RADIUS;
    vec3 p = centre + poolRadius * (aQuadCorner.x * axisA + aQuadCorner.y * horizontal);
    float w = paniniDepth(p);
    vec4 worldClip = vec4(dot(p, uRight) / (uPlane * uAspect), dot(p, uUp) / uPlane, w - 2. * NEAR_KM, w);
    float poolPx = poolRadius / (depth * uPixel);
    vDot = 1. - smoothstep(DOT_PX_LOW, DOT_PX_HIGH, poolPx);
    vec4 dotClip = vec4((headNdc + aQuadCorner * DOT_RADIUS_PX * ndcPerPixel) * depth, depth - 2. * NEAR_KM, depth);
    clip = mix(worldClip, dotClip, vDot);
    vLocal = aQuadCorner;
  }
  gl_Position = clip;

  vColor = aColor;
  vPetals = aPetals;
  vRotation = aPhase;
  vCrowd = aCrowd;
  // Pulse on wall-clock time. STAGE 2 HOOK: the animation (bloom and close, spreading light) replaces this term.
  float pulse = .76 + .20 * sin(uSeconds * .84 + aPhase) + .04 * sin(uSeconds * 1.91 - aPhase);
  // Eclipse-blooms are lit by the eclipse, not the night.
  vIntensity = (vKind == ECLIPSE ? 1. : uNight) * pulse;
  // Lanterns brighten as a swell of light passes.
  if (vKind == LANTERN) vIntensity *= waveBoost(aCenter.xy);
}`

const fragmentSource = `#version 300 es
precision highp float;
precision highp int;
const float PETAL_GAIN = ${PETAL_GAIN.toFixed(3)};
const float SATURATION = ${SATURATION.toFixed(3)};
const float BLOOM_GAIN = ${BLOOM_GAIN.toFixed(3)};
const float BLOOM_FALLOFF = ${BLOOM_FALLOFF.toFixed(3)};
const float HALO_GAIN = ${HALO_GAIN.toFixed(3)};
const float HALO_FALLOFF = ${HALO_FALLOFF.toFixed(3)};
const float CENTRE_GAIN = ${CENTRE_GAIN.toFixed(3)};
const float CENTRE_FALLOFF = ${CENTRE_FALLOFF.toFixed(3)};
const float DOT_GAIN = ${DOT_GAIN.toFixed(3)};
const float DOT_FALLOFF = ${DOT_FALLOFF.toFixed(3)};
const float POOL_GAIN = ${POOL_GAIN.toFixed(3)};
const float POOL_DOT_GAIN = ${POOL_DOT_GAIN.toFixed(3)};
const float POOL_EXPONENT = ${POOL_CROWDING.toFixed(3)};
const float PETAL_EXPONENT = ${PETAL_CROWDING.toFixed(3)};
const float BLOOM_EXPONENT = ${BLOOM_CROWDING.toFixed(3)};
const float HALO_EXPONENT = ${HALO_CROWDING.toFixed(3)};
const float CENTRE_EXPONENT = ${CENTRE_CROWDING.toFixed(3)};
const float CLOSED_GLOW[${KIND_COUNT}] = float[${KIND_COUNT}](${CLOSED_GLOW.map(value => value.toFixed(3)).join(", ")});
const float KIND_GAIN[${KIND_COUNT}] = float[${KIND_COUNT}](${KIND_GAIN.map(value => value.toFixed(3)).join(", ")});
const int VEILBELL = ${KIND.VEILBELL};
const int SURGE = ${KIND.SURGE};
const int ECLIPSE = ${KIND.ECLIPSE};
const int SINGULAR = ${KIND.SINGULAR};
uniform int uPass, uMode;
uniform float uDay, uSeconds;
in vec2 vLocal;
in vec2 vDotLocal;
in float vDot;
in vec3 vColor;
in float vIntensity;
in float vPetals;
in float vRotation;
in float vCrowd;
in float vVisible;
in float vRange;
in float vOpen;
in float vHeadPx;
flat in int vKind;
out vec4 fragColor;

// A veilbell's cup, in head radii (x across, y up; the mouth faces down). Returns the cup's coverage, and its inner
// light: brightest at the mouth.
vec2 bell(vec2 p) {
  // The cup flares from a rounded crown (y = .75) to a wide mouth (y = -.55).
  float t = clamp((.75 - p.y) / 1.3, 0., 1.);
  float halfWidth = .22 + .5 * pow(t, 1.6) + .08 * smoothstep(.85, 1., t);
  float crown = length(vec2(p.x / .3, (p.y - .62) / .2));
  float inside = (p.y < .62 ? step(abs(p.x), halfWidth) : step(crown, 1.)) * step(-.55, p.y);
  float edge = 1. - smoothstep(.0, .06, abs(abs(p.x) - halfWidth)) * step(p.y, .62);
  float body = inside * (.35 + .65 * t) ;
  float mouthY = p.y + .5;
  float mouth = exp(-mouthY * mouthY * 10. - p.x * p.x * 2.5);
  return vec2(max(body, edge * inside), mouth);
}

// A surge-flower's starburst, in head radii: vPetals filaments from the centre, reaching reach (they lengthen as the
// flower opens), each with a bead at its tip, flickering on wall-clock time. Returns the filaments' coverage, the
// beads, and the core.
vec3 starburst(vec2 p, float reach) {
  float r = length(p);
  float rays = floor(vPetals + .5);
  float sector = 6.283185307179586 / rays;
  float theta = atan(p.y, p.x) - vRotation;
  float k = floor(theta / sector + .5);
  float off = theta - k * sector;
  // Each filament curls a little, and flickers at its own rate.
  float curl = off - .35 * r * r * sin(vRotation + k * 1.7);
  float flicker = .72 + .18 * sin(uSeconds * (1.7 + .23 * mod(k, 5.)) + k * 2.1 + vRotation)
    + .10 * sin(uSeconds * 4.3 + k * 1.3);
  // At least about a pixel wide, so the filaments never vanish at a distance.
  float width = max(.035 + .02 * (1. - r), 2.2 / max(vHeadPx, 1.));
  float filament = (1. - smoothstep(width * .5, width, abs(curl) * r)) * step(r, reach) * smoothstep(.06, .16, r);
  vec2 tip = reach * vec2(cos(k * sector + vRotation + .35 * reach * reach * sin(vRotation + k * 1.7)),
                          sin(k * sector + vRotation + .35 * reach * reach * sin(vRotation + k * 1.7)));
  float beadSize = max(.045, 1.2 / max(vHeadPx, 1.));
  float bead = exp(-dot(p - tip, p - tip) / (2. * beadSize * beadSize));
  float core = exp(-r * r * 40.);
  return vec3(filament * flicker, bead * flicker, core);
}

void main() {
  if (vVisible <= 0.) discard;
  // Distance and haze fade, from the flower's horizontal range (the same term for every fragment of the flower).
  float range = vRange;
  float fade = (1. - .46 * smoothstep(.09, .38, range)) * (1. - (1. - exp(-range * .009)) * (.24 + .32 * uDay));

  if (uMode == ${MODE_PIGMENT}) {
    // Daylight: closed buds and stems in plain colour, lit by the day, alpha-blended (premultiplied).
    float light = .14 + .5 * uDay;
    float alpha;
    vec3 colour;
    if (uPass == ${PASS_STEM}) {
      alpha = (1. - smoothstep(.5, 1., abs(vLocal.x))) * .85 * (1. - vDot);
      colour = vec3(.16, .2, .15) * light;
    } else {
      // A closed bud: a small upright teardrop of the flower's colour, darkened. A distant bud fades out.
      vec2 p = vLocal;
      // The vertex shader already sizes the head to the bud (SURGE_BUD_SCALE) when closed; a surge-flower's head grows
      // as it opens, so its bud is kept bud-sized within it. (Shrinking here too made the buds invisible, 2026-12-09.)
      float scale = vKind == SURGE ? mix(1., 1. / ${SURGE_BUD_SCALE.toFixed(3)}, vOpen) : 1.;
      vec2 b = p * scale;
      float tip = b.y > 0. ? 1. - .55 * b.y : 1.;
      float bud = 1. - smoothstep(.75, .95, length(vec2(b.x / (.55 * tip), b.y)));
      alpha = bud * (1. - vOpen);
      colour = mix(vec3(.18, .22, .16), vColor * .55, .7) * light;
      if (vKind == SURGE && vOpen > 0.) {
        // A surge-flower opened by a daytime surge: its starburst, pale and unlit.
        vec3 star = starburst(p, mix(.3, 1., vOpen));
        float shape = clamp(star.x + star.y + star.z, 0., 1.) * vOpen;
        colour = mix(colour, mix(vColor, vec3(1.), .35) * light * 1.1, shape / max(alpha + shape, 1e-4));
        alpha = max(alpha, shape);
      }
      alpha *= 1. - vDot;
    }
    alpha *= vVisible * (.35 + .65 * fade);
    if (alpha <= .002) discard;
    fragColor = vec4(colour * alpha, alpha);
    return;
  }

  // Glow: the Long Night's light. A closed flower keeps only a hint of it.
  float glow = mix(CLOSED_GLOW[vKind], KIND_GAIN[vKind], vOpen);
  // Saturated colour: the palette pushed away from its grey.
  float lum = dot(vColor, vec3(.3, .59, .11));
  vec3 vivid = clamp(vec3(lum) + (vColor - vec3(lum)) * SATURATION, 0., 1.);
  vec3 pale = vec3(.97, 1., .9);

  vec3 colour;
  float gain;
  float r = length(vLocal);
  if (uPass == ${PASS_POOL}) {
    // A soft disc that falls to zero at its edge, weighted by the crowd so shared pools do not add up. A distant
    // pool is a round glow instead of a disc.
    float d = length(vDotLocal);
    vec3 disc = vColor * pow(max(0., 1. - r * r), 2.) * pow(vCrowd, -POOL_EXPONENT);
    vec3 dotGlow = vColor * exp(-d * d * DOT_FALLOFF) * pow(vCrowd, -POOL_EXPONENT);
    colour = mix(disc, dotGlow, vDot);
    gain = mix(POOL_GAIN, POOL_DOT_GAIN, vDot) * (vKind == SINGULAR ? 5. : 1.);
  } else if (uPass == ${PASS_STEM}) {
    // The stem, lit from above by its cup: faint, brightening toward the head.
    float across = 1. - smoothstep(.3, 1., abs(vLocal.x));
    float y2 = vLocal.y * vLocal.y;
    colour = vivid * across * (.03 + .4 * y2 * y2 * y2) * (1. - vDot);
    gain = 1.;
  } else if (vKind == SINGULAR) {
    // The singular bloom: a cupped lotus of translucent, iridescent petals in three layers (an outer fan, a middle
    // ring, an inner upright cluster), spreading as it opens, around a glowing blue-white heart.
    vec2 base = vec2(0., -.55);
    float petals = 0., rims = 0., hueAt = 0., weight = 0.;
    for (int layer = 0; layer < 3; layer++) {
      int count = layer == 0 ? 7 : layer == 1 ? 5 : 3;
      float spread = (layer == 0 ? 1.25 : layer == 1 ? .8 : .35) * mix(.45, 1., vOpen);
      float len = layer == 0 ? 1.15 : layer == 1 ? 1.25 : 1.05;
      float wide = layer == 0 ? .3 : layer == 1 ? .27 : .24;
      for (int k = 0; k < 7; k++) {
        if (k >= count) break;
        float a = count == 1 ? 0. : (float(k) / float(count - 1) * 2. - 1.) * spread;
        vec2 dir = vec2(sin(a), cos(a));
        vec2 rel = vLocal - base;
        float u = dot(rel, dir) / len, v = dot(rel, vec2(dir.y, -dir.x));
        if (u <= 0. || u >= 1.) continue;
        float halfWidth = wide * pow(sin(3.14159 * u), .8) * (1. - .25 * u);
        float edge = abs(v) / max(halfWidth, 1e-4);
        float inside = 1. - smoothstep(.85, 1., edge);
        if (inside <= 0.) continue;
        // Translucent: the body faint, the rim and the centre vein brighter.
        float rim = smoothstep(.55, .95, edge) * inside;
        float vein = exp(-edge * edge * 30.) * inside * .5;
        petals += inside * (.22 + .1 * float(layer)) + vein;
        rims += rim;
        hueAt += inside * (.11 * float(k) + .29 * float(layer) + .45 * u);
        weight += inside;
      }
    }
    // Iridescence: the hue drifts along each petal, between petals and slowly over time, softened toward white.
    float hue = hueAt / max(weight, 1e-4) + .06 * uSeconds + vRotation / 6.28318;
    vec3 rainbow = .5 + .5 * cos(6.28318 * (hue + vec3(0., .33, .67)));
    vec3 pearl = mix(vec3(.92, .95, 1.), rainbow, .5);
    vec2 toHeart = vLocal - vec2(0., -.2);
    float heart = exp(-dot(toHeart, toHeart) * 14.) * (.85 + .15 * sin(uSeconds * 1.3));
    float halo = exp(-r * r * .7) * .12;
    colour = pearl * (petals * .7 + rims * .9) + vec3(.75, .88, 1.) * (heart * .75 + halo);
    if (vDot > 0.) {
      float d = length(vDotLocal);
      colour = mix(colour, vec3(.85, .92, 1.) * exp(-d * d * DOT_FALLOFF) * DOT_GAIN, vDot);
    }
    gain = PETAL_GAIN;
  } else if (vKind == ECLIPSE) {
    // The corona: dark inside, a bright pale-gold rim, faint streamers radiating out, and deep red flickers (like
    // prominences) at a few places on the rim. It grows from a small ring as it opens.
    float rim = mix(.35, .62, vOpen);
    float theta = atan(vLocal.y, vLocal.x);
    float ringOff = (r - rim) / .05;
    float ring = exp(-ringOff * ringOff);
    float streamers = smoothstep(rim - .02, rim + .05, r) * exp(-(r - rim) * 2.4)
      * (.25 + .75 * pow(.5 + .5 * sin(theta * floor(vPetals + .5) * 1.5 + vRotation + .3 * sin(uSeconds * .4 + vRotation)), 6.));
    // Five prominences: deep red tongues licking out from the rim, each flickering at its own rate, and reddening the
    // streamers around them.
    float prominence = 0., glowRed = 0.;
    for (int k = 0; k < 5; k++) {
      float angle = vRotation * (1.7 + float(k)) + float(k) * 1.3;
      vec2 dir = vec2(cos(angle), sin(angle));
      float flicker = .55 + .45 * sin(uSeconds * (2.3 + float(k) * .7) + vRotation * 3. + float(k));
      // A tongue licking outward from the rim, never thinner or shorter than a couple of pixels, so it shows at a distance.
      float px = 1. / max(vHeadPx, 1.);
      float reach = max(.14 + .14 * flicker, 3. * px);
      float thick = max(.045, 1.4 * px);
      vec2 rel = vLocal - (rim + reach * .5) * dir;
      float along = dot(rel, dir), across = dot(rel, vec2(-dir.y, dir.x));
      prominence += exp(-along * along / (reach * reach * .3) - across * across / (thick * thick)) * flicker;
      glowRed += exp(-dot(vLocal - rim * dir, vLocal - rim * dir) * 18.) * flicker;
    }
    colour = mix(vColor, vec3(1., .3, .2), clamp(glowRed * .5, 0., .6)) * (ring * 1.2 + streamers * .45)
      + vec3(1., .12, .08) * prominence * 2.2;
    if (vDot > 0.) {
      // Far off, a dim point of its own warm colour, not a white smear.
      float d = length(vDotLocal);
      vec3 warm = clamp(vec3(lum) + (vColor - vec3(lum)) * 2.5, 0., 1.);
      colour = mix(colour, warm * exp(-d * d * DOT_FALLOFF * 1.5) * DOT_GAIN * .35, vDot);
    }
    gain = PETAL_GAIN;
  } else if (vKind == SURGE) {
    // The starburst: filaments that lengthen as the flower opens, bright beads at their tips, a hot core and a halo.
    vec3 star = starburst(vLocal, mix(.2, 1., vOpen));
    float halo = exp(-r * r * HALO_FALLOFF) * HALO_GAIN * .8;
    colour = vivid * (star.x * 1.1 + star.y * .9 + halo) + pale * (star.y * .45 + star.z * .4);
    if (vDot > 0.) {
      float d = length(vDotLocal);
      vec3 dotColour = vivid * exp(-d * d * DOT_FALLOFF) * DOT_GAIN + pale * exp(-d * d * DOT_FALLOFF * 4.) * DOT_GAIN * .5;
      colour = mix(colour, dotColour, vDot);
    }
    gain = PETAL_GAIN;
  } else if (vKind == VEILBELL) {
    // The cup, glowing from inside, its mouth brightest, with a soft halo.
    vec2 cup = bell(vLocal);
    float halo = exp(-r * r * HALO_FALLOFF) * HALO_GAIN * pow(vCrowd, -HALO_EXPONENT);
    colour = vivid * (cup.x * .55 + halo) + pale * cup.y * .9;
    if (vDot > 0.) {
      float d = length(vDotLocal);
      vec3 dotColour = vivid * exp(-d * d * DOT_FALLOFF) * DOT_GAIN + pale * exp(-d * d * DOT_FALLOFF * 4.) * DOT_GAIN * .5;
      colour = mix(colour, dotColour, vDot);
    }
    gain = PETAL_GAIN;
  } else {
    // A lantern. Lobes: the petal tips are at radius 1, the gaps between them at about .38.
    float theta = atan(vLocal.y, vLocal.x);
    float lobe = abs(cos(.5 * floor(vPetals + .5) * (theta - vRotation)));
    float tip = .38 + .62 * pow(lobe, 1.4);
    float petal = 1. - smoothstep(tip - .10, tip + .02, r);
    float shade = mix(.8, 1., smoothstep(0., 1., r));
    float bloom = exp(-r * r * BLOOM_FALLOFF) * BLOOM_GAIN * pow(vCrowd, -BLOOM_EXPONENT);
    float halo = exp(-r * r * HALO_FALLOFF) * HALO_GAIN * pow(vCrowd, -HALO_EXPONENT);
    float centre = exp(-r * r * CENTRE_FALLOFF) * CENTRE_GAIN * pow(vCrowd, -CENTRE_EXPONENT);
    colour = vivid * (petal * shade * pow(vCrowd, -PETAL_EXPONENT) + bloom + halo) + pale * centre;
    if (vDot > 0.) {
      // The distant dot: a round glow of the same colour, with a small hot centre.
      float d = length(vDotLocal);
      vec3 dotColour = vivid * exp(-d * d * DOT_FALLOFF) * DOT_GAIN * pow(vCrowd, -BLOOM_EXPONENT)
        + pale * exp(-d * d * DOT_FALLOFF * 4.) * DOT_GAIN * .5 * pow(vCrowd, -CENTRE_EXPONENT);
      colour = mix(colour, dotColour, vDot);
    }
    gain = PETAL_GAIN;
  }
  fragColor = vec4(colour * vIntensity * fade * gain * glow, 1.);
}`

const UNIFORM_NAMES = [
  "uForward", "uRight", "uUp", "uPlane", "uAspect", "uPixel", "uNight", "uSeconds", "uPass", "uMode", "uDay",
  "uOpen", "uVistaSize", "uVistaRowScale", "uVistaDepth", "uOnlyKind", "uSkipKind", "uWaves", "uPanini",
]

// vistaDepth() returns the scene's vista state { texture (depth), size, rowScale } at draw time. The returned object:
// setMeadow(meadow | null), draw(u), destroy().
export function createFlowers(gl, { vistaDepth }) {
  const built = []
  try {
    const prog = program(gl, vertexSource, fragmentSource)
    built.push(() => gl.deleteProgram(prog))
    const U = Object.fromEntries(UNIFORM_NAMES.map(name => [name, gl.getUniformLocation(prog, name)]))
    const vao = gl.createVertexArray()
    built.push(() => gl.deleteVertexArray(vao))
    gl.bindVertexArray(vao)

    const corners = gl.createBuffer()
    built.push(() => gl.deleteBuffer(corners))
    gl.bindBuffer(gl.ARRAY_BUFFER, corners)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

    const instances = gl.createBuffer()
    built.push(() => gl.deleteBuffer(instances))
    gl.bindBuffer(gl.ARRAY_BUFFER, instances)
    for (const [index, size, offset] of INSTANCE_ATTRIBUTES) {
      gl.enableVertexAttribArray(index)
      gl.vertexAttribPointer(index, size, gl.FLOAT, false, STRIDE_BYTES, offset)
      gl.vertexAttribDivisor(index, 1)
    }
    gl.bindVertexArray(null)
    gl.useProgram(prog)
    gl.uniform1i(U.uVistaDepth, 0)

    let count = 0
    return {
      // The meadow's flowers go to the instance buffer. null (or an empty meadow) draws nothing.
      setMeadow(meadow) {
        if (!meadow || meadow.flowers.length === 0) {
          count = 0
          return
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, instances)
        gl.bufferData(gl.ARRAY_BUFFER, flowerInstances(meadow), gl.STATIC_DRAW)
        count = meadow.flowers.length
      },
      // u: { site, floralNight, open, seconds, day, forward, right, up, plane, pixel, aspect, onlyKind?, skipKind? } in the
      // scene's local frame. onlyKind / skipKind (KIND values) draw one kind alone or all but one, so the New Year's blooms
      // can be drawn after the mist and cut through it.
      // (east, north, up, km). open is kindOpenness() (one value per kind). site must be "pole". The glow draws when
      // floralNight is above NIGHT_FLOOR, the daylight buds when day is above DAY_FLOOR. seconds is wall-clock weather
      // time; pixel is frame.pixel (2 · plane / drawing-buffer height), so device pixels are counted once.
      draw(u) {
        // The night lights the glade; an eclipse with the sun up lights the eclipse-blooms alone.
        const glowing = u.floralNight > NIGHT_FLOOR || (u.open?.[KIND.ECLIPSE] ?? 0) > .001
        const budding = u.day > DAY_FLOOR
        if (u.site !== "pole" || count === 0 || !(glowing || budding)) return
        const vista = vistaDepth()
        gl.useProgram(prog)
        gl.bindVertexArray(vao)
        gl.enable(gl.BLEND)
        gl.uniform3fv(U.uForward, u.forward)
        gl.uniform3fv(U.uRight, u.right)
        gl.uniform3fv(U.uUp, u.up)
        gl.uniform1f(U.uPlane, u.plane)
        gl.uniform1f(U.uAspect, u.aspect)
        gl.uniform1f(U.uPanini, u.panini ?? 0)
        gl.uniform1f(U.uPixel, u.pixel)
        gl.uniform1f(U.uNight, u.floralNight)
        gl.uniform1f(U.uSeconds, u.seconds)
        gl.uniform1f(U.uDay, u.day)
        gl.uniform1fv(U.uOpen, Float32Array.from(u.open ?? new Array(KIND_COUNT).fill(1)))
        gl.uniform1i(U.uOnlyKind, u.onlyKind ?? -1)
        gl.uniform1i(U.uSkipKind, u.skipKind ?? -1)
        gl.uniform4fv(U.uWaves, u.waves ?? new Float32Array(MAX_WAVES * 4))
        gl.uniform2i(U.uVistaSize, vista.size[0], vista.size[1])
        gl.uniform1f(U.uVistaRowScale, vista.rowScale)
        gl.activeTexture(gl.TEXTURE0)
        gl.bindTexture(gl.TEXTURE_2D, vista.texture)
        if (budding) {
          // Premultiplied alpha over the scene.
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
          gl.uniform1i(U.uMode, MODE_PIGMENT)
          for (const pass of PIGMENT_ORDER) {
            gl.uniform1i(U.uPass, pass)
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count)
          }
        }
        if (glowing) {
          gl.blendFunc(gl.ONE, gl.ONE)
          gl.uniform1i(U.uMode, MODE_GLOW)
          for (const pass of GLOW_ORDER) {
            gl.uniform1i(U.uPass, pass)
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count)
          }
        }
        // The scene's blend state, which the next frame's first pass expects.
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
        gl.bindVertexArray(null)
      },
      destroy() {
        gl.deleteVertexArray(vao)
        gl.deleteBuffer(corners)
        gl.deleteBuffer(instances)
        gl.deleteProgram(prog)
      },
    }
  } catch (error) {
    // Release what was built, in reverse, so a failed build leaves no GL object behind.
    for (const release of built.reverse()) {
      try {
        release()
      } catch (releaseError) {
        console.error(releaseError)
      }
    }
    throw error
  }
}
