// The White Tower, seen from Telesterion (glade plan step 7, 2026-12-09): the art deco centrepiece of a great city in the
// jungle, standing exactly opposite Drakon (behind the observer in the default view), its foot hidden by the treeline.
// White marble in eight-sided setback tiers with cornices, fluting and stepped buttress fins; at its top a crown of
// talons grasping a huge rough black crystal, its cracks veined with gold like kintsugi. The lesser spires of the city
// peek over the treeline around it.
//
// Designed in a sketch (docs/design-plans/2026-12-09-telesterion-tower-sketch.html); WHITE_TOWER holds the user's chosen
// settings from it, in the sketch's units (metres, degrees). gl/white-tower.js ray-marches the same shapes. The crystal's
// facets and the spires' layout come from shader hashes of `seed` and `citySeed`, computed on the GPU exactly as the
// sketch does (they cannot be reproduced on the CPU), so the same seeds give the same crystal and city as the sketch on
// the same machine.
import { eyeAboveGroundKm } from "./shrine.js"
import { moonRadius } from "./core.js"

export const WHITE_TOWER = {
  // Bearing (degrees from north, toward east) and distance (km). Drakon's centre stays within ±2.3° of due south from
  // the pole (libration), so the tower stands due north.
  bearing: 0, distance: 6.3,
  // The shaft: height to the top of its masonry (m), the base tier's half-width across the flats (m), the number of
  // setback tiers, each tier's width relative to the one below, the taper within a tier, and the fluting's depth.
  height: 2350, baseR: 183, tiers: 4, setback: .8, taper: .04, flute: 2,
  // Buttress fins: how many (0, 4 or 8), how far they reach beyond the base (of baseR), how high (of the shaft).
  fins: 8, finReach: .06, finTop: .82,
  // The crown: talons, how far they curl over the crystal, their weight; the crystal's radius (m), height ratio, seed.
  talons: 9, curl: .37, talonW: 1.25, crystal: 116, crystalE: 1.55, seed: 32,
  // Clear air (km): the tower's own aerial perspective, 1 − exp(−distance / haze).
  haze: 42.5,
  // The lesser spires of the city: how many (up to 16), their height scale, and the layout's seed.
  spires: 16, spireScale: 1.39, citySeed: 27,
  // By night (step 2): the share of windows lit, the floodlights up each tier, the rib lights and their climbing pulses,
  // the crystal's fire, and the gold skyglow over the city (the sketch's scales).
  windows: .76, flood: 1.3, ribs: 3, fire: 2.1, skyglow: 1.05,
}

// Drakon's light on the tower's near face (step 2, user decision 2026-12-09: bright when Drakon is bright in the Long
// Night, dim when it is dim, and Drakon's own colour). The colour is the giant's cloud map averaged over its area
// (sRGB 132, 105, 152, a dusky lavender), in linear light scaled to a peak of 1; the gain is how strongly a fully lit,
// fully risen Drakon lights a face turned square to it (in the terrain's light units).
export const DRAKON_LIGHT_COLOR = [.735, .449, 1]
export const DRAKON_LIGHT_GAIN = .6

// The share of a disc of angular radius `radius` whose centre stands `elevation` above the horizon (radians) that is
// above the horizon (a flat-horizon approximation, exact enough for a disc this size).
export function discAboveHorizon(elevation, radius) {
  const h = Math.max(-1, Math.min(1, Math.sin(elevation) / Math.sin(radius)))
  return (Math.PI - Math.acos(h) + h * Math.sqrt(1 - h * h)) / Math.PI
}

// Drakon's light on the tower from a sky reading (sim/core.js skyAt): its strength (the lit share of the face, times
// the share of the disc above the horizon) and the direction it comes from (local frame, z up): toward the middle of
// the part of the disc that is above the horizon.
export function drakonLight({ giant, radius, phase }) {
  const elevation = Math.asin(Math.max(-1, Math.min(1, giant[2])))
  const above = discAboveHorizon(elevation, radius)
  const flat = Math.hypot(giant[0], giant[1]) || 1
  const rise = Math.max(elevation, 0) + Math.min(radius, radius * .45 + Math.max(-elevation, 0) * .5)
  const direction = [giant[0] / flat * Math.cos(rise), giant[1] / flat * Math.cos(rise), Math.sin(rise)]
  return { strength: phase * above, direction }
}

// Spires stand within this many degrees either side of the tower's bearing, at these fractions of its distance, up to
// this fraction of the shaft's height (times spireScale).
export const SPIRE_SPREAD = 22
export const SPIRE_NEAR = .78, SPIRE_FAR = 1.28
export const SPIRE_TALLEST = .36

// The top tier's half-width, the crystal's centre height and the top of the crown (m above the tower's foot).
export function crownOf(t = WHITE_TOWER) {
  const rTop = t.baseR * t.setback ** (t.tiers - 1) * (1 - t.taper)
  const centre = t.height + rTop * .1 + t.crystal * t.crystalE * .55
  return { rTop, centre, top: centre + t.crystal * t.crystalE * 1.6 }
}

// Where the tower's foot sits in the eye's frame (m): the eye stands on the gallery above the basin floor, and the
// tower's foot is lowered by the curve of the world over the distance.
export function footBelowEye(t = WHITE_TOWER, key = "pole") {
  const d = t.distance
  return eyeAboveGroundKm(key) * 1000 + d * d / (2 * moonRadius) * 1000
}

// The patch of sky (radians, relative to the tower's bearing: azimuth −right…+right; elevation low…high) that holds
// the tower and its spires, with a margin; the shader marches nothing outside it.
export function towerBounds(t = WHITE_TOWER, key = "pole") {
  const eye = footBelowEye(t, key), D = t.distance * 1000, rad = Math.PI / 180
  const { top } = crownOf(t)
  const reach = Math.max(t.baseR * (1.1 + t.finReach), t.crystal * 1.6) * 1.2
  const spireTop = t.spires > 0 ? t.height * t.spireScale * SPIRE_TALLEST * 1.05 : 0
  const high = Math.max(Math.atan2(top - eye, D - reach), Math.atan2(spireTop - eye, D * SPIRE_NEAR))
  const side = t.spires > 0 ? SPIRE_SPREAD * rad + Math.atan2(t.height * t.spireScale * SPIRE_TALLEST * .1, D * SPIRE_NEAR) : 0
  return {
    azimuth: Math.max(Math.atan2(reach, D - reach), side) + 1 * rad,
    low: Math.atan2(-eye, D * SPIRE_NEAR) - 1 * rad,
    high: high + 1 * rad,
  }
}
