# Test Requirements: Oikoumene Observatory

Source of truth: the Acceptance Criteria section of `docs/design-plans/2026-11-28-oikoumene-observatory.md`, which was revised during planning. Each test file below is named exactly as in `docs/implementation-plans/2026-11-28-oikoumene-observatory/phase_01.md`–`phase_08.md`.

## How to run

```bash
npm test --prefix assets                 # node:test, runs assets/test/**/*.test.mjs (Phase 1 Task 7)
mix assets.build                         # REQUIRED before mix test: builds priv/static/assets/oikoumene/worker.js (AC1.5)
PGPASSWORD=1zc3edg5 mix test             # all Elixir tests
PGPASSWORD=1zc3edg5 mix test test/strangepaths_web/live/oikoumene_live_test.exs test/strangepaths_web/live/observatory_live_test.exs
```

Some tests need committed generated files to pass:
- **Baked sky:** `sky.test.mjs` (AC2.6) checks the committed `priv/static/images/oikoumene/oikoumene-sky.json` and `background-stars.bin` byte for byte against a bake done in memory. After any change to the bake code, re-bake with `--seed N` and commit the new files.
- **Built worker:** the worker check for AC1.5 needs the built `priv/static/assets/oikoumene/worker.js`. It must be committed with the rest of `priv/static/assets/`, otherwise the test fails on a fresh checkout.
- **Reference material:** the tests read the fixture and maps under `docs/reference/oikoumene/` (Phase 1 Task 1). `sim.test.mjs` reads tolerances from `reference-state.json` instead of hard-coding them.

## Summary

| AC | Verification | Test file or check |
|---|---|---|
| AC1.1 | Automated | `test/strangepaths_web/live/oikoumene_live_test.exs` |
| AC1.2 | Automated | `oikoumene_live_test.exs` |
| AC1.3 | Human | Phase 4 visual check against the handoff |
| AC1.4 | Both | `assets/test/oikoumene/timeline.test.mjs`, `oikoumene_live_test.exs`, plus Phase 5 user check |
| AC1.5 | Automated | `oikoumene_live_test.exs` (5 image assets and the worker) |
| AC1.6 | Automated | `oikoumene_live_test.exs` |
| AC1.7 | Both | `oikoumene_live_test.exs`, plus Phase 7 user check |
| AC1.8 | Human (supported by a unit test) | Phase 7 user check; `state.test.mjs` covers the narrow default |
| AC2.1 | Automated | `assets/test/oikoumene/sky.test.mjs` |
| AC2.2 | Automated | `sky.test.mjs` |
| AC2.3 | Automated | `sky.test.mjs` |
| AC2.4 | Automated | `sky.test.mjs` |
| AC2.5 | Automated | `sky.test.mjs` |
| AC2.6 | Automated | `sky.test.mjs` (checks the committed bake) |
| AC2.7 | Automated | `sky.test.mjs` |
| AC2.8 | Automated | `sky.test.mjs` |
| AC2.9 | Human | Phase 6 user check |
| AC2.10 | Human | Phase 6 user check |
| AC3.1 | Automated | `assets/test/oikoumene/aurora.test.mjs` |
| AC3.2 | Automated | `aurora.test.mjs` |
| AC3.3 | Automated | `aurora.test.mjs` |
| AC3.4 | Automated | `aurora.test.mjs` |
| AC3.5 | Automated | `aurora.test.mjs` (diagnostics output) |
| AC3.6 | Human | Phase 8 user check |
| AC4.1 | Automated | `assets/test/oikoumene/sim.test.mjs` |
| AC4.2 | Automated | `sim.test.mjs` |
| AC4.3 | Automated | `sim.test.mjs` |
| AC4.4 | Automated | `sim.test.mjs` |
| AC5.1 | Human | Phase 5 and Phase 7 user checks |
| AC5.2 | Automated | `assets/test/oikoumene/state.test.mjs` (Phase 5, extended in Phase 7) |
| AC5.3 | Human | Phase 5 user check |
| AC5.4 | Human | Phase 5 user check |
| AC5.5 | Human | Phase 7 user check |
| AC6.1 | Human | Phase 4 user check, re-checked after Phases 5 and 7 |
| AC6.2 | Human | Phase 4 user check (moved into Phase 4) |
| AC6.3 | Human | Phase 4 user check |
| AC6.4 | Automated | Existing `test/strangepaths_web/live/observatory_live_test.exs`, unchanged |

---

## AC1: Page and layout

### oikoumene-observatory.AC1.1
**AC text:** "An anonymous `GET /observatory/oikoumene` renders the `Oikoumene` hook root; page title is "Observatory"."
- **Automated (integration):** `test/strangepaths_web/live/oikoumene_live_test.exs`, created in Phase 1 Task 4.
- **Assertions:**
  - An anonymous `live(conn, "/observatory/oikoumene")` succeeds.
  - `has_element?(view, "#oikoumene[phx-hook=Oikoumene][phx-update=ignore]")`.
  - `canvas[data-surface]`, `canvas[data-overlay]`, `[data-timebar]` and three `section[data-panel]` (`eschara`, `drakon`, `oikoumene`) exist.
  - The five `/images/oikoumene/...` URLs appear in the HTML.
  - The `<title>` from `get(...) |> html_response(200)`, parsed with Floki and trimmed, equals exactly `"Observatory"`.

### oikoumene-observatory.AC1.2
**AC text:** "No link to `/observatory/oikoumene` appears on `/observatory` or in the site nav."
- **Automated (integration):** `oikoumene_live_test.exs`, Phase 1 Task 4.
- **Assertion:** `get(conn, "/observatory") |> html_response(200)` renders the root layout, including the desktop and mobile nav. Its body does not contain `"/observatory/oikoumene"`.

### oikoumene-observatory.AC1.3
**AC text:** "The sky fills the root at native resolution (device pixel ratio capped at 2)."
- **Human.** Why it can't be automated: resolution and rendering quality need a real WebGL2 browser, and the test suites have none.
- **Steps (Phase 4 Task 9):**
  1. Run `mix phx.server`.
  2. Open `/observatory/oikoumene` next to `docs/reference/oikoumene/world-that-was.html`.
  3. Use Synydron at the Eclipse New Year epoch with the default view.
  4. Check that the canvas fills the root, from 100 px below the nav down to the music player, with no letterboxing.
  5. Check that it is sharp on a HiDPI screen. In devtools, canvas `width` should be `clientWidth × min(devicePixelRatio, 2)`.
  6. Check that the sky, the giant (clouds moving, lightning), the sun, terrain, water shimmer and stars match the handoff.
  7. Accepted differences (Phase 4 decisions): slight stair-stepping on terrain silhouettes, softer-looking lightning, and a one-pixel soft edge on the sun disc.

### oikoumene-observatory.AC1.4
**AC text:** "The time bar (date, clock, scrubber, Speed, Zoom, site selector, toggles) is always visible at bottom-centre; arrow keys scrub and Page Up/Down jump between Eclipse New Years."

**Automated, keyboard targets (unit):** `assets/test/oikoumene/timeline.test.mjs`, Phase 5 Task 3.
- `scrubKeyTarget("PageDown", {day:10})` is 260, and `("PageUp", {day:300})` is 260.
- From exactly 260 (and from 260 ± 5e-9), PageDown gives 520 and PageUp gives 0.
- The arrow step is `max(windowSpan / max(100, trackWidth), 1/1440)`. With Shift it is exactly `1/1440`.
- Home and End go to `windowStart` and `windowStart + windowSpan`. An unrelated key returns `null`.
- Also: `rateFromSlider(0) === 0`, `rateFromSlider(1) === 12`, the zoom/span round trip agrees within 1e-9, and `rateLabel(0) === "0 · Paused"`.

**Automated, controls render (integration):** `oikoumene_live_test.exs`, Phase 5 Task 8.
- Inside `[data-timebar]` these all exist: `[data-calendar-date]`, `[data-calendar-clock]`, `[data-track]`, `input[data-scrub][aria-label=Time]`, `input[data-rate]`, `input[data-zoom]`, `select[data-site-select]`, and three `button[data-toggle]`.
- The select's options, in order, have values `near, pole, rim, far, alsos` and text Synydron, Telesterion, Theoria Hypsiste, Teratourgeion, Alsos Machedatos. `near` is selected.

**Human half.** Why: layout position, focus behaviour and real key handling need a browser.
- **Steps (Phase 5 user check):**
  1. Check that the time bar sits at bottom-centre with the date, clock, scrubber, Speed, Zoom, site list and toggles visible.
  2. Check that it stays visible when panels are toggled and at narrow widths, where it spans the full width.
  3. Focus the scrubber. Arrow keys should scrub, and Shift+Arrow should move about one minute.
  4. Page Up/Down should jump between Eclipse New Years.
  5. Season bands should appear immediately. Event marks should fill in shortly after (worker), without stutter.

### oikoumene-observatory.AC1.5
**AC text:** "All assets the page references return 200."
- **Automated (integration):** `oikoumene_live_test.exs`.
- **Image assets (Phase 3 Task 7):**
  - Collect every attribute value on `#oikoumene` that starts with `/images/`.
  - Assert there are exactly 5 (sky JSON, background bin, star atlas, surface colours, heightmap-rg), so the test can't pass vacuously.
  - Assert `get(conn, path) |> response(200)` for each.
- **Worker asset (Phase 4 Task 4; planning extended AC1.5 to cover it):**
  - Read `data-worker` from `#oikoumene` and assert `response(200)`.
  - Run `mix assets.build` first, because `priv/static/assets/oikoumene/worker.js` must exist and be committed.
  - The image-count test stays at 5, because `data-worker` is not under `/images/`.

### oikoumene-observatory.AC1.6
**AC text:** ""Oikoumene", "Drakon" and "Eschara" (case-insensitive) appear in no visible text, `title`, `aria-label` or the page title."
- **Automated (integration):** `oikoumene_live_test.exs`, Phase 1 Task 4.
- **How the check works:** a private helper runs on both the dead-render document and the connected `render(view)`, each parsed with Floki.
  - It drops `script` and `style`.
  - It matches `Floki.text/2` against `~r/oikoumene|drakon|eschara/i`.
  - It checks every element's attributes named `title`, `aria-label`, `aria-valuetext`, `alt`, `placeholder` and `aria-roledescription`, plus any attribute starting with `data-label`.
- **Assertions:**
  - No hits.
  - Against a vacuous pass: at least 2 `data-label-template` attributes and at least 10 `aria-label` attributes were inspected.
- Phase 4 Task 4 adds `data-label-loading` and `data-label-failed`, which this check covers automatically.
- Not checked, because they are code: asset URLs, ids, and the `data-panel`/`data-toggle` keys.

### oikoumene-observatory.AC1.7
**AC text:** "The three icon toggles render with `aria-pressed="true"`; turning one off hides its panel."

**Automated (integration):** `oikoumene_live_test.exs`, Phase 7 Task 7.
- Exactly three `button[data-toggle]` with values `eschara`, `drakon`, `oikoumene`, each with `aria-pressed="true"`.
- Their `aria-label`s are exactly "Sun and orbit", "The giant and the moon" and "Globe".
- Each contains `svg[aria-hidden=true]`, and its trimmed `Floki.text` is `""` (no visible text).
- No `section[data-panel]` has a `hidden` attribute in the initial render.

**Human half.** Why: hiding is done by JS in the hook, and the LiveView tests don't run JS.
- **Steps (Phase 7 user check):**
  1. Click each toggle. Its panel should disappear and `aria-pressed` should become `"false"`.
  2. Click it again. The panel should return and `aria-pressed` should become `"true"`.

### oikoumene-observatory.AC1.8
**AC text:** "Below 640 px wide with no saved state, panels start collapsed."
- **Human.** Why: it depends on the viewport width and localStorage at mount time.
- **Supporting unit test (not a substitute):** `state.test.mjs`, Phase 5 Task 3. `narrow: true` with no saved state gives all panels `false`. `narrow: true` with saved panels keeps the saved panels.
- **Steps (Phase 7 user check):**
  1. In devtools, clear localStorage key `oikoumene-observatory`.
  2. Set the window or device emulation narrower than 640 px and reload `/observatory/oikoumene`.
  3. All three panels should be collapsed, with toggles at `aria-pressed="false"`, and the time bar should span the full width.
  4. Turn one panel on and reload. The saved choice should win.

## AC2: The ancient sky

All AC2.1–AC2.8 tests live in `assets/test/oikoumene/sky.test.mjs` (unit), created in Phase 3 Task 6.
- **Setup:** read the seed from the committed `oikoumene-sky.json`. Bake once in memory with `bakeSky(catalogue, { seed })`. Decode the background with `decodeBackground`.

### oikoumene-observatory.AC2.1
**AC text:** "Auxanyr is at Telesterion's zenith (altitude 90° ± 0.01°) at every sampled simulation time."
- **Automated (unit):** `sky.test.mjs`, Phase 3 Task 6.
- **Assertion:** for 200 evenly spaced times in `[newYearTotality, cycle]`, plus each fixture `simulationDay`, `alt(starLocal(auxanyr.direction, moonFrame(t), locationFor(90,0,0))) ≥ 89.99°`.

### oikoumene-observatory.AC2.2
**AC text:** "Auxanyr, The Stillness, The Song, the Empty Space boundary, and catalogue background stars inside the cap but outside the jaguar's old and new triangles and outside the Empty Space match the catalogue (Y→Z) within 1e-6. (One catalogue star, `b04589`, lies just inside the Empty Space boundary and is dropped.)"
- **Automated (unit):** `sky.test.mjs`, Phase 3 Task 6.
- **Kept by identity:** `auxanyr`, every star of `constellation-12` and `constellation-13`, `emptySpace.direction` and every boundary point equal `toCelestial(catalogue)` within 1e-6 per component.
- **Kept cap stars:** re-derived from the catalogue by the Task 3 Step 3 rule (cap, minus the old and new triangles, minus the Empty Space). They must be the first background records, in order, within 1e-6.
- **The `b04589` exclusion:** assert that `b04589` is the only cap star the Empty Space rule removes.

### Southern asterisms (added 2026-11-29, no AC number)
- **Automated (unit):** `sky.test.mjs`.
- **Assertions:** `southernAsterisms` groups of 4–10 stars, every star south of the equator by the figure margin, no constellation lists them (still 14 constellations), each group within `asterismMaxRadiusDeg` and its stars `asterismMinStarSpacingDeg` apart, groups pairwise at least `minSeparationDeg` apart (within 1°), looks (radius range, sprite, colour) drawn from real constellation stars with a star from the brightest third in every group, at least half the groups two-dimensional (narrow/wide spread ratio above 0.35, so they don't regress into lines), and a bake with `southernAsterisms: 0` gives the same background bytes.
- **Human:** test plan step 6.10.

### oikoumene-observatory.AC2.3
**AC text:** "All 12 scattered figures stay at least 4° clear of the Tetrad stars, Auxanyr, the jaguar and the Empty Space, lie entirely above Telesterion's horizon, keep the catalogue's order around the pole, and their centres are pairwise at least the minimum separation apart." *(Revised 2026-11-29.)*
- **Automated (unit):** `sky.test.mjs`, Phase 3 Task 6.
- **Assertions:**
  - Every star of `constellation-00`…`-11` has `poleDistance ≤ horizonDeg − figureMarginDeg` (88°), is at least `tetradClearanceDeg` (4°) from every Tetrad star, Auxanyr, jaguar marker and Empty Space boundary point (all read back from the baked sky), and is outside the moved jaguar triangle (with that clearance) and the Empty Space.
  - At least 3 figure centres are within 55° of the pole (figures use the inner northern sky, not only a band near the horizon).
  - All pairwise centre separations are ≥ `minSeparationDeg` (20°).
  - The catalogue centres and the baked centres, taken in id order, each run exactly once around the pole (same cyclic order).

### oikoumene-observatory.AC2.4
**AC text:** "Each figure keeps its shape: pairwise angular distances between its stars are unchanged within 1e-6."
- **Automated (unit):** `sky.test.mjs`, Phase 3 Task 6.
- **Assertion:** for each of the 12 figures, every pairwise `angleBetween` equals the catalogue's (after `toCelestial`) within 1e-6.

### oikoumene-observatory.AC2.5
**AC text:** "Each figure keeps its angle to the pole: the direction toward the pole at its old centre, carried by the figure's move, points along the great circle toward the pole at its new centre within 0.5°."
- **Automated (unit):** `sky.test.mjs`, Phase 3 Task 6.
- **Assertion:** for each figure and each of its stars, the signed angle from `towardPole(centre)` to the star's tangent direction at the centre is unchanged, old vs new, within 0.5°.
  - Tangent direction: the star direction minus its projection on the centre, normalised.
  - Sign: from `dot(cross(towardPole, tangent), centre)`.

### oikoumene-observatory.AC2.6
**AC text:** "The same seed yields byte-identical outputs; a different seed changes placement."
- **Automated (unit):** `sky.test.mjs`, Phase 3 Task 6.
- **Assertions:**
  - Two bakes with the same seed give equal `JSON.stringify` strings and `Buffer.equals` backgrounds.
  - The committed JSON equals `JSON.stringify(sky) + "\n"`, and the committed `.bin` equals `background`. So stale committed assets fail the test.
  - A bake with `seed + 1` moves at least one figure centre by more than 1°.

### oikoumene-observatory.AC2.7
**AC text:** "Background star count outside the cap is within 5% of the catalogue's background density (stars per steradian) times the area outside the cap; no background star lies inside the Empty Space boundary."
- **Automated (unit):** `sky.test.mjs`, Phase 3 Task 6.
- **Assertions:**
  - The number of decoded stars with `poleDistance > 45°` is within 5% of `density × 2π(1 + cos 45°)`.
  - No decoded star is `inEmptySpace`.

### oikoumene-observatory.AC2.8
**AC text:** "The jaguar asterism (its nine marker stars and the dense triangle of background stars around them) moves rigidly toward the pole so its tip is 8° ± 0.01° from Auxanyr; no other background star lies inside the moved triangle; the uncovered part of the old triangle holds background stars at the catalogue's density within 15%."
- **Automated (unit):** `sky.test.mjs`, Phase 3 Task 6.
- **Assertions:**
  - The baked `f00` has `poleDistance` 8° ± 0.01°.
  - Build T′ from the baked `f00`/`f01`/`f02`. The decoded stars inside T′ (with margin) are exactly the catalogue `b*` stars inside the old T (margin `jaguarMargin`), rotated by the recomputed J. The counts are equal and each position matches within 1e-6.
  - Refilled region (inside T, outside T′, `poleDistance ≤ 45°`, not in the Empty Space): estimate its area with 200,000 `uniformInCap` samples from `mulberry32(12345)`. The decoded count divided by that area is within 15% of `density`.

### oikoumene-observatory.AC2.9
**AC text:** "Figure lines and names are drawn; names stay screen-level; both are hidden behind ground and Drakon."
- **Human.** Why: Phase 6 decisions list this AC as a visual check, so no automated test is added.
- **Steps (Phase 6 user check):**
  1. At night, check that lines and names show for all 14 constellations, including The Stillness and The Song. The jaguar has neither.
  2. Pan the view. Names should stay horizontal on screen.
  3. Pan a figure behind terrain and behind the giant's disc. Its lines and names should disappear, but not behind the giant's faint halo.
  4. At Alsos Machedatos, trees should stand in front of the sky and the lines.
  5. At Telesterion, on "Soldier-and-Brother 12 Kaumateion, Sunwise 1:1, 06:29", the flowers should pulse as you pan. Compare with a sunlit view of the same glade (no glowing flowers).

### oikoumene-observatory.AC2.10
**AC text:** "Background stars read dimmer than constellation stars; the jaguar's marker stars read as bright as constellation stars; no nebula is drawn anywhere."
- **Human.** Why: it is a perceptual judgement. It depends on the Phase 4 star rendering together with Phase 6.
- **Steps (Phase 6 user check):**
  1. At night, compare the background dots with constellation stars. The dots should read dimmer.
  2. Find the jaguar's nine marker stars, about 8° from Auxanyr (look up from Telesterion). They should read as bright as constellation stars.
  3. Sweep the whole sky. There should be no nebula glow, including no veil over the jaguar.

## AC3: Auroral flux tube

All AC3.1–AC3.5 tests live in `assets/test/oikoumene/aurora.test.mjs` (unit), created in Phase 8 Task 2.
- **Setup:** 50 times evenly spaced over `[newYearTotality, newYearTotality+30]`, with `frame = moonFrame(t)`.
- **Planning decision:** the dipole is tilted 10° and turns with the giant's 14-hour rotation.

### oikoumene-observatory.AC3.1
**AC text:** "Both arcs start within the moon and end on Drakon's surface."
- **Automated (unit):** `aurora.test.mjs`, Phase 8 Task 2.
- **Assertions:**
  - For both arcs, `|arc[0] − tube.moon| ≤ moonRadius`.
  - `| |arc[last]| − giantRadius | ≤ 1e-6·giantRadius`.
  - Each arc has `TUBE_POINTS` points.

### oikoumene-observatory.AC3.2
**AC text:** "The two footpoints lie in Drakon's northern and southern magnetic hemispheres respectively."
- **Automated (unit):** `aurora.test.mjs`, Phase 8 Task 2.
- **Assertions:** `dot(footpoints.north, axis) > 0` and `dot(footpoints.south, axis) < 0`, where `axis` is the tilted dipole axis at time t.

### oikoumene-observatory.AC3.3
**AC text:** "`auroraIntensity` returns the same surge for the same simulation day."
- **Automated (unit):** `aurora.test.mjs`, Phase 8 Task 2.
- **Assertions:**
  - For 1,000 days `d`, including fractional days, `surge(d) === surge(d)`.
  - Repeated `auroraIntensity(d, w)` calls give identical values.
  - For the same `d` and two different `w`, the intensity ratio equals the `shimmer` ratio. This shows the surge depends on the simulation day only.

### oikoumene-observatory.AC3.4
**AC text:** "Over 10 simulated years, surges above 3× baseline occur, but in less than 5% of sampled time."
- **Automated (unit):** `aurora.test.mjs`, Phase 8 Task 2.
- **Assertion:** sample `surge` every 10 minutes over 3,650 days from `newYearTotality`. The fraction of samples above 3 is greater than 0 and less than 0.05.
- Design expectation from the Phase 8 decisions: well under 1%.

### oikoumene-observatory.AC3.5
**AC text:** "The aurora test prints the strongest surge dates as calendar strings."
- **Automated (unit):** `aurora.test.mjs`, Phase 8 Task 2.
- **Assertions:**
  - From the AC3.4 sampling, take the 5 largest local maxima at least 1 day apart.
  - For each, emit `t.diagnostic("<date> <clock>  ×<peak>")` using `formatDate(civilDayAt(time))`.
  - Assert 5 diagnostics were produced, each with a non-empty date string.
- The printed dates feed AC3.6.

### oikoumene-observatory.AC3.6
**AC text:** "The tube is visible in the surface sky, the Drakon orbit diagram and the globe, and survives daylight better than stars."
- **Human.** Why: the visual result depends on colour and gain constants the user tunes.
- **Steps (Phase 8 user check):** run `npm test --prefix assets` and note the 5 printed surge dates. Then, at one surge date and at one ordinary time, check:
  1. **Surface:** faint curtains rise toward the giant's poles and are clearly brighter during the surge. The tube is hidden behind terrain and behind the giant, but visible where it passes in front of the disc. Footprint spots glow on the giant.
  2. **Moon-orbit diagram:** the curves pass behind and in front of the giant correctly, with footprint dots.
  3. **Globe:** glow spots near the moon's poles wander over the giant's 14-hour rotation.
  4. **Daylight:** in a daylight view the aurora is still faintly visible after the stars are gone (fade `1 − 0.55·smoothstep(.02,.6,day)`).
- If needed, tune the constants at the top of `sim/aurora.js`.

## AC4: Simulation maths

All AC4 tests live in `assets/test/oikoumene/sim.test.mjs` (unit), created in Phase 2 Task 4.
- **Setup:** one test per fixture sample, named by `sample.label`.
  - `where = locationFor(lat, lon, sample.observerHeightKm)`, with `(0,0)` for `reference` and `sites[siteKey]` otherwise.
  - `r = skyAt(sample.simulationDay, where)`.
- **Tolerances:** read from `fixture.tolerance.anglesDeg` and `discCoveredFraction`. Illuminated fraction uses 1e-6 and civil day 1e-9.
- **Wrap-around:** azimuth comparisons use the wrapped difference.
- **Also asserted:**
  - The `newYearTotality`, `calendarRound`, `solarYear` and `eclipseYear` constants match the fixture.
  - Each fixture site's `name`, `lat`, `lon`, `azimuth` and `elevation` match.
- **Rim height:** the rim sample's height (8.36 km) is guarded by `png.test.mjs` and `terrain.test.mjs` (structural, below).

### oikoumene-observatory.AC4.1
**AC text:** "Sun azimuth and altitude within 1e-4°."
- **Automated (unit):** `sim.test.mjs`, Phase 2 Task 4.
- **Assertions:** `az(r.sun)` vs `sun.azimuthDeg`, and `alt(r.sun)` vs `sun.altitudeDeg`, within the fixture angle tolerance.

### oikoumene-observatory.AC4.2
**AC text:** "Drakon azimuth, centre altitude, upper-limb altitude, angular radius and illuminated fraction within the fixture tolerances."
- **Automated (unit):** `sim.test.mjs`, Phase 2 Task 4.
- **Assertions:**
  - `az(r.giant)` vs `drakon.azimuthDeg`.
  - `alt(r.giant)` vs `centerAltitudeDeg`.
  - `alt(r.giant) + r.radius` vs `upperLimbAltitudeDeg`.
  - `r.radius` vs `angularRadiusDeg`.
  - `r.phase` vs `illuminatedFraction`, within 1e-6.

### oikoumene-observatory.AC4.3
**AC text:** "Solar disc covered fraction within 1e-4."
- **Automated (unit):** `sim.test.mjs`, Phase 2 Task 4.
- **Assertion:** `r.coverage` vs `solarDiscCoveredFraction`, within `fixture.tolerance.discCoveredFraction`.

### oikoumene-observatory.AC4.4
**AC text:** "Civil day, date string and clock string match exactly."
- **Automated (unit):** `sim.test.mjs`, Phase 2 Task 4.
- **Assertions:**
  - `civilDayAt(simulationDay)` vs `sample.civilDay`, within 1e-9.
  - `formatDate(civil).date` and `.clock` compared with `assert.equal`.

## AC5: State and persistence

### oikoumene-observatory.AC5.1
**AC text:** "Site, time, rate, zoom, view, panel toggles, panel cameras and the near-side toggle survive a reload."
- **Human.** Why: it needs a real browser's localStorage plus a reload. The pure round-trip test under AC5.2 supports it.
- Panel cameras and the near-side toggle were added in Phase 7, so this is checked in two stages.
- **Steps, Phase 5 user check:**
  1. Change the site, time, speed, zoom and view (pan and zoom the surface).
  2. Reload. Everything should come back.
- **Steps, Phase 7 user check:**
  1. Also change the panel toggles, rotate all three panel cameras (solar diagram, moon-orbit diagram, globe), and switch Near side.
  2. Reload. All of these should come back.

### oikoumene-observatory.AC5.2
**AC text:** "Malformed, missing or out-of-range saved state falls back to defaults without throwing (pure `restoreState`)."
- **Automated (unit):** `assets/test/oikoumene/state.test.mjs`. Created in Phase 5 Task 3 and extended in Phase 7 Task 3.
- **Phase 5 assertions:**
  - `restoreState` on `undefined`, `null`, `""`, `"{"`, `"null"`, `"[]"`, `"42"` and `"\"text\""` deep-equals `defaultState()` and does not throw.
  - Bad fields each take their default while valid siblings are kept:
    - `rate: "fast"` (wrong type)
    - `simDay: -5` (clamps)
    - `view.fieldOfView: 500` (falls back to 90)
    - `rate: 2` (falls back to 0)
    - `site: "moon"` (unknown)
  - The narrow-screen default and the round trip `restoreState(serializeState(s))` deep-equals `s`.
- **Phase 7 extension:**
  - A malformed `cameras` value falls back per camera without throwing, and valid sibling cameras are kept. Cases: a string, `null`, `pitch: 200`, `yaw: "x"`.
  - `followMoon: "yes"` falls back to `false`.
  - The round trip still holds with the new fields.

### oikoumene-observatory.AC5.3
**AC text:** "Switching site keeps the simulation time."
- **Human.** Why: it is the behaviour of the wired-up UI. The Phase 5 decision is that a switch keeps the time but resets the camera to the site's default view.
- **Steps (Phase 5 user check):**
  1. Pause (Speed 0) and note the date and clock.
  2. Pick all five sites in turn from the site selector, and also from the globe markers once Phase 7 is in.
  3. The date and clock should stay fixed while the sky and terrain change.

### oikoumene-observatory.AC5.4
**AC text:** "A saved non-zero playback rate resumes on return."
- **Human.** Why: it needs a reload and observation of the live animation loop.
- **Steps (Phase 5 user check):**
  1. Set a non-zero Speed and wait for it to be saved.
  2. Reload, or navigate away and back.
  3. The clock should advance without pressing anything, and the Speed slider and readout should show the saved rate.

### oikoumene-observatory.AC5.5
**AC text:** "Hidden panels stop rendering."
- **Human.** Why: it needs a browser profiler.
- **Steps (Phase 7 user check):**
  1. Hide one panel.
  2. Record in the devtools Performance panel. There should be no draw calls or canvas work for that panel.
  3. Repeat for each panel, and after reloading with a panel saved as hidden. It should never draw, because `setVisible` is applied at mount.

## AC6: Failures and lifecycle

### oikoumene-observatory.AC6.1
**AC text:** "Without WebGL, the fallback message shows; the time bar and 2D diagrams still work."
- **Human.** Why: it needs a browser with WebGL2 disabled.
- Built in Phase 4. Phases 5 and 7 must keep the non-GL parts working, and without WebGL2 the globe stays blank with its spots hidden.
- **Steps (user check after Phase 4, repeated after Phases 5 and 7):**
  1. Disable WebGL2 (`chrome://flags`, or a browser without WebGL2) and open `/observatory/oikoumene`.
  2. The `[data-fallback]` message should show, with no console exceptions.
  3. The time bar should scrub and play, with the date and clock updating.
  4. The two orbit diagrams should draw and animate. The globe stays blank.

### oikoumene-observatory.AC6.2
**AC text:** "A failed asset load shows a status message without crashing the hook."
- **Human.** Why: it needs request blocking in a browser. Planning moved this AC into Phase 4, where asset loading is built.
- **Steps (Phase 4 user check):**
  1. In devtools Network, block one asset URL at a time (sky JSON, background bin, atlas, heightmap, worker) and reload.
  2. The `data-label-failed` status "Part of the sky could not be loaded." should show.
  3. There should be no uncaught exception, and the time bar should still respond.
  4. Navigate away. `destroy()` should not throw.

### oikoumene-observatory.AC6.3
**AC text:** "Navigating away stops the animation loop and releases GL contexts."
- **Human.** Why: it needs a browser profiler and the GL context state.
- **Steps (Phase 4 user check; re-check after Phase 7 adds the globe context):**
  1. Open the page, then live-navigate to another page, such as `/observatory`.
  2. The devtools Performance panel should show no running rAF loop from the hook.
  3. The surface and globe contexts should be lost (`WEBGL_lose_context`), with no "too many WebGL contexts" warning after several round trips.

### oikoumene-observatory.AC6.4
**AC text:** "The existing `/observatory` test passes unchanged; no `/observatory` files are modified."
- **Automated (integration):** the existing `test/strangepaths_web/live/observatory_live_test.exs`, unmodified. It runs alongside `oikoumene_live_test.exs` from Phase 1 Task 4 onward and in every full `PGPASSWORD=1zc3edg5 mix test`. The assertion is that it passes.
- **Review guard for the "no files modified" half:** no test can assert this. Before committing, the user confirms in their own diff that no `observatory*` file was changed. Implementers don't run git.

---

## Structural tests that verify no AC

These tests check that the pure modules run DOM-free and return the documented shapes.

- **`assets/test/oikoumene/terrain.test.mjs`** (Phase 2 Task 6):
  - `decodeHeightmapRG` byte cases for both RGBA and RGB.
  - `theoriaHeight === 8360`, `observerHeightKm("rim") = 8.36`, and `"near"` = 0.
  - `buildSurfaceVista("near")` returns 1536×596 arrays, and `surfaceVistaSample(0,1,1.5) === -1`.
  - `sim/index.js` imports with no `document`/`window`.
- **`assets/test/oikoumene/png.test.mjs`** (Phase 3 Task 2):
  - RGB and RGBA images survive a `writePNG`→`readPNG` round trip, and repeated writes are deterministic.
  - The real heightmap reads as 1440×720, 16-bit, colour type 0. The colour map reads as 1440×720, colour type 6.
  - The RG heightmap round-trips to `(sample − 32768)/2` at every cell, and `theoriaHeight = 8360`. This guards the AC4 rim sample indirectly.
- **`assets/test/oikoumene/surface.test.mjs`** (Phase 4 Task 3):
  - `createWeather()` is deterministic for the same update sequence.
  - `buildCloudMap()` returns a 1440×720 map plus 3 lightning maps.
  - `surfaceFrame` returns only finite values at fixture times.
  - `seaHorizon` is −0.0512 ± 1e-4 for rim and exactly 0 for near, and `day` is in [0,1].
- **`assets/test/oikoumene/panels.test.mjs`** (Phase 7 Task 3), on the real baked maps:
  - `terrainShade` stays in [0.42, 1.52], and sea cells are exactly 1.
  - `surfaceLight` returns an integer from 0 to 3.
  - `globeRay(0,0,…)` hits and `globeRay(5,5,…)` returns null.
  - `drakonSurface(...)` returns a function that writes three finite channels.
- **Build check:** `mix assets.build` succeeds and outputs `priv/static/assets/app.js` and `priv/static/assets/oikoumene/worker.js` (Phase 4 Task 4). It is a prerequisite for AC1.5, not a test.
- **Phase 6** adds no automated tests (a recorded decision).
