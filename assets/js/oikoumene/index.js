// Oikoumene observatory hook. mounted() builds the sky view, destroyed() tears it down.
//
// createOikoumene wires the sky canvas, the time bar, the saved state, the assets, the two background
// workers and the rAF loop. Every resource is pushed onto `cleanups` at the moment it is created, so
// destroy() works at any point: without WebGL, after a failed load, or while assets are still arriving.
import { loadSky, celestialToOrbit } from "./sky.js"
import { imagePixels } from "./gl/context.js"
import { createStars, starMatrix } from "./gl/stars.js"
import { createSurface } from "./gl/surface.js"
import { createAurora, auroraState } from "./gl/aurora.js"
import { createFlowers } from "./gl/flowers.js"
import { buildMeadow } from "./sim/flowers.js"
import { fluxTube, auroraIntensity } from "./sim/aurora.js"
import { createSurfaceCamera, siteDefaults } from "./camera.js"
import { createDiagrams } from "./diagrams.js"
import { createGlobe } from "./gl/globe.js"
import { createTimeBar, createPersistence, createPanelToggles } from "./ui.js"
import { restoreState, serializeState } from "./state.js"
import { rateFromSlider } from "./timeline.js"
import { rad, clamp } from "./sim/maths.js"
import { newYearTotality, cycle, locationFor, moonFrame, skyAt } from "./sim/core.js"
import { orbitGeometry } from "./sim/orbit-geometry.js"
import { sites } from "./sim/sites.js"
import { decodeHeightmapRG, siteLocation, observerHeightKm, mapWidth, mapHeight } from "./sim/terrain.js"
import { createWeather } from "./sim/weather.js"
import { surfaceFrame } from "./sim/surface-frame.js"
import { createOverlay } from "./overlay.js"

const CONTEXT_OPTIONS = { alpha: false, antialias: false, premultipliedAlpha: false }
const MAX_STEP_MS = 120
const INITIAL_FIELD_OF_VIEW = 90 * rad
const NARROW_QUERY = "(max-width: 640px)"
// The diagrams redraw at most this often while nothing else changes: Drakon's weather is wall-clock.
const DIAGRAM_INTERVAL_MS = 65

const dpr = () => Math.min(globalThis.devicePixelRatio || 1, 2)
const toRadians = view => ({
  bearing: view.bearing * rad,
  altitude: view.altitude * rad,
  fieldOfView: view.fieldOfView * rad,
})
// Degrees to one decimal place: the precision the saved view is compared and stored at.
const degrees = radians => Math.round(radians / rad * 10) / 10

async function fetchPixels(url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Failed to load ${url}`)
  return imagePixels(await response.blob())
}

export function createOikoumene(root) {
  const cleanups = []
  let destroyed = false
  const listen = (element, type, fn, options) => {
    element.addEventListener(type, fn, options)
    cleanups.push(() => element.removeEventListener(type, fn, options))
  }

  const surface = root.querySelector("[data-surface]")
  const overlay = root.querySelector("[data-overlay]")
  // The overlay is a 2D canvas, so it works without WebGL. A null context simply skips its drawing.
  const octx = overlay?.getContext?.("2d") ?? null
  const fallback = root.querySelector("[data-fallback]")
  const message = root.querySelector("[data-message]")

  const showMessage = key => {
    if (!message) return
    message.textContent = message.dataset[key] ?? ""
    message.hidden = false
  }
  const hideMessage = () => { if (message) message.hidden = true }
  const showFallback = () => { if (fallback) fallback.hidden = false }

  // ---- Sizing: canvases match the root at device resolution ----
  function resize() {
    const scale = dpr()
    const width = Math.round(root.clientWidth * scale)
    const height = Math.round(root.clientHeight * scale)
    for (const canvas of [surface, overlay]) {
      if (canvas && (canvas.width !== width || canvas.height !== height)) {
        canvas.width = width
        canvas.height = height
      }
    }
    octx?.clearRect(0, 0, overlay.width, overlay.height)
  }
  resize()
  const resizer = new ResizeObserver(resize)
  resizer.observe(root)
  cleanups.push(() => resizer.disconnect())

  // The site's music player is fixed to the bottom of the viewport; end the sky at its top edge.
  const player = root.ownerDocument?.getElementById("music-player")
  if (player) {
    const fitAbovePlayer = () => { root.style.bottom = `${player.offsetHeight}px` }
    const playerResizer = new ResizeObserver(fitAbovePlayer)
    playerResizer.observe(player)
    fitAbovePlayer()
    cleanups.push(() => playerResizer.disconnect())
  }

  // ---- GL context: without it the fallback shows and the rest still runs ----
  let gl = null
  try {
    gl = surface?.getContext("webgl2", CONTEXT_OPTIONS) ?? null
  } catch (error) {
    console.error(error)
    gl = null
  }
  let contextLost = false
  if (gl) {
    listen(surface, "webglcontextlost", event => {
      event.preventDefault()
      contextLost = true
      showFallback()
    })
    cleanups.push(() => gl.getExtension("WEBGL_lose_context")?.loseContext())
  } else {
    showFallback()
  }

  // ---- Saved state: read once at mount. A narrow screen starts with the panels closed. ----
  const narrow = Boolean(globalThis.matchMedia?.(NARROW_QUERY)?.matches)
  const persistence = createPersistence()
  cleanups.push(() => persistence.destroy())
  const state = restoreState(persistence.read(), { narrow })

  // ---- Simulation state. rateSlider and zoomSlider are the saved slider positions (0..1). ----
  let time = state.simDay
  let site = state.site
  let rateSlider = state.rate
  let zoomSlider = state.zoom
  const panels = state.panels
  const playbackRate = () => rateFromSlider(rateSlider)
  let location = locationFor(sites[site].lat, sites[site].lon, 0)
  const weather = createWeather()
  let epoch = null
  let last = null

  // ---- Camera: restored view applied as-is (no reset, so the saved view is not overwritten) ----
  const camera = createSurfaceCamera({ ...siteDefaults(site), fieldOfView: INITIAL_FIELD_OF_VIEW })
  camera.setView(toRadians(state.view))
  if (surface) cleanups.push(camera.attach(surface))

  // ---- Worker products: the cloud map arrives once, vistas are cached by site key ----
  let maps = null
  let cloud = null
  const vistas = new Map()
  const pendingVistas = new Set()   // site keys with a vista request in flight
  // The GPU holds at most one vista, and only the one for `vistaOnGPU`. It is re-derived from the
  // current `site` on every pass, so a vista for a previous site is cleared (uHasVista false) on a
  // site change and never drawn for the new one while its own vista is still in flight.
  let cloudApplied = false
  let vistaOnGPU = null
  let vistaWorker = null
  let stars = null
  let sceneGL = null
  let auroraGL = null
  let flowersGL = null
  // The meadow is built once from the maps, when the pole site is first shown, and stays on the GPU after.
  let meadow = null
  let meadowOnGPU = false
  // Built once the sky has loaded. It is pure CPU, so it runs with or without GL.
  let overlayRenderer = null

  // Events come from a second worker, created once the maps have settled. Requests made before that
  // are queued; loadState is "loading" until then, then "ready" or "failed" (no maps, height 0).
  let eventsWorker = null
  let loadState = "loading"
  const queuedEvents = []
  let raf = null

  // ---- Panels (Phase 7). diagrams and globe stay null until built; snapshot() reads the restored
  // cameras until then. diagramsDirty is set by every discrete change (seek, scrub, site, canvas
  // size, panel shown, maps and clouds arriving) and forces a diagram redraw on the next frame.
  // diagramAt is when the diagrams last drew, for the playback throttle in drawPanels.
  let diagrams = null
  let globe = null
  let diagramsDirty = true
  let diagramAt = -Infinity

  // ---- Time bar: works without GL, so it is built before the GL branch is needed ----
  // seek and a non-zero speed both pause through pause(), so the speed slider and `rateSlider` agree.
  function pause() {
    rateSlider = 0
    timeBar.setRateSlider(0)
  }

  const timeBar = createTimeBar(root, {
    getTime: () => time,
    seek(simTime) {
      pause()
      time = clamp(simTime, newYearTotality, cycle)
      diagramsDirty = true
    },
    getSiteKey: () => site,
    onRate(slider) {
      rateSlider = Number(slider.value)
      // Speeding up from the end of the calendar round hands over to the next round's first day.
      if (playbackRate() > 0 && time === cycle) {
        time = newYearTotality
        diagramsDirty = true
      }
    },
    onZoom(slider) { zoomSlider = Number(slider.value) },
    onSite: chooseSite,
    requestEvents,
  })
  cleanups.push(() => timeBar.destroy())
  timeBar.setRateSlider(rateSlider)
  timeBar.setZoomSlider(zoomSlider)
  timeBar.syncSite(site)

  // The two diagrams are Canvas 2D, so they are built with or without GL. The globe needs the maps
  // and is built when they load. A panel restored as hidden is hidden before its first frame.
  const solarCanvas = root.querySelector("[data-diagram='systemOrbit']")
  const moonCanvas = root.querySelector("[data-diagram='moonOrbit']")
  const globeCanvas = root.querySelector("[data-globe]")
  diagrams = createDiagrams({
    solarCanvas,
    moonCanvas,
    followButton: root.querySelector("[data-follow-moon]"),
    resetButtons: [...root.querySelectorAll("[data-reset]")],
    cameras: state.cameras,
    followMoon: state.followMoon,
    onChange: () => saveIfChanged(),
    makeOffscreen: () => root.ownerDocument.createElement("canvas"),
  })
  cleanups.push(() => diagrams.destroy())
  diagrams.setVisible("eschara", panels.eschara)
  diagrams.setVisible("drakon", panels.drakon)

  const toggles = createPanelToggles(root, {
    panels,
    onToggle(key, shown) {
      if (key === "oikoumene") globe?.setVisible(shown)
      else diagrams.setVisible(key, shown)
      if (shown) diagramsDirty = true
      saveIfChanged()
    },
  })
  cleanups.push(() => toggles.destroy())

  // A resized panel canvas redraws its diagram on the next frame. The globe keys its draw on size.
  const panelResizer = new ResizeObserver(() => { diagramsDirty = true })
  for (const canvas of [solarCanvas, moonCanvas, globeCanvas]) panelResizer.observe(canvas)
  cleanups.push(() => panelResizer.disconnect())

  // Hands the cloud map to the surface program once it exists, and keeps the GPU vista equal to the
  // current site's vista (or none). Decision (Phase 4, plan Task 7): the surface draws as soon as the
  // cloud map is applied; uHasVista is false until the current site's vista has arrived.
  function applySurface() {
    if (!sceneGL) return
    if (cloud && !cloudApplied) {
      sceneGL.setCloudMap(cloud)
      cloudApplied = true
    }
    const wanted = vistas.has(site) ? site : null
    if (wanted !== vistaOnGPU) {
      sceneGL.setVista(wanted === null ? null : vistas.get(wanted))
      vistaOnGPU = wanted
    }
    applyFlowers()
  }

  // The flowers' meadow goes to the flower renderer once the pole site is shown and the maps and GL are in.
  // Flowers draw only at the pole (flowersGL.draw checks the site), and their vista is the scene's vista.
  function applyFlowers() {
    if (meadowOnGPU || site !== "pole" || !sceneGL || !flowersGL || !maps) return
    meadow ??= buildMeadow(maps)
    flowersGL.setMeadow(meadow)
    meadowOnGPU = true
  }

  const surfaceReady = () => Boolean(sceneGL && cloudApplied)
  const glReady = () => Boolean(gl && !contextLost && stars)

  // Posts a vista request unless the vista is cached or already in flight. Before the vista worker
  // exists this does nothing: startWorker requests the current site once the maps are ready.
  function requestVista(key) {
    if (!vistaWorker || vistas.has(key) || pendingVistas.has(key)) return
    pendingVistas.add(key)
    vistaWorker.postMessage({ type: "vista", key })
  }

  function startWorker(url, elevation, colours) {
    let worker
    try {
      worker = new Worker(url)
    } catch (error) {
      // Blocked (CSP, SecurityError) or unavailable: there is no cloud map or vista. Everything else
      // still starts; the surface and sky scene simply stay undrawn behind the failure message.
      console.error(error)
      showMessage("labelFailed")
      return
    }
    vistaWorker = worker
    cleanups.push(() => worker.terminate())
    worker.onmessage = ({ data }) => {
      if (destroyed) return
      if (data.type === "cloud") {
        cloud = data.cloud
        diagramsDirty = true
      }
      else if (data.type === "vista") {
        vistas.set(data.key, data.vista)
        pendingVistas.delete(data.key)
      }
      applySurface()
      if (cloud && vistas.has(site)) hideMessage()
    }
    worker.onerror = () => showMessage("labelFailed")
    // Copies: the main thread keeps `maps` for later phases' visibility tests.
    worker.postMessage({ type: "maps", width: mapWidth, height: mapHeight, elevation: elevation.slice(), colors: colours.slice() })
    requestVista(site)
  }

  // All-or-nothing: if any program fails to build, everything built so far is released and the fallback
  // shows, so no star layer is drawn behind a "renderer unavailable" message.
  function startGL(sky, background, starAtlasImage) {
    if (!gl) return
    const built = []
    try {
      const starLayer = createStars(gl, { sky, background, starAtlasImage })
      built.push(() => starLayer.destroy())
      const scene = createSurface(gl)
      built.push(() => scene.destroy())
      // The aurora reads the scene's vista depth at draw time, so it needs the scene first.
      const ribbons = createAurora(gl, { vistaDepth: () => scene.vistaState() })
      built.push(() => ribbons.destroy())
      // The flowers occlude against the same vista depth, so they too need the scene first.
      const flowers = createFlowers(gl, { vistaDepth: () => scene.vistaState() })
      built.push(() => flowers.destroy())
      stars = starLayer
      sceneGL = scene
      auroraGL = ribbons
      flowersGL = flowers
      applySurface()
      // Registered only once everything has succeeded, so a failure above is released here and never twice.
      cleanups.push(...built)
    } catch (error) {
      console.error(error)
      stars = null
      sceneGL = null
      auroraGL = null
      flowersGL = null
      for (const release of built) {
        try {
          release()
        } catch (releaseError) {
          console.error(releaseError)
        }
      }
      showFallback()
    }
  }

  // A site change resets the camera to that site's default view, keeps the simulated time (AC5.3)
  // and requests the site's vista unless it is cached or already on its way. Restore never calls
  // this: the saved view must survive mount.
  function chooseSite(key) {
    if (!sites[key]) return
    site = key
    location = maps ? siteLocation(key, maps) : locationFor(sites[key].lat, sites[key].lon, 0)
    camera.reset(key)
    timeBar.syncSite(key)
    diagramsDirty = true
    requestVista(key)
    applySurface()
  }

  function sendEvents(siteKey, year) {
    if (!eventsWorker) return
    const { lat, lon } = sites[siteKey]
    // The rim's height needs the heightmap; without it the observer is taken at sea level.
    const height = maps ? observerHeightKm(siteKey, maps) : 0
    eventsWorker.postMessage({ type: "events", site: siteKey, year, lat, lon, height })
  }

  function requestEvents(siteKey, year) {
    if (loadState === "loading") queuedEvents.push([siteKey, year])
    else sendEvents(siteKey, year)
  }

  function startEventsWorker() {
    if (eventsWorker || destroyed) return
    try {
      eventsWorker = new Worker(root.dataset.worker)
    } catch (error) {
      console.error(error)
      queuedEvents.length = 0
      return
    }
    cleanups.push(() => eventsWorker.terminate())
    eventsWorker.onmessage = ({ data }) => {
      if (destroyed || data.type !== "events") return
      timeBar.receiveEvents(data.site, data.year, data.events)
    }
    // A throw inside the worker reaches here, not onmessage, and the failed reply never comes. Log it,
    // then release the requested keys so the time bar can ask again.
    eventsWorker.onerror = event => {
      console.error(event?.error ?? event)
      timeBar.forgetPendingEvents()
    }
    for (const [siteKey, year] of queuedEvents.splice(0)) sendEvents(siteKey, year)
  }

  // The celestial-to-local matrix for this frame. The star shaders use it.
  const localStarMatrix = f => starMatrix(vector => location.local(f.frame.toBody(celestialToOrbit(vector))))

  // The surface frame at a given canvas height. Both canvases are sized by the same resize(), so
  // the overlay normally reuses the surface's frame (see drawOverlay).
  const frameAt = heightPx => surfaceFrame({ time, siteKey: site, location, camera: camera.state, heightPx })
  const overlayReady = () => Boolean(overlayRenderer && octx && maps)

  // Clears the overlay every frame, then draws it when the sky and maps are in. Without a frame (no
  // size yet) it stays cleared.
  function drawOverlay(f) {
    if (!octx) return
    octx.clearRect(0, 0, overlay.width, overlay.height)
    if (!f || !overlayReady() || overlay.width === 0 || overlay.height === 0) return
    const frame = overlay.height === surface.height ? f : frameAt(overlay.height)
    overlayRenderer.draw(octx, {
      f: frame,
      vista: vistas.get(site) ?? null,
      maps,
      site,
      dpr: dpr(),
      width: overlay.width,
      height: overlay.height,
    })
  }

  function drawFrame(f, starMatrix) {
    const width = surface.width, height = surface.height
    const scale = dpr()
    gl.viewport(0, 0, width, height)
    gl.clearColor(0, 0, 0, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    stars.draw({
      starMatrix,
      forward: f.forward,
      right: f.right,
      up: f.up,
      plane: f.plane,
      aspect: width / height,
      seaHorizon: f.seaHorizon,
      visibility: f.starVisibility,
      dpr: scale,
      viewport: [width, height],
      fieldOfViewDeg: camera.state.fieldOfView / rad,
    })
    // One aurora state per frame: the scene's footprint glow and the ribbons read the same footpoints.
    const aurora = auroraState({ time, wallSeconds: weather.seconds, frame: f.frame, location, day: f.day })
    if (surfaceReady()) sceneGL.draw(f, weather, { time, width, height, aurora })
    // Ribbons after the scene, additive; they hide themselves behind terrain, the giant and the horizon.
    // Like the scene, they wait for the cloud map: until then there is no giant to hide behind.
    if (surfaceReady()) {
      auroraGL.draw({
        ...aurora,
        forward: f.forward,
        right: f.right,
        up: f.up,
        plane: f.plane,
        aspect: width / height,
        seaHorizon: f.seaHorizon,
      })
    }
    // Flowers last: the nearest lit elements, additive. They draw only at the pole site, at night.
    if (surfaceReady() && flowersGL) {
      flowersGL.draw({
        site, floralNight: f.floralNight, seconds: weather.seconds, day: f.day,
        forward: f.forward, right: f.right, up: f.up, plane: f.plane, pixel: f.pixel, aspect: width / height,
      })
    }
  }

  // Panel cameras in degrees, to 0.1 like the view, so a camera that is only redrawn does not churn saves.
  const roundCamera = ({ yaw, pitch }) => ({ yaw: Math.round(yaw * 10) / 10, pitch: Math.round(pitch * 10) / 10 })

  // Everything persisted. Every save goes through snapshot(), so no save path can drop a field.
  function snapshot() {
    const { bearing, altitude, fieldOfView } = camera.state
    return {
      panels,
      site,
      simDay: time,
      rate: rateSlider,
      zoom: zoomSlider,
      view: { bearing: degrees(bearing), altitude: degrees(altitude), fieldOfView: degrees(fieldOfView) },
      cameras: {
        systemOrbit: roundCamera(diagrams ? diagrams.cameras.systemOrbit : state.cameras.systemOrbit),
        moonOrbit: roundCamera(diagrams ? diagrams.cameras.moonOrbit : state.cameras.moonOrbit),
        moonGlobe: roundCamera(globe ? globe.camera : state.cameras.moonGlobe),
      },
      followMoon: diagrams ? diagrams.followMoon : state.followMoon,
    }
  }

  // Saves only when the state differs from the last save, so an idle page writes nothing.
  let savedText = serializeState(snapshot())
  function saveIfChanged() {
    const text = serializeState(snapshot())
    if (text === savedText) return
    savedText = text
    persistence.save(snapshot())
  }

  // ---- Panels: diagram redraws follow panels-map §5. Decision (orchestrator, Phase 7 review): time
  // that advances during playback falls under the DIAGRAM_INTERVAL_MS throttle, as in the handoff.
  // A redraw on every display frame costs about 64% of a 60 fps frame at DPR 2 (10.7 ms a draw).
  // Discrete changes are immediate: they set diagramsDirty (seek, scrub, click-to-snap and keyboard
  // scrub, the rate jump at the end of the round, site change, canvas size change, a panel shown,
  // maps and clouds arriving). Diagram pointer and key input redraws inside diagrams.js at once.
  // The reading and geometry are computed only when a diagram draws. Hidden panels are skipped: the
  // diagrams check their own flags, and the globe returns early when it is hidden or not dirty.
  // The flux tube and the aurora intensity (phase 8 Task 5) are computed once per frame, without the
  // daylight fade: the diagrams and the globe are seen from space. The globe's own cadence keeps its
  // shimmer at about 30 fps while the glow is visible.
  function drawPanels(now) {
    const bodyFrame = moonFrame(time)
    const tube = fluxTube(bodyFrame, time)
    const aurora = auroraIntensity(time, weather.seconds)
    if (diagrams && (panels.eschara || panels.drakon)) {
      if (diagramsDirty || now - diagramAt >= DIAGRAM_INTERVAL_MS) {
        const reading = skyAt(time, location, bodyFrame)
        diagrams.draw({ time, reading, geometry: orbitGeometry(time, reading.solar), location, cloud, weather, tube, aurora })
        diagramsDirty = false
        diagramAt = now
      }
    }
    globe?.draw({ time, frame: bodyFrame, siteKey: site, tube, aurora, now })
  }

  // ---- Loop: one rAF per display frame, no throttle. The time bar and saves run without GL. ----
  function frame(now) {
    raf = requestAnimationFrame(frame)
    if (epoch === null) epoch = now
    const dt = last === null ? 0 : Math.min(MAX_STEP_MS, now - last)
    last = now
    if (playbackRate() > 0) {
      time += dt / 1000 * playbackRate()
      if (time >= cycle) {
        time = cycle
        pause()
      }
    }
    timeBar.update()
    saveIfChanged()
    weather.update((now - epoch) / 1000)
    camera.step(dt)
    // One surface frame serves both the GL draw and the overlay. It is computed when either needs it.
    const sized = surface.width > 0 && surface.height > 0
    const f = sized && (glReady() || overlayReady()) ? frameAt(surface.height) : null
    if (f && glReady()) drawFrame(f, localStarMatrix(f))
    drawOverlay(f)
    drawPanels(now)
  }
  raf = requestAnimationFrame(frame)
  cleanups.push(() => cancelAnimationFrame(raf))

  // ---- Loading: the sky, the atlas, the colours and the heightmap, then the workers and GL ----
  const settleLoading = () => {
    loadState = maps ? "ready" : "failed"
    startEventsWorker()
  }

  showMessage("labelLoading")
  Promise.all([
    loadSky({ skyUrl: root.dataset.sky, backgroundUrl: root.dataset.background }),
    fetchPixels(root.dataset.starAtlas),
    fetchPixels(root.dataset.colors),
    fetchPixels(root.dataset.heightmap),
  ]).then(([{ sky, background }, starAtlasImage, colours, heightmap]) => {
    if (destroyed) return
    const elevation = decodeHeightmapRG(heightmap.data)
    maps = { width: mapWidth, height: mapHeight, elevation, colors: colours.data }
    location = siteLocation(site, maps)
    overlayRenderer = createOverlay()
    cleanups.push(() => overlayRenderer.destroy())
    startWorker(root.dataset.worker, elevation, colours.data)
    startGL(sky, background, starAtlasImage)
    globe = createGlobe({
      canvas: globeCanvas,
      spots: [...root.querySelectorAll("[data-site]")],
      maps,
      camera: state.cameras.moonGlobe,
      onChange: () => saveIfChanged(),
      resetButton: root.querySelector("[data-reset='moonGlobe']"),
    })
    cleanups.push(() => globe.destroy())
    globe.setVisible(panels.oikoumene)
    diagramsDirty = true
    settleLoading()
  }).catch(error => {
    if (destroyed) return
    console.error(error)
    showMessage("labelFailed")
    settleLoading()
  })

  // Runs each cleanup in reverse creation order. One failing cleanup must not stop the rest.
  function destroy() {
    while (cleanups.length) {
      const cleanup = cleanups.pop()
      try {
        cleanup()
      } catch (error) {
        console.error(error)
      }
    }
    destroyed = true
  }

  return { destroy }
}

export const Oikoumene = {
  mounted() {
    this.oikoumene = createOikoumene(this.el)
  },
  destroyed() {
    if (this.oikoumene) this.oikoumene.destroy()
  },
}
