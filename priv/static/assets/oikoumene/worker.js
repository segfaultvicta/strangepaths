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
  var referenceSite = locationFor(0, 0);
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
    near: {
      compression: 6.8,
      start: 0.85,
      end: 10,
      base: 0.3,
      exaggeration: 2.3,
      roughness: 0.65,
      stone: [106, 100, 79],
      fineLook: true,
      island: {
        level: 0.3,
        hills: 0.5,
        standing: 0.85018,
        coast: 22,
        ragged: 0.18,
        gullies: { count: 9, depth: 0.35 },
        volcano: { bearing: 8, range: 9, height: 6.5, radius: 10.5, power: 0.7 },
        cones: [[132, 10, 3.2, 1.7], [232, 11.5, 3.6, 2], [262, 7, 2.2, 1.1]]
      },
      city: { bearing: 182, range: 7, radius: 4 },
      river: { width: 0.18, spring: 2.9, wander: 0.35, scratch: [4, 7], points: [
        [2.2, 5.2],
        [1.3, 2.7],
        [0.6, 0.5],
        [0.75, -1.6],
        [0.925, -3.17],
        [0.925, -6.321],
        [-1.413, -7.671],
        [-1.413, -10.821],
        [-0.9, -13.8],
        [0.5, -17.2],
        [-0.7, -20.5],
        [-0.4, -26]
      ] }
    },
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
      hills: {
        height: 0.2,
        width: 3.2,
        reach: 45,
        knoll: 0.45,
        gullies: 0.25,
        ridges: { height: 0.52, width: 3.6, spurWidth: 1.4, warp: 2.2, far: { height: 1.1, from: 2.5, to: 14 } },
        summit: { grade: 0.06, soft: 0.06, reach: 3 }
      },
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
    far: {
      compression: 7.4,
      start: 6,
      end: 24,
      base: 2.1,
      exaggeration: 6,
      roughness: 1.5,
      stone: [132, 94, 85],
      towers: [
        [8, 17, 9.5, 0.46, 4, 1],
        [31, 14, 7.8, 0.38, 3, 0],
        [56, 19, 10.5, 0.5, 4, 1],
        [79, 15, 8.4, 0.4, 3, 0],
        [104, 19, 10, 0.48, 4, 1],
        [123, 14, 8, 0.38, 3, 0],
        [143, 17, 9.6, 0.46, 4, 1],
        [166, 15, 8.6, 0.42, 3, 1],
        [190, 18, 10.2, 0.48, 4, 0],
        [216, 14, 8, 0.38, 3, 1],
        [238, 17, 9.4, 0.44, 4, 0]
      ],
      highlands: { from: 2.5, full: 12, height: 5, scale: 6, colour: [128, 60, 42], peaks: [[268, 27, 10, 14], [340, 29, 11, 12]] },
      park: { radius: 0.22, calm: 0.9, way: { bearing: 303, half: 0.0145, forecourt: 0.05 } },
      volcano: {
        bearing: 303,
        range: 22,
        radius: 20.5,
        height: 22,
        concave: 1.8,
        caldera: 0.09,
        calderaDepth: 0.12,
        tiers: [0.3, 0.46, 0.63, 0.8],
        ledge: 0.03,
        wall: 0.014,
        colour: [136, 62, 42],
        top: [112, 50, 42]
      }
    }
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
  var SYNYDRON_TOWER = __spreadProps(__spreadValues({}, TOWER), {
    floorKm: 7,
    floating: true,
    glass: true,
    eyeAtCentre: true,
    galleryApothemKm: 24e-5
  });
  var THEORIA_TOWER = __spreadProps(__spreadValues({}, TOWER), { floorKm: 0.04 });
  var TOWERS = { near: SYNYDRON_TOWER, pole: TOWER, alsos: ALSOS_TOWER, rim: THEORIA_TOWER, far: TOWER };
  var towerFor = (key) => {
    var _a2;
    return (_a2 = TOWERS[key]) != null ? _a2 : null;
  };
  var AXES = [0, 1, 2, 3].map((k) => [Math.cos(k * Math.PI / 4), Math.sin(k * Math.PI / 4)]);
  var eyeAboveGroundKm = (key) => {
    var _a2, _b2;
    return ((_b2 = (_a2 = towerFor(key)) == null ? void 0 : _a2.floorKm) != null ? _b2 : 0) + EYE_KM;
  };

  // js/oikoumene/sim/land.js
  var LAND_REACH = 27;
  function landHeight(land, east, north) {
    const { size, height } = land;
    const x = clamp((east + LAND_REACH) / (2 * LAND_REACH) * size - 0.5, 0, size - 1.001);
    const y = clamp((LAND_REACH - north) / (2 * LAND_REACH) * size - 0.5, 0, size - 1.001);
    const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * size + i;
    return (height[k] * (1 - u) + height[k + 1] * u) * (1 - v) + (height[k + size] * (1 - u) + height[k + size + 1] * u) * v;
  }

  // js/oikoumene/sim/massif.js
  var MASSIF_SEA_KM = 0;
  var lerpMap = (map, values, east, north) => {
    const { size, reach } = map;
    const x = clamp((east + reach) / (2 * reach) * size - 0.5, 0, size - 1.001);
    const y = clamp((reach - north) / (2 * reach) * size - 0.5, 0, size - 1.001);
    const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * size + i;
    return (values[k] * (1 - u) + values[k + 1] * u) * (1 - v) + (values[k + size] * (1 - u) + values[k + size + 1] * u) * v;
  };
  var inNear = (massif, east, north) => Math.abs(east) < massif.near.reach && Math.abs(north) < massif.near.reach;
  var massifHeight = (massif, east, north) => inNear(massif, east, north) ? lerpMap(massif.near, massif.near.height, east, north) : lerpMap(massif.far, massif.far.height, east, north);
  var massifWet = (massif, east, north) => lerpMap(massif.far, massif.far.wet, east, north);
  var massifSummit = (massif) => massifHeight(massif, 0, 0);

  // js/oikoumene/sim/wadi.js
  function wadiRelief(wadi, east, north) {
    const { size, reach, relief } = wadi;
    const fx = (east + reach) / (2 * reach) * size - 0.5, fy = (reach - north) / (2 * reach) * size - 0.5;
    if (fx < 0 || fy < 0 || fx >= size - 1 || fy >= size - 1)
      return 0;
    const i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, k = j * size + i;
    return (relief[k] * (1 - u) + relief[k + 1] * u) * (1 - v) + (relief[k + size] * (1 - u) + relief[k + size + 1] * u) * v;
  }

  // js/oikoumene/sim/terrain.js
  var ISLAND_SEA_KM = -0.05;
  var islandShore = (island, bearing) => island.coast * (1 + island.ragged * (noise(Math.cos(bearing) * 2.5 + 7, Math.sin(bearing) * 2.5 - 3) - 0.5) * 2);
  var ISLE_SEA_DEEP = [18, 52, 96];
  var ISLE_SEA_SHALLOW = [56, 168, 170];
  var ISLE_SAND = [222, 206, 160];
  var ISLE_SHALLOWS_KM = 2.2;
  var VISTA_UNDER_KM = 0.06;
  var MASSIF_VIEW_KM = 355;
  var LAND_PLAIN = [92, 112, 56];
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
    const built = surfaceTerrainStyles[key].island;
    if (built && (maps2 == null ? void 0 : maps2.land))
      return (east, north) => {
        const inland = islandShore(built, Math.atan2(east, north)) - Math.hypot(east, north), water = inland <= 0;
        const height = water ? ISLAND_SEA_KM : Math.max(ISLAND_SEA_KM, landHeight(maps2.land, east, north) - VISTA_UNDER_KM * smooth(0, 1.5, inland));
        return {
          height,
          water,
          inland,
          polarWeight: 1,
          polarColour: water ? ISLE_SEA_DEEP : LAND_PLAIN,
          snowLift: 0,
          rock: 0,
          bare: 0,
          volcanic: 0,
          ruddy: 0,
          way: 0,
          wayKerb: 0,
          park: 0,
          parkTree: 0,
          parkPath: 0,
          city: 0,
          isleUp: -1,
          gully: 0,
          river: 0,
          riverBank: 0,
          row: 0,
          lower: 0,
          col: 0,
          next: 0,
          u: 0,
          v: 0,
          tint: 0,
          canopy: 0,
          valley: 0
        };
      };
    if (key === "rim" && (maps2 == null ? void 0 : maps2.massif))
      return (east, north) => {
        const h = massifHeight(maps2.massif, east, north), water = h <= MASSIF_SEA_KM;
        const height = water ? MASSIF_SEA_KM : Math.max(MASSIF_SEA_KM, h - VISTA_UNDER_KM);
        const wet = massifWet(maps2.massif, east, north);
        return {
          height,
          water,
          inland: water ? 0 : 1,
          polarWeight: 1,
          polarColour: water ? ISLE_SEA_DEEP : height > 5.6 ? [220, 226, 236] : wet > 0.5 ? [52, 78, 50] : [132, 108, 82],
          snowLift: 0,
          rock: 0,
          bare: 0,
          volcanic: 0,
          ruddy: 0,
          way: 0,
          wayKerb: 0,
          park: 0,
          parkTree: 0,
          parkPath: 0,
          city: 0,
          isleUp: -1,
          gully: 0,
          river: 0,
          riverBank: 0,
          row: 0,
          lower: 0,
          col: 0,
          next: 0,
          u: 0,
          v: 0,
          tint: 0,
          canopy: 0,
          valley: 0
        };
      };
    const observer = sites[key];
    const style = surfaceTerrainStyles[key];
    const polar = key === "pole" ? polarMeans(maps2) : null;
    const latitude = observer.lat * rad, longitude = observer.lon * rad;
    const zenith = [cos(latitude) * cos(longitude), cos(latitude) * sin(longitude), sin(latitude)];
    const eastward = [-sin(longitude), cos(longitude), 0];
    const northward = [-sin(latitude) * cos(longitude), -sin(latitude) * sin(longitude), cos(latitude)];
    let summitTop = null;
    let rangeTop = null;
    let parkLevel = null;
    const hillShape = (east, north) => {
      const { height: hillHeight, width: hillWidth, ridges } = style.hills;
      const swell = noise(east / hillWidth + 41, north / hillWidth - 17);
      const bump = noise(east / (hillWidth * 0.38) - 8, north / (hillWidth * 0.38) + 23);
      const shape = clamp((swell * 0.75 + bump * 0.25 - 0.5) * 2.4 + 0.5, 0, 1);
      const rounded = shape * shape * (3 - 2 * shape);
      let height = hillHeight * (rounded - 0.5);
      if (!ridges)
        return { height, slope: rounded, valley: 1 - smooth(0.18, 0.5, rounded) };
      const warp = ridges.warp;
      const we = east + warp * (noise(east / 6.3 + 3, north / 6.3 - 5) - 0.5), wn = north + warp * (noise(east / 6.3 - 9, north / 6.3 + 11) - 0.5);
      const crest = (n) => 1 - Math.abs(2 * n - 1);
      const main = crest(noise(we / ridges.width + 12, wn / ridges.width - 31));
      const spur = crest(noise(we / ridges.spurWidth - 4, wn / ridges.spurWidth + 19));
      const ridge = 1 - (1 - main) ** 2.2;
      const lifted = clamp(ridge * 0.8 + 0.32 * spur * spur * smooth(0.15, 0.7, main), 0, 1);
      const range = Math.hypot(east, north);
      const ridgeHeight = ridges.far ? mix(ridges.height, ridges.far.height, smooth(ridges.far.from, ridges.far.to, range)) : ridges.height;
      height += ridgeHeight * (lifted - 0.45);
      return { height, slope: lifted, valley: Math.max(1 - smooth(0.12, 0.42, lifted), 0.6 * (1 - smooth(0.18, 0.5, rounded))) };
    };
    const pillarHills = style.hills ? hillShape(0, 0).height : 0;
    const sampler = (east, north) => {
      var _a2, _b2, _c, _d, _e, _f, _g, _h;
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
        const { height: hillHeight, reach, knoll: rise = 0 } = style.hills;
        const fade = (1 - smooth(reach * 0.6, reach, range)) * smooth(0.02, 0.12, regionalHeight);
        if (fade > 0) {
          const here = hillShape(east, north);
          let hills = here.height;
          if (style.hills.gullies) {
            const e = 0.05;
            const fall = [hillShape(east + e, north).height - here.height, hillShape(east, north + e).height - here.height];
            const length = Math.hypot(fall[0], fall[1]) || 1;
            const dx = fall[0] / length, dy = fall[1] / length;
            const across = (east * -dy + north * dx) / 0.5, down = (east * dx + north * dy) / 2.2;
            const crease = 1 - Math.abs(2 * noise(across + 5, down - 3) - 1);
            const slope = 4 * here.slope * (1 - here.slope) * smooth(0.15, 0.6, range);
            hills -= hillHeight * style.hills.gullies * slope * (crease ** 3 - 0.15);
            hills += hillHeight * 0.03 * slope * Math.sin(here.slope * Math.PI * 7);
          }
          if (style.hills.summit) {
            const { grade, soft, reach: summitReach } = style.hills.summit;
            const ceiling = pillarHills + grade * range;
            const k = soft, h = clamp(0.5 + 0.5 * (ceiling - hills) / k, 0, 1);
            const capped = mix(ceiling, hills, h) - k * h * (1 - h);
            hills = mix(capped, hills, smooth(summitReach, summitReach * 2, range));
          }
          relief += fade * hills;
          valley = fade * here.valley;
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
      let park = 0, parkTree = 0, parkPath = 0;
      const parkStyle = style.park;
      if (parkStyle && parkLevel !== null) {
        const { radius, calm } = parkStyle;
        const settle = 1 - smooth(calm, calm * 2.2, range);
        height = mix(height, parkLevel + 15e-4 * (noise(east / 0.08 + 2, north / 0.08 - 5) - 0.5), settle);
        park = 1 - smooth(radius * 0.85, radius, range);
        if (park > 0) {
          const bearing = Math.atan2(east, north);
          const spoke = Math.min(...[303, 33, 123, 213].map((b) => {
            const a = bearing - b * rad;
            return Math.abs(Math.sin(a)) * range + (Math.cos(a) < 0 ? 1 : 0);
          }));
          const ring = Math.abs(range - radius * 0.45);
          parkPath = (1 - smooth(16e-4, 26e-4, Math.min(spoke, ring))) * smooth(0.012, 0.016, range);
        }
      }
      let way = 0, wayKerb = 0;
      if ((parkStyle == null ? void 0 : parkStyle.way) && style.volcano) {
        const wb = parkStyle.way.bearing * rad;
        const along = east * sin(wb) + north * cos(wb), across = Math.abs(east * cos(wb) - north * sin(wb));
        const end = style.volcano.range - style.volcano.radius * 0.962;
        const half = parkStyle.way.half;
        const on = smooth(parkStyle.radius * 0.8, parkStyle.radius * 0.95, along) * (1 - smooth(end + 0.02, end + 0.06, along));
        way = on * (1 - smooth(half * 0.82, half * 0.88, across));
        wayKerb = on * smooth(half * 0.82, half * 0.88, across) * (1 - smooth(half, half * 1.06, across));
        const court = parkStyle.way.forecourt;
        if (court) {
          const centre = parkStyle.radius + court * 0.4;
          const box = Math.max(Math.abs(along - centre), across) / (court / 2);
          const inside2 = 1 - smooth(0.95, 1, box);
          const kerb = smooth(0.9, 0.95, box) * inside2 + smooth(0.97, 1, box) * (1 - smooth(1, 1.04, box));
          const inset = smooth(0.62, 0.66, box) * (1 - smooth(0.7, 0.74, box));
          way = Math.max(way, inside2 * (1 - kerb) * (1 - inset * 0.6));
          wayKerb = Math.max(wayKerb * (1 - inside2), Math.max(kerb, inset * 0.6) * (1 - way));
        }
      }
      let volcanic = 0, ruddy = 0, wadiRise = 0;
      const volcano = style.volcano;
      if (volcano) {
        const b = volcano.bearing * rad;
        const dx = east - volcano.range * sin(b), dy = north - volcano.range * cos(b);
        const dRaw = Math.hypot(dx, dy) / volcano.radius;
        let d = dRaw;
        for (const at of (_e = volcano.tiers) != null ? _e : [])
          d += -clamp(dRaw - at, 0, volcano.ledge) + volcano.ledge / volcano.wall * clamp(dRaw - at - volcano.ledge, 0, volcano.wall);
        if (parkLevel !== null)
          height = mix(height, parkLevel, 1 - smooth(0.98, 1.12, dRaw));
        const highlands = style.highlands;
        if (highlands)
          ruddy = Math.max(ruddy, 0.85 * (1 - park));
        if (highlands && parkLevel !== null) {
          const rise = maps2.wadi ? smooth(highlands.from, highlands.from + 2, range) * smooth(1, 1.15, dRaw) : smooth(highlands.from, highlands.full, range) * smooth(1, 1.7, dRaw);
          if (rise > 0) {
            const sc = highlands.scale;
            if (maps2.wadi) {
              height += rise * wadiRelief(maps2.wadi, east, north);
              wadiRise = rise;
            } else {
              const n1 = 1 - Math.abs(2 * noise(east / sc + 3, north / sc - 7) - 1);
              const n2 = 1 - Math.abs(2 * noise(east / (sc * 0.4) - 11, north / (sc * 0.4) + 5) - 1);
              const n3 = noise(east / (sc * 2.6) + 2, north / (sc * 2.6) + 9);
              height += rise * highlands.height * (Math.pow(n1, 1.6) * 0.65 + n2 * 0.2 + 0.35 * n3);
            }
            ruddy = Math.max(ruddy, rise);
          }
          for (const [pb, pr, pRadius, pHeight] of maps2.wadi ? [] : (_f = highlands.peaks) != null ? _f : []) {
            const bb = pb * rad, px = east - pr * sin(bb), py = north - pr * cos(bb);
            const pd = Math.hypot(px, py) / pRadius;
            if (pd < 1) {
              const around = Math.atan2(px, py);
              const rib = 1 - (2 * noise(Math.cos(around) * 3 + pd + 5, Math.sin(around) * 3 - pd - 2) - 1) ** 2;
              height += pHeight * Math.pow(1 - pd, 1.7) * (1 + 0.12 * (rib - 0.5)) * smooth(0.75, 1.1, dRaw);
              ruddy = Math.max(ruddy, smooth(1, 0.8, pd));
            }
          }
        }
        if (dRaw < 1) {
          const { height: peak, concave, caldera, calderaDepth } = volcano;
          let shape = cachedVolcanoProfile(volcano).shape(dRaw);
          shape += 0.025 * Math.exp(-(((d - caldera) / 0.03) ** 2));
          const around = Math.atan2(dx, dy);
          const rib = 1 - (2 * noise(Math.cos(around) * 4.5 + d * 0.8 + 3, Math.sin(around) * 4.5 - d * 0.5 - 7) - 1) ** 2;
          const onTier = Math.max(0, ...((_g = volcano.tiers) != null ? _g : []).map((at) => smooth(at - 0.012, at, dRaw) * (1 - smooth(at + volcano.ledge + volcano.wall, at + volcano.ledge + volcano.wall + 0.012, dRaw))));
          shape *= 1 + (0.06 * (rib - 0.5) * smooth(caldera, 0.4, d) + 0.03 * (noise(dx / 1.3 + 5, dy / 1.3 - 2) - 0.5)) * (1 - onTier);
          height += peak * shape * (1 - smooth(0.96, 1, dRaw));
          volcanic = smooth(1, 0.94, dRaw);
          snowLift = dRaw;
        }
      }
      let city = 0, dry = false, sea = false, isleUp = -1, inland = 0, gully = 0;
      const island = style.island, cityStyle = style.city;
      if (island) {
        const { level } = island;
        const cityAt = cityStyle ? Math.hypot(east - cityStyle.range * sin(cityStyle.bearing * rad), north - cityStyle.range * cos(cityStyle.bearing * rad)) / cityStyle.radius : 9;
        const ridged = 1 - Math.abs(2 * noise(east / 2.6 + 4, north / 2.6 - 6) - 1);
        const hills = island.hills * Math.pow(ridged, 2.2) * smooth(1.15, 1.7, cityAt) + 0.06 * noise(east / 0.9 + 1, north / 0.9 + 3);
        let h = level + hills, up = 0;
        const v2 = island.volcano, vb = v2.bearing * rad;
        const dv = Math.hypot(east - v2.range * sin(vb), north - v2.range * cos(vb)) / v2.radius;
        if (dv < 1) {
          const around2 = Math.atan2(east - v2.range * sin(vb), north - v2.range * cos(vb));
          const rib = 1 - (2 * noise(Math.cos(around2) * 5 + 3, Math.sin(around2) * 5 - 2 + dv * 2) - 1) ** 2;
          const fall = (v2.height - level) * (1 - Math.pow(dv, v2.power)) * (1 + 0.05 * (rib - 0.5) * smooth(0.05, 0.3, dv)) * smooth(1, 0.82, dv);
          const gc = island.gullies.count;
          const g = 1 - Math.abs(2 * noise(Math.cos(around2) * gc, Math.sin(around2) * gc + dv * 1.6) - 1);
          const g2 = 1 - Math.abs(2 * noise(Math.cos(around2) * gc * 2.6 + 11, Math.sin(around2) * gc * 2.6 - 4 + dv * 4.5) - 1);
          const flank = smooth(0.08, 0.3, dv) * (1 - smooth(0.7, 0.95, dv));
          const scour = (Math.pow(1 - g, 2.2) * 0.75 + Math.pow(1 - g2, 2) * 0.35 * smooth(0.15, 0.4, dv)) * flank;
          h = Math.max(h, level + fall - island.gullies.depth * scour);
          gully = Math.max(gully, Math.min(1, scour));
          up = Math.max(up, 1 - Math.pow(dv, v2.power));
        }
        for (const [cb, cr, cRadius, cHeight] of island.cones) {
          const bb = cb * rad, dx = east - cr * sin(bb), dy = north - cr * cos(bb);
          const d = Math.hypot(dx, dy) / cRadius;
          if (d < 1) {
            const ca = Math.atan2(dx, dy);
            const cg = 1 - Math.abs(2 * noise(Math.cos(ca) * 11 + cb, Math.sin(ca) * 11 - cb + d * 1.6) - 1);
            const cg2 = 1 - Math.abs(2 * noise(Math.cos(ca) * 26 - cb, Math.sin(ca) * 26 + cb + d * 3.5) - 1);
            const scored = (Math.pow(1 - cg, 1.8) * 0.75 + Math.pow(1 - cg2, 1.8) * 0.35) * smooth(0.15, 0.35, d) * (1 - smooth(0.7, 0.95, d));
            const cone = cHeight * Math.pow(1 - d, 1.25) - cHeight * 0.12 * (1 - smooth(0.06, 0.16, d)) - cHeight * 0.12 * scored;
            gully = Math.max(gully, scored);
            h = Math.max(h, level + cone);
            up = Math.max(up, 0.75 * Math.pow(1 - d, 1.25));
          }
        }
        height = h;
        const around = Math.atan2(east, north);
        const shore = islandShore(island, around);
        const out = smooth(shore * 0.9, shore, range);
        height = mix(height, ISLAND_SEA_KM, out);
        sea = range >= shore;
        dry = !sea;
        isleUp = up;
        inland = shore - range;
      }
      if (cityStyle) {
        const b = cityStyle.bearing * rad;
        const dc = Math.hypot(east - cityStyle.range * sin(b), north - cityStyle.range * cos(b)) / cityStyle.radius;
        height = mix(height, (_h = island == null ? void 0 : island.level) != null ? _h : height, 1 - smooth(1, 1.08, dc));
        city = 1 - smooth(0.975, 0.99, dc);
        if (dc < 1.1) {
          dry = true;
          sea = false;
        }
      }
      let river = 0, riverBank = 0;
      const riverStyle = style.river;
      if (riverStyle && !sea) {
        const pts = riverStyle.points, [s0, s1] = riverStyle.scratch;
        const nearCity = cityStyle ? smooth(1.05, 1.5, Math.hypot(east - cityStyle.range * sin(cityStyle.bearing * rad), north - cityStyle.range * cos(cityStyle.bearing * rad)) / cityStyle.radius) : 1;
        let best = Infinity, at = 0, straight = false;
        for (let i = 0; i < pts.length - 1; i++) {
          const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
          const inScratch = i >= s0 && i < s1;
          const w = inScratch ? 0 : riverStyle.wander * nearCity;
          const qx = east + w * (noise(north / 1.3 + 3, east / 1.3 - 1) - 0.5) * 2, qy = north + w * (noise(east / 1.3 - 6, north / 1.3 + 4) - 0.5) * 2;
          const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
          const t = clamp(((qx - ax) * dx + (qy - ay) * dy) / len2, 0, 1);
          const d = Math.hypot(qx - ax - t * dx, qy - ay - t * dy);
          if (d < best) {
            best = d;
            at = i + t;
            straight = inScratch;
          }
        }
        const half = riverStyle.width / 2 * (straight ? 1 : mix(0.35, 1, smooth(0, s0, at)));
        river = 1 - smooth(half * 0.55, half * 1.05, best);
        riverBank = smooth(half * 0.7, half * 1.05, best) * (1 - smooth(half * 1.2, half * 1.9, best));
        if (river > 0) {
          height -= 0.025 * river;
          dry = true;
        }
      }
      return {
        height,
        snowLift,
        rock,
        bare,
        volcanic,
        ruddy,
        wadiRise,
        way,
        wayKerb,
        park,
        parkTree,
        parkPath,
        city,
        isleUp,
        inland,
        gully,
        river,
        riverBank,
        row,
        lower,
        col,
        next,
        u,
        v,
        water: sea || regionalHeight <= 0 && !dry,
        tint,
        canopy,
        polarWeight,
        polarColour,
        valley
      };
    };
    if (style.park)
      parkLevel = sampler(0, 0).height;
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
    var _a2, _b2, _c, _d, _e;
    const sampleTerrain = makeTerrainSampler(key, maps2);
    const { stone } = surfaceTerrainStyles[key];
    const columns = VISTA_COLUMNS, rows = VISTA_ROWS, highest = 1, bottom = -1;
    const rowScale = (rows - 1) / (highest - bottom);
    const depths = new Float32Array(columns * rows);
    const colors = new Uint8ClampedArray(columns * rows * 3);
    const normals = new Int8Array(columns * rows * 3);
    const material = new Uint8Array(columns * rows);
    const massif = key === "rim" && (maps2 == null ? void 0 : maps2.massif);
    const eye = ((_b2 = (_a2 = surfaceTerrainStyles[key].island) == null ? void 0 : _a2.standing) != null ? _b2 : massif ? massifSummit(maps2.massif) : sampleTerrain(0, 0).height) + eyeAboveGroundKm(key);
    const distances = [];
    const reach = massif ? MASSIF_VIEW_KM : (_c = surfaceTerrainStyles[key].maxDistance) != null ? _c : 545;
    const curvature = massif ? 1 : (_d = surfaceTerrainStyles[key].curvature) != null ? _d : 1;
    const snow = massif ? null : surfaceTerrainStyles[key].snow;
    const coastal = surfaceTerrainStyles[key].island;
    const [coastFrom, coastTo] = coastal ? [coastal.coast * (1 - coastal.ragged) * 0.98, coastal.coast * (1 + coastal.ragged) * 1.02] : [0, 0];
    for (let distance2 = 24e-5; distance2 < reach; distance2 *= distance2 >= coastFrom && distance2 < coastTo ? 1.007 : 1.053)
      distances.push(distance2);
    const look = (distance2, surface, eastward, northward) => {
      var _a3, _b3, _c2, _d2, _e2, _f, _g, _h, _i, _j, _k, _l, _m;
      const east = distance2 * eastward, north = distance2 * northward;
      const step = clamp(distance2 * 0.01, 38e-5, 0.58);
      const eastSlope = (sampleTerrain(east + step, north).height - sampleTerrain(east - step, north).height) / (2 * step);
      const northSlope = (sampleTerrain(east, north + step).height - sampleTerrain(east, north - step).height) / (2 * step);
      const normal = surface.water ? [0, 0, 1] : unit([-eastSlope, -northSlope, 1]);
      const nearStone = stone && !surface.water ? 0.42 * (1 - smooth(0.06, 1.2, distance2)) : 0;
      const line = snow ? snow.line + ((_a3 = surface.snowLift) != null ? _a3 : 0) : 0;
      const ease = ((_b3 = snow == null ? void 0 : snow.farEase) != null ? _b3 : 0) * smooth((_d2 = (_c2 = snow == null ? void 0 : snow.farAt) == null ? void 0 : _c2[0]) != null ? _d2 : 0, (_f = (_e2 = snow == null ? void 0 : snow.farAt) == null ? void 0 : _e2[1]) != null ? _f : 1, distance2);
      const [flatFrom, flatTo] = ((_g = snow == null ? void 0 : snow.slope) != null ? _g : [0.55, 0.85]).map((v2) => v2 - ease);
      const snowCover = snow && !surface.water ? smooth(line, line + (snow.full - snow.line), surface.height) * smooth(flatFrom, flatTo, normal[2]) * (1 - ((_h = surface.bare) != null ? _h : 0)) : 0;
      const treeline = (_i = surfaceTerrainStyles[key].forest) == null ? void 0 : _i.treeline;
      const rockCover = surface.water ? 0 : Math.max(treeline ? smooth(treeline, treeline + 0.6, surface.height) * (1 - surface.canopy) : 0, (_j = surface.rock) != null ? _j : 0);
      const { row, lower, col, next, u, v } = surface;
      const colour = [0, 1, 2].map((channel) => {
        var _a4, _b4, _c3, _d3, _e3, _f2, _g2, _h2, _i2, _j2, _k2;
        const upper = mix(maps2.colors[(row + col) * 4 + channel], maps2.colors[(row + next) * 4 + channel], u);
        const lowerRow = mix(maps2.colors[(lower + col) * 4 + channel], maps2.colors[(lower + next) * 4 + channel], u);
        const mapped = mix(upper, lowerRow, v);
        const tint = (surface.polarColour ? mix(mapped, surface.polarColour[channel], surface.polarWeight) : mapped) + surface.tint;
        const leaf = surface.canopy * (channel === 1 ? 8 : -13);
        const ground = (nearStone ? mix(tint, stone[channel] + surface.tint, nearStone) : tint) + leaf;
        const bare = rockCover ? mix(ground, [98, 92, 86][channel] + surface.tint * 0.5, rockCover) : ground;
        const volcano = surfaceTerrainStyles[key].volcano;
        const red = surface.volcanic && volcano ? mix(bare, mix(volcano.colour[channel], volcano.top[channel], smooth(0.8, 0.1, surface.snowLift)) + surface.tint * 0.4, surface.volcanic) : bare;
        const highlandColour = (_a4 = surfaceTerrainStyles[key].highlands) == null ? void 0 : _a4.colour;
        const ruddied = surface.ruddy && highlandColour ? mix(red, highlandColour[channel] + surface.tint * 0.5, surface.ruddy * (1 - ((_b4 = surface.volcanic) != null ? _b4 : 0))) : red;
        let tended = ruddied;
        if (surface.park) {
          const lawn = [62 + surface.tint * 0.3, 96 + surface.tint * 0.4, 52][channel];
          tended = mix(tended, lawn, surface.park);
          tended = mix(tended, [176, 160, 136][channel], surface.parkPath * surface.park);
          tended = mix(tended, [34, 58, 38][channel] * (0.8 + 0.3 * surface.parkTree), surface.parkTree > 0 ? surface.park : 0);
        }
        if (surface.way || surface.wayKerb) {
          tended = mix(tended, [75, 34, 23][channel], (_c3 = surface.wayKerb) != null ? _c3 : 0);
          tended = mix(tended, [170, 76, 46][channel] + surface.tint * 0.15, (_d3 = surface.way) != null ? _d3 : 0);
        }
        if (surface.isleUp > -1) {
          const n = noise(east / 1.7 + 3, north / 1.7 - 8), fine = noise(east / 0.45 - 2, north / 0.45 + 6);
          const around = Math.atan2(east, north);
          const streak = noise(Math.cos(around) * 14 + 5, Math.sin(around) * 14 - 1 + distance2 * 0.15);
          if (surface.water) {
            const shallow = smooth(-ISLE_SHALLOWS_KM, 0, surface.inland);
            tended = mix(ISLE_SEA_DEEP[channel], ISLE_SEA_SHALLOW[channel], shallow);
          } else {
            const up = clamp(surface.isleUp, 0, 1);
            const region = noise(east / 6 + 9, north / 6 - 4);
            const clump = noise(east / 1.3 - 5, north / 1.3 + 2) * 0.62 + noise(east / 0.42 + 3, north / 0.42 - 1) * 0.38;
            const rise = clamp((surface.height - 0.3) / 0.5, 0, 1);
            const threshold = 0.47 - 0.2 * (region - 0.5) + 0.1 * rise;
            const forest = Math.max(smooth(threshold - 0.1, threshold + 0.1, clump), smooth(0.5, 0.85, (_e3 = surface.gully) != null ? _e3 : 0) * 0.9) * (1 - smooth(0.45, 0.6, surface.isleUp));
            const crowns = 0.78 + 0.36 * noise(east / 0.07 + 2, north / 0.07 - 9);
            const grass = mix([88, 130, 54][channel], [164, 152, 72][channel], clamp(smooth(0.3, 0.75, n) * 0.6 + rise * 0.5 - ((_f2 = surface.gully) != null ? _f2 : 0) * 0.4, 0, 1));
            const plain = mix(grass, [34, 72, 40][channel] * crowns, forest);
            const lower2 = mix(mix([62, 110, 48][channel], [34, 72, 40][channel] * crowns, forest), [160, 118, 52][channel], smooth(0.34, 0.52, up + 0.12 * (streak - 0.5)));
            const upper2 = mix([160, 118, 52][channel], [142, 62, 38][channel], smooth(0.5, 0.7, up + 0.15 * (streak - 0.5)));
            const top = mix(upper2, [46, 40, 40][channel], smooth(0.74, 0.92, up + 0.12 * (streak - 0.5)));
            let ground2 = up < 0.02 ? plain : mix(plain, lower2, smooth(0, 0.06, up));
            if (up >= 0.45)
              ground2 = mix(lower2, top, smooth(0.45, 0.6, up));
            ground2 = mix(ground2, [214, 196, 58][channel], smooth(0.72, 0.8, streak) * smooth(0.82, 0.95, up) * 0.8);
            ground2 = mix(ground2, [96, 90, 86][channel], smooth(0.6, 0.8, up) * smooth(0.55, 0.75, fine) * 0.6);
            ground2 = mix(ground2, ground2 * 0.72, smooth(0.3, 0.8, (_g2 = surface.gully) != null ? _g2 : 0) * smooth(0.1, 0.3, up));
            ground2 = ground2 * (0.88 + 0.24 * fine);
            const beach = smooth(0.35, 0.1, surface.inland) * (surface.city ? 0 : 1);
            tended = mix(ground2, ISLE_SAND[channel], beach);
            tended = mix(tended, [52, 64, 44][channel], ((_h2 = surface.riverBank) != null ? _h2 : 0) * 0.8);
            tended = mix(tended, [44, 104, 118][channel], (_i2 = surface.river) != null ? _i2 : 0);
          }
        }
        if (surface.city)
          tended = mix(tended, [196, 188, 170][channel] + surface.tint * 0.2, surface.city * (1 - Math.max((_j2 = surface.river) != null ? _j2 : 0, ((_k2 = surface.riverBank) != null ? _k2 : 0) * 0.8)));
        return snowCover ? mix(tended, [226, 234, 248][channel], snowCover) : tended;
      });
      return { normal, colour, water: surface.water, canopy: surface.canopy, valley: surface.valley, volcanic: (_k = surface.volcanic) != null ? _k : 0, way: (_l = surface.way) != null ? _l : 0, wayKerb: (_m = surface.wayKerb) != null ? _m : 0 };
    };
    const fineLook = surfaceTerrainStyles[key].fineLook && !(surfaceTerrainStyles[key].island && maps2.land);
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
            const city = mix(before.volcanic, here.volcanic, f) > 0.5;
            material[index] = (water ? 1 : mix(before.canopy, here.canopy, f) > 0.3 ? 2 : city ? 3 : 0) | valleyLevel << 3;
            const own = fineLook && row - lastRow > 1 && f > 0 && f < 1 && !water ? look(depth, sampleTerrain(depth * eastward, depth * northward), eastward, northward) : null;
            const normal = water ? [0, 0, 1] : own ? own.normal : unit([0, 1, 2].map((i) => mix(before.normal[i], here.normal[i], f)));
            for (let channel = 0; channel < 3; channel++) {
              colors[offset + channel] = own ? own.colour[channel] : mix(before.colour[channel], here.colour[channel], f);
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
    const view = { height: eye, level: (_e = surfaceTerrainStyles[key].island) == null ? void 0 : _e.level };
    return { columns, rows, rowScale, highest, bottom, depths, colors, normals, material, eye: view };
  }
  var volcanoProfiles = /* @__PURE__ */ new WeakMap();
  function cachedVolcanoProfile(volcano) {
    let profile = volcanoProfiles.get(volcano);
    if (!profile)
      volcanoProfiles.set(volcano, profile = volcanoProfile(volcano));
    return profile;
  }
  function volcanoProfile(volcano) {
    const { tiers = [], ledge = 0, wall = 1, concave, caldera, calderaDepth } = volcano;
    const warp = (d) => tiers.reduce((w, at) => w - Math.min(Math.max(d - at, 0), ledge) + ledge / wall * Math.min(Math.max(d - at - ledge, 0), wall), d);
    const curve = (w) => Math.pow(Math.max(1 - w, 0), concave);
    const ws = [caldera, 1, ...tiers.flatMap((at) => [warp(at), warp(at + ledge + wall)])].filter((w) => w >= caldera && w <= 1).sort((a, b) => a - b);
    const knots = ws.filter((w, i) => i === 0 || w - ws[i - 1] > 1e-6).map((w) => [w, curve(w)]);
    const flank = (w) => {
      for (let i = 1; i < knots.length; i++)
        if (w <= knots[i][0]) {
          const [w0, h0] = knots[i - 1], [w1, h1] = knots[i];
          return h0 + (h1 - h0) * (w - w0) / Math.max(w1 - w0, 1e-9);
        }
      return 0;
    };
    const shape = (d) => {
      const w = warp(d);
      return w > caldera ? flank(w) : curve(caldera) - calderaDepth * (1 - (w / caldera) ** 2);
    };
    return { warp, knots, shape };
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
  var SEAM_DEG = 6;
  function bodyTop(azimuth, rank = RANKS[0]) {
    const a = wrap(azimuth, 360), w = smooth(360 - SEAM_DEG, 360, a);
    return w > 0 ? mix(crownLine(a, rank), crownLine(a - 360, rank), w) : crownLine(a, rank);
  }
  function crownLine(azimuth, rank) {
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
    let disabled = false;
    const open = () => {
      if (disabled)
        return Promise.resolve(null);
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
      disable() {
        disabled = true;
      },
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

  // js/oikoumene/sim/city.js
  var rad2 = Math.PI / 180;
  function cityCircle(key = "near") {
    const city = surfaceTerrainStyles[key].city;
    const b = city.bearing * rad2;
    return { east: city.range * Math.sin(b), north: city.range * Math.cos(b), radius: city.radius };
  }
  var CITY_STONE = [196, 188, 170];
  var RIVER_WATER = [44, 104, 118];
  var QUAY = [120, 112, 100];
  var RING_IN = 0.11;
  var RING_WIDTH = 0.16;
  var PAVING = [46, 36, 58];
  var KERB = [214, 208, 194];
  var MEDIAN = [82, 112, 62];
  var TREE = [40, 74, 44];
  var GOLD = [196, 160, 84];
  var BRIDGE = [170, 162, 150];
  var SEED_R = 1.35;
  var OUTER_R = 3;
  var AVENUE = [46, 36, 58];
  var ROAD_KERB = [70, 58, 84];
  var GARDEN = [86, 114, 70];
  var PUPIL = [26, 32, 40];
  var deg = Math.PI / 180;
  var seedCentres = [0, 1, 2, 3, 4, 5].map((i) => [SEED_R * Math.cos((30 + 60 * i) * deg), SEED_R * Math.sin((30 + 60 * i) * deg)]);
  var sigilLenses = [
    ...[0, 1, 2, 3, 4, 5].map((i) => {
      const a = (30 + 60 * i) * deg;
      return [SEED_R / 2 * Math.cos(a), SEED_R / 2 * Math.sin(a), a, SEED_R * 0.98, SEED_R * 0.5, i !== 0 && i !== 3];
    }),
    ...[0, 2, 3, 5].map((i) => {
      const a = 60 * i * deg, m = SEED_R * (1 + Math.sqrt(3)) / 2;
      return [m * Math.cos(a), m * Math.sin(a), a, SEED_R * (Math.sqrt(3) - 1) * 0.98, SEED_R * 0.36, true];
    }),
    ...Array.from({ length: 12 }, (_, i) => {
      const a = (15 + 30 * i) * deg;
      return [OUTER_R * Math.cos(a), OUTER_R * Math.sin(a), a + Math.PI / 2, 0.62, 0.26, true];
    })
  ];
  var sigilPools = [[0, 0, 0.3], [...seedCentres[0], 0.34], [...seedCentres[3], 0.34]];
  var PUPIL_FRACTION = 0.13;
  var IRIS_FRACTION = 0.32;
  var lensParts = sigilLenses.map(([cu, cv, a, len, wid, iris]) => ({ cu, cv, ca: Math.cos(a), sa: Math.sin(a), half: len / 2, wid, iris, reach2: (len / 2 + 0.02) ** 2 }));
  var hyp = (a, b) => Math.sqrt(a * a + b * b);
  var inBand = (v, a, b, edge) => smooth(a - edge, a + edge, v) * (1 - smooth(b - edge, b + edge, v));
  function blend(c, to, f, k = 1) {
    if (f <= 0)
      return;
    c[0] += (to[0] * k - c[0]) * f;
    c[1] += (to[1] * k - c[1]) * f;
    c[2] += (to[2] * k - c[2]) * f;
  }
  function sigil(u, v, c, edge, x, y) {
    const fine = 0.96 + 0.08 * noise(x / 0.04 + 7, y / 0.04 - 5);
    const avenue = (d, w) => d > w + 0.01 || d < -w - 0.01 ? 0 : inBand(d, -w, w, edge);
    const fromCentre = hyp(u, v);
    let on = avenue(fromCentre - SEED_R, 0.022);
    for (let i = 0; i < 6; i++)
      on = Math.max(on, avenue(hyp(u - seedCentres[i][0], v - seedCentres[i][1]) - SEED_R, 0.022));
    on = Math.max(on, avenue(fromCentre - OUTER_R, 0.018));
    blend(c, AVENUE, on, fine);
    const great = fromCentre - 2 * SEED_R;
    if (great < 0.04 && great > -0.04) {
      blend(c, AVENUE, avenue(great, 0.024), fine);
      blend(c, GOLD, avenue(great, 0.014), fine);
    }
    for (let i = 0; i < lensParts.length; i++) {
      const L = lensParts[i];
      const du = u - L.cu, dv = v - L.cv;
      if (du * du + dv * dv > L.reach2)
        continue;
      const t = (du * L.ca + dv * L.sa) / L.half;
      if (t >= 1.02 || t <= -1.02)
        continue;
      const n = Math.abs(-du * L.sa + dv * L.ca);
      const inside2 = (1 - t * t) * L.wid / 2 - n;
      if (inside2 < -0.01)
        continue;
      blend(c, KERB, inBand(inside2, -6e-3, 4e-3, edge));
      blend(c, GARDEN, inBand(inside2, 0, 1, edge), 0.85 + 0.3 * noise(x / 0.03 + L.cu * 9, y / 0.03 - L.cv * 9));
      if (L.iris) {
        const d = hyp(du, dv), ir = L.wid * IRIS_FRACTION;
        if (d < ir + 0.01) {
          blend(c, RIVER_WATER, inBand(-d, -ir, 1, edge));
          blend(c, GOLD, inBand(d, ir - 6e-3, ir + 4e-3, edge));
          blend(c, PUPIL, inBand(-d, -L.wid * PUPIL_FRACTION, 1, edge));
        }
      }
    }
  }
  function pools(u, v, c, edge) {
    for (let i = 0; i < 3; i++) {
      const [cu, cv, pr] = sigilPools[i];
      const d = hyp(u - cu, v - cv);
      if (d > pr + 0.03)
        continue;
      blend(c, RIVER_WATER, inBand(-d, -pr, 1, edge));
      blend(c, GOLD, inBand(d, pr - 2e-3, pr + 0.016, edge));
    }
  }
  function riverDistance(segments, x, y) {
    let best = Infinity;
    for (let i = 0; i < segments.length; i++) {
      const [ax, ay, dx, dy, len2] = segments[i];
      const t = clamp(((x - ax) * dx + (y - ay) * dy) / len2, 0, 1);
      const ex = x - ax - t * dx, ey = y - ay - t * dy;
      best = Math.min(best, ex * ex + ey * ey);
    }
    return Math.sqrt(best);
  }
  function riverSegments(river, { east, north, radius }, reach = 0.3) {
    const out = [];
    const pts = river.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
      const t = clamp(((east - ax) * dx + (north - ay) * dy) / len2, 0, 1);
      if (Math.hypot(east - ax - t * dx, north - ay - t * dy) < radius + reach)
        out.push([ax, ay, dx, dy, len2]);
    }
    return out;
  }
  function cityFloorTexture(key = "near", size = 2048) {
    const style = surfaceTerrainStyles[key];
    const { east, north, radius } = cityCircle(key);
    const river = style.river;
    const half = river ? river.width / 2 : 0;
    const quay = 0.012;
    const data = new Uint8Array(size * size * 4);
    const texel = 2 * radius / size;
    const segments = river ? riverSegments(river, { east, north, radius }) : [];
    const edge = texel * 0.75;
    const band = (v, a, b) => inBand(v, a, b, edge);
    for (let j = 0; j < size; j++) {
      const y = north - radius + (j + 0.5) * texel;
      for (let i = 0; i < size; i++) {
        const x = east - radius + (i + 0.5) * texel;
        const o = (j * size + i) * 4;
        const r = hyp(x - east, y - north);
        const inside2 = 1 - smooth(radius - texel, radius, r);
        const stone = 0.96 + 0.06 * noise(x / 0.3 + 3, y / 0.3 - 2);
        const colour = [CITY_STONE[0] * stone, CITY_STONE[1] * stone, CITY_STONE[2] * stone];
        if (r < radius)
          sigil(x - east, y - north, colour, edge, x, y);
        if (river) {
          const d = riverDistance(segments, x, y);
          if (d < half + quay + edge) {
            blend(colour, QUAY, smooth(half - edge, half + edge, d) * (1 - smooth(half + quay - edge, half + quay + edge, d)));
            blend(colour, RIVER_WATER, 1 - smooth(half - edge, half + edge, d));
          }
        }
        pools(x - east, y - north, colour, edge);
        const across = radius - RING_IN - r;
        const w = RING_WIDTH / 2;
        const road = band(across, -w, w);
        if (road > 0) {
          const kerbs = band(Math.abs(across), w - 6e-3, w);
          const gold = band(Math.abs(across), w - 95e-4, w - 7e-3);
          const median = band(Math.abs(across), 0, 0.016);
          const ringLength = 2 * Math.PI * (radius - RING_IN), spacing = ringLength / Math.round(ringLength / 0.018);
          const around = (Math.atan2(y - north, x - east) + Math.PI) * (radius - RING_IN);
          const tree = median * (1 - smooth(6e-3, 85e-4, Math.hypot(Math.abs(across), around % spacing - spacing / 2)));
          const pave = 0.97 + 0.05 * noise(x / 0.05 + 1, y / 0.05 - 3);
          const surface = [PAVING[0] * pave, PAVING[1] * pave, PAVING[2] * pave];
          blend(surface, ROAD_KERB, kerbs);
          blend(surface, GOLD, gold);
          blend(surface, MEDIAN, median);
          blend(surface, TREE, tree);
          if (river) {
            const d = riverDistance(segments, x, y);
            const over = 1 - smooth(half + quay - edge, half + quay + edge, d);
            blend(surface, BRIDGE, over * (1 - median) * 0.5);
            blend(surface, QUAY, band(Math.abs(across), w - 3e-3, w + 2e-3) * over, 0.6);
          }
          blend(colour, surface, road);
        }
        data[o] = colour[0];
        data[o + 1] = colour[1];
        data[o + 2] = colour[2];
        data[o + 3] = Math.round(255 * inside2);
      }
    }
    return { size, data };
  }
  var NET_SAMPLES = 1440;
  var SLUICE_REACH = 0.45;
  var netCircles = [
    { c: [0, 0], r: SEED_R, w: 0.022, off: 0.013, half: 32e-4 },
    ...seedCentres.map((c) => ({ c, r: SEED_R, w: 0.022, off: 0.013, half: 32e-4 })),
    { c: [0, 0], r: 2 * SEED_R, w: 0.024, off: 0.019, half: 26e-4 },
    { c: [0, 0], r: OUTER_R, w: 0.018, off: 0.0105, half: 28e-4 }
  ];
  var SLUICE = { w: 0.014, off: 68e-4, half: 22e-4 };
  var irisPools = lensParts.filter((L) => L.iris).map((L) => ({ c: [L.cu, L.cv], r: L.wid * IRIS_FRACTION }));
  var SPIRE_SEEDS = [1, 2, 4, 5];
  var CONFLUENCE_ANGLES = [0, 120, 180, 300];
  var SPIRE_FOOT = 0.075;
  var SPILL_START = 0.075;
  var SPILL_LENGTH = 0.34;
  var SPILL_COUNT = 72;
  var SILVER_PLAZA = 0.2;
  var SILVER_LINE = 34e-4;
  function shortestPaths(count, adjacency, start) {
    const best = new Float64Array(count).fill(Infinity);
    const heap = [];
    const push = (d, n) => {
      heap.push([d, n]);
      let i = heap.length - 1;
      while (i > 0) {
        const p = i - 1 >> 1;
        if (heap[p][0] <= heap[i][0])
          break;
        [heap[p], heap[i]] = [heap[i], heap[p]];
        i = p;
      }
    };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        for (; ; ) {
          const l = 2 * i + 1, r = l + 1;
          let m = i;
          if (l < heap.length && heap[l][0] < heap[m][0])
            m = l;
          if (r < heap.length && heap[r][0] < heap[m][0])
            m = r;
          if (m === i)
            break;
          [heap[m], heap[i]] = [heap[i], heap[m]];
          i = m;
        }
      }
      return top;
    };
    for (const [n, d] of start)
      if (d < best[n]) {
        best[n] = d;
        push(d, n);
      }
    while (heap.length) {
      const [d, n] = pop();
      if (d > best[n])
        continue;
      const edges = adjacency[n];
      for (let e = 0; e < edges.length; e += 2) {
        const to = edges[e], nd = d + edges[e + 1];
        if (nd < best[to]) {
          best[to] = nd;
          push(nd, to);
        }
      }
    }
    return best;
  }
  function gnosisNetwork() {
    const N = NET_SAMPLES, count = netCircles.length * N;
    const adjacency = Array.from({ length: count }, () => []);
    const link = (a, b, cost2) => {
      adjacency[a].push(b, cost2);
      adjacency[b].push(a, cost2);
    };
    const nodeAt = (k, x, y) => {
      const { c } = netCircles[k];
      const f = Math.atan2(y - c[1], x - c[0]) / (2 * Math.PI) * N;
      return k * N + (Math.round(f) % N + N) % N;
    };
    netCircles.forEach(({ r }, k) => {
      for (let j = 0; j < N; j++)
        link(k * N + j, k * N + (j + 1) % N, 2 * Math.PI * r / N);
    });
    for (let k = 0; k < netCircles.length; k++)
      for (let l = k + 1; l < netCircles.length; l++) {
        const A = netCircles[k], B = netCircles[l];
        const dx = B.c[0] - A.c[0], dy = B.c[1] - A.c[1], d = hyp(dx, dy);
        if (d < 1e-9)
          continue;
        const ux = dx / d, uy = dy / d;
        const points = [];
        if (Math.abs(d - (A.r + B.r)) < 1e-6 || Math.abs(d - Math.abs(A.r - B.r)) < 1e-6) {
          for (const sgn of [1, -1]) {
            const x = A.c[0] + sgn * A.r * ux, y = A.c[1] + sgn * A.r * uy;
            if (Math.abs(hyp(x - B.c[0], y - B.c[1]) - B.r) < 1e-6)
              points.push([x, y]);
          }
        } else if (d < A.r + B.r && d > Math.abs(A.r - B.r)) {
          const along = (d * d + A.r * A.r - B.r * B.r) / (2 * d), h = Math.sqrt(Math.max(0, A.r * A.r - along * along));
          const mx = A.c[0] + along * ux, my = A.c[1] + along * uy;
          points.push([mx - h * uy, my + h * ux], [mx + h * uy, my - h * ux]);
        }
        for (const [x, y] of points)
          link(nodeAt(k, x, y), nodeAt(l, x, y), 0);
      }
    const start = /* @__PURE__ */ new Map();
    const seed = (n, d) => {
      if (!(start.get(n) <= d))
        start.set(n, d);
    };
    const sluices = [];
    for (const pool of irisPools) {
      netCircles.forEach((C, k) => {
        const dx = pool.c[0] - C.c[0], dy = pool.c[1] - C.c[1], d = hyp(dx, dy);
        const gap = Math.abs(d - C.r);
        if (gap < pool.r) {
          const along = (d * d + C.r * C.r - pool.r * pool.r) / (2 * d), h = Math.sqrt(Math.max(0, C.r * C.r - along * along));
          const ux = dx / d, uy = dy / d, mx = C.c[0] + along * ux, my = C.c[1] + along * uy;
          seed(nodeAt(k, mx - h * uy, my + h * ux), 0);
          seed(nodeAt(k, mx + h * uy, my - h * ux), 0);
        } else if (gap < SLUICE_REACH) {
          const px = C.c[0] + C.r * dx / d, py = C.c[1] + C.r * dy / d;
          const ex = px - pool.c[0], ey = py - pool.c[1], el = hyp(ex, ey);
          const dir = [ex / el, ey / el], len = el - pool.r;
          const sx = pool.c[0] + dir[0] * pool.r, sy = pool.c[1] + dir[1] * pool.r;
          const crosses = netCircles.some((O, m) => {
            if (m === k)
              return false;
            const side = (t) => hyp(sx + dir[0] * len * t - O.c[0], sy + dir[1] * len * t - O.c[1]) - O.r;
            let last = side(0);
            for (let q = 1; q <= 32; q++) {
              const now = side(q / 32);
              if (now * last < 0)
                return true;
              last = now;
            }
            return false;
          });
          if (crosses)
            return;
          sluices.push({ s: [pool.c[0] + dir[0] * pool.r, pool.c[1] + dir[1] * pool.r], dir, len });
          seed(nodeAt(k, px, py), len);
        }
      });
    }
    const cost = shortestPaths(count, adjacency, start);
    let maxCost = 0;
    for (const v of cost)
      if (v < Infinity && v > maxCost)
        maxCost = v;
    const confluences = CONFLUENCE_ANGLES.map((a) => {
      const x = SEED_R * Math.sqrt(3) * Math.cos(a * deg), y = SEED_R * Math.sqrt(3) * Math.sin(a * deg);
      let arrive = Infinity;
      netCircles.forEach((C, k) => {
        if (Math.abs(hyp(x - C.c[0], y - C.c[1]) - C.r) < 1e-6)
          arrive = Math.min(arrive, cost[nodeAt(k, x, y)]);
      });
      return { x, y, arrive };
    });
    const spires = SPIRE_SEEDS.map((i) => {
      const [x, y] = seedCentres[i], l = hyp(x, y), dir = [x / l, y / l];
      const pool = irisPools.find((P) => Math.abs(P.c[0] - x / 2) < 1e-9 && Math.abs(P.c[1] - y / 2) < 1e-9);
      const s0 = l / 2 + pool.r;
      return { x, y, sluice: { s: [dir[0] * s0, dir[1] * s0], dir, len: l - SPIRE_FOOT - s0 } };
    });
    return { circles: netCircles, sluices, cost, maxCost, confluences, spires };
  }
  function seededRandom(seed) {
    let a = seed >>> 0;
    return () => {
      a = a + 1831565813 >>> 0;
      let t = a;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var silverCache = /* @__PURE__ */ new Map();
  function silverNetwork(key = "near") {
    if (silverCache.has(key))
      return silverCache.get(key);
    const { radius } = cityCircle(key);
    const inner = radius - RING_IN - RING_WIDTH / 2 - 0.015;
    const S = ROSETTE_SPACING, hexR = S / Math.sqrt(3);
    const a1 = [S * Math.cos(30 * deg), S * Math.sin(30 * deg)], a2 = [0, S];
    const confluences = CONFLUENCE_ANGLES.map((a) => [SEED_R * Math.sqrt(3) * Math.cos(a * deg), SEED_R * Math.sqrt(3) * Math.sin(a * deg)]);
    const ids = /* @__PURE__ */ new Map(), xs = [], ys = [];
    const nodeId = (x, y) => {
      const k = Math.round(x * 2e3) + "," + Math.round(y * 2e3);
      let id = ids.get(k);
      if (id === void 0) {
        id = xs.length;
        ids.set(k, id);
        xs.push(x);
        ys.push(y);
      }
      return id;
    };
    const edgeKeys = /* @__PURE__ */ new Set(), edges = [];
    const n = Math.ceil(radius / (S * 0.8)) + 2;
    for (let i = -n; i <= n; i++)
      for (let j = -n; j <= n; j++) {
        const px = i * a1[0] + j * a2[0], py = i * a1[1] + j * a2[1];
        if (hyp(px, py) > inner + hexR)
          continue;
        for (let k = 0; k < 6; k++) {
          const ax = px + hexR * Math.cos(k * 60 * deg), ay = py + hexR * Math.sin(k * 60 * deg);
          const bx = px + hexR * Math.cos((k + 1) * 60 * deg), by = py + hexR * Math.sin((k + 1) * 60 * deg);
          if (hyp(ax, ay) > inner || hyp(bx, by) > inner)
            continue;
          const mx = (ax + bx) / 2, my = (ay + by) / 2;
          if (confluences.some(([cx, cy]) => hyp(mx - cx, my - cy) < SILVER_PLAZA))
            continue;
          const a = nodeId(ax, ay), b = nodeId(bx, by);
          const key2 = a < b ? a + ":" + b : b + ":" + a;
          if (edgeKeys.has(key2))
            continue;
          edgeKeys.add(key2);
          edges.push([a, b]);
        }
      }
    const count = xs.length;
    const adjacency = Array.from({ length: count }, () => []);
    for (const [a, b] of edges) {
      const l = hyp(xs[a] - xs[b], ys[a] - ys[b]);
      adjacency[a].push(b, l);
      adjacency[b].push(a, l);
    }
    const onAvenue = (x, y) => netCircles.some((C) => Math.abs(hyp(x - C.c[0], y - C.c[1]) - C.r) < C.w + 6e-3);
    const start = /* @__PURE__ */ new Map();
    const seed = (id, d) => {
      if (!(start.get(id) <= d))
        start.set(id, d);
    };
    const spill = [];
    confluences.forEach(([cx, cy], index) => {
      const random = seededRandom(9137 + index * 7919);
      const near = edges.filter(([a, b]) => hyp((xs[a] + xs[b]) / 2 - cx, (ys[a] + ys[b]) / 2 - cy) < SPILL_START + SPILL_LENGTH + 0.2);
      const catchAt = (x, y) => {
        for (const [a, b] of near) {
          const dx = xs[b] - xs[a], dy = ys[b] - ys[a], l2 = dx * dx + dy * dy;
          const t = clamp(((x - xs[a]) * dx + (y - ys[a]) * dy) / l2, 0, 1);
          if (hyp(x - xs[a] - t * dx, y - ys[a] - t * dy) < 5e-3)
            return [a, b, t];
        }
        return null;
      };
      const step = 4e-3;
      const grow = (x, y, heading, along, limit, width, depth) => {
        let turn = (random() - 0.5) * 0.5;
        while (along < limit) {
          turn = turn * 0.85 + (random() - 0.5) * 0.35;
          heading += turn;
          const out = Math.atan2(y - cy, x - cx);
          let off = Math.atan2(Math.sin(heading - out), Math.cos(heading - out));
          if (Math.abs(off) > 1.2)
            heading = out + Math.sign(off) * 1.2;
          const nx = x + step * Math.cos(heading), ny = y + step * Math.sin(heading);
          if (onAvenue(nx, ny) || hyp(nx, ny) > inner)
            return;
          const w = width * (1 - 0.55 * (along - SPILL_START) / SPILL_LENGTH);
          spill.push([x, y, nx, ny, along, along + step, w]);
          x = nx;
          y = ny;
          along += step;
          const caught = catchAt(x, y);
          if (caught) {
            const [a, b, t] = caught, l = Math.sqrt((xs[b] - xs[a]) ** 2 + (ys[b] - ys[a]) ** 2);
            seed(a, along + t * l);
            seed(b, along + (1 - t) * l);
            return;
          }
          if (depth < 2 && random() < 0.06)
            grow(x, y, heading + (random() < 0.5 ? -1 : 1) * (0.5 + 0.4 * random()), along, along + (limit - along) * (0.45 + 0.35 * random()), w * 0.7, depth + 1);
        }
      };
      for (let k = 0; k < SPILL_COUNT; k++) {
        const a = (k + random() * 0.7) / SPILL_COUNT * 2 * Math.PI;
        const x = cx + SPILL_START * Math.cos(a), y = cy + SPILL_START * Math.sin(a);
        if (onAvenue(x, y))
          continue;
        grow(x, y, a, SPILL_START, SPILL_START + SPILL_LENGTH * (0.6 + 0.4 * random()), 36e-4, 0);
      }
    });
    const cost = shortestPaths(count, adjacency, start);
    let maxCost = 0;
    for (const s0 of spill)
      maxCost = Math.max(maxCost, s0[5]);
    for (const v of cost)
      if (v < Infinity)
        maxCost = Math.max(maxCost, v);
    const nodes = new Float64Array(count * 2);
    for (let k = 0; k < count; k++) {
      nodes[2 * k] = xs[k];
      nodes[2 * k + 1] = ys[k];
    }
    const network = { nodes, edges, cost, spill, maxCost };
    silverCache.set(key, network);
    return network;
  }
  var SPIRE_CODE = 5e4;
  var SPIRE_SPAN = 3e3;
  function cityGnosisTexture(key = "near", size = 2048) {
    const style = surfaceTerrainStyles[key];
    const { east, north, radius } = cityCircle(key);
    const river = style.river;
    const half = river ? river.width / 2 : 0;
    const segments = river ? riverSegments(river, { east, north, radius }) : [];
    const { circles, sluices, cost, maxCost, spires } = gnosisNetwork();
    const scale = maxCost + SLUICE_REACH;
    const N = NET_SAMPLES;
    const masks = new Uint8Array(size * size * 4);
    const distance2 = new Uint8Array(size * size * 4);
    const texel = 2 * radius / size, edge = texel * 0.75;
    const REACH = 0.12;
    const netCode = (d) => Math.min(SPIRE_CODE - 1, Math.round(d / scale * (SPIRE_CODE - 1)));
    const canalAt = (a, off, h) => 1 - smooth(h - edge, h + edge, Math.abs(a - off));
    const glowAt = (a, w) => 1 - smooth(w * 0.5, w * 1.5, a);
    for (let j = 0; j < size; j++) {
      const v = -radius + (j + 0.5) * texel;
      for (let i = 0; i < size; i++) {
        const u = -radius + (i + 0.5) * texel;
        const o = j * size + i;
        let canal = 0, glow = 0, nearest = REACH, code = 65535;
        for (let k = 0; k < circles.length; k++) {
          const C = circles[k];
          const du = u - C.c[0], dv = v - C.c[1];
          const a = Math.abs(hyp(du, dv) - C.r);
          if (a > REACH)
            continue;
          canal = Math.max(canal, canalAt(a, C.off, C.half));
          glow = Math.max(glow, glowAt(a, C.w));
          if (a < nearest) {
            const f = (Math.atan2(dv, du) / (2 * Math.PI) * N % N + N) % N;
            const j0 = Math.floor(f) % N, j1 = (j0 + 1) % N, t = f - Math.floor(f);
            const c0 = cost[k * N + j0], c1 = cost[k * N + j1];
            if (c0 < Infinity && c1 < Infinity) {
              nearest = a;
              code = netCode(c0 + (c1 - c0) * t);
            }
          }
        }
        for (let k = 0; k < sluices.length; k++) {
          const S = sluices[k];
          const ru = u - S.s[0], rv = v - S.s[1];
          const t = ru * S.dir[0] + rv * S.dir[1];
          if (t < -REACH || t > S.len + REACH)
            continue;
          const n = Math.abs(ru * S.dir[1] - rv * S.dir[0]);
          if (n > REACH)
            continue;
          const inLength = smooth(-edge, edge, t) * (1 - smooth(S.len - edge, S.len + edge, t));
          canal = Math.max(canal, canalAt(n, SLUICE.off, SLUICE.half) * inLength);
          glow = Math.max(glow, glowAt(n, SLUICE.w) * inLength);
          const off = Math.hypot(n, Math.max(0, -t, t - S.len));
          if (off < nearest) {
            nearest = off;
            code = netCode(clamp(t, 0, S.len));
          }
        }
        for (let k = 0; k < spires.length; k++) {
          const S = spires[k].sluice;
          const ru = u - S.s[0], rv = v - S.s[1];
          const t = ru * S.dir[0] + rv * S.dir[1];
          if (t < -REACH || t > S.len + REACH)
            continue;
          const n = Math.abs(ru * S.dir[1] - rv * S.dir[0]);
          if (n > REACH)
            continue;
          const inLength = smooth(-edge, edge, t) * (1 - smooth(S.len - edge, S.len + edge, t));
          canal = Math.max(canal, canalAt(n, SLUICE.off, SLUICE.half) * inLength);
          glow = Math.max(glow, glowAt(n, SLUICE.w) * inLength);
          const off = Math.hypot(n, Math.max(0, -t, t - S.len));
          if (off < nearest) {
            nearest = off;
            code = SPIRE_CODE + k * SPIRE_SPAN + Math.round(clamp(t / S.len, 0, 1) * (SPIRE_SPAN - 1));
          }
        }
        if (canal > 0 || glow > 0) {
          let keep = 1;
          for (const P of irisPools)
            keep *= smooth(P.r - edge, P.r + 4e-3, hyp(u - P.c[0], v - P.c[1]));
          for (const [cu, cv, pr] of sigilPools)
            keep *= smooth(pr + 0.01, pr + 0.02, hyp(u - cu, v - cv));
          if (river && keep > 0)
            keep *= smooth(half + 6e-3, half + 0.014, riverDistance(segments, u + east, v + north));
          canal *= keep;
          glow *= keep;
        }
        masks[o * 4] = Math.round(255 * canal);
        masks[o * 4 + 1] = Math.round(255 * glow);
        const q = code;
        distance2[o * 4] = q >> 8;
        distance2[o * 4 + 1] = q & 255;
        distance2[o * 4 + 2] = 255;
        distance2[o * 4 + 3] = 255;
      }
    }
    const silver = silverNetwork(key);
    const silverScale = silver.maxCost + 0.05;
    const silverBest = new Float32Array(size * size).fill(Infinity);
    const landmarkPlazas = [...SPIRE_SEEDS.map((i) => [...seedCentres[i], 0.12]), [...seedCentres[0], 0.45], [...seedCentres[3], 0.45]];
    const silverShows = (u, v) => {
      for (const C of netCircles)
        if (Math.abs(hyp(u - C.c[0], v - C.c[1]) - C.r) < C.w + 4e-3)
          return 0;
      for (const L of lensParts) {
        const du = u - L.cu, dv = v - L.cv;
        if (du * du + dv * dv > L.reach2)
          continue;
        const t = (du * L.ca + dv * L.sa) / L.half;
        if (t >= 1.02 || t <= -1.02)
          continue;
        if ((1 - t * t) * L.wid / 2 - Math.abs(-du * L.sa + dv * L.ca) > -4e-3)
          return 0;
      }
      for (const [cu, cv, pr] of [...sigilPools, ...landmarkPlazas])
        if (hyp(u - cu, v - cv) < pr + 0.01)
          return 0;
      if (river && riverDistance(segments, u + east, v + north) < half + 0.016)
        return 0;
      return 1;
    };
    const stamp = (ax, ay, bx, by, la, lb, w, check) => {
      const reach = w / 2 + 2.5 * texel;
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - reach + radius) / texel)), i1 = Math.min(size - 1, Math.ceil((Math.max(ax, bx) + reach + radius) / texel));
      const j0 = Math.max(0, Math.floor((Math.min(ay, by) - reach + radius) / texel)), j1 = Math.min(size - 1, Math.ceil((Math.max(ay, by) + reach + radius) / texel));
      const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const u = -radius + (i + 0.5) * texel, v = -radius + (j + 0.5) * texel;
          const t = clamp(((u - ax) * dx + (v - ay) * dy) / l2, 0, 1);
          const d = hyp(u - ax - t * dx, v - ay - t * dy);
          if (d > reach)
            continue;
          const o = j * size + i;
          const strength = Math.round(255 * (1 - smooth(w / 2 - edge, w / 2 + edge, d)) * (check ? silverShows(u, v) : 1));
          if (strength > masks[o * 4 + 2])
            masks[o * 4 + 2] = strength;
          if (d < silverBest[o]) {
            silverBest[o] = d;
            const q = Math.min(65534, Math.round((la + (lb - la) * t) / silverScale * 65534));
            distance2[o * 4 + 2] = q >> 8;
            distance2[o * 4 + 3] = q & 255;
          }
        }
    };
    for (const [ax, ay, bx, by, la, lb, w] of silver.spill)
      stamp(ax, ay, bx, by, la, lb, w, false);
    const { nodes, edges, cost: arrive } = silver;
    for (const [a, b] of edges) {
      if (!(arrive[a] < Infinity && arrive[b] < Infinity))
        continue;
      const ax = nodes[2 * a], ay = nodes[2 * a + 1], bx = nodes[2 * b], by = nodes[2 * b + 1];
      const l = hyp(bx - ax, by - ay), meet = clamp((arrive[b] - arrive[a] + l) / 2, 0, l);
      const mx = ax + (bx - ax) * meet / l, my = ay + (by - ay) * meet / l;
      stamp(ax, ay, mx, my, arrive[a], arrive[a] + meet, SILVER_LINE, true);
      stamp(mx, my, bx, by, arrive[b] + (l - meet), arrive[b], SILVER_LINE, true);
    }
    return { size, masks, distance: distance2, scale, maxCost, silverScale };
  }
  var ROSETTE_SPACING = 0.26;
  function assembleCityTextures({ floor, masks, canals, silver }, meta, key = "near") {
    const size = meta.size, n = size * size;
    const { east, north, radius } = cityCircle(key);
    const texel = 2 * radius / size;
    const data = new Uint8Array(n * 4), maskData = new Uint8Array(n * 4), distance2 = new Uint8Array(n * 4);
    for (let j = 0; j < size; j++) {
      const y = north - radius + (j + 0.5) * texel;
      for (let i = 0; i < size; i++) {
        const x = east - radius + (i + 0.5) * texel;
        const o = (j * size + i) * 4;
        const r = hyp(x - east, y - north);
        const inside2 = 1 - smooth(radius - texel, radius, r);
        data[o] = floor[o];
        data[o + 1] = floor[o + 1];
        data[o + 2] = floor[o + 2];
        data[o + 3] = Math.round(255 * inside2);
        maskData[o] = masks[o];
        maskData[o + 1] = masks[o + 1];
        maskData[o + 2] = masks[o + 2];
        distance2[o] = canals[o];
        distance2[o + 1] = canals[o + 1];
        distance2[o + 2] = silver[o];
        distance2[o + 3] = silver[o + 1];
      }
    }
    return {
      texture: { size, data },
      gnosis: { size, masks: maskData, distance: distance2, scale: meta.scale, maxCost: meta.maxCost, silverScale: meta.silverScale }
    };
  }

  // js/oikoumene/sim/filigree.js
  var deg2 = Math.PI / 180;
  var seedCentres2 = [0, 1, 2, 3, 4, 5].map((i) => [SEED_R * Math.cos((30 + 60 * i) * deg2), SEED_R * Math.sin((30 + 60 * i) * deg2)]);
  var FILIGREE_CIRCLES = [[0, 0, SEED_R], ...seedCentres2.map(([x, y]) => [x, y, SEED_R]), [0, 0, 2 * SEED_R], [0, 0, OUTER_R]];
  var FILIGREE_CROWNS = SPIRE_SEEDS.map((i) => seedCentres2[i]);
  var FILIGREE_VORTICES = [seedCentres2[0], seedCentres2[3]];
  var FILIGREE = {
    target: 30,
    perPulse: 5,
    interval: 10,
    speed: 0.2,
    fade: 18,
    lastCallFade: 4,
    spread: 1,
    range: 30,
    wander: 1,
    loop: 1,
    tempo: 0.1,
    cycles: 2,
    ratio: 1,
    glyph: [0, 0.21, 0],
    rail: 1,
    hunger: 0.25,
    orbit: 0.3,
    wanderlust: 0.7,
    youth: 5,
    dawn: 0.45,
    layers: 4,
    ringSize: 1.16,
    seals: true
  };
  var WELL = 0.4;
  var EDGE_BAND = 3;
  var DAWN_ACCEL = 1.2;
  var STEP = 8e-3;
  var EAT = 0.06;
  var CROWN_Z = 0.8;
  var LAYER_Z = 0.25;
  var DESCENT = 2;
  var FILIGREE_TOLERANCE = 8e-4;
  var FILIGREE_MAX_POINTS = 8192;
  function seededRandom2(seed) {
    let a = seed >>> 0;
    return () => {
      a = a + 1831565813 >>> 0;
      let t = a;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function filigreeNight(seed) {
    const r = seededRandom2(Math.imul(seed, 2654435761));
    const table = new Float32Array(4096).map(() => r());
    const h = (i, j) => table[(i * 73856093 ^ j * 19349663) & 4095];
    const noise2 = (x, y) => {
      const i = Math.floor(x), j = Math.floor(y);
      let u = x - i, v = y - j;
      u = u * u * (3 - 2 * u);
      v = v * v * (3 - 2 * v);
      return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
    };
    const spin = FILIGREE_CIRCLES.map(() => r() < 0.5 ? -1 : 1);
    const turning = r() < 0.5 ? -1 : 1;
    return { seed, noise: noise2, spin, turning, nx: r() * 100, ny: r() * 100 };
  }
  function simplifyIndices(points, stride, tol) {
    const n = points.length / stride;
    const keep = new Uint8Array(n);
    keep[0] = 1;
    keep[n - 1] = 1;
    const stack = [[0, n - 1]];
    while (stack.length) {
      const [i0, i1] = stack.pop();
      if (i1 <= i0 + 1)
        continue;
      const ax = points[i0 * stride], ay = points[i0 * stride + 1], dx = points[i1 * stride] - ax, dy = points[i1 * stride + 1] - ay;
      const l = Math.hypot(dx, dy);
      let worst = -1, wi = -1;
      for (let i = i0 + 1; i < i1; i++) {
        const ex = points[i * stride] - ax, ey = points[i * stride + 1] - ay;
        const d = l > 1e-9 ? Math.abs(ex * dy - ey * dx) / l : Math.hypot(ex, ey);
        if (d > worst) {
          worst = d;
          wi = i;
        }
      }
      if (worst > tol) {
        keep[wi] = 1;
        stack.push([i0, wi], [wi, i1]);
      }
    }
    const out = [];
    for (let i = 0; i < n; i++)
      if (keep[i])
        out.push(i);
    return out;
  }
  function traceStrand(night, { crown, pulse, index, summonAt = Infinity, speed, settings = FILIGREE, raw = false }) {
    const P = settings;
    speed = speed != null ? speed : P.speed;
    const { noise: noise2, spin, turning, nx, ny } = night;
    const circles = FILIGREE_CIRCLES, vortices = FILIGREE_VORTICES;
    const band = 0.45 - 0.33 * P.rail, stiff = 2 + 14 * P.rail;
    const field = (x2, y2, vortex, drift) => {
      let vx = 0, vy = 0;
      for (const [cx, cy] of vortices) {
        const dx = x2 - cx, dy = y2 - cy, d = Math.hypot(dx, dy) || 1e-6, s = vortex * 3 / (d + 0.25);
        vx += s * (-dx / d * 0.9 - dy / d * 1.3);
        vy += s * (-dy / d * 0.9 + dx / d * 1.3);
      }
      const e = 0.02, sc = 1.1, n = (a, b) => noise2(a * sc + nx + drift, b * sc + ny - drift * 0.6);
      vx += P.wander * (n(x2, y2 + e) - n(x2, y2 - e)) / (2 * e * sc);
      vy -= P.wander * (n(x2 + e, y2) - n(x2 - e, y2)) / (2 * e * sc);
      const rr = Math.hypot(x2, y2);
      if (rr > 3.6) {
        vx -= x2 / rr * (rr - 3.6) * 20;
        vy -= y2 / rr * (rr - 3.6) * 20;
      }
      if (P.orbit > 0 && rr > 1e-6) {
        const o = P.orbit * 0.9 * Math.min(1, rr / 3) * turning;
        vx += -y2 / rr * o;
        vy += x2 / rr * o;
      }
      return [vx, vy];
    };
    const railAt = (k, x2, y2) => {
      const [cx, cy, cr] = circles[k], dx = x2 - cx, dy = y2 - cy, d = Math.hypot(dx, dy) || 1e-6, off = d - cr;
      return { off, tx: -dy / d * spin[k], ty: dx / d * spin[k], nx: -dx / d * off * stiff, ny: -dy / d * off * stiff };
    };
    const ease = (t) => t * t * (3 - 2 * t);
    const lerp3 = (a, t) => {
      t = Math.min(1, Math.max(0, t));
      return t < 0.5 ? a[0] + (a[1] - a[0]) * ease(t * 2) : a[1] + (a[2] - a[1]) * ease(t * 2 - 1);
    };
    const r = seededRandom2(night.seed * 7919 + crown * 104729 + pulse * 1299709 + index * 15485863 >>> 0);
    const [sx, sy] = FILIGREE_CROWNS[crown];
    const out = r() * 2 * Math.PI;
    const launch = out + (r() - 0.5) * 2 * 2.6 * P.spread;
    let x = sx + 0.16 * Math.cos(out), y = sy + 0.16 * Math.sin(out), along = 0;
    const L = P.range * (0.6 + 0.8 * r()), coast = 0.2 + 1.4 * P.spread * r();
    const base = 2 * Math.PI / (0.08 + 0.5 * (1 - P.tempo) * (0.5 + r()));
    const cyc = [];
    for (let c = 0; c < P.cycles; c++) {
      const ratio = c === 0 ? 1 : (r() < 0.5 ? -1 : 1) * (1 + r() * 4.5 * P.ratio + (1 - P.ratio) * c);
      cyc.push({ rho: (0.04 + 0.42 * r()) * P.loop / (1 + c * 0.8), om: base * ratio, ph: r() * 6.3 });
    }
    const subs = Math.max(1, Math.ceil(cyc.reduce((t, c) => t + Math.abs(c.om), 0) * STEP / 0.06));
    const pts = [];
    const height = (s, wellZ) => Math.min(LAYER_Z + (CROWN_Z - LAYER_Z) * Math.exp(-s / DESCENT * 3), wellZ);
    const emit = (bx, by, s, damp, t, wellZ) => {
      let ox = 0, oy = 0;
      for (const c of cyc) {
        ox += c.rho * Math.cos(c.om * s + c.ph);
        oy += c.rho * Math.sin(c.om * s + c.ph);
      }
      pts.push(bx + ox * damp, by + oy * damp, height(s, wellZ), t);
    };
    let end = null, rail = -1, crossedAt = null, caught = -1, summoned = false, time = 0, summonedAt = null;
    let hx = Math.cos(launch), hy = Math.sin(launch), px = x, py = y, pdamp = 1, pwell = Infinity;
    emit(x, y, 0, 1, 0, Infinity);
    for (let step = 0; step < 12e3; step++) {
      const tau2 = along / L, late = Math.max(0, tau2 - 1);
      const glyph = lerp3(P.glyph, tau2) * (1 - Math.min(1, late * 2)), vortex = P.hunger * (along / 10) ** 2;
      let [fx, fy] = field(x, y, vortex, along * 0.12);
      if (P.wanderlust > 0) {
        const youth = Math.max(0, 1 - along / P.youth), young = youth * youth * (3 - 2 * youth);
        const rr = Math.hypot(x, y) || 1e-6, pull = P.wanderlust * young * 3 * Math.max(-1, Math.min(1, (EDGE_BAND - rr) / 0.8));
        fx += x / rr * pull;
        fy += y / rr * pull;
      }
      if (rail < 0) {
        let best = -1, bo = band;
        for (let m = 0; m < circles.length; m++) {
          const R2 = railAt(m, x, y);
          if (Math.abs(R2.off) < bo && R2.tx * hx + R2.ty * hy > 0.2) {
            bo = Math.abs(R2.off);
            best = m;
          }
        }
        if (best >= 0 && r() < glyph * 0.06) {
          rail = best;
          crossedAt = [x, y];
        }
      } else {
        const R1 = railAt(rail, x, y);
        if (Math.abs(R1.off) > band * 1.6 || R1.tx * hx + R1.ty * hy < 0 || r() < Math.max(0, 0.5 - glyph) * 0.04)
          rail = -1;
        else {
          const g3 = glyph * 3;
          fx += g3 * (R1.tx + R1.nx);
          fy += g3 * (R1.ty + R1.ny);
          if (!crossedAt || Math.hypot(x - crossedAt[0], y - crossedAt[1]) > 0.15)
            for (let m = 0; m < circles.length; m++) {
              if (m === rail)
                continue;
              const R2 = railAt(m, x, y);
              if (Math.abs(R2.off) < 0.012) {
                crossedAt = [x, y];
                if (R2.tx * hx + R2.ty * hy > 0.3 && r() < 0.5)
                  rail = m;
              }
            }
        }
      }
      if (rail < 0) {
        const hr = Math.hypot(x, y) || 1e-6;
        if (hr < 0.7) {
          const push = (0.7 - hr) * 4;
          fx += x / hr * push;
          fy += y / hr * push;
        }
      }
      if (caught < 0)
        vortices.forEach(([cx, cy], i) => {
          if (Math.hypot(x - cx, y - cy) < WELL)
            caught = i;
        });
      if (caught < 0 && time >= summonAt) {
        summonedAt = time;
        summoned = true;
        let best = Infinity;
        vortices.forEach(([cx, cy], i) => {
          const d = Math.hypot(x - cx, y - cy);
          if (d < best) {
            best = d;
            caught = i;
          }
        });
      }
      let take = Math.min(1, along / coast) * 0.22;
      if (caught >= 0) {
        rail = -1;
        const [cx, cy] = vortices[caught], dx = cx - x, dy = cy - y, d = Math.hypot(dx, dy) || 1e-6;
        const inward = summoned && d > WELL ? 0.55 + 0.4 * P.dawn : 0.55, around = Math.sqrt(1 - inward * inward);
        fx = dx / d * inward + dy / d * around;
        fy = dy / d * inward - dx / d * around;
        take = summoned && d > WELL ? 0.06 + 0.3 * P.dawn : 0.35;
      }
      const fl = Math.hypot(fx, fy) || 1;
      hx = hx * (1 - take) + fx / fl * take;
      hy = hy * (1 - take) + fy / fl * take;
      const hl = Math.hypot(hx, hy);
      hx /= hl;
      hy /= hl;
      px = x;
      py = y;
      x += hx * STEP;
      y += hy * STEP;
      let vd = Infinity, vi = 0;
      vortices.forEach(([cx, cy], i) => {
        const d = Math.hypot(x - cx, y - cy);
        if (d < vd) {
          vd = d;
          vi = i;
        }
      });
      const damp = Math.min(1, vd / 0.7);
      const wellZ = caught >= 0 ? LAYER_Z * Math.max(0, (vd - EAT) / (WELL - EAT)) : Infinity;
      const boost = summonedAt === null ? 1 : 1 + DAWN_ACCEL * P.dawn * (time - summonedAt);
      const dt = STEP / (speed * boost);
      for (let q = 1; q <= subs; q++) {
        const f = q / subs;
        const wz = pwell === Infinity || wellZ === Infinity ? wellZ : pwell + (wellZ - pwell) * f;
        emit(px + (x - px) * f, py + (y - py) * f, along + STEP * f, pdamp + (damp - pdamp) * f, time + dt * f, wz);
      }
      time += dt;
      along += STEP;
      pdamp = damp;
      pwell = wellZ;
      if (vd < EAT && (caught >= 0 || tau2 > 0.35)) {
        end = vi;
        break;
      }
      if (tau2 > 2.5)
        break;
    }
    const all = new Float32Array(pts);
    let tol = FILIGREE_TOLERANCE, keep = simplifyIndices(all, 4, tol);
    while (keep.length > FILIGREE_MAX_POINTS) {
      tol *= 2;
      keep = simplifyIndices(all, 4, tol);
    }
    const points = new Float32Array(keep.length * 4);
    keep.forEach((k, j) => points.set(all.subarray(k * 4, k * 4 + 4), j * 4));
    const result = { points, end, hue: r(), travel: all[all.length - 1] };
    if (raw)
      result.raw = all;
    return result;
  }

  // js/oikoumene/gl/vista-pack.js
  function packVista({ columns, rows, depths, colors, normals, material }) {
    const count = columns * rows;
    const color = new Uint8Array(count * 4);
    const normal = new Uint8Array(count * 4);
    for (let i = 0; i < count; i++) {
      for (let channel = 0; channel < 3; channel++) {
        color[4 * i + channel] = colors[3 * i + channel];
        normal[4 * i + channel] = normals[3 * i + channel] + 128;
      }
      color[4 * i + 3] = material[i];
      normal[4 * i + 3] = 255;
    }
    return { depth: Float32Array.from(depths), color, normal };
  }

  // js/oikoumene/worker.js
  var maps = null;
  async function pngPixels(url) {
    const response = await fetch(url);
    if (!response.ok)
      throw new Error(`${url}: ${response.status}`);
    const bitmap = await createImageBitmap(await response.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(bitmap, 0, 0);
    const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
    bitmap.close();
    return data;
  }
  async function bakedCity(baked) {
    if (!baked || typeof OffscreenCanvas === "undefined")
      return null;
    try {
      const [meta, floor, masks, canals, silver] = await Promise.all([
        fetch(baked.meta).then((r) => {
          if (!r.ok)
            throw new Error(`${baked.meta}: ${r.status}`);
          return r.json();
        }),
        pngPixels(baked.floor),
        pngPixels(baked.masks),
        pngPixels(baked.canals),
        pngPixels(baked.silver)
      ]);
      return assembleCityTextures({ floor, masks, canals, silver }, meta);
    } catch (error) {
      console.error(error);
      return null;
    }
  }
  var filigreeNightCache = null;
  var waiting = [];
  var _a, _b;
  var vistaCache = createVistaCache({ workerUrl: (_b = (_a = self.location) == null ? void 0 : _a.href) != null ? _b : "" });
  var post = (key, vista, source, timings = {}) => {
    const packing = performance.now();
    const packed = packVista(vista);
    timings = __spreadProps(__spreadValues({}, timings), { pack: performance.now() - packing });
    const { columns, rows, rowScale, highest, bottom, eye } = vista;
    self.postMessage({ type: "vista", key, vista: { columns, rows, rowScale, highest, bottom, eye, packed }, source, timings }, [packed.depth.buffer, packed.color.buffer, packed.normal.buffer]);
  };
  var checksum = (values) => values.reduce((sum, h, i) => i % 7 ? sum : sum * 31 + Math.round(h * 8192) | 0, 7);
  var landStamp = (key) => {
    var _a2, _b2, _c, _d, _e, _f;
    if (key === "rim" && (maps == null ? void 0 : maps.massif))
      return (_b2 = (_a2 = maps.massif).stamp) != null ? _b2 : _a2.stamp = checksum(maps.massif.near.height) ^ checksum(maps.massif.far.height);
    if (key === "far" && (maps == null ? void 0 : maps.wadi))
      return (_d = (_c = maps.wadi).stamp) != null ? _d : _c.stamp = checksum(maps.wadi.relief);
    if (key !== "near" || !(maps == null ? void 0 : maps.land))
      return void 0;
    return (_f = (_e = maps.land).stamp) != null ? _f : _e.stamp = checksum(maps.land.height);
  };
  var cachedVista = async (key) => {
    const vista = await vistaCache.get(key);
    return vista && vista.land === landStamp(key) ? vista : null;
  };
  var buildVista = (key, timings = {}) => {
    const building = performance.now();
    const vista = __spreadProps(__spreadValues({}, buildSurfaceVista(key, maps)), { land: landStamp(key) });
    timings = __spreadProps(__spreadValues({}, timings), { build: performance.now() - building });
    vistaCache.put(key, vista);
    post(key, vista, "worker", timings);
  };
  async function prefetch(keys) {
    for (const key of keys) {
      if (await cachedVista(key))
        continue;
      vistaCache.put(key, __spreadProps(__spreadValues({}, buildSurfaceVista(key, maps)), { land: landStamp(key) }));
      self.postMessage({ type: "prefetched", key });
    }
  }
  var requestVista = async (key) => {
    if (key === "near" && !maps) {
      waiting.push(key);
      return;
    }
    const reading = performance.now();
    const cached = await cachedVista(key);
    const timings = { cacheRead: performance.now() - reading };
    if (cached)
      return post(key, cached, "browser cache", timings);
    if (maps)
      buildVista(key, timings);
    else
      waiting.push(key);
  };
  var reportFailures = (promise) => promise.catch((error) => setTimeout(() => {
    throw error;
  }));
  async function loadCity(baked) {
    const city = await bakedCity(baked);
    if (!city) {
      self.postMessage({ type: "cityUnbaked" });
      return;
    }
    self.postMessage({ type: "cityFloor", texture: city.texture, source: "baked" }, [city.texture.data.buffer]);
    self.postMessage({ type: "cityGnosis", gnosis: city.gnosis }, [city.gnosis.masks.buffer, city.gnosis.distance.buffer]);
  }
  function buildCity() {
    const texture = cityFloorTexture();
    self.postMessage({ type: "cityFloor", texture, source: "built" }, [texture.data.buffer]);
    const gnosis = cityGnosisTexture();
    self.postMessage({ type: "cityGnosis", gnosis }, [gnosis.masks.buffer, gnosis.distance.buffer]);
  }
  self.onmessage = ({ data }) => {
    var _a2, _b2, _c, _d;
    if (data.type === "noCache")
      vistaCache.disable();
    else if (data.type === "maps") {
      maps = { width: data.width, height: data.height, elevation: data.elevation, colors: data.colors, land: (_a2 = data.land) != null ? _a2 : null, massif: (_b2 = data.massif) != null ? _b2 : null, wadi: (_c = data.wadi) != null ? _c : null };
      while (waiting.length) {
        const key = waiting.shift();
        if (key === "near" && maps.land)
          reportFailures(requestVista(key));
        else
          buildVista(key);
      }
    } else if (data.type === "prefetch") {
      reportFailures(prefetch(data.keys));
    } else if (data.type === "vista") {
      reportFailures(requestVista(data.key));
    } else if (data.type === "treeline") {
      const mask = buildTreeline();
      self.postMessage({ type: "treeline", mask }, [mask.data.buffer]);
    } else if (data.type === "cityFloor") {
      reportFailures(loadCity(data.baked));
    } else if (data.type === "cityBuild") {
      buildCity();
    } else if (data.type === "filigree") {
      if (!filigreeNightCache || filigreeNightCache.seed !== data.seed)
        filigreeNightCache = filigreeNight(data.seed);
      const { points, end, travel } = traceStrand(filigreeNightCache, { crown: data.crown, pulse: data.pulse, index: data.index, summonAt: (_d = data.summonAt) != null ? _d : Infinity, speed: data.speed });
      self.postMessage({ type: "filigree", id: data.id, points, end, travel }, [points.buffer]);
    }
  };
})();
