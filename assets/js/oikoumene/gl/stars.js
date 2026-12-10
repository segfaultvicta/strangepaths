// Star layer for the surface view: background dots, then named stars (sprites from the atlas).
// The named-star program is copied from observatory.js line 89 and rewritten as GLSL ES 3.00,
// with three changes from render-map.md §1.2, §7 and the plan's Task 6: pinhole projection
// instead of the fisheye, a horizon cull, and a fixed constellation brightness of 2.
import { PROJECTION_GLSL } from "./projection.js"
import { program, texture } from "./context.js"

const CORNERS = [[-1, -1], [1, -1], [-1, 1], [-1, 1], [1, -1], [1, 1]]
const NAMED_FLOATS = 12 // 48-byte stride
const BACKGROUND_STRIDE = 16

// Named-star size scale (uScale). The observatory's formula is dpr × min(W, H) / 900 × 0.72 × sqrt(90 / fov)
// with W, H in CSS pixels. `viewport` is already device pixels (CSS × dpr), so dpr is folded in there
// and must not be multiplied again: the device-pixel scale doubles exactly once between DPR 1 and 2.
export function namedStarScale(viewport, fieldOfViewDeg) {
  return Math.min(viewport[0], viewport[1]) / 900 * 0.72 * Math.sqrt(90 / fieldOfViewDeg)
}

// Column-major 3×3 from a celestial-to-local transform. Each column is the image of a basis vector.
export function starMatrix(toLocal) {
  const matrix = new Float32Array(9)
  for (let column = 0; column < 3; column++) {
    const basis = [0, 0, 0]
    basis[column] = 1
    matrix.set(toLocal(basis), 3 * column)
  }
  return matrix
}

// Six vertices per star: pos@0, col@12, radius@24, intensity@28, group@32 (always 0), corner@36, sprite@44.
export function namedStarVertices(stars) {
  const vertices = new Float32Array(stars.length * CORNERS.length * NAMED_FLOATS)
  stars.forEach((star, index) => {
    CORNERS.forEach((corner, k) => {
      const at = (index * CORNERS.length + k) * NAMED_FLOATS
      vertices.set([...star.direction, ...star.colour, star.radius, star.intensity, 0, ...corner, star.sprite], at)
    })
  })
  return vertices
}

// The background palette padded to the eight vec3 entries of uPalette.
export function paletteUniform(palette) {
  const values = new Float32Array(24)
  palette.slice(0, 8).forEach((colour, i) => values.set(colour, 3 * i))
  return values
}

// Tuning: named stars (constellation figures, Auxanyr, the jaguar's markers). Size scales the sprite;
// brightness scales the light. Both match /observatory (size 1, constellationBrightness 2).
export const NAMED_STAR_SIZE = 1
export const NAMED_STAR_BRIGHTNESS = 2

export const namedVertexSource = `#version 300 es
precision highp float;
uniform mat3 uStarMatrix;
uniform vec3 uForward, uRight, uUp;
uniform float uPlane, uAspect, uSeaHorizon, uVisibility, uScale;
uniform vec2 uViewport;
in vec3 aPos, aCol;
in float aRadius, aIntensity, aSprite;
in vec2 aCorner;
out vec3 vColour;
out float vLight;
out vec2 vAtlasUV;
const float CONSTELLATION_BRIGHTNESS = ${NAMED_STAR_BRIGHTNESS.toFixed(3)};
const float NAMED_STAR_SIZE = ${NAMED_STAR_SIZE.toFixed(3)};
${PROJECTION_GLSL}
void main() {
  vec3 d = uStarMatrix * aPos;
  float z = paniniDepth(d);
  float zs = max(z, 1e-6);
  vec2 clipXY = vec2(dot(d, uRight), dot(d, uUp)) / zs / (uPlane * vec2(uAspect, 1.));
  float rawSize = aRadius * uScale * 2.5 * NAMED_STAR_SIZE;
  float size = sqrt(rawSize * rawSize + 7.0 * 7.0);
  gl_Position = vec4(clipXY + aCorner * size * 2. / uViewport, 0., 1.);
  if (z <= 0. || d.z <= uSeaHorizon) gl_Position = vec4(2., 2., 2., 1.);
  vec2 cell = vec2(mod(aSprite, 4.), floor(aSprite / 4.));
  vAtlasUV = (cell + (aCorner * .5 + .5) * .992 + .004) / 4.;
  vColour = aCol;
  vLight = 2.5 * aIntensity * rawSize * rawSize / (size * size) * CONSTELLATION_BRIGHTNESS * uVisibility;
}`

const namedFragmentSource = `#version 300 es
precision highp float;
uniform sampler2D uStarAtlas;
in vec3 vColour;
in float vLight;
in vec2 vAtlasUV;
out vec4 fragColor;
void main() {
  vec3 profile = texture(uStarAtlas, vAtlasUV).rgb;
  vec3 coreColour = mix(vColour, vec3(1.), .58);
  vec3 energy = profile.r * coreColour + (profile.g + profile.b) * vColour;
  fragColor = vec4(energy * vLight, 1.);
}`

// Background records are 16 bytes: pos f32×3 @0, radius×100 u8 @12, (paletteIndex << 5) | q u8 @13.
const backgroundVertexSource = `#version 300 es
precision highp float;
uniform mat3 uStarMatrix;
uniform vec3 uForward, uRight, uUp;
uniform vec3 uPalette[8];
uniform float uPlane, uAspect, uSeaHorizon, uVisibility, uDpr;
in vec3 aPos;
in float aRadius100, aPacked;
out vec3 vColour;
${PROJECTION_GLSL}
void main() {
  vec3 d = uStarMatrix * aPos;
  float z = paniniDepth(d);
  if (z <= 0. || d.z <= uSeaHorizon) {
    gl_Position = vec4(2., 2., 2., 1.);
    gl_PointSize = 1.;
    vColour = vec3(0.);
    return;
  }
  gl_Position = vec4(vec2(dot(d, uRight), dot(d, uUp)) / z / (uPlane * vec2(uAspect, 1.)), 0., 1.);
  gl_PointSize = max(1., aRadius100 / 100. * uDpr * .9);
  float paletteIndex = clamp(floor(aPacked / 32.), 0., 7.);
  float intensity = .25 + .75 * mod(aPacked, 32.) / 31.;
  vColour = uPalette[int(paletteIndex)] * intensity * .6 * uVisibility;
}`

const backgroundFragmentSource = `#version 300 es
precision highp float;
in vec3 vColour;
out vec4 fragColor;
void main() {
  float soft = 1. - smoothstep(.35, .5, length(gl_PointCoord - .5));
  fragColor = vec4(vColour * soft, 1.);
}`

const COMMON_UNIFORMS = ["uStarMatrix", "uForward", "uRight", "uUp", "uPlane", "uAspect", "uSeaHorizon", "uVisibility"]

export function createStars(gl, { sky, background, starAtlasImage }) {
  // All-or-nothing: each object is recorded as it is made, so a failure part-way releases exactly what exists.
  const built = []
  try {
    return buildStars(gl, { sky, background, starAtlasImage }, built)
  } catch (error) {
    for (const release of built.reverse()) {
      try { release() } catch (releaseError) { console.error(releaseError) }
    }
    throw error
  }
}

function buildStars(gl, { sky, background, starAtlasImage }, built) {
  const named = program(gl, namedVertexSource, namedFragmentSource)
  built.push(() => gl.deleteProgram(named))
  const backdrop = program(gl, backgroundVertexSource, backgroundFragmentSource)
  built.push(() => gl.deleteProgram(backdrop))
  const uniforms = new Map()
  const location = (prog, name) => {
    const key = `${prog === named ? "n" : "b"}:${name}`
    if (!uniforms.has(key)) uniforms.set(key, gl.getUniformLocation(prog, name))
    return uniforms.get(key)
  }

  const atlas = texture(gl, {
    width: starAtlasImage.width, height: starAtlasImage.height,
    internalFormat: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, data: starAtlasImage.data,
  })
  built.push(() => gl.deleteTexture(atlas))

  const namedCount = sky.stars.length * 6
  const namedBuffer = gl.createBuffer()
  built.push(() => gl.deleteBuffer(namedBuffer))
  gl.bindBuffer(gl.ARRAY_BUFFER, namedBuffer)
  gl.bufferData(gl.ARRAY_BUFFER, namedStarVertices(sky.stars), gl.STATIC_DRAW)
  const namedVao = gl.createVertexArray()
  built.push(() => gl.deleteVertexArray(namedVao))
  gl.bindVertexArray(namedVao)
  gl.bindBuffer(gl.ARRAY_BUFFER, namedBuffer)
  for (const [name, size, offset] of [["aPos", 3, 0], ["aCol", 3, 12], ["aRadius", 1, 24], ["aIntensity", 1, 28], ["aCorner", 2, 36], ["aSprite", 1, 44]]) {
    const index = gl.getAttribLocation(named, name)
    gl.enableVertexAttribArray(index)
    gl.vertexAttribPointer(index, size, gl.FLOAT, false, 48, offset)
  }

  const backgroundBuffer = gl.createBuffer()
  built.push(() => gl.deleteBuffer(backgroundBuffer))
  gl.bindBuffer(gl.ARRAY_BUFFER, backgroundBuffer)
  gl.bufferData(gl.ARRAY_BUFFER, background, gl.STATIC_DRAW)
  const backgroundVao = gl.createVertexArray()
  built.push(() => gl.deleteVertexArray(backgroundVao))
  gl.bindVertexArray(backgroundVao)
  gl.bindBuffer(gl.ARRAY_BUFFER, backgroundBuffer)
  const aPos = gl.getAttribLocation(backdrop, "aPos")
  gl.enableVertexAttribArray(aPos)
  gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, BACKGROUND_STRIDE, 0)
  const aRadius100 = gl.getAttribLocation(backdrop, "aRadius100")
  gl.enableVertexAttribArray(aRadius100)
  gl.vertexAttribPointer(aRadius100, 1, gl.UNSIGNED_BYTE, false, BACKGROUND_STRIDE, 12)
  const aPacked = gl.getAttribLocation(backdrop, "aPacked")
  gl.enableVertexAttribArray(aPacked)
  gl.vertexAttribPointer(aPacked, 1, gl.UNSIGNED_BYTE, false, BACKGROUND_STRIDE, 13)
  gl.bindVertexArray(null)

  gl.useProgram(backdrop)
  gl.uniform3fv(location(backdrop, "uPalette"), paletteUniform(sky.background.palette))
  gl.useProgram(named)
  gl.uniform1i(location(named, "uStarAtlas"), 0)

  function setCommon(prog, u) {
    gl.uniformMatrix3fv(location(prog, "uStarMatrix"), false, u.starMatrix)
    gl.uniform3fv(location(prog, "uForward"), u.forward)
    gl.uniform3fv(location(prog, "uRight"), u.right)
    gl.uniform3fv(location(prog, "uUp"), u.up)
    gl.uniform1f(location(prog, "uPlane"), u.plane)
    gl.uniform1f(location(prog, "uAspect"), u.aspect)
    gl.uniform1f(location(prog, "uPanini"), u.panini ?? 0)
    gl.uniform1f(location(prog, "uSeaHorizon"), u.seaHorizon)
    gl.uniform1f(location(prog, "uVisibility"), u.visibility)
  }

  return {
    draw(u) {
      if (!(u.visibility > 0)) return
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE)

      gl.useProgram(backdrop)
      gl.bindVertexArray(backgroundVao)
      setCommon(backdrop, u)
      gl.uniform1f(location(backdrop, "uDpr"), u.dpr)
      gl.drawArrays(gl.POINTS, 0, sky.background.count)

      gl.useProgram(named)
      gl.bindVertexArray(namedVao)
      setCommon(named, u)
      gl.uniform2f(location(named, "uViewport"), u.viewport[0], u.viewport[1])
      gl.uniform1f(location(named, "uScale"), namedStarScale(u.viewport, u.fieldOfViewDeg))
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, atlas)
      gl.drawArrays(gl.TRIANGLES, 0, namedCount)

      gl.bindVertexArray(null)
    },
    destroy() {
      gl.deleteVertexArray(namedVao)
      gl.deleteVertexArray(backgroundVao)
      gl.deleteBuffer(namedBuffer)
      gl.deleteBuffer(backgroundBuffer)
      gl.deleteTexture(atlas)
      gl.deleteProgram(named)
      gl.deleteProgram(backdrop)
    },
  }
}
