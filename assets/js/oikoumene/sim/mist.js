// The glade's light map for the low mist (glade step 4): a coarse grid over the ground around Telesterion where every
// flower, moss patch and New Year's bloom adds its light, weighted by its kind and how open it is, then blurred soft.
// The mist (gl/mist.js) samples it so it glows above whatever glows below it and takes its colours. Pure and
// DOM-free; rebuilt a few times a second on the CPU.
import { KIND, KIND_COUNT } from "./flowers.js"
import { waveBoost } from "./waves.js"

// The grid: LIGHT_MAP_SIZE × LIGHT_MAP_SIZE cells over ±LIGHT_MAP_REACH_KM east and north of the observer.
export const LIGHT_MAP_SIZE = 128
export const LIGHT_MAP_REACH_KM = .36
// Each kind's light when fully open (a flower's colour times this). Lanterns are many, so each is faint.
export const KIND_LIGHT = [.035, .09, .3, .12, 1.4]
// A moss patch's light per unit of its living fraction, spread over the patch.
export const MOSS_LIGHT = .6
const MOSS_COLOUR = [.42, 1, .5]
// Light blur only, so each patch keeps its own colour.
const BLUR_PASSES = 1
const BLUR_RADIUS = 1

// A ground point (east, north km) to fractional grid coordinates.
export const lightMapCell = (east, north) => [
  (east / LIGHT_MAP_REACH_KM * .5 + .5) * LIGHT_MAP_SIZE - .5,
  (north / LIGHT_MAP_REACH_KM * .5 + .5) * LIGHT_MAP_SIZE - .5,
]

function splat(map, east, north, colour, amount) {
  const [x, y] = lightMapCell(east, north)
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0
  for (const [dx, dy, w] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) {
    const cx = x0 + dx, cy = y0 + dy
    if (cx < 0 || cy < 0 || cx >= LIGHT_MAP_SIZE || cy >= LIGHT_MAP_SIZE) continue
    const i = (cy * LIGHT_MAP_SIZE + cx) * 3
    for (let c = 0; c < 3; c++) map[i + c] += colour[c] * amount * w
  }
}

// A separable box blur, BLUR_PASSES times (close to a Gaussian).
function blur(map) {
  const n = LIGHT_MAP_SIZE, tmp = new Float32Array(map.length)
  for (let pass = 0; pass < BLUR_PASSES; pass++) {
    for (const [src, dst, horizontal] of [[map, tmp, true], [tmp, map, false]]) {
      for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
          let r = 0, g = 0, b = 0, count = 0
          for (let k = -BLUR_RADIUS; k <= BLUR_RADIUS; k++) {
            const xx = horizontal ? x + k : x, yy = horizontal ? y : y + k
            if (xx < 0 || yy < 0 || xx >= n || yy >= n) continue
            const i = (yy * n + xx) * 3
            r += src[i]; g += src[i + 1]; b += src[i + 2]; count++
          }
          const o = (y * n + x) * 3
          dst[o] = r / count; dst[o + 1] = g / count; dst[o + 2] = b / count
        }
      }
    }
  }
  return map
}

// The light map, RGB floats per cell. flowers: the meadow's flowers; open: kindOpenness() per kind; night: the night's
// strength for the night-lit kinds (0–1); moss: [{ centre, cells, cellKm, alive (fraction 0–1) }] or empty. Eclipse
// and New Year's blooms give light by their openness alone, as they do in the glade.
// waves: the swells of light (sim/waves.js activeWaves); lanterns and moss brighten under them, and so the mist does.
export function buildLightMap({ flowers, open = new Array(KIND_COUNT).fill(0), night = 0, moss = [], waves = [] }) {
  const map = new Float32Array(LIGHT_MAP_SIZE * LIGHT_MAP_SIZE * 3)
  for (const flower of flowers) {
    const kind = flower.kind ?? KIND.LANTERN
    const lit = kind === KIND.ECLIPSE || kind === KIND.SINGULAR ? 1 : night
    let amount = KIND_LIGHT[kind] * open[kind] * lit
    if (amount <= 0) continue
    if (kind === KIND.LANTERN && waves.length) amount *= waveBoost(waves, flower.position[0], flower.position[1])
    splat(map, flower.position[0], flower.position[1], flower.color.map(value => value / 255), amount)
  }
  // Each moss patch spreads its light over its area, in a few points across it.
  for (const patch of moss) {
    const amount = MOSS_LIGHT * patch.alive * night
    if (amount <= 0) continue
    const half = patch.cells * patch.cellKm / 2
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        const east = patch.centre[0] + i * half * .6, north = patch.centre[1] + j * half * .6
        splat(map, east, north, MOSS_COLOUR, amount / 9 * (waves.length ? waveBoost(waves, east, north) : 1))
      }
    }
  }
  return blur(map)
}
