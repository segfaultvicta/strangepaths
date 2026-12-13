// Synydron's land (2026-12-12, docs/design-plans/2026-12-12-synydron-land.md): the island's shape as an offline bake
// (scripts/lib/land-bake.mjs: the valley of sim/anyder.js carved, then worn by rain), read here by the worker (the
// vista) and the page (gl/land.js, which draws it as a real surface). Pure: no DOM, no GL.
// The bake is a square map round the observer, LAND_REACH km to each side, north up: red and green the height (16 bits
// over LAND_LOW to LAND_HIGH km), blue how much water gathers there (0 a ridge, 1 a stream bed).
import { clamp } from "./maths.js"

export const LAND_SIZE = 2048, LAND_REACH = 27, LAND_LOW = -.3, LAND_HIGH = 7.2
// The map of how the land is worked (scripts/lib/land-use-bake.mjs): its size, and the scales of its river distances.
export const LAND_USE_SIZE = 512, USE_AWAY = 6, USE_ALONG = 40

export const encodeHeight = km => Math.round(clamp((km - LAND_LOW) / (LAND_HIGH - LAND_LOW), 0, 1) * 65535)

// { size, height (Float32Array, km), flow (Uint8Array) } from the bake's pixels (channels: 4 in the browser, 3 in Node).
export function decodeLand(data, channels = 4) {
  const size = Math.sqrt(data.length / channels), height = new Float32Array(size * size), flow = new Uint8Array(size * size)
  const scale = (LAND_HIGH - LAND_LOW) / 65535
  for (let i = 0; i < height.length; i++) {
    const o = i * channels
    height[i] = LAND_LOW + ((data[o] << 8) | data[o + 1]) * scale
    flow[i] = data[o + 2]
  }
  return { size, height, flow }
}

// The height (km) at (east, north), blended between the map's points.
export function landHeight(land, east, north) {
  const { size, height } = land
  const x = clamp((east + LAND_REACH) / (2 * LAND_REACH) * size - .5, 0, size - 1.001)
  const y = clamp((LAND_REACH - north) / (2 * LAND_REACH) * size - .5, 0, size - 1.001)
  const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * size + i
  return (height[k] * (1 - u) + height[k + 1] * u) * (1 - v) + (height[k + size] * (1 - u) + height[k + size + 1] * u) * v
}
