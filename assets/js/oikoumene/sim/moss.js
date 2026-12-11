// Glowmoss (glade step 3): wild patches of moss across the Telesterion glade that run a cellular automaton. The rule is
// Conway's Life (B3/S23), a persistent religious metaphor in the ancient culture: a nod for whoever knows what to look
// for, with no planted patterns. Each Long Night seeds every patch with a random soup fixed by that night's date; the
// generations then step on wall-clock time. If a patch's light dies out before the night is over, a fresh sprinkle of
// soup (also fixed by the date and the generation) sparks it up again.
//
// Pure and DOM-free. Patches are square grids of cells in the observer's local frame (x east, y north, km), each with
// an irregular mask: moss grows only inside it, and cells outside are always dead.
import { tau, hash, clamp } from "./maths.js"
import { moonRadius, eclipseYear, newYearTotality } from "./core.js"
import { ROUND, roundKey } from "./round.js"
import { makeTerrainSampler } from "./terrain.js"
import { eyeAboveGroundKm, underShrine } from "./shrine.js"

// The rule, as neighbour counts that give birth and that let a live cell survive.
export const BIRTH = [3]
export const SURVIVE = [2, 3]
export const MOSS_PATCHES = 64
// Soup density at seeding, and a patch counts as dead below this fraction of its mask alive.
export const SEED_DENSITY = .32
export const SPARK_BELOW = .015
// A Long Night's middle, as a simulation time (measured from the sun's height at the pole); the night index changes
// half an eclipse year from it, in the middle of the Long Day.
const LONG_NIGHT_MIDDLE = newYearTotality + 230.5

// Which Long Night a simulation time belongs to (the one in progress, or the next one during the Long Day's second
// half). Consecutive Long Nights have consecutive indices.
// The index repeats over the Round (73 Long Nights; sim/round.js), so the moss is seeded alike each Round.
const rawNightIndex = time => Math.round((time - LONG_NIGHT_MIDDLE) / eclipseYear)
const FIRST_NIGHT = rawNightIndex(newYearTotality)
export const longNightIndex = time => roundKey(rawNightIndex(time), ROUND / eclipseYear, FIRST_NIGHT) || 0   // never -0

const birthMask = BIRTH.reduce((mask, n) => mask | (1 << n), 0)
const surviveMask = SURVIVE.reduce((mask, n) => mask | (1 << n), 0)

// One generation of the rule on a width × height grid (Uint8Array, 1 alive). Cells outside the mask stay dead; the
// grid's edges are dead (no wrap).
export function stepLife(cells, mask, width, height) {
  const next = new Uint8Array(cells.length)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      if (!mask[i]) continue
      let n = 0
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy
        if (yy < 0 || yy >= height) continue
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx
          if ((dx || dy) && xx >= 0 && xx < width) n += cells[yy * width + xx]
        }
      }
      next[i] = cells[i] ? (surviveMask >> n) & 1 : (birthMask >> n) & 1
    }
  }
  return next
}

// The patches: positions, sizes, cell size, masks and the ground under each grid node (for the renderer's mesh).
// Each patch: { centre: [east, north], cells: n (n × n grid), cellKm, rotation, mask, mesh: { nodes, heights } }.
export function buildMossPatches(maps) {
  const ground = makeTerrainSampler("pole", maps)
  const eye = ground(0, 0).height + eyeAboveGroundKm("pole")
  const patches = []
  for (let p = 0; p < MOSS_PATCHES * 3 && patches.length < MOSS_PATCHES; p++) {
    const bearing = tau * hash(p, 1301)
    const range = .015 + .335 * hash(p, 1303) ** 1.2
    const centre = [Math.sin(bearing) * range, Math.cos(bearing) * range]
    const cells = 40 + 2 * Math.floor(30 * hash(p, 1305) ** 1.5)
    const cellKm = .0004 + .0002 * hash(p, 1307)
    const half = cells * cellKm / 2
    if (underShrine(...centre) || range < half + .01) continue
    if (ground(...centre).water) continue
    const rotation = tau * hash(p, 1309)
    // An irregular blob: a lumpy disc, so the moss has ragged edges.
    const mask = new Uint8Array(cells * cells)
    const lumps = [hash(p, 1311), hash(p, 1313), hash(p, 1315)].map(h => tau * h)
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        const u = (x + .5) / cells * 2 - 1, v = (y + .5) / cells * 2 - 1
        const angle = Math.atan2(v, u)
        const edge = .78 + .12 * Math.sin(2 * angle + lumps[0]) + .07 * Math.sin(3 * angle + lumps[1])
          + .05 * Math.sin(5 * angle + lumps[2])
        mask[y * cells + x] = Math.hypot(u, v) < edge ? 1 : 0
      }
    }
    // The ground under a coarse grid of nodes over the patch (local frame, eye-relative, with the curvature drop).
    const MESH = 12
    const cos = Math.cos(rotation), sin = Math.sin(rotation)
    const nodes = [], heights = []
    for (let j = 0; j <= MESH; j++) {
      for (let i = 0; i <= MESH; i++) {
        const a = (i / MESH * 2 - 1) * half, b = (j / MESH * 2 - 1) * half
        const east = centre[0] + a * cos - b * sin, north = centre[1] + a * sin + b * cos
        nodes.push([east, north])
        heights.push(ground(east, north).height - eye - (east * east + north * north) / (2 * moonRadius) + .00004)
      }
    }
    patches.push({ centre, cells, cellKm, rotation, mask, mesh: { size: MESH, nodes, heights } })
  }
  return patches
}

// A seeded soup inside the mask: a whole patch (disc null) or a disc { x, y, r } in cells.
function sprinkle(cells, patch, seed, density, disc = null) {
  const n = patch.cells
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = y * n + x
      if (!patch.mask[i]) continue
      if (disc && Math.hypot(x - disc.x, y - disc.y) > disc.r) continue
      if (hash(seed * 131 + i, 1321) < density) cells[i] = 1
    }
  }
}

// The moss field: every patch's cells and its brightness (prev and current, for a smooth cross-fade between steps).
// reseed(night) seeds all patches from a Long Night's index; step(sparking) runs one generation, re-sparking dead
// patches when sparking is true (during the night). Brightness per cell, 0–255: a birth flashes, a live cell holds, a
// dead cell's light decays.
export const BRIGHT_BORN = 255
export const BRIGHT_LIVE = 170
export function createMossField(patches) {
  const state = patches.map(patch => ({
    cells: new Uint8Array(patch.cells * patch.cells),
    prev: new Uint8Array(patch.cells * patch.cells),
    bright: new Uint8Array(patch.cells * patch.cells),
    live: patch.mask.reduce((sum, m) => sum + m, 0),
  }))
  let night = null
  let generation = 0

  function reseed(index) {
    night = index
    generation = 0
    patches.forEach((patch, p) => {
      const s = state[p]
      s.cells.fill(0)
      sprinkle(s.cells, patch, (index * 977 + p) | 0, SEED_DENSITY)
      for (let i = 0; i < s.cells.length; i++) s.bright[i] = s.cells[i] ? BRIGHT_LIVE : 0
      s.prev.set(s.bright)
    })
  }

  function step(sparking) {
    generation++
    patches.forEach((patch, p) => {
      const s = state[p]
      const next = stepLife(s.cells, patch.mask, patch.cells, patch.cells)
      s.prev.set(s.bright)
      let alive = 0
      for (let i = 0; i < next.length; i++) {
        if (next[i]) {
          alive++
          s.bright[i] = s.cells[i] ? BRIGHT_LIVE : BRIGHT_BORN
        } else {
          s.bright[i] = Math.floor(s.bright[i] * (s.cells[i] ? .5 : .55))
        }
      }
      s.cells = next
      // The light has died out: spark it up again with a disc of fresh soup, fixed by the night and the generation.
      if (sparking && alive < SPARK_BELOW * s.live) {
        const seed = (night * 977 + p) * 7919 + generation
        const r = patch.cells * (.2 + .15 * hash(seed, 1331))
        const disc = { x: patch.cells * (.3 + .4 * hash(seed, 1333)), y: patch.cells * (.3 + .4 * hash(seed, 1335)), r }
        sprinkle(s.cells, patch, seed, SEED_DENSITY + .1, disc)
      }
    })
  }

  return {
    patches,
    state,
    get night() { return night },
    get generation() { return generation },
    reseed,
    step,
    alive: p => state[p].cells.reduce((sum, c) => sum + c, 0),
  }
}

// How bright a patch's moss glows overall by night, 0–1, from the night's strength (the same ramp as the lanterns).
export const mossNight = floralNight => clamp((floralNight - .02) / .33, 0, 1)
