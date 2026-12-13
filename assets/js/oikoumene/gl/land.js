// Synydron's land as a real surface (2026-12-12, docs/design-plans/2026-12-12-synydron-land.md): the baked island
// (sim/land.js) as a mesh round the observer, who never moves, so its points are spread evenly over the view (by
// bearing, and by angle down from the horizon) and its edges are crisp at any zoom, where the vista's texels drew them
// in steps. Drawn over the scene, whose vista holds the same land a little lower (sim/terrain.js), so only this shows;
// it ends exactly at the waterline (islandShore), where the scene's sea and beach take over. Lit and hazed like the
// terrain (gl/surface.js), with the mountain's own shadow cast across it by a low sun.
import { program, fullscreenTriangle } from "./context.js"
import { PROJECTION_GLSL, paniniDepth } from "./projection.js"
import { moonRadius } from "../sim/core.js"
import { surfaceTerrainStyles } from "../sim/sites.js"
import { islandShore, ISLE_SAND, ISLAND_SEA_KM } from "../sim/terrain.js"
import { LAND_REACH, LAND_LOW, LAND_HIGH, LAND_USE_SIZE, USE_AWAY, USE_ALONG, landHeight } from "../sim/land.js"
import { landYearAt } from "../sim/land-year.js"
import { GNOSIS_GLSL } from "./gnosis.js"
import { RIVER_CARRIES_GLSL, riverGlow } from "./river-light.js"

// The mesh: sectors of bearings (each drawn only if in view), rings out from under the observer.
export const SECTORS = 56, SECTOR_COLUMNS = 32, RINGS = 560
const COLUMNS = SECTORS * SECTOR_COLUMNS
const EYE_KM = 8                       // about how high the observer is, for spacing the rings
export const NEAR_KM = 1               // (nothing of the land is nearer than about 6 km)
const BAND_ROWS = 256
const f = v => v.toFixed(5)

// How far out ring k of RINGS lies on a bearing whose waterline is `shore` km out.
export const ringDistance = (k, shore) => EYE_KM * Math.tan(k / RINGS * Math.atan(shore / EYE_KM))

// The mesh's points, sector by sector (its last column the next sector's first): east, north, height, how far inland.
export function landPoints(land, island) {
  const out = new Float32Array(SECTORS * (SECTOR_COLUMNS + 1) * (RINGS + 1) * 4)
  let o = 0
  for (let sector = 0; sector < SECTORS; sector++) for (let column = 0; column <= SECTOR_COLUMNS; column++) {
    const bearing = (sector * SECTOR_COLUMNS + column) % COLUMNS / COLUMNS * 2 * Math.PI
    const s = Math.sin(bearing), c = Math.cos(bearing), shore = islandShore(island, bearing)
    for (let k = 0; k <= RINGS; k++) {
      const r = ringDistance(k, shore), east = r * s, north = r * c
      out[o++] = east; out[o++] = north
      out[o++] = k === RINGS ? ISLAND_SEA_KM : landHeight(land, east, north)
      out[o++] = shore - r
    }
  }
  return out
}
export function sectorIndices() {
  const out = new Uint32Array(SECTOR_COLUMNS * RINGS * 6)
  let o = 0
  // (Nearest rings first, so what they hide behind them is not shaded.)
  for (let k = 0; k < RINGS; k++) for (let column = 0; column < SECTOR_COLUMNS; column++) {
    const a = column * (RINGS + 1) + k, b = a + RINGS + 1
    out[o++] = a; out[o++] = b; out[o++] = a + 1; out[o++] = a + 1; out[o++] = b; out[o++] = b + 1
  }
  return out
}

// The place of a ground point (east, north, height) in the eye's frame, and its position on the screen. bias: how much
// nearer (km) its depth is taken to be, for what lies on the ground (gl/anyder.js).
export const LAND_PLACE_GLSL = `
vec3 groundPlace(vec3 a) { return vec3(a.xy, a.z - uEyeZ - dot(a.xy, a.xy) / ${(2 * moonRadius).toFixed(1)}); }
vec4 groundClip(vec3 p, float bias) {
  float w = paniniDepth(p);
  return vec4(dot(p, uRight) / (uPlane * uAspect), dot(p, uUp) / uPlane, w - ${(2 * NEAR_KM).toFixed(2)} * (1. + bias / max(w, 1.)), w);
}`
// Hashes on whole numbers (the same on every GPU), and smooth noise 0–1.
export const LAND_NOISE_GLSL = `
float landHash(ivec2 p) {
  uint h = uint(p.x) * 374761393u + uint(p.y) * 668265263u;
  h = (h ^ (h >> 13)) * 1274126177u;
  return float((h ^ (h >> 16)) & 0xffffffu) / 16777215.;
}
float landNoise(vec2 p) {
  vec2 i = floor(p), u = p - i;
  ivec2 k = ivec2(i);
  u = u * u * (3. - 2. * u);
  return mix(mix(landHash(k), landHash(k + ivec2(1, 0)), u.x), mix(landHash(k + ivec2(0, 1)), landHash(k + ivec2(1, 1)), u.x), u.y);
}`
// The ground's light: shared by the land and the river's banks. lit: the sun's share reaching it (diffuse × shadow).
export const LAND_LIGHT_GLSL = `
vec3 landLight(vec3 colour, float lit, float open, float depth) {
  float skylight = .24 * uDay * smoothstep(18., 82., depth) + uFarSkylight;
  // Low sun reddens what it lights.
  vec3 sun = mix(vec3(1., .74, .52), vec3(1.), smoothstep(.02, .35, uSun.z));
  return colour * ((.14 + .36 * uDay) * open + skylight + .52 * uDay * lit * sun);
}
vec3 landHaze(vec3 colour, float depth) {
  return mix(colour, uSkyColor + uLowColor * .35, (1. - exp(-depth * .009)) * (.24 + .32 * uDay));
}`

// Where a place lies on the land's maps, and the land's own shadow. Needs uLandHeight, uSun, uDay and uOne.
export const LAND_SHADOW_GLSL = `
vec2 landUV(vec2 p) { return vec2(p.x + ${f(LAND_REACH)}, ${f(LAND_REACH)} - p.y) / ${f(2 * LAND_REACH)}; }
// How much of the sun's disc clears the land toward it: a walk up the sun's ray in widening steps.
float landShadow(vec3 g, vec3 n) {
  if (uSun.z < -.02 || uDay <= 0.) return 0.;
  vec2 ahead = uSun.xy / max(length(uSun.xy), 1e-4);
  float rise = uSun.z / max(length(uSun.xy), 1e-4), clear = 1., t = .05;
  for (int i = 0; i < 15 * uOne; i++) {
    float ground = textureLod(uLandHeight, landUV(g.xy + ahead * t), 0.).r;
    // (The sun is half a degree wide, taken wider: the land's steps are coarse.)
    clear = min(clear, (g.z + .008 + rise * t - ground) / (.02 + t * .035) + .5);
    t *= 1.42;
  }
  return clamp(clear, 0., 1.);
}`

const vertexSource = `#version 300 es
precision highp float;
uniform vec3 uForward, uRight, uUp;
uniform float uPlane, uAspect, uEyeZ;
layout(location = 0) in vec4 aPos;
out vec3 vPos;
out vec4 vGround;
${PROJECTION_GLSL}
${LAND_PLACE_GLSL}
void main() {
  vPos = groundPlace(aPos.xyz);
  vGround = aPos;
  gl_Position = groundClip(vPos, 0.);
}`

const { island, city } = surfaceTerrainStyles.near
const rad = Math.PI / 180
const peaks = [[island.volcano.bearing, island.volcano.range, island.volcano.radius], ...island.cones]
  .map(([b, r, radius]) => `vec3(${f(r * Math.sin(b * rad))}, ${f(r * Math.cos(b * rad))}, ${f(radius)})`)

const fragmentSource = `#version 300 es
precision highp float;
precision highp int;
uniform vec3 uSun, uSkyColor, uLowColor;
uniform float uDay, uFarSkylight;
uniform int uOne;
uniform sampler2D uLandMap;      // the normal (xy), how much water gathers, how hollow the ground is
uniform highp sampler2D uLandHeight;
uniform sampler2D uLandUse;      // scripts/lib/land-use-bake.mjs
uniform float uRiverGlow;
// The time of year (sim/land-year.js): lush, vines' leaves, their turning, blossom | fruit, trees turned, bare, meadow
// flowers | snow, how much is cut, unused ×2; the crops as they stand, what is left of them cut, and the fields' mean.
uniform vec4 uYear[3];
uniform vec3 uCrops[6], uStubble, uFieldMean;
uniform vec3 uMarks[2];          // places (km east, north) and their radii
in vec3 vPos;
in vec4 vGround;
out vec4 fragColor;
${LAND_NOISE_GLSL}
${LAND_LIGHT_GLSL}
${GNOSIS_GLSL}
${RIVER_CARRIES_GLSL}
const vec3 PEAKS[${peaks.length}] = vec3[${peaks.length}](${peaks.join(", ")});
${LAND_SHADOW_GLSL}
// The height blended smoothly between the map's points (a cubic B-spline in four reads), so lines drawn by height curve.
float smoothHeight(vec2 p) {
  vec2 size = vec2(textureSize(uLandHeight, 0)), q = landUV(p) * size - .5, i = floor(q), t = q - i, o = 1. - t;
  vec2 w0 = o * o * o / 6., w1 = (4. - 3. * t * t * (2. - t)) / 6., w3 = t * t * t / 6., w2 = 1. - w0 - w1 - w3;
  vec2 g0 = w0 + w1, g1 = w2 + w3, a = (i - .5 + w1 / g0) / size, b = (i + 1.5 + w3 / g1) / size;
  return g0.y * (g0.x * textureLod(uLandHeight, vec2(a.x, a.y), 0.).r + g1.x * textureLod(uLandHeight, vec2(b.x, a.y), 0.).r)
    + g1.y * (g0.x * textureLod(uLandHeight, vec2(a.x, b.y), 0.).r + g1.x * textureLod(uLandHeight, vec2(b.x, b.y), 0.).r);
}
// How much of a pixel px wide a line halfKm to either side covers, off km from its middle: thin lines grow faint with
// distance and never flicker.
float lineCover(float off, float halfKm, float px) {
  float soft = max(px, .0008) * .6;
  return (1. - smoothstep(halfKm, halfKm + soft * 2., off)) * min(1., (halfKm * 2. + soft) / (halfKm * 2. + soft * 2.));
}
// The worked land (step 2): irregular parcels about PARCEL km across, each fields, vines or orchard by what its middle
// suits, or left wild. Gives its colour, how much of it there is here (cover), the light of the Anyder's water in its
// channels (glow level), and how far its vines' terraces step the ground (step).
const float PARCEL = .31, TERRACE = .0135;
vec3 workedLand(vec2 p, float tall, vec2 slope, float small, vec2 dx, vec2 dy, out float cover, out float glow, out float terrace, out vec3 wildSide) {
  cover = 0.; glow = 0.; terrace = 0.; wildSide = vec3(0., 0., 9.);
  vec2 q = (p + .05 * (vec2(landNoise(p / .21 + 60.), landNoise(p / .21 - 60.)) - .5)) / PARCEL, cell = floor(q), middle = vec2(0.), across = vec2(0.);
  float near = 9., next = 9.;
  ivec2 id = ivec2(0), beside = ivec2(0);
  for (int k = 0; k < 9 * uOne; k++) {
    ivec2 c = ivec2(cell) + ivec2(k / 3 - 1, k - 3 * (k / 3) - 1);
    vec2 at = vec2(c) + .14 + .72 * vec2(landHash(c), landHash(c + 977));
    // Each parcel is drawn out along the way its strips run, some more than others, and some are larger: so no two are
    // alike, and they don't pack like cells.
    vec2 there = clamp(landUV(at * PARCEL), vec2(.001), vec2(.999));
    float lie = textureLod(uLandUse, vec2(there.x * .5, there.y), 0.).b * 3.1416, drawn = 1. + .9 * landHash(c + 401);
    vec2 o = q - at, l = vec2(cos(lie), sin(lie));
    float d = length(vec2(dot(o, l) / drawn, (o.x * l.y - o.y * l.x) * mix(1., drawn, .4))) - .22 * landHash(c + 613);
    if (d < near) { next = near; beside = id; across = middle; near = d; middle = at; id = c; } else if (d < next) { next = d; beside = c; across = at; }
  }
  // About how far the parcel's edge is (km).
  float edge = (next - near) * .5 * PARCEL;
  vec2 uv = clamp(landUV(middle * PARCEL), vec2(.001), vec2(.999));
  vec3 use = textureLod(uLandUse, vec2(uv.x * .5, uv.y), 0.).rgb;
  vec2 water = textureLod(uLandUse, vec2(uv.x * .5 + .5, uv.y), 0.).rg;
  float chance = .14 + .66 * landHash(id + 31), kind = landHash(id + 77);
  bool field = use.r > chance && use.r >= use.g * .8, vine = !field && use.g > chance;
  if (!field && !vine) return vec3(0.);
  // The nearest land beside it, if that is left wild: which way, and how far (trees there shade this parcel).
  vec2 there = clamp(landUV(across * PARCEL), vec2(.001), vec2(.999));
  vec2 suits = textureLod(uLandUse, vec2(there.x * .5, there.y), 0.).rg;
  float bar = .14 + .66 * landHash(beside + 31);
  if (max(suits.x, suits.y) <= bar) wildSide = vec3(normalize(across - middle), edge);
  float px = max(length(dx), length(dy)), tone = landHash(id + 5);
  float away = water.r * ${f(USE_AWAY)}, along = water.g * ${f(USE_ALONG)};
  cover = smoothstep(0., .004 + px * .5, edge);
  // The river's light comes out along the channels, later the farther they lie from it.
  float carried = riverCarries(along + away * 5.) * uRiverGlow;
  vec3 colour;
  if (vine && kind > .2) {
    // Terraces along the contours: a pale wall at each step, rows of vines between.
    float steepness = max(length(slope), .012), k = tall / TERRACE;
    float pxUp = (abs(dot(dx, slope)) + abs(dot(dy, slope))) / steepness;    // the pixel's reach across the contours (km)
    float off = (.5 - abs(fract(k) - .5)) * TERRACE / steepness;
    float wall = lineCover(off, .0022, pxUp), rows = k * 5.;
    float gap = TERRACE / 5. / steepness, seen = 1. - smoothstep(gap * .22, gap * .6, pxUp);
    float row = mix(.5, smoothstep(.18, .42, abs(fract(rows) - .5)), seen);
    vec3 leaf = mix(vec3(.085, .30, .085), vec3(.235, .42, .075), .35 * tone + .65 * landNoise(p / .9 + 90.)) * (.86 + .28 * small), soil = mix(vec3(.56, .42, .25), vec3(.36, .45, .20), .45 * (1. - uYear[0].y) * smoothstep(-.1, .5, uYear[0].x));
    // Each vineyard turns in its own time and to its own colour: crimson, russet, amber, gold; and drops its leaves.
    float own = .55 * landHash(id + 201) + .45 * landNoise(p / 1.3 + 40.), hue = fract(landHash(id + 233) + .25 * landNoise(p / .5));
    float turned = smoothstep(own * .6, own * .6 + .4, uYear[0].z), leafy = smoothstep(own * .5, own * .5 + .5, uYear[0].y);
    vec3 autumn = hue < .38 ? vec3(.56, .075, .09) : hue < .62 ? vec3(.70, .22, .07) : hue < .85 ? vec3(.84, .46, .08) : vec3(.80, .64, .16);
    leaf = mix(leaf, autumn * (.8 + .4 * small), turned);
    leaf = mix(vec3(.30, .23, .17), leaf, leafy);
    colour = mix(soil, leaf, (.4 + .6 * row) * mix(.45, 1., leafy));
    // The step's shade below its wall, then the wall.
    float fall = fract(k);
    colour *= 1. - .3 * smoothstep(.6, 1., fall) * (1. - smoothstep(.3, 1.2, pxUp / (TERRACE / steepness)));
    colour = mix(colour, vec3(.84, .76, .58), wall * .66);
    terrace = .3 * (fall - .5) * (1. - smoothstep(.2, .6, pxUp / (TERRACE / steepness)));
    glow = carried * exp(-away / 2.6) * (.10 + .85 * lineCover(off, .0035, pxUp) + .16 * (1. - row) * seen);
  } else if (vine || kind > .86) {
    // Orchards and olive groves: round crowns in loose lines over pale grass.
    float turn = landHash(id + 21) * 3.1416;
    vec2 d = vec2(cos(turn), sin(turn)), g = vec2(dot(p, d), p.x * d.y - p.y * d.x) / .019;
    ivec2 tree = ivec2(floor(g));
    vec2 in_ = fract(g) - .5 - .22 * (vec2(landHash(tree), landHash(tree + 55)) - .5);
    float seen = 1. - smoothstep(.004, .011, px), crown = mix(.5, 1. - smoothstep(.26, .38, length(in_)), seen);
    bool olive = landHash(id + 3) > .5;
    vec3 leaf = olive ? vec3(.33, .42, .28) : vec3(.14, .30, .11);
    if (!olive) {
      // Fruit trees: blossom on the bare wood, figs, a yellow autumn.
      float own = landHash(id + 211), each = landHash(tree + 91);
      // (Figs: a clear violet, for a dull one among yellow grass reads as brown; some trees ripen less, and stay green.
      // Far off, where the crowns merge, about what they come to.)
      float ripe = smoothstep(own * .75, own * .75 + .25, uYear[1].x) * mix(.72, smoothstep(.12, .40, each), seen);
      leaf = mix(leaf, mix(vec3(.40, .13, .58), vec3(.56, .20, .62), fract(each * 7.)), ripe * .92);
      leaf = mix(leaf, vec3(.76, .55, .13), smoothstep(own * .5, own * .5 + .5, uYear[1].y) * .85);
      leaf = mix(leaf, vec3(.37, .30, .24), uYear[1].z);
      leaf = mix(leaf, mix(vec3(1., .84, .88), vec3(1., .56, .72), step(.4, own)), smoothstep(own * .4, own * .4 + .5, uYear[0].w) * .95);
    }
    colour = mix(mix(vec3(.46, .56, .21), vec3(.64, .58, .27), clamp(tone - .45 * uYear[0].x, 0., 1.)) * (.92 + .16 * small), leaf, crown * .85 + (olive ? 0. : .25 * max(uYear[0].w, smoothstep(.3, .8, uYear[1].x)) * (1. - seen)));
    glow = carried * exp(-away / 2.) * (.1 + .22 * (1. - crown));
  } else {
    // Fields: long strips running back from the water, every one its own crop.
    float turn = use.b * 3.1416;
    vec2 d = vec2(cos(turn), sin(turn)), side = vec2(-d.y, d.x);
    float wide = mix(.026, .052, landHash(id + 41)), v = dot(p - middle * PARCEL, side) + .006 * (landNoise(p / .16) - .5), pxV = abs(dot(dx, side)) + abs(dot(dy, side));
    float strip = floor(v / wide), in_ = abs(fract(v / wide) - .5) * wide;
    float crop = fract(mix(landHash(ivec2(id.x * 57 + int(strip), id.y)), kind / .86, .3) * 1.35);
    int sort = crop < .28 ? 0 : crop < .44 ? 1 : crop < .60 ? 2 : crop < .72 ? 3 : crop < .92 ? 4 : 5;
    vec3 grown = uCrops[sort];
    // Grain comes down strip by strip.
    bool grain = sort < 2 || sort == 4;
    if (grain) grown = mix(grown, uStubble * (.92 + .16 * tone), smoothstep(0., .06, uYear[2].y * 1.06 - landHash(ivec2(int(strip) + 71, id.x * 13 + id.y))));
    vec3 whole = uFieldMean * mix(vec3(1.18, 1.04, 1.), vec3(.82, .96, .95), tone);
    float seen = 1. - smoothstep(wide * .35, wide * 1.1, pxV);
    colour = mix(whole, grown, seen * .9) * (.93 + .14 * small);
    // Furrows along it.
    colour *= 1. + .1 * (smoothstep(.15, .85, abs(fract(v / .0045) * 2. - 1.)) - .5) * (1. - smoothstep(.0008, .0024, pxV));
    // Between strips a ditch: water in some, a green margin in the rest.
    float ditch = lineCover(wide * .5 - in_, .0016, pxV);
    colour = mix(colour, landHash(ivec2(int(strip), id.x + id.y * 31)) > .5 ? vec3(.16, .34, .33) : vec3(.18, .31, .12), ditch * .75);
    glow = carried * exp(-away / 1.7) * (.12 + 1.1 * lineCover(wide * .5 - in_, .0026, pxV));
  }
  // Hedges and lanes between parcels, darker and wider in places; the feeding channels run along them too.
  // (Between some neighbours, none: their rows run on into each other, as terraces do round a whole hillside.)
  float pair = landHash(id + beside);
  float bound = lineCover(edge, mix(.0015, .0045, fract(pair * 7.)), px) * (vine ? .35 : .65) * step(vine ? .45 : .2, pair);
  colour = mix(colour, pair > .85 ? vec3(.66, .58, .40) : vec3(.12, .25, .085), bound);
  glow += carried * exp(-away / 2.2) * .9 * lineCover(edge, .004, px);
  return colour;
}
// Treetops: round crowns on a loose grid size km apart, where the wood (its strength at p) reaches; a few stand out
// alone beyond its edge. Gives the height of the crown over p (0 none, about 1 the top), the way its side leans, and whose.
void treetops(vec2 p, float size, float wood, out float top, out vec2 lean, out ivec2 tree) {
  vec2 q = p / size, cell = floor(q);
  top = 0.; lean = vec2(0.); tree = ivec2(cell);
  for (int k = 0; k < 9 * uOne; k++) {
    ivec2 c = ivec2(cell) + ivec2(k / 3 - 1, k - 3 * (k / 3) - 1);
    float own = landHash(c + 1301), wide = mix(.50, .80, landHash(c + 1777));
    if (wood + .20 * own * own * own * own * own <= .015) continue;
    vec2 o = (q - vec2(c) - .2 - .6 * vec2(landHash(c + 1403), landHash(c + 1511))) / wide;
    float d = dot(o, o);
    if (d >= 1.) continue;
    float h = sqrt(1. - d) * mix(.7, 1.1, landHash(c + 1609));
    if (h > top) { top = h; lean = o; tree = c; }
  }
}
// The land-use picture's last channel, blended between its points: above 0 old lava, below 0 ground trodden bare.
float landMark(vec2 p) {
  vec2 q = landUV(p) * ${f(LAND_USE_SIZE)} - .5, i = floor(q), t = q - i;
  ivec2 k = clamp(ivec2(i), ivec2(0), ivec2(${LAND_USE_SIZE - 2})) + ivec2(${LAND_USE_SIZE}, 0);
  t = t * t * (3. - 2. * t);
  return (mix(mix(texelFetch(uLandUse, k, 0).b, texelFetch(uLandUse, k + ivec2(1, 0), 0).b, t.x),
    mix(texelFetch(uLandUse, k + ivec2(0, 1), 0).b, texelFetch(uLandUse, k + ivec2(1, 1), 0).b, t.x), t.y) * 255. - 128.) / 127.;
}
void main() {
  vec2 p = vGround.xy;
  float depth = length(vPos), px = max(length(dFdx(p)), length(dFdy(p)));
  vec4 map = texture(uLandMap, landUV(p));
  vec3 n = vec3(map.xy * 2. - 1., 0.);
  n.z = sqrt(max(.04, 1. - dot(n.xy, n.xy)));
  float gathers = map.b, hollow = map.a * 2. - 1., height = vGround.z, inland = vGround.w;
  float steep = 1. - n.z;
  // How far up the volcano or a cone this is.
  float up = 0.;
  for (int i = 0; i < ${peaks.length} * uOne; i++) {
    float d = min(1., length(p - PEAKS[i].xy) / PEAKS[i].z);
    up = max(up, i == 0 ? 1. - pow(d, ${f(island.volcano.power)}) : .72 * pow(1. - d, 1.1));
  }
  // Woods: in the hollows and along the streams, on the steeper hillsides, in clumps on the open ground; not high up.
  // And the old forest, about the mountain's skirts on the side away from the city. Taken here, and as far toward the sun
  // as a tree's shadow falls.
  float broad = 0., middle = 0., small = 0., wood = 0., sunward = 0., old = 0.;
  // (A crown is seen across as much as along the slanting view: the mean of the pixel's two sides.)
  float pxTree = sqrt(length(dFdx(p)) * length(dFdy(p)));
  float shadeKm = min(.11, .034 * length(uSun.xy) / max(uSun.z, .05));
  for (int i = 0; i < 2 * uOne; i++) {
    vec2 g = i == 0 ? p : p + normalize(uSun.xy + 1e-5) * shadeKm;
    float b = landNoise(g / 2.9 + 3.), m = landNoise(g / .62 - 7.), l = landNoise(g / .17 + 11.);
    vec2 away = g - PEAKS[0].xy;
    float ring = length(away) + 1.6 * (b - .5) + .9 * (m - .5), o = smoothstep(5.6, 6.5, ring) * smoothstep(12.2, 10.6, ring) * smoothstep(-.35, .05, away.y / max(length(away), .1) + .3 * (b - .5));
    // (Its edge broken into bays and spinneys, down to what a pixel can hold.)
    float ragged = .15 * (mix(.5, landNoise(g / .082 + 90.), 1. - smoothstep(.03, .07, pxTree)) - .5) + .07 * (mix(.5, landNoise(g / .036 - 50.), 1. - smoothstep(.013, .03, pxTree)) - .5);
    float w = .46 * b + .37 * m + .17 * l + ragged + .13 * smoothstep(.3, .75, gathers) + .2 * max(hollow, 0.) + .16 * smoothstep(.02, .12, steep) - .62
      - .9 * smoothstep(.33, .52, up + .1 * (m - .5)) - .5 * smoothstep(.5, .15, inland) + .42 * o;
    // Poplars and willows in a ribbon along the streams.
    w = max(w, (.16 * smoothstep(.60, .74, gathers) - .06 + .10 * (l - .5)) * smoothstep(.2, .6, inland) - .4 * smoothstep(.3, .4, up));
    if (i == 0) { broad = b; middle = m; small = l; wood = w; old = o; } else sunward = w;
  }
  float finest = mix(.5, landNoise(p / .047), 1. - smoothstep(.012, .03, px));
  float edge = .010 + pxTree * .7;
  float trees = smoothstep(-edge, edge, wood);
  // Their crowns: single trees, and (larger) the old forest's, which elsewhere stand for clumps from farther off.
  float seenTree = 1. - smoothstep(.0075, .015, pxTree), seenClump = 1. - smoothstep(.017, .036, pxTree), top = 0., clump = 0.;
  vec2 lean = vec2(0.), clumpLean = vec2(0.);
  ivec2 tree = ivec2(0), clumpTree = ivec2(0);
  if (wood > -.2 && seenClump > 0.) {
    for (int i = 0; i < 2 * uOne; i++) {
      float h; vec2 o; ivec2 c;
      treetops(p, i == 0 ? .027 : .052, wood, h, o, c);
      if (i == 0) { top = h; lean = o; tree = c; } else { clump = h; clumpLean = o; clumpTree = c; }
    }
  }
  float asOld = smoothstep(.25, .5, old), one = seenTree * (1. - asOld), many = seenClump * mix(.5 * (1. - .7 * seenTree), 1., asOld);
  float crown = mix(top, clump, asOld), seenCrown = mix(seenTree, seenClump, asOld);
  trees = mix(trees, max(smoothstep(.02, .3, crown), smoothstep(.035, .09, wood)), seenCrown);
  // Where the trees of a wood's far side from the sun lay their shade: on open ground, and dark in the gaps.
  float shade = smoothstep(-.005, .03, sunward) * (1. - trees);
  float stream0 = smoothstep(.58, .70, gathers);
  // Grass, greener where it is wet, golden on the dry crests.
  float dry = clamp(.5 + .9 * (middle - .5) + .5 * (broad - .5) - .8 * hollow - .5 * smoothstep(.2, .6, gathers), 0., 1.);
  float lush = uYear[0].x;
  dry = clamp(dry - .42 * max(lush, 0.) - .34 * min(lush, 0.), 0., 1.);
  vec3 grass = mix(mix(vec3(.31, .49, .19), lush > 0. ? vec3(.21, .50, .17) : vec3(.47, .50, .23), abs(lush) * .7), mix(vec3(.66, .58, .27), vec3(.74, .64, .34), max(-lush, 0.)), dry) * (.9 + .2 * small);
  // Anthoessa's flowers: drifts of them over the open ground, each a colour.
  if (uYear[1].w > 0.) {
    // (Two kinds in every meadow, in flecks and streaks through the green, thicker here and there.)
    float drift = smoothstep(.36, .74, .55 * landNoise(p / .95 + 130.) + .45 * landNoise(p / .24 + 60.));
    float fleck = mix(.5, smoothstep(.46, .66, landNoise(p / vec2(.030, .019) + 8.)), 1. - smoothstep(.008, .022, px));
    float kind = landNoise(p / 2.3 - 70.), other = step(.5, landNoise(p / .075 + 300.));
    vec3 poppy = mix(vec3(1., .46, .50), vec3(.95, .22, .16), 1. - smoothstep(.008, .022, px)), yellow = vec3(.98, .86, .24), pale = vec3(.97, .93, .90), violet = vec3(.64, .42, .88);
    vec3 petals = mix(mix(poppy, yellow, smoothstep(.36, .44, kind)), mix(violet, pale, smoothstep(.58, .66, kind)), smoothstep(.46, .54, kind));
    petals = mix(petals, kind < .5 ? pale : yellow, other * .55);
    grass = mix(grass, petals, drift * fleck * uYear[1].w * .8);
  }
  // The mountain: heath and scree, rust, then dark rock streaked with sulphur.
  float bands = up + .1 * (middle - .5) + .05 * (small - .5);
  vec3 slope = mix(grass, vec3(.60, .45, .21), smoothstep(.36, .5, bands));
  slope = mix(slope, vec3(.50, .235, .145), smoothstep(.5, .66, bands));
  slope = mix(slope, vec3(.19, .155, .155), smoothstep(.73, .88, bands));
  slope = mix(slope, vec3(.80, .74, .25), smoothstep(.86, .95, up) * smoothstep(.5, .75, middle) * .7);
  vec3 ground = slope;
  // Heath: low cushions of scrub with stony ground between them, along the woods' edges, on dry ground no one has worked,
  // and in a belt up the mountain between the last trees and the cinders, where it thins out bush by bush.
  float climb = smoothstep(.30, .42, bands) * (1. - smoothstep(.50, .70, bands));
  float moor = smoothstep(.64, .84, .62 * landNoise(p / 2.1 + 520.) + .4 * dry + .3 * steep) * smoothstep(.5, 1.2, inland);
  float heath = max(max(1.15 * climb, .85 * moor), .80 * smoothstep(-.17, -.02, wood) * smoothstep(.3, .7, inland) * (1. - stream0)) - .5 + .55 * (middle - .5) + .45 * (small - .5);
  float scrub = smoothstep(-.12, .22, heath) * (1. - trees), seenBush = 1. - smoothstep(.0045, .0095, pxTree), bushes = 0.;
  vec2 bushLean = vec2(0.);
  if (scrub > .01) {
    float thick = mix(.30, .86, smoothstep(0., .45, heath)), bush = 0.;
    ivec2 whose = ivec2(0);
    if (seenBush > 0.) treetops(p, .015, 1., bush, bushLean, whose);
    float own = landHash(whose + 61), patchy = landNoise(p / .06 + 700.);
    bush *= step(landHash(whose + 53), thick * smoothstep(0., .3, scrub));
    // Broom lower and in the open, heather higher up, the rest grey-green and sweet-smelling.
    float kind = .50 * landNoise(p / .62 + 840.) + .24 * landNoise(p / .15 - 840.) + .26 * mix(mix(.5, patchy, 1. - smoothstep(.02, .05, pxTree)), own, seenBush) + .22 * (climb * smoothstep(.40, .55, bands) - .5 * climb);
    float mingle = mix(.11, .03, seenBush), heathery = smoothstep(.54 - mingle, .54 + mingle, kind), broomy = 1. - smoothstep(.41 - mingle, .41 + mingle, kind);
    vec3 leaf = mix(vec3(.27, .34, .20), vec3(.43, .47, .31), mix(patchy, own, seenBush * .7));
    leaf = mix(leaf, mix(mix(vec3(.22, .36, .13), vec3(.36, .42, .20), patchy), vec3(1., .82, .13), uYear[2].z * .92), broomy);
    leaf = mix(leaf, mix(mix(vec3(.33, .30, .22), vec3(.40, .36, .28), patchy), mix(vec3(.60, .27, .60), vec3(.80, .46, .74), own), uYear[2].w * .92), heathery);
    leaf *= mix(1., .55 + .55 * smoothstep(0., .9, bush), seenBush * .8);
    vec3 stony = mix(ground, mix(vec3(.50, .45, .34), vec3(.64, .59, .48), finest), .45 * (1. - climb));
    bushes = mix(.66 * thick * mix(.8, smoothstep(.30, .55, patchy + .3 * thick), 1. - smoothstep(.02, .05, pxTree)), smoothstep(.02, .25, bush), seenBush) * scrub;
    ground = mix(mix(ground, stony, scrub * .8), leaf, bushes);
    bushes *= seenBush;
  }
  // Bare rock where it is too steep for soil.
  float rock = smoothstep(.2, .34, steep + .08 * (small - .5)) * (1. - .6 * smoothstep(.5, .7, up));
  rock *= 1. - .8 * trees;
  ground = mix(ground, vec3(.36, .33, .29) * (.8 + .4 * finest), rock * .8);
  // Leaves: dark evergreen oak on most hillsides, umbrella pines on the dry ridges and near the sea, pale poplars by the
  // streams; the old forest darker and bluer than any, with a few great crowns standing out of it.
  float tone = mix(mix(.5, landHash(asOld > .5 ? clumpTree + 9 : tree + 9), seenCrown), small, .35);
  vec3 leaves = mix(vec3(.075, .185, .085), vec3(.18, .325, .125), tone);
  float pines = smoothstep(.12, .32, max(-hollow * 1.2, .5 * smoothstep(2.2, 1., inland)) + .5 * (middle - .5)) * (1. - asOld);
  float stream = stream0 * (1. - asOld);
  leaves = mix(leaves, mix(vec3(.13, .29, .14), vec3(.27, .42, .18), tone), pines * .85);
  leaves = mix(leaves, mix(vec3(.24, .40, .14), vec3(.42, .54, .24), tone), stream);
  leaves = mix(leaves, mix(vec3(.035, .115, .085), vec3(.085, .215, .12), tone) * (tone > .86 ? 1.5 : 1.), asOld);
  float crowns = mix(.5, crown, seenCrown);
  leaves *= mix(1., .42 + .72 * smoothstep(0., .9, crown), seenCrown * .85) * (.93 + .14 * finest);
  // From far off, the canopy's larger swells and hollows.
  float swell = landNoise(p / .13 + 400.) * .6 + landNoise(p / .31 - 400.) * .4;
  leaves *= mix(1., .62 + .76 * swell, 1. - .6 * seenCrown);
  // Most of it evergreen; the rest, in stands, turns and is bare by winter, and comes back bright.
  float stand = landNoise(p / .75 + 210.) + .25 * (small - .5), sheds = smoothstep(.50, .62, stand + .22 * (landHash(tree + 77) - .5) * seenTree) * (1. - asOld);
  sheds = max(sheds, stream * .9);
  vec3 turning = mix(vec3(.52, .21, .08), vec3(.66, .46, .12), smoothstep(.35, .65, landNoise(p / .3 - 33.)));
  vec3 shed = mix(leaves * mix(1., 1.35, max(lush, 0.)), turning * (.7 + .5 * crowns), smoothstep(0., .8, uYear[1].y));
  shed = mix(shed, vec3(.25, .205, .17) * (.8 + .4 * crowns), uYear[1].z);
  leaves = mix(leaves, shed, sheds);
  ground = mix(ground, leaves, trees * (1. - rock));
  // Streams too small for the Anyder's name: a thread of water under the trees.
  float brook = smoothstep(.66, .84, gathers) * smoothstep(0., .3, inland) * (1. - smoothstep(.012, .035, px));
  ground = mix(ground, vec3(.17, .36, .36), brook * .55);
  // Worked land, over the meadows and what woods it has cleared.
  vec2 hill = -n.xy / n.z;
  float cover, terraceStep, gnosisLevel;
  vec3 wildSide;
  vec3 worked = workedLand(p, smoothHeight(p), hill, small, dFdx(p), dFdy(p), cover, gnosisLevel, terraceStep, wildSide);
  // (A wood's shade on worked land comes only from over its wild side.)
  shade = mix(shade, smoothstep(0., .03, wood) * (1. - smoothstep(.6, 1., wildSide.z / max(shadeKm * dot(wildSide.xy, normalize(uSun.xy + 1e-5)), 1e-4))), cover);
  ground = mix(ground, worked, cover);
  trees *= 1. - cover; bushes *= 1. - cover;
  n.xy += normalize(hill + 1e-4) * terraceStep * cover;
  // Old lava: black and wrinkled across its run, rust at the margins, lichen and the first scrub taking it back.
  float mark = landMark(p);
  float flow = mark + (.5 * (middle - .5) + .4 * (small - .5) + .22 * (finest - .5)) * smoothstep(.02, .3, mark);
  float lava = smoothstep(.30 - edge * 2., .34 + edge * 2., flow);
  if (lava > 0.) {
    float rope = mix(.5, landNoise(p / .035 + 6. * vec2(middle, small)), 1. - smoothstep(.01, .03, px));
    vec3 cold = mix(vec3(.085, .078, .088), vec3(.20, .175, .17), .6 * rope + .4 * small);
    cold = mix(cold, vec3(.34, .19, .12), (1. - smoothstep(.34, .52, flow)) * .7);
    cold = mix(cold, vec3(.36, .40, .22), smoothstep(.56, .74, .6 * broad + .4 * finest) * .55);
    ground = mix(ground, cold, lava);
    trees *= 1. - lava; cover *= 1. - lava;
    n.xy += (vec2(rope, finest) - .5) * .5 * lava;
  }
  // Snow on the mountain, thin on the steep ribs, thick in the gullies.
  float snowline = 1.02 - .62 * uYear[2].x, snow = uYear[2].x <= 0. ? 0.
    : smoothstep(0., .07, up - snowline + .16 * (middle - .5) + .10 * (small - .5) + .07 * hollow) * (1. - .75 * smoothstep(.30, .5, steep + .2 * (small - .5)));
  ground = mix(ground, vec3(.90, .93, .98), snow * .94);
  // Villages: earth, gardens and yards between the houses.
  float trodden = smoothstep(.16, .5, -mark + (.3 * (small - .5) + .2 * (finest - .5)) * smoothstep(.02, .3, -mark));
  ground = mix(ground, mix(vec3(.66, .57, .40), vec3(.27, .40, .16), smoothstep(.42, .62, finest)), trodden * .85);
  trees *= 1. - trodden; cover *= 1. - trodden;
  // (Two places out in the wild country.)
  float held = 0.;
  for (int i = 0; i < 2 * uOne; i++) {
    vec2 o = p - uMarks[i].xy;
    float r = length(o) / uMarks[i].z, pr = px / uMarks[i].z;
    if (uMarks[i].z <= 0. || r > 1.4) continue;
    float within = 1. - smoothstep(1. - pr, 1. + pr, r);
    if (i == 0) {
      float ring = lineCover(abs(r - 1.), .05, pr) + .7 * lineCover(abs(r - .62), .03, pr);
      ground = mix(ground, vec3(.40, .55, .25), within);
      ground = mix(ground, vec3(.09, .22, .10), min(1., ring) * .8);
      held += min(1., ring) * .5 + within * .05;
    } else {
      float turns = r * 3.5 - atan(o.y, o.x) / 6.28319, cut = abs(fract(turns) - .5) / 3.5;
      ground = mix(ground, vec3(.36, .46, .20), within * .8);
      ground = mix(ground, vec3(.90, .88, .80), lineCover(cut, .022, pr) * within * .9);
    }
    trees *= 1. - within; cover *= 1. - within;
  }
  // The beach.
  float beach = 1. - smoothstep(.1, .2, inland + .09 * (middle - .5) + .04 * (small - .5));
  ground = mix(ground, vec3(${ISLE_SAND.map(v => f(v / 255)).join(", ")}) * (.97 + .06 * small), beach);
  // The crowns' round sides.
  trees *= 1. - beach; bushes *= (1. - beach) * (1. - lava) * (1. - trodden) * (1. - snow) * (1. - rock);
  n.xy += bushLean * bushes * .5;
  n.xy += (lean * one * .75 + clumpLean * many * .75) * trees * smoothstep(0., .1, max(one * top, many * clump));
  // Relief finer than the map: folds of the ground, bumpier under trees.
  float bump = mix(.05, .16 * (1. - seenCrown), trees) * (1. - beach) * (1. - smoothstep(.01, .04, px));
  float t0 = landNoise(p / .05 + 20.);
  n.xy += vec2(t0 - landNoise(p / .05 + vec2(20.6, 20.)), t0 - landNoise(p / .05 + vec2(20., 20.6))) * bump * 2.;
  // The mountain's bare flanks, scored down the slope: ribs and rills at two widths.
  float bare = smoothstep(.3, .55, up) * (1. - beach);
  if (bare > 0.) {
    vec2 down = normalize(n.xy + 1e-4), side = vec2(-down.y, down.x);
    for (int i = 0; i < 2 * uOne; i++) {
      float wide = i == 0 ? .34 : .12, e = .35;
      vec2 q = p / wide + 50. * float(i);
      float r0 = landNoise(q + landNoise(q * .5) * 1.5), r1 = landNoise(q + side * e + landNoise((q + side * e) * .5) * 1.5), r2 = landNoise(q + down * e + landNoise((q + down * e) * .5) * 1.5);
      float seen = (1. - smoothstep(.12, .4, px / wide)) * bare * .55;
      n.xy += (side * (r0 - r1) * 1.5 + down * (r0 - r2) * .6) * seen;
      ground *= 1. - .3 * seen * smoothstep(.55, .25, r0);
    }
  }
  n = normalize(n);
  float open = clamp(1. - .5 * max(hollow, 0.) + .12 * min(hollow, 0.), .5, 1.1);
  float lit = max(0., dot(n, uSun)) * landShadow(vec3(p, height), n);
  lit *= 1. - .72 * shade * (1. - smoothstep(.02, .06, px));
  open *= 1. - .12 * shade;
  float haze = (1. - exp(-depth * .009)) * (.24 + .32 * uDay);
  // (Fainter than the river's own, which leads; and only a tinge by day.)
  vec3 glow = gnosisColour(min(gnosisLevel, 1.) * .52) * mix(1., .25, uDay) * cover * (1. - haze * .6);
  glow += gnosisColour(held) * (1. - smoothstep(.02, .3, uDay));
  fragColor = vec4(landHaze(landLight(ground, lit, open, depth), depth) + glow, 1.);
}`

// The map from the heights: normals, and how hollow each place is against the ground about it.
const mapFragmentSource = `#version 300 es
precision highp float;
uniform sampler2D uRaw;
uniform int uOne;
out vec4 fragColor;
float heightAt(ivec2 p) {
  vec3 c = texelFetch(uRaw, clamp(p, ivec2(0), textureSize(uRaw, 0) - 1), 0).rgb * 255.;
  return ${f(LAND_LOW)} + (c.r * 256. + c.g) * ${(LAND_HIGH - LAND_LOW).toFixed(3)} / 65535.;
}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  float texel = ${f(2 * LAND_REACH)} / float(textureSize(uRaw, 0).x);
  vec2 slope = vec2(0.);
  for (int k = -1; k <= uOne; k++) {
    float w = k == 0 ? 2. : 1.;
    slope += w * vec2(heightAt(p + ivec2(1, k)) - heightAt(p + ivec2(-1, k)), heightAt(p + ivec2(k, -1)) - heightAt(p + ivec2(k, 1)));
  }
  slope /= 8. * texel;
  float here = heightAt(p), about = 0.;
  for (int i = 0; i < 16 * uOne; i++) {
    float angle = float(i) * 2.39996, r = 3. + float(i) * .8;
    about += heightAt(p + ivec2(round(vec2(cos(angle), sin(angle)) * r))) / 16.;
  }
  // The streams a texel wide, softened so they don't show the grid.
  float gathers = 0.;
  for (int k = 0; k < 9 * uOne; k++) {
    ivec2 q = ivec2(k / 3 - 1, k - 3 * (k / 3) - 1);
    gathers += texelFetch(uRaw, clamp(p + q, ivec2(0), textureSize(uRaw, 0) - 1), 0).b * (q == ivec2(0) ? .25 : q.x == 0 || q.y == 0 ? .125 : .0625);
  }
  vec3 n = normalize(vec3(-slope, 1.));
  fragColor = vec4(n.xy * .5 + .5, gathers, clamp((about - here) / .06, -1., 1.) * .5 + .5);
}`

const UNIFORMS = ["uForward", "uRight", "uUp", "uPlane", "uAspect", "uPanini", "uEyeZ", "uSun", "uSkyColor", "uLowColor", "uDay", "uFarSkylight", "uOne", "uLandMap", "uLandHeight", "uLandUse", "uRiverGlow", "uRiverLight", "uMarks", "uYear", "uCrops", "uStubble", "uFieldMean"]

// The sectors that may be in view.
export function sectorsInView(frame, aspect, eyeZ) {
  const limit = frame.plane * aspect * 1.04
  const seen = new Uint8Array(SECTORS)
  for (let sector = 0; sector < SECTORS; sector++) {
    let left = false, right = false, within = false
    for (const side of [0, 1]) for (const r of [.5, 3, 6, 10, 15, 22, 26]) {
      const b = (sector + side) / SECTORS * 2 * Math.PI, p = [r * Math.sin(b), r * Math.cos(b), -eyeZ * .95]
      const w = paniniDepth(p, frame)
      if (w <= .01) continue
      const x = (p[0] * frame.right[0] + p[1] * frame.right[1] + p[2] * frame.right[2]) / w
      if (x < -limit) left = true; else if (x > limit) right = true; else within = true
    }
    if (within || (left && right)) seen[sector] = 1
  }
  return [...seen.keys()].filter(k => seen[k] || seen[(k + 1) % SECTORS] || seen[(k + SECTORS - 1) % SECTORS])
}

const SUMMER = landYearAt(235)

// Returns { setLand({ land, pixels, use, places }), pump(), ready, draw(frame, { width, height, eye, riverLight, year }), destroy() }.
// pixels: the bake's RGBA bytes; use: the land-use picture's (none: all of it wild); places: synydron-places.json (none: no marks); riverLight: gl/anyder.js bindLight; year: sim/land-year.js; land: sim/land.js decodeLand of them. The textures and the mesh go up over several frames (pump).
export function createLand(gl) {
  const made = []
  const keep = (thing, free) => { made.push(() => free.call(gl, thing)); return thing }
  const prog = keep(program(gl, vertexSource, fragmentSource), gl.deleteProgram)
  const U = Object.fromEntries(UNIFORMS.map(name => [name, gl.getUniformLocation(prog, name)]))
  const vao = keep(gl.createVertexArray(), gl.deleteVertexArray)
  const points = keep(gl.createBuffer(), gl.deleteBuffer), indices = keep(gl.createBuffer(), gl.deleteBuffer)
  let steps = [], marks = new Float32Array(6), ready = false, map = null, heights = null, worked = null
  const texture = (format, size, levels, filter, width = size) => {
    const t = keep(gl.createTexture(), gl.deleteTexture)
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texStorage2D(gl.TEXTURE_2D, levels, format, width, size)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter === gl.NEAREST ? gl.NEAREST : gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return t
  }
  const drawMap = (raw, size) => {
    const bake = program(gl, `#version 300 es
layout(location = 0) in vec2 position;
void main() { gl_Position = vec4(position, 0., 1.); }`, mapFragmentSource)
    const triangle = fullscreenTriangle(gl), target = gl.createFramebuffer()
    const viewport = gl.getParameter(gl.VIEWPORT)
    map = texture(gl.RGBA8, size, Math.floor(Math.log2(size)) + 1, gl.LINEAR_MIPMAP_LINEAR)
    const aniso = gl.getExtension("EXT_texture_filter_anisotropic")
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
    gl.bindFramebuffer(gl.FRAMEBUFFER, target)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, map, 0)
    gl.viewport(0, 0, size, size)
    gl.disable(gl.BLEND)
    gl.useProgram(bake)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, raw)
    gl.uniform1i(gl.getUniformLocation(bake, "uRaw"), 0)
    gl.uniform1i(gl.getUniformLocation(bake, "uOne"), 1)
    gl.bindVertexArray(triangle)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.bindVertexArray(null)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(...viewport)
    gl.bindTexture(gl.TEXTURE_2D, map)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.bindTexture(gl.TEXTURE_2D, null)
    gl.deleteFramebuffer(target)
    gl.deleteProgram(bake)
  }
  return {
    get ready() { return ready },
    setLand({ land, pixels, use = null, places = null }) {
      places?.marks?.slice(0, 2).forEach((mark, k) => marks.set(mark, k * 3))
      const { size } = land
      let raw = null
      const bands = work => Array.from({ length: Math.ceil(size / BAND_ROWS) }, (_, k) => () => {
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
        work(k * BAND_ROWS, Math.min(BAND_ROWS, size - k * BAND_ROWS))
      })
      steps = [
        () => { gl.activeTexture(gl.TEXTURE0); raw = texture(gl.RGBA8, size, 1, gl.NEAREST); heights = texture(gl.R16F, size, 1, gl.LINEAR) },
        ...bands((row, rows) => {
          gl.bindTexture(gl.TEXTURE_2D, raw)
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, size, rows, gl.RGBA, gl.UNSIGNED_BYTE, pixels.subarray(row * size * 4, (row + rows) * size * 4))
          gl.bindTexture(gl.TEXTURE_2D, heights)
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, size, rows, gl.RED, gl.FLOAT, land.height.subarray(row * size, (row + rows) * size))
        }),
        () => {
          const known = use && use.length === LAND_USE_SIZE ** 2 * 8
          worked = texture(gl.RGBA8, known ? LAND_USE_SIZE : 1, 1, gl.NEAREST, known ? LAND_USE_SIZE * 2 : 2)
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, known ? LAND_USE_SIZE * 2 : 2, known ? LAND_USE_SIZE : 1, gl.RGBA, gl.UNSIGNED_BYTE, known ? use : new Uint8Array(8))
        },
        () => drawMap(raw, size),
        () => {
          gl.bindVertexArray(vao)
          gl.bindBuffer(gl.ARRAY_BUFFER, points)
          gl.bufferData(gl.ARRAY_BUFFER, landPoints(land, island), gl.STATIC_DRAW)
          gl.enableVertexAttribArray(0)
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices)
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, sectorIndices(), gl.STATIC_DRAW)
          gl.bindVertexArray(null)
          ready = true
        },
      ]
    },
    // One step of the upload; true on the one that finishes it.
    pump() {
      const step = steps.shift()
      if (!step) return false
      gl.activeTexture(gl.TEXTURE0)
      step()
      gl.bindTexture(gl.TEXTURE_2D, null)
      return ready && !steps.length
    },
    // The heights for another program that needs the land's shadow (gl/places.js).
    bindHeights(location) {
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, heights); gl.activeTexture(gl.TEXTURE0)
      gl.uniform1i(location, 1)
    },
    // Leaves the depth buffer holding the land, for what lies on it (gl/anyder.js).
    draw(frame, { width, height, eye, riverLight = null, year = SUMMER }) {
      if (!ready || !eye) return
      gl.useProgram(prog)
      gl.disable(gl.BLEND)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.enable(gl.DEPTH_TEST)
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, map)
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, heights)
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, worked); gl.activeTexture(gl.TEXTURE0)
      gl.uniform1i(U.uLandUse, 2)
      gl.uniform1f(U.uRiverGlow, riverLight ? riverGlow(frame) : 0)
      riverLight?.(U.uRiverLight)
      gl.uniform3fv(U.uMarks, marks)
      gl.uniform4fv(U.uYear, [year.lush, year.leaf, year.turned, year.blossom, year.fruit, year.fall, year.bare, year.flowers, year.snow, year.cut, year.broom, year.heather])
      gl.uniform3fv(U.uCrops, year.crops.flat())
      gl.uniform3fv(U.uStubble, year.stubble)
      gl.uniform3fv(U.uFieldMean, year.fields)
      gl.uniform1i(U.uLandMap, 0); gl.uniform1i(U.uLandHeight, 1); gl.uniform1i(U.uOne, 1)
      setGroundView(gl, U, frame, width / height, eye)
      gl.bindVertexArray(vao)
      gl.bindBuffer(gl.ARRAY_BUFFER, points)
      const stride = 16, sectorBytes = (SECTOR_COLUMNS + 1) * (RINGS + 1) * stride
      for (const sector of sectorsInView(frame, width / height, eye.height)) {
        gl.vertexAttribPointer(0, 4, gl.FLOAT, false, stride, sector * sectorBytes)
        gl.drawElements(gl.TRIANGLES, SECTOR_COLUMNS * RINGS * 6, gl.UNSIGNED_INT, 0)
      }
      gl.bindVertexArray(null)
      gl.disable(gl.DEPTH_TEST)
      gl.enable(gl.BLEND)
    },
    destroy() { for (const free of made.splice(0).reverse()) free() },
  }
}

// The view and light uniforms the land and the river share.
export function setGroundView(gl, U, frame, aspect, eye) {
  gl.uniform3fv(U.uForward, frame.forward)
  gl.uniform3fv(U.uRight, frame.right)
  gl.uniform3fv(U.uUp, frame.up)
  gl.uniform1f(U.uPlane, frame.plane)
  gl.uniform1f(U.uAspect, aspect)
  gl.uniform1f(U.uPanini, frame.panini ?? 0)
  gl.uniform1f(U.uEyeZ, eye.height)
  gl.uniform3fv(U.uSun, frame.sun)
  gl.uniform3fv(U.uSkyColor, frame.skyColor)
  gl.uniform3fv(U.uLowColor, frame.lowColor)
  gl.uniform1f(U.uDay, frame.day)
  gl.uniform1f(U.uFarSkylight, frame.farSkylight)
}
