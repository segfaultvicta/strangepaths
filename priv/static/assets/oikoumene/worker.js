(() => {
  var __defProp = Object.defineProperty;
  var __defProps = Object.defineProperties;
  var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
  var __getOwnPropSymbols = Object.getOwnPropertySymbols;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __propIsEnum = Object.prototype.propertyIsEnumerable;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __spreadValues = (a, b) => {
    for (var prop in b || (b = {}))
      if (__hasOwnProp.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    if (__getOwnPropSymbols)
      for (var prop of __getOwnPropSymbols(b)) {
        if (__propIsEnum.call(b, prop))
          __defNormalProp(a, prop, b[prop]);
      }
    return a;
  };
  var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));

  // js/oikoumene/sim/maths.js
  var tau = 2 * Math.PI;
  var rad = Math.PI / 180;
  var wrap = (number, limit) => (number % limit + limit) % limit;
  var clamp = (number, min, max) => Math.max(min, Math.min(max, number));
  var dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  var unit = (vector) => {
    const length = Math.hypot(...vector);
    return vector.map((value) => value / length);
  };
  var alt = (direction) => Math.asin(clamp(direction[2], -1, 1));
  var smooth = (a, b, value) => {
    const x = clamp((value - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  };
  var mix = (a, b, f) => a + (b - a) * f;
  var hash = (x, y) => {
    let value = Math.imul(x, 374761393) + Math.imul(y, 668265263);
    value = Math.imul(value ^ value >>> 13, 1274126177);
    return ((value ^ value >>> 16) >>> 0) / 4294967296;
  };
  function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y);
    const u = x - i, v = y - j;
    const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b);
  }
  function cloud(x, y) {
    return 0.59 * noise(x, y) + 0.27 * noise(x * 2.07, y * 2.07) + 0.1 * noise(x * 4.15, y * 4.15) + 0.04 * noise(x * 8.2, y * 8.2);
  }

  // js/oikoumene/sim/core.js
  var tilt = 45 * rad;
  var eccentricity = 0.02;
  var spinLean = 2 * rad;
  var leanCos = Math.cos(spinLean);
  var leanSin = Math.sin(spinLean);
  var orbitMinorRatio = Math.sqrt(1 - eccentricity ** 2);
  var solarYear = 365;
  var solarEccentricity = 0.2;
  var eclipseYear = 260;
  var nodeRegression = 1 / eclipseYear - 1 / solarYear;
  var rotationsRelativeToNode = 1 + 1 / eclipseYear;
  var epochDeclination = -34.5 * rad;
  var epochLongitude = Math.asin(Math.sin(epochDeclination) / Math.sin(tilt));
  var epochSpin = Math.atan2(Math.cos(tilt) * Math.sin(epochLongitude), Math.cos(epochLongitude));
  var periapsis = epochSpin - Math.PI / 2;
  var periCos = Math.cos(periapsis);
  var periSin = Math.sin(periapsis);
  var sunRadius = 0.265 * rad;
  var giantRadius = 103700;
  var moonRadius = 6371;
  var distance = moonRadius + giantRadius / Math.sin(35 * rad);
  var noonOffset = 0.5;
  var calendarRound = 52 * solarYear;
  function locationFor(latitude, longitude, height = 0) {
    const phi = latitude * rad;
    const lambda = longitude * rad;
    const sinP = Math.sin(phi), cosP = Math.cos(phi);
    const sinL = Math.sin(lambda), cosL = Math.cos(lambda);
    const east = [-sinL, cosL, 0];
    const north = [-sinP * cosL, -sinP * sinL, cosP];
    const zenith = [cosP * cosL, cosP * sinL, sinP];
    const local = (vector) => [dot(vector, east), dot(vector, north), dot(vector, zenith)];
    return { local, zenith, height };
  }
  function meanSeasonLongitude(time) {
    return epochLongitude + tau * wrap((time - noonOffset) / eclipseYear, 1);
  }
  function solarOrbitAt(time) {
    const mean = tau * wrap(0.5 + (time - newYearTotality) / solarYear, 1);
    let eccentric = mean;
    for (let step = 0; step < 5; step++) {
      eccentric -= (eccentric - solarEccentricity * Math.sin(eccentric) - mean) / (1 - solarEccentricity * Math.cos(eccentric));
    }
    const anomaly = wrap(Math.atan2(Math.sqrt(1 - solarEccentricity ** 2) * Math.sin(eccentric), Math.cos(eccentric) - solarEccentricity), tau);
    const range = 1 - solarEccentricity * Math.cos(eccentric);
    return {
      anomaly,
      range,
      angularOffset: anomaly - mean,
      longitude: epochLongitude + tau * (newYearTotality - noonOffset) / solarYear + (anomaly - Math.PI),
      radius: Math.asin(Math.sin(sunRadius) / range),
      flux: 1 / range ** 2
    };
  }
  function seasonalLongitude(time, solar = solarOrbitAt(time)) {
    return meanSeasonLongitude(time) + contactLongitude(solar.radius) - epochContact;
  }
  function sunInOrbitPlane(longitude) {
    return [Math.cos(longitude), Math.cos(tilt) * Math.sin(longitude), Math.sin(tilt) * Math.sin(longitude)];
  }
  function orbitPoint(anomaly) {
    const x = Math.cos(anomaly) - eccentricity;
    const y = Math.sin(anomaly) * orbitMinorRatio;
    return [-periCos * x + periSin * y, -periSin * x - periCos * y, 0];
  }
  function moonFrame(time) {
    const mean = tau * wrap((time - noonOffset) * rotationsRelativeToNode + 0.25, 1);
    let anomaly = mean;
    for (let step = 0; step < 3; step++) {
      anomaly -= (anomaly - eccentricity * Math.sin(anomaly) - mean) / (1 - eccentricity * Math.cos(anomaly));
    }
    const spin = mean + periapsis;
    const c = Math.cos(spin), s = Math.sin(spin);
    const toBody = ([x, y, z]) => {
      const equatorX = leanCos * x - leanSin * z;
      return [equatorX * c + y * s, y * c - equatorX * s, leanSin * x + leanCos * z];
    };
    const fromBody = ([x, y, z]) => {
      const equatorX = x * c - y * s;
      return [leanCos * equatorX + leanSin * z, x * s + y * c, -leanSin * equatorX + leanCos * z];
    };
    return { moon: orbitPoint(anomaly), toBody, fromBody };
  }
  function starAt(time, frame = moonFrame(time), solar = solarOrbitAt(time)) {
    return frame.toBody(sunInOrbitPlane(seasonalLongitude(time, solar)));
  }
  function covered(separation, large, small) {
    if (separation >= large + small)
      return 0;
    if (separation <= large - small)
      return 1;
    const a = Math.acos(clamp((separation ** 2 + small ** 2 - large ** 2) / (2 * separation * small), -1, 1));
    const b = Math.acos(clamp((separation ** 2 + large ** 2 - small ** 2) / (2 * separation * large), -1, 1));
    return clamp((small ** 2 * (a - Math.sin(a) * Math.cos(a)) + large ** 2 * (b - Math.sin(b) * Math.cos(b))) / (Math.PI * small ** 2), 0, 1);
  }
  function giantAt(frame, where) {
    var _a2;
    const center = frame.toBody(frame.moon);
    const observerRadius = moonRadius + ((_a2 = where.height) != null ? _a2 : 0);
    const offset = center.map((value, i) => -distance * value - observerRadius * where.zenith[i]);
    const range = Math.hypot(...offset);
    const giant = where.local(offset.map((value) => value / range));
    const size = giantRadius / range;
    return { giant, size, radius: Math.asin(size) };
  }
  function skyAt(time, where, frame = moonFrame(time)) {
    const { giant, size, radius } = giantAt(frame, where);
    const solar = solarOrbitAt(time);
    const sun = where.local(starAt(time, frame, solar));
    const alignment = clamp(dot(sun, giant), -1, 1);
    const separation = Math.acos(alignment);
    return { sun, giant, size, radius, separation, solar, phase: (1 - alignment) / 2, coverage: covered(separation, radius, solar.radius) };
  }
  var referenceSite = locationFor(0, 0);
  var globalView = { local: (vector) => vector, zenith: [0, 0, 0] };
  function closestConjunction(time, where) {
    let low = time - 0.18;
    let high = time + 0.18;
    const edge = (t) => {
      const sky = skyAt(t, where);
      return sky.separation - sky.radius;
    };
    for (let step = 0; step < 25; step++) {
      const a = (2 * low + high) / 3;
      const b = (low + 2 * high) / 3;
      if (edge(a) < edge(b))
        high = b;
      else
        low = a;
    }
    return (low + high) / 2;
  }
  var epochSunRadius = Math.asin(Math.sin(sunRadius) / (1 + solarEccentricity));
  function firstSouthernTotality() {
    let outside = 0;
    let inside2 = noonOffset;
    for (let step = 0; step < 46; step++) {
      const time = (outside + inside2) / 2;
      const frame = moonFrame(time);
      const { giant, radius } = giantAt(frame, referenceSite);
      const sun = referenceSite.local(frame.toBody(sunInOrbitPlane(meanSeasonLongitude(time))));
      if (dot(sun, giant) < Math.cos(radius - epochSunRadius))
        outside = time;
      else
        inside2 = time;
    }
    return inside2;
  }
  var newYearTotality = firstSouthernTotality();
  var cycle = newYearTotality + calendarRound;
  var contactFrame = moonFrame(newYearTotality);
  var contactGiant = giantAt(contactFrame, referenceSite);
  var contactU = dot(contactGiant.giant, referenceSite.local(contactFrame.toBody(sunInOrbitPlane(0))));
  var contactV = dot(contactGiant.giant, referenceSite.local(contactFrame.toBody(sunInOrbitPlane(tau / 4))));
  var contactCenter = Math.atan2(contactV, contactU);
  var contactSide = Math.sign(Math.sin(meanSeasonLongitude(newYearTotality) - contactCenter));
  function contactLongitude(radius) {
    const alignment = Math.cos(contactGiant.radius - radius) / Math.hypot(contactU, contactV);
    return contactSide * Math.acos(clamp(alignment, -1, 1));
  }
  var epochContact = contactLongitude(epochSunRadius);
  function visibleNear(conjunction, where) {
    const middle = closestConjunction(conjunction, where);
    if (skyAt(middle, where).coverage <= 0)
      return null;
    let best = null;
    let score = -Infinity;
    for (let index = -45; index <= 45; index++) {
      const time = middle + index * 3e-3;
      const reading = skyAt(time, where);
      if (reading.coverage < 1e-3 || alt(reading.sun) <= -reading.solar.radius)
        continue;
      const rank = reading.coverage * clamp((alt(reading.sun) + reading.solar.radius) / (2 * reading.solar.radius), 0, 1) - Math.abs(index) * 1e-6;
      if (rank > score) {
        score = rank;
        best = time;
      }
    }
    return best;
  }
  function eclipseEvents(year, where) {
    const start = newYearTotality + year * solarYear;
    const end = start + solarYear;
    const events = [];
    for (let guess = Math.floor(start) + noonOffset; guess < end + 0.18; guess++) {
      const t = closestConjunction(guess, globalView);
      const alignment = skyAt(t, globalView);
      const moonDisc = Math.asin(moonRadius * alignment.size / giantRadius);
      if (t < start - 1e-4 || t >= end || alignment.separation > alignment.radius + moonDisc + alignment.solar.radius)
        continue;
      events.push({ day: Math.max(t, start) - newYearTotality, visible: visibleNear(guess, where) !== null });
    }
    return events;
  }

  // js/oikoumene/sim/sites.js
  var theoriaSummit = { lat: -22.125, lon: 125.125 };
  var groundReliefScale = 1.62;
  var sites = {
    near: { name: "Synydron", lat: -6.25, lon: 5.9, azimuth: 174, elevation: 24 },
    pole: { name: "Telesterion", lat: 90, lon: 0, azimuth: 173, elevation: 11 },
    alsos: { name: "Alsos Machedatos", lat: -15, lon: 103, azimuth: 72, elevation: 5 },
    rim: __spreadProps(__spreadValues({ name: "Theoria Hypsiste" }, theoriaSummit), { azimuth: 250, elevation: -7 }),
    far: { name: "Teratourgeion", lat: -12.1, lon: -160.8, azimuth: 344, elevation: 4 }
  };
  var surfaceTerrainStyles = {
    near: { compression: 6.8, start: 0.85, end: 10, base: 0.3, exaggeration: 2.3, roughness: 0.65, stone: [106, 100, 79] },
    pole: {
      compression: 3,
      start: 12,
      end: 73,
      base: 0.7,
      exaggeration: 1.2,
      roughness: 0.15,
      stone: [69, 103, 79],
      reliefScale: 1,
      canopyRelief: false,
      hummocks: false
    },
    alsos: {
      compression: 14,
      start: 5,
      end: 35,
      base: 0.6,
      exaggeration: 2.1,
      roughness: 0.15,
      stone: null,
      reliefScale: 1,
      canopyRelief: false,
      hills: { height: 0.26, width: 3.2, reach: 45, knoll: 0.45, gullies: 0.25 },
      maxDistance: 100,
      curvature: -4,
      mountains: { from: 0.8, lift: 8, near: 15, far: 35, ridges: 1 },
      theoria: { bearing: 112, range: 82, radius: 14, height: 14, crestLow: 0.45, crestSpan: 70 },
      snow: { line: 2.4, full: 2.55 },
      forest: { treeline: 1.7, fade: 0.4, tops: { height: 0.024, from: 0.25, full: 0.7 } }
    },
    rim: {
      compression: 22,
      start: 8,
      end: 40,
      base: 1.2,
      exaggeration: 4.9,
      roughness: 1,
      stone: null,
      maxDistance: 160,
      curvature: -2,
      mountains: { from: 2, lift: 1.5, near: 20, far: 45, ridges: 0.35 },
      farRelief: { from: 25, to: 80, scale: 0.5, blur: 2.5, blurFrom: 60, blurTo: 130 },
      clouds: { below: 50, amplitude: 3, size: 9, towers: 0, gaps: 0.36, haze: [8, 0.25, 0.7] },
      plume: { bearing: 96, height: 10, base: 0.8, top: 3, lean: 2.5 },
      farRing: { from: 3500, to: 6500, rotate: 15, tint: { from: 60, to: 140, edge: 20, colour: [158, 86, 50], amount: 0.7 } },
      summit: {
        fall: 1.5,
        scale: 3,
        cliff: 0.25,
        spurs: 0.3,
        outTo: 30,
        crag: 0.25,
        steps: 0.6,
        towers: 0.35,
        snowDepth: 4,
        ridge: { bearing: 60, join: 38, peaks: 0.3, crags: 0.12, towers: 0.4, rough: 0.08, width: 0.85, wander: 2.5, prominence: 0.6, drop: 0.7 }
      },
      snow: { line: 0, full: 0.15, slope: [0.62, 0.85], farEase: 0.45, farAt: [15, 50] }
    },
    far: { compression: 7.4, start: 6, end: 24, base: 2.1, exaggeration: 6, roughness: 1.5, stone: [132, 94, 85] }
  };

  // js/oikoumene/sim/shrine.js
  var EYE_KM = 172e-5;
  var TOWER = {
    floorKm: 0.018,
    floorThicknessKm: 9e-4,
    floorBevelKm: 8e-4,
    floorBevelDropKm: 35e-5,
    galleryApothemKm: 26e-4,
    parapetApothemKm: 235e-5,
    parapetHeightKm: 11e-4,
    parapet: false,
    corbelApothemKm: 21e-4,
    corbelHeightKm: 6e-4,
    shaftApothemKm: 16e-4,
    plinthApothemKm: 26e-4,
    plinthHeightKm: 12e-4,
    sinkKm: 1e-3,
    roseRadiusKm: 16e-4,
    eyeAtCentre: true,
    eyeToParapetKm: 6e-4
  };
  var ALSOS_TOWER = __spreadProps(__spreadValues({}, TOWER), {
    floorKm: 0.07,
    nightLight: 0.07,
    corbelApothemKm: 22e-4,
    shaftApothemKm: 18e-4,
    plinthApothemKm: 3e-3,
    plinthHeightKm: 18e-4
  });
  var TOWERS = { pole: TOWER, alsos: ALSOS_TOWER, rim: TOWER };
  var towerFor = (key) => {
    var _a2;
    return (_a2 = TOWERS[key]) != null ? _a2 : null;
  };
  var AXES = [0, 1, 2, 3].map((k) => [Math.cos(k * Math.PI / 4), Math.sin(k * Math.PI / 4)]);
  var eyeAboveGroundKm = (key) => {
    var _a2, _b2;
    return ((_b2 = (_a2 = towerFor(key)) == null ? void 0 : _a2.floorKm) != null ? _b2 : 0) + EYE_KM;
  };

  // js/oikoumene/sim/terrain.js
  var sin = Math.sin;
  var cos = Math.cos;
  var exp = Math.exp;
  var POLAR_ROWS = 4;
  var POLAR_BLEND = [1.5, 3.5];
  function polarMeans(maps2) {
    const rows = [];
    for (let row = 0; row < POLAR_ROWS; row++) {
      let height = 0;
      const colour = [0, 0, 0];
      for (let col = 0; col < maps2.width; col++) {
        const i = row * maps2.width + col;
        height += maps2.elevation[i];
        for (let channel = 0; channel < 3; channel++)
          colour[channel] += maps2.colors[i * 4 + channel];
      }
      rows.push({ height: height / maps2.width, colour: colour.map((value) => value / maps2.width) });
    }
    return rows;
  }
  function makeTerrainSampler(key, maps2) {
    const observer = sites[key];
    const style = surfaceTerrainStyles[key];
    const polar = key === "pole" ? polarMeans(maps2) : null;
    const latitude = observer.lat * rad, longitude = observer.lon * rad;
    const zenith = [cos(latitude) * cos(longitude), cos(latitude) * sin(longitude), sin(latitude)];
    const eastward = [-sin(longitude), cos(longitude), 0];
    const northward = [-sin(latitude) * cos(longitude), -sin(latitude) * sin(longitude), cos(latitude)];
    let summitTop = null;
    let rangeTop = null;
    const sampler = (east, north) => {
      var _a2, _b2, _c, _d;
      const range = Math.hypot(east, north);
      const distanceScale = 1 + style.compression * smooth(style.start, style.end, range);
      const azimuthRadius = range * distanceScale / moonRadius;
      const arc = range === 0 ? 0 : sin(azimuthRadius) / range;
      const base = cos(azimuthRadius);
      const globeX = base * zenith[0] + arc * (east * eastward[0] + north * northward[0]);
      const globeY = base * zenith[1] + arc * (east * eastward[1] + north * northward[1]);
      const globeZ = base * zenith[2] + arc * north * northward[2];
      const x = wrap(Math.atan2(globeY, globeX) / tau + 0.5, 1) * maps2.width - 0.5;
      const y = clamp((0.5 - Math.asin(clamp(globeZ, -1, 1)) / Math.PI) * maps2.height - 0.5, 0, maps2.height - 1);
      const col = wrap(Math.floor(x), maps2.width), next = (col + 1) % maps2.width;
      const row = Math.floor(y) * maps2.width, lower = Math.min(maps2.height - 1, Math.floor(y) + 1) * maps2.width;
      const u = x - Math.floor(x), v = y - Math.floor(y);
      let regionalHeight = mix(mix(maps2.elevation[row + col], maps2.elevation[row + next], u), mix(maps2.elevation[lower + col], maps2.elevation[lower + next], u), v) / 1e3;
      const far = style.farRelief;
      if (far == null ? void 0 : far.blur) {
        const radius = far.blur * smooth(far.blurFrom, far.blurTo, range);
        if (radius > 0.05) {
          const at = (px, py) => {
            const c = wrap(Math.floor(px), maps2.width), c1 = (c + 1) % maps2.width;
            const qy = clamp(py, 0, maps2.height - 1), r0 = Math.floor(qy) * maps2.width, r1 = Math.min(maps2.height - 1, Math.floor(qy) + 1) * maps2.width;
            const fu = px - Math.floor(px), fv = qy - Math.floor(qy);
            return mix(mix(maps2.elevation[r0 + c], maps2.elevation[r0 + c1], fu), mix(maps2.elevation[r1 + c], maps2.elevation[r1 + c1], fu), fv) / 1e3;
          };
          regionalHeight = (2 * regionalHeight + at(x + radius, y) + at(x - radius, y) + at(x, y + radius) + at(x, y - radius) + at(x + radius * 0.7, y + radius * 0.7) + at(x - radius * 0.7, y - radius * 0.7)) / 8;
        }
      }
      let polarWeight = 0, polarColour = null;
      if (polar && y < POLAR_BLEND[1]) {
        const r0 = Math.min(POLAR_ROWS - 1, Math.floor(y)), r1 = Math.min(POLAR_ROWS - 1, r0 + 1), f = y - Math.floor(y);
        polarWeight = 1 - smooth(POLAR_BLEND[0], POLAR_BLEND[1], y);
        regionalHeight = mix(regionalHeight, mix(polar[r0].height, polar[r1].height, f) / 1e3, polarWeight);
        polarColour = [0, 1, 2].map((channel) => mix(polar[r0].colour[channel], polar[r1].colour[channel], f));
      }
      const exaggeration = style.exaggeration * ((far == null ? void 0 : far.scale) !== void 0 ? mix(1, far.scale, smooth(far.from, far.to, range)) : 1);
      let uplift = exaggeration * Math.max(0, regionalHeight - style.base) * smooth(style.base, style.base + 2.4, regionalHeight);
      if (style.mountains && regionalHeight > style.mountains.from) {
        const { from, lift, near, far: far2, ridges = 0 } = style.mountains;
        let shape = 1;
        if (ridges) {
          const broad = 1 - Math.abs(2 * noise(east / 3.1 + 71, north / 3.1 - 29) - 1);
          const fine = 1 - Math.abs(2 * noise(east / 1.1 - 13, north / 1.1 + 57) - 1);
          shape = mix(1, 0.35 + 1.1 * broad * broad * (0.6 + 0.4 * fine), ridges);
        }
        let toward = 1;
        if (style.theoria) {
          const off = Math.abs(((Math.atan2(east, north) / rad - style.theoria.bearing) % 360 + 540) % 360 - 180);
          toward = mix(style.theoria.crestLow, 1, 1 - smooth(0, style.theoria.crestSpan, off));
        }
        uplift += lift * (regionalHeight - from) * smooth(near, far2, range) * shape * toward;
      }
      let snowLift = 0;
      if (style.theoria) {
        const { bearing, range: at, radius, height: peak } = style.theoria;
        const b = bearing * rad;
        const dx = east - at * sin(b), dy = north - at * cos(b);
        const d = Math.hypot(dx, dy) / radius;
        if (d < 1) {
          const around = Math.atan2(dx, dy) + 0.9 * (noise(d * 2.3 + 3, 7) - 0.5);
          const arete = 1 - Math.abs(2 * noise(Math.cos(around) * 1.3 + d * 2.6 + 5, Math.sin(around) * 1.3 - d * 2.1 - 8) - 1);
          const rough = noise(dx / 1.6 + 9, dy / 1.6 - 4);
          const cone = (1 - d) ** 1.6;
          uplift += peak * cone * (0.72 + 0.38 * arete * arete * smooth(0.08, 0.35, d) + 0.12 * (rough - 0.5) + 0.3 * (1 - smooth(0, 0.15, d)));
          snowLift = Math.max(snowLift, (peak * 0.4 + 1.2 * (noise(dx / 2.5 - 6, dy / 2.5 + 2) - 0.5)) * (1 - smooth(0.8, 1, d)));
        }
      }
      const detailWeight = (1 - smooth(1.1, 9, range)) * smooth(0.025, 0.12, regionalHeight);
      let relief = 0, tint = 0;
      if (detailWeight > 0) {
        const along = east * 0.84 + north * 0.54;
        const across = north * 0.84 - east * 0.54;
        const rolling = noise(along * 0.52 + 16, across * 0.96 + 4);
        const hollows = noise(along * 2.3 + rolling * 0.65 + 9, across * 0.93 - 13);
        const rock2 = noise(along * 17 + 4, across * 10.3 + hollows * 1.3 - 2);
        const crevices = noise(along * 94 - 6, across * 76 + 8);
        const close = 1 - smooth(0.035, 0.18, range);
        const broken = noise(along * 290 + 7, across * 205 + crevices * 0.8);
        const grit = noise(along * 860 + 3, across * 710 - 4);
        relief = style.roughness * detailWeight * ((rolling - 0.5) * 0.03 + (hollows - 0.5) * 0.012 + (rock2 - 0.5) * 26e-4 + (crevices - 0.5) * 65e-5 * (1 - smooth(0.2, 1.2, range)) + close * ((broken - 0.5) * 72e-5 + (grit - 0.5) * 18e-5));
        tint = detailWeight * ((rolling - 0.5) * 13 + (hollows - 0.5) * 9 + (rock2 - 0.5) * 15 + (crevices - 0.5) * 6 + close * ((broken - 0.5) * 22 + (grit - 0.5) * 12));
        if (key === "pole" && style.hummocks !== false) {
          relief += detailWeight * 7e-3 * smooth(0.38, 0.74, rolling * 0.43 + hollows * 0.57);
        }
      }
      if (key === "far" && regionalHeight > 0 && range < 65) {
        const ridges = cloud(east * 0.12 + 27, north * 0.24 - 13);
        const seams = noise(east * 0.77 + ridges * 0.9, north * 0.62 + 14);
        const ash = (1 - smooth(40, 65, range)) * smooth(0.4, 2.1, regionalHeight);
        relief += ash * ((ridges - 0.5) * 0.075 + (seams - 0.5) * 0.018);
        tint += ash * ((ridges - 0.5) * 22 + (seams - 0.5) * 11);
      }
      let valley = 0;
      if (style.hills && regionalHeight > 0) {
        const { height: hillHeight, width: hillWidth, reach, knoll: rise = 0 } = style.hills;
        const fade = (1 - smooth(reach * 0.6, reach, range)) * smooth(0.02, 0.12, regionalHeight);
        if (fade > 0) {
          const swell = noise(east / hillWidth + 41, north / hillWidth - 17);
          const bump = noise(east / (hillWidth * 0.38) - 8, north / (hillWidth * 0.38) + 23);
          const shape = clamp((swell * 0.75 + bump * 0.25 - 0.5) * 2.4 + 0.5, 0, 1);
          const rounded = shape * shape * (3 - 2 * shape);
          relief += fade * hillHeight * (rounded - 0.5);
          if (style.hills.gullies) {
            const e = 0.05;
            const fall = [noise((east + e) / hillWidth + 41, north / hillWidth - 17) - swell, noise(east / hillWidth + 41, (north + e) / hillWidth - 17) - swell];
            const length = Math.hypot(fall[0], fall[1]) || 1;
            const dx = fall[0] / length, dy = fall[1] / length;
            const across = (east * -dy + north * dx) / 0.5, down = (east * dx + north * dy) / 2.2;
            const crease = 1 - Math.abs(2 * noise(across + 5, down - 3) - 1);
            const slope = 4 * rounded * (1 - rounded) * smooth(0.4, 1.2, range);
            relief -= fade * hillHeight * style.hills.gullies * slope * (crease ** 3 - 0.15);
            relief += fade * hillHeight * 0.03 * slope * Math.sin(rounded * Math.PI * 7);
          }
          valley = fade * (1 - smooth(0.18, 0.5, rounded));
        }
        if (rise)
          relief += hillHeight * rise * Math.exp(-((range / 0.9) ** 2));
      }
      let canopy = 0;
      if (style.forest) {
        if (regionalHeight > 0)
          canopy = 1 - smooth(style.forest.treeline, style.forest.treeline + style.forest.fade, regionalHeight + uplift + relief);
        if (style.forest.tops && canopy > 0) {
          const { height: topHeight, from, full } = style.forest.tops;
          const stands = noise(east / 0.3 + 5, north / 0.3 - 2);
          const lumps = noise(east / 0.016 + 3, north / 0.016 - 9);
          relief += canopy * smooth(from, full, range) * topHeight * (0.7 + 0.4 * stands + 0.5 * (lumps - 0.5));
        }
      } else if ((key === "pole" || key === "alsos") && regionalHeight > 0 && range < 8) {
        const gladeBearing = observer.azimuth * rad;
        const along = east * sin(gladeBearing) + north * cos(gladeBearing);
        const across = east * cos(gladeBearing) - north * sin(gladeBearing);
        const boundary = across + 0.015 * (noise(along * 12 + 7, 3) - 0.5);
        const clearing = smooth(0.014, 0.052, Math.abs(boundary));
        const opening = along > 0 ? mix(key === "alsos" ? 0.08 : 0.22, 1, clearing) : 1;
        const density = smooth(0.024, 0.061, range) * opening * (1 - smooth(4, 8, range));
        if (density > 0) {
          const patch = noise(east * 13 + 1, north * 11 - 4);
          const crown = noise(east * 136 + 77 + patch, north * 147 - 51);
          const clustered = smooth(0.22, 0.77, patch * 0.35 + crown * 0.65);
          canopy = density * clustered;
          if (style.canopyRelief !== false)
            relief += (key === "alsos" ? 8e-3 + 0.013 * patch : 0.012 + 0.015 * patch) * canopy;
        }
      }
      if (key === "rim" && range < 12) {
        const shoulder = 0.078 * (1 - exp(-range / 0.5)) * (1 - smooth(3, 12, range));
        relief = relief * smooth(0.012, 0.11, range) - shoulder;
      }
      let rock = 0;
      if (style.summit) {
        const { fall, scale, cliff, spurs, outTo } = style.summit;
        const out = Math.max(0, range - 8e-3);
        const drop = (fall * (1 - exp(-out / scale)) + cliff * (1 - exp(-out / 0.3))) * (1 - smooth(outTo * 0.5, outTo, range));
        const bearing = Math.atan2(east, north) + 0.5 * (noise(range * 0.12 + 3, 7) - 0.5);
        const n = noise(Math.cos(bearing) * 2 + range * 0.04 + 5, Math.sin(bearing) * 2 - 8);
        const spur = (1 - (2 * n - 1) ** 2) ** 3;
        let ground = -drop * (1 - spurs * spur * smooth(0.05, 0.6, range)) + drop * 0.05 * (noise(east / 0.9 + 9, north / 0.9 - 4) - 0.5);
        relief += ground;
        rock = 1;
        if (summitTop !== null && style.snow)
          snowLift = summitTop - style.summit.snowDepth + 0.25 * (noise(east / 1.7 - 6, north / 1.7 + 2) - 0.5) * 2 - style.snow.line - (rangeTop !== null && style.summit.ridge ? (summitTop - rangeTop) * smooth(0, style.summit.ridge.join, range) : 0);
      }
      let height = ((_a2 = style.reliefScale) != null ? _a2 : groundReliefScale) * Math.max(0, regionalHeight + uplift + relief);
      const ridge = (_b2 = style.summit) == null ? void 0 : _b2.ridge;
      let crestWeight = 0;
      let bare = 0;
      if (ridge && rangeTop !== null) {
        const b = ridge.bearing * rad;
        const along = east * sin(b) + north * cos(b), across = east * cos(b) - north * sin(b);
        if (along > -0.3) {
          const wobble = across - ridge.wander * (noise(along / 9 + 3, 4) - 0.5) * Math.min(1, Math.max(0, along) / 6);
          const width = ridge.width * (0.8 + along / 8);
          const rib = noise(along / 0.3 + 8, Math.abs(wobble) / 1.5 - 3);
          const reachOut = 1.6 * width * (0.7 + 0.6 * rib);
          const flank = Math.max(0, 1 - Math.hypot(wobble, width * 0.1) / reachOut) ** 1.4 * (1 - smooth(ridge.join, ridge.join * 1.5, along)) * smooth(-0.3, 1, along);
          const f = smooth(0, ridge.join, along);
          const fall = summitTop - rangeTop;
          const peaks = 1 - (2 * noise(along / 3.4 + 7, -2) - 1) ** 2;
          const crags = 0.6 * (noise(along / 1.1 - 4, wobble / 0.7 + 9) - 0.5) + 0.4 * (noise(along / 0.45 + 2, wobble / 0.3 - 6) - 0.5);
          const near = 1 - smooth(6, 14, along);
          const towers = (1 - (2 * noise(along / 0.55 + 4, 1.3) - 1) ** 2) ** 3;
          const rough = noise(along / 0.18 + 3, wobble / 0.18 - 5) - 0.5;
          const base2 = summitTop - fall * Math.pow(Math.max(f, 0), 0.8) - ridge.drop * (1 - exp(-Math.max(along, 0) / 1.2));
          const detail = fall * smooth(0.5, 4, along) * (1 - f * 0.5) * (ridge.peaks * (peaks - 0.5) + ridge.crags * crags) + near * smooth(0.03, 0.25, along) * (ridge.towers * (towers - 0.35) + ridge.rough * rough - ridge.towers * 0.15 * along / 6);
          const crest = base2 + Math.min(detail, 0.75 * (summitTop - base2));
          const beside = smooth(0, 3 * width, Math.abs(wobble)) * smooth(0, 1.5, along) * (1 - smooth(ridge.join * 0.5, ridge.join, along));
          height -= ((_c = ridge.prominence) != null ? _c : 0) * beside;
          height = mix(height, crest, flank);
          crestWeight = flank;
        }
      }
      if ((_d = style.summit) == null ? void 0 : _d.crag) {
        const near = (1 - smooth(5, 12, range)) * smooth(0.02, 0.3, range);
        const sharp = 1 - smooth(1, 4, range);
        const octave = (n) => mix(1 - (2 * n - 1) ** 2, 1 - Math.abs(2 * n - 1), sharp) - 0.6;
        const crag = 0.55 * octave(noise(east / 0.6 + 3, north / 0.6 - 7)) + 0.3 * octave(noise(east / 0.25 - 9, north / 0.25 + 2)) + 0.15 * octave(noise(east / 0.1 + 5, north / 0.1 + 8)) + 0.05 * (1 - smooth(0.8, 1.6, range)) * octave(noise(east / 0.04 - 2, north / 0.04 + 6));
        const offCrest = 1 - crestWeight;
        height += near * style.summit.crag * crag * offCrest;
        const { steps, towers: towerHeight } = style.summit;
        if (steps && summitTop !== null) {
          const below = Math.max(0, summitTop - height) / steps;
          const terraced = below + 0.32 * Math.sin(tau * below) / tau * 2;
          height = mix(height, summitTop - terraced * steps, offCrest);
        }
        if (towerHeight) {
          const n = noise(east / 1.9 + 13, north / 1.9 - 21);
          const tower = Math.max(0, 1 - (2 * n - 1) ** 2) ** 5;
          bare = Math.max(bare, smooth(0.25, 0.7, tower) * near * offCrest);
          const ribAround = Math.atan2(east, north);
          const rib = 1 - (2 * noise(Math.cos(ribAround) * 3.2 + range * 0.05 - 6, Math.sin(ribAround) * 3.2 + range * 0.04 + 2) - 1) ** 2;
          const room = summitTop !== null ? Math.max(0, summitTop - height) : towerHeight;
          const lift = towerHeight * tower + towerHeight * 0.4 * (rib - 0.5);
          height += near * smooth(0.4, 1.5, range) * Math.min(lift, 0.75 * room) * offCrest;
        }
      }
      bare = Math.max(bare, crestWeight * 0.85);
      return {
        height,
        snowLift,
        rock,
        bare,
        row,
        lower,
        col,
        next,
        u,
        v,
        water: regionalHeight <= 0,
        tint,
        canopy,
        polarWeight,
        polarColour,
        valley
      };
    };
    if (style.summit) {
      summitTop = sampler(0, 0).height;
      const ridge = style.summit.ridge;
      if (ridge) {
        const b = ridge.bearing * rad;
        let top = 0;
        for (let along = ridge.join * 0.8; along <= ridge.join * 1.6; along += ridge.join * 0.05)
          for (let across = -3; across <= 3; across += 1)
            top = Math.max(top, sampler(along * sin(b) + across * cos(b), along * cos(b) - across * sin(b)).height);
        rangeTop = top;
      }
    }
    return sampler;
  }
  var VISTA_ROW_BEND = 0.15;
  var vistaBendNorm = Math.asinh(1 / VISTA_ROW_BEND);
  var vistaRowCoord = (z) => Math.asinh(z / VISTA_ROW_BEND) / vistaBendNorm;
  var vistaRowZ = (g) => VISTA_ROW_BEND * Math.sinh(g * vistaBendNorm);
  var VISTA_COLUMNS = 3072;
  var VISTA_ROWS = 1200;
  function buildSurfaceVista(key, maps2) {
    var _a2, _b2;
    const sampleTerrain = makeTerrainSampler(key, maps2);
    const { stone } = surfaceTerrainStyles[key];
    const columns = VISTA_COLUMNS, rows = VISTA_ROWS, highest = 1, bottom = -1;
    const rowScale = (rows - 1) / (highest - bottom);
    const depths = new Float32Array(columns * rows);
    const colors = new Uint8ClampedArray(columns * rows * 3);
    const normals = new Int8Array(columns * rows * 3);
    const material = new Uint8Array(columns * rows);
    const eye = sampleTerrain(0, 0).height + eyeAboveGroundKm(key);
    const distances = [];
    const reach = (_a2 = surfaceTerrainStyles[key].maxDistance) != null ? _a2 : 545;
    const curvature = (_b2 = surfaceTerrainStyles[key].curvature) != null ? _b2 : 1;
    const snow = surfaceTerrainStyles[key].snow;
    for (let distance2 = 24e-5; distance2 < reach; distance2 *= 1.053)
      distances.push(distance2);
    const look = (distance2, surface, eastward, northward) => {
      var _a3, _b3, _c, _d, _e, _f, _g, _h, _i, _j;
      const east = distance2 * eastward, north = distance2 * northward;
      const step = clamp(distance2 * 0.01, 38e-5, 0.58);
      const eastSlope = (sampleTerrain(east + step, north).height - sampleTerrain(east - step, north).height) / (2 * step);
      const northSlope = (sampleTerrain(east, north + step).height - sampleTerrain(east, north - step).height) / (2 * step);
      const normal = surface.water ? [0, 0, 1] : unit([-eastSlope, -northSlope, 1]);
      const nearStone = stone && !surface.water ? 0.42 * (1 - smooth(0.06, 1.2, distance2)) : 0;
      const line = snow ? snow.line + ((_a3 = surface.snowLift) != null ? _a3 : 0) : 0;
      const ease = ((_b3 = snow == null ? void 0 : snow.farEase) != null ? _b3 : 0) * smooth((_d = (_c = snow == null ? void 0 : snow.farAt) == null ? void 0 : _c[0]) != null ? _d : 0, (_f = (_e = snow == null ? void 0 : snow.farAt) == null ? void 0 : _e[1]) != null ? _f : 1, distance2);
      const [flatFrom, flatTo] = ((_g = snow == null ? void 0 : snow.slope) != null ? _g : [0.55, 0.85]).map((v2) => v2 - ease);
      const snowCover = snow && !surface.water ? smooth(line, line + (snow.full - snow.line), surface.height) * smooth(flatFrom, flatTo, normal[2]) * (1 - ((_h = surface.bare) != null ? _h : 0)) : 0;
      const treeline = (_i = surfaceTerrainStyles[key].forest) == null ? void 0 : _i.treeline;
      const rockCover = surface.water ? 0 : Math.max(treeline ? smooth(treeline, treeline + 0.6, surface.height) * (1 - surface.canopy) : 0, (_j = surface.rock) != null ? _j : 0);
      const { row, lower, col, next, u, v } = surface;
      const colour = [0, 1, 2].map((channel) => {
        const upper = mix(maps2.colors[(row + col) * 4 + channel], maps2.colors[(row + next) * 4 + channel], u);
        const lowerRow = mix(maps2.colors[(lower + col) * 4 + channel], maps2.colors[(lower + next) * 4 + channel], u);
        const mapped = mix(upper, lowerRow, v);
        const tint = (surface.polarColour ? mix(mapped, surface.polarColour[channel], surface.polarWeight) : mapped) + surface.tint;
        const leaf = surface.canopy * (channel === 1 ? 8 : -13);
        const ground = (nearStone ? mix(tint, stone[channel] + surface.tint, nearStone) : tint) + leaf;
        const bare = rockCover ? mix(ground, [98, 92, 86][channel] + surface.tint * 0.5, rockCover) : ground;
        return snowCover ? mix(bare, [226, 234, 248][channel], snowCover) : bare;
      });
      return { normal, colour, water: surface.water, canopy: surface.canopy, valley: surface.valley };
    };
    for (let column = 0; column < columns; column++) {
      const azimuth = (column + 0.5) * tau / columns;
      const eastward = sin(azimuth), northward = cos(azimuth);
      let lastRow = -1, lastDistance = 0, lastSlope = -Infinity, lastSurface = null, lastLook = null;
      for (const distance2 of distances) {
        const east = distance2 * eastward, north = distance2 * northward;
        const surface = sampleTerrain(east, north);
        const slope = (surface.height - eye - curvature * distance2 * distance2 / (2 * moonRadius)) / distance2;
        const rise = slope / Math.hypot(1, slope);
        const row = Math.min(rows - 1, Math.floor((vistaRowCoord(rise) - bottom) * rowScale));
        let here = null;
        if (row > lastRow) {
          here = look(distance2, surface, eastward, northward);
          const before = lastSurface ? lastLook != null ? lastLook : look(lastDistance, lastSurface, eastward, northward) : here;
          for (let band = lastRow + 1; band <= row; band++) {
            const z = vistaRowZ(bottom + band / rowScale);
            const raySlope = z / Math.sqrt(Math.max(1e-5, 1 - z * z));
            const f = lastDistance === 0 ? 0 : clamp((raySlope - lastSlope) / (slope - lastSlope), 0, 1);
            const depth = mix(lastDistance, distance2, f);
            const index = band * columns + column, offset = index * 3;
            depths[index] = depth + 1e-3;
            const water = f < 0.5 ? before.water : here.water;
            const valleyLevel = Math.round(15 * clamp(mix(before.valley, here.valley, f), 0, 1));
            material[index] = (water ? 1 : mix(before.canopy, here.canopy, f) > 0.3 ? 2 : 0) | valleyLevel << 3;
            const normal = water ? [0, 0, 1] : unit([0, 1, 2].map((i) => mix(before.normal[i], here.normal[i], f)));
            for (let channel = 0; channel < 3; channel++) {
              colors[offset + channel] = mix(before.colour[channel], here.colour[channel], f);
              normals[offset + channel] = Math.round(normal[channel] * 127);
            }
          }
          lastRow = row;
        }
        lastDistance = distance2;
        lastSlope = slope;
        lastSurface = surface;
        lastLook = here;
        if (lastRow === rows - 1)
          break;
      }
    }
    return { columns, rows, rowScale, highest, bottom, depths, colors, normals, material };
  }

  // js/oikoumene/sim/treeline.js
  var MASK_WIDTH = 8192;
  var MASK_HEIGHT = 384;
  var ELEVATION_MIN = -4;
  var ELEVATION_MAX = 8;
  var EYE_M = 19.7;
  var RANKS = [
    { distance: 480, canopy: 24, emergents: 80, scale: 0.75, seed: 0 },
    { distance: 900, canopy: 46, emergents: 70, scale: 0.62, seed: 1 },
    { distance: 1800, canopy: 82, emergents: 60, scale: 0.36, seed: 2 }
  ];
  var SHAPES = ["spire", "bulb", "cap", "hoop", "antler", "fronds"];
  var BODY_FOOT = Math.atan2(-EYE_M, RANKS[0].distance) * 180 / Math.PI;
  var FRINGE_DEG = 0.05;
  var FRINGE_FREQ = 9;
  var DEG = 180 / Math.PI;
  var degPerColumn = 360 / MASK_WIDTH;
  var degPerRow = (ELEVATION_MAX - ELEVATION_MIN) / MASK_HEIGHT;
  var rowOf = (elevation) => (elevation - ELEVATION_MIN) / degPerRow;
  var rankTop = (rank) => Math.atan2(rank.canopy - EYE_M, rank.distance) * DEG;
  var rankFoot = (rank) => Math.atan2(-EYE_M, rank.distance) * DEG;
  function bodyTop(azimuth, rank = RANKS[0]) {
    const s = rank.scale, k = 96 / s, seed = rank.seed * 17.3;
    const x = azimuth / 360 * k;
    const crowns = Math.abs(Math.sin(x * 2.9 + 3 * noise(x * 0.7, 5.5 + seed))) ** 0.6;
    return rankTop(rank) + s * (0.9 * (noise(x * 0.35, 3.7 + seed) - 0.5) + 0.55 * (crowns - 0.5) + 0.3 * (noise(x * 4.1, 9.1 + seed) - 0.5)) + FRINGE_DEG * (noise(azimuth * FRINGE_FREQ, 1.3 + seed) - 0.5) * 2;
  }
  function emergents(rank = RANKS[0]) {
    const salt = 3100 + rank.seed * 1e3;
    return Array.from({ length: rank.emergents }, (_, i) => {
      const angularScale = (0.7 + 0.6 * hash(i, salt + 5)) * rank.scale;
      return {
        azimuth: 360 * (i + 0.9 * hash(i, salt + 1)) / rank.emergents,
        height: (1.2 + 3.6 * hash(i, salt + 3) ** 1.4) * angularScale,
        width: (0.35 + 0.9 * hash(i, salt + 7)) * angularScale,
        shape: SHAPES[Math.floor(SHAPES.length * hash(i, salt + 9))],
        lean: (hash(i, salt + 11) - 0.5) * 0.35,
        seed: i + rank.seed * 1e3
      };
    });
  }
  function inside(e, dx, y) {
    const h = e.height, w = e.width;
    if (y < -0.4 || y > h * 1.4)
      return false;
    const lump = 0.16 * w;
    const ox = lump * (noise(dx / w * 2.3 + e.seed, y / w * 2.3) - 0.5) + FRINGE_DEG * (noise(dx * FRINGE_FREQ * 1.7, y * FRINGE_FREQ * 1.7 + e.seed) - 0.5) * 2;
    const oy = lump * (noise(dx / w * 2.3 - e.seed, y / w * 2.3 + 7) - 0.5) + FRINGE_DEG * (noise(dx * FRINGE_FREQ * 1.7 + 5, y * FRINGE_FREQ * 1.7) - 0.5) * 2;
    dx += ox;
    y += oy;
    const t = y / h;
    const x = dx - e.lean * y;
    const stalk = (half) => Math.abs(x) < half;
    switch (e.shape) {
      case "spire":
        return t <= 1 && stalk(w * 0.5 * Math.pow(1 - Math.max(t, 0), 1.6) + 0.02);
      case "bulb": {
        const r = h * 0.22;
        return t < 0.78 && stalk(w * 0.09 + 0.02) || Math.hypot(x / 1.1, y - (h - r)) < r;
      }
      case "cap": {
        const capY = h * 0.88;
        return y < capY && stalk(w * 0.1 + 0.02) || Math.abs(y - capY) < h * 0.08 * (1 - (x / (w * 1.3)) ** 2) && Math.abs(x) < w * 1.3;
      }
      case "hoop": {
        const r = h * 0.42, cy = h - r, d = Math.hypot(x, y - cy);
        return y < cy - r * 0.85 && stalk(w * 0.1 + 0.02) || d < r && d > r * 0.78;
      }
      case "antler": {
        if (t < 0.45)
          return stalk(w * 0.12 + 0.02);
        const u = (t - 0.45) / 0.55;
        const spread = w * 0.9 * u * u;
        return t <= 1 && (Math.abs(x - spread) < w * 0.07 + 0.015 || Math.abs(x + spread) < w * 0.07 + 0.015 || stalk(w * 0.06 * (1 - u) + 0.015));
      }
      case "fronds": {
        if (t < 0.3)
          return stalk(w * 0.1 + 0.02);
        for (let k = -2; k <= 2; k++) {
          const angle = k * 0.32;
          const along = (y - h * 0.3) * Math.cos(angle) + x * Math.sin(angle);
          const across = -(y - h * 0.3) * Math.sin(angle) + x * Math.cos(angle);
          if (along > 0 && along < h * 0.75 && Math.abs(across) < 0.025 + w * 0.04 * (1 - along / (h * 0.75)))
            return true;
        }
        return false;
      }
    }
    return false;
  }
  function rasterRank(data, rank, channel) {
    const foot = Math.max(0, Math.floor(rowOf(rankFoot(rank))));
    for (let col = 0; col < MASK_WIDTH; col++) {
      const top = rowOf(bodyTop((col + 0.5) * degPerColumn, rank));
      const full = Math.floor(top);
      for (let row = foot; row < Math.min(MASK_HEIGHT, full); row++)
        data[(row * MASK_WIDTH + col) * 3 + channel] = 255;
      if (full >= 0 && full < MASK_HEIGHT)
        data[(full * MASK_WIDTH + col) * 3 + channel] = Math.round(255 * (top - full));
    }
    for (const e of emergents(rank)) {
      const base = bodyTop(e.azimuth, rank) - 0.15 * rank.scale;
      const reach = Math.max(e.width * 1.6, e.height * 0.55) + Math.abs(e.lean) * e.height * 1.4 + 0.3;
      const c0 = Math.floor((e.azimuth - reach) / degPerColumn), c1 = Math.ceil((e.azimuth + reach) / degPerColumn);
      const r0 = Math.max(0, Math.floor(rowOf(base - 0.4))), r1 = Math.min(MASK_HEIGHT - 1, Math.ceil(rowOf(base + e.height * 1.4)));
      for (let c = c0; c <= c1; c++) {
        const col = (c % MASK_WIDTH + MASK_WIDTH) % MASK_WIDTH;
        for (let row = r0; row <= r1; row++) {
          let hits = 0;
          for (const [sx, sy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
            const azimuth = (c + sx) * degPerColumn, elevation = ELEVATION_MIN + (row + sy) * degPerRow;
            if (inside(e, azimuth - e.azimuth, elevation - base))
              hits++;
          }
          const i = (row * MASK_WIDTH + col) * 3 + channel;
          data[i] = Math.max(data[i], Math.round(hits / 4 * 255));
        }
      }
    }
  }
  function buildTreeline() {
    const data = new Uint8Array(MASK_WIDTH * MASK_HEIGHT * 3);
    RANKS.forEach((rank, channel) => rasterRank(data, rank, channel));
    return { width: MASK_WIDTH, height: MASK_HEIGHT, data, elevationMin: ELEVATION_MIN, elevationMax: ELEVATION_MAX };
  }

  // js/oikoumene/vista-cache.js
  var DATABASE = "oikoumene-vistas";
  var STORE = "vistas";
  var request = (req) => new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  async function fingerprint(url) {
    const response = await fetch(url);
    if (!response.ok)
      throw new Error(`Failed to load ${url}`);
    const digest = await crypto.subtle.digest("SHA-256", await response.arrayBuffer());
    return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  }
  function createVistaCache({ workerUrl }) {
    let ready = null;
    const open = () => {
      ready != null ? ready : ready = (async () => {
        if (typeof indexedDB === "undefined" || typeof crypto === "undefined" || !crypto.subtle)
          return null;
        const version = await fingerprint(workerUrl);
        const opening = indexedDB.open(DATABASE, 1);
        opening.onupgradeneeded = () => opening.result.createObjectStore(STORE);
        const db = await request(opening);
        return { db, version };
      })().catch((error) => {
        console.warn("Vista cache unavailable", error);
        return null;
      });
      return ready;
    };
    return {
      async get(site) {
        try {
          const handle = await open();
          if (!handle)
            return null;
          const entry = await request(handle.db.transaction(STORE, "readonly").objectStore(STORE).get(site));
          return entry && entry.version === handle.version ? entry.vista : null;
        } catch (error) {
          console.warn("Vista cache read failed", error);
          return null;
        }
      },
      async put(site, vista) {
        try {
          const handle = await open();
          if (!handle)
            return;
          await request(handle.db.transaction(STORE, "readwrite").objectStore(STORE).put({ version: handle.version, vista }, site));
        } catch (error) {
          console.warn("Vista cache write failed", error);
        }
      }
    };
  }

  // js/oikoumene/worker.js
  var maps = null;
  var waiting = [];
  var _a, _b;
  var vistaCache = createVistaCache({ workerUrl: (_b = (_a = self.location) == null ? void 0 : _a.href) != null ? _b : "" });
  var post = (key, vista, source) => self.postMessage({ type: "vista", key, vista, source }, [vista.depths.buffer, vista.colors.buffer, vista.normals.buffer, vista.material.buffer]);
  var buildVista = (key) => {
    const vista = buildSurfaceVista(key, maps);
    const copy = __spreadProps(__spreadValues({}, vista), { depths: vista.depths.slice(), colors: vista.colors.slice(), normals: vista.normals.slice(), material: vista.material.slice() });
    vistaCache.put(key, vista);
    post(key, copy, "worker");
  };
  var requestVista = async (key) => {
    const cached = await vistaCache.get(key);
    if (cached)
      return post(key, cached, "browser cache");
    if (maps)
      buildVista(key);
    else
      waiting.push(key);
  };
  self.onmessage = ({ data }) => {
    if (data.type === "maps") {
      maps = { width: data.width, height: data.height, elevation: data.elevation, colors: data.colors };
      while (waiting.length)
        buildVista(waiting.shift());
    } else if (data.type === "vista") {
      requestVista(data.key);
    } else if (data.type === "treeline") {
      const mask = buildTreeline();
      self.postMessage({ type: "treeline", mask }, [mask.data.buffer]);
    } else if (data.type === "events") {
      const where = locationFor(data.lat, data.lon, data.height);
      self.postMessage({ type: "events", site: data.site, year: data.year, events: eclipseEvents(data.year, where) });
    }
  };
})();
