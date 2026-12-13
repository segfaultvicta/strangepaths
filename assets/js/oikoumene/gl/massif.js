// Theoria's massif as a real surface (2026-12-13, docs/design-plans/2026-12-13-theoria-terrain.md, step 2): the baked
// land (sim/massif.js) at true scale, as a mesh round the observer on the summit, out past the horizon. Like Synydron's
// land (gl/land.js): the observer never moves, the rings are spaced to the view (geometrically outward), the scene's
// vista holds the same land a little lower so only this shows, and what draws after it (the cloud sea) occludes against
// the vista. The materials are a first pass (step 3 is the materials): rock banded by height, snow by height, slope and
// side, the glaciers' ice, forest and meadow on the wet side, dry ground on the far side, and a plain sea.
import { program } from "./context.js"
import { PROJECTION_GLSL, paniniDepth } from "./projection.js"
import { LAND_PLACE_GLSL, LAND_NOISE_GLSL, LAND_LIGHT_GLSL, setGroundView } from "./land.js"
import { massifHeight, MASSIF_SEA_KM, RIVER_RANGE } from "../sim/massif.js"
import { MASSIF_VIEW_KM } from "../sim/terrain.js"

export const SECTORS = 48, SECTOR_COLUMNS = 32, RINGS = 760
const COLUMNS = SECTORS * SECTOR_COLUMNS
export const FIRST_RING_KM = .02
const f = v => v.toFixed(5)

// How far out ring k lies (geometric spacing: about 1.3% a ring, from 20 m to past the horizon).
export const massifRing = k => FIRST_RING_KM * (MASSIF_VIEW_KM / FIRST_RING_KM) ** (k / RINGS)

// One sector's points (its last column the next sector's first): east, north, height, unused.
export function massifSectorPoints(massif, sector) {
  const out = new Float32Array((SECTOR_COLUMNS + 1) * (RINGS + 1) * 4)
  let o = 0
  for (let column = 0; column <= SECTOR_COLUMNS; column++) {
    const bearing = (sector * SECTOR_COLUMNS + column) % COLUMNS / COLUMNS * 2 * Math.PI, s = Math.sin(bearing), c = Math.cos(bearing)
    for (let k = 0; k <= RINGS; k++) {
      const r = massifRing(k), east = r * s, north = r * c
      out[o++] = east; out[o++] = north; out[o++] = massifHeight(massif, east, north); out[o++] = 0
    }
  }
  return out
}
function sectorIndices() {
  const out = new Uint32Array(SECTOR_COLUMNS * RINGS * 6)
  let o = 0
  for (let k = 0; k < RINGS; k++) for (let column = 0; column < SECTOR_COLUMNS; column++) {
    const a = column * (RINGS + 1) + k, b = a + RINGS + 1
    out[o++] = a; out[o++] = b; out[o++] = a + 1; out[o++] = a + 1; out[o++] = b; out[o++] = b + 1
  }
  return out
}
// The sectors that may be in view.
function sectorsInView(frame, aspect, eyeZ) {
  const limit = frame.plane * aspect * 1.04, seen = new Uint8Array(SECTORS)
  for (let sector = 0; sector < SECTORS; sector++) {
    let left = false, right = false, within = false
    for (const side of [0, 1]) for (const r of [.1, 1, 4, 10, 25, 60, 150, 340]) {
      const b = (sector + side) / SECTORS * 2 * Math.PI, p = [r * Math.sin(b), r * Math.cos(b), -eyeZ * .5 - r * r / 12742]
      const w = paniniDepth(p, frame)
      if (w <= .01) continue
      const x = (p[0] * frame.right[0] + p[1] * frame.right[1] + p[2] * frame.right[2]) / w
      if (x < -limit) left = true; else if (x > limit) right = true; else within = true
    }
    if (within || (left && right)) seen[sector] = 1
  }
  return [...seen.keys()].filter(k => seen[k] || seen[(k + 1) % SECTORS] || seen[(k + SECTORS - 1) % SECTORS])
}

const vertexSource = `#version 300 es
precision highp float;
uniform vec3 uForward, uRight, uUp;
uniform float uPlane, uAspect, uEyeZ;
layout(location = 0) in vec4 aPos;
out vec3 vPos;
out vec3 vGround;
${PROJECTION_GLSL}
${LAND_PLACE_GLSL}
void main() {
  vPos = groundPlace(aPos.xyz);
  vGround = aPos.xyz;
  // Its own near limit, 5 m: the land's (groundClip, 1 km; Synydron's land is never nearer than 6) cut the near crests
  // by the pillar away, onto the vista's lower copy (a dark sliver under a crest). 5 m keeps the depth fine enough out
  // to the horizon (about 1 km of depth at 300 km, where the mesh never folds over itself).
  float w = paniniDepth(vPos);
  gl_Position = vec4(dot(vPos, uRight) / (uPlane * uAspect), dot(vPos, uUp) / uPlane, w - .01, w);
}`

const fragmentSource = (near, far, nearSize, farSize) => `#version 300 es
precision highp float;
precision highp int;
uniform vec3 uSun, uSkyColor, uLowColor;
uniform float uDay, uFarSkylight;
uniform int uOne;
uniform highp sampler2D uNearHeight, uFarHeight;
uniform sampler2D uNearInfo, uFarInfo;   // near: r the ice (0–0.5 km); far: g how wet
uniform sampler2D uNearRivers, uFarRivers;   // sim/massif.js decodeRiverMap
in vec3 vPos;
in vec3 vGround;
out vec4 fragColor;
${LAND_NOISE_GLSL}
${LAND_LIGHT_GLSL}
const float NEAR_REACH = ${f(near)}, FAR_REACH = ${f(far)};
vec2 nearUV(vec2 p) { return vec2(p.x + NEAR_REACH, NEAR_REACH - p.y) / (2. * NEAR_REACH); }
vec2 farUV(vec2 p) { return vec2(p.x + FAR_REACH, FAR_REACH - p.y) / (2. * FAR_REACH); }
bool inNear(vec2 p) { return max(abs(p.x), abs(p.y)) < NEAR_REACH * .995; }
float heightAt(vec2 p) {
  return inNear(p) ? textureLod(uNearHeight, nearUV(p), 0.).r : textureLod(uFarHeight, farUV(p), 0.).r;
}
// Ice depth (km), how wet (0–1).
vec2 infoAt(vec2 p) {
  return vec2(inNear(p) ? textureLod(uNearInfo, nearUV(p), 0.).r * .5 : 0., textureLod(uFarInfo, farUV(p), 0.).g);
}
// The nearest river: distance (km) from its middle line, its half-width (km), whether a braided bed. The offsets to the
// middle line are blended between the four points round p, which puts the line exactly where it runs even for rivers
// far narrower than the map's spacing; where the four point at different rivers (halfway between two) the nearest of
// them is taken instead, or a false river would run along the halfway line.
vec3 riverAt(vec2 p) {
  bool near = inNear(p);
  float size = near ? ${f(nearSize)} : ${f(farSize)}, reach = near ? NEAR_REACH : FAR_REACH, range = near ? ${f(RIVER_RANGE.near)} : ${f(RIVER_RANGE.far)};
  float texel = 2. * reach / size;
  vec2 q = (near ? nearUV(p) : farUV(p)) * size - .5, base = floor(q), t = q - base;
  vec2 offs[4], ends[4];
  vec4 mean = vec4(0.);
  float closest = 9., spread = 0.;
  for (int k = 0; k < 4 * uOne; k++) {
    ivec2 c = clamp(ivec2(base) + ivec2(k & 1, k >> 1), ivec2(0), ivec2(int(size) - 1));
    vec4 v = near ? texelFetch(uNearRivers, c, 0) : texelFetch(uFarRivers, c, 0);
    vec2 off = (v.xy * 2. - 1.) * range, at = vec2((float(c.x) + .5) * texel - reach, reach - (float(c.y) + .5) * texel);
    float w = ((k & 1) == 1 ? t.x : 1. - t.x) * ((k >> 1) == 1 ? t.y : 1. - t.y);
    offs[k] = off; ends[k] = at - off;
    mean += w * vec4(off, v.z, v.w);
    closest = min(closest, length(off) + (max(abs(off.x), abs(off.y)) > range * .99 ? 9. : 0.));
  }
  for (int k = 1; k < 4 * uOne; k++) spread = max(spread, length(ends[k] - ends[0]));
  float d = spread < texel * 1.6 ? length(mean.xy) : closest;
  return vec3(d, mean.z * mean.z * .6, mean.w);
}
// How much of the sun clears the land toward it: a walk up the sun's ray in widening steps.
float massifShadow(vec3 g) {
  if (uSun.z < -.03 || uDay <= 0.) return 0.;
  vec2 ahead = uSun.xy / max(length(uSun.xy), 1e-4);
  float rise = uSun.z / max(length(uSun.xy), 1e-4), clear = 1., t = .06;
  for (int i = 0; i < 26 * uOne; i++) {
    vec2 q = g.xy + ahead * t;
    float ground = heightAt(q) - t * t / 12742.;   // (the world's curve takes the ground away below the ray)
    clear = min(clear, (g.z + .01 + rise * t - ground) / (.03 + t * .03) + .5);
    if (clear <= 0. || t > 140.) break;
    t *= 1.38;
  }
  return clamp(clear, 0., 1.);
}
void main() {
  vec2 p = vGround.xy;
  float h = vGround.z, depth = length(vPos);
  float px = max(length(fwidth(p)), 1e-5);   // a pixel's footprint on the ground (km)
  // The normal, from the heights over a step no finer than the map's points nor than about a pixel's footprint.
  float span = max(inNear(p) ? ${f((2 * near) / 1024)} : ${f((2 * far) / 720)}, depth * .0015);
  float hx = heightAt(p + vec2(span, 0.)) - heightAt(p - vec2(span, 0.));
  float hy = heightAt(p + vec2(0., span)) - heightAt(p - vec2(0., span));
  // Hollows and ridges at the map's scale (the heights' second difference): ridges blow clear of snow, hollows hold it.
  float hc = heightAt(p);
  float hollow = clamp((heightAt(p + vec2(span, 0.)) + heightAt(p - vec2(span, 0.)) + heightAt(p + vec2(0., span)) + heightAt(p - vec2(0., span)) - 4. * hc) / (span * span) * .06, -1., 1.);
  vec2 slopeAt = vec2(hx, hy) / (2. * span);
  vec3 n0 = normalize(vec3(-slopeAt, 1.));
  vec2 info = infoAt(p);
  float ice = info.x, wet = info.y;
  float grain = landNoise(p / .35) * .6 + landNoise(p / 1.7) * .4;
  // Relief finer than the map's points (materials step 1, 2026-12-13): on steep ground, ribs and gullies running down
  // the fall line (noise stretched along it), from about 120 m across down to about 30, faded out as they become finer
  // than a pixel. They tilt the normal (the light) and decide where snow lies: in the gullies, not on the ribs.
  vec2 fall = length(slopeAt) > 1e-4 ? normalize(slopeAt) : vec2(0., 1.), across = vec2(-fall.y, fall.x);
  // Fall-line coordinates measured from nearby (cells .4 km across, the four round p blended, each its own offset):
  // measured from the summit, a turn of the fall line by a degree slid the pattern by more than a rib's width, and the
  // ribs swirled like wood grain wherever the slope curved.
  vec2 fp = vec2(dot(p, across), dot(p, fall));
  // (Only on steep faces: on broad bowls, where the fall line turns, the ribs swirled like wood grain.)
  float steep = smoothstep(.1, .28, 1. - n0.z);
  float fine1 = 1. - smoothstep(.03, .12, px), fine2 = 1. - smoothstep(.008, .03, px);
  float ribs = .5, ribsX = 0., ribsY = 0.;
  if (steep * fine1 > .01) {
    vec2 e = vec2(.006, 0.);
    #define RIBS(q) (landNoise(vec2((q).x / .12, (q).y / .5)) * .65 + fine2 * (landNoise(vec2((q).x / .035, (q).y / .15) + 7.3) - .5) * .5 + (1. - fine2) * .175)
    vec2 cell = p / .4 - .5, base = floor(cell), t = cell - base;
    t = t * t * (3. - 2. * t);
    ribs = 0.;
    for (int k = 0; k < 4 * uOne; k++) {
      vec2 c = base + vec2(k & 1, k >> 1);
      float w = ((k & 1) == 1 ? t.x : 1. - t.x) * ((k >> 1) == 1 ? t.y : 1. - t.y);
      vec2 local = p - (c + .5) * .4;
      vec2 q = vec2(dot(local, across), dot(local, fall)) + vec2(landHash(ivec2(c)), landHash(ivec2(c) + ivec2(17, 5))) * 40.;
      float v = RIBS(q);
      ribs += w * v;
      ribsX += w * (RIBS(q + e.xy) - v) / e.x;
      ribsY += w * (RIBS(q + e.yx) - v) / e.x;
    }
  }
  // The ribs stand some 30 m proud of the gullies on the steepest faces.
  float relief = .03 * steep * fine1;
  vec2 detail = (across * ribsX + fall * ribsY) * relief;
  vec3 n = normalize(vec3(-(slopeAt + detail), 1.));
  float slope = 1. - n.z;
  vec3 colour;
  if (h <= ${f(MASSIF_SEA_KM + .002)}) {
    // The sea (a first pass: the open sea's own shading is step 5): deep blue, the sky in it at a grazing view.
    vec3 view = normalize(vPos);
    float fresnel = .02 + .98 * pow(1. - max(0., -view.z), 5.);
    vec3 water = mix(vec3(.025, .07, .11), uSkyColor * .9 + uLowColor * .3, fresnel);
    vec3 r = reflect(view, vec3(0., 0., 1.));
    float glint = pow(max(0., dot(r, normalize(uSun))), 400.) * 6. * uDay * step(-.02, uSun.z);
    fragColor = vec4(landHaze(water + glint, depth), 1.);
    return;
  }
  // Rock: grey-brown in bands (the strata, tilted a little and warped, finer bands within the broad), darker on the
  // ribs' faces, a pale yellow band high up.
  float stratum = h * 23. + dot(p, vec2(.35, .2)) + landNoise(p / 2.) * 3.;
  float band = sin(stratum) * .5 + .5, thin = sin(stratum * 5.3 + landNoise(p / .4) * 2.) * .5 + .5;
  vec3 rock = mix(vec3(.24, .22, .21), vec3(.42, .38, .34), band * .7 + thin * .3 * fine1) * (.85 + .3 * grain);
  rock = mix(rock, vec3(.62, .52, .34), smoothstep(7.7, 7.8, h) * (1. - smoothstep(8.05, 8.15, h)));
  // Below the snow: on the wet side forest up to the treeline and meadow above it; on the dry side ochre to rust ground.
  vec3 forest = mix(vec3(.07, .13, .07), vec3(.11, .17, .09), grain);
  vec3 meadow = mix(vec3(.30, .34, .18), vec3(.38, .37, .22), grain);
  vec3 dry = mix(vec3(.50, .40, .28), vec3(.46, .30, .20), landNoise(p / 9.)) * (.85 + .3 * grain);
  float gentle = 1. - smoothstep(.35, .6, slope);
  vec3 wetGround = mix(forest, meadow, smoothstep(3.5, 3.9, h + .15 * grain));
  wetGround = mix(wetGround, rock, smoothstep(4.4, 5.0, h) * .7 + (1. - gentle) * .5);
  vec3 dryGround = mix(dry, rock, (1. - gentle) * .6 + smoothstep(5.2, 5.8, h) * .4);
  colour = mix(dryGround, wetGround, wet);
  colour = mix(colour, rock, smoothstep(.5, .75, slope));
  // High up the bare ground is rock, not the low ground's soil (it took the dry side's ochre).
  colour = mix(colour, rock, smoothstep(5.2, 6.2, h));
  // Rivers (meltwater: milky turquoise with glacier flour, catching the sky), never thinner on the screen than most of
  // a pixel, though fainter while narrower than that. Below the glaciers, braided beds: pale gravel threaded with
  // channels (their mean, past a few pixels).
  vec3 rv = riverAt(p);
  float halfWidth = rv.y, shown = max(halfWidth, .7 * px);
  float onRiver = (1. - smoothstep(shown - .5 * px, shown + .5 * px, rv.x)) * clamp((2. * halfWidth + .3 * px) / (2. * shown + .3 * px), .45, 1.);
  vec3 view = normalize(vPos);
  vec3 melt = mix(vec3(.30, .52, .55), uSkyColor * .85 + uLowColor * .3, .2 + .55 * pow(1. - max(0., -view.z), 4.));
  float threads = smoothstep(.48, .56, landNoise(p / .06) * .55 + landNoise(p / .21) * .45);
  vec3 gravel = vec3(.62, .61, .57) * (.9 + .2 * landNoise(p / .03));
  vec3 braided = mix(mix(gravel, melt, threads), mix(gravel, melt, .45), smoothstep(.015, .06, px));
  colour = mix(colour, mix(melt, braided, smoothstep(.3, .7, rv.z)), onRiver * (1. - smoothstep(.02, .05, ice)));
  // A beach where the land meets the sea.
  colour = mix(colour, vec3(.62, .58, .48), 1. - smoothstep(.004, .03, h));
  // Snow: above the snowline (lower on the wet side), settling on the gentler ground; steep faces stay bare.
  float line = mix(5.85, 5.35, wet) + .25 * (grain - .5);
  // (Slope is 1 − the normal's upright part: .15 about 32°, .3 about 45°. The map's 94 m points soften the real faces.)
  // It lies on gentle ground and in hollows and gullies, and is blown off ridges and ribs: steep faces are dark rock
  // streaked with snow-filled couloirs.
  float hold = 1. - smoothstep(.1, .24, slope);
  // (The gullies' edge softened by the pixel's footprint against the ribs' finest scale: sharp, it speckled.)
  float soft = .1 + .25 * smoothstep(.004, .02, px);
  hold += steep * (1. - smoothstep(.45 - soft, .45 + soft, ribs)) * .9 + hollow * .8 * steep;
  // (Only steep ridges: the summit's own rounded top keeps its snow, under the gallery.)
  hold -= max(0., -hollow) * .9 * steep;
  float snow = smoothstep(line - .1, line + .4, h) * clamp(hold, 0., 1.);
  // Fluted on steep slopes: fine runnels down the fall line (fading to their mean as they pass below a pixel).
  vec2 fl = p - (floor(p / .4) + .5) * .4;   // (measured from nearby, as the ribs)
  float flutes = 1. - steep * fine2 * .14 * landNoise(vec2(dot(fl, across) / .012, dot(fl, fall) / .09) + floor(p / .4) * 7.1);
  colour = mix(colour, vec3(.92, .94, .98) * flutes, snow);
  // The glaciers: white above the snowline, grey-blue and dirtier on the tongues below it.
  // Round the tongues (below the snowline): grey rubble ridges along the ice's edge (the moraines, a few hundred metres
  // out, lumpy), and a pale gravel plain below each snout, where the ice lies up the slope within a km or two.
  {
    float low = smoothstep(.15, -.3, h - line);
    if (low > .01) {
      float nearIce = max(max(infoAt(p + vec2(.25, 0.)).x, infoAt(p - vec2(.25, 0.)).x), max(infoAt(p + vec2(0., .25)).x, infoAt(p - vec2(0., .25)).x));
      float upIce = max(infoAt(p + fall * .8).x, infoAt(p + fall * 1.6).x);
      float lumps = landNoise(p / .03) * .5 + landNoise(p / .11) * .5;
      float moraine = smoothstep(.004, .02, nearIce) * low * smoothstep(.35, .55, lumps + .25);
      float outwash = smoothstep(.004, .02, upIce) * low * gentle * (1. - moraine);
      colour = mix(colour, vec3(.47, .45, .42) * (.75 + .5 * lumps), moraine);
      float threads = smoothstep(.5, .58, landNoise(p / .05) * .6 + landNoise(p / .2) * .4);
      vec3 gravel = mix(vec3(.62, .60, .56), vec3(.50, .49, .47), threads * (1. - smoothstep(.01, .04, px)));
      colour = mix(colour, gravel, outwash * .85);
    }
  }
  float glacier = smoothstep(.006, .03, ice);
  // (Above the snowline the bake's ice covers the steep faces too; there it lies as the snow does, filling the cirques
  // and gullies, off the ribs and ridges.)
  // (Eased across the snowline, ragged: a hard switch at one height drew a ruled line up the glaciers.)
  float firn = smoothstep(-.08, .1, h - line + .06 * (landNoise(p / .5) - .5));
  glacier *= mix(1., clamp(hold + .15, 0., 1.), firn);
  // The ice's own marks (materials step 2), in flow coordinates measured from nearby cells (.6 km, four blended), as the
  // ribs: medial moraines, dark stripes along the flow, gathering toward the tongue; crevasses, thin blue-black cracks
  // across it where the ice steepens; below the snowline grey-blue ice going to rubble-covered tongues near the snout.
  vec3 iceColour = mix(mix(vec3(.62, .70, .76), vec3(.40, .38, .36), smoothstep(-.1, -.9, h - line)), vec3(.90, .93, .97), firn);
  if (glacier > .01) {
    vec2 cell = p / .6 - .5, base = floor(cell), t = cell - base;
    t = t * t * (3. - 2. * t);
    float stripes = 0., cracks = 0., lumps = 0.;
    float iceSteep = smoothstep(.03, .12, 1. - n0.z);
    for (int k = 0; k < 4 * uOne; k++) {
      vec2 c = base + vec2(k & 1, k >> 1);
      float w = ((k & 1) == 1 ? t.x : 1. - t.x) * ((k >> 1) == 1 ? t.y : 1. - t.y);
      vec2 local = p - (c + .5) * .6;
      vec2 q = vec2(dot(local, across), dot(local, fall)) + vec2(landHash(ivec2(c)), landHash(ivec2(c) + ivec2(3, 11))) * 40.;
      // Moraines: narrow ridges of noise stretched far along the flow.
      float m = landNoise(vec2(q.x / .09, q.y / 1.2));
      stripes += w * smoothstep(.68, .8, m) * (1. - smoothstep(.8, .92, m));
      // Crevasses: lines across the flow every 30–60 m, wavering, broken into lengths.
      float along = q.y / .045 + landNoise(vec2(q.x / .12, q.y / .3)) * 2.5;
      float crack = 1. - smoothstep(.0, .12 + .5 * smoothstep(.004, .02, px), abs(fract(along) - .5) * 2. - .82);
      cracks += w * crack * smoothstep(.58, .68, landNoise(vec2(q.x / .025, q.y / .2) + 3.1));
      lumps += w * landNoise(q / .05);
    }
    // (Each faded to its mean as it passes below a pixel.)
    stripes = mix(stripes, .1, smoothstep(.01, .04, px));
    // (Only in real glacier ice, not the thin ice the bake lays on high faces, where they read as contour lines.)
    float body = smoothstep(.05, .12, ice) * (1. - smoothstep(.3, .7, h - line));
    stripes *= smoothstep(.03, .08, ice);
    cracks *= iceSteep * body * mix(1., .35, smoothstep(.006, .025, px));
    float below = smoothstep(.1, -.6, h - line), snout = smoothstep(.12, .02, ice) * below;
    iceColour = mix(iceColour, vec3(.33, .31, .30), stripes * (.35 + .5 * below));
    iceColour = mix(iceColour, vec3(.38, .35, .32) * (.8 + .4 * lumps), snout * .85);
    iceColour = mix(iceColour, vec3(.10, .17, .25), cracks * .8 * (1. - snout));
  }
  colour = mix(colour, iceColour, glacier);
  // Light: the sun with the massif's own shadow, and the sky.
  float lit = max(0., dot(n, normalize(uSun))) * massifShadow(vec3(p, h));
  vec3 lighted = landLight(colour, lit, .55 + .45 * n.z, depth);
  fragColor = vec4(landHaze(lighted, depth), 1.);
}`

const UNIFORMS = ["uForward", "uRight", "uUp", "uPlane", "uAspect", "uPanini", "uEyeZ", "uSun", "uSkyColor", "uLowColor", "uDay", "uFarSkylight", "uOne", "uNearHeight", "uFarHeight", "uNearInfo", "uFarInfo", "uNearRivers", "uFarRivers"]

// Returns { setMassif(massif), pump(), ready, draw(frame, { site, width, height, eye }), destroy() }. massif: sim/massif.js
// decodeMassifMap of the two maps and decodeRiverMap of their rivers, as { near, far, nearRivers, farRivers }. The textures and the mesh go up over several frames (pump).
export function createMassif(gl) {
  const made = []
  const keep = (thing, free) => { made.push(() => free.call(gl, thing)); return thing }
  let prog = null, U = null, vao = null, points = null, indices = null, textures = {}
  let steps = [], ready = false
  const floatLinear = !!gl.getExtension("OES_texture_float_linear")
  const texture = (format, size, filter) => {
    const t = keep(gl.createTexture(), gl.deleteTexture)
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, size, size)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return t
  }
  const upload = (map, heightName, infoName) => () => {
    const { size } = map
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    // Full floats where they can be filtered (desktop browsers): in half floats the heights near the summit step every
    // 7.8 m, which shaded the ground near the gallery in terraces.
    textures[heightName] = texture(floatLinear ? gl.R32F : gl.R16F, size, gl.LINEAR)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, size, size, gl.RED, gl.FLOAT, map.height)
    const info = new Uint8Array(size * size * 2)
    for (let i = 0; i < size * size; i++) { info[i * 2] = Math.round(Math.min(1, map.ice[i] / .5) * 255); info[i * 2 + 1] = Math.round(map.wet[i] * 255) }
    textures[infoName] = texture(gl.RG8, size, gl.LINEAR)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, size, size, gl.RG, gl.UNSIGNED_BYTE, info)
  }
  return {
    get ready() { return ready },
    setMassif(massif) {
      const bytes = SECTORS * (SECTOR_COLUMNS + 1) * (RINGS + 1) * 16
      steps = [
        () => {
          prog = keep(program(gl, vertexSource, fragmentSource(massif.near.reach, massif.far.reach, massif.near.size, massif.far.size)), gl.deleteProgram)
          U = Object.fromEntries(UNIFORMS.map(name => [name, gl.getUniformLocation(prog, name)]))
          vao = keep(gl.createVertexArray(), gl.deleteVertexArray)
          points = keep(gl.createBuffer(), gl.deleteBuffer); indices = keep(gl.createBuffer(), gl.deleteBuffer)
          gl.bindVertexArray(vao)
          gl.bindBuffer(gl.ARRAY_BUFFER, points)
          gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.STATIC_DRAW)
          gl.enableVertexAttribArray(0)
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices)
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, sectorIndices(), gl.STATIC_DRAW)
          gl.bindVertexArray(null)
        },
        upload(massif.near, "nearHeight", "nearInfo"),
        upload(massif.far, "farHeight", "farInfo"),
        ...[["nearRivers", massif.nearRivers], ["farRivers", massif.farRivers]].map(([name, rivers]) => () => {
          gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
          textures[name] = texture(gl.RGBA8, rivers.size, gl.NEAREST)
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, rivers.size, rivers.size, gl.RGBA, gl.UNSIGNED_BYTE, rivers.data)
        }),
        ...Array.from({ length: SECTORS }, (_, sector) => () => {
          gl.bindBuffer(gl.ARRAY_BUFFER, points)
          gl.bufferSubData(gl.ARRAY_BUFFER, sector * (SECTOR_COLUMNS + 1) * (RINGS + 1) * 16, massifSectorPoints(massif, sector))
          gl.bindBuffer(gl.ARRAY_BUFFER, null)
        }),
        () => { ready = true },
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
    draw(frame, { site, width, height, eye }) {
      if (!ready || !eye || site !== "rim") return
      gl.useProgram(prog)
      gl.disable(gl.BLEND)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.enable(gl.DEPTH_TEST)
      ;["nearHeight", "farHeight", "nearInfo", "farInfo", "nearRivers", "farRivers"].forEach((name, unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, textures[name])
      })
      gl.activeTexture(gl.TEXTURE0)
      gl.uniform1i(U.uNearHeight, 0); gl.uniform1i(U.uFarHeight, 1); gl.uniform1i(U.uNearInfo, 2); gl.uniform1i(U.uFarInfo, 3)
      gl.uniform1i(U.uNearRivers, 4); gl.uniform1i(U.uFarRivers, 5)
      gl.uniform1i(U.uOne, 1)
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
