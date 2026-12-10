import test from "node:test"
import assert from "node:assert/strict"
import { createLoadTrace, createShaderLab } from "../../js/oikoumene/perf.js"

test("the load trace prints its steps and the frames that froze, with what ran in them", () => {
  let t = 0
  const lines = []
  const trace = createLoadTrace({ log: text => lines.push(text), now: () => t, stallMs: 50 })
  trace.begin("site alsos")
  trace.frame(0)
  t = 5; trace.note("vista alsos requested")
  trace.frame(16)
  t = 13800; trace.shader({ label: "scene (forest variant)", kind: "finished", ms: 13700, waited: 13780, failed: false })
  trace.frame(13810)
  t = 14000; trace.end("settled")
  assert.equal(lines.length, 1)
  const [block] = lines
  assert.match(block, /site alsos: settled after 14000 ms \(3 frames\)/)
  assert.match(block, /5 ms {2}vista alsos requested/)
  assert.match(block, /frames that froze the page \(over 50 ms\): 1, 13794 ms in all/)
  assert.match(block, /13794 ms {2}from 16 ms: shader scene \(forest variant\): finished, blocked 13700 ms/)
  assert.equal(trace.active, false)
})

test("outside a trace, notes go straight to the console; a new trace ends an unfinished one", () => {
  const lines = []
  const trace = createLoadTrace({ log: text => lines.push(text), now: () => 0 })
  trace.note("vista theoria prepared ahead")
  assert.deepEqual(lines, ["[observatory] vista theoria prepared ahead"])
  trace.begin("site rim")
  trace.begin("site alsos")
  assert.match(lines[1], /site rim: interrupted by site alsos/)
})

test("the shader lab compiles afresh with a unique #define and extra defines, and releases what it made", () => {
  const sources = []
  const deleted = []
  let clock = 0
  const gl = {
    VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, COMPILE_STATUS: 3, LINK_STATUS: 4,
    createProgram: () => ({ program: true }), createShader: () => ({}),
    shaderSource: (shader, source) => { sources.push(source) }, compileShader: () => { clock += 10 },
    getShaderParameter: () => true, attachShader: () => {}, linkProgram: () => { clock += 100 },
    getProgramParameter: () => true, deleteShader: () => deleted.push("shader"), deleteProgram: () => deleted.push("program"),
  }
  const lab = createShaderLab(gl, { forest: () => ({ vertex: "#version 300 es\nV", fragment: "#version 300 es\nF" }) }, { log: () => {}, now: () => clock, store: null })
  const first = lab.time("forest", { defines: ["NO_FIREFLIES"] })
  lab.time("forest")
  assert.deepEqual([first.vertex, first.fragment, first.link, first.ok], [10, 10, 100, true])
  assert.match(sources[1], /#define SHADER_LAB_RUN_\S+ 1\n#define NO_FIREFLIES 1\nF/)
  assert.notEqual(sources[0].split("\n")[1], sources[2].split("\n")[1])
  assert.deepEqual(deleted.filter(kind => kind === "program").length, 2)
  assert.throws(() => lab.time("nothing"), /forest/)
})

test("the shader lab keeps its results across reloads in the given store", () => {
  const items = new Map()
  const store = { getItem: key => items.get(key) ?? null, setItem: (key, value) => items.set(key, value), removeItem: key => items.delete(key) }
  const gl = {
    VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, createProgram: () => ({}), createShader: () => ({}), shaderSource: () => {},
    compileShader: () => {}, getShaderParameter: () => true, attachShader: () => {}, linkProgram: () => {},
    getProgramParameter: () => true, deleteShader: () => {}, deleteProgram: () => {},
  }
  const make = () => createShaderLab(gl, { scene: () => ({ vertex: "#version 300 es\n", fragment: "#version 300 es\n" }) }, { log: () => {}, now: () => 0, store })
  make().time("scene", { defines: ["LAB_NO_DRAKON"] })
  const later = make()
  assert.deepEqual(later.history().map(result => [result.name, result.defines]), [["scene", "LAB_NO_DRAKON"]])
  later.clearHistory()
  assert.deepEqual(later.history(), [])
})
