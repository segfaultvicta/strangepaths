# Oikoumene Observatory Implementation Plan — Phase 6: Sky overlay

**Goal:** Constellation figure lines, constellation names, the Alsos Machedatos trees and the Telesterion Long Night flowers are drawn over the surface sky.

**Architecture:** One Canvas 2D overlay (`[data-overlay]`, sized to device pixels in Phase 4) is cleared and redrawn every frame on the CPU. It uses the same pinhole camera as the scene shader. The sky-visibility test is the handoff's: above the horizon cut, outside the giant's disc, and no vista hit. The trees and flowers are verbatim ports of the handoff's Canvas 2D code.

**Tech Stack:** Canvas 2D, plain ES modules.

**Scope:** Phase 6 of 8 from docs/design-plans/2026-11-28-oikoumene-observatory.md

**Codebase verified:** 2026-11-28

**Git:** Do NOT run any git commands. The user handles all git. "Commit" lines are notes for the user only.

**Test DB:** prefix every `mix test` with `PGPASSWORD=1zc3edg5`.

**Reference:** handoff `docs/reference/oikoumene/world-that-was.html` lines 976–1061 (flowers), 1063–1129 (trees), 1250–1260 (visibility test and draw calls), 1267–1270 (pinhole projection of a direction); `render-map.md` §1.2, §7.

**Decisions recorded for this phase (approved 2026-11-28):**
- All 14 constellations get lines and names, including The Stillness and The Song. The jaguar asterism gets neither.
- Names are horizontal on screen ("screen-level"), centred on the figure's `label` direction (= its centre), and hidden when that point is occluded.
- In a pinhole projection great circles are straight lines. Edges are cut into ≤ 1° pieces only so each piece can be hidden individually.
- Draw order: lines, then names, then trees and flowers on top (plants stand in front of the sky).
- Lines and names fade with daylight using the stars' `starVisibility`.
- The design lists this phase's acceptance criteria as visual checks, so no new automated tests are added. Verification is the existing suites, the build and the user's checks.

---

## Acceptance Criteria Coverage

This phase implements (verified by the user):

### oikoumene-observatory.AC2: The ancient sky
- **oikoumene-observatory.AC2.9 Success [user]:** Figure lines and names are drawn; names stay screen-level; both are hidden behind ground and Drakon.
- **oikoumene-observatory.AC2.10 Success [user]:** Background stars read dimmer than constellation stars; the jaguar's marker stars read as bright as constellation stars; no nebula is drawn anywhere.

---

<!-- START_TASK_1 -->
### Task 1: `overlay.js`

**Verifies:** oikoumene-observatory.AC2.9 (user), AC2.10 (user, together with the Phase 4 star rendering)

**Files:**
- Create: `assets/js/oikoumene/overlay.js`

**Implementation:** `createOverlay({ sky })` → `{ draw(ctx, view), destroy() }`. `view` is `{ f, starMatrix, vista, maps, site, weatherSeconds, dpr, width, height }`, where `f` is this frame's `surfaceFrame` output computed with `heightPx` = the overlay canvas height in device pixels, so `1 / f.pixel` is the focal length in device pixels.

```js
// Handoff lines 1252–1253: a sky direction is visible if it is above the horizon cut,
// not behind the giant's disc, and not behind terrain.
export function skyVisible(ray, f, vista) {
  if (ray[2] <= f.seaHorizon) return false
  if (dot(ray, f.giant) > f.exactLimb) return false
  return !vista || surfaceVistaSample(ray[0], ray[1], ray[2], vista) < 0
}

// Handoff lines 1267–1270 (pinhole). Returns null behind the camera.
export function project(d, f, width, height) {
  const depth = dot(d, f.forward)
  if (depth <= .001) return null
  const focal = 1 / f.pixel
  return [width / 2 + focal * dot(d, f.right) / depth, height / 2 - focal * dot(d, f.up) / depth]
}
```

- **Star matrix.** `applyMat3(starMatrix, v)` maps a celestial direction to local ENU. It uses the same column-major matrix that Phase 4 uploads to the star shaders.
- **Lines.**
  - For every constellation and every `[idA, idB]` in `edges`, look up both stars' `direction` in `sky.stars` (build an id → star map once in `createOverlay`).
  - Set `n = max(1, ceil(angle(a, b) / 1°))`, using `angle` from `sim/maths.js` (handoff line 152). Sample `n + 1` points by spherical linear interpolation in the celestial frame and map each to local.
  - Stroke the piece between consecutive samples `i, i+1` only when both `project` and both are `skyVisible`.
  - Style: `strokeStyle = rgba(140,166,217, 0.28 * f.starVisibility)`, `lineWidth = dpr`, `lineCap = "round"`. Skip the whole pass when `f.starVisibility <= 0`.
- **Names.**
  - For every constellation, map `label` to local. If it projects and is `skyVisible`, `fillText(name, x, y)`.
  - Style: `font = (13 * dpr) + "px Georgia, serif"`, `textAlign = "center"`, `textBaseline = "middle"`, `fillStyle = rgba(220,226,245, 0.75 * f.starVisibility)`. No rotation: the overlay context is never rotated.
- **Trees** (only when `site === "alsos"`). Copy `drawAlsosTrees` (lines 1063–1129) verbatim as a module function with a module-level lazy cache. Changes:
  - `makeTerrainSampler("alsos")` becomes `makeTerrainSampler("alsos", maps)`.
  - The handoff's arguments `(ctx, width, height, forward, right, up, focal, vista, day)` come from `view`/`f` (`focal = 1 / f.pixel`, `day = f.day`).
- **Flowers** (only when `site === "pole"` and `f.floralNight > .005`, handoff line 1258). Copy `telesterionColors`, `makeTelesterionFlowers` and `drawTelesterionFlowers` (lines 976–1061) verbatim with a lazy cache. Changes:
  - `makeTerrainSampler("pole")` becomes `makeTerrainSampler("pole", maps)`.
  - `weatherVisualSeconds` becomes `view.weatherSeconds`.
  - `night` is `f.floralNight`.
- **Order** in `draw`: lines, names, trees, flowers.
- Import helpers from `./sim/index.js` (`dot`, `cross`, `unit`, `angle`, `clamp`, `smooth`, `hash`, `tau`, `moonRadius`, `sites`, `rad`, `makeTerrainSampler`, `surfaceVistaSample`). Slerp: `slerp(a, b, t) = unit(a·sin((1−t)θ) + b·sin(tθ))` with `θ = angle(a, b)` (use linear interpolation then `unit` when θ < 1e-6). Declare the `sin/cos` aliases locally.

**Commit:** user handles git.
<!-- END_TASK_1 -->

<!-- START_TASK_2 -->
### Task 2: Draw the overlay each frame

**Verifies:** oikoumene-observatory.AC2.9, AC2.10 (user)

**Files:**
- Modify: `assets/js/oikoumene/index.js`

**Implementation:**
- After the sky loads, create `overlay = createOverlay({ sky })`. Use `octx = overlayCanvas.getContext("2d")`.
- Each frame, after the GL draws:
  - `octx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height)`;
  - if the sky and maps are loaded, call `overlay.draw(octx, { f: surfaceFrame(... heightPx: overlayCanvas.height), starMatrix, vista: vistas.get(site) ?? null, maps, site, weatherSeconds: weather.seconds, dpr, width: overlayCanvas.width, height: overlayCanvas.height })`.
  - Reuse the frame's `surfaceFrame` result when the overlay and surface canvases have the same height. They do, because both are sized by the same ResizeObserver in Phase 4.
  - With no vista yet, `skyVisible` falls back to the horizon and giant tests only.
- The overlay also runs when GL is unavailable (it is pure CPU), so the no-WebGL fallback still shows lines and names over the dark background.
- Cleanup: `overlay.destroy()` (drops the caches).

**Verification:**
- Run `npm test --prefix assets`. Expected: all pass.
- Run `mix assets.build`. Expected: succeeds.
- Run `PGPASSWORD=1zc3edg5 mix test`. Expected: all pass.

User checks (report them as ready; do not attempt them yourself):
- **AC2.9:**
  - Figure lines and names appear at night.
  - Names stay horizontal while panning.
  - Lines and names disappear behind terrain and behind the giant's disc, but not behind its faint halo.
- **Telesterion** at "Soldier-and-Brother 12 Kaumateion, Sunwise 1:1, 06:29":
  - the flowers pulse as you pan;
  - compare a sunlit view of the same glade (no flowers glowing).
- **Alsos Machedatos:** trees stand in front of the sky and the figure lines.
- **AC2.10:**
  - background dots read dimmer than constellation stars;
  - the jaguar's nine marker stars, near Auxanyr, read as bright as constellation stars;
  - no nebula is drawn anywhere.

**Commit:** user handles git (`feat: oikoumene sky overlay`).
<!-- END_TASK_2 -->
