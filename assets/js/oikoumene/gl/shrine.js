// The Telesterion tower (sim/shrine.js), drawn as its own full-screen pass that ray-casts the tower's eight-sided
// prisms. It is the nearest thing to the observer and it is solid, so it is drawn last and opaque: whatever lies
// behind it (sky, terrain, Drakon, aurora, ground flowers) is simply covered. Flowers growing on the gallery would
// need their own handling; there are none yet.
//
// First pass: plain white marble with soft veining, the scene's terrain light model (so it sits in the same day and
// night as the ground), soft darkening where the parapet meets the floor, and a compass rose inlaid at the centre of
// the floor: an eight-pointed star of dark stone in a ring. In the ancient world the rose marks the eight mundane
// directions a person could walk, to reveal by contrast the ninth, up out of the map: so no point is singled out.
import { program, fullscreenTriangle } from "./context.js"
import { towerParts, hasShrine, TOWER } from "../sim/shrine.js"

export const MARBLE_COLOR = [.86, .85, .81]
export const INLAY_COLOR = [.22, .24, .27]

const f = value => value.toFixed(7)
const vec3 = values => `vec3(${values.map(value => value.toFixed(3)).join(", ")})`

function prismConst(name, { apothem, bottom, top }) {
  return `const vec3 ${name} = vec3(${f(apothem)}, ${f(bottom)}, ${f(top)});`
}

function fragmentSource() {
  const parts = towerParts()
  return `#version 300 es
precision highp float;
precision highp int;

${prismConst("PLINTH", parts.solids.plinth)}
${prismConst("SHAFT", parts.solids.shaft)}
${prismConst("CORBEL", parts.solids.corbel)}
${prismConst("FLOOR", parts.solids.floor)}
${parts.parapet ? prismConst("PARAPET_OUT", parts.parapet.outer) : ""}
${parts.parapet ? prismConst("PARAPET_IN", parts.parapet.inner) : ""}
const bool HAS_PARAPET = ${parts.parapet ? "true" : "false"};
const float FLOOR_TOP = ${f(parts.floorTop)};
const float ROSE_M = ${(TOWER.roseRadiusKm * 1000).toFixed(3)};
const vec3 MARBLE = ${vec3(MARBLE_COLOR)};
const vec3 INLAY = ${vec3(INLAY_COLOR)};
const vec2 CENTRE = vec2(${f(parts.centre[0])}, ${f(parts.centre[1])});
const float PI = 3.141592653589793;

uniform vec2 uResolution;
uniform float uPixel, uPlane;
uniform vec3 uForward, uRight, uUp, uSun;
uniform float uDay, uFarSkylight;

out vec4 fragColor;

const vec2 AXES[4] = vec2[4](vec2(1., 0.), vec2(.70710678, .70710678), vec2(0., 1.), vec2(-.70710678, .70710678));

// A ray from the eye through an eight-sided prism (x apothem, y bottom, z top), centred at CENTRE. Returns false on a miss; otherwise
// the entry and exit distances and outward normals.
bool prism(vec3 r, vec3 p, out float tIn, out float tOut, out vec3 nIn, out vec3 nOut) {
  tIn = -1e9; tOut = 1e9; nIn = vec3(0.); nOut = vec3(0.);
  for (int k = 0; k < 5; k++) {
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
  return tIn <= tOut && tOut > 0.;
}

void solid(vec3 r, vec3 p, int part, inout float best, inout vec3 normal, inout int hitPart) {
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
  for (int k = 0; k < 8; k++) {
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
  for (int i = 0; i < 4; i++) { sum += amp * noise(p); p *= 2.03; amp *= .5; }
  return sum;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - .5 * uResolution) * uPixel;
  vec3 r = normalize(uForward + uv.x * uRight + uv.y * uUp);

  float best = 1e9;
  vec3 normal = vec3(0.);
  int part = -1;   // 0 plinth, 1 shaft, 2 corbel, 3 floor, 4 parapet
  solid(r, PLINTH, 0, best, normal, part);
  solid(r, SHAFT, 1, best, normal, part);
  solid(r, CORBEL, 2, best, normal, part);
  solid(r, FLOOR, 3, best, normal, part);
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

  // Marble: a pale base with faint mottling and thin, wandering grey veins.
  float mottle = fbm(m * .35);
  float vein = abs(sin((m.x * .45 + m.y * .3 + m.z * .8) + 5.5 * fbm(m * .22 + 7.)));
  float veins = 1. - .16 * (1. - smoothstep(.0, .09, vein));
  vec3 albedo = MARBLE * (.93 + .10 * mottle) * veins;

  float occlusion = 1.;
  if (part == 3 && normal.z > .5) {
    // The compass rose, inlaid flush at the centre of the floor.
    vec2 q = m.xy - CENTRE * 1000.;
    if (rose(q) == 1) albedo = INLAY * (.9 + .2 * mottle);
    // Darker where the floor meets the parapet, when there is one.
    if (HAS_PARAPET) {
      vec2 a = abs(q);
      float toWall = ${f(TOWER.parapetApothemKm * 1000)} - max(max(a.x, a.y), (a.x + a.y) * .70710678);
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
  float light = .14 + .38 * uDay * sky + .46 * uDay * diffuse + uFarSkylight;
  vec3 col = albedo * light * occlusion;

  float vx = uv.x / uPlane * .51, vy = uv.y / uPlane * .66;
  float vig = 1. - .10 * min(1., vx * vx + vy * vy);
  fragColor = vec4(vig * col, 1.);
}`
}

const vertexSource = `#version 300 es
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0., 1.); }`

const UNIFORM_NAMES = ["uResolution", "uPixel", "uPlane", "uForward", "uRight", "uUp", "uSun", "uDay", "uFarSkylight"]

// Returns { draw(frame, { site, width, height }), destroy() }. Draws only at a site with the tower.
export function createShrine(gl) {
  const built = []
  try {
    const prog = program(gl, vertexSource, fragmentSource())
    built.push(() => gl.deleteProgram(prog))
    const vao = fullscreenTriangle(gl)
    built.push(() => gl.deleteVertexArray(vao))
    const U = Object.fromEntries(UNIFORM_NAMES.map(name => [name, gl.getUniformLocation(prog, name)]))

    return {
      draw(frame, { site, width, height }) {
        if (!hasShrine(site)) return
        gl.useProgram(prog)
        gl.bindVertexArray(vao)
        gl.disable(gl.BLEND)
        gl.uniform2f(U.uResolution, width, height)
        gl.uniform1f(U.uPixel, frame.pixel)
        gl.uniform1f(U.uPlane, frame.plane)
        gl.uniform3fv(U.uForward, frame.forward)
        gl.uniform3fv(U.uRight, frame.right)
        gl.uniform3fv(U.uUp, frame.up)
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
