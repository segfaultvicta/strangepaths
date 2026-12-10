// Auroral flux tube for the surface view (phase 8 Task 3, render-map.md §2.3, §6.2, §7.2). The tube
// comes from sim/aurora.js in km, orbit frame, centred on the giant. Here it is converted to the
// observer's local frame, drawn as two additive ribbons after the scene, and its footpoints feed the
// scene's footprint glow.
//
// The look (2026-11-29, user-approved direction): each ribbon is a bundle of thin field-aligned strands that meander
// and drift on wall-clock time (at least about a pixel wide, so they hold up far away and fill out near the observer),
// over a faint diffuse glow; neighbouring strands join and part, and clumps of light drift along them. Its colour runs teal-green at the moon, violet midway, rose at the giant's poles. Bright
// pulses travel along it, from the moon toward the giant and back. The tube pinches midway, flares at the giant and
// breathes slowly. A surge adds more and faster pulses and pushes the colours toward rose, on top of its brightness.
//
// Pure helpers (observerLocal, auroraState, ribbonVertices) come first so they can be tested without
// a GL context. createAurora builds the program and buffers all-or-nothing, like the other GL layers.
import { PROJECTION_GLSL } from "./projection.js"
import { program } from "./context.js"
import { VISTA_TEXEL_GLSL } from "./surface.js"
import { cross, unit } from "../sim/maths.js"
import { moonRadius, giantRadius } from "../sim/core.js"
import { fluxTube, auroraIntensity, auroraDaylight, surgeLevel, TUBE_TEAL, TUBE_VIOLET, TUBE_ROSE, RIBBON_WIDTH_KM, TUBE_POINTS } from "../sim/aurora.js"

// Ribbon vertices: pos f32×3 @0, s f32 @12 (±1 across the ribbon), along f32 @16. 20-byte stride.
const STRIDE_FLOATS = 5
const STRIDE_BYTES = STRIDE_FLOATS * 4
// Each arc is refined by Catmull-Rom between the sim's points, so the strands follow a smooth curve where the tube bends
// tightly near the observer (its 48 straight segments showed as kinks).
export const RIBBON_SUBDIVISIONS = 4
export const RIBBON_POINTS = (TUBE_POINTS - 1) * RIBBON_SUBDIVISIONS + 1

// The ribbon's width along the tube (km): RIBBON_WIDTH_KM near the moon, flaring to RIBBON_FOOT_FLARE times that where
// it meets the giant, so the foot reads as a broad curtain landing on the pole rather than a thread 100,000 km away.
export const RIBBON_FOOT_FLARE = 10
export const ribbonWidthKm = along => {
  const t = Math.min(1, Math.max(0, (along - .35) / .65))
  return RIBBON_WIDTH_KM * (1 + (RIBBON_FOOT_FLARE - 1) * t * t * (3 - 2 * t))
}
const VERTICES_PER_ARC = RIBBON_POINTS * 2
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

export { surgeLevel }

// Everything the frame needs from the tube: intensity, the giant's centre and both arcs in local km,
// the unit local direction from the giant's centre to each footpoint (north, then south), the surge level,
// and the wall-clock seconds that drive the strands and pulses.
// The pulses: bright knots running moon to giant and back on wall-clock time, more and faster in a surge. Worked out
// here, once per frame, and handed to the shader as uPulses (on, position along the tube, width) so the ribbon and the
// footprint splash (footFlash) use one set: a CPU copy of a shader hash cannot match it, since the GPU's sin differs.
export const PULSES = 8
const pulseHash = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x) }
export function tubePulses(seconds, surge) {
  const count = 2.5 + (8 - 2.5) * surge, speed = .06 + (.2 - .06) * surge
  const out = new Float32Array(PULSES * 3)
  for (let j = 0; j < PULSES; j++) {
    const on = Math.min(1, Math.max(0, count - j))
    const x = seconds * speed * (.8 + .4 * pulseHash(j + 3)) + pulseHash(j)
    const phase = x - Math.floor(x)
    // Out and back: a triangle wave along the tube.
    out[3 * j] = on
    out[3 * j + 1] = 1 - Math.abs(2 * phase - 1)
    out[3 * j + 2] = .025 + .02 * pulseHash(j + 9)
  }
  return out
}

// How strongly a pulse is arriving at the giant's end of the tube (0 when none is near, about 1 as one lands): the
// pulses read at along = 1, a little longer than the knot. The scene flares the footprint glow with it.
export const FOOT_FLASH_SPREAD = 1.6
export function footFlash(pulses) {
  let total = 0
  for (let j = 0; j < PULSES; j++) {
    const [on, position, width] = [pulses[3 * j], pulses[3 * j + 1], pulses[3 * j + 2]]
    if (on > 0) total += on * Math.exp(-(((1 - position) / (width * FOOT_FLASH_SPREAD)) ** 2))
  }
  return Math.min(total, 1.5)
}

export function auroraState({ time, wallSeconds, frame, location, day }) {
  const tube = fluxTube(frame, time)
  const local = point => observerLocal(point, { moon: tube.moon, frame, location })
  const giant = local([0, 0, 0])
  const footDirections = [tube.footpoints.north, tube.footpoints.south].map(point => {
    const foot = local(point)
    return unit(foot.map((value, i) => value - giant[i]))
  })
  const pulses = tubePulses(wallSeconds, surgeLevel(time))
  return {
    intensity: auroraIntensity(time, wallSeconds) * auroraDaylight(day),
    giant,
    arcs: [tube.north, tube.south].map(arc => arc.map(local)),
    footDirections,
    surge: surgeLevel(time),
    seconds: wallSeconds,
    pulses,
    footFlash: footFlash(pulses),
  }
}

// The arc with RIBBON_SUBDIVISIONS - 1 Catmull-Rom points between each pair of its points (ends clamped). The original
// points are kept, at every RIBBON_SUBDIVISIONS-th index.
export function refineArc(arc) {
  const last = arc.length - 1
  const out = []
  for (let i = 0; i < last; i++) {
    const p0 = arc[Math.max(i - 1, 0)], p1 = arc[i], p2 = arc[i + 1], p3 = arc[Math.min(i + 2, last)]
    for (let k = 0; k < RIBBON_SUBDIVISIONS; k++) {
      const t = k / RIBBON_SUBDIVISIONS, t2 = t * t, t3 = t2 * t
      out.push([0, 1, 2].map(c => .5 * (2 * p1[c] + (-p0[c] + p2[c]) * t
        + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3)))
    }
  }
  out.push(arc[last])
  return out
}

// Triangle-strip vertices for each (refined) arc. Points alternate +side and -side, so each arc is one strip.
// The tangent is the one-sided difference at the ends; side = cross(tangent, P) scaled to half the width there
// (ribbonWidthKm).
export function ribbonVertices(arcs) {
  const out = new Float32Array(arcs.length * VERTICES_PER_ARC * STRIDE_FLOATS)
  arcs.map(refineArc).forEach((arc, a) => {
    const last = arc.length - 1
    arc.forEach((point, i) => {
      const before = arc[Math.max(i - 1, 0)], after = arc[Math.min(i + 1, last)]
      const run = after.map((value, k) => value - before[k])
      const runLength = Math.hypot(...run)
      const tangent = runLength > 0 ? run.map(value => value / runLength) : [0, 0, 0]
      const side = cross(tangent, point)
      const sideLength = Math.hypot(...side)
      const along = i / last
      const half = ribbonWidthKm(along) / 2 / (sideLength > 0 ? sideLength : Infinity)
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
${PROJECTION_GLSL}
void main() {
  vP = aPos; vS = aS; vAlong = aAlong;
  float w = paniniDepth(aPos);
  gl_Position = vec4(dot(aPos, uRight) / (uPlane * uAspect), dot(aPos, uUp) / uPlane, w - 2. * NEAR_KM, w);
}`

const fragmentSource = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform float uIntensity, uSeaHorizon, uGiantRadius, uVistaRowScale, uSeconds, uSurge;
uniform vec3 uGiant;
uniform ivec2 uVistaSize;
uniform sampler2D uVistaDepth;
in vec3 vP;
in float vS, vAlong;
out vec4 fragColor;
const float AURORA_GAIN = .9;
// The ribbon dissolves into the giant's cloud deck over this height (km) instead of being cut off where it meets the
// sphere: the cut showed as a hard, straight line, brightest when a pulse ran into it.
const float DECK_FEATHER_KM = 8000.;
const int STRANDS = 14;
const int PULSES = ${PULSES};
// The pulses (tubePulses): on, position along the tube, width.
uniform vec3 uPulses[PULSES];
// Colour along the tube, moon to giant: teal-green, violet, rose.
const vec3 TEAL = vec3(${TUBE_TEAL.map(value => value.toFixed(3)).join(", ")});
const vec3 VIOLET = vec3(${TUBE_VIOLET.map(value => value.toFixed(3)).join(", ")});
const vec3 ROSE = vec3(${TUBE_ROSE.map(value => value.toFixed(3)).join(", ")});

${VISTA_TEXEL_GLSL}

float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float vnoise(float x) {
  float i = floor(x), f = fract(x);
  f = f * f * (3. - 2. * f);
  return mix(hash1(i), hash1(i + 1.), f);
}

vec3 tubeColour(float along) {
  vec3 colour = mix(TEAL, VIOLET, smoothstep(.12, .5, along));
  return mix(colour, ROSE, smoothstep(.55, .92, along));
}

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

  float t = uSeconds;
  float a = vAlong;
  // Width: pinched midway, flared at the giant, breathing slowly. u runs -1..1 across the tube's current width.
  float profile = (.6 + .25 * smoothstep(.15, 0., a) + .4 * smoothstep(.55, 1., a)) * (.9 + .1 * sin(t * .37 + a * 5.));
  profile = min(profile, 1.);
  float u = vS / profile;
  if (abs(u) > 1.) discard;
  // One pixel across, in u.
  float pixel = max(fwidth(u), 1e-5);

  // Pulses: bright knots running moon to giant and back, more and faster in a surge.
  float pulse = 0.;
  for (int j = 0; j < PULSES; j++) {
    vec3 knot = uPulses[j];
    if (knot.x <= 0.) break;
    float off = (a - knot.y) / knot.z;
    pulse += knot.x * exp(-off * off);
  }

  // Strands: thin, field-aligned, wandering on wall-clock time. Neighbouring pairs join into one strand and part
  // again; each strand's width and brightness vary along it, with clumps of light drifting down it. The wander is laid
  // out over the logarithm of the distance from the observer (plus a little of along): perspective compresses depth,
  // so each doubling of distance gets the same amount of wander, and the strands near the observer, seen almost along
  // their length, curve as much as the far ones.
  float b = 1.1 * log(1. + dist / 1500.) + 2. * a;
  float strands = 0.;
  for (int i = 0; i < STRANDS; i++) {
    float fi = float(i);
    float pair = floor(fi * .5);
    float base = -.85 + 1.7 * (fi + .5) / float(STRANDS) + .06 * (hash1(fi) - .5);
    float pairBase = -.85 + 1.7 * (2. * pair + 1.) / float(STRANDS);
    // Each strand's own wander: broad sways and finer ripples, drifting over time.
    float own = base
      + .24 * (vnoise(b * (5. + 3. * hash1(fi + 1.)) + t * (.22 + .18 * hash1(fi + 2.)) + 31. * hash1(fi + 4.)) - .5)
      + .09 * (vnoise(b * (17. + 6. * hash1(fi + 3.)) - t * (.35 + .2 * hash1(fi + 11.)) + 17. * hash1(fi + 12.)) - .5);
    // The pair's shared path, and how joined the two are here and now.
    float shared = pairBase + .26 * (vnoise(b * 6. + t * .27 + pair * 13.) - .5);
    float join = smoothstep(.5, .78, vnoise(b * 3.2 + t * .12 + pair * 5.7));
    float centre = mix(own, shared, join);
    float width = max((.016 + .018 * hash1(fi + 5.)) * (.65 + .7 * vnoise(b * 11. + t * .45 + fi * 3.1)), 1.2 * pixel);
    float brightness = (.35 + .65 * hash1(fi + 6.)) * (.75 + .25 * sin(t * (.6 + .5 * hash1(fi + 7.)) + fi * 2.3));
    // Clumps of light drifting along the strand.
    brightness *= .5 + .5 * vnoise(b * 24. - t * (.9 + .5 * hash1(fi + 13.)) + fi * 7.3);
    // Strands thin out toward their ends, at different lengths.
    brightness *= smoothstep(0., .04 + .1 * hash1(fi + 8.), a) * smoothstep(1., .9 - .1 * hash1(fi + 10.), a);
    // A strand narrower than a pixel keeps its light: spread over the pixel, it dims rather than vanishing.
    float across = (u - centre) / width;
    strands += brightness * exp(-across * across) * min(1., width / (1.2 * pixel) + .35);
  }
  float diffuse = .22 * exp(-3. * u * u);
  // Everything fades out before the tube's edge, so the ribbon never shows a hard border.
  float edge = 1. - smoothstep(.72, 1., abs(u));

  // Colour along the tube; a surge pushes it toward rose, and the pulses run whiter.
  vec3 colour = tubeColour(clamp(a + .25 * uSurge * (1. - a), 0., 1.));
  vec3 lit = colour * (strands * (1. + 1.6 * pulse) + diffuse * (1. + pulse)) + mix(colour, vec3(1.), .45) * pulse * .35;
  float deck = smoothstep(0., DECK_FEATHER_KM, length(vP - uGiant) - uGiantRadius);
  fragColor = vec4(lit * edge * deck * uIntensity * smoothstep(0., .04, a) * AURORA_GAIN, 1.);
}`

const UNIFORM_NAMES = [
  "uForward", "uRight", "uUp", "uPlane", "uAspect", "uIntensity", "uSeaHorizon", "uGiantRadius", "uGiant",
  "uVistaSize", "uVistaRowScale", "uVistaDepth", "uSeconds", "uSurge", "uPulses", "uPanini",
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
      // u: { intensity, giant, arcs, surge, seconds, forward, right, up, plane, aspect, seaHorizon } in local km.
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
        gl.uniform1f(U.uPanini, u.panini ?? 0)
        gl.uniform1f(U.uSeaHorizon, u.seaHorizon)
        gl.uniform1f(U.uIntensity, u.intensity)
        gl.uniform1f(U.uSeconds, u.seconds ?? 0)
        gl.uniform1f(U.uSurge, u.surge ?? 0)
        gl.uniform3fv(U.uPulses, u.pulses ?? tubePulses(u.seconds ?? 0, u.surge ?? 0))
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
