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
    var _a;
    const center = frame.toBody(frame.moon);
    const observerRadius = moonRadius + ((_a = where.height) != null ? _a : 0);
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

  // js/oikoumene/sim/weather.js
  var sin = Math.sin;
  var cos = Math.cos;
  var exp = Math.exp;
  var hypot = Math.hypot;
  var storms = [
    { x: -0.12, y: -0.06, w: 0.37, h: 0.205, turn: 1, warm: 0.87, strength: 0.81 },
    { x: -0.51, y: 0.29, w: 0.174, h: 0.116, turn: -1, warm: 0.28, strength: 0.49 },
    { x: -0.15, y: 0.39, w: 0.125, h: 0.088, turn: 1, warm: 0.39, strength: 0.36 },
    { x: 0.23, y: 0.3, w: 0.187, h: 0.11, turn: -1, warm: 0.63, strength: 0.54 },
    { x: 0.56, y: 0.41, w: 0.131, h: 0.084, turn: 1, warm: 0.17, strength: 0.44 },
    { x: 0.48, y: 0.025, w: 0.194, h: 0.127, turn: 1, warm: 0.32, strength: 0.58 },
    { x: -0.57, y: -0.18, w: 0.141, h: 0.092, turn: -1, warm: 0.19, strength: 0.42 },
    { x: -0.37, y: -0.43, w: 0.171, h: 0.101, turn: 1, warm: 0.56, strength: 0.43 },
    { x: 0.035, y: -0.43, w: 0.13, h: 0.107, turn: -1, warm: 0.26, strength: 0.48 },
    { x: 0.39, y: -0.35, w: 0.162, h: 0.094, turn: 1, warm: 0.32, strength: 0.39 }
  ];
  function periodicNoise(longitude, y, columns) {
    const x = (longitude / tau + 0.5) * columns;
    const i = Math.floor(x), j = Math.floor(y);
    const u = x - i, v = y - j;
    const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    const left = wrap(i, columns), right = (left + 1) % columns;
    return mix(mix(hash(left, j), hash(right, j), a), mix(hash(left, j + 1), hash(right, j + 1), a), b);
  }
  var strikeVariants = [0, 1, 2];
  function buildCloudMap() {
    const width = 1440, height = 720;
    const color = new Uint8ClampedArray(width * height * 3);
    const lightningMaps = strikeVariants.map(() => new Uint8Array(width * height * 3));
    const strikeBearings = storms.map((_, i) => strikeVariants.map((variant) => {
      const angle = 0.75 + i * 2.293 + variant * 2.1;
      return { cosine: cos(angle), sine: sin(angle) };
    }));
    const sheets = new Float32Array(strikeVariants.length);
    const forks = new Float32Array(strikeVariants.length);
    const owners = new Uint8Array(strikeVariants.length);
    for (let row = 0; row < height; row++) {
      const latitude = ((row + 0.5) / height - 0.5) * Math.PI;
      const latitudeScale = Math.max(0.24, cos(latitude));
      for (let col = 0; col < width; col++) {
        const longitude = ((col + 0.5) / width - 0.5) * tau;
        let x = longitude, y = latitude;
        let stormWeight = 0, stormColor = 0, stormWarmth = 0;
        sheets.fill(0);
        forks.fill(0);
        owners.fill(0);
        for (let i = 0; i < storms.length; i++) {
          const eye = storms[i];
          const delta = longitude - eye.x;
          const around = delta > Math.PI ? delta - tau : delta < -Math.PI ? delta + tau : delta;
          const across = latitude - eye.y;
          if (Math.abs(across) > eye.h * 2.2 || Math.abs(around) * latitudeScale > eye.w * 3.45)
            continue;
          const qx = around * latitudeScale / eye.w;
          const qy = across / eye.h + 0.1 * qx;
          const r = hypot(qx, qy);
          const downwind = Math.max(0, qx * eye.turn);
          const wake = exp(-((qy - 0.36 * sin(downwind * 2.25)) ** 2) * 3.5) * smooth(0.25, 1, downwind) * (1 - smooth(1.1, 3.25, downwind));
          y += eye.h * 0.39 * wake * sin(downwind * 2.8 + i * 0.43);
          if (r > 1.9)
            continue;
          const a = Math.atan2(qy, qx);
          const curl = eye.turn * 2.7 * exp(-r * r * 0.95);
          const wx = r * cos(a + curl), wy = r * sin(a + curl);
          const influence = (1 - smooth(0.84, 1.88, r)) * 0.85;
          x += (wx - qx) * eye.w * influence / latitudeScale;
          y += (wy - qy) * eye.h * influence;
          const largeEddy = cloud(5.2 * wx + i * 6.7, 5.4 * wy + 5.2);
          const fineEddy = cloud(18 * wx + i * 4.2, 16 * wy);
          const fray = 0.07 * sin(4 * a + i) + 0.072 * sin(7 * a - 2 * r + i);
          const core = smooth(0.08, 0.4, r);
          const coil = 0.5 + 0.5 * sin(17 * r + 1.85 * eye.turn * a + 4 * largeEddy + 1.4 * fineEddy);
          const filaments = smooth(0.38, 0.94, coil) * core;
          const bank = exp(-(((r - 0.6 + fray) / 0.34) ** 2));
          const breaks = 0.34 + 0.66 * smooth(0.29, 0.73, largeEddy);
          const strength = eye.strength * (1 - smooth(0.74, 1.52, r + 0.16 * (largeEddy - 0.5)));
          if (strength > stormWeight) {
            stormWeight = strength;
            stormWarmth = eye.warm;
            stormColor = clamp(0.36 + 0.22 * largeEddy + 0.19 * fineEddy + 0.28 * filaments * breaks + 0.13 * bank * breaks, 0, 1);
          }
          const undercloud = 0.34 + 0.66 * smooth(0.24, 0.75, largeEddy);
          const opening = 1 - smooth(0.4, 0.68, fineEddy);
          for (const variant of strikeVariants) {
            const { cosine, sine } = strikeBearings[i][variant];
            const along = qx * cosine + qy * sine;
            const crosswise = qy * cosine - qx * sine;
            const arc = smooth(0.34, 0.56, along) * (1 - smooth(0.86, 1.12, along));
            if (arc === 0)
              continue;
            const path = 0.075 * sin(25 * along + i + variant) + 0.024 * sin(68 * along);
            const mainFork = 1 - smooth(0.01, 0.034, Math.abs(crosswise - path));
            const branch = (1 - smooth(9e-3, 0.03, Math.abs(crosswise - path - 0.58 * Math.max(0, along - 0.65)))) * smooth(0.63, 0.72, along) * (1 - smooth(0.83, 0.92, along));
            const sheet = arc * exp(-(((crosswise - 0.03) / 0.27) ** 2)) * undercloud;
            if (sheet > sheets[variant]) {
              sheets[variant] = sheet;
              forks[variant] = arc * Math.max(mainFork, branch * 0.72) * opening;
              owners[variant] = i;
            }
          }
        }
        const wave = periodicNoise(x, 7 * y + 2, 11);
        const fine = periodicNoise(x + 0.1 * wave, 36 * y, 51);
        const wind = y + 0.1 * sin(3 * x + 5 * y) + 0.13 * (wave - 0.5) + 0.023 * (fine - 0.5);
        const belts = 0.5 + 0.5 * sin(28 * wind + 1 * sin(8 * wind));
        const cirrus = 0.5 + 0.5 * sin(97 * wind + 4 * periodicNoise(x, 13 * y, 23) + 2.9 * fine);
        const grains = periodicNoise(x + 0.07 * fine, 158 * wind, 227);
        const streaks = periodicNoise(x + 0.11 * wave, 65 * wind + 2 * fine, 31);
        const body = clamp(0.13 + 0.31 * belts + 0.31 * streaks + 0.12 * cirrus + 0.17 * grains, 0, 1);
        const warmBand = smooth(0.59, 0.86, body + 0.17 * (wave - 0.5)) * (0.4 + 0.6 * fine);
        const coolBand = smooth(0.41, 0.73, periodicNoise(x, 5 * y - 7, 6)) * 0.32;
        let red = mix(0.15, 0.73, body), green = mix(0.091, 0.56, body), blue = mix(0.25, 0.84, body);
        red = mix(red, 0.75 + 0.22 * body, warmBand);
        green = mix(green, 0.5 + 0.27 * body, warmBand);
        blue = mix(blue, 0.48 + 0.13 * body, warmBand);
        red = mix(red, 0.22 + 0.29 * body, coolBand);
        green = mix(green, 0.26 + 0.37 * body, coolBand);
        blue = mix(blue, 0.43 + 0.48 * body, coolBand);
        const copper = mix(0.48, 0.91, stormColor);
        const silver = mix(0.43, 0.83, stormColor);
        red = mix(red, mix(silver, copper, stormWarmth), stormWeight);
        green = mix(green, mix(0.33 + 0.47 * stormColor, 0.22 + 0.48 * stormColor, stormWarmth), stormWeight);
        blue = mix(blue, mix(0.55 + 0.4 * stormColor, 0.27 + 0.4 * stormColor, stormWarmth), stormWeight);
        const index = (row * width + col) * 3;
        color[index] = 255 * red;
        color[index + 1] = 255 * green;
        color[index + 2] = 255 * blue;
        for (const variant of strikeVariants) {
          const map = lightningMaps[variant];
          map[index] = owners[variant];
          map[index + 1] = 255 * sheets[variant];
          map[index + 2] = 255 * forks[variant];
        }
      }
    }
    return { width, height, color, lightningMaps };
  }
  var flowWidth = 144;
  var flowHeight = 73;
  var flowBands = new Float32Array(flowWidth * flowHeight);
  var flowStorms = storms.map(() => []);
  for (let row = 0; row < flowHeight; row++) {
    const latitude = Math.PI * (row / (flowHeight - 1) - 0.5);
    const latitudeScale = Math.max(0.3, cos(latitude));
    for (let col = 0; col < flowWidth; col++) {
      const longitude = tau * (col / flowWidth - 0.5);
      const index = row * flowWidth + col;
      flowBands[index] = cos(latitude) ** 2 * sin(8 * latitude + 0.55 * sin(3 * longitude));
      storms.forEach((eye, storm) => {
        const dx = wrap(longitude - eye.x + Math.PI, tau) - Math.PI;
        const dy = latitude - eye.y;
        const r2 = (dx * latitudeScale / eye.w) ** 2 + (dy / eye.h) ** 2;
        if (r2 >= 2.9)
          return;
        const weight = (1 - r2 / 2.9) ** 2;
        flowStorms[storm].push({
          index: index * 2,
          weight,
          curlX: -dy * eye.w / (eye.h * latitudeScale) * weight,
          curlY: dx * eye.h * latitudeScale / eye.w * weight
        });
      });
    }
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
    alsos: { compression: 4.1, start: 8, end: 58, base: 0.6, exaggeration: 2.1, roughness: 0.8, stone: null },
    rim: { compression: 2.35, start: 22, end: 91, base: 1.2, exaggeration: 4.9, roughness: 1, stone: null },
    far: { compression: 7.4, start: 6, end: 24, base: 2.1, exaggeration: 6, roughness: 1.5, stone: [132, 94, 85] }
  };

  // js/oikoumene/sim/shrine.js
  var EYE_KM = 172e-5;
  var TOWER = {
    floorKm: 0.018,
    floorThicknessKm: 4e-4,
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
    eyeToParapetKm: 6e-4
  };
  var AXES = [0, 1, 2, 3].map((k) => [Math.cos(k * Math.PI / 4), Math.sin(k * Math.PI / 4)]);
  var hasShrine = (key) => key === "pole";
  var eyeAboveGroundKm = (key) => (hasShrine(key) ? TOWER.floorKm : 0) + EYE_KM;

  // js/oikoumene/sim/terrain.js
  var sin2 = Math.sin;
  var cos2 = Math.cos;
  var exp2 = Math.exp;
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
    const zenith = [cos2(latitude) * cos2(longitude), cos2(latitude) * sin2(longitude), sin2(latitude)];
    const eastward = [-sin2(longitude), cos2(longitude), 0];
    const northward = [-sin2(latitude) * cos2(longitude), -sin2(latitude) * sin2(longitude), cos2(latitude)];
    return (east, north) => {
      var _a;
      const range = Math.hypot(east, north);
      const distanceScale = 1 + style.compression * smooth(style.start, style.end, range);
      const azimuthRadius = range * distanceScale / moonRadius;
      const arc = range === 0 ? 0 : sin2(azimuthRadius) / range;
      const base = cos2(azimuthRadius);
      const globeX = base * zenith[0] + arc * (east * eastward[0] + north * northward[0]);
      const globeY = base * zenith[1] + arc * (east * eastward[1] + north * northward[1]);
      const globeZ = base * zenith[2] + arc * north * northward[2];
      const x = wrap(Math.atan2(globeY, globeX) / tau + 0.5, 1) * maps2.width - 0.5;
      const y = clamp((0.5 - Math.asin(clamp(globeZ, -1, 1)) / Math.PI) * maps2.height - 0.5, 0, maps2.height - 1);
      const col = wrap(Math.floor(x), maps2.width), next = (col + 1) % maps2.width;
      const row = Math.floor(y) * maps2.width, lower = Math.min(maps2.height - 1, Math.floor(y) + 1) * maps2.width;
      const u = x - Math.floor(x), v = y - Math.floor(y);
      let regionalHeight = mix(mix(maps2.elevation[row + col], maps2.elevation[row + next], u), mix(maps2.elevation[lower + col], maps2.elevation[lower + next], u), v) / 1e3;
      let polarWeight = 0, polarColour = null;
      if (polar && y < POLAR_BLEND[1]) {
        const r0 = Math.min(POLAR_ROWS - 1, Math.floor(y)), r1 = Math.min(POLAR_ROWS - 1, r0 + 1), f = y - Math.floor(y);
        polarWeight = 1 - smooth(POLAR_BLEND[0], POLAR_BLEND[1], y);
        regionalHeight = mix(regionalHeight, mix(polar[r0].height, polar[r1].height, f) / 1e3, polarWeight);
        polarColour = [0, 1, 2].map((channel) => mix(polar[r0].colour[channel], polar[r1].colour[channel], f));
      }
      const uplift = style.exaggeration * Math.max(0, regionalHeight - style.base) * smooth(style.base, style.base + 2.4, regionalHeight);
      const detailWeight = (1 - smooth(1.1, 9, range)) * smooth(0.025, 0.12, regionalHeight);
      let relief = 0, tint = 0;
      if (detailWeight > 0) {
        const along = east * 0.84 + north * 0.54;
        const across = north * 0.84 - east * 0.54;
        const rolling = noise(along * 0.52 + 16, across * 0.96 + 4);
        const hollows = noise(along * 2.3 + rolling * 0.65 + 9, across * 0.93 - 13);
        const rock = noise(along * 17 + 4, across * 10.3 + hollows * 1.3 - 2);
        const crevices = noise(along * 94 - 6, across * 76 + 8);
        const close = 1 - smooth(0.035, 0.18, range);
        const broken = noise(along * 290 + 7, across * 205 + crevices * 0.8);
        const grit = noise(along * 860 + 3, across * 710 - 4);
        relief = style.roughness * detailWeight * ((rolling - 0.5) * 0.03 + (hollows - 0.5) * 0.012 + (rock - 0.5) * 26e-4 + (crevices - 0.5) * 65e-5 * (1 - smooth(0.2, 1.2, range)) + close * ((broken - 0.5) * 72e-5 + (grit - 0.5) * 18e-5));
        tint = detailWeight * ((rolling - 0.5) * 13 + (hollows - 0.5) * 9 + (rock - 0.5) * 15 + (crevices - 0.5) * 6 + close * ((broken - 0.5) * 22 + (grit - 0.5) * 12));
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
      let canopy = 0;
      if ((key === "pole" || key === "alsos") && regionalHeight > 0 && range < 8) {
        const gladeBearing = observer.azimuth * rad;
        const along = east * sin2(gladeBearing) + north * cos2(gladeBearing);
        const across = east * cos2(gladeBearing) - north * sin2(gladeBearing);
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
        const shoulder = 0.078 * (1 - exp2(-range / 0.5)) * (1 - smooth(3, 12, range));
        relief = relief * smooth(0.012, 0.11, range) - shoulder;
      }
      return {
        height: ((_a = style.reliefScale) != null ? _a : groundReliefScale) * Math.max(0, regionalHeight + uplift + relief),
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
        polarColour
      };
    };
  }
  function buildSurfaceVista(key, maps2) {
    const sampleTerrain = makeTerrainSampler(key, maps2);
    const { stone } = surfaceTerrainStyles[key];
    const columns = 1536, rows = 596, highest = 1, bottom = -1;
    const rowScale = (rows - 1) / (highest - bottom);
    const depths = new Float32Array(columns * rows);
    const colors = new Uint8ClampedArray(columns * rows * 3);
    const normals = new Int8Array(columns * rows * 3);
    const material = new Uint8Array(columns * rows);
    const eye = sampleTerrain(0, 0).height + eyeAboveGroundKm(key);
    const distances = [];
    for (let distance2 = 24e-5; distance2 < 545; distance2 *= 1.053)
      distances.push(distance2);
    for (let column = 0; column < columns; column++) {
      const azimuth = (column + 0.5) * tau / columns;
      const eastward = sin2(azimuth), northward = cos2(azimuth);
      let lastRow = -1, lastDistance = 0, lastSlope = -Infinity;
      for (const distance2 of distances) {
        const east = distance2 * eastward, north = distance2 * northward;
        const surface = sampleTerrain(east, north);
        const slope = (surface.height - eye - distance2 * distance2 / (2 * moonRadius)) / distance2;
        const rise = slope / Math.hypot(1, slope);
        const row = Math.min(rows - 1, Math.floor((rise - bottom) * rowScale));
        if (row > lastRow) {
          for (let band = lastRow + 1; band <= row; band++) {
            const z = bottom + band / rowScale;
            const raySlope = z / Math.sqrt(Math.max(1e-5, 1 - z * z));
            const f = lastDistance === 0 ? 0 : clamp((raySlope - lastSlope) / (slope - lastSlope), 0, 1);
            const depth = mix(lastDistance, distance2, f);
            const hitEast = depth * eastward, hitNorth = depth * northward;
            const hit = sampleTerrain(hitEast, hitNorth);
            const step = clamp(depth * 0.01, 38e-5, 0.58);
            const eastSlope = (sampleTerrain(hitEast + step, hitNorth).height - sampleTerrain(hitEast - step, hitNorth).height) / (2 * step);
            const northSlope = (sampleTerrain(hitEast, hitNorth + step).height - sampleTerrain(hitEast, hitNorth - step).height) / (2 * step);
            const normal = hit.water ? [0, 0, 1] : unit([-eastSlope, -northSlope, 1]);
            const index = band * columns + column, offset = index * 3;
            depths[index] = depth + 1e-3;
            material[index] = hit.water ? 1 : hit.canopy > 0.3 ? 2 : 0;
            const nearStone = stone && !hit.water ? 0.42 * (1 - smooth(0.06, 1.2, depth)) : 0;
            const { row: row2, lower, col, next, u, v } = hit;
            for (let channel = 0; channel < 3; channel++) {
              const upper = mix(maps2.colors[(row2 + col) * 4 + channel], maps2.colors[(row2 + next) * 4 + channel], u);
              const bottom2 = mix(maps2.colors[(lower + col) * 4 + channel], maps2.colors[(lower + next) * 4 + channel], u);
              const mapped = mix(upper, bottom2, v);
              const tint = (hit.polarColour ? mix(mapped, hit.polarColour[channel], hit.polarWeight) : mapped) + hit.tint;
              const leaf = hit.canopy * (channel === 1 ? 8 : -13);
              colors[offset + channel] = (nearStone ? mix(tint, stone[channel] + hit.tint, nearStone) : tint) + leaf;
              normals[offset + channel] = Math.round(normal[channel] * 127);
            }
          }
          lastRow = row;
        }
        lastDistance = distance2;
        lastSlope = slope;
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

  // js/oikoumene/worker.js
  var maps = null;
  var waiting = [];
  var sendVista = (key) => {
    const vista = buildSurfaceVista(key, maps);
    self.postMessage({ type: "vista", key, vista }, [vista.depths.buffer, vista.colors.buffer, vista.normals.buffer, vista.material.buffer]);
  };
  self.onmessage = ({ data }) => {
    if (data.type === "maps") {
      maps = { width: data.width, height: data.height, elevation: data.elevation, colors: data.colors };
      const cloud2 = buildCloudMap();
      self.postMessage({ type: "cloud", cloud: cloud2 }, [cloud2.color.buffer, ...cloud2.lightningMaps.map((m) => m.buffer)]);
      while (waiting.length)
        sendVista(waiting.shift());
    } else if (data.type === "vista") {
      if (maps)
        sendVista(data.key);
      else
        waiting.push(data.key);
    } else if (data.type === "treeline") {
      const mask = buildTreeline();
      self.postMessage({ type: "treeline", mask }, [mask.data.buffer]);
    } else if (data.type === "events") {
      const where = locationFor(data.lat, data.lon, data.height);
      self.postMessage({ type: "events", site: data.site, year: data.year, events: eclipseEvents(data.year, where) });
    }
  };
})();
