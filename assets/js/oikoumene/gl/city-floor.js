// Synydron's city floor (sim/city.js): the circle on the plain as a mesh with a baked texture, drawn over the scene so
// its edge and its river scratch (and later its sigil) are crisp, finer than the terrain vista resolves. Lit and hazed
// like the terrain (gl/surface.js), so it sits in the same light and air. Nothing stands between the floating gallery
// and the city, so it is drawn without a depth test, blended at its soft rim.
import { PROJECTION_GLSL } from "./projection.js"
import { program } from "./context.js"
import { cityFloorMesh, cityCircle, cityLenses, PUPIL_FRACTION, IRIS_FRACTION, SPIRE_CODE, SPIRE_SPAN } from "../sim/city.js"
import { moonRadius } from "../sim/core.js"
import { SHADOW_GLSL, SHADOW_UNIFORMS } from "./academy.js"
import { GNOSIS_GLSL, NET_CREST, SILVER_CREST, SPIRE_SLUICE, gnosisState } from "./gnosis.js"
import { FILIGREE_VORTICES } from "../sim/filigree.js"
import { MAX_DROPS } from "./filigree.js"
import { LAND_NOISE_GLSL, LAND_LIGHT_GLSL } from "./land.js"
import { RIVER_GLSL, riverSeconds } from "./anyder.js"
import { riverGlow } from "./river-light.js"
import { anyderCourse } from "../sim/anyder.js"
import { surfaceTerrainStyles } from "../sim/sites.js"
// The river's bend pools under the two vortices (km from the city's centre); the heart is the centre.
const BENDS = FILIGREE_VORTICES

// The eyes' pupils as obsidian lenses (Synydron plan, 2026-12-09): low domes of dark polished glass, convex mirrors
// like a Claude glass, so each holds a fish-eye of the whole sky: the giant with its phase, and the sun's glint.
// Drawn exactly here over the bake's dark disc, so they stay crisp however far the view zooms in.
const LENSES = cityLenses()
// The dome's slope at its rim (radians): wide enough that the giant (35° in radius, about 65° from the mirror
// direction in the default view) sits well inside.
const LENS_RIM_SLOPE = .95
// The obsidian's dark mirror: how much of the reflection comes back looking straight in, rising to all of it at a
// graze (Schlick). Deliberately more than real obsidian (about 4%), so the reflection reads.
const LENS_MIRROR = .34
// The giant as the lens sees it: its clouds' colour, and how dark its night side is.
const LENS_GIANT = [.93, .8, .62]
const LENS_GIANT_NIGHT = .025
const f = v => v.toFixed(4)
// The river's straight legs through the city (km from the observer: ends, and how far along its course each starts),
// for its living water (gl/anyder.js), drawn wherever the bake has the river's colour (so not under the bridges).
const { points: RIVER_POINTS, scratch: RIVER_LEGS, width: RIVER_WIDTH } = surfaceTerrainStyles.near.river
const LEGS = []
{
  const { enter, step } = anyderCourse()
  let along = enter * step
  for (let k = RIVER_LEGS[0]; k < RIVER_LEGS[1]; k++) {
    const [a, b] = [RIVER_POINTS[k], RIVER_POINTS[k + 1]]
    LEGS.push({ a, b, along })
    along += Math.hypot(b[0] - a[0], b[1] - a[1])
  }
}
// Gnosis by night (step 7's first part, 2026-12-09; the user: "a deep, bright, magical-unnatural purple", liquid).
// The lenses glow from within and their iris pools fill with luminous liquid, rippling outward from the lens and
// brimming at the gold rim, lapping over it in places. It wakes as the daylight fades (the noon eclipse wakes it too,
// since the eclipse dims the day), and is brighter the fuller the giant the eyes look up at.
const IRIS_RATIO = IRIS_FRACTION / PUPIL_FRACTION        // the iris pool's radius in pupil radii
// (The colour and the night's clock are shared with the academy: gl/gnosis.js.)
// The welling (2026-12-09; the user: the first burst should come *from* the lens, welling up, not fade in): as the
// gnosis wakes (0–1 over dusk, by the day's fall) each eye fills from the lens's heart outward. The lens lights from
// a point to its rim over the first WELL_LENS of the wake, the liquid then wells over the lens's edge and runs out
// across the pool behind a bright crest until WELL_POOL, and only then laps over the gold rim. Each eye starts a little
// apart from the others (up to WELL_STAGGER of the wake). At dawn it drains back the same way.
const WELL_LENS = .3, WELL_POOL = .8, WELL_STAGGER = .2
// The ripples: rings per pupil radius, their outward speed (pupil radii a second), and how far the lapping light
// reaches past the rim (pupil radii).
const RIPPLE_RINGS = 2.2, RIPPLE_SPEED = .16, LAP_REACH = 1.1
// The network's canals (sim/city.js gnosisNetwork): once the pools have brimmed, a front runs out from them along the
// channels (its timing: gl/gnosis.js) behind a crest; once filled, pulses NET_PULSE km apart travel outward at
// NET_PULSE_SPEED km a second. The spires' sluices fill by the spires' own clock. The silver (the confluences' spill
// and the glyphwork it is channelled into) spreads by its own front, shimmering as it goes.
const NET_PULSE = .42, NET_PULSE_SPEED = .022

const vertexSource = `#version 300 es
precision highp float;
uniform vec3 uForward, uRight, uUp;
uniform float uPlane, uAspect, uLevelZ;
layout(location = 0) in vec3 aPos;
out vec3 vPos;
${PROJECTION_GLSL}
void main() {
  // The city's level relative to the eye, falling away with the moon's curve.
  vec3 p = vec3(aPos.xy, uLevelZ - dot(aPos.xy, aPos.xy) / ${(2 * moonRadius).toFixed(1)});
  vPos = p;
  float w = paniniDepth(p);
  gl_Position = vec4(dot(p, uRight) / (uPlane * uAspect), dot(p, uUp) / uPlane, w * .5, w);
}`

const fragmentSource = `#version 300 es
precision highp float;
uniform sampler2D uFloor;
uniform vec3 uSun, uSkyColor, uLowColor;
uniform vec2 uCentre;
uniform float uRadius, uDay, uFarSkylight;
uniform vec3 uGiant;
uniform float uGiantSize;
uniform int uOne;
uniform vec3 uLenses[${LENSES.length}];
uniform float uGnosis, uWake, uSeconds;
uniform sampler2D uNetMask, uNetDistance;
uniform float uNetOn, uNetScale, uNetFront;
uniform vec4 uSpire;
uniform float uSilverFront, uSilverScale;
// The drain (gl/filigree.js): drops in the river's middle leg (xy where they are, z strength), the two bend pools and
// the heart (eye frame), each vortex's flare and the heart's glow.
uniform vec3 uDrops[${MAX_DROPS}];
uniform vec2 uBendA, uBendB, uHeartAt, uVortexFlare;
uniform float uHeart;
in vec3 vPos;
out vec4 fragColor;
${SHADOW_GLSL}
${LAND_NOISE_GLSL}
${LAND_LIGHT_GLSL}
// What a lens mirrors in direction R: the sky (paler low down, the ground's dark below the horizon), the giant lit by
// the sun with its phase, and the sun's glint.
// \`soft\`: the change in R's direction across a pixel (radians), to smooth the giant's limb.
vec3 lensReflection(vec3 R, float soft) {
  vec3 sky = mix(uSkyColor + uLowColor * .45, uSkyColor * .8, smoothstep(0., .55, R.z));
  sky = mix(sky, uLowColor * .12 + vec3(.01), smoothstep(.02, -.08, R.z));
  float gc = dot(R, uGiant);
  float limb = sqrt(1. - uGiantSize * uGiantSize);
  float w = uGiantSize * soft + 1e-4;
  float onGiant = smoothstep(limb - w, limb + w, gc);
  if (onGiant > 0.) {
    // The point on the giant's sphere this ray meets, and its light.
    vec3 q = (R - uGiant * gc) / uGiantSize;
    float qq = min(1., dot(q, q));
    vec3 N = q - uGiant * sqrt(1. - qq);
    float lit = smoothstep(-.04, .18, dot(N, uSun));
    // A hint of its bands, across its disc as the lens sees it.
    float band = .9 + .1 * sin(q.z * 19.);
    vec3 giant = vec3(${LENS_GIANT.map(f).join(", ")}) * band * (${f(LENS_GIANT_NIGHT)} + lit * (.75 + .25 * qq));
    sky = mix(sky, giant, onGiant);
  }
  float sunUp = smoothstep(-.02, .03, uSun.z);
  return sky + vec3(1., .96, .88) * sunUp * (pow(max(0., dot(R, uSun)), 900.) * 40. + pow(max(0., dot(R, uSun)), 60.) * .5);
}
float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise3(vec3 p) {
  vec3 i = floor(p), u = fract(p);
  u = u * u * (3. - 2. * u);
  float a = mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), u.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), u.x), u.y);
  float b = mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), u.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), u.x), u.y);
  return mix(a, b, u.z);
}
// Noise round the circle at angle ang (r: its radius in noise cells, so the angular detail; no seam at ±π), along w.
float ring(float ang, float r, float w) { return noise3(vec3(cos(ang) * r, sin(ang) * r, w)); }
// Gnosis's colour for a level 0–1+: deep, then the bright purple, then hot at the top.
${GNOSIS_GLSL}
${RIVER_GLSL}
const vec4 LEGS[${LEGS.length}] = vec4[${LEGS.length}](${LEGS.map(({ a, b }) => `vec4(${[...a, ...b].map(f).join(", ")})`).join(", ")});
const float LEG_ALONG[${LEGS.length}] = float[${LEGS.length}](${LEGS.map(({ along }) => f(along)).join(", ")});
// The river at a point of the floor, over the bake's flat water (\`painted\`: the floor's own colour): its colour lit,
// with how much of it shows here in a; and the light it carries past the heart.
vec4 cityRiver(vec3 p, vec3 painted, float px, float lit, inout vec3 glow) {
  float best = 1e9, s = 0., across = 0., carried = 1.;
  vec2 dir = vec2(0., -1.);
  for (int i = 0; i < ${LEGS.length} * uOne; i++) {
    vec2 leg = LEGS[i].zw - LEGS[i].xy, q = p.xy - LEGS[i].xy;
    float span = length(leg);
    vec2 d = leg / span;
    float t = clamp(dot(q, d), 0., span), off = length(q - d * t);
    if (off < best) { best = off; s = LEG_ALONG[i] + t; dir = d; across = q.y * d.x - q.x * d.y; }
  }
  float halfKm = ${f(RIVER_WIDTH / 2)};
  // The three pools: water spreading in slow rings from the bends' vortices and the heart.
  for (int i = 0; i < 3 * uOne; i++) {
    vec2 centre = i == 0 ? uBendA : i == 1 ? uBendB : uHeartAt, q = p.xy - centre;
    float r = length(q);
    if (r > .36) continue;
    best = 0.; halfKm = .42; dir = q / max(r, .001); across = .7 * q.x * q.y / max(r, .05); s = LEG_ALONG[1] + r + float(i) * 7.;
    // (The heart and the upper pool have their own light, below; the lower pool passes the river's on.)
    carried = length(centre - LEGS[2].xy) < .1 ? .55 : 0.;
    if (carried > 0.) s = LEG_ALONG[2] + .1 + r;
  }
  if (best > halfKm * 1.02) return vec4(0.);
  vec3 off = (painted - vec3(${[44, 104, 118].map(v => f(v / 255)).join(", ")})) * vec3(1., 1., 1.);
  float shown = 1. - smoothstep(.05, .16, length(off));
  if (shown <= 0.) return vec4(0.);
  float depth = length(p);
  vec3 water = riverWater(s, across, halfKm, .004, dir, p / depth, depth, px, lit);
  glow += riverGnosis(s, across, halfKm, px) * shown * carried * smoothstep(${f((LEGS[1].along + LEGS[2].along) / 2 + .2)}, ${f((LEGS[1].along + LEGS[2].along) / 2 + .42)}, s);
  return vec4(water, shown);
}
// The liquid in an iris pool: s the distance from the lens's centre in pupil radii, ang the angle round it,
// fine how much of the ripples' detail the pixel can show, k the lens's own phase.
float pool(float s, float ang, float fine, float k) {
  float t = uSeconds;
  // Wavering rings travelling outward from the lens, bent by a slow swirl.
  float warp = ring(ang, 1.2, k + t * .05) * 1.4;
  float rings = .5 + .5 * sin(6.2832 * (s * ${f(RIPPLE_RINGS)} - t * ${f(RIPPLE_SPEED * RIPPLE_RINGS)}) + warp * 3.);
  float churn = ring(ang, 1.6, k + s * 2. - t * .3) * ring(ang + 1., 3.2, s * 3.5 - t * .45 - k);
  float source = exp(-(s - 1.) * 1.1);
  float meniscus = smoothstep(${f(IRIS_RATIO)} - .55, ${f(IRIS_RATIO)} - .04, s);
  float breathe = .85 + .15 * sin(t * .5 + k * 1.7);
  return breathe * (.42 + .55 * source + .4 * meniscus + fine * (.22 * rings + .5 * churn - .2));
}
// The lens at this point of the floor, if any: rgb its colour, a its cover (0 outside every lens); and the gnosis's
// light here (\`glow\`), from the lens, its pool and the lapping past its rim. \`px\`: a pixel's footprint on the floor
// (km), taken outside the loop (derivatives are undefined in non-uniform control flow).
vec4 lens(vec3 p, float px, out vec3 glow) {
  glow = vec3(0.);
  vec4 surface = vec4(0.);
  float reach = ${f(IRIS_RATIO + LAP_REACH)};
  for (int i = 0; i < ${LENSES.length} * uOne; i++) {
    vec2 d = p.xy - uLenses[i].xy;
    float a = uLenses[i].z;
    float dist = length(d);
    if (dist > a * reach) continue;
    float s = dist / a, k = float(i) * 2.39;
    float ang = atan(d.y, d.x);
    float fine = 1. - smoothstep(.08, .3, px / a);
    if (uWake > 0.) {
      // This eye's own wake, and how far its light has welled out (pupil radii; ragged, a little ahead in places).
      float w = clamp((uWake - fract(k * .618) * ${f(WELL_STAGGER)}) / ${f(1 - WELL_STAGGER)}, 0., 1.);
      float front = w < ${f(WELL_LENS)} ? w / ${f(WELL_LENS)}
        : 1. + (${f(IRIS_RATIO)} - 1.) * smoothstep(0., 1., (w - ${f(WELL_LENS)}) / ${f(WELL_POOL - WELL_LENS)});
      float rag = (ring(ang, 1.8, k + uSeconds * .08) - .5) * .35 * smoothstep(1., 1.3, front);
      float ahead = s - front - rag;
      float filled = 1. - smoothstep(-.12, .04, ahead);
      // The crest: a bright swell riding the front, gone once the pool is full.
      float crest = exp(-ahead * ahead / .02) * (1. - smoothstep(${f(WELL_POOL - .05)}, ${f(WELL_POOL + .1)}, w)) * step(.001, w);
      float brimmed = smoothstep(${f(WELL_POOL - .05)}, 1., w);
      if (s < 1.) {
        // The lens lit from within: brightest at its heart, slowly turning light inside the glass.
        float swirl = ring(ang + uSeconds * .2, 1.2, k + s * 3. - uSeconds * .25);
        glow += gnosisColour((.75 + .55 * (1. - s * s) + fine * .25 * (swirl - .5)) * filled + .5 * crest) * uGnosis;
      } else if (s < ${f(IRIS_RATIO)}) {
        float edge = 1. - smoothstep(${f(IRIS_RATIO)} - px / a, ${f(IRIS_RATIO)}, s);
        glow += gnosisColour(pool(s, ang, fine, k) * filled + .6 * crest) * uGnosis * edge;
      } else {
        // Lapping over the gold rim in slow tongues, and a soft light on the garden round it.
        float lap = smoothstep(.5, .85, ring(ang, 2.2, uSeconds * .12 + k));
        float past = s - ${f(IRIS_RATIO)};
        float tongue = lap * (1. - smoothstep(0., ${f(LAP_REACH)} * (.4 + .6 * lap), past));
        float halo = exp(-past * 3.2) * .3;
        glow += gnosisColour((.55 * tongue + halo) * brimmed) * uGnosis;
      }
    }
    if (s > 1.05) continue;
    float cover = 1. - smoothstep(a - px, a, dist);
    // The dome's normal: tilting outward linearly to LENS_RIM_SLOPE at the rim.
    float tilt = min(s, 1.) * ${f(LENS_RIM_SLOPE)};
    vec3 n = vec3(d / max(dist, 1e-7) * sin(tilt), cos(tilt));
    vec3 v = normalize(p);
    vec3 R = reflect(v, n);
    float cosine = max(0., -dot(v, n));
    float mirror = ${f(LENS_MIRROR)} + (1. - ${f(LENS_MIRROR)}) * pow(1. - cosine, 5.);
    // The glass itself: near black, a faint violet depth; its inner light shows less where it mirrors more.
    vec3 body = vec3(.012, .008, .02);
    glow *= mix(1., 1. - mirror, cover);
    surface = vec4(body + lensReflection(R, 2. * ${f(LENS_RIM_SLOPE)} * px / a) * mirror, cover);
  }
  return surface;
}
void main() {
  vec2 uv = (vPos.xy - uCentre) / (2. * uRadius) + .5;
  vec4 floorColour = texture(uFloor, uv);
  // The rim smoothed over a pixel, whatever the texture's resolution there.
  float r = length(vPos.xy - uCentre);
  float rim = 1. - smoothstep(uRadius - fwidth(r), uRadius, r);
  float alpha = floorColour.a * rim;
  if (alpha <= 0.) discard;
  // The terrain's light and haze (gl/surface.js): level ground, so the sun's height is its diffuse term.
  float depth = length(vPos);
  float skylight = .24 * uDay * smoothstep(18., 82., depth) + uFarSkylight;
  // The academy's shadows fall on it (gl/academy.js).
  float light = .14 + .38 * uDay + .46 * uDay * max(0., uSun.z) * sunShadow(vPos, vec3(0., 0., 1.)) + skylight;
  float haze = (1. - exp(-depth * .009)) * (.24 + .32 * uDay);
  vec3 lit = floorColour.rgb * light;
  // The lenses carry their own light (a mirror's, not the floor's diffuse).
  vec2 footprint = fwidth(vPos.xy);
  vec3 glow;
  vec4 l = lens(vPos, max(footprint.x, footprint.y), glow);
  vec4 river = cityRiver(vPos, floorColour.rgb, max(footprint.x, footprint.y) * .6, max(0., uSun.z) * sunShadow(vPos, vec3(0., 0., 1.)), glow);
  lit = mix(lit, river.rgb, river.a);
  lit = mix(lit, l.rgb, l.a);
  // The network: twin canals of liquid light along the sigil's circles, filling from the pools behind a crest.
  if (uNetOn > 0. && uNetFront > 0.) {
    vec4 m = texture(uNetMask, uv);
    float network = uGnosis * smoothstep(${f(WELL_POOL)}, 1., uWake);
    if (m.r + m.g > .002) {
      ivec2 size = textureSize(uNetDistance, 0);
      vec2 q = texelFetch(uNetDistance, clamp(ivec2(uv * vec2(size)), ivec2(0), size - 1), 0).rg * 255.;
      float code = q.x * 256. + q.y;
      if (code > ${SPIRE_CODE - .5} && code < 65534.5) {
        // A spire's sluice, from its eye to its foot: filled over the spire's first phase.
        float k = floor((code - ${SPIRE_CODE}.) / ${SPIRE_SPAN}.);
        float along = (code - ${SPIRE_CODE}. - k * ${SPIRE_SPAN}.) / ${SPIRE_SPAN - 1}.;
        float sp = k < .5 ? uSpire.x : k < 1.5 ? uSpire.y : k < 2.5 ? uSpire.z : uSpire.w;
        float level = climb(along, clamp(sp / ${f(SPIRE_SLUICE)}, 0., 1.) * 1.1, .08);
        level *= .7 + .3 * sin(6.2832 * (along * 3. - uSeconds * .2));
        glow += (gnosisColour(level) * m.r + gnosisColour(level * .55) * m.g * .3) * network;
      } else if (code < ${SPIRE_CODE}.) {
        float D = code / ${SPIRE_CODE - 1}. * uNetScale;
        float ahead = D - uNetFront;
        float filled = 1. - smoothstep(-${f(NET_CREST)}, 0., ahead);
        float crest = exp(-ahead * ahead / ${f(NET_CREST * NET_CREST)});
        float pulse = .5 + .5 * sin(6.2832 * (D / ${f(NET_PULSE)} - uSeconds * ${f(NET_PULSE_SPEED / NET_PULSE)}));
        float level = filled * (.62 + .38 * pulse) + .85 * crest;
        glow += (gnosisColour(level) * m.r + gnosisColour(level * .55) * m.g * .3) * network;
      }
    }
    if (m.b > .004 && uSilverFront > 0.) {
      // The silver: the confluences' spill and the glyphwork round every rosette, behind its own front.
      ivec2 size = textureSize(uNetDistance, 0);
      vec2 q = texelFetch(uNetDistance, clamp(ivec2(uv * vec2(size)), ivec2(0), size - 1), 0).ba * 255.;
      float code = q.x * 256. + q.y;
      if (code < 65534.5) {
        float S = code / 65534. * uSilverScale;
        float ahead = S - uSilverFront;
        float level = (1. - smoothstep(-${f(SILVER_CREST)}, 0., ahead)) * (.7 + .3 * sin(6.2832 * (S / .3 - uSeconds * .08)))
          + .9 * exp(-ahead * ahead / ${f(SILVER_CREST * SILVER_CREST)});
        glow += silverColour(level * .85) * m.b * network;
      }
    }
  }
  // The gnosis is light of its own: added over the floor, dimmed (not tinted) by the haze.
  // The drain: drops of light running down the river's middle leg from the bend pools to the heart; the bend pools
  // flaring as their vortices eat; the heart brightening with each drop that arrives.
  // (Not gated by the wake: drops already in the river reach the heart, and the heart keeps a shimmer into the
  // morning, dimmed by daylight; the filigree feeding them always finishes its course.)
  {
    float gate = uGnosis;
    vec2 leg = uBendB - uBendA;
    float legLength = length(leg);
    vec2 dir = leg / legLength, rel = vPos.xy - uBendA;
    float along = dot(rel, dir), across = abs(rel.x * dir.y - rel.y * dir.x);
    if (across < .12 && along > -.4 && along < legLength + .4) {
      float water = 1. - smoothstep(.07, .09, across);
      float drops = 0.;
      for (int i = 0; i < ${MAX_DROPS} * uOne; i++) {
        if (uDrops[i].z <= 0.) continue;
        vec2 d = vPos.xy - uDrops[i].xy;
        // Drawn out along the leg, the width of the water across it.
        float a = dot(d, dir), c = d.x * dir.y - d.y * dir.x;
        drops += uDrops[i].z * exp(-a * a / .006 - c * c / .004);
      }
      glow += gnosisColour(min(1.4, drops * 1.2)) * water * gate;
    }
    for (int v = 0; v < 2 * uOne; v++) {
      float flare = v == 0 ? uVortexFlare.x : uVortexFlare.y;
      if (flare <= 0.) continue;
      float d = length(vPos.xy - (v == 0 ? uBendA : uBendB));
      float ripple = .75 + .25 * sin(d * 60. - uSeconds * 4.);
      glow += gnosisColour(flare * .8 * ripple) * (1. - smoothstep(.3, .36, d)) * gate;
    }
    float dh = length(vPos.xy - uHeartAt);
    if (uHeart > 0. && dh < .34) {
      float ripple = .8 + .2 * sin(dh * 45. - uSeconds * 2.);
      float shimmer = .85 + .15 * sin(uSeconds * 1.3 + dh * 20.);
      // Daylight dims it a little (its rest is already a shimmer): the river it feeds still runs bright.
      float heart = uHeart * mix(1., .75, smoothstep(.05, .5, uDay)) * shimmer;
      glow += gnosisColour((.35 + .9 * heart) * ripple) * heart * (1. - smoothstep(.26, .32, dh)) * gate;
    }
  }
  vec3 col = mix(lit, uSkyColor + uLowColor * .35, haze) + glow * (1. - haze * .6);
  fragColor = vec4(col * alpha, alpha);
}`

const UNIFORMS = ["uForward", "uRight", "uUp", "uPlane", "uAspect", "uPanini", "uLevelZ", "uFloor", "uSun", "uSkyColor",
  "uLowColor", "uCentre", "uRadius", "uDay", "uFarSkylight", "uGiant", "uGiantSize", "uOne", "uLenses", "uGnosis", "uWake", "uSeconds", "uNetMask", "uNetDistance", "uNetOn", "uNetScale", "uNetFront", "uSpire", "uSilverFront", "uSilverScale", "uDrops", "uBendA", "uBendB", "uHeartAt", "uVortexFlare", "uHeart", "uRiverSeconds", "uRiverGlow", "uRiverLight", ...SHADOW_UNIFORMS]

// Returns { setTexture({ size, data }), draw(frame, { site, width, height, eye }), destroy() }. Draws only at Synydron,
// once its texture (baked in the worker) and its vista (which carries the eye's height) are in.
// Rows of a 2048² city texture uploaded per frame (about 2 MB).
export const CITY_BAND_ROWS = 256

export function createCityFloor(gl, key = "near") {
  const prog = program(gl, vertexSource, fragmentSource)
  const U = Object.fromEntries(UNIFORMS.map(name => [name, gl.getUniformLocation(prog, name)]))
  const mesh = cityFloorMesh(key)
  const circle = cityCircle(key)
  const vao = gl.createVertexArray()
  gl.bindVertexArray(vao)
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, mesh.positions, gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0)
  const indexBuffer = gl.createBuffer()
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW)
  gl.bindVertexArray(null)
  const count = mesh.indices.length
  let tex = null
  let net = null
  // Textures part-way up: { size, data, mip, row, tex, done } (pump).
  const uploads = []
  const lensData = new Float32Array(LENSES.flat())
  return {
    // The floor and the gnosis network arrive as three 2048² textures; each goes up a band of rows per frame (pump, from
    // the frame loop), not in one go (it froze the page when they arrived), and is swapped in once complete.
    setTexture({ size, data }) {
      uploads.push({ size, data, mip: true, row: 0, tex: null, done: next => { if (tex) gl.deleteTexture(tex); tex = next } })
    },
    setGnosis({ size, masks, distance, scale, maxCost, silverScale }) {
      const pending = { mask: null, distance: null }
      const finish = () => {
        if (!pending.mask || !pending.distance) return
        if (net) { gl.deleteTexture(net.mask); gl.deleteTexture(net.distance) }
        net = { mask: pending.mask, distance: pending.distance, scale, maxCost, silverScale }
      }
      uploads.push({ size, data: masks, mip: true, row: 0, tex: null, done: t => { pending.mask = t; finish() } })
      // The distances are two bytes each (canals RG, silver BA): read texel-exact, never blended.
      uploads.push({ size, data: distance, mip: false, row: 0, tex: null, done: t => { pending.distance = t; finish() } })
    },
    // One band of the next pending upload.
    pump(rows = CITY_BAND_ROWS) {
      const job = uploads[0]
      if (!job) return
      const { size } = job
      if (!job.tex) {
        job.tex = gl.createTexture()
        gl.bindTexture(gl.TEXTURE_2D, job.tex)
        gl.texStorage2D(gl.TEXTURE_2D, job.mip ? Math.floor(Math.log2(size)) + 1 : 1, gl.RGBA8, size, size)
      }
      gl.bindTexture(gl.TEXTURE_2D, job.tex)
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
      const r0 = job.row, r1 = Math.min(size, r0 + rows)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, r0, size, r1 - r0, gl.RGBA, gl.UNSIGNED_BYTE, job.data.subarray(r0 * size * 4, r1 * size * 4))
      job.row = r1
      if (r1 < size) { gl.bindTexture(gl.TEXTURE_2D, null); return }
      if (job.mip) {
        // Mipmapped and anisotropic: the floor is seen obliquely, from far off.
        gl.generateMipmap(gl.TEXTURE_2D)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
        const aniso = gl.getExtension("EXT_texture_filter_anisotropic")
        if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
      } else {
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
      }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.bindTexture(gl.TEXTURE_2D, null)
      uploads.shift()
      job.done(job.tex)
    },
    draw(frame, { site, width, height, eye, shadow, seconds = 0, drain = null, riverLight = null }) {
      if (site !== key || !tex || eye === undefined) return
      gl.useProgram(prog)
      gl.bindVertexArray(vao)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.uniform1i(U.uFloor, 0)
      // The academy's shadow map (or none: off).
      if (shadow) shadow(gl, U, 1)
      else gl.uniform1f(U.uShadowOn, 0)
      gl.uniform3fv(U.uForward, frame.forward)
      gl.uniform3fv(U.uRight, frame.right)
      gl.uniform3fv(U.uUp, frame.up)
      gl.uniform1f(U.uPlane, frame.plane)
      gl.uniform1f(U.uAspect, width / height)
      gl.uniform1f(U.uPanini, frame.panini ?? 0)
      gl.uniform1f(U.uLevelZ, eye.level - eye.height)
      gl.uniform3fv(U.uSun, frame.sun)
      gl.uniform3fv(U.uSkyColor, frame.skyColor)
      gl.uniform3fv(U.uLowColor, frame.lowColor)
      gl.uniform2f(U.uCentre, circle.east, circle.north)
      gl.uniform1f(U.uRadius, circle.radius)
      gl.uniform1f(U.uDay, frame.day)
      gl.uniform1f(U.uFarSkylight, frame.farSkylight)
      gl.uniform1f(U.uRiverSeconds, riverSeconds(seconds))
      gl.uniform1f(U.uRiverGlow, riverLight ? riverGlow(frame) : 0)
      riverLight?.(U.uRiverLight)
      gl.uniform3fv(U.uGiant, frame.giant)
      gl.uniform1f(U.uGiantSize, frame.size)
      gl.uniform1i(U.uOne, 1)
      gl.uniform3fv(U.uLenses, lensData)
      const night = gnosisState(frame)
      gl.uniform1f(U.uGnosis, night.brightness)
      gl.uniform1f(U.uWake, night.wake)
      // Unwrapped (from page load): the gnosis rates don't share a period, so any wrap would show as a jump.
      gl.uniform1f(U.uSeconds, seconds)
      // The drain (none by day or before the filigree has eaten anything).
      const dropData = new Float32Array(MAX_DROPS * 3)
      ;(drain?.drops ?? []).forEach(({ vortex, f, strength }, i) => {
        const [bx, by] = BENDS[vortex]
        dropData.set([circle.east + bx * (1 - f), circle.north + by * (1 - f), strength], i * 3)
      })
      gl.uniform3fv(U.uDrops, dropData)
      gl.uniform2f(U.uBendA, circle.east + BENDS[0][0], circle.north + BENDS[0][1])
      gl.uniform2f(U.uBendB, circle.east + BENDS[1][0], circle.north + BENDS[1][1])
      gl.uniform2f(U.uHeartAt, circle.east, circle.north)
      gl.uniform2fv(U.uVortexFlare, drain?.flare ?? [0, 0])
      gl.uniform1f(U.uHeart, drain?.heart ?? 0)
      gl.uniform1f(U.uNetOn, net ? 1 : 0)
      if (net) {
        gl.activeTexture(gl.TEXTURE2)
        gl.bindTexture(gl.TEXTURE_2D, net.mask)
        gl.uniform1i(U.uNetMask, 2)
        gl.activeTexture(gl.TEXTURE3)
        gl.bindTexture(gl.TEXTURE_2D, net.distance)
        gl.uniform1i(U.uNetDistance, 3)
        gl.activeTexture(gl.TEXTURE0)
        gl.uniform1f(U.uNetScale, net.scale)
        gl.uniform1f(U.uNetFront, night.netFront)
        gl.uniform4fv(U.uSpire, night.spire)
        gl.uniform1f(U.uSilverFront, night.silverFront)
        gl.uniform1f(U.uSilverScale, net.silverScale)
      }
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0)
      gl.bindVertexArray(null)
    },
    destroy() {
      for (const job of uploads) if (job.tex) gl.deleteTexture(job.tex)
      if (tex) gl.deleteTexture(tex)
      if (net) { gl.deleteTexture(net.mask); gl.deleteTexture(net.distance) }
      gl.deleteBuffer(buffer)
      gl.deleteBuffer(indexBuffer)
      gl.deleteVertexArray(vao)
      gl.deleteProgram(prog)
    },
  }
}
