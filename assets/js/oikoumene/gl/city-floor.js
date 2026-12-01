// Synydron's city floor (sim/city.js): the circle on the plain as a mesh with a baked texture, drawn over the scene so
// its edge and its river scratch (and later its sigil) are crisp, finer than the terrain vista resolves. Lit and hazed
// like the terrain (gl/surface.js), so it sits in the same light and air. Nothing stands between the floating gallery
// and the city, so it is drawn without a depth test, blended at its soft rim.
import { PROJECTION_GLSL } from "./projection.js"
import { program } from "./context.js"
import { cityFloorMesh, cityCircle } from "../sim/city.js"
import { moonRadius } from "../sim/core.js"
import { SHADOW_GLSL, SHADOW_UNIFORMS } from "./academy.js"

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
in vec3 vPos;
out vec4 fragColor;
${SHADOW_GLSL}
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
  vec3 col = mix(floorColour.rgb * light, uSkyColor + uLowColor * .35, haze);
  fragColor = vec4(col * alpha, alpha);
}`

const UNIFORMS = ["uForward", "uRight", "uUp", "uPlane", "uAspect", "uPanini", "uLevelZ", "uFloor", "uSun", "uSkyColor",
  "uLowColor", "uCentre", "uRadius", "uDay", "uFarSkylight", ...SHADOW_UNIFORMS]

// Returns { setTexture({ size, data }), draw(frame, { site, width, height, eye }), destroy() }. Draws only at Synydron,
// once its texture (baked in the worker) and its vista (which carries the eye's height) are in.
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
  return {
    setTexture({ size, data }) {
      if (tex) gl.deleteTexture(tex)
      tex = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, data)
      // Mipmapped and anisotropic: the floor is seen obliquely, from far off.
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      const aniso = gl.getExtension("EXT_texture_filter_anisotropic")
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
      gl.bindTexture(gl.TEXTURE_2D, null)
    },
    draw(frame, { site, width, height, eye, shadow }) {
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
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0)
      gl.bindVertexArray(null)
    },
    destroy() {
      if (tex) gl.deleteTexture(tex)
      gl.deleteBuffer(buffer)
      gl.deleteBuffer(indexBuffer)
      gl.deleteVertexArray(vao)
      gl.deleteProgram(prog)
    },
  }
}
