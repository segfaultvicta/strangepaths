// Synydron's city textures, baked offline (scripts/bake-oikoumene.mjs) so the page needn't build them on every visit
// (about 7 s): the floor (sim/city.js cityFloorTexture) and the gnosis network's masks and distances
// (cityGnosisTexture). Written as opaque RGB PNGs, which every browser decodes byte-exact (a canvas premultiplies a
// real alpha, which would corrupt data kept in it): the floor's colours (its rim alpha is recomputed on load), the
// masks, the canal distances and the silver distances. city-textures.json carries the network's lengths and the
// generated textures' hashes; the tests compare them with freshly generated ones, so a stale bake fails.
import { createHash } from "node:crypto"
import { cityFloorTexture, cityGnosisTexture } from "../../js/oikoumene/sim/city.js"

export const sha = bytes => createHash("sha256").update(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)).digest("hex")

// Three channels of an RGBA array, picked by `pick(rgba, offset)` → [r, g, b].
const rgb = (source, size, pick) => {
  const data = new Uint8Array(size * size * 3)
  for (let k = 0; k < size * size; k++) data.set(pick(source, k * 4), k * 3)
  return { width: size, height: size, channels: 3, data }
}

export function bakeCity() {
  const floor = cityFloorTexture()
  const gnosis = cityGnosisTexture()
  const size = floor.size
  return {
    images: {
      "city-floor.png": rgb(floor.data, size, (d, o) => [d[o], d[o + 1], d[o + 2]]),
      "city-gnosis-masks.png": rgb(gnosis.masks, size, (d, o) => [d[o], d[o + 1], d[o + 2]]),
      "city-gnosis-canals.png": rgb(gnosis.distance, size, (d, o) => [d[o], d[o + 1], 0]),
      "city-gnosis-silver.png": rgb(gnosis.distance, size, (d, o) => [d[o + 2], d[o + 3], 0]),
    },
    meta: {
      size,
      scale: gnosis.scale, maxCost: gnosis.maxCost, silverScale: gnosis.silverScale,
      sha256: { floor: sha(floor.data), masks: sha(gnosis.masks), distance: sha(gnosis.distance) },
    },
  }
}
