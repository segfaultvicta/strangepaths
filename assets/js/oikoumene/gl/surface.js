// Scene shader for the surface view: sky, Drakon disc and halo, and terrain, in one
// full-screen pass. Output is premultiplied so it composites over the star layer drawn first
// (render-map.md §2.3). The fragment shader is a port of §1.4, §3 and §6 with the constants
// kept verbatim. Handoff line numbers are cited in the shader comments.
import { program, texture, updateTexture, fullscreenTriangle } from "./context.js"
import { cloudRotation } from "../sim/weather.js"
import { tau, wrap } from "../sim/maths.js"
import { TUBE_ROSE } from "../sim/aurora.js"

export const VISTA_COLUMNS = 1536
export const VISTA_ROWS = 596
export const CLOUD_WIDTH = 1440
export const CLOUD_HEIGHT = 720
export const FLOW_WIDTH = 144
export const FLOW_HEIGHT = 73

// Vista depth (R32F), colour with material in alpha (RGBA8), normal bytes int8+128 (RGBA8).
export function packVista({ columns, rows, depths, colors, normals, material }) {
  const count = columns * rows
  const color = new Uint8Array(count * 4)
  const normal = new Uint8Array(count * 4)
  for (let i = 0; i < count; i++) {
    for (let channel = 0; channel < 3; channel++) {
      color[4 * i + channel] = colors[3 * i + channel]
      normal[4 * i + channel] = normals[3 * i + channel] + 128
    }
    color[4 * i + 3] = material[i]
    normal[4 * i + 3] = 255
  }
  return { depth: Float32Array.from(depths), color, normal }
}

// Cloud colour as RGBA8 with opaque alpha; each lightning map's (owner, sheet, fork) triples
// become RGBA8 texels with alpha 0.
export function packCloud({ width, height, color, lightningMaps }) {
  const count = width * height
  const colour = new Uint8Array(count * 4)
  for (let i = 0; i < count; i++) {
    for (let channel = 0; channel < 3; channel++) colour[4 * i + channel] = color[3 * i + channel]
    colour[4 * i + 3] = 255
  }
  const lightning = lightningMaps.map(map => {
    const packed = new Uint8Array(count * 4)
    for (let i = 0; i < count; i++) {
      for (let channel = 0; channel < 3; channel++) packed[4 * i + channel] = map[3 * i + channel]
    }
    return packed
  })
  return { width, height, color: colour, lightning }
}

// lightningSheet[variant][owner] and lightningFork[variant][owner] flattened to variant * 10 + owner.
export function flattenLightning(table) {
  const flat = new Float32Array(30)
  table.forEach((row, variant) => row.forEach((value, owner) => { flat[variant * 10 + owner] = value }))
  return flat
}

// Vista cell of a ray (handoff 969–975): column = floor(azimuth), row = round(z). Shared with the
// aurora program so both look up the same texel. The caller checks that a vista is present, and
// needs uVistaSize, uVistaRowScale and the sampler declared.
export const VISTA_TEXEL_GLSL = `
ivec2 vistaTexel(vec3 r) {
  float s = fract(atan(r.x, r.y) / 6.283185307179586);
  int column = clamp(int(floor(s * float(uVistaSize.x))), 0, uVistaSize.x - 1);
  int row = clamp(int(floor((r.z + 1.) * uVistaRowScale + .5)), 0, uVistaSize.y - 1);
  return ivec2(column, row);
}`

// Footprint glow colour, from the aurora constants (render-map / phase 8 Task 3).
// The tube's colour where it meets the giant: its rose end (sim/aurora.js tubeColour).
const AURORA_GLSL = TUBE_ROSE.map(value => value.toFixed(3)).join(", ")

const vertexSource = `#version 300 es
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0., 1.); }`

const fragmentSource = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

const float TAU = 6.283185307179586;
const float PI = 3.141592653589793;
const float AMBIENT = .065;
const int CLOUD_W = ${CLOUD_WIDTH};
const int CLOUD_H = ${CLOUD_HEIGHT};
const int FLOW_W = ${FLOW_WIDTH};
const int FLOW_H = ${FLOW_HEIGHT};

uniform vec2 uResolution;
uniform float uPixel, uPlane;
uniform vec3 uForward, uRight, uUp;
uniform vec3 uSun, uGiant;
uniform vec3 uPrime, uEast, uNorth;
uniform float uCloudRotation, uWeatherPhase;
uniform float uSize, uGiantLimit, uExactLimb;
uniform float uSunLimit, uSinLimit, uGlareFalloff, uGlareBrightness;
uniform float uDay, uBlush, uCoverage, uFarSkylight, uFloralNight, uSeaHorizon;
uniform vec3 uSkyColor, uLowColor;
uniform bool uRim, uPolar, uHasVista;
uniform ivec2 uVistaSize;
uniform float uVistaRowScale;
uniform sampler2D uVistaDepth, uVistaColor, uVistaNormal;
uniform sampler2D uCloudColor;
uniform sampler2D uLightning0, uLightning1, uLightning2;
uniform sampler2D uFlow;
uniform float uSheet[30];
uniform float uFork[30];
// Aurora footprints on the disc: unit local normals of the two footpoints, and the intensity.
uniform vec3 uFoot[2];
uniform float uAuroraI;
const vec3 AURORA_COLOR = vec3(${AURORA_GLSL});

out vec4 fragColor;

// Integer hash and value noise (render-map.md §11). Bit-exact with the handoff's integer hash.
float hash(int x, int y) {
  uint v = uint(x) * 374761393u + uint(y) * 668265263u;
  v = (v ^ (v >> 13u)) * 1274126177u;
  return float(v ^ (v >> 16u)) / 4294967296.;
}
float noise(vec2 p) {
  vec2 cell = floor(p);
  ivec2 i = ivec2(cell);
  vec2 f = p - cell;
  vec2 w = f * f * (3. - 2. * f);
  return mix(mix(hash(i.x, i.y), hash(i.x + 1, i.y), w.x),
             mix(hash(i.x, i.y + 1), hash(i.x + 1, i.y + 1), w.x), w.y);
}

${VISTA_TEXEL_GLSL}

struct VistaHit { bool hit; float depth; vec3 normal; vec3 color; int material; };

// Handoff 969-975: hit iff depth > 0.
VistaHit sampleVista(vec3 r) {
  VistaHit h;
  h.hit = false; h.depth = 0.; h.normal = vec3(0., 0., 1.); h.color = vec3(0.); h.material = 0;
  if (!uHasVista || r.z > 1.) return h;
  ivec2 texel = vistaTexel(r);
  h.depth = texelFetch(uVistaDepth, texel, 0).r;
  if (h.depth <= 0.) return h;
  h.hit = true;
  vec4 colour = texelFetch(uVistaColor, texel, 0);
  h.color = colour.rgb;
  h.material = int(floor(colour.a * 255. + .5));
  vec3 bytes = floor(texelFetch(uVistaNormal, texel, 0).rgb * 255. + .5);
  h.normal = (bytes - 128.) / 127.;
  return h;
}

void addStrike(vec4 texel, int variant, inout float sheet, inout float fork) {
  int owner = clamp(int(floor(texel.r * 255. + .5)), 0, 9);
  int slot = variant * 10 + owner;
  sheet += uSheet[slot] * texel.g;
  fork += uFork[slot] * texel.b;
}

// Handoff 747-794. n is the outward surface normal (local ENU), limb is 0 at disc centre, 1 at the limb.
vec3 drakonSurface(vec3 n, float limb) {
  float latitude = asin(clamp(dot(n, uNorth), -1., 1.));
  float longitude = atan(dot(n, uEast), dot(n, uPrime));
  float u = fract((longitude + uCloudRotation) / TAU + .5);
  float v = latitude / PI + .5;

  // Flow: node-aligned bilinear over the 144×73 grid (handoff 756–763).
  float fxGrid = u * float(FLOW_W), fyGrid = v * float(FLOW_H - 1);
  int col = min(int(floor(fxGrid)), FLOW_W - 1);
  int row = min(int(floor(fyGrid)), FLOW_H - 1);
  int nextCol = (col + 1) % FLOW_W;
  int nextRow = min(row + 1, FLOW_H - 1);
  float du = fxGrid - float(col), dv = fyGrid - float(row);
  vec2 fa = texelFetch(uFlow, ivec2(col, row), 0).xy;
  vec2 fb = texelFetch(uFlow, ivec2(nextCol, row), 0).xy;
  vec2 fc = texelFetch(uFlow, ivec2(col, nextRow), 0).xy;
  vec2 fd = texelFetch(uFlow, ivec2(nextCol, nextRow), 0).xy;
  vec2 flow = mix(mix(fa, fb, du), mix(fc, fd, du), dv);
  float drift = flow.x, lift = flow.y;

  // Cloud colour: LINEAR with REPEAT in s, clamped in t (handoff 764–770, texel-centre convention).
  float x = fract(u + drift / TAU) * float(CLOUD_W) - .5;
  float y = clamp((v + lift / PI) * float(CLOUD_H) - .5, 0., float(CLOUD_H - 1));
  // textureLod: this sample sits in non-uniform control flow, so implicit derivatives are not usable.
  vec3 cloud = textureLod(uCloudColor, vec2(fract(u + drift / TAU), clamp(v + lift / PI, .5 / float(CLOUD_H), 1. - .5 / float(CLOUD_H))), 0.).rgb;

  // Nearest texel of (x, y) for lightning; handoff 771.
  float ixf = floor(x), iyf = floor(y);
  int ix = int(ixf), iy = int(iyf);
  float fx = x - ixf, fy = y - iyf;
  // GLSL ES 3.00 leaves % undefined for negative operands, so wrap with comparisons (handoff 767).
  // ix is -1 only on the seam, where x0 must be the last column.
  int x0 = ix < 0 ? CLOUD_W - 1 : ix;
  int x1 = (x0 + 1) % CLOUD_W;
  int row0 = iy;
  int row1 = min(iy + 1, CLOUD_H - 1);
  ivec2 flash = ivec2(fx < .5 ? x0 : x1, fy < .5 ? row0 : row1);
  float sheet = 0., fork = 0.;
  addStrike(texelFetch(uLightning0, flash, 0), 0, sheet, fork);
  addStrike(texelFetch(uLightning1, flash, 0), 1, sheet, fork);
  addStrike(texelFetch(uLightning2, flash, 0), 2, sheet, fork);
  sheet = min(1., sheet);
  fork = min(1., fork);

  float sunlit = max(0., dot(n, uSun));
  float lighting = AMBIENT + (1.025 - AMBIENT) * pow(sunlit, .69);
  float edge = .29 * limb * limb * limb * limb * sunlit;

  // Downstream tap: three texels along the drift, unfiltered, on row0 (handoff 784).
  int sgn = drift > 0. ? 1 : (drift < 0. ? -1 : 0);
  // x0 + 3 * sgn lies in [-3, CLOUD_W + 2], so one correction each way wraps it (handoff 784).
  int downColumn = x0 + 3 * sgn;
  if (downColumn < 0) downColumn += CLOUD_W;
  else if (downColumn >= CLOUD_W) downColumn -= CLOUD_W;
  vec3 downstream = texelFetch(uCloudColor, ivec2(downColumn, row0), 0).rgb;
  float mixing = min(.14, 2. * abs(drift) + 2. * abs(lift));
  vec3 rgb = mix(cloud, downstream, mixing) * lighting;

  rgb.r = mix(rgb.r, .63, edge) + .23 * sheet + .50 * fork;
  rgb.g = mix(rgb.g, .32, edge) + .29 * sheet + .58 * fork;
  rgb.b = mix(rgb.b, .81, edge) + .48 * sheet + .75 * fork;
  return rgb;
}

// Aurora footprint glow on the disc (phase 8 Task 3): a Gaussian in angle from the footpoint.
vec3 footprint(vec3 n, vec3 foot) {
  return AURORA_COLOR * uAuroraI * 1.6 * exp(-pow(acos(clamp(dot(n, foot), -1., 1.)) / .05, 2.));
}

void main() {
  vec2 uv = (gl_FragCoord.xy - .5 * uResolution) * uPixel;
  vec3 r = normalize(uForward + uv.x * uRight + uv.y * uUp);
  float sunCos = dot(r, uSun);
  float giantCos = dot(r, uGiant);
  float vx = uv.x / uPlane * .51, vy = uv.y / uPlane * .66;
  float vig = 1. - .10 * min(1., vx * vx + vy * vy);

  // A. Terrain (render-map §1.4, handoff 1180–1204).
  VistaHit h = sampleVista(r);
  if (h.hit) {
    float diffuse = max(0., dot(h.normal, uSun));
    float skylight = .24 * uDay * smoothstep(18., 82., h.depth) + uFarSkylight;
    float light = .14 + .38 * uDay + .46 * uDay * diffuse + skylight;
    float haze = (1. - exp(-h.depth * .009)) * (.24 + .32 * uDay);
    vec3 col = mix(h.color * light, uSkyColor + uLowColor * .35, haze);
    if (h.material == 1) {
      float ripple = sin(r.x * h.depth * 22. + r.y * h.depth * 36. + uWeatherPhase);
      float shine = .010 * (.25 + .75 * uDay) * (1. + ripple);
      float back = max(0., 1. - abs(r.z));
      float reflected = .22 * back * back * back * uDay;
      col = mix(col, uSkyColor, reflected) + shine * vec3(.73, .94, 1.);
    } else if (uPolar && h.material == 2) {
      float glow = uFloralNight * smoothstep(.58, .88, noise(vec2(154. * r.x * h.depth + 3., 171. * r.y * h.depth - 6.)))
        * (.25 + .75 * noise(vec2(27. * r.x * h.depth, 35. * r.y * h.depth)))
        * (1. - smoothstep(3., 18., h.depth));
      col += glow * vec3(.055, .22, .19);
    }
    fragColor = vec4(vig * col, 1.);
    return;
  }

  // B. Distant sea below the rim's dipped horizon (handoff 1205–1209).
  if (uRim && r.z < uSeaHorizon) {
    fragColor = vec4(vig * (uSkyColor + uLowColor * vec3(.28, .36, .43)), 1.);
    return;
  }

  // C. Open sky, sun disc, Drakon disc and halo (handoff 1210–1233).
  float horizon = exp(-max(0., r.z) * 7.);
  float dusk = uBlush * horizon * (.17 + .83 * pow(max(0., sunCos), 5.));
  float glare = exp(-max(0., 1. - sunCos) * uGlareFalloff) * (1. - uCoverage * .94) * .60 * uGlareBrightness;
  vec3 sky = uSkyColor + uLowColor * horizon + dusk * vec3(.61, .23, .14) + glare * vec3(1., .65, .38);
  sky = mix(sky, vec3(1., .96, .78), smoothstep(uSunLimit - uPixel * .5 * uSinLimit, uSunLimit, sunCos));

  if (giantCos > uGiantLimit && (!uRim || r.z > uSeaHorizon)) {
    float miss = max(0., 1. - giantCos * giantCos);
    float alpha = 0.;
    vec3 surface = sky;
    if (giantCos > uExactLimb) {
      float intercept = giantCos - sqrt(max(0., uSize * uSize - miss));
      vec3 n = (intercept * r - uGiant) / uSize;
      float limb = clamp(1. + dot(n, r), 0., 1.);
      vec3 disc = drakonSurface(n, limb);
      disc += footprint(n, uFoot[0]) + footprint(n, uFoot[1]);
      alpha = smoothstep(0., max(.000045, uPixel * uSize * .52), giantCos - uExactLimb);
      surface = mix(sky, disc, alpha);
    }
    float distanceFromEdge = abs(sqrt(miss) / uSize - 1.);
    float halo = exp(-distanceFromEdge * 96.) * (.12 + .5 * exp(-max(0., 1. - sunCos) * 170.));
    fragColor = vec4(vig * (surface + halo * vec3(.61, .24, .88)), alpha);
    return;
  }

  fragColor = vec4(vig * sky, 0.);
}`

const UNIFORM_NAMES = [
  "uResolution", "uPixel", "uPlane", "uForward", "uRight", "uUp", "uSun", "uGiant", "uPrime", "uEast", "uNorth",
  "uCloudRotation", "uWeatherPhase", "uSize", "uGiantLimit", "uExactLimb", "uSunLimit", "uSinLimit",
  "uGlareFalloff", "uGlareBrightness", "uDay", "uBlush", "uCoverage", "uFarSkylight", "uFloralNight",
  "uSeaHorizon", "uSkyColor", "uLowColor", "uRim", "uPolar", "uHasVista", "uVistaSize", "uVistaRowScale",
  "uVistaDepth", "uVistaColor", "uVistaNormal", "uCloudColor", "uLightning0", "uLightning1", "uLightning2",
  "uFlow", "uSheet", "uFork", "uFoot", "uAuroraI",
]
const SAMPLERS = { uVistaDepth: 0, uVistaColor: 1, uVistaNormal: 2, uCloudColor: 3, uLightning0: 4, uLightning1: 5, uLightning2: 6, uFlow: 7 }

const placeholder = gl => texture(gl, { width: 1, height: 1, internalFormat: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, data: new Uint8Array(4), filter: gl.NEAREST })

export function createSurface(gl) {
  const prog = program(gl, vertexSource, fragmentSource)
  const vao = fullscreenTriangle(gl)
  const U = Object.fromEntries(UNIFORM_NAMES.map(name => [name, gl.getUniformLocation(prog, name)]))

  gl.useProgram(prog)
  for (const [name, unit] of Object.entries(SAMPLERS)) gl.uniform1i(U[name], unit)

  const flow = texture(gl, {
    width: FLOW_WIDTH, height: FLOW_HEIGHT, internalFormat: gl.RG32F, format: gl.RG, type: gl.FLOAT,
    data: new Float32Array(FLOW_WIDTH * FLOW_HEIGHT * 2), filter: gl.NEAREST,
  })
  let vista = null
  let vistaTextures = [placeholder(gl), placeholder(gl), placeholder(gl)]
  let vistaSize = [1, 1], vistaRowScale = 0
  let cloudTextures = { color: placeholder(gl), lightning: [placeholder(gl), placeholder(gl), placeholder(gl)] }

  function release(textures) {
    for (const tex of textures) gl.deleteTexture(tex)
  }

  return {
    setVista(next) {
      if (!next) {
        vista = null
        release(vistaTextures)
        vistaTextures = [placeholder(gl), placeholder(gl), placeholder(gl)]
        // The placeholder is 1×1, so the lookup size must be 1×1 too: the aurora reads the depth
        // texture without a presence flag (a texel with depth 0 is no hit).
        vistaSize = [1, 1]
        vistaRowScale = 0
        return
      }
      const packed = packVista(next)
      release(vistaTextures)
      vistaTextures = [
        texture(gl, { width: next.columns, height: next.rows, internalFormat: gl.R32F, format: gl.RED, type: gl.FLOAT, data: packed.depth, filter: gl.NEAREST }),
        texture(gl, { width: next.columns, height: next.rows, internalFormat: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, data: packed.color, filter: gl.NEAREST }),
        texture(gl, { width: next.columns, height: next.rows, internalFormat: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, data: packed.normal, filter: gl.NEAREST }),
      ]
      vista = next
      vistaSize = [next.columns, next.rows]
      vistaRowScale = next.rowScale
    },
    // The vista depth texture and its lookup size, for the aurora's occlusion test. Depth 0 is no hit.
    vistaState() {
      return { texture: vistaTextures[0], size: vistaSize, rowScale: vistaRowScale }
    },
    setCloudMap(cloud) {
      const packed = packCloud(cloud)
      release([cloudTextures.color, ...cloudTextures.lightning])
      const color = texture(gl, { width: packed.width, height: packed.height, internalFormat: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, data: packed.color, wrapS: gl.REPEAT })
      const lightning = packed.lightning.map(data => texture(gl, { width: packed.width, height: packed.height, internalFormat: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, data, filter: gl.NEAREST }))
      cloudTextures = { color, lightning }
    },
    // aurora: { footDirections: two unit local vectors, intensity } from gl/aurora.js auroraState.
    draw(frame, weather, { time, width, height, aurora }) {
      gl.useProgram(prog)
      gl.bindVertexArray(vao)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)

      gl.uniform2f(U.uResolution, width, height)
      gl.uniform1f(U.uPixel, frame.pixel)
      gl.uniform1f(U.uPlane, frame.plane)
      gl.uniform3fv(U.uForward, frame.forward)
      gl.uniform3fv(U.uRight, frame.right)
      gl.uniform3fv(U.uUp, frame.up)
      gl.uniform3fv(U.uSun, frame.sun)
      gl.uniform3fv(U.uGiant, frame.giant)
      gl.uniform3fv(U.uPrime, frame.prime)
      gl.uniform3fv(U.uEast, frame.east)
      gl.uniform3fv(U.uNorth, frame.north)
      gl.uniform1f(U.uCloudRotation, cloudRotation(time))
      gl.uniform1f(U.uWeatherPhase, wrap(2 * weather.seconds, tau))
      gl.uniform1f(U.uSize, frame.size)
      gl.uniform1f(U.uGiantLimit, frame.giantLimit)
      gl.uniform1f(U.uExactLimb, frame.exactLimb)
      gl.uniform1f(U.uSunLimit, frame.sunLimit)
      gl.uniform1f(U.uSinLimit, frame.sinLimit)
      gl.uniform1f(U.uGlareFalloff, frame.glareFalloff)
      gl.uniform1f(U.uGlareBrightness, frame.glareBrightness)
      gl.uniform1f(U.uDay, frame.day)
      gl.uniform1f(U.uBlush, frame.blush)
      gl.uniform1f(U.uCoverage, frame.coverage)
      gl.uniform1f(U.uFarSkylight, frame.farSkylight)
      gl.uniform1f(U.uFloralNight, frame.floralNight)
      gl.uniform1f(U.uSeaHorizon, frame.seaHorizon)
      gl.uniform3fv(U.uSkyColor, frame.skyColor)
      gl.uniform3fv(U.uLowColor, frame.lowColor)
      gl.uniform1i(U.uRim, frame.rim ? 1 : 0)
      gl.uniform1i(U.uPolar, frame.polar ? 1 : 0)
      gl.uniform1i(U.uHasVista, vista ? 1 : 0)
      gl.uniform2i(U.uVistaSize, vistaSize[0], vistaSize[1])
      gl.uniform1f(U.uVistaRowScale, vistaRowScale)
      gl.uniform1fv(U.uSheet, flattenLightning(weather.lightningSheet))
      gl.uniform1fv(U.uFork, flattenLightning(weather.lightningFork))
      gl.uniform3fv(U.uFoot, Float32Array.from(aurora.footDirections.flat()))
      gl.uniform1f(U.uAuroraI, aurora.intensity)

      updateTexture(gl, flow, { width: FLOW_WIDTH, height: FLOW_HEIGHT, format: gl.RG, type: gl.FLOAT, data: weather.flow })
      const bound = [vistaTextures[0], vistaTextures[1], vistaTextures[2], cloudTextures.color, ...cloudTextures.lightning, flow]
      bound.forEach((tex, unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit)
        gl.bindTexture(gl.TEXTURE_2D, tex)
      })
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.bindVertexArray(null)
    },
    destroy() {
      release([...vistaTextures, cloudTextures.color, ...cloudTextures.lightning, flow])
      gl.deleteVertexArray(vao)
      gl.deleteProgram(prog)
    },
  }
}
