// The Teratourgeion's land as a real surface (2026-12-13, user's choice: Wadi Rum): the site's own terrain (sim/terrain.js
// makeTerrainSampler, with Wadi Rum's jebels from sim/wadi.js) as a mesh round the observer from FIRST_KM out, drawn
// over the scene's ground right after the scene, with sandstone materials. Where the vista shows the mountain (material
// 3), or a tower stands nearer, it gives way to the scene; on the mountain itself it isn't drawn (the city lives there).
import { program } from "./context.js"
import { PROJECTION_GLSL, paniniDepth } from "./projection.js"
import { LAND_PLACE_GLSL, LAND_NOISE_GLSL, LAND_LIGHT_GLSL, setGroundView } from "./land.js"
import { VISTA_TEXEL_GLSL } from "./surface.js"
import { makeTerrainSampler } from "../sim/terrain.js"
import { surfaceTerrainStyles } from "../sim/sites.js"

const SECTORS = 48, SECTOR_COLUMNS = 32, RINGS = 560, FIRST_KM = .24, LAST_KM = 545
const ring = k => FIRST_KM * (LAST_KM / FIRST_KM) ** (k / RINGS)
const f = v => v.toFixed(5)
const rad = Math.PI / 180

// One sector's points: east, north, height, and the jebels' share (the sampler's rise; -1 where not drawn).
function sectorPoints(sample, sector) {
  const out = new Float32Array((SECTOR_COLUMNS + 1) * (RINGS + 1) * 4), columns = SECTORS * SECTOR_COLUMNS
  let o = 0
  for (let column = 0; column <= SECTOR_COLUMNS; column++) {
    const b = (sector * SECTOR_COLUMNS + column) % columns / columns * 2 * Math.PI, s = Math.sin(b), c = Math.cos(b)
    for (let k = 0; k <= RINGS; k++) {
      const r = ring(k), point = sample(r * s, r * c)
      out[o++] = r * s; out[o++] = r * c; out[o++] = point.height; out[o++] = point.volcanic > .02 || point.way > 0 || point.wayKerb > 0 || point.park > .5 ? -1 : point.wadiRise ?? 0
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
function sectorsInView(frame, aspect) {
  const limit = frame.plane * aspect * 1.04, seen = new Uint8Array(SECTORS)
  for (let sector = 0; sector < SECTORS; sector++) {
    let left = false, right = false, within = false
    for (const side of [0, 1]) for (const r of [.3, 1, 2, 4, 10, 25, 60, 150, 340]) for (const z of [-.5, 0, 2, 6]) {
      const b = (sector + side) / SECTORS * 2 * Math.PI, p = [r * Math.sin(b), r * Math.cos(b), z - r * r / 12742]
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
out float vRise;
${PROJECTION_GLSL}
${LAND_PLACE_GLSL}
void main() {
  vPos = groundPlace(aPos.xyz);
  vGround = aPos.xyz;
  vRise = aPos.w;
  float w = paniniDepth(vPos);
  gl_Position = vec4(dot(vPos, uRight) / (uPlane * uAspect), dot(vPos, uUp) / uPlane, w - .1, w);
}`

const towers = surfaceTerrainStyles.far.towers
const fragmentSource = (reach, size) => `#version 300 es
precision highp float;
precision highp int;
uniform vec3 uSun, uSkyColor, uLowColor;
uniform float uDay, uFarSkylight, uVistaRowScale;
uniform int uOne;
uniform ivec2 uVistaSize;
uniform highp sampler2D uRelief;
uniform sampler2D uVistaDepth, uVistaColor;
in vec3 vPos;
in vec3 vGround;
in float vRise;
out vec4 fragColor;
${LAND_NOISE_GLSL}
${LAND_LIGHT_GLSL}
${VISTA_TEXEL_GLSL}
const float REACH = ${f(reach)}, TEXEL = ${f(2 * reach / size)};
float reliefAt(vec2 p) { return textureLod(uRelief, vec2(p.x + REACH, REACH - p.y) / (2. * REACH), 0.).r; }
// The towers ([east, north, half-width at the foot, top above the eye]): where one stands nearer than this ground.
const int TOWERS = ${towers.length};
const vec4 TOWER[${towers.length}] = vec4[${towers.length}](${towers.map(([b, r, h, half]) => `vec4(${f(r * Math.sin(b * rad))}, ${f(r * Math.cos(b * rad))}, ${f(half)}, ${f(h)})`).join(", ")});
bool towerInFront(vec3 ray, float distance) {
  vec2 flat_ = ray.xy;
  float flatLength = max(length(flat_), 1e-5);
  for (int k = 0; k < TOWERS * uOne; k++) {
    vec4 t = TOWER[k];
    float along = dot(t.xy, flat_) / (flatLength * flatLength);
    if (along <= 0.) continue;
    float across = length(t.xy - flat_ * along);
    // (A square shaft turned any way: within its foot's half-diagonal, a little less up high where it narrows.)
    float at = along * length(ray), up = ray.z * along;
    // (Above its foot: rays down past it to the ground before it aren't in its way.)
    if (across < t.z * 1.15 && at < distance && up < t.w && up > -.05) return true;
  }
  return false;
}
// How much of the sun clears the jebels toward it.
float jebelShadow(vec3 g) {
  if (uSun.z < -.03 || uDay <= 0.) return 0.;
  vec2 ahead = uSun.xy / max(length(uSun.xy), 1e-4);
  float rise = uSun.z / max(length(uSun.xy), 1e-4), clear = 1., t = .08, here = reliefAt(g.xy);
  for (int i = 0; i < 22 * uOne; i++) {
    float ground = reliefAt(g.xy + ahead * t);
    clear = min(clear, (here + .01 + rise * t - ground) / (.03 + t * .04) + .5);
    if (clear <= 0. || t > 60.) break;
    t *= 1.3;
  }
  return clamp(clear, 0., 1.);
}
void main() {
  if (vRise < -.5) discard;
  vec3 ray = normalize(vPos);
  float depth = length(vPos);
  // The mountain (the vista's material 3) nearer than this ground: the scene's.
  ivec2 vt = vistaTexel(ray);
  int material = int(texelFetch(uVistaColor, vt, 0).a * 255. + .5) & 7;
  if (material == 3 && texelFetch(uVistaDepth, vt, 0).r < depth * 1.02) discard;
  if (false && towerInFront(ray, depth)) discard;
  vec2 p = vGround.xy;
  float rise = clamp(vRise, 0., 1.);
  float px = max(length(fwidth(p)), 1e-5);
  // The normal from the jebels' relief (the floor's own slope is gentle), over a step no finer than the map or a pixel.
  float span = max(TEXEL, depth * .0012);
  float hx = (reliefAt(p + vec2(span, 0.)) - reliefAt(p - vec2(span, 0.))) * rise;
  float hy = (reliefAt(p + vec2(0., span)) - reliefAt(p - vec2(0., span))) * rise;
  vec2 slopeAt = vec2(hx, hy) / (2. * span);
  vec3 n = normalize(vec3(-slopeAt, 1.));
  float relief = reliefAt(p) * rise, slope = 1. - n.z;
  float grain = landNoise(p / .4) * .6 + landNoise(p / 2.) * .4;
  // Sand: orange-red, paler on the open floor, with drifts.
  vec3 sand = mix(vec3(.50, .25, .16), vec3(.58, .31, .19), landNoise(p / 6.)) * (.92 + .16 * grain);
  // Sandstone: pink-orange, banded by its beds, dark desert varnish streaking down the faces; granite (darker, purplish)
  // at the jebels' feet.
  vec2 fall = length(slopeAt) > 1e-4 ? normalize(slopeAt) : vec2(0., 1.), across = vec2(-fall.y, fall.x);
  float beds = sin(relief * 38. + landNoise(p / 3.) * 2.) * .5 + .5;
  vec3 stone = mix(vec3(.52, .28, .21), vec3(.64, .38, .28), beds) * (.88 + .24 * grain);
  float streaks = 0.;
  float fine = 1. - smoothstep(.04, .15, px);
  if (slope > .2 && fine > .01) {
    vec2 cell = p / 1.5 - .5, base = floor(cell), t = cell - base;
    t = t * t * (3. - 2. * t);
    for (int k = 0; k < 4 * uOne; k++) {
      vec2 c = base + vec2(k & 1, k >> 1);
      float w = ((k & 1) == 1 ? t.x : 1. - t.x) * ((k >> 1) == 1 ? t.y : 1. - t.y);
      vec2 local = p - (c + .5) * 1.5;
      vec2 q = vec2(dot(local, across), dot(local, fall)) + vec2(landHash(ivec2(c)), landHash(ivec2(c) + ivec2(5, 9))) * 40.;
      streaks += w * smoothstep(.55, .75, landNoise(vec2(q.x / .12, q.y / 1.4)));
    }
    streaks = mix(.15, streaks, fine);
  } else streaks = .15;
  float steep = smoothstep(.25, .55, slope);
  stone = mix(stone, vec3(.20, .13, .11), streaks * steep * .75);
  vec3 granite = vec3(.40, .28, .27) * (.85 + .3 * grain);
  stone = mix(stone, granite, (1. - smoothstep(.3, .7, relief)) * steep * .8);
  // Sand lies on the floor and banks up the cliffs' feet in ramps; rock where it is steep.
  float onRock = smoothstep(.12, .3, slope + .1 * (grain - .5)) * smoothstep(.08, .25, relief);
  vec3 colour = mix(sand, stone, onRock);
  float lit = max(0., dot(n, normalize(uSun))) * jebelShadow(vec3(p, relief));
  vec3 lighted = landLight(colour, lit, .55 + .45 * n.z, depth);
  fragColor = vec4(mix(lighted, uSkyColor + uLowColor * .35, (1. - exp(-depth * .006)) * (.2 + .25 * uDay)), 1.);
}`

const UNIFORMS = ["uForward", "uRight", "uUp", "uPlane", "uAspect", "uPanini", "uEyeZ", "uSun", "uSkyColor", "uLowColor", "uDay", "uFarSkylight", "uOne", "uRelief", "uVistaDepth", "uVistaColor", "uVistaSize", "uVistaRowScale"]
const RELIEF_UNIT = 0, VISTA_UNIT = 1, VISTA_COLOR_UNIT = 2

// Returns { setLand(maps), pump(), ready, draw(frame, { site, width, height, eye, vista }), destroy() }. maps: the page's
// maps with `wadi` (sim/wadi.js decodeWadi). The mesh goes up over several frames (pump).
export function createWadiLand(gl) {
  const made = []
  const keep = (thing, free) => { made.push(() => free.call(gl, thing)); return thing }
  let prog = null, U = null, vao = null, points = null, relief = null, steps = [], ready = false
  const floatLinear = !!gl.getExtension("OES_texture_float_linear")
  return {
    get ready() { return ready },
    setLand(maps) {
      const sample = makeTerrainSampler("far", maps), wadi = maps.wadi
      steps = [
        () => {
          prog = keep(program(gl, vertexSource, fragmentSource(wadi.reach, wadi.size)), gl.deleteProgram)
          U = Object.fromEntries(UNIFORMS.map(name => [name, gl.getUniformLocation(prog, name)]))
          vao = keep(gl.createVertexArray(), gl.deleteVertexArray)
          points = keep(gl.createBuffer(), gl.deleteBuffer)
          const indices = keep(gl.createBuffer(), gl.deleteBuffer)
          gl.bindVertexArray(vao)
          gl.bindBuffer(gl.ARRAY_BUFFER, points)
          gl.bufferData(gl.ARRAY_BUFFER, SECTORS * (SECTOR_COLUMNS + 1) * (RINGS + 1) * 16, gl.STATIC_DRAW)
          gl.enableVertexAttribArray(0)
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices)
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, sectorIndices(), gl.STATIC_DRAW)
          gl.bindVertexArray(null)
          relief = keep(gl.createTexture(), gl.deleteTexture)
          gl.bindTexture(gl.TEXTURE_2D, relief)
          gl.texStorage2D(gl.TEXTURE_2D, 1, floatLinear ? gl.R32F : gl.R16F, wadi.size, wadi.size)
          for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
          gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, wadi.size, wadi.size, gl.RED, gl.FLOAT, wadi.relief)
        },
        ...Array.from({ length: SECTORS }, (_, sector) => () => {
          gl.bindBuffer(gl.ARRAY_BUFFER, points)
          gl.bufferSubData(gl.ARRAY_BUFFER, sector * (SECTOR_COLUMNS + 1) * (RINGS + 1) * 16, sectorPoints(sample, sector))
          gl.bindBuffer(gl.ARRAY_BUFFER, null)
        }),
        () => { ready = true },
      ]
    },
    pump() {
      const step = steps.shift()
      if (!step) return false
      gl.activeTexture(gl.TEXTURE0)
      step()
      gl.bindTexture(gl.TEXTURE_2D, null)
      return ready && !steps.length
    },
    draw(frame, { site, width, height, eye, vista }) {
      if (!ready || !eye || !vista || site !== "far") return
      gl.useProgram(prog)
      gl.disable(gl.BLEND)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.enable(gl.DEPTH_TEST)
      gl.activeTexture(gl.TEXTURE0 + RELIEF_UNIT); gl.bindTexture(gl.TEXTURE_2D, relief)
      gl.activeTexture(gl.TEXTURE0 + VISTA_UNIT); gl.bindTexture(gl.TEXTURE_2D, vista.texture)
      gl.activeTexture(gl.TEXTURE0 + VISTA_COLOR_UNIT); gl.bindTexture(gl.TEXTURE_2D, vista.color)
      gl.activeTexture(gl.TEXTURE0)
      gl.uniform1i(U.uRelief, RELIEF_UNIT); gl.uniform1i(U.uVistaDepth, VISTA_UNIT); gl.uniform1i(U.uVistaColor, VISTA_COLOR_UNIT)
      gl.uniform2i(U.uVistaSize, vista.size[0], vista.size[1])
      gl.uniform1f(U.uVistaRowScale, vista.rowScale)
      gl.uniform1i(U.uOne, 1)
      setGroundView(gl, U, frame, width / height, eye)
      gl.bindVertexArray(vao)
      gl.bindBuffer(gl.ARRAY_BUFFER, points)
      const stride = 16, sectorBytes = (SECTOR_COLUMNS + 1) * (RINGS + 1) * stride
      for (const sector of sectorsInView(frame, width / height)) {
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
