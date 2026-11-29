# Oikoumene Observatory Implementation Plan — Phase 4: WebGL surface view

**Goal:** The full-bleed surface sky renders at native resolution (device pixel ratio capped at 2) with stars, the giant, the sun and terrain, at the default site (Synydron) and the default time (the Eclipse New Year epoch).

**Architecture:** WebGL2 on the surface canvas. Each frame makes two draws: (1) stars, additive, onto a black clear; (2) one full-screen scene shader that computes sky + giant + terrain per pixel and composites over the stars with premultiplied alpha (sky α = 0, giant α = limb antialias, terrain/sea α = 1). This reproduces the handoff's three-layer result exactly, with half the full-screen work (`render-map.md` §2.3). The slow pure builds (giant cloud map, per-site vista) run in a Web Worker. Per frame the CPU only computes `skyAt`, weather and uniforms.

**Tech Stack:** WebGL2 / GLSL ES 3.00, Web Worker (second esbuild entry point), plain ES modules.

**Scope:** Phase 4 of 8 from docs/design-plans/2026-11-28-oikoumene-observatory.md

**Codebase verified:** 2026-11-28

**Git:** Do NOT run any git commands. The user handles all git. "Commit" lines are notes for the user only.

**Test DB:** prefix every `mix test` with `PGPASSWORD=1zc3edg5`.

**Spec documents (read before starting):**
- `docs/implementation-plans/2026-11-28-oikoumene-observatory/render-map.md`: §1.2 camera, §1.3 per-frame uniforms, §1.4 per-pixel maths (port its pseudo-GLSL verbatim), §2.3 blending, §3 giant surface, §4 weather, §5 sun, §6 terrain/vista lookup, §7 stars, §10 input, §11 texture formats.
- `docs/implementation-plans/2026-11-28-oikoumene-observatory/handoff-map.md` §1 inventory.
- Handoff source: `docs/reference/oikoumene/world-that-was.html` (line numbers below refer to it).

**Decisions recorded for this phase (approved 2026-11-28):**
- WebGL2 for the surface (and later the globe). If `getContext("webgl2")` returns null, show the fallback message. `/observatory` stays WebGL1 and is not touched.
- Two draws instead of the design's three passes (identical result).
- Stars are culled at `z ≤ seaHorizon` in their vertex shaders. Required: the vista leaves uncovered sky just below z = 0 at Synydron and Teratourgeion.
- The star shader copied from `observatory.js` gets the handoff's pinhole projection instead of the fisheye.
- Eased zoom on the surface camera: field of view 20°–120°, default 90° (the handoff's fixed value). Wheel/pinch/keys, with `/observatory`'s easing constants. Pan uses `/observatory`'s critically damped follow, no momentum.
- Accepted differences from the handoff: slightly stair-stepped terrain silhouettes at high DPI (vista texels ≈ 0.2°), slightly softer-looking lightning at 60 fps, and a one-pixel soft edge on the sun disc.
- Asset-load failure handling (AC6.2) is built in this phase because loading is built here.

---

## Acceptance Criteria Coverage

This phase implements (verified by the user, not automated tests):

### oikoumene-observatory.AC1: Page and layout
- **oikoumene-observatory.AC1.3 Success [user]:** The sky fills the root at native resolution (device pixel ratio capped at 2).

### oikoumene-observatory.AC6: Failures and lifecycle
- **oikoumene-observatory.AC6.1 Failure [user]:** Without WebGL, the fallback message shows; the time bar and 2D diagrams still work.
- **oikoumene-observatory.AC6.2 Failure [user]:** A failed asset load shows a status message without crashing the hook.
- **oikoumene-observatory.AC6.3 Success [user]:** Navigating away stops the animation loop and releases GL contexts.

(AC6.1's "time bar and 2D diagrams still work" is completed by Phases 5 and 7, which must keep working when the GL context is missing. This phase makes the no-WebGL path return early without throwing and without blocking non-GL parts.)

---

<!-- START_SUBCOMPONENT_A (tasks 1-3) -->
<!-- START_TASK_1 -->
### Task 1: `sim/weather.js` — giant clouds, flow and lightning

**Verifies:** None directly (Task 3 smoke test; visual check by the user)

**Files:**
- Create: `assets/js/oikoumene/sim/weather.js`
- Modify: `assets/js/oikoumene/sim/index.js` (add `export * from "./weather.js"`)

**Implementation:** Follow the Phase 2 porting rules (verbatim copy; only module boundaries and parameterisation change). Copy:
- lines 526–548 (`storms`, `periodicNoise`, `strikeVariants`)
- lines 550–664 (`buildCloudMap`)
- line 667 (`flowWidth`, `flowHeight`)
- lines 675–692 (the `flowBands`/`flowStorms` precompute), as module-level code computing module constants
- lines 733–736 (`flowSample`), but with the flow array as its first parameter: `flowSample(flow, index, right, down, downRight, axis, u, v)`. In the handoff it reads the global `flow`, which this plan moves inside `createWeather()`; callers (Phase 7's `drakonSurface`) pass `weather.flow`.
- lines 738–745 (`drakonAxes`)

Port `updateWeather` (lines 695–731) and its mutable state as a factory. **Inside the closure:** `flow` (668), `stormLightning`, `lightningSheet`, `lightningFork` (671–673) and `weatherVisualSeconds` (694). **At module level, shared and never mutated:** `flowBands` and `flowStorms` (669–670, filled by the precompute at 675–692).

```js
// Wall-clock weather on the giant. Lightning rescheduling depends on call cadence,
// exactly as in the handoff (an expired flash is rescheduled from the moment of the
// call that notices it), so this is stateful by design.
export function createWeather() {
  // ...state copied from lines 668–673/694, created fresh per instance...
  return {
    update(moment) { /* body of updateWeather, verbatim */ },
    get flow() { return flow },                       // Float32Array(flowWidth * flowHeight * 2)
    get lightningSheet() { return lightningSheet },   // [3][10]
    get lightningFork() { return lightningFork },     // [3][10]
    get seconds() { return weatherVisualSeconds },
  }
}

// The giant's clouds turn once every 14 hours of simulation time (handoff line 749).
export const cloudRotation = time => tau * wrap(time * earthHoursPerDay / 14, 1)
```

Import helpers from `./maths.js` and constants from `./core.js`.

**Commit:** user handles git.
<!-- END_TASK_1 -->

<!-- START_TASK_2 -->
### Task 2: `sim/surface-frame.js` — per-frame surface uniforms

**Verifies:** None directly (Task 3 smoke test; visual check by the user)

**Files:**
- Create: `assets/js/oikoumene/sim/surface-frame.js`
- Modify: `assets/js/oikoumene/sim/index.js` (add the export)

**Implementation:** Copy `surfaceSunAppearance` (lines 800–809) verbatim and export it. Add `export const nightSky = [.014, .012, .037]` (line 666). Then:

```js
// Everything drawSurfaceSky (handoff 1140–1167) computes once per frame, plus the derived
// constants listed in render-map.md §1.3. camera = { bearing, altitude, fieldOfView } in radians.
export function surfaceFrame({ time, siteKey, location, camera, heightPx }) { ... }
```

It returns a plain object with: `forward, right, up` (handoff line 1140); `frame = moonFrame(time)`; `reading = skyAt(time, location, frame)`; `sun`, `giant`; `plane = tan(fov/2)`, `pixel = 2*plane/heightPx`; `size`, `giantLimit`, `exactLimb`; `sunLimit = cos(discRadius)`, `glareFalloff`, `glareBrightness`; `day`, `blush`, `skyColor`, `lowColor` (with `planetGlow`); `polar`, `rim`, `far`; `seaHorizon`; `floralNight`; `coverage`; `starVisibility = 1 − smooth(.02, .43, day)`; the giant axes `drakonAxes(frame, v => location.local(frame.toBody(v)))` as `prime, east, north`; and every derived constant in §1.3 (`hazeTarget, rimSea, hazeAmp, lightBase, lightDiffuse, skyNear, farSkylight, shineAmp, reflectAmp, glareAmp`). All formulas come from §1.3 and the cited handoff lines. Do not invent new ones. `siteKey` replaces the handoff's `selectedSite` checks.

**Commit:** user handles git.
<!-- END_TASK_2 -->

<!-- START_TASK_3 -->
### Task 3: Structural smoke tests

**Verifies:** None (no AC; proves the new pure modules run DOM-free and return sane shapes)

**Files:**
- Test: `assets/test/oikoumene/surface.test.mjs` (unit)

**Testing:**
- Two `createWeather()` instances given the same `update` moment sequence (e.g. 0, 0.016, …, 10 s) end with identical `flow` arrays and lightning tables.
- `buildCloudMap()` returns `width 1440, height 720`, `color.length === 1440*720*3` and three lightning maps of the same length.
- `surfaceFrame` at each fixture `simulationDay`, for its site (or `near` for the reference sample), with camera `{ bearing: 174°, altitude: 24°, fieldOfView: 90° }` and `heightPx: 800`, returns only finite numbers. `seaHorizon` is −0.0512 ± 1e-4 for `rim` (location height 8.36) and exactly 0 for `near`. `day` is in [0, 1].

**Verification:** `npm test --prefix assets`. Expected: all pass.

**Commit:** user handles git.
<!-- END_TASK_3 -->
<!-- END_SUBCOMPONENT_A -->

<!-- START_TASK_4 -->
### Task 4: Worker, esbuild entry point, template strings

**Verifies:** None (infrastructure)

**Files:**
- Create: `assets/js/oikoumene/worker.js`
- Modify: `config/config.exs:41` (esbuild args)
- Modify: `lib/strangepaths_web/live/oikoumene_live.html.heex` (root attribute and message element)

**Implementation:**

`worker.js` (module-free once bundled; no DOM). A `vista` request that arrives before `maps` is queued and served once `maps` arrives:

```js
import { buildCloudMap } from "./sim/weather.js"
import { buildSurfaceVista } from "./sim/terrain.js"

let maps = null
const waiting = []
const sendVista = key => {
  const vista = buildSurfaceVista(key, maps)
  self.postMessage({ type: "vista", key, vista },
    [vista.depths.buffer, vista.colors.buffer, vista.normals.buffer, vista.material.buffer])
}
self.onmessage = ({ data }) => {
  if (data.type === "maps") {
    maps = { width: data.width, height: data.height, elevation: data.elevation, colors: data.colors }
    const cloud = buildCloudMap()
    self.postMessage({ type: "cloud", cloud }, [cloud.color.buffer, ...cloud.lightningMaps.map(m => m.buffer)])
    while (waiting.length) sendVista(waiting.shift())
  } else if (data.type === "vista") {
    if (maps) sendVista(data.key)
    else waiting.push(data.key)
  }
}
```

`config/config.exs` line 41 becomes:

```elixir
      ~w(js/app.js js/oikoumene/worker.js --bundle --target=es2017 --outdir=../priv/static/assets --external:/fonts/* --external:/images/*),
```

With two entry points, esbuild's outbase is `js/`, so the outputs are `priv/static/assets/app.js` (unchanged path) and `priv/static/assets/oikoumene/worker.js`.

Template: add to the root `div`:

```heex
  data-worker={Routes.static_path(@socket, "/assets/oikoumene/worker.js")}
```

and replace the message element with:

```heex
  <p
    data-message
    class="oikoumene-message"
    role="status"
    hidden
    data-label-loading="Preparing the sky…"
    data-label-failed="Part of the sky could not be loaded."
  ></p>
```

**Verification:**
- Run `mix assets.build`. Expected: succeeds, and `priv/static/assets/oikoumene/worker.js` and `priv/static/assets/app.js` both exist.
- Add a test to `test/strangepaths_web/live/oikoumene_live_test.exs` (completes AC1.5 for the new asset): read `data-worker` from `#oikoumene` and assert `get(conn, path) |> response(200)`. `priv/static/assets/` is not git-ignored, so the built worker is present once `mix assets.build` has run; run the build before the tests. Tell the user that the built `priv/static/assets/oikoumene/worker.js` must be committed with the rest of `priv/static/assets/`, or this test fails on a fresh checkout.
- Run `PGPASSWORD=1zc3edg5 mix test test/strangepaths_web/live/oikoumene_live_test.exs`. Expected: passes. The name-rule test now also checks the two new `data-label-*` strings. The Phase 3 asset test counts only `/images/` attributes, so `data-worker` does not change its count of 5.

**Commit:** user handles git.
<!-- END_TASK_4 -->

<!-- START_TASK_5 -->
### Task 5: `gl/context.js` — WebGL2 helpers

**Verifies:** None (infrastructure)

**Files:**
- Create: `assets/js/oikoumene/gl/context.js`

**Implementation:** Exports:
- `program(gl, vertexSource, fragmentSource)`: compile and link. On failure, throw an `Error` containing the shader info log.
- `texture(gl, { width, height, internalFormat, format, type, data, filter = gl.LINEAR, wrapS = gl.CLAMP_TO_EDGE, wrapT = gl.CLAMP_TO_EDGE })` → `WebGLTexture`. Set `gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)` before uploading; no mipmaps.
- `updateTexture(gl, tex, { width, height, format, type, data })` (`texSubImage2D`).
- `fullscreenTriangle(gl)` → a VAO drawing one triangle covering clip space (vertices `(-1,-1), (3,-1), (-1,3)`).
- `imagePixels(blob)` → `Promise<{ width, height, data: Uint8ClampedArray }>` via `createImageBitmap(blob, { colorSpaceConversion: "none", premultiplyAlpha: "none" })`, then draw onto a 2D canvas with `{ willReadFrequently: true }` and `getImageData`.

**Commit:** user handles git.
<!-- END_TASK_5 -->

<!-- START_TASK_6 -->
### Task 6: `gl/stars.js` — named-star sprites and background dots

**Verifies:** None directly (visual)

**Files:**
- Create: `assets/js/oikoumene/gl/stars.js`

**Implementation:** `createStars(gl, { sky, background, starAtlasImage })` → `{ draw(u), destroy() }`. `u` carries `starMatrix` (Float32Array(9), column-major, celestial → local ENU), `forward, right, up, plane, aspect, seaHorizon, visibility, dpr, viewport, fieldOfViewDeg`.

- **Star matrix (computed in `index.js` each frame):** `M = L · B · C`. `C` is `celestialToOrbit` from `sky.js`, `B` is `frame.toBody` and `L` is `location.local`. Build it by applying the chain to the basis vectors `[1,0,0], [0,1,0], [0,0,1]`; each result is one column.
- **Named stars** (all `sky.stars`, i.e. pole, figure and asterism kinds): copy the star program from `assets/js/observatory.js` line 89 (vertex + fragment) and its 6-vertex-per-star buffer layout (48-byte stride: pos@0, col@12, radius@24, intensity@28, group@32, corner@36, sprite@44; corners `[[-1,-1],[1,-1],[-1,1],[-1,1],[1,-1],[1,1]]`). Rewrite the copy as GLSL ES 3.00 (`#version 300 es`, `in`/`out`). Changes:
  1. `vec3 d = uStarMatrix * pos;`
  2. Pinhole projection replaces the fisheye: `float z = dot(d, uForward); vec2 clipXY = vec2(dot(d, uRight), dot(d, uUp)) / z / (uPlane * vec2(uAspect, 1.));`
  3. Cull (`gl_Position = vec4(2., 2., 2., 1.)`) if `z <= 0.` or `d.z <= uSeaHorizon`.
  4. Brightness: every named star uses `constellationBrightness = 2.0` (no `group` test; the jaguar's markers are as bright as constellation stars). Multiply `light` by `uVisibility`.
  5. `scale = dpr * min(W, H) / 900 * 0.72 * sqrt(90 / fieldOfViewDeg)`.
  Upload the star atlas from the RGBA pixel data that `imagePixels` returns (Task 9): `RGBA8`/`RGBA`/`UNSIGNED_BYTE`, LINEAR, CLAMP, no mipmaps, matching the sampling in `observatory.js` lines 150–154 (the shader reads only `.rgb`). The `group` attribute at byte 32 is written as `0` for every named star (it is unused after change 4). Blend: `blendFunc(SRC_ALPHA, ONE)`.
- **Background dots:** upload the `background-stars.bin` ArrayBuffer unchanged as an `ARRAY_BUFFER`. Attributes, stride 16:
  - `pos` vec3 FLOAT at 0
  - `radius100` UNSIGNED_BYTE (not normalised) at 12
  - `packed` UNSIGNED_BYTE at 13
  In the shader, decode `paletteIndex = floor(packed / 32.)` and `intensity = .25 + .75 * mod(packed, 32.) / 31.`. Use the same matrix, projection and cull as above. `gl_PointSize = max(1., radius100 / 100. * uDpr * .9)`. Fragment: round soft point (`1 − smoothstep(.35, .5, length(gl_PointCoord − .5))`) × `uPalette[paletteIndex]` (uniform `vec3[8]` from `sky.background.palette`) × intensity × `0.6 * uVisibility`. Blend: additive (`SRC_ALPHA, ONE`). Draw with `gl.POINTS`, count `sky.background.count`.
- `draw` renders background dots first, then named stars. `destroy` deletes buffers, textures and programs.

**Commit:** user handles git.
<!-- END_TASK_6 -->

<!-- START_TASK_7 -->
### Task 7: `gl/surface.js` — scene shader (sky, giant, terrain)

**Verifies:** None directly (visual)

**Files:**
- Create: `assets/js/oikoumene/gl/surface.js`

**Implementation:** `createSurface(gl)` → `{ setVista(vista), setCloudMap(cloud), draw(frame, weather, extras), destroy() }`.

**Fragment shader** (`#version 300 es`, `precision highp float; precision highp int;`): a port of `render-map.md` §1.4, in order:
- Ray from `gl_FragCoord` (§1.2: `uv = (gl_FragCoord.xy − .5·uResolution)·uPixel; ray = normalize(uForward + uv.x·uRight + uv.y·uUp)`).
- Terrain (vista hit).
- Distant sea (`uRim && r.z < uSeaHorizon`).
- Open sky with sun disc, giant disc and halo.
- Vignette.

Constants are verbatim. Changes:
- The sun disc uses a one-pixel soft edge instead of the hard threshold: `mix(col, vec3(1., .96, .78), smoothstep(uSunLimit − uPixel·.5·sinLimit, uSunLimit, sunCos))`, where `sinLimit = sqrt(1 − uSunLimit²)` is passed as a uniform.
- **Output (premultiplied, §2.3):**
  - Terrain or distant sea: `fragColor = vec4(vig·col, 1.)`.
  - Inside the giant's limb: `fragColor = vec4(vig·(mix(sky, D, α) + halo), α)`.
  - Otherwise (open sky, including the halo outside the limb): `fragColor = vec4(vig·(sky + halo), 0.)`.
  - Draw with `gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)` over the star layer. The result is `vig·(mix(sky,D,α)+halo) + stars·(1−α)`, identical to the handoff.

**Giant surface** (`drakonSurface`, handoff 747–794, §3.1): uniforms `uPrime, uEast, uNorth, uCloudRotation, ambient .065`.
- Latitude/longitude → `u, v` as in lines 752–755.
- Flow: manual bilinear from an RG32F 144×73 NEAREST texture using the node-aligned indices of lines 756–763 (`col = floor(u·144)` wrapping, `row = floor(v·72)` clamped). Use `texelFetch`.
- Cloud colour: RGBA8 1440×720, LINEAR, `wrapS = REPEAT`, `wrapT = CLAMP_TO_EDGE`, sampled at `s = fract(u + drift/τ)`, `t = clamp(v + lift/π, .5/720., 1. − .5/720.)`.
- Downstream tap and lightning lookups via `texelFetch` at the integer texel of lines 771 and 784. Lightning uses three RGBA8 1440×720 NEAREST textures storing `(owner, sheet, fork, 0)`. The sheet and fork sums use uniforms `uSheet[30]`, `uFork[30]` indexed `variant·10 + owner`.
- Lighting and colour mixing exactly as lines 781–792.

**Canopy glow** (Telesterion, lines 1200–1203) needs the handoff's integer `hash` and `noise` in GLSL:

```glsl
float hash(int x, int y) {
  uint v = uint(x) * 374761393u + uint(y) * 668265263u;
  v = (v ^ (v >> 13u)) * 1274126177u;
  return float(v ^ (v >> 16u)) / 4294967296.;
}
float noise(vec2 p) {
  ivec2 i = ivec2(floor(p)); vec2 f = p - floor(p); vec2 w = f * f * (3. - 2. * f);
  return mix(mix(hash(i.x, i.y), hash(i.x + 1, i.y), w.x), mix(hash(i.x, i.y + 1), hash(i.x + 1, i.y + 1), w.x), w.y);
}
```

**Vista textures** (`setVista`), all 1536×596, NEAREST, CLAMP_TO_EDGE (§11 "simplest (WebGL2)"):
- `R32F` depth (0 = no hit)
- `RGBA8` colour.rgb + material (A = 0/1/2; decode `int(a·255.+.5)`)
- `RGBA8` normal, stored as `byte = int8 + 128`; decode `(byte − 128)/127`

Lookup (§6.2): `s = fract(atan(r.x, r.y)/τ)`, `t = ((r.z + 1.)·297.5 + .5)/596.`. A hit iff `r.z <= 1.` and depth > 0.

**Cloud textures** (`setCloudMap`): convert `color` RGB → RGBA8. Pack each lightning map's `(owner, sheet, fork)` triples into RGBA8.

**Per-frame uniforms** (`draw`):
- every field from `surfaceFrame`;
- `uResolution`;
- `uCloudRotation = cloudRotation(time)`;
- `uWeatherPhase`: the handoff's `weatherVisualSeconds·2` term, wrapped to [0, 2π) on the CPU;
- the flow texture via `updateTexture` every frame;
- `uSheet`/`uFork` flattened from `weather.lightningSheet`/`lightningFork`.

Before the vista for the current site has arrived, `uHasVista = false` skips the terrain branch.

**Commit:** user handles git.
<!-- END_TASK_7 -->

<!-- START_TASK_8 -->
### Task 8: `camera.js` — surface camera with eased zoom and damped pan

**Verifies:** None directly (visual)

**Files:**
- Create: `assets/js/oikoumene/camera.js`

**Implementation:** `createSurfaceCamera({ bearing, altitude, fieldOfView })` (radians) → `{ state, step(dtMs), reset(site), attach(canvas) → detach, setView(view) }`. Constants copied from `assets/js/observatory.js` lines 13–22: `ZOOM_PER_PIXEL = 0.02` (degrees per wheel pixel), `ZOOM_TAU_MS = 220`, `PAN_WEIGHT_MS = 300`. Limits: FOV 20°–120°, altitude ±89.9°, bearing wrapped to [0, 2π).
- **Pan:** a goal `{bearing, altitude}`, followed by the critically damped spring in `observatory.js` lines 264–275 (`springAxis`, no momentum, settles and snaps). Bearing wraps: before each step, shift the goal by multiples of 2π so it is within π of the state.
- **Drag** (handoff lines 2652–2665): primary button only; `setPointerCapture`; "grab the sky" mapping. The goal bearing changes by `(lastX − clientX)·sensitivity` and the goal altitude by `(clientY − lastY)·sensitivity`, with `sensitivity = state.fieldOfView / clientHeight`. The drag ends on `lostpointercapture`.
- **Keys** (lines 2672–2676): ArrowLeft/Right/Up/Down move the goal by 8° and call `preventDefault`. `+`/`=` narrow the FOV goal by 3°; `-` widens it by 3°.
- **Wheel** (`observatory.js` lines 309–317): `dy = deltaY × (deltaMode 1 ? 33 : deltaMode 2 ? clientHeight : 1)`, clamped to ±150. `fovGoal = clamp(fovGoal + dy·ZOOM_PER_PIXEL°, 20°, 120°)`. Call `preventDefault` (register the listener with `{ passive: false }`).
- **Pinch:** with two active pointers, set `fovGoal = clamp(startFov · startDistance / currentDistance, 20°, 120°)`.
- **Zoom easing** (`observatory.js` lines 241–244): `fov += (goal − fov)·(1 − exp(−dt/ZOOM_TAU_MS))`, snapping when within 0.01°.
- `reset(site)` sets state and goal to `siteDefaults(site)` (handoff lines 497–498) and leaves the FOV alone. `siteDefaults(siteKey)` is defined and exported in this module (see Task 9).
- `setView({bearing, altitude, fieldOfView})` sets state and goal immediately (used by persistence in Phase 5).

**Commit:** user handles git.
<!-- END_TASK_8 -->

<!-- START_TASK_9 -->
### Task 9: `index.js` — wiring, loading, loop, lifecycle

**Verifies:** oikoumene-observatory.AC1.3, AC6.1, AC6.2, AC6.3 (user)

**Files:**
- Modify: `assets/js/oikoumene/index.js` (replace the Phase 1 stub body of `createOikoumene`; the hook object stays the same)

**Implementation of `createOikoumene(root)`.** Keep a `cleanups` array. `destroy()` runs every cleanup in reverse, then sets `destroyed = true`.

1. **Elements:** query `[data-surface]`, `[data-overlay]`, `[data-fallback]`, `[data-message]`.
2. **Music player:** copy `assets/js/observatory.js` lines 497–505 (`#music-player` ResizeObserver sets `root.style.bottom`).
3. **Status helper:** `showMessage(key)` sets `message.textContent = message.dataset[key]` (e.g. `labelLoading`, `labelFailed`) and `message.hidden = false`; `hideMessage()` hides it.
4. **GL:** `gl = surface.getContext("webgl2", { alpha: false, antialias: false, premultipliedAlpha: false })`.
   - If `gl` is null, unhide `[data-fallback]` and skip only GL resource creation and GL draws (steps marked **GL**). Do not throw. Asset loading, the worker, the weather, the camera and the rAF loop **always** run, because later phases' 2D parts (time bar, overlay, diagrams) need them without WebGL (AC6.1).
   - Listen for `webglcontextlost`: call `preventDefault`, unhide the fallback, and set a flag that stops GL drawing.
5. **Resize:** a ResizeObserver on `root` sets `surface.width = round(clientWidth × dpr)` and `surface.height = round(clientHeight × dpr)`, with `dpr = Math.min(window.devicePixelRatio || 1, 2)`. Do the same for the overlay canvas (cleared; the overlay is drawn in Phase 6).
6. **Loading:** call `showMessage("labelLoading")`, then `Promise.all` over:
   - `loadSky({ skyUrl: root.dataset.sky, backgroundUrl: root.dataset.background })`;
   - `fetch(root.dataset.starAtlas)`, `fetch(root.dataset.colors)` and `fetch(root.dataset.heightmap)`, each checking `response.ok` → `blob()` → `imagePixels`.

   Then `elevation = decodeHeightmapRG(heightmap.data)` and `maps = { width: 1440, height: 720, elevation, colors: colors.data }`.
   - On any rejection: `console.error(error)`, then `showMessage("labelFailed")`. Keep the hook alive: `destroy()` must still work, and nothing throws out of `mounted()`.
7. **Worker:** `new Worker(root.dataset.worker)`. Post `{ type: "maps", width, height, elevation: elevation.slice(), colors: colors.data.slice() }` (copies, because the main thread keeps `maps` for Phase 6 visibility tests). Then post `{ type: "vista", key: site }`.
   - Cache vistas by key in a `Map`. On `cloud`, call `surfaceGL.setCloudMap`. On `vista`, cache it and call `setVista` if it is for the current site.
   - Hide the loading message when both the first vista and the cloud map have arrived.
   - `worker.onerror` → `showMessage("labelFailed")`.
   - Cleanup: `worker.terminate()`.
8. **State (Phase 5 makes this interactive):** `time = newYearTotality`, `site = "near"`. Until `maps` has loaded, `location = locationFor(sites[site].lat, sites[site].lon, 0)` (height 0, because `siteLocation` needs the heightmap for the rim); once `maps` arrives (or never, if loading failed), set `location = siteLocation(site, maps)`. Camera = `createSurfaceCamera({ bearing: 174°, altitude: 24°, fieldOfView: 90° })` with `attach(surface)`.
   - Create `weather = createWeather()` and `epoch = null` (set to the first rAF timestamp) up front.
   - **GL:** create `stars = createStars(gl, { sky, background, starAtlasImage })` and `surfaceGL = createSurface(gl)` once their inputs have loaded.
9. **Loop:** `requestAnimationFrame(frame)`, with no throttle. Each frame:
   - `dt = min(120, now − last)` ms;
   - `weather.update((now − epoch)/1000)`;
   - `camera.step(dt)`;
   - `f = surfaceFrame({ time, siteKey: site, location, camera: camera.state, heightPx: surface.height })`;
   - the star matrix from `f.frame` and `location`.
   - If GL is usable and assets are loaded: `gl.viewport`, `gl.clearColor(0,0,0,1)`, `gl.clear`, `stars.draw(...)`, `surfaceGL.draw(f, weather, ...)`.
   - Cleanup: `cancelAnimationFrame`.
10. **Teardown:** push each cleanup onto `cleanups` at the moment its object is created (`stars.destroy()`, `surfaceGL.destroy()`, the context-loss call `gl.getExtension("WEBGL_lose_context")?.loseContext()`, each observer's `disconnect()`). `destroy()` then tears down only what exists. It must not throw without WebGL or after a failed load (AC6.2, AC6.3).

Put the small `siteDefaults(siteKey)` helper (bearing/altitude in radians from `sites[key].azimuth/elevation`) in `camera.js` and export it from there; `reset` uses it and `index.js` imports it (never the other way round, to avoid a circular import).

**Verification:**
- Run `npm test --prefix assets`. Expected: all pass.
- Run `mix assets.build`. Expected: succeeds.
- Run `PGPASSWORD=1zc3edg5 mix test`. Expected: all pass.
- User checks (do not attempt them yourself; report that they are ready):
  - Open `/observatory/oikoumene` beside `docs/reference/oikoumene/world-that-was.html` at Synydron, Eclipse New Year epoch, with the default view. The sky, the giant (clouds moving, lightning), the sun, terrain, water shimmer and stars should match (AC1.3).
  - Disable WebGL2 (e.g. `chrome://flags` or a browser without WebGL2). The fallback message shows (AC6.1).
  - Block one asset URL in devtools. The status message shows and the page doesn't crash (AC6.2).
  - Navigate to another page. The devtools Performance panel shows no running rAF loop, and the context is lost (AC6.3).

**Commit:** user handles git (`feat: oikoumene WebGL surface view`).
<!-- END_TASK_9 -->
