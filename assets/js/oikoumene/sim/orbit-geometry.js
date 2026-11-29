// Orbit geometry and the surface lighting state. Ported verbatim from
// docs/reference/oikoumene/world-that-was.html (lines 1464–1481 and 2445–2464). Changes: module
// boundaries (imports/exports) and the `export` keyword. Pure: no DOM, no clocks.
import { clamp } from "./maths.js"
import { tilt, nodeAngles, moonFrame, solarOrbitAt, moonRadius, giantRadius, covered } from "./core.js"
import { drakonAxes } from "./weather.js"

const sin = Math.sin, cos = Math.cos

export const globeStates = ["night","daylight","partial eclipse","total eclipse"];

export function orbitGeometry(time, solar = solarOrbitAt(time)) {
  const nodes = nodeAngles(time, solar);
  const frame = moonFrame(time);
  const ct = cos(tilt), st = sin(tilt);
  const rotatePlane = node => {
    const cn = cos(node), sn = sin(node);
    return ([x, y, z]) => {
      const inPlane = y * ct + z * st;
      return [x * cn - inPlane * sn, x * sn + inPlane * cn, -y * st + z * ct];
    };
  };
  const toSolarPlane = rotatePlane(nodes.actual);
  return {
    solar, nodes, toSolarPlane, drakonAxes:drakonAxes(frame,toSolarPlane),
    toSurfaceFrame: vector => toSolarPlane(frame.fromBody(vector)),
    moon: toSolarPlane(frame.moon)
  };
}

export function surfaceLight(nx,ny,nz,sun,giant,radius, sineRadius) {
  if (nx*sun[0]+ny*sun[1]+nz*sun[2] <= -sineRadius) return 0;
  const gx=giant[0]-moonRadius*nx;
  const gy=giant[1]-moonRadius*ny;
  const gz=giant[2]-moonRadius*nz;
  const range2=gx*gx+gy*gy+gz*gz;
  const towardSun=gx*sun[0]+gy*sun[1]+gz*sun[2];
  if(towardSun<=0) return 1;
  const range=Math.sqrt(range2);
  // Only evaluate angular radii in the narrow penumbra.
  const edge2=range2-towardSun*towardSun;
  const margin=range*sineRadius;
  if(edge2<(giantRadius-margin)**2) return 3;
  if(edge2>(giantRadius+margin)**2) return 1;
  const separation=Math.acos(clamp(towardSun/range,-1,1));
  const cover=covered(separation,Math.asin(giantRadius/range),radius);
  return cover>=.999 ? 3 : cover>.001 ? 2 : 1;
}
