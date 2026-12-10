// Load instrumentation (2026-12-10): where the waits go when the page loads or a site comes into focus.
//
// The load trace collects what happens during one load (the first load, or one site switch: begin … end) and prints it
// as a single block in the console when the site has settled: each step with its time since the start, and every frame
// that froze the page (a gap between animation frames over STALL_MS), with the steps that ran in it. Outside a trace,
// notes go straight to the console.
//
// The shader lab (window.observatoryShaderLab, in the console) compiles a named program afresh, its source changed by a
// unique #define so no browser cache can answer, and times its vertex compile, fragment compile and link separately.
// Extra #defines can be passed, to time a shader with parts of it switched off.

import { withDefines } from "./gl/context.js"

export const STALL_MS = 50

const ms = value => `${Math.round(value)} ms`

export function createLoadTrace({ log = text => console.info(text), now = () => performance.now(), stallMs = STALL_MS } = {}) {
  let trace = null   // { label, start, events: [{ t, text }], stalls: [{ at, ms, during }], lastFrame, frames }
  let context = ""

  function note(text) {
    if (!trace) { log(`[observatory] ${text}`); return }
    trace.events.push({ t: now(), text })
  }

  function end(outcome = "settled") {
    if (!trace) return
    const t = now()
    const lines = [`[observatory] ${trace.label}: ${outcome} after ${ms(t - trace.start)} (${trace.frames} frames)${context ? `; ${context}` : ""}`]
    for (const event of trace.events) lines.push(`  ${ms(event.t - trace.start).padStart(9)}  ${event.text}`)
    if (trace.stalls.length) {
      const total = trace.stalls.reduce((sum, stall) => sum + stall.ms, 0)
      lines.push(`  frames that froze the page (over ${stallMs} ms): ${trace.stalls.length}, ${ms(total)} in all`)
      for (const stall of trace.stalls) {
        lines.push(`  ${ms(stall.ms).padStart(9)}  from ${ms(stall.at - trace.start)}${stall.during.length ? `: ${stall.during.join("; ")}` : ""}`)
      }
    } else lines.push(`  no frame froze the page for over ${stallMs} ms`)
    log(lines.join("\n"))
    trace = null
  }

  return {
    get active() { return Boolean(trace) },
    // Said once, on the trace's first line from then on (the renderer, whether shaders compile in the background).
    setContext(text) { context = text },
    begin(label) {
      if (trace) end(`interrupted by ${label}`)
      const t = now()
      trace = { label, start: t, events: [], stalls: [], lastFrame: null, frames: 0 }
    },
    note,
    // A shader timing from gl/context.js (setShaderListener).
    shader(event) {
      const { label, kind } = event
      if (kind === "built") note(`shader ${label}: compiled and linked, ${ms(event.ms)} (blocking)`)
      else if (kind === "started") note(`shader ${label}: started (${ms(event.ms)} to issue)`)
      else if (kind === "finished") note(`shader ${label}: ${event.failed ? "FAILED" : "finished"}, blocked ${ms(event.ms)} (${ms(event.waited)} after it was started)`)
      else note(`${label}: ${ms(event.ms)}`)
    },
    // Called at the start of every animation frame.
    frame(t = now()) {
      if (!trace) return
      if (trace.lastFrame !== null && t - trace.lastFrame > stallMs) {
        const from = trace.lastFrame
        const during = trace.events.filter(event => event.t > from && event.t <= t).map(event => event.text)
        trace.stalls.push({ at: from, ms: t - from, during })
      }
      trace.lastFrame = t
      trace.frames++
    },
    end,
  }
}

// programs: { name: () => ({ vertex, fragment }) }. time(name, { defines }) blocks the page while it compiles.
// Results are also kept in localStorage (LAB_HISTORY_KEY), so a page reload during a long run loses none: history()
// prints them all, clearHistory() forgets them.
export const LAB_HISTORY_KEY = "oikoumene-shader-lab"
const browserStore = () => {
  try { return typeof localStorage === "undefined" ? null : localStorage } catch { return null }
}
export function createShaderLab(gl, programs, { log = text => console.info(text), now = () => performance.now(), store = browserStore() } = {}) {
  const readHistory = () => { try { return JSON.parse(store?.getItem(LAB_HISTORY_KEY) ?? "[]") } catch { return [] } }
  const remember = result => { try { store?.setItem(LAB_HISTORY_KEY, JSON.stringify([...readHistory(), result])) } catch { /* full or blocked */ } }
  let run = 0
  function time(name, { defines = [] } = {}) {
    const make = programs[name]
    if (!make) throw new Error(`No program "${name}". Try one of: ${Object.keys(programs).join(", ")}`)
    const { vertex, fragment } = make()
    const bust = `SHADER_LAB_RUN_${Date.now()}_${run++}`
    const shaders = []
    const prog = gl.createProgram()
    const compile = (type, source) => {
      const shader = gl.createShader(type)
      shaders.push(shader)
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      const ok = gl.getShaderParameter(shader, gl.COMPILE_STATUS)
      gl.attachShader(prog, shader)
      return ok
    }
    try {
      const t0 = now()
      const vertexOk = compile(gl.VERTEX_SHADER, withDefines(vertex, [bust]))
      const t1 = now()
      const fragmentOk = compile(gl.FRAGMENT_SHADER, withDefines(fragment, [bust, ...defines]))
      const t2 = now()
      gl.linkProgram(prog)
      const linked = gl.getProgramParameter(prog, gl.LINK_STATUS)
      const t3 = now()
      const result = {
        name, defines: defines.join(" "), vertex: Math.round(t1 - t0), fragment: Math.round(t2 - t1),
        link: Math.round(t3 - t2), total: Math.round(t3 - t0), ok: Boolean(vertexOk && fragmentOk && linked),
      }
      const failure = result.ok ? "" : ` FAILED: ${gl.getProgramInfoLog(prog) || shaders.map(shader => gl.getShaderInfoLog(shader)).join(" ")}`
      remember({ ...result, at: new Date().toISOString() })
      log(`[observatory] shader lab ${name}${result.defines ? ` (${result.defines})` : ""}: ${result.total} ms` +
        ` (vertex ${result.vertex}, fragment ${result.fragment}, link ${result.link})${failure}`)
      return result
    } finally {
      for (const shader of shaders) gl.deleteShader(shader)
      gl.deleteProgram(prog)
    }
  }
  return {
    list: () => Object.keys(programs),
    history() {
      const results = readHistory()
      console.table?.(results)
      return results
    },
    clearHistory() { try { store?.removeItem(LAB_HISTORY_KEY) } catch { /* blocked */ } },
    time,
    // A list of runs, [name, ...defines] each, one at a time with a pause between (pauseMs), so the page can answer its
    // connection between freezes (one long freeze made LiveView reload the page). Resolves to the results.
    async run(runs, { pauseMs = 1500 } = {}) {
      const results = []
      for (const [name, ...defines] of runs) {
        await new Promise(resolve => setTimeout(resolve, pauseMs))
        results.push(time(name, { defines }))
      }
      console.table?.(results)
      return results
    },
    // Every program in turn (the page is frozen until they are all done: tens of seconds in Firefox).
    timeAll(options) {
      const results = Object.keys(programs).map(name => time(name, options))
      console.table?.(results)
      return results
    },
  }
}
