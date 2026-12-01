// Synydron's academy (sim/city.js academyMesh): its spires, obelisks and rosettes of buildings as one mesh standing on
// the city floor, drawn after the floor with the depth buffer (building behind building). Deco materials by kind and
// the tessellation's tone, lit and hazed like the terrain (gl/surface.js), so it sits in the same light and air.
import { PROJECTION_GLSL } from "./projection.js"
import { program } from "./context.js"
import { academyMesh, cityCircle } from "../sim/city.js"
import { moonRadius } from "../sim/core.js"

// The near plane (km). Nothing of the city is nearer than about 7 km from the floating gallery; a near plane of 0.3 m
// (the park trees') left the depth buffer about 6 m of resolution out there, and stacked setbacks z-fought (a shimmer
// on movement). At 1 km it is millimetres.
const NEAR_KM = 1

// Cast shadows (2026-12-01; the user wanted them to judge the city's breathing room): the academy rendered once from
// the sun into a depth texture (SHADOW_SIZE², an orthographic view along the sunlight over a square SHADOW_EXTENT km
// either side of the city's centre, SHADOW_DEPTH km deep either way), redrawn only when the sun or the eye moves, and
// read by the buildings and the city floor (gl/city-floor.js) with SHADOW_GLSL. 4096 over 8.4 km: about 2 m a texel.
const SHADOW_SIZE = 4096
const SHADOW_EXTENT = 4.25
const SHADOW_DEPTH = 6
// The light-space lookup, softened over four hardware-filtered taps. p is in the eye's frame (km); n its normal.
export const SHADOW_GLSL = `
uniform highp sampler2DShadow uShadowMap;
uniform vec3 uShadowCentre, uShadowRight, uShadowUp, uShadowForward;
uniform float uShadowOn;
float sunShadow(vec3 p, vec3 n) {
  if (uShadowOn < .5) return 1.;
  vec3 q = p - uShadowCentre + n * .0015;
  vec3 s = vec3(dot(q, uShadowRight) / ${SHADOW_EXTENT.toFixed(2)}, dot(q, uShadowUp) / ${SHADOW_EXTENT.toFixed(2)}, dot(q, uShadowForward) / ${SHADOW_DEPTH.toFixed(1)}) * .5 + .5;
  if (any(lessThan(s.xy, vec2(0.))) || any(greaterThan(s.xy, vec2(1.)))) return 1.;
  float texel = 1. / ${SHADOW_SIZE.toFixed(1)};
  float ref = s.z - .0004;
  return .25 * (texture(uShadowMap, vec3(s.xy + vec2(-.6, -.6) * texel, ref)) + texture(uShadowMap, vec3(s.xy + vec2(.6, -.6) * texel, ref))
    + texture(uShadowMap, vec3(s.xy + vec2(-.6, .6) * texel, ref)) + texture(uShadowMap, vec3(s.xy + vec2(.6, .6) * texel, ref)));
}`
export const SHADOW_UNIFORMS = ["uShadowMap", "uShadowCentre", "uShadowRight", "uShadowUp", "uShadowForward", "uShadowOn"]

// The building's place relative to the eye (on the city floor, falling with the moon's curve), shared by both passes.
const PLACE_GLSL = `vec3 place(vec3 a) { return vec3(a.xy, uLevelZ + a.z - dot(a.xy, a.xy) / ${(2 * moonRadius).toFixed(1)}); }`

const shadowVertexSource = `#version 300 es
precision highp float;
uniform float uLevelZ;
uniform vec3 uShadowCentre, uShadowRight, uShadowUp, uShadowForward;
layout(location = 0) in vec3 aPos;
${PLACE_GLSL}
void main() {
  vec3 q = place(aPos) - uShadowCentre;
  gl_Position = vec4(dot(q, uShadowRight) / ${SHADOW_EXTENT.toFixed(2)}, dot(q, uShadowUp) / ${SHADOW_EXTENT.toFixed(2)}, dot(q, uShadowForward) / ${SHADOW_DEPTH.toFixed(1)}, 1.);
}`
const shadowFragmentSource = `#version 300 es
precision highp float;
out vec4 fragColor;
void main() { fragColor = vec4(1.); }`

const vertexSource = `#version 300 es
precision highp float;
uniform vec3 uForward, uRight, uUp;
uniform float uPlane, uAspect, uLevelZ;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in float aKind;
out vec3 vPos;
out vec3 vNormal;
flat out float vKind;
${PROJECTION_GLSL}
${PLACE_GLSL}
void main() {
  // On the city floor (its level relative to the eye, falling away with the moon's curve).
  vec3 p = place(aPos);
  vPos = p;
  vNormal = aNormal;
  vKind = aKind;
  float w = paniniDepth(p);
  gl_Position = vec4(dot(p, uRight) / (uPlane * uAspect), dot(p, uUp) / uPlane, w - 2. * ${NEAR_KM.toFixed(4)}, w);
}`

const fragmentSource = `#version 300 es
precision highp float;
uniform vec3 uSun, uSkyColor, uLowColor;
uniform float uDay, uFarSkylight;
in vec3 vPos;
in vec3 vNormal;
flat in float vKind;
out vec4 fragColor;
${SHADOW_GLSL}
void main() {
  vec3 n = normalize(vNormal);
  // kind (0 spire, 1 obelisk, 2 rosette core, 3 petal, 4 tower, 5 gold spiral, 6 confluence) + 10·tone + 100 on a crown (sim/city.js academyMesh).
  float crown = step(99.5, vKind);
  float rest = vKind - 100. * crown;
  float tone = floor(rest / 10. + .01);
  float kind = rest - 10. * tone;
  bool roof = n.z > .5;
  // Deco materials: obsidian spires, bronze obelisks, dark stone walls; roofs glazed lapis, verdigris or ivory by the
  // tessellation's three colours; gold crowns and landmark tops.
  vec3 wall = kind < .5 ? vec3(.055, .055, .07) : kind < 1.5 ? vec3(.36, .24, .13) : kind > 5.5 ? vec3(.12, .1, .16) : kind > 3.5 ? vec3(.3, .25, .33) : vec3(.2, .18, .22) * (1. + .08 * tone);
  vec3 glaze = tone < .5 ? vec3(.15, .26, .62) : tone < 1.5 ? vec3(.24, .55, .47) : vec3(.9, .86, .75);
  if (kind > 2.5 && kind < 3.5) glaze *= .85;
  vec3 gold = vec3(.85, .66, .3);
  float golden = max(max(crown, roof && kind < 1.5 ? 1. : 0.), kind > 4.5 && kind < 5.5 ? 1. : 0.);
  vec3 albedo = golden > .5 ? gold : roof ? glaze : wall;
  float sunUp = smoothstep(-.03, .05, uSun.z);
  float shade = sunShadow(vPos, n);
  float diffuse = max(0., dot(n, uSun)) * sunUp * shade;
  // Walls see less of the sky than roofs.
  float sky = n.z > .5 ? 1. : .72;
  float depth = length(vPos);
  float skylight = .24 * uDay * smoothstep(18., 82., depth) + uFarSkylight;
  float light = .14 + .38 * uDay * sky + .46 * uDay * diffuse + skylight;
  float haze = (1. - exp(-depth * .009)) * (.24 + .32 * uDay);
  vec3 col = albedo * light;
  // Polish: obsidian mirrors the sky a little; gold and glaze catch the sun.
  vec3 toEye = -normalize(vPos);
  float glint = pow(max(0., dot(reflect(-uSun, n), toEye)), golden > .5 ? 12. : 40.) * sunUp * uDay * shade;
  col += (golden > .5 ? gold * 1.2 : vec3(.5)) * glint * (golden > .5 ? .8 : (roof ? .25 : (kind < .5 ? .5 : .1)));
  if (kind < .5 && !roof) col += uSkyColor * .18 * uDay;
  fragColor = vec4(mix(col, uSkyColor + uLowColor * .35, haze), 1.);
}`

const UNIFORMS = ["uForward", "uRight", "uUp", "uPlane", "uAspect", "uPanini", "uLevelZ", "uSun", "uSkyColor", "uLowColor",
  "uDay", "uFarSkylight", ...SHADOW_UNIFORMS]

// The sunlight's frame: the city's centre on its floor (eye frame, km) and three axes, the last along the light.
function lightFrame(sun, centre) {
  const forward = [-sun[0], -sun[1], -sun[2]]
  const up0 = Math.abs(forward[2]) > .999 ? [0, 1, 0] : [0, 0, 1]
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const unit = v => { const l = Math.hypot(...v); return v.map(x => x / l) }
  const right = unit(cross(forward, up0)), up = cross(right, forward)
  return { centre, right, up, forward }
}

// Returns { prepare(frame, view), bindShadow(gl, U, unit), draw(frame, view), destroy() }, view being { site, width,
// height, eye }; draws only at Synydron, once its vista (which carries the eye's height) is in. prepare (before the
// city floor) redraws the shadow map when the sun or the eye has moved; bindShadow sets SHADOW_GLSL's uniforms on
// another program (gl/city-floor.js).
export function createAcademy(gl, key = "near") {
  const prog = program(gl, vertexSource, fragmentSource)
  const U = Object.fromEntries(UNIFORMS.map(name => [name, gl.getUniformLocation(prog, name)]))
  const shadowProg = program(gl, shadowVertexSource, shadowFragmentSource)
  const SU = Object.fromEntries(["uLevelZ", "uShadowCentre", "uShadowRight", "uShadowUp", "uShadowForward"].map(name => [name, gl.getUniformLocation(shadowProg, name)]))
  const shadowMap = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, shadowMap)
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW_SIZE, SHADOW_SIZE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL)
  gl.bindTexture(gl.TEXTURE_2D, null)
  const shadowBuffer = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowBuffer)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowMap, 0)
  gl.drawBuffers([gl.NONE])
  gl.readBuffer(gl.NONE)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  const circle = cityCircle(key)
  let light = null, lightKey = "", shadowOn = false
  const mesh = academyMesh(key)
  const vao = gl.createVertexArray()
  const buffers = []
  gl.bindVertexArray(vao)
  const attribute = (location, data, size) => {
    const buffer = gl.createBuffer()
    buffers.push(buffer)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0)
  }
  attribute(0, mesh.positions, 3)
  attribute(1, mesh.normals, 3)
  attribute(2, mesh.kinds, 1)
  const indexBuffer = gl.createBuffer()
  buffers.push(indexBuffer)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW)
  gl.bindVertexArray(null)
  const count = mesh.indices.length
  const bindShadow = (glx, V, unit) => {
    glx.activeTexture(glx.TEXTURE0 + unit)
    glx.bindTexture(glx.TEXTURE_2D, shadowMap)
    glx.uniform1i(V.uShadowMap, unit)
    glx.uniform1f(V.uShadowOn, shadowOn && light ? 1 : 0)
    if (light) {
      glx.uniform3fv(V.uShadowCentre, light.centre)
      glx.uniform3fv(V.uShadowRight, light.right)
      glx.uniform3fv(V.uShadowUp, light.up)
      glx.uniform3fv(V.uShadowForward, light.forward)
    }
  }
  return {
    bindShadow,
    prepare(frame, { site, width, height, eye }) {
      if (site !== key || eye === undefined) return
      shadowOn = frame.sun[2] > .02
      if (!shadowOn) return
      const levelZ = eye.level - eye.height
      const lk = frame.sun.map(v => v.toFixed(4)).join() + levelZ.toFixed(5)
      if (lk === lightKey) return
      lightKey = lk
      light = lightFrame(frame.sun, [circle.east, circle.north, levelZ - (circle.east ** 2 + circle.north ** 2) / (2 * moonRadius)])
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadowBuffer)
      gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.enable(gl.DEPTH_TEST)
      gl.depthFunc(gl.LESS)
      gl.disable(gl.BLEND)
      gl.enable(gl.POLYGON_OFFSET_FILL)
      gl.polygonOffset(2, 4)
      gl.useProgram(shadowProg)
      gl.uniform1f(SU.uLevelZ, levelZ)
      gl.uniform3fv(SU.uShadowCentre, light.centre)
      gl.uniform3fv(SU.uShadowRight, light.right)
      gl.uniform3fv(SU.uShadowUp, light.up)
      gl.uniform3fv(SU.uShadowForward, light.forward)
      gl.bindVertexArray(vao)
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0)
      gl.bindVertexArray(null)
      gl.disable(gl.POLYGON_OFFSET_FILL)
      gl.disable(gl.DEPTH_TEST)
      gl.enable(gl.BLEND)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, width, height)
    },
    draw(frame, { site, width, height, eye }) {
      if (site !== key || eye === undefined) return
      gl.useProgram(prog)
      bindShadow(gl, U, 1)
      gl.bindVertexArray(vao)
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
      gl.uniform1f(U.uDay, frame.day)
      gl.uniform1f(U.uFarSkylight, frame.farSkylight)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.enable(gl.DEPTH_TEST)
      gl.depthFunc(gl.LESS)
      gl.disable(gl.BLEND)
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0)
      gl.disable(gl.DEPTH_TEST)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.bindVertexArray(null)
    },
    destroy() {
      gl.deleteFramebuffer(shadowBuffer)
      gl.deleteTexture(shadowMap)
      gl.deleteProgram(shadowProg)
      for (const buffer of buffers) gl.deleteBuffer(buffer)
      gl.deleteVertexArray(vao)
      gl.deleteProgram(prog)
    },
  }
}
