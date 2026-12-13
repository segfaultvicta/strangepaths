// Theoria's sea of clouds as a volume (2026-12-13, step 1 of the Theoria pass): a layer of cumulus far below the
// summit, ray-marched (after Nubis, as the Alsos's storm in gl/storm-volume.js: Perlin–Worley base and Worley detail,
// Beer and powder, a two-lobed phase, octaves of transmittance), so from above its tops have real relief, lit from the
// side with shadow between them. It keeps the old deck's frame (gl/surface.js cloudDeck: `below` km under the eye,
// curving up with distance as the diorama's ground does; distances in km of view, horizontal), so the summit's shadow,
// the glory and the terminator (gl/theoria-light.js) fall on it as they did. Drawn straight after the scene at Theoria,
// premultiplied; the scene's own deck is switched off while it draws (gl/surface.js, `oldDeck`).
import { PROJECTION_GLSL } from "./projection.js"
import { SEA_TABLE_HOURS } from "../sim/theoria-sky.js"
import { program, startProgram, programReady, finishProgram, fullscreenTriangle } from "./context.js"
import { VISTA_TEXEL_GLSL } from "./surface.js"
import { THEORIA_LIGHT_GLSL } from "./theoria-light.js"
import { createStormNoise, STORM_NOISE_SIZE, STORM_DETAIL_SIZE } from "./storm-volume.js"
import { VISTA_ROW_BEND } from "../sim/terrain.js"
import { surfaceTerrainStyles } from "../sim/sites.js"

const f = x => Number(x).toFixed(6)
const RIM = surfaceTerrainStyles.rim
// The noise tiles (km of view) are fractions of one period, so the drift can wrap at it without a seam.
const PERIOD_KM = 360
const TILES = { mass: PERIOD_KM / 8, cell: PERIOD_KM / 32, billow: PERIOD_KM / 64, detail: PERIOD_KM / 256 }
const BASE_UNIT = 12, DETAIL_UNIT = 13, VISTA_UNIT = 14, FLOOR_UNIT = 15, LAYER_UNIT = 11

// The look; live from the console (window.observatory.cloudSea).
export const CLOUD_SEA = {
  on: true,          // false: the scene's old deck instead
  weather: true,     // cover, thickness, flat and heaps from the date (sim/theoria-sky.js); false: these settings
  flat: 0,           // level, stratiform tops (0–1)
  heaps: .6,         // how unequal the heaps are (0–1)
  below: RIM.clouds.below,   // km of view under the eye to the layer's base
  thickness: 8,      // the tallest heaps' height over the base
  cover: .64,        // how much of the sea is cloud (0–1)
  density: 2.2,      // extinction per km of view
  erode: .45,        // how much the fine noise eats the edges
  billow: 1,         // the billows' size, relative
  wind: [.27, -.15], // drift, km of view a second (east, north), on the wall clock
  // and on the simulation clock (2026-12-13): km a day (east, north), whole periods so a day repeats, about 34 km an
  // hour; the weather travels at the same speed and heading.
  travel: [2 * PERIOD_KM, -PERIOD_KM],
  haze: RIM.clouds.haze,   // the milky floor under the clouds: [km under the base, least and most opacity]
  // The rain shadow (step 3): the divide runs from the summit along the ridge (`ne`°) and down the massif's far flank
  // (`sw`°); the Alsos's side (west, the moist side) banks up against it, the Teratourgeion's (east) clears. width: km
  // of view over which each side changes; strength: how clear the lee goes (1 clear); bank: the windward pile-up.
  // Off until the Theoria's terrain pass (user decision 2026-12-13: the lee must be worth uncovering first); the first
  // try was strength .95, bank .6.
  shadow: { ne: 60, sw: 210, width: 20, strength: 0, bank: 0 },
  // Over the baked massif (gl/massif.js), the sea at true scale (the Theoria pass's step 4, 2026-12-13): its base `base`
  // km above the sea, the weather's thickness (made for the diorama: 3.5 for a level deck to 14 for the hot afternoons'
  // towers) mapped to `thin`–`thick` km, the world's real curve, and the haze a low sheet `haze[0]` km under the base,
  // drawn only where it lies above the ground (mist over the lowlands, not a wash over the highlands).
  trueScale: { base: 1.8, thin: 1.2, thick: 5.5, haze: [.9, .04, .4], fine: 4,
    // How dark the clouds' shadows lie on the land (the share of light they take where the sun is fully hidden).
    groundShadow: .6,
    // Over the clouds' floor: the most the layer rides up the slopes (km), and the valley mist's amount (its least, by
    // a high sun; its most, by a low one in full cloud).
    lift: 2.5, mist: [.15, 1],
    // The rain shadow over the real land: the divide along the crest (24°, sim/massif.js's composition) and down the
    // summit's south flank toward the inlet; the dry east clears, the wet west banks up (the first try's strength).
    shadow: { ne: 24, sw: 200, width: 20, strength: .95, bank: .6 } },
  // fine: how much smaller the heaps and their billows are than the diorama's (whole); a few regions keep the
  // diorama's big pillows (user 2026-12-13: "some big huge pillows, as a treat").
  steps: 128,
  // The sea is drawn at this share of the screen's resolution and scaled up over it (2026-12-13: at full resolution it
  // took 10 ms of a 23 ms frame at 2560 wide; cloud is soft, and its edges against the land come from the coarser
  // vista anyway). 1 draws straight onto the screen.
  scale: .5,
  blur: 1.2,         // the blur's reach as the layer is scaled up, in the layer's texels (0: none)
  lightSteps: 5,
}

// The masses' field (the shader's masses(), without the fine octave) on the CPU: its integer hash is exact here, unlike
// a sin hash. Sampled once into quantiles, so a cover (the share of the sea under cloud, as the Alsos's layer means it,
// gl/clouds.js cloudThreshold) becomes the field's threshold.
const hash2 = (x, y) => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) >>> 0
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}
const wrapCell = (c, n) => c - n * Math.floor(c / n)
function pnoise(x, y, n) {
  const cx = Math.floor(x), cy = Math.floor(y), fx = x - cx, fy = y - cy
  const wx = fx * fx * (3 - 2 * fx), wy = fy * fy * (3 - 2 * fy)
  const x0 = wrapCell(cx, n), x1 = wrapCell(cx + 1, n), y0 = wrapCell(cy, n), y1 = wrapCell(cy + 1, n)
  const a = hash2(x0, y0) + (hash2(x1, y0) - hash2(x0, y0)) * wx, b = hash2(x0, y1) + (hash2(x1, y1) - hash2(x0, y1)) * wx
  return a + (b - a) * wy
}
const SEA_QUANTILES = (() => {
  const values = []
  for (let i = 0; i < 96; i++) for (let j = 0; j < 96; j++) {
    let cx = i / 8, cy = j / 8
    const dx = (pnoise(cx * 2 + 2.4, cy * 2 + 2.4, 24) - .5) * .7, dy = (pnoise(cx * 2 - 8.1, cy * 2 - 8.1, 24) - .5) * .7
    cx += dx; cy += dy
    values.push(pnoise(cx, cy, 12) * .65 + pnoise(cx * 3 + 5.5, cy * 3 + 5.5, 36) * .25 + .05)
  }
  return values.sort((a, b) => a - b)
})()
export const seaThreshold = cover => {
  const k = Math.min(SEA_QUANTILES.length - 1, Math.max(0, Math.round((1 - cover) * (SEA_QUANTILES.length - 1))))
  return SEA_QUANTILES[k]
}

// Scaling the sea's layer up over the screen (premultiplied, blended as the sea itself).
const compositeSource = `#version 300 es
precision highp float;
uniform sampler2D uLayer;
uniform vec2 uScreen, uTexel;   // the screen's size; the layer's texel (uv) times the blur's reach
out vec4 fragColor;
// Blurred as it is scaled up (1-2-1 each way, over taps uTexel apart): the march's jitter left the thin far edges grainy,
// twinkling as the clouds drifted (user 2026-12-13).
void main() {
  vec2 uv = gl_FragCoord.xy / uScreen;
  vec4 sum = vec4(0.);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++)
    sum += textureLod(uLayer, uv + vec2(i, j) * uTexel, 0.) * float((2 - abs(i)) * (2 - abs(j)));
  fragColor = sum / 16.;
}`

const vertexSource = `#version 300 es
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0., 1.); }`

const fragmentSource = () => `#version 300 es
precision highp float;
precision highp int;
precision highp sampler3D;
uniform vec2 uResolution, uDrift;
uniform float uPixel, uDay, uBlush, uVistaRowScale, uSeaHorizon;
uniform vec3 uForward, uRight, uUp, uSun, uSkyColor, uLowColor;
uniform vec4 uSea, uShape;     // (below, the tallest thickness of the table, unused, density), (erode, billow, unused, unused)
uniform vec4 uTable[${2 * SEA_TABLE_HOURS + 1}];  // the weather an hour apart, earliest first: (threshold, thickness, flat, heaps)
uniform vec3 uTravel;          // the weather's heading (east, north) and speed (km an hour)
uniform vec4 uDebug;           // (carving, erosion, lobes, towers): 1 on, 0 off (a diagnostic, settings.debug)
uniform float uFine, uLife, uShadowGround;   // the heaps' fineness (whole); their lives (0–1, two hours a round); ground shadow
uniform vec4 uFloorInfo;       // the clouds' floor: reach (km), the layer's base (km above the sea), the most lift (km), mist
uniform sampler2D uFloor;
uniform float uEyeSea;         // the eye's height above the sea (km); 0: no real ground (the summit's old shape)
uniform vec3 uHaze;            // the milky floor: km under the base, least and most opacity
uniform vec4 uDivide;          // the divide's two legs as directions (east, north): along the ridge, down the far flank
uniform vec3 uShadow;          // width (km of view), strength, bank
uniform ivec2 uVistaSize, uSteps;
uniform int uOne;
uniform sampler2D uVistaDepth;
uniform sampler3D uStormBase, uStormDetail;
out vec4 fragColor;
${PROJECTION_GLSL}
${VISTA_TEXEL_GLSL}
// The real ground for the summit's shadow (gl/theoria-light.js massifTop): the highest ground about a point (the
// clouds' floor's fourth channel), relative to the eye, falling away with the world's curve.
#define THEORIA_GROUND
bool theoriaGroundOn() { return uEyeSea > 0.; }
float theoriaGround(vec2 at) {
  vec2 uv = clamp((at + uFloorInfo.x) / (2. * uFloorInfo.x), 0., 1.);
  // Only the massif casts it (within about 45 km of the summit): past that, once the sun was down, every far hill shaded
  // the air, and the Earth's own shadow is the scene's (its band in the sky).
  return textureLod(uFloor, uv, 0.).a - uEyeSea - dot(at, at) / 12742. - 50. * smoothstep(40., 50., length(at));
}
${THEORIA_LIGHT_GLSL}

// The ground's curve: the diorama's bowl (the base rising with distance, km across), or at true scale the world's fall.
uniform float uBowl, uTrue;
#define BOWL uBowl
float baseAt(float s) { return -uSea.x + BOWL * s * s; }
// Where the ray (rise per km across) meets the surface z0 + BOWL·s² (km across; the stable root), or −1.
float cross_(float rise, float z0) {
  float disc = rise * rise - 4. * BOWL * z0;
  if (disc < 0.) return -1.;
  return -2. * z0 / (sqrt(disc) - rise);
}

// Value noise repeating every n cells (n whole), so the drift can wrap without a seam.
float hash2(int x, int y) {
  uint h = uint(x) * 374761393u + uint(y) * 668265263u;
  h = (h ^ (h >> 13u)) * 1274126177u;
  return float(h ^ (h >> 16u)) / 4294967295.;
}
int wrapCell(float c, float n) { return int(c - n * floor(c / n)); }
float pnoise(vec2 p, float n) {
  vec2 cell = floor(p), f = p - cell, w = f * f * (3. - 2. * f);
  int x0 = wrapCell(cell.x, n), x1 = wrapCell(cell.x + 1., n), y0 = wrapCell(cell.y, n), y1 = wrapCell(cell.y + 1., n);
  return mix(mix(hash2(x0, y0), hash2(x1, y0), w.x), mix(hash2(x0, y1), hash2(x1, y1), w.x), w.y);
}
// The masses (0–1 cover) and the heaps' height (0–1) at q (km, drifted): fields of cloud tens of km across with holes
// and channels between (warped, as the old deck's), and heaps a few km across within them.
vec2 masses(vec2 q, float footprint, vec2 shadow, float seaZ) {
  vec2 c = q / ${f(PERIOD_KM / 12)};   // 12 cells a period
  c += (vec2(pnoise(c * 2. + 2.4, 24.), pnoise(c * 2. - 8.1, 24.)) - .5) * .7;
  float fine = 1. - smoothstep(.3, 1., footprint / ${f(PERIOD_KM / 48)});
  float field = pnoise(c, 12.) * .65 + pnoise(c * 3. + 5.5, 36.) * .25 + pnoise(c * 6. - 1.3, 72.) * .1 * fine;
  // uSea.z is the field's value at the cover asked for (seaThreshold), so cover is the true share of the sea.
  // The lee raises the threshold till nothing is left; the windward side lowers it, piling cloud against the divide.
  // At true scale the fields break up into clumps a few km across.
  field += (pnoise(q * uFine / ${f(PERIOD_KM / 30)}, 30. * uFine) - .5) * .22 * step(1.5, uFine);
  float threshold = seaZ + shadow.x * .6 - shadow.y * .2;
  float edge = uFine > 1.5 ? .12 : .06;   // (softer at true scale: sharp, the heaps ended in walls)
  float cover = smoothstep(threshold - edge, threshold + edge, field);
  // Heaps: clusters of tall ones (about 20 km) among lower ones (about 6 km).
  vec2 h = q * max(1., uFine * .5) / ${f(PERIOD_KM / 18)};
  float n = 18. * max(1., uFine * .5);
  float heap = pnoise(h, n) * .55 + pnoise(h * 3. + 3., n * 3.) * .3 + pnoise(h * 7. - 1.1, n * 7.) * .15;
  return vec2(cover, heap);
}

// Which side of the divide p is on, signed km of view from it (positive in the lee, toward the Teratourgeion): from the
// nearer of the divide's two legs, which run out from the summit (the eye stands over it).
float divideSide(vec2 p) {
  vec2 a = uDivide.xy, b = uDivide.zw;
  // Perpendicular distance from each leg (its leeward normal turned clockwise from the ridge's direction: the ridge
  // runs north-east, so its lee lies south-east), and from the summit itself behind both.
  float sa = dot(p, vec2(a.y, -a.x)), sb = dot(p, vec2(-b.y, b.x));
  float alongA = dot(p, a), alongB = dot(p, b);
  // Between the legs on the lee side (the angle from the ridge clockwise to the far flank), the lee: the nearer leg's
  // distance; else the windward: minus it.
  bool lee = sa > 0. && sb > 0.;
  float da = alongA > 0. ? abs(sa) : length(p), db = alongB > 0. ? abs(sb) : length(p);
  return lee ? min(da, db) : -min(da, db);
}
// The rain shadow at p: (how clear the lee keeps it, 0–1; the windward pile-up, 0–1).
vec2 rainShadow(vec2 p, float side) {
  // The divide runs under the eye, so an edge along it is a ruled line on the screen: at true scale it widens with
  // distance, a clearing of some degrees rather than a line.
  float width = uShadow.x + uTrue * .35 * length(p);
  return vec2(smoothstep(-.3 * width, width, side) * uShadow.y, (1. - smoothstep(0., 1.6 * width, -side)) * smoothstep(.3 * width, -.3 * width, side) * uShadow.z);
}

// The weather at p (eye-relative km) and q (drifted): read from the table at the hour the air there passed (or will
// pass) the eye, each patch of heaps up to an hour and a half out of step with its neighbours.
vec4 weatherAt(vec2 p, vec2 q) {
  float hours = -dot(p, uTravel.xy) / uTravel.z + (pnoise(q / ${f(PERIOD_KM / 40)}, 40.) - .5) * 3.;
  float at = clamp(hours + ${f(SEA_TABLE_HOURS)}, 0., ${f(2 * SEA_TABLE_HOURS - .001)});
  int i = int(at);
  return mix(uTable[i], uTable[i + 1], fract(at));
}

// Lobes: domes on the detail volume's Worley cells at three sizes (4, 8 and 16 cells a tile of PERIOD/8/scale km),
// each a true dome cap over its cell (not the cell's peaked value: that made cones, an egg carton at true scale), so
// big lobes carry smaller ones, as cauliflower. Returns (the big lobes, the three stacked, 0–1).
float capOf(float worley, float r) { float d = (1. - worley) / r; return sqrt(max(0., 1. - d * d)); }
vec2 lobes(vec2 q, float scale, float footprint) {
  float tile = ${f(PERIOD_KM / 8)} / scale;
  vec4 c = textureLod(uStormDetail, vec3(q / tile, .31), max(0., log2(footprint / tile * 16.)));
  vec4 o = textureLod(uStormDetail, vec3(q / tile + .37, .73), max(0., log2(footprint / tile * 16.)));
  float big = capOf(c.r, .8), mid = capOf(o.g, .75), small = capOf(c.b, .7);
  return vec2(big, big * .55 + mid * .3 + small * .15);
}

// The density at p (x, y km across from the eye; z km over the layer's base). Masses (tens of km) set where cloud is;
// cells (about ten km) dome it into heaps of different heights; billows and fine detail shape and erode the heaps.
float cloudDensity(vec3 p, float footprint, bool cheap, float lift, float side) {
  if (p.z < -.05 || p.z > uSea.y + .2) return 0.;
  vec2 q = p.xy - uDrift;
  vec2 shadow = rainShadow(p.xy, side);
  // Lifted up a windward slope, the cloud thickens and banks against it.
  shadow.y = max(shadow.y, smoothstep(.2, 1.5, lift) * (1. - shadow.x) * .8);
  vec4 w = weatherAt(p.xy, q);   // threshold, thickness, flat, heaps
  if (p.z > w.y + .2) return 0.;
  vec2 m = masses(q, footprint, shadow, w.x);
  float cover = m.x;
  if (cover <= .01) return 0.;
  // Heaps of unequal height (uShape.w), or a level sea (uShape.z).
  // Domes: Worley cells (the detail volume's 4 and 8 cells a tile, as 2D slices) peak at their middles, rounded as a
  // dome's section (sqrt), so heaps are round-topped rather than peaked. Big cells (about 11 km) for the towers, where
  // the heap field is high; small ones (about 2 km) everywhere, and for the level sea's cells.
  // At true scale (uFine) the domes are as many times smaller, except in a few regions of the diorama's big pillows.
  float pillow = uFine > 1.5 ? smoothstep(.6, .76, pnoise(q / ${f(PERIOD_KM / 8)} + 7.7, 8.)) : 1.;
  vec2 lobe = lobes(q, uFine, footprint);
  if (pillow > .01) lobe = mix(lobe, lobes(q, 1., footprint), pillow);
  lobe = mix(vec2(.6), lobe, uDebug.z);
  float lumps = lobe.y;
  // At true scale the towers are smooth swellings some km across, lumped by the lobes (on Worley cells, whose creases
  // and caps made spires, 2026-12-13; the diagnostic uDebug showed the towers were the cause).
  vec2 tq = q * uFine / ${f(PERIOD_KM / 48)};
  float swell = pnoise(tq, 48. * uFine) * .7 + pnoise(tq * 2. + 4.1, 96. * uFine) * .3;
  float tower = smoothstep(.4, .8, swell) * (.7 + .3 * lobe.y);
  float bigDome = mix(tower, lobe.x, pillow);
  // Each heap lives about two hours of the simulation's clock, growing then slumping, out of step with its neighbours.
  float phase = pnoise(q * uFine / ${f(PERIOD_KM / 32)}, 32. * uFine) * 2.;
  float life = mix(.35, 1., sin(3.14159 * fract(uLife + phase)));
  float tall = uDebug.w * smoothstep(.3, .8, m.y) * bigDome * mix(life, 1., pillow * .6);
  float top = w.y * (.25 + .75 * cover) * mix(.6 + .2 * lumps, .3 + .35 * lumps + .8 * tall, w.w);
  // A level sea is a field of low, rounded cells (stratocumulus seen from above).
  top = mix(top, w.y * (.35 + .3 * lumps + .2 * m.y) * smoothstep(0., .5, cover), w.z);
  // The windward bank: higher tops, but at true scale never above the tallest heaps (taller, it stood over the summit
  // as a wall).
  top *= 1. + shadow.y * mix(.7, .2, uTrue);
  if (uTrue > .5) top = min(top, w.y);
  // Riding up the slopes, the layer thins as it climbs (else its tops stood over the summit).
  top *= 1. - .45 * smoothstep(0., 2.5, lift);
  // And no top within 600 m of the eye, shaped so rather than cut by the march's ceiling (which sliced them flat).
  if (uTrue > .5) { float room = max(.1, uSea.x - .6 - lift); top = top < room * .7 ? top : mix(room * .7, room, 1. - exp(-(top - room * .7) / (room * .3))); }
  float h = p.z / max(top, .05);
  if (h >= 1.) return 0.;
  // Flat-bottomed, rounded on top (squarer for a level sea).
  // Flat-bottomed and full up to near the lobes' surface, so the tops are crisp (at true scale; the diorama's softer).
  float crisp = step(1.5, uFine);
  float profile = smoothstep(0., .07, h) * (1. - smoothstep(mix(mix(.45, .7, w.z), .7, crisp), 1., h)) * cover;
  if (profile <= .01) return 0.;
  float tile = ${f(TILES.billow)} * uShape.y / uFine;
  vec3 b = vec3(q / tile, p.z / (tile * .55));
  vec4 n = textureLod(uStormBase, b, max(0., log2(footprint / tile * ${f(STORM_NOISE_SIZE)})));
  float fbm = n.g * .625 + n.b * .25 + n.a * .125;
  float shape = clamp((n.r - (fbm - 1.)) / (2. - fbm), 0., 1.);
  // (Half the carving at true scale: whole, it grained the crisp tops.)
  float d = mix(profile, clamp((shape - (1. - profile)) / max(profile, .01), 0., 1.), uDebug.x * mix(1., .5, step(1.5, uFine)));
  if (!cheap && d > 0. && uDebug.y > .5) {
    float detailTile = ${f(TILES.detail)} / mix(1., uFine * .5, crisp);
    vec3 dn = textureLod(uStormDetail, vec3(q / detailTile, p.z / (detailTile * .6)),
      max(0., log2(footprint / detailTile * ${f(STORM_DETAIL_SIZE)}))).rgb;
    float detail = dn.r * .625 + dn.g * .25 + dn.b * .125;
    // Wispy at the base, billowy on top.
    detail = mix(detail, 1. - detail, clamp(h * 3., 0., 1.));
    float erode = uShape.x * mix(1., .6, w.z) * mix(1., .45, crisp);
    d = clamp((d - detail * erode) / max(1. - detail * erode, .01), 0., 1.);
  }
  return d * uSea.w;
}

// The clouds' floor at p (eye-relative km; sim/cloud-floor.js): the smoothed ground (km above the sea), how far the
// valley lies below its surroundings (km), the sea (1), and whether p is on the map (0 beyond it).
vec4 floorAt(vec2 p) {
  vec2 uv = (p + uFloorInfo.x) / (2. * uFloorInfo.x);
  if (any(lessThan(uv, vec2(0.))) || any(greaterThan(uv, vec2(1.)))) return vec4(0.);
  return textureLod(uFloor, uv, 0.);
}
// Valley mist (true scale): a low sheet lying in the valleys, a few hundred metres deep (deeper in deeper valleys),
// heavier on the wet side; within a few km of the divide's lee it has leaked through the gaps into the valleys there.
float mistAt(vec3 p, vec4 fl, float side) {
  float valley = smoothstep(.03, .25, fl.y) * (1. - fl.z);
  if (valley < .01 || uFloorInfo.w < .01) return 0.;
  float zSea = p.z + uFloorInfo.y, top = fl.x + .12 + fl.y * 1.4;
  if (zSea > top) return 0.;
  float clear = rainShadow(p.xy, side).x;
  float spill = 1. - smoothstep(2., 14., side);
  float where = valley * mix(1., spill, clear) * uFloorInfo.w;
  if (where < .01) return 0.;
  vec2 q = p.xy - uDrift * .35;   // (slower than the cloud above: it lies in the valleys' still air)
  float n = pnoise(q / ${f(PERIOD_KM / 90)}, 90.) * .6 + pnoise(q / ${f(PERIOD_KM / 300)} + 3.3, 300.) * .4;
  return where * smoothstep(.4, .7, n + .25 * where) * (1. - smoothstep(top - .2, top, zSea)) * 1.6;
}
// The density over the real land: the layer lifted where the ground rises into it, and the valley mist.
float seaDensity(vec3 p, float footprint, bool cheap) {
  // (The divide is worked out once here and passed down: each call is a copy on Direct3D.)
  float side = divideSide(p.xy);
  vec4 fl = uTrue > .5 ? floorAt(p.xy) : vec4(0.);
  float lift = uTrue > .5 ? min(max(0., fl.x - uFloorInfo.y + .2) * .9, uFloorInfo.z) : 0.;
  float mist = uTrue > .5 ? mistAt(p, fl, side) : 0.;
  return max(cloudDensity(vec3(p.xy, p.z - lift), footprint, cheap, lift, side), mist);
}

float phaseHG(float c, float g) { return (1. - g * g) / pow(1. + g * g - 2. * g * c, 1.5) / 12.566; }

// Whether a point of the air (horizontal km from the eye; height relative to it) lies in the massif's shadow: evenly
// along its sunward line across the massif (theoriaShadow's samples, bunched for the old cone's tip, left gaps that
// showed in the air as copies of the silhouette side by side), offset per pixel by jitter (0–1).
float massifShade(vec2 at, float z, float jitter) {
  vec2 sunFlat = uSun.xy;
  float flatLength = length(sunFlat);
  if (flatLength < 1e-3) return 0.;
  vec2 toward = sunFlat / flatLength;
  float rise = uSun.z / flatLength, closest = dot(-at, toward);
  float from_ = max(closest - 45., 0.), to = max(closest + 45., 0.);
  if (to <= from_) return 0.;
  float stride = (to - from_) / 24., shade = 0.;
  for (int k = 0; k < 24 * uOne; k++) {
    float sAt = from_ + (float(k) + jitter) * stride;
    shade = max(shade, smoothstep(-.3, .3, theoriaGround(at + toward * sAt) - (z + rise * sAt)));
  }
  return shade;
}

// The summit's shadow in the air (over the massif, by a low sun): how much of the hazy air along the view (km of path,
// weighted by the air's density) lies in the massif's shadow. Seen from the summit it is a triangle narrowing to the
// point opposite the sun (perspective: the shadow is a long column away from the sun), darkest along its middle,
// standing on the true horizon. Returns how much it darkens, 0–1. (Replaces the scene's hand-drawn wedge.)
float airShadow(vec3 r, float ground, float jitter) {
  vec2 antiFlat = -uSun.xy;
  float antiLength = length(antiFlat);
  if (uEyeSea <= 0. || antiLength < 1e-3 || uSun.z > .16 || uSun.z < -.2) return 0.;
  // Only near the point opposite the sun (in bearing, and no higher than it).
  float facing = dot(normalize(r.xy), antiFlat / antiLength);
  if (facing < .7 || r.z > -uSun.z + .01) return 0.;
  float reach = min(ground > 0. ? ground : 400., 400.);
  float shaded = 0., total = 0., t0 = 1.5;
  // (Jittered along the view per pixel: at fixed distances each sample showed the silhouette at its own size, a stack
  // of copies side by side.)
  for (int k = 0; k < 28 * uOne; k++) {
    float a = (float(k) + jitter) / 28., b = float(k) / 28., c = float(k + 1) / 28.;
    float t = t0 * pow(reach / t0, a), dt = t0 * (pow(reach / t0, c) - pow(reach / t0, b));
    float z = r.z * t, sea = uEyeSea + z + t * t / 12742.;
    float w = exp(-max(sea, 0.) / 7.) * dt;
    shaded += massifShade(r.xy * t, z, fract(jitter * 7.31 + float(k) * .618)) * w;
    total += w;
  }
  float sinking = smoothstep(.16, .02, uSun.z) * smoothstep(-.2, -.08, uSun.z);
  return clamp(shaded / max(total, 1e-6) * 1.6, 0., 1.) * sinking * .7 * smoothstep(.7, .85, facing);
}

void seaMain(vec3 r);
void main() {
  vec3 r = paniniRay((gl_FragCoord.xy - .5 * uResolution) * uPixel);
  fragColor = vec4(0.);
  seaMain(r);
  // The air's shadow lies behind the sea's clouds: over what was there, under the clouds drawn.
  float air = airShadow(r, texelFetch(uVistaDepth, vistaTexel(r), 0).r, hash2(int(gl_FragCoord.x) + 101, int(gl_FragCoord.y)));
  if (air > .002) {
    vec3 shadowed = (uSkyColor * vec3(.5, .55, .75) + uLowColor * .1) * .55;
    fragColor = vec4(fragColor.rgb + (1. - fragColor.a) * air * shadowed, fragColor.a + (1. - fragColor.a) * air);
  }
}

void seaMain(vec3 r) {
  float across = max(length(r.xy), 1e-4), rise = r.z / across;
  vec2 ahead = r.xy / across;
  // (With the lift over the slopes the ceiling could stand above the eye, and no ray then met it: nothing drew. It is
  // kept a little under the eye; cloud higher than that by the summit would stand as a wall.)
  float ceilingZ = min(-uSea.x + uSea.y + .2 + uFloorInfo.z * uTrue, -.3);
  float sTop = cross_(rise, ceilingZ);
  if (sTop < 0.) return;
  // Above the sea horizon only where terrain stands (below, the old deck's limit).
  float sBase = cross_(rise, -uSea.x);
  // The ground (the vista's depth, blended between rows; none past its edge, where the far ground lies below).
  float ground = texelFetch(uVistaDepth, vistaTexel(r), 0).r;
  if (ground > 0.) {
    float g = asinh(r.z / ${VISTA_ROW_BEND.toFixed(4)}) / ${Math.asinh(1 / VISTA_ROW_BEND).toFixed(6)};
    float at = clamp((g + 1.) * uVistaRowScale, 0., float(uVistaSize.y - 1));
    ivec2 k = vistaTexel(r);
    int r0 = int(floor(at)), r1 = min(r0 + 1, uVistaSize.y - 1);
    float d0 = texelFetch(uVistaDepth, ivec2(k.x, r0), 0).r, d1 = texelFetch(uVistaDepth, ivec2(k.x, r1), 0).r;
    if (d0 > 0. && d1 > 0.) ground = mix(d0, d1, fract(at));
  } else {
    // (The diorama's sea horizon; at true scale the far clouds stand above it, and stopping there cut them off flat.)
    if (uTrue < .5 && r.z >= uSeaHorizon) return;
    ground = 1e9;
  }
  if (sTop >= ground) return;
  float sEnd = min(sBase < 0. ? 1e9 : sBase, ground);
  sEnd = min(sEnd, sTop + 400.);

  // (White noise: the interleaved gradient's pattern showed as hatching on the true-scale heaps.)
  float jitter = hash2(int(gl_FragCoord.x), int(gl_FragCoord.y) + 7919);
  float lowSun = 1. - smoothstep(.04, .35, uSun.z);
  float sunUp = smoothstep(-.06, .04, uSun.z);
  vec3 toSun = normalize(vec3(uSun.xy, max(uSun.z, .03)));
  float cosSun = dot(r, uSun);
  float phase = mix(phaseHG(cosSun, .55), phaseHG(cosSun, -.2), .4);
  vec3 skyAmbient = (uSkyColor * .9 + uLowColor * .25) * (.3 + .7 * uDay) + .006;
  vec3 deepAmbient = mix(vec3(.4, .48, .6), vec3(.36, .34, .48), lowSun) * (.03 + .35 * uDay);
  // Steps: as many as the path through the layer needs, longer further off.
  float path = sEnd - sTop;
  float stride = max(path / float(uSteps.x), (.05 + sTop * .002) / mix(1., 2., step(1.5, uFine)));
  float s = sTop + stride * jitter;
  vec3 light = vec3(0.);
  float through = 1.;
  // One loop and one call of the density (Direct3D copies a function into every place it is called: with three calls
  // the shader took 50 s to compile, 2026-12-13). Mode 0 steps along the view; at cloud, mode 1 steps toward the sun
  // from there, each step longer than the last, then lights the view's step; when the view is done, mode 2 steps toward
  // the sun from the ground (the clouds' shadows on it, at true scale).
  int mode = 0, view = 0, j = 0;
  float depth = 0., step_ = .15, dView = 0., zView = 0., footprint = stride;
  vec3 p = vec3(0.), at = vec3(0.);
  bool wantShade = uTrue > .5 && ground < 1e8 && uShadowGround > 0.;
  vec3 gp = vec3(ahead * ground, rise * ground - baseAt(ground));
  float gEnter = 0., gStride = 0., shadeDepth = 0.;
  for (int k = 0; k < ${256 * 9 + 16} * uOne; k++) {
    vec3 sp;
    float fp;
    bool cheap = true;
    if (mode == 0) {
      if (view >= uSteps.x || s > sEnd || through < .02) {
        float ceiling = uSea.y + .2 + uFloorInfo.z * uTrue;
        if (!wantShade || through < .02 || toSun.z < .02 || gp.z > ceiling) break;
        gEnter = max(0., -gp.z) / toSun.z;
        gStride = (min((ceiling - gp.z) / toSun.z, gEnter + 40.) - gEnter) / 8.;
        mode = 2;
        j = 0;
      } else {
        zView = rise * s;
        p = vec3(ahead * s, zView - baseAt(s));
        footprint = max(s * uPixel / max(-r.z, .03), stride);
        sp = p;
        fp = footprint;
        cheap = false;
      }
    }
    if (mode == 1) {
      at += toSun * step_;
      sp = at;
      fp = max(footprint, step_);
    } else if (mode == 2) {
      if (j >= 8) break;
      sp = gp + toSun * (gEnter + (float(j) + .5) * gStride);
      fp = max(gStride, .3);
    }
    float d = seaDensity(sp, fp, cheap);
    if (mode == 0) {
      if (d > 0. && uSteps.y > 0) {
        dView = d; depth = 0.; step_ = .15; at = p; j = 0; mode = 1;
      } else { s += stride; view++; }
    } else if (mode == 1) {
      depth += d * step_;
      step_ *= 1.9;
      j++;
      if (j >= uSteps.y) {
        float lit = exp(-depth) + .35 * exp(-depth * .3) + .12 * exp(-depth * .08);
        float powder = 1. - exp(-dView * 2.);
        float up = clamp(p.z / uSea.y, 0., 1.);
        // Sunlight where this point is (the terminator crossing the sea), less in the summit's shadow.
        vec3 sun = lowLight(deckSun(p.xy)) * 3. * sunUp * (1. - .85 * theoriaShadow(p.xy, zView));
        vec3 c = sun * phase * lit * mix(1., powder, .5) * 4. + mix(deepAmbient, skyAmbient, sqrt(up));
        c += vec3(.85, .34, .17) * uBlush * up * lit * .5;
        float absorb = exp(-dView * stride);
        light += through * c * (1. - absorb);
        through *= absorb;
        s += stride;
        view++;
        mode = 0;
      }
    } else {
      shadeDepth += d * gStride;
      j++;
    }
  }
  // A milky haze under the clouds (as the old deck's), over the gaps and the ground below them, thin and thick in
  // broad, slow patches, lit by the sun where it is, less in the summit's shadow.
  float hazeAt = cross_(rise, -uSea.x - uHaze.x);
  // (At true scale only a sheet the ray meets before the ground; in the diorama the ground under it too.)
  hazeAt = uTrue > .5 ? (hazeAt < 0. || hazeAt >= ground ? 1e9 : hazeAt) : min(hazeAt < 0. ? 1e9 : hazeAt, ground);
  if (through > .02 && hazeAt < 1e8) {
    vec2 hp = ahead * hazeAt - uDrift;
    vec2 q = hp / ${f(PERIOD_KM / 8)};
    float swell = pnoise(q + 3.3, 8.) * .65 + pnoise(q * 2. - 1.7, 16.) * .35;
    float milk = mix(uHaze.y, uHaze.z, smoothstep(.25, .75, swell));
    // Dry air in the lee: thinner haze over the far side's highlands.
    milk *= 1. - .7 * rainShadow(ahead * hazeAt, divideSide(ahead * hazeAt)).x;
    vec3 lightThere = lowLight(deckSun(ahead * hazeAt) - .01) * (1. - .8 * theoriaShadow(ahead * hazeAt, rise * hazeAt));
    vec3 c = mix(deepAmbient * 1.15, lightThere * .7 + deepAmbient * .4, .55);
    light += through * milk * c;
    through *= 1. - milk;
  }
  // The clouds' shadows on the ground seen through them (at true scale): the ground's sunlight, not its sky light.
  float shade = mode == 2 ? (1. - exp(-shadeDepth)) * sunUp * uShadowGround : 0.;
  float coverage = 1. - through;
  if (coverage < .003 && shade < .003) return;
  if (coverage < .003) { fragColor = vec4(0., 0., 0., through * shade); return; }
  vec3 colour = light / coverage;
  // The glory and the pillar's shadow, on the cloud.
  vec4 g = glory(r);
  colour = colour * (1. - g.a) + g.rgb;
  // Into the haze with distance.
  float haze = 1. - exp(-sTop * .004);
  colour = mix(colour, uSkyColor + uLowColor * .4, haze * .85);
  fragColor = vec4(colour * coverage, coverage + through * shade);
}`

const UNIFORMS = ["uResolution", "uDrift", "uPixel", "uPanini", "uDay", "uBlush", "uVistaRowScale", "uForward", "uRight", "uUp",
  "uSeaHorizon", "uSun", "uSkyColor", "uLowColor", "uSea", "uShape", "uHaze", "uDivide", "uShadow", "uVistaSize", "uSteps", "uOne", "uVistaDepth", "uStormBase", "uStormDetail", "uBowl", "uTrue", "uTable", "uTravel", "uFine", "uLife", "uDebug", "uShadowGround", "uFloorInfo", "uFloor", "uEyeSea"]

export const cloudSeaShaderSources = () => ({ vertex: vertexSource, fragment: fragmentSource() })

export function createCloudSea(gl, { vistaDepth }) {
  const built = []
  try {
    // Compiled in the background (several seconds on Direct3D, cold): it draws nothing till ready, and settled() waits.
    let pending = startProgram(gl, vertexSource, fragmentSource(), "cloud sea"), prog = null, U = null
    built.push(() => gl.deleteProgram(prog ?? pending.prog))
    const vao = fullscreenTriangle(gl)
    built.push(() => gl.deleteVertexArray(vao))
    const composite = program(gl, vertexSource, compositeSource, "cloud sea composite")
    built.push(() => gl.deleteProgram(composite))
    const compositeU = { layer: gl.getUniformLocation(composite, "uLayer"), screen: gl.getUniformLocation(composite, "uScreen"), texel: gl.getUniformLocation(composite, "uTexel") }
    // The low-resolution layer (made and resized as the screen needs).
    let layer = null
    const layerFor = (width, height) => {
      if (layer && layer.width === width && layer.height === height) return layer
      if (!layer) {
        layer = { texture: gl.createTexture(), framebuffer: gl.createFramebuffer() }
        built.push(() => { gl.deleteTexture(layer.texture); gl.deleteFramebuffer(layer.framebuffer) })
      }
      gl.activeTexture(gl.TEXTURE0 + LAYER_UNIT)
      gl.bindTexture(gl.TEXTURE_2D, layer.texture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
      const before = gl.getParameter(gl.FRAMEBUFFER_BINDING)
      gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, layer.texture, 0)
      gl.bindFramebuffer(gl.FRAMEBUFFER, before)
      layer.width = width
      layer.height = height
      return layer
    }
    const finish = () => {
      if (prog) return true
      if (!pending || !programReady(gl, pending)) return false
      try {
        prog = finishProgram(gl, pending)
        U = Object.fromEntries(UNIFORMS.map(name => [name, gl.getUniformLocation(prog, name)]))
      } catch (error) {
        console.error(error)
      }
      pending = null
      return Boolean(prog)
    }
    const settings = { ...CLOUD_SEA, wind: [...CLOUD_SEA.wind], travel: [...CLOUD_SEA.travel], shadow: { ...CLOUD_SEA.shadow }, trueScale: { ...CLOUD_SEA.trueScale, shadow: { ...CLOUD_SEA.trueScale.shadow } } }
    let noise = null, floorTexture = null, floorFor = null
    return {
      settings,
      // False while compiling; true once it can draw (or it failed: then nothing to wait for).
      get ready() { return finish() || !pending },
      // frame: the surface frame; u: { site, width, height, seconds (wall clock), sea (theoriaSeaAt, used while
      // settings.weather; theoriaSeaTable), time (the simulation's, days), eye (the vista's, over the baked massif: true scale) }. Returns whether it drew (the
      // scene's old deck stands in when it did not).
      draw(frame, u) {
        if (u.site !== "rim" || !settings.on || !finish()) return false
        const vista = vistaDepth()
        if (!vista?.texture) return false
        if (!noise) { noise = createStormNoise(gl); built.push(() => noise.destroy()) }
        // Into the low-resolution layer (cleared), or straight onto the screen at scale 1.
        const scaled = settings.scale > 0 && (settings.scale < 1 || settings.blur > 0)
        const lw = scaled ? Math.max(1, Math.round(u.width * settings.scale)) : u.width
        const lh = scaled ? Math.max(1, Math.round(u.height * lw / u.width)) : u.height
        const screenBuffer = gl.getParameter(gl.FRAMEBUFFER_BINDING), viewport = gl.getParameter(gl.VIEWPORT)
        if (scaled) {
          const target = layerFor(lw, lh)
          gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer)
          gl.viewport(0, 0, lw, lh)
          gl.clearColor(0, 0, 0, 0)
          gl.clear(gl.COLOR_BUFFER_BIT)
        }
        gl.useProgram(prog)
        gl.bindVertexArray(vao)
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
        gl.uniform2f(U.uResolution, lw, lh)
        // Drift, wrapped at the noise's period (computed here in double precision).
        const wrap = x => ((x % PERIOD_KM) + PERIOD_KM) % PERIOD_KM
        const day = ((u.time ?? 0) % 1 + 1) % 1
        gl.uniform2f(U.uDrift, wrap(u.seconds * settings.wind[0] + day * settings.travel[0]), wrap(u.seconds * settings.wind[1] + day * settings.travel[1]))
        gl.uniform1f(U.uLife, ((u.time ?? 0) * 12 % 1 + 1) % 1)
        const perHour = Math.hypot(...settings.travel) / 24
        gl.uniform3f(U.uTravel, settings.travel[0] / 24 / perHour, settings.travel[1] / 24 / perHour, perHour)
        gl.uniform1f(U.uPixel, frame.pixel * u.width / lw)
        gl.uniform1f(U.uSeaHorizon, frame.seaHorizon)
        gl.uniform1f(U.uPanini, frame.panini ?? 0)
        gl.uniform1f(U.uDay, frame.day)
        gl.uniform1f(U.uBlush, frame.blush)
        for (const [name, value] of [["uForward", frame.forward], ["uRight", frame.right], ["uUp", frame.up], ["uSun", frame.sun],
          ["uSkyColor", frame.skyColor], ["uLowColor", frame.lowColor]]) gl.uniform3fv(U[name], value)
        const real = u.eye ? settings.trueScale : null
        const below = real ? u.eye.height - real.base : settings.below
        const table = settings.weather && u.sea ? u.sea : Array(2 * SEA_TABLE_HOURS + 1).fill(settings)
        const thick = t => real ? real.thin + (real.thick - real.thin) * Math.min(1, Math.max(0, (t - 3.5) / 10.5)) : t
        const packed = new Float32Array(table.flatMap(sea => [seaThreshold(sea.cover), thick(sea.thickness), sea.flat, sea.heaps]))
        let tallest = 0
        for (let i = 1; i < packed.length; i += 4) tallest = Math.max(tallest, packed[i])
        gl.uniform4fv(U.uTable, packed)
        gl.uniform1f(U.uFine, real ? real.fine : 1)
        gl.uniform4f(U.uDebug, ...(settings.debug ?? [1, 1, 1, 1]))
        gl.uniform4f(U.uSea, below, tallest, 0, settings.density)
        gl.uniform4f(U.uShape, settings.erode, settings.billow, 0, 0)
        gl.uniform3f(U.uHaze, ...(real ? real.haze : settings.haze))
        gl.uniform1f(U.uBowl, real ? -1 / (2 * 6371) : -(RIM.curvature ?? 1) / (2 * 6371))
        gl.uniform1f(U.uTrue, real ? 1 : 0)
        const leg = degrees => [Math.sin(degrees * Math.PI / 180), Math.cos(degrees * Math.PI / 180)]
        const divide = real ? real.shadow : settings.shadow
        gl.uniform4f(U.uDivide, ...leg(divide.ne), ...leg(divide.sw))
        gl.uniform3f(U.uShadow, divide.width, divide.strength, divide.bank)
        gl.uniform1f(U.uShadowGround, real ? real.groundShadow : 0)
        // The clouds' floor (sim/cloud-floor.js), uploaded once.
        if (u.floor && floorFor !== u.floor) {
          if (!floorTexture) { floorTexture = gl.createTexture(); built.push(() => gl.deleteTexture(floorTexture)) }
          gl.activeTexture(gl.TEXTURE0 + FLOOR_UNIT)
          gl.bindTexture(gl.TEXTURE_2D, floorTexture)
          gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, u.floor.size, u.floor.size, 0, gl.RGBA, gl.FLOAT, u.floor.data)
          for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
            [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
          floorFor = u.floor
        }
        const floorOn = real && floorTexture
        const centre = table[SEA_TABLE_HOURS]
        const lowSun = 1 - Math.min(1, Math.max(0, (frame.sun[2] - .1) / .4))
        const mist = floorOn ? real.mist[0] + (real.mist[1] - real.mist[0]) * lowSun * (.35 + .65 * centre.cover) : 0
        gl.uniform1f(U.uEyeSea, floorOn ? u.eye.height : 0)
        gl.uniform4f(U.uFloorInfo, u.floor?.reach ?? 1, real ? real.base : 0, floorOn ? real.lift : 0, mist)
        gl.activeTexture(gl.TEXTURE0 + FLOOR_UNIT)
        gl.bindTexture(gl.TEXTURE_2D, floorTexture)
        gl.uniform1i(U.uFloor, FLOOR_UNIT)
        gl.uniform2i(U.uVistaSize, vista.size[0], vista.size[1])
        gl.uniform1f(U.uVistaRowScale, vista.rowScale)
        gl.uniform2i(U.uSteps, settings.steps, settings.lightSteps)
        gl.uniform1i(U.uOne, 1)
        gl.activeTexture(gl.TEXTURE0 + VISTA_UNIT)
        gl.bindTexture(gl.TEXTURE_2D, vista.texture)
        gl.uniform1i(U.uVistaDepth, VISTA_UNIT)
        gl.activeTexture(gl.TEXTURE0 + BASE_UNIT)
        gl.bindTexture(gl.TEXTURE_3D, noise.base)
        gl.uniform1i(U.uStormBase, BASE_UNIT)
        gl.activeTexture(gl.TEXTURE0 + DETAIL_UNIT)
        gl.bindTexture(gl.TEXTURE_3D, noise.detail)
        gl.uniform1i(U.uStormDetail, DETAIL_UNIT)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        if (scaled) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, screenBuffer)
          gl.viewport(viewport[0], viewport[1], viewport[2], viewport[3])
          gl.useProgram(composite)
          gl.activeTexture(gl.TEXTURE0 + LAYER_UNIT)
          gl.bindTexture(gl.TEXTURE_2D, layer.texture)
          gl.uniform1i(compositeU.layer, LAYER_UNIT)
          gl.uniform2f(compositeU.screen, u.width, u.height)
          gl.uniform2f(compositeU.texel, settings.blur / lw, settings.blur / lh)
          gl.drawArrays(gl.TRIANGLES, 0, 3)
        }
        gl.activeTexture(gl.TEXTURE0)
        gl.bindVertexArray(null)
        return true
      },
      destroy() {
        for (const release of built.reverse()) release()
      },
    }
  } catch (error) {
    for (const release of built.reverse()) {
      try { release() } catch (releaseError) { console.error(releaseError) }
    }
    throw error
  }
}
