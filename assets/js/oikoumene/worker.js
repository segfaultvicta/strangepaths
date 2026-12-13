// Oikoumene background worker. Runs the slow pure builds (per-site surface vistas, the treeline mask) off the main
// thread. No DOM access. (The giant's cloud map is baked offline now: scripts/lib/clouds-bake.mjs.)
import { buildSurfaceVista } from "./sim/terrain.js"
import { buildTreeline } from "./sim/treeline.js"
import { createVistaCache } from "./vista-cache.js"
import { cityFloorTexture, cityGnosisTexture, assembleCityTextures } from "./sim/city.js"
import { traceStrand, filigreeNight } from "./sim/filigree.js"
import { packVista } from "./gl/vista-pack.js"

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

// A vista goes to the page packed for the GPU (gl/vista-pack.js), so the page doesn't spend a long moment repacking it;
// only its measurements travel with it.
// timings (ms, for the page's load trace, perf.js): how long the cache read or the build took, and the packing.
const post = (key, vista, source, timings = {}) => {
  const packing = performance.now()
  const packed = packVista(vista)
  timings = { ...timings, pack: performance.now() - packing }
  const { columns, rows, rowScale, highest, bottom, eye } = vista
  self.postMessage({ type: "vista", key, vista: { columns, rows, rowScale, highest, bottom, eye, packed }, source, timings },
    [packed.depth.buffer, packed.color.buffer, packed.normal.buffer])
}

// Synydron's vista also depends on the baked land (maps.land), which the cache's stamp doesn't cover: a vista built from
// it carries a checksum, and one that doesn't match is not used.
// (Theoria's likewise depends on its baked massif, maps.massif.)
const checksum = values => values.reduce((sum, h, i) => (i % 7 ? sum : (sum * 31 + Math.round(h * 8192)) | 0), 7)
const landStamp = key => {
  if (key === "rim" && maps?.massif) return maps.massif.stamp ??= checksum(maps.massif.near.height) ^ checksum(maps.massif.far.height)
  if (key === "far" && maps?.wadi) return maps.wadi.stamp ??= checksum(maps.wadi.relief)
  if (key !== "near" || !maps?.land) return undefined
  return maps.land.stamp ??= checksum(maps.land.height)
}
const cachedVista = async key => {
  const vista = await vistaCache.get(key)
  return vista && vista.land === landStamp(key) ? vista : null
}

const buildVista = (key, timings = {}) => {
  const building = performance.now()
  const vista = { ...buildSurfaceVista(key, maps), land: landStamp(key) }
  timings = { ...timings, build: performance.now() - building }
  // The cache keeps the original; the page gets a packed copy (packing makes new arrays, so nothing the cache's write
  // still needs is transferred away).
  vistaCache.put(key, vista)
  post(key, vista, "worker", timings)
}
// Building the other sites' vistas ahead of time, into the cache only (a separate worker instance does this, so the
// vistas worker is never held up): a later first visit to them reads back from the cache.
async function prefetch(keys) {
  for (const key of keys) {
    if (await cachedVista(key)) continue
    vistaCache.put(key, { ...buildSurfaceVista(key, maps), land: landStamp(key) })
    self.postMessage({ type: "prefetched", key })
  }
}

const requestVista = async key => {
  if (key === "near" && !maps) { waiting.push(key); return }   // (which land it needs isn't known yet)
  const reading = performance.now()
  const cached = await cachedVista(key)
  const timings = { cacheRead: performance.now() - reading }
  if (cached) return post(key, cached, "browser cache", timings)
  if (maps) buildVista(key, timings)
  else waiting.push(key)
}

// Errors from asynchronous work, re-thrown outside the promise so they reach the page's worker.onerror as a synchronous
// throw does (an unhandled rejection never fires it, and the page would wait for a reply that never comes).
const reportFailures = promise => promise.catch(error => setTimeout(() => { throw error }))

// Synydron's city textures (sim/city.js) from the offline bake; if the bake can't be had, the page is told, and asks the
// other (events) worker to build them, so this one's vistas aren't held up behind the build (about 7 s).
async function loadCity(baked) {
  const city = await bakedCity(baked)
  if (!city) { self.postMessage({ type: "cityUnbaked" }); return }
  self.postMessage({ type: "cityFloor", texture: city.texture, source: "baked" }, [city.texture.data.buffer])
  self.postMessage({ type: "cityGnosis", gnosis: city.gnosis }, [city.gnosis.masks.buffer, city.gnosis.distance.buffer])
}
// The same textures built here (the floor first, so it shows without the network meanwhile).
function buildCity() {
  const texture = cityFloorTexture()
  self.postMessage({ type: "cityFloor", texture, source: "built" }, [texture.data.buffer])
  const gnosis = cityGnosisTexture()
  self.postMessage({ type: "cityGnosis", gnosis }, [gnosis.masks.buffer, gnosis.distance.buffer])
}

self.onmessage = ({ data }) => {
  // (The page's retry after this worker's predecessor died: index.js startWorker.)
  if (data.type === "noCache") vistaCache.disable()
  else if (data.type === "maps") {
    maps = { width: data.width, height: data.height, elevation: data.elevation, colors: data.colors, land: data.land ?? null, massif: data.massif ?? null, wadi: data.wadi ?? null }
    while (waiting.length) {
      const key = waiting.shift()
      if (key === "near" && maps.land) reportFailures(requestVista(key))
      else buildVista(key)
    }
  } else if (data.type === "prefetch") {
    reportFailures(prefetch(data.keys))
  } else if (data.type === "vista") {
    reportFailures(requestVista(data.key))
  } else if (data.type === "treeline") {
    // The Telesterion treeline's silhouette mask (about 0.4 s to rasterise, so off the main thread).
    const mask = buildTreeline()
    self.postMessage({ type: "treeline", mask }, [mask.data.buffer])
  } else if (data.type === "cityFloor") {
    reportFailures(loadCity(data.baked))
  } else if (data.type === "cityBuild") {
    buildCity()
  } else if (data.type === "filigree") {
    // A strand of Synydron's bloom filigree (sim/filigree.js), for gl/filigree.js. Tonight's choices are kept.
    if (!filigreeNightCache || filigreeNightCache.seed !== data.seed) filigreeNightCache = filigreeNight(data.seed)
    const { points, end, travel } = traceStrand(filigreeNightCache, { crown: data.crown, pulse: data.pulse, index: data.index, summonAt: data.summonAt ?? Infinity, speed: data.speed })
    self.postMessage({ type: "filigree", id: data.id, points, end, travel }, [points.buffer])
  }
}
