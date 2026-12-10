// Surface camera for the oikoumene sky view: a pinhole look direction (bearing, altitude) and
// a vertical field of view, all in radians. Pure helpers are exported so the logic can be
// tested without a DOM; attach() only needs an object with addEventListener/removeEventListener,
// setPointerCapture and clientHeight.
//
// Constants and the critically damped pan spring come from assets/js/observatory.js
// (lines 13–22, 264–275, 309–317). Drag and key handling follow render-map.md §10.
import { tau, rad, clamp, wrap } from "./sim/maths.js"
import { sites } from "./sim/sites.js"

// Wheel zoom: degrees of FoV per wheel pixel, and the zoom easing time constant (ms).
export const ZOOM_PER_PIXEL = 0.02
export const ZOOM_TAU_MS = 220
// Panning weight: smoothing time (ms) of the critically damped pan spring. 0 is rigid.
export const PAN_WEIGHT_MS = 300

export const FOV_MIN = 20 * rad
// 78° vertical is about 131° across on a 16:9 screen through the Panini projection (gl/projection.js); wider than that
// the view starts to wrap round behind the observer (user decision, 2026-11-29).
export const FOV_MAX = 78 * rad
export const ALTITUDE_LIMIT = 89.9 * rad

const KEY_PAN_STEP = 8 * rad
const KEY_FOV_STEP = 3 * rad
const WHEEL_LIMIT = 150
const ZOOM_SNAP = 0.01 * rad
const SETTLE_POSITION = 1e-4
const SETTLE_VELOCITY = 1e-6

export const clampFov = fov => clamp(fov, FOV_MIN, FOV_MAX)
export const clampAltitude = altitude => clamp(altitude, -ALTITUDE_LIMIT, ALTITUDE_LIMIT)
export const wrapBearing = bearing => wrap(bearing, tau)

// Shifts a goal bearing by a multiple of tau so that it lies within pi of the state, i.e. the
// spring takes the short way round.
export function nearestBearing(goal, state) {
  return goal + tau * Math.round((state - goal) / tau)
}

// One step of the critically damped spring (Game Programming Gems 4 "SmoothDamp" approximation).
// dt in ms. Returns the new position and velocity; there is no momentum once the goal is reached.
export function springStep(position, velocity, goal, dt) {
  if (PAN_WEIGHT_MS <= 0) return { position: goal, velocity: 0 }
  const omega = 2 / PAN_WEIGHT_MS, x = omega * dt
  const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x)
  const change = position - goal, temp = (velocity + omega * change) * dt
  return {
    position: goal + (change + temp) * decay,
    velocity: (velocity - omega * temp) * decay,
  }
}

// Exponential approach of the FoV towards its goal (dt in ms), snapping within 0.01°.
export function easeZoom(fov, goal, dt) {
  const next = fov + (goal - fov) * (1 - Math.exp(-dt / ZOOM_TAU_MS))
  return Math.abs(goal - next) < ZOOM_SNAP ? goal : next
}

// Wheel delta in pixels: deltaMode 1 is lines, 2 is pages (the viewport height). Clamped.
export function wheelPixels({ deltaY, deltaMode }, viewportHeight) {
  const dy = deltaY * (deltaMode === 1 ? 33 : deltaMode === 2 ? viewportHeight : 1)
  return clamp(dy, -WHEEL_LIMIT, WHEEL_LIMIT)
}

// Pinch: the FoV scales inversely with the finger distance.
export const pinchFov = (startFov, startDistance, distance) =>
  clampFov(startFov * startDistance / distance)

// Site defaults in radians, from the site table (handoff lines 497–498).
// Default views that depart from the handoff's site table (which the reference fixture checks, so it stays as it was).
// The Alsos looks west, straight at Drakon rising over the forest (2026-11-30; the handoff faced 72°).
// Every site that can see the giant faces it by default (user, 2026-11-30). Its centre, measured from each site
// (it barely moves): Synydron 300° nearly overhead (80° up), Telesterion 181° at the horizon, Alsos 265° 15° down,
// Theoria 253° 34° down (only its top shows over the dipped horizon). Teratourgeion can't see it (66° down).
const VIEW_OVERRIDES = {
  near: { azimuth: 300, elevation: 55 },
  pole: { azimuth: 181, elevation: 11 },
  alsos: { azimuth: 265, elevation: 4 },
  rim: { azimuth: 253, elevation: -3 },
  // Teratourgeion can't see it, so it faces its mountain (303°).
  far: { azimuth: 303, elevation: 14 },
}

// A site's default view in degrees ({ azimuth, elevation }): the user's override, else the handoff's table.
export function siteViewDegrees(siteKey) {
  const site = sites[siteKey]
  if (!site) throw new Error(`Unknown observation site: ${siteKey}`)
  const view = VIEW_OVERRIDES[siteKey] ?? site
  return { azimuth: view.azimuth, elevation: view.elevation }
}

export function siteDefaults(siteKey) {
  const view = siteViewDegrees(siteKey)
  return { bearing: view.azimuth * rad, altitude: view.elevation * rad }
}

const settled = (position, velocity, goal) =>
  Math.abs(goal - position) < SETTLE_POSITION && Math.abs(velocity) < SETTLE_VELOCITY

export function createSurfaceCamera({ bearing, altitude, fieldOfView }) {
  const state = {
    bearing: wrapBearing(bearing),
    altitude: clampAltitude(altitude),
    fieldOfView: clampFov(fieldOfView),
  }
  const goal = { bearing: state.bearing, altitude: state.altitude }
  const velocity = { bearing: 0, altitude: 0 }
  let fovGoal = state.fieldOfView
  const pointers = new Map()  // pointerId -> { x, y } in client pixels
  let drag = null             // { id, x, y } while one primary pointer drags the sky
  let pinch = null            // { startDistance, startFov } while two pointers are down

  function setGoalAndState(view) {
    state.bearing = goal.bearing = wrapBearing(view.bearing)
    state.altitude = goal.altitude = clampAltitude(view.altitude)
    velocity.bearing = velocity.altitude = 0
  }

  // Advances the pan spring and the zoom ease by dt milliseconds.
  function step(dt) {
    goal.bearing = nearestBearing(goal.bearing, state.bearing)
    const bearing = springStep(state.bearing, velocity.bearing, goal.bearing, dt)
    const altitude = springStep(state.altitude, velocity.altitude, goal.altitude, dt)
    const snapBearing = settled(bearing.position, bearing.velocity, goal.bearing)
    const snapAltitude = settled(altitude.position, altitude.velocity, goal.altitude)
    state.bearing = wrapBearing(snapBearing ? goal.bearing : bearing.position)
    state.altitude = clampAltitude(snapAltitude ? goal.altitude : altitude.position)
    velocity.bearing = snapBearing ? 0 : bearing.velocity
    velocity.altitude = snapAltitude ? 0 : altitude.velocity
    state.fieldOfView = easeZoom(state.fieldOfView, fovGoal, dt)
  }

  function reset(siteKey) {
    const defaults = siteDefaults(siteKey)
    setGoalAndState(defaults)
  }

  function setView(view) {
    setGoalAndState(view)
    state.fieldOfView = fovGoal = clampFov(view.fieldOfView)
  }

  function pinchGeometry() {
    const [a, b] = [...pointers.values()]
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))
  }

  function onPointerDown(e) {
    if (e.button !== 0 || pointers.size >= 2) return
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    attachedCanvas.setPointerCapture(e.pointerId)
    if (pointers.size === 1) {
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
    } else {
      drag = null
      pinch = { startDistance: pinchGeometry(), startFov: state.fieldOfView }
    }
  }

  function onPointerMove(e) {
    const p = pointers.get(e.pointerId)
    if (!p) return
    p.x = e.clientX
    p.y = e.clientY
    if (pinch && pointers.size === 2) {
      fovGoal = pinchFov(pinch.startFov, pinch.startDistance, pinchGeometry())
      return
    }
    if (drag && drag.id === e.pointerId) {
      // "Grab the sky": dragging right turns the bearing down, dragging down raises the altitude.
      const sensitivity = state.fieldOfView / Math.max(attachedCanvas.clientHeight, 1)
      goal.bearing += (drag.x - e.clientX) * sensitivity
      goal.altitude = clampAltitude(goal.altitude + (e.clientY - drag.y) * sensitivity)
      drag.x = e.clientX
      drag.y = e.clientY
    }
  }

  function release(e) {
    if (!pointers.has(e.pointerId)) return
    pointers.delete(e.pointerId)
    if (drag && drag.id === e.pointerId) drag = null
    if (pinch && pointers.size < 2) pinch = null
  }

  function onKeyDown(e) {
    switch (e.key) {
      case "ArrowLeft": goal.bearing -= KEY_PAN_STEP; break
      case "ArrowRight": goal.bearing += KEY_PAN_STEP; break
      case "ArrowUp": goal.altitude = clampAltitude(goal.altitude + KEY_PAN_STEP); break
      case "ArrowDown": goal.altitude = clampAltitude(goal.altitude - KEY_PAN_STEP); break
      case "+": case "=": fovGoal = clampFov(fovGoal - KEY_FOV_STEP); break
      case "-": fovGoal = clampFov(fovGoal + KEY_FOV_STEP); break
      default: return
    }
    e.preventDefault()
  }

  function onWheel(e) {
    e.preventDefault()
    const dy = wheelPixels(e, attachedCanvas.clientHeight)
    if (!dy) return
    fovGoal = clampFov(fovGoal + dy * ZOOM_PER_PIXEL * rad)
  }

  let attachedCanvas = null
  // Returns a detach function that removes every listener and forgets any gesture in progress.
  function attach(canvas) {
    attachedCanvas = canvas
    const listeners = [
      ["pointerdown", onPointerDown],
      ["pointermove", onPointerMove],
      ["pointerup", release],
      ["pointercancel", release],
      ["lostpointercapture", release],
      ["keydown", onKeyDown],
      ["wheel", onWheel, { passive: false }],
    ]
    for (const [type, fn, options] of listeners) canvas.addEventListener(type, fn, options)
    return function detach() {
      for (const [type, fn, options] of listeners) canvas.removeEventListener(type, fn, options)
      pointers.clear()
      drag = null
      pinch = null
      attachedCanvas = null
    }
  }

  return { state, step, reset, attach, setView }
}
