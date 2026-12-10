// The Egregore seen from a site (sim/egregore.js; docs/design-plans/2026-12-10-egregore.md): a full-screen pass, drawn
// after the scene and the aurora and before everything near (the flowers, mist, treeline, towers, the city), that
// ray-traces the octahedron analytically and makes it see-out-never-see-in: the frame drawn so far is copied to a
// texture, and the crystal shows that real scene behind it refracted and scrambled per pair of facets the light crossed
// (rotated about the crystal's centre on screen, some flipped, shifted), each colour a little differently (dispersion),
// rippled by slow waves on the faces; a reflection with a thin-film sheen; faint glimpses of floors and walls inside only
// at grazing angles; grey glass; the amphilyke's own faint glow, stronger on the edges and by night. Hidden behind
// terrain by the vista depth. EGREGORE_LOOK holds the user's settings from the optics sketch
// (docs/design-plans/2026-12-10-egregore-optics-sketch.html), in its units; the sketch composed in linear light and
// tone-mapped, so the copied frame is taken back to linear (fromDisplay), composed as there, and mapped back.
import { PROJECTION_GLSL } from "./projection.js"
import { program, fullscreenTriangle } from "./context.js"
import { VISTA_TEXEL_GLSL } from "./surface.js"
import { EGREGORE } from "../sim/egregore.js"

export const EGREGORE_LOOK = {
  refract: .88, scramble: 1, flip: .85, dispersion: .2, waves: .2, waveSpeed: .67, reflect: .61, sheen: .9, ghosts: .25,
  tint: 1, glow: 1.3, glowHue: .12, edges: 2,
  // Clear air (km): its own aerial perspective.
  haze: 400,
}
// It is drawn only within this distance (km): beyond, it is below the horizon or a speck.
export const EGREGORE_RANGE_KM = 320

const vertexSource = `#version 300 es
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0., 1.); }`

const n = value => Number(value).toFixed(5)

function fragmentSource(look) {
  return `#version 300 es
// Egregore
precision highp float;
precision highp int;
precision highp sampler2D;
out vec4 fragColor;
uniform vec2 uResolution;
uniform float uPixel, uDay, uSeconds, uTurn, uHalf;
uniform vec3 uForward, uRight, uUp, uCentre, uHaze;
uniform sampler2D uFrame, uVistaDepth;
uniform ivec2 uVistaSize;
uniform float uVistaRowScale;
uniform int uOne;
const float REFRACT = ${n(look.refract)}, SCRAMBLE = ${n(look.scramble)}, FLIP = ${n(look.flip)};
const float DISPERSION = ${n(look.dispersion)}, WAVES = ${n(look.waves)}, WAVE_SPEED = ${n(look.waveSpeed)};
const float REFLECT = ${n(look.reflect)}, SHEEN = ${n(look.sheen)}, GHOSTS = ${n(look.ghosts)}, TINT = ${n(look.tint)};
const float GLOW = ${n(look.glow)}, GLOW_HUE = ${n(look.glowHue)}, EDGES = ${n(look.edges)}, HAZE_KM = ${n(look.haze)};
const float PI = 3.14159265;
${PROJECTION_GLSL}
${VISTA_TEXEL_GLSL}

float hash1(float x) { return fract(sin(x) * 43758.5453123); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise2(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
mat2 rot(float a) { return mat2(cos(a), -sin(a), sin(a), cos(a)); }
// The sketch's tone curve and its inverse: the copied frame is display values; the crystal composes in linear light.
vec3 toDisplay(vec3 x) { return pow(1. - exp(-max(x, 0.) * 1.25), vec3(1. / 2.2)); }
vec3 fromDisplay(vec3 c) { return -log(1. - min(pow(max(c, 0.), vec3(2.2)), vec3(.995))) / 1.25; }
// Where a view direction lands on the screen (0–1): the inverse of paniniRay. Behind the view: (-1, -1).
vec2 screenOf(vec3 d) {
  float x = dot(d, uRight), y = dot(d, uUp), z = dot(d, uForward);
  float w = uPanini * length(vec2(x, z)) + z;
  if (w <= 1e-4) return vec2(-1.);
  vec2 plane = (uPanini + 1.) * vec2(x, y) / w;
  return (plane / uPixel + .5 * uResolution) / uResolution;
}
vec2 mirrored(vec2 uv) { vec2 m = mod(uv, 2.); return mix(m, 2. - m, step(1., m)); }
vec3 behind(vec2 uv) { return fromDisplay(texture(uFrame, mirrored(uv)).rgb); }
// The octahedron |x| + |y| + |z| <= s (y up, its points on the axes) as four slabs: entry and exit, with normals.
bool octahedron(vec3 ro, vec3 rd, float s, out float tIn, out float tOut, out vec3 nIn, out vec3 nOut) {
  tIn = -1e9; tOut = 1e9; nIn = vec3(0., 1., 0.); nOut = vec3(0., 1., 0.);
  for (int k = 0; k < 4 * uOne; k++) {
    vec3 m = k == 0 ? vec3(1, 1, 1) : k == 1 ? vec3(1, 1, -1) : k == 2 ? vec3(1, -1, 1) : vec3(1, -1, -1);
    float d = dot(m, rd), o = dot(m, ro);
    if (abs(d) < 1e-7) { if (abs(o) > s) return false; continue; }
    float t1 = (-s - o) / d, t2 = (s - o) / d;
    vec3 n1 = -m, n2 = m;
    if (t1 > t2) { float tt = t1; t1 = t2; t2 = tt; vec3 nn = n1; n1 = n2; n2 = nn; }
    if (t1 > tIn) { tIn = t1; nIn = n1; }
    if (t2 < tOut) { tOut = t2; nOut = n2; }
  }
  nIn = normalize(nIn); nOut = normalize(nOut);
  return tIn < tOut && tIn > 0.;
}
float facetId(vec3 nn) { return (nn.x > 0. ? 1. : 0.) + (nn.y > 0. ? 2. : 0.) + (nn.z > 0. ? 4. : 0.); }

void main() {
  vec2 here = gl_FragCoord.xy / uResolution;
  vec3 r = paniniRay((gl_FragCoord.xy - .5 * uResolution) * uPixel);
  // Only near the crystal (its circumscribed sphere, with a margin).
  float dist = length(uCentre);
  if (dot(r, uCentre / dist) < cos(asin(min(1., uHalf * 1.05 / dist)))) discard;
  // Into the crystal's frame: x and z across (turned about the vertical), y up; the eye at ro (km).
  vec2 c = vec2(cos(uTurn), sin(uTurn));
  vec3 ax = vec3(c.x, c.y, 0.), az = vec3(-c.y, c.x, 0.);
  vec3 ro = -vec3(dot(uCentre, ax), uCentre.z, dot(uCentre, az));
  vec3 rd = vec3(dot(r, ax), r.z, dot(r, az));
  float s = uHalf, tIn, tOut; vec3 nIn, nOut;
  if (!octahedron(ro, rd, s, tIn, tOut, nIn, nOut)) discard;
  // Terrain in front of it (vista depth, km; 0 is no hit).
  float terrain = texelFetch(uVistaDepth, vistaTexel(r), 0).r;
  if (terrain > 0. && terrain < tIn) discard;
  vec3 pIn = ro + rd * tIn, pOut = ro + rd * tOut;
  float fIn = facetId(nIn), fOut = facetId(nOut);
  // Waves across the faces.
  vec3 fa = normalize(cross(nIn, vec3(0., 1., 0.))), fb = cross(nIn, fa);
  vec2 fc = vec2(dot(pIn, fa), dot(pIn, fb)) / s;
  float tw = uSeconds * WAVE_SPEED;
  vec2 wave = vec2(noise2(fc * 3. + vec2(tw * .3, fIn * 13.)) - .5, noise2(fc * 3. + vec2(fIn * 7., -tw * .25)) - .5)
    + .125 * vec2(sin(fc.x * 9. + fc.y * 4. + tw * 1.3), sin(fc.y * 8. - fc.x * 3. - tw));
  vec3 nn = normalize(nIn + WAVES * .35 * (fa * wave.x + fb * wave.y));
  // The normal back in the eye's frame.
  vec3 nW = ax * nn.x + az * nn.z + vec3(0., 0., nn.y);
  vec2 centreUV = screenOf(uCentre / dist);
  float aspect = uResolution.x / uResolution.y;
  // Transmission: the real scene behind, refracted, then scrambled per pair of facets crossed; dispersed per colour.
  vec2 refr = (screenOf(normalize(refract(r, nW, 1. / 1.6))) - here) * REFRACT * 2.;
  float pair = fIn * 8. + fOut;
  float angle = (hash1(pair * 3.1 + 1.) - .5) * 2. * PI * SCRAMBLE;
  bool flipped = hash1(pair * 5.7 + 2.) < FLIP;
  vec2 shift = (vec2(hash1(pair * 7.3), hash1(pair * 9.1)) - .5) * .25 * SCRAMBLE;
  vec3 through;
  for (int k = 0; k < 3 * uOne; k++) {
    float spread = 1. + DISPERSION * (float(k) - 1.) * .12;
    vec2 rel = rot(angle * spread) * ((here - centreUV) * vec2(aspect, 1.));
    if (flipped) rel.x = -rel.x;
    through[k] = behind(centreUV + rel / vec2(aspect, 1.) + (shift + refr) * spread)[k];
  }
  float thick = clamp((tOut - tIn) / (2. * s), 0., 1.);
  through *= mix(vec3(1.), vec3(.62, .64, .68), TINT) * (1. - .25 * TINT * thick);
  // Reflection, with a thin-film sheen.
  vec2 rUV = screenOf(reflect(r, nW));
  if (rUV.x < 0.) rUV = here + nW.xy * .2;
  float cosv = max(dot(-r, nW), 0.);
  float fresnel = .04 + .96 * pow(1. - cosv, 5.);
  vec3 film = .5 + .5 * cos(6.2832 * (vec3(0., .33, .67) + cosv * 2.2 + (wave.x + wave.y) * 1.5 + fIn * .37));
  vec3 reflected = behind(rUV + wave * .03) * mix(vec3(1.), film * 1.4, SHEEN);
  vec3 crystal = mix(through, reflected, clamp(fresnel * (1. + 2. * REFLECT) + REFLECT * .15, 0., .95));
  // Glimpses inside, only at grazing angles, flickering.
  vec3 mid = (pIn + pOut) * .5 / s;
  float floors = sin(mid.y * 40. + sin(mid.x * 7.) * 2.) * sin(mid.x * 33. + mid.z * 29.);
  crystal += vec3(.75, .78, .85) * GHOSTS * pow(1. - cosv, 3.) * max(floors, 0.) * (.5 + .5 * sin(uSeconds * .7 + pair)) * .5;
  // The amphilyke's faint glow, stronger on the edges and by night.
  float night = 1. - uDay;
  vec3 glowColour = mix(vec3(.62, .72, 1.), vec3(1., .82, .62), GLOW_HUE);
  float edgeD = min(abs(pIn.x), min(abs(pIn.y), abs(pIn.z))) / s;
  float edge = exp(-edgeD / .02) + .4 * exp(-edgeD / .08);
  crystal += glowColour * (GLOW * .06 * (.4 + .6 * night) + EDGES * .12 * edge * (.25 + .75 * night));
  // Its own aerial perspective, toward the scene's haze.
  crystal = mix(crystal, fromDisplay(uHaze), (1. - exp(-tIn / HAZE_KM)) * .8);
  fragColor = vec4(toDisplay(crystal), 1.);
}`
}

const UNIFORMS = ["uResolution", "uPixel", "uDay", "uSeconds", "uTurn", "uHalf", "uForward", "uRight", "uUp", "uCentre", "uHaze",
  "uFrame", "uVistaDepth", "uVistaSize", "uVistaRowScale", "uOne", "uPanini"]

// Returns { draw(frame, u), destroy() }, u = { width, height, seconds, centre (the crystal's centre from the eye, local
// km: east, north, up) or null, turn (radians) }. vistaDepth() gives the scene's vista state for terrain in front.
export function createEgregore(gl, { vistaDepth }) {
  const built = []
  try {
    const prog = program(gl, vertexSource, fragmentSource(EGREGORE_LOOK))
    built.push(() => gl.deleteProgram(prog))
    const vao = fullscreenTriangle(gl)
    built.push(() => gl.deleteVertexArray(vao))
    const frameTexture = gl.createTexture()
    built.push(() => gl.deleteTexture(frameTexture))
    const U = Object.fromEntries(UNIFORMS.map(name => [name, gl.getUniformLocation(prog, name)]))
    let size = [0, 0]

    // The frame drawn so far, into the texture (RGB: the canvas has no alpha).
    function copyFrame(width, height) {
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, frameTexture)
      if (size[0] !== width || size[1] !== height) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, width, height, 0, gl.RGB, gl.UNSIGNED_BYTE, null)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
        size = [width, height]
      }
      gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, width, height)
    }

    return {
      draw(frame, u) {
        if (!u.centre) return
        const distance = Math.hypot(...u.centre)
        if (!(distance < EGREGORE_RANGE_KM)) return
        const vista = vistaDepth()
        if (!vista?.texture) return
        copyFrame(u.width, u.height)
        gl.useProgram(prog)
        gl.bindVertexArray(vao)
        gl.disable(gl.BLEND)
        gl.uniform2f(U.uResolution, u.width, u.height)
        gl.uniform1f(U.uPixel, frame.pixel)
        gl.uniform1f(U.uDay, frame.day)
        gl.uniform1f(U.uSeconds, u.seconds)
        gl.uniform1f(U.uTurn, u.turn)
        gl.uniform1f(U.uHalf, EGREGORE.heightKm / 2)
        gl.uniform3fv(U.uForward, frame.forward)
        gl.uniform3fv(U.uRight, frame.right)
        gl.uniform3fv(U.uUp, frame.up)
        gl.uniform1f(U.uPanini, frame.panini ?? 0)
        gl.uniform3fv(U.uCentre, u.centre)
        gl.uniform3fv(U.uHaze, frame.hazeTarget)
        gl.uniform1i(U.uOne, 1)
        gl.uniform1i(U.uFrame, 0)
        gl.activeTexture(gl.TEXTURE1)
        gl.bindTexture(gl.TEXTURE_2D, vista.texture)
        gl.uniform1i(U.uVistaDepth, 1)
        gl.uniform2i(U.uVistaSize, vista.size[0], vista.size[1])
        gl.uniform1f(U.uVistaRowScale, vista.rowScale)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        gl.bindVertexArray(null)
        gl.activeTexture(gl.TEXTURE0)
      },
      destroy() {
        gl.deleteTexture(frameTexture)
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
