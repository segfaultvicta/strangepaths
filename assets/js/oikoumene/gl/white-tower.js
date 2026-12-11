// The White Tower from Telesterion (sim/white-tower.js): a full-screen pass that ray-marches the tower, its crown and
// crystal, and the city's lesser spires, ported from the sketch (docs/design-plans/2026-12-09-telesterion-tower-sketch.html).
// Drawn after the mist and before the treeline, which covers its foot. Opaque where it hits; it marches only inside the
// patch of sky the city can occupy (towerBounds), and is compiled in the background the first time the pole is shown.
//
// Step 1 (day): lit by the simulation's sun (warmed low, like the terrain), sky and haze, with soft self-shadows from the
// setbacks, fins and talons. The marble is the gallery's; the crystal is black and glossy, its kintsugi seams gold.
//
// Step 2 (night): the lights come up with the glade's night (floralNight): floodlights washing up each tier from the
// ledge below, window slits (blurred to a speckled glow where finer than a pixel), rib light up the corners and fin
// edges with pulses climbing to the crown, the kintsugi fire flickering in the crystal and lighting the talons, and its
// halo in the haze. Drakon's light (sim/white-tower.js drakonLight: its own lavender, as bright as it is lit and risen)
// falls on the faces turned toward the observer, and the crystal's facets reflect Drakon itself. A second, additive
// pass (drawn first) lays the city's gold skyglow and the halo over the sky; gl/treeline.js rims the treeline with it.
// The night's light values are the sketch's, which were linear and tone-mapped there (toDisplay); they are added on
// top of the scene's own colours, as the sketch added them over its night.
//
// The sketch's frame is kept inside the shader: x across (to the right, facing the tower), y up, z toward the tower, in
// metres, with the tower's foot at the origin of x and y, distance uDist along z, and the eye at (0, uEye, 0).
import { PROJECTION_GLSL } from "./projection.js"
import { program, startProgram, programReady, finishProgram, fullscreenTriangle } from "./context.js"
import { WHITE_TOWER, crownOf, towerBounds, footBelowEye, drakonLight, DRAKON_LIGHT_COLOR, DRAKON_LIGHT_GAIN, SPIRE_SPREAD, SPIRE_NEAR, SPIRE_FAR, SPIRE_TALLEST } from "../sim/white-tower.js"
import { MARBLE_COLOR } from "./shrine.js"

const vertexSource = `#version 300 es
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0., 1.); }`

const n = value => Number(value).toFixed(5)
const vec3 = values => `vec3(${values.map(n).join(", ")})`

// The city's skyglow and the sketch's tone curve, shared with the glow pass and the treeline's rims. cityGlow takes the
// azimuth from the tower's bearing and the elevation (radians) and the night's lights (0–1), and returns linear light.
export function cityGlowGlsl(t = WHITE_TOWER) {
  return `
const float SKYGLOW = ${n(t.skyglow)};
vec3 cityGlow(float az, float el, float lights) {
  float k = exp(-max(el, 0.) / .1) * exp(-az * az / (2. * .32 * .32));
  float wide = exp(-max(el, 0.) / .35) * exp(-az * az / (2. * .9 * .9));
  return lights * SKYGLOW * (vec3(1., .58, .22) * .4 * k + vec3(.6, .35, .2) * .04 * wide);
}
// The sketch's tone curve (exposure, then gamma): its light values become display values.
vec3 toDisplay(vec3 x) { return pow(1. - exp(-max(x, 0.) * 1.25), vec3(1. / 2.2)); }
// Light added over a dark night sky (the sketch's, in linear light): what it adds on screen.
const vec3 NIGHT_SKY = vec3(.02, .024, .04);
vec3 addedOverSky(vec3 x) { return toDisplay(NIGHT_SKY + x) - toDisplay(NIGHT_SKY); }
// The halo's slow flicker (one value for the whole halo, so both passes agree at the tower's edge).
float haloFlicker(float s) { return .85 + .15 * sin(s * 2.3) * sin(s * 1.7 + 1.); }`
}

function fragmentSource(t) {
  return `#version 300 es
// White Tower
precision highp float;
precision highp int;
out vec4 fragColor;
uniform vec2 uResolution;
uniform float uPixel, uDay, uEye;
uniform vec3 uForward, uRight, uUp, uSun, uSkyColor, uLowColor;
// The tower's bearing as (sin, cos), and the patch of sky to march: (azimuth half-width, lowest, highest), radians.
uniform vec2 uBearing;
uniform vec3 uBounds;
// Always 1: loop counts are multiplied by it so Direct3D's compiler cannot unroll them.
uniform int uOne;
// The night: wall-clock seconds (wrapped) for flicker and pulses, and how far the lights are up (0–1). The crystal's
// fire alone (0–1): the night's, or an eclipse's (the full lights don't come on for an eclipse, but the crystal burns).
uniform float uSeconds, uLights, uCrystalFire;
// Drakon: its light's strength (0–1) and direction (local frame), its centre's direction and the sine of its radius.
uniform float uDrakon, uGiantSize;
uniform vec3 uDrakonDir, uGiant;

const float uDist = ${n(t.distance * 1000)};
const float uHeight = ${n(t.height)}, uBaseR = ${n(t.baseR)}, uTiers = ${n(t.tiers)}, uSetback = ${n(t.setback)};
const float uTaper = ${n(t.taper)}, uFlute = ${n(t.flute)};
const float uFins = ${n(t.fins)}, uFinReach = ${n(t.finReach)}, uFinTop = ${n(t.finTop)};
const float uTalons = ${n(t.talons)}, uCurl = ${n(t.curl)}, uTalonW = ${n(t.talonW)};
const float uCrystal = ${n(t.crystal)}, uCrystalE = ${n(t.crystalE)}, uSeed = ${n(t.seed)};
const float uHaze = ${n(t.haze)};
const float uSpires = ${n(t.spires)}, uSpireScale = ${n(t.spireScale)}, uCitySeed = ${n(t.citySeed)};
const float SPIRE_SPREAD = ${n(SPIRE_SPREAD)}, SPIRE_NEAR = ${n(SPIRE_NEAR)}, SPIRE_FAR = ${n(SPIRE_FAR)}, SPIRE_TALLEST = ${n(SPIRE_TALLEST)};
const vec3 MARBLE = ${vec3(MARBLE_COLOR)};
const float WINDOWS = ${n(t.windows)}, FLOOD = ${n(t.flood)}, RIBS = ${n(t.ribs)}, FIRE = ${n(t.fire)};
const vec3 DRAKON_COLOR = ${vec3(DRAKON_LIGHT_COLOR)};
const float DRAKON_GAIN = ${n(DRAKON_LIGHT_GAIN)};
const float PI = 3.14159265;

${PROJECTION_GLSL}
${cityGlowGlsl(t)}

// The sketch's hashes, unchanged, so the seeds give the sketch's crystal and city (see sim/white-tower.js).
float hash1(float x){ return fract(sin(x) * 43758.5453123); }
float hash3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise3(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
}

// ---- Set up once per marched pixel ----
int gN; float tierY[7]; float tierR[6];
float gRTop, gRc, gE, gFinTop, gTop, gPixA;
vec3 gC;
vec3 cN[16]; float cO[16];
vec3 sDir[3]; float sLen[3], sRad[3];
vec3 spPos[16]; float spH[16], spR[16];
vec3 gSun, gDrakonDir, gGiant;

void setup(){
  gN = int(uTiers + .5);
  float q = .8, S = (1. - pow(q, float(gN))) / (1. - q), y = 0.;
  for (int i = 0; i < 6 * uOne; i++) {
    tierY[i] = y; tierR[i] = uBaseR * pow(uSetback, float(i));
    if (i < gN) y += uHeight * pow(q, float(i)) / S;
  }
  tierY[6] = y;
  gRTop = uBaseR * pow(uSetback, float(gN - 1)) * (1. - uTaper);
  gRc = uCrystal; gE = uCrystalE;
  gC = vec3(0., uHeight + gRTop * .1 + gRc * gE * .55, 0.);
  gTop = gC.y + gRc * gE * 1.6;
  gFinTop = uFinTop * uHeight;
  for (int k = 0; k < 16 * uOne; k++) {
    float fy = 1. - 2. * (float(k) + .5) / 16.;
    float rr = sqrt(1. - fy * fy), ph = float(k) * 2.39996 + uSeed * 1.7;
    vec3 nn = vec3(cos(ph) * rr, fy, sin(ph) * rr);
    nn += .55 * (vec3(hash1(uSeed * 13. + float(k)), hash1(uSeed * 7. + float(k) * 3.1), hash1(uSeed * 5. + float(k) * 1.7)) - .5);
    cN[k] = normalize(nn);
    cO[k] = gRc * (.78 + .32 * hash1(uSeed * 3.3 + float(k) * 9.1));
  }
  for (int s = 0; s < 3 * uOne; s++) {
    float fs = float(s) + uSeed * 4.;
    sDir[s] = normalize(vec3((hash1(fs * 2.1) - .5) * 1.6, .7 + .7 * hash1(fs * 3.7), (hash1(fs * 5.3) - .5) * 1.6));
    sLen[s] = gRc * gE * (.75 + .5 * hash1(fs * 7.9));
    sRad[s] = gRc * (.14 + .1 * hash1(fs * 1.3));
  }
  for (int j = 0; j < 16 * uOne; j++) {
    float fj = float(j) + uCitySeed * 17.;
    float az = (hash1(fj * 1.1) - .5) * 2. * radians(SPIRE_SPREAD);
    float d = uDist * (SPIRE_NEAR + (SPIRE_FAR - SPIRE_NEAR) * hash1(fj * 2.3));
    spPos[j] = vec3(sin(az) * d, 0., cos(az) * d);
    spH[j] = uHeight * uSpireScale * (.14 + (SPIRE_TALLEST - .14) * hash1(fj * 3.9));
    spR[j] = spH[j] * (.06 + .04 * hash1(fj * 5.1));
  }
}

// ---- Shapes ----
float sdOct(vec2 p, float r){
  const vec3 k = vec3(-0.9238795325, 0.3826834323, 0.4142135623);
  p = abs(p);
  p -= 2. * min(dot(vec2(k.x, k.y), p), 0.) * vec2(k.x, k.y);
  p -= 2. * min(dot(vec2(-k.x, k.y), p), 0.) * vec2(-k.x, k.y);
  p -= vec2(clamp(p.x, -k.z * r, k.z * r), r);
  return length(p) * sign(p.y);
}
float prism(vec3 p, float r, float y0, float y1){
  vec2 w = vec2(sdOct(p.xz, r), max(y0 - p.y, p.y - y1));
  return min(max(w.x, w.y), 0.) + length(max(w, 0.));
}
float sdBox(vec3 p, vec3 b){ vec3 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.); }
float sdRoundCone(vec3 p, vec3 a, vec3 b, float r1, float r2){
  vec3 ba = b - a; float l2 = dot(ba, ba); float rr = r1 - r2; float a2 = l2 - rr * rr; float il2 = 1. / l2;
  vec3 pa = p - a; float y = dot(pa, ba); float z = y - l2; vec3 xv = pa * l2 - ba * y; float x2 = dot(xv, xv);
  float y2 = y * y * l2; float z2 = z * z * l2; float k = sign(rr) * rr * rr * x2;
  if (sign(z) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
  if (sign(y) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
  return (sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}
float tierAt(float y, out int idx, out float t){
  idx = 0;
  for (int i = 0; i < 6 * uOne; i++) if (i < gN && y >= tierY[i]) idx = i;
  float h = tierY[idx + 1] - tierY[idx];
  t = clamp((y - tierY[idx]) / h, 0., 1.);
  return tierR[idx] * (1. - uTaper * t);
}
float faceU(vec2 xz, out float fa){ float a = atan(xz.y, xz.x); fa = floor(a / (PI / 4.) + .5) * (PI / 4.); return -sin(fa) * xz.x + cos(fa) * xz.y; }

float shaft(vec3 p){
#ifdef LAB_NO_FLUTES
  if (true) {
    float d = 1e9;
    for (int i = 0; i < 6 * uOne; i++) {
      if (i >= gN) break;
      float t = clamp((p.y - tierY[i]) / (tierY[i + 1] - tierY[i]), 0., 1.);
      d = min(d, prism(p, tierR[i] * (1. - uTaper * t), tierY[i], tierY[i + 1]));
    }
    return d;
  }
#endif
  float d = 1e9;
  for (int i = 0; i < 6 * uOne; i++) {
    if (i >= gN) break;
    float ya = tierY[i], yb = tierY[i + 1], h = yb - ya, r = tierR[i];
    float t = clamp((p.y - ya) / h, 0., 1.);
    d = min(d, prism(p, r * (1. - uTaper * t), ya, yb));
    d = min(d, prism(p, r * (1. - uTaper * .97) + r * .03, yb - h * .045, yb - h * .02));
    float rn = (i + 1 < gN) ? tierR[i + 1] : gRTop * 1.05;
    d = min(d, prism(p, mix(r * (1. - uTaper), rn, .45), yb, yb + h * .05));
  }
  if (uFlute > 0. && d < uBaseR * .1) {
    int idx; float tt; float r = tierAt(p.y, idx, tt);
    float fa; float u = faceU(p.xz, fa);
    float spacing = r * .16, fp = length(p - vec3(0., uEye, -uDist)) * gPixA;
    float fade = 1. - smoothstep(.15, .45, fp / spacing);
    d += uFlute * r * .012 * (.5 - .5 * cos(2. * PI * u / spacing)) * fade;
  }
  return d;
}
float fins(vec3 p){
  if (uFins < 1.) return 1e9;
  float sec = 2. * PI / uFins, off = uFins > 6. ? PI / 8. : 0.;
  float a = atan(p.z, p.x) - off; a = mod(a + sec * .5, sec) - sec * .5;
  float len = length(p.xz);
  vec3 q = vec3(len * cos(a), p.y, len * sin(a));
  float rRef = uBaseR * (uFins > 6. ? 1.0824 : 1.), w = uBaseR * .055, d = 1e9;
  for (int s = 0; s < 4 * uOne; s++) {
    float fs = float(s);
    float top = gFinTop * (.55 + .15 * fs), reach = rRef + uBaseR * uFinReach * (1. - .25 * fs);
    d = min(d, sdBox(q - vec3(reach * .5, top * .5, 0.), vec3(reach * .5, top * .5, w)));
  }
  return d;
}
float talons(vec3 p){
#ifdef LAB_NO_CROWN
  return 1e9;
#endif
  if (uTalons < 1.) return 1e9;
  float sec = 2. * PI / uTalons;
  float a = atan(p.z, p.x) - PI / 8.; a = mod(a + sec * .5, sec) - sec * .5;
  float len = length(p.xz);
  vec3 q = vec3(len * cos(a), p.y, len * sin(a) * 1.8);
  float e = gRc * gE, cy = gC.y;
  vec3 P0 = vec3(gRTop * .8, uHeight - gRTop * .1, 0.);
  vec3 P1 = vec3(max(gRTop * 1.1, gRc * 1.12), cy - e * .62, 0.);
  vec3 P2 = vec3(gRc * 1.02, cy + e * .12, 0.);
  vec3 P3 = vec3(gRc * (.72 - .45 * uCurl), cy + e * (.68 + .3 * uCurl), 0.);
  float t0 = max(gRTop, gRc * .5) * .16 * uTalonW;
  float d = sdRoundCone(q, P0, P1, t0, t0 * .85);
  d = min(d, sdRoundCone(q, P1, P2, t0 * .85, t0 * .55));
  d = min(d, sdRoundCone(q, P2, P3, t0 * .55, t0 * .12));
  return d / 1.8;
}
float crystalCore(vec3 p, out float m1, out float m2){
  vec3 lp = p - gC;
  float tilt = (hash1(uSeed * 11.) - .5) * .5;
  lp.xy = mat2(cos(tilt), -sin(tilt), sin(tilt), cos(tilt)) * lp.xy;
  lp.y /= gE;
  m1 = -1e9; m2 = -1e9;
  for (int k = 0; k < 16 * uOne; k++) {
    float v = dot(lp, cN[k]) - cO[k];
    if (v > m1) { m2 = m1; m1 = v; } else if (v > m2) m2 = v;
  }
  return m1;
}
float shard(vec3 p, int s){
  vec3 w = sDir[s], u = normalize(cross(w, vec3(0., 0., 1.))), v = cross(w, u);
  vec3 lp = p - (gC + w * gRc * .35);
  vec3 l = vec3(dot(lp, u), dot(lp, v), dot(lp, w));
  float t = clamp(l.z / sLen[s], 0., 1.);
  return max(sdOct(l.xy, sRad[s] * (1. - .9 * t)), max(-l.z, l.z - sLen[s])) * .7;
}
float crystal(vec3 p){
#ifdef LAB_NO_CROWN
  return 1e9;
#endif
  float m1, m2; float d = crystalCore(p, m1, m2);
  for (int s = 0; s < 3 * uOne; s++) d = min(d, shard(p, s));
  return d;
}
float spire(vec3 p, int j){
#ifdef LAB_NO_SPIRES
  return 1e9;
#endif
  vec3 lp = p - spPos[j]; float h = spH[j], r = spR[j];
  float d = prism(lp, r, 0., h * .45);
  d = min(d, prism(lp, r * .74, h * .45, h * .66));
  d = min(d, prism(lp, r * .52, h * .66, h * .8));
  d = min(d, sdRoundCone(lp, vec3(0., h * .8, 0.), vec3(0., h, 0.), r * .34, r * .015));
  return d;
}
// The tower alone (x distance, y material: 1 shaft and fins, 2 crystal, 3 talons). The crown is only evaluated near
// it: its parts all lie within crownReach of the crystal's centre, so further than that the distance to it is at
// least the distance to that sphere, which is already more than the shaft's.
vec2 mapTower(vec3 tp){
  float reach = uBaseR * (1.1 + uFinReach) + gRc * 1.6;
  float bound = max(length(tp.xz) - reach * 1.2, max(-tp.y, tp.y - gTop));
  if (bound > 20.) return vec2(bound, 0.);
  vec2 res = vec2(min(shaft(tp), fins(tp)), 1.);
  float crownReach = max(gRc * gE * 1.65, length(vec2(max(gRTop, gRc) * 1.4, gC.y - uHeight + gRTop * .2)));
  float toCrown = length(tp - gC) - crownReach;
  if (toCrown < res.x) {
    float c = crystal(tp); if (c < res.x) res = vec2(c, 2.);
    float t = talons(tp); if (t < res.x) res = vec2(t, 3.);
  }
  return res;
}
// x distance, y material (as mapTower, or 10 + j for spire j).
vec2 map(vec3 p){
  vec2 res = mapTower(p - vec3(0., 0., uDist));
  for (int j = 0; j < 16 * uOne; j++) {
    if (float(j) >= uSpires) break;
    vec3 lp = p - spPos[j];
    float b = max(length(lp.xz) - spR[j] * 1.6, max(-lp.y, lp.y - spH[j] * 1.05));
    if (b > res.x) continue;
    float d = b > 10. ? b : spire(p, j);
    if (d < res.x) res = vec2(d, 10. + float(j));
  }
  return res;
}
// The four tetrahedral samples in a loop (counted via uOne), not four calls: Direct3D's compiler copies a function into
// every place it is called, so four calls made four more copies of the whole map (2026-12-10, for compile time). The
// offsets are the same (1,-1,-1), (-1,-1,1), (-1,1,-1), (1,1,1), in the same order. LAB_OLD_NORMAL (shader lab only)
// brings the four calls back, to measure the difference.
vec3 normalAt(vec3 p, float e){
#ifdef LAB_OLD_NORMAL
  const vec2 k = vec2(1., -1.);
  return normalize(k.xyy * map(p + k.xyy * e).x + k.yyx * map(p + k.yyx * e).x + k.yxy * map(p + k.yxy * e).x + k.xxx * map(p + k.xxx * e).x);
#else
  vec3 n = vec3(0.);
  for (int i = 0; i < 4 * uOne; i++) {
    vec3 k = 2. * vec3(float(((i + 3) >> 1) & 1), float((i >> 1) & 1), float(i & 1)) - 1.;
    n += k * map(p + k * e).x;
  }
  return normalize(n);
#endif
}
// Soft shadows from the tower onto itself and the spires (the spires' own shadows are left out: they are small and
// mostly behind the treeline), in steps that lengthen with the distance travelled.
float sunShadow(vec3 p, vec3 nrm){
#ifdef LAB_NO_SHADOW
  return 1.;
#endif
  if (gSun.y < -.02) return 0.;
  vec3 tp = p - vec3(0., 0., uDist) + nrm * 1.5;
  float res = 1., t = 2.;
  for (int i = 0; i < 28 * uOne; i++) {
    float h = mapTower(tp + gSun * t).x;
    res = min(res, 10. * h / t);
    t += clamp(h, 2. + t * .02, 160.);
    if (res < .01 || t > 2500.) break;
  }
  return clamp(res, 0., 1.);
}

// ---- Light ----
// The low sun's colour, as the scene's terrain has it (gl/surface.js lowLight).
vec3 lowLight(float sunZ) {
  vec3 colour = mix(vec3(1., .36, .22), vec3(1., .72, .46), smoothstep(.0, .07, sunZ));
  colour = mix(colour, vec3(1., .98, .94), smoothstep(.07, .3, sunZ));
  return colour * smoothstep(-.012, .02, sunZ);
}
vec3 hazeColour(){ return uSkyColor + uLowColor * .35; }
// The sky a glossy face reflects: the haze at the horizon to the sky's colour overhead.
vec3 skyReflection(vec3 r){ return mix(hazeColour(), uSkyColor * .9, smoothstep(0., .5, r.y)); }
vec3 crackMask(vec3 tp, out float mask){
#ifdef LAB_NO_CRACKS
  mask = 0.; return vec3(0.);
#endif
  float m1, m2; crystalCore(tp, m1, m2);
  float edge = 1. - smoothstep(0., gRc * .035, m1 - m2);
  vec3 q = tp / (gRc * .8) + (noise3(tp / (gRc * .3)) - .5) * .8;
  vec3 i = floor(q), f = fract(q); float d1 = 9., d2 = 9.;
  for (int z = -1; z <= 1 * uOne; z++) for (int y = -1; y <= 1 * uOne; y++) for (int x = -1; x <= 1 * uOne; x++) {
    vec3 g = vec3(x, y, z), o = vec3(hash3(i + g), hash3(i + g + 17.), hash3(i + g + 31.));
    float dd = length(g + o - f);
    if (dd < d1) { d2 = d1; d1 = dd; } else if (dd < d2) d2 = dd;
  }
  float seam = 1. - smoothstep(0., .045, d2 - d1);
  mask = max(edge * .9, seam * .75);
  return vec3(1., .68, .26);
}
// The kintsugi fire: gold, flickering as it rises.
vec3 fireColour(vec3 p){
  float f = noise3(p * .05 + vec3(0., -uSeconds * .9, 0.)) * .6 + noise3(p * .13 + vec3(0., -uSeconds * 2.1, 0.)) * .4;
  return vec3(1., .63, .2) * (.55 + .9 * f);
}
// Window slits on a face (u across, y up, metres), blurred to their mean where a cell is finer than a pixel.
vec3 windows(vec2 uv, float cw, float rh, float fp, float seed){
  vec2 c = floor(uv / vec2(cw, rh)), f = fract(uv / vec2(cw, rh));
  float h = hash3(vec3(c, seed));
  float lit = step(h, WINDOWS);
  float slit = step(abs(f.x - .5), .2) * step(abs(f.y - .5), .36);
  vec3 tone = mix(vec3(1., .74, .4), vec3(1., .93, .78), hash3(vec3(c, seed + 5.)));
  float mean = WINDOWS * .4 * .72;
  float k = smoothstep(.35, 1.1, fp / min(cw, rh));
  return tone * mix(lit * slit * (.6 + .8 * hash3(vec3(c, seed + 9.))), mean, k);
}
// Drakon seen in a glossy face: its disc where the reflected ray meets it, lit on the sun's side, its limb darker.
vec3 drakonReflected(vec3 r){
  float c = dot(r, gGiant), s2 = uGiantSize * uGiantSize, gap = 1. - c * c;
  if (c <= 0. || gap >= s2 || r.y < 0.) return vec3(0.);
  vec3 hit = r * (c - sqrt(s2 - gap));
  vec3 normal = (hit - gGiant) / uGiantSize;
  float lit = smoothstep(-.05, .2, dot(normal, gSun));
  float limb = .55 + .45 * max(dot(normal, -r), 0.);
  float bands = .85 + .15 * sin(normal.y * 23. + sin(normal.y * 7.) * 2.);
  return DRAKON_COLOR * .55 * lit * limb * bands;
}
// The halo of the crown's fire in the haze, along a view ray.
vec3 halo(vec3 rd){
  vec3 cw = vec3(0., gC.y - uEye, uDist);
  float ang = acos(clamp(dot(rd, normalize(cw)), -1., 1.)), rho = gRc / length(cw);
  return vec3(1., .63, .2) * FIRE * uCrystalFire * haloFlicker(uSeconds)
    * (.35 * exp(-ang / (rho * 1.4)) + .08 * exp(-ang / (rho * 5.)) + .012 * exp(-ang / (rho * 18.)));
}
vec3 shade(vec3 p, vec3 nrm, vec3 rd, float mat, float t){
#ifdef LAB_FLAT_SHADE
  return MARBLE * max(dot(nrm, gSun), .2);
#endif
  vec3 tp = p - vec3(0., 0., uDist);
  float fp = t * gPixA;
  float sh = sunShadow(p, nrm);
  vec3 sunColour = lowLight(gSun.y);
  float diffuse = max(dot(nrm, gSun), 0.) * sh;
  // The terrain's light model (gl/surface.js): a night floor (lowered as the lights come up, so they carry the night),
  // skylight by day (more on faces turned up), the sun; and Drakon's lavender light on the faces turned to it.
  float sky = .38 * uDay * (.65 + .35 * nrm.y);
  vec3 light = vec3(.14 * (1. - .65 * uLights) + sky) + .46 * uDay * diffuse * sunColour * 1.6
    + DRAKON_COLOR * DRAKON_GAIN * uDrakon * max(dot(nrm, gDrakonDir), 0.) * (1. - .8 * uDay);
  if (mat > 1.5 && mat < 2.5) {
    // Black crystal: glossy reflections of the sky and of Drakon, gold in the seams; by night the seams burn.
    float mask; vec3 gold = crackMask(tp, mask);
    vec3 r = reflect(rd, nrm);
    float fresnel = .04 + .96 * pow(1. - max(dot(-rd, nrm), 0.), 5.);
    float glint = pow(max(dot(r, gSun), 0.), 300.) * sh;
    vec3 seen = skyReflection(r) * (1. - uLights * .7) + drakonReflected(r);
    vec3 black = vec3(.012) * light + seen * fresnel * .3 + sunColour * glint * 4. * uDay;
    vec3 goldLit = gold * light * .9 + sunColour * gold * pow(max(dot(r, gSun), 0.), 40.) * sh * uDay;
    vec3 burning = fireColour(tp) * FIRE * 2.2 * uCrystalFire * mask + vec3(.5, .2, .05) * .04 * FIRE * uCrystalFire;
    return mix(black, goldLit, mask) + toDisplay(burning);
  }
  float mottle = noise3(p * .02) * .5 + noise3(p * .07) * .5;
  vec3 albedo = MARBLE * (.92 + .1 * mottle);
  float glance = pow(max(dot(reflect(rd, nrm), gSun), 0.), 30.) * .15 * sh * uDay;
  vec3 colour = albedo * light + sunColour * glance;
  if (max(uLights, uCrystalFire) <= 0.) return colour;
  // The night's own light (the sketch's, linear): the crown's fire on nearby marble (with the crystal's fire), then the
  // lights by part.
  vec3 L = gC - tp; float d2 = dot(L, L);
  vec3 fireLight = albedo * fireColour(gC) * FIRE * 3. * gRc * gRc / (gRc * gRc + d2) * (max(dot(nrm, normalize(L)), 0.) * .8 + .2);
  vec3 emit = vec3(0.);
  if (mat < 1.5) {
    int idx; float tt; float r = tierAt(tp.y, idx, tt);
    float onShaft = 1. - smoothstep(fp * 1.5, fp * 4. + 1., abs(sdOct(tp.xz, r)));
    float fa; float u = faceU(tp.xz, fa);
    // Floodlights at each setback wash up the next tier; the fins are washed from their feet.
    float th = tierY[idx + 1] - tierY[idx];
    float wash = exp(-(tp.y - tierY[idx]) / (.3 * th)) * (1. - abs(nrm.y));
    float finWash = (1. - onShaft) * exp(-tp.y / (.3 * gFinTop));
    emit += albedo * vec3(1., .84, .6) * FLOOD * .55 * (wash * onShaft + finWash);
    emit += windows(vec2(u, tp.y), r * .07, 11., fp, float(idx) * 7.) * onShaft * 1.6;
    // Rib light up the shaft's corners and the fins' outer edges, with pulses climbing to the crown.
    float pulse = pow(fract(tp.y / (uHeight * .16) - uSeconds * .1), 10.);
    float corner = 1. - smoothstep(fp * .7, fp * 1.6 + .5, r * .4142 - abs(u));
    float finEdge = (1. - onShaft) * smoothstep(.5, .9, abs(nrm.x * cos(fa) + nrm.z * sin(fa)));
    emit += vec3(1., .78, .42) * RIBS * (corner * onShaft + finEdge * .6) * (.35 + 2.2 * pulse);
  } else if (mat > 2.5 && mat < 3.5) {
    // The talons' gilded edges.
    emit += vec3(1., .7, .3) * RIBS * .15;
  } else {
    int j = int(mat - 10. + .5);
    vec3 lp = p - spPos[j];
    float fa; float u = faceU(lp.xz, fa);
    emit += windows(vec2(u, lp.y), spR[j] * .2, 9., fp, float(j) * 3.1) * 1.4;
    emit += albedo * vec3(1., .84, .6) * FLOOD * .4 * exp(-lp.y / (spH[j] * .25));
    emit += vec3(1., .7, .3) * RIBS * 2. * smoothstep(spH[j] * .93, spH[j], lp.y);
  }
  return colour + toDisplay(emit * uLights + fireLight * uCrystalFire);
}

// Where a ray from the eye passes through an upright cylinder (centre c on the ground, radius r, height h): the
// stretch (near, far) along it, or an empty one (near > far).
vec2 cylinderSpan(vec3 ro, vec3 rd, vec2 c, float r, float h){
  vec2 o = ro.xz - c, d = rd.xz;
  float a = dot(d, d), b = dot(o, d), k = dot(o, o) - r * r;
  float disc = b * b - a * k;
  if (disc < 0. || a < 1e-12) return vec2(1e9, -1e9);
  float q = sqrt(disc);
  vec2 span = vec2(-b - q, -b + q) / a;
  // Clip to the cylinder's height (from a little below the ground, so the march still finds the very foot, up to h).
  if (abs(rd.y) > 1e-6) {
    float t0 = (-10. - ro.y) / rd.y, t1 = (h - ro.y) / rd.y;
    span = vec2(max(span.x, min(t0, t1)), min(span.y, max(t0, t1)));
  } else if (ro.y < -10. || ro.y > h) return vec2(1e9, -1e9);
  return span;
}

void main(){
  vec2 uv = (gl_FragCoord.xy - .5 * uResolution) * uPixel;
  vec3 local = paniniRay(uv);
  // Into the sketch's frame: across, up, toward the tower.
  vec3 east = vec3(uBearing.y, -uBearing.x, 0.), toward = vec3(uBearing, 0.);
  vec3 rd = normalize(vec3(dot(local, east), local.z, dot(local, toward)));
  float az = atan(rd.x, rd.z), el = asin(clamp(rd.y, -1., 1.));
  if (abs(az) > uBounds.x || el < uBounds.y || el > uBounds.z) discard;
  gSun = vec3(dot(uSun, east), uSun.z, dot(uSun, toward));
  gDrakonDir = vec3(dot(uDrakonDir, east), uDrakonDir.z, dot(uDrakonDir, toward));
  gGiant = vec3(dot(uGiant, east), uGiant.z, dot(uGiant, toward));
  gPixA = uPixel;
  setup();
  vec3 ro = vec3(0., uEye, 0.);
  // March only where the ray passes through the tower's or a spire's bounding cylinder; skip the pixel if nowhere.
  float reach = (uBaseR * (1.1 + uFinReach) + gRc * 1.6) * 1.2;
  vec2 span = cylinderSpan(ro, rd, vec2(0., uDist), reach, gTop);
  for (int j = 0; j < 16 * uOne; j++) {
    if (float(j) >= uSpires) break;
    vec2 s = cylinderSpan(ro, rd, spPos[j].xz, spR[j] * 1.6, spH[j] * 1.05);
    if (s.x <= s.y) span = vec2(min(span.x, s.x), max(span.y, s.y));
  }
  if (span.x > span.y || span.y < 0.) discard;
  float t = max(span.x - 5., 1.), tmax = span.y + 5.;
  vec2 res = vec2(0.); bool hit = false;
  for (int i = 0; i < 220 * uOne; i++) {
    res = map(ro + rd * t);
    if (res.x < t * gPixA * .4) { hit = true; break; }
    t += res.x * .8;
    if (t > tmax) break;
  }
  if (!hit) discard;
  vec3 p = ro + rd * t;
  vec3 nrm = normalAt(p, max(t * gPixA * .5, .05));
  vec3 colour = shade(p, nrm, rd, res.y, t);
  // Haze: thinner by night, and lit by the city's glow.
  float fog = (1. - exp(-t / (uHaze * 1000.))) * (1. - .55 * uLights);
  vec3 air = hazeColour() + addedOverSky(cityGlow(az, .02, uLights));
  colour = mix(colour, air, fog);
  fragColor = vec4(colour + addedOverSky(halo(rd)), 1.);
}`
}

const UNIFORM_NAMES = ["uResolution", "uPixel", "uDay", "uEye", "uForward", "uRight", "uUp", "uSun", "uSkyColor", "uLowColor",
  "uBearing", "uBounds", "uOne", "uPanini", "uSeconds", "uLights", "uCrystalFire", "uDrakon", "uDrakonDir", "uGiant", "uGiantSize"]

// The glow pass: the city's skyglow and the crown's halo over the sky, additive, drawn before the tower (which covers
// it where it stands, adding the halo over itself). Faded out below the horizon, over the near ground.
function glowSource(t) {
  const crown = crownOf(t)
  return `#version 300 es
// White Tower glow
precision highp float;
out vec4 fragColor;
uniform vec2 uResolution;
uniform float uPixel, uEye, uLights, uCrystalFire, uSeconds;
uniform vec3 uForward, uRight, uUp;
uniform vec2 uBearing;
${PROJECTION_GLSL}
${cityGlowGlsl(t)}
const float DIST = ${n(t.distance * 1000)}, CROWN = ${n(crown.centre)}, CRYSTAL = ${n(t.crystal)}, FIRE = ${n(t.fire)};
void main() {
  vec2 uv = (gl_FragCoord.xy - .5 * uResolution) * uPixel;
  vec3 local = paniniRay(uv);
  vec3 east = vec3(uBearing.y, -uBearing.x, 0.), toward = vec3(uBearing, 0.);
  vec3 rd = normalize(vec3(dot(local, east), local.z, dot(local, toward)));
  float az = atan(rd.x, rd.z), el = asin(clamp(rd.y, -1., 1.));
  vec3 cw = vec3(0., CROWN - uEye, DIST);
  float ang = acos(clamp(dot(rd, normalize(cw)), -1., 1.)), rho = CRYSTAL / length(cw);
  vec3 halo = vec3(1., .63, .2) * FIRE * uCrystalFire * haloFlicker(uSeconds)
    * (.35 * exp(-ang / (rho * 1.4)) + .08 * exp(-ang / (rho * 5.)) + .012 * exp(-ang / (rho * 18.)));
  vec3 glow = (cityGlow(az, el, uLights) + halo) * smoothstep(-.035, 0., el);
  vec3 added = addedOverSky(glow);
  if (max(added.r, max(added.g, added.b)) < .001) discard;
  fragColor = vec4(added, 0.);
}`
}
const GLOW_UNIFORMS = ["uResolution", "uPixel", "uEye", "uLights", "uCrystalFire", "uSeconds", "uForward", "uRight", "uUp", "uBearing", "uPanini"]

// Wall-clock seconds for the shaders: counted from page load, so they stay precise for days, and not wrapped (the fire's
// noise and the halo's flicker don't repeat, so any wrap would show as a jump).
const shaderSeconds = seconds => seconds

// The crystal's fire (0–1): the night's lights, or an eclipse's (u.eclipse), whichever is stronger.
const crystalFire = u => Math.max(u.lights, u.eclipse ?? 0)

// Returns { draw(frame, u), destroy() }, u = { site, width, height, lights (0–1, the glade's night), eclipse (0–1, the
// eclipse-blooms' openness: the crystal burns for an eclipse, the other lights don't), seconds }. Draws
// only at the pole: the glow over the sky, then the tower. The tower's program is heavy, so it is compiled in the
// background (KHR_parallel_shader_compile) starting the first time the pole is drawn; until it is ready, or if it
// fails, nothing is drawn. The glow's program is small and built at once.
// The tower's shader sources, for the shader lab (perf.js). Measuring switches it can add (never set by the page):
// LAB_OLD_NORMAL (the normal as four calls of map), LAB_NO_SHADOW, LAB_NO_CRACKS, LAB_NO_CROWN (crystal and talons),
// LAB_NO_SPIRES, LAB_NO_FLUTES (the shaft as plain tiers), LAB_FLAT_SHADE (all lighting replaced by a plain diffuse).
export function whiteTowerShaderSources(tower = WHITE_TOWER) {
  return { vertex: vertexSource, fragment: fragmentSource(tower) }
}

export function createWhiteTower(gl, tower = WHITE_TOWER) {
  const built = []
  try {
    const vao = fullscreenTriangle(gl)
    built.push(() => gl.deleteVertexArray(vao))
    const glowProg = program(gl, vertexSource, glowSource(tower))
    built.push(() => gl.deleteProgram(glowProg))
    const G = Object.fromEntries(GLOW_UNIFORMS.map(name => [name, gl.getUniformLocation(glowProg, name)]))
    const bounds = towerBounds(tower)
    const eye = footBelowEye(tower)
    const bearing = tower.bearing * Math.PI / 180
    let pending = null, prog = null, failed = false, U = null

    function ready(allowCompile = true) {
      if (prog) return true
      if (failed) return false
      if (!pending) {
        if (!allowCompile) return false
        pending = startProgram(gl, vertexSource, fragmentSource(tower), "White Tower")
        return false
      }
      if (!programReady(gl, pending)) return false
      try {
        prog = finishProgram(gl, pending)
        U = Object.fromEntries(UNIFORM_NAMES.map(name => [name, gl.getUniformLocation(prog, name)]))
      } catch (error) {
        console.error(error)
        failed = true
      }
      pending = null
      return Boolean(prog)
    }

    function view(L, frame, u) {
      gl.uniform2f(L.uResolution, u.width, u.height)
      gl.uniform1f(L.uPixel, frame.pixel)
      gl.uniform1f(L.uEye, eye)
      gl.uniform3fv(L.uForward, frame.forward)
      gl.uniform3fv(L.uRight, frame.right)
      gl.uniform3fv(L.uUp, frame.up)
      gl.uniform1f(L.uPanini, frame.panini ?? 0)
      gl.uniform2f(L.uBearing, Math.sin(bearing), Math.cos(bearing))
      gl.uniform1f(L.uLights, u.lights)
      gl.uniform1f(L.uCrystalFire, crystalFire(u))
      gl.uniform1f(L.uSeconds, shaderSeconds(u.seconds))
    }

    return {
      // Whether the tower (and its glow) is being drawn: the treeline rims itself against the glow only then.
      get drawing() { return Boolean(prog) },
      // Whether its program is ready, or has failed (so there is nothing left to wait for).
      get settled() { return Boolean(prog) || failed },
      draw(frame, u) {
        if (u.site !== "pole" || !ready(u.allowCompile ?? true)) return
        gl.bindVertexArray(vao)
        if (u.lights > 0 || crystalFire(u) > 0) {
          gl.useProgram(glowProg)
          gl.enable(gl.BLEND)
          gl.blendFunc(gl.ONE, gl.ONE)
          view(G, frame, u)
          gl.drawArrays(gl.TRIANGLES, 0, 3)
        }
        gl.useProgram(prog)
        gl.disable(gl.BLEND)
        view(U, frame, u)
        gl.uniform1f(U.uDay, frame.day)
        gl.uniform3fv(U.uSun, frame.sun)
        gl.uniform3fv(U.uSkyColor, frame.skyColor)
        gl.uniform3fv(U.uLowColor, frame.lowColor)
        gl.uniform3f(U.uBounds, bounds.azimuth, bounds.low, bounds.high)
        gl.uniform1i(U.uOne, 1)
        const drakon = drakonLight(frame.reading)
        gl.uniform1f(U.uDrakon, drakon.strength)
        gl.uniform3fv(U.uDrakonDir, drakon.direction)
        gl.uniform3fv(U.uGiant, frame.giant)
        gl.uniform1f(U.uGiantSize, Math.sin(frame.reading.radius))
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        gl.bindVertexArray(null)
      },
      destroy() {
        if (pending) { gl.deleteProgram(pending.prog); for (const shader of pending.shaders) gl.deleteShader(shader) }
        if (prog) gl.deleteProgram(prog)
        gl.deleteProgram(glowProg)
        gl.deleteVertexArray(vao)
      },
    }
  } catch (error) {
    for (const release of built.reverse()) {
      try { release() } catch (releaseError) { console.error(releaseError) }
    }
    throw error
  }
}
