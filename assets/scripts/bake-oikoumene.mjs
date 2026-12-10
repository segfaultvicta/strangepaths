// Offline bake for the Oikoumene observatory. Usage: npm run bake:oikoumene --prefix assets -- --seed N
// Synydron's city textures alone (a few seconds): npm run bake:oikoumene --prefix assets -- --only city
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { bakeCity } from "./lib/city-bake.mjs"
import { readPNG, writePNG } from "./lib/png.mjs"
import { heightmapToRG } from "./lib/maps-bake.mjs"
import { bakeSky, poleDistance } from "./lib/sky-bake.mjs"
import { bakeClouds } from "./lib/clouds-bake.mjs"

const usage = "usage: npm run bake:oikoumene --prefix assets -- --seed <integer>   (or -- --only city)"
const repo = new URL("../../", import.meta.url)
const repoPath = p => fileURLToPath(new URL(p, repo))
const outDir = repoPath("priv/static/images/oikoumene/")

// The arguments are checked before anything is written, so a mistyped command can't overwrite the committed bake.
const onlyIndex = process.argv.indexOf("--only")
const only = onlyIndex === -1 ? undefined : process.argv[onlyIndex + 1]
const cityOnly = only === "city"
const seedIndex = process.argv.indexOf("--seed")
const seedText = seedIndex === -1 ? undefined : process.argv[seedIndex + 1]
if ((only !== undefined && !cityOnly) || (!cityOnly && (seedText === undefined || !/^-?\d+$/.test(seedText)))) {
  console.error(usage)
  process.exit(1)
}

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
