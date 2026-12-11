import { newYearTotality, epochLongitude } from "./sim/core.js";
import { siteOrder, defaultSite } from "./sim/sites.js";
import { wrap, rad } from "./sim/maths.js";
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

// Panel cameras in degrees. The defaults are the handoff's viewDefaults (lines 1417–1421).
const defaultCameras = () => ({
  systemOrbit: { yaw: -90, pitch: 90 },
  moonOrbit: { yaw: epochLongitude / rad + 56, pitch: 32 },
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
    panels: { eschara: !narrow, drakon: !narrow, oikoumene: !narrow },
    site: defaultSite,
    simDay: newYearTotality,                       // simulation time in days (handoff `elapsed`)
    notch: DEFAULT_NOTCH,                          // the astrolabe's lever, -9..9 (0 paused); first visit 1 s/s
    view: { bearing: site.bearing, altitude: site.altitude, fieldOfView: DEFAULT_FOV },  // degrees
    cameras: defaultCameras(),
    followMoon: false,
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
      eschara: panelState("eschara"),
      drakon: panelState("drakon"),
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
      systemOrbit: restoreCamera(cameras.systemOrbit, defaultCams.systemOrbit),
      moonOrbit: restoreCamera(cameras.moonOrbit, defaultCams.moonOrbit),
      moonGlobe: restoreCamera(cameras.moonGlobe, defaultCams.moonGlobe),
    },
    followMoon: typeof saved.followMoon === "boolean" ? saved.followMoon : fallback.followMoon,
  }
}

export const serializeState = state => JSON.stringify(state)
