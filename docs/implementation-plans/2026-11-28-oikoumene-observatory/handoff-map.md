# Oikoumene Observatory handoff: reference map

Source: `docs/reference/oikoumene/world-that-was.html` (2728 lines, `<script>` = 120–2727; copied there in Phase 1 Task 1). All line numbers refer to that file.
Fixture: `docs/reference/oikoumene/reference/reference-state.json`. Produced by a read-only investigation on 2026-11-28 (Node probes that sliced the handoff source; not kept in the repo).

Headline results
- The SIM/CAL maths separates cleanly. Lines **123–411** evaluate in Node with no DOM, no stubs. They reproduce every fixture field to **≤ 5e-9** (the fixture has 8 decimal places) and all four date/clock strings exactly. See §5.
- **Both PNGs are exact bakes of the procedural pipeline.** I took the land mask as `heightPNG > 0`, ran `buildElevation` from it in Node, and rounded the output to 0.5 m. The result matched the heightmap PNG with **0 differing cells out of 1,036,800**. The colour PNG is the output of `shadeTerrain(...).colors`, not the raw atlas: snow `#ebebe2` appears only at ≥4405 m. The hillshade (`terrain.shade`) is **not** baked. It can be recomputed from elevation alone.
- Two things are NOT in the PNGs and must be ported as code: (a) the Drakon cloud/lightning maps (`buildCloudMap`, about 0.95 s), and (b) the per-site local relief, canopy, ash and summit shoulder. (b) is generated deterministically inside `makeTerrainSampler` from `noise()`.
- Browser blocker: Canvas 2D `getImageData` cannot return 16-bit PNG samples, because it reduces them to 8-bit. The heightmap needs a JS PNG decode (inflate IDAT via `DecompressionStream("deflate")` or pako, then unfilter) or a pre-converted raw `.bin`.

---

## 1. Top-level declaration inventory (in order)

Tags: SIM, CAL, SITE, TERRAIN, WEATHER, RENDER-SKY, RENDER-GLOBE, RENDER-DIAGRAM, UI, STATE, OTHER.

| Lines | Declaration | Purpose | Tag |
|---|---|---|---|
| 121 | `"use strict"` | | OTHER |
| 122 | `const byId` | `document.getElementById` shorthand (DOM) | UI |
| 123 | `tau` | 2π | SIM |
| 124 | `rad` | π/180 | SIM |
| 125 | `tilt` | 45° moon-orbit inclination to solar plane | SIM |
| 126 | `eccentricity` | .02 moon orbit (around giant) eccentricity | SIM |
| 127 | `spinLean` | 2° spin-axis lean | SIM |
| 128 | `leanCos, leanSin` | cos/sin of lean | SIM |
| 129 | `orbitMinorRatio` | √(1−e²) | SIM |
| 130 | `solarYear` | 365 | SIM/CAL |
| 131 | `solarEccentricity` | .20 | SIM |
| 132 | `eclipseYear` | 260 | SIM/CAL |
| 133 | `earthHoursPerDay` | 24 (used for Drakon cloud rotation) | WEATHER |
| 134 | `nodeRegression` | 1/260 − 1/365 | SIM |
| 135 | `rotationsRelativeToNode` | 1 + 1/260 | SIM |
| 136 | `epochDeclination` | −34.5° | SIM |
| 137 | `epochLongitude` | asin(sin δ / sin tilt) = −53.2276° | SIM |
| 138 | `epochSpin` | −43.4153° | SIM |
| 139 | `periapsis` | epochSpin − 90° = −133.4153° | SIM |
| 140 | `periCos, periSin` | | SIM |
| 141 | `sunRadius` | .265° (Eschara angular radius at range 1) | SIM |
| 142 | `giantRadius` | 103700 km (Drakon) | SIM |
| 143 | `moonRadius` | 6371 km | SIM |
| 144 | `distance` | moonRadius + giantRadius/sin35° = 187166.4327 km | SIM |
| 145 | `noonOffset` | .5 day | SIM |
| 146 | `calendarRound` | 52·365 = 18980 | CAL |
| 147–155 | `wrap, clamp, dot, cross, unit, angle, alt, az, point` | vector helpers. `angle` is unused | SIM |
| 156 | `theoriaSummit` | {lat −22.125, lon 125.125} | SITE |
| 157 | `groundReliefScale` | 1.62 surface-view display exaggeration | TERRAIN |
| 158–164 | `sites` | five observation sites (§7) | SITE |
| 166 | `teratourgeionSummit` | {lat −10, lon −164} atlas crater anchor | SITE/TERRAIN |
| 167 | `let site` | current site object | STATE |
| 168 | `let selectedSite` | "near" | STATE |
| 169 | `let elapsed` | simulation time (days) | STATE |
| 170 | `let bearing` | surface camera azimuth (rad) | STATE |
| 171 | `let altitude` | surface camera altitude (rad), init 89.9° but overwritten by chooseSite | STATE |
| 172 | `fieldOfView` | 90° vertical FOV (fixed, no range) | RENDER-SKY |
| 173 | `let locationCache` | current `locationFor` result | STATE |
| 174–175 | `seasonCache, eventCache` | Maps: year → seasons; `site:year` → events | STATE/CAL |
| 176 | `let timelineCache` | render memo | STATE |
| 177–178 | `let windowStart=0, windowSpan=365` | timeline window (civil days) | STATE |
| 179 | `let playbackRate=0` | days per real second | STATE |
| 181–191 | `locationFor(lat,lon,height=0)` | observer basis: {local, zenith, height} | SIM |
| 193–195 | `meanSeasonLongitude(t)` | mean sun longitude in orbit plane (eclipse-year period) | SIM |
| 197–213 | `solarOrbitAt(t)` | Kepler solve for giant's solar orbit | SIM |
| 215–217 | `seasonalLongitude(t,solar)` | mean + contact correction | SIM |
| 219–221 | `sunInOrbitPlane(lon)` | sun dir in moon-orbit frame | SIM |
| 224–228 | `orbitPoint(anomaly)` | giant→moon position (semimajor units) | SIM |
| 230–247 | `moonFrame(t)` | {moon, toBody, fromBody} | SIM |
| 249–251 | `starAt(t,frame,solar)` | **sun (Eschara) direction in body frame**, not star catalogue | SIM |
| 253–259 | `covered(sep,large,small)` | fraction of small disc covered by large | SIM |
| 261–269 | `giantAt(frame,where)` | Drakon direction (local), size, angular radius | SIM |
| 271–278 | `skyAt(t,where,frame)` | full sky reading | SIM |
| 280 | `referenceSite` | locationFor(0,0) | SIM/CAL |
| 281 | `globalView` | identity `local`, zero zenith (moon-centre view) | SIM/CAL |
| 283–294 | `closestConjunction(t,where)` | ternary search ±.18 d for min(sep−radius) | CAL |
| 296 | `epochSunRadius` | sun radius at aphelion (range 1.2) = .22083° | SIM |
| 298–310 | `firstSouthernTotality()` | bisection (46 steps) for epoch totality | CAL |
| 311 | `newYearTotality` | = 0.47970675271565 | CAL |
| 312 | `cycle` | newYearTotality + 18980 | CAL |
| 313–318 | `contactFrame, contactGiant, contactU, contactV, contactCenter, contactSide` | epoch contact geometry (contactSide = −1) | SIM |
| 322–325 | `contactLongitude(radius)` | longitude offset so contact matches sun radius | SIM |
| 326 | `epochContact` | −14.7615° | SIM |
| 328–332 | `nodeAngles(t,solar)` | {actual, wobble} node longitude (used for stars + diagrams) | SIM |
| 334–347 | `visibleNear(conj,where)` | best visible time near a conjunction, or null | CAL |
| 348–363 | `eclipseSeasons(year)` | [[startDay,endDay],...] civil-day bands | CAL |
| 365–377 | `eclipseEvents(year,where)` | [{day, visible}] | CAL |
| 379–383 | `eclipseSigns` (13) | | CAL |
| 384–388 | `solarMonths` (18) | | CAL |
| 389 | `yearDirections` (4) | | CAL |
| 390 | `yearEndDays` (5) | | CAL |
| 391 | `monthLength` | 20 | CAL |
| 393–411 | `formatDate(civilTime)` | {date, clock} | CAL |
| 413–416 | `scrub, track, rateControl, zoomControl` | DOM elements | UI |
| 417 | `rateCurveScale` | .015 | UI |
| 418 | `fastestRate` | 12 days/sec | UI |
| 420–426 | `markTrack` | creates span marks | UI |
| 428–465 | `renderTimeline` | season/event/yearmark DOM rendering | UI |
| 467–469 | `centerWindow(day)` | | UI |
| 471–484 | `updateReadings` | date/clock DOM, scrub value, timeline, drawOrbits | UI |
| 486–489 | `setTime(t)` | clamp to [newYearTotality, cycle] | UI/STATE |
| 491–500 | `chooseSite(key)` | site switch (§7) | UI/SITE |
| 502–503 | `canvas, context` | sky canvas + 2D ctx | RENDER-SKY |
| 504–507 | `smooth` | smoothstep | OTHER (shared maths) |
| 508 | `mix` | lerp | OTHER |
| 509 | `sin, cos, exp, hypot` | aliases | OTHER |
| 510–514 | `hash(x,y)` | deterministic integer hash → [0,1) | OTHER |
| 515–520 | `noise(x,y)` | value noise | OTHER |
| 521–523 | `cloud(x,y)` | 4-octave fbm | OTHER |
| 526–537 | `storms` (10) | Drakon storm table | WEATHER |
| 539–546 | `periodicNoise` | longitude-periodic noise | WEATHER |
| 548 | `strikeVariants` | [0,1,2] | WEATHER |
| 550–664 | `buildCloudMap()` | 1440×720 RGB cloud colour + 3 lightning maps | WEATHER |
| 665 | `cloudMap` | built at load | WEATHER |
| 666 | `nightSky` | [.014,.012,.037] | RENDER-SKY |
| 667 | `flowWidth=144, flowHeight=73` | | WEATHER |
| 668–673 | `flow, flowBands, flowStorms, stormLightning, lightningSheet, lightningFork` | weather state | WEATHER/STATE |
| 675–692 | top-level `for` | precompute flowBands/flowStorms | WEATHER |
| 694 | `let weatherVisualSeconds` | animation clock (s) | STATE |
| 695–731 | `updateWeather(moment)` | advances weather state | WEATHER |
| 733–736 | `flowSample` | bilinear on `flow` | WEATHER |
| 738–745 | `drakonAxes(frame,transform)` | Drakon prime/east/north axes | SIM/WEATHER |
| 747–794 | `drakonSurface(axes,sun,ambient)` | returns per-normal shader closure | WEATHER/RENDER |
| 795–798 | `stars` | 1700 hashed stars | RENDER-SKY |
| 799 | `let imageData` | | RENDER-SKY |
| 800–809 | `surfaceSunAppearance` | sun disc/glare sizing | RENDER-SKY |
| 813–819 | `surfaceTerrainStyles` | per-site display styles | TERRAIN |
| 821–901 | `makeTerrainSampler(key)` | local terrain sampler | TERRAIN |
| 905 | `surfaceVistas` | Map cache | TERRAIN/STATE |
| 906–967 | `buildSurfaceVista(key)` | horizon ray-march bake | TERRAIN |
| 969–975 | `surfaceVistaSample` | lookup | TERRAIN |
| 978–981 | `telesterionColors` | | RENDER-SKY |
| 982 | `let telesterionFlowers` | lazy | STATE |
| 983–1009 | `makeTelesterionFlowers` | 72 patches × 11 stems (hash-placed) | TERRAIN |
| 1011–1061 | `drawTelesterionFlowers` | canvas draw | RENDER-SKY |
| 1063 | `let alsosTrees` | lazy | STATE |
| 1064–1129 | `drawAlsosTrees` | 86 trees, builds lazily, canvas draw | RENDER-SKY |
| 1131–1261 | `drawSurfaceSky` | main per-pixel sky/ground renderer | RENDER-SKY |
| 1263–1277 | `drawStars` | | RENDER-SKY/DIAGRAM |
| 1279–1283 | `drawSpace` | diagram background | RENDER-DIAGRAM |
| 1285–1287 | `drakonCanvas, drakonContext, drakonPixels` | offscreen | RENDER-DIAGRAM |
| 1289–1321 | `drawDrakon` | sphere raster via drakonSurface | RENDER-DIAGRAM |
| 1323 | site button listeners | | UI |
| 1324–1328 | `pausePlayback` | | UI |
| 1330–1333 | `seek(day)` | | UI |
| 1335–1351 | `updateSpeed` | rate curve | UI |
| 1352–1353 | rate listener + init | | UI |
| 1355–1361 | `updateZoomLabel` | | UI |
| 1362–1369 | zoom init + listener | | UI |
| 1371–1388 | scrub input/keydown | | UI |
| 1390–1402 | scrub pointer (click-to-snap New Year) | | UI |
| 1404–1406 | `orbitCanvases, followMoonButton, let followingMoon` | | UI/STATE |
| 1408–1411 | `setMoonTracking` | | UI |
| 1412–1416 | `globeCanvas, globeSpots` | buttons + zenith dirs | UI/RENDER-GLOBE |
| 1417–1421 | `viewDefaults` | camera defaults | RENDER-DIAGRAM/GLOBE |
| 1422 | `views` | mutable camera state | STATE |
| 1424–1428 | `cameraBasis(yaw,pitch)` | | RENDER-DIAGRAM |
| 1429–1445 | `canvasFrame` | DPR resize | RENDER-DIAGRAM |
| 1447–1462 | `strokePath, disc` | | RENDER-DIAGRAM |
| 1464–1481 | `orbitGeometry(t,solar)` | solar-plane transforms (pure maths) | SIM/RENDER-DIAGRAM |
| 1483–1519 | `drawSolarOrbit` | | RENDER-DIAGRAM |
| 1521–1530 | `drawEschara` | | RENDER-DIAGRAM |
| 1532–1581 | `drawMoonOrbit` | mutates `views.moonOrbit` when following | RENDER-DIAGRAM |
| 1583–1607 | `drawOrbitMoon` | reads `locationCache.zenith` | RENDER-DIAGRAM |
| 1609–1620 | `drawOrbits(reading)` | draws both diagrams + globe + aria | RENDER-DIAGRAM |
| 1622–1632 | `drawArrow` | | RENDER-DIAGRAM |
| 1634–1637 | `globeTexture` 320², ctx, pixels | | RENDER-GLOBE |
| 1638 | `mapWidth=1440, mapHeight=720` | | TERRAIN |
| 1639–1641 | `globeLight` | 4 light states RGB multipliers | RENDER-GLOBE |
| 1644–1648 | `easternCliffCoast` | | TERRAIN |
| 1651–1663 | `northernContinent` | | TERRAIN |
| 1664–1672 | `synydronIslands` | | TERRAIN |
| 1675–1687 | `tidalIslands` | | TERRAIN |
| 1688–1693 | `mainIslandVents` | | TERRAIN |
| 1694–1695 | `tidalShoals` | | TERRAIN |
| 1696 | `tidalVents` | | TERRAIN |
| 1698–1704 | `volcanicFootprint` | | TERRAIN |
| 1706–1712 | `offshoreIslands` | | TERRAIN |
| 1715–1719 | `southernSpiralPoint` | | TERRAIN |
| 1721–1794 | `buildSouthernSpiral` | **canvas** stereographic paint + reprojection | TERRAIN |
| 1796 | `southernSpiral` | | TERRAIN |
| 1798–1804 | `snowyDivide, valleyRim, inset, innerRiver` | | TERRAIN |
| 1805–1844 | `alsosDeltas` | | TERRAIN |
| 1846–2088 | `paintAtlas(landMask)` | **canvas** vector atlas → RGBA bytes | TERRAIN |
| 2091 | `terrainDegreesPerPixel` | .25 | TERRAIN |
| 2093–2296 | `buildElevation(landPixels)` | metres Float32Array | TERRAIN |
| 2300–2349 | `buildBiomeFields(atlas)` | 7 blurred fields | TERRAIN |
| 2351–2434 | `shadeTerrain(elev,atlas)` | {shade, colors} | TERRAIN |
| 2436 | `mapPixels` | paintAtlas() | TERRAIN |
| 2437 | `terrainElevation` | buildElevation(paintAtlas(true)) | TERRAIN |
| 2438–2442 | `theoriaHeight()` | elevation at summit cell = 8360 m | SITE/TERRAIN |
| 2443 | `terrain` | shadeTerrain(...) | TERRAIN |
| 2445 | `globeStates` | | RENDER-GLOBE |
| 2447–2464 | `surfaceLight(...)` | 0 night / 1 day / 2 partial / 3 total (pure maths) | SIM/RENDER-GLOBE |
| 2467–2470 | `globeHeightScale=.00003, globePeakMetres, globeOuterRadius, globeSampleCount` | | RENDER-GLOBE |
| 2471 | `let globeDragging` | | STATE |
| 2472–2478 | `globeProjection` | cached ray-cast | RENDER-GLOBE |
| 2480–2494 | `globeRadiusAt(lat,lon)` | | RENDER-GLOBE |
| 2496–2563 | `projectGlobe` | relief ray-march per pixel | RENDER-GLOBE |
| 2565–2623 | `drawMoonGlobe` | | RENDER-GLOBE |
| 2625–2637 | `turnView` | | UI |
| 2639–2648 | `updateDiagram` | | UI |
| 2650–2679 | pointer/key listeners | | UI |
| 2681–2691 | follow/reset listeners | | UI |
| 2694–2700 | ResizeObservers | | UI |
| 2701–2702 | `elapsed = newYearTotality; chooseSite(selectedSite)` | init | STATE |
| 2703–2705 | `prior, lastDraw, weatherEpoch` | | STATE |
| 2706–2726 | `animate(now)` + rAF | main loop (~65 ms throttle) | UI |

Load-order note: `makeTerrainSampler` (821) references `mapWidth`, `mapHeight` (1638) and `terrainElevation` (2437). `buildSurfaceVista` (906) references `terrain` (2443). This works only because they are called lazily (TDZ-safe). Ported modules must take these as parameters.

---

## 2. Named functions: signatures, reads, DOM

Shared constants/helpers referenced below are at lines 123–155 unless stated otherwise.

### moonFrame(time) — 230
- Returns `{moon:[x,y,0], toBody(v), fromBody(v)}`. `moon` = giant→moon vector in the **orbit frame** (semimajor units, z=0). `toBody` maps orbit frame → moon body-fixed frame. `fromBody` is its inverse.
- Reads: tau, wrap, noonOffset(145), rotationsRelativeToNode(135), eccentricity(126), periapsis(139), leanCos/leanSin(128), and `orbitPoint` → periCos/periSin(140), orbitMinorRatio(129).
- Mean anomaly = τ·wrap((t−.5)·(1+1/260)+.25, 1). There are 3 Newton iterations. spin = mean + periapsis, so the spin is locked to the mean anomaly (synchronous rotation relative to the node).
- Pure. No DOM.

```js
const toBody = ([x, y, z]) => { const equatorX = leanCos*x - leanSin*z;
  return [equatorX*c + y*s, y*c - equatorX*s, leanSin*x + leanCos*z]; };
const fromBody = ([x, y, z]) => { const equatorX = x*c - y*s;
  return [leanCos*equatorX + leanSin*z, x*s + y*c, -leanSin*equatorX + leanCos*z]; };
```
Spin axis in the orbit frame is `fromBody([0,0,1]) = [sin2°, 0, cos2°] = [0.0349, 0, 0.99939]`. The lean is a fixed rotation about the orbit-frame y axis, and it does not precess with spin. The probe confirms a lean of exactly 2.000°. `drawOrbitMoon` (1588) draws this axis via `geometry.toSurfaceFrame([0,0,1])`.

### solarOrbitAt(time) — 197
- Returns `{anomaly, range, angularOffset, longitude, radius, flux}`. `range` is in units of the semimajor axis (0.8–1.2). `radius` = sun angular radius (rad). `flux` = 1/range².
- Reads tau, wrap, solarYear(130), solarEccentricity(131), sunRadius(141), epochLongitude(137), noonOffset(145), and **newYearTotality(311)**. The dependency is circular in the source, but in practice it is safe: `firstSouthernTotality` does not call `solarOrbitAt`. It uses `meanSeasonLongitude` and `epochSunRadius`.
- There are 5 Newton iterations. Mean anomaly starts at .5 (aphelion) at newYearTotality.
- Pure.

### giantAt(frame, where) — 261
- Returns `{giant:[local unit vec], size: giantRadius/range, radius: asin(size)}`.
- Reads moonRadius(143), distance(144), giantRadius(142), and `where.height` (km, optional), `where.zenith`, `where.local`.
- Parallax: observer at (moonRadius+height)·zenith in the body frame. The giant centre in the body frame is −distance·toBody(moon). Note that `distance` scales the unit-semimajor `moon` vector, which has |moon| = 1−e·cosE.
- Pure.

### starAt(time, frame=moonFrame(time), solar=solarOrbitAt(time)) — 249
- Returns the **sun direction** in the body frame: `frame.toBody(sunInOrbitPlane(seasonalLongitude(time, solar)))`.
- Reads tilt (via sunInOrbitPlane 219), meanSeasonLongitude (193: epochLongitude, eclipseYear, noonOffset), contactLongitude (322: contactGiant, contactU, contactV, contactSide), and epochContact(326).
- Pure. The sun has no parallax (it is treated as infinitely distant).

### skyAt(time, where, frame=moonFrame(time)) — 271
- Returns `{sun:[local], giant:[local], size, radius, separation, solar, phase, coverage}`.
  - `phase = (1 − dot(sun,giant))/2` is the illuminated fraction of Drakon seen by the observer.
  - `coverage = covered(separation, radius, solar.radius)` is the solar disc covered fraction.
- Pure. `where` = `locationFor(lat, lon, heightKm)`.

### locationFor(lat, lon, height=0) — 181
- Returns `{local(v)→[east,north,up], zenith, height}`. Body-frame axes: x toward lat 0/lon 0, y toward lon 90°E, z toward the north pole. Height is in **km**.

### formatDate(civilTime) — 393
- Input is **civil days since newYearTotality** (not simulation time). Returns `{date, clock}` strings.
- Reads eclipseSigns(379), solarMonths(384), yearDirections(389), yearEndDays(390), monthLength(391), calendarRound(146), solarYear(130), eclipseYear(132).
- minutes = floor((t+1e-8)·1440). dayInRound = floor(min/1440) % 18980.
  - The eclipse sign cycles every 13 days.
  - Solar date: 18 months × 20 days + 5 year-end days = 365.
  - Year direction = 4-cycle of the solar year index. Numbers are `solarYearIndex+1 : eclipseYearIndex+1`.
- Caller: `updateReadings` (472) passes `clamp(elapsed − newYearTotality, 0, 18980)`.
- Pure.

### Eclipse search and seasons — 283–377 (CAL)
- `closestConjunction(time, where)`: 25-step ternary search on `sep − radius` within ±0.18 d. Pure.
- `visibleNear(conjunction, where)`: samples ±45 × .003 d around the conjunction. Requires coverage ≥ .001 and the sun above `−solar.radius`. Ranks by coverage × sun-above-horizon fraction. Returns a time or null.
- `eclipseSeasons(year)`: steps each integer day of a solar year. A day is in season when |sin tilt · sin seasonalLongitude| ≤ sin(threshold + solar.radius), with threshold = asin((giantRadius+moonRadius)/(distance(1−e))). Returns civil-day bands `[[start,end],...]`. Year 0 = `[[0,81],[126,211],[257,341]]`, 2 ms.
- `eclipseEvents(year, where)`: one guess per day (`floor(start)+.5`). It runs conjunction search in `globalView` (the moon-centred view), keeps the event if moon-wide contact is possible, then checks `visible` via `visibleNear(guess, where)`. Returns `[{day(civil), visible}]`. Year 0 at Synydron: 241 events, 236 visible, **≈88 ms per year per site**. This is expensive across 52 years (≈4.6 s per site) and is computed lazily per visible year (`renderTimeline` 448–457, gated by pixelsPerDay ≥ .55).
- All are pure. Caches (`seasonCache`, `eventCache`) are UI state.

### Site definitions — 156–166; `chooseSite` 491; `theoriaHeight` 2438 (§7)

### makeTerrainSampler(key) — 821 (TERRAIN)
- Signature: `(key) → (eastKm, northKm) → {height, row, lower, col, next, u, v, water, tint, canopy}`.
  - `height` = **display** km = groundReliefScale·max(0, regional + uplift + relief).
  - `row`/`lower` are pre-multiplied row offsets (`rowIndex*mapWidth`). `col`/`next` are column indices. `u`/`v` are bilinear fractions.
  - `water` = regionalHeight ≤ 0.
  - `tint` is an additive colour offset. `canopy` is in 0..1.
- Reads: sites(158), surfaceTerrainStyles(813), moonRadius, groundReliefScale(157), mapWidth/mapHeight(1638), **terrainElevation(2437)**, noise(515), cloud(521), smooth(504), mix(508), sin/cos/exp.
- Projection: a range-dependent `distanceScale = 1 + compression·smooth(start,end,range)` stretches distant ground. It then maps along great-circle arcs on the sphere of moonRadius and bilinearly samples elevation (km).
- Procedural extras that are **not in the PNGs**, all deterministic via `noise`/`hash`:
  - All sites: multi-octave relief and tint within ~9 km where the ground is above 25 m.
  - `pole`: extra lumps.
  - `far`: ash ridges (< 65 km).
  - `pole`/`alsos`: canopy crowns and clearing (< 8 km).
  - `rim`: summit shoulder (< 12 km).
- No DOM. It is a pure function of (key, elevation array). Parameterise as `makeTerrainSampler(key, {elevation, width, height})`.

### buildSurfaceVista(key) — 906
- Returns `{columns:1536, rows:596, rowScale, highest:1, bottom:-1, depths: Float32Array(c·r), colors: Uint8ClampedArray(c·r·3), normals: Int8Array(c·r·3), material: Uint8Array(c·r)}`.
  - Column = azimuth bin (clockwise from N).
  - Row = linear in z = sin(elevation angle), −1..1.
  - material values: 0 ground, 1 water, 2 canopy (canopy > .30).
- Reads: makeTerrainSampler, surfaceTerrainStyles[key].stone, moonRadius, **terrain.colors (2443, RGBA stride 4)**, unit, smooth, mix, clamp, sin/cos.
- Method:
  - Eye = ground(0,0).height + .00172 km (1.72 m).
  - Distances run 0.24 m to 545 km, geometric ×1.053 (about 290 steps).
  - Curvature drop d²/(2R).
  - Normals use central differences.
- No DOM. **Cost in Node with PNG inputs: near 1356 ms, pole 1854, alsos 1753, rim 1128, far 1691.** It is cached per site in `surfaceVistas`. This is a strong Web Worker candidate.

### paintAtlas(landMask=false) — 1846
- **Canvas 2D only.** It uses `document.createElement("canvas")`, path fills/strokes with quadratic curves, `drawImage` of the southernSpiral layers (1796, also canvas-built), and `getImageData`.
- Returns `Uint8ClampedArray(1440·720·4)` RGBA, north-up, lon −180..180.
  - landMask=true: white land / black sea. Only R ≥ 128 is consumed.
  - false: the palette atlas with antialiasing.
- It cannot be evaluated in Node without node-canvas, which is not installed. It cannot be ported as "pure" maths without reimplementing canvas rasterisation, and even then the antialiasing would differ.

### buildElevation(landPixels) — 2093
- Input: RGBA bytes, reads `landPixels[4i] >= 128`. Returns `Float32Array(1440·720)` metres. Sea is negative, and land is ≥ 0.5 because of `Math.max(.5, …)` (2292).
- Reads: mapWidth/mapHeight, terrainDegreesPerPixel(2091), theoriaSummit, teratourgeionSummit, tidalShoals, tidalVents, alsosDeltas, innerRiver, noise, smooth, mix, wrap, clamp, rad.
- Steps:
  - 4-pass chamfer distance to coast.
  - Ridge segment fields.
  - Vents, river channels, crater, cliff.
  - Theoria crown: 8360 − 1050·d − 310·d², blended within 1.35°.
- No DOM. **About 1.95 s in Node.** Verified: fed the PNG-derived land mask, its output rounded to 0.5 m equals the heightmap PNG exactly.

### shadeTerrain(elevation, atlas) — 2351
- Returns `{shade: Float32Array(N), colors: Uint8ClampedArray(N·4)}`.
  - `shade`: 1 for sea, clamp(1+contrast·(.55+.5·divide), .42, 1.52) for land. It depends **only on elevation** (+lat/lon, no noise).
  - `colors`: atlas plus biome blending (through `buildBiomeFields`, which needs exact palette colours from the raw atlas), mottling, rock and snow.
- No DOM. Total cost about 0.73 s (most of it is the biome blur).
- **Consumers:**
  - `terrain.shade`: only `drawMoonGlobe` (2593).
  - `terrain.colors`: `buildSurfaceVista` (949–952) and `drawMoonGlobe` (2595).
- **Do not run shadeTerrain on the baked colour PNG.** It would double-apply snow, rock and mottling, and the biome detection would misfire (only 62,774 cells still match the palette exactly). Use the PNG as `colors` directly and compute `shade` only (lines 2352–2375, the per-cell `shade[i]` part).

### updateWeather(moment) — 695
- Mutates module state:
  - `weatherVisualSeconds` (694)
  - `flow` (668)
  - `lightningSheet`, `lightningFork` (672–673)
  - `stormLightning[i].start/burst` (671)
- Reads flowBands, flowStorms (precomputed 675–692), storms, strikeVariants, hash, smooth, sin/cos.
- No DOM. About 0.12 ms per call.
- **It is path-dependent.** When a flash ages past .52 s, the next start is scheduled from the `moment` of *that call* (`flash.start = moment + 2.1 + 5.2·hash`). Lightning timing therefore depends on the call cadence. It is not a pure function of `moment`. The input is wall-clock seconds since the first rAF (`animate` 2709–2710).
- Parameterise as a `Weather` object with `update(seconds)` and getters. Or make it pure by computing the flash schedule analytically from `hash(i, burst)`, which differs slightly from the reference.

### drakonSurface(axes, sun, ambient) — 747 (flag)
- **Reads the mutable global `elapsed` (749)** for cloud rotation: τ·wrap(elapsed·24/14, 1), a 14-hour rotation in simulation time. It also reads cloudMap, flow, lightningSheet/Fork, flowWidth/Height.
- Parameterise as `drakonSurface(axes, sun, ambient, simTime, weather, cloudMap)`.

### Other UI-state readers (flags)
- `drawSurfaceSky` (1131) reads bearing, altitude, elapsed, locationCache, selectedSite, fieldOfView, weatherVisualSeconds, surfaceVistas, canvas.clientWidth/Height. The "rim" checks are keyed by `selectedSite==="rim"`, and the pole/far/alsos branches are keyed by site too.
- `drawMoonGlobe` (2565) reads elapsed, views.moonGlobe, selectedSite, site.name, globeDragging, document.activeElement.
- `drawOrbitMoon` (1600) reads locationCache.
- `drawMoonOrbit` (1539) reads and **writes** views.moonOrbit when followingMoon.
- `orbitGeometry(time, solar)` (1464) is pure.
- `surfaceLight` (2447) is pure.
- `renderTimeline` reads selectedSite, locationCache, windowStart, windowSpan.

---

## 3. Constants

| Name | Line | Value |
|---|---|---|
| tilt | 125 | 45° (orbit plane vs solar plane) |
| eccentricity (moon orbit) | 126 | 0.02 |
| spinLean | 127 | 2° |
| solarYear | 130 | 365 d |
| solarEccentricity | 131 | 0.20 |
| eclipseYear | 132 | 260 d |
| earthHoursPerDay | 133 | 24 |
| nodeRegression | 134 | 1/260 − 1/365 per day (node period 903.8 d) |
| rotationsRelativeToNode | 135 | 1 + 1/260 per day |
| epochDeclination | 136 | −34.5° |
| epochLongitude | 137 | −53.2275567° |
| epochSpin | 138 | −43.4152567° |
| periapsis | 139 | −133.4152567° |
| sunRadius | 141 | 0.265° |
| epochSunRadius | 296 | 0.2208331° (aphelion, range 1.2) |
| giantRadius | 142 | 103700 km |
| moonRadius | 143 | 6371 km |
| distance | 144 | 6371 + 103700/sin35° = 187166.43270590788 km |
| noonOffset | 145 | 0.5 d |
| calendarRound | 146 | 18980 d |
| newYearTotality | 311 | 0.47970675271565 (matches fixture exactly) |
| cycle | 312 | 18980.479706752714 |
| epochContact | 326 | −14.7614835° (contactSide −1) |
| monthLength | 391 | 20 |
| rateCurveScale | 417 | 0.015 |
| fastestRate | 418 | 12 d/s |
| fieldOfView | 172 | 90° vertical |
| groundReliefScale | 157 | 1.62 |
| globeHeightScale | 2467 | 3.0e-5 per metre (8360 m → +0.25 radius) |
| globeOuterRadius | 2469 | 1.005 + peak·3e-5 = 1.2558 |
| eye height | 915/985/1067 | 0.00172 km above display ground |
| Drakon cloud rotation | 749 | 14 h period (elapsed·24/14) |
| Theoria station altitude | 2438–2441 | 8360 m (= 8.36 km) |
| Sea-horizon dip at 8.36 km | 1165–1166 | −sqrt(1−(R/(R+h))²) in z, about 2.934° |

---

## 4. Fixture field provenance

Conventions (all confirmed by the probe):
- `local(v) = [v·east, v·north, v·zenith]`.
- **azimuth** `az(d) = wrap(atan2(d.x(east), d.y(north)), 2π)`, which is clockwise from north (154).
- **altitude** `alt(d) = asin(d.z)` (153).
- Longitude is positive east.

| Fixture field | Expression |
|---|---|
| `simulationDay` | time `t` passed to skyAt (`elapsed`) |
| `civilDay` | `t − newYearTotality` (clamped 0..18980 in updateReadings 472) |
| `date`, `clock` | `formatDate(civilDay)` |
| `observerHeightKm` | `locationFor(lat,lon,h)` third arg. 8.36 for rim = `theoriaHeight()/1000` (494), 0 otherwise |
| `siteKey` | `"reference"` → `locationFor(0,0)` = `referenceSite` (280). Others → `sites[key]` lat/lon |
| `sun.azimuthDeg / altitudeDeg` | `az/alt(skyAt(t,where).sun)` in degrees |
| `drakon.azimuthDeg` | `az(reading.giant)` |
| `drakon.centerAltitudeDeg` | `alt(reading.giant)` |
| `drakon.upperLimbAltitudeDeg` | `alt(giant) + reading.radius` (may exceed 90°, e.g. 122.37; not clamped) |
| `drakon.angularRadiusDeg` | `reading.radius` = asin(giantRadius/range) |
| `drakon.illuminatedFraction` | `reading.phase` = (1−cos separation)/2 |
| `solarDiscCoveredFraction` | `reading.coverage` |

- Fixture top-level keys: `units`, `axis`, `tolerance`, `calendar` (referenceSite, daysPerSolarYear, daysPerEclipseYear, daysPerRound, newYearTotalitySimulationDay), `sites` (5), `samples` (4).
- Sample keys are exactly: label, siteKey, simulationDay, civilDay, date, clock, observerHeightKm, sun{azimuthDeg, altitudeDeg}, drakon{azimuthDeg, centerAltitudeDeg, upperLimbAltitudeDeg, angularRadiusDeg, illuminatedFraction}, solarDiscCoveredFraction. Nothing beyond the list you gave.
- Sample labels:
  1. "Eclipse New Year at the calendar reference" (reference, t=0.4797, coverage 1)
  2. "Synydron at the calendar epoch" (near, same t, coverage 0.378)
  3. "Drakon's limb at Theoria Hypsiste" (rim, t=340.0691, h=8.36)
  4. "Telesterion in the Long Night" (pole, t=231.75)
- Tolerances: only `anglesDeg: 1e-4` and `discCoveredFraction: 1e-4`. **There is no tolerance for `illuminatedFraction` or `civilDay`.** Suggest 1e-6 for illuminatedFraction, since the fixture is rounded to 8 dp and the port reproduces it to ~3e-9. Use about 1e-9 for civilDay and exact equality for strings. `angularRadiusDeg` and `upperLimbAltitudeDeg` fall under anglesDeg.
- Height sensitivity: computing rim sample 3 at h=0 gives an upper limb of 1.04863° instead of 1.04557°. The 0.003° difference exceeds the tolerance, so the port must pass 8.36 km.

---

## 5. Node probe results (`scratchpad/probe/sim-probe.mjs`)

- Method: textually slice lines 123–411 into `new Function`. No DOM stubs are needed. Init takes 5 ms.
- Max abs error vs fixture across all 4 samples:

| Field | Max error |
|---|---|
| sun.azimuthDeg | 3.1e-9 |
| sun.altitudeDeg | 4.9e-9 |
| drakon.azimuthDeg | 4.7e-9 |
| drakon.centerAltitudeDeg | 4.1e-9 |
| drakon.upperLimbAltitudeDeg | 4.9e-9 |
| drakon.angularRadiusDeg | 3.5e-9 |
| drakon.illuminatedFraction | 2.8e-9 |
| solarDiscCoveredFraction | 3.0e-9 |
| civilDay | 0 |
| date / clock strings | 4/4 exact |
| newYearTotality | exact (diff 0) |

- The only non-separable inputs are the rim observer height (8.36 km comes from the terrain via `theoriaHeight`) and `byId` (line 122, never called inside 123–411). Pass the height as data, either from the site table or from the heightmap summit cell, which reads exactly 8360 m.

---

## 6. Terrain: data structures, dependencies, recommendation

Pipeline: `paintAtlas()` (canvas) → `mapPixels` RGBA. `paintAtlas(true)` → land mask → `buildElevation` → `terrainElevation` Float32 metres. `shadeTerrain(elev, mapPixels)` → `terrain{shade Float32, colors RGBA}`. All are 1440×720 at 0.25°, pixel centres, row 0 = 90°N edge, col 0 = 180°W edge.

| Product | Type | Consumers |
|---|---|---|
| `mapPixels` | Uint8ClampedArray RGBA | shadeTerrain only |
| land mask | Uint8ClampedArray RGBA (R only) | buildElevation only |
| `terrainElevation` | Float32Array metres | makeTerrainSampler (842), theoriaHeight (2441), globePeakMetres (2468), globeRadiusAt (2488) |
| `terrain.shade` | Float32Array | drawMoonGlobe (2593) |
| `terrain.colors` | Uint8ClampedArray RGBA | buildSurfaceVista (949), drawMoonGlobe (2595) |
| `southernSpiral` | two canvases | paintAtlas only |

PNG verification:
- **Heightmap:** 16-bit grey, `(s−32768)/2` m, range −4648..8360. It equals `buildElevation(mask from PNG>0)` exactly at 0.5 m quantisation (all 1,036,800 cells). Land is exactly `elev > 0`, because land ≥ 0.5 and sea < 0.
- **Colour PNG:** RGBA8 with an sRGB chunk, alpha all 255. It is `terrain.colors` (post-shadeTerrain).
  - Evidence: snow `#ebebe2` appears in 3913 cells, all at elevations ≥ 4405 m, and snow is applied only in shadeTerrain.
  - Mottled lowland variants (`#829374`, `#809172`) appear.
  - Sea cells keep raw atlas colours (1521 antialiased variants), as shadeTerrain skips height < 0.
  - Hillshade is not baked. Lowland and water are flat palette colours.
- Not captured in the PNGs, but none of it depends on the atlas, so it ports as pure code:
  - `terrain.shade`: recompute from elevation (shade part of shadeTerrain, about 100–200 ms est.; the full function is 0.73 s).
  - Local relief, tint, canopy, ash and rim shoulder inside `makeTerrainSampler`: noise-based, needs only elevation plus style tables.
  - Material classification (water/canopy/ground): derived inside buildSurfaceVista from the sampler.
  - Telesterion flowers / Alsos trees: hash-placed, using the sampler for ground height.
  - Teratourgeion crater geometry: already inside the elevation (920 m dip, 2286).
  - Drakon cloud map and lightning maps (`buildCloudMap`, 944 ms): not terrain, but also not in any asset.
- Timings (Node 24, this machine): buildElevation 1945 ms, shadeTerrain 726 ms, buildCloudMap 944 ms, buildSurfaceVista 1.1–1.9 s per site, updateWeather 0.12 ms. paintAtlas could not be timed (canvas), but it is two 1440×720 canvas paints, likely tens to a few hundred ms in a browser.

**Recommendation: load the PNGs; do not port paintAtlas/buildSouthernSpiral/buildBiomeFields or the colour half of shadeTerrain.**
- They are canvas-dependent, unverifiable in Node, and the PNGs are proven-equivalent bakes.
- Keep the pure parts as modules: the shade-only part of shadeTerrain, makeTerrainSampler, buildSurfaceVista, the noise/hash helpers, buildCloudMap, and weather.
- Optionally keep `buildElevation` as a test-only regeneration check: mask from PNG → exact match.
- Browser decoding:
  - The heightmap needs a 16-bit-capable decoder. `createImageBitmap`/canvas truncate to 8 bits. Use a small PNG decoder with `DecompressionStream('deflate')` (IDAT is zlib-wrapped; the probe's `png.mjs` is about 25 lines), or ship a preconverted Int16/Float32 `.bin`.
  - The colour PNG can go through canvas `getImageData`. Use `createImageBitmap(blob, {colorSpaceConversion:'none', premultiplyAlpha:'none'})` to avoid colour management.
- Offload buildSurfaceVista and buildCloudMap to a Web Worker, or cache them. They cost about 1–2 s each on first visit to a site.
- Quantisation note: the PNG elevation is 0.5 m-quantised versus the Float32 original. The effect on the vista is negligible, and the summit stays exactly 8360.

---

## 7. Sites (158–164) and site change

| key | name | lat | lon | default azimuth° | default elevation° | station height |
|---|---|---|---|---|---|---|
| near | Synydron | −6.25 | 5.9 | 174 | 24 | 0 |
| pole | Telesterion | 90 | 0 | 173 | 11 | 0 |
| alsos | Alsos Machedatos | −15 | 103 | 72 | 5 | 0 |
| rim | Theoria Hypsiste | −22.125 | 125.125 | 250 | −7 | theoriaHeight()/1000 = 8.36 km |
| far | Teratourgeion | −12.1 | −160.8 | 344 | 4 | 0 |

- The calendar "reference" site (0,0) is separate (`referenceSite`, 280). Teratourgeion's summit/crater anchor (−10, −164) is separate from its observer.
- Button order in the DOM: near, pole, rim, far, alsos (HTML).
- `chooseSite(key)` (491–500):
  - Sets `selectedSite`, `site`, and `locationCache = locationFor(lat, lon, rim ? 8.36 : 0)`.
  - Updates aria-pressed.
  - **Resets the camera** to the site's default bearing/altitude.
  - Calls `updateReadings()`.
- `elapsed` is untouched, so time is preserved.
- Surface vista is built lazily for the new site in drawSurfaceSky (1160).
- The timeline event cache is keyed by site.
- Theoria dipped horizon (1165–1166, 1205–1209, 1218, 1253):
  - `seaHorizon = −sqrt(1−(R/(R+h))²)` in z units (only when height > 0).
  - Ray directions with rz below it that miss the vista are painted as distant sea.
  - The Drakon disc is drawn only if `rz > seaHorizon`.
  - Stars below the dip are hidden.
  - These rim branches are keyed by `selectedSite==="rim"`.
- Surface-only display styles per site: `surfaceTerrainStyles` (813–819) with compression, start, end, base, exaggeration, roughness, stone.

---

## 8. Stars and frames

- `starAt` is the **sun**, not stars.
- Star catalogue: `stars` (795–798), 1700 entries. Each has a direction uniform on the sphere (z=2·hash(i,357)−1, θ=τ·hash(i,122)) and brightness l = hash(i,721)³. It is deterministic and needs no data file.
- Star frame = **solar-plane (inertial) frame**, the same frame `orbitGeometry.toSolarPlane` maps into.
  - In the diagrams (`drawSpace` 1279) stars are drawn untransformed.
  - In the surface sky (1245–1251) they go through the inverse of `toSolarPlane`, then `frame.toBody`, then `locationCache.local`:

```js
const node = -nodeAngles(elapsed, reading.solar).actual;
const cn=cos(node), sn=sin(node); const ct=cos(tilt), st=sin(tilt);
const toLocal = star => {
  const x=star[0]*cn-star[1]*sn, y=star[0]*sn+star[1]*cn;
  return locationCache.local(frame.toBody([x,y*ct-star[2]*st,y*st+star[2]*ct]));
};
```
and the forward map (orbitGeometry 1468–1478):
```js
const rotatePlane = node => { const cn = cos(node), sn = sin(node);
  return ([x, y, z]) => { const inPlane = y * ct + z * st;
    return [x * cn - inPlane * sn, x * sn + inPlane * cn, -y * st + z * ct]; }; };
toSurfaceFrame: vector => toSolarPlane(frame.fromBody(vector))
```
- Star visibility (1243, 1252–1253):
  - Overall visibility = 1−smooth(.02,.43,day).
  - A star is hidden if below seaHorizon, behind Drakon (`dot > exactLimb`), or behind terrain (vista hit).
- The lean (2°) lives inside `toBody`/`fromBody` (§2). The spin axis in the orbit frame is `fromBody([0,0,1])` = [sin2°, 0, cos2°], and in the solar plane it is `toSurfaceFrame([0,0,1])`.

---

## 9. Timeline, eclipse New Year, scrub, playback, defaults

- Timeline window is in civil days: `windowStart` and `windowSpan` (177–178). The scrub maps 0..1 to `windowStart + v·windowSpan` (1371). `updateReadings` recentres via `centerWindow` when civil time leaves the window (476–478).
- Zoom: `windowSpan = 18980^(1−zoom)` (1364), so zoom 0 gives the full round and zoom 1 gives 1 day. Default span 365 → slider `1 − ln365/ln18980 ≈ 0.4011` (1362). The window recentres on zoom.
- Track rendering (428–465):
  - Seasons shown if pixelsPerDay·260 ≥ 25. Events shown if pixelsPerDay ≥ .55; the `visible` class marks events visible from the site.
  - Yearmarks are dashed at every multiple of 260 civil days. These are the Eclipse New Years.
- Eclipse New Year:
  - Civil day multiple of 260. Civil day 0 = `newYearTotality` = totality at the reference site.
  - PageUp → `(ceil((day−1e-8)/260)−1)·260`. PageDown → `(floor((day+1e-8)/260)+1)·260` (1382–1383).
  - Click within 5 px of a yearmark snaps to it when pixelsPerDay·260 ≥ 26 (1393–1402).
  - aria-valuetext appends ", Eclipse New Year" when within 1e-8 (480–481).
- Scrub keys (1372–1388):
  - Arrows step by max(windowSpan/max(100, trackWidth), 1 min); Shift steps 1 minute.
  - Home/End go to the window edges.
  - Any scrub/seek pauses playback (1330–1333).
- Playback rate (1335–1351): `rate = slider===1 ? 12 : 0.015·expm1(slider·ln(1+12/0.015))` = 0.015·(801^s − 1) days/s. s=0 means paused (true zero). Labels are in d/h/min/sec per sec. If playing at `cycle`, it restarts at newYearTotality.
- Loop (2706–2724):
  - Throttled to ≥ 65 ms.
  - delta = min(.12 s, frame dt). `setTime(elapsed + delta·rate)`.
  - Pauses at `cycle`. Time is clamped to [newYearTotality, cycle] (487).
- Defaults:
  - `elapsed = newYearTotality` (2701), i.e. civil day 0, "Warp-and-Weft 1 Pachnon, Sunwise 1:1, 00:00".
  - Site `near`. Camera bearing 174°, altitude 24° (from chooseSite).
  - **FOV fixed at 90° vertical, no zoom range.** Altitude is clamped ±89.9°.
  - Drag sensitivity = fov/clientHeight rad per px. Arrow keys step 8°.
  - Diagram cameras (`viewDefaults` 1417–1421):
    - systemOrbit {yaw −90°, pitch 90°}
    - moonOrbit {yaw epochLongitude+56° ≈ 2.77°, pitch 32°}
    - moonGlobe {yaw 0, pitch 14°}
    - Pitch is clamped ±90°.
  - Follow Moon is off by default.

---

## 10. Non-determinism

- **No `Math.random`, `Date.now`, `performance.now`, or `new Image`** anywhere. All "randomness" is `hash()` (510), which is deterministic.
- Wall-clock dependence enters only through the `requestAnimationFrame` timestamp `now` (2706):
  - It drives `updateWeather((now−weatherEpoch)/1000)`.
  - It drives the playback delta.
  - Through `weatherVisualSeconds` it drives water shimmer (1194) and flower pulse (1025).
- The lightning schedule in `updateWeather` is call-cadence dependent (§2).
- `devicePixelRatio` affects drawDrakon size (1290) and canvas resolution (1432). Visual only.
- The surface render width is capped at 900 px (1133).
