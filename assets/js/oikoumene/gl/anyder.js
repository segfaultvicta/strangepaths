// The Anyder's water (2026-12-12, docs/design-plans/2026-12-12-synydron-land.md): a ribbon laid along its course
// (sim/anyder.js) over the land (gl/land.js, whose depth hides what is behind the hills), so its banks are crisp at any
// zoom and its water can run. White water where it falls, sandbars inside its bends, still lakes where it has left a
// bend behind. By night it draws off the light the filigree's sparks have fed the city's heart and carries it down to the
// sea, where it spreads out over the reef (the user: "the light should come from, and drain, the light in the central
// pool once the pulses reach it"): it has no light of its own, and is dark until the heart's has had time to arrive. RIVER_GLSL is shared with the city floor (gl/city-floor.js), so
// the river through the city is the same water.
import { program } from "./context.js"
import { PROJECTION_GLSL } from "./projection.js"
import { LAND_PLACE_GLSL, LAND_NOISE_GLSL, LAND_LIGHT_GLSL, setGroundView } from "./land.js"
import { GNOSIS_GLSL } from "./gnosis.js"
import { RIVER_CARRIES_GLSL, LIGHT_SPEED, LIGHT_POINTS, LIGHT_UNIT, createRiverLight, riverGlow } from "./river-light.js"
import { anyderCourse, FALLS } from "../sim/anyder.js"
import { surfaceTerrainStyles } from "../sim/sites.js"
import { islandShore, ISLE_SAND, ISLAND_SEA_KM } from "../sim/terrain.js"

const BANK_KM = .07          // the ribbon's margin either side of the water (reeds and sand)
const PLUME_KM = 5.4         // how far out over the reef the light spreads
// How fast the water's pattern and the light run (km a second): far quicker than a real river, which would look still
// from eight km up.
const WATER_SPEED = .016
const f = v => v.toFixed(4)
// The falls on the mountain reach (sim/anyder.js FALLS): where each drop is centred (km along), how long the water takes to
// go down it (km, either side), and how much wider the ribbon is there, for the pool and the rock about it.
const FALL_AT = (() => { const { enter, step } = anyderCourse(); return FALLS.map(([where]) => where * enter * step) })()
const FALL_RAMP = (() => { const { enter, step } = anyderCourse(); return .004 * enter * step })()
const FALL_ROOM = .08
const fallRoom = s => FALL_ROOM * Math.max(0, ...FALL_AT.map(at => Math.exp(-(((s - at) / .16) ** 2))))
// Where the river's light passes from the ribbon to the sea (km past the waterline).
const HANDOVER = "-.34, -.02"

// Needs uSun, uSkyColor, uLowColor, uDay, LAND_NOISE_GLSL, LAND_LIGHT_GLSL and GNOSIS_GLSL before it.
// riverWater: the water's colour, lit. s: km along the course, a: km across it from the middle, halfKm: the half-width,
// fall: the water's slope, dir: the way it runs (east, north), v: the view ray, px: a pixel's size there (km).
// riverGnosis: the light carried in it.
export const RIVER_GLSL = `
uniform float uRiverSeconds, uRiverGlow;
${RIVER_CARRIES_GLSL}
vec3 riverWater(float s, float a, float halfKm, float fall, vec2 dir, vec3 v, float depth, float px, float lit) {
  float q = clamp(a / halfKm, -1., 1.), run = s - uRiverSeconds * ${f(WATER_SPEED)} * step(0., fall);
  float fineness = 1. - smoothstep(.01, .035, px), finest = 1. - smoothstep(.004, .012, px);
  // Long lanes of current, and the chop on them, carried down.
  float lanes = mix(.5, landNoise(vec2(run * 9., a * 48.)), fineness), chop = mix(.5, landNoise(vec2(run * 34. + 9., a * 110.)), finest);
  float swirl = mix(.5, landNoise(vec2(run * 20. - 4., a * 34. + 7.)), fineness);
  vec3 body = mix(vec3(.30, .50, .42), vec3(.075, .30, .33), smoothstep(0., .9, 1. - q * q));
  body *= .72 + .56 * lanes;
  vec3 colour = landLight(body, lit * .8, 1., depth);
  vec3 n = normalize(vec3(dir * (chop - swirl) * .16 + vec2(-dir.y, dir.x) * (lanes - .5) * .14, 1.));
  vec3 R = reflect(v, n);
  float mirror = .05 + .95 * pow(1. - max(0., -dot(v, n)), 5.);
  vec3 sky = mix(uSkyColor + uLowColor * .45, uSkyColor * .85, smoothstep(0., .55, R.z));
  colour = mix(colour, sky, min(1., mirror * 1.6));
  // Riffles: pale flecks where the chop breaks, so it reads as moving water even in flat light.
  colour = mix(colour, landLight(vec3(.72, .84, .82), lit, 1., depth), .38 * smoothstep(.6, .82, .5 * chop + .5 * swirl) * fineness);
  // The sun on it: a broad sheen where the river runs toward the light, and glints off the chop.
  float facing = max(0., dot(R, uSun)), sunUp = smoothstep(-.01, .06, uSun.z);
  vec3 warm = mix(vec3(1., .66, .42), vec3(1., .96, .88), smoothstep(.04, .35, uSun.z));
  colour += warm * sunUp * lit * (pow(facing, 24.) * .30 + pow(facing, 220.) * 1.4 + pow(facing, 60.) * smoothstep(.62, .85, chop) * .8);
  // White water where it falls.
  float rough = smoothstep(.1, 1.1, fall);
  float foam = smoothstep(.95 - .8 * rough, 1.1 - .5 * rough, .55 * lanes + .45 * chop + .12 * q * q) + smoothstep(.9, 1.8, fall) * (.55 + .45 * chop);
  return mix(colour, landLight(vec3(.90, .94, .95), lit, 1., depth), clamp(foam, 0., 1.) * .88);
}
// How bright the strands are s km along and q (−1 to 1) across.
float riverStrands(float s, float q, float carried, float px) {
  float run = s - uRiverSeconds * ${f(LIGHT_SPEED)};
  // Strands of light wound together in the current, as bright as what the heart sent down.
  float weave = landNoise(vec2(run * 2.1, 3.)) * 1.6 + q * 1.5;
  float strand = pow(1. - abs(2. * landNoise(vec2(run * 3.6, weave + 11.)) - 1.), 3.);
  float second = pow(1. - abs(2. * landNoise(vec2(run * 5.3 + 40., weave * 1.4 - 8.)) - 1.), 4.);
  float detail = 1. - smoothstep(.03, .09, px);
  // (Eased off at the top, so a great surge stays violet instead of burning out to white; the strands keep their contrast.)
  return .78 * (1. - exp(-1.5 * carried)) * (.4 + mix(.45, .95 * strand + .55 * second, detail));
}
vec3 riverGnosis(float s, float a, float halfKm, float px) {
  float carried = riverCarries(s);
  if (uRiverGlow * carried <= .001) return vec3(0.);
  float q = clamp(a / halfKm, -1., 1.);
  return gnosisColour(riverStrands(s, q, carried, px)) * (1. - .75 * q * q) * uRiverGlow;
}`

// One strip of vertices: across the water and its banks. Thirteen numbers each: east, north, height, km along | km
// across, half-width, the water's slope (−1 for a lake), how sharply it bends (1/km, positive to the left) | direction,
// km past the waterline, how much of the night's light reaches here | how far outside any other reach's water (km, under
// 0 inside it): where two meet, neither draws its banks across the other.
const FIELDS = 13
export function riverRibbon(course = anyderCourse(), island = surfaceTerrainStyles.near.island) {
  const vertices = [], indices = []
  const { enter, leave } = course
  const heart = Math.round((enter + leave) / 2)
  // (Only where reaches can meet is this worth measuring: by the river's arms.)
  const meeting = course.reaches.filter(r => r.kind !== "lake")
  const clearOf = (reach, x, y) => {
    let best = 1
    if (reach.kind !== "lake") for (const other of meeting) if (other !== reach) {
      for (let k = other.kind === "river" ? course.apex - 60 : 0; k < other.points.length; k++) best = Math.min(best, Math.hypot(other.points[k][0] - x, other.points[k][1] - y) - other.half[k])
    }
    return best
  }
  for (const reach of course.reaches) {
    const { points, s, level, half, kind } = reach
    const first = vertices.length / FIELDS, last = points.length - 1
    const at = k => points[Math.max(0, Math.min(last, k))]
    const heading = (k, w) => Math.atan2(at(k + w)[1] - at(k - w)[1], at(k + w)[0] - at(k - w)[0])
    points.forEach(([x, y], k) => {
      const h = heading(k, 2), dx = Math.cos(h), dy = Math.sin(h)
      let turn = heading(k + 5, 3) - heading(k - 5, 3)
      turn = Math.atan2(Math.sin(turn), Math.cos(turn)) / (10 * course.step)
      const a = Math.max(0, k - 2), b = Math.min(last, k + 2)
      const fall = kind === "lake" ? -1 : Math.max(0, (level[a] - level[b]) / ((b - a) * course.step))
      const past = Math.hypot(x, y) - islandShore(island, Math.atan2(x, y))
      const along = s[k] / course.step
      const light = kind === "lake" || along < heart ? 0 : Math.exp(-Math.max(0, along - leave) * course.step / 26)
      for (const side of [1, -1]) {
        const across = side * (half[k] + BANK_KM + (kind === "river" && k < enter ? fallRoom(s[k]) : 0))
        const vx = x - dy * across, vy = y + dx * across, near = kind === "arm" || (kind === "river" && k > course.apex - 60)
        vertices.push(vx, vy, level[k], s[k], across, half[k], fall, turn, dx, dy, past, light, near ? clearOf(reach, vx, vy) : 1)
      }
      if (k < last) { const o = first + 2 * k; indices.push(o, o + 1, o + 2, o + 2, o + 1, o + 3) }
    })
  }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) }
}
// Where the arms reach the sea (km east, north), the main one first.
export const riverMouths = (course = anyderCourse(), island = surfaceTerrainStyles.near.island) =>
  course.reaches.filter(r => r.kind !== "lake").map(({ points }) =>
    points.find(([x, y]) => Math.hypot(x, y) >= islandShore(island, Math.atan2(x, y))) ?? points.at(-1))

const viewUniforms = `uniform vec3 uForward, uRight, uUp;
uniform float uPlane, uAspect, uEyeZ;
${PROJECTION_GLSL}
${LAND_PLACE_GLSL}`
const lightUniforms = `uniform vec3 uSun, uSkyColor, uLowColor;
uniform float uDay, uFarSkylight;
${LAND_NOISE_GLSL}
${LAND_LIGHT_GLSL}
${GNOSIS_GLSL}
${RIVER_GLSL}`

const vertexSource = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aPlace;
layout(location = 1) in vec4 aAcross;
layout(location = 2) in vec4 aRun;
layout(location = 3) in float aClear;
out vec3 vPos;
out vec2 vGround;
out float vAlong;
out vec4 vAcross, vRun;
out float vClear;
${viewUniforms}
void main() {
  vPos = groundPlace(aPlace.xyz);
  vGround = aPlace.xy; vAlong = aPlace.w; vAcross = aAcross; vRun = aRun; vClear = aClear;
  gl_Position = groundClip(vPos, .05);
}`
const FALLS_GLSL = `
const float FALL_AT[${FALL_AT.length}] = float[${FALL_AT.length}](${FALL_AT.map(f).join(", ")});
// A fall, u km below it and a km across: the river slides glassy and quick to a ragged lip that curves back in the
// middle, goes over in a curtain of white streaks, and lands in a round, deep pool that churns white where it lands and
// trails foam downstream. Dark wet rock beside the drop, and bright moss round the pool where the spray keeps it wet.
// Spray drifts from where it lands, catching the sun; where the sun is behind the observer at the right angle (42° from the
// point opposite it), a slice of rainbow shows in it. Gives how thick the spray is, and its light.
void falls(float u, float a, float halfKm, float px, float depth, float lit, vec3 v, float near, inout vec3 water, inout vec3 shore, inout float wet, inout float margin, out float mist, out vec3 mistLight) {
  float q = a / halfKm, fine = 1. - smoothstep(.006, .02, px), t = uRiverSeconds;
  float lip = -${f(FALL_RAMP)} - .45 * halfKm * (1. - min(1., q * q)) + .014 * (landNoise(vec2(a * 75., 5.)) - .5);
  // (The curtain lands as far below as the lip is above: the same curve.)
  float foot = lip + ${f(FALL_RAMP * 1.9)};
  float poolR = halfKm * 1.5 + .03, poolAt = ${f(FALL_RAMP * .9)} + poolR * .85;
  vec2 o = vec2(u - poolAt, a);
  float round_ = length(o) / poolR + .16 * (landNoise(vGround / .028 + 70.) - .5);
  float edgeSoft = max(px / poolR, .02);
  float pool = (1. - smoothstep(1. - edgeSoft, 1. + edgeSoft, round_)) * step(foot - .01, u);
  // Before the lip: smooth and dark, in long streaks drawn together as it quickens.
  float before = smoothstep(lip - .16, lip - .03, u) * (1. - step(lip, u));
  float streak = mix(.5, landNoise(vec2(q * 6., (u - t * .05) * 4.)), fine);
  vec3 glassy = landLight(mix(vec3(.035, .15, .16), vec3(.10, .29, .29), streak), lit, 1., depth);
  vec3 R = reflect(v, vec3(0., 0., 1.));
  glassy = mix(glassy, mix(uSkyColor + uLowColor * .45, uSkyColor * .85, smoothstep(0., .55, R.z)), .22);
  water = mix(water, glassy, before * .85);
  // The curtain: fine white strands falling, the dark cliff showing between them here and there.
  float over = step(lip, u) * (1. - smoothstep(foot - .006, foot + .006, u));
  float thread = 1. - smoothstep(.002, .006, px), strand = 1. - smoothstep(.006, .016, px);
  float strands = mix(.5, landNoise(vec2(a * 160., (u - t * .3) * 14.)), strand) * .55 + mix(.5, landNoise(vec2(a * 520. + 9., (u - t * .5) * 30.)), thread) * .45;
  float gaps = smoothstep(.36 + .12 * q * q, .22, strands) * smoothstep(.35, .65, landNoise(vec2(a * 45., 3.)) + .3 * q * q);
  vec3 curtain = mix(vec3(.80, .86, .88), vec3(.97, .99, 1.), smoothstep(.45, .7, strands));
  curtain = mix(curtain, vec3(.08, .09, .10), gaps * .85);
  water = mix(water, landLight(curtain, max(lit, .05), 1., depth), over);
  // The pool: deep, white where the curtain lands, foam drifting out of it.
  float below = max(0., u - foot), crag = landNoise(vGround / .018 + 50.);
  vec2 drift = o - vec2(t * .012, 0.);
  float boil = mix(.55, landNoise(drift / .011) * .6 + landNoise(drift / .005 + 4.) * .4, strand);
  float churn = smoothstep(.15, .65, boil + 1.1 * exp(-below / (poolR * .2)) - .45 - .5 * smoothstep(.3, 1., below / poolR));
  // (A lace of foam carried round the pool's edge.)
  churn = max(churn, smoothstep(.55, .8, boil) * smoothstep(.55, .95, round_) * .7);
  float trail = smoothstep(poolAt, poolAt + poolR, u) * (1. - smoothstep(poolAt, poolAt + .4, u)) * smoothstep(.55, .8, mix(.5, landNoise(vec2(q * 5., (u - t * .03) * 9.)), fine));
  vec3 deep = mix(vec3(.03, .13, .17), vec3(.07, .27, .30), smoothstep(1., .35, round_) * (.7 + .3 * boil));
  vec3 sky = mix(uSkyColor + uLowColor * .45, uSkyColor * .85, smoothstep(0., .55, R.z));
  // (Shallow over stones at its edge.)
  deep = mix(deep, mix(vec3(.20, .36, .32), vec3(.36, .40, .34), crag), smoothstep(.78, 1., round_ + .12 * (boil - .5)) * .75);
  water = mix(water, mix(landLight(deep, lit, 1., depth), sky, .16 + .1 * boil), pool * (1. - over));
  water = mix(water, landLight(vec3(.90, .94, .95), max(lit, .04), 1., depth), clamp(churn * pool + trail * .6 * wet, 0., 1.) * .9 * (1. - over));
  wet = max(wet, pool * near);
  // Dark wet rock beside the drop; moss round the pool.
  // (The cliff a ragged band along the drop, dying out away from the water.)
  float out_ = abs(a) - halfKm;
  float side = smoothstep(lip - .03 - .03 * crag, lip, u) * (1. - smoothstep(foot - .01, foot + .025 * crag, u)) * (1. - smoothstep(.015, .045 + .03 * crag, out_));
  float moss = (1. - smoothstep(1., 1.7, round_)) * step(foot - .02, u);
  vec3 rock = mix(vec3(.07, .07, .08), vec3(.17, .16, .16), mix(.5, landNoise(vGround / .012), fine));
  shore = mix(shore, landLight(rock, lit, .9, depth) + vec3(.9) * lit * .06 * fine, side * near);
  shore = mix(shore, landLight(mix(vec3(.13, .33, .10), vec3(.24, .45, .14), landNoise(vGround / .02 + 30.)), lit, 1., depth), moss * (1. - side) * near);
  margin = max(margin, max(side, moss) * near);
  // The spray: thickest where the curtain lands, billowing as it drifts downstream and spreads.
  float on = u - foot + .015, wide = poolR * (.75 + 1.6 * max(on, 0.));
  float billow = mix(.5, landNoise(vec2(u - t * .022, a * 1.4) / .028) * .6 + landNoise(vec2(u - t * .04, a) / .011 + 7.) * .4, strand);
  float edge = halfKm + ${f(BANK_KM)} + ${f(FALL_ROOM)} * exp(-(u / .16) * (u / .16));
  mist = smoothstep(-.03, .01, on) * exp(-max(on, 0.) / .1) * exp(-1.6 * (a / wide) * (a / wide)) * (.35 + .9 * billow) * .5
    * (1. - smoothstep(edge - .07, edge - .01, abs(a))) * near;
  // (Brighter looking toward the sun, through it.)
  float toward = max(0., dot(v, uSun)), sunUp = smoothstep(-.02, .08, uSun.z);
  mistLight = landLight(vec3(.93, .95, .97), max(lit, .03), 1., depth) * (1. + 1.5 * pow(toward, 6.) * sunUp);
  // The bow: violet inside (40.6°) to red outside (42.4°), and a fainter second one, its colours the other way, outside it.
  float from = degrees(acos(clamp(dot(v, -uSun), -1., 1.)));
  float h1 = (from - 40.6) / 1.8, h2 = (52.4 - from) / 3.;
  vec3 bow = vec3(0.);
  for (int k = 0; k < 2; k++) {
    float h = k == 0 ? h1 : h2, hue = .78 * (1. - clamp(h, 0., 1.));
    vec3 c = clamp(vec3(abs(hue * 6. - 3.) - 1., 2. - abs(hue * 6. - 2.), 2. - abs(hue * 6. - 4.)), 0., 1.);
    bow += c * smoothstep(-.25, .1, h) * (1. - smoothstep(.9, 1.25, h)) * (k == 0 ? .9 : .3);
  }
  mistLight = mix(mistLight, mistLight * .75, min(1., length(bow))) + bow * sunUp * uDay * smoothstep(.0, .2, lit) * 2.2;
}`

const fragmentSource = `#version 300 es
precision highp float;
precision highp int;
in vec3 vPos;
in vec2 vGround;
in float vAlong;
in vec4 vAcross, vRun;
in float vClear;
uniform float uArm;              // 1 for the arms, drawn after the river itself
out vec4 fragColor;
${lightUniforms}
${FALLS_GLSL}
void main() {
  float depth = length(vPos), a = vAcross.x, halfKm = vAcross.y;
  vec3 v = vPos / depth;
  float px = fwidth(a);
  vec2 stretch = vec2(fwidth(vAlong), px);
  vec2 dir = normalize(vRun.xy);
  // The banks waver a little.
  float bank = halfKm * (1. + .16 * (landNoise(vGround / .11) - .5));
  float soft = max(px * .75, .002), wet = 1. - smoothstep(bank - soft, bank + soft, abs(a));
  // How far from the nearest fall (km along; below it if positive), on the mountain reach only.
  float u = 9.;
  for (int i = 0; i < ${FALL_AT.length}; i++) { float d = vAlong - FALL_AT[i]; if (abs(d) < abs(u)) u = d; }
  float nearFall = vAcross.z >= 0. && vAlong < ${f(FALL_AT.at(-1) + 1)} ? 1. - smoothstep(.3, .45, abs(u)) : 0.;
  float lit = max(0., uSun.z) * smoothstep(-.02, .05, uSun.z);
  // Bars of sand inside the bends.
  float inside = a / halfKm * sign(vAcross.w), bend = smoothstep(.7, 2.6, abs(vAcross.w)) * step(0., vAcross.z) * (1. - smoothstep(.04, .12, vAcross.z));
  float bar = smoothstep(0., .12, inside + .75 * bend - 1.02 + .25 * (landNoise(vGround / .06 + 3.) - .5)) * step(.01, bend) * smoothstep(.03, .16, vClear);
  vec3 sand = vec3(${ISLE_SAND.map(v => f(v / 255 * .92)).join(", ")}) * (.92 + .14 * landNoise(vGround / .025));
  vec3 reeds = mix(vec3(.15, .27, .11), vec3(.30, .38, .16), landNoise(vGround / .04 + 8.));
  float margin = 1. - smoothstep(0., ${f(BANK_KM)} * (.55 + .4 * landNoise(vGround / .09 + 5.)), abs(a) - bank);
  // No banks where another arm's water lies; and an arm's own water gives way to the river's a little inside it.
  margin *= smoothstep(-.004, .02, vClear);
  wet *= mix(1., smoothstep(-.075, -.02, vClear), uArm);
  // Nearing the sea: sand on either side, the water paler and greener as it shoals, clouded with what it carries.
  float past = vRun.z, coast = smoothstep(-.34, -.06, past), drifts = landNoise(vGround / .13 + 30.), q = a / max(halfKm, .004);
  vec3 shore = landLight(mix(reeds, sand, max(max(bar, .25 * step(.3, bend)), coast)), lit, 1., depth);
  vec3 water = riverWater(vAlong, a, max(halfKm, .004), vAcross.z * (1. - nearFall), dir, v, depth, max(stretch.x * .35, stretch.y), lit);
  vec3 shoal = mix(vec3(.16, .66, .72), vec3(.56, .78, .66), smoothstep(.35, .8, drifts + .25 * q * q) * .6);
  water = mix(water, landLight(shoal, lit * .9, 1., depth), smoothstep(-.85, -.03, past) * .9);
  water = mix(water, landLight(sand, lit, 1., depth), bar * .95);
  float mist = 0.;
  vec3 mistLight = vec3(0.);
  if (nearFall > 0.) falls(u, a, halfKm, px, depth, lit, v, nearFall, water, shore, wet, margin, mist, mistLight);
  vec3 colour = landHaze(mix(shore, water, wet), depth);
  float haze = (1. - exp(-depth * .009)) * (.24 + .32 * uDay);
  // Out past the waterline the river loses itself in the sea.
  // (Soonest at its sides, in tongues: no edge of the river is left standing in the water.)
  float reach = past + .24 * q * q + .34 * (drifts - .5) + .16 * (landNoise(vGround / .045) - .5);
  float gone = (1. - smoothstep(-.06, .20, reach) * smoothstep(-.03, .02, past)) * (1. - .45 * smoothstep(-.02, .05, past)), cover = max(wet, margin * .85 * (1. - smoothstep(-.12, .01, past))) * gone;
  vec3 glow = riverGnosis(vAlong, a, max(halfKm, .004), px) * wet * (1. - bar * .8) * vRun.w;
  // A little of it on the banks.
  glow += gnosisColour(.32 * riverCarries(vAlong)) * uRiverGlow * vRun.w * margin * (1. - wet) * .5;
  // (The spray over whatever is there.)
  fragColor = vec4(mix(colour * cover, landHaze(mistLight, depth), mist) + glow * (1. - smoothstep(${HANDOVER}, past)) * (1. - haze * .6), mix(cover, 1., mist));
}`

// The light spreading over the reef: the river's own strands, carried on out of each mouth the way its water runs, then
// loosening into slow tongues as it widens. Each mouth keeps its own distance from the heart, so the light leaves it when
// it gets there. The ribbon hands over to it across the last of the river (HANDOVER, km past the waterline), both drawing
// the same strands, so there is no line where the sea begins; on the shore between the mouths there is no light.
const MOUTHS = 5
const MOUTH_REACH = [4.4, 3.3, 3.1, 2.2, 2.0]    // how far out each one's light carries (km, to about a third)
const FLARE = [-.52, .24]    // where a mouth opens (km past the waterline; sim/anyder.js flare)
const plumeVertexSource = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aAt;
uniform vec4 uMouths[${MOUTHS}];
out vec3 vPos;
out vec2 vGround;
${viewUniforms}
void main() {
  vGround = uMouths[0].xy + aAt * ${f(PLUME_KM * 1.2)};
  vPos = groundPlace(vec3(vGround, ${f(ISLAND_SEA_KM)}));
  gl_Position = groundClip(vPos, .05);
}`
const plumeFragmentSource = `#version 300 es
precision highp float;
precision highp int;
uniform vec4 uMouths[${MOUTHS}];       // each mouth (east, north), and the way its water runs
uniform vec4 uMouthFlow[${MOUTHS}];    // km along the river there, the half-width before it opens, the light left in it, its reach
uniform int uOne;
in vec3 vPos;
in vec2 vGround;
out vec4 fragColor;
${lightUniforms}
void main() {
  vec2 warp = vec2(landNoise(vGround * 1.1 + vec2(0., uRiverSeconds * .02)), landNoise(vGround * 1.1 + vec2(31., -uRiverSeconds * .017))) - .5;
  float px = length(fwidth(vGround)) * .5;
  vec3 light = vec3(0.);
  for (int i = 0; i < ${MOUTHS} * uOne; i++) {
    vec4 mouth = uMouths[i], flow = uMouthFlow[i];
    vec2 q = vGround - mouth.xy;
    // (It starts to wander only once it is clear of the mouth.)
    q += warp * 1.1 * smoothstep(.15, 2., dot(q, mouth.zw));
    float out_ = dot(q, mouth.zw), side = dot(q, vec2(-mouth.w, mouth.z)), past = max(0., out_);
    float wide = flow.y * (1. + .9 * smoothstep(${f(FLARE[0])}, ${f(FLARE[1])}, out_)) + .42 * past * smoothstep(0., .7, past);
    float here = smoothstep(${HANDOVER}, out_) * exp(-past / flow.w) * (1. - smoothstep(${f(PLUME_KM * .6)}, ${f(PLUME_KM)}, past));
    float a = side / wide;
    if (here <= .001 || abs(a) > 2.2) continue;
    // (Over the reef it runs at half speed.)
    float run = past - uRiverSeconds * ${f(LIGHT_SPEED * .5)}, loose = smoothstep(.1, 1.3, past);
    float tongue = pow(1. - abs(2. * landNoise(vec2(run * 1.5 + float(i) * 17., a * 1.5 + 40.)) - 1.), 3.);
    float s = flow.x + out_ + past, carried = riverCarries(s);
    float level = mix(riverStrands(s, clamp(a, -1., 1.), carried, px), .78 * (1. - exp(-1.5 * carried)) * (.42 + 1.55 * tongue), loose);
    light += gnosisColour(level * here) * exp(-1.4 * a * a) * (1. - smoothstep(1.4, 2.2, abs(a))) * flow.z;
  }
  float depth = length(vPos), haze = (1. - exp(-depth * .009)) * (.24 + .32 * uDay);
  fragColor = vec4(light * uRiverGlow * (1. - haze * .6), 0.);
}`
// What each mouth's light needs (uMouths, uMouthFlow), the main one first.
export function mouthFlows(course = anyderCourse(), island = surfaceTerrainStyles.near.island) {
  const places = [], flows = []
  course.reaches.filter(r => r.kind !== "lake").slice(0, MOUTHS).forEach(({ points, s, half }, i) => {
    const k = points.findIndex(([x, y]) => Math.hypot(x, y) >= islandShore(island, Math.atan2(x, y)))
    const [x, y] = points[k], [px, py] = points[k - 8], run = Math.hypot(x - px, y - py)
    const open = Math.min(1, Math.max(0, -FLARE[0] / (FLARE[1] - FLARE[0])))
    places.push(x, y, (x - px) / run, (y - py) / run)
    flows.push(s[k], half[k] / (1 + .9 * open * open * (3 - 2 * open)), Math.exp(-(s[k] - course.leave * course.step) / 26), MOUTH_REACH[i])
  })
  return { places: new Float32Array(places), flows: new Float32Array(flows) }
}

const VIEW = ["uForward", "uRight", "uUp", "uPlane", "uAspect", "uPanini", "uEyeZ", "uSun", "uSkyColor", "uLowColor", "uDay", "uFarSkylight", "uRiverSeconds", "uRiverGlow", "uRiverLight"]


// The pattern's clock, wrapped where its movements (tens of km) are far from any precision trouble.
export const riverSeconds = seconds => seconds % 36000

// Returns { draw(frame, { width, height, eye, seconds }), destroy() }. Draw straight after gl/land.js.
export function createAnyder(gl) {
  const made = []
  const keep = (thing, free) => { made.push(() => free.call(gl, thing)); return thing }
  const locate = (prog, names) => Object.fromEntries(names.map(name => [name, gl.getUniformLocation(prog, name)]))
  const prog = keep(program(gl, vertexSource, fragmentSource), gl.deleteProgram), U = locate(prog, [...VIEW, "uArm"])
  const plume = keep(program(gl, plumeVertexSource, plumeFragmentSource), gl.deleteProgram), P = locate(plume, [...VIEW, "uMouths", "uOne", "uMouthFlow"])
  const { vertices, indices } = riverRibbon(), riverIndices = (anyderCourse().main.points.length - 1) * 6   // (the river first)
  const mesh = (data, elements, sizes) => {
    const vao = keep(gl.createVertexArray(), gl.deleteVertexArray)
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, keep(gl.createBuffer(), gl.deleteBuffer))
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    const stride = sizes.reduce((a, b) => a + b) * 4
    let offset = 0
    sizes.forEach((size, k) => { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, size, gl.FLOAT, false, stride, offset); offset += size * 4 })
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, keep(gl.createBuffer(), gl.deleteBuffer))
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, elements, gl.STATIC_DRAW)
    gl.bindVertexArray(null)
    return vao
  }
  const ribbon = mesh(vertices, indices, [4, 4, 4, 1])
  const sheet = mesh(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), new Uint32Array([0, 1, 2, 2, 1, 3]), [2])
  const mouths = mouthFlows()
  // The light it carries, one value per point along it.
  const light = createRiverLight(), lightTexture = keep(gl.createTexture(), gl.deleteTexture)
  gl.activeTexture(gl.TEXTURE0 + LIGHT_UNIT)
  gl.bindTexture(gl.TEXTURE_2D, lightTexture)
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R16F, LIGHT_POINTS, 1)
  for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value)
  gl.activeTexture(gl.TEXTURE0)
  const bindLight = location => {
    gl.activeTexture(gl.TEXTURE0 + LIGHT_UNIT)
    gl.bindTexture(gl.TEXTURE_2D, lightTexture)
    gl.uniform1i(location, LIGHT_UNIT)
    gl.activeTexture(gl.TEXTURE0)
  }
  return {
    // Carries the heart's light down (drain: gl/filigree.js). Every frame, before draw and before the city floor.
    carry(seconds, drain) {
      const values = light.step(seconds, drain ?? {})
      gl.activeTexture(gl.TEXTURE0 + LIGHT_UNIT)
      gl.bindTexture(gl.TEXTURE_2D, lightTexture)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, LIGHT_POINTS, 1, gl.RED, gl.FLOAT, values)
      gl.activeTexture(gl.TEXTURE0)
    },
    // The same light for another program drawing the river (the city floor).
    bindLight,
    draw(frame, { width, height, eye, seconds = 0 }) {
      if (!eye) return
      const glow = riverGlow(frame)
      gl.enable(gl.DEPTH_TEST)
      gl.depthMask(false)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      const pass = (prog, U, vao, count) => {
        gl.useProgram(prog)
        setGroundView(gl, U, frame, width / height, eye)
        gl.uniform1f(U.uRiverSeconds, riverSeconds(seconds))
        gl.uniform1f(U.uRiverGlow, glow)
        bindLight(U.uRiverLight)
        if (U.uMouths) { gl.uniform4fv(U.uMouths, mouths.places); gl.uniform4fv(U.uMouthFlow, mouths.flows); gl.uniform1i(U.uOne, 1) }
        gl.bindVertexArray(vao)
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0)
      }
      pass(prog, U, ribbon, riverIndices)
      gl.uniform1f(U.uArm, 1)
      gl.drawElements(gl.TRIANGLES, indices.length - riverIndices, gl.UNSIGNED_INT, riverIndices * 4)
      gl.uniform1f(U.uArm, 0)
      // (After the river, whose water would cover it at the mouths.)
      if (glow > .001) pass(plume, P, sheet, 6)
      gl.bindVertexArray(null)
      gl.depthMask(true)
      gl.disable(gl.DEPTH_TEST)
    },
    destroy() { for (const free of made.splice(0).reverse()) free() },
  }
}
