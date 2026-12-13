// The Teratourgeion's land (2026-12-13): Wadi Rum's relief over its sand floor, baked by scripts/lib/wadi-bake.mjs into
// teratourgeion-land.png (RG 16 bits over 0–WADI_TOP km; ±WADI_REACH km, row 0 north). DOM-free.
export const WADI_REACH = 128, WADI_TOP = 8

export function decodeWadi(data, channels = 4) {
  const size = Math.round(Math.sqrt(data.length / channels)), relief = new Float32Array(size * size)
  for (let o = 0; o < relief.length; o++) relief[o] = ((data[o * channels] << 8) | data[o * channels + 1]) / 65535 * WADI_TOP
  return { size, reach: WADI_REACH, relief }
}
// The relief (km) at (east, north) km from the pillar, 0 off the map; with `edge` 0–1, how near the map's edge.
export function wadiRelief(wadi, east, north) {
  const { size, reach, relief } = wadi
  const fx = (east + reach) / (2 * reach) * size - .5, fy = (reach - north) / (2 * reach) * size - .5
  if (fx < 0 || fy < 0 || fx >= size - 1 || fy >= size - 1) return 0
  const i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, k = j * size + i
  return (relief[k] * (1 - u) + relief[k + 1] * u) * (1 - v) + (relief[k + size] * (1 - u) + relief[k + size + 1] * u) * v
}
