import { massifHeight } from "./massif.js"
// The clouds' floor (2026-12-13, gl/cloud-sea.js): the ground as the Theoria's sea of clouds feels it, on a grid of
// FLOOR_SIZE² over ±FLOOR_REACH km about the summit (texel centres). Per texel, RGBA: the ground smoothed over a couple
// of km (km above the sea; the layer rides up over it), how far a valley lies below its surroundings (km: the smoothed
// ground over about 8 km less the first; mist lies in it), the sea (1 over water), and the highest ground about it (km above the sea, unsmoothed: the summit's shadow).
export const FLOOR_REACH = 160, FLOOR_SIZE = 512
export function cloudFloor(massif) {
  const n = FLOOR_SIZE, texel = 2 * FLOOR_REACH / n
  const ground = new Float32Array(n * n), sea = new Float32Array(n * n)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const h = massifHeight(massif, -FLOOR_REACH + (i + .5) * texel, -FLOOR_REACH + (j + .5) * texel)
    ground[j * n + i] = Math.max(0, h)
    sea[j * n + i] = h <= 0 ? 1 : 0
  }
  // Box blurs (each pass's radius in texels), separable, edges clamped.
  const blur = (from, radius, passes) => {
    let a = Float32Array.from(from), b = new Float32Array(n * n)
    for (let pass = 0; pass < passes; pass++) for (const across of [true, false]) {
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        let sum = 0
        for (let k = -radius; k <= radius; k++) {
          const ii = across ? Math.min(n - 1, Math.max(0, i + k)) : i, jj = across ? j : Math.min(n - 1, Math.max(0, j + k))
          sum += a[jj * n + ii]
        }
        b[j * n + i] = sum / (2 * radius + 1)
      }
      ;[a, b] = [b, a]
    }
    return a
  }
  const near = blur(ground, Math.max(1, Math.round(1 / texel)), 2), wide = blur(ground, Math.round(4 / texel), 2)
  // The highest ground about each texel (its own and its eight neighbours' samples): the summit's shadow needs the peaks
  // at their full height, which the blurs take off.
  const top = new Float32Array(n * n)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let most = 0
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const jj = Math.min(n - 1, Math.max(0, j + dj)), ii = Math.min(n - 1, Math.max(0, i + di))
      most = Math.max(most, ground[jj * n + ii])
    }
    top[j * n + i] = most
  }
  const out = new Float32Array(n * n * 4)
  for (let o = 0; o < n * n; o++) {
    out[o * 4] = near[o]
    out[o * 4 + 1] = Math.max(0, wide[o] - near[o])
    out[o * 4 + 2] = sea[o]
    out[o * 4 + 3] = top[o]
  }
  return { size: n, reach: FLOOR_REACH, data: out }
}
