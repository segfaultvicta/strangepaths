// Auroral flux tube for the surface view (phase 8 Task 3, render-map.md §2.3, §6.2, §7.2). The tube
// comes from sim/aurora.js in km, orbit frame, centred on the giant. Here it is converted to the
// observer's local frame, drawn as two additive ribbons after the scene, and its footpoints feed the
// scene's footprint glow.
//
// Pure helpers (observerLocal, auroraState, ribbonVertices) come first so they can be tested without
// a GL context. createAurora builds the program and buffers all-or-nothing, like the other GL layers.
import { program } from "./context.js"
import { VISTA_TEXEL_GLSL } from "./surface.js"
import { cross, unit } from "../sim/maths.js"
import { moonRadius, giantRadius } from "../sim/core.js"
import { fluxTube, auroraIntensity, auroraDaylight, AURORA_COLOR, RIBBON_WIDTH_KM, TUBE_POINTS } from "../sim/aurora.js"

// Ribbon vertices: pos f32×3 @0, s f32 @12 (±1 across the ribbon), along f32 @16. 20-byte stride.
const STRIDE_FLOATS = 5
const STRIDE_BYTES = STRIDE_FLOATS * 4
const VERTICES_PER_ARC = TUBE_POINTS * 2
// Below this the tube is not drawn at all (render-map / phase 8 Task 3).
const INTENSITY_FLOOR = .001
const GIANT_RADIUS_KM = giantRadius

// A point in the orbit frame (km, giant-centred) to the observer's local frame (km). The moon's centre
// is `moon` (giant to moon, km). The observer stands on the moon's surface at the zenith, height km up.
export function observerLocal(point, { moon, frame, location }) {
  const offset = moonRadius + location.height
  const relative = frame.toBody(point.map((value, i) => value - moon[i]))
  return location.local(relative.map((value, i) => value - offset * location.zenith[i]))
}

// Everything the frame needs from the tube: intensity, the giant's centre and both arcs in local km,
// and the unit local direction from the giant's centre to each footpoint (north, then south).
export function auroraState({ time, wallSeconds, frame, location, day }) {
  const tube = fluxTube(frame, time)
  const local = point => observerLocal(point, { moon: tube.moon, frame, location })
  const giant = local([0, 0, 0])
  const footDirections = [tube.footpoints.north, tube.footpoints.south].map(point => {
    const foot = local(point)
    return unit(foot.map((value, i) => value - giant[i]))
  })
  return {
    intensity: auroraIntensity(time, wallSeconds) * auroraDaylight(day),
    giant,
    arcs: [tube.north, tube.south].map(arc => arc.map(local)),
    footDirections,
  }
}

// Triangle-strip vertices for each arc. Points alternate +side and -side, so each arc is one strip.
// The tangent is the one-sided difference at the ends; side = cross(tangent, P) scaled to half the width.
export function ribbonVertices(arcs) {
  const out = new Float32Array(arcs.length * VERTICES_PER_ARC * STRIDE_FLOATS)
  arcs.forEach((arc, a) => {
    const last = arc.length - 1
    arc.forEach((point, i) => {
      const before = arc[Math.max(i - 1, 0)], after = arc[Math.min(i + 1, last)]
      const run = after.map((value, k) => value - before[k])
      const runLength = Math.hypot(...run)
      const tangent = runLength > 0 ? run.map(value => value / runLength) : [0, 0, 0]
      const side = cross(tangent, point)
      const sideLength = Math.hypot(...side)
      const half = RIBBON_WIDTH_KM / 2 / (sideLength > 0 ? sideLength : Infinity)
      const along = i / last
      const base = (a * VERTICES_PER_ARC + 2 * i) * STRIDE_FLOATS
      for (let k = 0; k < 3; k++) {
        out[base + k] = point[k] + side[k] * half
        out[base + STRIDE_FLOATS + k] = point[k] - side[k] * half
      }
      out[base + 3] = 1
      out[base + 4] = along
      out[base + STRIDE_FLOATS + 3] = -1
      out[base + STRIDE_FLOATS + 4] = along
    })
  })
  return out
}

const vertexSource = `#version 300 es
precision highp float;
uniform vec3 uForward, uRight, uUp;
uniform float uPlane, uAspect;
in vec3 aPos;
in float aS, aAlong;
out vec3 vP;
out float vS, vAlong;
// Pinhole projection in homogeneous form, so the GPU clips at the near plane (0.5 km): the observer
// is inside the tube's root.
const float NEAR_KM = .5;
void main() {
  vP = aPos; vS = aS; vAlong = aAlong;
  float w = dot(aPos, uForward);
  gl_Position = vec4(dot(aPos, uRight) / (uPlane * uAspect), dot(aPos, uUp) / uPlane, w - 2. * NEAR_KM, w);
}`

const fragmentSource = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform float uIntensity, uSeaHorizon, uGiantRadius, uVistaRowScale;
uniform vec3 uGiant;
uniform ivec2 uVistaSize;
uniform sampler2D uVistaDepth;
in vec3 vP;
in float vS, vAlong;
out vec4 fragColor;
const vec3 AURORA_COLOR = vec3(${AURORA_COLOR.map(value => value.toFixed(3)).join(", ")});
const float AURORA_GAIN = .9;

${VISTA_TEXEL_GLSL}

void main() {
  float dist = length(vP);
  vec3 ray = vP / dist;
  // Horizon cut (render-map §7.2).
  if (ray.z <= uSeaHorizon) discard;
  // Terrain in front: the vista depth at this ray's cell (handoff 969–975). Depth 0 is no hit.
  float terrain = texelFetch(uVistaDepth, vistaTexel(ray), 0).r;
  if (terrain > 0. && terrain < dist) discard;
  // The giant in front: the near intersection of the ray with the giant's sphere.
  float along = dot(ray, uGiant);
  vec3 offAxis = uGiant - along * ray;
  float h2 = dot(offAxis, offAxis), r2 = uGiantRadius * uGiantRadius;
  if (h2 < r2) {
    float enter = along - sqrt(r2 - h2);
    if (enter > 0. && enter < dist - 1.) discard;
  }
  fragColor = vec4(AURORA_COLOR * uIntensity * exp(-3. * vS * vS) * smoothstep(0., .04, vAlong) * AURORA_GAIN, 1.);
}`

const UNIFORM_NAMES = [
  "uForward", "uRight", "uUp", "uPlane", "uAspect", "uIntensity", "uSeaHorizon", "uGiantRadius", "uGiant",
  "uVistaSize", "uVistaRowScale", "uVistaDepth",
]

// vistaDepth() returns the scene's vista state { texture, size, rowScale } at draw time.
export function createAurora(gl, { vistaDepth }) {
  const built = []
  try {
    const prog = program(gl, vertexSource, fragmentSource)
    built.push(() => gl.deleteProgram(prog))
    const U = Object.fromEntries(UNIFORM_NAMES.map(name => [name, gl.getUniformLocation(prog, name)]))
    const vao = gl.createVertexArray()
    built.push(() => gl.deleteVertexArray(vao))
    const buffer = gl.createBuffer()
    built.push(() => gl.deleteBuffer(buffer))

    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, arcBytes(), gl.DYNAMIC_DRAW)
    for (const [name, size, offset] of [["aPos", 3, 0], ["aS", 1, 12], ["aAlong", 1, 16]]) {
      const index = gl.getAttribLocation(prog, name)
      gl.enableVertexAttribArray(index)
      gl.vertexAttribPointer(index, size, gl.FLOAT, false, STRIDE_BYTES, offset)
    }
    gl.bindVertexArray(null)
    gl.useProgram(prog)
    gl.uniform1i(U.uVistaDepth, 0)

    return {
      // u: { intensity, giant, arcs, forward, right, up, plane, aspect, seaHorizon } in local km.
      draw(u) {
        if (!(u.intensity >= INTENSITY_FLOOR)) return
        const vista = vistaDepth()
        gl.useProgram(prog)
        gl.bindVertexArray(vao)
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, ribbonVertices(u.arcs))
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.ONE, gl.ONE)
        gl.uniform3fv(U.uForward, u.forward)
        gl.uniform3fv(U.uRight, u.right)
        gl.uniform3fv(U.uUp, u.up)
        gl.uniform1f(U.uPlane, u.plane)
        gl.uniform1f(U.uAspect, u.aspect)
        gl.uniform1f(U.uSeaHorizon, u.seaHorizon)
        gl.uniform1f(U.uIntensity, u.intensity)
        gl.uniform1f(U.uGiantRadius, GIANT_RADIUS_KM)
        gl.uniform3fv(U.uGiant, u.giant)
        gl.uniform2i(U.uVistaSize, vista.size[0], vista.size[1])
        gl.uniform1f(U.uVistaRowScale, vista.rowScale)
        gl.activeTexture(gl.TEXTURE0)
        gl.bindTexture(gl.TEXTURE_2D, vista.texture)
        for (let arc = 0; arc < u.arcs.length; arc++) {
          gl.drawArrays(gl.TRIANGLE_STRIP, arc * VERTICES_PER_ARC, VERTICES_PER_ARC)
        }
        // The scene's blend state, which the next frame's first pass expects (stars set their own).
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
        gl.bindVertexArray(null)
      },
      destroy() {
        gl.deleteVertexArray(vao)
        gl.deleteBuffer(buffer)
        gl.deleteProgram(prog)
      },
    }
  } catch (error) {
    // Release what was built, in reverse, so a failed build leaves no GL object behind.
    for (const release of built.reverse()) {
      try {
        release()
      } catch (releaseError) {
        console.error(releaseError)
      }
    }
    throw error
  }
}

function arcBytes() {
  return 2 * VERTICES_PER_ARC * STRIDE_BYTES
}
