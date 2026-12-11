import { tau, rad, wrap, clamp, dot, cross, unit, alt, az } from "./maths.js";

export const tilt = 45 * rad;
export const eccentricity = .02;
export const spinLean = 2 * rad;
const leanCos = Math.cos(spinLean), leanSin = Math.sin(spinLean);
const orbitMinorRatio = Math.sqrt(1 - eccentricity ** 2);
export const solarYear = 365;
export const solarEccentricity = .20;
export const eclipseYear = 260;
export const earthHoursPerDay = 24;
const nodeRegression = 1 / eclipseYear - 1 / solarYear;
const rotationsRelativeToNode = 1 + 1 / eclipseYear;
const epochDeclination = -34.5 * rad;
export const epochLongitude = Math.asin(Math.sin(epochDeclination) / Math.sin(tilt));
const epochSpin = Math.atan2(Math.cos(tilt) * Math.sin(epochLongitude), Math.cos(epochLongitude));
const periapsis = epochSpin - Math.PI / 2;
const periCos = Math.cos(periapsis), periSin = Math.sin(periapsis);
export const sunRadius = .265 * rad;
export const giantRadius = 103700;
export const moonRadius = 6371;
export const distance = moonRadius + giantRadius / Math.sin(35 * rad);
export const noonOffset = .5;
export const calendarRound = 52 * solarYear;
export function locationFor(latitude, longitude, height=0) {
  const phi = latitude * rad;
  const lambda = longitude * rad;
  const sinP = Math.sin(phi), cosP = Math.cos(phi);
  const sinL = Math.sin(lambda), cosL = Math.cos(lambda);
  const east = [-sinL, cosL, 0];
  const north = [-sinP*cosL, -sinP*sinL, cosP];
  const zenith = [cosP*cosL, cosP*sinL, sinP];
  const local = vector => [dot(vector,east), dot(vector,north), dot(vector,zenith)];
  return {local, zenith, height};
}

export function meanSeasonLongitude(time) {
  return epochLongitude + tau * wrap((time - noonOffset) / eclipseYear, 1);
}

export function solarOrbitAt(time) {
  // The solar calendar opens at aphelion, halfway around the ellipse from perihelion.
  const mean = tau * wrap(.5 + (time - newYearTotality) / solarYear, 1);
  let eccentric = mean;
  for (let step = 0; step < 5; step++) {
    eccentric -= (eccentric - solarEccentricity * Math.sin(eccentric) - mean)
      / (1 - solarEccentricity * Math.cos(eccentric));
  }
  const anomaly = wrap(Math.atan2(Math.sqrt(1 - solarEccentricity ** 2) * Math.sin(eccentric),
    Math.cos(eccentric) - solarEccentricity), tau);
  const range = 1 - solarEccentricity * Math.cos(eccentric);
  return {
    anomaly, range, angularOffset: anomaly - mean,
    longitude: epochLongitude + tau * (newYearTotality - noonOffset) / solarYear + (anomaly - Math.PI),
    radius: Math.asin(Math.sin(sunRadius) / range), flux: 1 / range ** 2
  };
}

export function seasonalLongitude(time, solar = solarOrbitAt(time)) {
  return meanSeasonLongitude(time) + contactLongitude(solar.radius) - epochContact;
}

export function sunInOrbitPlane(longitude) {
  return [Math.cos(longitude), Math.cos(tilt) * Math.sin(longitude), Math.sin(tilt) * Math.sin(longitude)];
}

// Position from the giant to the moon, in units of the orbit’s semimajor axis.
export function orbitPoint(anomaly) {
  const x = Math.cos(anomaly) - eccentricity;
  const y = Math.sin(anomaly) * orbitMinorRatio;
  return [-periCos*x + periSin*y, -periSin*x - periCos*y, 0];
}

export function moonFrame(time) {
  const mean = tau * wrap((time - noonOffset) * rotationsRelativeToNode + .25, 1);
  let anomaly = mean;
  for (let step = 0; step < 3; step++) {
    anomaly -= (anomaly - eccentricity * Math.sin(anomaly) - mean) / (1 - eccentricity * Math.cos(anomaly));
  }
  const spin = mean + periapsis;
  const c = Math.cos(spin), s = Math.sin(spin);
  const toBody = ([x, y, z]) => {
    const equatorX = leanCos*x - leanSin*z;
    return [equatorX*c + y*s, y*c - equatorX*s, leanSin*x + leanCos*z];
  };
  const fromBody = ([x, y, z]) => {
    const equatorX = x*c - y*s;
    return [leanCos*equatorX + leanSin*z, x*s + y*c, -leanSin*equatorX + leanCos*z];
  };
  return {moon:orbitPoint(anomaly), toBody, fromBody};
}

// Returns the sun (Eschara) direction in body frame, not a star catalogue direction.
export function starAt(time, frame = moonFrame(time), solar = solarOrbitAt(time)) {
  return frame.toBody(sunInOrbitPlane(seasonalLongitude(time, solar)));
}

export function covered(separation, large, small) {
  if (separation >= large + small) return 0;
  if (separation <= large - small) return 1;
  const a = Math.acos(clamp((separation**2 + small**2 - large**2)/(2*separation*small), -1, 1));
  const b = Math.acos(clamp((separation**2 + large**2 - small**2)/(2*separation*large), -1, 1));
  return clamp((small**2*(a-Math.sin(a)*Math.cos(a)) + large**2*(b-Math.sin(b)*Math.cos(b)))/(Math.PI*small**2),0,1);
}

export function giantAt(frame, where) {
  const center = frame.toBody(frame.moon);
  const observerRadius=moonRadius+(where.height??0);
  const offset=center.map((value,i)=>-distance*value-observerRadius*where.zenith[i]);
  const range = Math.hypot(...offset);
  const giant = where.local(offset.map(value => value/range));
  const size = giantRadius/range;
  return {giant, size, radius:Math.asin(size)};
}

export function skyAt(time, where, frame = moonFrame(time)) {
  const {giant,size,radius} = giantAt(frame,where);
  const solar = solarOrbitAt(time);
  const sun = where.local(starAt(time,frame,solar));
  const alignment = clamp(dot(sun,giant),-1,1);
  const separation = Math.acos(alignment);
  return {sun, giant, size, radius, separation, solar, phase:(1-alignment)/2, coverage:covered(separation,radius,solar.radius)};
}

export const referenceSite = locationFor(0,0);
export const globalView = {local:vector => vector, zenith:[0,0,0]};

export function closestConjunction(time, where) {
  let low = time-.18;
  let high = time+.18;
  const edge = t => { const sky=skyAt(t,where); return sky.separation-sky.radius; };
  for (let step=0;step<25;step++) {
    const a = (2*low+high)/3;
    const b = (low+2*high)/3;
    if (edge(a) < edge(b)) high=b;
    else low=a;
  }
  return (low+high)/2;
}

const epochSunRadius = Math.asin(Math.sin(sunRadius) / (1 + solarEccentricity));

function firstSouthernTotality() {
  let outside = 0;
  let inside = noonOffset;
  for (let step = 0; step < 46; step++) {
    const time = (outside + inside) / 2;
    const frame = moonFrame(time);
    const {giant, radius} = giantAt(frame, referenceSite);
    const sun = referenceSite.local(frame.toBody(sunInOrbitPlane(meanSeasonLongitude(time))));
    if (dot(sun, giant) < Math.cos(radius - epochSunRadius)) outside = time;
    else inside = time;
  }
  return inside;
}
export const newYearTotality = firstSouthernTotality();
export const cycle = newYearTotality + calendarRound;
const contactFrame = moonFrame(newYearTotality);
const contactGiant = giantAt(contactFrame, referenceSite);
const contactU = dot(contactGiant.giant, referenceSite.local(contactFrame.toBody(sunInOrbitPlane(0))));
const contactV = dot(contactGiant.giant, referenceSite.local(contactFrame.toBody(sunInOrbitPlane(tau / 4))));
const contactCenter = Math.atan2(contactV, contactU);
const contactSide = Math.sign(Math.sin(meanSeasonLongitude(newYearTotality) - contactCenter));

// At the appointed contact the moon returns to this same orbital and rotational
// phase. Solve its Sun–Drakon separation for the Sun's current angular radius.
function contactLongitude(radius) {
  const alignment = Math.cos(contactGiant.radius - radius) / Math.hypot(contactU, contactV);
  return contactSide * Math.acos(clamp(alignment, -1, 1));
}
const epochContact = contactLongitude(epochSunRadius);

export function nodeAngles(time, solar) {
  const mean = -tau * wrap((time - noonOffset) * nodeRegression, 1);
  const wobble = solar.angularOffset - (contactLongitude(solar.radius) - epochContact);
  return {actual:mean + wobble, wobble};
}

export function visibleNear(conjunction, where) {
  const middle = closestConjunction(conjunction, where);
  if (skyAt(middle,where).coverage<=0) return null;
  let best = null;
  let score = -Infinity;
  for (let index=-45;index<=45;index++) {
    const time = middle+index*.003;
    const reading = skyAt(time,where);
    if (reading.coverage < .001 || alt(reading.sun) <= -reading.solar.radius) continue;
    const rank = reading.coverage*clamp((alt(reading.sun)+reading.solar.radius)/(2*reading.solar.radius),0,1) - Math.abs(index)*.000001;
    if (rank > score) { score=rank; best=time; }
  }
  return best;
}
export function eclipseSeasons(year) {
  const start = newYearTotality + year * solarYear;
  const seasons = [];
  const threshold = Math.asin((giantRadius+moonRadius)/(distance*(1-eccentricity)));
  let bandStart = null;
  for (let i=0; i<=solarYear; i++) {
    const solar = solarOrbitAt(start + i);
    const inSeason = Math.abs(Math.sin(tilt) * Math.sin(seasonalLongitude(start + i, solar))) <= Math.sin(threshold + solar.radius);
    if (inSeason && bandStart===null) bandStart=i;
    if (bandStart!==null && (!inSeason || i===solarYear)) {
      seasons.push([year * solarYear + bandStart,year * solarYear + i]);
      bandStart=null;
    }
  }
  return seasons;
}

export function eclipseEvents(year, where) {
  const start = newYearTotality + year * solarYear;
  const end = start + solarYear;
  const events = [];
  for (let guess=Math.floor(start)+noonOffset; guess<end+.18; guess++) {
    const t = closestConjunction(guess,globalView);
    const alignment = skyAt(t,globalView);
    const moonDisc = Math.asin(moonRadius*alignment.size/giantRadius);
    if (t<start-.0001 || t>=end || alignment.separation>alignment.radius+moonDisc+alignment.solar.radius) continue;
    // best: the civil day of the best view from `where` (visibleNear), or null when it can't be seen from there.
    const best = visibleNear(guess,where);
    events.push({day:Math.max(t,start)-newYearTotality, visible:best!==null, best:best===null?null:best-newYearTotality});
  }
  return events;
}
