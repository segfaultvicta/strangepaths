# Oikoumene Observatory Implementation Plan — Phase 5: Time bar, sites and persistence

**Goal:** The user can drive simulation time and observation site from the time bar, and the page remembers its state across reloads.

**Architecture:** Pure, tested modules hold the timeline maths (`timeline.js`) and saved-state validation (`state.js`). `ui.js` binds them to the Phase 1 template elements: a close port of the handoff's time-bar DOM code. Eclipse-event searches (≈ 88 ms per year per site) run in a second instance of the Phase 4 worker script, so site switches and zooming never stall the page. Seasons (≈ 2 ms per year) stay on the main thread.

**Tech Stack:** Plain ES modules, DOM, `localStorage`, Web Worker, `node:test`, Phoenix LiveViewTest.

**Scope:** Phase 5 of 8 from docs/design-plans/2026-11-28-oikoumene-observatory.md

**Codebase verified:** 2026-11-28

**Git:** Do NOT run any git commands. The user handles all git. "Commit" lines are notes for the user only.

**Test DB:** prefix every `mix test` with `PGPASSWORD=1zc3edg5`.

**Reference:** handoff `docs/reference/oikoumene/world-that-was.html` lines 413–500 (timeline, readings, `setTime`, `chooseSite`) and 1323–1402 (playback, speed, zoom, scrub keys, click-to-snap); `handoff-map.md` §9.

**Decisions recorded for this phase (approved 2026-11-28):**
- Eclipse events are computed in a dedicated worker instance, not on the main thread.
- Saved `rate` and `zoom` are slider positions (0–1). The saved view is in degrees. Each saved field falls back to its default independently.
- Panels default to collapsed below 640 px only when nothing is saved. Saved panel choices always win. (Phase 7 shows/hides panels; this phase only stores the value.)
- Switching site keeps the simulation time and resets the camera to the site's default view (handoff `chooseSite`, lines 491–500).
- The speed and zoom readouts ("0 · Paused", "2 hours/sec", "Full round · 52 years") are number formatting, written by JS as in the handoff (Phase 1 label rule exemption).

---

## Acceptance Criteria Coverage

This phase implements and tests:

### oikoumene-observatory.AC1: Page and layout
- **oikoumene-observatory.AC1.4 Success [auto + user]:** The time bar (date, clock, scrubber, Speed, Zoom, site selector, toggles) is always visible at bottom-centre; arrow keys scrub and Page Up/Down jump between Eclipse New Years.

### oikoumene-observatory.AC5: State and persistence
- **oikoumene-observatory.AC5.1 Success [user]:** Site, time, rate, zoom, view, panel toggles, panel cameras and the near-side toggle survive a reload.
- **oikoumene-observatory.AC5.2 Failure [auto]:** Malformed, missing or out-of-range saved state falls back to defaults without throwing (pure `restoreState`).
- **oikoumene-observatory.AC5.3 Success [user]:** Switching site keeps the simulation time.
- **oikoumene-observatory.AC5.4 Success [user]:** A saved non-zero playback rate resumes on return.

(AC5.1: panel toggles are stored from this phase on; panel cameras and the near-side toggle are added to the saved state in Phase 7, and the user verifies those after Phase 7.)

---

<!-- START_SUBCOMPONENT_A (tasks 1-3) -->
<!-- START_TASK_1 -->
### Task 1: `timeline.js` — pure timeline maths

**Verifies:** None directly (tested in Task 3)

**Files:**
- Create: `assets/js/oikoumene/timeline.js`

**Implementation:** Import `calendarRound, solarYear, eclipseYear` from `./sim/core.js` and `clamp` from `./sim/maths.js`. Port the handoff's expressions verbatim into pure functions:

```js
export const rateCurveScale = .015                    // handoff line 417
export const fastestRate = 12                         // line 418, days per second

// Exponential response with a true zero at the left end (lines 1337–1339).
export const rateFromSlider = s =>
  s === 1 ? fastestRate : rateCurveScale * Math.expm1(s * Math.log1p(fastestRate / rateCurveScale))

export function rateLabel(rate) { /* lines 1340–1347, returns the text */ }

export const spanFromZoom = z => calendarRound ** (1 - z)            // line 1364
export const zoomFromSpan = span => 1 - Math.log(span) / Math.log(calendarRound)   // line 1362
export function zoomLabel(span) { /* lines 1356–1358, returns the text */ }

export const centerWindow = (day, span) => clamp(day - span / 2, 0, calendarRound - span)  // lines 467–469

export const isNewYear = civil => Math.abs(civil - Math.round(civil / eclipseYear) * eclipseYear) < 1e-8  // line 480

// Scrub keyboard target in civil days, or null for keys the scrubber ignores (lines 1373–1385).
export function scrubKeyTarget(key, { day, shiftKey, windowStart, windowSpan, trackWidth }) { ... }

// Click-to-snap to an Eclipse New Year mark within 5 px (lines 1393–1402); null if no snap.
export function newYearSnap(clickDay, { windowStart, windowSpan, trackWidth }) { ... }
```

**Commit:** user handles git.
<!-- END_TASK_1 -->

<!-- START_TASK_2 -->
### Task 2: `state.js` — saved-state defaults and validation

**Verifies:** None directly (tested in Task 3)

**Files:**
- Create: `assets/js/oikoumene/state.js`

**Implementation:** Pure; it never touches `localStorage`. Import `newYearTotality, cycle` from `./sim/core.js`, `sites, siteOrder, defaultSite` from `./sim/sites.js`, and `zoomFromSpan` from `./timeline.js`.

```js
export const STORAGE_KEY = "oikoumene-observatory"

export function defaultState({ narrow = false } = {}) {
  const site = sites[defaultSite]
  return {
    panels: { eschara: !narrow, drakon: !narrow, oikoumene: !narrow },
    site: defaultSite,
    simDay: newYearTotality,                       // simulation time in days (handoff `elapsed`)
    rate: 0,                                       // Speed slider position, 0..1
    zoom: zoomFromSpan(365),                       // timeline Zoom slider position, 0..1
    view: { bearing: site.azimuth, altitude: site.elevation, fieldOfView: 90 },  // degrees
  }
}

// raw is the string read from localStorage (or null/undefined). Never throws.
export function restoreState(raw, { narrow = false } = {}) { ... }

export const serializeState = state => JSON.stringify(state)
```

`restoreState` rules:
- Parse `raw` with `JSON.parse` inside `try/catch`. On a parse failure, `null`, a non-object or an array, return `defaultState({ narrow })`.
- Otherwise build the result field by field, using the default for any field that fails its check:
  - `site` must be a string in `siteOrder`.
  - `simDay` must be a finite number; clamp it to `[newYearTotality, cycle]`.
  - `rate` and `zoom` must be finite numbers in `[0, 1]`.
  - `view.bearing` must be finite; wrap it to `[0, 360)`.
  - `view.altitude` must be finite and in `[−89.9, 89.9]`.
  - `view.fieldOfView` must be finite and in `[20, 120]`.
  - Each of `panels.eschara`, `panels.drakon`, `panels.oikoumene` must be strictly `true` or `false`. Otherwise use `!narrow`.
- If `view` is missing or not an object, use the restored site's default `azimuth`/`elevation` and 90.

**Commit:** user handles git.
<!-- END_TASK_2 -->

<!-- START_TASK_3 -->
### Task 3: Tests for state and timeline maths

**Verifies:** oikoumene-observatory.AC5.2, oikoumene-observatory.AC1.4 (automated half: keyboard targets)

**Files:**
- Test: `assets/test/oikoumene/state.test.mjs` (unit)
- Test: `assets/test/oikoumene/timeline.test.mjs` (unit)

**Testing:**
- AC5.2:
  - `restoreState` with `undefined`, `null`, `""`, `"{"`, `"null"`, `"[]"`, `"42"` and `"\"text\""` returns a value deep-equal to `defaultState()` and does not throw.
  - With a wrong-type field (e.g. `rate: "fast"`), an out-of-range field (`simDay: -5` clamps; `view.fieldOfView: 500` falls back to 90; `rate: 2` falls back to 0) and an unknown `site: "moon"`, each bad field takes its default while valid sibling fields are kept.
  - `narrow: true` with no saved state gives all panels `false`. `narrow: true` with saved panels returns the saved panels.
  - Round trip: `restoreState(serializeState(s))` deep-equals `s` for a valid non-default `s`.
- AC1.4 (automated half):
  - `scrubKeyTarget("PageDown", { day: 10, … })` is 260 and `("PageUp", { day: 300 })` is 260.
  - From exactly 260, PageDown gives 520 and PageUp gives 0. The same holds at 260 ± 5e-9.
  - An arrow step is `max(windowSpan / max(100, trackWidth), 1/1440)`. With `shiftKey`, the step is exactly `1/1440`.
  - Home/End return `windowStart` / `windowStart + windowSpan`.
  - An unrelated key returns `null`.
- Also: `rateFromSlider(0) === 0`, `rateFromSlider(1) === 12`; `spanFromZoom(zoomFromSpan(365))` is within 1e-9 of 365; `rateLabel(0) === "0 · Paused"`.

**Verification:** `npm test --prefix assets`. Expected: all pass.

**Commit:** user handles git (`feat: oikoumene state and timeline maths`).
<!-- END_TASK_3 -->
<!-- END_SUBCOMPONENT_A -->

<!-- START_TASK_4 -->
### Task 4: Eclipse events in the worker

**Verifies:** None directly (user-visible in Task 8 checks)

**Files:**
- Modify: `assets/js/oikoumene/worker.js` (add a message type)

**Implementation:** Add the import `import { eclipseEvents, locationFor } from "./sim/core.js"` and the branch:

```js
  } else if (data.type === "events") {
    // Observer location is sent as numbers because functions cannot cross postMessage.
    const where = locationFor(data.lat, data.lon, data.height)
    self.postMessage({ type: "events", site: data.site, year: data.year, events: eclipseEvents(data.year, where) })
  }
```

`index.js` (Task 7) creates a **second** `Worker` from the same `root.dataset.worker` URL, used only for events. A 1–2 s vista build in the first worker can therefore never delay timeline marks.

**Commit:** user handles git.
<!-- END_TASK_4 -->

<!-- START_TASK_5 -->
### Task 5: `ui.js` — time bar and site selector

**Verifies:** None directly (user checks in Task 8; markup tested in Task 7)

**Files:**
- Create: `assets/js/oikoumene/ui.js`

**Implementation:** `createTimeBar(root, callbacks)` binds the Phase 1 elements (`[data-calendar-date]`, `[data-calendar-clock]`, `[data-track]`, `[data-scrub]`, `[data-rate]`, `[data-rate-value]`, `[data-zoom]`, `[data-zoom-value]`, `[data-site-select]`, `[data-site]`).
- `callbacks`: `{ getTime(), seek(simTime), getSiteKey(), onRate(slider), onZoom(slider), onSite(key), requestEvents(site, year) }`.
- Returns `{ update(), setRateSlider(s), setZoomSlider(z), syncSite(key), receiveEvents(site, year, events), destroy() }`.

Port, against these elements and the Task 1 functions:
- **`update()`** (handoff `updateReadings`, lines 471–484, minus `drawOrbits`):
  - Compute the civil day with `civilDayAt(getTime())` and `formatDate`.
  - Set the date and clock `textContent` only when the string changed.
  - Re-centre the window when the civil day leaves it.
  - Set the scrub value.
  - Set `aria-valuetext` to `date + ", " + clock`, plus `scrub.dataset.labelNewYear` when `isNewYear`.
  - Call `renderTimeline()`.
- **`renderTimeline()`** (lines 420–465):
  - Same thresholds and cache key (`start`, `span`, `width`, `site`), and the same mark class names `season`, `event`, `event visible`, `yearmark`. These are styled under `.oikoumene-track` (Phase 1).
  - Seasons are computed in place with `eclipseSeasons(year)` and cached by year.
  - Events come from a `Map` keyed `site + ":" + year`. If a key is missing, call `requestEvents(site, year)` once (track pending keys in a `Set`) and draw nothing for that year yet.
  - `receiveEvents` stores the result, clears the pending entry, invalidates the render cache and re-renders.
- **Speed** (lines 1335–1353): on `input`, compute `rate = rateFromSlider`, write `rateLabel` into the output and `aria-valuetext`, then call `onRate(slider)`.
- **Zoom** (lines 1355–1369): on `input`, set `windowSpan = spanFromZoom`, re-centre on the current civil day, write `zoomLabel` into the output and `aria-valuetext` (`+ " in view"`), call `onZoom`, and re-render.
- **Scrub:**
  - `input` → `seek(newYearTotality + windowStart + value·windowSpan)`.
  - `keydown` → `scrubKeyTarget`; if not null, `preventDefault` and `seek(newYearTotality + target)`.
  - `pointerdown`/`pointercancel`/`pointerup` click-to-snap via `newYearSnap`; if not null, `seek(newYearTotality + day)`.
  - Note the units: `scrubKeyTarget`, `newYearSnap`, `windowStart` and `windowSpan` are in **civil days**, while `callbacks.seek` takes **simulation time**. In the handoff, `seek(day)` adds `newYearTotality` itself (lines 1330–1333); here every call site adds it.
  - Every seek pauses playback. The callback owner sets the rate to 0, and `setRateSlider(0)` updates the slider and label.
- **Site select:** on `change`, call `onSite(select.value)`. `syncSite(key)` sets `select.value = key` and `aria-pressed` on every `[data-site]` button (`"true"`/`"false"`). Clicking a `[data-site]` button calls `onSite(button.dataset.site)`. The globe spots are positioned in Phase 7, but the click binding lives here.
- **`destroy()`** removes every listener.

**Commit:** user handles git.
<!-- END_TASK_5 -->

<!-- START_TASK_6 -->
### Task 6: Persistence binding

**Verifies:** None directly (AC5.1 and AC5.4 checked by the user in Task 8)

**Files:**
- Modify: `assets/js/oikoumene/ui.js` (add an export)

**Implementation:**

```js
export function createPersistence(storage = safeStorage()) {
  let pending = null, timer = null
  const flush = () => { if (pending !== null) { storage.write(pending); pending = null } clearTimeout(timer); timer = null }
  const onPageHide = () => flush()
  window.addEventListener("pagehide", onPageHide)
  return {
    read: () => storage.read(),
    save(state) { pending = serializeState(state); if (!timer) timer = setTimeout(flush, 2000) },
    destroy() { window.removeEventListener("pagehide", onPageHide); flush() },
  }
}
```

`safeStorage()` wraps `localStorage.getItem`/`setItem` on `STORAGE_KEY`, each in `try/catch`. When storage is blocked or full, `read` returns `null` and `write` does nothing.

**Commit:** user handles git.
<!-- END_TASK_6 -->

<!-- START_TASK_7 -->
### Task 7: Wire time, site and persistence into `index.js`

**Verifies:** None directly (user checks in Task 8)

**Files:**
- Modify: `assets/js/oikoumene/index.js`

**Implementation:** Replace Phase 4's fixed state:

1. **Restore state.**
   - `narrow = window.matchMedia("(max-width: 640px)").matches`;
   - `persistence = createPersistence()`;
   - `state = restoreState(persistence.read(), { narrow })`.

   `time = state.simDay` and `site = state.site`. Call `camera.setView(state.view)`, converting degrees to radians. `state.panels` is kept and saved; Phase 7 applies it.
2. **Time bar.** `timeBar = createTimeBar(root, {...})`, then `timeBar.setRateSlider(state.rate)` and `timeBar.setZoomSlider(state.zoom)`. A saved non-zero rate resumes playback (AC5.4). The callbacks:
   - `seek(t)`: set the rate to 0 and call `timeBar.setRateSlider(0)`, then `time = clamp(t, newYearTotality, cycle)`.
   - `onRate(s)`: `rate = rateFromSlider(s)`. If `rate > 0 && time === cycle`, set `time = newYearTotality` (handoff line 1350).
   - `onZoom(z)`: store `z`.
   - `onSite(key)`: call `chooseSite(key)`.
   - `requestEvents(siteKey, year)`: post `{ type: "events", site: siteKey, year, lat: sites[siteKey].lat, lon: sites[siteKey].lon, height: observerHeightKm(siteKey, maps) }` to the events worker. While `maps` (needed for the rim height) is still loading, queue the request and send it after loading. If loading failed, send it with height 0.
3. **`chooseSite(key)`.**
   - Set `site = key` and `location = maps ? siteLocation(key, maps) : locationFor(sites[key].lat, sites[key].lon, 0)` (the rim's height needs the heightmap; Phase 4 recomputes `location` when `maps` arrives).
   - At mount, the restored site (including `rim`) gets only the location rule above, a vista request, and `timeBar.syncSite(key)`. Do **not** call `chooseSite` or `camera.reset` at mount: that would overwrite the restored `state.view` (AC5.1). So nothing calls `siteLocation` before `maps` exists, and a failed heightmap load never throws per frame.
   - Call `camera.reset(key)` and `timeBar.syncSite(key)`.
   - Use the vista from the cache if present; otherwise post `{ type: "vista", key }` to the vista worker (the worker queues it until it has the maps; Phase 4 Task 4) and render without terrain until it arrives. Do not post a request for a key that is already pending.
   - Mark the state dirty.
   - The simulation time is not touched (AC5.3).
4. **Frame loop additions:**
   - If `rate > 0`, `time += min(dt, 120)/1000 · rate`. If `time >= cycle`, set `time = cycle` and pause (rate 0, `setRateSlider(0)`) (handoff lines 2711–2712).
   - Call `timeBar.update()` every frame. It writes the DOM only when strings change.
   - Define **one** `snapshot()` function in `index.js` that returns the full saved state: `{ panels, site, simDay: time, rate: slider, zoom, view }` with the view in degrees. **Every** `persistence.save` call uses `persistence.save(snapshot())`; Phase 7 extends `snapshot()` with `cameras` and `followMoon`, so no save path ever drops fields.
   - When time, site, rate, zoom or the camera view (rounded to 0.1°) changed since the last save, call `persistence.save(snapshot())`.
5. **Without WebGL.** The time bar, site selector and persistence must all run when GL is unavailable. Set them up before the GL branch, and keep the rAF loop running for them with the GL draws skipped.
6. **Cleanup:** `timeBar.destroy()`, `persistence.destroy()` (which flushes), `eventsWorker.terminate()`.

**Commit:** user handles git.
<!-- END_TASK_7 -->

<!-- START_TASK_8 -->
### Task 8: LiveView test for the time bar markup

**Verifies:** oikoumene-observatory.AC1.4 (automated half: controls render)

**Files:**
- Modify: `test/strangepaths_web/live/oikoumene_live_test.exs` (add one test)

**Testing:** For an anonymous `live(conn, "/observatory/oikoumene")`:
- Inside `[data-timebar]`, these all exist:
  - `[data-calendar-date]`, `[data-calendar-clock]`
  - `[data-track]`, `input[data-scrub][aria-label=Time]`
  - `input[data-rate]`, `input[data-zoom]`
  - `select[data-site-select]`
  - three `button[data-toggle]`
- The select's options, in order, have values `near, pole, rim, far, alsos` and text `Synydron, Telesterion, Theoria Hypsiste, Teratourgeion, Alsos Machedatos`. Option `near` is selected.

**Verification:**
- Run `PGPASSWORD=1zc3edg5 mix test`. Expected: all pass.
- Run `npm test --prefix assets`. Expected: all pass.
- Run `mix assets.build`. Expected: succeeds.

User checks (report them as ready; do not attempt them yourself):
- **AC1.4:** The time bar sits at bottom-centre and shows the date, clock, scrubber, Speed, Zoom, site list and toggles. Arrow keys scrub, and Page Up/Down jump between Eclipse New Years. Season bands appear at once; event marks fill in a moment later without the page stuttering.
- **AC5.3:** While paused, switching among all five sites keeps the date fixed and changes the sky.
- **AC5.1:** Change the site, time, speed, zoom and view, then reload. Everything comes back.
- **AC5.4:** Set a non-zero speed and reload. Playback resumes.

**Commit:** user handles git (`feat: oikoumene time bar, sites and persistence`).
<!-- END_TASK_8 -->
