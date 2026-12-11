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
import { createFiligree } from "./gl/filigree.js"
import { createEgregore, EGREGORE_RANGE_KM } from "./gl/egregore.js"
import { createItinerary, egregoreFrom } from "./sim/egregore.js"
import { eyeAboveGroundKm } from "./sim/shrine.js"
import { buildLightMap } from "./sim/mist.js"
import { createFogClock, createMistWind } from "./sim/alsos-mist.js"
import { activeWaves, packWaves } from "./sim/waves.js"
import { buildMossPatches, createMossField, longNightIndex, mossNight } from "./sim/moss.js"
import { buildMeadow, kindOpenness, longNightProgress, surgeBloom, eclipseBloomAt, newYearBloom, KIND } from "./sim/flowers.js"
import { fluxTube, auroraIntensity } from "./sim/aurora.js"
import { createSurfaceCamera, siteDefaults } from "./camera.js"
import { createDiagrams } from "./diagrams.js"
import { createGlobe, EGREGORE_TRAIL } from "./gl/globe.js"
import { createTimeBar, createPersistence, createPanelToggles } from "./ui.js"
import { restoreState, serializeState } from "./state.js"
import { giantGround } from "./sim/forest.js"
import { rateFromSlider } from "./timeline.js"
import { rad, clamp } from "./sim/maths.js"
import { newYearTotality, cycle, locationFor, moonFrame, skyAt } from "./sim/core.js"
import { orbitGeometry } from "./sim/orbit-geometry.js"
import { sites, siteOrder } from "./sim/sites.js"
import { decodeHeightmapRG, siteLocation, observerHeightKm, mapWidth, mapHeight, buildFarRing } from "./sim/terrain.js"
import { createWeather, cloudFromImages } from "./sim/weather.js"
import { surfaceFrame } from "./sim/surface-frame.js"
import { createOverlay } from "./overlay.js"

const CONTEXT_OPTIONS = { alpha: false, antialias: false, premultipliedAlpha: false }
const MAX_STEP_MS = 120
// About 97° across on a 16:9 screen (user decision, 2026-11-29).
const INITIAL_FIELD_OF_VIEW = 62 * rad
const NARROW_QUERY = "(max-width: 640px)"
// The diagrams redraw at most this often while nothing else changes: Drakon's weather is wall-clock.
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
  // TEMPORARY (Alsos mist tuning, 2026-12-10): with ?heading in the URL, a corner readout of the view's compass
  // bearing and the Alsos's fog and breeze, so the user can report what they see. Remove when the Alsos work is done.
  const headingReadout = /[?&]heading\b/.test(globalThis.location?.search ?? "") ? document.createElement("div") : null
  let headingShown = 0
  if (headingReadout) {
    headingReadout.style.cssText = "position:absolute;top:8px;left:8px;z-index:50;pointer-events:none;padding:4px 8px;" +
      "font:12px monospace;color:#dde;background:rgba(0,0,0,.55);border-radius:3px;white-space:pre"
    root.appendChild(headingReadout)
    cleanups.push(() => headingReadout.remove())
  }
  const compass = degrees => ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"][Math.round(((degrees % 360) + 360) % 360 / 22.5) % 16]
  function showHeading(mist) {
    const now = performance.now()
    if (now - headingShown < 250) return
    headingShown = now
    const { bearing, altitude, fieldOfView } = camera.state
    const deg = x => x * 180 / Math.PI
    const b = ((deg(bearing) % 360) + 360) % 360
    let text = `looking ${b.toFixed(0)}° ${compass(b)} · ${deg(altitude).toFixed(0)}° up · fov ${deg(fieldOfView).toFixed(0)}°`
    if (mist) {
      const toward = ((deg(Math.atan2(mist.direction[0], mist.direction[1])) % 360) + 360) % 360
      text += `\nfog top ${(mist.level * 1000).toFixed(0)} m · showing ${mist.amount.toFixed(2)} · wind toward ${toward.toFixed(0)}° ${compass(toward)} ${(mist.speed * 1000).toFixed(1)} m/s`
      text += `\nclimate ${mist.climate.name} · spell ${mist.spell.toFixed(2)} · haze ${mist.haze.toFixed(2)} · tone ${mist.tone.toFixed(2)} · floor ${mist.climate.floor.toFixed(2)}${mist.high ? " · HIGH DAY" : ""}`
    }
    headingReadout.textContent = text
  }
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
  // The Egregore's itinerary (sim/egregore.js), once the maps are in (it meanders over land).
  let itinerary = null
  let parkTreesGL = null
  let cityFloorGL = null
  let academyGL = null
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
      showMessage("labelFailed")
      forgetCityRequest()
    }
    // Copies: the main thread keeps `maps` for later phases' visibility tests.
    worker.postMessage({ type: "maps", width: mapWidth, height: mapHeight, elevation: elevation.slice(), colors: colours.slice() })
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
      // The Alsos's near giants stand on their own ground (sim/forest.js); the maps are loaded before the GL starts.
      if (maps) scene.setGiantGround(giantGround(maps))
      // Theoria's far ground past the edge of its view, painted from the map (sim/terrain.js buildFarRing).
      if (maps) scene.setFarRing(buildFarRing("rim", maps))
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
      academyGL = null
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
  const SITE_RENDERERS = {
    pole: ["flowers", "moss", "mist", "treeline", "whiteTower"],
    near: ["cityFloor", "academy", "filigree"],
    far: ["parkTrees"],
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
      else if (name === "cityFloor") {
        made = cityFloorGL = createCityFloor(gl)
        if (cityFloorTexture) cityFloorGL.setTexture(cityFloorTexture)
        if (cityGnosis) cityFloorGL.setGnosis(cityGnosis)
      } else if (name === "academy") made = academyGL = createAcademy(gl)
      // Synydron's bloom filigree: strands traced in the events worker (mostly idle; the vista worker can be busy).
      else if (name === "filigree") made = filigreeGL = createFiligree(gl, { trace: spec => eventsWorker?.postMessage({ type: "filigree", ...spec }) })
      rendererState[name] = "built"
      cleanups.push(() => made.destroy())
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
    timeBar.syncSite(key)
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
    prefetcher.postMessage({ type: "maps", width: mapWidth, height: mapHeight, elevation: maps.elevation.slice(), colors: maps.colors.slice() })
    prefetcher.postMessage({ type: "prefetch", keys: siteOrder.filter(key => key !== site) })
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
      if (destroyed) return
      if (data.type === "filigree") { filigreeGL?.receive(data); return }
      if (data.type === "cityFloor" || data.type === "cityGnosis") { receiveCity(data); return }
      if (data.type !== "events") return
      timeBar.receiveEvents(data.site, data.year, data.events)
    }
    // A throw inside the worker reaches here, not onmessage, and the failed reply never comes. Log it,
    // then release the requested keys so the time bar can ask again.
    eventsWorker.onerror = event => {
      console.error(event?.error ?? event)
      timeBar.forgetPendingEvents()
      forgetCityRequest()
    }
    for (const [siteKey, year] of queuedEvents.splice(0)) sendEvents(siteKey, year)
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
    // Heavy compiles wait until a loading message has painted (two frames).
    const allowCompile = !focusing || focusFrames >= 2
    if (allowCompile) buildSiteRenderers(site)
    // The Alsos's fog through the day (sim/alsos-mist.js), from the simulation clock.
    const fog = site === "alsos" ? alsosFog(time) : null
    const mist = fog ? { ...fog, ...alsosWind(weather.seconds, fog.climate) } : null
    if (headingReadout) showHeading(mist)
    if (surfaceReady()) sceneGL.draw(f, weather, { time, width, height, aurora, allowCompile, mist })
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
    if (surfaceReady() && whiteTowerGL) whiteTowerGL.draw(f, { site, width, height, lights: f.floralNight, seconds: weather.seconds, allowCompile })
    // The treeline on the horizon, after the mist (which otherwise thickens over it from the distant ground behind), over
    // the sky, terrain and aurora; the New Year's blooms and the tower are in front of it.
    if (surfaceReady() && treelineGL) treelineGL.draw(f, { site, seconds: weather.seconds, width, height, cityLights: whiteTowerGL?.drawing ? f.floralNight : 0 })
    // The New Year's blooms after the mist: they cut through it.
    if (flowersOn && open[KIND.SINGULAR] > 0) flowersGL.draw({ ...flowerFrame, onlyKind: KIND.SINGULAR })
    // The Teratourgeion's park trees (meshes; only the tower stands in front of them).
    if (surfaceReady() && parkTreesGL) parkTreesGL.draw(f, { site, width, height })
    // Synydron's city floor (a mesh; nothing stands between it and the floating gallery).
    // (The academy's shadow map first: the floor reads it.)
    if (surfaceReady() && academyGL) academyGL.prepare(f, { site, width, height, eye: vistas.get(site)?.eye })
    // The filigree's drain (its arrivals so far) for the floor and the academy.
    const drain = site === "near" && filigreeGL ? filigreeGL.drain() : null
    if (surfaceReady() && cityFloorGL) cityFloorGL.draw(f, { site, width, height, eye: vistas.get(site)?.eye, shadow: academyGL?.bindShadow, seconds: weather.seconds, drain })
    // Its academy on the floor (a mesh, with the depth buffer).
    if (surfaceReady() && academyGL) academyGL.draw(f, { site, width, height, eye: vistas.get(site)?.eye, seconds: weather.seconds, drain })
    // The bloom filigree above its rooftops (straight after the academy, whose depth hides what is behind its towers).
    if (surfaceReady() && filigreeGL) filigreeGL.draw(f, { site, width, height, eye: vistas.get(site)?.eye, seconds: weather.seconds, time })
    // The tower last: the nearest thing to the observer and solid, so it covers everything behind it.
    if (surfaceReady() && shrineGL) shrineGL.draw(f, { site, width, height })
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
    // The Egregore on the globe: where it is, and a trail of where it has been (a day apart).
    const egregore = itinerary ? {
      vector: itinerary.at(time).vector,
      trail: Array.from({ length: EGREGORE_TRAIL }, (_, k) => itinerary.at(time - k).vector),
    } : null
    globe?.draw({ time, frame: bodyFrame, siteKey: site, tube, aurora, now, egregore })
  }

  // ---- Loop: one rAF per display frame, no throttle. The time bar and saves run without GL. ----
  function frame(now) {
    frameNow = now
    raf = requestAnimationFrame(frame)
    loadTrace.frame(now)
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
      const cap = rate > 0 ? 1000 * (rising ? ECLIPSE_SHOW_IN_DAYS : ECLIPSE_SHOW_OUT_DAYS) / rate : Infinity
      const tau = Math.max(1, Math.min(rising ? ECLIPSE_SHOW_IN_MS : ECLIPSE_SHOW_OUT_MS, cap))
      eclipseShown += (target - eclipseShown) * (1 - Math.exp(-dt / tau))
      const bloom = newYearBloom(time)
      const bloomTau = Math.max(1, Math.min(bloom > singularShown ? SINGULAR_SHOW_IN_MS : SINGULAR_SHOW_OUT_MS, rate > 0 ? 1000 * .15 / rate : Infinity))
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
  const settleLoading = () => {
    loadState = maps ? "ready" : "failed"
    startEventsWorker()
  }

  showMessage("labelLoading", true)
  focusing = true
  // Load timings, in the browser console (2026-11-30): what the "Preparing the sky…" wait is spent on.
  loadTrace.begin(`first load (site ${site})`)
  const timing = label => loadTrace.note(label)
  let readyLogged = false
  const logReady = () => { if (!readyLogged && cloud && vistas.has(site)) { readyLogged = true; timing("sky ready (message hidden)") } }
  logReadyHook = logReady
  // The giant's cloud maps are baked offline (scripts/lib/clouds-bake.mjs) and load on their own, alongside the rest:
  // the surface draws once they and the GL are in (applySurface).
  Promise.all([fetchPixels(root.dataset.clouds), fetchPixels(root.dataset.lightning)]).then(([colour, lightning]) => {
    if (destroyed) return
    cloud = cloudFromImages(colour, lightning)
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
  ]).then(([{ sky, background }, starAtlasImage, colours, heightmap]) => {
    if (destroyed) return
    timing("sky, star atlas and maps loaded")
    const elevation = decodeHeightmapRG(heightmap.data)
    maps = { width: mapWidth, height: mapHeight, elevation, colors: colours.data }
    itinerary = createItinerary(maps)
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
