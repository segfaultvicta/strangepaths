// The Telesterion tower (sim/shrine.js), drawn as its own full-screen pass that ray-casts the tower's eight-sided
// prisms. It is the nearest thing to the observer and it is solid, so it is drawn last and opaque: whatever lies
// behind it (sky, terrain, Drakon, aurora, ground flowers) is simply covered. Flowers growing on the gallery would
// need their own handling; there are none yet.
//
// Marble (revised 2026-11-30 at the user's request: lighter stone, deeper and darker veins, more of them): a near-white
// stone with soft cloudy mottling, three vein systems (bold charcoal primaries with a grey bleed, a finer crossing
// set, a faint hairline network), and a gentle polish where the sun glances off it. The scene's terrain light model (so it sits in the same day and
// night as the ground), soft darkening where the parapet meets the floor, and a compass rose inlaid at the centre of
// the floor: an eight-pointed star of dark stone in a ring. In the ancient world the rose marks the eight mundane
// directions a person could walk, to reveal by contrast the ninth, up out of the map: so no point is singled out.
import { PROJECTION_GLSL } from "./projection.js"
import { program, fullscreenTriangle } from "./context.js"
import { towerParts, towerFor, TOWER } from "../sim/shrine.js"

export const MARBLE_COLOR = [.95, .94, .91]
// The veins' colour (a deep blue-charcoal), and how dark each system is at its core (0 none, 1 fully VEIN_COLOR).
export const VEIN_COLOR = [.16, .17, .2]
export const VEIN_STRENGTH = [.85, .55, .25]
// The polish: how bright the sun's sheen is, and how tight.
export const SHEEN = .22
export const SHEEN_POWER = 60
export const INLAY_COLOR = [.22, .24, .27]

const f = value => value.toFixed(7)
const vec3 = values => `vec3(${values.map(value => value.toFixed(3)).join(", ")})`

function prismConst(name, { apothem, bottom, top, bevel = 0 }) {
  return `const vec4 ${name} = vec4(${f(apothem)}, ${f(bottom)}, ${f(top)}, ${f(bevel)});`
}
function fragmentSource(tower) {
  const parts = towerParts(tower)
  return `#version 300 es
precision highp float;
precision highp int;

// The tower's measurements are uniforms (towerUniforms), so one program serves every site's tower; each tower had its
// own program, and each took Direct3D seconds to compile (2026-11-30). x apothem, y bottom, z top, w bevel (km).
uniform vec4 PLINTH, SHAFT, CORBEL, FLOOR;
uniform float BEVEL_DROP, FLOOR_TOP, ROSE_M;
uniform vec2 CENTRE;
// Always 1: loop counts are multiplied by it so Direct3D's compiler cannot unroll them.
uniform int uOne;
${parts.parapet ? prismConst("PARAPET_OUT", parts.parapet.outer) : ""}
${parts.parapet ? prismConst("PARAPET_IN", parts.parapet.inner) : ""}
const bool HAS_PARAPET = ${parts.parapet ? "true" : "false"};
const vec3 MARBLE = ${vec3(MARBLE_COLOR)};
const vec3 INLAY = ${vec3(INLAY_COLOR)};
const vec3 VEIN = ${vec3(VEIN_COLOR)};
const vec3 VEIN_STRENGTH = ${vec3(VEIN_STRENGTH)};
const float SHEEN = ${SHEEN.toFixed(3)};
const float SHEEN_POWER = ${SHEEN_POWER.toFixed(1)};
const float PI = 3.141592653589793;

uniform vec2 uResolution;
uniform float uPixel, uPlane;
uniform vec3 uForward, uRight, uUp, uSun;
uniform float uDay, uFarSkylight;
// The light by night (sim/shrine.js nightLight: dimmer at the Alsos, so the marble doesn't glare over the dark forest).
uniform float uNightLight;
// Synydron's gallery (sim/shrine.js SYNYDRON_TOWER.glass): a round disc of smoked grey glass, blended over the scene,
// with nothing under it.
uniform int uGlass;
// What lies behind the glass: a copy of the frame so far, mipmapped, read back blurred (frosted: ground glass softens
// the island below; the user's call, 2026-12-01, which also hides the terrain's stair-steps under the gallery).
uniform sampler2D uBehind;
uniform float uBlurPx;
// The glass: how much light it lets through looking straight down, and its refractive index (for the reflection).
const vec3 GLASS_THROUGH = vec3(.64, .66, .68);
const float GLASS_INDEX = 2.;

out vec4 fragColor;

const vec2 AXES[4] = vec2[4](vec2(1., 0.), vec2(.70710678, .70710678), vec2(0., 1.), vec2(-.70710678, .70710678));

// A ray from the eye through an eight-sided prism (x apothem, y bottom, z top, w bevel: the width of a sloping rim along
// the top outer edges that drops BEVEL_DROP, 0 for none), centred at CENTRE. Returns false on a miss; otherwise the entry and exit distances and outward normals.
bool prism(vec3 r, vec4 p, out float tIn, out float tOut, out vec3 nIn, out vec3 nOut) {
  tIn = -1e9; tOut = 1e9; nIn = vec3(0.); nOut = vec3(0.);
  for (int k = 0; k < (5) * uOne; k++) {
    vec3 normal = k < 4 ? vec3(AXES[k], 0.) : vec3(0., 0., 1.);
    float offset = k < 4 ? dot(CENTRE, AXES[k]) : 0.;
    float lo = k < 4 ? offset - p.x : p.y;
    float hi = k < 4 ? offset + p.x : p.z;
    float d = dot(r, normal);
    if (abs(d) < 1e-9) {
      if (lo > 0. || hi < 0.) return false;
      continue;
    }
    float t0 = lo / d, t1 = hi / d;
    vec3 n0 = -normal, n1 = normal;
    if (t0 > t1) { float t = t0; t0 = t1; t1 = t; vec3 n = n0; n0 = n1; n1 = n; }
    if (t0 > tIn) { tIn = t0; nIn = n0; }
    if (t1 < tOut) { tOut = t1; nOut = n1; }
  }
  if (p.w > 0. && BEVEL_DROP > 0.) {
    for (int k = 0; k < (8) * uOne; k++) {
      vec2 axis = AXES[k % 4] * (k < 4 ? 1. : -1.);
      vec3 normal = normalize(vec3(axis * BEVEL_DROP, p.w));
      float along = BEVEL_DROP * dot(r.xy, axis) + p.w * r.z;
      float limit = BEVEL_DROP * (p.x - p.w + dot(CENTRE, axis)) + p.w * p.z;
      if (abs(along) < 1e-9) {
        if (limit < 0.) return false;
        continue;
      }
      float t = limit / along;
      if (along > 0.) { if (t < tOut) { tOut = t; nOut = normal; } }
      else if (t > tIn) { tIn = t; nIn = normal; }
    }
  }
  return tIn <= tOut && tOut > 0.;
}

// A ray from the eye (above it) onto a round disc: radius p.x, bottom p.y, top p.z, its axis at CENTRE. Returns the
// distance (or -1) and the outward normal: the top face, or the rim.
float disc(vec3 r, vec4 p, out vec3 n) {
  n = vec3(0., 0., 1.);
  if (r.z >= 0.) return -1.;
  float t = p.z / r.z;
  if (length(t * r.xy - CENTRE) <= p.x) return t;
  float a = dot(r.xy, r.xy), b = -2. * dot(r.xy, CENTRE), c = dot(CENTRE, CENTRE) - p.x * p.x;
  float k = b * b - 4. * a * c;
  if (k < 0.) return -1.;
  t = (-b - sqrt(k)) / (2. * a);
  float z = t * r.z;
  if (t <= 0. || z < p.y || z > p.z) return -1.;
  n = vec3(normalize(t * r.xy - CENTRE), 0.);
  return t;
}

void solid(vec3 r, vec4 p, int part, inout float best, inout vec3 normal, inout int hitPart) {
  float tIn, tOut; vec3 nIn, nOut;
  if (prism(r, p, tIn, tOut, nIn, nOut) && tIn > 0. && tIn < best) { best = tIn; normal = nIn; hitPart = part; }
}

// The compass rose: 1 inside the dark inlay, 0 marble. q is metres (east, north) from the
// rose's centre.
int rose(vec2 q) {
  float r = length(q);
  if (r > ROSE_M) return 0;
  // The ring.
  if (r > ROSE_M - .09 && r < ROSE_M - .03) return 1;
  // Eight points: the cardinal ones reach the ring, the intercardinal ones are shorter.
  for (int k = 0; k < (8) * uOne; k++) {
    float angle = float(k) * PI / 4.;
    vec2 dir = vec2(sin(angle), cos(angle));   // toward the eight faces
    float along = dot(q, dir);
    float across = abs(dot(q, vec2(dir.y, -dir.x)));
    float len = (k % 2 == 0 ? ROSE_M - .12 : (ROSE_M - .12) * .62);
    float halfWidth = (k % 2 == 0 ? .17 : .11) * (1. - along / len);
    if (along > 0. && along < len && across < halfWidth) return 1;
  }
  // The small boss at the centre.
  if (r < .08) return 1;
  return 0;
}

float hash(vec3 p) {
  p = fract(p * vec3(.1031, .1030, .0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  vec3 w = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), w.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), w.x), w.y),
             mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), w.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), w.x), w.y), w.z);
}
float fbm(vec3 p) {
  float sum = 0., amp = .5;
  for (int i = 0; i < (4) * uOne; i++) { sum += amp * noise(p); p *= 2.03; amp *= .5; }
  return sum;
}

${PROJECTION_GLSL}

void main() {
  vec2 uv = (gl_FragCoord.xy - .5 * uResolution) * uPixel;
  vec3 r = paniniRay(uv);

  float best = 1e9;
  vec3 normal = vec3(0.);
  int part = -1;   // 0 plinth, 1 shaft, 2 corbel, 3 floor, 4 parapet
  if (uGlass == 1) {
    vec3 n;
    float t = disc(r, FLOOR, n);
    if (t < 0.) discard;
    vec3 m = t * r * 1000.;
    // Reflection by Schlick's approximation for the glass's index: weak looking straight down, a mirror at a graze.
    float f0 = pow((GLASS_INDEX - 1.) / (GLASS_INDEX + 1.), 2.);
    float cosine = max(0., -dot(r, n));
    float fresnel = f0 + (1. - f0) * pow(1. - cosine, 5.);
    // What it reflects: the sky (paler toward the horizon), or the sun's glint.
    vec3 reflected = reflect(r, n);
    vec3 sky = mix(vec3(.62, .72, .86), vec3(.2, .36, .66), smoothstep(0., .6, reflected.z)) * (.06 + uDay) + uNightLight * .3;
    vec3 col = sky * fresnel + vec3(1., .97, .9) * uDay * pow(max(0., dot(reflected, uSun)), 3000.) * 3.;
    // Through it: grey, darker the longer the path through the glass (refraction shortens the slant inside).
    float inside = 1. / max(.25, sqrt(1. - (1. - cosine * cosine) / (GLASS_INDEX * GLASS_INDEX)));
    vec3 through = pow(GLASS_THROUGH, vec3(inside)) * (1. - fresnel);
    float frost = 0.;
    if (n.z > .99) {
      // The compass rose, frosted into the glass.
      if (rose(m.xy - CENTRE * 1000.) == 1) frost = .55;
    } else {
      // The polished rim: thick glass seen edge-on, light caught inside it (mostly reflected back within).
      frost = .7;
      col += vec3(.7, .74, .78) * (.25 + .6 * uDay) * .5;
    }
    col += vec3(.85, .87, .9) * (uNightLight + .55 * uDay) * frost * .6;
    through *= 1. - frost;
    // What passes through: the scene behind, blurred (a ring of taps read from a coarser mip level, more where frosted),
    // and dimmed grey.
    vec2 here = gl_FragCoord.xy / uResolution;
    float radius = uBlurPx * (1. + frost);
    float lod = log2(max(1., radius * .5));
    vec3 behind = textureLod(uBehind, here, lod).rgb * .2;
    for (int k = 0; k < (12) * uOne; k++) {
      float a = float(k) * 2.39996, d = sqrt((float(k) + .5) / 12.);
      behind += textureLod(uBehind, here + vec2(cos(a), sin(a)) * d * radius / uResolution, lod).rgb * (.8 / 12.);
    }
    fragColor = vec4(col + behind * through, 1.);
    return;
  }
  // The four solids in a loop (counted via uOne), not four calls: Direct3D's compiler copies a function into every place
  // it is called (2026-12-10, for compile time). Same order, so the nearest hit wins as before.
  for (int k = 0; k < 4 * uOne; k++) {
    vec4 p = k == 0 ? PLINTH : (k == 1 ? SHAFT : (k == 2 ? CORBEL : FLOOR));
    solid(r, p, k, best, normal, part);
  }
${parts.parapet ? `  // The parapet ring: the outer prism's span, less the inner prism's.
  float oIn, oOut, iIn, iOut; vec3 onIn, onOut, inIn, inOut;
  if (prism(r, PARAPET_OUT, oIn, oOut, onIn, onOut)) {
    bool inner = prism(r, PARAPET_IN, iIn, iOut, inIn, inOut);
    float enter = max(oIn, 0.);
    if (!inner || enter < iIn || enter >= iOut) {
      if (oIn > 0. && oIn < best) { best = oIn; normal = onIn; part = 4; }
    } else if (iOut < oOut && iOut < best) {
      best = iOut; normal = -inOut; part = 4;
    }
  }` : "  // No parapet (TOWER.parapet is false)."}
  if (part < 0) discard;

  vec3 p = best * r;
  vec3 m = p * 1000.;   // metres, for texture scale

  // Marble: a near-white stone with soft cloudy mottling and three systems of veins, each a line where a warped
  // wave crosses zero, its width held to at least a pixel (a thinner vein fades instead of sparkling).
  float mottle = fbm(m * .35);
  float cloud = fbm(m * .9 + 3.);
  vec3 albedo = MARBLE * (.95 + .06 * mottle) - vec3(.05, .045, .03) * smoothstep(.45, .8, cloud);
  // Bold primaries: winding diagonals, strongly warped.
  float primary = sin(dot(m, vec3(1.1, .7, 1.4)) + 6.5 * fbm(m * .3 + 7.) + 2.5 * fbm(m * 1.1 + 2.));
  // A finer set crossing them.
  float second = sin(dot(m, vec3(-1.6, 2.4, .9)) + 4. * fbm(m * .55 + 19.) + 1.5 * fbm(m * 2.3 + 5.));
  // A faint hairline set at a third angle, finer and more broken up (contours of plain noise closed into rings, which
  // marble veins don't).
  float hair = sin(dot(m, vec3(2.7, -1.1, 1.9)) + 3. * fbm(m * .8 + 31.) + 1.2 * fbm(m * 3. + 11.));
  vec3 waves = vec3(primary, second, hair);
  vec3 widths = vec3(.07, .045, .03);
  vec3 pixel = max(fwidth(waves), vec3(1e-4));
  vec3 core = 1. - smoothstep(vec3(0.), max(widths, pixel), abs(waves));
  core *= min(vec3(1.), widths / pixel + .3);
  // The primaries bleed a soft grey halo into the stone around them.
  float bleed = 1. - smoothstep(0., .25, abs(primary));
  albedo = mix(albedo, albedo * .85, bleed * .35);
  for (int k = 0; k < (3) * uOne; k++) albedo = mix(albedo, VEIN, core[k] * VEIN_STRENGTH[k]);

  float occlusion = 1.;
  if (part == 3 && normal.z > .99) {
    // The compass rose, inlaid flush at the centre of the floor.
    vec2 q = m.xy - CENTRE * 1000.;
    if (rose(q) == 1) albedo = INLAY * (.9 + .2 * mottle);
    // Darker where the floor meets the parapet, when there is one.
    if (HAS_PARAPET) {
      vec2 a = abs(q);
      float toWall = ${f(tower.parapetApothemKm * 1000)} - max(max(a.x, a.y), (a.x + a.y) * .70710678);
      occlusion *= mix(.68, 1., smoothstep(0., .5, toWall));
    }
  } else if (part == 4 && normal.z < .5) {
    // The parapet's faces, darker toward the floor.
    occlusion *= mix(.75, 1., smoothstep(0., .45, (p.z - FLOOR_TOP) * 1000.));
  }
  // Vertical faces see less of the sky than horizontal ones.
  float sky = normal.z > .5 ? 1. : .78;

  // The scene's terrain light model (gl/surface.js A), near-field terms only.
  float diffuse = max(0., dot(normal, uSun));
  float light = uNightLight + .38 * uDay * sky + .46 * uDay * diffuse + uFarSkylight;
  vec3 col = albedo * light * occlusion;
  // The polish: a soft sheen where the sun glances off toward the eye.
  float glance = max(0., dot(reflect(r, normal), uSun));
  col += SHEEN * uDay * pow(glance, SHEEN_POWER) * vec3(1., .98, .94) * occlusion;

  float vx = uv.x / uPlane * .51, vy = uv.y / uPlane * .66;
  float vig = 1. - .10 * min(1., vx * vx + vy * vy);
  fragColor = vec4(vig * col, 1.);
}`
}

const vertexSource = `#version 300 es
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0., 1.); }`

const UNIFORM_NAMES = ["uNightLight", "uResolution", "uPixel", "uPlane", "uForward", "uRight", "uUp", "uSun", "uDay", "uFarSkylight", "uPanini",
  "PLINTH", "SHAFT", "CORBEL", "FLOOR", "BEVEL_DROP", "FLOOR_TOP", "ROSE_M", "CENTRE", "uOne", "uGlass", "uBehind", "uBlurPx"]

// Returns { draw(frame, { site, width, height }), destroy() }. Draws only at a site with a tower: one program for every
// tower, its measurements set per draw. (The parapet switch is compiled in from TOWER and shared by every tower.)
// The pillar tower's shader sources, for the shader lab (perf.js).
export function shrineShaderSources() {
  return { vertex: vertexSource, fragment: fragmentSource(TOWER) }
}

export function createShrine(gl) {
  const built = []
  try {
    const prog = program(gl, vertexSource, fragmentSource(TOWER))
    built.push(() => gl.deleteProgram(prog))
    const U = Object.fromEntries(UNIFORM_NAMES.map(name => [name, gl.getUniformLocation(prog, name)]))
    const vao = fullscreenTriangle(gl)
    built.push(() => gl.deleteVertexArray(vao))
    // (A part a tower lacks, such as a floating gallery's shaft, is a prism of no width: never hit.)
    // The frame copied for the glass to blur (Synydron), reallocated when the canvas changes size.
    let behind = null, behindW = 0, behindH = 0
    const copyBehind = (width, height) => {
      if (!behind || behindW !== width || behindH !== height) {
        if (behind) gl.deleteTexture(behind)
        behind = gl.createTexture()
        gl.bindTexture(gl.TEXTURE_2D, behind)
        gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(width, height))) + 1, gl.RGB8, width, height)   // RGB: the canvas has no alpha (copying it into RGBA is an error)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
        behindW = width; behindH = height
      }
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, behind)
      gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, width, height)
      gl.generateMipmap(gl.TEXTURE_2D)
    }
    const prism = ({ apothem, bottom, top, bevel = 0 } = { apothem: 0, bottom: 0, top: 0 }) => [apothem, bottom, top, bevel]

    return {
      draw(frame, { site, width, height }) {
        const tower = towerFor(site)
        if (!tower) return
        const parts = towerParts(tower)
        gl.useProgram(prog)
        gl.uniform4fv(U.PLINTH, prism(parts.solids.plinth))
        gl.uniform4fv(U.SHAFT, prism(parts.solids.shaft))
        gl.uniform4fv(U.CORBEL, prism(parts.solids.corbel))
        gl.uniform4fv(U.FLOOR, prism(parts.solids.floor))
        gl.uniform1f(U.BEVEL_DROP, parts.solids.floor.bevelDrop ?? 0)
        gl.uniform1f(U.FLOOR_TOP, parts.floorTop)
        gl.uniform1f(U.ROSE_M, tower.roseRadiusKm * 1000)
        gl.uniform2fv(U.CENTRE, parts.centre)
        gl.uniform1i(U.uOne, 1)
        gl.uniform1f(U.uNightLight, tower.nightLight ?? .14)
        gl.uniform1i(U.uGlass, tower.glass ? 1 : 0)
        if (tower.glass) {
          copyBehind(width, height)
          gl.uniform1i(U.uBehind, 0)
          // About 7 CSS pixels of blur, whatever the screen's density.
          gl.uniform1f(U.uBlurPx, 7 * height / Math.max(1, gl.canvas.clientHeight || height))
        }
        gl.bindVertexArray(vao)
        // Opaque: the glass draws what lies behind it itself, blurred.
        gl.disable(gl.BLEND)
        gl.uniform2f(U.uResolution, width, height)
        gl.uniform1f(U.uPixel, frame.pixel)
        gl.uniform1f(U.uPlane, frame.plane)
        gl.uniform3fv(U.uForward, frame.forward)
        gl.uniform3fv(U.uRight, frame.right)
        gl.uniform3fv(U.uUp, frame.up)
        gl.uniform1f(U.uPanini, frame.panini ?? 0)
        gl.uniform3fv(U.uSun, frame.sun)
        gl.uniform1f(U.uDay, frame.day)
        gl.uniform1f(U.uFarSkylight, frame.farSkylight)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        // The blend state the other passes expect.
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
        gl.bindVertexArray(null)
      },
      destroy() {
        if (behind) gl.deleteTexture(behind)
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
