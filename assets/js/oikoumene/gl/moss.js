// Glowmoss renderer (sim/moss.js runs the automaton). Each patch is a small mesh laid on the ground; one RG8 atlas
// texture holds every patch's cells, R the brightness before the last step and G after it, so the shader cross-fades
// between generations (uStepFrac) and the moss never blinks. Each patch sits in the atlas with a one-cell dead border,
// so a cell's neighbours never come from another patch.
//
// Glow (additive, by night, subtle): the cells are blended into a smooth field, broken by fine noise into mottled,
// fibrous moss, so living cells read as soft glowing growths rather than dots; births flush pale, dying cells leave a
// faint teal afterglow. Where cells shrink below a pixel the moss blends into
// its average glow rather than flickering. Pigment (premultiplied alpha, by day): live cells as dark, unlit moss.
// Occlusion is per fragment against the vista depth, with the same tolerance and feather as the flowers.
import { PROJECTION_GLSL } from "./projection.js"
import { program, texture, updateTexture } from "./context.js"
import { VISTA_TEXEL_GLSL } from "./surface.js"
import { BRIGHT_BORN, BRIGHT_LIVE } from "../sim/moss.js"
import { WAVES_GLSL, MAX_WAVES } from "../sim/waves.js"
import { OCCLUSION_TOLERANCE_KM, OCCLUSION_FEATHER_KM, NIGHT_FLOOR, DAY_FLOOR } from "./flowers.js"

export const MOSS_FOXFIRE = [.42, 1, .5]
export const MOSS_AFTERGLOW = [.1, .55, .7]
export const MOSS_GAIN = .3
// The atlas packs patches into rows no wider than this (texels), well inside any GPU's texture limit.
export const ATLAS_ROW = 2048
const NEAR_KM = .0003

const vec3 = values => `vec3(${values.map(value => value.toFixed(3)).join(", ")})`

const vertexSource = `#version 300 es
precision highp float;
uniform vec3 uForward, uRight, uUp;
uniform float uPlane, uAspect;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec2 aCell;
out vec3 vP;
out vec2 vCell;
${PROJECTION_GLSL}
void main() {
  vP = aPos;
  vCell = aCell;
  float w = paniniDepth(aPos);
  gl_Position = vec4(dot(aPos, uRight) / (uPlane * uAspect), dot(aPos, uUp) / uPlane, w - 2. * ${NEAR_KM}, w);
}`

const fragmentSource = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uVistaDepth;
uniform sampler2D uMoss;
uniform ivec2 uVistaSize;
uniform float uVistaRowScale, uNight, uDay, uStepFrac;
uniform int uMode;
// Swells of light (sim/waves.js): the moss brightens as one passes.
uniform vec4 uWaves[${MAX_WAVES}];
in vec3 vP;
in vec2 vCell;
out vec4 fragColor;
const float TOLERANCE = ${OCCLUSION_TOLERANCE_KM.toFixed(6)};
const float FEATHER = ${OCCLUSION_FEATHER_KM.toFixed(6)};
const vec3 FOXFIRE = ${vec3(MOSS_FOXFIRE)};
const vec3 AFTERGLOW = ${vec3(MOSS_AFTERGLOW)};
const float LIVE = ${(BRIGHT_LIVE / 255).toFixed(4)};
const float BORN = ${(BRIGHT_BORN / 255).toFixed(4)};

${VISTA_TEXEL_GLSL}
${WAVES_GLSL}

float mossHash(vec2 p) {
  p = fract(p * vec2(.1031, .1030));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x);
}
float mossNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(mossHash(i), mossHash(i + vec2(1, 0)), f.x), mix(mossHash(i + vec2(0, 1)), mossHash(i + vec2(1, 1)), f.x), f.y);
}

float brightness(ivec2 cell) {
  vec2 rg = texelFetch(uMoss, cell, 0).rg;
  return mix(rg.r, rg.g, uStepFrac);
}

void main() {
  // Hidden by terrain in front (the moss lies on the ground, so allow the flowers' slack).
  float range = length(vP.xy);
  float terrain = texelFetch(uVistaDepth, vistaTexel(normalize(vP)), 0).r;
  float visible = terrain > 0. ? 1. - smoothstep(0., FEATHER, range - terrain - TOLERANCE) : 1.;
  if (visible <= 0.) discard;
  float fade = (1. - .46 * smoothstep(.09, .38, range)) * (1. - (1. - exp(-range * .009)) * (.24 + .32 * uDay));

  // A smooth field over the cells rather than a blob per cell: each of the live, newborn and dying measures is blended
  // between the four nearest cell centres, so neighbouring cells merge into soft growths. Fine noise in metres then
  // breaks it into mottled, fibrous moss with ragged edges.
  // A gentle warp (about a third of a cell) so the growths follow the moss's own grain, not the cell lattice.
  vec2 mw = vP.xy * 1000.;
  vec2 c = vCell - .5 + .38 * (vec2(mossNoise(mw * 1.6), mossNoise(mw * 1.6 + 7.3)) - .5)
    + .14 * (vec2(mossNoise(mw * 4.1 + 2.), mossNoise(mw * 4.1 - 9.)) - .5);
  ivec2 base = ivec2(floor(c));
  vec2 t = fract(c);
  t = t * t * (3. - 2. * t);
  float live = 0., flash = 0., dying = 0., mean = 0.;
  for (int j = 0; j <= 1; j++) {
    for (int i = 0; i <= 1; i++) {
      float b = brightness(base + ivec2(i, j));
      float w = (i == 0 ? 1. - t.x : t.x) * (j == 0 ? 1. - t.y : t.y);
      float isLive = smoothstep(LIVE * .8, LIVE, b);
      live += w * isLive;
      flash += w * smoothstep(LIVE, BORN, b);
      dying += w * b * (1. - isLive);
      mean += w * b;
    }
  }
  vec2 m = vP.xy * 1000.;
  float grain = .55 * mossNoise(m * 3.1) + .3 * mossNoise(m * 7.3 + 11.) + .15 * mossNoise(m * 17.9 - 5.);
  float growth = smoothstep(.28, .72, live * (.5 + 1. * grain));
  float glowSpread = smoothstep(.05, .5, mean) * (.55 + .45 * grain);
  // Cells per pixel: where a cell is under a pixel, show the softer mean instead of aliasing.
  float tiny = smoothstep(.45, 1.2, max(fwidth(vCell.x), fwidth(vCell.y)));

  if (uMode == 1) {
    // By day: the living moss, dark and unlit.
    float alpha = mix(growth, smoothstep(.1, .45, mean) * .5, tiny) * .45 * visible;
    if (alpha <= .002) discard;
    vec3 colour = vec3(.10, .17, .11) * (.14 + .5 * uDay) * (.8 + .4 * grain);
    fragColor = vec4(colour * alpha, alpha);
    return;
  }

  // By night: foxfire through the living moss, a soft pale flush where cells are born, a faint teal afterglow where
  // they are dying, and a little light spread around it all.
  vec3 near = FOXFIRE * growth * (.45 + .55 * grain) + vec3(.85, 1., .8) * growth * flash * .35
    + AFTERGLOW * (dying * .8 * (.6 + .4 * grain) + glowSpread * .08);
  vec3 far = mix(AFTERGLOW, FOXFIRE, .6) * mean * .8;
  vec3 colour = mix(near, far, tiny);
  fragColor = vec4(colour * waveBoost(vP.xy) * uNight * fade * visible * ${MOSS_GAIN.toFixed(3)}, 1.);
}`

const UNIFORM_NAMES = [
  "uForward", "uRight", "uUp", "uPlane", "uAspect", "uVistaDepth", "uMoss", "uVistaSize", "uVistaRowScale",
  "uNight", "uDay", "uStepFrac", "uMode", "uWaves", "uPanini",
]

// The atlas layout: each patch's [x, y] offset (its one-cell border included), packed left to right into rows of at
// most ATLAS_ROW texels, and the atlas size.
export function mossAtlas(patches) {
  const offsets = []
  let x = 0, y = 0, rowHeight = 0, width = 0
  for (const patch of patches) {
    const size = patch.cells + 2
    if (x + size > ATLAS_ROW && x > 0) { y += rowHeight; x = 0; rowHeight = 0 }
    offsets.push([x, y])
    x += size
    rowHeight = Math.max(rowHeight, size)
    width = Math.max(width, x)
  }
  return { offsets, width: Math.max(1, width), height: Math.max(1, y + rowHeight) }
}

// Mesh vertices (pos xyz, atlas cell uv) and triangle indices for all patches.
export function mossMesh(patches, atlas = mossAtlas(patches)) {
  const vertices = [], indices = []
  patches.forEach((patch, p) => {
    const { size, nodes, heights } = patch.mesh
    const first = vertices.length / 5
    for (let j = 0; j <= size; j++) {
      for (let i = 0; i <= size; i++) {
        const k = j * (size + 1) + i
        const [ox, oy] = atlas.offsets[p]
        vertices.push(nodes[k][0], nodes[k][1], heights[k], ox + 1 + i / size * patch.cells, oy + 1 + j / size * patch.cells)
      }
    }
    for (let j = 0; j < size; j++) {
      for (let i = 0; i < size; i++) {
        const a = first + j * (size + 1) + i, b = a + 1, c = a + size + 1, d = c + 1
        indices.push(a, b, c, b, d, c)
      }
    }
  })
  return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) }
}

// vistaDepth() returns the scene's vista state. setField(field | null), upload() after each step, draw(u), destroy().
export function createMoss(gl, { vistaDepth }) {
  const built = []
  try {
    const prog = program(gl, vertexSource, fragmentSource)
    built.push(() => gl.deleteProgram(prog))
    const U = Object.fromEntries(UNIFORM_NAMES.map(name => [name, gl.getUniformLocation(prog, name)]))
    const vao = gl.createVertexArray()
    built.push(() => gl.deleteVertexArray(vao))
    const vertexBuffer = gl.createBuffer()
    built.push(() => gl.deleteBuffer(vertexBuffer))
    const indexBuffer = gl.createBuffer()
    built.push(() => gl.deleteBuffer(indexBuffer))
    gl.useProgram(prog)
    gl.uniform1i(U.uVistaDepth, 0)
    gl.uniform1i(U.uMoss, 1)

    let field = null, atlas = null, data = null, tex = null, count = 0

    function release() {
      if (tex) gl.deleteTexture(tex)
      tex = null
      count = 0
    }

    function upload() {
      if (!field || !tex) return
      data.fill(0)
      field.patches.forEach((patch, p) => {
        const { prev, bright } = field.state[p]
        for (let y = 0; y < patch.cells; y++) {
          for (let x = 0; x < patch.cells; x++) {
            const [ox, oy] = atlas.offsets[p]
            const at = ((oy + y + 1) * atlas.width + ox + 1 + x) * 2
            data[at] = prev[y * patch.cells + x]
            data[at + 1] = bright[y * patch.cells + x]
          }
        }
      })
      updateTexture(gl, tex, { width: atlas.width, height: atlas.height, format: gl.RG, type: gl.UNSIGNED_BYTE, data })
    }

    return {
      setField(next) {
        release()
        field = next
        if (!field || field.patches.length === 0) return
        atlas = mossAtlas(field.patches)
        data = new Uint8Array(atlas.width * atlas.height * 2)
        tex = texture(gl, { width: atlas.width, height: atlas.height, internalFormat: gl.RG8, format: gl.RG, type: gl.UNSIGNED_BYTE, data, filter: gl.NEAREST })
        const mesh = mossMesh(field.patches, atlas)
        gl.bindVertexArray(vao)
        gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer)
        gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW)
        gl.enableVertexAttribArray(0)
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0)
        gl.enableVertexAttribArray(1)
        gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12)
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer)
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW)
        gl.bindVertexArray(null)
        count = mesh.indices.length
        upload()
      },
      upload,
      // u: { site, night (0–1, mossNight), day, stepFrac, forward, right, up, plane, aspect }.
      draw(u) {
        const glowing = u.night > NIGHT_FLOOR
        const pigment = u.day > DAY_FLOOR
        if (u.site !== "pole" || count === 0 || !(glowing || pigment)) return
        const vista = vistaDepth()
        gl.useProgram(prog)
        gl.bindVertexArray(vao)
        gl.enable(gl.BLEND)
        gl.uniform3fv(U.uForward, u.forward)
        gl.uniform3fv(U.uRight, u.right)
        gl.uniform3fv(U.uUp, u.up)
        gl.uniform1f(U.uPlane, u.plane)
        gl.uniform1f(U.uAspect, u.aspect)
        gl.uniform1f(U.uPanini, u.panini ?? 0)
        gl.uniform1f(U.uNight, u.night)
        gl.uniform1f(U.uDay, u.day)
        gl.uniform1f(U.uStepFrac, u.stepFrac)
        gl.uniform4fv(U.uWaves, u.waves ?? new Float32Array(MAX_WAVES * 4))
        gl.uniform2i(U.uVistaSize, vista.size[0], vista.size[1])
        gl.uniform1f(U.uVistaRowScale, vista.rowScale)
        gl.activeTexture(gl.TEXTURE0)
        gl.bindTexture(gl.TEXTURE_2D, vista.texture)
        gl.activeTexture(gl.TEXTURE1)
        gl.bindTexture(gl.TEXTURE_2D, tex)
        if (pigment) {
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
          gl.uniform1i(U.uMode, 1)
          gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0)
        }
        if (glowing) {
          gl.blendFunc(gl.ONE, gl.ONE)
          gl.uniform1i(U.uMode, 0)
          gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0)
        }
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
        gl.activeTexture(gl.TEXTURE0)
        gl.bindVertexArray(null)
      },
      destroy() {
        release()
        gl.deleteBuffer(indexBuffer)
        gl.deleteBuffer(vertexBuffer)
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
