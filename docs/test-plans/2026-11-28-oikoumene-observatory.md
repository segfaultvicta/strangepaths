# Human Test Plan: Oikoumene Observatory

Generated 2026-11-29 from `docs/implementation-plans/2026-11-28-oikoumene-observatory/test-requirements.md`. Automated coverage: 24/24 automated criteria covered (PASS).

## Prerequisites

- `npm install --prefix assets`, then `mix assets.build` (must produce `priv/static/assets/app.js` and `priv/static/assets/oikoumene/worker.js`).
- `npm test --prefix assets` passes (259). Note the 5 surge lines it prints (AC3.5).
- `PGPASSWORD=1zc3edg5 mix test test/strangepaths_web/live/oikoumene_live_test.exs test/strangepaths_web/live/observatory_live_test.exs` passes (10 tests).
- `mix phx.server`, then open `https://localhost:4001/observatory/oikoumene` in Chrome with devtools open. Keep `docs/reference/oikoumene/world-that-was.html` open in a second tab for comparison.
- **The first browser load is the first ever compile of the GLSL shaders** (no validator was available). Check the console for shader compile/link errors before anything else.
- To reset state: devtools → Application → Local Storage → delete `oikoumene-observatory`, then reload.

## Phase 1: Page shell

| Step | Action | Expected |
|---|---|---|
| 1.1 | Logged out (or a private window), open `/observatory/oikoumene`. | Page loads; the tab title is "Observatory". |
| 1.2 | Open `/observatory`; check the page and the desktop and mobile nav. | No link to `/observatory/oikoumene`. |
| 1.3 | Devtools Console. | No exceptions and no shader compile/link errors. |
| 1.4 | Network tab, reload. | Sky JSON, `background-stars.bin`, star atlas, surface colours, `heightmap-rg.png` and `worker.js` all return 200. |

## Phase 4: Sky rendering (AC1.3, AC6.2, AC6.3)

| Step | Action | Expected |
|---|---|---|
| 4.1 | Defaults: site Synydron. Use Page Up/Down to reach "Warp-and-Weft 1 Pachnon, Sunwise 1:1", 00:00 (the epoch). | The sky fills the root from 100 px below the nav down to the music player, with no letterboxing. |
| 4.2 | In the console, compare `canvas[data-surface].width` with `clientWidth * Math.min(devicePixelRatio, 2)`. | Equal; sharp on HiDPI. |
| 4.3 | Compare with world-that-was.html at the same time and site. | The giant (moving clouds, lightning), sun, terrain, water shimmer and stars match. Accepted differences: slight stair-stepping on terrain edges, softer lightning, a one-pixel soft edge on the sun. |
| 4.4 | Look at the sea, near the horizon and on the globe panel. | No transparent or speckled pixels. **If the globe speckles over the sea**, raise the `1e-7` tolerance in `assets/js/oikoumene/gl/globe.js` (the `reliefRadius(...) + 1e-7` term, and its shader counterpart) to about `4e-7`. |
| 4.5 | AC6.2: in the Network tab, block one asset URL at a time (sky JSON, background bin, atlas, heightmap, `worker.js`) and reload each time. | Status shows "Part of the sky could not be loaded."; no uncaught exception; the time bar still scrubs; live-navigating to `/observatory` is clean. Unblock afterwards. |
| 4.6 | AC6.3: live-navigate to `/observatory`, then record about 5 s in the Performance panel. | No rAF callbacks from the hook. |
| 4.7 | Go back and forth between the two pages about 8 times. | No "Too many active WebGL contexts" warning. |

## Phase 5: Time bar and state (AC1.4, AC5.1, AC5.3, AC5.4)

| Step | Action | Expected |
|---|---|---|
| 5.1 | Look at the bottom of the page. | The bar is bottom-centre: date, clock, scrubber, Speed, Zoom, site list, 3 icon toggles. |
| 5.2 | Narrow the window below 640 px; toggle the panels on and off. | The bar stays visible; it spans the full width when narrow. |
| 5.3 | Focus the scrubber; press Right/Left, then Shift+Right. | Arrows step by about 1/800 of the window; Shift+Right moves the clock by 1 minute. |
| 5.4 | Page Down, Page Up, Home, End. | Page Down/Up jump to the next/previous Eclipse New Year, and the accessible text includes ", Eclipse New Year". Home/End jump to the window edges. |
| 5.5 | Change Zoom. | Season bands appear at once; event marks fill in shortly after without stutter; the readout ends in " in view". |
| 5.6 | Drag Speed fully left. | "0 · Paused". |
| 5.7 | AC5.3: pause and note the date and clock. Choose each of the five sites from the list, then from the globe buttons. | The date and clock never change; the sky and terrain change; the camera resets to each site's default view. |
| 5.8 | AC5.1, first part: pick Theoria Hypsiste, set a time, Speed and Zoom, and pan/zoom the view. Wait about 2 s, reload. | All of it is restored. |
| 5.9 | AC5.4: set Speed to about "2 hours/sec", wait about 2 s, reload. Also navigate to `/ost` and back. | The clock advances without input; the Speed slider and readout show the saved rate. |

## Phase 6: Constellations (AC2.9, AC2.10)

| Step | Action | Expected |
|---|---|---|
| 6.1 | A night time at Synydron; look around the whole sky. | No constellation lines and no names anywhere (both removed 2026-11-29). The constellation stars, Auxanyr and the jaguar's markers render as soft glowing points, clearly brighter than the background dust, so the figures can be picked out from the stars alone. |
| 6.4 | Alsos Machedatos at night. | Trees stand in front of the stars. |
| 6.5 | Telesterion at "Soldier-and-Brother 12 Kaumateion, Sunwise 1:1, 06:29"; pan. | The flowers pulse. In a sunlit view of the same glade they don't glow. |
| 6.6 | Compare the background dots with constellation stars. | The dots read dimmer. |
| 6.7 | At Telesterion, look at the zenith (Auxanyr) and find 9 bright stars about 8° away. | They read as bright as constellation stars. Auxanyr stays at the zenith while time plays. |
| 6.8 | Sweep the whole sky. | No nebula glow anywhere, including over the jaguar. |
| 6.9 | At Telesterion at night, look around the whole sky, from near the zenith down to the horizon. | All 12 non-Tetrad constellations are above the horizon, at a mix of heights (some close to the Tetrad, some lower), in a ring around Auxanyr, in the order The Key-and-Gate, The Lantern-and-Eye, The Beating Heart, The Duelist's Mask, The Unburnt Book, The Sundered Wolf, The Hollow Skull, The Golden Lion, The Fiend Engine, The Soldier-and-Brother, The Falling Leaf, The Dreaming Serpent (going one way round the ring). Parts of the lowest ones may sit behind trees or terrain. |
| 6.10 | At Synydron or Theoria Hypsiste at night, look south (Theoria Hypsiste, at 22°S, has the south celestial pole highest). | Groups of bright stars, as bright as constellation stars, in groupings that could be read as constellations: lopsided quadrilaterals, triangles, loose sprays, tight knots with bright outliers, the odd zigzag. Each has a clear bright/faint hierarchy, and they should not look like a sky of dippers. No lines and no names. Telesterion never sees them. |

## Phase 7: Panels (AC1.7, AC1.8, AC5.1, AC5.5, AC6.1)

| Step | Action | Expected |
|---|---|---|
| 7.1 | Click each toggle ("Sun and orbit", "The giant and the moon", "Globe") twice. | The first click hides the panel (`aria-pressed="false"`); the second restores it. Focus inside a panel being hidden moves to its toggle. |
| 7.2 | AC1.8: delete the storage key, emulate a 375 px width, reload. | All 3 panels collapsed, toggles `aria-pressed="false"`, the bar full width. |
| 7.3 | At 375 px, turn the Globe on and reload. | The Globe stays on. |
| 7.4 | AC5.1, second part: at desktop width, hide one panel; drag-rotate both diagrams and the globe; turn on "Near side". Reload. | The toggles, all 3 cameras and Near side are restored. Each Reset restores its default camera. |
| 7.5 | AC5.5: hide the moon-orbit panel, record about 5 s while playing. | No drawing on its canvas. |
| 7.6 | Repeat for each panel; then reload with one saved as hidden and record again. | A hidden panel never draws, even on the first frame. |
| 7.7 | Watch the diagrams while playing. | They update about every 65 ms, a little choppier than the sky. This is intended. |
| 7.8 | AC6.1: disable WebGL (`chrome://flags` or `--disable-webgl`), open the page. | "The sky renderer is unavailable. The calendars and orbital view remain available." No exceptions. The time bar scrubs and plays; both diagrams draw and animate; the globe is blank with no spots; the toggles work. Re-enable WebGL afterwards. |

## Phase 8: Aurora (AC3.6)

Surge dates printed by the AC3.5 test:

1. Hollow Skull 1 Ombroessa, Sunwise 5:7 22:00 ×7.9
2. Duelist's Mask 19 Sykophoria, Emberwise 7:10 16:00 ×7.9
3. Golden Lion 20 Ardeusis, Emberwise 7:9 20:00 ×7.9
4. Sundered Wolf 12 Spodokrypta, Emberwise 7:10 17:40 ×7.8
5. Duelist's Mask 7 Ombroessa, Sunwise 9:12 13:20 ×7.8

| Step | Action | Expected |
|---|---|---|
| 8.1 | Synydron at surge 1, Speed 0. | Bright curtains rise toward the giant's poles. They show where the tube passes in front of the disc, and are hidden behind terrain and the giant. Footprint spots glow on the giant. |
| 8.2 | Move about 2 days away. | The curtains are faint but visible, and much dimmer than at the surge. |
| 8.3 | Check surges 2–5. | Each is clearly brighter than an ordinary time; a surge builds over 10–60 min and fades over hours. |
| 8.4 | At a surge, look at the moon-orbit diagram and rotate it. | The curves pass in front of and behind the giant correctly, with footprint dots. |
| 8.5 | Watch the globe while playing at about "2 hours/sec" for one 14 h giant rotation. | Glow spots near the moon's poles wander. |
| 8.6 | A daylight time. | The stars are gone, but the aurora is still faintly visible (it fades to about 45%). |
| 8.7 | If needed, tune the constants at the top of `assets/js/oikoumene/sim/aurora.js` (`BASELINE`, `SURGE_*`, `RIBBON_WIDTH_KM`, `AURORA_COLOR`, `DAYLIGHT_FADE`). These are first guesses. | After any `SURGE_*` change, re-run `npm test --prefix assets` for new dates; AC3.4 must still pass. |
| 8.8 | Pause with the globe visible and look at the Performance panel. | About 30 fps redraws continue. This is expected, because the aurora is always above its floor. Hiding the Globe stops it. |

## Alsos seasons and the Telesterion crystal (2026-12-10)

Design: `docs/design-plans/2026-12-10-alsos-seasons.md`. Automated: `assets/test/oikoumene/alsos-mist.test.mjs` (fog cycle, climate, high days, spells, winter floor, snow, witching span, breeze). Everything below is judged by eye. Dates are the time bar's date and clock, in a year chosen so every season is reached; any year works, since fog and weather follow the simulation clock (scrubbing back to a moment gives the same fog). Pause the clock (speed 0) at each moment; the mist still rolls on wall-clock time.

**Mist through the day (Alsos, look west or east, about 6° down)**
1. Sundered Wolf 11 Stachyophoria, Emberwise 3:4, 22:04 (just after sunrise): thick valley fog, golden-lit.
2. Same day, 23:54: the fog thinning and lower, valleys still filled. Watch for half a minute: it rolls and billows, tendrils streaming downwind.
3. Hollow Skull 12 Stachyophoria, 03:54: the fog burnt off; blue haze over the far hills.

**Climate by month**
4. Golden Lion 12 Omichlokrypta, Emberwise 3:5, 04:40 (sun near overhead): the winter floor; a thin fog still lies in the valleys, never fully gone.
5. Falling Leaf 7 Ombroessa, Emberwise 3:4, 00:38: wet-month fog, grey and heavy; compare 6.
6. Soldier-and-Brother 9 Pachnon, Emberwise 3:3, 23:10: cold-month fog, paler and bluer than 5; snow lies on the floor and limbs.
7. Duelist's Mask 8 Omichlokrypta, Emberwise 3:5, 01:42: a high day; the fog stands far higher than usual.
8. Soldier-and-Brother 4 Typheion, Emberwise 3:4, 10:02 to 10:32: an eclipse; the fog starts gathering in the darkness (only a little in summer).
9. Across the year: the breeze differs by season (near still under the deep autumn fogs, brisk and gusty in the stormy months).

**Canopy**
10. Unburnt Book 17 Pachnon, Emberwise 3:3, 02:18: bare winter broadleaves, porous near at hand (limbs and twigs, leaf litter between), conifers dark among them; zoom the field of view in and out and no line or band moves with it.
11. Warp-and-Weft 17 Auxesis, Emberwise 3:4, 02:40: pale green coming up from the valleys, high crowns still bare.
12. Soldier-and-Brother 12 Anthoessa, 03:34: white and pink blossom flecks on some crowns.
13. Sundered Wolf 4 Phyllokrypta, 02:22: autumn reds, oranges and yellows, aspens gold, the colour further on along the ridges.
14. Fireflies show only on summer nights (Anthoessa to Sykophoria).

**The witching days (the five year-end days, strongest on Zētēsis)**
15. Warp-and-Weft Zētēsis, Emberwise 3:5, 16:10 (deep night), looking 20° down: luminous moss in snaking lines on the near forest floor; the near crowns' lichen in soft violet patches, trees flaring in turn as waves pass from tree to tree (every 12 s); will-o'-the-wisps over the valley bottoms, out to a few km.
16. Same days by day: the mist never clears, creeps up the slopes toward the tower, swelling and ebbing, and drifts against the wind.

**The Telesterion crystal**
17. Telesterion, Beating Heart 3 Selason, Sunwise 1:1, 09:22, looking north about 11° up: during the eclipse the crystal atop the White Tower burns gold with its halo and lights the top of the shaft; the windows, floodlights, ribs and the city's skyglow stay dark. Earlier that morning (03:22, plain daylight) the crystal is dark. At night everything is lit as before.

## End-to-end scenarios

**First-time narrow visitor, then a restored desktop session**
1. Clear storage and open the page at 375 px. All panels are collapsed.
2. Turn on the Globe and click the Theoria Hypsiste spot. The rim view shows; the date and clock are unchanged.
3. Press Page Down twice. The time jumps two Eclipse New Years.
4. Set Speed to non-zero and widen to desktop. The bar is bottom-centre.
5. Reload. The site, the Globe on and the other panels off, and the time (since advanced) are restored, and it keeps playing.

**Reference sample check**
1. Theoria Hypsiste at "Key-and-Gate 20 Omichlokrypta, Sunwise 1:2 14:08". The giant's limb sits at the horizon, as in the handoff.
2. Telesterion at "Soldier-and-Brother 12 Kaumateion, Sunwise 1:1 06:29". Dark, the flowers glow, Auxanyr at the zenith.

**Lifecycle under load**
1. Maximum Speed, all panels on; live-navigate away and back 10 times.
2. No growing count of workers or rAF loops, no WebGL context warnings, no console errors.

## Traceability

| Acceptance criterion | Automated test | Manual step |
|---|---|---|
| AC1.1 | oikoumene_live_test.exs | 1.1 |
| AC1.2 | oikoumene_live_test.exs | 1.2 |
| AC1.3 | none | 4.1–4.4 |
| AC1.4 | timeline.test.mjs, oikoumene_live_test.exs | 5.1–5.5 |
| AC1.5 | oikoumene_live_test.exs | 1.4 |
| AC1.6 | oikoumene_live_test.exs | none |
| AC1.7 | oikoumene_live_test.exs | 7.1 |
| AC1.8 | state.test.mjs (supporting) | 7.2–7.3 |
| AC2.1–AC2.8 | sky.test.mjs | 6.7 |
| AC2.9 (superseded: no lines or names) | none | 6.1 |
| AC2.10 | none | 6.6–6.8 |
| AC3.1–AC3.5 | aurora.test.mjs | 8.3 (dates) |
| AC3.6 | none | 8.1–8.8 |
| AC4.1–AC4.4 | sim.test.mjs | reference sample check |
| AC5.1 | state.test.mjs (supporting) | 5.8, 7.4 |
| AC5.2 | state.test.mjs | none |
| AC5.3 | none | 5.7 |
| AC5.4 | none | 5.9 |
| AC5.5 | none | 7.5–7.6 |
| AC6.1 | none | 7.8 |
| AC6.2 | none | 4.5 |
| AC6.3 | none | 4.6–4.7, lifecycle scenario |
| AC6.4 | observatory_live_test.exs (unchanged) | diff review before commit |
