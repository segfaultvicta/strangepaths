# Oikoumene surface view: render map (spec for the WebGL port)

Source: `docs/reference/oikoumene/world-that-was.html`. All line numbers refer to that file (identical to the scratchpad handoff copy). Companion to `handoff-map.md` (inventory §1, flags §2). Produced 2026-11-28 by read-only investigation. Numbers marked *probe* come from Node probes that slice the handoff source and run it on the shipped PNGs (`scratchpad/renderprobe/`, not kept in the repo).

Headline findings
- **Only two places blend layers** in the handoff: (a) Drakon's limb antialias and (b) the Drakon halo, which is *added on top of* the disc and the sky. Terrain haze, water reflection and the distant-sea colour all mix toward **per-frame constants**, not the per-pixel sky colour. So the foreground pass never needs to read the sky. A premultiplied foreground output (`blendFunc(ONE, ONE_MINUS_SRC_ALPHA)`) with `src = (D + halo)·α, α` reproduces the handoff exactly (§2.3).
- **Stars need an explicit horizon cut.** The vista does not fill every direction below z = 0. At `near` (776 of 1536 columns) and `far` (135 columns), the curvature drop leaves sky-coloured pixels between the vista top (z ≈ −0.042) and z = 0. The handoff hides stars there with `ray[2] <= seaHorizon` (1253), where `seaHorizon = 0` off the rim. The port's star pass must do the same per star (or per fragment): the foreground will not cover those pixels.
- **WebGL2 is the simpler, more robust choice** (§11). Three things need workarounds in WebGL1: NPOT textures with REPEAT (cloud map 1440 wide, flow 144 wide, vista 1536 wide), float textures (vista depth, flow), and the integer `hash` behind `noise()` (Telesterion canopy glow).
- **Design discrepancy: surface zoom.** The handoff's surface camera has a **fixed 90° vertical FOV**: no wheel, no pinch, no FOV range (172, 2650–2679). The handoff's "Zoom" slider is the *timeline* zoom (1362–1369). The design asks for "the handoff's pinhole camera and field-of-view range" (§Surface view rendering) and "eased zoom" on the surface camera (Phase 4, line 226). That range does not exist in the handoff, so its limits must be decided.
- **CPU cost of the handoff frame:** 75–155 ms for 900×600 (*probe*). That is already over the 65 ms throttle. Nearly all of it is the per-pixel loop, which moves to the GPU. What stays on the CPU per frame: `skyAt`, `updateWeather` (0.13 ms), and uniform packing.

---

## 1. `drawSurfaceSky` (1131–1261)

### 1.1 Render resolution and upscaling (1133–1139)

```js
1133  const width = Math.min(900,Math.max(1,canvas.clientWidth));
1134  const height = Math.max(1,Math.round(width*canvas.clientHeight/Math.max(1,canvas.clientWidth)));
1135  if (!imageData || canvas.width!==width || canvas.height!==height) { canvas.width=width; canvas.height=height;
1138    imageData=context.createImageData(width,height); }
```
- The backing store is `min(900, clientWidth)` **CSS** pixels wide. It ignores `devicePixelRatio`. Height keeps the client aspect ratio.
- The canvas is CSS-sized (`canvas{width:100%; height:clamp(330px,54vw,600px)}`, line 8; `#sky{height:100%;min-height:465px}`, line 27). The browser upscales the bitmap with its default smoothing.
- The context is `getContext("2d",{alpha:false})` (503).
- Every pixel is written with alpha 255 (1239). Stars, trees and flowers are then drawn on top with Canvas 2D calls.
- **Port:** render at `clientSize × min(dpr,2)` and keep the same maths. Every per-pixel quantity derives from `pixel = 2·tan(fov/2)/heightPx`, so the angular maths does not depend on resolution. The Drakon AA width (`pixel·size·.52`) narrows automatically at native resolution.

### 1.2 Camera / pinhole model

- Local frame is ENU: x = east, y = north, z = up (`locationFor`, 181–191).
- `point(b, a) = [sin b·cos a, cos b·cos a, sin a]` (155). Bearing is clockwise from north. Altitude is elevation.

```js
1140  const forward=point(bearing,altitude), right=point(bearing+tau/4,0), up=cross(right,forward);
1147  const plane=Math.tan(fieldOfView/2);          // fieldOfView = 90°·rad (172) -> plane = 1
1148  const pixel=2*plane/height;                    // tangent-plane units per pixel (vertical FOV)
1171    const v=(height/2-y-.5)*pixel;               // y = row from top
1172    const rowX=forward[0]+v*up[0], rowY=forward[1]+v*up[1], rowZ=forward[2]+v*up[2];
1174      const u=(x+.5-width/2)*pixel;
1175      const norm=1/Math.sqrt(1+u*u+v*v);
1176      const rx=(rowX+u*right[0])*norm, ry=(rowY+u*right[1])*norm, rz=rowZ*norm;   // right[2]==0
```
- `right = [cos b, −sin b, 0]` is always horizontal (no roll). `up = right × forward`.
- The ray is `normalize(forward + u·right + v·up)`. This is a rectilinear pinhole projection with a **vertical** FOV. Horizontal FOV = `2·atan(aspect·tan 45°)`.
- GLSL (`gl_FragCoord` is already at pixel centres with a bottom-left origin, so the handoff's `height/2 − y − .5` becomes `fragY − H/2`):

```glsl
vec2 uv = (gl_FragCoord.xy - 0.5*uResolution) * uPixel;   // uPixel = 2*tan(fov/2)/H
vec3 ray = normalize(uForward + uv.x*uRight + uv.y*uUp);
```
- The projection of a direction `d` (`drawStars`, 1267–1270) is the same model inverted: `x = W/2 + f·(d·right)/(d·forward)` and `y = H/2 − f·(d·up)/(d·forward)`, with `f = 1/pixel`, and `d·forward ≤ 0` culled. **The star shader copied from `observatory.js` uses an azimuthal-equidistant (fisheye) projection** (`theta/halfangle`, observatory.js line 89). It must be changed to this pinhole projection: `clip.xy = (dot(d,right), dot(d,up)) / dot(d,forward) / (plane·(aspect, 1))`.
- `altitude` is clamped to ±89.9° (2628). `bearing` is wrapped to [0, τ) (2627).

### 1.3 Per-frame setup (computed once; these become uniforms)

| Line | Quantity | Formula / source | Uniform |
|---|---|---|---|
| 1140 | camera basis | above | `uForward, uRight, uUp` (vec3) |
| 1141 | `frame` | `moonFrame(elapsed)` | (CPU only) |
| 1142 | `reading` | `skyAt(elapsed, locationCache, frame)`: `{sun, giant, size, radius, separation, solar{flux,range,radius,…}, phase, coverage}` | |
| 1143 | sun dir (local) | `reading.sun` = `[sx,sy,sz]` | `uSun` |
| 1144 | Drakon centre dir (local) | `reading.giant` = `[gx,gy,gz]` | `uGiant` |
| 1145 | Drakon shader closure | `drakonSurface(drakonAxes(frame, v=>local(frame.toBody(v))), reading.sun, .065)` | `uPrime, uEast, uNorth`, `uCloudRotation`, ambient const .065 |
| 1147–8 | `plane`, `pixel` | tan(45°)=1, 2/H | `uPixel`, `uPlane` |
| 1149 | `size`, `size2` | `giantRadius/range` (sine of the angular radius). *Probe:* 0.5617–0.5855, i.e. **34.2°–35.8° angular radius**. The disc spans ~70° of the 90° FOV. | `uSize` |
| 1150 | `giantLimit` | `sqrt(1−(1.035·size)²)`: cosine of the halo outer edge | `uGiantLimit` |
| 1151 | `exactLimb` | `sqrt(1−size²)`: cosine of the true limb | `uExactLimb` |
| 1152 | `discRadius, glareFalloff, glareBrightness` | `surfaceSunAppearance(reading)` (§5) | `uSunLimit = cos(discRadius)`, `uGlareFalloff`, `uGlareBrightness` |
| 1154 | `solarBrightness` | `solar.flux ** .6` | (folded into `day`) |
| 1155 | `day` | `clamp(smooth(−.19,.12,sz)·(1−.93·coverage)·solarBrightness, 0, 1)` | `uDay` |
| 1156 | `blush` | `exp(−|sz|·10)·(1−.68·coverage)` | `uBlush` |
| 1157 | `planetGlow` ("Drakon glow") | `phase·max(0, gz+.16)` | (folded into `uLow`) |
| 1158 | sky zenith colour | `skyRGB = mix(nightSky, [.17,.37,.61], day)`, nightSky = `[.014,.012,.037]` (666) | `uSkyColor` |
| 1159 | sky low colour | `low = mix([.035,.017,.053],[.34,.31,.31],day) + planetGlow·[.09,.033,.12]` | `uLowColor` |
| 1160–63 | vista | lazy `buildSurfaceVista(selectedSite)` on first draw, cached in `surfaceVistas` | vista textures (§6) |
| 1164 | `polar` | `selectedSite==="pole"` | `uPolar` |
| 1165–6 | `seaHorizon` | `height>0 ? −sqrt(1−(R/(R+h))²) : 0`. R = 6371, h = 8.36 km at rim → −0.0512 (2.94° dip) | `uSeaHorizon` |
| 1167 | `floralNight` | `polar ? 1−smooth(−.26,−.065,sz) : 0` | `uFloralNight` |
| 1243 | star `visibility` | `1−smooth(.02,.43,day)` | star-pass uniform |
| 1245–51 | star transform | node rotation + `frame.toBody` + `local` (port replaces it; §7) | star-pass basis |
| — | `weatherVisualSeconds` | set by `updateWeather` (§4) | `uWaterPhase` = `wrap(2·t, τ)` |

Derived constants worth precomputing on the CPU (they are constant over the frame):
- `hazeTarget = skyRGB + .35·low`
- `rimSea = skyRGB + low·[.28,.36,.43]`
- `hazeAmp = .24 + .32·day`
- `lightBase = .14 + .38·day`
- `lightDiffuse = .46·day`
- `skyNear = .24·day`
- `farSkylight = (site==far) ? .11·day : 0`
- `shineAmp = .010·(.25+.75·day)`
- `reflectAmp = .22·day`
- `glareAmp = (1 − .94·coverage)·.60·glareBrightness`

### 1.4 Per-pixel work, in order (pseudo-GLSL; constants verbatim)

Ray: `r = (rx, ry, rz)` from §1.2. Then:

```glsl
float sunCos   = dot(r, uSun);                       // 1177
float giantCos = dot(r, uGiant);                     // 1178
vec3 col;
// ---- A. terrain (vista hit) ------------------------------------------- 1180-1204
VistaHit h = vistaSample(r);                          // §6.2; hit iff stored depth > 0
if (h.hit) {
  vec3 n = h.normal;                                  // int8/127 in the handoff
  float diffuse  = max(0., dot(n, uSun));             // 1185
  float skylight = .24*uDay*smoothstep(18.,82.,h.depth) + uFarSkylight;     // 1186 (.11*day at "far")
  float light    = .14 + .38*uDay + .46*uDay*diffuse + skylight;            // 1187
  float haze     = (1.-exp(-h.depth*.009)) * (.24+.32*uDay);                 // 1188
  col = mix(h.color*light, uSkyColor + uLowColor*.35, haze);                // 1189-1191 (h.color = byte/255)
  if (h.material == 1) {                              // water 1192-1199
    float wx = r.x*h.depth, wy = r.y*h.depth;         // ray components x depth (km), not horizontal range
    float flow = sin(wx*22. + wy*36. + uWeatherSeconds*2.);
    float shine = .010*(.25+.75*uDay)*(1.+flow);
    float reflected = .22*pow(1.-abs(r.z),3.)*uDay;
    col = mix(col, uSkyColor, reflected) + shine*vec3(.73,.94,1.);
  } else if (uPolar && h.material == 2) {            // Telesterion canopy glow 1200-1203
    float glow = uFloralNight*smoothstep(.58,.88, noise(154.*r.x*h.depth+3., 171.*r.y*h.depth-6.))
               *(.25+.75*noise(27.*r.x*h.depth, 35.*r.y*h.depth))*(1.-smoothstep(3.,18.,h.depth));
    col += glow*vec3(.055,.22,.19);
  }
}
// ---- B. distant sea below the rim's dipped horizon --------------------- 1205-1209
else if (uRim && r.z < uSeaHorizon) {
  col = uSkyColor + uLowColor*vec3(.28,.36,.43);
}
// ---- C. open sky (+ sun, Drakon disc, halo) --------------------------- 1210-1233
else {
  float horizon = exp(-max(0.,r.z)*7.);                                         // 1211
  float dusk  = uBlush*horizon*(.17 + .83*pow(max(0.,sunCos),5.));              // 1212
  float glare = exp(-max(0.,1.-sunCos)*uGlareFalloff)*(1.-uCoverage*.94)*.60*uGlareBrightness; // 1213
  col = uSkyColor + uLowColor*horizon + dusk*vec3(.61,.23,.14) + glare*vec3(1.,.65,.38);       // 1214-1216
  if (sunCos > uSunLimit) col = vec3(1.,.96,.78);                               // 1217 hard-edged disc
  if (giantCos > uGiantLimit && (!uRim || r.z > uSeaHorizon)) {                // 1218
    float miss = 1. - giantCos*giantCos;                                        // sin^2(angle to centre)
    if (giantCos > uExactLimb) {                                                // 1220 inside the disc
      float intercept = giantCos - sqrt(max(0., uSize*uSize - miss));           // ray-sphere near hit, centre at distance 1
      vec3 n = (intercept*r - uGiant)/uSize;                                    // 1222 outward surface normal
      float limb = clamp(1. + dot(n, r), 0., 1.);                               // 0 at disc centre, 1 at limb
      vec3 D = drakonSurface(n, limb);                                          // §3
      float alpha = smoothstep(0., max(.000045, uPixel*uSize*.52), giantCos - uExactLimb);  // 1225
      col = mix(col, D, alpha);                                                 // 1226-1228
    }
    float distanceFromEdge = abs(sqrt(miss)/uSize - 1.);                        // 1230
    float halo = exp(-distanceFromEdge*96.)*(.12 + .5*exp(-max(0.,1.-sunCos)*170.));  // 1231
    col += halo*vec3(.61,.24,.88);                                              // 1232 (inside AND outside the disc)
  }
}
// ---- D. vignette (all branches) --------------------------------------- 1235-1238
float vignette = 1. - .10*min(1., pow(uv.x/uPlane*.51, 2.) + pow(uv.y/uPlane*.66, 2.));
gl_FragColor = vec4(col*vignette, 1.);   // handoff writes bytes -> per-channel clamp to [0,1]
```

Inputs per step:
- Terrain: vista textures (depth, normal, colour, material); `uSun`, `uDay`, `uSkyColor`, `uLowColor`, `uFarSkylight`, `uWeatherSeconds`, `uPolar`, `uFloralNight`; plus `noise` (hash-based, §11).
- Distant sea: `uRim`, `uSeaHorizon`, sky/low colours.
- Sky: `uSun`, `uBlush`, `uGlareFalloff`, `uGlareBrightness`, `uCoverage`, `uSunLimit`.
- Drakon: `uGiant`, `uSize`, `uGiantLimit`, `uExactLimb`, `uPixel`, and all of §3.
- Vignette: `uPlane`. It uses tangent-plane `u, v`, so it is FOV-dependent but resolution-independent.

Notes
- `smooth(a,b,x)` (504) is exactly GLSL `smoothstep(a,b,x)`, including the clamp. `mix` (508) is GLSL `mix`.
- Precision: use `highp` throughout. The sun disc test compares `sunCos` with `cos(0.20°…0.37°)` ≈ 0.99998–0.999994, so 1−cos ≈ 6e-6…2e-5, against an fp32 ulp of 6e-8. That is adequate in fp32 and useless in mediump. The vista column lookup also needs more than 10 mantissa bits (1536 columns).
- The sun disc has **no antialiasing** (1217). At native resolution it is a ~4–8 px radius hard disc (FOV 90° over 1000 px → 0.09°/px). A `smoothstep` over one pixel is a cheap, safe improvement (decision).
- Sky values can exceed 1 (glare, halo). The handoff clamps only once, at byte write, *after* Drakon mixing. The GL framebuffer clamps after each pass. The difference is visible only where unclamped sky (> 1) sits under Drakon's AA edge. Negligible.

---

## 2. Pixel classes, ordering, and the 3-pass mapping

### 2.1 Classification (strict priority, per pixel)
1. **Terrain**: `surfaceVistaSample(r) ≥ 0` (vista depth > 0). Opaque. It wins over everything, including the Drakon disc and the sun.
2. **Distant sea**: only when `selectedSite==="rim"` and `rz < seaHorizon` and there is no vista hit. Opaque, flat colour. It hides Drakon and the halo.
3. **Sky**: everything else. Gradient + dusk + glare + sun disc. Then, if inside the Drakon halo cone (`giantCos > giantLimit`; on the rim also `rz > seaHorizon`):
   - inside the true limb: Drakon disc mixed in by an AA alpha;
   - inside and outside the limb: halo added on top.

Stars (1243–1253) are drawn after the pixel loop, only where the star's centre ray passes all three tests: `ray.z > seaHorizon`, not behind the disc (`dot ≤ exactLimb`), and no vista hit. Trees and flowers (1255–1260) are drawn after the stars.

### 2.2 Where colours from different layers combine
| Effect | Lines | Blends with | Port consequence |
|---|---|---|---|
| Terrain haze | 1188–1191 | constant `sky + .35·low` (per frame) | foreground computes it from uniforms; no sky read |
| Water reflection | 1196–1199 | constant `skyRGB` | uniforms |
| Distant sea | 1207–1209 | constant | uniforms |
| Drakon limb AA | 1225–1228 | **per-pixel sky colour** (gradient, dusk, glare, sun disc) | needs real blending (below) |
| Halo | 1230–1232 | **added** over sky *and* over the disc | needs care (below) |
| Sun disc under Drakon | 1217 → 1226 | Drakon disc (α=1) overwrites | handled by the opaque disc |
| Glare/dusk on terrain | — | none: terrain pixels never get glare | foreground opaque is correct |
| Stars | 1272–1274 | `fillRect` with `globalAlpha = l·vis`, i.e. **alpha blend over the sky**, not additive | see §7.3 |

### 2.3 Reproducing it with sky → stars → foreground

Handoff result for a pixel in the halo cone: `final = mix(sky, D, α) + halo`. With stars allowed only when the disc is absent, this becomes `sky·(1−α) + D·α + halo (+ stars·(1−α))`.

GL scheme:
- **Sky pass** (opaque, no blend): writes `vig·(sky + halo)` wherever `giantCos > giantLimit` (and on the rim `rz > seaHorizon`), else `vig·sky`. It ignores terrain: the foreground covers it. It may skip the vista lookup entirely.
- **Stars pass** (additive): `+ stars`.
- **Foreground pass**: `blendFunc(ONE, ONE_MINUS_SRC_ALPHA)`. It outputs premultiplied `(rgb, a)`:
  - terrain or distant sea: `(vig·colour, 1)`;
  - Drakon disc (`giantCos > exactLimb`, no terrain, not below the rim sea): `(vig·(D + halo)·α, α)`;
  - open sky: `(0, 0)` (or `discard`).
- Result: `vig·(D+halo)·α + (vig·(sky+halo) + stars)·(1−α) = vig·(mix(sky,D,α) + halo) + stars·(1−α)`. This matches the handoff exactly, with stars correctly hidden behind the disc. Vignette also matches: the handoff does not vignette stars (they are drawn after `putImageData`).
- **Alternative (decision):** draw stars first onto a black clear, then run one combined sky+foreground full-screen shader with the same premultiplied output (`a = 0` for sky, `α` at the limb, `1` for terrain). The result is identical, it saves one full-screen pass, and it avoids duplicating the ray, sun and halo maths in two shaders. Aurora ribbons drawn in the stars pass are occluded the same way.

---

## 3. Drakon disc: `drakonSurface` (747–794)

### 3.1 Code
```js
738 function drakonAxes(frame, transform) {
739   const prime = unit(frame.moon);
740   return { prime: transform(prime), east: transform(cross([0,0,1],prime)), north: transform([0,0,1]) }; }
747 function drakonSurface(axes, sun, ambient) {
748   const {prime,east,north}=axes;
749   const rotation=tau*wrap(elapsed*earthHoursPerDay/14,1);          // 14-hour rotation, SIM time
750   const {width,height,color,lightningMaps}=cloudMap;
751   return (nx,ny,nz, limb, rgb)=>{
752     const latitude = Math.asin(clamp(nx*north[0]+ny*north[1]+nz*north[2],-1,1));
753     const longitude = Math.atan2(nx*east[0]+ny*east[1]+nz*east[2],nx*prime[0]+ny*prime[1]+nz*prime[2]);
754     const u = wrap((longitude+rotation)/tau+.5,1);
755     const v = latitude/Math.PI+.5;
756     const fxGrid=u*flowWidth, fyGrid=v*(flowHeight-1);            // flow grid is NODE-aligned
757     const col=Math.floor(fxGrid), row=Math.floor(fyGrid);
758     const nextCol=(col+1)%flowWidth, nextRow=Math.min(row+1,flowHeight-1);
 ...  (759–763: bilinear `drift` = flow.x, `lift` = flow.y)
764     const x = wrap(u+drift/tau,1)*width-.5;                        // texel-CENTRE convention
765     const y = clamp((v+lift/Math.PI)*height-.5,0,height-1);
 ...  (766–770: bilinear taps a,b,c,d; x wraps, y clamps)
771     const flash = 3*((fy<.5?row0:row1)+(fx<.5?x0:x1));             // NEAREST texel of (x,y)
772     let sheet=0, fork=0;
773     for(const variant of strikeVariants) {
774       const map=lightningMaps[variant]; const owner=map[flash];
776       sheet += lightningSheet[variant][owner]*map[flash+1];
777       fork  += lightningFork[variant][owner]*map[flash+2]; }
779     sheet=Math.min(1,sheet/255); fork=Math.min(1,fork/255);
781     const sunlit = Math.max(0,nx*sun[0]+ny*sun[1]+nz*sun[2]);
782     const lighting = ambient + (1.025-ambient)*sunlit**.69;
783     const edge = .29 * limb**4 * sunlit;
784     const downstream=3*(row0+wrap(x0+3*Math.sign(drift),width));   // 3 texels downstream, row0, unfiltered
785     const mixing = Math.min(.14,2*Math.abs(drift)+2*Math.abs(lift));
786     for(let i=0;i<3;i++) {
787       const cloudColor=mix(mix(color[a+i],color[b+i],fx),mix(color[c+i],color[d+i],fx),fy);
788       rgb[i] = mix(cloudColor,color[downstream+i],mixing)/255 * lighting; }
790     rgb[0] = mix(rgb[0],.63,edge)+.23*sheet+.50*fork;
791     rgb[1] = mix(rgb[1],.32,edge)+.29*sheet+.58*fork;
792     rgb[2] = mix(rgb[2],.81,edge)+.48*sheet+.75*fork;
```

### 3.2 Geometry
- The axes are orbit-frame vectors taken to local ENU by `v ↦ local(frame.toBody(v))` (1145):
  - `north` = orbit normal [0,0,1], which is Drakon's spin axis;
  - `prime` = the giant→moon direction (Drakon longitude 0 faces the moon);
  - `east = north × prime` (not normalised separately: `prime ⟂ north` because `frame.moon` has z = 0).
- The surface normal `n` comes from §1.4 (1222). lat = `asin(n·north)` and lon = `atan2(n·east, n·prime)`. This is an **equirectangular** lookup in Drakon's own frame: `u = fract((lon + rotation)/τ + .5)` and `v = lat/π + .5`, with v = 0 at the south pole.
- `rotation = τ·wrap(elapsed·24/14, 1)` uses simulation time, so clouds stand still when paused. Compute it on the CPU in double precision (elapsed reaches 18 980 days) and pass it wrapped.
- The cloud map rows run south→north: row 0 is latitude −π/2 (562). The texture uploads without flipY, so `t = v` directly.

### 3.3 GPU representation
- **cloudColor**: 1440×720 RGB8 → `RGBA8` (or `RGB8`), LINEAR. Coordinates follow the texel-centre convention:
  - `s = fract(u + drift/τ)` and `t = clamp(v + lift/π, .5/720, 1−.5/720)`.
  - WebGL2: `wrapS = REPEAT`, `wrapT = CLAMP_TO_EDGE`.
  - WebGL1 (NPOT ⇒ no REPEAT): pad to 1442 columns `[col1439, col0..col1439, col0]` and sample `s = (u'·1440 + 1)/1442`, which removes the seam.
  - Downstream tap (784): this is the texel at row `iy`, column `x0 + 3·sign(drift)`, unfiltered. Sample NEAREST (or LINEAR at the exact texel centre `((x0+3·sign+.5)/1440, (iy+.5)/720)`).
- **lightning**: 3 variants × (owner 0..9, sheet byte, fork byte). The lookup is NEAREST at the same `(x,y)` as the cloud sample (771).
  - Simplest: 3 `RGBA8` textures `(owner, sheet, fork, 0)`, NEAREST. Each is 4.1 MB.
  - Packed (fewer texture units, needed in WebGL1 where the minimum is 8 units): texL0 = `(sheet0, fork0, sheet1, fork1)` and texL1 = `(sheet2, fork2, owner0·16+owner1, owner2·16)`, decoded with floor/mod.
  - Owners: `owner = floor(texel·255 + .5)`.
- **per-frame flash state**: `lightningSheet[3][10]` and `lightningFork[3][10]`, 60 floats as uniforms (`uSheet[30]`, `uFork[30]`).
  - WebGL2 can index them with `owner`.
  - GLSL ES 1.00 only guarantees constant-index-expression indexing in fragment shaders. There, loop `for (int i=0;i<10;i++) if (owner==i) …`, or upload a 10×3 texture.
- **flow**: 144×73 RG.
  - *Probe:* drift ∈ [−0.109, 0.140] rad and lift ∈ [−0.041, 0.041] rad over 2000 s.
  - The grid is node-aligned: `col = floor(u·144)` with wrap, and `row = floor(v·72)` with clamp; the sample points are the integer nodes.
  - With LINEAR use `s = (u·144 + .5)/145` on a **145-column** upload (column 144 duplicates column 0, for the wrap) and `t = (v·72 + .5)/73`.
  - WebGL2: `RG16F` (always filterable) or `RG32F` + manual bilinear.
  - WebGL1: either OES_texture_float + manual 4-tap bilinear, or `RGBA8` with 16-bit fixed point (hi/lo bytes for drift and lift, range ±0.25) + manual 4-tap.
  - 8-bit linear quantisation would shift clouds by up to ~0.3 texel and step visibly as the flow animates. Avoid it.
  - Upload per frame: `texSubImage2D` of 145×73. Trivial.
  - *Analytic option:* flow is `flowBands·shear + Σ storms weight·(curl·twist + drift)`, where every factor is closed-form (675–692, 706–713). The shader could evaluate it from 1 + 3×10 uniforms with no texture, at the cost of a slight difference from bilinear interpolation of the grid.
- **uniforms**: `uPrime, uEast, uNorth` (local), `uCloudRotation`, `uSun`, ambient `.065` (constant from 1145).
- Cost per Drakon fragment: asin, atan2, 4 flow taps (or 1), 1 cloud bilinear, 1 downstream tap, 3 lightning taps. Fine on desktop. At DPR 2 the disc covers several million fragments on mobile.

### 3.4 `buildCloudMap` (550–664)
- Pure maths: hash, noise, cloud, periodicNoise, storms, smooth/mix/clamp/wrap.
- It returns `{width:1440, height:720, color: Uint8ClampedArray(1440·720·3), lightningMaps: [Uint8Array(1440·720·3) ×3]}`.
- Cost: **~0.95 s** (`handoff-map.md` §6; Node 24).
- **Worker-safe**: there is no DOM and no state, and the typed arrays are transferable. It is deterministic, so it could also be **baked offline** to PNG assets (colour plus packed lightning).
- Recommendation: a Worker at mount (alongside the vista), or bake it in Phase 3's script. The baked option removes ~1 s of client CPU and is guaranteed identical.

---

## 4. `updateWeather` (695–731) and `flowSample` (733–736)

State (668–673, 694):
- `flow` Float32[144·73·2]
- `flowBands` Float32[144·73] (static)
- `flowStorms[10]` (static point lists: `{index, weight, curlX, curlY}`)
- `stormLightning[10] = {start, burst}` (mutable)
- `lightningSheet[3][10]` and `lightningFork[3][10]` (rewritten each call)
- `weatherVisualSeconds`

Per call (`moment` = wall-clock seconds since the first rAF):
```js
697  const shear = .054*sin(moment*.103) + .022*sin(moment*.041);
699  flow[2i]=flowBands[i]*shear; flow[2i+1]=0;
707  const phase = moment*(.064 + .004*(i%5)) + i*1.62;
708  const twist=.31*sin(phase)*eye.turn;
709  const driftX=.024*sin(phase*.59+i), driftY=.012*cos(phase*.71+i);
711  flow[p.index]   += p.curlX*twist + p.weight*driftX;
712  flow[p.index+1] += p.curlY*twist + p.weight*driftY;
716  const age=moment-flash.start; if(age<0) return;
718  if(age>.52){ flash.burst++; flash.start=moment+2.1+5.2*hash(i,flash.burst+110); return; }  // cadence-dependent
723  const seed=flash.burst*13+i; const variant=Math.floor(hash(seed,91)*3);
725  const first=smooth(0,.045,age)*(1-smooth(.085,.24,age));
726  const after=hash(seed,96)<.42 ? .56*smooth(.26,.31,age)*(1-smooth(.34,.49,age)) : 0;
727  const strength=.34+.55*hash(seed,103);
728  lightningSheet[variant][i]=(first+after)*strength;
729  if(hash(seed,99)<.29) lightningFork[variant][i]=first*strength;
```
- The shader needs, per frame: the flow texture (or the analytic uniforms), `uSheet[30]`, `uFork[30]`, and `weatherVisualSeconds` (water).
- `flowSample` is a plain bilinear blend: `mix(mix(a,b,u), mix(c,d,u), v)` on axis 0 (drift) or 1 (lift).
- Flash timing is path-dependent (§2 of `handoff-map.md`). The first flash peak lasts ~45–85 ms. The handoff samples it at ≥ 65 ms intervals, so a flash often lands on 1–2 frames. At 60 fps every flash will render with its full envelope, so lightning will look slightly softer and more frequent-looking than in the reference. That is acceptable, but expect it in visual checks.
- Cost: 0.13 ms per call (*probe*). It stays on the CPU.

---

## 5. Sun

```js
800 function surfaceSunAppearance({solar,separation,radius}) {
801   const scale = solar.range ** -.5;
803   const clearOfDrakon = smooth(.75*rad, 2.5*rad, separation-radius);   // eases to physical size near the limb
805   return { discRadius: solar.radius * mix(1,scale,clearOfDrakon),
806            glareFalloff: 135 / scale**2,                                  // = 135·range
807            glareBrightness: solar.flux ** .9 }; }
```
- Disc (1217): a hard threshold `sunCos > cos(discRadius)` with the flat colour `(1, .96, .78)`. *Probe:* discRadius is 0.202°–0.370° over a year.
- Glare (1213): `exp(−(1−sunCos)·135·range)·(1−.94·coverage)·.60·flux^.9` × `(1, .65, .38)`.
- Dusk (1212): `blush·exp(−7·max(0,rz))·(.17+.83·max(0,sunCos)^5)` × `(.61, .23, .14)`, with `blush = exp(−10|sz|)·(1−.68·coverage)`.
- Eclipse dimming acts only through the scalars:
  - `day` × `(1−.93·coverage)`;
  - blush × `(1−.68·coverage)`;
  - glare × `(1−.94·coverage)`;
  - the halo's sun term (1231), which is *not* dimmed by coverage.
- The eclipse geometry itself is the opaque Drakon disc covering the sun disc and its glare.
- There is **no corona** and no limb darkening.

---

## 6. Terrain

### 6.1 Lighting model (1181–1204) — complete list
- Lit colour = `colour · (.14 + .38·day + .46·day·max(0, n·sun) + .24·day·smoothstep(18,82,depth) [+ .11·day at far])`.
  - The floor of `.14` is the only night light. Night terrain is 14 % of the albedo, then hazed.
- Haze toward the constant `sky + .35·low`, strength `(1−e^(−.009·depth))·(.24+.32·day)`. Depth is in km (545 km → 0.99·(…)).
- Water (material 1): sky reflection `.22·(1−|rz|)³·day` toward `skyRGB`, plus shimmer `.010·(.25+.75·day)·(1+sin(22·rx·d + 36·ry·d + 2t))` × `(.73,.94,1)`, where `t = weatherVisualSeconds` (wall clock).
- Canopy (material 2) gets special shading only at the pole (Telesterion night glow, 1200–1203). At Alsos the canopy is just the baked leaf tint (955).
- **Not present:**
  - Drakon-shine on terrain (`planetGlow` reaches terrain only through `low` in the haze target);
  - per-pixel terminator;
  - cast shadows;
  - eclipse shadow other than through `day`;
  - specular sun glint.
- Precision: the shimmer argument reaches ~2·10⁴ rad at 545 km. In fp32 the phase is still accurate to ~0.002 rad. Wrap `2t` to [0, 2π) on the CPU (`weatherVisualSeconds` grows without bound).

### 6.2 Vista lookup (`surfaceVistaSample`, 969–975)
```js
970  if(!vista || z>vista.highest) return -1;                              // highest = 1
971  const column=Math.floor(wrap(Math.atan2(east,north)/tau,1)*vista.columns);   // NEAREST, azimuth clockwise from N
972  const row=clamp(Math.round((z-vista.bottom)*vista.rowScale),0,vista.rows-1); // NEAREST (round), rows linear in z=sin(elev)
973  const index=row*vista.columns+column;
974  return vista.depths[index]>0?index:-1;                                   // hit iff depth>0
```
- Size: 1536 columns (0.234° each) × 596 rows. `rowScale = 595/2 = 297.5` rows per unit z, so ~0.19° per row near the horizon.
- Row 0 is z = −1 (nadir) and row 595 is z = +1.
- Sampling is NEAREST in both axes (floor in azimuth, round in z).
- GLSL:
  - `s = fract(atan(r.x, r.y)/τ)` and `t = ((r.z+1.)·297.5 + .5)/596`, NEAREST, CLAMP_TO_EDGE.
  - NEAREST floor reproduces `floor` in s and `round` in t.
  - There is no seam problem with NEAREST. Use no mipmaps.
- Columns are filled contiguously from row 0 up to a per-column top row, with **no holes** (*probe*). Top-row z ranges:

| site | top-row z range |
|---|---|
| near | −0.042 … 0.54 |
| pole | 0.089 … 0.385 |
| alsos | 0.022 … 0.392 |
| rim | −0.116 … −0.049 (everything below the rim dip is the distant-sea branch) |
| far | −0.015 … 0.220 |

- Silhouette quality: the handoff's 900 px render had ~0.1°/px, about the vista's own resolution. At native DPR-2 resolution each vista texel is ~2.5–5 device px, so **silhouettes will look stair-stepped**. Options:
  - accept it (faithful);
  - bake a finer vista (cost scales with columns × steps);
  - soften the hit edge using the fractional row position (`fract`) for alpha, i.e. foreground α < 1 on the top texel.

  This is a decision.
- Depth (*probe*): 0.00100 km (first band: `lastDistance===0 ⇒ depth=0`, then `+.001`) up to ~534 km. Distribution at `near`: 74 % of filled texels < 10 m, 12 % < 100 m, and a long tail to 530 km.

### 6.3 Vista bake contents (906–967, built on the CPU, stays CPU or goes to a Worker)
- `depths` Float32 (km).
- `colors` RGB8: the colour PNG bilinear + tint + stone near field + leaf tint.
- `normals` Int8×3: `round(n·127)`, n = `unit(−∂h/∂e, −∂h/∂n, 1)` (water = [0,0,1]). **nz > 0 always**.
- `material` 0/1/2.
- Cost: 1.1–1.9 s per site, built on the first draw at that site. **Move it to a Worker** (pure; inputs are the elevation and colour arrays). A main-thread stall of this length on site change would be visible.

---

## 7. Stars

### 7.1 Handoff (1243–1253, 1263–1277, 795–798)
- 1700 hashed directions in the solar-plane frame, `l = hash³`.
- Colour `#e8ddff`; size `.65 + .85·l` px (render pixels, then CSS-upscaled); alpha `l·visibility`; `fillRect` top-left anchored at the projected point.
- Visibility, per star centre ray (1252–1253):
  - `ray.z <= seaHorizon` → 0 (this is z ≤ 0 everywhere except the rim);
  - `dot(ray, giant) > exactLimb` → 0 (behind the Drakon disc; the halo does not hide stars);
  - vista hit → 0;
  - otherwise `visibility = 1 − smooth(.02,.43,day)`.
- Stars are drawn only if `visibility > 0`.

### 7.2 Port occlusion (consistent with the design)
- Draw the stars before the foreground. Terrain and distant sea have foreground α = 1, and Drakon has α (AA). That hides stars per fragment, which is better than the handoff's per-centre test at silhouettes.
- **In addition**, cull stars whose local z ≤ `seaHorizon` in the vertex shader (set them off-screen, as `observatory.js` does with `gl_Position = vec4(2.,2.,2.,1.)`).
  - This is required: at `near` and `far` the vista top dips below z = 0 over large azimuth ranges, so pixels with −0.042 < z < 0 are sky that no foreground covers. The handoff hides stars there.
  - On the rim, the distant-sea foreground already covers z < seaHorizon, so the cull is redundant there but harmless.
  - Aurora ribbons need the same horizon rule only if they should not show through that sliver (decision).
- Day fade: a uniform `visibility = 1 − smoothstep(.02,.43,day)`. The design's "aurora fades less steeply" uses its own curve.
- Star directions in the port come from the catalogue: `local(frame.toBody(celestialToOrbit(v)))`. Do this on the CPU per frame as a 3×3 matrix `M = L·B·C`, uploaded as a `mat3` uniform; the vertex shader computes `d = M·pos`. Do **not** transform 49 k stars on the CPU.

### 7.3 Sky brightness vs additive stars
- The handoff composites stars by **alpha blend**: `sky·(1−a) + star·a`, a = l·vis. Additive gives `sky + star·a`, which is brighter by `sky·a`.
- The sky under visible stars is at most ~0.1–0.15 (visibility is 0 once day > 0.43), so the excess is at most ~15 % of an already dim value. Additive is fine and is what `observatory.js` does (`blendFunc(SRC_ALPHA, ONE)`). There is no need to subtract the sky.
- For background dots specifically, `blendFunc(SRC_ALPHA, ONE_MINUS_SRC_ALPHA)` would match the handoff exactly if wanted.
- With the §2.3 foreground blend, stars are scaled by `(1−α)` at Drakon's limb, which is correct.

---

## 8. Site-specific branches inside `drawSurfaceSky`

| Line | Condition | Effect |
|---|---|---|
| 1160–1163 | `surfaceTerrainStyles[selectedSite]` (true for all 5) | lazy vista build/cache |
| 1164 | `selectedSite==="pole"` → `polar` | enables 1167, 1200 |
| 1165–1166 | `locationCache.height>0` (only rim, h = 8.36 km) | `seaHorizon = −0.0512`, else 0 |
| 1167 | polar | `floralNight = 1−smooth(−.26,−.065,sz)` |
| 1186 | `selectedSite==="far"` | `+.11·day` terrain skylight |
| 1200–1204 | polar && material 2 | canopy night glow (uses `noise`) |
| 1205–1209 | `selectedSite==="rim" && rz<seaHorizon` (no vista hit) | distant-sea colour |
| 1218 | `selectedSite!=="rim" \|\| rz>seaHorizon` | Drakon + halo only above the rim dip |
| 1253 | `ray[2]<=seaHorizon` (all sites; 0 off the rim) | star horizon cull |
| 1255–1257 | `selectedSite==="alsos"` | `drawAlsosTrees` overlay |
| 1258–1260 | `floralNight>.005` (pole only) | `drawTelesterionFlowers` overlay |

Other site branches are baked into the vista and are not in this function: `makeTerrainSampler` (pole lumps 863; far ash 867; pole/alsos canopy 875; rim shoulder 894) and the vista's `stone` near field (946). Uniforms needed: `uPolar`, `uRim`, `uFar` (or precomputed `uFarSkylight`), `uSeaHorizon`, `uFloralNight`.

---

## 9. Animation timing (2703–2726)

```js
2706 function animate(now) {
2707   if (now-lastDraw>=65 || lastDraw===0) {           // ~15 fps throttle
2708     const delta = Math.min(.12,(now-prior)/1000);   // prior = time of the last DRAW
2709     weatherEpoch ??= now;
2710     updateWeather((now-weatherEpoch)/1000);          // wall clock
2711     if (playbackRate > 0) { setTime(elapsed+delta*playbackRate); if (elapsed>=cycle) pausePlayback(); }
2714     else { /* redraw orbit diagrams */ }
2720     drawSurfaceSky(); prior=now; lastDraw=now; }
2724   requestAnimationFrame(animate); }
```
- `turnView` (2626–2630) also calls `drawSurfaceSky()` synchronously on every drag/key event, outside the throttle.
- **Wall clock** (`weatherVisualSeconds`): Drakon flow field, lightning flashes, water shimmer (1194), flower pulse (1025–1026). These keep animating while paused.
- **Simulation time** (`elapsed`): sun/Drakon positions, day/coverage/blush, cloud rotation (749), star field rotation, floralNight.
- The port drops the 65 ms throttle (rAF at display rate). Keep `delta = min(.12, dt)` for playback. Wrap wall-clock phases on the CPU before sending them as uniforms.

---

## 10. Surface canvas input (2650–2679, 2625–2630, line 8 CSS)

```js
2652 element.addEventListener("pointerdown",event=>{ if(event.button!==0 || drag) return;
2654   element.setPointerCapture(event.pointerId); drag={id:event.pointerId,x:event.clientX,y:event.clientY}; ... });
2658 element.addEventListener("pointermove",event=>{ if(drag?.id!==event.pointerId) return;
2660   const sensitivity = fieldOfView / Math.max(element.clientHeight,1);      // rad per CSS px
2661   turnView(element,(drag.x-event.clientX)*sensitivity,(event.clientY-drag.y)*sensitivity);
2662   drag.x=event.clientX; drag.y=event.clientY; });
2665 element.addEventListener("lostpointercapture",()=>{ drag=null; ... });
2672 element.addEventListener("keydown",event=>{
2673   const steps={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]};
2676   event.preventDefault(); turnView(element,step[0]*8*rad,step[1]*8*rad); });
2627 bearing=wrap(bearing+yaw,tau);
2628 altitude=clamp(altitude+pitch,-89.9*rad,89.9*rad);
```
- Drag uses a "grab the sky" mapping. Dragging right decreases bearing. Dragging down increases altitude (`clientY − y` is positive when moving down), so the view looks up.
- Sensitivity is 90°/clientHeight per CSS px (π/2 rad over the full height), so a full-height drag turns the view 90°.
- Arrow keys step 8°. `preventDefault` stops page scroll.
- A single pointer, primary button only, uses pointer capture. The drag ends on `lostpointercapture` (which also fires on pointerup).
- Focus: `<canvas id="sky" tabindex="0" aria-label="Sky view. Drag or use arrow keys to look around. …">` (66), with a `*:focus-visible` outline (8). `touch-action:none; cursor:grab` (`:active` → grabbing).
- **No wheel, no pinch, no FOV change** (grep: no `wheel` listener anywhere). The design's "eased zoom" and "field-of-view range" are new behaviour. If FOV changes, keep sensitivity = `fov/clientHeight` (it already scales).
- Site change resets bearing and altitude to the site defaults (497–498).

---

## 11. GPU format recommendations

**Recommendation: WebGL2** for the surface canvas, with the design's fallback message when `getContext("webgl2")` fails.
- WebGL2 accepts GLSL ES 1.00 shaders, so the star shader copied from `observatory.js` works unchanged apart from the projection fix (§1.2).
- `/observatory` itself stays WebGL1. AC6.4 forbids changes there.

What WebGL2 removes:
1. NPOT REPEAT for the cloud map (1440), flow (144) and vista (1536). WebGL1 needs padded columns instead.
2. Float textures without extensions: R32F (NEAREST always), RG16F/R16F (LINEAR always).
3. Exact integer `hash` (510–514) in GLSL ES 3.00, using wrapping int/uint multiplication, `^` and `>>`:
   ```glsl
   float hash(int x, int y){ uint v = uint(x)*374761393u + uint(y)*668265263u;
     v = (v ^ (v>>13))*1274126177u; return float(v ^ (v>>16)) / 4294967296.; }
   ```
   It is needed only for the pole canopy glow (`noise`). In WebGL1, substitute a 256² hash texture (not bit-exact, visually equivalent). Verify the uint(int) bit-pattern conversion for negative inputs with a 1-pixel readback test against JS.
4. Dynamic uniform-array indexing for the lightning owners.

**Vista layout, simplest (WebGL2):** three textures, 1536×596, all NEAREST + CLAMP_TO_EDGE.
- `R32F` depth (0 = no hit).
- `RGBA8` = colour.rgb + material (A = 0/1/2 → read `floor(a·255+.5)`).
- `RGBA8` normal = `(nx,ny,nz)·127 + 128` (the handoff's Int8 values are bit-preserved; decode `(byte−128)/127`). Or `RGB8_SNORM`, which is not renderable but is fine to sample.
- Size ≈ 3.7 + 3.7 + 3.7 MB.

**Vista layout, WebGL1-safe (2 × RGBA8, 7.3 MB):**
- tex A = `(r, g, b, material)`.
- tex B = `(nx·127+128, ny·127+128, depthHi, depthLo)`. Reconstruct `nz = sqrt(max(0,1−nx²−ny²))`, which is valid because nz > 0 always and water is exactly (0,0,1).
- Depth code: `k = 0` means no hit, else `k = 1 + round(65534·ln(d/.001)/ln(545/.001))` (log encoding).
  - The relative step is 2·10⁻⁴: 0.1 m at 500 km, 0.2 mm at 1 m.
  - Depth is only used by smoothstep(18,82), exp(−.009d), shimmer phase and canopy noise, so this is far more precision than needed.
  - Linear 16-bit over 0–545 km would give an 8.3 m step, which is too coarse for the first metres. Log is required.
- This layout also works in WebGL2, so it is the most portable choice if one code path is wanted.

**Other textures:**
- Cloud: RGBA8 1440×720 LINEAR (WebGL1: padded to 1442).
- Lightning: 3 × RGBA8 NEAREST, or the 2-texture packing (§3.3).
- Flow: RG16F 145×73 per-frame `texSubImage2D` (WebGL1: RGBA8 16-bit fixed + manual bilinear).
- Unit count: vista 2–3, cloud 1, lightning 2–3, flow 1, so 6–8 total. WebGL1's minimum is 8, which is tight. WebGL2 gives ≥ 16.

**Precision:** declare `precision highp float;` in both fragment shaders. Sun-disc, limb-AA and vista-column maths fail in mediump.

---

## 12. Per-frame cost: handoff vs port

| Stage | Handoff (CPU) | Port |
|---|---|---|
| `moonFrame` + `skyAt` + `surfaceSunAppearance` + axes | < 0.1 ms | CPU (unchanged) |
| `updateWeather` | 0.13 ms (*probe*) | CPU, plus a 145×73 flow upload |
| per-pixel loop 900×600 | **73–104 ms** (terrain-heavy views), **~140–155 ms** (Drakon in view) (*probe*, Node 24). Drakon pixels cost ~2× terrain pixels. | GPU: sky + foreground full-screen shaders |
| `putImageData` + CSS upscale | a few ms (browser) | gone |
| `drawStars` (1700 `fillRect`) | ~0.5 ms | GPU: ~49 k points + named sprites; 1 `mat3` uniform |
| trees / flowers | lazy build once, then canvas draws (only alsos/pole) | 2D overlay (later phase) |
| first draw at a site: `buildSurfaceVista` | 1.1–1.9 s stall | Worker → texture upload (~7–11 MB) |
| page load: `buildCloudMap` | ~0.95 s | Worker at mount, or offline bake → textures |

Per frame, the CPU keeps only scalar and uniform work (≈ 0.3 ms). The GPU fragment load at DPR 2 and full screen is up to ~8 M fragments × 2 full-screen passes. The Drakon branch is the heaviest (asin/atan2 + 6–8 taps). The one-pass alternative in §2.3 halves this. On weak mobile GPUs, consider an internal render scale below DPR (decision; it does not conflict with AC1.3 if desktop stays native).

---

## Decisions / blockers for the plan
1. **Surface FOV zoom** is not in the handoff (fixed 90°). Define a range and control if the design keeps "eased zoom".
2. **WebGL2 vs WebGL1** for the surface: WebGL2 is recommended (§11). If WebGL1 is used, apply the padding, packing and hash-texture workarounds.
3. **Pass structure:** use 3 passes with a premultiplied foreground (exact), or merge sky and foreground into one shader after stars (exact, cheaper).
4. **Star horizon cull** at `z ≤ seaHorizon` is required in the star (and possibly aurora) vertex shader, because the vista leaves sky below z = 0 at near/far.
5. **Vista silhouette** at native resolution will be blocky (0.19–0.23° texels): accept it, rebake finer, or soften the top texel.
6. **Sun disc AA** (handoff hard edge): optional 1-px smoothstep.
7. **Cloud map and vista generation**: use a Worker, or bake the cloud map offline. Both are deterministic and pure.
8. **Lightning feel at 60 fps** will differ slightly from the 65 ms-throttled reference (path-dependent schedule, finer envelope sampling).
