# Oikoumene Observatory Implementation Plan — Phase 2: Simulation maths

**Goal:** The handoff's simulation runs as pure, DOM-free ES modules and matches the reference fixture.

**Architecture:** Port by verbatim copy of handoff line ranges into `assets/js/oikoumene/sim/`, changing only module boundaries (imports/exports) and replacing reads of handoff globals with parameters. Source order inside `core.js` is preserved because the handoff relies on declaration order (e.g. `solarOrbitAt` reads `newYearTotality`, defined later).

**Tech Stack:** Plain ES modules (explicit `.js` import extensions), Node 24 `node:test` + `node:assert/strict`.

**Scope:** Phase 2 of 8 from docs/design-plans/2026-11-28-oikoumene-observatory.md

**Codebase verified:** 2026-11-28

**Git:** Do NOT run any git commands. The user handles all git. "Commit" lines are notes for the user only.

**Reference:** `docs/reference/oikoumene/world-that-was.html` (all line numbers below refer to it), and `docs/implementation-plans/2026-11-28-oikoumene-observatory/handoff-map.md` (§2 signatures and globals read, §3 constants, §4 fixture provenance, §6 terrain, §7 sites).

**Investigation facts this phase relies on:**
- Handoff lines 123–411 evaluate in Node with no DOM and reproduce every fixture field to ≤ 5e-9 and all date/clock strings exactly.
- Fixture fields come from `skyAt(t, locationFor(lat, lon, heightKm))`; azimuth is `az()` (clockwise from north), altitude `alt()`, upper limb `alt(giant) + radius` (unclamped), illuminated fraction `phase`, disc coverage `coverage`, civil day `t − newYearTotality`.
- Theoria Hypsiste observes from 8.36 km (`theoriaHeight()/1000`, from terrain). The fixture records `observerHeightKm`; tests pass it as data. At height 0 the rim sample fails by 0.003°.
- The fixture gives tolerances only for angles (`anglesDeg`) and disc coverage. This plan uses 1e-6 for illuminated fraction and 1e-9 for civil day; strings must be equal.
- The surface-colours PNG is the handoff's final `shadeTerrain(...).colors` output; it is used as `colors` directly. Never run `shadeTerrain` colour logic on it.
- Deferred to the phase that consumes them: weather/cloud map (Phase 4), `orbitGeometry`, `surfaceLight`, terrain hillshade (Phase 7), timeline/rate maths (Phase 5).

---

## Acceptance Criteria Coverage

This phase implements and tests:

### oikoumene-observatory.AC4: Simulation maths (all fixture samples in `reference-state.json`)
- **oikoumene-observatory.AC4.1 Success [auto]:** Sun azimuth and altitude within 1e-4°.
- **oikoumene-observatory.AC4.2 Success [auto]:** Drakon azimuth, centre altitude, upper-limb altitude, angular radius and illuminated fraction within the fixture tolerances.
- **oikoumene-observatory.AC4.3 Success [auto]:** Solar disc covered fraction within 1e-4.
- **oikoumene-observatory.AC4.4 Success [auto]:** Civil day, date string and clock string match exactly.

---

## Porting rules (all tasks in this and later phases)

- Copy code verbatim; do not "improve" maths, reorder statements, or rename internals. Diffs against the handoff must be limited to `export`/`import` and the parameterisations listed per task.
- No `document`, `window`, `Image`, canvas, `performance`, or `Date` anywhere in `assets/js/oikoumene/sim/`.
- Keep the handoff's identifiers, including `starAt`, which returns the **sun** direction (add a one-line comment saying so).
- Every relative import uses an explicit `.js` extension.

<!-- START_SUBCOMPONENT_A (tasks 1-4) -->
<!-- START_TASK_1 -->
### Task 1: `sim/maths.js` — shared helpers

**Verifies:** None directly (exercised by Task 4)

**Files:**
- Create: `assets/js/oikoumene/sim/maths.js`

**Implementation:** Copy handoff lines 123–124 (`tau`, `rad`), 147–155 (`wrap, clamp, dot, cross, unit, angle, alt, az, point`), 504–508 (`smooth`, `mix`) and 510–523 (`hash`, `noise`, `cloud`). Export all sixteen. Define `const sin = Math.sin, cos = Math.cos, exp = Math.exp, hypot = Math.hypot` (line 509) locally if needed, but do not export them; other modules that use these aliases declare the same line locally.

**Verification:**
Run: `cd assets && node -e "import('./js/oikoumene/sim/maths.js').then(m=>console.log(Object.keys(m).length))"`
Expected: `16`

**Commit:** user handles git.
<!-- END_TASK_1 -->

<!-- START_TASK_2 -->
### Task 2: `sim/core.js` — orbits, sky, eclipse search

**Verifies:** None directly (exercised by Task 4)

**Files:**
- Create: `assets/js/oikoumene/sim/core.js`

**Implementation:** `import { tau, rad, wrap, clamp, dot, cross, unit, alt, az } from "./maths.js"`. Then copy, in this order and verbatim:
- lines 125–146 (constants `tilt` … `calendarRound`)
- lines 181–377 (`locationFor` through `eclipseEvents`), skipping nothing in that range.

Lines 156–179 (sites and mutable UI state) are NOT copied here.

Export the constants `tilt, eccentricity, spinLean, solarYear, solarEccentricity, eclipseYear, earthHoursPerDay, sunRadius, giantRadius, moonRadius, distance, noonOffset, calendarRound, epochLongitude`, and the functions/values `locationFor, meanSeasonLongitude, solarOrbitAt, seasonalLongitude, sunInOrbitPlane, moonFrame, starAt, covered, giantAt, skyAt, referenceSite, globalView, closestConjunction, newYearTotality, cycle, nodeAngles, visibleNear, eclipseSeasons, eclipseEvents`.

If importing the module throws a `ReferenceError`, the missing name is a `maths.js` helper: add it to the import; never redefine it.

**Verification:**
Run: `cd assets && node -e "import('./js/oikoumene/sim/core.js').then(m=>console.log(m.newYearTotality))"`
Expected: `0.47970675271565`

**Commit:** user handles git.
<!-- END_TASK_2 -->

<!-- START_TASK_3 -->
### Task 3: `sim/calendar.js` and `sim/sites.js`

**Verifies:** None directly (exercised by Task 4)

**Files:**
- Create: `assets/js/oikoumene/sim/calendar.js`
- Create: `assets/js/oikoumene/sim/sites.js`

**calendar.js:** import `calendarRound, solarYear, eclipseYear, newYearTotality` from `./core.js` and `clamp` from `./maths.js`; copy lines 379–411 (`eclipseSigns`, `solarMonths`, `yearDirections`, `yearEndDays`, `monthLength`, `formatDate`). Export `formatDate`, `monthLength` and the four name tables. Add the expression from handoff line 472 as:

```js
// Civil days since the Eclipse New Year epoch, clamped to one calendar round.
export const civilDayAt = time => clamp(time - newYearTotality, 0, calendarRound)
```

**sites.js:** copy lines 156–166 (`theoriaSummit`, `groundReliefScale`, `sites`, `teratourgeionSummit`) and 813–819 (`surfaceTerrainStyles`). Add:

```js
// Globe/DOM order used by the handoff's site buttons and the template.
export const siteOrder = ["near", "pole", "rim", "far", "alsos"]
export const defaultSite = "near"
```

Export everything.

**Verification:**
Run: `cd assets && node -e "import('./js/oikoumene/sim/calendar.js').then(m=>console.log(m.formatDate(0)))"`
Expected: `{ date: 'Warp-and-Weft 1 Pachnon, Sunwise 1:1', clock: '00:00' }`

**Commit:** user handles git.
<!-- END_TASK_3 -->

<!-- START_TASK_4 -->
### Task 4: Fixture tests

**Verifies:** oikoumene-observatory.AC4.1, oikoumene-observatory.AC4.2, oikoumene-observatory.AC4.3, oikoumene-observatory.AC4.4

**Files:**
- Test: `assets/test/oikoumene/sim.test.mjs` (unit, `node:test` + `node:assert/strict`)

**Testing:** Load the fixture with `JSON.parse(readFileSync(new URL("../../../docs/reference/oikoumene/reference/reference-state.json", import.meta.url)))`. Read tolerances from `fixture.tolerance.anglesDeg` and `fixture.tolerance.discCoveredFraction` (do not hard-code them); use 1e-6 for illuminated fraction and 1e-9 for civil day. One `test` per sample, named by `sample.label`. For each sample: `where = locationFor(lat, lon, sample.observerHeightKm)`, using `(0, 0)` when `siteKey === "reference"` and `sites[siteKey]` otherwise; `r = skyAt(sample.simulationDay, where)`; convert radians to degrees with `/ rad`.
- AC4.1: `az(r.sun)` vs `sun.azimuthDeg`, `alt(r.sun)` vs `sun.altitudeDeg`.
- AC4.2: `az(r.giant)` vs `drakon.azimuthDeg`; `alt(r.giant)` vs `centerAltitudeDeg`; `alt(r.giant) + r.radius` vs `upperLimbAltitudeDeg`; `r.radius` vs `angularRadiusDeg`; `r.phase` vs `illuminatedFraction`.
- AC4.3: `r.coverage` vs `solarDiscCoveredFraction`.
- AC4.4: `civilDayAt(sample.simulationDay)` vs `sample.civilDay`; `formatDate(civil).date` and `.clock` with `assert.equal`.
- Azimuth comparisons must use the wrapped difference (so 359.99999° vs 0.00001° passes).
- Also assert: `newYearTotality` equals `fixture.calendar.newYearTotalitySimulationDay` within 1e-12; `calendarRound === fixture.calendar.daysPerRound`; `solarYear` and `eclipseYear` equal the fixture's `daysPerSolarYear`/`daysPerEclipseYear`; for each key in `fixture.sites`, `sites[key]` has the same `name`, `lat`, `lon`, `azimuth`, `elevation`.

**Verification:**
Run: `npm test --prefix assets`
Expected: all tests pass.

**Commit:** user handles git (`feat: oikoumene simulation maths`).
<!-- END_TASK_4 -->
<!-- END_SUBCOMPONENT_A -->

<!-- START_SUBCOMPONENT_B (tasks 5-6) -->
<!-- START_TASK_5 -->
### Task 5: `sim/terrain.js` — map decoding, sampler, vista; `sim/index.js`

**Verifies:** None directly (exercised by Task 6)

**Files:**
- Create: `assets/js/oikoumene/sim/terrain.js`
- Create: `assets/js/oikoumene/sim/index.js`

**Implementation:** A `maps` object replaces the handoff's terrain globals:

```js
// maps = { width: 1440, height: 720,
//          elevation: Float32Array (metres; sea negative),
//          colors: Uint8ClampedArray (RGBA, the surface-colors PNG as-is) }
```

Add at the top of `terrain.js`:

```js
export const mapWidth = 1440, mapHeight = 720

// heightmap-rg.png (baked in Phase 3) stores the handoff's 16-bit sample as
// R = high byte, G = low byte. Elevation in metres is (sample - 32768) / 2.
// channels = 4 for browser getImageData (RGBA); Node's readPNG of the RGB file gives 3.
export function decodeHeightmapRG(data, width = mapWidth, height = mapHeight, channels = 4) {
  const elevation = new Float32Array(width * height)
  for (let i = 0; i < elevation.length; i++) {
    elevation[i] = (((data[i * channels] << 8) | data[i * channels + 1]) - 32768) / 2
  }
  return elevation
}
```

Port lines 2438–2442 as `export function theoriaHeight(maps)`, replacing `mapWidth`, `mapHeight`, `terrainElevation` with `maps.width`, `maps.height`, `maps.elevation`. Then add:

```js
// Only Theoria Hypsiste observes from its real station altitude (handoff line 494).
export const observerHeightKm = (key, maps) => (key === "rim" ? theoriaHeight(maps) / 1000 : 0)

export const siteLocation = (key, maps) =>
  locationFor(sites[key].lat, sites[key].lon, observerHeightKm(key, maps))
```

Copy `makeTerrainSampler` (lines 821–901) as `export function makeTerrainSampler(key, maps)`: replace `terrainElevation` → `maps.elevation`, `mapWidth` → `maps.width`, `mapHeight` → `maps.height`. Nothing else changes.

Copy `buildSurfaceVista` (lines 906–967) as `export function buildSurfaceVista(key, maps)`: its first line becomes `const sampleTerrain = makeTerrainSampler(key, maps)`; replace each `terrain.colors` with `maps.colors`. Do not copy the `surfaceVistas` cache (line 905): callers cache vistas themselves.

Copy `surfaceVistaSample` (lines 969–975) unchanged and export it.

Declare `const sin = Math.sin, cos = Math.cos, exp = Math.exp` locally. Imports: the needed helpers from `./maths.js` (`tau, rad, wrap, clamp, unit, smooth, mix, noise, cloud`), `moonRadius, locationFor` from `./core.js`, `sites, surfaceTerrainStyles, groundReliefScale, theoriaSummit` from `./sites.js`.

`sim/index.js`:

```js
export * from "./maths.js"
export * from "./core.js"
export * from "./calendar.js"
export * from "./sites.js"
export * from "./terrain.js"
```

**Commit:** user handles git.
<!-- END_TASK_5 -->

<!-- START_TASK_6 -->
### Task 6: Terrain smoke test (structural only)

**Verifies:** None (no AC covers terrain; the user verifies rendering visually in Phase 4). This test only proves the terrain modules run DOM-free on supplied data and return the documented shapes.

**Files:**
- Test: `assets/test/oikoumene/terrain.test.mjs` (unit)

**Testing:** Build synthetic maps: `flatMaps` = 1440×720, every elevation 100 m, every colour RGBA `(120,120,120,255)`; `summitMaps` = a copy with the Theoria summit cell (index computed the same way as `theoriaHeight`) set to 8360. Assert:
- `decodeHeightmapRG` on a 3-pixel RGBA buffer maps bytes `(0x80,0x00)` → 0, `(0xC1,0x50)` → 8360, `(0x00,0x00)` → −16384 (pass `width = 3, height = 1`); the same bytes in a 3-pixel RGB buffer with `channels = 3` decode identically.
- `theoriaHeight(summitMaps) === 8360`; `observerHeightKm("rim", summitMaps)` is 8.36; `observerHeightKm("near", summitMaps)` is 0; `siteLocation("rim", summitMaps).height` is 8.36.
- `buildSurfaceVista("near", flatMaps)` returns `columns === 1536`, `rows === 596`, `depths.length === 1536*596`, `colors.length === normals.length === 1536*596*3`, `material.length === 1536*596`; at least one depth in row 0 is > 0; `surfaceVistaSample(0, 1, 1.5, vista) === -1`.
- Importing `../../js/oikoumene/sim/index.js` succeeds while `globalThis.document` and `globalThis.window` are undefined.

**Verification:**
Run: `npm test --prefix assets`
Expected: all tests pass (the vista build takes ~1–2 s).

Run: `mix assets.build`
Expected: succeeds (the hook does not import `sim/` yet; this confirms nothing else broke).

**Commit:** user handles git (`feat: oikoumene terrain sampler and vista`).
<!-- END_TASK_6 -->
<!-- END_SUBCOMPONENT_B -->
