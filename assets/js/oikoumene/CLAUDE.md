# Oikoumene Observatory (client)

_Last updated: 2026-11-29_

## Purpose

Browser side of the hidden planetarium at `/observatory/oikoumene`. A port of the standalone handoff `docs/reference/oikoumene/world-that-was.html`: the handoff drew on the CPU in Canvas 2D; this port keeps its maths as pure modules and moves per-pixel drawing to WebGL2 shaders. The server (`StrangepathsWeb.OikoumeneLive`) only renders the root element and labels.

## Layout

- `index.js` — the `Oikoumene` hook (`mounted`/`destroyed`) and `createOikoumene(root)`, which wires canvases, time bar, persistence, asset loads, workers and the rAF loop.
- `sim/` — pure simulation maths (orbits, sky, eclipses, calendar, sites, terrain/vista, weather, aurora, flowers). `sim/index.js` re-exports everything. `sim/flowers.js`: `buildMeadow(maps)` (the pole site's flower list: positions, base, colour, petals, crowd), and `FLOWER_MIN_ASPECT` (the petal squash floor).
- `gl/` — WebGL2 renderers (`stars`, `surface`, `aurora`, `flowers`, `globe`) plus shared helpers in `gl/context.js` (`program`, `texture`, `fullscreenTriangle`, `imagePixels`). `gl/surface.js` owns the scene shader (no flower terms) and exposes `vistaState()` (depth texture, lookup size, row scale); `gl/aurora.js` and `gl/flowers.js` both occlude against it; `gl/flowers.js` exports `flowerInstances` (pure packing) and the flower gains and exponents.
- `worker.js` — second esbuild entry point, built to `priv/static/assets/oikoumene/worker.js`, URL passed in `data-worker`. Messages: `maps` (replies `cloud`, then queued `vista`s), `vista` (key), `events` (lat/lon/height as numbers, replies eclipse events). Two instances: vistas/cloud and eclipse events.
- `ui.js` (time bar, panel toggles, persistence wrapper), `state.js` (`defaultState`, `restoreState`, `serializeState`, `STORAGE_KEY = "oikoumene-observatory"`), `camera.js` (surface camera, `siteDefaults`), `diagrams.js` (Canvas 2D orbit panels), `overlay.js` (Canvas 2D overlay: Alsos trees only; the Telesterion flowers moved to WebGL; constellation lines and names are deliberately not drawn, by user decision 2026-11-29), `sky.js` (baked sky loading), `timeline.js` (slider mappings).
- Offline bake: `assets/scripts/bake-oikoumene.mjs` (+ `scripts/lib/`). Tests: `assets/test/oikoumene/*.test.mjs`, run with `npm test --prefix assets`.

## Invariants

- **Verbatim port.** Code taken from the handoff is copied verbatim: no "improving" maths, reordering statements or renaming internals. Diffs against the handoff are limited to imports/exports and replacing handoff globals with parameters. `sim/core.js` keeps handoff source order (it relies on declaration order). Line references to the handoff in comments are intentional. Constants in shaders are verbatim too.
- **`sim/` is DOM-free.** No `document`, `window`, canvas or GL in `sim/`; it must import cleanly in Node and in the worker. `worker.js` likewise has no DOM access. `gl/context.js` touches the DOM only inside `imagePixels` when called.
- **Label rule.** User-visible strings come from the template's `data-label-*` attributes (read via `dataset`), never hard-coded in JS. Templates use `{placeholder}` substitution and `|`-separated lists. Exempt, per the approved plan (Phase 1 Conventions, Phase 5 Decisions): date/clock text, speed and zoom readouts (`timeline.js`: "0 · Paused", "Full round · 52 years", and the " in view" suffix in `ui.js`), site names and constellation names.
- **Name rule.** "Oikoumene", "Drakon" and "Eschara" never reach visible text, tooltips, `aria-*` or `title`. Code, ids, `data-panel` keys and file names may use them. Server test enforces this on the rendered template; JS must not inject them either.
- **All-or-nothing GL setup.** `startGL` builds stars, surface, aurora and flowers together; if any throws, everything built so far is released and the fallback message shows (no partial sky). Each renderer's setup records objects as they are created so a failure releases exactly what exists. Cleanups are pushed at creation time so `destroy()` is safe at any point (no WebGL, failed load, mid-load).
- **Single `snapshot()`.** Every persistence save goes through `snapshot()` in `index.js`; add new persisted fields there and in `state.js` (`defaultState`/`restoreState`), never in a separate save path. `restoreState` never throws and validates each field independently.
- **localStorage can throw** even on property access; always go through `ui.js`'s guarded accessor.
- **GLSL ES 3.00 hazards.** `%` on negative ints is undefined: wrap with comparisons, not `%`. Keep `#version 300 es`; fullscreen passes must declare `layout(location = 0) in vec2` for position. Textures upload with `UNPACK_ALIGNMENT 1`, no mipmaps; use `NEAREST` for texel-exact lookups (vista, flow, lightning). `imagePixels` decodes with `colorSpaceConversion: "none"` so bytes match the bake.
- **Weather is wall-clock.** Clouds, lightning, flowers and water animate on wall-clock time, independent of the (possibly paused) simulation clock.
- **Flowers.** The meadow is built once from the maps, when the pole site is first shown (`applyFlowers` in `index.js`), and stays on the GPU. The flower pass (`gl/flowers.js`) draws two additive passes over one instance buffer, pools first. A petal is a screen-space ellipse, not a quad on the ground: its radius in device pixels is the flower's size over its depth (capped at `MAX_PETAL_PX`, so DPR counts once). Its minor axis is squashed by the clamped sine of the depression of the view ray to the flower (`FLOWER_MIN_ASPECT` to 1), and points along the screen projection of local up, so it lies flat when the camera rolls. A squash of at least `FLOWER_MIN_ASPECT` means no sliver is possible. The petal keeps its saturated colour (`SATURATION`), tight bloom, small hot centre and wide halo, with crowding weighting the halo most. A petal whose radius is below `DOT_PX_HIGH` (3 px) blends into a round glow dot of `DOT_RADIUS_PX`. Pools are ground-flat, and a distant pool blends into a dot by the same pixel rule. Occlusion is once per flower, in the vertex shader, along the base ray against the vista depth, feathered over `OCCLUSION_FEATHER_KM`; per fragment, billboards were cut into horizontal bands at grazing angles. The meadow spreads each patch to at least `MIN_PATCH_SPREAD_KM` (6 m). `petalShape()` (pure) mirrors the vertex maths for tests. Gated on `site === "pole"` and `floralNight > NIGHT_FLOOR`. Drawn after the aurora. The pulse is in the vertex shader; stage 2 (animation) replaces it. The scene has no flower light term.
- **No water pass.** No water lies within 0.6 km of Telesterion on the real heightmap, and no flower is within 20 m of water, so the flowers have no water reflection and their pools are not water-gated.

## Committed build products

Changing `worker.js` or anything it imports requires rebuilding (`mix assets.build`) and committing `priv/static/assets/oikoumene/worker.js`. Changing the bake or its inputs requires rerunning `npm run bake:oikoumene --prefix assets -- --seed 1` and committing `priv/static/images/oikoumene/`. The bake reads `docs/reference/oikoumene/assets/` and `priv/static/images/observatory/`.

## Verification

Visual correctness is checked by hand against the handoff HTML; automated tests cover pure maths (against `docs/reference/oikoumene/reference/reference-state.json`), state, UI wiring and GL setup with fakes.
