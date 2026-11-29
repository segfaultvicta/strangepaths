# Oikoumene Observatory Implementation Plan — Phase 8: Auroral flux tube

**Goal:** A faint, flickering auroral flux tube links the moon to the giant's polar regions. It has occasional strong surges fixed by simulation date and a fine wall-clock shimmer, and it is visible in the surface sky, the moon-orbit diagram and the globe.

**Architecture:** A pure module (`sim/aurora.js`) computes the tube geometry from a tilted dipole that turns with the giant, plus the brightness: baseline × shimmer(wall clock) × surge(simulation day). Each view draws the same per-frame geometry:
- **Surface:** soft additive ribbons drawn after the scene shader. They hide themselves behind terrain (vista depth), the giant (ray-sphere test) and the horizon cut. The scene shader adds footprint spots to the giant's disc.
- **Moon-orbit diagram:** glowing 2D curves, split into the parts behind and in front of the giant.
- **Globe:** glow spots where the tube enters the moon.

**Tech Stack:** plain ES modules, WebGL2, Canvas 2D, `node:test`.

**Scope:** Phase 8 of 8 from docs/design-plans/2026-11-28-oikoumene-observatory.md

**Codebase verified:** 2026-11-28

**Git:** Do NOT run any git commands. The user handles all git. "Commit" lines are notes for the user only.

**Test DB:** prefix every `mix test` with `PGPASSWORD=1zc3edg5`.

**Spec documents:** `panels-map.md` §6 (aurora hooks: frames, draw order in `drawMoonOrbit`, globe glow); `render-map.md` §2.3 (compositing), §3 (giant surface), §6.2 (vista lookup), §7.2 (horizon cut).

**Decisions recorded for this phase (approved 2026-11-28):**
- **The dipole is tilted 10°** from the giant's spin axis (the orbit normal), Io-like. It turns with the giant's 14-hour rotation in simulation time (`cloudRotation`). The design document's aurora section was updated to match.
- Surges are seeded per half-day slot of simulation time. Each slot has an 8% chance of an event, which builds over 10–60 minutes, fades over 0.5–6 hours and peaks at 3–8× baseline. That is about one event every 6 days, above 3× for well under 1% of the time.
- Shimmer is three wall-clock sines around 0.82.
- The surface ribbons are drawn after the scene and occlude themselves per fragment, so arc segments in front of the giant's disc stay visible. Footprint glow is added inside the scene shader's giant branch.
- Daylight fades the aurora by `1 − 0.55·smoothstep(.02, .6, day)`, less steeply than the stars.
- The colour (pale teal-violet), widths and gains are first guesses, kept as named constants for the user to tune.

---

## Acceptance Criteria Coverage

This phase implements and tests:

### oikoumene-observatory.AC3: Auroral flux tube
- **oikoumene-observatory.AC3.1 Success [auto]:** Both arcs start within the moon and end on Drakon's surface.
- **oikoumene-observatory.AC3.2 Success [auto]:** The two footpoints lie in Drakon's northern and southern magnetic hemispheres respectively.
- **oikoumene-observatory.AC3.3 Success [auto]:** `auroraIntensity` returns the same surge for the same simulation day.
- **oikoumene-observatory.AC3.4 Edge [auto]:** Over 10 simulated years, surges above 3× baseline occur, but in less than 5% of sampled time.
- **oikoumene-observatory.AC3.5 Success [auto]:** The aurora test prints the strongest surge dates as calendar strings.
- **oikoumene-observatory.AC3.6 Success [user]:** The tube is visible in the surface sky, the Drakon orbit diagram and the globe, and survives daylight better than stars.

---

<!-- START_SUBCOMPONENT_A (tasks 1-2) -->
<!-- START_TASK_1 -->
### Task 1: `sim/aurora.js`

**Verifies:** None directly (tested in Task 2)

**Files:**
- Create: `assets/js/oikoumene/sim/aurora.js`
- Modify: `assets/js/oikoumene/sim/index.js` (add the export)

**Implementation:** Imports: `dot, cross, unit, smooth, hash, rad, clamp` from `./maths.js`; `distance, giantRadius, moonRadius` from `./core.js`; `cloudRotation` from `./weather.js`.

```js
// ---- Tuning constants -------------------------------------------------------------
export const DIPOLE_TILT = 10 * rad          // field axis vs. the giant's spin axis (orbit normal)
export const DIPOLE_PHASE = 0                // magnetic longitude offset (rad) at rotation 0
export const BASELINE = .18                  // faint everyday brightness
export const SURGE_SLOT_DAYS = .5            // one surge chance per half day of simulation time
export const SURGE_PROBABILITY = .08         // chance that a slot holds a surge
export const SURGE_RISE_MINUTES = [10, 60]   // build-up time range
export const SURGE_DECAY_HOURS = [.5, 6]     // e-folding fade time range
export const SURGE_PEAK = [3, 8]             // peak brightness, multiples of baseline
export const SURGE_SEED = 7331
export const RIBBON_WIDTH_KM = 2000          // surface-view ribbon width
export const TUBE_POINTS = 48                // points per arc
export const AURORA_COLOR = [.55, .8, 1]
export const DAYLIGHT_FADE = .55             // fraction of brightness lost in full daylight
```

**`dipoleAxis(frame, time)`** returns the unit dipole axis in the orbit frame:

```js
export function dipoleAxis(frame, time) {
  const north = [0, 0, 1], prime = unit(frame.moon), east = cross(north, prime)
  // Same longitude convention as the giant's clouds (handoff drakonSurface, lines 753–754):
  // a feature fixed on the giant has longitude (relative to the moon direction) that
  // decreases as cloudRotation(time) increases.
  const lon = DIPOLE_PHASE - cloudRotation(time)
  const c = Math.cos(DIPOLE_TILT), s = Math.sin(DIPOLE_TILT)
  return unit([0, 1, 2].map(i => c * north[i] + s * (Math.cos(lon) * prime[i] + Math.sin(lon) * east[i])))
}
```

**`fluxTube(frame, time)`** → `{ north, south, footpoints: { north, south }, moon, axis, entry: { north, south } }`. Points are arrays of `[x, y, z]` in **km, orbit frame, centred on the giant**:
- `moon = frame.moon × distance` (handoff `giantAt`: the giant→moon vector in km). `m = dipoleAxis(frame, time)`. `p̂ = unit(moon)`.
- `λm = asin(dot(p̂, m))`, the moon's magnetic latitude.
- `L = |moon| / (giantRadius·cos²λm)` (dipole shell, in giant radii). `λf = acos(sqrt(1/L))`, the footpoint latitude.
- `e = unit(p̂ − dot(p̂, m)·m)` (magnetic equator direction in the moon's meridian plane). `point(λ) = L·giantRadius·cos²λ · (cos λ·e + sin λ·m)`.
- `north` = `TUBE_POINTS` points with λ evenly spaced from `λm` to `+λf`. `south` runs from `λm` to `−λf`. The first point of each is the moon's centre and the last lies on the giant's surface.
- `footpoints.north/south` = the last points.
- `entry.north` = unit tangent of the field line at λm, pointing toward increasing λ: the normalised derivative of `point(λ)` at λm. `entry.south = −entry.north`. These are where the tube passes through the moon.
- `axis = m`.

**Brightness:**

```js
const lerp = (range, t) => range[0] + (range[1] - range[0]) * t

// Seeded surge events, one chance per slot; same simulation day → same value.
export function surge(simDay) {
  const slot = Math.floor(simDay / SURGE_SLOT_DAYS)
  let total = 1
  for (let k = slot - 4; k <= slot; k++) {        // an event is cut off after 5·decay ≤ 30 h; it can start
                                                  // anywhere in its slot, so look back 4 half-day slots
    if (hash(k, SURGE_SEED) >= SURGE_PROBABILITY) continue
    const start = (k + hash(k, SURGE_SEED + 1)) * SURGE_SLOT_DAYS
    const rise = lerp(SURGE_RISE_MINUTES, hash(k, SURGE_SEED + 2)) / 1440
    const decay = lerp(SURGE_DECAY_HOURS, hash(k, SURGE_SEED + 3)) / 24
    const peak = lerp(SURGE_PEAK, hash(k, SURGE_SEED + 4) ** 2)
    const t = simDay - start
    if (t < 0 || t > rise + 5 * decay) continue
    const envelope = t < rise ? smooth(0, rise, t) : Math.exp(-(t - rise) / decay)
    total += (peak - 1) * envelope
  }
  return total
}

export const shimmer = seconds =>
  .82 + .10 * Math.sin(1.7 * seconds) + .05 * Math.sin(4.3 * seconds + 1.2) + .03 * Math.sin(9.1 * seconds + .4)

export const auroraIntensity = (simDay, wallSeconds) => BASELINE * shimmer(wallSeconds) * surge(simDay)

export const auroraDaylight = day => 1 - DAYLIGHT_FADE * smooth(.02, .6, day)
```

`hash` takes integers. Pass `k`, which may be negative near the epoch; the handoff's `Math.imul` hash handles negative integers.

**Commit:** user handles git.
<!-- END_TASK_1 -->

<!-- START_TASK_2 -->
### Task 2: Aurora tests

**Verifies:** oikoumene-observatory.AC3.1, AC3.2, AC3.3, AC3.4, AC3.5

**Files:**
- Test: `assets/test/oikoumene/aurora.test.mjs` (unit)

**Testing:** Use 50 times evenly spaced over `[newYearTotality, newYearTotality + 30]` (several giant rotations), with `frame = moonFrame(t)`.
- AC3.1: for both arcs, `|arc[0] − tube.moon| ≤ moonRadius` and `| |arc[last]| − giantRadius | ≤ 1e-6·giantRadius`. Each arc has `TUBE_POINTS` points.
- AC3.2: `dot(footpoints.north, axis) > 0` and `dot(footpoints.south, axis) < 0`.
- AC3.3: for 1,000 days `d` (including fractional days), `surge(d) === surge(d)`. `auroraIntensity(d, w)` gives identical values across repeated calls. For the same `d` and two different `w`, the ratio of the two intensities equals the ratio of the two `shimmer` values: the surge part depends on the simulation day only.
- AC3.4: sample `surge` every 10 minutes over 3,650 days from `newYearTotality`. The fraction of samples with `surge > 3` is greater than 0 and less than 0.05.
- AC3.5: from that sampling, take the 5 largest local maxima at least one day apart. For each, `t.diagnostic(formatDate(civilDayAt(time)).date + " " + formatDate(...).clock + "  ×" + peak.toFixed(1))`. Assert 5 diagnostics were produced and each date string is non-empty.

**Verification:** `npm test --prefix assets`. Expected: all pass. The output lists 5 surge dates; note them for the user's visual check.

**Commit:** user handles git (`feat: oikoumene aurora maths`).
<!-- END_TASK_2 -->
<!-- END_SUBCOMPONENT_A -->

<!-- START_TASK_3 -->
### Task 3: Surface view: ribbons and footprint spots

**Verifies:** oikoumene-observatory.AC3.6 (user)

**Files:**
- Create: `assets/js/oikoumene/gl/aurora.js`
- Modify: `assets/js/oikoumene/gl/surface.js` (footprint glow uniforms in the giant branch; expose the vista depth texture)
- Modify: `assets/js/oikoumene/index.js`

**Implementation:**
- **CPU per frame** (`index.js`). Take `tube = fluxTube(frame, time)` and `I = auroraIntensity(time, wallSeconds) × auroraDaylight(f.day)`. Convert every tube point `p` to the observer's local frame, in km:
  - `q = frame.toBody(p − tube.moon)`;
  - `P = location.local(q − (moonRadius + location.height)·location.zenith)`.

  Do the same for the giant centre (`p = [0,0,0]`) → `G`, and for both footpoints.
- **Ribbon geometry** (`createAurora(gl, { vistaDepth })` → `{ draw(u), destroy() }`).
  - For each arc, the tangent at each point is `unit(P[i+1] − P[i−1])` (one-sided at the ends). The side vector is `unit(cross(tangent, P[i]))·RIBBON_WIDTH_KM/2`.
  - Emit a triangle strip of `P ± side`, with attribute `s = ±1` and `along = i/(TUBE_POINTS − 1)`. Upload it each frame with `bufferSubData` (2 arcs × 48 × 2 vertices).
- **Vertex shader:** pinhole projection in homogeneous form, so the GPU clips at a near plane (the observer is inside the tube's root):

  ```glsl
  float w = dot(P, uForward);
  gl_Position = vec4(dot(P, uRight) / (uPlane * uAspect), dot(P, uUp) / uPlane, w - 2. * uNear, w);  // uNear = 0.5 km
  ```

- **Fragment shader** (`highp`). Let `ray = normalize(vP)` and `dist = length(vP)`. Discard if any of:
  1. `ray.z <= uSeaHorizon` (horizon cut, `render-map.md` §7.2);
  2. the vista lookup (same `s, t` as §6.2) hits with depth `< dist` (terrain in front);
  3. the ray hits the giant sphere (centre `uGiantCentre = G`, radius `giantRadius`) at a distance `< dist − 1.` km (giant in front).

  Then `fragColor = vec4(AURORA_COLOR * uIntensity * exp(-3. * vS * vS) * smoothstep(0., .04, vAlong) * uGain, 1.)` with `uGain = 0.9`. Draw it **after** the scene shader with additive blending (`blendFunc(ONE, ONE)`). Draw nothing when `uIntensity < .001`.
- **Footprint spots** (`surface.js` giant branch). Uniforms `uFoot[2]` (unit local normals `normalize(footpoint_local − G)`) and `uAuroraI`. After `D = drakonSurface(...)` and before the limb mix: `D += AURORA_COLOR * uAuroraI * 1.6 * exp(-pow(acos(clamp(dot(n, uFoot[i]), -1., 1.)) / .05, 2.))` for i = 0, 1.
- `aurora.destroy()` is pushed onto the cleanups when the aurora is created (only if GL exists), following the Phase 4 teardown rule.

**Commit:** user handles git.
<!-- END_TASK_3 -->

<!-- START_TASK_4 -->
### Task 4: Moon-orbit diagram curves

**Verifies:** oikoumene-observatory.AC3.6 (user)

**Files:**
- Modify: `assets/js/oikoumene/diagrams.js`

**Implementation:** `draw()` receives `tube` and `aurora` (intensity, before the daylight fade, since the diagrams are drawn from space). In `drawMoonOrbit` (the handoff structure from lines 1532–1581), for each arc:
- Map each point with `geometry.toSolarPlane(p / distance)`. Both frames are giant-centred, so no translation is needed (`panels-map.md` §6). Then apply the diagram's existing `project` and `depth`.
- Split the arc into segments:
  - **Back segments** (`depth(a) + depth(b) <= 0`) are stroked after the back orbit/moon and **before** `drawDrakon`.
  - **Front segments** are stroked **after** `drawDrakon`, with the front-orbit loop, before the front moon.
- Each segment is stroked twice:
  - `lineWidth = 5·dpr`, `rgba(140,205,255, .18·I/BASELINE·.5)`;
  - then `lineWidth = 1.2·dpr`, `rgba(190,230,255, .55·I/BASELINE·.5)`.
  Clamp alpha to 1.
- **Footprints:** after `drawDrakon`, a 3·dpr-radius disc in `rgba(190,230,255, clamp(.6·I/BASELINE·.5, 0, 1))` for each footpoint whose `depth ≥ 0`.
- The diagram's 65 ms weather refresh (Phase 7) already covers the shimmer.

**Commit:** user handles git.
<!-- END_TASK_4 -->

<!-- START_TASK_5 -->
### Task 5: Globe entry glows

**Verifies:** oikoumene-observatory.AC3.6 (user)

**Files:**
- Modify: `assets/js/oikoumene/gl/globe.js`
- Modify: `assets/js/oikoumene/index.js`

**Implementation:**
- **Uniforms:** `uAuroraEntry[2]` = `frame.toBody(tube.entry.north)` and `frame.toBody(tube.entry.south)` (unit, body frame), and `uAuroraI` = intensity (no daylight fade on the globe, which is seen from space).
- **Fragment shader:** after the `globeLight` multiply, so the glow survives daylight, and only where the ray hits, so the relief occludes it: `col += AURORA_COLOR * uAuroraI * 1.4 * exp(-pow(acos(clamp(dot(n, uAuroraEntry[i]), -1., 1.)) / .09, 2.))` for i = 0, 1. Here `n` is the sphere normal from the hit lat/lon.
- **Redraw:** while the globe is visible and `uAuroraI > .001`, mark the globe dirty at most every 33 ms (≈ 30 fps), because the shimmer runs on the wall clock. Otherwise keep the Phase 7 dirty rules.

**Verification:**
- Run `npm test --prefix assets`. Expected: all pass (prints the 5 strongest surge dates).
- Run `mix assets.build`. Expected: succeeds.
- Run `PGPASSWORD=1zc3edg5 mix test`. Expected: all pass.

User checks (report them as ready with the printed surge dates; do not attempt them yourself):
- **AC3.6, at a printed surge date and at an ordinary time:**
  - **Surface:** the tube appears as faint curtains rising toward the giant's poles and is clearly brighter during the surge. It is hidden behind terrain and behind the giant, but visible where it passes in front of the disc. Footprint spots glow on the giant.
  - **Moon-orbit diagram:** curves pass behind and in front of the giant correctly, with footprint dots.
  - **Globe:** glow spots near the moon's poles wander over the giant's 14-hour rotation.
  - **Daylight:** in a daylight view the aurora is still faintly visible while stars are gone.
- Tune the constants at the top of `sim/aurora.js` if needed.

**Commit:** user handles git (`feat: oikoumene auroral flux tube`).
<!-- END_TASK_5 -->
