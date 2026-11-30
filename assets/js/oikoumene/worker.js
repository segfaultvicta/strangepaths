// Oikoumene background worker. Runs the slow pure builds (giant cloud map and
// per-site surface vistas) off the main thread. No DOM access.
import { buildCloudMap } from "./sim/weather.js"
import { buildSurfaceVista } from "./sim/terrain.js"
import { eclipseEvents, locationFor } from "./sim/core.js"
import { buildTreeline } from "./sim/treeline.js"

let maps = null
const waiting = []

const sendVista = key => {
  const vista = buildSurfaceVista(key, maps)
  self.postMessage({ type: "vista", key, vista },
    [vista.depths.buffer, vista.colors.buffer, vista.normals.buffer, vista.material.buffer])
}

self.onmessage = ({ data }) => {
  if (data.type === "maps") {
    maps = { width: data.width, height: data.height, elevation: data.elevation, colors: data.colors }
    const cloud = buildCloudMap()
    self.postMessage({ type: "cloud", cloud }, [cloud.color.buffer, ...cloud.lightningMaps.map(m => m.buffer)])
    while (waiting.length) sendVista(waiting.shift())
  } else if (data.type === "vista") {
    if (maps) sendVista(data.key)
    else waiting.push(data.key)
  } else if (data.type === "treeline") {
    // The Telesterion treeline's silhouette mask (about 0.4 s to rasterise, so off the main thread).
    const mask = buildTreeline()
    self.postMessage({ type: "treeline", mask }, [mask.data.buffer])
  } else if (data.type === "events") {
    // Observer location is sent as numbers because functions cannot cross postMessage.
    const where = locationFor(data.lat, data.lon, data.height)
    self.postMessage({ type: "events", site: data.site, year: data.year, events: eclipseEvents(data.year, where) })
  }
}
