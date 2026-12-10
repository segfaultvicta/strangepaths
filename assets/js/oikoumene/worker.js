// Oikoumene background worker. Runs the slow pure builds (per-site surface vistas, the treeline mask) off the main
// thread. No DOM access. (The giant's cloud map is baked offline now: scripts/lib/clouds-bake.mjs.)
import { buildSurfaceVista } from "./sim/terrain.js"
import { eclipseEvents, locationFor } from "./sim/core.js"
import { buildTreeline } from "./sim/treeline.js"
import { createVistaCache } from "./vista-cache.js"
import { cityFloorTexture, cityGnosisTexture, assembleCityTextures } from "./sim/city.js"
import { traceStrand, filigreeNight } from "./sim/filigree.js"

let maps = null

// An opaque PNG's pixels (RGBA, decoded byte-exact: no colour conversion, and no alpha to premultiply).
async function pngPixels(url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url}: ${response.status}`)
  const bitmap = await createImageBitmap(await response.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" })
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
  const context = canvas.getContext("2d", { willReadFrequently: true })
  context.drawImage(bitmap, 0, 0)
  const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height)
  bitmap.close()
  return data
}
// Synydron's city textures from the offline bake (scripts/lib/city-bake.mjs), or null if they can't be had.
async function bakedCity(baked) {
  if (!baked || typeof OffscreenCanvas === "undefined") return null
  try {
    const [meta, floor, masks, canals, silver] = await Promise.all([
      fetch(baked.meta).then(r => { if (!r.ok) throw new Error(`${baked.meta}: ${r.status}`); return r.json() }),
      pngPixels(baked.floor), pngPixels(baked.masks), pngPixels(baked.canals), pngPixels(baked.silver),
    ])
    return assembleCityTextures({ floor, masks, canals, silver }, meta)
  } catch (error) {
    console.error(error)
    return null
  }
}
let filigreeNightCache = null
const waiting = []
// The vista cache lives here, in the worker (2026-11-30): on the main thread its lookups queued behind the shader
// compile, which froze that thread for seconds, so the vista request reached the worker only after it. Here the cache
// is checked, and a vista built, while the main thread compiles.
const vistaCache = createVistaCache({ workerUrl: self.location?.href ?? "" })

const post = (key, vista, source) => self.postMessage({ type: "vista", key, vista, source },
  [vista.depths.buffer, vista.colors.buffer, vista.normals.buffer, vista.material.buffer])

const buildVista = key => {
  const vista = buildSurfaceVista(key, maps)
  // The cache keeps the original (its write waits on opening the database, so it must not be transferred away); the
  // main thread gets a copy. Transferring the original first left the write nothing to clone (DataCloneError), so
  // nothing was ever cached.
  const copy = { ...vista, depths: vista.depths.slice(), colors: vista.colors.slice(), normals: vista.normals.slice(), material: vista.material.slice() }
  vistaCache.put(key, vista)
  post(key, copy, "worker")
}

const requestVista = async key => {
  const cached = await vistaCache.get(key)
  if (cached) return post(key, cached, "browser cache")
  if (maps) buildVista(key)
  else waiting.push(key)
}

self.onmessage = async ({ data }) => {
  if (data.type === "maps") {
    maps = { width: data.width, height: data.height, elevation: data.elevation, colors: data.colors }
    while (waiting.length) buildVista(waiting.shift())
  } else if (data.type === "vista") {
    requestVista(data.key)
  } else if (data.type === "treeline") {
    // The Telesterion treeline's silhouette mask (about 0.4 s to rasterise, so off the main thread).
    const mask = buildTreeline()
    self.postMessage({ type: "treeline", mask }, [mask.data.buffer])
  } else if (data.type === "cityFloor") {
    // Synydron's city floor texture and its gnosis network (sim/city.js): from the offline bake if it loads (a
    // download), else built here (about 7 s: the floor first, so it shows without the network meanwhile).
    const city = await bakedCity(data.baked)
    const texture = city ? city.texture : cityFloorTexture()
    self.postMessage({ type: "cityFloor", texture, source: city ? "baked" : "built" }, [texture.data.buffer])
    const gnosis = city ? city.gnosis : cityGnosisTexture()
    self.postMessage({ type: "cityGnosis", gnosis }, [gnosis.masks.buffer, gnosis.distance.buffer])
  } else if (data.type === "filigree") {
    // A strand of Synydron's bloom filigree (sim/filigree.js), for gl/filigree.js. Tonight's choices are kept.
    if (!filigreeNightCache || filigreeNightCache.seed !== data.seed) filigreeNightCache = filigreeNight(data.seed)
    const { points, end, travel } = traceStrand(filigreeNightCache, { crown: data.crown, pulse: data.pulse, index: data.index, summonAt: data.summonAt ?? Infinity, speed: data.speed })
    self.postMessage({ type: "filigree", id: data.id, points, end, travel }, [points.buffer])
  } else if (data.type === "events") {
    // Observer location is sent as numbers because functions cannot cross postMessage.
    const where = locationFor(data.lat, data.lon, data.height)
    self.postMessage({ type: "events", site: data.site, year: data.year, events: eclipseEvents(data.year, where) })
  }
}
