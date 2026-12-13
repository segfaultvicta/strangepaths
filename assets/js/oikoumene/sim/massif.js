// Theoria's massif (2026-12-13, docs/design-plans/2026-12-13-theoria-terrain.md): the land round the summit at true
// scale as an offline bake (scripts/lib/massif-bake.mjs: real elevation data along the crest, a composed land round it),
// read here by the worker (the vista) and the page (gl/massif.js, which draws it as a surface). Pure: no DOM, no GL.
// Two square maps round the summit, north up: the near one MASSIF_REACH km to each side, the far one MASSIF_FAR_REACH.
// Red and green the height (16 bits over MASSIF_LOW to MASSIF_HIGH km); blue, on the near map the ice's depth (0–127:
// 0–0.5 km) or, where there is no ice, a river's strength (128–255: 0–1),
// on the far one how wet the ground is (1 on the Alsos's side of the crest, 0 on the dry side). No alpha: browsers
// premultiply it when decoding, which wrecked the heights wherever it was low.
import { clamp } from "./maths.js"

export const MASSIF_REACH = 48, MASSIF_FAR_REACH = 360, MASSIF_LOW = -.6, MASSIF_HIGH = 8.6, MASSIF_ICE = .5
// The sea's level (km): the coast is where the land comes down to it.
export const MASSIF_SEA_KM = 0

export const encodeIceRiver = (ice, river) => ice > .002 || river < .02
  ? Math.round(clamp(ice / MASSIF_ICE, 0, 1) * 127) : 128 + Math.round(clamp(river, 0, 1) * 127)
export const encodeMassifHeight = km => Math.round(clamp((km - MASSIF_LOW) / (MASSIF_HIGH - MASSIF_LOW), 0, 1) * 65535)

// { size, reach, height (Float32Array, km), ice (Float32Array, km), river, wet (Float32Array, 0–1) } from one map's pixels
// (`kind` "near": blue is ice; "far": blue is wet).
export function decodeMassifMap(data, reach, kind, channels = 4) {
  const size = Math.round(Math.sqrt(data.length / channels)), n = size * size
  const height = new Float32Array(n), ice = new Float32Array(n), river = new Float32Array(n), wet = new Float32Array(n)
  const scale = (MASSIF_HIGH - MASSIF_LOW) / 65535
  for (let i = 0; i < n; i++) {
    const o = i * channels
    height[i] = MASSIF_LOW + ((data[o] << 8) | data[o + 1]) * scale
    const b = data[o + 2]
    if (kind === "near") { if (b < 128) ice[i] = b / 127 * MASSIF_ICE; else river[i] = (b - 128) / 127 }
    else wet[i] = data[o + 2] / 255
  }
  return { size, reach, height, ice, river, wet }
}

const lerpMap = (map, values, east, north) => {
  const { size, reach } = map
  const x = clamp((east + reach) / (2 * reach) * size - .5, 0, size - 1.001)
  const y = clamp((reach - north) / (2 * reach) * size - .5, 0, size - 1.001)
  const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * size + i
  return (values[k] * (1 - u) + values[k + 1] * u) * (1 - v) + (values[k + size] * (1 - u) + values[k + size + 1] * u) * v
}
const inNear = (massif, east, north) => Math.abs(east) < massif.near.reach && Math.abs(north) < massif.near.reach

// The height (km) at (east, north) km from the summit: the near map where it reaches, the far one beyond.
export const massifHeight = (massif, east, north) =>
  inNear(massif, east, north) ? lerpMap(massif.near, massif.near.height, east, north) : lerpMap(massif.far, massif.far.height, east, north)
export const massifWet = (massif, east, north) => lerpMap(massif.far, massif.far.wet, east, north)
// The summit's height (km): the eye stands on it.
export const massifSummit = massif => massifHeight(massif, 0, 0)

// The rivers (scripts/lib/massif-bake.mjs riverNetwork), one picture per map: red and green each point's offset (km) from
// the nearest river's middle line (±RIVER_RANGE of that map), blue the river's half-width (its square root over 0–0.6 km,
// low 7 bits) and whether it is a braided bed (top bit). Decoded to RGBA bytes for the GPU: the offset as it is, the
// half-width's root over 0–255, the bed 0 or 255.
export const RIVER_RANGE = { near: .75, far: 3 }
export function decodeRiverMap(data, channels = 4) {
  const n = data.length / channels, out = new Uint8Array(n * 4)
  for (let i = 0; i < n; i++) {
    const o = i * channels, b = data[o + 2]
    out[i * 4] = data[o]; out[i * 4 + 1] = data[o + 1]
    out[i * 4 + 2] = Math.round((b & 127) / 127 * 255); out[i * 4 + 3] = b & 128 ? 255 : 0
  }
  return { size: Math.round(Math.sqrt(n)), data: out }
}
