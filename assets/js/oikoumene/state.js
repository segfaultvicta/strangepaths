import { newYearTotality } from "./sim/core.js";
import { siteOrder, defaultSite } from "./sim/sites.js";
import { wrap } from "./sim/maths.js";
import { DEFAULT_NOTCH, NOTCH_MAX, wrapCivil } from "./astrolabe-model.js";
import { siteViewDegrees } from "./camera.js";

// A site's default view in degrees (camera.js: the handoff's table with the user's overrides, e.g. Synydron facing
// Drakon), for a first visit and for any saved value that is invalid.
const defaultView = key => { const { azimuth, elevation } = siteViewDegrees(key); return { bearing: azimuth, altitude: elevation } }

export const STORAGE_KEY = "oikoumene-observatory"
// The surface view's field of view in degrees: the default, and the widest allowed (camera.js FOV_MAX).
export const DEFAULT_FOV = 62
export const MAX_FOV = 78

const isFiniteNumber = value => typeof value === "number" && Number.isFinite(value)
const isNotch = value => Number.isInteger(value) && Math.abs(value) <= NOTCH_MAX
const isPlainObject = value => value !== null && typeof value === "object" && !Array.isArray(value)

// The globe's camera in degrees (the handoff's viewDefaults, line 1421). The orbit panels' cameras and followMoon
// went with the panels (the orrery replaced them, 2026-12-11); old saves that carry them are read without them.
const defaultCameras = () => ({
  moonGlobe: { yaw: 0, pitch: 14 },
})

// Each camera is validated on its own: a bad one falls back, its siblings are kept.
const restoreCamera = (value, fallback) => {
  if (!isPlainObject(value) || !isFiniteNumber(value.yaw) || !isFiniteNumber(value.pitch)
    || value.pitch < -90 || value.pitch > 90) return { ...fallback }
  const yaw = value.yaw >= 0 && value.yaw < 360 ? value.yaw : wrap(value.yaw, 360)
  return { yaw, pitch: value.pitch }
}

export function defaultState({ narrow = false } = {}) {
  const site = defaultView(defaultSite)
  return {
    panels: { orrery: !narrow, oikoumene: !narrow },
    site: defaultSite,
    simDay: newYearTotality,                       // simulation time in days (handoff `elapsed`)
    notch: DEFAULT_NOTCH,                          // the astrolabe's lever, -9..9 (0 paused); first visit 1 s/s
    view: { bearing: site.bearing, altitude: site.altitude, fieldOfView: DEFAULT_FOV },  // degrees
    cameras: defaultCameras(),
  }
}

// raw is the string read from localStorage (or null/undefined). Never throws.
export function restoreState(raw, { narrow = false } = {}) {
  const fallback = defaultState({ narrow })
  if (typeof raw !== "string") return fallback
  let saved
  try {
    saved = JSON.parse(raw)
  } catch {
    return fallback
  }
  if (!isPlainObject(saved)) return fallback

  const site = siteOrder.includes(saved.site) ? saved.site : defaultSite
  const fallbackView = defaultView(site)
  const view = isPlainObject(saved.view) ? saved.view : {}
  const panels = isPlainObject(saved.panels) ? saved.panels : {}
  const panelState = key => (typeof panels[key] === "boolean" ? panels[key] : !narrow)
  const cameras = isPlainObject(saved.cameras) ? saved.cameras : {}
  const defaultCams = defaultCameras()

  return {
    panels: {
      orrery: panelState("orrery"),
      oikoumene: panelState("oikoumene"),
    },
    site,
    // The Round repeats every 52 years, so a time outside it is wrapped in, not clamped.
    simDay: isFiniteNumber(saved.simDay) ? newYearTotality + wrapCivil(saved.simDay - newYearTotality) : fallback.simDay,
    notch: isNotch(saved.notch) ? saved.notch : fallback.notch,
    view: {
      bearing: isFiniteNumber(view.bearing) ? wrap(view.bearing, 360) : fallbackView.bearing,
      altitude: isFiniteNumber(view.altitude) && view.altitude >= -89.9 && view.altitude <= 89.9
        ? view.altitude : fallbackView.altitude,
      // A saved view wider than the current maximum (it was 120°) is brought in to the maximum, not discarded.
      fieldOfView: isFiniteNumber(view.fieldOfView) && view.fieldOfView >= 20
        ? Math.min(view.fieldOfView, MAX_FOV) : DEFAULT_FOV,
    },
    cameras: {
      moonGlobe: restoreCamera(cameras.moonGlobe, defaultCams.moonGlobe),
    },
  }
}

export const serializeState = state => JSON.stringify(state)

// ---- A link to a moment: ?at=<civil days>&site=<key>&view=<bearing>,<altitude>,<field of view> (degrees). ----
// The query for a snapshot (its simDay in sim days, as saved).
export function momentQuery({ simDay, site, view }) {
  const params = new URLSearchParams()
  params.set("at", wrapCivil(simDay - newYearTotality).toFixed(5))
  params.set("site", site)
  if (view) params.set("view", [view.bearing, view.altitude, view.fieldOfView].map(v => Math.round(v * 10) / 10).join(","))
  return params.toString()
}
// A saved state (the raw string restoreState reads) with a link's moment laid over it, paused there; the saved
// string unchanged when the address holds no moment. restoreState still validates every field.
export function withMoment(raw, search) {
  const params = new URLSearchParams(search ?? "")
  const at = Number(params.get("at"))
  if (!params.has("at") || !Number.isFinite(at)) return raw
  let saved = {}
  try { const parsed = JSON.parse(raw); if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) saved = parsed } catch {}
  const moment = { ...saved, simDay: newYearTotality + at, notch: 0 }
  if (siteOrder.includes(params.get("site"))) moment.site = params.get("site")
  const view = (params.get("view") ?? "").split(",").map(Number)
  if (view.length === 3 && view.every(Number.isFinite)) moment.view = { bearing: view[0], altitude: view[1], fieldOfView: view[2] }
  else if (moment.site !== saved.site) delete moment.view
  return JSON.stringify(moment)
}
