// WebGL2 helpers shared by the surface and star programs. Nothing here touches the DOM at
// import time; imagePixels uses the DOM only when called.

// Shader timings (2026-12-10): every program built here is reported to one listener (perf.js's load trace), as
// { label, kind, ms }: "built" (program(): compiled and linked at once, blocking), "started" (startProgram: issuing
// the compile), "finished" (finishProgram: ms is the time it blocked the page; waited the time since it was started).
let shaderListener = null
export function setShaderListener(listener) { shaderListener = listener }
const now = () => (typeof performance !== "undefined" ? performance.now() : 0)
function report(event) {
  if (!shaderListener) return
  try { shaderListener(event) } catch (error) { console.error(error) }
}
// A shader source with #defines added after its #version line.
export const withDefines = (source, defines) =>
  source.replace("#version 300 es\n", `#version 300 es\n${defines.map(define => `#define ${define} 1\n`).join("")}`)

// Any other timed step worth seeing in the load trace (e.g. the canopy bake being issued).
export function reportStep(label, ms) { report({ label, kind: "step", ms }) }
export const shaderLabel = source => (source.match(/\/\/ *([^\n]{0,60})/) ?? [, `${source.length} characters`])[1]

function compile(gl, type, source) {
  const shader = gl.createShader(type)
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader)
    gl.deleteShader(shader)
    throw new Error(`Shader compile failed: ${log}`)
  }
  return shader
}

// Shaders are deleted once the program has been linked or has failed, so a compile or link
// failure leaves no GL object behind.
export function program(gl, vertexSource, fragmentSource, label) {
  const shaders = []
  let prog = null
  const started = now()
  try {
    shaders.push(compile(gl, gl.VERTEX_SHADER, vertexSource))
    shaders.push(compile(gl, gl.FRAGMENT_SHADER, fragmentSource))
    prog = gl.createProgram()
    for (const shader of shaders) gl.attachShader(prog, shader)
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(`Program link failed: ${gl.getProgramInfoLog(prog)}`)
    }
    // Compile timings (2026-11-30; to the load trace, perf.js, 2026-12-10), labelled by the fragment shader's first
    // comment line.
    report({ label: label ?? shaderLabel(fragmentSource), kind: "built", ms: now() - started })
    return prog
  } catch (error) {
    if (prog) gl.deleteProgram(prog)
    throw error
  } finally {
    for (const shader of shaders) gl.deleteShader(shader)
  }
}

// A program compiled without waiting (2026-11-30): with KHR_parallel_shader_compile the browser compiles in the
// background, so a heavy shader does not freeze the page. startProgram begins it; ready(pending) says whether it can
// be checked without blocking (always true without the extension); finishProgram checks it and returns the program, or
// throws (releasing it) if it failed.
export function startProgram(gl, vertexSource, fragmentSource, label = shaderLabel(fragmentSource)) {
  const started = now()
  const extension = gl.getExtension("KHR_parallel_shader_compile")
  const shaders = []
  const prog = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(prog, shader)
    shaders.push(shader)
  }
  gl.linkProgram(prog)
  report({ label, kind: "started", ms: now() - started })
  return { prog, shaders, extension, label, started }
}

export function programReady(gl, pending) {
  return !pending.extension || Boolean(gl.getProgramParameter(pending.prog, pending.extension.COMPLETION_STATUS_KHR))
}

export function finishProgram(gl, pending) {
  const started = now()
  try {
    const linked = gl.getProgramParameter(pending.prog, gl.LINK_STATUS)
    report({ label: pending.label, kind: "finished", ms: now() - started, waited: started - (pending.started ?? started), failed: !linked })
    if (!linked) {
      const logs = pending.shaders.map(shader => gl.getShaderInfoLog(shader)).filter(Boolean).join("\n")
      const linkLog = gl.getProgramInfoLog(pending.prog)
      gl.deleteProgram(pending.prog)
      throw new Error(`Program link failed: ${linkLog} ${logs}`)
    }
    return pending.prog
  } finally {
    for (const shader of pending.shaders) gl.deleteShader(shader)
  }
}

// Byte-aligned uploads, no mipmaps. Filters default to LINEAR; the caller passes NEAREST
// where texel-exact lookups matter (vista, flow, lightning).
export function texture(gl, {
  width, height, internalFormat, format, type, data,
  filter = gl.LINEAR, wrapS = gl.CLAMP_TO_EDGE, wrapT = gl.CLAMP_TO_EDGE,
}) {
  const tex = gl.createTexture()
  try {
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, width, height, 0, format, type, data)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapS)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapT)
    return tex
  } catch (error) {
    // The upload failed and no caller holds this texture yet, so it is deleted here.
    gl.deleteTexture(tex)
    throw error
  }
}

export function updateTexture(gl, tex, { width, height, format, type, data }) {
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, height, format, type, data)
}

// One oversized triangle covering clip space. Shaders that use it must declare
// `layout(location = 0) in vec2` for the position.
export function fullscreenTriangle(gl) {
  const vao = gl.createVertexArray()
  gl.bindVertexArray(vao)
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.bindVertexArray(null)
  return vao
}

// Decodes an image blob to raw RGBA8 pixels without colour conversion, so the bytes match
// the files the bake wrote.
export async function imagePixels(blob) {
  const bitmap = await createImageBitmap(blob, { colorSpaceConversion: "none", premultiplyAlpha: "none" })
  const canvas = document.createElement("canvas")
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const context = canvas.getContext("2d", { willReadFrequently: true })
  context.drawImage(bitmap, 0, 0)
  const { width, height } = bitmap
  const { data } = context.getImageData(0, 0, width, height)
  // A closed ImageBitmap reports 0×0, so the size is read before closing it.
  if (typeof bitmap.close === "function") bitmap.close()
  return { width, height, data }
}
