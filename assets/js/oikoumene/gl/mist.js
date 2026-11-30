// The low mist at Telesterion (glade step 4): a layer about a metre deep lying on the ground, a faint dark blue-violet
// of its own, lit from inside by whatever glows beneath it (the light map, sim/mist.js), broken into wisps that drift on
// wall-clock time, and a faint pale haze by day.
//
// A full-screen pass, drawn after the flowers and before the tower (premultiplied alpha: it veils what lies under it
// and adds its own light). Per pixel, the view ray's ground hit comes from the vista depth; the length of the ray inside
// the layer is the layer's depth over the sine of the ray's depression (short looking down from the tower, long at a
// grazing angle, so the mist reads as a faint veil below and thickens toward the horizon). Rays to the sky see none.
import { PROJECTION_GLSL } from "./projection.js"
import { program, texture, updateTexture, fullscreenTriangle } from "./context.js"
import { VISTA_TEXEL_GLSL } from "./surface.js"
import { LIGHT_MAP_SIZE, LIGHT_MAP_REACH_KM } from "../sim/mist.js"

export const MIST_DEPTH_KM = .001
// Optical depth per metre of path through the mist, its most opaque, and its colour by night and by day.
export const MIST_DENSITY_PER_M = .1
export const MIST_MAX_ALPHA = .8
export const MIST_NIGHT = [.07, .06, .16]
export const MIST_DAY = [.72, .76, .84]
// The light map is stored in RGBA8 as value / LIGHT_MAP_SCALE.
export const LIGHT_MAP_SCALE = .5
export const MIST_LIGHT_GAIN = 5
// The light from below is pushed away from grey by this, so the mist takes the flowers' colours.
export const MIST_LIGHT_SATURATION = 2.2

const vec3 = values => `vec3(${values.map(value => value.toFixed(3)).join(", ")})`

const vertexSource = `#version 300 es
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0., 1.); }`

const fragmentSource = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform vec2 uResolution;
uniform float uPixel, uSeconds, uNight, uDay, uVistaRowScale;
uniform vec3 uForward, uRight, uUp;
uniform ivec2 uVistaSize;
uniform sampler2D uVistaDepth;
uniform sampler2D uLightMap;
out vec4 fragColor;
const float DEPTH_KM = ${MIST_DEPTH_KM.toFixed(6)};
const float DENSITY = ${MIST_DENSITY_PER_M.toFixed(4)};
const float MAX_ALPHA = ${MIST_MAX_ALPHA.toFixed(3)};
const vec3 NIGHT = ${vec3(MIST_NIGHT)};
const vec3 DAY = ${vec3(MIST_DAY)};
const float REACH = ${LIGHT_MAP_REACH_KM.toFixed(4)};
const float LIGHT_SCALE = ${LIGHT_MAP_SCALE.toFixed(3)};
const float LIGHT_GAIN = ${MIST_LIGHT_GAIN.toFixed(3)};
const float LIGHT_SATURATION = ${MIST_LIGHT_SATURATION.toFixed(3)};

${VISTA_TEXEL_GLSL}

float mistHash(vec2 p) {
  p = fract(p * vec2(.1031, .1030));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x);
}
float mistNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(mistHash(i), mistHash(i + vec2(1, 0)), f.x), mix(mistHash(i + vec2(0, 1)), mistHash(i + vec2(1, 1)), f.x), f.y);
}

${PROJECTION_GLSL}

void main() {
  vec2 uv = (gl_FragCoord.xy - .5 * uResolution) * uPixel;
  vec3 r = paniniRay(uv);
  if (r.z >= -1e-4) discard;
  float range = texelFetch(uVistaDepth, vistaTexel(r), 0).r;
  if (range <= 0.) discard;
  float horizontal = max(length(r.xy), 1e-5);
  vec3 hit = r * (range / horizontal);
  // The path inside the layer: its depth over the sine of the depression, never past the ground.
  float path = min(DEPTH_KM / -r.z, range / horizontal);
  vec3 mid = hit - r * path * .5;

  // Wisps: slow drifting noise in metres, sampled at the middle of the path, stretched along the drift and warped so it
  // reads as strands, then given strong contrast so there are clear gaps and denser tendrils.
  vec2 m = mid.xy * 1000.;
  vec2 drift = uSeconds * vec2(.35, .2);
  vec2 along = normalize(vec2(.35, .2));
  vec2 streak = vec2(dot(m, along) / 2.6, dot(m, vec2(-along.y, along.x)));
  vec2 warp = 6. * vec2(mistNoise(m / 30. + uSeconds * .01), mistNoise(m / 30. + 13. - uSeconds * .008));
  float wisps = .55 * mistNoise((streak + warp + drift) / 11.) + .3 * mistNoise((streak - drift * 1.4) / 5. + 7.)
    + .15 * mistNoise(m / 3. + 3.);
  float strands = smoothstep(.32, .78, wisps);
  float tau = DENSITY * path * 1000. * (.12 + 2.2 * strands);
  float alpha = min(MAX_ALPHA, 1. - exp(-tau));
  if (alpha <= .002) discard;

  // Lit from inside by the glade's light below, over its own faint colour.
  vec2 cell = mid.xy / REACH * .5 + .5;
  vec3 light = all(greaterThanEqual(cell, vec2(0.))) && all(lessThanEqual(cell, vec2(1.)))
    ? texture(uLightMap, cell).rgb * LIGHT_SCALE : vec3(0.);
  float grey = dot(light, vec3(.3, .59, .11));
  light = max(vec3(0.), vec3(grey) + (light - vec3(grey)) * LIGHT_SATURATION);
  vec3 own = mix(NIGHT, DAY * .6, uDay);
  vec3 colour = own + light * LIGHT_GAIN * (.5 + .8 * strands);
  fragColor = vec4(colour * alpha, alpha);
}`

const UNIFORM_NAMES = [
  "uResolution", "uPixel", "uSeconds", "uNight", "uDay", "uVistaRowScale", "uForward", "uRight", "uUp", "uVistaSize",
  "uVistaDepth", "uLightMap", "uPanini",
]

// The light map (sim/mist.js buildLightMap, RGB floats) packed for upload.
export function packLightMap(map) {
  const out = new Uint8Array(LIGHT_MAP_SIZE * LIGHT_MAP_SIZE * 4)
  for (let i = 0; i < LIGHT_MAP_SIZE * LIGHT_MAP_SIZE; i++) {
    for (let c = 0; c < 3; c++) out[4 * i + c] = Math.min(255, Math.round(map[3 * i + c] / LIGHT_MAP_SCALE * 255))
    out[4 * i + 3] = 255
  }
  return out
}

// vistaDepth() returns the scene's vista state. setLightMap(map), draw(frame, u), destroy().
export function createMist(gl, { vistaDepth }) {
  const built = []
  try {
    const prog = program(gl, vertexSource, fragmentSource)
    built.push(() => gl.deleteProgram(prog))
    const vao = fullscreenTriangle(gl)
    built.push(() => gl.deleteVertexArray(vao))
    const lightMap = texture(gl, {
      width: LIGHT_MAP_SIZE, height: LIGHT_MAP_SIZE, internalFormat: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE,
      data: new Uint8Array(LIGHT_MAP_SIZE * LIGHT_MAP_SIZE * 4),
    })
    built.push(() => gl.deleteTexture(lightMap))
    const U = Object.fromEntries(UNIFORM_NAMES.map(name => [name, gl.getUniformLocation(prog, name)]))
    gl.useProgram(prog)
    gl.uniform1i(U.uVistaDepth, 0)
    gl.uniform1i(U.uLightMap, 1)

    return {
      setLightMap(map) {
        updateTexture(gl, lightMap, { width: LIGHT_MAP_SIZE, height: LIGHT_MAP_SIZE, format: gl.RGBA, type: gl.UNSIGNED_BYTE, data: packLightMap(map) })
      },
      // frame: the surface frame; u: { site, seconds, width, height }.
      draw(frame, u) {
        if (u.site !== "pole") return
        const vista = vistaDepth()
        gl.useProgram(prog)
        gl.bindVertexArray(vao)
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
        gl.uniform2f(U.uResolution, u.width, u.height)
        gl.uniform1f(U.uPixel, frame.pixel)
        gl.uniform1f(U.uSeconds, u.seconds)
        gl.uniform1f(U.uNight, frame.floralNight)
        gl.uniform1f(U.uDay, frame.day)
        gl.uniform3fv(U.uForward, frame.forward)
        gl.uniform3fv(U.uRight, frame.right)
        gl.uniform3fv(U.uUp, frame.up)
        gl.uniform1f(U.uPanini, frame.panini ?? 0)
        gl.uniform2i(U.uVistaSize, vista.size[0], vista.size[1])
        gl.uniform1f(U.uVistaRowScale, vista.rowScale)
        gl.activeTexture(gl.TEXTURE0)
        gl.bindTexture(gl.TEXTURE_2D, vista.texture)
        gl.activeTexture(gl.TEXTURE1)
        gl.bindTexture(gl.TEXTURE_2D, lightMap)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        gl.activeTexture(gl.TEXTURE0)
        gl.bindVertexArray(null)
      },
      destroy() {
        gl.deleteTexture(lightMap)
        gl.deleteVertexArray(vao)
        gl.deleteProgram(prog)
      },
    }
  } catch (error) {
    for (const release of built.reverse()) {
      try { release() } catch (releaseError) { console.error(releaseError) }
    }
    throw error
  }
}
