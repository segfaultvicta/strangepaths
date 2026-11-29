// Globe constants, relief sampling, camera basis and the CPU spot march. Ported verbatim from
// docs/reference/oikoumene/world-that-was.html (handoff lines 2467–2469 as globeConstants,
// 2480–2494 as globeRadiusAt, 1424–1428 as cameraBasis). Changes: `maps` replaces the handoff's
// globals (terrainElevation, mapWidth, mapHeight), the constants are read from maps, and
// globeSampleCount / globeProjection / globeDragging are not ported. globeRay is new (§2.4).
import { tau, wrap, clamp, mix, cross } from "./maths.js"

const sin = Math.sin, cos = Math.cos

// Exaggerate the radial relief for readability at globe scale. Sea stays level.
const globeHeightScale = .000030;

export function globeConstants(maps) {
  const globePeakMetres = maps.elevation.reduce((highest, metres) => Math.max(highest, metres), 0);
  const globeOuterRadius = 1.005 + globePeakMetres * globeHeightScale;
  return { globeHeightScale, globePeakMetres, globeOuterRadius };
}

export function globeRadiusAt(latitude,longitude,maps){
  const x=wrap(longitude/tau+.5,1)*maps.width-.5;
  const y=clamp((.5-latitude/Math.PI)*maps.height-.5,0,maps.height-1);
  const left=wrap(Math.floor(x),maps.width);
  const right=(left+1)%maps.width;
  const north=Math.floor(y)*maps.width;
  const south=Math.min(Math.floor(y)+1,maps.height-1)*maps.width;
  const fraction=x-Math.floor(x);
  const metres=mix(
    mix(maps.elevation[north+left],maps.elevation[north+right],fraction),
    mix(maps.elevation[south+left],maps.elevation[south+right],fraction),
    y-Math.floor(y)
  );
  return 1+Math.max(0,metres)*globeHeightScale;
}

export function cameraBasis(yaw,pitch) {
  const view = [cos(pitch)*cos(yaw),cos(pitch)*sin(yaw),sin(pitch)];
  const right = [-sin(yaw),cos(yaw),0];
  return {view,right,up:cross(view,right)};
}


// JS port of the single-sample march in panels-map.md §2.4 (stride 1). (u, v) is the image-plane
// position in the handoff's uv units (already scaled by the outer radius, so |(u, v)| < Ro is
// on the disc). basis = cameraBasis(yaw, pitch). Returns {depth, lat, lon} for the terrain hit
// or null for a miss.
const constantsCache = new WeakMap();
function cachedConstants(maps) {
  if (!constantsCache.has(maps)) constantsCache.set(maps, globeConstants(maps));
  return constantsCache.get(maps);
}

export function globeRay(u, v, basis, maps) {
  const { globeOuterRadius: Ro } = cachedConstants(maps);
  const s2 = u * u + v * v;
  if (s2 >= Ro * Ro) return null;
  const { view, right, up } = basis;
  const p = [0, 1, 2].map(i => u * right[i] + v * up[i]);
  let lat = 0, lon = 0;
  const under = d => {
    const x = p[0] + d * view[0], y = p[1] + d * view[1], z = p[2] + d * view[2];
    const r = Math.sqrt(s2 + d * d);
    lat = Math.asin(clamp(z / r, -1, 1));
    lon = Math.atan2(y, x);
    return r <= globeRadiusAt(lat, lon, maps) + 1e-7;
  };
  const near = Math.sqrt(Ro * Ro - s2);
  const far = s2 < 1 ? Math.sqrt(1 - s2) : -near;
  const stepSize = s2 < .88 ? .036 : .018;
  const steps = Math.max(4, Math.ceil((near - far) / stepSize));
  let above = near, below = null;
  for (let i = 1; i <= steps; i++) {
    const d = mix(near, far, i / steps);
    if (under(d)) { below = d; break; }
    above = d;
  }
  if (below === null) return null;
  for (let k = 0; k < 5; k++) {
    const m = .5 * (above + below);
    if (under(m)) below = m; else above = m;
  }
  under(below);
  return { depth: below, lat, lon };
}
