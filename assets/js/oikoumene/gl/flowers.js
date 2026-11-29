// Telesterion Long Night flowers, drawn in WebGL. Two passes share one instance buffer, drawn in this order,
// both additive:
//   pool (PASS_POOL): a faint soft pool of the flower's colour on the ground, flat on the ground plane;
//   petals (PASS_PETALS): the flower itself, an analytic petal shape with a saturated colour, a tight bloom, a
//     small hot centre and a wide faint halo, drawn as a screen-space ellipse (see below).
//
// The petal is a screen-space billboard, not a quad on the ground. Its radius in device pixels is the flower's
// size over its depth (so DPR is counted once, through the pixel size). Its minor axis is squashed by the sine of
// the view's depression of the flower, clamped to FLOWER_MIN_ASPECT, so a flower below the observer is round and a
// distant one is a flat ellipse, never thinner than the minimum. The minor axis points along the screen projection
// of local up, so the ellipse lies flat even when the camera rolls or tilts toward the horizon. Because the shape is
// built from its own radius, no sliver is possible.
//
// Occlusion is once per flower, in the vertex shader, against the vista depth along its base ray (the VISTA_TEXEL_GLSL
// lookup), feathered over OCCLUSION_FEATHER_KM. A flower whose petal projects below DOT_PX_HIGH device pixels blends
// into a round, screen-aligned glow dot.
//
// Crowding: each flower carries its crowd (the number of flowers inside its pool radius). The wide halo is weighted
// most, so dense patches keep their colour and only the small centre approaches white.
//
// Drawn after the aurora: the aurora is the sky backdrop and the flowers are the nearest lit elements. Both passes are
// additive, so the order changes only how overlapping glow sums.
//
// flowerInstances() is pure and testable without a GL context. createFlowers builds all-or-nothing.
import { program } from "./context.js"
import { VISTA_TEXEL_GLSL } from "./surface.js"
import { POOL_RADIUS_KM, FLOWER_MIN_ASPECT } from "../sim/flowers.js"

// Petal shape and colour.
export const PETAL_GAIN = 1.8
// Colour is pushed from its grey by this, so a petal reads as colour, not as a pastel.
export const SATURATION = 1.5
// The tight bloom falls off within about 1.2 petal radii.
export const BLOOM_GAIN = .55
export const BLOOM_FALLOFF = 2.5
// The wide faint halo.
export const HALO_GAIN = .25
export const HALO_FALLOFF = .9
// The small hot centre.
export const CENTRE_GAIN = 1.2
export const CENTRE_FALLOFF = 30
// Quad half-width in petal radii: the halo reaches about 2.6 radii.
export const QUAD_HALO = 2.6
// Smallest drawn half-width in device pixels, so distant petals stay visible as points.
export const MIN_PIXELS = 1.5
// Largest petal radius in device pixels. A flower close to the eye would otherwise fill the screen; the 2D overlay this
// replaced capped its petals at 18 pixels.
export const MAX_PETAL_PX = 24
// A petal whose radius is below DOT_PX_HIGH device pixels blends into a glow dot of DOT_RADIUS_PX half-width (a full
// dot below DOT_PX_LOW).
export const DOT_PX_LOW = 2
export const DOT_PX_HIGH = 3
export const DOT_RADIUS_PX = 7
export const DOT_GAIN = .9
export const DOT_FALLOFF = 4
// The ground pool: a soft disc of the flower's colour, faint on purpose so dense patches never wash the ground. Its
// gain once a distant pool has become a dot.
export const POOL_GAIN = .06
export const POOL_DOT_GAIN = .5
// Crowding exponents: a flower's weight is crowd^-exponent. 0 ignores the crowd; 1 makes the summed weight of a
// crowd about one flower.
export const POOL_CROWDING = .6
export const PETAL_CROWDING = .5
export const BLOOM_CROWDING = .5
export const HALO_CROWDING = 1
export const CENTRE_CROWDING = .5
// Near clip for the flower quads (km, 0.3 m).
export const NEAR_KM = .0003
// Flowers sit on the terrain, so the occlusion test allows this much slack (km, 1.7 m).
export const OCCLUSION_TOLERANCE_KM = .0017
// The occlusion test fades over this further depth band (km, 1.5 m), so vista texel steps blend instead of cutting.
export const OCCLUSION_FEATHER_KM = .0015
// Below this night strength the flowers are not drawn at all.
export const NIGHT_FLOOR = .005

export const PASS_PETALS = 0
export const PASS_POOL = 1
// Drawn in this order: pools under the petals.
const PASS_ORDER = [PASS_POOL, PASS_PETALS]

// Per instance, 11 floats (44-byte stride): centre xyz @0, base @12, size @16 (petal radius, km), colour rgb (0–1) @20,
// phase @32, petals @36, crowd @40.
const INSTANCE_FLOATS = 11
const STRIDE_BYTES = INSTANCE_FLOATS * 4
// [attribute location, components, byte offset]
const INSTANCE_ATTRIBUTES = [[1, 3, 0], [2, 1, 12], [3, 1, 16], [4, 3, 20], [5, 1, 32], [6, 1, 36], [7, 1, 40]]

// The petal's screen-space shape, as the vertex shader computes it (the same maths, for tests in Node). Returns the
// head's depth, the petal radius in device pixels, the squash (the minor axis as a fraction of the major), the unit
// screen direction of the minor axis, and the dot blend. `pixel` is frame.pixel, so DPR is counted once.
export function petalShape({ centre, size, pixel, forward, right, up }) {
  const depth = Math.max(dot3(centre, forward), NEAR_KM)
  const petalPx = Math.min(size / (depth * pixel), MAX_PETAL_PX)
  const length = Math.max(Math.hypot(...centre), NEAR_KM)
  const squash = Math.min(1, Math.max(FLOWER_MIN_ASPECT, -centre[2] / length))
  const [mx, my] = [right[2], up[2]]
  const minorLength = Math.hypot(mx, my)
  const minorDir = minorLength > 1e-4 ? [mx / minorLength, my / minorLength] : [0, 1]
  const dotness = 1 - smoothstep(DOT_PX_LOW, DOT_PX_HIGH, petalPx)
  return { depth, petalPx, squash, minorDir, majorDir: [-minorDir[1], minorDir[0]], dotness }
}

const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const smoothstep = (edge0, edge1, x) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

// One row per flower, in the layout above.
export function flowerInstances(meadow) {
  const out = new Float32Array(meadow.flowers.length * INSTANCE_FLOATS)
  meadow.flowers.forEach((flower, i) => {
    const base = i * INSTANCE_FLOATS
    out.set(flower.position, base)
    out[base + 3] = flower.base
    out[base + 4] = flower.size
    out[base + 5] = flower.color[0] / 255
    out[base + 6] = flower.color[1] / 255
    out[base + 7] = flower.color[2] / 255
    out[base + 8] = flower.phase
    out[base + 9] = flower.petals
    out[base + 10] = flower.crowd
  })
  return out
}

const vertexSource = `#version 300 es
precision highp float;
precision highp int;
uniform vec3 uForward, uRight, uUp;
uniform float uPlane, uAspect, uPixel, uNight, uSeconds, uVistaRowScale;
uniform ivec2 uVistaSize;
uniform sampler2D uVistaDepth;
uniform int uPass;
layout(location = 0) in vec2 aQuadCorner;
layout(location = 1) in vec3 aCenter;
layout(location = 2) in float aBase;
layout(location = 3) in float aSize;
layout(location = 4) in vec3 aColor;
layout(location = 5) in float aPhase;
layout(location = 6) in float aPetals;
layout(location = 7) in float aCrowd;
out vec2 vLocal;
out vec2 vDotLocal;
out float vDot;
out vec3 vColor;
out float vIntensity;
out float vPetals;
out float vRotation;
out float vCrowd;
out float vVisible;
out float vRange;
const float NEAR_KM = ${NEAR_KM};
const float QUAD_HALO = ${QUAD_HALO};
const float MIN_PIXELS = ${MIN_PIXELS};
const float MAX_PETAL_PX = ${MAX_PETAL_PX.toFixed(3)};
const float POOL_RADIUS = ${POOL_RADIUS_KM};
const float OCCLUSION_TOLERANCE = ${OCCLUSION_TOLERANCE_KM};
const float OCCLUSION_FEATHER = ${OCCLUSION_FEATHER_KM};
const float DOT_PX_LOW = ${DOT_PX_LOW.toFixed(3)};
const float DOT_PX_HIGH = ${DOT_PX_HIGH.toFixed(3)};
const float DOT_RADIUS_PX = ${DOT_RADIUS_PX.toFixed(3)};
const float FLOWER_MIN_ASPECT = ${FLOWER_MIN_ASPECT.toFixed(4)};

${VISTA_TEXEL_GLSL}

void main() {
  // Occlusion of the whole flower: the vista depth along its base ray is the horizontal range of the ground there
  // (0 is no hit). Land in front hides it, fading over a feather band.
  float baseRange = length(aCenter.xy);
  float terrain = texelFetch(uVistaDepth, vistaTexel(normalize(vec3(aCenter.xy, aBase))), 0).r;
  float gap = baseRange - terrain - OCCLUSION_TOLERANCE;
  vVisible = terrain > 0. ? 1. - smoothstep(0., OCCLUSION_FEATHER, gap) : 1.;
  vRange = baseRange;

  // The head's depth along the view, and its position on the screen as NDC (x, y) divided by depth.
  float depth = max(dot(aCenter, uForward), NEAR_KM);
  vec2 headNdc = vec2(dot(aCenter, uRight) / (uPlane * uAspect), dot(aCenter, uUp) / uPlane) / depth;
  // NDC per device pixel: one pixel is uPixel / plane in NDC height and uPixel / (plane · aspect) in NDC width.
  vec2 ndcPerPixel = uPixel * vec2(1. / (uPlane * uAspect), 1. / uPlane);
  // The flower's radius in device pixels: its size over its depth (one pixel spans uPixel · depth of km).
  float petalPx = min(aSize / (depth * uPixel), MAX_PETAL_PX);

  vec4 clip;
  vec2 offsetPx;
  vDotLocal = aQuadCorner;
  if (uPass == ${PASS_PETALS}) {
    // The screen-space ellipse. Its minor axis is the screen projection of local up; the squash is the sine of the
    // depression of the view ray to the flower, clamped to FLOWER_MIN_ASPECT.
    float sinDepression = clamp(-aCenter.z / max(length(aCenter), NEAR_KM), FLOWER_MIN_ASPECT, 1.);
    vec2 minorDir = vec2(uRight.z, uUp.z);
    float minorLength = length(minorDir);
    minorDir = minorLength > 1e-4 ? minorDir / minorLength : vec2(0., 1.);
    vec2 majorDir = vec2(-minorDir.y, minorDir.x);
    float majorPx = max(QUAD_HALO * petalPx, MIN_PIXELS);
    float minorPx = majorPx * sinDepression;
    vec2 ellipsePx = majorDir * (aQuadCorner.x * majorPx) + minorDir * (aQuadCorner.y * minorPx);
    // Dot blend: below DOT_PX_HIGH the petal becomes a round, unsquashed glow of DOT_RADIUS_PX.
    vDot = 1. - smoothstep(DOT_PX_LOW, DOT_PX_HIGH, petalPx);
    offsetPx = mix(ellipsePx, aQuadCorner * DOT_RADIUS_PX, vDot);
    // Local coordinates in petal radii, unsquashed: the fragment's petal shape is drawn in these, and the vertex
    // stretch makes it an ellipse on the screen.
    vLocal = aQuadCorner * (majorPx / petalPx);
  } else {
    // The pool: flat on the ground, under the flower. Its quad lies in the horizontal plane, with the second axis
    // toward the observer; a distant pool becomes a dot.
    vec3 centre = aCenter;
    centre.z = aBase;
    float horizontalLength = length(centre.xy);
    vec3 horizontal = horizontalLength > 0. ? vec3(-centre.xy / horizontalLength, 0.) : vec3(0., -1., 0.);
    vec3 axisA = vec3(-horizontal.y, horizontal.x, 0.);
    vec3 p = centre + POOL_RADIUS * (aQuadCorner.x * axisA + aQuadCorner.y * horizontal);
    float w = dot(p, uForward);
    vec4 worldClip = vec4(dot(p, uRight) / (uPlane * uAspect), dot(p, uUp) / uPlane, w - 2. * NEAR_KM, w);
    float poolPx = POOL_RADIUS / (depth * uPixel);
    vDot = 1. - smoothstep(DOT_PX_LOW, DOT_PX_HIGH, poolPx);
    vec4 dotClip = vec4((headNdc + aQuadCorner * DOT_RADIUS_PX * ndcPerPixel) * depth, depth - 2. * NEAR_KM, depth);
    clip = mix(worldClip, dotClip, vDot);
    offsetPx = vec2(0.);
    vLocal = aQuadCorner;
  }
  if (uPass == ${PASS_PETALS}) {
    vec2 ndc = headNdc + offsetPx * ndcPerPixel;
    clip = vec4(ndc * depth, depth - 2. * NEAR_KM, depth);
  }
  gl_Position = clip;

  vColor = aColor;
  vPetals = aPetals;
  vRotation = aPhase;
  vCrowd = aCrowd;
  // Pulse on wall-clock time. STAGE 2 HOOK: the animation (bloom and close) replaces this term.
  float pulse = .76 + .20 * sin(uSeconds * .84 + aPhase) + .04 * sin(uSeconds * 1.91 - aPhase);
  vIntensity = uNight * pulse;
}`

const fragmentSource = `#version 300 es
precision highp float;
precision highp int;
const float PETAL_GAIN = ${PETAL_GAIN.toFixed(3)};
const float SATURATION = ${SATURATION.toFixed(3)};
const float BLOOM_GAIN = ${BLOOM_GAIN.toFixed(3)};
const float BLOOM_FALLOFF = ${BLOOM_FALLOFF.toFixed(3)};
const float HALO_GAIN = ${HALO_GAIN.toFixed(3)};
const float HALO_FALLOFF = ${HALO_FALLOFF.toFixed(3)};
const float CENTRE_GAIN = ${CENTRE_GAIN.toFixed(3)};
const float CENTRE_FALLOFF = ${CENTRE_FALLOFF.toFixed(3)};
const float DOT_GAIN = ${DOT_GAIN.toFixed(3)};
const float DOT_FALLOFF = ${DOT_FALLOFF.toFixed(3)};
const float POOL_GAIN = ${POOL_GAIN.toFixed(3)};
const float POOL_DOT_GAIN = ${POOL_DOT_GAIN.toFixed(3)};
const float POOL_EXPONENT = ${POOL_CROWDING.toFixed(3)};
const float PETAL_EXPONENT = ${PETAL_CROWDING.toFixed(3)};
const float BLOOM_EXPONENT = ${BLOOM_CROWDING.toFixed(3)};
const float HALO_EXPONENT = ${HALO_CROWDING.toFixed(3)};
const float CENTRE_EXPONENT = ${CENTRE_CROWDING.toFixed(3)};
uniform int uPass;
uniform float uDay;
in vec2 vLocal;
in vec2 vDotLocal;
in float vDot;
in vec3 vColor;
in float vIntensity;
in float vPetals;
in float vRotation;
in float vCrowd;
in float vVisible;
in float vRange;
out vec4 fragColor;

void main() {
  if (vVisible <= 0.) discard;
  // Distance and haze fade, from the flower's horizontal range (the same term for every fragment of the flower).
  float range = vRange;
  float fade = (1. - .46 * smoothstep(.09, .38, range)) * (1. - (1. - exp(-range * .009)) * (.24 + .32 * uDay));
  // Saturated colour: the palette pushed away from its grey.
  float lum = dot(vColor, vec3(.3, .59, .11));
  vec3 vivid = clamp(vec3(lum) + (vColor - vec3(lum)) * SATURATION, 0., 1.);
  vec3 pale = vec3(.97, 1., .9);

  vec3 colour;
  float gain;
  float r = length(vLocal);
  if (uPass == ${PASS_POOL}) {
    // A soft disc that falls to zero at its edge, weighted by the crowd so shared pools do not add up. A distant
    // pool is a round glow instead of a disc.
    float d = length(vDotLocal);
    vec3 disc = vColor * pow(max(0., 1. - r * r), 2.) * pow(vCrowd, -POOL_EXPONENT);
    vec3 glow = vColor * exp(-d * d * DOT_FALLOFF) * pow(vCrowd, -POOL_EXPONENT);
    colour = mix(disc, glow, vDot);
    gain = mix(POOL_GAIN, POOL_DOT_GAIN, vDot);
  } else {
    // Lobes: the petal tips are at radius 1, the gaps between them at about .38.
    float theta = atan(vLocal.y, vLocal.x);
    float lobe = abs(cos(.5 * floor(vPetals + .5) * (theta - vRotation)));
    float tip = .38 + .62 * pow(lobe, 1.4);
    float petal = 1. - smoothstep(tip - .10, tip + .02, r);
    float shade = mix(.8, 1., smoothstep(0., 1., r));
    float bloom = exp(-r * r * BLOOM_FALLOFF) * BLOOM_GAIN * pow(vCrowd, -BLOOM_EXPONENT);
    float halo = exp(-r * r * HALO_FALLOFF) * HALO_GAIN * pow(vCrowd, -HALO_EXPONENT);
    float centre = exp(-r * r * CENTRE_FALLOFF) * CENTRE_GAIN * pow(vCrowd, -CENTRE_EXPONENT);
    colour = vivid * (petal * shade * pow(vCrowd, -PETAL_EXPONENT) + bloom + halo) + pale * centre;
    if (vDot > 0.) {
      // The distant dot: a round glow of the same colour, with a small hot centre.
      float d = length(vDotLocal);
      vec3 dotColour = vivid * exp(-d * d * DOT_FALLOFF) * DOT_GAIN * pow(vCrowd, -BLOOM_EXPONENT)
        + pale * exp(-d * d * DOT_FALLOFF * 4.) * DOT_GAIN * .5 * pow(vCrowd, -CENTRE_EXPONENT);
      colour = mix(colour, dotColour, vDot);
    }
    gain = PETAL_GAIN;
  }
  fragColor = vec4(colour * vIntensity * fade * gain, 1.);
}`

const UNIFORM_NAMES = [
  "uForward", "uRight", "uUp", "uPlane", "uAspect", "uPixel", "uNight", "uSeconds", "uPass", "uDay",
  "uVistaSize", "uVistaRowScale", "uVistaDepth",
]

// vistaDepth() returns the scene's vista state { texture (depth), size, rowScale } at draw time. The returned object:
// setMeadow(meadow | null), draw(u), destroy().
export function createFlowers(gl, { vistaDepth }) {
  const built = []
  try {
    const prog = program(gl, vertexSource, fragmentSource)
    built.push(() => gl.deleteProgram(prog))
    const U = Object.fromEntries(UNIFORM_NAMES.map(name => [name, gl.getUniformLocation(prog, name)]))
    const vao = gl.createVertexArray()
    built.push(() => gl.deleteVertexArray(vao))
    gl.bindVertexArray(vao)

    const corners = gl.createBuffer()
    built.push(() => gl.deleteBuffer(corners))
    gl.bindBuffer(gl.ARRAY_BUFFER, corners)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

    const instances = gl.createBuffer()
    built.push(() => gl.deleteBuffer(instances))
    gl.bindBuffer(gl.ARRAY_BUFFER, instances)
    for (const [index, size, offset] of INSTANCE_ATTRIBUTES) {
      gl.enableVertexAttribArray(index)
      gl.vertexAttribPointer(index, size, gl.FLOAT, false, STRIDE_BYTES, offset)
      gl.vertexAttribDivisor(index, 1)
    }
    gl.bindVertexArray(null)
    gl.useProgram(prog)
    gl.uniform1i(U.uVistaDepth, 0)

    let count = 0
    return {
      // The meadow's flowers go to the instance buffer. null (or an empty meadow) draws nothing.
      setMeadow(meadow) {
        if (!meadow || meadow.flowers.length === 0) {
          count = 0
          return
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, instances)
        gl.bufferData(gl.ARRAY_BUFFER, flowerInstances(meadow), gl.STATIC_DRAW)
        count = meadow.flowers.length
      },
      // u: { site, floralNight, seconds, day, forward, right, up, plane, pixel, aspect } in the scene's local frame
      // (east, north, up, km). site must be "pole" and floralNight above NIGHT_FLOOR, or nothing is drawn. seconds is
      // wall-clock weather time; pixel is frame.pixel (2 · plane / drawing-buffer height), so device pixels are counted
      // once; aspect is width / height; plane is tan(fov / 2). The scene's pole vista (setVista) must be set for
      // occlusion.
      draw(u) {
        if (u.site !== "pole" || !(u.floralNight > NIGHT_FLOOR) || count === 0) return
        const vista = vistaDepth()
        gl.useProgram(prog)
        gl.bindVertexArray(vao)
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.ONE, gl.ONE)
        gl.uniform3fv(U.uForward, u.forward)
        gl.uniform3fv(U.uRight, u.right)
        gl.uniform3fv(U.uUp, u.up)
        gl.uniform1f(U.uPlane, u.plane)
        gl.uniform1f(U.uAspect, u.aspect)
        gl.uniform1f(U.uPixel, u.pixel)
        gl.uniform1f(U.uNight, u.floralNight)
        gl.uniform1f(U.uSeconds, u.seconds)
        gl.uniform1f(U.uDay, u.day)
        gl.uniform2i(U.uVistaSize, vista.size[0], vista.size[1])
        gl.uniform1f(U.uVistaRowScale, vista.rowScale)
        gl.activeTexture(gl.TEXTURE0)
        gl.bindTexture(gl.TEXTURE_2D, vista.texture)
        for (const pass of PASS_ORDER) {
          gl.uniform1i(U.uPass, pass)
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count)
        }
        // The scene's blend state, which the next frame's first pass expects.
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
        gl.bindVertexArray(null)
      },
      destroy() {
        gl.deleteVertexArray(vao)
        gl.deleteBuffer(corners)
        gl.deleteBuffer(instances)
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
