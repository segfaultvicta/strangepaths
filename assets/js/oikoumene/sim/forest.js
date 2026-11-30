// The Alsos Machedatos's near giants (docs/design-plans/2026-11-30-alsos-machedatos.md step 5; the user: "bigass
// conifers", a neutral group, no focal tree): ten towering firs around the pillar, placed by a fixed seed 60–420 m out
// and spread around it, cone crowns 18–26 m across topping out at 52–62 m above their ground, 20–28 m above the canopy.
// gl/surface.js draws them; their ground heights come from the terrain (giantGround), since a ray grazing past a giant
// may land on quite different ground. Pure and DOM-free.
import { makeTerrainSampler } from "./terrain.js"
import { eyeAboveGroundKm } from "./shrine.js"

// Each giant: [east m, north m, crown radius m, top m above its ground].
export const NEAR_GIANTS = Array.from({ length: 10 }, (_, i) => {
  const rand = k => { const x = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x) }
  const bearing = (i * 137.508 + 40 * rand(1)) * Math.PI / 180
  const range = 60 + 360 * Math.sqrt((i + .5 + .6 * (rand(2) - .5)) / 10)
  return [range * Math.sin(bearing), range * Math.cos(bearing), 9 + 4 * rand(3), 52 + 10 * rand(4)]
})

// Each giant's ground height relative to the eye (m, negative below it), from the Alsos terrain.
export function giantGround(maps) {
  const sample = makeTerrainSampler("alsos", maps)
  const eye = sample(0, 0).height + eyeAboveGroundKm("alsos")
  return NEAR_GIANTS.map(([east, north]) => (sample(east / 1000, north / 1000).height - eye) * 1000)
}
