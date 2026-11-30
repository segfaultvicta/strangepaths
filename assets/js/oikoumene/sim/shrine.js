// The Telesterion tower: a slender, eight-sided marble observation tower with an open gallery at the top, where the
// observer stands near the parapet, by a compass rose inlaid in the floor, behind a chest-high parapet (glade plan
// step 2, docs/design-plans/2026-11-29-telesterion-glade.md). It served a religious purpose in the ancient world; it is
// the world's own kind of building, not a copy of any of ours. Open to the sky: they wanted to see the stars.
// (Replaces the first-pass step pyramid, which could not read as one from a fixed eye.)
//
// Pure and DOM-free. Lengths are km in the observer's local frame (x east, y north, z up), eye at the origin, tower
// centred just north of the eye. Every part is an eight-sided prism with flat faces toward the four cardinal and four
// intercardinal directions; gl/shrine.js ray-casts the same parts.

// Eye height above whatever the observer stands on (handoff's .00172 km).
export const EYE_KM = .00172

export const TOWER = {
  floorKm: .018,             // gallery floor height above the ground (18 m)
  floorThicknessKm: .0004,
  galleryApothemKm: .0026,   // gallery and parapet outer face, centre to flat face (5.2 m across the flats)
  parapetApothemKm: .00235,  // parapet inner face (25 cm thick wall)
  parapetHeightKm: .0011,    // parapet top above the floor (1.1 m)
  // Whether the gallery has its parapet walls. Off at the user's request (2026-11-29); set true to bring them back
  // exactly as they were (geometry, shading, occlusion and the floor's darkening along their foot all follow this).
  parapet: false,
  corbelApothemKm: .0021,    // the band that carries the gallery out from the shaft
  corbelHeightKm: .0006,
  shaftApothemKm: .0016,
  plinthApothemKm: .0026,
  plinthHeightKm: .0012,
  sinkKm: .001,              // how far the base sits into the ground
  roseRadiusKm: .0016,       // the compass rose's outer ring, centred on the gallery floor
  // The observer stands this far from the parapet's inner south face (the default Telesterion view faces 173°), so
  // the edge and the drop are in view. The tower's centre is north of the eye.
  eyeToParapetKm: .0006,
}

// The tower's centre (east, north) relative to the eye.
export const towerCentre = (tower = TOWER) => [0, tower.parapetApothemKm - tower.eyeToParapetKm]

// The axes of the four opposite face pairs (east, north-east, north, north-west).
const AXES = [0, 1, 2, 3].map(k => [Math.cos(k * Math.PI / 4), Math.sin(k * Math.PI / 4)])

// Sites that have the tower.
export const hasShrine = key => key === "pole"

// The eye's height above the ground directly below the observer: on the gallery at the pole, on the ground elsewhere.
export const eyeAboveGroundKm = key => (hasShrine(key) ? TOWER.floorKm : 0) + EYE_KM

// True when a ground point (east, north) lies under the tower's base.
export function underShrine(east, north, tower = TOWER) {
  const [ce, cn] = towerCentre(tower)
  return AXES.every(([ax, ay]) => Math.abs((east - ce) * ax + (north - cn) * ay) < tower.plinthApothemKm)
}

// The tower's parts as eight-sided prisms { apothem, bottom, top } (z in the eye frame), and the parapet as a ring
// (outer prism minus inner prism).
export function towerParts(tower = TOWER) {
  const floorTop = -EYE_KM
  const floorBottom = floorTop - tower.floorThicknessKm
  const ground = -(tower.floorKm + EYE_KM)
  return {
    floorTop, ground, centre: towerCentre(tower),
    solids: {
      plinth: { apothem: tower.plinthApothemKm, bottom: ground - tower.sinkKm, top: ground + tower.plinthHeightKm },
      shaft: { apothem: tower.shaftApothemKm, bottom: ground - tower.sinkKm, top: floorBottom - tower.corbelHeightKm },
      corbel: { apothem: tower.corbelApothemKm, bottom: floorBottom - tower.corbelHeightKm, top: floorBottom },
      floor: { apothem: tower.galleryApothemKm, bottom: floorBottom, top: floorTop },
    },
    parapet: tower.parapet ? {
      outer: { apothem: tower.galleryApothemKm, bottom: floorTop, top: floorTop + tower.parapetHeightKm },
      inner: { apothem: tower.parapetApothemKm, bottom: floorTop - 1e-6, top: floorTop + tower.parapetHeightKm + 1e-6 },
    } : null,
  }
}

// A ray from the eye (unit direction d) through an eight-sided prism centred at `centre` (east, north): { tIn, tOut,
// nIn, nOut } or null. Normals are outward.
export function prismInterval(d, { apothem, bottom, top }, centre = towerCentre()) {
  let tIn = -Infinity, tOut = Infinity, nIn = null, nOut = null
  const slab = (dot, lo, hi, normal) => {
    if (Math.abs(dot) < 1e-12) return lo <= 0 && 0 <= hi
    let t0 = lo / dot, t1 = hi / dot, n0 = normal.map(v => -v), n1 = normal
    if (t0 > t1) { [t0, t1] = [t1, t0]; [n0, n1] = [n1, n0] }
    if (t0 > tIn) { tIn = t0; nIn = n0 }
    if (t1 < tOut) { tOut = t1; nOut = n1 }
    return true
  }
  for (const [ax, ay] of AXES) {
    // The eye is at -centre relative to the prism's axis, so the slab bounds shift by the centre's offset.
    const offset = centre[0] * ax + centre[1] * ay
    if (!slab(d[0] * ax + d[1] * ay, offset - apothem, offset + apothem, [ax, ay, 0])) return null
  }
  if (!slab(d[2], bottom, top, [0, 0, 1])) return null
  if (tIn > tOut || tOut <= 0) return null
  return { tIn, tOut, nIn, nOut }
}

// Nearest hit of a ray from the eye with the tower, or null: { distance, normal, part }. Mirrors the shader.
export function shrineHit(d, parts = towerParts()) {
  let best = null
  const consider = (distance, normal, part) => {
    if (distance > 0 && (best === null || distance < best.distance)) best = { distance, normal, part }
  }
  for (const [part, solid] of Object.entries(parts.solids)) {
    const hit = prismInterval(d, solid, parts.centre)
    if (hit && hit.tIn > 0) consider(hit.tIn, hit.nIn, part)
  }
  // The parapet ring (when the tower has one): the outer prism's span, less the inner prism's.
  if (!parts.parapet) return best
  const outer = prismInterval(d, parts.parapet.outer, parts.centre)
  if (outer) {
    const inner = prismInterval(d, parts.parapet.inner, parts.centre)
    const enter = Math.max(outer.tIn, 0)
    if (!inner || enter < inner.tIn || enter >= inner.tOut) {
      if (outer.tIn > 0) consider(outer.tIn, outer.nIn, "parapet")
    } else if (inner.tOut < outer.tOut) {
      consider(inner.tOut, inner.nOut.map(v => -v), "parapet")
    }
  }
  return best
}
