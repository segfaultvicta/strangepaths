import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { readPNG } from "../../scripts/lib/png.mjs"
import { sha } from "../../scripts/lib/city-bake.mjs"
import { assembleCityTextures, cityFloorTexture, cityGnosisTexture, gnosisNetwork } from "../../js/oikoumene/sim/city.js"

const dir = new URL("../../../priv/static/images/oikoumene/", import.meta.url)
const meta = JSON.parse(readFileSync(new URL("city-textures.json", dir), "utf8"))
// As the browser decodes an opaque PNG: RGBA, alpha 255.
const rgba = name => {
  const png = readPNG(readFileSync(new URL(name, dir)))
  assert.equal(png.channels, 3, `${name} is opaque RGB`)
  const out = new Uint8Array(png.width * png.height * 4)
  for (let k = 0; k < png.width * png.height; k++) { out.set(png.data.subarray(k * 3, k * 3 + 3), k * 4); out[k * 4 + 3] = 255 }
  return out
}

test("the baked city textures, assembled as the page does, are byte-identical to freshly generated ones (else re-run the bake: npm run bake:oikoumene --prefix assets -- --only city)", () => {
  const { texture, gnosis } = assembleCityTextures({
    floor: rgba("city-floor.png"), masks: rgba("city-gnosis-masks.png"),
    canals: rgba("city-gnosis-canals.png"), silver: rgba("city-gnosis-silver.png"),
  }, meta)
  const floor = cityFloorTexture(), fresh = cityGnosisTexture()
  assert.equal(sha(texture.data), sha(floor.data), "floor")
  assert.equal(sha(gnosis.masks), sha(fresh.masks), "masks")
  assert.equal(sha(gnosis.distance), sha(fresh.distance), "distances")
  assert.deepEqual([gnosis.scale, gnosis.maxCost, gnosis.silverScale], [fresh.scale, fresh.maxCost, fresh.silverScale])
  assert.equal(meta.maxCost, gnosisNetwork().maxCost)
})
