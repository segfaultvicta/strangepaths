// Oikoumene observatory hook. mounted() builds the sky view, destroyed() tears it down.
//
// createOikoumene wires the sky canvas, the time bar, the saved state, the assets, the two background
// workers and the rAF loop. Every resource is pushed onto `cleanups` at the moment it is created, so
// destroy() works at any point: without WebGL, after a failed load, or while assets are still arriving.
import { loadSky, celestialToOrbit } from "./sky.js"
import { imagePixels, setShaderListener, withDefines } from "./gl/context.js"
import { createLoadTrace, createShaderLab } from "./perf.js"
import { createStars, starMatrix } from "./gl/stars.js"
import { createSurface, sceneShaderSources } from "./gl/surface.js"
import { createAurora, auroraState } from "./gl/aurora.js"
import { createFlowers } from "./gl/flowers.js"
import { createShrine, shrineShaderSources } from "./gl/shrine.js"
import { createMoss } from "./gl/moss.js"
import { createMist } from "./gl/mist.js"
import { createTreeline } from "./gl/treeline.js"
import { createWhiteTower, whiteTowerShaderSources } from "./gl/white-tower.js"
import { createParkTrees } from "./gl/park-trees.js"
import { createCityFloor } from "./gl/city-floor.js"
import { createAcademy } from "./gl/academy.js"
import { riverMouth } from "./gl/seabed.js"
import { createLand } from "./gl/land.js"
import { createAnyder, riverMouths } from "./gl/anyder.js"
import { createPlaces } from "./gl/places.js"
import { decodeLand } from "./sim/land.js"
import { createClouds, cloudDimming } from "./gl/clouds.js"
import { createFiligree } from "./gl/filigree.js"
import { createEgregore, EGREGORE_RANGE_KM } from "./gl/egregore.js"
import { createSunRays } from "./gl/sun-rays.js"
import { createCloudSea } from "./gl/cloud-sea.js"
import { createMassif } from "./gl/massif.js"
import { decodeMassifMap, decodeRiverMap, MASSIF_REACH, MASSIF_FAR_REACH } from "./sim/massif.js"
import { decodeWadi } from "./sim/wadi.js"
import { createWadiLand } from "./gl/wadi-land.js"
import { clearVistaCache } from "./vista-cache.js"
import { theoriaSeaTable } from "./sim/theoria-sky.js"
import { cloudFloor } from "./sim/cloud-floor.js"
import { createItinerary, egregoreFrom } from "./sim/egregore.js"
import { eyeAboveGroundKm } from "./sim/shrine.js"
import { buildLightMap } from "./sim/mist.js"
import { seaWeatherAt } from "./sim/sea-climate.js"
import { landYearAt } from "./sim/land-year.js"
import { createFogClock, createMistWind } from "./sim/alsos-mist.js"
import { alsosSkyAt, FRONT_DIRECTION, FRONT_REACH_KM, STORM_EDGE_KM, STORM_SKY } from "./sim/alsos-sky.js"
import { activeWaves, packWaves } from "./sim/waves.js"
import { buildMossPatches, createMossField, longNightIndex, mossNight } from "./sim/moss.js"
import { buildMeadow, kindOpenness, longNightProgress, surgeBloom, eclipseBloomAt, newYearBloom, KIND } from "./sim/flowers.js"
import { fluxTube, auroraIntensity } from "./sim/aurora.js"
import { createSurfaceCamera, siteDefaults } from "./camera.js"
import { createOrrery } from "./orrery.js"
import { layout as orreryLayout, moonEnamel, giantEnamel } from "./orrery-model.js"
import { createGlobe, EGREGORE_TRAIL } from "./gl/globe.js"
import { createSiteButtons, createPersistence, createPanelToggles, createPinGlow } from "./ui.js"
import { createAstrolabe } from "./astrolabe.js"
import { realignment } from "./astrolabe-model.js"
import { decodeEclipseTable } from "./sim/eclipse-table.js"
import { restoreState, serializeState, momentQuery, withMoment } from "./state.js"
import { rad, clamp } from "./sim/maths.js"
import { newYearTotality, calendarRound, locationFor, moonFrame, moonRadius } from "./sim/core.js"
import { sites, siteOrder, surfaceTerrainStyles } from "./sim/sites.js"
import { decodeHeightmapRG, siteLocation, mapWidth, mapHeight, buildFarRing, ISLAND_SEA_KM } from "./sim/terrain.js"
import { OCEAN_DEFAULTS, glitterStrength, oceanShore, createSeaMotion } from "./gl/ocean.js"
import { createOceanLab, oceanLabWanted } from "./ocean-lab.js"
import { createWeather, cloudFromImages } from "./sim/weather.js"
import { surfaceFrame } from "./sim/surface-frame.js"
import { createOverlay } from "./overlay.js"

const CONTEXT_OPTIONS = { alpha: false, antialias: false, premultipliedAlpha: false }
const MAX_STEP_MS = 120
// About 97° across on a 16:9 screen (user decision, 2026-11-29).
const INITIAL_FIELD_OF_VIEW = 62 * rad
const NARROW_QUERY = "(max-width: 640px)"
// The orrery redraws at most this often while time plays and nothing else changes.
const DIAGRAM_INTERVAL_MS = 65
// The eclipse-blooms' fade on screen, in wall-clock ms (in, then the slower out), on top of their simulation-time fade,
// so they never snap on or off when time is scrubbed or runs fast. While playing, each is capped to a fraction of a
// simulated day (eclipses come about daily in their season), so the blooms are always dark again before the next one.
const ECLIPSE_SHOW_IN_MS = 600
const ECLIPSE_SHOW_OUT_MS = 1500
const ECLIPSE_SHOW_IN_DAYS = .04
const ECLIPSE_SHOW_OUT_DAYS = .15
// The New Year's blooms open quickly and close slowly (user decision 2026-12-09), each capped while playing like the
// eclipse-blooms.
const SINGULAR_SHOW_IN_MS = 1000
const SINGULAR_SHOW_OUT_MS = 4000
// Glowmoss steps one generation this often (wall-clock ms).
const MOSS_STEP_MS = 700
// The mist's light map is rebuilt this often (wall-clock ms).
const LIGHT_MAP_MS = 150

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
  // Load instrumentation (perf.js): a trace per load and per site switch, printed to the console once the site settles,
  // with every shader's compile timings.
  const loadTrace = createLoadTrace()
  const alsosFog = createFogClock()
  const alsosWind = createMistWind()
  const alsosCloudMotion = createSeaMotion()
  const seaMotion = createSeaMotion()
  setShaderListener(event => loadTrace.shader(event))
  cleanups.push(() => setShaderListener(null))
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

  // Once a failure is shown it stays: later arrivals (another vista, the city's textures) must not hide it, since part
  // of the sky is still missing.
  let failureShown = false
  // busy: the message carries a small turning mark (CSS, animated off the main thread, so it keeps turning while the
  // page is busy uploading or compiling).
  const showMessage = (key, busy = false) => {
    if (!message) return
    if (key === "labelFailed") { failureShown = true; loadTrace.end("failed") }
    message.textContent = message.dataset[key] ?? ""
    if (busy && key !== "labelFailed") message.setAttribute?.("data-busy", "")
    else message.removeAttribute?.("data-busy")
    message.hidden = false
  }
  // While a site is coming into focus, only the frame loop hides the message (once the site is settled).
  const hideMessage = () => { if (message && !failureShown && !focusing) message.hidden = true }
  // Bringing a site into focus after a switch: the message shows until its vista is on the GPU and its shaders are
  // ready. focusFrames counts frames since it was shown: heavy compiles wait until it has painted (allowCompile).
  let focusing = false, focusFrames = 0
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
  // The sea lab (ocean-lab.js), only with ?oceanlab in the address.
  const shores = new Map()   // each island site's coast (oceanShore), built when first shown
  const oceanLab = oceanLabWanted() && globalThis.document?.body ? createOceanLab() : null
  if (oceanLab) cleanups.push(() => oceanLab.destroy())
  // A link to a moment (?at=…) is laid over the saved state, then taken out of the address, so a reload or a later
  // visit doesn't snap back to it.
  const search = globalThis.location?.search ?? ""
  const state = restoreState(withMoment(persistence.read(), search), { narrow })
  const fromLink = /[?&]at=/.test(search)
  if (fromLink) {
    try {
      const url = new URL(globalThis.location.href)
      for (const key of ["at", "site", "view"]) url.searchParams.delete(key)
      globalThis.history.replaceState(globalThis.history.state, "", url.pathname + url.search + url.hash)
    } catch {}
  }

  // ---- Simulation state. `time` is in sim days; the astrolabe keeps it, in civil days, and the Round wraps. ----
  let time = state.simDay
  let site = state.site
  const panels = state.panels
  // The panels are always shown on wider screens: only narrow ones have the glyph to hide them (2026-12-11, the user
  // asked for an interface without labelled controls).
  if (!narrow) for (const key of Object.keys(panels)) panels[key] = true
  let location = locationFor(sites[site].lat, sites[site].lon, 0)
  const weather = createWeather()
  let epoch = null
  let last = null
  // The eclipse-blooms' openness as shown, eased toward eclipseBloomAt on wall-clock time (pole site only).
  let eclipseShown = 0
  // The singular bloom's openness as shown, eased the same way (so a Page Up jump to New Year opens it, not snaps it).
  let singularShown = 0

  // ---- Camera: restored view applied as-is (no reset, so the saved view is not overwritten) ----
  const camera = createSurfaceCamera({ ...siteDefaults(site), fieldOfView: INITIAL_FIELD_OF_VIEW })
  camera.setView(toRadians(state.view))
  if (surface) cleanups.push(camera.attach(surface))

  // ---- Worker products: the cloud map arrives once, vistas are cached by site key ----
  let maps = null
  let cloud = null
  const vistas = new Map()
  const pendingVistas = new Set()   // site keys with a vista request in flight
  const vistaRequested = new Map()
  let logReadyHook = null
  // The GPU holds at most one vista, and only the one for `vistaOnGPU`. It is re-derived from the
  // current `site` on every pass, so a vista for a previous site is cleared (uHasVista false) on a
  // site change and never drawn for the new one while its own vista is still in flight.
  let cloudApplied = false
  let vistaOnGPU = null
  // The vista being uploaded (or up): vistaOnGPU follows it once the upload is complete.
  let vistaWanted = null
  let vistaWorker = null
  let stars = null
  let sceneGL = null
  let auroraGL = null
  let flowersGL = null
  let shrineGL = null
  let mossGL = null
  let mistGL = null
  let treelineGL = null
  let whiteTowerGL = null
  let egregoreGL = null
  let sunRaysGL = null
  let cloudSeaGL = null
  // Theoria's massif (sim/massif.js: { near, far }) once its bake has loaded, and its surface (gl/massif.js).
  let massifData = null, massifGL = null, cloudFloorData = null
  // The Teratourgeion's land (sim/wadi.js), for the vista only.
  let wadiData = null, wadiLandGL = null
  // Passes to leave out (development, from the console: observatory.skip.massif = true), to measure what each costs.
  const devSkip = {}
  const massifForWorker = () => massifData && {
    near: { size: massifData.near.size, reach: massifData.near.reach, height: massifData.near.height, wet: massifData.near.wet },
    far: { size: massifData.far.size, reach: massifData.far.reach, height: massifData.far.height, wet: massifData.far.wet },
  }
  // The Egregore's itinerary (sim/egregore.js), once the maps are in (it meanders over land).
  let itinerary = null
  let parkTreesGL = null
  let cityFloorGL = null
  // Synydron's land (gl/land.js) and river (gl/anyder.js), and the baked land they and the vista are made from:
  // { land, pixels }, or null if it couldn't be had (the vista then builds a plainer island itself).
  let landGL = null, anyderGL = null, placesGL = null, landData = null
  let seaMouth = null   // where the river meets the sea (km)
  let academyGL = null
  let cloudsGL = null
  let filigreeGL = null
  let cityFloorTexture = null
  let cityGnosis = null
  // The treeline's silhouette mask, from the worker; applied to the GL layer whenever both exist.
  let treelineMask = null
  let lightMapAt = -Infinity
  let frameNow = 0
  // The glowmoss field, built with the meadow; it reseeds when the Long Night changes and steps on wall-clock time.
  let mossField = null
  let mossSteppedAt = null
  let mossFrac = 1   // how far this frame is through the current generation's cross-fade
  // The meadow is built once from the maps, when the pole site is first shown, and stays on the GPU after.
  let meadow = null
  let meadowOnGPU = false
  // Built once the sky has loaded. It is pure CPU, so it runs with or without GL.
  let overlayRenderer = null

  // A second worker (filigree strands and any city build), created once the maps have settled.
  let eventsWorker = null
  let raf = null

  // ---- Panels: the orrery and the globe. The globe stays null until built; snapshot() reads the restored camera
  // until then. diagramsDirty is set by every discrete change (seek, scrub, site, page size, panel shown, maps and
  // clouds arriving) and forces an orrery redraw on the next frame. diagramAt is when the orrery last drew, for the
  // playback throttle in drawPanels; placeDirty asks for the orrery and the globe to be laid out again.
  let orrery = null
  let place = null
  let placeDirty = true
  let globe = null
  let diagramsDirty = true
  let diagramAt = -Infinity
  let ringsAt = null   // when the rings last followed the Egregore, for their weight

  // ---- The astrolabe (astrolabe.js): the time control, built before the GL branch is needed (it works without GL).
  // It keeps the time in civil days and wraps the Round; `time` follows it every frame. ----
  let notch = state.notch
  const astrolabe = createAstrolabe(root, {
    civil: time - newYearTotality,
    notch,
    onNotch(value) { notch = value },
    getSiteKey: () => site,
    // Copies a link to this moment; false when the clipboard refuses.
    async onLink() {
      const url = new URL(globalThis.location.href)
      url.search = momentQuery(snapshot())
      url.hash = ""
      const text = url.toString()
      try { await globalThis.navigator.clipboard.writeText(text); return true } catch {}
      // Where the clipboard API refuses, the old way: a hidden field, selected and copied.
      const field = document.createElement("textarea")
      field.value = text
      field.setAttribute("readonly", "")
      field.style.cssText = "position:fixed;left:-9999px;opacity:0"
      document.body.appendChild(field)
      field.select()
      let ok = false
      try { ok = document.execCommand("copy") } catch {}
      field.remove()
      return ok
    },
  })
  cleanups.push(() => astrolabe.destroy())
  const playbackRate = () => astrolabe.rate()
  const siteButtons = createSiteButtons(root, { onSite: chooseSite })
  cleanups.push(() => siteButtons.destroy())
  siteButtons.sync(site)
  const pinGlow = createPinGlow(root)
  cleanups.push(() => pinGlow.destroy())

  // The orrery is Canvas 2D, so it is built with or without GL; it draws plain spheres until the maps and clouds
  // give it its enamels. The globe needs the maps and is built when they load. A panel restored as hidden is hidden
  // before its first frame.
  const machineCanvas = root.querySelector("[data-machine]")
  const ringsCanvas = root.querySelector("[data-globe-rings]")
  const ringsBackCanvas = root.querySelector("[data-globe-rings-back]")
  const globeCanvas = root.querySelector("[data-globe]")
  const globePanel = root.querySelector(".oikoumene-globe-panel")
  const deviceElement = root.querySelector("[data-astrolabe]")
  const readoutElement = root.querySelector("[data-readout]")
  orrery = createOrrery({ machine: machineCanvas, rings: ringsCanvas, ringsBack: ringsBackCanvas })
  cleanups.push(() => orrery.destroy())

  const toggles = createPanelToggles(root, {
    panels,
    onToggle(key, shown) {
      if (key === "oikoumene") globe?.setVisible(shown)
      if (shown) { diagramsDirty = true; placeDirty = true }
      saveIfChanged()
    },
  })
  cleanups.push(() => toggles.destroy())
  // A screen widening past narrow shows the panels (it has no glyph to bring them back).
  const narrowQuery = globalThis.matchMedia?.(NARROW_QUERY)
  if (narrowQuery?.addEventListener) {
    const onNarrow = event => { if (!event.matches) toggles.showAll() }
    narrowQuery.addEventListener("change", onNarrow)
    cleanups.push(() => narrowQuery.removeEventListener("change", onNarrow))
  }

  // A resized page or astrolabe lays the orrery and the globe out again and redraws them on the next frame. The
  // globe keys its draw on size.
  const panelResizer = new ResizeObserver(() => { diagramsDirty = true; placeDirty = true })
  for (const element of [root, deviceElement, readoutElement]) if (element) panelResizer.observe(element)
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
    // The scene's vista goes up a band at a time (pumpVista in the frame loop); vistaOnGPU is set once it is all up.
    const wanted = vistas.has(site) ? site : null
    if (wanted !== vistaWanted) {
      sceneGL.setVista(wanted === null ? null : vistas.get(wanted))
      vistaWanted = wanted
      vistaOnGPU = null
    }
    applyFlowers()
  }

  // The flowers' meadow goes to the flower renderer once the pole site is shown and the maps and GL are in.
  // Flowers draw only at the pole (flowersGL.draw checks the site), and their vista is the scene's vista.
  function applyFlowers() {
    if (meadowOnGPU || site !== "pole" || !sceneGL || !flowersGL || !maps) return
    meadow ??= buildMeadow(maps)
    flowersGL.setMeadow(meadow)
    mossField ??= createMossField(buildMossPatches(maps))
    mossGL?.setField(mossField)
    meadowOnGPU = true
  }

  const surfaceReady = () => Boolean(sceneGL && cloudApplied)
  const glReady = () => Boolean(gl && !contextLost && stars)

  // Requests a site's vista unless it is in memory or already on its way: from the browser cache (vista-cache.js) if a
  // vista built by this same worker is there, otherwise from the worker. Before the vista worker exists this does
  // nothing: startWorker requests the current site once the maps are ready.
  function requestVista(key) {
    if (!vistaWorker || vistas.has(key) || pendingVistas.has(key)) return
    pendingVistas.add(key)
    vistaRequested.set(key, performance.now())
    loadTrace.note(`vista ${key} requested`)
    // The worker answers from the browser cache (vista-cache.js) or builds it.
    vistaWorker.postMessage({ type: "vista", key })
  }

  // A vista has arrived (from the worker or the cache). Only the current site's is kept in memory: a vista is about
  // 40 MB, and a site visited again reads back quickly from the cache.
  function receiveVista(key, vista, source = "worker", timings = null) {
    pendingVistas.delete(key)
    const worker = Object.entries(timings ?? {}).map(([step, ms]) => `${step} ${Math.round(ms)} ms`).join(", ")
    loadTrace.note(`vista ${key} received from the ${source}, ${Math.round(performance.now() - (vistaRequested.get(key) ?? 0))} ms after its request${worker ? ` (in the worker: ${worker})` : ""}`)
    if (key !== site) return
    vistas.set(key, vista)
    applySurface()
    if (cloud) hideMessage()
    logReadyHook?.()
  }

  // The vista worker died without a message once already (below): the next one runs without the cache.
  let vistaWorkerRetried = false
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
      if (data.type === "vista") {
        receiveVista(data.key, data.vista, data.source, data.timings)
        return
      }
      else if (data.type === "treeline") {
        treelineMask = data.mask
        treelineGL?.setMask(treelineMask)
      }
      else if (data.type === "cityUnbaked") buildCityElsewhere()
      else receiveCity(data)
      applySurface()
      if (cloud && vistas.has(site)) hideMessage()
    }
    worker.onerror = event => {
      console.error(event?.error ?? event)
      // Died without a message: below its script, out of memory or unable to read a stored vista back (2026-12-13: in
      // Firefox, on every load, until the site's data was cleared). Once: clear the vista cache and start a fresh
      // worker that doesn't use it, asking again for whatever was on its way.
      if (!event?.message && !vistaWorkerRetried && !destroyed) {
        vistaWorkerRetried = true
        loadTrace.note("vista worker died; clearing the vista cache and starting another")
        worker.terminate()
        clearVistaCache()
        vistaWorker = null
        const again = [...pendingVistas]
        pendingVistas.clear()
        forgetCityRequest()
        startWorker(url, elevation, colours)
        for (const key of again) requestVista(key)
        requestCity()
        return
      }
      showMessage("labelFailed")
      forgetCityRequest()
    }
    if (vistaWorkerRetried) worker.postMessage({ type: "noCache" })
    // Copies: the main thread keeps `maps` for later phases' visibility tests.
    worker.postMessage({ type: "maps", width: mapWidth, height: mapHeight, elevation: elevation.slice(), colors: colours.slice(),
      land: landData && { size: landData.land.size, height: landData.land.height }, massif: massifForWorker(), wadi: wadiData })
    requestVista(site)
    worker.postMessage({ type: "treeline" })
    requestCity()
  }

  // Synydron's city textures (its floor and gnosis network), asked for once, when Synydron is first shown: the worker
  // loads the offline bake (data-city-*), or builds them if that fails.
  let cityRequested = false
  // Set while an unbaked city waits for the events worker to start (it starts once loading settles).
  let cityBuildQueued = false
  // A city reply (floor or gnosis), from either worker.
  function receiveCity(data) {
    loadTrace.note(`city ${data.type === "cityFloor" ? `floor texture (${data.source})` : "gnosis textures"} received`)
    if (data.type === "cityFloor") {
      cityFloorTexture = data.texture
      cityFloorGL?.setTexture(cityFloorTexture)
    } else if (data.type === "cityGnosis") {
      cityGnosis = data.gnosis
      cityFloorGL?.setGnosis(cityGnosis)
    }
  }
  // The bake couldn't be loaded: the events worker builds the city instead, so the vista worker stays free.
  function buildCityElsewhere() {
    if (eventsWorker) eventsWorker.postMessage({ type: "cityBuild" })
    else cityBuildQueued = true
  }
  // A worker failed: if the city hasn't fully arrived, let the next visit to Synydron ask for it again.
  function forgetCityRequest() {
    if (cityGnosis) return
    cityRequested = false
    cityBuildQueued = false
  }
  function requestCity() {
    if (cityRequested || site !== "near" || !vistaWorker) return
    cityRequested = true
    const d = root.dataset
    vistaWorker.postMessage({ type: "cityFloor", baked: d.cityMeta ? { meta: d.cityMeta, floor: d.cityFloor, masks: d.cityMasks, canals: d.cityCanals, silver: d.citySilver } : null })
  }

  // All-or-nothing: if any program fails to build, everything built so far is released and the fallback
  // shows, so no star layer is drawn behind a "renderer unavailable" message.
  // The load trace's first line names the renderer and whether shaders can compile in the background. The shader lab
  // (perf.js) goes on window.observatoryShaderLab, for timing compiles from the console:
  //   observatoryShaderLab.list()                     the programs it knows
  //   observatoryShaderLab.time("forest")             one, compiled afresh (the page freezes meanwhile)
  //   observatoryShaderLab.time("forest", { defines: ["SOME_SWITCH"] })   with extra #defines
  //   observatoryShaderLab.timeAll()                  all of them, then a table
  function startShaderLab() {
    const parallel = Boolean(gl.getExtension("KHR_parallel_shader_compile"))
    loadTrace.setContext(`renderer ${gl.getParameter(gl.RENDERER)}; shaders compile in the background: ${parallel ? "yes" : "no"}`)
    const scene = sceneShaderSources()
    const variant = define => () => ({ vertex: scene.vertex, fragment: withDefines(scene.fragment, [define]) })
    const lab = createShaderLab(gl, {
      scene: () => ({ vertex: scene.vertex, fragment: scene.fragment }),
      ...Object.fromEntries(Object.entries(scene.variants).map(([name, define]) => [name, variant(define)])),
      drakon: variant("DRAKON_PASS"),
      canopyBake: () => ({ vertex: scene.vertex, fragment: scene.canopyBake }),
      whiteTower: () => whiteTowerShaderSources(),
      pillarTower: () => shrineShaderSources(),
    })
    if (typeof window === "undefined") return
    window.observatoryShaderLab = lab
    cleanups.push(() => { if (window.observatoryShaderLab === lab) delete window.observatoryShaderLab })
  }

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
      // Every site has a pillar tower. The renderers only one site uses are built the first time it is shown
      // (buildSiteRenderers), and the Egregore's when it first comes into range.
      const shrine = createShrine(gl)
      built.push(() => shrine.destroy())
      stars = starLayer
      sceneGL = scene
      // Theoria's far ground past the edge of its view, painted from the map (sim/terrain.js buildFarRing).
      // (Not over the baked massif, which reaches past the horizon at true scale.)
      if (maps && !massifData) scene.setFarRing(buildFarRing("rim", maps))
      auroraGL = ribbons
      shrineGL = shrine
      applySurface()
      // Registered only once everything has succeeded, so a failure above is released here and never twice.
      cleanups.push(...built)
      startShaderLab()
    } catch (error) {
      console.error(error)
      stars = null
      sceneGL = null
      auroraGL = null
      flowersGL = null
      shrineGL = null
      mossGL = null
      mistGL = null
      treelineGL = null
      whiteTowerGL = null
      egregoreGL = null
      parkTreesGL = null
      cityFloorGL = null
      landGL = anyderGL = placesGL = null
      academyGL = null
      cloudsGL = null
      sunRaysGL = null
      cloudSeaGL = null
      massifGL = null
      filigreeGL = null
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

  // Site renderers (2026-12-10): built the first time their site is shown, under its loading message (allowCompile),
  // instead of all at startup: each compiles its shaders as it is built, and every page load used to compile every
  // site's. Data that arrived before (the treeline mask, the city's textures, the meadow) is applied as each is built.
  // One that fails to build is logged and left out (its site draws without it); the rest of the sky carries on.
  // Synydron's damp air (gl/clouds.js uHumid_): how much its veil hides what is behind it, the glow round its low sun
  // (the aureole) and the veil's brightening toward the sun. No glow at all: its own sunrises and sunsets, pink, are
  // kept as they were (user, 2026-12-13). Live from the console (window.observatory.synydronHaze).
  const SYNYDRON_HAZE = { cover: .35, glow: 0, sunward: 0 }
  const SITE_RENDERERS = {
    pole: ["flowers", "moss", "mist", "treeline", "whiteTower"],
    near: ["clouds", "land", "anyder", "places", "cityFloor", "academy", "filigree", "sunRays"],
    // (gl/wadi-land.js, the jebels as a surface, is off while it is worked out: 2026-12-13.)
    far: ["parkTrees"],
    rim: ["massif", "cloudSea"],
    alsos: ["clouds", "sunRays"],
  }
  const rendererState = {}   // name: "built" or "failed"
  function buildRenderer(name) {
    if (rendererState[name] || !sceneGL) return
    const vistaDepth = () => sceneGL.vistaState()
    try {
      let made
      if (name === "flowers") made = flowersGL = createFlowers(gl, { vistaDepth })
      else if (name === "moss") made = mossGL = createMoss(gl, { vistaDepth })
      else if (name === "mist") made = mistGL = createMist(gl, { vistaDepth })
      else if (name === "treeline") {
        made = treelineGL = createTreeline(gl)
        if (treelineMask) treelineGL.setMask(treelineMask)
      } else if (name === "whiteTower") made = whiteTowerGL = createWhiteTower(gl)
      else if (name === "egregore") made = egregoreGL = createEgregore(gl, { vistaDepth })
      else if (name === "parkTrees") made = parkTreesGL = createParkTrees(gl)
      else if (name === "wadiLand") {
        if (wadiData && maps) { made = wadiLandGL = createWadiLand(gl); wadiLandGL.setLand({ ...maps, wadi: wadiData }) }
      }
      else if (name === "land") {
        if (landData) { made = landGL = createLand(gl); landGL.setLand(landData) }
      } else if (name === "anyder") {
        if (landData) made = anyderGL = createAnyder(gl)
      } else if (name === "places") {
        if (landData?.places) made = placesGL = createPlaces(gl, landData.places)
      } else if (name === "cityFloor") {
        made = cityFloorGL = createCityFloor(gl)
        if (cityFloorTexture) cityFloorGL.setTexture(cityFloorTexture)
        if (cityGnosis) cityFloorGL.setGnosis(cityGnosis)
      } else if (name === "clouds") made = cloudsGL = createClouds(gl, { vistaDepth })
      else if (name === "academy") made = academyGL = createAcademy(gl)
      else if (name === "sunRays") made = sunRaysGL = createSunRays(gl)
      else if (name === "cloudSea") made = cloudSeaGL = createCloudSea(gl, { vistaDepth })
      else if (name === "massif") {
        if (massifData) { made = massifGL = createMassif(gl); massifGL.setMassif(massifData) }
      }
      // Synydron's bloom filigree: strands traced in the events worker (mostly idle; the vista worker can be busy).
      else if (name === "filigree") made = filigreeGL = createFiligree(gl, { trace: spec => eventsWorker?.postMessage({ type: "filigree", ...spec }) })
      rendererState[name] = "built"
      if (made) cleanups.push(() => made.destroy())
    } catch (error) {
      console.error(error)
      rendererState[name] = "failed"
    }
  }
  function buildSiteRenderers(key) {
    const names = SITE_RENDERERS[key] ?? []
    if (names.every(name => rendererState[name])) return
    for (const name of names) buildRenderer(name)
    if (key === "pole") applyFlowers()
  }
  const siteRenderersReady = key => (SITE_RENDERERS[key] ?? []).every(name => rendererState[name])

  // A site change resets the camera to that site's default view, keeps the simulated time (AC5.3)
  // and requests the site's vista unless it is cached or already on its way. Restore never calls
  // this: the saved view must survive mount.
  function chooseSite(key) {
    if (!sites[key]) return
    loadTrace.begin(`site ${key}`)
    site = key
    // Only the current site's vista stays in memory (see receiveVista).
    for (const other of [...vistas.keys()]) if (other !== key) vistas.delete(other)
    location = maps ? siteLocation(key, maps) : locationFor(sites[key].lat, sites[key].lon, 0)
    camera.reset(key)
    siteButtons.sync(key)
    astrolabe.syncSite()
    diagramsDirty = true
    requestVista(key)
    requestCity()
    applySurface()
    // The loading message, until the site is ready (see settled()).
    if (!failureShown) { showMessage("labelFocusing", true); focusing = true; focusFrames = 0 }
  }
  // Whether the current site is all there: its vista on the GPU and its shaders built (or failed).
  function settled(f) {
    return vistaOnGPU === site && Boolean(sceneGL?.settled(f)) && siteRenderersReady(site)
      && (site !== "near" || landGL?.ready !== false)
      && (site !== "rim" || massifGL?.ready !== false)
      && (site !== "far" || wadiLandGL?.ready !== false)
      && (site !== "rim" || cloudSeaGL?.ready !== false)
      && (site !== "pole" || whiteTowerGL?.settled !== false)
  }
  // Once the first site is settled, a second worker builds the other sites' vistas into the browser cache, so a first
  // visit to them reads back quickly instead of waiting on a build.
  let prefetchStarted = false
  function startPrefetch() {
    if (prefetchStarted || destroyed || !maps) return
    prefetchStarted = true
    let prefetcher
    try { prefetcher = new Worker(root.dataset.worker) } catch (error) { console.error(error); return }
    cleanups.push(() => prefetcher.terminate())
    prefetcher.onmessage = ({ data }) => { if (data.type === "prefetched") loadTrace.note(`vista ${data.key} prepared ahead`) }
    prefetcher.onerror = event => console.error(event?.error ?? event)
    prefetcher.postMessage({ type: "maps", width: mapWidth, height: mapHeight, elevation: maps.elevation.slice(), colors: maps.colors.slice(),
      land: landData && { size: landData.land.size, height: landData.land.height }, massif: massifForWorker(), wadi: wadiData })
    prefetcher.postMessage({ type: "prefetch", keys: siteOrder.filter(key => key !== site) })
  }

  function startEventsWorker() {
    if (eventsWorker || destroyed) return
    try {
      eventsWorker = new Worker(root.dataset.worker)
    } catch (error) {
      console.error(error)
      return
    }
    cleanups.push(() => eventsWorker.terminate())
    eventsWorker.onmessage = ({ data }) => {
      if (destroyed) return
      if (data.type === "filigree") { filigreeGL?.receive(data); return }
      if (data.type === "cityFloor" || data.type === "cityGnosis") receiveCity(data)
    }
    // A throw inside the worker reaches here, not onmessage, and the failed reply never comes. Log it, then release
    // the city request so it can be asked again.
    eventsWorker.onerror = event => {
      console.error(event?.error ?? event)
      forgetCityRequest()
    }
    if (cityBuildQueued) { cityBuildQueued = false; eventsWorker.postMessage({ type: "cityBuild" }) }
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
      panini: f.panini,
    })
    // One aurora state per frame: the scene's footprint glow and the ribbons read the same footpoints.
    const aurora = auroraState({ time, wallSeconds: weather.seconds, frame: f.frame, location, day: f.day })
    // A band of a newly arrived vista each frame; once it is all up, the site's terrain draws. Likewise Synydron's city
    // textures.
    if (sceneGL?.pumpVista()) { vistaOnGPU = vistaWanted; applyFlowers(); loadTrace.note(`vista ${vistaOnGPU} all on the GPU`) }
    cityFloorGL?.pump()
    if (site === "near") landGL?.pump()
    if (site === "rim") massifGL?.pump()
    if (site === "far") wadiLandGL?.pump()
    // Heavy compiles wait until a loading message has painted (two frames).
    const allowCompile = !focusing || focusFrames >= 2
    if (allowCompile) buildSiteRenderers(site)
    // The Alsos's fog through the day (sim/alsos-mist.js), from the simulation clock.
    const fog = site === "alsos" ? alsosFog(time) : null
    const mist = fog ? { ...fog, ...alsosWind(weather.seconds, fog.climate, fog.witching) } : null
    // The open sea (gl/ocean.js), at a site with an island's sea, once its vista (which carries the eye's height) is up.
    const style = surfaceTerrainStyles[site]
    const eye = vistaOnGPU === site ? vistas.get(site)?.eye : null
    if (style?.island && !shores.has(site)) shores.set(site, oceanShore(style.island))
    // Its weather by the date (sim/sea-climate.js), unless the lab has it set by hand.
    const seaBase = oceanLab?.params() ?? OCEAN_DEFAULTS
    const seaWeather = style?.island && seaBase.calendar !== false ? seaWeatherAt(time) : null
    if (style?.island) oceanLab?.show(seaWeather)
    const seaParams = seaWeather ? { ...seaBase, ...seaWeather } : seaBase
    const motion = style?.island ? seaMotion(weather.seconds, seaParams) : null
    const ocean = style?.island && eye ? {
      motion,
      shore: shores.get(site),
      mouth: !style.river ? [0, 0] : landData ? seaMouth ??= riverMouths()[0] : riverMouth(style),
      params: { ...seaParams, sun: glitterStrength(seaParams, f.sun[2]) },
      seaZ: ISLAND_SEA_KM - eye.height,
      curvatureK: (style.curvature ?? 1) / (2 * moonRadius),
      seconds: weather.seconds,
    } : null
    // The clouds: Synydron's over its sea, the Alsos's over its forest (sim/alsos-sky.js), drifting on its breeze. (The
    // Alsos's ground is drawn as a shallow bowl; the layer keeps the world's own curve. Lightning strikes the valleys.)
    const alsosSky = site === "alsos" && cloudsGL && vistaOnGPU === site ? alsosSkyAt(time) : null
    const clouds = ocean && cloudsGL ? {
      width, height, weather: seaParams, drift: motion.clouds, seaZ: ocean.seaZ, curvatureK: ocean.curvatureK, seconds: weather.seconds,
      // Its haze lightens the pink low sky rather than hiding it, and its low sun's glow keeps the pink (user, 2026-12-13).
      haze: SYNYDRON_HAZE,
    } : alsosSky ? {
      width, height, weather: alsosSky, seconds: weather.seconds, seaZ: -.25, flatSea: false, volume: true, curvatureK: 1 / (2 * moonRadius),
      // Its weather travels with the prevailing breeze: storms come up over the upwind horizon.
      front: { ...alsosSky.front, direction: FRONT_DIRECTION, reach: FRONT_REACH_KM, half: alsosSky.front.storm?.half ?? 0, edge: STORM_EDGE_KM, sky: STORM_SKY },
      drift: alsosCloudMotion(weather.seconds, {
        wind: (mist?.speed ?? .004) * 1000, windBearing: Math.atan2(...(mist?.direction ?? [1, 0])) * 180 / Math.PI, surfSpeed: 0, surfSpacing: 1,
      }).clouds,
    } : null
    const overSky = clouds ? () => cloudsGL.draw(f, "env", clouds) : null
    // Theoria's sea of clouds: the volume (gl/cloud-sea.js) straight after the scene, which then leaves out its old deck.
    const seaOn = site === "rim" && !!cloudSeaGL?.settings.on
    if (surfaceReady() && !devSkip.scene) sceneGL.draw(f, weather, { time, width, height, aurora, allowCompile, mist, ocean, overSky, oldDeck: !seaOn })
    // Theoria's massif over the scene's ground (gl/massif.js), under the clouds, which occlude against the vista.
    if (surfaceReady() && massifGL && eye && site === "rim" && !devSkip.massif) massifGL.draw(f, { site, width, height, eye })
    // The Teratourgeion's jebels as a surface (gl/wadi-land.js), before the park's trees.
    if (surfaceReady() && wadiLandGL && eye && site === "far" && !devSkip.wadi) wadiLandGL.draw(f, { site, width, height, eye, vista: sceneGL.vistaState() })
    if (surfaceReady() && seaOn && !devSkip.cloudSea) cloudSeaGL.draw(f, { site, width, height, seconds: weather.seconds, sea: theoriaSeaTable(time), time,
      floor: massifGL?.ready ? (cloudFloorData ??= cloudFloor(massifData)) : null,
      eye: massifGL?.ready ? eye : null })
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
        panini: f.panini,
      })
    }
    // Synydron's clouds, over the sky, the giant and the aurora.
    if (surfaceReady() && clouds) cloudsGL.draw(f, "sky", clouds)
    // The Egregore, wherever its itinerary has it: after the scene and the aurora (it refracts them, copying the frame
    // so far) and before everything near. Floating its height above the observer's ground; the eye stands
    // eyeAboveGroundKm above that.
    // Its renderer is built the first time it comes into range (a short freeze, once per page load, or none if it never
    // comes near; under the loading message if it is near the site being loaded).
    if (surfaceReady() && itinerary && vistaOnGPU === site) {
      const position = itinerary.at(time)
      const { local } = egregoreFrom(locationFor(sites[site].lat, sites[site].lon, 0), position)
      local[2] -= eyeAboveGroundKm(site)
      if (!egregoreGL && allowCompile && Math.hypot(...local) < EGREGORE_RANGE_KM) buildRenderer("egregore")
      egregoreGL?.draw(f, { width, height, seconds: weather.seconds, centre: local, turn: position.turn })
    }
    // Flowers: the nearest lit elements. They draw only at the pole site (glowing at night, as closed buds by day), and only
    // once the site's own vista is on the GPU: before that the depth lookup is an empty placeholder and
    // every flower would show through the terrain.
    // The swells of light this frame (wall-clock): lanterns, moss and the mist above them brighten as one passes.
    const waves = site === "pole" ? activeWaves(weather.seconds) : []
    const wavesPacked = packWaves(waves)
    // Glowmoss on the ground, under the flowers.
    if (surfaceReady() && mossGL && mossField && vistaOnGPU === site) {
      mossGL.draw({
        waves: wavesPacked, panini: f.panini,
        site, night: mossNight(f.floralNight), day: f.day,
        stepFrac: mossFrac,
        forward: f.forward, right: f.right, up: f.up, plane: f.plane, aspect: width / height,
      })
    }
    const open = kindOpenness({ floralNight: f.floralNight, nightProgress: longNightProgress(time), surgeOpen: surgeBloom(time),
      eclipseOpen: eclipseShown, singularOpen: singularShown })
    const flowerFrame = {
      site, floralNight: f.floralNight, open, seconds: weather.seconds, day: f.day, waves: wavesPacked, panini: f.panini,
      forward: f.forward, right: f.right, up: f.up, plane: f.plane, pixel: f.pixel, aspect: width / height,
    }
    const flowersOn = surfaceReady() && flowersGL && vistaOnGPU === site
    // Every kind but the New Year's blooms goes under the mist.
    if (flowersOn) flowersGL.draw({ ...flowerFrame, skipKind: KIND.SINGULAR })
    // The low mist over the glade, lit by the light map, which is rebuilt a few times a second.
    if (surfaceReady() && mistGL && meadow && vistaOnGPU === site) {
      if (frameNow - lightMapAt >= LIGHT_MAP_MS) {
        const moss = mossField ? mossField.patches.map((patch, p) => ({
          centre: patch.centre, cells: patch.cells, cellKm: patch.cellKm, alive: mossField.alive(p) / mossField.state[p].live,
        })) : []
        mistGL.setLightMap(buildLightMap({ flowers: meadow.flowers, open, night: mossNight(f.floralNight), moss, waves }))
        lightMapAt = frameNow
      }
      mistGL.draw(f, { site, seconds: weather.seconds, width, height })
    }
    // The White Tower and its city, opposite Drakon: after the mist, behind the treeline (which covers its foot).
    if (surfaceReady() && whiteTowerGL) whiteTowerGL.draw(f, { site, width, height, lights: f.floralNight, eclipse: eclipseShown, seconds: weather.seconds, allowCompile })
    // The treeline on the horizon, after the mist (which otherwise thickens over it from the distant ground behind), over
    // the sky, terrain and aurora; the New Year's blooms and the tower are in front of it.
    if (surfaceReady() && treelineGL) treelineGL.draw(f, { site, seconds: weather.seconds, width, height, cityLights: whiteTowerGL?.drawing ? f.floralNight : 0 })
    // The New Year's blooms after the mist: they cut through it.
    if (flowersOn && open[KIND.SINGULAR] > 0) flowersGL.draw({ ...flowerFrame, onlyKind: KIND.SINGULAR })
    // The Teratourgeion's park trees (meshes; only the tower stands in front of them).
    if (surfaceReady() && parkTreesGL) parkTreesGL.draw(f, { site, width, height })
    // The filigree's drain (its arrivals so far) for the river, the floor and the academy; the river carries off the
    // heart's light.
    const drain = site === "near" && filigreeGL ? filigreeGL.drain() : null
    if (site === "near") anyderGL?.carry(weather.seconds, drain)
    // Synydron's land and its river, over everything far off and under the city (gl/land.js).
    // (Synydron only: every site's vista carries an eye, so the eye alone would draw this land over the others.)
    if (surfaceReady() && landGL && eye && site === "near") {
      const year = landYearAt(time)
      landGL.draw(f, { width, height, eye, riverLight: anyderGL?.bindLight, year })
      if (landGL.ready) {
        anyderGL?.draw(f, { width, height, eye, seconds: weather.seconds })
        placesGL?.draw(f, { width, height, eye, seconds: weather.seconds, bindHeights: landGL.bindHeights, year })
      }
    }
    // Synydron's city floor (a mesh; nothing stands between it and the floating gallery).
    // (The academy's shadow map first: the floor reads it.)
    if (surfaceReady() && academyGL) academyGL.prepare(f, { site, width, height, eye: vistas.get(site)?.eye })
    if (surfaceReady() && cityFloorGL) cityFloorGL.draw(f, { site, width, height, eye: vistas.get(site)?.eye, shadow: academyGL?.bindShadow, seconds: weather.seconds, drain, riverLight: anyderGL?.bindLight })
    // Its academy on the floor (a mesh, with the depth buffer).
    if (surfaceReady() && academyGL) academyGL.draw(f, { site, width, height, eye: vistas.get(site)?.eye, seconds: weather.seconds, drain })
    // The clouds' shadows, murk and rain over land, sea and city; not over the filigree, which is light.
    if (surfaceReady() && clouds) cloudsGL.draw(f, "ground", clouds)
    // The bloom filigree above its rooftops (straight after the academy, whose depth hides what is behind its towers).
    if (surfaceReady() && filigreeGL) filigreeGL.draw(f, { site, width, height, eye: vistas.get(site)?.eye, seconds: weather.seconds, time })
    // Sunbeams streaming round whatever stands before the sun (the Alsos and Synydron), over everything far and the land; under the
    // gallery, which is nearer than the air they light.
    if (surfaceReady() && sunRaysGL) {
      sunRaysGL.mask(f, { site, width, height }, (half, size) => { if (clouds) cloudsGL.draw(half, "open", { ...clouds, ...size }) })
      sunRaysGL.draw(f, { site, width, height })
    }
    // The tower last: the nearest thing to the observer and solid, so it covers everything behind it.
    if (surfaceReady() && shrineGL) shrineGL.draw(clouds ? { ...f, day: f.day * cloudDimming(clouds.weather) } : f, { site, width, height })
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
      notch,
      view: { bearing: degrees(bearing), altitude: degrees(altitude), fieldOfView: degrees(fieldOfView) },
      cameras: {
        moonGlobe: roundCamera(globe ? globe.camera : state.cameras.moonGlobe),
      },
    }
  }

  // Saves only when the state differs from the last save, so an idle page writes nothing.
  // (A moment from a link is saved at once, or a reload before any change would go back to the visit before it.)
  let savedText = fromLink ? "" : serializeState(snapshot())
  function saveIfChanged() {
    const text = serializeState(snapshot())
    if (text === savedText) return
    savedText = text
    persistence.save(snapshot())
  }

  // Lays out the orrery and the globe from the page's and the astrolabe's boxes (orrery-model.js layout): the globe's
  // panel is a square round the globe (gl/globe.js draws its sphere at .43 of the square's side), its rings canvas a
  // little larger, centred on it. Returns null while the page has no size.
  function placePanels() {
    const origin = rectOf(root)
    if (!origin.width || !origin.height) return null
    const box = element => {
      const r = element ? rectOf(element) : null
      return r?.height ? { left: r.left - origin.left, top: r.top - origin.top, right: r.left - origin.left + r.width, width: r.width, height: r.height } : null
    }
    // Without the astrolabe's boxes (it has not laid out, or runs headless), where its CSS would put them.
    const deviceHeight = Math.min(origin.height * .42, 480)
    const device = box(deviceElement) ?? { left: 8, top: origin.height - 8 - deviceHeight, width: deviceHeight * 1400 / 1060, height: deviceHeight }
    const readout = box(readoutElement) ?? { left: device.width, top: origin.height - 52, right: origin.width * .6, width: origin.width * .6 - device.width, height: 44 }
    const placed = orreryLayout({ width: origin.width, height: origin.height }, device, readout)
    const side = placed.globe.r / .43
    if (globePanel?.style) {
      Object.assign(globePanel.style, {
        left: `${placed.globe.x - side / 2}px`, top: `${placed.globe.y - side / 2}px`, width: `${side}px`, height: `${side}px`,
      })
    }
    return placed
  }
  // An element's box in page px (the fakes in the tests have none: then its client size at the origin).
  function rectOf(element) {
    return element.getBoundingClientRect?.() ?? { left: 0, top: 0, width: element.clientWidth ?? 0, height: element.clientHeight ?? 0 }
  }

  // ---- Panels. The orrery redraws under the DIAGRAM_INTERVAL_MS throttle while time plays (a draw costs a few ms,
  // most of it the enamel spheres), at once on a discrete change (seek, scrub, site, size, panel shown, maps and clouds
  // arriving). The globe returns early when it is hidden or not dirty; its own cadence keeps the aurora's shimmer at
  // about 30 fps. The flux tube and the aurora intensity are computed once per frame, without the daylight fade: the
  // globe is seen from space.
  function drawPanels(now) {
    const bodyFrame = moonFrame(time)
    const tube = fluxTube(bodyFrame, time)
    const aurora = auroraIntensity(time, weather.seconds)
    if (placeDirty) { place = placePanels(); placeDirty = false }
    // The Egregore on the globe: where it is, and a trail of where it has been (a day apart).
    const egregore = itinerary ? {
      vector: itinerary.at(time).vector,
      trail: Array.from({ length: EGREGORE_TRAIL }, (_, k) => itinerary.at(time - k).vector),
    } : null
    globe?.draw({ time, frame: bodyFrame, siteKey: site, tube, aurora, now, egregore })
    if (orrery && (panels.orrery || panels.oikoumene) && (diagramsDirty || now - diagramAt >= DIAGRAM_INTERVAL_MS)) {
      orrery.draw({
        time, now, siteKey: site, line: realignment(time - newYearTotality).line, place,
        showOrrery: panels.orrery, showGlobe: panels.oikoumene,
      })
      diagramsDirty = false
      diagramAt = now
    }
    // The rings round the globe every frame, so they keep up with it as it turns (they redraw only when it or the
    // Egregore moved). The globe's geometry is in its canvas's px; the rings' box is centred on the same square.
    const geometry = globe?.geometry
    let ringsGlobe = null
    if (geometry && globeCanvas && ringsCanvas) {
      const g = rectOf(globeCanvas), r = rectOf(ringsCanvas)
      ringsGlobe = { ...geometry, centre: [geometry.centre[0] + g.left - r.left, geometry.centre[1] + g.top - r.top] }
    }
    orrery?.drawRings({
      globe: ringsGlobe, egregore: egregore?.vector ?? null,
      dt: ringsAt === null ? 0 : Math.min(1, (now - ringsAt) / 1000), show: panels.oikoumene,
    })
    ringsAt = now
  }

  // ---- Loop: one rAF per display frame, no throttle. The time bar and saves run without GL. ----
  function frame(now) {
    frameNow = now
    raf = requestAnimationFrame(frame)
    loadTrace.frame(now)
    if (epoch === null) epoch = now
    const dt = last === null ? 0 : Math.min(MAX_STEP_MS, now - last)
    last = now
    // The astrolabe runs time at its lever's speed and draws itself; the Round wraps (it repeats every 52 years). A
    // move faster than playback alone (a ring dragged or stepped, a pusher, the wrap) redraws the panels at once.
    const before = time
    time = newYearTotality + astrolabe.step(dt / 1000, now)
    const moved = Math.abs(time - before)
    if (moved > Math.abs(playbackRate()) * dt / 1000 * 1.5 + 1e-6 && moved < calendarRound - 1) diagramsDirty = true
    saveIfChanged()
    weather.update((now - epoch) / 1000)
    // Glowmoss: a new Long Night reseeds it; otherwise it steps on wall-clock time, re-sparking dead patches while
    // the night lasts.
    if (site === "pole" && mossField) {
      const night = longNightIndex(time)
      if (mossField.night !== night) {
        mossField.reseed(night)
        mossGL?.upload()
        mossSteppedAt = now
      } else if (mossSteppedAt === null || now - mossSteppedAt >= MOSS_STEP_MS) {
        const progress = longNightProgress(time)
        mossField.step(progress > 0 && progress < 1)
        mossGL?.upload()
        mossSteppedAt = now
      }
      mossFrac = clamp((now - mossSteppedAt) / MOSS_STEP_MS, 0, 1)
    }
    if (site === "pole") {
      const target = eclipseBloomAt(time, location)
      const rate = playbackRate()
      const rising = target > eclipseShown
      const cap = rate !== 0 ? 1000 * (rising ? ECLIPSE_SHOW_IN_DAYS : ECLIPSE_SHOW_OUT_DAYS) / Math.abs(rate) : Infinity
      const tau = Math.max(1, Math.min(rising ? ECLIPSE_SHOW_IN_MS : ECLIPSE_SHOW_OUT_MS, cap))
      eclipseShown += (target - eclipseShown) * (1 - Math.exp(-dt / tau))
      const bloom = newYearBloom(time)
      const bloomTau = Math.max(1, Math.min(bloom > singularShown ? SINGULAR_SHOW_IN_MS : SINGULAR_SHOW_OUT_MS, rate !== 0 ? 1000 * .15 / Math.abs(rate) : Infinity))
      singularShown += (bloom - singularShown) * (1 - Math.exp(-dt / bloomTau))
    } else {
      eclipseShown = 0
      singularShown = 0
    }
    camera.step(dt)
    // One surface frame serves both the GL draw and the overlay. It is computed when either needs it.
    const sized = surface.width > 0 && surface.height > 0
    const f = sized && (glReady() || overlayReady()) ? frameAt(surface.height) : null
    if (f && glReady()) drawFrame(f, localStarMatrix(f))
    // The loading message: hidden once the site is settled; then, once, the other sites' vistas are prepared ahead.
    if (focusing && f && glReady()) {
      focusFrames++
      if (focusFrames === 2) loadTrace.note("loading message painted: heavy compiles may start")
      if (cloud && settled(f)) { focusing = false; hideMessage(); loadTrace.end("settled") }
    }
    if (!focusing && !prefetchStarted && vistaOnGPU === site) startPrefetch()
    drawOverlay(f)
    drawPanels(now)
  }
  raf = requestAnimationFrame(frame)
  cleanups.push(() => cancelAnimationFrame(raf))

  // ---- Loading: the sky, the atlas, the colours and the heightmap, then the workers and GL ----
  const settleLoading = () => startEventsWorker()

  showMessage("labelLoading", true)
  focusing = true
  // Load timings, in the browser console (2026-11-30): what the "Preparing the sky…" wait is spent on.
  loadTrace.begin(`first load (site ${site})`)
  const timing = label => loadTrace.note(label)
  let readyLogged = false
  const logReady = () => { if (!readyLogged && cloud && vistas.has(site)) { readyLogged = true; timing("sky ready (message hidden)") } }
  logReadyHook = logReady
  // The Round's eclipses for every site, baked offline (scripts/lib/eclipse-bake.mjs), for the astrolabe's seeds, disc
  // and pushers. Without them the device simply shows no eclipses.
  if (root.dataset.eclipses) {
    fetch(root.dataset.eclipses)
      .then(response => { if (!response.ok) throw new Error(`Failed to load ${root.dataset.eclipses}`); return response.json() })
      .then(table => { if (!destroyed) astrolabe.setEclipses(decodeEclipseTable(table)) })
      .catch(error => { if (!destroyed) console.error(error) })
  }
  // The giant's cloud maps are baked offline (scripts/lib/clouds-bake.mjs) and load on their own, alongside the rest:
  // the surface draws once they and the GL are in (applySurface).
  Promise.all([fetchPixels(root.dataset.clouds), fetchPixels(root.dataset.lightning)]).then(([colour, lightning]) => {
    if (destroyed) return
    cloud = cloudFromImages(colour, lightning)
    orrery.setEnamel("giant", giantEnamel(cloud))
    timing("cloud images loaded and decoded")
    logReady()
    diagramsDirty = true
    applySurface()
    if (vistas.has(site)) hideMessage()
  }).catch(error => {
    if (destroyed) return
    console.error(error)
    showMessage("labelFailed")
  })
  Promise.all([
    loadSky({ skyUrl: root.dataset.sky, backgroundUrl: root.dataset.background }),
    fetchPixels(root.dataset.starAtlas),
    fetchPixels(root.dataset.colors),
    fetchPixels(root.dataset.heightmap),
    root.dataset.land ? fetchPixels(root.dataset.land).catch(error => { console.error(error); return null }) : null,
    root.dataset.landUse ? fetchPixels(root.dataset.landUse).catch(error => { console.error(error); return null }) : null,
    root.dataset.massif ? fetchPixels(root.dataset.massif).catch(error => { console.error(error); return null }) : null,
    root.dataset.massifFar ? fetchPixels(root.dataset.massifFar).catch(error => { console.error(error); return null }) : null,
    root.dataset.massifRivers ? fetchPixels(root.dataset.massifRivers).catch(error => { console.error(error); return null }) : null,
    root.dataset.massifFarRivers ? fetchPixels(root.dataset.massifFarRivers).catch(error => { console.error(error); return null }) : null,
    root.dataset.wadi ? fetchPixels(root.dataset.wadi).catch(error => { console.error(error); return null }) : null,
    root.dataset.places ? fetch(root.dataset.places)
      .then(response => { if (!response.ok) throw new Error(`Failed to load ${root.dataset.places}`); return response.json() })
      .catch(error => { console.error(error); return null }) : null,
  ]).then(([{ sky, background }, starAtlasImage, colours, heightmap, landImage, landUseImage, massifImage, massifFarImage, riverImage, farRiverImage, wadiImage, places]) => {
    if (destroyed) return
    if (wadiImage) wadiData = decodeWadi(wadiImage.data)
    if (massifImage && massifFarImage && riverImage && farRiverImage) massifData = {
      near: decodeMassifMap(massifImage.data, MASSIF_REACH, "near"), far: decodeMassifMap(massifFarImage.data, MASSIF_FAR_REACH, "far"),
      nearRivers: decodeRiverMap(riverImage.data), farRivers: decodeRiverMap(farRiverImage.data),
    }
    if (landImage) landData = { land: decodeLand(landImage.data), pixels: landImage.data, use: landUseImage?.data ?? null, places }
    timing("sky, star atlas and maps loaded")
    const elevation = decodeHeightmapRG(heightmap.data)
    maps = { width: mapWidth, height: mapHeight, elevation, colors: colours.data }
    itinerary = createItinerary(maps)
    orrery.setEnamel("moon", moonEnamel(maps))
    location = siteLocation(site, maps)
    overlayRenderer = createOverlay()
    cleanups.push(() => overlayRenderer.destroy())
    startWorker(root.dataset.worker, elevation, colours.data)
    startGL(sky, background, starAtlasImage)
    timing("renderers built")
    globe = createGlobe({
      canvas: globeCanvas,
      spots: [...root.querySelectorAll("[data-site]")],
      maps,
      camera: state.cameras.moonGlobe,
      onChange: () => saveIfChanged(),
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

  // A console handle (development: scripted shots and checks without reloading). setDay takes the simulation's absolute
  // day (civil + newYearTotality, as `simDay` in the saved state); setView takes degrees, as the saved state does.
  if (typeof window !== "undefined") {
    const handle = {
      astrolabe, camera,
      setDay: day => astrolabe.setTime(day - newYearTotality),
      setView: view => camera.setView(toRadians(view)),
      site: key => chooseSite(key),
      // The Alsos storm volume's settings (gl/storm-volume.js STORM_VOLUME), live: change a field, see it next frame.
      get stormVolume() { return cloudsGL?.volume },
      // The sunbeams' settings (gl/sun-rays.js SUN_RAYS), live.
      get sunRays() { return sunRaysGL?.settings },
      get synydronHaze() { return SYNYDRON_HAZE },
      get cloudSea() { return cloudSeaGL?.settings },
      skip: devSkip,
    }
    window.observatory = handle
    cleanups.push(() => { if (window.observatory === handle) delete window.observatory })
  }

  // The astrolabe is returned for tests and the browser console (its rate, notch, ring keys and pushers).
  return { destroy, astrolabe }
}

export const Oikoumene = {
  mounted() {
    this.oikoumene = createOikoumene(this.el)
  },
  destroyed() {
    if (this.oikoumene) this.oikoumene.destroy()
  },
}
