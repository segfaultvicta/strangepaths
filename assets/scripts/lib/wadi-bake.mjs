// The Teratourgeion's land (2026-12-13): Wadi Rum (southern Jordan) from real elevation data, its jebels' height over
// the local sand floor, scaled up WADI.scale times (the site is mythic in scale: its mountain stands 22 km), centred on
// the village in the corridor between Jebel Rum and Jebel Um Ishrin and turned so the corridor runs toward the
// mountain (303°). sim/wadi.js reads it; sim/terrain.js lays it in place of the old highlands' noise.
import { readFileSync } from "node:fs"
import { createHash } from "node:crypto"

export const WADI_TILE = { name: "wadi-N29_00_E035_00-30m", url: "https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N29_00_E035_00_DEM/Copernicus_DSM_COG_10_N29_00_E035_00_DEM.tif" }
export const WADI_ATTRIBUTION = "Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved"
export const WADI = { centre: [29.576, 35.425], turn: 303, scale: 5, reach: 128, size: 1024, top: 8, floorRadius: 3, floorBlur: 3 }

const rad = Math.PI / 180
// Box blur, separable, radius r texels, a few passes (near a Gaussian).
function blur(src, size, r, passes = 3) {
  let a = Float32Array.from(src), b = new Float32Array(src.length)
  for (let pass = 0; pass < passes; pass++) {
    for (const horizontal of [true, false]) {
      for (let line = 0; line < size; line++) {
        let sum = 0
        const at = k => horizontal ? line * size + Math.min(size - 1, Math.max(0, k)) : Math.min(size - 1, Math.max(0, k)) * size + line
        for (let k = -r; k <= r; k++) sum += a[at(k)]
        for (let k = 0; k < size; k++) {
          b[horizontal ? line * size + k : k * size + line] = sum / (2 * r + 1)
          sum += a[at(k + r + 1)] - a[at(k - r)]
        }
      }
      ;[a, b] = [b, a]
    }
  }
  return a
}
function minFilter(src, size, r) {
  const a = new Float32Array(src.length), b = new Float32Array(src.length)
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { let m = Infinity; for (let k = -r; k <= r; k++) m = Math.min(m, src[j * size + Math.min(size - 1, Math.max(0, i + k))]); a[j * size + i] = m }
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { let m = Infinity; for (let k = -r; k <= r; k++) m = Math.min(m, a[Math.min(size - 1, Math.max(0, j + k)) * size + i]); b[j * size + i] = m }
  return b
}

// Returns { size, reach, relief (km over the sand floor, scaled) }.
export function bakeWadi(tile, { log = () => {} } = {}) {
  const { size, reach, scale } = WADI, step = tile.transform.scaleX
  const [lat0, lon0] = WADI.centre, kmLat = 111.32, kmLon = 111.32 * Math.cos(lat0 * rad), turn = WADI.turn * rad
  const elevation = (lat, lon) => {
    const fx = (lon - tile.transform.originX) / step - .5, fy = (tile.transform.originY - lat) / step - .5
    if (fx < 0 || fy < 0 || fx >= tile.width - 1 || fy >= tile.height - 1) return NaN
    const i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, k = j * tile.width + i, d = tile.data
    return (d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[k + tile.width] * (1 - u) + d[k + tile.width + 1] * u) * v
  }
  const texel = 2 * reach / size, height = new Float32Array(size * size)
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const x = (i + .5) * texel - reach, y = reach - (j + .5) * texel
    // To the source (km there = km here / scale), turned so its north lies along `turn`.
    const sx = (x * Math.cos(turn) - y * Math.sin(turn)) / scale, sy = (x * Math.sin(turn) + y * Math.cos(turn)) / scale
    const h = elevation(lat0 + sy / kmLat, lon0 + sx / kmLon)
    height[j * size + i] = Number.isFinite(h) ? h / 1000 : 0
  }
  // The sand floor: the lowest ground about each point, smoothed; the relief is what stands over it.
  const perTexel = texel / scale
  const floor = blur(minFilter(height, size, Math.round(WADI.floorRadius / perTexel)), size, Math.round(WADI.floorBlur / perTexel / 1.73))
  const relief = new Float32Array(size * size)
  for (let o = 0; o < relief.length; o++) relief[o] = Math.max(0, height[o] - floor[o]) * scale
  log(`Wadi Rum on ${size}², highest ${relief.reduce((a, b) => Math.max(a, b), 0).toFixed(2)} km`)
  return { size, reach, relief }
}
// The bake as a PNG (RG: relief over 0–WADI.top km in 16 bits, B 0) and its JSON.
export function wadiImage({ size, relief }) {
  const data = new Uint8Array(size * size * 3)
  for (let o = 0; o < relief.length; o++) {
    const v = Math.round(Math.min(1, relief[o] / WADI.top) * 65535)
    data[o * 3] = v >> 8; data[o * 3 + 1] = v & 255
  }
  return { width: size, height: size, channels: 3, data }
}
export function wadiFingerprint() {
  const hash = createHash("sha256")
  for (const file of ["./wadi-bake.mjs", "./geotiff.mjs", "../../js/oikoumene/sim/wadi.js"]) hash.update(readFileSync(new URL(file, import.meta.url)))
  return hash.digest("hex").slice(0, 16)
}
