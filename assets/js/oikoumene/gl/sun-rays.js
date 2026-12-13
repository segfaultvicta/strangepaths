// Sunbeams on the screen (2026-12-13; the Alsos and Synydron): light scattered in the air, streaming out from the sun round whatever
// stands in front of it (cloud edges, the storm's towers, the hills, the giant's limb), as a camera or an eye sees it.
// After "Volumetric Light Scattering as a Post-Process" (Mitchell, GPU Gems 3, ch. 13), on an occlusion mask: the
// clouds draw, at a coarse size (settings.coarse), where the view is open sky (gl/clouds.js, part "open": no cloud, storm or land), and
// that open sky near the sun is smeared out along the lines from the sun's place on the screen. (The giant casts none
// unless settings.giant: see there.) (Taken from the frame's brightness instead, the sunlit cloud by the sun was itself the source: it swelled
// into a huge white ball, and nothing dark was left to cut beams, user 2026-12-13.) Only what differs from the lines
// either side is added in full, so an even sky round the sun gives no blot.
//
// And the burst on the giant's limb: as the sun grazes it, a bead of light where they touch, a streak along the limb
// and a fan of rays (a "diamond ring"), placed from the geometry and dimmed by cloud in front.
import { program, fullscreenTriangle } from "./context.js"
import { PROJECTION_GLSL } from "./projection.js"

// The sites that have them: the Alsos and Synydron (user, 2026-12-13), each with its own clouds (gl/clouds.js).
export const SUN_RAY_SITES = new Set(["alsos", "near"])

// The look; live from the console (window.observatory.sunRays).
export const SUN_RAYS = {
  strength: 12,    // the beams overall
  reach: 1,        // how far they stream, in screen heights
  decay: .985,     // how fast they fade along their length (per sample)
  width: .1,       // the beams' width: how far apart (radians about the sun) the lines they are measured against lie
  glow: 0,         // how much of the plain gathered glow is kept as well (any, and bright cloud by the sun blew out)
  focus: 30,       // how widely open sky round the sun sends beams (a power of the cosine: 30 is about 18° to half)
  samples: 48,
  coarse: 6,       // how coarse the open-sky mask is (the screen's size over this): coarser merges small gaps and
                   // softens the edges, for fewer, softer beams (at 2 they were too crisp and too many, user 2026-12-13)
  burst: 1,        // the limb burst's strength
  giant: false,    // whether the giant casts beams too (on, its hard limb became a broad white band along it and down
                   // into the forest; the limb burst stands in for it)
}

const vertexSource = `#version 300 es
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0., 1.); }`

const fragmentSource = `#version 300 es
precision highp float;
uniform vec2 uResolution, uSunPx, uBurstPx, uBurstDir;
uniform float uPixel, uReach, uDecay, uFocus, uWidth, uGlow, uGiantCos, uBurst;
uniform vec3 uForward, uRight, uUp, uSun, uGiant, uColour;
uniform int uSamples, uOne;
uniform sampler2D uMask;
out vec4 fragColor;
${PROJECTION_GLSL}

float openAt(vec2 px) { return textureLod(uMask, clamp(px / uResolution, 0., 1.), 0.).r; }

// How much light a point of the screen sends: open sky (not cloud, land or the giant), near the sun.
float source(vec2 px) {
  vec3 r = paniniRay((px - .5 * uResolution) * uPixel);
  float open = openAt(px) * (1. - smoothstep(uGiantCos - .0003, uGiantCos + .0003, dot(r, uGiant)));
  return open * pow(max(dot(r, uSun), 0.), uFocus);
}

// The light gathered along the line from a pixel to the sun.
float gather(vec2 px, float jitter) {
  vec2 step_ = (uSunPx - px) / float(uSamples), at = px + step_ * jitter;
  float sum = 0., weight = 1.;
  for (int i = 0; i < 128 * uOne; i++) {
    if (i >= uSamples) break;
    // (On past the screen's edge, reading the mask's edge: stopping there, the lines either side stopped sooner
    // than this one near the edge, and a bright line ran along it.)
    at += step_;
    sum += source(at) * weight;
    weight *= uDecay;
  }
  return sum / float(max(uSamples, 1));
}

// The burst where the sun grazes the giant's limb: a bead, a streak along the limb and a fan of rays, in screen
// heights from the point of contact (uBurstDir: outward from the giant, on the screen). Cloud in front dims it.
vec3 burst(vec2 px) {
  if (uBurst <= 0.) return vec3(0.);
  vec2 q = (px - uBurstPx) / uResolution.y;
  float out_ = dot(q, uBurstDir), along = dot(q, vec2(-uBurstDir.y, uBurstDir.x)), d = length(q);
  if (d > .6) return vec3(0.);
  float bead = exp(-d / .004) + .35 * exp(-d / .025);
  float streak = exp(-abs(along) / .09) * exp(-abs(out_) / .0025) * .8;
  float angle = atan(along, out_);
  float fan = (pow(abs(cos(angle * 3.)), 60.) + .6 * pow(abs(cos(angle * 5. + .7)), 90.)) * exp(-d / .16) * .5;
  // (Not into the giant: its dark face hides what lies behind it.)
  fan *= smoothstep(-.004, .006, out_);
  float through = mix(.2, 1., openAt(uBurstPx + uBurstDir * .01 * uResolution.y));
  return vec3(1., .93, .82) * (bead + streak + fan) * uBurst * through;
}

void main() {
  vec2 px = gl_FragCoord.xy, toward = px - uSunPx;
  float length_ = length(toward);
  vec3 light = burst(px);
  if (uSamples > 0 && length_ >= .5) {
    // Each pixel starts a little apart (interleaved gradient noise), which hides the samples' bands.
    float jitter = fract(52.9829189 * fract(dot(px, vec2(.06711056, .00583715))));
    // The lines either side, turned by uWidth about the sun.
    float c = cos(uWidth), s = sin(uWidth);
    vec2 left = uSunPx + mat2(c, s, -s, c) * toward, right = uSunPx + mat2(c, -s, s, c) * toward;
    float here = gather(px, jitter), sides = .5 * (gather(left, jitter) + gather(right, jitter));
    light += uColour * (max(here - sides, 0.) + uGlow * here) * exp(-length_ / (uReach * uResolution.y));
  }
  fragColor = vec4(light, 0.);
}`

const UNIFORMS = ["uResolution", "uSunPx", "uBurstPx", "uBurstDir", "uPixel", "uReach", "uDecay", "uFocus", "uWidth", "uGlow",
  "uGiantCos", "uBurst", "uForward", "uRight", "uUp", "uSun", "uGiant", "uColour", "uSamples", "uOne", "uMask", "uPanini"]

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const normalize = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l) }
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

// Where a direction lands on the screen (device pixels from the lower left), or null behind the view.
function screenOf(v, frame, width, height) {
  const x = dot(v, frame.right), y = dot(v, frame.up), z = dot(v, frame.forward)
  const d = frame.panini ?? 0, w = d * Math.hypot(x, z) + z
  if (w <= .05) return null
  return [(d + 1) * x / w / frame.pixel + width / 2, (d + 1) * y / w / frame.pixel + height / 2]
}

// The point where the sun grazes the giant's limb, the way out from the giant there, and how strongly it bursts
// (strongest with the sun about half behind the limb; nothing once it is wholly behind, fading as it clears).
export function limbContact(frame) {
  const g = frame.giant, s = frame.sun
  if (!g || !(frame.size > 0)) return null
  const giant = Math.asin(Math.min(1, frame.size)), sun = frame.discRadius ?? .265 * Math.PI / 180
  const apart = Math.acos(Math.max(-1, Math.min(1, dot(g, s))))
  const strength = smooth(giant - sun * 1.1, giant - sun * .2, apart) * (1 - smooth(giant + sun, giant + sun * 6, apart))
  if (strength <= 0) return null
  const outward = normalize(s.map((x, i) => x - g[i] * dot(s, g)))
  const point = normalize(g.map((x, i) => x * Math.cos(giant) + outward[i] * Math.sin(giant)))
  return { point, outward, strength }
}

export function createSunRays(gl) {
  const built = []
  try {
    const prog = program(gl, vertexSource, fragmentSource, "sun rays")
    built.push(() => gl.deleteProgram(prog))
    const vao = fullscreenTriangle(gl)
    built.push(() => gl.deleteVertexArray(vao))
    const maskTexture = gl.createTexture()
    built.push(() => gl.deleteTexture(maskTexture))
    const maskBuffer = gl.createFramebuffer()
    built.push(() => gl.deleteFramebuffer(maskBuffer))
    const U = Object.fromEntries(UNIFORMS.map(name => [name, gl.getUniformLocation(prog, name)]))
    const settings = { ...SUN_RAYS }
    let maskSize = [0, 0], drawn = false
    const active = (frame, u) => SUN_RAY_SITES.has(u.site) && (settings.strength > 0 || settings.burst > 0)
      && frame.sun[2] > -.02 && frame.day > .01
    return {
      settings,
      // The occlusion mask: drawOpen(halfFrame, { width, height }) draws the open sky into it (the clouds' "open"
      // part), into the coarse framebuffer bound here. Call before draw, each frame.
      mask(frame, u, drawOpen) {
        drawn = false
        if (!active(frame, u)) return
        const coarse = Math.max(1, settings.coarse)
        const width = Math.max(1, Math.round(u.width / coarse)), height = Math.max(1, Math.round(u.height / coarse))
        gl.activeTexture(gl.TEXTURE0)
        gl.bindTexture(gl.TEXTURE_2D, maskTexture)
        const previous = gl.getParameter(gl.FRAMEBUFFER_BINDING) ?? null
        if (maskSize[0] !== width || maskSize[1] !== height) {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, width, height, 0, gl.RED, gl.UNSIGNED_BYTE, null)
          for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
            [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value)
          gl.bindFramebuffer(gl.FRAMEBUFFER, maskBuffer)
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, maskTexture, 0)
          maskSize = [width, height]
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, maskBuffer)
        gl.viewport(0, 0, width, height)
        gl.clearColor(1, 1, 1, 1)
        gl.clear(gl.COLOR_BUFFER_BIT)
        try {
          drawOpen({ ...frame, pixel: frame.pixel * u.width / width }, { width, height })
        } finally {
          gl.bindFramebuffer(gl.FRAMEBUFFER, previous)
          // (The whole canvas: the frame draws there.)
          gl.viewport(0, 0, u.width, u.height)
        }
        drawn = true
      },
      // frame: the surface frame; u: { site, width, height }.
      draw(frame, u) {
        if (!drawn || !active(frame, u)) return
        // Only while the sun is up and lighting the air, and on the screen or near it.
        const sunUp = Math.min(1, Math.max(0, (frame.sun[2] + .02) / .08)) * frame.day
        const at = screenOf(frame.sun, frame, u.width, u.height)
        const off = at ? Math.max(0, -at[0], at[0] - u.width, -at[1], at[1] - u.height) / u.height : 1
        const onScreen = settings.strength > 0 ? Math.max(0, 1 - off / .6) : 0
        // The limb burst, where the sun grazes the giant.
        const contact = limbContact(frame)
        const burstPx = contact && screenOf(contact.point, frame, u.width, u.height)
        let burstDir = [1, 0], burst = 0
        if (burstPx) {
          const beyond = screenOf(normalize(contact.point.map((x, i) => x + contact.outward[i] * .01)), frame, u.width, u.height)
          if (beyond) {
            const dx = beyond[0] - burstPx[0], dy = beyond[1] - burstPx[1], l = Math.hypot(dx, dy) || 1
            burstDir = [dx / l, dy / l]
            burst = settings.burst * contact.strength * sunUp
          }
        }
        if (onScreen <= 0 && burst <= 0) return
        gl.useProgram(prog)
        gl.bindVertexArray(vao)
        gl.activeTexture(gl.TEXTURE0)
        gl.bindTexture(gl.TEXTURE_2D, maskTexture)
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.ONE, gl.ONE)
        gl.uniform2f(U.uResolution, u.width, u.height)
        gl.uniform2f(U.uSunPx, at ? at[0] : -1e5, at ? at[1] : -1e5)
        gl.uniform2f(U.uBurstPx, burstPx ? burstPx[0] : -1e5, burstPx ? burstPx[1] : -1e5)
        gl.uniform2f(U.uBurstDir, burstDir[0], burstDir[1])
        gl.uniform1f(U.uBurst, burst)
        gl.uniform1f(U.uPixel, frame.pixel)
        gl.uniform1f(U.uPanini, frame.panini ?? 0)
        gl.uniform1f(U.uReach, settings.reach)
        gl.uniform1f(U.uDecay, settings.decay)
        gl.uniform1f(U.uFocus, settings.focus)
        gl.uniform1f(U.uWidth, settings.width)
        gl.uniform1f(U.uGlow, settings.glow)
        gl.uniform1f(U.uGiantCos, settings.giant && frame.size > 0 ? Math.cos(Math.asin(Math.min(1, frame.size))) : 2)
        for (const name of ["forward", "right", "up", "sun", "giant"]) gl.uniform3fv(U[`u${name[0].toUpperCase()}${name.slice(1)}`], frame[name] ?? [0, 0, -1])
        // Warm toward a low sun.
        const gain = settings.strength * sunUp * onScreen * 1.6
        const warm = Math.min(1, frame.blush)
        gl.uniform3f(U.uColour, gain * (1 - .05 * warm), gain * (.9 - .2 * warm), gain * (.75 - .35 * warm))
        gl.uniform1i(U.uSamples, onScreen > 0 ? settings.samples : 0)
        gl.uniform1i(U.uOne, 1)
        gl.uniform1i(U.uMask, 0)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
        gl.bindVertexArray(null)
      },
      destroy() {
        for (const release of built.reverse()) release()
      },
    }
  } catch (error) {
    for (const release of built.reverse()) {
      try { release() } catch (releaseError) { console.error(releaseError) }
    }
    throw error
  }
}
