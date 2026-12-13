// Offline bake for the Oikoumene observatory. Usage: npm run bake:oikoumene --prefix assets -- --seed N
// Synydron's city textures alone (a few seconds): npm run bake:oikoumene --prefix assets -- --only city
// Synydron's land alone (about a minute): npm run bake:oikoumene --prefix assets -- --only land
// Theoria's massif alone (about 10 s; the first time it fetches 20 MB of elevation data): -- --only massif
// The Round's eclipses alone (about 25 s): npm run bake:oikoumene --prefix assets -- --only eclipses
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { bakeCity } from "./lib/city-bake.mjs"
import { bakeLand } from "./lib/land-bake.mjs"
import { bakeLandUse } from "./lib/land-use-bake.mjs"
import { bakePlaces } from "./lib/land-places-bake.mjs"
import { decodeLand } from "../js/oikoumene/sim/land.js"
import { bakeTheoria, DEM_TILES, demTileUrl } from "./lib/massif-bake.mjs"
import { bakeWadi, wadiImage, wadiFingerprint, WADI_TILE, WADI_ATTRIBUTION } from "./lib/wadi-bake.mjs"
import { readGeoTIFF } from "./lib/geotiff.mjs"
import { existsSync } from "node:fs"
import { readPNG, writePNG } from "./lib/png.mjs"
import { heightmapToRG } from "./lib/maps-bake.mjs"
import { bakeSky, poleDistance } from "./lib/sky-bake.mjs"
import { bakeClouds } from "./lib/clouds-bake.mjs"
import { bakeEclipses } from "./lib/eclipse-bake.mjs"
import { decodeHeightmapRG } from "../js/oikoumene/sim/terrain.js"

const usage = "usage: npm run bake:oikoumene --prefix assets -- --seed <integer>   (or -- --only city, or -- --only land, or -- --only eclipses, or -- --only massif, or -- --only wadi)"
const repo = new URL("../../", import.meta.url)
const repoPath = p => fileURLToPath(new URL(p, repo))
const outDir = repoPath("priv/static/images/oikoumene/")

// The arguments are checked before anything is written, so a mistyped command can't overwrite the committed bake.
const onlyIndex = process.argv.indexOf("--only")
const only = onlyIndex === -1 ? undefined : process.argv[onlyIndex + 1]
const wadiOnly = only === "wadi"
const cityOnly = only === "city", eclipsesOnly = only === "eclipses", landOnly = only === "land", massifOnly = only === "massif"
const seedIndex = process.argv.indexOf("--seed")
const seedText = seedIndex === -1 ? undefined : process.argv[seedIndex + 1]
if ((only !== undefined && !wadiOnly && !cityOnly && !eclipsesOnly && !landOnly && !massifOnly) || (only === undefined && (seedText === undefined || !/^-?\d+$/.test(seedText)))) {
  console.error(usage)
  process.exit(1)
}

// The Round's eclipses for every site (sim/eclipse-table.js), with each observer placed on the heightmap exactly as
// the page places it: on the baked heightmap-rg.png (the full bake runs this after rewriting it).
function bakeEclipseTable() {
  const started = Date.now()
  const png = readPNG(readFileSync(outDir + "heightmap-rg.png"))
  const maps = { width: png.width, height: png.height, elevation: decodeHeightmapRG(png.data, png.width, png.height, png.channels) }
  const table = bakeEclipses(maps)
  writeFileSync(outDir + "eclipse-events.json", JSON.stringify(table) + "\n")
  const seen = Object.entries(table.sites).map(([key, site]) => `${key} ${site.best.length}`).join(", ")
  console.log(`eclipses ${table.count} (seen: ${seen}) (${((Date.now() - started) / 1000).toFixed(1)} s)`)
}
if (eclipsesOnly) {
  bakeEclipseTable()
  process.exit(0)
}

// Theoria's massif (scripts/lib/massif-bake.mjs), from real elevation data kept in an ignored cache (/.fetch/dem).
async function bakeMassifMaps() {
  const started = Date.now(), cache = repoPath(".fetch/dem/")
  mkdirSync(cache, { recursive: true })
  const tiles = []
  for (const tile of DEM_TILES) {
    const file = cache + tile + ".tif"
    if (!existsSync(file)) {
      console.log(`  fetching ${tile}`)
      const response = await fetch(demTileUrl(tile))
      if (!response.ok) throw new Error(`${tile}: ${response.status}`)
      writeFileSync(file, Buffer.from(await response.arrayBuffer()))
    }
    tiles.push(readGeoTIFF(readFileSync(file)))
  }
  const massif = bakeTheoria(tiles, { log: line => console.log(`  ${line}`) })
  mkdirSync(outDir, { recursive: true })
  writeFileSync(outDir + "theoria-massif.png", writePNG(massif.near))
  writeFileSync(outDir + "theoria-far.png", writePNG(massif.far))
  writeFileSync(outDir + "theoria-rivers.png", writePNG(massif.nearRivers))
  writeFileSync(outDir + "theoria-far-rivers.png", writePNG(massif.farRivers))
  writeFileSync(outDir + "theoria-massif.json", JSON.stringify(massif.meta, null, 2) + "\n")
  console.log(`massif (${((Date.now() - started) / 1000).toFixed(1)} s)`)
}
if (massifOnly) { await bakeMassifMaps(); process.exit(0) }
// The Teratourgeion's land (scripts/lib/wadi-bake.mjs): Wadi Rum, from one 30 m elevation tile in the same cache.
async function bakeWadiMap() {
  const started = Date.now(), cache = repoPath(".fetch/dem/"), file = cache + WADI_TILE.name + ".tif"
  mkdirSync(cache, { recursive: true })
  if (!existsSync(file)) {
    console.log(`  fetching ${WADI_TILE.name}`)
    const response = await fetch(WADI_TILE.url)
    if (!response.ok) throw new Error(`${WADI_TILE.name}: ${response.status}`)
    writeFileSync(file, Buffer.from(await response.arrayBuffer()))
  }
  const wadi = bakeWadi(readGeoTIFF(readFileSync(file)), { log: line => console.log(`  ${line}`) })
  writeFileSync(outDir + "teratourgeion-land.png", writePNG(wadiImage(wadi)))
  writeFileSync(outDir + "teratourgeion-land.json", JSON.stringify({ fingerprint: wadiFingerprint(), attribution: WADI_ATTRIBUTION }, null, 2) + "\n")
  console.log(`wadi (${((Date.now() - started) / 1000).toFixed(1)} s)`)
}
if (wadiOnly) { await bakeWadiMap(); process.exit(0) }

// Synydron's land, worn by rain (scripts/lib/land-bake.mjs).
if (!cityOnly) {
  const started = Date.now()
  mkdirSync(outDir, { recursive: true })
  const land = bakeLand({ log: line => console.log(`  ${line}`) })
  writeFileSync(outDir + "synydron-land.png", writePNG(land.image))
  const decoded = decodeLand(land.image.data, land.image.channels), use = bakeLandUse(decoded), places = bakePlaces(decoded, use)
  writeFileSync(outDir + "synydron-places.json", JSON.stringify(places) + "\n")
  writeFileSync(outDir + "synydron-land-use.png", writePNG(use.image))
  console.log(`  fields ${use.fields.toFixed(0)} km², vines ${use.vines.toFixed(0)} km²; ${places.villages.length} villages, ${places.houses.length} buildings, ${places.roads.length} roads`)
  writeFileSync(outDir + "synydron-land.json", JSON.stringify(land.meta, null, 2) + "\n")
  console.log(`land ${land.meta.size}² (${((Date.now() - started) / 1000).toFixed(1)} s)`)
}
if (landOnly) process.exit(0)

// Synydron's city textures: its floor and its gnosis network (sim/city.js), which the page would otherwise build in
// the worker on every visit (about 7 s).
{
  const started = Date.now()
  mkdirSync(outDir, { recursive: true })
  const city = bakeCity()
  for (const [name, image] of Object.entries(city.images)) writeFileSync(outDir + name, writePNG(image))
  writeFileSync(outDir + "city-textures.json", JSON.stringify(city.meta, null, 2) + "\n")
  console.log(`city textures ${city.meta.size}² (${((Date.now() - started) / 1000).toFixed(1)} s)`)
}
if (cityOnly) process.exit(0)

const seed = Number(seedText)

const catalogue = JSON.parse(readFileSync(repoPath("priv/static/images/observatory/sky-catalogue.json"), "utf8"))
const { sky, background } = bakeSky(catalogue, { seed })

mkdirSync(outDir, { recursive: true })
writeFileSync(outDir + "oikoumene-sky.json", JSON.stringify(sky) + "\n")
writeFileSync(outDir + "background-stars.bin", background)

const heightmap = readPNG(readFileSync(repoPath("docs/reference/oikoumene/assets/oikoumene-heightmap.png")))
writeFileSync(outDir + "heightmap-rg.png", writePNG(heightmapToRG(heightmap)))
copyFileSync(repoPath("docs/reference/oikoumene/assets/oikoumene-surface-colors.png"), outDir + "surface-colors.png")
copyFileSync(repoPath("priv/static/images/observatory/star-atlas.png"), outDir + "star-atlas.png")
bakeEclipseTable()

// The giant's cloud colour (supersampled, at twice the runtime size) and its lightning maps (stacked vertically).
const started = Date.now()
const clouds = bakeClouds()
writeFileSync(outDir + "giant-clouds.png", writePNG(clouds.color))
writeFileSync(outDir + "giant-lightning.png", writePNG(clouds.lightning))
console.log(`clouds ${clouds.color.width}x${clouds.color.height}, lightning ${clouds.lightning.width}x${clouds.lightning.height} (${((Date.now() - started) / 1000).toFixed(1)} s)`)

const byKind = {}
for (const star of sky.stars) byKind[star.kind] = (byKind[star.kind] ?? 0) + 1
console.log(`seed ${seed}`)
console.log("stars by kind:", JSON.stringify(byKind))
console.log(`background records: ${sky.background.count} (${background.length} bytes)`)
console.log("scattered figures (name, centre pole distance deg):")
for (const figure of sky.constellations.filter(c => !c.tetrad)) {
  console.log(`  ${figure.id} ${figure.name}: ${(poleDistance(figure.centre) * 180 / Math.PI).toFixed(3)}`)
}
