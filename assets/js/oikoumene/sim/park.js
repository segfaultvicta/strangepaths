import { surfaceTerrainStyles } from "./sites.js"

// The Teratourgeion's park trees (2026-11-30, docs/design-plans/2026-11-30-teratourgeion.md): avenues of cypresses
// lining the four spoke paths, and umbrella pines as specimen trees on the lawns. Each is [east, north (km from the
// eye), crown radius (km; negative for a pine), height (km)]. Drawn as meshes by gl/park-trees.js (per pixel in the
// scene shader they cost far too much frame rate).
export const PARK_TREES = (() => {
  const trees = []
  let seed = 11
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (const bearing of [303, 33, 123, 213]) {
    const b = bearing * Math.PI / 180, along = [Math.sin(b), Math.cos(b)], side = [along[1], -along[0]]
    for (let d = .032; d < .2; d += .017)
      for (const s of [-1, 1]) {
        const off = .0075 + .0008 * (next() - .5)
        trees.push([along[0] * d + side[0] * off * s, along[1] * d + side[1] * off * s, .0013 + .0005 * next(), .011 + .005 * next()])
      }
  }
  // Umbrella pines between the avenues, in the lawns (kept off the paths and the ring).
  for (const bearing of [348, 78, 168, 258]) for (const d of [.09, .16]) {
    const b = (bearing + (next() - .5) * 18) * Math.PI / 180, dd = d + (next() - .5) * .02
    trees.push([Math.sin(b) * dd, Math.cos(b) * dd, -(.0065 + .0025 * next()), .012 + .003 * next()])
  }
  return trees
})()

// The trees as one static mesh in the eye's frame, the lawn at `ground` km (relative to the eye). Returns
// { positions (xyz km), normals, local (x, y in metres for the leaf texture; kind: 0 cypress foliage, 1 pine crown,
// 2 trunk, 3 shadow), shadowHeight (the caster's height above the lawn, km; 0 for solid parts), indices }. Foliage
// outlines are tufted (each vertex pushed in or out a little), so they read as plants, not solids. A shadow's rim
// vertices carry their outward direction in the normal; the vertex shader stretches the side away from the sun, so
// the shadow runs from the trunk's foot along the ground (moved whole, it left a gap and the trees seemed to float).
// The gate pylons where the processional way leaves the park (the far style's park.way): a pair of stepped black
// stone pylons either side of it, [east, north (km), facing bearing (radians)].
export const GATE_PYLONS = (() => {
  const park = surfaceTerrainStyles.far.park
  if (!park?.way) return []
  const b = park.way.bearing * Math.PI / 180, along = park.radius + .012, off = park.way.half + .007
  const a = [Math.sin(b), Math.cos(b)], side = [a[1], -a[0]]
  return [-1, 1].map(s => [a[0] * along + side[0] * off * s, a[1] * along + side[1] * off * s, b])
})()

export function parkTreeMesh(ground, trees = PARK_TREES, pylons = GATE_PYLONS) {
  const positions = [], normals = [], local = [], shadow = [], indices = []
  const tuft = (seed, i, j) => {
    const v = Math.sin(seed * 12.9898 + i * 78.233 + j * 37.719) * 43758.5453
    return v - Math.floor(v)
  }
  const lathe = (x, y, rings, segments, profile, kind, seed, rough) => {
    // profile(t) → [radius km, height km above the lawn], t 0 (bottom) … 1 (top).
    const start = positions.length / 3
    for (let i = 0; i <= rings; i++) {
      const t = i / rings, [r0, z] = profile(t)
      const [ra, za] = profile(Math.max(t - .02, 0)), [rb, zb] = profile(Math.min(t + .02, 1))
      const slope = (rb - ra) / Math.max(zb - za, 1e-6)
      const ends = i === 0 || i === rings
      for (let j = 0; j <= segments; j++) {
        const a = j / segments * Math.PI * 2, c = Math.cos(a), s = Math.sin(a)
        const r = r0 * (ends ? 1 : 1 + rough * (tuft(seed, i, j % segments) - .5))
        positions.push(x + r * s, y + r * c, ground + z)
        const n = [s, c, -slope], len = Math.hypot(...n)
        normals.push(n[0] / len, n[1] / len, n[2] / len)
        local.push(a * 4, z * 1000, kind)
        shadow.push(0)
      }
    }
    for (let i = 0; i < rings; i++) for (let j = 0; j < segments; j++) {
      const a = start + i * (segments + 1) + j, b = a + segments + 1
      indices.push(a, b, a + 1, a + 1, b, b + 1)
    }
  }
  const shadowOf = (x, y, r, height) => {
    const start = positions.length / 3
    positions.push(x, y, ground + .0002); normals.push(0, 0, 1); local.push(0, 0, 3); shadow.push(height)
    for (let j = 0; j <= 16; j++) {
      const a = j / 16 * Math.PI * 2, s = Math.sin(a), c = Math.cos(a)
      positions.push(x + r * s, y + r * c, ground + .0002); normals.push(s, c, 0); local.push(1, 0, 3); shadow.push(height)
    }
    for (let j = 0; j < 16; j++) indices.push(start, start + 1 + j, start + 2 + j)
  }
  trees.forEach(([x, y, radius, height], k) => {
    const seed = k * 1.618 + .37
    if (radius > 0) {
      // A cypress: a short trunk, then a dense, tufted flame of foliage from about a metre up, rounded below.
      lathe(x, y, 1, 6, t => [.00028, t * .0016], 2, seed, 0)
      const foot = .0009, tall = height - foot
      lathe(x, y, 14, 12, t => {
        const body = t < .12 ? Math.sqrt(t / .12) * .85 : 1 - .15 * ((t - .12) / .88)
        return [radius * Math.max(body * Math.pow(Math.max(1 - t, 0), .55) * 1.25, 0) + 1e-5, foot + t * tall]
      }, 0, seed, .32)
      shadowOf(x, y, radius * 1.05, height)
    } else {
      const r = -radius
      // An umbrella pine: a stout, tall trunk, then a broad, lobed, flat-topped crown.
      lathe(x, y, 3, 7, t => [.0007 * (1 - .35 * t), t * (height - .0012)], 2, seed, .1)
      lathe(x, y, 8, 18, t => {
        const u = t * 2 - 1
        return [r * Math.sqrt(Math.max(1 - u * u, 0)) * (u < 0 ? .85 + .15 * (u + 1) : 1) + 1e-5, height + u * .0024]
      }, 1, seed, .38)
      shadowOf(x, y, r * .9, height)
    }
  })
  // A box (half-widths across and along, km; bottom and top km above the lawn), turned to face `facing`; kind 4 black
  // stone, 5 a lantern. local: (along the face, m; height above the lawn, m; kind).
  const box = (x, y, facing, hx, hy, z0, z1, kind) => {
    const c = Math.cos(facing), s = Math.sin(facing)
    const world = (u, v) => [x + u * c + v * s, y - u * s + v * c]
    const faces = [[1, 0], [-1, 0], [0, 1], [0, -1]]
    for (const [nu, nv] of faces) {
      const start = positions.length / 3
      const tu = -nv, tv = nu   // along the face
      const half = nu !== 0 ? hy : hx
      for (const [k, z] of [[-1, z0], [1, z0], [1, z1], [-1, z1]]) {
        const u = nu * hx + tu * half * k, v = nv * hy + tv * half * k
        const [px, py] = world(u, v)
        positions.push(px, py, ground + z)
        normals.push(nu * c + nv * s, -nu * s + nv * c, 0)
        local.push(k * half * 1000, z * 1000, kind)
        shadow.push(0)
      }
      indices.push(start, start + 1, start + 2, start, start + 2, start + 3)
    }
    const start = positions.length / 3
    for (const [u, v] of [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]]) {
      const [px, py] = world(u, v)
      positions.push(px, py, ground + z1); normals.push(0, 0, 1); local.push(u * 1000, z1 * 1000, kind); shadow.push(0)
    }
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3)
  }
  for (const [x, y, facing] of pylons) {
    // A stepped pylon: a broad base, a tall shaft with a gold band below its top, a narrower crown stage, a lantern.
    box(x, y, facing, .0036, .0036, 0, .0012, 4)
    box(x, y, facing, .0028, .0028, .0012, .0115, 4)
    box(x, y, facing, .0021, .0021, .0115, .0135, 4)
    box(x, y, facing, .0012, .0012, .0135, .0152, 5)
    box(x, y, facing, .0016, .0016, .0152, .0156, 4)
    shadowOf(x, y, .0032, .014)
  }
  return { positions: new Float32Array(positions), normals: new Float32Array(normals), local: new Float32Array(local),
    shadowHeight: new Float32Array(shadow), indices: new Uint16Array(indices) }
}
