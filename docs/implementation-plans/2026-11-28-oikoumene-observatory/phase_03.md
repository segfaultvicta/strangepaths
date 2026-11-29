# Oikoumene Observatory Implementation Plan — Phase 3: Sky bake

**Goal:** The ancient sky is baked from the Planes' catalogue into static assets, and the terrain maps are converted for the browser.

**Architecture:** An offline Node script (built-ins only) runs pure, tested bake functions and writes static files to `priv/static/images/oikoumene/`. A small runtime module (`sky.js`) loads the bake and maps celestial directions into the simulation's frames. The bake is run by hand with a seed; it is not part of `mix assets.build`.

**Tech Stack:** Node 24 (`node:zlib` incl. `zlib.crc32`, `node:fs`, `node:test`), plain ES modules.

**Scope:** Phase 3 of 8 from docs/design-plans/2026-11-28-oikoumene-observatory.md (sky sections revised 2026-11-28: no nebulae, jaguar moved, figures keep their pole angle)

**Codebase verified:** 2026-11-28

**Git:** Do NOT run any git commands. The user handles all git. "Commit" lines are notes for the user only.

**Test DB:** prefix every `mix test` with `PGPASSWORD=1zc3edg5`.

---

## Acceptance Criteria Coverage

This phase implements and tests:

### oikoumene-observatory.AC1: Page and layout
- **oikoumene-observatory.AC1.5 Success [auto]:** All assets the page references return 200.

### oikoumene-observatory.AC2: The ancient sky
- **oikoumene-observatory.AC2.1 Success [auto]:** Auxanyr is at Telesterion's zenith (altitude 90° ± 0.01°) at every sampled simulation time.
- **oikoumene-observatory.AC2.2 Success [auto]:** Auxanyr, The Stillness, The Song, the Empty Space boundary, and catalogue background stars inside the cap but outside the jaguar's old and new triangles and outside the Empty Space match the catalogue (Y→Z) within 1e-6. (One catalogue star, `b04589`, lies just inside the Empty Space boundary and is dropped.)
- **oikoumene-observatory.AC2.3 Success [auto]:** All 12 scattered figures lie entirely outside the cap, and their centres are pairwise at least the minimum separation apart.
- **oikoumene-observatory.AC2.4 Success [auto]:** Each figure keeps its shape: pairwise angular distances between its stars are unchanged within 1e-6.
- **oikoumene-observatory.AC2.5 Success [auto]:** Each figure keeps its angle to the pole: the direction toward the pole at its old centre, carried by the figure's move, points along the great circle toward the pole at its new centre within 0.5°.
- **oikoumene-observatory.AC2.6 Success [auto]:** The same seed yields byte-identical outputs; a different seed changes placement.
- **oikoumene-observatory.AC2.7 Edge [auto]:** Background star count outside the cap is within 5% of the catalogue's background density (stars per steradian) times the area outside the cap; no background star lies inside the Empty Space boundary.
- **oikoumene-observatory.AC2.8 Success [auto]:** The jaguar asterism (its nine marker stars and the dense triangle of background stars around them) moves rigidly toward the pole so its tip is 8° ± 0.01° from Auxanyr; no other background star lies inside the moved triangle; the uncovered part of the old triangle holds background stars at the catalogue's density within 15%.

---

## Catalogue facts (verified 2026-11-28 by probing `priv/static/images/observatory/sky-catalogue.json`)

- Version `"1.1.2"`. Top-level keys: `version, projection, stars, constellations, emptySpace, defaults, worldGeometry, rendering`.
- Catalogue frame: **+Y = pole** (Auxanyr), X = chart-right, Z = chart-up. It covers the **northern hemisphere only** (`worldGeometry.southernHemisphere: false`; every star has y ≥ 0).
- `stars` (24,919), each `{id, direction:[x,y,z], radius, colour:[r,g,b], intensity, group, originalColour, sprite}`:
  - 205 figure stars, ids `cNN-MM`, `group` 0–13.
  - 24,704 background stars, ids `b#####`, `group` −1.
  - 9 jaguar marker stars `f00`–`f08`, `group` −1, sprite 15.
  - `auxanyr`, `group` −2, direction exactly `[0,1,0]`, sprite 14.
- `constellations` (14): ids `constellation-00` … `constellation-13`, each `{id, name, starIds, edges:[[idA,idB],...], direction, lore}`. `direction` is the figure's centre. `constellation-12` is "The Stillness" and `constellation-13` is "The Song" (both Tetrad, kept unchanged). `constellation-00`–`-11` are scattered. Some stars are on no edge (`c04-15`, `c06-08`, `c06-09`, `c06-10`, `c10-10`) and still move with their figure.
- `emptySpace`: `{id, name, direction, boundary: Array(120) of [x,y,z]}`. Exactly one catalogue star lies inside its boundary: background star `b04589` (19.03° from the pole, 0.24° inside the edge). The bake drops it.
- Jaguar: the outer triangle's vertices are `f00` (tip, 18.0° from the pole), `f01` (43.4°) and `f02` (43.6°). Its dense field is ~1,800 extra `b*` stars inside that triangle. They are not listed by id, so membership is by region.
- `rendering.orientationCorrections` is metadata and is **ignored** (figures keep their current pole angle). `projection`, `rendering.nebularVeil` and `nebula-atlas.png` are **not used** (no nebulae).
- Background density = 24,704 / (2π sr) ≈ 3,932 stars per steradian.
- `priv/static/images/observatory/star-atlas.png` is a 512×512 RGB 4×4 sprite atlas. It is copied unchanged for the surface renderer (Phase 4). Do not modify any file under `priv/static/images/observatory/`.

---

<!-- START_SUBCOMPONENT_A (tasks 1-2) -->
<!-- START_TASK_1 -->
### Task 1: PNG reader/writer and heightmap conversion

**Verifies:** None directly (tested in Task 2)

**Files:**
- Create: `assets/scripts/lib/png.mjs`
- Create: `assets/scripts/lib/maps-bake.mjs`

**Implementation (`png.mjs`, Node only):**
- `export function readPNG(buffer)` → `{ width, height, bitDepth, colorType, channels, data }`.
  - Validate the 8-byte signature, then walk the chunks: `IHDR`, concatenated `IDAT`s, `IEND`.
  - Support colour type 0 (gray, bit depth 8 or 16), type 2 (RGB, 8) and type 6 (RGBA, 8). Interlace method must be 0. Throw a descriptive `Error` for anything else.
  - Inflate with `zlib.inflateSync`, then unfilter per row using filter types 0–4 (None, Sub, Up, Average, Paeth). The bytes-per-pixel for filtering is `channels × bitDepth / 8`.
  - `data` is a `Uint8Array` of samples for 8-bit images. For 16-bit images it is a `Uint16Array` of big-endian samples, combined `(hi << 8) | lo`.
- `export function writePNG({ width, height, channels, data })` → `Buffer`. `channels` is 3 (RGB) or 4 (RGBA), 8-bit. Use filter byte 0 on every row, `zlib.deflateSync(raw, { level: 9 })`, and `zlib.crc32` over chunk type + data for each CRC. Emit `IHDR`, `IDAT`, `IEND` only. The output must be deterministic for identical input.

**Implementation (`maps-bake.mjs`):**

```js
// The browser cannot read 16-bit PNG samples losslessly, so the handoff's
// 16-bit heightmap is re-encoded as 8-bit RGB: R = high byte, G = low byte, B = 0.
// Decode with sim/terrain.js decodeHeightmapRG: metres = (sample - 32768) / 2.
export function heightmapToRG(png16) {
  if (png16.bitDepth !== 16 || png16.colorType !== 0) throw new Error("expected 16-bit grayscale heightmap")
  const out = new Uint8Array(png16.width * png16.height * 3)
  for (let i = 0; i < png16.data.length; i++) {
    out[i * 3] = png16.data[i] >> 8
    out[i * 3 + 1] = png16.data[i] & 255
  }
  return { width: png16.width, height: png16.height, channels: 3, data: out }
}
```

**Commit:** user handles git.
<!-- END_TASK_1 -->

<!-- START_TASK_2 -->
### Task 2: PNG tests

**Verifies:** None (supporting code). The heightmap round-trip guards the runtime Theoria Hypsiste height that the AC4 rim sample depends on.

**Files:**
- Test: `assets/test/oikoumene/png.test.mjs` (unit)

**Testing:**
- An RGB and an RGBA image (e.g. 7×5, varied bytes) survive `writePNG` → `readPNG` unchanged. Two `writePNG` calls on the same input give equal Buffers.
- `readPNG` of `docs/reference/oikoumene/assets/oikoumene-heightmap.png` gives `width 1440, height 720, bitDepth 16, colorType 0`.
- `readPNG` of `docs/reference/oikoumene/assets/oikoumene-surface-colors.png` gives `1440×720`, colour type 6.
- `heightmapToRG` of the real heightmap, written with `writePNG`, read back with `readPNG` and passed through `decodeHeightmapRG(data, 1440, 720, 3)` (from `assets/js/oikoumene/sim/terrain.js`; 3 channels because the file is RGB), equals `(sample − 32768) / 2` at every cell. With those maps, `theoriaHeight({ width: 1440, height: 720, elevation })` is 8360.

**Verification:** Run `npm test --prefix assets`. Expected: all pass.

**Commit:** user handles git.
<!-- END_TASK_2 -->
<!-- END_SUBCOMPONENT_A -->

<!-- START_SUBCOMPONENT_B (tasks 3-6) -->
<!-- START_TASK_3 -->
### Task 3: Pure bake functions

**Verifies:** None directly (tested in Task 6)

**Files:**
- Create: `assets/scripts/lib/sky-bake.mjs`

**Implementation:** Import `dot, cross, unit, clamp` from `../../js/oikoumene/sim/maths.js`. All angles are radians internally; option values are degrees. Export every helper below for tests.

Helpers:
- `toCelestial([x, y, z]) => [x, -z, y]`. This is a proper rotation (determinant +1), so the sky is not mirrored. Catalogue +Y becomes celestial +Z.
- `mulberry32(seed)` → a function returning floats in [0, 1). Use the standard mulberry32 (`a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296`).
- `angleBetween(a, b) = Math.acos(clamp(dot(a, b), -1, 1))`; `poleDistance(v) = Math.acos(clamp(v[2], -1, 1))`.
- `towardPole(c) = unit([-c[2] * c[0], -c[2] * c[1], 1 - c[2] * c[2]])` (the tangent at `c` pointing along the great circle to +Z).
- `frameAt(c)` → 3×3 matrix whose columns are `c`, `towardPole(c)` and `cross(c, towardPole(c))`.
- `rigidMove(cOld, cNew)` → matrix `frameAt(cNew) · frameAt(cOld)ᵀ`, with `applyMatrix(m, v)`. It sends `cOld` to `cNew` and `towardPole(cOld)` to `towardPole(cNew)`, which keeps the figure's angle to the pole.
- `rotationAbout(axis, angle)` → Rodrigues rotation matrix (right-hand rule).
- `inTriangle(v, a, b, c, margin)`: for each edge (a,b), (b,c), (c,a), `n = unit(cross(p, q))`, flipped so `dot(n, third vertex) > 0`. The point is inside iff `dot(n, v) >= -Math.sin(margin)` for all three edges and `dot(v, unit(a + b + c)) > 0`.
- `inEmptySpace(v, emptySpace)`: gnomonic projection about `d = emptySpace.direction`, with basis `e1 = unit(cross(d, [0, 0, 1]))` and `e2 = cross(d, e1)`. A point with `dot(v, d) <= 0` is outside. Otherwise project `v` and every boundary point to `(dot(p, e1)/dot(p, d), dot(p, e2)/dot(p, d))`, then even-odd ray-casting point-in-polygon.
- `uniformOnSphere(rng)`: `z = 2u − 1`, `φ = 2πv`, returns `[√(1−z²)cos φ, √(1−z²)sin φ, z]`.
- `uniformInCap(rng, centre, radius)`: `z′ = 1 − u(1 − cos radius)`, `φ = 2πv`, expressed in any orthonormal basis around `centre` (use `frameAt(centre)` columns 2 and 3 as the tangent axes).

`export function bakeSky(catalogue, options)`. Options and defaults: `seed` (required integer), `capDeg = 45`, `minSeparationDeg = 25`, `figureMarginDeg = 2`, `jaguarTipDeg = 8`, `jaguarMarginDeg = 1.5`, `southPoleExclusionDeg = 3`. Steps in exactly this order; the order fixes the PRNG sequence:

1. Index stars by id and convert every star direction, constellation `direction`, `emptySpace.direction` and boundary point with `toCelestial`.
2. **Jaguar move.** `f00`, `f01`, `f02` are the triangle T. `J = rotationAbout(unit(cross(f00, [0,0,1])), poleDistance(f00) − jaguarTip)`. T′ = J applied to T. `field` = every `b*` star inside T (with margin `jaguarMargin`), moved by J. All nine `f*` stars are moved by J.
3. **Kept cap background** = every `b*` star with `poleDistance ≤ cap` that is inside neither T nor T′ (both with margin `jaguarMargin`) and not `inEmptySpace`, in catalogue order. (This drops `b04589`.)
4. **Palette** = the distinct `colour` arrays of `b*` stars in first-seen catalogue order (expected: 7).
5. `rng = mulberry32(seed)`. **Attribute sampler:** `const s = bStars[Math.floor(rng() * bStars.length)]`, which copies `radius`, palette index of `s.colour`, and `intensity`.
6. **Vacated fill.** The bounding cap is centred at `unit(T₀ + T₁ + T₂)`, with radius = the largest vertex distance from that centre + `jaguarMargin`. Make `round(density × 2π(1 − cos radius))` proposals with `uniformInCap`. Keep a proposal (then draw its attributes) iff it is inside T (margin `jaguarMargin`), outside T′ (margin `jaguarMargin`), `poleDistance ≤ cap`, and not `inEmptySpace`. Using the same margins as steps 2–3 matters: about 400 stars in the margin band are removed in step 3 and must be refilled here. `density = bStars.length / (2π)`.
7. **Figures** `constellation-00` … `-11` in id order. Let `centreOld = unit(direction)` and `r` = the largest angular distance of the figure's stars from `centreOld`. Draw `c = uniformOnSphere(rng)` until `poleDistance(c) ≥ cap + r + figureMargin`, `poleDistance(c) ≤ π − southPoleExclusion`, and `angleBetween(c, other) ≥ minSeparation` for every accepted centre. Throw after 100,000 draws. Apply `Q = rigidMove(centreOld, c)` to every star in `starIds` and to the centre.
8. **Outside background.** Make `round(density × 4π)` proposals with `uniformOnSphere`. Keep those with `poleDistance > cap` (then draw their attributes).
9. **Encode background** in the order kept → field → fill → outside, as 16-byte little-endian records:
   - bytes 0–11: `f32 x, f32 y, f32 z`
   - byte 12: `u8 round(radius × 100)`
   - byte 13: `u8 (paletteIndex << 5) | q`, where `q = clamp(round((intensity − 0.25) / 0.75 × 31), 0, 31)`
   - bytes 14–15: `u16 0`
   Kept and field stars copy their catalogue radius, colour and intensity.

Return `{ sky, background }`. `background` is a `Buffer`. `sky` is:

```js
{
  version: 1,
  seed,
  params: { capDeg, minSeparationDeg, figureMarginDeg, jaguarTipDeg, jaguarMarginDeg, southPoleExclusionDeg },
  frame: "celestial (+Z = north celestial pole)",
  stars: [ /* auxanyr (kind "pole", constellation null); every constellation star (kind "figure",
             constellation: its constellation id; c12/c13 unchanged, c00–c11 moved);
             f00–f08 moved (kind "asterism", constellation null).
             Fields: id, direction, radius, colour, intensity, sprite, kind, constellation */ ],
  constellations: [ /* all 14 in id order: id, name, lore, starIds, edges, centre, label (= centre), tetrad (true for 12, 13) */ ],
  emptySpace: { direction, boundary },
  background: {
    path: "background-stars.bin", count, palette, density,
    format: { recordBytes: 16, littleEndian: true,
              fields: ["x:f32@0", "y:f32@4", "z:f32@8", "radius100:u8@12", "palette3_intensity5:u8@13"],
              intensity: "0.25 + 0.75 * q / 31" }
  }
}
```

**Commit:** user handles git.
<!-- END_TASK_3 -->

<!-- START_TASK_4 -->
### Task 4: Bake CLI and baked assets

**Verifies:** None directly (assets checked in Tasks 6–7)

**Files:**
- Create: `assets/scripts/bake-oikoumene.mjs`
- Modify: `assets/package.json` (add a script beside `test`)
- Create (generated by running the script): `priv/static/images/oikoumene/oikoumene-sky.json`, `background-stars.bin`, `heightmap-rg.png`, `surface-colors.png`, `star-atlas.png`

**Implementation:** Parse `--seed N` from `process.argv`. It is required and must be an integer; otherwise print usage and exit 1. Resolve repo paths from `new URL("../../", import.meta.url)`. Steps:
- Read `priv/static/images/observatory/sky-catalogue.json` and run `bakeSky(catalogue, { seed })`.
- `mkdir -p priv/static/images/oikoumene`.
- Write:
  - `oikoumene-sky.json` = `JSON.stringify(sky) + "\n"`
  - `background-stars.bin` = `background`
  - `heightmap-rg.png` = `writePNG(heightmapToRG(readPNG(docs/reference/oikoumene/assets/oikoumene-heightmap.png)))`
  - `surface-colors.png` = byte copy of `docs/reference/oikoumene/assets/oikoumene-surface-colors.png`
  - `star-atlas.png` = byte copy of `priv/static/images/observatory/star-atlas.png`
- Print the star counts by kind, the background count, and each scattered figure's name with its centre's pole distance in degrees.

`assets/package.json` `scripts` gains `"bake:oikoumene": "node scripts/bake-oikoumene.mjs"`.

**Verification:**
- Run `npm run bake:oikoumene --prefix assets -- --seed 1`. Expected: prints a summary. All five files exist. `background-stars.bin` is a multiple of 16 bytes, around 49,000 records.
- Run the same command again. Expected: `sha256sum priv/static/images/oikoumene/*` is unchanged.

**Commit:** user handles git (`feat: bake oikoumene sky and terrain maps`).
<!-- END_TASK_4 -->

<!-- START_TASK_5 -->
### Task 5: Runtime sky module

**Verifies:** None directly (tested in Task 6)

**Files:**
- Create: `assets/js/oikoumene/sky.js`

**Implementation:** No DOM access at import time; `fetch` is used only inside `loadSky`.

```js
import { spinLean } from "./sim/core.js"

const leanCos = Math.cos(spinLean), leanSin = Math.sin(spinLean)

// The celestial frame is fixed to the moon's orbit frame by the 2° spin lean alone
// (the handoff's fromBody without the daily spin), so +Z is the spin axis at all times
// and Auxanyr stays over Telesterion.
export const celestialToOrbit = ([x, y, z]) => [leanCos * x + leanSin * z, y, -leanSin * x + leanCos * z]

export const starLocal = (direction, frame, location) =>
  location.local(frame.toBody(celestialToOrbit(direction)))
```

- `export function decodeBackground(arrayBuffer, palette)` → `{ count, positions: Float32Array(3n), radii: Float32Array(n), colours: Float32Array(3n), intensities: Float32Array(n) }`. Read with a `DataView` (little-endian) per the format in Task 3 Step 9.
- `export async function loadSky({ skyUrl, backgroundUrl })` → `{ sky, background: ArrayBuffer }`. Fetch both in parallel. On a non-OK response, throw `new Error("Failed to load " + url)`.

**Commit:** user handles git.
<!-- END_TASK_5 -->

<!-- START_TASK_6 -->
### Task 6: Bake invariant tests

**Verifies:** oikoumene-observatory.AC2.1, AC2.2, AC2.3, AC2.4, AC2.5, AC2.6, AC2.7, AC2.8

**Files:**
- Test: `assets/test/oikoumene/sky.test.mjs` (unit; reads the catalogue and the committed baked files from disk)

**Testing:** Read the seed from the committed `priv/static/images/oikoumene/oikoumene-sky.json`. Bake in memory once with `bakeSky(catalogue, { seed })` and reuse the result. Decode background stars with `decodeBackground`.
- AC2.1: sample 200 evenly spaced times in `[newYearTotality, cycle]` plus each fixture `simulationDay`. For each, compute `alt(starLocal(auxanyr.direction, moonFrame(t), locationFor(90, 0, 0)))`, which must be ≥ 89.99° in degrees.
- AC2.2: `auxanyr`, every `constellation-12`/`-13` star, `emptySpace.direction` and every boundary point equal `toCelestial(catalogue value)` within 1e-6 per component. Re-derive the kept cap stars from the catalogue by the Task 3 Step 3 rule (including the Empty Space exclusion). They must be the first records of the background, in order, equal within 1e-6. Assert that `b04589` is the only cap star the Empty Space rule removes.
- AC2.3: every star of `constellation-00`…`-11` has `poleDistance > 45°`. Pairwise centre separations are ≥ 25°.
- AC2.4: for each of the 12 figures, every pairwise `angleBetween` of its stars equals the catalogue's (after `toCelestial`) within 1e-6.
- AC2.5: for each figure and each of its stars, the signed angle from `towardPole(centre)` to the star's tangent direction at the centre is unchanged between old and new, within 0.5°. The tangent direction is the star direction minus its projection on the centre, normalised; the sign comes from `dot(cross(towardPole, tangent), centre)`.
- AC2.6:
  - Two bakes with the same seed give `JSON.stringify` strings that are equal and `Buffer.equals` backgrounds.
  - The committed `oikoumene-sky.json` equals `JSON.stringify(sky) + "\n"` and the committed `.bin` equals `background`. So after any bake-code change the assets must be re-baked.
  - Baking with `seed + 1` moves at least one figure centre by more than 1°.
- AC2.7: the count of decoded stars with `poleDistance > 45°` is within 5% of `density × 2π(1 + cos 45°)`. No decoded star is `inEmptySpace`.
- AC2.8:
  - `poleDistance` of the baked `f00` is 8° ± 0.01°.
  - Compute T′ from the baked `f00`/`f01`/`f02`. The decoded stars inside T′ (same margin) are exactly the catalogue `b*` stars inside the old T (margin `jaguarMargin`, as in Task 3 Step 2), rotated by J (recompute J as in Task 3). The counts are equal and each position matches within 1e-6.
  - Estimate the area of the region (inside T with margin, outside T′ with margin, `poleDistance ≤ 45°`, not `inEmptySpace`; the same margins as Task 3) with 200,000 `uniformInCap` samples from `mulberry32(12345)` over Task 3's bounding cap. The decoded star count in that region divided by the area is within 15% of `density`.

**Verification:** Run `npm test --prefix assets`. Expected: all pass.

**Commit:** user handles git (`test: oikoumene sky bake invariants`).
<!-- END_TASK_6 -->
<!-- END_SUBCOMPONENT_B -->

<!-- START_TASK_7 -->
### Task 7: Baked assets are served

**Verifies:** oikoumene-observatory.AC1.5

**Files:**
- Modify: `test/strangepaths_web/live/oikoumene_live_test.exs` (add one test)

**Testing:** AC1.5: render `/observatory/oikoumene` and parse it with Floki. Take every attribute value on `#oikoumene` that starts with `/images/` (expect 5: sky JSON, background bin, star atlas, surface colours, heightmap). Assert `get(conn, path) |> response(200)` for each. Assert the list has exactly 5 entries, so a renamed attribute can't make the test vacuous. `Plug.Static` already serves `images/` (`lib/strangepaths_web/endpoint.ex:19-24`), so no endpoint change is needed.

**Verification:** Run `PGPASSWORD=1zc3edg5 mix test test/strangepaths_web/live/oikoumene_live_test.exs test/strangepaths_web/live/observatory_live_test.exs`. Expected: all pass.

**Commit:** user handles git.
<!-- END_TASK_7 -->
