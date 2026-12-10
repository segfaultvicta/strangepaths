// Per-frame surface uniforms. nightSky (handoff 666) and surfaceSunAppearance (800–809) are
// verbatim copies; surfaceFrame gathers the per-frame setup of drawSurfaceSky (1140–1167) as
// specified by render-map.md §1.3. Every derived constant there is written out below.
import { tau, rad, clamp, smooth, mix, point, cross } from "./maths.js"
import { moonFrame, skyAt, moonRadius } from "./core.js"
import { drakonAxes } from "./weather.js"

export const nightSky = [ .014, .012, .037 ];

export function surfaceSunAppearance({solar,separation,radius}) {
  const scale = solar.range ** -.5;
  // Ease back to the physical disc near Drakon’s limb so eclipse contacts still line up.
  const clearOfDrakon = smooth(.75*rad, 2.5*rad, separation-radius);
  return {
    discRadius: solar.radius * mix(1,scale,clearOfDrakon),
    glareFalloff: 135 / scale**2,
    glareBrightness: solar.flux ** .9
  };
}

// The Panini projection's strength for a (vertical) field of view in radians: 0 (the plain pinhole projection) up to
// 50°, rising to 1 (classic Panini) by 100°, so narrow views are unchanged and wide ones lose their edge stretch.
// gl/projection.js uses it.
export const PANINI_FROM = 50 * Math.PI / 180
export const PANINI_FULL = 100 * Math.PI / 180
export function paniniStrength(fieldOfView) {
  const t = Math.min(1, Math.max(0, (fieldOfView - PANINI_FROM) / (PANINI_FULL - PANINI_FROM)))
  return t * t * (3 - 2 * t)
}

// camera = { bearing, altitude, fieldOfView } in radians. siteKey replaces the handoff's selectedSite.
export function surfaceFrame({ time, siteKey, location, camera, heightPx }) {
  const { bearing, altitude, fieldOfView } = camera;
  const forward = point(bearing, altitude), right = point(bearing + tau / 4, 0), up = cross(right, forward);   // 1140
  const frame = moonFrame(time);                                                                              // 1141
  const reading = skyAt(time, location, frame);                                                              // 1142
  const sz = reading.sun[2], gz = reading.giant[2];                                                          // 1143–1144
  const axes = drakonAxes(frame, vector => location.local(frame.toBody(vector)));                            // 1145
  const plane = Math.tan(fieldOfView / 2);                                                                   // 1147
  const pixel = 2 * plane / heightPx;                                                                        // 1148
  const size = reading.size, size2 = size * size;                                                            // 1149
  const giantLimit = Math.sqrt(1 - (size * 1.035) ** 2);                                                     // 1150
  const exactLimb = Math.sqrt(1 - size2);                                                                    // 1151
  const { discRadius, glareFalloff, glareBrightness } = surfaceSunAppearance(reading);                      // 1152
  const sunLimit = Math.cos(discRadius);
  const sinLimit = Math.sqrt(1 - sunLimit * sunLimit);                                                       // sin of discRadius, for the soft disc edge
  const solarBrightness = reading.solar.flux ** .6;                                                          // 1154
  const day = clamp(smooth(-.19, .12, sz) * (1 - .93 * reading.coverage) * solarBrightness, 0, 1);         // 1155
  const blush = Math.exp(-Math.abs(sz) * 10) * (1 - .68 * reading.coverage);                                 // 1156
  const planetGlow = reading.phase * Math.max(0, gz + .16);                                                  // 1157
  const skyColor = [mix(nightSky[0], .17, day), mix(nightSky[1], .37, day), mix(nightSky[2], .61, day)];   // 1158
  const lowColor = [                                                                                         // 1159
    mix(.035, .34, day) + planetGlow * .09,
    mix(.017, .31, day) + planetGlow * .033,
    mix(.053, .31, day) + planetGlow * .12,
  ];
  const polar = siteKey === "pole", rim = siteKey === "rim", far = siteKey === "far";
  // The Alsos's ground is old-growth forest, drawn as crowns in the scene shader.
  const forest = siteKey === "alsos";                        // 1164
  const seaHorizon = location.height > 0                                                                      // 1165–1166
    ? -Math.sqrt(1 - (moonRadius / (moonRadius + location.height)) ** 2) : 0;
  const floralNight = polar ? 1 - smooth(-.26, -.065, sz) : 0;                                               // 1167
  const starVisibility = 1 - smooth(.02, .43, day);                                                          // 1243

  // Derived constants (render-map.md §1.3)
  const hazeTarget = skyColor.map((c, i) => c + .35 * lowColor[i]);
  const rimSea = skyColor.map((c, i) => c + lowColor[i] * [.28, .36, .43][i]);
  const hazeAmp = .24 + .32 * day;
  const lightBase = .14 + .38 * day;
  const lightDiffuse = .46 * day;
  const skyNear = .24 * day;
  const farSkylight = far ? .11 * day : 0;                                                                   // cf. 1186
  const shineAmp = .010 * (.25 + .75 * day);
  const reflectAmp = .22 * day;
  const glareAmp = (1 - .94 * reading.coverage) * .60 * glareBrightness;

  return {
    forward, right, up, frame, reading,
    sun: reading.sun, giant: reading.giant,
    prime: axes.prime, east: axes.east, north: axes.north,
    plane, pixel, size, giantLimit, exactLimb,
    discRadius, sunLimit, sinLimit, glareFalloff, glareBrightness,
    day, blush, skyColor, lowColor, polar, rim, far, forest, seaHorizon, floralNight,
    // The observer's height above the world's surface (km): the moon's shadow on the giant is placed from it.
    observerHeight: location.height,
    coverage: reading.coverage, starVisibility,
    hazeTarget, rimSea, hazeAmp, lightBase, lightDiffuse, skyNear, farSkylight,
    shineAmp, reflectAmp, glareAmp,
    panini: paniniStrength(fieldOfView),
  };
}
