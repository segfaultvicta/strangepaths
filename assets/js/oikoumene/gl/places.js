// Where people live on Synydron (2026-12-12, docs/design-plans/2026-12-12-synydron-land.md): the roads, the houses,
// stones and boats, and the lamps, from the bake (scripts/lib/land-places-bake.mjs). Drawn on the land and the river
// (gl/land.js, whose depth buffer hides what is behind the hills), under the city. A house is only a few pixels from
// the gallery, and the canvas has no antialiasing: what would be smaller than that is drawn a little larger, or fainter.
import { program } from "./context.js"
import { PROJECTION_GLSL } from "./projection.js"
import { LAND_PLACE_GLSL, LAND_NOISE_GLSL, LAND_LIGHT_GLSL, LAND_SHADOW_GLSL, setGroundView } from "./land.js"

const LAMP = 4, ROAD = 7
const HOUSE_PX = 2.2, HOUSE_GROWTH = 2.1      // the least width on the screen, and the most a house is enlarged for it
const FOOT_KM = .008                          // how far walls go down, for sloping ground

// One house, its sides in halves: corner x, y, level (0 foot, 1 eave, 2 ridge) | the way its face looks (x, y, 1 a roof).
export const HOUSE_MESH = (() => {
  const out = [], tri = (n, ...points) => { for (const p of points) out.push(...p, ...n) }
  const quad = (n, a, b, c, d) => { tri(n, a, b, c); tri(n, a, c, d) }
  for (const s of [-1, 1]) {
    quad([s, 0, 0], [s, -1, 0], [s, 1, 0], [s, 1, 1], [s, -1, 1])
    quad([0, s, 0], [-1, s, 0], [1, s, 0], [1, s, 1], [-1, s, 1])
    tri([0, s, 0], [-1, s, 1], [1, s, 1], [0, s, 2])
    quad([s, 0, 1], [s, -1, 1], [s, 1, 1], [0, 1, 2], [0, -1, 2])
  }
  return new Float32Array(out)
})()

// The roads as strips: east, north, height, side (−1 or 1) | the way across (east, north), half its width (km, negative
// under the sea).
export function roadRibbons(roads) {
  const vertices = [], indices = []
  for (const { wide, sunk, points } of roads) {
    const n = points.length / 3, first = vertices.length / ROAD
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3, dx = points[b] - points[a], dy = points[b + 1] - points[a + 1], l = Math.hypot(dx, dy) || 1
      for (const side of [-1, 1]) vertices.push(points[i * 3], points[i * 3 + 1], points[i * 3 + 2], side, -dy / l, dx / l, sunk ? -wide : wide)
      if (i < n - 1) { const o = first + 2 * i; indices.push(o, o + 1, o + 2, o + 2, o + 1, o + 3) }
    }
  }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) }
}

const view = `#version 300 es
precision highp float;
precision highp int;
uniform vec3 uForward, uRight, uUp, uSun, uSkyColor, uLowColor;
uniform float uPlane, uAspect, uEyeZ, uDay, uFarSkylight, uHeightPx;
${PROJECTION_GLSL}
${LAND_PLACE_GLSL}
// A pixel's size (km) at p.
float pixelAt(vec3 p) { return 2. * uPlane * max(paniniDepth(p), .1) / uHeightPx; }`
const light = `#version 300 es
precision highp float;
precision highp int;
uniform vec3 uSun, uSkyColor, uLowColor;
uniform float uDay, uFarSkylight;
${LAND_NOISE_GLSL}
${LAND_LIGHT_GLSL}`
const shadow = `uniform int uOne;
uniform highp sampler2D uLandHeight;
${LAND_SHADOW_GLSL}`

const roadVertex = `${view}
layout(location = 0) in vec4 aPlace;
layout(location = 1) in vec3 aAcross;
out vec3 vRoad;                  // across it (km), its half-width, a pixel (km)
out vec4 vAt;
flat out float vSunk;
${shadow}
out float vLit;
void main() {
  vec3 p = groundPlace(aPlace.xyz);
  float px = pixelAt(p), wide = abs(aAcross.z) * .5 + px * 1.5;
  vRoad = vec3(aPlace.w * wide, abs(aAcross.z) * .5, px);
  vSunk = step(aAcross.z, 0.);
  vAt = vec4(aPlace.xy, length(p), 0.);
  vLit = landShadow(aPlace.xyz, vec3(0., 0., 1.)) * max(0., uSun.z);
  gl_Position = groundClip(groundPlace(vec3(aPlace.xy + aAcross.xy * aPlace.w * wide, aPlace.z)), .09);
}`
const roadFragment = `${light}
in vec3 vRoad;
in vec4 vAt;
flat in float vSunk;
in float vLit;
uniform float uFade;
out vec4 fragColor;
void main() {
  float soft = max(fwidth(vRoad.x), .0008), cover = 1. - smoothstep(vRoad.y - soft * .5, vRoad.y + soft * .8, abs(vRoad.x));
  cover *= min(1., (vRoad.y * 2. + soft * .6) / (soft * 1.4));
  float worn = landNoise(vAt.xy / .06);
  vec3 colour = mix(vec3(.86, .77, .58), vec3(.72, .63, .44), worn);
  if (vSunk > .5) {
    // Under the sea by now, most of it.
    float out_ = length(vAt.xy) - uFade;
    float gap = smoothstep(.2, .42, landNoise(vAt.xy / .19 + 4.));
    colour = mix(vec3(.62, .59, .50), vec3(.42, .66, .60), smoothstep(-.15, .1, out_));
    cover *= mix(mix(.35, .8, gap), .7 * gap, smoothstep(-.1, .15, out_)) * (1. - smoothstep(.7, 2.3, out_));
  }
  fragColor = vec4(landHaze(landLight(colour, vLit, 1., vAt.z), vAt.z), cover * .88);
}`

const houseVertex = `${view}
layout(location = 0) in vec3 aCorner;
layout(location = 1) in vec3 aFace;
layout(location = 2) in vec4 aAt;       // east, north, height, turn
layout(location = 3) in vec4 aSize;     // width, length, walls, roof
layout(location = 4) in float aKind;
${shadow}
flat out vec3 vNormal;
flat out float vKind, vRoof, vLit, vTone;
out vec4 vAt;
void main() {
  vec3 at = groundPlace(aAt.xyz);
  float grow = clamp(${HOUSE_PX.toFixed(2)} * pixelAt(at) / aSize.x, 1., ${HOUSE_GROWTH.toFixed(2)});
  vec4 size = aSize * grow;
  vec2 c = aCorner.xy * size.xy * .5;
  float up = aCorner.z < .5 ? -${FOOT_KM.toFixed(4)} : aCorner.z < 1.5 ? size.z : size.z + size.w;
  bool sail = aKind > 7.5 && aKind < 8.5;
  // (A cypress: a spire of leaves.)
  if (aKind > 8.5) c *= aCorner.z > 1.5 ? .0 : aCorner.z < .5 ? .7 : 1.;
  if (sail && aFace.z + aCorner.z > 1.5) { c.x *= .12; if (aCorner.z > 1.5) c.y *= .15; }
  vec3 n = aFace.z > .5 ? normalize(vec3(aFace.x * size.w, 0., size.x * .5)) : vec3(aFace.xy, 0.);
  if (sail && aFace.z > .5) n = vec3(aFace.x, 0., .3);
  // (The length lies along the turn.)
  vec2 l = vec2(cos(aAt.w), sin(aAt.w)), s = vec2(l.y, -l.x);
  vNormal = normalize(vec3(s * n.x + l * n.y, n.z));
  vKind = aKind; vRoof = aFace.z; vTone = landHash(ivec2(aAt.xy * 4000.));
  vLit = landShadow(aAt.xyz + vec3(0., 0., .006), vec3(0., 0., 1.));
  vec3 g = vec3(aAt.xy + s * c.x + l * c.y, aAt.z + up);
  vec3 p = groundPlace(g);
  vAt = vec4(c, up, length(p));
  gl_Position = groundClip(p, .03);
}`.replace("flat out vec3 vNormal;", `${LAND_NOISE_GLSL}\nflat out vec3 vNormal;`)
const houseFragment = `${light}
uniform float uNight;
flat in vec3 vNormal;
flat in float vKind, vRoof, vLit, vTone;
in vec4 vAt;
out vec4 fragColor;
void main() {
  int kind = int(vKind + .5);
  vec3 roof = kind == 0 ? vec3(.74, .40, .20) : kind == 1 ? vec3(.63, .31, .16) : kind == 2 ? vec3(.80, .56, .34)
    : kind == 3 ? vec3(.13, .24, .60) : kind == 4 ? vec3(.09, .42, .38) : kind == 5 ? vec3(.62, .53, .30) : kind == 6 ? vec3(.46, .44, .41) : kind == 7 ? vec3(.40, .30, .20) : kind == 8 ? vec3(.93, .88, .76) : vec3(.14, .30, .145);
  vec3 wall = kind == 9 ? vec3(.10, .23, .11) : kind == 6 ? vec3(.40, .385, .36) : kind >= 7 ? vec3(.34, .24, .16) : mix(vec3(1., .97, .90), vec3(.98, .90, .75), vTone);
  vec3 colour = vRoof > .5 ? roof * (.88 + .24 * vTone) : wall;
  // Darker toward the ground, so it stands on it.
  colour *= mix(.72, 1., smoothstep(0., .005, vAt.z));
  float lit = max(0., dot(vNormal, uSun)) * vLit;
  vec3 c = landHaze(landLight(colour, lit, .8 + .25 * vNormal.z, vAt.w), vAt.w);
  // Lamplight on the walls of some.
  if (kind < 6 && vRoof < .5) c += vec3(1., .60, .25) * .26 * uNight * step(.35, fract(vTone * 7.3));
  fragColor = vec4(c, 1.);
}`

const lampVertex = `${view}
layout(location = 0) in vec4 aLamp;     // east, north, height, strength
${LAND_NOISE_GLSL}
uniform float uNight, uSeconds, uHarvest;
out float vBright;
flat out float vSize;
void main() {
  vec3 p = groundPlace(aLamp.xyz);
  float px = pixelAt(p), own = landHash(ivec2(aLamp.xy * 4000.));
  // The small ones go out one by one as the night deepens, and are lit again before the dawn; not at the grape harvest.
  float late = smoothstep(.12, .75, -uSun.z), awake = aLamp.w >= .95 ? 1. : 1. - .85 * (1. - uHarvest) * smoothstep(own - .12, own + .12, late);
  // Steady, with a slight waver.
  float waver = .92 + .08 * sin(uSeconds * (1.3 + own) + own * 40.);
  float radius = .030 * sqrt(aLamp.w) / px;                      // its halo on the ground, in pixels
  vSize = clamp(radius * 2., 5., 72.);
  vBright = uNight * awake * waver * sqrt(aLamp.w) * mix(.62, 1., smoothstep(2., 7., vSize));
  gl_Position = vBright > .004 ? groundClip(p, .06) : vec4(2., 2., 2., 1.);
  gl_PointSize = vSize;
}`
// The grape harvest's lanterns: pickers' lights going to and fro along the rows, on some of the hillsides each night.
const lanternVertex = `${view}
layout(location = 0) in vec4 aWalk;     // east, north, the way along the rows (radians), how far (km)
layout(location = 1) in vec2 aWho;      // whose vineyard, and the lantern's own number
${LAND_NOISE_GLSL}
${shadow}
uniform float uNight, uSeconds, uHarvest;
uniform int uWhich;
out float vBright;
flat out float vSize;
void main() {
  float own = landHash(ivec2(aWho)), pace = uSeconds * (.0045 + .004 * own) / aWalk.w + own * 7.;
  // (Stopping a while at each end.)
  float along = smoothstep(.06, .94, abs(fract(pace) * 2. - 1.)) - .5;
  vec2 g = aWalk.xy + vec2(cos(aWalk.z), sin(aWalk.z)) * along * aWalk.w;
  vec3 p = groundPlace(vec3(g, textureLod(uLandHeight, landUV(g), 0.).r + .004));
  float out_ = step(landHash(ivec2(int(aWho.x) + 500, uWhich)), .62);
  vSize = clamp(.034 / pixelAt(p), 5., 30.);
  vBright = uNight * uHarvest * out_ * (.82 + .18 * sin(uSeconds * (2.1 + own) + own * 50.)) * .85;
  gl_Position = vBright > .004 ? groundClip(p, .06) : vec4(2., 2., 2., 1.);
  gl_PointSize = vSize;
}`
const lampFragment = `#version 300 es
precision highp float;
in float vBright;
flat in float vSize;
out vec4 fragColor;
void main() {
  vec2 q = gl_PointCoord * 2. - 1.;
  float r = length(q), px = r * vSize * .5;
  if (r > 1.) discard;
  float core = exp(-px * px * .9), halo = (1. - r) * (1. - r) * .20;
  fragColor = vec4((vec3(1., .80, .50) * core * .95 + vec3(1., .52, .18) * halo) * vBright, 0.);
}`

const VIEW = ["uForward", "uRight", "uUp", "uPlane", "uAspect", "uPanini", "uEyeZ", "uSun", "uSkyColor", "uLowColor", "uDay", "uFarSkylight", "uHeightPx", "uOne", "uLandHeight", "uNight", "uSeconds", "uFade", "uHarvest", "uWhich"]

// How far the lamps are lit (frame.day: 0 night to 1 day).
export const lampNight = day => { const t = Math.min(1, Math.max(0, (.42 - day) / .34)); return t * t * (3 - 2 * t) }

// places: the bake's JSON (its drowned road's waterline: shore, km out).
// Returns { draw(frame, { width, height, eye, seconds, bindHeights, year }), destroy() }; bindHeights: gl/land.js;
// year: sim/land-year.js.
export function createPlaces(gl, places) {
  const made = []
  const keep = (thing, free) => { made.push(() => free.call(gl, thing)); return thing }
  try {
    const build = (vertex, fragment) => {
      const prog = keep(program(gl, vertex, fragment), gl.deleteProgram)
      return { prog, U: Object.fromEntries(VIEW.map(name => [name, gl.getUniformLocation(prog, name)])) }
    }
    const roadP = build(roadVertex, roadFragment), houseP = build(houseVertex, houseFragment), lampP = build(lampVertex, lampFragment), lanternP = build(lanternVertex, lampFragment)
    const attributes = (data, sizes, { first = 0, divisor = 0 } = {}) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, keep(gl.createBuffer(), gl.deleteBuffer))
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
      const stride = sizes.reduce((a, b) => a + b) * 4
      let offset = 0
      sizes.forEach((size, k) => {
        gl.enableVertexAttribArray(first + k)
        gl.vertexAttribPointer(first + k, size, gl.FLOAT, false, stride, offset)
        if (divisor) gl.vertexAttribDivisor(first + k, divisor)
        offset += size * 4
      })
    }
    const array = fill => { const vao = keep(gl.createVertexArray(), gl.deleteVertexArray); gl.bindVertexArray(vao); fill(); gl.bindVertexArray(null); return vao }
    const ribbons = roadRibbons(places.roads)
    const roads = array(() => {
      attributes(ribbons.vertices, [4, 3])
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, keep(gl.createBuffer(), gl.deleteBuffer))
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ribbons.indices, gl.STATIC_DRAW)
    })
    const houses = array(() => { attributes(HOUSE_MESH, [3, 3]); attributes(new Float32Array(places.houses.flat()), [4, 4, 1], { first: 2, divisor: 1 }) })
    const lamps = array(() => attributes(new Float32Array(places.lamps.flat()), [LAMP]))
    const walks = places.lanterns ?? [], lanterns = array(() => attributes(new Float32Array(walks.flat()), [4, 2]))
    return {
      draw(frame, { width, height, eye, seconds = 0, bindHeights, year = null }) {
        if (!eye) return
        const night = lampNight(frame.day)
        const start = ({ prog, U }, vao) => {
          gl.useProgram(prog)
          setGroundView(gl, U, frame, width / height, eye)
          gl.uniform1f(U.uHeightPx, height)
          gl.uniform1i(U.uOne, 1)
          gl.uniform1f(U.uNight, night)
          gl.uniform1f(U.uSeconds, seconds % 36000)
          gl.uniform1f(U.uFade, places.shore)
          gl.uniform1f(U.uHarvest, year?.harvest ?? 0)
          gl.uniform1i(U.uWhich, year?.night ?? 0)
          if (U.uLandHeight) bindHeights(U.uLandHeight)
          gl.bindVertexArray(vao)
        }
        gl.enable(gl.DEPTH_TEST)
        gl.enable(gl.BLEND)
        gl.depthMask(false)
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE)
        start(roadP, roads)
        gl.drawElements(gl.TRIANGLES, ribbons.indices.length, gl.UNSIGNED_INT, 0)
        gl.depthMask(true)
        gl.disable(gl.BLEND)
        start(houseP, houses)
        gl.drawArraysInstanced(gl.TRIANGLES, 0, HOUSE_MESH.length / 6, places.houses.length)
        gl.enable(gl.BLEND)
        if (night > .004) {
          gl.depthMask(false)
          gl.blendFunc(gl.ONE, gl.ONE)
          start(lampP, lamps)
          gl.drawArrays(gl.POINTS, 0, places.lamps.length)
          if (year?.harvest > 0 && walks.length) {
            start(lanternP, lanterns)
            gl.drawArrays(gl.POINTS, 0, walks.length)
          }
          gl.depthMask(true)
        }
        gl.bindVertexArray(null)
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
        gl.disable(gl.DEPTH_TEST)
      },
      destroy() { for (const free of made.splice(0).reverse()) free() },
    }
  } catch (error) {
    for (const free of made.splice(0).reverse()) free()
    throw error
  }
}
