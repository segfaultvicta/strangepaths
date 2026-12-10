// Offline sky bake: turns the Planes' catalogue (Y = pole) into the ancient sky
// (Z = north celestial pole), with the jaguar moved, figures scattered round the northern ring and the
// background star field encoded as 16-byte records. Built-ins and the shared
// sim maths only; the PRNG draw order below is part of the output contract.
import { dot, cross, unit, clamp, rad, tau } from "../../js/oikoumene/sim/maths.js"

export const toCelestial = ([x, y, z]) => [x, -z, y]

export function mulberry32(seed) {
  let a = seed
  return function next() {
    a |= 0
    a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const angleBetween = (a, b) => Math.acos(clamp(dot(a, b), -1, 1))
export const poleDistance = v => Math.acos(clamp(v[2], -1, 1))

// Unit tangent at c pointing along the great circle toward +Z.
export const towardPole = c => unit([-c[2] * c[0], -c[2] * c[1], 1 - c[2] * c[2]])

const transpose = m => [0, 1, 2].map(j => [0, 1, 2].map(i => m[i][j]))
const multiply = (a, b) => [0, 1, 2].map(i => [0, 1, 2].map(j => a[i][0] * b[0][j] + a[i][1] * b[1][j] + a[i][2] * b[2][j]))
export const applyMatrix = (m, v) => m.map(row => dot(row, v))

// Columns: c, towardPole(c), cross(c, towardPole(c)).
export function frameAt(c) {
  const t = towardPole(c)
  const n = cross(c, t)
  return [0, 1, 2].map(i => [c[i], t[i], n[i]])
}

// Sends cOld to cNew and towardPole(cOld) to towardPole(cNew).
export const rigidMove = (cOld, cNew) => multiply(frameAt(cNew), transpose(frameAt(cOld)))

export function rotationAbout(axis, angle) {
  const [a0, a1, a2] = unit(axis)
  const K = [[0, -a2, a1], [a2, 0, -a0], [-a1, a0, 0]]
  const K2 = multiply(K, K)
  const s = Math.sin(angle), c = 1 - Math.cos(angle)
  return [0, 1, 2].map(i => [0, 1, 2].map(j => (i === j ? 1 : 0) + s * K[i][j] + c * K2[i][j]))
}

// Jaguar move: rotates the tip f00 toward the pole until it sits tipDeg from Auxanyr.
export const jaguarMatrix = (tip, tipDeg) =>
  rotationAbout(cross(tip, [0, 0, 1]), poleDistance(tip) - degToRad(tipDeg))

function edgeNormal(p, q, third) {
  const n = unit(cross(p, q))
  return dot(n, third) < 0 ? n.map(x => -x) : n
}

export function inTriangle(v, a, b, c, margin) {
  const s = Math.sin(margin)
  for (const [p, q, third] of [[a, b, c], [b, c, a], [c, a, b]]) {
    if (dot(edgeNormal(p, q, third), v) < -s) return false
  }
  return dot(v, unit([a[0] + b[0] + c[0], a[1] + b[1] + c[1], a[2] + b[2] + c[2]])) > 0
}

export function inEmptySpace(v, emptySpace) {
  const d = emptySpace.direction
  if (dot(v, d) <= 0) return false
  const e1 = unit(cross(d, [0, 0, 1]))
  const e2 = cross(d, e1)
  const project = p => {
    const w = dot(p, d)
    return [dot(p, e1) / w, dot(p, e2) / w]
  }
  const [x, y] = project(v)
  const polygon = emptySpace.boundary.map(project)
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i], [xj, yj] = polygon[j]
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

export function uniformOnSphere(rng) {
  const u = rng()
  const v = rng()
  const z = 2 * u - 1
  const phi = tau * v
  const r = Math.sqrt(1 - z * z)
  return [r * Math.cos(phi), r * Math.sin(phi), z]
}

export function uniformInCap(rng, centre, radius) {
  const u = rng()
  const v = rng()
  const z = 1 - u * (1 - Math.cos(radius))
  const phi = tau * v
  const t = towardPole(centre)
  const n = cross(centre, t)
  const s = Math.sqrt(1 - z * z)
  return [0, 1, 2].map(i => z * centre[i] + s * (Math.cos(phi) * t[i] + Math.sin(phi) * n[i]))
}

// ---- Southern asterisms -------------------------------------------------------------------------------
// Unnamed groups of constellation-bright stars in the southern sky, shaped like the patterns people read
// constellations into. Shapes are drawn in a flat tangent plane (degrees) and then wrapped onto the sphere.

// Orthonormal tangent basis at c that is defined everywhere, including at the poles.
export function tangentBasis(c) {
  const helper = Math.abs(c[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]
  const t = unit(cross(helper, c))
  return [t, cross(c, t)]
}

// The direction reached from c by walking [x, y] degrees across its tangent plane (exponential map).
export function offsetOnSphere(c, [x, y]) {
  const [t, n] = tangentBasis(c)
  const rho = Math.hypot(x, y) * rad
  if (rho === 0) return [...c]
  const a = Math.atan2(y, x)
  return unit([0, 1, 2].map(i => Math.cos(rho) * c[i] + Math.sin(rho) * (Math.cos(a) * t[i] + Math.sin(a) * n[i])))
}

// Real constellations are chance groupings, not drawn figures. What makes one readable is a few bright
// stars carrying a two-dimensional shape (a triangle, a lopsided quadrilateral), uneven spacing (a tight pair
// beside a wide gap) and fainter stars that the eye half-includes. Each family below places stars with a
// role ("bright", "mid" or "faint"); the bake gives each star the looks of a real constellation star of
// matching brightness. Coordinates are flat degrees, centred on the group's mean.
export const ASTERISM_SHAPES = ["body", "triangle", "scatter", "knot", "zigzag"]

const between = (rng, low, high) => low + rng() * (high - low)
const polar = (r, a) => [r * Math.cos(a), r * Math.sin(a)]
const plus = (p, q) => [p[0] + q[0], p[1] + q[1]]

// `count` faint or mid stars scattered loosely around the points already placed.
function companions(rng, anchors, count, reach) {
  return Array.from({ length: count }, () => {
    const near = anchors[Math.floor(rng() * anchors.length)]
    return { at: plus(near.at, polar(between(rng, 1.3, reach), rng() * 2 * Math.PI)), role: rng() < 0.3 ? "mid" : "faint" }
  })
}

export function asterismShape(rng, shape) {
  const turn = 2 * Math.PI
  const heading = rng() * turn
  let stars
  if (shape === "body") {
    // A lopsided quadrilateral of bright and mid stars (Orion's shoulders and feet, Corvus, Leo's body),
    // with a few faint stars inside or just outside it.
    const corners = Array.from({ length: 4 }, (_, i) => {
      const a = heading + (i + between(rng, -0.18, 0.18)) * turn / 4
      return { at: polar(between(rng, 4.5, 9.5), a), role: i < 2 ? "bright" : rng() < 0.5 ? "bright" : "mid" }
    })
    const inside = Array.from({ length: Math.floor(between(rng, 1, 3.99)) }, () =>
      ({ at: polar(between(rng, 0.5, 3.5), rng() * turn), role: rng() < 0.4 ? "mid" : "faint" }))
    stars = [...corners, ...inside, ...companions(rng, corners, Math.floor(rng() * 2), 4)]
  } else if (shape === "triangle") {
    // Three bright stars at the corners of an uneven triangle, with faint companions (Lyra, Aquila's line, Aries).
    const sides = Array.from({ length: 3 }, (_, i) => polar(between(rng, 4, 10), heading + (i + between(rng, -0.25, 0.25)) * turn / 3))
    const corners = sides.map((at, i) => ({ at, role: i === 0 ? "bright" : rng() < 0.6 ? "bright" : "mid" }))
    stars = [...corners, ...companions(rng, corners, 1 + Math.floor(rng() * 4), 5)]
  } else if (shape === "scatter") {
    // A loose spray of 5–8 stars in a tilted ellipse, one or two of them bright: the shape is in the eye.
    const long = between(rng, 7, 13), short = long * between(rng, 0.35, 0.75)
    const count = 5 + Math.floor(rng() * 4)
    stars = Array.from({ length: count }, (_, i) => {
      const a = rng() * turn, r = Math.sqrt(rng())
      const local = [long * r * Math.cos(a), short * r * Math.sin(a)]
      const at = [local[0] * Math.cos(heading) - local[1] * Math.sin(heading), local[0] * Math.sin(heading) + local[1] * Math.cos(heading)]
      return { at, role: i === 0 ? "bright" : i === 1 && rng() < 0.6 ? "bright" : rng() < 0.35 ? "mid" : "faint" }
    })
  } else if (shape === "knot") {
    // A compact knot of faint and mid stars (the Pleiades, Coma) with one or two bright outliers.
    const knot = Array.from({ length: 4 + Math.floor(rng() * 3) }, () =>
      ({ at: polar(between(rng, 0, 2.6), rng() * turn), role: rng() < 0.4 ? "mid" : "faint" }))
    const outliers = Array.from({ length: 1 + Math.floor(rng() * 2) }, () =>
      ({ at: polar(between(rng, 5, 10), rng() * turn), role: "bright" }))
    stars = [...knot, ...outliers]
  } else {
    // An uneven zigzag of 5 stars (Cassiopeia's W, Lepus): step lengths vary a lot and the turns alternate.
    let at = [0, 0], direction = heading, side = rng() < 0.5 ? 1 : -1
    stars = [{ at, role: "bright" }]
    for (let i = 1; i < 5; i++) {
      direction += side * between(rng, 0.6, 1.3)
      side = -side
      at = plus(at, polar(between(rng, 2.5, 7.5), direction))
      stars.push({ at, role: rng() < 0.5 ? "bright" : rng() < 0.5 ? "mid" : "faint" })
    }
  }
  const mean = [0, 1].map(k => stars.reduce((sum, s) => sum + s.at[k], 0) / stars.length)
  return stars.map(s => ({ at: [s.at[0] - mean[0], s.at[1] - mean[1]], role: s.role }))
}

const DEFAULTS = {
  capDeg: 45,
  minSeparationDeg: 20,
  figureMarginDeg: 2,
  jaguarTipDeg: 8,
  jaguarMarginDeg: 1.5,
  horizonDeg: 90,          // Telesterion sits under the pole, so its horizon is 90° from Auxanyr
  azimuthJitterDeg: 8,     // below half the 30° ring spacing, so neighbours can never swap order
  tetradClearanceDeg: 4,   // how close a figure star may come to the Tetrad, Auxanyr, the jaguar or the Empty Space
  southernAsterisms: 15,   // unnamed constellation-like star groups in the southern sky
  asterismMinStarSpacingDeg: 1.2,
  asterismMaxRadiusDeg: 14,
}

const SCATTERED_IDS = Array.from({ length: 12 }, (_, i) => `constellation-${String(i).padStart(2, "0")}`)
const JAGUAR_IDS = Array.from({ length: 9 }, (_, i) => `f0${i}`)
const degToRad = deg => deg * rad
const TETRAD_IDS = ["constellation-12", "constellation-13"]

const encodeIntensity = intensity => clamp(Math.round(((intensity - 0.25) / 0.75) * 31), 0, 31)

export function bakeSky(catalogue, options = {}) {
  const o = { ...DEFAULTS, ...options }
  if (!Number.isInteger(o.seed)) throw new Error("bakeSky: seed must be an integer")
  const cap = degToRad(o.capDeg)
  const minSeparation = degToRad(o.minSeparationDeg)
  const figureMargin = degToRad(o.figureMarginDeg)
  const jMargin = degToRad(o.jaguarMarginDeg)
  const horizon = degToRad(o.horizonDeg)
  const azimuthJitter = degToRad(o.azimuthJitterDeg)
  const clearance = degToRad(o.tetradClearanceDeg)

  // Step 1: celestial frame everywhere.
  const byId = new Map(catalogue.stars.map(s => [s.id, { ...s, direction: toCelestial(s.direction) }]))
  const stars = [...byId.values()]
  const bStars = stars.filter(s => s.id.startsWith("b"))
  const constellations = catalogue.constellations.map(c => ({ ...c, direction: toCelestial(c.direction) }))
  const constellationById = new Map(constellations.map(c => [c.id, c]))
  const emptySpace = {
    direction: toCelestial(catalogue.emptySpace.direction),
    boundary: catalogue.emptySpace.boundary.map(toCelestial),
  }
  const density = bStars.length / tau

  // Step 2: jaguar move.
  const T = ["f00", "f01", "f02"].map(id => byId.get(id).direction)
  const J = jaguarMatrix(T[0], o.jaguarTipDeg)
  const Tp = T.map(v => applyMatrix(J, v))
  const inT = v => inTriangle(v, T[0], T[1], T[2], jMargin)
  const inTp = v => inTriangle(v, Tp[0], Tp[1], Tp[2], jMargin)
  const field = bStars
    .filter(s => inT(s.direction))
    .map(s => ({ ...s, direction: applyMatrix(J, s.direction) }))
  const jaguar = JAGUAR_IDS.map(id => {
    const s = byId.get(id)
    return { ...s, direction: applyMatrix(J, s.direction) }
  })

  // Step 3: kept cap background.
  const kept = bStars.filter(s =>
    poleDistance(s.direction) <= cap && !inT(s.direction) && !inTp(s.direction) && !inEmptySpace(s.direction, emptySpace))

  // Step 4: palette in first-seen order.
  const palette = []
  const paletteKey = new Map()
  for (const s of bStars) {
    const key = s.colour.join(",")
    if (!paletteKey.has(key)) {
      paletteKey.set(key, palette.length)
      palette.push(s.colour)
    }
  }
  const paletteIndexOf = colour => paletteKey.get(colour.join(","))

  // Step 5: attribute sampler.
  const rng = mulberry32(o.seed)
  const sampleAttributes = () => {
    const s = bStars[Math.floor(rng() * bStars.length)]
    return { radius: s.radius, colour: s.colour, intensity: s.intensity }
  }

  // Step 6: vacated fill.
  const fillCentre = unit([0, 1, 2].map(k => T[0][k] + T[1][k] + T[2][k]))
  const fillRadius = Math.max(...T.map(v => angleBetween(fillCentre, v))) + jMargin
  const fillProposals = Math.round(density * tau * (1 - Math.cos(fillRadius)))
  const fill = []
  for (let i = 0; i < fillProposals; i++) {
    const p = uniformInCap(rng, fillCentre, fillRadius)
    if (inT(p) && !inTp(p) && poleDistance(p) <= cap && !inEmptySpace(p, emptySpace)) {
      fill.push({ direction: p, ...sampleAttributes() })
    }
  }

  // Step 7: scattered figures, all visible from Telesterion and in the catalogue's ring order.
  // The catalogue lists constellation-00…11 in increasing azimuth around Auxanyr. A ring draws a starting
  // azimuth; figure i sits at start + i·tau/12 plus a jitter below half the spacing, so the order around the
  // pole always matches the catalogue. Its distance from the pole is uniform between "touching the Tetrad"
  // and "whole figure above Telesterion's horizon", so figures spread through the northern sky instead of a
  // band near the horizon. A figure is redrawn until every one of its stars stays clear of the Tetrad stars,
  // Auxanyr, the jaguar (markers and moved triangle) and the Empty Space, and its centre is minSeparation
  // from every figure already placed. If a figure cannot be placed, the whole ring is redrawn.
  const keepOut = [
    [0, 0, 1],
    ...TETRAD_IDS.flatMap(id => constellationById.get(id).starIds.map(starId => byId.get(starId).direction)),
    ...jaguar.map(s => s.direction),
    ...Tp,
    ...emptySpace.boundary,
  ]
  const clearOfTetrad = p =>
    keepOut.every(k => angleBetween(p, k) >= clearance)
    && !inTriangle(p, Tp[0], Tp[1], Tp[2], clearance)
    && !inEmptySpace(p, emptySpace)
  const figures = SCATTERED_IDS.map(id => {
    const figure = constellationById.get(id)
    const centreOld = unit(figure.direction)
    let r = 0
    for (const starId of figure.starIds) r = Math.max(r, angleBetween(centreOld, byId.get(starId).direction))
    const near = r + clearance, far = horizon - r - figureMargin
    if (near > far) throw new Error(`bakeSky: ${id} cannot fit above Telesterion's horizon`)
    return { id, figure, centreOld, near, far }
  })
  const placeFigure = ({ figure, centreOld, near, far }, azimuth) => {
    const distance = near + rng() * (far - near)
    const centre = [Math.sin(distance) * Math.cos(azimuth), Math.sin(distance) * Math.sin(azimuth), Math.cos(distance)]
    const Q = rigidMove(centreOld, centre)
    const moved = figure.starIds.map(starId => applyMatrix(Q, byId.get(starId).direction))
    return { centre, Q, moved }
  }
  let placed = null
  for (let ring = 1; placed === null; ring++) {
    if (ring > 1000) throw new Error("bakeSky: could not place the figure ring after 1000 rings")
    const start = rng() * tau
    const ringPlaced = []
    for (const [i, entry] of figures.entries()) {
      let found = null
      for (let draw = 0; draw < 2000 && found === null; draw++) {
        const azimuth = start + (i * tau) / figures.length + (2 * rng() - 1) * azimuthJitter
        const candidate = placeFigure(entry, azimuth)
        if (!candidate.moved.every(clearOfTetrad)) continue
        if (ringPlaced.some(other => angleBetween(other.centre, candidate.centre) < minSeparation)) continue
        found = candidate
      }
      if (found === null) break
      ringPlaced.push(found)
    }
    if (ringPlaced.length === figures.length) placed = ringPlaced
  }
  const movedStar = new Map()
  const movedCentre = new Map()
  figures.forEach(({ id, figure, centreOld }, i) => {
    const { Q, moved } = placed[i]
    figure.starIds.forEach((starId, k) => movedStar.set(starId, moved[k]))
    movedCentre.set(id, applyMatrix(Q, centreOld))
  })

  // Step 8: outside background.
  const outsideProposals = Math.round(density * 4 * Math.PI)
  const outside = []
  for (let i = 0; i < outsideProposals; i++) {
    const p = uniformOnSphere(rng)
    if (poleDistance(p) > cap) outside.push({ direction: p, ...sampleAttributes() })
  }

  // Step 8b: southern asterisms (after the background, so the background's draws are unaffected).
  // Each star copies its looks from a real constellation star in the matching brightness third, ranked by
  // radius. A group is redrawn until it is compact, has between 4 and 10 stars and its stars are spaced
  // apart; centres are redrawn until the whole group is south of the celestial equator (with the figure
  // margin) and minSeparation from every other group.
  const figureTemplates = SCATTERED_IDS.concat(TETRAD_IDS)
    .flatMap(id => constellationById.get(id).starIds.map(starId => byId.get(starId)))
    .sort((a, b) => b.radius - a.radius)
  const third = Math.ceil(figureTemplates.length / 3)
  const templatesByRole = {
    bright: figureTemplates.slice(0, third),
    mid: figureTemplates.slice(third, 2 * third),
    faint: figureTemplates.slice(2 * third),
  }
  const starSpacing = degToRad(o.asterismMinStarSpacingDeg)
  const southern = []
  for (let g = 0; g < o.southernAsterisms; g++) {
    const shape = ASTERISM_SHAPES[Math.floor(rng() * ASTERISM_SHAPES.length)]
    // Laid out flat, placed on the sphere, then checked there: the map onto the sphere can pull a pair just under the
    // spacing, and then the group is drawn again (a seed that never hits this bakes exactly as before).
    let flat = null, placedGroup = null, groupStars = null
    for (let redraws = 0; groupStars === null; redraws++) {
      if (redraws > 100) throw new Error(`bakeSky: southern asterism ${g} kept losing its spacing on the sphere`)
      flat = null
      for (let tries = 0; flat === null; tries++) {
        if (tries > 1000) throw new Error(`bakeSky: could not shape southern asterism ${g}`)
        const candidate = asterismShape(rng, shape)
        const sized = candidate.length >= 4 && candidate.length <= 10
        const compact = candidate.every(({ at }) => Math.hypot(at[0], at[1]) <= o.asterismMaxRadiusDeg)
        const spaced = candidate.every(({ at: p }, i) => candidate.slice(i + 1)
          .every(({ at: q }) => Math.hypot(p[0] - q[0], p[1] - q[1]) >= o.asterismMinStarSpacingDeg))
        if (sized && compact && spaced) flat = candidate
      }
      const reach = Math.max(...flat.map(({ at }) => Math.hypot(at[0], at[1]))) * rad
      placedGroup = null
      for (let draws = 0; placedGroup === null; draws++) {
        if (draws > 100000) throw new Error(`bakeSky: could not place southern asterism ${g}`)
        const centre = uniformOnSphere(rng)
        if (poleDistance(centre) < Math.PI / 2 + reach + figureMargin) continue
        if (southern.some(other => angleBetween(other.centre, centre) < minSeparation)) continue
        placedGroup = { centre, directions: flat.map(({ at }) => offsetOnSphere(centre, at)) }
      }
      const stars = placedGroup.directions.map((direction, i) => {
        const pool = templatesByRole[flat[i].role]
        const template = pool[Math.floor(rng() * pool.length)]
        return {
          id: `s${String(g).padStart(2, "0")}-${String(i).padStart(2, "0")}`,
          direction, radius: template.radius, colour: template.colour, intensity: template.intensity, sprite: template.sprite,
        }
      })
      if (stars.some((a, i) => stars.slice(i + 1).some(b => angleBetween(a.direction, b.direction) < starSpacing - 1e-9))) continue
      groupStars = stars
    }
    southern.push({ id: `southern-${String(g).padStart(2, "0")}`, shape, centre: placedGroup.centre, stars: groupStars })
  }

  // Step 9: encode kept -> field -> fill -> outside.
  const records = [
    ...kept.map(s => ({ direction: s.direction, radius: s.radius, colour: s.colour, intensity: s.intensity })),
    ...field.map(s => ({ direction: s.direction, radius: s.radius, colour: s.colour, intensity: s.intensity })),
    ...fill,
    ...outside,
  ]
  if (palette.length > 8) throw new Error("bakeSky: palette must fit in 3 bits")
  const background = Buffer.alloc(records.length * 16)
  records.forEach((rec, i) => {
    const offset = i * 16
    background.writeFloatLE(rec.direction[0], offset)
    background.writeFloatLE(rec.direction[1], offset + 4)
    background.writeFloatLE(rec.direction[2], offset + 8)
    background.writeUInt8(Math.round(rec.radius * 100), offset + 12)
    background.writeUInt8((paletteIndexOf(rec.colour) << 5) | encodeIntensity(rec.intensity), offset + 13)
    background.writeUInt16LE(0, offset + 14)
  })

  // Sky JSON.
  const pole = byId.get("auxanyr")
  const starOut = (s, kind, constellation, direction) => ({
    id: s.id,
    direction,
    radius: s.radius,
    colour: s.colour,
    intensity: s.intensity,
    sprite: s.sprite,
    kind,
    constellation,
  })
  const skyStars = [starOut(pole, "pole", null, pole.direction)]
  for (const c of constellations) {
    for (const starId of c.starIds) {
      const s = byId.get(starId)
      const direction = SCATTERED_IDS.includes(c.id) ? movedStar.get(starId) : s.direction
      skyStars.push(starOut(s, "figure", c.id, direction))
    }
  }
  for (const s of jaguar) skyStars.push(starOut(s, "asterism", null, s.direction))
  // Southern asterisms: drawn like constellation stars, with no lines, name or constellation entry.
  for (const group of southern) {
    for (const s of group.stars) skyStars.push({ ...starOut(s, "southern", null, s.direction), group: group.id })
  }

  const skyConstellations = constellations.map(c => {
    const centre = SCATTERED_IDS.includes(c.id) ? movedCentre.get(c.id) : c.direction
    return {
      id: c.id,
      name: c.name,
      lore: c.lore,
      starIds: c.starIds,
      edges: c.edges,
      centre,
      label: centre,
      tetrad: TETRAD_IDS.includes(c.id),
    }
  })

  const sky = {
    version: 1,
    seed: o.seed,
    params: {
      capDeg: o.capDeg,
      minSeparationDeg: o.minSeparationDeg,
      figureMarginDeg: o.figureMarginDeg,
      jaguarTipDeg: o.jaguarTipDeg,
      jaguarMarginDeg: o.jaguarMarginDeg,
      horizonDeg: o.horizonDeg,
      azimuthJitterDeg: o.azimuthJitterDeg,
      tetradClearanceDeg: o.tetradClearanceDeg,
      southernAsterisms: o.southernAsterisms,
      asterismMinStarSpacingDeg: o.asterismMinStarSpacingDeg,
      asterismMaxRadiusDeg: o.asterismMaxRadiusDeg,
    },
    frame: "celestial (+Z = north celestial pole)",
    stars: skyStars,
    constellations: skyConstellations,
    emptySpace,
    background: {
      path: "background-stars.bin",
      count: records.length,
      palette,
      density,
      format: {
        recordBytes: 16,
        littleEndian: true,
        fields: ["x:f32@0", "y:f32@4", "z:f32@8", "radius100:u8@12", "palette3_intensity5:u8@13"],
        intensity: "0.25 + 0.75 * q / 31",
      },
    },
  }
  return { sky, background }
}
