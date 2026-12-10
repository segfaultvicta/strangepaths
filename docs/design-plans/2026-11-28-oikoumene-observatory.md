# Oikoumene Observatory Design

## Summary

This design adds a hidden page, reachable only by URL, that ports the standalone "World That Was" handoff into Strangepaths. It shows the sky as seen from the surface of Oikoumene, a moon of the giant Drakon, with Eschara as its sun. A timeline drives simulated time, and three toggleable panels show the solar orbit, Drakon's orbit and a globe of the moon. The port keeps everything the handoff presents and adds one new feature: a faint auroral flux tube of glowing field lines joining the moon to Drakon's poles.

The server side stays minimal. A thin Phoenix LiveView serves one container, and a single JavaScript hook runs everything in the browser. The handoff drew the sky pixel by pixel on the CPU at a capped width. The port moves that work to WebGL shaders so the sky can fill the screen at full resolution. The simulation maths becomes pure, DOM-free JavaScript modules, tested in Node against the handoff's reference fixture. The star field is not computed in the browser. An offline script bakes it from the Planes' star catalogue into static files. It keeps the Eternal Tetrad around the pole star Auxanyr, slides the jaguar's triangle of stars closer to the pole, scatters the other 12 constellations whole around the northern sky with a seeded random draw, all visible from Telesterion and in the Planes' order around the pole, and keeps each figure's current angle to Auxanyr. This sky has no nebulae: they were artificial and are not present in this view of the night sky. Visual correctness is checked by hand.

## Definition of Done

1. **A hidden page at `/observatory/oikoumene`**, reachable only by URL, runs the full World That Was simulation (ported from the `oikoumene-observatory-handoff` package). The surface sky fills the screen, with the date, clock, timeline scrubber, speed and zoom always visible at the bottom middle. The solar orbit, Drakon orbit and moon globe panels can be toggled: on by default, collapsed by default on phone-sized screens. Nothing from the handoff is lost. The names "Oikoumene", "Drakon" and "Eschara" never appear in visible text, tooltips, screen-reader labels or the page title (panel toggles use icons); URLs, asset paths and code may use them. Site names, calendar strings and constellation names may be shown. Panel toggles, selected site and simulation time are saved in localStorage.
2. **The sky uses the observatory catalogue over the whole celestial sphere.** Auxanyr (Mese) sits on the world's spin axis, directly over Telesterion. The Eternal Tetrad stays around it: The Stillness and The Song unchanged, the Empty Space unchanged, and the jaguar's Sierpinski-gasket asterism moved closer to Auxanyr (its tip about 8° from the pole) and unveiled: its marker stars shine as brightly as constellation stars, with no figure lines or name. The other 12 constellations are scattered whole around the northern sky by a seeded random draw, each keeping its shape. All of them are visible from Telesterion (entirely above its horizon), spread through the northern sky from just outside the Tetrad to near the horizon, and they keep the Planes' order around Auxanyr. Placement is random but orientation is not: every figure keeps the angle it makes with Auxanyr in the Planes' sky. There are no nebulae in this sky (they were artificial), including the jaguar's veil. Constellation, Tetrad and jaguar stars are drawn with sprites, background stars as dim dots, and constellation figure lines and names are drawn.
3. **An auroral flux tube links Drakon and Oikoumene** (added during design; not in the handoff). Like Io's flux tube to Jupiter, it follows Drakon's magnetic field lines from Oikoumene to Drakon's polar regions, ending in auroral spots on Drakon. It is faint and flickering, with occasional unpredictable, unusually strong surges. Surges are pseudo-random but driven by simulation time, so a given date always shows the same flare; a fine shimmer runs on wall-clock time. It is visible in the surface sky, the Drakon orbit diagram, and the moon globe.
4. **Automated tests** check the ported simulation maths against the handoff's `reference/reference-state.json` fixture within its stated tolerances. Visual checks are done by the user.
5. **Out of scope:** making the page usable on phones beyond collapsed panels, links to the page from anywhere else on the site, and changes to the existing `/observatory`.

## Acceptance Criteria

Verification: **[auto]** = automated test; **[user]** = verified by the user by hand.

### oikoumene-observatory.AC1: Page and layout
- **oikoumene-observatory.AC1.1 Success [auto]:** An anonymous `GET /observatory/oikoumene` renders the `Oikoumene` hook root; page title is "Observatory".
- **oikoumene-observatory.AC1.2 Success [auto]:** No link to `/observatory/oikoumene` appears on `/observatory` or in the site nav.
- **oikoumene-observatory.AC1.3 Success [user]:** The sky fills the root at native resolution (device pixel ratio capped at 2).
- **oikoumene-observatory.AC1.4 Success [auto + user]:** The time bar (date, clock, scrubber, Speed, Zoom, site selector, toggles) is always visible at bottom-centre; arrow keys scrub and Page Up/Down jump between Eclipse New Years.
- **oikoumene-observatory.AC1.5 Success [auto]:** All assets the page references return 200.
- **oikoumene-observatory.AC1.6 Failure [auto]:** "Oikoumene", "Drakon" and "Eschara" (case-insensitive) appear in no visible text, `title`, `aria-label` or the page title.
- **oikoumene-observatory.AC1.7 Success [auto + user]:** The three icon toggles render with `aria-pressed="true"`; turning one off hides its panel.
- **oikoumene-observatory.AC1.8 Edge [user]:** Below 640 px wide with no saved state, panels start collapsed.

### oikoumene-observatory.AC2: The ancient sky
- **oikoumene-observatory.AC2.1 Success [auto]:** Auxanyr is at Telesterion's zenith (altitude 90° ± 0.01°) at every sampled simulation time.
- **oikoumene-observatory.AC2.2 Success [auto]:** Auxanyr, The Stillness, The Song, the Empty Space boundary, and catalogue background stars inside the cap but outside the jaguar's old and new triangles and outside the Empty Space match the catalogue (Y→Z) within 1e-6. (One catalogue star, `b04589`, lies just inside the Empty Space boundary and is dropped.)
- **oikoumene-observatory.AC2.3 Success [auto]:** All 12 scattered figures stay at least 4° clear of the Tetrad stars, Auxanyr, the jaguar (markers and moved triangle) and the Empty Space, lie entirely above Telesterion's horizon, keep the catalogue's order around the pole, and their centres are pairwise at least the minimum separation apart. *(Revised 2026-11-29: northern sky only, catalogue ring order, minimum separation 20°; the 45° cap no longer limits figures, it only bounds the kept catalogue background.)*
- **oikoumene-observatory.AC2.4 Success [auto]:** Each figure keeps its shape: pairwise angular distances between its stars are unchanged within 1e-6.
- **oikoumene-observatory.AC2.5 Success [auto]:** Each figure keeps its angle to the pole: the direction toward the pole at its old centre, carried by the figure's move, points along the great circle toward the pole at its new centre within 0.5°.
- **oikoumene-observatory.AC2.6 Success [auto]:** The same seed yields byte-identical outputs; a different seed changes placement.
- **oikoumene-observatory.AC2.7 Edge [auto]:** Background star count outside the cap is within 5% of the catalogue's background density (stars per steradian) times the area outside the cap; no background star lies inside the Empty Space boundary.
- **oikoumene-observatory.AC2.8 Success [auto]:** The jaguar asterism (its nine marker stars and the dense triangle of background stars around them) moves rigidly toward the pole so its tip is 8° ± 0.01° from Auxanyr; no other background star lies inside the moved triangle; the uncovered part of the old triangle holds background stars at the catalogue's density within 15%.
- **oikoumene-observatory.AC2.9 Success [user]:** ~~Figure lines and names are drawn; names stay screen-level; both are hidden behind ground and Drakon.~~ *Superseded 2026-11-29: at the user's request no constellation lines or names are drawn; the sky shows the stars alone.*
- **oikoumene-observatory.AC2.10 Success [user]:** Background stars read dimmer than constellation stars; the jaguar's marker stars read as bright as constellation stars; no nebula is drawn anywhere.

### oikoumene-observatory.AC3: Auroral flux tube
- **oikoumene-observatory.AC3.1 Success [auto]:** Both arcs start within the moon and end on Drakon's surface.
- **oikoumene-observatory.AC3.2 Success [auto]:** The two footpoints lie in Drakon's northern and southern magnetic hemispheres respectively.
- **oikoumene-observatory.AC3.3 Success [auto]:** `auroraIntensity` returns the same surge for the same simulation day.
- **oikoumene-observatory.AC3.4 Edge [auto]:** Over 10 simulated years, surges above 3× baseline occur, but in less than 5% of sampled time.
- **oikoumene-observatory.AC3.5 Success [auto]:** The aurora test prints the strongest surge dates as calendar strings.
- **oikoumene-observatory.AC3.6 Success [user]:** The tube is visible in the surface sky, the Drakon orbit diagram and the globe, and survives daylight better than stars.

### oikoumene-observatory.AC4: Simulation maths (all fixture samples in `reference-state.json`)
- **oikoumene-observatory.AC4.1 Success [auto]:** Sun azimuth and altitude within 1e-4°.
- **oikoumene-observatory.AC4.2 Success [auto]:** Drakon azimuth, centre altitude, upper-limb altitude, angular radius and illuminated fraction within the fixture tolerances.
- **oikoumene-observatory.AC4.3 Success [auto]:** Solar disc covered fraction within 1e-4.
- **oikoumene-observatory.AC4.4 Success [auto]:** Civil day, date string and clock string match exactly.

### oikoumene-observatory.AC5: State and persistence
- **oikoumene-observatory.AC5.1 Success [user]:** Site, time, rate, zoom, view, panel toggles, panel cameras and the near-side toggle survive a reload.
- **oikoumene-observatory.AC5.2 Failure [auto]:** Malformed, missing or out-of-range saved state falls back to defaults without throwing (pure `restoreState`).
- **oikoumene-observatory.AC5.3 Success [user]:** Switching site keeps the simulation time.
- **oikoumene-observatory.AC5.4 Success [user]:** A saved non-zero playback rate resumes on return.
- **oikoumene-observatory.AC5.5 Success [user]:** Hidden panels stop rendering.

### oikoumene-observatory.AC6: Failures and lifecycle
- **oikoumene-observatory.AC6.1 Failure [user]:** Without WebGL, the fallback message shows; the time bar and 2D diagrams still work.
- **oikoumene-observatory.AC6.2 Failure [user]:** A failed asset load shows a status message without crashing the hook.
- **oikoumene-observatory.AC6.3 Success [user]:** Navigating away stops the animation loop and releases GL contexts.
- **oikoumene-observatory.AC6.4 Success [auto]:** The existing `/observatory` test passes unchanged; no `/observatory` files are modified.

## Glossary

- **Oikoumene**: The world whose sky is simulated: a moon of Drakon, shown on the globe panel. The URL and code use the name; visible text must not.
- **Drakon**: The giant body Oikoumene orbits, drawn with phases, clouds, lightning and aurora spots. Hidden from visible text. Its magnetic field shapes the flux tube.
- **Eschara**: The sun, at the centre of the solar orbit diagram. Hidden from visible text.
- **World That Was / the handoff**: The standalone package (`oikoumene-observatory-handoff`) this design ports: reference HTML simulation, terrain maps and a test fixture.
- **The Planes / Planes' sky**: The existing sky of `/observatory`, a remembered sky compressed into one dome. Its star catalogue (and star sprite atlas) is the source for the baked sky.
- **Auxanyr (Mese)**: The pole star. It sits on Oikoumene's spin axis, at Telesterion's zenith; every constellation's "up" points toward it.
- **Eternal Tetrad**: The sky features kept around Auxanyr: The Stillness, The Song and the Empty Space (unchanged), and the jaguar's Sierpinski-gasket asterism (moved closer to the pole and unveiled; its nebular veil is not drawn).
- **Empty Space**: A region of the sky, part of the Tetrad, bounded by an outline; no background star falls inside it.
- **Telesterion**: The observation site at Oikoumene's north pole, directly beneath Auxanyr. Its Long Night flowers pulse in the surface view.
- **Synydron, Alsos Machedatos, Theoria Hypsiste, Teratourgeion**: The other four observation sites. Synydron is the default; Alsos has trees in the surface view.
- **Eclipse New Year**: A calendar landmark; Page Up/Page Down on the timeline jump between them.
- **Asterism**: A recognisable star pattern that is not a named constellation, such as the jaguar's gasket.
- **Celestial frame / polar cap**: The baked sky's coordinates, with +Z at Auxanyr. The cap is the 45° circle around the pole whose background stars are kept from the Planes' sky. The cap is not used to decide what the named objects are: the Tetrad objects stay by identity, and the 12 other figures always move whole.
- **Jaguar triangle**: The spherical triangle through the jaguar's three outer marker stars (widened by a small margin). The background stars inside it form the asterism's dense field and move with the marker stars.
- **Auroral flux tube**: Glowing field lines linking Oikoumene to Drakon's polar regions, ending in aurora spots on Drakon, like Io's flux tube to Jupiter.
- **Dipole field line**: A field line of a simple two-pole magnetic field, following r = L·cos²λ (λ = magnetic latitude). Used to trace the flux tube.
- **Footpoint**: Where a flux-tube field line meets Drakon's surface; drawn as an aurora spot.
- **Surge**: A rare, sharp brightening of the flux tube, pseudo-random but fixed by simulation date.
- **Simulation time / wall-clock time**: Simulation time is the in-world date being scrubbed; wall-clock time is real elapsed time. Surges follow simulation time; shimmer and weather follow wall-clock time.
- **Seeded PRNG**: A pseudo-random generator started from a fixed seed, so the same seed always gives the same star placement.
- **Great circle**: The shortest path between two points on a sphere; each figure's "up" is aligned along the great circle toward the pole.
- **Pinhole (gnomonic) projection**: The camera model mapping the sky onto the flat screen; used by the surface view and its overlay.
- **Vista**: A per-site table of terrain depth, normal, colour and material by view direction, uploaded to the GPU as textures.
- **Heightmap (RG-encoded)**: The handoff's 16-bit elevation map stored as high/low bytes in the red and green channels, because browsers cannot read 16-bit PNGs losslessly.
- **Bake script**: The offline Node script, run by hand with a seed, that produces the static sky assets.
- **Reference fixture (`reference-state.json`)**: Expected simulation outputs with tolerances from the handoff; the maths tests compare against it.
- **Sprite / additive blending**: A sprite is a small image drawn at a point (named stars). Additive blending adds its colour to what is already drawn, so glows stack.
- **WebGL / fragment shader**: The browser's GPU graphics API, and the GPU program that computes each pixel's colour. Replaces the handoff's per-pixel CPU loops.
- **Canvas 2D / ImageData**: The browser's CPU drawing API and its raw pixel buffer, which the handoff used per pixel.
- **Device pixel ratio**: Physical pixels per CSS pixel; capped at 2 to keep rendering affordable.
- **LiveView hook (`phx-hook`)**: A JavaScript object with `mounted()`/`destroyed()` callbacks attached to a LiveView element; the `Oikoumene` hook runs the whole page.
- **`phx-update="ignore"`**: Tells LiveView not to patch an element's contents, so JS-drawn canvases are left alone.
- **`live_session`**: A Phoenix router grouping of LiveView routes sharing setup; the new route joins `:app`.
- **ES modules / esbuild**: The standard JavaScript `import`/`export` format, and the bundler the app uses; the same modules load in esbuild and Node.
- **`node:test`**: Node's built-in test runner, added here with no dependencies.
- **`restoreState`**: The pure function that reads saved localStorage state and falls back to defaults when it is missing, malformed or out of range.
- **`aria-pressed` / `aria-label`**: Accessibility attributes: toggle on/off state, and a screen-reader label.
- **Critically damped pan**: Camera motion that eases to its target without overshoot or momentum.

## Architecture

A hidden LiveView page, `/observatory/oikoumene`, hosts a client-side planetarium ported from the "World That Was" handoff (`docs/reference/oikoumene/world-that-was.html`). The LiveView is a thin shell; a single JS hook owns the page. Rendering moves from the handoff's per-pixel CPU loops (Canvas 2D `ImageData`, capped at 900 px wide) to WebGL fragment shaders so the full-bleed view renders at native resolution. The simulation maths stays in JS as pure ES modules, tested in Node against the handoff's reference fixture.

### Components

**Shell.** `StrangepathsWeb.OikoumeneLive` (`lib/strangepaths_web/live/oikoumene_live.ex` + `oikoumene_live.html.heex`), routed as `live("/observatory/oikoumene", OikoumeneLive)` in `live_session :app` next to `/observatory`. It assigns `page_title: "Observatory"`, subscribes to music, and renders one root `div` (`phx-hook="Oikoumene"`, `phx-update="ignore"`) containing: the WebGL surface canvas, a 2D overlay canvas, three panel cards (two 2D diagram canvases, one WebGL globe canvas, site marker buttons), the time bar, and `data-*` asset URLs. **All label text (tooltips, `aria-label`s, button text) lives in the template**; JS writes only date/clock strings and constellation names.

**JS modules** in `assets/js/oikoumene/` (ES modules, explicit `.js` import extensions, loadable by esbuild and Node):

| Module | Responsibility |
|---|---|
| `sim/` | Pure maths, no DOM: `moonFrame`, `solarOrbitAt`, `giantAt`, `skyAt`, `starAt`, eclipse search and seasons, `formatDate`, site definitions, terrain sampling and vista construction (`makeTerrainSampler`, `buildSurfaceVista`). |
| `sim/aurora.js` | Flux-tube geometry and `auroraIntensity`. |
| `sky.js` | Loads the baked sky; maps celestial frame to the sim's star frame. |
| `gl/surface.js` | Surface view: sky pass, stars/aurora pass, foreground pass. |
| `gl/stars.js` | Star sprite shader (copied from `assets/js/observatory.js`, not shared) and a point shader for background dots. |
| `gl/globe.js` | Globe shader. |
| `overlay.js` | 2D overlay: figure lines, constellation names, Alsos trees, Telesterion flowers. |
| `diagrams.js` | The two orbit diagrams (Canvas 2D, ported from the handoff). |
| `ui.js` | Time bar, panel toggles, site selector, cameras/keyboard, persistence. |
| `index.js` | Exports the `Oikoumene` hook; registered in `assets/js/app.js` beside `Observatory`. |

**Bake script.** `assets/scripts/bake-oikoumene.mjs`, Node built-ins only (small PNG reader/writer over `zlib`). Run by hand with `--seed N`; not part of `mix assets.build`. Reads `priv/static/images/observatory/{sky-catalogue.json,star-atlas.png}` and the handoff maps; writes to `priv/static/images/oikoumene/`. The nebula atlas is not used.

### Static assets (`priv/static/images/oikoumene/`)

- `oikoumene-sky.json` — baked sky (contract below)
- `background-stars.bin` — packed background stars (~49,000 stars × 16 bytes ≈ 790 KB)
- `star-atlas.png` — copy of the Planes' star sprite atlas, unchanged
- `surface-colors.png` — handoff colour map, unchanged
- `heightmap-rg.png` — handoff 16-bit heightmap re-encoded as 8-bit RG (high/low byte); browsers cannot read 16-bit PNGs losslessly. Decoded elevation in metres stays `(sample − 32768) / 2`.

### Baked sky contract

Celestial frame: +Z is the north celestial pole (Auxanyr). A catalogue direction `(x, y, z)` (catalogue +Y = pole) maps to celestial `(x, −z, y)`, a proper rotation (no mirror).

```
oikoumene-sky.json
{ version, seed, frame: "celestial (+Z = north celestial pole)",
  stars:          [{ id, direction: [x,y,z], radius, colour: [r,g,b], intensity, sprite,
                     kind: "pole"|"figure"|"asterism", constellation: id|null }],
  constellations: [{ id, name, lore, starIds, edges: [[idA,idB]], centre: [x,y,z], label: [x,y,z], tetrad: bool }],
  emptySpace:     { direction: [x,y,z], boundary: [[x,y,z], ...] },
  background:     { path: "background-stars.bin", count, palette: [[r,g,b], ...], format } }
```

`background-stars.bin` record layout is defined in `format` (16-byte records: direction as 3 × float32, then radius and a packed colour/intensity byte). Background stars are drawn as dots, so they carry no sprite.

**Placement rules.**
- *Tetrad:* Auxanyr, The Stillness (`c12`), The Song (`c13`) and the Empty Space boundary are kept by identity, unchanged. Catalogue background stars inside a 45° polar cap are kept, except in the jaguar's old and new triangles and inside the Empty Space (one catalogue star, `b04589`, sits just inside its boundary and is dropped). Catalogue +Y maps to celestial +Z.
- *The jaguar asterism:* its nine marker stars (`f00`–`f08`) and every catalogue background star inside the jaguar triangle move rigidly along the great circle through the tip star (`f00`) toward the pole, until the tip is 8° from Auxanyr. Catalogue background stars already inside the moved triangle are removed, and the part of the old triangle left uncovered is refilled with generated background stars at the catalogue's density. The marker stars are drawn at constellation brightness, with no lines or name.
- *The other 12 constellations:* they are placed as a ring around Auxanyr, in catalogue id order (the catalogue lists `constellation-00`…`-11` in increasing azimuth around the pole). A seeded PRNG draws a starting azimuth; each figure then sits 30° further round, with up to ±8° of jitter (less than half the spacing, so the order can never swap), at a random distance from the pole (uniform between just outside the Tetrad and the whole figure above Telesterion's horizon, 90° from the pole, with a 2° margin). A figure is redrawn until every star stays 4° clear of the Tetrad stars, Auxanyr, the jaguar's markers and moved triangle and the Empty Space, and its centre is at least 20° from every figure already placed; if one cannot be placed the whole ring is redrawn. The 45° cap now only bounds which catalogue background stars are kept, not where figures may go. *(Revised 2026-11-29; originally centres were drawn anywhere on the sphere, which put most figures in the southern sky, out of Telesterion's view.)* Each figure moves whole, including stars near the cap edge (such as The Sundered Wolf's top star). **Orientation is not random:** each figure keeps its current angle to Auxanyr. Its move carries the direction toward the pole at its old centre onto the direction toward the pole at its new centre.
- *Southern asterisms (added 2026-11-29, reworked the same day):* 15 unnamed groups of 4–10 stars south of the celestial equator, drawn like constellation stars but with no lines, no name and no constellation entry. They imitate how real constellations arise (chance groupings, not drawn figures): each group is a seeded draw from five families: a lopsided quadrilateral *body* of bright stars with faint ones in and around it, a bright *triangle* with faint companions, a loose *scatter* in a tilted ellipse, a compact *knot* with bright outliers, and an uneven *zigzag*. Every star has a role (bright, mid, faint) and copies its looks (radius, colour, intensity, sprite) from a real constellation star in the matching brightness third, so each group has a clear brightness hierarchy. Groups stay within 14° of their centre, with stars at least 1.2° apart and groups at least 20° apart. They are generated after the background, so the background star field is byte-identical with or without them. In `oikoumene-sky.json` they are `kind: "southern"` with a `group` id (`southern-00`…). The first version (line-walk shapes) read as a sky full of dippers and was replaced.
- *Background outside the cap:* generated at the catalogue's background density (about 3,930 per steradian, ≈42,000 stars), with radius/colour/intensity sampled from the catalogue's own background stars.
- *Nebulae:* none. The nebula atlas and the jaguar's veil are not used.

### Runtime data flow

1. Mount: read `data-*` URLs and restore saved state; fetch the sky JSON, background binary, star atlas, terrain maps.
2. Celestial → star frame: celestial +Z is aligned with the world's spin axis (`fromBody([0,0,1])`, including the 2° lean). The celestial frame is fixed to the moon's orbit frame by the 2° lean rotation alone, so the pole star stays on the spin axis at every time. (The handoff's own hashed stars sit in the solar-plane frame instead, where the pole would wander as the orbit's node regresses.) Stars then follow the handoff's `frame.toBody` → `local` pipeline.
3. Each animation frame: one simulation time drives `skyAt`, aurora geometry/intensity, the surface passes, the overlay, the visible panels and the time bar.

### Surface view rendering

One WebGL canvas at `clientSize × min(devicePixelRatio, 2)`, three passes per frame:

1. **Sky pass** — full-screen shader: sky gradient (day/twilight/eclipse dimming), sun disc and glare, Drakon's glow. Ported from the handoff's per-pixel sky maths.
2. **Stars, aurora** — additive: star sprites for named stars (pole, figure, jaguar), dim dots for background stars, flux-tube ribbons; stars fade with daylight, the aurora less steeply.
3. **Foreground pass** — full-screen shader: Drakon's disc (clouds and lightning from a small texture updated each frame by the JS weather code on wall-clock time; auroral footpoint spots), terrain, water shimmer, haze. Open sky stays transparent, so the ground and Drakon hide what is behind them. The per-site vista (depth, normal, colour, material by direction) is built in JS on site change and uploaded as textures.

The 2D overlay draws figure lines and constellation names (always screen-level) plus trees and flowers; lines and labels are culled per vertex/label with the handoff's CPU visibility test (vista lookup + Drakon limb). Projection is the handoff's pinhole camera and field-of-view range.

### Auroral flux tube

`sim/aurora.js`:

```
fluxTube(frame, time) -> { north: [[x,y,z] × ~48], south: [[x,y,z] × ~48],
                            footpoints: { north: [x,y,z], south: [x,y,z] } }   // world coordinates
auroraIntensity(simDay, wallSeconds) -> number   // baseline × shimmer(wallSeconds) × surge(simDay)
```

Drakon has a dipole tilted about 10° from its spin axis (`drakonAxes` north), turning with Drakon's 14-hour rotation in simulation time, as Jupiter's tilted field does for Io (decided during planning; the tilt is a named constant). The moon therefore moves across magnetic latitudes, the tube sways, its roots wander around the moon's poles and its footpoints trace small ovals on Drakon. The field line through the moon follows `r = L·cos²λ`, with `L` fixed by the moon's current distance and magnetic latitude; it is traced north and south to Drakon's surface. `surge` is seeded value noise over simulation time: near 1 most of the time, with rare, sharp, irregular spikes several times brighter that build and fade over minutes to hours of sim time. Baseline, surge rate, surge strength and ribbon width are named constants at the top of the module.

Rendered as: soft 3D ribbons seen from the observer's position in the surface view (Oikoumene sits inside the tube's root, so curtains rise and converge toward Drakon's poles), glowing footpoint spots on Drakon's disc, glowing 2D curves in the Drakon orbit diagram, and pulsing glow spots on the globe where the tube's field lines enter the moon.

### Layout and controls

- Root sits 100 px below the top nav; its bottom tracks `#music-player`, as `/observatory` does.
- **Time bar** (always visible, bottom-centre): date and clock; timeline track (eclipse seasons/events) and scrubber with the handoff's keyboard controls; Speed and Zoom; a site selector (five site names, kept in sync with the globe markers); three icon toggles.
- **Panel toggles** are `aria-pressed` icon buttons, on by default: sun with rays ("Sun and orbit"), banded planet with small moon ("The giant and the moon"), globe with meridian ("Globe"). The two diagrams stack on the left; the globe floats on the right. Panels are fixed-size, keep their own cameras, Reset buttons, keyboard/pointer rotation and the near-side toggle. Hidden panels do not render.
- Below ~640 px width, panels start collapsed when there is no saved state; the time bar spans the width.
- **Name rule:** "Oikoumene", "Drakon" and "Eschara" never appear in visible text, tooltips, `aria-label`s or the page title. URLs, file names and code may use them.

### Persistence

One localStorage key, `oikoumene-observatory`:

```
{ panels: { eschara: bool, drakon: bool, oikoumene: bool }, site: "near"|"pole"|"alsos"|"rim"|"far",
  simDay: number, rate: number, zoom: number, view: { bearing, altitude, fieldOfView },
  cameras: { systemOrbit: { yaw, pitch }, moonOrbit: { yaw, pitch }, moonGlobe: { yaw, pitch } },
  followMoon: bool }
```

`rate` and `zoom` are slider positions (0–1); angles are in degrees. Panel cameras and the near-side toggle are saved too (added during planning; the handoff does not save them).

Written on change (throttled ~2 s) and on `pagehide`; read once at mount. All access is in try/catch; missing, malformed or blocked storage falls back to handoff defaults (Synydron, the handoff's starting time, paused). Saved playback rate resumes.

## Existing Patterns

Follows `/observatory` (`StrangepathsWeb.ObservatoryLive`, `assets/js/observatory.js`):
- Thin LiveView shell; one hook owns a `phx-update="ignore"` subtree; asset URLs passed via `data-*` from `Routes.static_path`.
- Hook shape `{ mounted(), destroyed() }` around a factory returning `{ destroy() }` that cancels rAF, disconnects `ResizeObserver`s, runs cleanups and releases GL contexts.
- Root positioned `top: 100px` under the fixed nav; bottom tracks `#music-player` via `ResizeObserver`.
- Static assets under `priv/static/images/<feature>/`.
- SCSS in a prefixed block (`.oikoumene-*`) after the `.observatory-*` block in `assets/css/app.scss`.
- LiveView test shape from `test/strangepaths_web/live/observatory_live_test.exs` (render assertions + static asset 200s).
- localStorage usage follows the `npc-pins`/`rumor_hidden_layers` hooks in `app.js` (JSON with try/catch).
- Motion feel follows `/observatory`: eased zoom, critically damped pan with no momentum.

New patterns:
- **JS unit tests.** The repo has none. This design adds Node's built-in runner (`node:test`, Node 24 available) with no dependencies: tests in `assets/test/oikoumene/*.test.mjs`, a `test` script in `assets/package.json`. `"type": "module"` is not added (Node ≥22 detects ESM syntax in `.js`), so existing CommonJS config files are unaffected.
- **Offline bake script** in `assets/scripts/`, run by hand.
- **Reference material** in `docs/reference/oikoumene/` (handoff HTML, README, maps, fixture), not served.

Divergence: shaders from `observatory.js` are copied rather than extracted into a shared module, because changing `/observatory` is out of scope.

## Implementation Phases

<!-- START_PHASE_1 -->
### Phase 1: Scaffolding and reference
**Goal:** The route renders an empty shell, the reference material is in the repo, and JS tests can run.

**Components:**
- `docs/reference/oikoumene/` — handoff HTML, README, maps, `reference-state.json`
- `StrangepathsWeb.OikoumeneLive` + `oikoumene_live.html.heex` — shell with root `div`, canvases, empty panels and time-bar markup, all label text
- Route in `lib/strangepaths_web/router.ex` (`live_session :app`)
- `assets/js/oikoumene/index.js` stub hook; registration in `assets/js/app.js`
- `.oikoumene-*` SCSS block in `assets/css/app.scss` (frame, time bar, panel cards, phone breakpoint)
- `assets/package.json` `test` script; `assets/test/oikoumene/` directory
- `test/strangepaths_web/live/oikoumene_live_test.exs` — renders, hook root present, page title, name-rule check

**Dependencies:** None

**Done when:** `mix test` passes for the new LiveView test; `mix assets.build` succeeds; `npm test --prefix assets` runs (no tests yet is acceptable).

**Covers:** `oikoumene-observatory.AC1.1`, `AC1.2`, `AC1.6`, `AC6.4`
<!-- END_PHASE_1 -->

<!-- START_PHASE_2 -->
### Phase 2: Simulation maths
**Goal:** The handoff's simulation runs as pure ES modules and matches the reference fixture.

**Components:**
- `assets/js/oikoumene/sim/` — orbit/frame maths, eclipse search and seasons, calendar formatting, sites, terrain sampling and vista construction (fed by decoded map data, not the DOM)
- `assets/test/oikoumene/sim.test.mjs` — every fixture sample within tolerance

**Dependencies:** Phase 1

**Done when:** Sim tests pass.

**Covers:** `oikoumene-observatory.AC4.1`–`AC4.4`
<!-- END_PHASE_2 -->

<!-- START_PHASE_3 -->
### Phase 3: Sky bake
**Goal:** The ancient sky is baked from the Planes' catalogue into static assets.

**Components:**
- `assets/scripts/bake-oikoumene.mjs` — Tetrad cap, jaguar move, seeded placement, pole-angle-preserving orientation, background generation, heightmap RG conversion
- `priv/static/images/oikoumene/` — baked outputs plus copies of `surface-colors.png` and `star-atlas.png`
- `assets/js/oikoumene/sky.js` — loader and celestial→star-frame alignment
- `assets/test/oikoumene/sky.test.mjs` — bake invariants

**Dependencies:** Phase 2 (spin axis for alignment test)

**Done when:** Bake runs from a seed and writes all assets; sky tests pass; LiveView test confirms assets are served.

**Covers:** `oikoumene-observatory.AC2.1`–`AC2.8`, `AC1.5`
<!-- END_PHASE_3 -->

<!-- START_PHASE_4 -->
### Phase 4: WebGL surface view
**Goal:** The full-bleed sky renders at native resolution with stars, Drakon, sun and terrain.

**Components:**
- `assets/js/oikoumene/gl/surface.js` — sky, additive, and foreground passes; vista textures; weather texture
- `assets/js/oikoumene/gl/stars.js` — star sprite shader copied from `observatory.js`; background point shader
- `assets/js/oikoumene/index.js` — animation loop, surface camera (drag, keys, eased zoom, damped pan), resize, music-player tracking, fallback message, `destroy()`

**Dependencies:** Phases 2, 3

**Done when:** Page shows the sky at the default site and time; the user's visual checks against the reference begin. (Rendering is verified by the user, not automated tests.)

**Covers:** `oikoumene-observatory.AC1.3`, `AC6.1`, `AC6.3`
<!-- END_PHASE_4 -->

<!-- START_PHASE_5 -->
### Phase 5: Time bar, sites and persistence
**Goal:** The user can drive time and site, and the page remembers its state.

**Components:**
- `assets/js/oikoumene/ui.js` — date/clock, timeline track and scrubber with keyboard controls, Speed/Zoom, site selector, persistence (load/save/throttle/`pagehide`)
- Template additions for time bar controls
- `assets/test/oikoumene/state.test.mjs` — `restoreState` fallbacks

**Dependencies:** Phase 4

**Done when:** LiveView test confirms time-bar controls and site selector render; user confirms scrubbing, site switching with fixed time, and state restore.

**Covers:** `oikoumene-observatory.AC1.4`, `AC5.1`–`AC5.4`, `AC6.2`
<!-- END_PHASE_5 -->

<!-- START_PHASE_6 -->
### Phase 6: Sky overlay
**Goal:** Figure lines, constellation names, trees and flowers are drawn over the sky.

**Components:**
- `assets/js/oikoumene/overlay.js` — figure lines and labels with occlusion culling; Alsos trees and Telesterion flowers ported from the handoff

**Dependencies:** Phases 4, 5

**Done when:** User confirms lines/labels are hidden behind ground and Drakon and labels stay screen-level; flowers pulse at the Telesterion checkpoint.

**Covers:** `oikoumene-observatory.AC2.9`, `AC2.10`
<!-- END_PHASE_6 -->

<!-- START_PHASE_7 -->
### Phase 7: Panels
**Goal:** The two orbit diagrams and the globe run as toggleable panels.

**Components:**
- `assets/js/oikoumene/diagrams.js` — solar and Drakon orbit diagrams (Canvas 2D), near-side toggle, reset, rotation
- `assets/js/oikoumene/gl/globe.js` — globe shader; site marker buttons positioned by JS
- Icon toggles wired in `ui.js`; hidden panels stop rendering; phone default-collapsed behaviour

**Dependencies:** Phase 5

**Done when:** LiveView test confirms icon toggles (`aria-pressed`, neutral labels); user confirms each panel against the reference and that toggles persist.

**Covers:** `oikoumene-observatory.AC1.7`, `AC1.8`, `AC5.5`
<!-- END_PHASE_7 -->

<!-- START_PHASE_8 -->
### Phase 8: Auroral flux tube
**Goal:** The flux tube links the moon and Drakon in all three views.

**Components:**
- `assets/js/oikoumene/sim/aurora.js` — `fluxTube`, `auroraIntensity`, tuning constants
- `assets/test/oikoumene/aurora.test.mjs` — geometry invariants, determinism, surge statistics, printed list of strongest surge dates
- Rendering hooks in `gl/surface.js` (ribbons, footpoint spots), `diagrams.js` (curves), `gl/globe.js` (glow spots)

**Dependencies:** Phases 4, 7

**Done when:** Aurora tests pass; user confirms the tube at the printed surge dates in all three views.

**Covers:** `oikoumene-observatory.AC3.1`–`AC3.6`
<!-- END_PHASE_8 -->

## Additional Considerations

**Terrain source assumption.** The handoff generates its maps procedurally (`paintAtlas`, `buildElevation`) and also ships baked PNGs. This design loads the PNGs. If `makeTerrainSampler`/`buildSurfaceVista` depend on procedural data not captured in the maps, the implementation plan should port the procedural generators instead and drop `heightmap-rg.png`.

**Drift risk.** Shader ports of the sky and foreground maths are the most likely source of visual differences from the handoff. The handoff's named checkpoints and the reference HTML in `docs/reference/oikoumene/` are the comparison baseline.

**Source sky is a hemisphere.** The Planes' catalogue covers only the northern celestial hemisphere. Everything south of the celestial equator is generated background plus whichever scattered figures land there.

**Jaguar move tuning.** The tip distance (8°) and the triangle margin are bake parameters; the user judges the result by eye and can rerun the bake.

**Failure handling.** No WebGL or a lost context shows the fallback message; time bar and 2D diagrams keep working. Asset load failures show a status message without crashing the hook. `destroyed()` releases everything.

**Name exposure.** The name rule covers visible text only; page source, URLs and asset paths contain the names by decision.

## Later Ideas (not scheduled)

### The moon's shadow and glory on the giant (raised 2026-12-09)

The moon should cast a visible shadow on the giant's face, and a glory should appear at the shadow's edge.

**Built (2026-12-09; the user wanted "all of that, the moon's shadow, Brocken spectre, and heiligenschein, as appropriate for the vistas that would experience them", but not on the obsidian lenses' reflections, where the shadow would be a pixel or two).** In the scene shader (`gl/surface.js`): `moonSunlight` gives each point of the giant's face the fraction of the sun's disc it sees past the moon (umbra and penumbra from the real sizes, the moon's centre below the observer, the sun's true angular radius; `uMoonShadow`, one packed vector), scaling only the sunlight, so lightning still shows in the shadow; `backscatter` adds, on sunlit cloud only, the heiligenschein (up to `HEILIGENSCHEIN` brighter toward the observer's antisolar point) and the glory (rings `GLORY_SPACING` degrees apart in red, green and blue, so blue innermost and red outermost, fading over `GLORY_FADE`, gone by `GLORY_REACH`). Checked against the sim over an eclipse year (dark hours with any of the giant above the horizon): Synydron sees the shadow on the giant's face 17% of that time, its umbra about 3.6° in radius, and the glory partly on sunlit cloud about as often; the Telesterion 7% (with the glory at dusk, the sun 4° down); the Alsos 4%; Theoria never (the shadow falls on the giant below its horizon); the Teratourgeion cannot see the giant at night. The panels' small CPU giant has none of it. Then exaggerated past the physical (the user: "even beyond the point at which it would be -strictly- physically visible"): the glory more than twice as strong, its rings about 30% wider apart and reaching about 11°; a ghost of it inside the moon's shadow was tried and dropped (the user: "it hangs TOO MUCH of a lampshade on it"), so it shows on sunlit cloud only; the heiligenschein up to 80% brighter, a little wider. A worked date for Synydron: Unburnt Book 19 Pachnon, Sunwise 1:1, 12:10 (the shadow about 65° up, 21° from the giant's centre; the next nights too, about 10 minutes earlier each).

- **When:** the shadow falls on the giant whenever the antisolar direction is within the giant's disc (35° radius). With the orbit tilted 45°, that is true for roughly 57% of each 260-day eclipse year, in two seasons. Within a season it happens every night, centred on local midnight at near-side sites, when the giant is full. This is the same alignment as the noon eclipses, but on the opposite side of the orbit.
- **Size:** the umbra reaches the giant easily (its length is about 1.4 million km against about 181,000 km of separation). At the cloud tops the umbra's radius is about 5,500 km and the penumbra's is about 7,200 km. Seen from about 77,000 km away, that is a dark disc about 8° across with a soft fringe about 1.3° wide.
- **Parallax:** each site sees the shadow up to about 5° from where the moon's centre would see it, so the sites disagree about where it lies.
- **Glory:** a glory centres on the observer's own antisolar point. With the sun below the horizon, that point is always inside the moon's shadow, so at midnight the glory falls in the dark and can't be seen. But the observer is only about R(1 − cos a) inside the shadow's edge (a is the sun's depression): about 100 km at 10° and about 1,500 km at 40°. From 77,000 km, that puts the antisolar point within about a degree of the umbra's rim during the evening and morning hours. Glory rings span a few degrees, so in those hours the glory straddles the rim, with half its rings on sunlit cloud: a Brocken spectre at planetary scale. It only works when the antisolar point also lies on the giant's disc, which varies by site.
- **Extras to consider:** an opposition brightening (heiligenschein) around the shadow; whether the giant's cloud droplets suit a glory (a lore choice); the panels' CPU giant would probably show only the shadow.

## Code review status (2026-12-09, complete)

The whole Oikoumene codebase (committed and not) is being reviewed area by area at high effort, with findings verified and fixes approved by the user before they are made.

- **Done:** (1) core and wiring: `index.js`, worker, vista cache, state, UI, camera, timeline, overlay, `gl/context.js`; (2) the simulation: `sim/core`, calendar, maths, sites, orbit geometry, surface frame, terrain, weather, globe, aurora, `sim/index.js`, and the bake scripts; (3) `gl/surface.js` and `gl/projection.js`. (4a) Telesterion and the shared passes: flowers, moss, mist, waves, treeline, shrine, White Tower, aurora, stars, globe, `diagrams.js` (fixed: the treeline's seam at north, invisible daytime surge/New Year's buds, undefined `pow` calls, the tower's 1000 s jump, the treeline's rims before the tower draws, the stars' all-or-nothing setup, `toFixed` constants, the globe's `uOne`). (4b) Synydron and the rest: city floor, academy, filigree, gnosis, `sim/city.js`, `sim/filigree.js`, park trees, park, forest, the city bake (fixed: sparks jumping at last call (re-trace 1 s ahead, late replies ignored), trace timeouts piling up (30 s), the gnosis animations' hourly jump, the filigree's and academy's all-or-nothing setup, the silver caches keyed by site, the ring road's median trees seamed at the west (re-baked), docs).
- **Done (5, 2026-12-09):** the server side: `OikoumeneLive` (and `ObservatoryLive`) now forward the music player's events and broadcasts (they crashed on its buttons and on a song ending, and never updated); the LiveDashboard at /dashboard is dragon-only (any logged-in user could open it); the scrub help id no longer carries the name; the name-rule test checks every `aria-*` attribute; the unlinked test checks the nav for a player and a dragon; the panel canvases are `role="application"`; docs. **The review of the whole codebase is complete.** Left: music presence is tracked on the dead render too (a sitewide pattern, not the observatory's).
- **Watching:** the treeline and White Tower draw after the flowers with no depth test, so a very large surge-flower halo could be clipped along the treeline's outline; the user hasn't seen it and will keep an eye out.
- **Deliberately left:** the confluences' silver spill isn't kept off the eyes' gardens and pools (the user likes it as it is); Theoria's summit terracing reaches the distant ranges (`sim/terrain.js`, the `steps` block has no `near` fade); the user likes the look. Reversed `smoothstep` edges throughout the shaders (undefined by the spec, fine on every implementation in use). A few slow free-running shader drifts (Alsos mist, Theoria haze, small sine flickers) still jump once an hour at `CLOCK_WRAP`.

## Performance pass (pinned 2026-12-09; first round done 2026-12-10)

The user wants to see whether the initial page load and each scene's load can be made faster. Known costs to start from:

- **First-visit vista build:** about 16 s per site on a first visit (built in the worker, then kept in IndexedDB; every change to the worker bundle invalidates the cache, so everyone rebuilds after a deploy).
- **The Alsos forest shader:** about 12 s to compile in Firefox (in the background, so the page doesn't freeze, but the crowns arrive late).
- Already done: Synydron's city textures are baked offline (about 7 s saved), the academy mesh is built lazily, the White Tower's shader compiles in the background on first use.

Settled at the same time (user, 2026-12-09): the terrain rework is considered done (it happened site by site); no vines at Telesterion; the two flowers floating over a ridge are dropped (not visible in practice); Synydron's filigree is done; the panels' small Drakon may stay without the new detail.

**First round (2026-12-10; the user, on Firefox: the page goes unresponsive on a scene load, and should at least show that it is loading).** Profiled against the dev server in headless Chromium (software GL, so absolute times are inflated): the freezes were the vista's one-shot ~44 MB upload (`setVista`, 8–15 s there), repacking it on the main thread, finishing shader variants (Firefox has no background compiling), the canopy bake's synchronous compile, and Synydron's city textures' one-shot upload. Done:
- **Loading message** that can't freeze: "Bringing the view into focus…" on a site switch (and "Preparing the sky…" at load) with a turning diamond animated by CSS transform (off the main thread); it stays until the site is settled (its vista on the GPU, its scene variant and canopy bake, and at the pole the White Tower, ready or failed). Heavy compiles wait two frames after it is shown, so it has painted before any stall (`allowCompile`).
- **Banded uploads**: the vista goes up 100 rows a frame (`pumpVista`, `VISTA_BAND_ROWS`), the city's three 2048² textures 256 rows a frame (`pump`, `CITY_BAND_ROWS`); the worker packs the vista (`gl/vista-pack.js`).
- **Prefetch**: once the first site is settled, a third worker instance builds the other sites' vistas into the browser cache.
- **Canopy bake** compiles in the background like the variants; the Alsos draws as plain ground until it is baked.
Result (same harness): Telesterion's freezes 22.9 s → 4.7 s, Teratourgeion's 20.6 s → 6.0 s, Theoria's 6.4 s → 2.9 s; what remains is mostly compile time (unavoidable in Firefox, now under the message) and the forest's heavy first frames in software GL.

**Second round (2026-12-10; the user, on Firefox: the Alsos took about 14 s after a page refresh, every time).** Instrumentation first (`perf.js`): a load trace per site switch and a console shader lab (`window.observatoryShaderLab`), described in `assets/js/oikoumene/CLAUDE.md`. Browsers can't keep compiled shaders across page loads for us (WebGL has no program-binary API; Chrome keeps its own disk cache, Firefox doesn't for WebGL), so each page load recompiles. The user's Firefox (ANGLE, Direct3D 11, GTX 980), compile times: base scene 4.5–7 s, forest variant 14–19 s, clouds 20–28 s, city 21–29 s, White Tower 14 s, canopy bake 0.7 s; nearly all of it Direct3D's compile at link. Measured with switches: Drakon was 4 s of the base and 13 s of the clouds variant; calling the deck and plume once saved 6.3 s, the fumes once 4.5 s; the Alsos's near giant firs cost 5 s; the canopy shadows 0.5 s and the city's mountain edge 2 s. Done: Drakon's surface moved into its own program (the Drakon pass), and the deck, glory, plume and fumes are each called once. Checked in headless Chromium: every program compiles and links, every site settles with no GL errors, and the disc looks the same as before at a dark and a lit moment. The user's Firefox afterwards: scene 0.5 s + Drakon 2.2 s at every load (was 4.5–7 s), forest 3.2 s (was 14–19), clouds 2.5 s (was 20–28), city 5.5 s (was 21–29); the user: "a kabillion times snappier". Then the White Tower: its normal's four calls of the whole map became a loop, 11.5 s → 3.9 s (no single remaining part dominates; its lighting is about half; left as it is, by the user's choice). Then the pillar tower's four solids became a loop too, and the renderers only one site uses are built the first time that site is shown (and the Egregore's when it first comes into range), instead of every one at every page load. Awaiting the user's Firefox timings for the last two.

