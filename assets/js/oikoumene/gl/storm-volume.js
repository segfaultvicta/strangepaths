// The Alsos's storm as a volume (2026-12-13; its sketch: docs/design-plans/2026-12-13-alsos-storm-sketch.html): towers
// and an anvil standing on the clouds layer's storm ceiling (gl/clouds.js), marched through per pixel in the layer's sky
// part. The layer keeps the storm's base (its dark ceiling, seen from beneath); the volume adds what rises above it.
//
// After the Nubis cloudscapes (Schneider, Guerrilla Games): a 3D Perlin–Worley shape eroded by Worley detail, a height
// profile, Beer's law with a powder term, a two-lobed phase, and several octaves of transmittance standing in for light
// scattered many times. Towers belong to the ground (a field fixed to the world): as the storm's leading edge reaches a
// place a tower grows there, stands, and slumps toward the trailing edge, so the storm grows forward rather than sliding.
import { program, fullscreenTriangle } from "./context.js"

export const STORM_NOISE_SIZE = 64, STORM_DETAIL_SIZE = 32
// The volume's look (km unless noted). Kept as numbers here, set as uniforms, so they can be tuned from the console.
export const STORM_VOLUME = {
  top: 12.5,       // tallest tops above the eye
  cell: 11,        // towers' size
  density: 14,     // extinction per km at full density
  anvil: 25,       // how far the anvil reaches ahead of the leading edge
  grow: 12,        // a tower grows over this much of the storm's travel
  billow: 2.4,     // billows' size
  erode: .45,      // detail erosion (0–1)
  steps: 260,      // most steps a ray takes
  lightSteps: 5,   // steps toward the sun
  rays: 1,         // the aureole's strength round the sun (gl/clouds.js aureole): a console knob
  rainbow: 1,      // the rainbows' strength (gl/clouds.js rainbow): a console knob
  humid: 1,        // the damp air's strength (gl/clouds.js HUMID_DEPTH): a console knob, with the storm's
}

const f = value => value.toFixed(5)

// Uniforms and functions for the clouds' fragment shader; it needs uFront, uStorm, uStormCloud, stormShift, uSun, uDay,
// uSkyColor, uLowColor, uBlush, uFlash, uK, murk() and uOne from there.
export const STORM_VOLUME_GLSL = `
uniform vec4 uVolume;        // on (0/1), tallest tops (km above the eye), towers' size (km), density
uniform vec4 uVolumeShape;   // anvil reach (km), grows over (km), billows' size (km), erosion
uniform ivec2 uVolumeSteps;  // steps, light steps
uniform highp sampler3D uStormBase, uStormDetail;

struct Column { float vigour, top, anvil; };
// The storm at a point (km east, north, up): how strong its tower is there (0–1), how tall, and the anvil above.
// Each height reads the ground's field a little displaced (by broad 3D noise, and leaning downwind as it rises): read
// straight up, the towers were columns with vertical walls, streaked up their sides.
Column columnAt(vec3 at) {
  Column c;
  float rise = max(at.z - uStormCloud.z, 0.);
  vec2 p = at.xy - uFront.xy * rise * .3
         + (textureLod(uStormBase, vec3(at.xy / 23., at.z / 11. + .37), 1.).gb - .55) * 4.;
  float along = dot(p, uFront.xy), across = dot(p, vec2(-uFront.y, uFront.x));
  float lead = uStorm.x + uStorm.y + stormShift(across, 0.), trail = uStorm.x - uStorm.y + stormShift(across, 1.);
  float behind = lead - along, depth = max(lead - trail, 1.);
  float inBand = smoothstep(0., 4., behind) * smoothstep(0., 6., along - trail);
  float age = behind / depth;
  float grow = smoothstep(0., uVolumeShape.y, behind) * (1. - .55 * smoothstep(.35, 1., age));
  // Domed: a Worley field peaks at each cell's middle.
  float cells = textureLod(uStormBase, vec3(p / (uVolume.z * 4.), .5), 0.).g * .75
              + textureLod(uStormBase, vec3(p / (uVolume.z * 1.7), .25), 0.).b * .25;
  c.vigour = inBand * grow * pow(clamp((cells - .2) / .7, 0., 1.), 1.6);
  float base = uStormCloud.z;
  c.top = base + 2.5 + (uVolume.y - base - 2.5) * sqrt(c.vigour);
  // The anvil: from the older towers forward past the leading edge, thinning out ahead.
  c.anvil = smoothstep(-depth * .7, -depth * .2, -behind) * (1. - smoothstep(0., max(uVolumeShape.x, .1), along - lead))
          * smoothstep(-6., 4., along - trail);
  return c;
}

// Density (per km) at a point (km east, north, up from the eye), at a footprint (km); without the detail when cheap.
float stormDensity(vec3 p, Column c, float footprint, bool cheap) {
  float base = uStormCloud.z;
  if (p.z < base - .1) return 0.;
  float h = (p.z - base) / max(c.top - base, .1);
  // (Weak towers are no cloud at all: given a floor, they spread a pale veil between the strong ones.)
  float profile = smoothstep(-.02, .06, h) * (1. - smoothstep(.62, 1.02, h)) * smoothstep(.0, .5, c.vigour);
  // (Thin: a thick anvil blacked out the whole sky beneath it.)
  float anvilH = uVolume.y - .8;
  float anvil = c.anvil * smoothstep(anvilH - 1.1, anvilH - .5, p.z) * (1. - smoothstep(anvilH + .1, anvilH + .6, p.z)) * .45;
  float coverage = max(profile, anvil);
  if (coverage <= .01) return 0.;
  // Billows rise through the towers as the storm travels (by its own travel, so scrubbing agrees).
  float tile = uVolumeShape.z * 6.;
  vec3 q = vec3(p.xy - uFront.xy * uStorm.x * .14, p.z - uStorm.x * .11) / tile;
  float lod = max(0., log2(footprint / tile * ${f(STORM_NOISE_SIZE)}));
  vec4 n = textureLod(uStormBase, q, lod);
  float fbm = n.g * .625 + n.b * .25 + n.a * .125;
  float shape = clamp((n.r - (fbm - 1.)) / (2. - fbm), 0., 1.);
  float d = clamp((shape - (1. - coverage)) / max(coverage, .01), 0., 1.);
  // The anvil is a smooth sheet (eroded, it broke into specks against the sky).
  if (profile < anvil) return anvil * smoothstep(.35, .75, shape) * .3 * uVolume.w;
  if (!cheap && d > 0.) {
    float detailTile = tile / 5.3;
    vec3 dn = textureLod(uStormDetail, q * 5.3, max(0., log2(footprint / detailTile * ${f(STORM_DETAIL_SIZE)}))).rgb;
    float detail = dn.r * .625 + dn.g * .25 + dn.b * .125;
    // Wispy at the base, billowy higher up.
    detail = mix(detail, 1. - detail, clamp(h * 4., 0., 1.));
    d = clamp((d - detail * uVolumeShape.w) / max(1. - detail * uVolumeShape.w, .01), 0., 1.);
  }
  return d * uVolume.w;
}

float stormPhase(float c, float g) { return (1. - g * g) / pow(1. + g * g - 2. * g * c, 1.5) / 12.566; }

// The storm along a ray (r, unit), split where the ray meets the layer (split: km across the ground): what lies before
// it (front) and beyond it (back), each premultiplied colour and transmittance.
void marchStorm(vec3 r, float split, float pixel, out vec4 front, out vec4 back) {
  front = vec4(0., 0., 0., 1.);
  back = vec4(0., 0., 0., 1.);
  if (uVolume.x <= 0. || uStorm.w <= 0.) return;
  float across = max(length(r.xy), 1e-4), base = uStormCloud.z;
  // Interleaved gradient noise: each pixel starts its steps a little apart, which hides their bands.
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  vec3 sunColour = vec3(1., .93, .82) * 2.6 * mix(vec3(1., .55, .3), vec3(1.), smoothstep(.02, .35, uSun.z)) * uDay;
  vec3 skyAmbient = uSkyColor * .8 + uLowColor * .15 + .01, groundAmbient = vec3(.04, .055, .05) * uDay + .004;
  float cosSun = dot(r, uSun);
  float phase = mix(stormPhase(cosSun, .6), stormPhase(cosSun, -.25), .45);
  vec3 light = vec3(0.);
  float through = 1., l = .3 + jitter * .5;
  bool split_ = false;
  for (int i = 0; i < 400 * uOne; i++) {
    if (i >= uVolumeSteps.x || l > 220.) break;
    float s = l * across, z = r.z * l + uK * s * s;
    if (!split_ && s >= split) { split_ = true; front = vec4(light, through); light = vec3(0.); through = 1.; }
    if (through < .01) { if (split_) break; l = split / across; continue; }
    // (Coarser than about 1/170 of the distance, the jittered starts showed as a screen of dots.)
    float stride = max(.12, l * .006);
    if (z > uVolume.y + 1.5) { if (r.z > 0.) break; l += stride * 2.; continue; }
    vec3 p = vec3(r.xy * l, z);
    Column col = columnAt(p);
    // Over empty air (no tower here, or above it; and not in the anvil's layer), stride.
    bool inTower = col.vigour > .01 && z < col.top + .3 && z > base - .1;
    bool inAnvil = col.anvil > .01 && z > uVolume.y - 2.6 && z < uVolume.y + 1.;
    // (Only while the stride's far end is empty too: landing inside a tower from a long stride, each pixel's jittered
    // start went in at a different depth, and thin cloud showed as a screen of dots.)
    if (!inTower && !inAnvil) {
      float skip = max(stride * 3., .8), ls = (l + skip) * across, lz = r.z * (l + skip) + uK * ls * ls;
      Column next = columnAt(vec3(r.xy * (l + skip), lz));
      bool empty = !(next.vigour > .01 && lz < next.top + .3 && lz > base - .1) && !(next.anvil > .01 && lz > uVolume.y - 2.6 && lz < uVolume.y + 1.);
      l += empty ? skip : stride;
      continue;
    }
    // (Filtered to the step as well as the pixel: finer noise, read every few hundred metres along the ray, changed
    // at random as the storm moved, and the towers flickered in patches.)
    float d = stormDensity(p, col, max(l * pixel, stride), false);
    if (d > 0.) {
      // Toward the sun: a few steps, each longer than the last.
      float depth = 0., step_ = .25;
      vec3 at = p;
      for (int j = 0; j < 10 * uOne; j++) {
        if (j >= uVolumeSteps.y) break;
        at += uSun * step_;
        depth += stormDensity(at, columnAt(at), step_, j > 1) * step_;
        step_ *= 1.9;
      }
      float lit = exp(-depth) + .35 * exp(-depth * .3) + .12 * exp(-depth * .08);
      float powder = 1. - exp(-d * 2.);
      float up = clamp((z - base) / (uVolume.y - base), 0., 1.);
      vec3 c = sunColour * phase * lit * mix(1., powder, .5) * 4. + mix(groundAmbient, skyAmbient, sqrt(up));
      c += vec3(.85, .34, .17) * uBlush * up * lit;
      // Lightning within it.
      float near = length(p.xy - uFlash.xy);
      c += vec3(.72, .74, 1.) * uFlash.z * 2.2 * exp(-near * near / 150.) * (.4 + up);
      float absorb = exp(-d * stride);
      // Into the air with distance.
      c = mix(c, murk(0.), 1. - exp(-s * .006));
      light += through * c * (1. - absorb);
      through *= absorb;
    }
    l += stride;
  }
  if (split_) back = vec4(light, through);
  else front = vec4(light, through);
}
`

// The two tiling noise volumes, made on the GPU (a few milliseconds): base (R Perlin–Worley, G B A Worley at rising
// frequency) and detail (Worley at three frequencies). Returns { base, detail, destroy }.
const GENERATOR = `#version 300 es
precision highp float;
precision highp int;
uniform int uKind, uLayer, uSize, uOne;
out vec4 fragColor;
float hashCell(ivec3 c, int seed) {
  uvec3 v = uvec3(c) * uvec3(1597334673u, 3812015801u, 2798796415u);
  uint n = (v.x ^ v.y ^ v.z ^ (uint(seed) * 747796405u)) * 1597334673u;
  n ^= n >> 16; n *= 2246822519u; n ^= n >> 13;
  return float(n) / 4294967295.;
}
// (No % on negative ints.)
ivec3 wrapCell(ivec3 c, int n) { return c - n * ivec3(floor(vec3(c) / float(n))); }
float worley(vec3 x, int cells, int seed) {
  vec3 f = x * float(cells);
  ivec3 i = ivec3(floor(f));
  float best = 9.;
  for (int k = 0; k < 27 * uOne; k++) {
    ivec3 c = i + ivec3(k - 3 * (k / 3), (k / 3) - 3 * (k / 9), k / 9) - 1;
    ivec3 w = wrapCell(c, cells);
    vec3 at = vec3(c) + vec3(hashCell(w, seed), hashCell(w, seed + 1), hashCell(w, seed + 2));
    best = min(best, dot(at - f, at - f));
  }
  return 1. - min(1., sqrt(best));
}
float perlin(vec3 x, int period, int seed) {
  vec3 f = x * float(period);
  ivec3 i = ivec3(floor(f));
  vec3 t = f - vec3(i), u = t * t * t * (t * (t * 6. - 15.) + 10.);
  float sum = 0.;
  for (int k = 0; k < 8 * uOne; k++) {
    ivec3 o = ivec3(k & 1, (k >> 1) & 1, k >> 2);
    ivec3 w = wrapCell(i + o, period);
    float a = hashCell(w, seed) * 6.2831853, b = hashCell(w, seed + 7) * 2. - 1., r = sqrt(1. - b * b);
    vec3 d = t - vec3(o);
    float g = cos(a) * r * d.x + sin(a) * r * d.y + b * d.z;
    vec3 wt = mix(1. - u, u, vec3(o));
    sum += g * wt.x * wt.y * wt.z;
  }
  return sum;
}
void main() {
  vec3 x = vec3(gl_FragCoord.xy, float(uLayer) + .5) / float(uSize);
  if (uKind == 1) {
    fragColor = vec4(worley(x, 4, 41), worley(x, 8, 43), worley(x, 16, 45), 1.);
    return;
  }
  float p = 0., amp = 1., total = 0.;
  for (int o = 0; o < 4 * uOne; o++) { p += amp * perlin(x, 4 << o, 11 + o); total += amp; amp *= .5; }
  p = p / total * .5 + .5;
  vec3 w = vec3(0.);
  for (int k = 0; k < 9 * uOne; k++) {
    int band = k / 3, octave = k - 3 * band;
    float v = worley(x, (4 << band) << octave, 3 + 2 * k);
    float share = octave == 0 ? .625 : (octave == 1 ? .25 : .125);
    if (band == 0) w.x += v * share; else if (band == 1) w.y += v * share; else w.z += v * share;
  }
  fragColor = vec4(clamp((p - (w.x - 1.)) / (2. - w.x), 0., 1.), w);
}`
const GENERATOR_VERTEX = `#version 300 es
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0., 1.); }`

export function createStormNoise(gl) {
  const built = []
  const release = () => { for (const r of built.reverse()) { try { r() } catch (error) { console.error(error) } } built.length = 0 }
  try {
    const prog = program(gl, GENERATOR_VERTEX, GENERATOR, "storm noise")
    built.push(() => gl.deleteProgram(prog))
    const vao = fullscreenTriangle(gl)
    built.push(() => gl.deleteVertexArray(vao))
    const fbo = gl.createFramebuffer()
    built.push(() => gl.deleteFramebuffer(fbo))
    const lastFramebuffer = gl.getParameter(gl.FRAMEBUFFER_BINDING), lastViewport = gl.getParameter(gl.VIEWPORT)
    const blending = gl.isEnabled(gl.BLEND)
    gl.disable(gl.BLEND)
    gl.useProgram(prog)
    gl.bindVertexArray(vao)
    gl.uniform1i(gl.getUniformLocation(prog, "uOne"), 1)
    const make = (kind, size) => {
      const texture = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_3D, texture)
      gl.texStorage3D(gl.TEXTURE_3D, Math.log2(size) + 1, gl.RGBA8, size, size, size)
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
      gl.viewport(0, 0, size, size)
      gl.uniform1i(gl.getUniformLocation(prog, "uKind"), kind)
      gl.uniform1i(gl.getUniformLocation(prog, "uSize"), size)
      for (let layer = 0; layer < size; layer++) {
        gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, texture, 0, layer)
        gl.uniform1i(gl.getUniformLocation(prog, "uLayer"), layer)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, lastFramebuffer)
      gl.bindTexture(gl.TEXTURE_3D, texture)
      gl.generateMipmap(gl.TEXTURE_3D)
      for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_WRAP_R, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_3D, key, value)
      gl.bindTexture(gl.TEXTURE_3D, null)
      return texture
    }
    const base = make(0, STORM_NOISE_SIZE)
    built.push(() => gl.deleteTexture(base))
    const detail = make(1, STORM_DETAIL_SIZE)
    built.push(() => gl.deleteTexture(detail))
    gl.bindVertexArray(null)
    gl.viewport(...lastViewport)
    if (blending) gl.enable(gl.BLEND)
    // The generator is not needed again.
    gl.deleteProgram(prog); built.splice(0, 1)
    return { base, detail, destroy: release }
  } catch (error) {
    release()
    throw error
  }
}
