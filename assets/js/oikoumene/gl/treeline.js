// The treeline around the Telesterion basin (sim/treeline.js builds the silhouette mask once). A full-screen pass:
// each pixel's view direction becomes (azimuth, elevation), the mask is sampled with linear filtering, and the
// silhouette is drawn over the sky, terrain and aurora (premultiplied alpha), before the moss, flowers, mist and tower.
// The mask has three ranks (near, middle, far); each further rank is hazed further toward the sky, and they are
// composited back to front. By night near-black with a sparse scatter of faint, slowly flickering bioluminescent specks
// on the near rank; by day a dark green-grey, the ranks fading into the distance.
import { PROJECTION_GLSL } from "./projection.js"
import { program, texture, fullscreenTriangle } from "./context.js"
import { cityGlowGlsl } from "./white-tower.js"
import { WHITE_TOWER } from "../sim/white-tower.js"
import { SEAM_DEG } from "../sim/treeline.js"
import { MASK_WIDTH, MASK_HEIGHT, ELEVATION_MIN, ELEVATION_MAX, RANKS, rankFoot } from "../sim/treeline.js"

const vertexSource = `#version 300 es
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0., 1.); }`

function fragmentSource(mask) {
  return `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform float uPixel, uDay, uSeconds;
uniform vec3 uForward, uRight, uUp, uSkyColor, uLowColor, uSun;
uniform sampler2D uMask;
// How far the White Tower's city lights are up (0–1): the treeline's crowns are rimmed against its glow.
uniform float uCityLights;
out vec4 fragColor;
const float TOWER_BEARING = ${WHITE_TOWER.bearing.toFixed(3)};
const float ELEVATION_MIN = ${mask.elevationMin.toFixed(3)};
const float ELEVATION_SPAN = ${(mask.elevationMax - mask.elevationMin).toFixed(3)};
const float DEG = 57.29577951308232;
// Each rank's foot (degrees), where it fades into the ground haze, and how high the fade reaches.
const vec3 FOOT = vec3(${RANKS.map(rank => rankFoot(rank).toFixed(4)).join(", ")});
const vec3 FOOT_FADE = vec3(1.1, .8, .55);
// Each rank's angular scale, for the size of the mottled clumps.
const vec3 SCALE = vec3(${RANKS.map(rank => rank.scale.toFixed(3)).join(", ")});

float clumpNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  vec2 k = vec2(.1031, .1030);
  float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453);
  float b = fract(sin(dot(i + vec2(1, 0), vec2(127.1, 311.7))) * 43758.5453);
  float c = fract(sin(dot(i + vec2(0, 1), vec2(127.1, 311.7))) * 43758.5453);
  float d = fract(sin(dot(i + vec2(1, 1), vec2(127.1, 311.7))) * 43758.5453);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float speckHash(vec2 p) {
  p = fract(p * vec2(.1031, .1030));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x);
}

${PROJECTION_GLSL}
${cityGlowGlsl()}
const float SEAM_DEG = ${SEAM_DEG.toFixed(3)};

// Patches of hue along the treeline, at a point (azimuth, elevation in degrees).
vec2 hues(vec2 at) {
  return vec2(clumpNoise(at * 1.6 + 3.1) * .7 + clumpNoise(at * 4.2 + 8.) * .3,
              clumpNoise(at * 1.1 + 17.) * .7 + clumpNoise(at * 3.3 + 2.) * .3);
}
// Foliage clumps per rank, at three scales sized to each rank's distance.
vec3 foliage(vec2 at) {
  return vec3(
    clumpNoise(at * 7. / SCALE.x) * .45 + clumpNoise(at * 19. / SCALE.x + 3.) * .35 + clumpNoise(at * 47. / SCALE.x) * .2,
    clumpNoise(at * 7. / SCALE.y + 11.) * .45 + clumpNoise(at * 19. / SCALE.y + 5.) * .35 + clumpNoise(at * 47. / SCALE.y + 9.) * .2,
    clumpNoise(at * 7. / SCALE.z + 23.) * .45 + clumpNoise(at * 19. / SCALE.z + 7.) * .35 + clumpNoise(at * 47. / SCALE.z + 2.) * .2);
}

void main() {
  vec2 uv = (gl_FragCoord.xy - .5 * uResolution) * uPixel;
  vec3 r = paniniRay(uv);
  float elevation = asin(clamp(r.z, -1., 1.)) * DEG;
  float v = (elevation - ELEVATION_MIN) / ELEVATION_SPAN;
  if (v < 0. || v > 1.) discard;
  float azimuth = atan(r.x, r.y) * DEG;
  azimuth = azimuth < 0. ? azimuth + 360. : azimuth;
  // One channel per rank: near, middle, far.
  vec3 ranks = texture(uMask, vec2(azimuth / 360., v)).rgb;
  float coverage = 1. - (1. - ranks.r) * (1. - ranks.g) * (1. - ranks.b);
  if (coverage <= .002) discard;

  // Each rank's colour: further ranks are hazed toward the sky (aerial perspective), so the distance reads.
  vec3 haze = uSkyColor + uLowColor * .35;
  // Colour that drifts along the treeline (deep teal, violet-grey, olive, rust), so crowns and emergents have their own
  // hues rather than one colour per rank; by night only a faint tint of it.
  vec3 TEAL = vec3(.04, .11, .10), VIOLET = vec3(.10, .07, .14), OLIVE = vec3(.10, .11, .045), RUST = vec3(.14, .07, .05);
  // Round patches of colour (varying both across and up, about a couple of crowns wide), not columns.
  // The noise doesn't repeat round the compass: just before north it is eased into its continuation past 0°, as the
  // silhouette is (sim/treeline.js SEAM_DEG), so there is no seam under the White Tower.
  vec2 at = vec2(azimuth, elevation);
  float seam = smoothstep(360. - SEAM_DEG, 360., azimuth);
  vec2 hue = hues(at);
  if (seam > 0.) hue = mix(hue, hues(at - vec2(360., 0.)), seam);
  float hueA = hue.x, hueB = hue.y;
  vec3 day = mix(mix(TEAL, VIOLET, smoothstep(.3, .7, hueA)), mix(OLIVE, RUST, smoothstep(.35, .75, hueA)), smoothstep(.4, .8, hueB));
  day *= .3 + .85 * uDay;
  vec3 night = vec3(.012, .014, .024) + (day - vec3(.08)) * .06;
  vec3 body = mix(night, day, uDay);

  // Light and texture inside each rank: a sky-lit rim where the silhouette's top edge is (the mask just above is
  // emptier), a stronger rim on edges facing a low sun, and foliage clumps at two scales, sized to the rank's distance.
  float dv = 2.5 / ${MASK_HEIGHT}.;
  vec3 above = texture(uMask, vec2(azimuth / 360., v + dv)).rgb;
  vec2 sunFlat = uSun.xy;
  float sunLow = smoothstep(.02, .3, length(sunFlat)) * (1. - smoothstep(.35, .8, uSun.z)) * uDay;
  float sunAzimuth = atan(sunFlat.x, sunFlat.y) * DEG;
  float toward = sign(sin((sunAzimuth - azimuth) / DEG));
  vec3 beside = texture(uMask, vec2((azimuth + toward * .12) / 360., v)).rgb;
  float facing = .5 + .5 * cos((sunAzimuth - azimuth) / DEG);
  vec3 rim = clamp(ranks - above, 0., 1.);
  vec3 sunRim = clamp(ranks - beside, 0., 1.) * facing * sunLow;
  vec3 clumps = foliage(at);
  if (seam > 0.) clumps = mix(clumps, foliage(at - vec2(360., 0.)), seam);
  // Darker toward each clump's shadowed underside, lighter on its top: a little volume.
  vec3 lit = vec3(1.) + (clumps - .5) * vec3(1.1, .8, .45) * (.3 + .7 * uDay) + rim * vec3(1.1, .75, .45) * (.2 + .8 * uDay)
    + sunRim * vec3(1.6, 1.1, .6);
  vec3 near = mix(body * lit.x, haze, .1 + .22 * uDay);
  vec3 middle = mix(body * lit.y, haze, .25 + .32 * uDay);
  vec3 far = mix(body * lit.z, haze, .42 + .36 * uDay);
  // A hazy foot: each rank fades into the ground haze over its lowest stretch.
  vec3 foot = 1. - smoothstep(FOOT, FOOT + FOOT_FADE, vec3(elevation));
  vec3 groundHaze = mix(haze, uLowColor + uSkyColor * .5, .4);
  near = mix(near, groundHaze, foot.x * (.55 + .3 * uDay));
  middle = mix(middle, groundHaze, foot.y * (.6 + .3 * uDay));
  far = mix(far, groundHaze, foot.z * (.65 + .3 * uDay));
  // The White Tower's city glowing behind the jungle (gl/white-tower.js): the crowns' top edges rimmed against it, most
  // on the far rank, which also takes a little of it through the haze.
  if (uCityLights > 0.) {
    float rel = azimuth - TOWER_BEARING;
    rel = rel > 180. ? rel - 360. : (rel < -180. ? rel + 360. : rel);
    vec3 glow = addedOverSky(cityGlow(rel / DEG, elevation / DEG, uCityLights));
    near += glow * rim.x * .5;
    middle += glow * (rim.y * .8 + .06);
    far += glow * (rim.z * 1.2 + .15);
  }
  // Night: faint living specks on the near rank.
  vec2 cell = floor(vec2(azimuth, elevation) * 48.);
  float h = speckHash(cell);
  float speck = step(.9965, h) * (.5 + .5 * sin(uSeconds * (.4 + 1.3 * fract(h * 91.)) + h * 40.));
  vec3 speckColour = mix(vec3(.4, 1., .75), vec3(.75, .55, 1.), fract(h * 37.));
  near += speckColour * speck * .55 * (1. - uDay) * smoothstep(.6, 1., ranks.r);
  // Back to front, premultiplied: far, then middle over it, then near over both.
  vec3 colour = far * ranks.b;
  colour = middle * ranks.g + colour * (1. - ranks.g);
  colour = near * ranks.r + colour * (1. - ranks.r);
  fragColor = vec4(colour, coverage);
}`
}

const UNIFORM_NAMES = ["uCityLights", "uResolution", "uPixel", "uDay", "uSeconds", "uForward", "uRight", "uUp", "uSkyColor", "uLowColor", "uSun", "uMask", "uPanini"]

// Returns { setMask(mask), draw(frame, { site, seconds, width, height }), destroy() }. Draws only at the pole, and only
// once the mask (sim/treeline.js buildTreeline, built in the worker) has been set.
export function createTreeline(gl) {
  const mask = { width: MASK_WIDTH, height: MASK_HEIGHT, elevationMin: ELEVATION_MIN, elevationMax: ELEVATION_MAX }
  let ready = false
  const built = []
  try {
    const prog = program(gl, vertexSource, fragmentSource(mask))
    built.push(() => gl.deleteProgram(prog))
    const vao = fullscreenTriangle(gl)
    built.push(() => gl.deleteVertexArray(vao))
    const tex = texture(gl, {
      width: mask.width, height: mask.height, internalFormat: gl.RGB8, format: gl.RGB, type: gl.UNSIGNED_BYTE,
      data: new Uint8Array(mask.width * mask.height * 3), wrapS: gl.REPEAT,
    })
    built.push(() => gl.deleteTexture(tex))
    const U = Object.fromEntries(UNIFORM_NAMES.map(name => [name, gl.getUniformLocation(prog, name)]))
    gl.useProgram(prog)
    gl.uniform1i(U.uMask, 0)

    return {
      setMask(next) {
        gl.bindTexture(gl.TEXTURE_2D, tex)
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, next.width, next.height, gl.RGB, gl.UNSIGNED_BYTE, next.data)
        ready = true
      },
      draw(frame, u) {
        if (u.site !== "pole" || !ready) return
        gl.useProgram(prog)
        gl.bindVertexArray(vao)
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
        gl.uniform2f(U.uResolution, u.width, u.height)
        gl.uniform1f(U.uPixel, frame.pixel)
        gl.uniform1f(U.uDay, frame.day)
        gl.uniform1f(U.uSeconds, u.seconds)
        gl.uniform3fv(U.uForward, frame.forward)
        gl.uniform3fv(U.uRight, frame.right)
        gl.uniform3fv(U.uUp, frame.up)
        gl.uniform1f(U.uPanini, frame.panini ?? 0)
        gl.uniform3fv(U.uSkyColor, frame.skyColor)
        gl.uniform3fv(U.uLowColor, frame.lowColor)
        gl.uniform3fv(U.uSun, frame.sun)
        gl.uniform1f(U.uCityLights, u.cityLights ?? 0)
        gl.activeTexture(gl.TEXTURE0)
        gl.bindTexture(gl.TEXTURE_2D, tex)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        gl.bindVertexArray(null)
      },
      destroy() {
        gl.deleteTexture(tex)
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
