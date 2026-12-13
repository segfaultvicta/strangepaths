// The seabed round Synydron (2026-12-12; docs/design-plans/2026-12-12-ocean.md): what lies under the clear water near the
// coast. Baked once, on the GPU, the first time the open sea is drawn, into a map of the ring of sea round the island:
// bearing across, distance out from the waterline up (SEABED_REACH_KM). From the beach out: bright sand with bars, a
// lagoon with seagrass and coral heads, each in its ring of bare sand; a barrier reef just under the surface, broken by
// passes and broadest to windward; its outer slope in spurs and grooves; then the drop into blue. No coral by the
// river's mouth. gl/ocean.js looks at it through the water (seaBody).
//   R √(depth / SEABED_DEEP_M)   G coral   B seagrass   A the coral's kind (0–1, its colour when it blooms)
import { program, fullscreenTriangle } from "./context.js"
import { islandShore } from "../sim/terrain.js"
import { tau, mix } from "../sim/maths.js"

export const SEABED_REACH_KM = 8
export const SEABED_DEEP_M = 200
const WIDTH = 8192, HEIGHT = 512, SHORE = 1024

// Where the river meets the sea (km east, north): along its course, the first point past the waterline.
export function riverMouth({ island, river }) {
  const past = ([x, y]) => Math.hypot(x, y) - islandShore(island, Math.atan2(x, y))
  for (let i = 1; i < river.points.length; i++) {
    const a = river.points[i - 1], b = river.points[i]
    if (past(a) < 0 && past(b) >= 0) {
      let low = 0, high = 1
      for (let k = 0; k < 24; k++) {
        const middle = (low + high) / 2
        if (past([mix(a[0], b[0], middle), mix(a[1], b[1], middle)]) < 0) low = middle; else high = middle
      }
      return [mix(a[0], b[0], high), mix(a[1], b[1], high)]
    }
  }
  return river.points.at(-1)
}

const vertexSource = `#version 300 es
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0., 1.); }`

const fragmentSource = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uShore;
uniform vec2 uSize, uMouth;
uniform int uOne;
out vec4 fragColor;
const float TAU = 6.283185307179586;
uint mixed(uint x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; return x ^ (x >> 16); }
vec3 random(vec2 cell, uint salt) {
  uvec2 c = uvec2(ivec2(cell) + 32768);
  uint h = mixed(c.x + mixed(c.y + mixed(salt)));
  return vec3(h & 1023u, (h >> 10) & 1023u, (h >> 20) & 1023u) / 1023.;
}
float noise(vec2 p, uint salt) {
  vec2 i = floor(p), f = p - i;
  f = f * f * (3. - 2. * f);
  return mix(mix(random(i, salt).x, random(i + vec2(1., 0.), salt).x, f.x),
             mix(random(i + vec2(0., 1.), salt).x, random(i + 1., salt).x, f.x), f.y);
}
float fbm(vec2 p, uint salt) {
  float sum = 0., gain = .533;
  for (int i = 0; i < 4 * uOne; i++) { sum += gain * noise(p, salt + uint(i)); p = mat2(.8, .6, -.6, .8) * p * 2.07; gain *= .5; }
  return sum;
}
// Coral heads: one to a cell at most, round and ragged. x how much coral, y the ring of bare sand round it, z its kind.
vec3 heads(vec2 p, float cell, float share, uint salt) {
  vec2 at = floor(p / cell);
  vec3 found = vec3(0.);
  float ragged = (noise(p / cell * 5., salt + 9u) - .5) * .5;
  for (int j = -1; j < 2 * uOne; j++) for (int i = -1; i < 2 * uOne; i++) {
    vec2 c = at + vec2(i, j);
    vec3 u = random(c, salt), v = random(c, salt + 1u);
    if (v.x > share) continue;
    float radius = mix(.1, .34, u.z * u.z), far = length(p / cell - c - .2 - .6 * u.xy) / radius + ragged;
    float coral = 1. - smoothstep(.75, 1.05, far);
    if (coral > found.x) { found.x = coral; found.z = v.y; }
    found.y = max(found.y, 1. - smoothstep(1.5, 1.9, far));
  }
  return found;
}
void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  float at = uv.x * ${SHORE}., bearing = uv.x * TAU;
  int i = int(at);
  vec2 shore = mix(texelFetch(uShore, ivec2(i % ${SHORE}, 0), 0).xy, texelFetch(uShore, ivec2((i + 1) % ${SHORE}, 0), 0).xy, fract(at));
  vec2 radial = vec2(sin(bearing), cos(bearing)), onward = vec2(radial.y, -radial.x);
  vec2 outward = normalize(radial - onward * shore.y / shore.x);
  float beyond = uv.y * ${SEABED_REACH_KM.toFixed(2)};
  vec2 p = radial * (shore.x + beyond);
  float off = beyond * dot(outward, radial);

  // The trade wind comes from the north-west; the reef is broadest there.
  float windward = smoothstep(-.6, .8, dot(outward, vec2(-.866, .5)));
  float toMouth = length(p - uMouth), estuary = exp(-toMouth * toMouth / 5.);
  float broad = fbm(p / 3.1, 11u), middling = fbm(p / .9, 23u), fine = fbm(p / .22, 37u);

  // Sand: shelving into a lagoon, barred near the beach.
  float lagoon = .25 + 6.5 * smoothstep(0., 1.5, off) * (.45 + 1.1 * middling);
  lagoon += (.75 * sin(off * TAU / .19 + fine * 7. + middling * 16.) + .3) * smoothstep(.35, .6, noise(p / .8, 211u)) * smoothstep(.02, .12, off) * (1. - smoothstep(.35, .9, off));
  // Sand banks, nearly dry, out in the lagoon.
  float bank = smoothstep(.6, .72, fbm(p / 1.4, 51u)) * smoothstep(.5, 1., off);
  lagoon = mix(lagoon, .7, bank * .85);

  // The reef's line, wandering, and where it stands.
  float line = 1.9 + 2.2 * (broad - .5) * 2. * .7 + .5 * windward;
  line = max(line, .7);
  float stands = smoothstep(.34, .5, noise(p / 1.7, 71u)) * (1. - smoothstep(.25, .6, estuary)) * (.45 + .55 * windward);
  float out_ = off - line - .12 * (fine - .5);
  float crest = exp(-pow(out_ / (.13 + .12 * windward), 2.)) * stands;
  float flat_ = smoothstep(-.55, -.05, out_) * (1. - smoothstep(0., .15, out_)) * stands;   // the reef flat behind it
  float depth = mix(lagoon, 1.1 + 1.2 * fine, max(crest, flat_ * .8));
  // The outer slope and the drop.
  float beyondReef = max(out_, 0.);
  float around = bearing * shore.x;
  float spur = .5 + .5 * sin(around * TAU / .13 + (fbm(p / .4, 83u) - .5) * 18.);
  float slopeZone = smoothstep(.02, .15, out_) * (1. - smoothstep(.45, .95, out_)) * (.35 + .65 * stands);
  depth += 34. * beyondReef + 46. * beyondReef * beyondReef - 2.5 * spur * slopeZone;

  // What grows there.
  // (In colonies, with open sand between: spread evenly they looked like a leopard's spots.)
  float colony = smoothstep(.42, .64, fbm(p / 1.25, 191u));
  vec3 large = heads(p, .42, .06 + .6 * colony, 101u), small = heads(p, .13, .02 + .85 * colony * colony, 131u);
  float inLagoon = smoothstep(.25, .6, off) * (1. - smoothstep(-.1, .2, out_)) * (1. - smoothstep(.15, .5, estuary)) * (1. - bank);
  float coral = max(large.x, small.x * .85) * inLagoon;
  depth = mix(depth, max(depth * .35, .9), coral * .8);
  float kind = large.x >= small.x ? large.z : small.z;
  float reef = max(crest, flat_ * smoothstep(.35, .6, fine + .25 * middling));
  reef = max(reef, slopeZone * smoothstep(.35, .7, spur) * (.5 + .5 * fine));
  kind = mix(kind, fbm(p / .5, 151u), step(coral, reef));
  coral = max(coral, reef * (.75 + .25 * fine));
  float grass = smoothstep(.5, .62, fbm(p / .55, 171u)) * smoothstep(.08, .25, off) * (1. - smoothstep(1.2, 2.2, off)) * (1. - bank);
  grass *= (1. - max(large.y, small.y) * inLagoon) * (1. - coral) * (.6 + .4 * fine);
  // At the map's outer edge it is simply deep.
  depth = mix(depth, ${SEABED_DEEP_M.toFixed(1)}, smoothstep(.8, 1., uv.y));
  fragColor = vec4(sqrt(clamp(depth / ${SEABED_DEEP_M.toFixed(1)}, 0., 1.)), coral, grass, kind);
}`

// The bake's source, for compile checks.
export const seabedShaderSources = () => ({ vertex: vertexSource, fragment: fragmentSource })

// Bakes the map and returns its texture. shore: gl/ocean.js oceanShore's table; mouth: riverMouth. Leaves the default
// framebuffer bound, blending on, and the viewport to the caller.
export function bakeSeabed(gl, { shore, mouth }) {
  const width = Math.min(WIDTH, gl.getParameter(gl.MAX_TEXTURE_SIZE) || WIDTH)
  const prog = program(gl, vertexSource, fragmentSource, "seabed bake")
  const vao = fullscreenTriangle(gl)
  const shoreTexture = gl.createTexture(), baked = gl.createTexture(), framebuffer = gl.createFramebuffer()
  const set = entries => { for (const [key, value] of entries) gl.texParameteri(gl.TEXTURE_2D, key, value) }
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D, baked)
  gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(width)) + 1, gl.RGBA8, width, HEIGHT)
  set([[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
  // Seen at a slant from far off: filtered along the view and across it separately.
  const anisotropic = gl.getExtension("EXT_texture_filter_anisotropic")
  if (anisotropic) gl.texParameterf(gl.TEXTURE_2D, anisotropic.TEXTURE_MAX_ANISOTROPY_EXT, 8)
  gl.bindTexture(gl.TEXTURE_2D, shoreTexture)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, SHORE, 1, 0, gl.RGBA, gl.FLOAT, shore)
  set([[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST]])
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, baked, 0)
  gl.viewport(0, 0, width, HEIGHT)
  gl.disable(gl.BLEND)
  gl.useProgram(prog)
  gl.bindVertexArray(vao)
  gl.uniform1i(gl.getUniformLocation(prog, "uShore"), 0)
  gl.uniform2f(gl.getUniformLocation(prog, "uSize"), width, HEIGHT)
  gl.uniform2f(gl.getUniformLocation(prog, "uMouth"), mouth[0], mouth[1])
  gl.uniform1i(gl.getUniformLocation(prog, "uOne"), 1)
  gl.drawArrays(gl.TRIANGLES, 0, 3)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  gl.bindTexture(gl.TEXTURE_2D, baked)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.enable(gl.BLEND)
  gl.bindVertexArray(null)
  gl.deleteFramebuffer(framebuffer)
  gl.deleteTexture(shoreTexture)
  gl.deleteVertexArray(vao)
  gl.deleteProgram(prog)
  return baked
}
