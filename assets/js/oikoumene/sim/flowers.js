// Telesterion Long Night flowers: the deterministic flower list at the pole site, ported from the 2D overlay
// (overlay.js, makeTelesterionFlowers) with more stems per patch. Pure and DOM-free: it runs in Node and in
// the worker, and the WebGL renderer (gl/flowers.js) reads it.
import { tau, hash, clamp } from "./maths.js"
import { moonRadius } from "./core.js"
import { makeTerrainSampler } from "./terrain.js"

const sin = Math.sin, cos = Math.cos

// Flower colours as 0–255 RGB (the overlay's palette).
export const FLOWER_COLORS = [
  [83, 244, 223], [255, 97, 194], [255, 185, 84], [176, 121, 255],
  [167, 255, 111], [255, 125, 111], [119, 166, 255],
]
// Patches around the pole observer, and candidate stems per patch (the overlay used 11).
export const FLOWER_PATCHES = 72
export const FLOWER_STEMS = 28
// Each flower's ground pool: its radius in km (3 m). Flowers that share a pool radius are crowded: the GL pass
// weights each flower's light by how many flowers its pool radius holds (its crowd, itself included).
export const POOL_RADIUS_KM = .003
// The narrowest a patch is, in km (6 m across). The tight near patches were a few millimetres across, which put
// all of their stems on one point; this spreads them into a visible cluster.
export const MIN_PATCH_SPREAD_KM = .006
// A petal's on-screen minor axis is never below this fraction of its major axis (the gl squash).
export const FLOWER_MIN_ASPECT = .45

// Flower list for the pole site. Each flower: position [east, north, up] in km in the observer's frame
// (z up, Telesterion at the origin); base is the ground height under it (same frame); range is the horizontal
// distance; size is the petal radius in km; color is 0–255 RGB; phase and petals are per stem; crowd is the number
// of flowers inside its pool radius (itself included). Water cells carry no flower.
export function buildMeadow(maps) {
  const ground = makeTerrainSampler("pole", maps)
  const eye = ground(0, 0).height + .00172
  const flowers = []
  for (let patch = 0; patch < FLOWER_PATCHES; patch++) {
    const bearing = tau * (patch + .85 * hash(patch, 411)) / FLOWER_PATCHES
    const range = patch % 3 === 0 ? .006 + hash(patch, 413) * .028
      : patch % 3 === 1 ? .026 + hash(patch, 413) * .066 : .072 + hash(patch, 413) * .31
    const centerEast = sin(bearing) * range, centerNorth = cos(bearing) * range
    const spread = Math.max(range * .22, MIN_PATCH_SPREAD_KM)
    const palette = Math.floor(FLOWER_COLORS.length * hash(patch, 415))
    for (let stem = 0; stem < FLOWER_STEMS; stem++) {
      const seed = patch * FLOWER_STEMS + stem
      const east = centerEast + (hash(seed, 417) - .5) * spread
      const north = centerNorth + (hash(seed, 419) - .5) * spread
      const under = ground(east, north)
      if (under.water) continue
      const base = under.height - eye - (east * east + north * north) / (2 * moonRadius)
      const up = base + .00022 + .0016 * hash(seed, 421)
      const size = (.0002 + .00047 * hash(seed, 423)) * (range > .072 ? 2.2 : 1)
      const color = FLOWER_COLORS[(palette + (stem % 4 === 0 ? 1 : 0)) % FLOWER_COLORS.length]
      flowers.push({
        position: [east, north, up], base, range: Math.hypot(east, north), size,
        color, phase: tau * hash(seed, 425), petals: 4 + Math.floor(4 * hash(seed, 427)),
        crowd: 1,
      })
    }
  }
  // Crowding: count the flowers inside each one's pool radius (itself included).
  const reach2 = POOL_RADIUS_KM * POOL_RADIUS_KM
  for (const flower of flowers) {
    let crowd = 0
    for (const other of flowers) {
      const dx = other.position[0] - flower.position[0], dy = other.position[1] - flower.position[1]
      if (dx * dx + dy * dy < reach2) crowd++
    }
    flower.crowd = crowd
  }
  flowers.sort((a, b) => b.range - a.range)
  return { flowers, count: flowers.length }
}
