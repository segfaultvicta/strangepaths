# Oikoumene panels: map (spec for Phase 7, part of Phase 8)

Source: `docs/reference/oikoumene/world-that-was.html`. All line numbers refer to that file.
Produced on 2026-11-28 by a read-only investigation. Node probes ran the handoff's own code slices (123–411, 504–798, 1263–1321, 1417–1641, 2445–2623) against the shipped PNGs, with a mock 2D context. The probes are not kept in the repo.
Costs come from Node 24 on the probe machine. Browser JS is in the same range, but `fillRect` and `drawImage` were no-ops in the mock, so treat these figures as lower bounds.

Panel sizes assumed by the phase-1 CSS:
- Each diagram canvas is 338 × 134 CSS px. That is 360 px − 2 × 10 px panel padding − 2 px border, with `aspect-ratio: 2.53`.
- The globe canvas is 300 × 300 CSS px (`width: 100%` of the 320 px panel; `height: 300px`).

---

## 0. Headline findings and blockers

1. **`drakonSurface` (747–794) has no JS port.** Phase 4 ported it only to GLSL (`gl/surface.js`), and `sim/weather.js` exports only `buildCloudMap`, `createWeather`, `cloudRotation`, `flowSample` and `drakonAxes`. The diagrams' `drawDrakon` needs the CPU closure.
   - Port lines 747–794 verbatim into `sim/weather.js` as `drakonSurface(axes, sun, ambient, { rotation, cloud, weather })`:
     - `rotation` = `cloudRotation(time)`, replacing the `elapsed` read at 749.
     - `cloud` = the cloud map, replacing the `cloudMap` read at 750.
     - `weather` = `{flow, lightningSheet, lightningFork}`.
   - Alternatively, render Drakon in the diagrams with GL (see §5).
2. **The main thread must keep the cloud map.** The worker transfers `{width, height, color, lightningMaps}` to the main thread (phase_04 line 157). The hook must keep that object after `surfaceGL.setCloudMap(cloud)`, for the CPU `drawDrakon`. It is about 12.4 MB: 3.1 MB colour plus 3 × 3.1 MB lightning.
3. **The 1700 hashed diagram stars (795–798) are not ported.** The surface uses the baked sky. Copy the lines into `diagrams.js`. They need only `hash` and `tau`.
4. **`orbitGeometry` (1464–1481) and `surfaceLight` (2447–2464) were deferred to Phase 7** (phase_02 line 23). Both are pure. Put them in `sim/`.
5. **The terrain hillshade (`terrain.shade`) must be computed.** Port only the `shade[i]` part of `shadeTerrain`: lines 2352–2375 without the colour, biome and snow lines.
   - Probe: 29.8 ms on the main thread at mount.
   - Range is [0.42, 1.52]. Sea is 1.
   - It depends only on `elevation` and lat/lon. `noise` is not used for `shade`.
6. **The globe's relief ray-march costs 420–464 ms per CPU projection.** That is every keypress and every resize. Dragging uses the coarser stride 2 at about 82 ms, and releasing the drag costs another 464 ms. The GPU port (`gl/globe.js`) removes this cost. The drag quality switch (`globeDragging`) should be dropped.
7. **Site-marker occlusion needs the projected depth at one pixel per site.** Do not read it back from the GPU. Run the same ray-march in JS for the 5 site pixels only: about 5 × ≤ 85 steps, which is negligible (§2.6).
8. **Separate GL context for the globe.** The globe canvas is a separate canvas, so it needs a second WebGL2 context. Textures cannot be shared between contexts, so elevation, colours and shade are uploaded twice: about 4.1 + 4.1 + 2–4 MB GPU. This is acceptable.
9. **Aurora (Phase 8) geometry is degenerate.** The moon's orbit lies in Drakon's equatorial plane (`drakonAxes.north` = orbit normal), so an aligned dipole puts the moon at magnetic latitude 0 always. The footpoints fall at about ±41.9° magnetic latitude, and the field line at the moon runs parallel to the moon's own spin axis (within 2°). The globe "entry" spots therefore sit at the moon's poles. See §6. This needs a design decision only if that is not wanted.

---

## 1. Diagram code

### 1.1 `drawStars` (1263–1277), `drawSpace` (1279–1283), `stars` (795–798)

```js
const stars = Array.from({length:1700},(_,i)=>{
  const z=2*hash(i,357)-1, theta=tau*hash(i,122), ring=Math.sqrt(1-z*z);
  return {direction:[ring*cos(theta),ring*sin(theta),z],l:hash(i,721)**3};
});
function drawStars(ctx,width,height,{forward,right,up},focalLength,transform,visibility) {
  ctx.fillStyle="#e8ddff";
  for(const star of stars) {
    const direction = transform ? transform(star.direction) : star.direction;
    const depth = dot(direction,forward);
    if(depth<=0) continue;
    const x=width/2+focalLength*dot(direction,right)/depth;
    const y=height/2-focalLength*dot(direction,up)/depth;
    if(x<0||x>=width||y<0||y>=height) continue;
    ctx.globalAlpha=star.l*(visibility ? visibility(direction) : 1);
    const size=.65+star.l*.85;
    ctx.fillRect(x,y,size,size); }
  ctx.globalAlpha=1; }
function drawSpace(ctx,width,height,camera) {
  ctx.fillStyle="#040309"; ctx.fillRect(0,0,width,height);
  drawStars(ctx,width,height,{...camera,forward:camera.view.map(value=>-value)},height/2); }
```

- **Inputs.** `drawSpace` takes `ctx`, the CSS width and height (the ctx is already scaled by DPR), and `camera` = a `cameraBasis` result.
- **Stars.**
  - Stars sit at fixed directions in the *diagram world frame*. No transform and no visibility function are passed.
  - The projection is a pinhole looking along `−view`, with focal length `height/2`. That is a 90° vertical FOV, so the starfield parallaxes as you orbit.
  - Each star is a `fillRect` of 0.65–1.5 CSS px. About 380 stars are drawn per diagram.
- **Globals read.** `stars` (const) only. No mutable state.
- **Cost.** About 0.03 ms of JS, plus about 380 `fillRect` calls (a few tenths of a ms in a browser).
- **Port.** Copy the code verbatim into `diagrams.js`, importing `hash`, `tau` and `dot` from `sim/index.js`. `drawStars` is only used here; the surface view has its own stars.

### 1.2 `drawDrakon` (1285–1321): offscreen sphere raster on the CPU

```js
const drakonCanvas = document.createElement("canvas"); const drakonContext = drakonCanvas.getContext("2d"); let drakonPixels;
function drawDrakon(ctx,center,radius,camera,geometry,sun) {
  const size = Math.min(240,Math.max(12,Math.ceil(radius*2*devicePixelRatio)));
  if(drakonCanvas.width!==size || !drakonPixels) { drakonCanvas.width = drakonCanvas.height = size; drakonPixels = drakonContext.createImageData(size,size); }
  const paint=drakonSurface(geometry.drakonAxes,sun,.17);       // ambient .17 ("fill light"), surface view uses .065
  const {view,right,up}=camera; ...
  for row, col: v=1-2*(row+.5)/size; u=2*(col+.5)/size-1; r2=u*u+v*v; if(r2>=1){alpha 0; continue}
      z=sqrt(1-r2); paint(u*right+v*up+z*view (componentwise), 1-z /*limb*/, rgb);
      rim=.085*(1-z)**8;  R=(rgb0+rim)*255, G=(rgb1+rim*.6)*255, B=(rgb2+rim*1.5)*255, A=255*clamp((1-sqrt(r2))*size/2,0,1)
  drakonContext.putImageData(drakonPixels,0,0);
  ctx.drawImage(drakonCanvas,center[0]-radius,center[1]-radius,2*radius,2*radius); }
```

- **Inputs.**
  - `center` and `radius` are in CSS px.
  - `camera` = `{view,right,up}`.
  - `geometry.drakonAxes` gives `{prime,east,north}` in the diagram frame.
  - `sun` = the unit direction from Drakon toward the sun, in the diagram frame.
- **Globals read.**
  - `devicePixelRatio`, read raw and **not** capped at 2, unlike `canvasFrame`. Clamp it in the port.
  - The single shared `drakonCanvas` and `drakonPixels`. Both diagrams reuse them; it is resized when the size changes.
  - Through `drakonSurface`: `elapsed` (sim time, for cloud rotation), `cloudMap`, `flow`, `lightningSheet` and `lightningFork` (wall-clock weather state).
- **Sizes for the panel layout.**

  | Diagram | Radius formula | Radius | Raster at DPR 1 | Raster at DPR 2 |
  |---|---|---|---|---|
  | Solar | `min(17, height*.087)` | 11.6 px | 24² | 47² |
  | Moon orbit | `scale*giantRadius/distance` = `min(.39h,.32w)·0.55405` | 28.9 px | 58² | 116² |

- **Cost (probe, mock ctx).** About 0.65 µs per pixel inside the disc.

  | Diagram | DPR 1 | DPR 2 |
  |---|---|---|
  | Solar (r 11.6) | 0.46 ms | 1.26 ms |
  | Moon orbit (r 28.9) | 1.40 ms | **7.31 ms** |

  Totals per draw:
  - `drawSolarOrbit`: 2.6 ms at DPR 2, 1.2 ms at DPR 1.
  - `drawMoonOrbit`: 8.1 ms at DPR 2, 3.2 ms at DPR 1.
- **Port.** Parameterise as `drawDrakon(ctx, center, radius, camera, axes, sun, paintOpts, dpr)`, with `paintOpts = {rotation: cloudRotation(time), cloud, weather}`. Give each diagram its own offscreen canvas (`OffscreenCanvas` or `document.createElement`) so they do not thrash `drakonPixels` between sizes.

**Where Drakon's clouds and lightning appear in the diagrams.** They appear only in this raster. `drakonSurface` adds `.23/.29/.48·sheet + .50/.58/.75·fork` (790–792), so lightning flashes are visible in **both** diagrams: in the 12 px solar Drakon and the 29 px moon-orbit Drakon. There is no other cloud or lightning drawing.

### 1.3 Camera and canvas state (1404–1445)

```js
const orbitCanvases = [byId("systemOrbit"), byId("moonOrbit")]; const followMoonButton = byId("followMoon"); let followingMoon = false;
function setMoonTracking(active) { followingMoon = active; followMoonButton.setAttribute("aria-pressed",active); }
const viewDefaults = { systemOrbit:{yaw:-tau/4,pitch:tau/4}, moonOrbit:{yaw:epochLongitude+56*rad,pitch:32*rad}, moonGlobe:{yaw:0,pitch:14*rad} };
const views = Object.fromEntries(Object.entries(viewDefaults).map(([id,view])=>[id,{...view}]));
function cameraBasis(yaw,pitch) { const view=[cos(pitch)*cos(yaw),cos(pitch)*sin(yaw),sin(pitch)]; const right=[-sin(yaw),cos(yaw),0]; return {view,right,up:cross(view,right)}; }
function canvasFrame(element) { width=clientWidth; height=clientHeight; ratio=min(devicePixelRatio||1,2);
  resize backing store to round(width*ratio)×round(height*ratio) if different; ctx.setTransform(ratio,0,0,ratio,0,0); clearRect;
  ctx.font="11px system-ui, sans-serif"; lineJoin=lineCap="round"; return {ctx,width,height}; }
```

**Camera.**
- `view` is the unit vector from the origin to the camera. The camera sits on +`view` and looks at the origin.
- The diagrams use an **orthographic** projection: `[cx + s·(v·right), cy − s·(v·up)]`. Depth is `v·view`, and > 0 means toward the viewer.
- `right` is horizontal (z = 0), so pitch = ±90° remains well defined.

**Defaults.**

| View | Default | In degrees | Meaning |
|---|---|---|---|
| `systemOrbit` | yaw −90°, pitch 90° | | Top-down on the solar plane; x to the right, y up |
| `moonOrbit` | yaw `epochLongitude + 56°`, pitch 32° | yaw = 2.7724°, pitch = 32° | |
| `moonGlobe` | yaw 0, pitch 14° | | Centre of the disc at body lat 14°, lon 0. The globe camera is in the moon **body-fixed** frame, so the globe does not turn with time; only the lighting changes. |

**`canvasFrame`.**
- It reads `clientWidth` and `clientHeight` each call, sizes the backing store to DPR (capped at 2) and clears.
- With `display:none` it gets width 0 and the callers return early. The backing store is set to 0×0 as a side effect.
- No text is ever drawn: `ctx.font` is set but there is no `fillText` anywhere.

**Port.** Keep `views` as per-panel state in `diagrams.js` and `globe.js`, with `viewDefaults` exported for Reset. For the globe, keep the DPR resize but on a GL canvas (viewport = backing size).

### 1.4 `strokePath` / `disc` (1447–1462), `drawArrow` (1622–1632)

These are pure ctx helpers with no globals.
- `strokePath(ctx, points, color, dash=[], lineWidth=1)`: `setLineDash`, polyline, stroke, then reset the dash.
- `disc(ctx,[x,y],r,fill,outline)`: arc fill, optional 1 px outline.
- `drawArrow(ctx,start,end,color)`: a 1.6 px shaft plus a 7 × 4 px head. It is skipped if shorter than 1 px.

Copy all three verbatim.

### 1.5 `orbitGeometry(time, solar = solarOrbitAt(time))` (1464–1481)

```js
const nodes = nodeAngles(time, solar); const frame = moonFrame(time); const ct=cos(tilt), st=sin(tilt);
const rotatePlane = node => { const cn=cos(node), sn=sin(node);
  return ([x,y,z]) => { const inPlane = y*ct + z*st; return [x*cn - inPlane*sn, x*sn + inPlane*cn, -y*st + z*ct]; }; };
const toSolarPlane = rotatePlane(nodes.actual);
return { solar, nodes, toSolarPlane, drakonAxes:drakonAxes(frame,toSolarPlane),
  toSurfaceFrame: vector => toSolarPlane(frame.fromBody(vector)), moon: toSolarPlane(frame.moon) };
```

- **Pure.** It reads `tilt`, `nodeAngles`, `moonFrame` and `drakonAxes`. Cost 0.04 ms.
- **Frames.**
  - **Diagram world** is the *solar-plane frame*: z is the solar-orbit normal, and x/y lie in the solar plane (the giant's orbit around the sun).
  - `toSolarPlane` maps the **moon-orbit frame** (Drakon-centred, z = orbit normal) into it. It first tilts 45° about x, then rotates by the node longitude `nodes.actual` about z.
  - `toSurfaceFrame` maps the **moon body frame** into it: `toSolarPlane ∘ fromBody`.
- **Outputs.**
  - `moon` = the Drakon→moon vector in semimajor units (|moon| = 1 − e cos E ≈ 0.98–1.02). One unit is drawn as `distance` = 187 166 km, because `bodyRadius = scale·giantRadius/distance`.
  - `drakonAxes`: `north = toSolarPlane([0,0,1]) = [−st·sn, st·cn, ct]`. This is the orbit normal, which is Drakon's spin axis. `prime` = unit(moon), and `east = north × prime`.
- **Port.** Put it in `sim/` (Phase 2 deferred it here). Export it from `sim/index.js`.

### 1.6 `drawSolarOrbit(element, geometry)` (1483–1519)

Steps, in order:
1. `canvasFrame`, then return if the size is 0. `font = 12px`.
2. `center = [w/2, h/2]`; `basis = cameraBasis(views.systemOrbit)`; `drawSpace`.
3. Exaggerated ellipse:
   - `apsis = solar.longitude − solar.anomaly + π`.
   - `diagramEccentricity = .46` (the true value is .20).
   - `radius = min(h·.42/(1 + .46·|majorAxis·up|), w·.27)`. For 338 × 134 that is ≤ 56.3 px.
   - `atAngle(a)` gives the point at `r = (1 − .46²)/(1 + .46 cos a)` and angle `apsis + a`.
4. Draw:
   - The orbit as a 97-point polyline, `#806990`.
   - The motion arrow from `atAngle(.47)` to `atAngle(.65)`, `#e0b7ef`.
   - The sun→giant line, `#a07b63`, 1.2 px.
5. The **line of nodes** through the giant at angle `nodes.actual`:
   - half-length `min(radius·.63, w·.13)`;
   - `#d2a2f3`, 1.8 px.
6. `drawEschara(ctx, center, 9)`.
7. `drawDrakon(ctx, giant, min(17, h·.087), basis, geometry, toward)`, with `toward = [cos solar.longitude, sin solar.longitude, 0]` = the sun direction from the giant. The giant sits at angle `longitude + π` from the sun.

**Globals:** `views.systemOrbit`, and through `drawDrakon` everything in §1.2.
**Port:** `drawSolarOrbit(canvas, geometry, camera, drakonOpts, dpr)`.

### 1.7 `drawEschara(ctx, center, radius)` (1521–1530)

- A radial gradient from 0.4r to 4.2r: `#fff4d5` → `#ffd48cb8` (.22) → `#f6a35c4a` (.52) → `#e88a4100`.
- Then a disc of r `#ffdda4`, then a disc of 0.72r `#fffbed`.
- Pure. Copy verbatim.

### 1.8 `drawMoonOrbit(element, geometry, coverage)` (1532–1581)

Steps, in order:
1. `canvasFrame`. `toward` = sun direction (as in §1.6). `camera = views.moonOrbit`.
2. **Follow moon (writes state):**
   ```js
   if(followingMoon) { const [x,y,z] = geometry.moon; camera.yaw = Math.atan2(y,x); camera.pitch = Math.atan2(z,hypot(x,y)); }
   ```
   The camera is placed on the moon's side, so you see the near side of Drakon. Because it mutates `views.moonOrbit`, the camera stays at the last followed position when following stops.
3. `basis`, `drawSpace`.
4. Projection set-up:
   - `scale = min(h·.39, w·.32)`. For 338 × 134 this is 52.3 px.
   - `project(v) = [cx + scale·v·right, cy − scale·v·up]`; `depth(v) = v·view`.
5. Two reference curves:
   - `circle` = 81 points on the unit circle in the **solar plane** (z = 0).
   - `orbit` = 81 points `toSolarPlane(orbitPoint(τi/80))` (the eccentric moon orbit).
6. `bodyRadius = scale·giantRadius/distance` (0.55405 · scale).
7. **Sun marker:**
   - `sx = toward·right`, `sy = −toward·up`, `projection = hypot(sx, sy)`.
   - It is drawn only if `projection > .08`.
   - Placement: unit `(x, y)`; `inset = min(w,h)·.09`; `limit = min((w/2 − inset)/|x|, (h/2 − inset)/|y|)`; `offset = min(scale·1.9, limit)`.
   - `globalAlpha = smooth(.08, .28, projection)`; `drawEschara(ctx, c + (x,y)·offset, 6.5/solar.range)`.
8. Draw order, which acts as poor-man's occlusion:
   1. `circle` dashed `[3,4]` `#a490b495`.
   2. Full `orbit` solid `#9974b2`, 1.45 px.
   3. If `!followingMoon && depth(moon) < 0`: `drawOrbitMoon` (the moon behind Drakon).
   4. `drawDrakon(ctx, center, bodyRadius, basis, geometry, toward)`.
   5. The **front** orbit segments again: each segment `i−1 → i` with `depth(a) + depth(b) > 0`, in `#d2a2f3`, 2 px.
   6. If `!followingMoon && depth(moon) ≥ 0`: `drawOrbitMoon` (the moon in front).
9. The moon is **not drawn at all while following**.

- `moonRadiusOnScreen = max(5.5, scale·moonRadius/distance·1.2)`. For scale 52.3 this is max(5.5, 2.14), so 5.5 px.
- **Globals:** `views.moonOrbit` (read **and written**), `followingMoon`, and through `drawOrbitMoon`, `locationCache`.
- **Port:** `drawMoonOrbit(canvas, geometry, coverage, camera, following, zenith, drakonOpts, dpr)`. The follow write should return the new yaw and pitch, or mutate the panel's own camera object.

### 1.9 `drawOrbitMoon(ctx, project, depth, geometry, coverage, scale, r)` (1583–1607)

1. `moon = project(geometry.moon)`.
2. If `coverage > .001`: a halo `disc(moon, 12, "#e9bbfa30", "#ecbdf6")`.
3. Moon disc: r = `moonRadiusOnScreen`. The fill is `#a882c6` if eclipsed, else `#d6c8e6`; the outline is `#f6e7ff`.
4. **Spin axis:**
   - `axis = toSurfaceFrame([0,0,1])` (the body z axis); `axisLength = (r + 9)/scale`.
   - Poles at `moon ± axis·axisLength`.
   - If the projected pole separation is < 3 px, draw a 2 px ring in `#eee6f49e`.
   - Otherwise draw a 2.2 px `#30243e` dashed `[2,2]` underlay, then a 1 px `#eee6f49e` dashed line.
5. **Observer site needle:**
   - `normal = toSurfaceFrame(locationCache.zenith)`.
   - foot = `moon + normal·r/scale`; tip = `moon + normal·(r + 28)/scale`.
   - Stroke `#ffce86`, 2 px. It is dashed `[3,2]` when `depth(normal) < 0` (site on the far side), solid otherwise.
   - Tip: `disc(tip, 2.3, "#ffce86", "#3b2542")`.

**Globals:** `locationCache.zenith` (current site's zenith in the body frame). **Port:** pass `zenith`.

### 1.10 `drawOrbits(reading)` (1609–1620)

```js
const geometry = orbitGeometry(elapsed, reading.solar);
drawSolarOrbit(orbitCanvases[0], geometry); drawMoonOrbit(orbitCanvases[1], geometry, reading.coverage); drawMoonGlobe();
const sunAboveHorizon = alt(reading.sun) > -reading.solar.radius;
let shadow = sunAboveHorizon ? "Direct Sun" : "Sun below horizon";
if (reading.coverage >= .999) shadow = "Total eclipse"; else if (reading.coverage > .001) shadow = "Partial eclipse";
orbitCanvases[0].setAttribute("aria-label", "View centered on Eschara. … orbit Eschara.");   // constant
orbitCanvases[1].setAttribute("aria-label", "View centered on Drakon. … orbit Drakon. " + shadow + ".");
```

- `reading = skyAt(elapsed, locationCache)`, where `elapsed` is sim time.
- Callers:
  - `updateReadings` (483), on every `setTime` / `chooseSite`.
  - The `ResizeObserver` (2694–2698).
- **Port:** the shadow index is `sunAbove ? 0 : 1`, overridden by 3 when `coverage >= .999`, else by 2 when `coverage > .001`. See §4.

### 1.11 Wall clock vs simulation time in the panels

| Item | Clock |
|---|---|
| All geometry (`orbitGeometry(elapsed)`, sun direction, node line, moon position, spin axis, site needle, eclipse halo, shadow label) | sim time |
| Drakon cloud rotation (`drakonSurface` 749) | sim time |
| Drakon flow / advection and lightning (`flow`, `lightningSheet/Fork`, advanced by `updateWeather((now − weatherEpoch)/1000)`, 2710) | **wall clock** |
| Globe (everything: lighting, eclipse shadow, labels) | sim time only. No wall-clock term. |
| Diagram stars | static |

---

## 2. Globe (2445–2623)

### 2.1 Constants and state

```js
const globeTexture = document.createElement("canvas"); globeTexture.width=globeTexture.height=320;    // 1634–1637
const globeLight=[ [.62,.64,.78], [1.05,1.04,1.02], [.86,.72,.93], [.62,.44,.76] ];  // 1639–1641: night, day, partial, total
const globeStates = ["night","daylight","partial eclipse","total eclipse"];           // 2445
const globeHeightScale=.000030;                                                       // per metre
const globePeakMetres=terrainElevation.reduce((h,m)=>Math.max(h,m),0);               // = 8360 (probe)
const globeOuterRadius=1.005+globePeakMetres*globeHeightScale;                        // = 1.2558 (probe)
const globeSampleCount=320*320; let globeDragging=false;
const globeProjection={yaw:NaN,pitch:NaN,stride:0, depth:F32[N], latitude:F32[N], longitude:F32[N], mapIndex:I32[N]};
```

- Night is **not** black: about 0.62–0.78 of the day colour.
- The relief exaggeration is 3e-5 per metre, so the 8360 m summit gives +0.25 radius.

### 2.2 `surfaceLight(nx,ny,nz, sun, giant, radius, sineRadius)` (2447–2464)

Inputs: the body-frame unit normal `n`, plus:
- `sun` = `starAt(t)`, a body-frame unit vector;
- `giant` = `−distance · toBody(frame.moon)` (km, body frame, Drakon centre from the moon centre);
- `radius` = `solar.radius` (rad);
- `sineRadius` = `sin(radius)`.

```
if dot(n,sun) <= -sineRadius                          -> 0 night  (terminator includes the sun's limb)
g = giant - moonRadius*n           (km, from the sea-level surface point to Drakon's centre; no terrain height)
towardSun = dot(g,sun); if towardSun <= 0             -> 1 day    (Drakon behind the observer)
range = |g|; edge2 = |g|^2 - towardSun^2; margin = range*sineRadius
if edge2 < (giantRadius - margin)^2                   -> 3 total
if edge2 > (giantRadius + margin)^2                   -> 1 day
cover = covered(acos(clamp(towardSun/range)), asin(giantRadius/range), radius)
return cover >= .999 ? 3 : cover > .001 ? 2 : 1
```

It is pure and goes in `sim/`. In GLSL, port it exactly, including `covered` (253–259; two `acos` and one `sin`/`cos`). The penumbra branch is rare, so the cost is negligible.

### 2.3 `globeRadiusAt(lat, lon)` (2480–2494)

This is bilinear elevation sampling with the texel-centre convention:
- `x = wrap(lon/τ + .5, 1)·1440 − .5`, with the column wrapping mod 1440;
- `y = clamp((.5 − lat/π)·720 − .5, 0, 719)`, where row 0 is the north pole and rows clamp.

It returns `1 + max(0, metres)·3e-5`. The `max` is applied **after** interpolation, so the sea floor is clamped to radius 1 ("Sea stays level").

### 2.4 `projectGlobe(camera, basis)` (2496–2563): the ray-march, as pseudo-GLSL

The result is cached on `(yaw, pitch, stride)`, so it recomputes only when the camera or the stride changes. `stride = globeDragging ? 2 : 1`. Stride 2 marches one ray per 2 × 2 block and copies the result to all 4 pixels.

```glsl
// constants
const float Ro = 1.2558;            // globeOuterRadius = 1.005 + 8360*3e-5
const float HS = 3.0e-5;            // globeHeightScale
// per fragment; uv in [-1,1] over the drawn square, +v up
vec2 uv = vec2(2.*(col+.5)/320.-1., 1.-2.*(row+.5)/320.) * Ro;   // (col+stride/2) for stride 2
float s2 = dot(uv,uv);
if (s2 >= Ro*Ro) discard;                                         // transparent
vec3 p = uv.x*uRight + uv.y*uUp;                                  // ray origin in the image plane (⟂ view)
// a point at "depth" d along the view axis: P(d) = p + d*uView (d > 0 is toward the camera)
bool under(float d, out float lat, out float lon) {
  vec3 P = p + d*uView;
  float r = sqrt(s2 + d*d);                                       // |P|, since p ⟂ view
  lat = asin(clamp(P.z/r, -1., 1.));
  lon = atan(P.y, P.x);
  return r <= globeRadiusAt(lat, lon) + 1e-7;
}
float near = sqrt(Ro*Ro - s2);                                    // entry into the outer shell
float far  = s2 < 1. ? sqrt(1. - s2) : -near;                     // sea-level sphere front (always a hit) or shell exit
float stepSize = (s2 < .88 ? .036 : .018) * (stride==2 ? 1.5 : 1.);
int steps = max(4, int(ceil((near - far)/stepSize)));             // 8 at centre ... up to ~84 at the limb (stride 1)
float above = near, below = NaN;
for (int i = 1; i <= steps; i++) {
  float d = mix(near, far, float(i)/float(steps));
  if (under(d, lat, lon)) { below = d; break; }
  above = d;
}
if (isnan(below)) discard;                                        // limb ray passed through the relief shell
for (int k = 0; k < 5; k++) { float m = .5*(above+below); if (under(m,lat,lon)) below = m; else above = m; }
under(below, lat, lon);                                           // final lat/lon taken at "below" (inside the terrain)
// colour lookup = NEAREST cell
int mapCol = int(floor(fract(lon/TAU + .5) * 1440.));
int mapRow = clamp(int(floor((.5 - lat/PI) * 720.)), 0, 719);
depthOut = below;                                                 // kept for spot occlusion
```

- **Probe:** 51 720 of the 102 400 texels hit (default camera). The CPU cost is **464 ms** at stride 1 and **82 ms** at stride 2.
- **GPU loop.** WebGL2 GLSL ES 3.00 accepts a dynamic loop bound. To be safe, use `for (int i=1; i<=96; i++) { if (i>steps) break; … }`. The step bound varies across the disc:

  | Region | `far` | Step | Steps |
  |---|---|---|---|
  | Centre (s2 = 0) | | .036 | 8 |
  | Just below s2 = .88 | positive | .036 | ≈ 14 |
  | From s2 = .88 to 1 | positive | .018 | 28 → 42 |
  | Just above s2 = 1 (the limb) | `−near` | .018 | **≈ 85** (maximum) |

  For s2 ≥ 1 the ray crosses the whole shell, so the span is 2·sqrt(1.577 − s2) ≤ 1.52. At stride 2 the counts are divided by 1.5.
- **`isnan`:** use a sentinel (`below = 1e9`) instead.

### 2.5 `drawMoonGlobe()` (2565–2623)

```js
const {ctx,width,height}=canvasFrame(globeCanvas); if(!width||!height) return;
const camera=views.moonGlobe; const basis=cameraBasis(camera.yaw,camera.pitch); const projection=projectGlobe(camera,basis);
const frame=moonFrame(elapsed); const solar=solarOrbitAt(elapsed); const sun=starAt(elapsed,frame,solar);
const sineRadius=Math.sin(solar.radius); const giant=frame.toBody(frame.moon).map(v=>-distance*v);
const radius=Math.min(width*.43,height*.44,.49*Math.min(width,height)/globeOuterRadius);  // CSS px for the radius-1 sphere
per texel i with cell>=0:
   n = (cos lat cos lon, cos lat sin lon, sin lat)          // SPHERE normal from the hit lat/lon (not a terrain normal)
   light = surfaceLight(n, sun, giant, solar.radius, sineRadius)
   shading = (.82 + .18*max(0, dot(n,view))) * terrain.shade[cell]
   rgb = terrain.colors[4*cell + c] * globeLight[light][c] * shading   (Uint8Clamped: clamps to 255, rounds)
   alpha = 255 (hit) / 0 (miss)
putImageData; extent = radius*globeOuterRadius;
ctx.drawImage(globeTexture, cx-extent, cy-extent, 2*extent, 2*extent);
```

- **Resolution.** It renders at a fixed **320 × 320** and is upscaled with `drawImage`, using default bilinear smoothing.
  - For 300 × 300 CSS: `radius = min(129, 132, 117.06) = 117.06 px`, and `extent = 147.0`. The texture is drawn into a 294 × 294 CSS px square: about 1.09 texels per CSS px, so ×1.84 upscaling at DPR 2.
  - The limb is a hard binary alpha, softened only by the upscale filter.
- **Shading cost** with a cached projection: **7.3 ms** per call.
- **Port:** render per fragment at native DPR. The shader computes uv from `gl_FragCoord`:
  `uv = ((frag − centre_px)/ (radius_px·Ro))`, with y flipped, then multiplied by Ro as above. That is, `uv_world = (frag − centre)/radius_px`, discarding when `|uv_world| ≥ Ro`.
- **Limb antialiasing (decision).** The relief silhouette will alias. Options:
  - accept it;
  - 2× SSAA (render at 2× and downsample);
  - multisampled renderbuffer (no help for discard);
  - an analytic soft edge on the outer shell only (does not help relief).

  Recommend accepting it for Phase 7, or doing a 4-tap supersample only where `s2 > .9`.

**Lighting states and multipliers.**

| Index | State | Multiplier (RGB) |
|---|---|---|
| 0 | night | .62 .64 .78 |
| 1 | day | 1.05 1.04 1.02 |
| 2 | partial | .86 .72 .93 |
| 3 | total | .62 .44 .76 |

- `terrain.colors` is the baked surface-colours PNG (`maps.colors`, RGBA; alpha is unused).
- `terrain.shade` is the recomputed hillshade (blocker 5).
- **The eclipse shadow** is the per-fragment `surfaceLight` result: states 2 and 3 tint the umbra and penumbra spots where Drakon covers the sun. There is no separate shadow drawing.

**Site spots** (2602–2615) are positioned and hidden by JS every draw:

```js
for(const {button,direction} of globeSpots){                    // direction = locationFor(site.lat,site.lon).zenith (height 0), built once (1413–1416)
  const height=globeRadiusAt(alt(direction),Math.atan2(direction[1],direction[0]));   // relief radius at the site
  const horizontal=height*dot(direction,right), vertical=height*dot(direction,up), depth=height*dot(direction,view);
  const col=clamp(floor((horizontal/globeOuterRadius+1)*size/2),0,size-1); const row=clamp(floor((1-vertical/globeOuterRadius)*size/2),0,size-1);
  const pixel=row*size+col;
  const visible=depth>=0 && (projection.mapIndex[pixel]<0 || projection.depth[pixel]<=depth+.035);
  if(!visible && document.activeElement===button) globeCanvas.focus();     // focus rescue
  button.hidden=!visible;
  if(visible){ button.style.left=center[0]+radius*horizontal+"px"; button.style.top=center[1]-radius*vertical+"px"; } }
```

- Hidden by the globe means either:
  - the site is on the back hemisphere (`depth < 0`); or
  - the frontmost relief hit at its pixel is more than 0.035 (radius units) nearer the camera than the site, i.e. occluded by a mountain at the limb.
- The `left`/`top` values are CSS px relative to the canvas. `.globe-sites` is `inset: 0` over the stage, and the canvas fills the stage.
- **Probe check.** The default view shows near and pole; rim, far and alsos are hidden. Yaw 2.9 / pitch −0.3 shows rim, far and alsos.

**Aria label** (2616–2622):
- `centerState = globeStates[surfaceLight(...view, …)]`. The view vector is used as the normal, giving the sub-camera point.
- `sitePosition` = whether the *selected* site's button is `hidden`.
- It reads `site.name` and `selectedSite`.

**Reads of UI state:** `views.moonGlobe`, `elapsed`, `selectedSite`, `site.name`, `globeDragging` (via `projectGlobe`) and `document.activeElement`. The **only** quality switch is `globeDragging` → stride 2. It is set on `pointerdown` on the globe, cleared on `lostpointercapture`, which also triggers a full-quality redraw. On the GPU, drop it.

### 2.6 GPU port: textures, uniforms, and the CPU-side helper

**Textures** (WebGL2; the globe canvas has its own context).

| Texture | Format | Filter | Wrap S / T | Size | Notes |
|---|---|---|---|---|---|
| `uRelief` | `R32F` | NEAREST | — | 4.1 MB | Holds `max(0,m)·3e-5`, or raw metres. Manual 4-tap bilinear reproduces 2480–2494 exactly. `R16F` LINEAR (REPEAT S, CLAMP T) is a cheaper alternative: 2 MB, hardware bilinear, about 1e-4 radius error. Use `texelFetch` with integer wrap, which avoids NPOT/REPEAT issues completely. |
| `uColors` | `RGBA8` from `maps.colors` | NEAREST | REPEAT / CLAMP | | Sample with `texelFetch(ivec2(mapCol, mapRow))`, which matches `mapIndex` exactly. |
| `uShade` | `R16F` or `R32F` | NEAREST (`texelFetch`) | | 1440 × 720 | Values 0.42–1.52. |

- No `flipY`: row 0 is north, so `mapRow = floor((.5 − lat/π)·720)`.

**Uniforms.**
- `uView`, `uRight`, `uUp` (body frame, from `cameraBasis(yaw, pitch)`).
- `uCentrePx`, `uRadiusPx` (device px: `radius·dpr` from the formula above).
- `uSun` (body unit vector).
- `uGiant` (km, body frame; the magnitude is about 1.9e5, fine in highp).
- `uSolarRadius`, `uSineRadius`.
- Constants: `uGiantRadius` (103700), `uMoonRadius` (6371).
- `uGlobeLight[4]` (vec3).
- Phase 8: `uAurora*` (§6).

**Redraw only when dirty:** time changed, camera changed, site changed (no visual change except spots), size or DPR changed, or the panel was shown.

**CPU helper for spots:**
- Export `globeRay(u, v, basis, relief)` from `gl/globe.js` or `sim/`. It runs the §2.4 march in JS for one sample and returns `{depth}` or `null`.
- Call it at the spot's own pixel `(horizontal, vertical)` instead of reading a GPU buffer.
- Note: the handoff samples the *texel* containing the spot at 320² resolution. Using the exact `(horizontal, vertical)` is equivalent within one texel.
- Keep the `.035` tolerance and the `document.activeElement` focus rescue.
- `globeRadiusAt` itself is needed on the CPU too, for the spot height.

---

## 3. Input (2625–2700)

```js
function turnView(element,yaw,pitch) {
  if(element===canvas) { bearing=wrap(bearing+yaw,tau); altitude=clamp(altitude+pitch,-89.9*rad,89.9*rad); drawSurfaceSky(); return; }
  if(element.id==="moonOrbit" && followingMoon) setMoonTracking(false);
  const camera=views[element.id]; camera.yaw=wrap(camera.yaw+yaw,tau); camera.pitch=clamp(camera.pitch+pitch,-tau/4,tau/4);
  updateDiagram(element.id); }
function updateDiagram(id) {
  if(id==="moonGlobe") { drawMoonGlobe(); return; }
  const reading=skyAt(elapsed,locationCache); const geometry=orbitGeometry(elapsed,reading.solar);
  if(id==="systemOrbit") drawSolarOrbit(orbitCanvases[0],geometry); else drawMoonOrbit(orbitCanvases[1],geometry,reading.coverage); }
```

**Shared rules for the panels** (the same loop as the surface, 2650–2679):
- **Pointer:**
  - Primary button only. One pointer at a time, using `setPointerCapture`.
  - `sensitivity = fieldOfView/clientHeight`, where `fieldOfView` is the surface's fixed 90° (π/2). That gives 90° per full canvas height: about **0.67°/px** on a 134 px diagram and **0.30°/px** on the 300 px globe.
  - `yaw += (prevX − clientX)·sens`: dragging right **decreases** yaw.
  - `pitch += (clientY − prevY)·sens`: dragging down **increases** pitch (the camera rises, so you look more from above).
  - The drag ends on `lostpointercapture`.
  - On the globe, `pointerdown` sets `globeDragging = true`; `lostpointercapture` clears it and calls `drawMoonGlobe()`.
- **Keys** (canvas must be focused; `tabindex=0`):
  - ArrowLeft: yaw −8°. ArrowRight: yaw +8°. ArrowUp: pitch +8°. ArrowDown: pitch −8°.
  - `preventDefault()`. Other keys pass through.
- **Clamps:** yaw wraps to [0, τ). Pitch is clamped to **[−90°, +90°] inclusive**; the surface uses ±89.9°. At ±90° the basis is still valid because `right` depends only on yaw.
- **Redraws:** each pointermove or keydown synchronously redraws **only that panel** (`updateDiagram`). Diagrams recompute `skyAt` and `orbitGeometry`.

**Moon-orbit specifics:**
- Any drag or arrow key on `moonOrbit` while following turns following off (`setMoonTracking(false)`). The rotation then applies *from the followed camera*, which `drawMoonOrbit` had written into `views.moonOrbit`.

**Near-side toggle** (`#followMoon`, 2681–2684; `setMoonTracking` 1408–1411):
```js
followMoonButton.addEventListener("click",()=>{ setMoonTracking(!followingMoon); updateDiagram("moonOrbit"); });
function setMoonTracking(active) { followingMoon = active; followMoonButton.setAttribute("aria-pressed",active); }
```
- **On:** every moon-orbit draw sets the camera to the moon's direction: `yaw = atan2(y, x)`, `pitch = atan2(z, hypot(x, y))` of `geometry.moon` in the solar-plane frame. The camera follows as time advances, and the moon marker is not drawn.
- **Off** (by click, drag, key or Reset): the camera keeps its last value.
- `aria-pressed` reflects the state (written as the string `"true"`/`"false"`). Initially false.
- **Persistence:** `followingMoon` is not persisted in the handoff. The design's persistence schema has no field for panel cameras or follow state, so they reset on reload. Flag this if AC5.1 "view" is meant to include them; it currently means the surface view only.

**Reset buttons** (`[data-reset]`, 2686–2691):
```js
const id=button.dataset.reset; if(id==="moonOrbit") setMoonTracking(false); views[id]={...viewDefaults[id]}; updateDiagram(id);
```
- `systemOrbit` → yaw −90°, pitch 90° (top-down).
- `moonOrbit` → following off; yaw = epochLongitude + 56°, pitch 32°.
- `moonGlobe` → yaw 0, pitch 14°.
- Each Reset redraws only its own panel.
- Note: `views[id]` is *replaced* by a new object, so do not hold references to the old one.

**Site buttons** (1323): `[data-site]` click → `chooseSite`. This covers both the globe spots and, in the port, the time-bar selector. `chooseSite` → `updateReadings` → `drawOrbits`, which redraws all three panels.

**ResizeObservers** (2694–2700):
- One observer watches all three panel canvases. On any resize it calls `drawOrbits(skyAt(elapsed, locationCache))`, redrawing **all** panels and labels.
- A separate observer watches the timeline track.
- In the port, showing a hidden panel changes its size from 0 to its full size, so this observer will naturally trigger its first draw. Still, mark the panel dirty explicitly when it is toggled on.

**When the handoff redraws each panel** (`animate`, 2706–2726, throttled to ≥ 65 ms ≈ 15 fps):

| Condition | What redraws |
|---|---|
| Playing (`playbackRate > 0`) | `setTime` → `updateReadings` → `drawOrbits`: **both diagrams and the globe, every tick**. The globe's projection is cached, so it costs only the 7 ms shading. |
| Paused | **Both diagrams every tick** (2715–2718), because Drakon's weather is wall-clock. The **globe does not redraw** when paused. |
| Any input | Synchronous redraw of that panel only, outside the throttle. |
| `chooseSite`, `setTime`, seek or scrub | Everything. |

---

## 4. Label text the panels write (exact) and template mapping

**Handoff strings** (each named body is rewritten in the template, as required by AC1.6):

| Element | Handoff text (line) | Template (phase_01) |
|---|---|---|
| `#systemOrbit` (after the first draw, constant, 1617) | "View centered on Eschara. Drakon’s elliptical path is exaggerated for readability. The purple line shows where the orbital planes meet. Drag or use arrow keys to orbit Eschara." | Static `aria-label` "View centred on the sun. The giant’s elliptical path … orbit the sun." No JS write is needed. |
| `#moonOrbit` (1618) | "View centered on Drakon. The moon follows the solid violet orbit. A pale dashed line marks its spin axis and a gold line marks the observer’s site. Drag or use arrow keys to orbit Drakon. " + shadow + "." | `data-label-template` "View centred on the giant. … orbit the giant. {shadow}." |
| shadow (1614–1616) | "Direct Sun" / "Sun below horizon" / "Partial eclipse" / "Total eclipse" | `data-label-shadows` "Direct Sun\|Sun below horizon\|Partial eclipse\|Total eclipse" |
| `#moonGlobe` (2620–2621) | "Moon globe. Use arrow keys to rotate and reveal observation sites. The centre is in " + state + ". The selected site, " + site.name + ", is " + position + "." | `data-label-template` with `{state}`, `{site}`, `{visibility}`: **matches exactly** |
| state (2445) | "night", "daylight", "partial eclipse", "total eclipse" | `data-label-states`: the same order |
| visibility (2618–2619) | "hidden by the globe" when the selected spot is hidden, else "visible on the globe" | `data-label-visibility` "visible on the globe\|hidden by the globe" |
| `#followMoon` aria-pressed (1410) | "true" / "false" | static label "Near side of the giant, follow the moon" |

- Initial static labels before the first draw (handoff 75/82/108) are replaced by the first draw. The template's static `aria-label`s on `moonOrbit` and the globe act the same way.
- "centered" became "centred": a deliberate template choice and harmless.
- Site names come from the template (the spot `aria-label`s); `sites[k].name` is identical.

**Index mapping** (confirmed against the logic):
- **shadow index** = `coverage >= .999 ? 3 : coverage > .001 ? 2 : (alt(reading.sun) > −solar.radius ? 0 : 1)`.
  - 0 = Direct Sun, 1 = Sun below horizon, 2 = Partial eclipse, 3 = Total eclipse. This matches the template order.
  - An eclipse overrides the horizon test even when the sun is below the horizon, because `coverage` from `skyAt` ignores the horizon.
- **state index** = the `surfaceLight` return value (0 night, 1 day, 2 partial, 3 total). It is evaluated with `n = view` (the globe camera's sub-point) at sim time. This matches.
- **visibility index** = `selectedSpot.hidden ? 1 : 0`. This matches ("visible…" first). The probe reproduced both: "…total eclipse… Synydron, is visible on the globe." and "…night… is hidden by the globe."
- **{site}** = the selected site's name. Use the selected spot button's `aria-label` (template-sourced) to keep JS free of strings, or `sites[key].name`.

---

## 5. Performance recommendations

**Per-frame CPU cost in the handoff panels:**

| Draw | DPR 2 | DPR 1 | Notes |
|---|---|---|---|
| `drawMoonOrbit` | 8.1 ms | 3.2 ms | Drakon raster 116² = 7.3 ms of it |
| `drawSolarOrbit` | 2.6 ms | 1.2 ms | |
| Globe (cached projection) | 7.3 ms | | Only when time changes |
| Globe (re-projection) | 420–464 ms | | Per rotate/resize |
| Stars (both diagrams) | < 1 ms | | |

**Recommendations.**

1. **Globe → WebGL2 fragment shader** (as designed). This is mandatory: the CPU projection is unusable at 60 fps, and even the handoff stalls for half a second per key.
   - On the GPU the full ray-march per frame is about 180 k fragments (600² × ≈ 0.5 coverage at DPR 2) × ≤ 85 steps. That is fine on desktop, but it is better to render **only when dirty**.
   - Phase 8's pulsing aurora makes the globe animate, so throttle its continuous redraws to about 30 fps while the aurora is visible, or split the work:
     - pass 1 writes lat/lon/depth to an `RGBA32F` FBO on camera change only (needs `EXT_color_buffer_float`);
     - pass 2 shades per frame.

     The simple single pass is probably enough.
2. **Diagrams stay Canvas 2D** (as designed), but do not redraw them at 60 fps.
   - Their only wall-clock content is Drakon's flow and lightning. The handoff refreshes them at about 15 fps (65 ms).
   - Recommended policy:
     - redraw immediately on time, camera, site or size change;
     - otherwise redraw at most every 65 ms while visible (Drakon weather).

     That costs about 10.7 ms per 65 ms at DPR 2 (about 16% of one core), the same as the handoff.
   - Cheaper variant: cache the Drakon raster per diagram and refresh only it at 15 fps. The lines and stars are cheap.
   - If budget is tight, cap the Drakon raster at DPR 1.5, or reuse it across the two diagrams: no, the cameras differ.
   - Moving Drakon to GL (a third and fourth context, or a shared offscreen GL canvas drawing both small spheres with the Phase 4 GLSL `drakonSurface` and then `drawImage` into the 2D canvases) removes about 8.5 ms. It adds complexity and `readPixels`/`drawImage` stalls. **Not recommended for Phase 7.** Revisit only if profiling on target hardware shows jank.
3. **Hidden panels must not render.** The handoff never hides panels; it only skips when `clientWidth == 0`, after `canvasFrame` has already zeroed the canvas. In the port:
   - check the panel's visible flag first in every draw path (the throttled tick, input handlers, ResizeObserver, `chooseSite`/`setTime`);
   - skip `orbitGeometry` and `skyAt` when both diagrams are hidden;
   - skip the GL draw and spot positioning when the globe is hidden;
   - mark the panel dirty on show.
   - Input listeners can stay attached; a hidden canvas cannot receive events.
   - If a focused spot or canvas is hidden by the toggle, move focus to the toggle button.
4. **DPR:** use `min(devicePixelRatio || 1, 2)` everywhere, including the Drakon raster, which reads the raw `devicePixelRatio` in the handoff.
5. **Reuse:** compute `skyAt`/`reading` once per frame in the hook and pass it to the diagrams. The handoff recomputes it in `updateDiagram`, which is cheap anyway.

---

## 6. Aurora hooks (Phase 8)

**Frames and the dipole.**
- `drakonAxes(frame, transform)` (738–745): `north = transform([0,0,1])`, which is the **moon-orbit normal** = Drakon's spin axis. The design aligns the dipole with it.
- `prime = transform(unit(frame.moon))` = Drakon → moon. `east = north × prime`.
- Because `frame.moon` has z = 0, the moon is **always on Drakon's magnetic equator**.
- Field line through the moon:
  - `L = distance·|moon| / giantRadius` = 1.805·(1 ± .02) Drakon radii (with r = |moon| in Drakon radii).
  - Points: `r(λ) = L·cos²λ` along `cosλ·prime + sinλ·north`, for λ ∈ [−λf, λf].
  - Footpoint latitude `λf = acos(sqrt(1/L))` ≈ **41.9°** (41.2°–42.5° over the orbit), north and south.
- At the moon (λ = 0), the field is parallel to `north`, so the tube passes through the moon along the orbit normal. In the moon body frame that is `toBody([0,0,1]) = [−sin2°·c, sin2°·s, cos2°]` (with c, s from `moonFrame` spin). It is within 2° of the moon's spin axis and circles the pole once per day.
- So the tube "enters the moon" near the **north and south poles**: Telesterion at lat 90 sits in the root, consistent with "Oikoumene sits inside the tube's root".
- A finite ribbon width (the design's named constant) makes the entry spots small caps around ±`toBody([0,0,1])`.
- If an off-pole aurora is wanted, the dipole must be tilted or offset. That is a design decision; the handoff gives no tilt.

**Moon-orbit diagram (`drawMoonOrbit` 1532–1581).**
- The diagram origin is Drakon's centre, and the world is the solar-plane frame in units of `distance` km.
- Transform tube points (orbit frame, Drakon-centred) with `geometry.toSolarPlane(p_km / distance)`. If points are in Drakon radii, multiply by `giantRadius/distance` first. Then `project(...)` and `depth(...)`.
- No translation is needed: both frames are Drakon-centred, and the moon is at `geometry.moon`.
- **Draw order (occlusion),** mirroring the orbit split:
  1. Back segments (`depth(a) + depth(b) ≤ 0`) after the full orbit stroke and before `drawDrakon`. Insert at line 1575, before `drawDrakon`, after the back moon.
  2. Front segments after `drawDrakon`, together with the front-orbit loop (1576–1580) and before the front moon (1580).
- **Footpoint glow spots on Drakon's disc:** `project(toSolarPlane(footpoint)/distance·…)`. Draw them after `drawDrakon` when `depth(footpoint) ≥ 0`; back footpoints are hidden.
- **Scale check.** With bodyRadius ≈ 29 px, the arcs reach `L·scale` ≈ 1.8 × 29 ≈ 52 px from the centre, at the moon. The moon disc is exaggerated to ≥ 5.5 px, so the last few px of each arc fall inside the moon disc, which hides them when the moon is drawn in front.
- **Follow mode:** the camera looks along the moon direction, so the tube is seen end-on, converging on Drakon's poles. That is fine.
- The aurora intensity uses wall-clock shimmer (`auroraIntensity(simDay, wallSeconds)`), so it fits the diagram's existing ~15 fps weather refresh. No new cadence is needed.
- **Solar diagram:** Drakon is ≤ 17 px and the moon orbit is not drawn, so no aurora is needed there. The design names only the giant/moon diagram.

**`drawOrbitMoon` (1583–1607).** Optional entry glows on the drawn moon:
- `toSurfaceFrame(bodyDir)` maps body-frame directions into the diagram, as already done for the spin axis (`toSurfaceFrame([0,0,1])`, 1588) and the site needle (`toSurfaceFrame(locationCache.zenith)`, 1600).
- An entry spot is at `moon + toSurfaceFrame(e)·r/scale`, where `e` = the body-frame entry direction. It is on the near side if `depth(toSurfaceFrame(e)) ≥ 0`. The needle's dashed/solid rule (1603) is the same test.
- Note: `toSurfaceFrame(toBody(v)) = toSolarPlane(v)`, so for the tube the entry directions are simply `±north` from `geometry.drakonAxes`.

**Globe (`drawMoonGlobe` 2565–2623 → `gl/globe.js`).**
- **Shader-side glow:** after computing the sphere normal `n` from the hit lat/lon, add
  `glow = I·exp(−(acos(dot(n, uAuroraEntry))/w)²)` for `uAuroraEntry = ±toBody([0,0,1])` (body frame, uniforms, normalised).
  Add it **after** the `globeLight` multiply, so it survives daylight (AC3.6). It is occluded correctly by the relief ray-march, since it is only drawn where the ray hits.
- **Alternative: a CSS/DOM glow.** Position the glow like the site spots (§2.5): horizontal/vertical/depth = `globeRadiusAt(alt(e), atan2(e1, e0))·dot(e, right/up/view)`, and the same visibility test. This is not recommended, because a glow should blend with the terrain.
- Because the aurora pulses on the wall clock, the globe becomes "dirty every frame" while the aurora is visible. See §5.1 for throttling.
- **Projection helpers to reuse:**
  - `cameraBasis(yaw, pitch)` (body frame);
  - `globeRadiusAt(lat, lon)`;
  - the spot projection formula (2603–2605);
  - `moonFrame(time).toBody` for orbit-frame → body-frame.
- The surface view already has the body → local mapping, `location.local(frame.toBody(v))` (render-map §3.2).
