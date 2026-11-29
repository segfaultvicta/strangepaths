# Oikoumene Observatory Implementation Plan — Phase 7: Panels

**Goal:** The solar-orbit diagram, the giant/moon-orbit diagram and the moon globe run as toggleable panels with their own cameras, Reset buttons, keyboard/pointer rotation and the near-side toggle. Panel toggles, panel cameras and the near-side toggle persist.

**Architecture:**
- The two diagrams are a close port of the handoff's Canvas 2D code. That includes the giant's small CPU raster, which needs a JS port of `drakonSurface`.
- The globe moves to its own WebGL2 context: a fragment-shader port of the handoff's per-pixel relief ray-march. The CPU version stalls about 0.5 s per rotation.
- Site markers are positioned by running the same march in JS for just the five site points.
- Panels redraw only when needed, and hidden panels do no drawing at all.

**Tech Stack:** Canvas 2D, WebGL2 / GLSL ES 3.00, plain ES modules, `node:test`, Phoenix LiveViewTest.

**Scope:** Phase 7 of 8 from docs/design-plans/2026-11-28-oikoumene-observatory.md

**Codebase verified:** 2026-11-28

**Git:** Do NOT run any git commands. The user handles all git. "Commit" lines are notes for the user only.

**Test DB:** prefix every `mix test` with `PGPASSWORD=1zc3edg5`.

**Spec documents (read before starting):** `docs/implementation-plans/2026-11-28-oikoumene-observatory/panels-map.md`:
- §1 diagrams (every function, its globals and how to parameterise it);
- §2 globe, including §2.4 (ray-march as pseudo-GLSL), §2.5 (`drawMoonGlobe`, lighting states, spot logic) and §2.6 (GPU textures and uniforms);
- §3 input; §4 label mapping; §5 redraw policy.

Handoff source: `docs/reference/oikoumene/world-that-was.html`.

**Decisions recorded for this phase (approved 2026-11-28):**
- The diagrams stay Canvas 2D. The globe uses WebGL2, and the handoff's 2×2 low-quality-while-dragging switch (`globeDragging`) is dropped.
- Spot visibility comes from a JS ray-march at each spot, not from a GPU readback.
- Redraw policy:
  - Diagrams redraw immediately on any time, camera, site or size change. Otherwise they redraw at most every 65 ms while visible, because the giant's weather is wall-clock.
  - The globe redraws only when dirty.
  - Hidden panels skip all drawing, and a panel is marked dirty when shown.
- **Panel cameras and the near-side toggle are saved** (added during planning). The saved state gains `cameras: { systemOrbit, moonOrbit, moonGlobe }` (each `{ yaw, pitch }` in degrees) and `followMoon: bool`. The design document's Persistence section and AC5.1 were updated to match.
- Without WebGL2 the globe canvas stays blank and its spots stay hidden; the diagrams and time bar keep working (AC6.1).
- Aurora drawing is Phase 8.

---

## Acceptance Criteria Coverage

This phase implements and tests:

### oikoumene-observatory.AC1: Page and layout
- **oikoumene-observatory.AC1.7 Success [auto + user]:** The three icon toggles render with `aria-pressed="true"`; turning one off hides its panel.
- **oikoumene-observatory.AC1.8 Edge [user]:** Below 640 px wide with no saved state, panels start collapsed.

### oikoumene-observatory.AC5: State and persistence
- **oikoumene-observatory.AC5.1 Success [user]:** Site, time, rate, zoom, view, panel toggles, panel cameras and the near-side toggle survive a reload.
- **oikoumene-observatory.AC5.2 Failure [auto]:** Malformed, missing or out-of-range saved state falls back to defaults without throwing (pure `restoreState`).
- **oikoumene-observatory.AC5.5 Success [user]:** Hidden panels stop rendering.

(AC5.2 is extended here to cover the new `cameras`/`followMoon` fields.)

---

<!-- START_SUBCOMPONENT_A (tasks 1-3) -->
<!-- START_TASK_1 -->
### Task 1: Pure additions to `sim/`

**Verifies:** None directly (tested in Task 3)

**Files:**
- Create: `assets/js/oikoumene/sim/orbit-geometry.js`
- Create: `assets/js/oikoumene/sim/globe.js`
- Modify: `assets/js/oikoumene/sim/weather.js` (add `drakonSurface`)
- Modify: `assets/js/oikoumene/sim/terrain.js` (add `terrainShade`)
- Modify: `assets/js/oikoumene/sim/index.js` (export the new modules)

**Implementation** (Phase 2 porting rules: verbatim copies, only parameterisation changes):
- **`orbit-geometry.js`:** copy `orbitGeometry` (lines 1464–1481) and `surfaceLight` (lines 2447–2464). Add `export const globeStates = ["night", "daylight", "partial eclipse", "total eclipse"]` (line 2445). It is used only as the index meaning; the label text comes from the template.
- **`weather.js`:** copy `drakonSurface` (lines 747–794) as `export function drakonSurface(axes, sun, ambient, { rotation, cloud, weather })`.
  - Line 749 (`rotation = tau*wrap(elapsed*…)`) is replaced by the `rotation` argument (callers pass `cloudRotation(time)`).
  - `cloudMap` becomes `cloud`. `lightningSheet` and `lightningFork` become `weather.lightningSheet` and `weather.lightningFork`. The two `flowSample(...)` calls (lines 762–763) pass `weather.flow` as the new first argument (Phase 4 Task 1 gave `flowSample` a `flow` parameter).
  - Everything else is verbatim, including the returned per-pixel closure.
- **`terrain.js`:** `export function terrainShade(maps)` → `Float32Array(width*height)`. Copy only the per-cell `shade[i]` computation from `shadeTerrain` (lines 2352–2375), with `elevation` → `maps.elevation` and `mapWidth`/`mapHeight` → `maps.width`/`maps.height`. It also reads `terrainDegreesPerPixel` (line 2091, `.25`): define it locally as `360 / maps.width`. Keep `const stride = 2` (line 2355): the neighbour offsets used by the slope terms depend on it. Do not port the colour half: `colors`, `buildBiomeFields`/`fields`/`paintable`, and the biome, mottling, rock and snow colour lines.
- **`globe.js`:** copy the constants at lines 2467–2469 (`globeHeightScale`, `globePeakMetres` computed from `maps.elevation`, `globeOuterRadius`) as `globeConstants(maps)`. Do **not** copy `globeSampleCount` (line 2470): it reads the handoff's DOM `globeTexture` size; the shader renders at native size instead. Copy `globeRadiusAt` (lines 2480–2494) as `globeRadiusAt(lat, lon, maps)`.
  - Add `globeRay(u, v, basis, maps)`: a JS port of the single-sample march in `panels-map.md` §2.4. It returns `{ depth, lat, lon }` on a hit or `null` on a miss.
  - Add `cameraBasis(yaw, pitch)`, copied from lines 1424–1428.

**Commit:** user handles git.
<!-- END_TASK_1 -->

<!-- START_TASK_2 -->
### Task 2: Extend saved state with panel cameras and the near-side toggle

**Verifies:** None directly (tested in Task 3)

**Files:**
- Modify: `assets/js/oikoumene/state.js`

**Implementation:**
- `defaultState` gains:
  - `cameras`, built from the handoff's `viewDefaults` (lines 1417–1421) in degrees: `systemOrbit { yaw: -90, pitch: 90 }`, `moonOrbit { yaw: epochLongitude/rad + 56, pitch: 32 }`, `moonGlobe { yaw: 0, pitch: 14 }`. Import `epochLongitude` from `./sim/core.js` and `rad` from `./sim/maths.js`.
  - `followMoon: false`.
- `restoreState` validates each camera independently:
  - `yaw` must be finite; wrap it to `[0, 360)`.
  - `pitch` must be finite and in `[−90, 90]`.
  - A camera that fails either check falls back to its default.
  - `followMoon` must be strictly boolean.

**Commit:** user handles git.
<!-- END_TASK_2 -->

<!-- START_TASK_3 -->
### Task 3: Tests

**Verifies:** oikoumene-observatory.AC5.2 (extended)

**Files:**
- Modify: `assets/test/oikoumene/state.test.mjs`
- Test: `assets/test/oikoumene/panels.test.mjs` (unit, structural)

**Testing:**
- AC5.2 (extended): a malformed `cameras` value (a string, `null`, a camera with `pitch: 200`, or a camera with `yaw: "x"`) falls back per camera without throwing, and valid sibling cameras are kept. `followMoon: "yes"` falls back to `false`. Existing round-trip tests still pass with the new fields.
- Structural (Verifies: None), using real maps read with `assets/scripts/lib/png.mjs`: `elevation = decodeHeightmapRG(readPNG(heightmap-rg.png).data, 1440, 720, 3)` (the file is RGB, so 3 channels) and `colors` = the RGBA data of `surface-colors.png` (colour type 6):
  - every `terrainShade` value is in `[0.42, 1.52]`, and sea cells are exactly 1;
  - `surfaceLight` returns an integer in 0..3 at each fixture time;
  - `globeRay(0, 0, cameraBasis(0, 0), maps)` hits, and `globeRay(5, 5, …)` returns `null`;
  - `drakonSurface(...)` returns a function, and calling it on a sample normal writes three finite channels.

**Verification:** `npm test --prefix assets`. Expected: all pass.

**Commit:** user handles git.
<!-- END_TASK_3 -->
<!-- END_SUBCOMPONENT_A -->

<!-- START_TASK_4 -->
### Task 4: `diagrams.js` — the two orbit diagrams

**Verifies:** None directly (user checks; AC5.5 via Task 7)

**Files:**
- Create: `assets/js/oikoumene/diagrams.js`

**Implementation:** Port lines 795–798 (the 1700 hashed diagram stars; these remain the diagrams' background) and lines 1263–1321, 1404–1445 and 1447–1632. Follow `panels-map.md` §1 for every global and how to replace it:
- `views` becomes per-instance camera state (radians), initialised from the restored `cameras` (degrees).
- `followingMoon` becomes instance state, initialised from `followMoon`.
- `locationCache` becomes the `location` argument.
- `elapsed` becomes `time`. `cloudMap`, `flow` and the lightning tables come through the `drakonSurface` argument object.
- `devicePixelRatio` becomes `Math.min(devicePixelRatio || 1, 2)`, everywhere including `drawDrakon`.

API: `createDiagrams({ solarCanvas, moonCanvas, followButton, resetButtons, cameras, followMoon, onChange })` → `{ draw({ time, reading, geometry, location, cloud, weather }), setVisible(key, visible), get cameras(), get followMoon(), destroy() }`.
- `key` is `"eschara"` for the solar diagram and `"drakon"` for the moon-orbit diagram.
- `cameras` is returned in degrees, for persistence.
- `onChange` is called after any camera or follow change, so the caller can save state.

Input (`panels-map.md` §3, handoff lines 2625–2691):
- Pointer drag: primary button, pointer capture, `sensitivity = (π/2)/clientHeight`. Yaw `+= (prevX − x)·s` (wraps), pitch `+= (y − prevY)·s` (clamped to ±π/2 inclusive).
- Arrow keys: ±8°, with `preventDefault`.
- Any drag or key on the moon-orbit diagram while following turns following off.
- The follow button toggles following and sets `aria-pressed`.
- `[data-reset="systemOrbit"]` / `[data-reset="moonOrbit"]` restore that panel's default camera. The moon-orbit Reset also turns following off.
- Each input redraws only its own diagram, and only if that diagram is visible.

Accessible label: after each moon-orbit draw, set `moonCanvas.aria-label` = `dataset.labelTemplate` with `{shadow}` replaced by `dataset.labelShadows.split("|")[index]`. The index is `coverage >= .999 ? 3 : coverage > .001 ? 2 : (alt(reading.sun) > -reading.solar.radius ? 0 : 1)` (`panels-map.md` §4). The solar diagram keeps its static template label.

Redraw policy (`panels-map.md` §5): `draw()` skips any diagram that is not visible. The caller (Task 6) decides when to call it.

**Commit:** user handles git.
<!-- END_TASK_4 -->

<!-- START_TASK_5 -->
### Task 5: `gl/globe.js` — the moon globe

**Verifies:** None directly (user checks)

**Files:**
- Create: `assets/js/oikoumene/gl/globe.js`

**Implementation:** `createGlobe({ canvas, spots, maps, camera, onChange })` → `{ draw({ time, reading, frame, siteKey }), setVisible(visible), get camera(), destroy() }`.
- `spots` are the `[data-site]` buttons. `camera` is the restored `{ yaw, pitch }` in degrees.

**Context and textures:**
- `canvas.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: false })`. If null, keep every spot `hidden`, make `draw` a no-op and never throw.
- Textures per `panels-map.md` §2.6:
  - `R32F` relief from `maps.elevation`;
  - `RGBA8` colours from `maps.colors`;
  - `R32F` shade from `terrainShade(maps)`.
  All use NEAREST, read with `texelFetch` using integer column wrap and row clamp, with a manual 4-tap bilinear on relief to match `globeRadiusAt`.

**Fragment shader** (GLSL ES 3.00, `highp`): port `panels-map.md` §2.4 (relief ray-march, all constants) and the shading in §2.5: `surfaceLight` per surface point, the four `globeLight` multipliers, `terrain.shade` × colour, and the eclipse shadow. The canvas is sized to `clientSize × min(dpr, 2)`; render at native size, not the handoff's fixed 320².

**Input:** same as the diagrams (Task 4) on the globe canvas. `[data-reset="moonGlobe"]` restores `{ yaw: 0, pitch: 14° }`. Each change marks the globe dirty and calls `onChange`.

**Spots** (handoff 2596–2614, `panels-map.md` §2.5–2.6):
- For each site, compute its screen position from the camera basis.
- Run `globeRay` at that position.
- Visibility copies handoff line 2610 exactly: `visible = depth >= 0 && (miss || rayDepth <= depth + .035)`, where `depth = height·dot(direction, view)` is the site point's own depth (lines 2603–2606) and `miss`/`rayDepth` come from `globeRay` at the spot's `(horizontal, vertical)`. Set `button.hidden = !visible`.
- Set `style.left/top` in CSS pixels.
- If the focused element is a spot that just became hidden, focus the globe canvas (handoff line 2611).
- `aria-pressed` on the spots is handled by `timeBar.syncSite` (Phase 5).

**Accessible label:** `canvas.aria-label` = `dataset.labelTemplate`, with:
- `{state}` → `dataset.labelStates.split("|")[surfaceLight(at the camera's sub-point)]`;
- `{site}` → the selected spot's `aria-label`;
- `{visibility}` → `dataset.labelVisibility.split("|")[selectedSpot.hidden ? 1 : 0]`.

**Dirty tracking:** `draw` renders only if visible and something changed: time, camera, site, canvas size, or the panel was just shown. `destroy()` deletes GL resources and calls `loseContext`.

**Commit:** user handles git.
<!-- END_TASK_5 -->

<!-- START_TASK_6 -->
### Task 6: Panel toggles and wiring

**Verifies:** oikoumene-observatory.AC1.7 (user half), AC1.8, AC5.1, AC5.5 (user)

**Files:**
- Modify: `assets/js/oikoumene/ui.js` (add `createPanelToggles`)
- Modify: `assets/js/oikoumene/index.js`

**Implementation:**
- **`createPanelToggles(root, { panels, onToggle })`:**
  - On mount, for each `[data-toggle=key]`, set `aria-pressed` from `panels[key]` and set `[data-panel=key].hidden = !panels[key]`.
  - On click, flip the value, update `aria-pressed` and `hidden`, then call `onToggle(key, value)`.
  - If `document.activeElement` is inside a panel being hidden, focus its toggle button first.
- **`index.js`:**
  - Create the toggles from the restored `state.panels`. The narrow-screen default is already in `restoreState`.
  - Immediately after creating `diagrams` and `globe`, call `diagrams.setVisible("eschara", state.panels.eschara)`, `diagrams.setVisible("drakon", state.panels.drakon)` and `globe.setVisible(state.panels.oikoumene)`, so panels restored as hidden never draw (AC5.5).
  - `onToggle` calls `diagrams.setVisible` or `globe.setVisible`, updates `state.panels` and saves.
  - Create `diagrams` with `state.cameras.systemOrbit`, `state.cameras.moonOrbit` and `state.followMoon`. Create `globe` once the maps are loaded, with `state.cameras.moonGlobe`.
  - The diagrams also run before the maps and cloud map arrive. Until then `drawDrakon` paints the giant without clouds, so pass `cloud: null` and have `drawDrakon` draw a plain lit sphere when `cloud` is null.
  - **Frame loop:**
    - Compute `reading` and `geometry = orbitGeometry(time, reading.solar)` once per frame, and only if at least one diagram is visible.
    - Call `diagrams.draw(...)` when time, site or size changed this frame, or when 65 ms have passed since the last diagram draw.
    - Call `globe.draw(...)` every frame; it returns early unless dirty.
  - Extend Phase 5's `snapshot()` with `cameras: { systemOrbit, moonOrbit, moonGlobe }` (degrees; `systemOrbit`/`moonOrbit` from `diagrams ? diagrams.cameras.* : state.cameras.*`, `moonGlobe` from `globe ? globe.camera : state.cameras.moonGlobe`, because the globe is only created once the maps have loaded and a save can run before then) and `followMoon: diagrams ? diagrams.followMoon : state.followMoon`. Every `onChange` (diagram/globe camera, follow) calls `persistence.save(snapshot())`; because the per-frame save also uses `snapshot()`, no save drops these fields.
  - A ResizeObserver on the three panel canvases marks them dirty.
  - Cleanup: `diagrams.destroy()`, `globe.destroy()`.

**Commit:** user handles git.
<!-- END_TASK_6 -->

<!-- START_TASK_7 -->
### Task 7: LiveView test for the toggles

**Verifies:** oikoumene-observatory.AC1.7 (automated half)

**Files:**
- Modify: `test/strangepaths_web/live/oikoumene_live_test.exs` (add one test)

**Testing:** For an anonymous `live(conn, "/observatory/oikoumene")`:
- exactly three `button[data-toggle]` exist, with `data-toggle` values `eschara`, `drakon`, `oikoumene`;
- each has `aria-pressed="true"`;
- their `aria-label`s are exactly "Sun and orbit", "The giant and the moon" and "Globe";
- each contains an `svg[aria-hidden=true]`, and `Floki.text(button) |> String.trim() == ""` (no visible text; HEEx whitespace is allowed);
- the three `section[data-panel]` elements have no `hidden` attribute in the initial render.

The JS behaviour of hiding a panel is verified by the user.

**Verification:**
- Run `PGPASSWORD=1zc3edg5 mix test`. Expected: all pass.
- Run `npm test --prefix assets`. Expected: all pass.
- Run `mix assets.build`. Expected: succeeds.

User checks (report them as ready; do not attempt them yourself):
- **Panels against the handoff:**
  - solar diagram, moon-orbit diagram (giant clouds and lightning moving) and globe (relief, day/night, eclipse shadow);
  - drag and arrow-key rotation; each Reset; Near side following the moon and turning off on drag;
  - the eclipse markers' scale follows the timeline zoom;
  - site spots hide behind the globe's limb and are clickable.
- **AC1.7:** each toggle hides its panel and shows it again.
- **AC5.5:** with a panel hidden, the devtools Performance panel shows no drawing for it.
- **AC5.1:** after reloading, the panel toggles, the three panel cameras and the Near side state come back.
- **AC1.8:** with storage cleared and a window narrower than 640 px, the panels start collapsed.

**Commit:** user handles git (`feat: oikoumene orbit diagrams and globe panels`).
<!-- END_TASK_7 -->
