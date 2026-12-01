// The Teratourgeion's park trees as meshes (sim/park.js): cypresses, umbrella pines and their shadows on the lawn,
// drawn after the scene with the depth buffer for tree-behind-tree (only the tower stands in front of them). Shadows
// are discs on the lawn moved away from the sun by the caster's height, drawn first without depth.
import { PROJECTION_GLSL } from "./projection.js"
import { program } from "./context.js"
import { parkTreeMesh } from "../sim/park.js"
import { TOWER, EYE_KM } from "../sim/shrine.js"

const NEAR_KM = .0003

const vertexSource = `#version 300 es
precision highp float;
uniform vec3 uForward, uRight, uUp, uSun;
uniform float uPlane, uAspect;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aLocal;
layout(location = 3) in float aShadow;
out vec3 vNormal;
out vec3 vLocal;
${PROJECTION_GLSL}
void main() {
  vec3 p = aPos;
  // Shadows: from the trunk's foot along the ground away from the sun, the far side stretched by the caster's height
  // (no further than four times it), the side toward the sun kept at the foot.
  if (aLocal.z > 2.5 && aLocal.z < 3.5) {
    vec2 away = -uSun.xy / max(length(uSun.xy), 1e-4);
    float reach = length(uSun.xy) / max(uSun.z, .25) * aShadow;
    float k = aLocal.x < .5 ? .5 : clamp(dot(aNormal.xy, away) * .5 + .5, 0., 1.);
    p.xy += away * reach * k;
  }
  vNormal = aNormal;
  vLocal = aLocal;
  float w = paniniDepth(p);
  gl_Position = vec4(dot(p, uRight) / (uPlane * uAspect), dot(p, uUp) / uPlane, w - 2. * ${NEAR_KM}, w);
}`

const fragmentSource = `#version 300 es
precision highp float;
uniform vec3 uSun;
uniform float uDay;
uniform int uPass;   // 0 the shadows, 1 the trees
in vec3 vNormal;
in vec3 vLocal;
out vec4 fragColor;
float hash(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  float kind = vLocal.z;
  float sunUp = smoothstep(-.03, .05, uSun.z);
  bool isShadow = kind > 2.5 && kind < 3.5;
  if (isShadow != (uPass == 0)) discard;
  if (isShadow) {
    // A shadow on the lawn, softer at its edge, only by day.
    fragColor = vec4(0., 0., 0., .42 * uDay * sunUp * (1. - smoothstep(.6, 1., vLocal.x)));
    return;
  }
  vec3 n = normalize(vNormal);
  float night = 1. - smoothstep(0., .3, uDay);
  if (kind > 3.5) {
    // The gate pylons: polished black stone (a little of the sky in it), a gold band below the top stage, gold-edged
    // steps; the lantern glowing warm by night.
    float zM = vLocal.y;
    vec3 stone = vec3(.03, .028, .034) * (.4 + .6 * uDay) + vec3(.12, .15, .2) * .25 * uDay * (.3 + .7 * max(n.z, 0.));
    float sunlit = max(0., dot(n, uSun)) * sunUp;
    vec3 gold = vec3(.72, .58, .3) * (.25 + .9 * sunlit) * (.3 + .7 * uDay);
    float band = step(10.2, zM) * step(zM, 10.9) + step(1.05, zM) * step(zM, 1.2) + step(13.35, zM) * step(zM, 13.5);
    float edge = step(abs(vLocal.x), 3.6) * (1. - step(abs(vLocal.x), 3.2)) * step(zM, 11.5) * 0.;
    vec3 colour = mix(stone + vec3(.05) * sunlit * uDay, gold, max(band, edge));
    if (kind > 4.5) colour = mix(vec3(.02) + gold * .3, vec3(1., .82, .5) * 1.3, night);
    fragColor = vec4(colour, 1.);
    return;
  }
  vec3 albedo = kind < .5 ? vec3(.13, .24, .12) : (kind < 1.5 ? vec3(.2, .3, .13) : vec3(.3, .19, .13));
  // Leafy texture: clumps over the crown, darker hollows between.
  float leafy = kind < 1.5 ? .6 + .55 * noise(vLocal.xy * .9) * (.6 + .4 * noise(vLocal.xy * 2.6 + 3.)) : .85 + .3 * noise(vLocal.xy * vec2(1., .3));
  // A pine's underside falls into its own shade.
  if (kind > .5 && kind < 1.5) albedo *= mix(.45, 1., smoothstep(-.4, .3, n.z));
  float diffuse = max(0., dot(n, uSun)) * sunUp;
  // Brighter where the light reaches the tops, the sunlit side warmer.
  float light = .16 + .4 * uDay * (.55 + .45 * max(n.z, 0.)) + .6 * uDay * diffuse;
  light = mix(light, .05 + .05 * max(n.z, 0.), night);
  fragColor = vec4(albedo * leafy * light + vec3(1., .58, .26) * .015 * night * (1. - max(n.z, 0.)), 1.);
}`

const UNIFORMS = ["uForward", "uRight", "uUp", "uSun", "uPlane", "uAspect", "uPanini", "uDay", "uPass"]

// Returns { draw(frame, { site, width, height }), destroy() }; draws only at the Teratourgeion.
export function createParkTrees(gl) {
  const prog = program(gl, vertexSource, fragmentSource)
  const U = Object.fromEntries(UNIFORMS.map(name => [name, gl.getUniformLocation(prog, name)]))
  const mesh = parkTreeMesh(-(TOWER.floorKm + EYE_KM))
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
  attribute(2, mesh.local, 3)
  attribute(3, mesh.shadowHeight, 1)
  const indexBuffer = gl.createBuffer()
  buffers.push(indexBuffer)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW)
  gl.bindVertexArray(null)
  const count = mesh.indices.length
  return {
    draw(frame, { site, width, height }) {
      if (site !== "far") return
      gl.useProgram(prog)
      gl.bindVertexArray(vao)
      gl.uniform3fv(U.uForward, frame.forward)
      gl.uniform3fv(U.uRight, frame.right)
      gl.uniform3fv(U.uUp, frame.up)
      gl.uniform3fv(U.uSun, frame.sun)
      gl.uniform1f(U.uPlane, frame.plane)
      gl.uniform1f(U.uAspect, width / height)
      gl.uniform1f(U.uPanini, frame.panini ?? 0)
      gl.uniform1f(U.uDay, frame.day)
      // Shadows first (blended, no depth), then the trees with depth.
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.uniform1i(U.uPass, 0)
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0)
      gl.uniform1i(U.uPass, 1)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.enable(gl.DEPTH_TEST)
      gl.depthFunc(gl.LESS)
      gl.disable(gl.BLEND)
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0)
      gl.disable(gl.DEPTH_TEST)
      gl.enable(gl.BLEND)
      gl.bindVertexArray(null)
    },
    destroy() {
      for (const buffer of buffers) gl.deleteBuffer(buffer)
      gl.deleteVertexArray(vao)
      gl.deleteProgram(prog)
    },
  }
}
