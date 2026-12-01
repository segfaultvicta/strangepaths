// Oikoumene background worker. Runs the slow pure builds (per-site surface vistas, the treeline mask) off the main
// thread. No DOM access. (The giant's cloud map is baked offline now: scripts/lib/clouds-bake.mjs.)
import { buildSurfaceVista } from "./sim/terrain.js"
import { eclipseEvents, locationFor } from "./sim/core.js"
import { buildTreeline } from "./sim/treeline.js"
import { createVistaCache } from "./vista-cache.js"
import { cityFloorTexture } from "./sim/city.js"

let maps = null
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

self.onmessage = ({ data }) => {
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
    // Synydron's city floor texture (sim/city.js; a second or so to bake, so off the main thread).
    const texture = cityFloorTexture()
    self.postMessage({ type: "cityFloor", texture }, [texture.data.buffer])
  } else if (data.type === "events") {
    // Observer location is sent as numbers because functions cannot cross postMessage.
    const where = locationFor(data.lat, data.lon, data.height)
    self.postMessage({ type: "events", site: data.site, year: data.year, events: eclipseEvents(data.year, where) })
  }
}
