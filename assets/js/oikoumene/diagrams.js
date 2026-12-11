// The two orbit diagrams: the solar-plane view (Eschara) and the moon-orbit view (Drakon).
// Ported from docs/reference/oikoumene/world-that-was.html (lines 795–798, 1263–1321, 1404–1445,
// 1447–1632 and 2625–2691), following docs/implementation-plans/2026-11-28-oikoumene-observatory/
// panels-map.md §1, §3, §4 and §5. Changes from the handoff:
//   - viewDefaults stay as the handoff's, but views are per-instance (radians) and restored from
//     the degree-valued `cameras` input; followingMoon is per-instance, initialised from followMoon.
//   - locationCache.zenith is the `location` argument; elapsed is `time`.
//   - cloudMap, flow, lightning and rotation come through drakonSurface's argument object. When
//     `cloud` is null a plain lit sphere is drawn instead.
//   - devicePixelRatio is always Math.min(devicePixelRatio || 1, 2), including in drawDrakon.
//   - Each diagram owns its Drakon raster (offscreen canvas) instead of sharing one.
//   - The aria-label is written from the template (panels-map §4), not from handoff strings.
//   - Globals that the handoff read (`document`, `devicePixelRatio`) are injected.
// Pure drawing helpers take their inputs explicitly; state lives in createDiagrams.
import { tau, rad, wrap, clamp, dot, hash, smooth, mix, alt } from "./sim/maths.js"
import { epochLongitude, distance, giantRadius, moonRadius, orbitPoint } from "./sim/core.js"
import { drakonSurface, cloudRotation } from "./sim/weather.js"
import { cameraBasis } from "./sim/globe.js"
import { BASELINE, tubeColour, tubePulse, surgeLevel } from "./sim/aurora.js"

const sin = Math.sin, cos = Math.cos, hypot = Math.hypot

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
    ctx.fillRect(x,y,size,size);
  }
  ctx.globalAlpha=1;
}

function drawSpace(ctx,width,height,camera) {
  ctx.fillStyle="#040309";
  ctx.fillRect(0,0,width,height);
  drawStars(ctx,width,height,{...camera,forward:camera.view.map(value=>-value)},height/2);
}

// Flat lit sphere used while no cloud map is available. Same lighting curve as drakonSurface,
// with a neutral violet base colour.
const plainColour = [.42,.36,.55], rimColour = [.63,.32,.81];
function litSphere(sun,ambient) {
  return (nx,ny,nz,limb,rgb)=>{
    const sunlit = Math.max(0,nx*sun[0]+ny*sun[1]+nz*sun[2]);
    const lighting = ambient + (1.025-ambient)*sunlit**.69;
    const edge = .29 * limb**4 * sunlit;
    for(let i=0;i<3;i++) rgb[i] = mix(plainColour[i]*lighting,rimColour[i],edge);
  };
}

// art = {devicePixelRatio, paintOpts: {rotation, cloud, weather}, raster: {canvas, context, pixels}}
function drawDrakon(ctx,center,radius,camera,axes,sun,art) {
  const {devicePixelRatio, paintOpts, raster} = art;
  const size = Math.min(240,Math.max(12,Math.ceil(radius*2*Math.min(devicePixelRatio || 1, 2))));
  if(raster.canvas.width!==size || !raster.pixels) {
    raster.canvas.width = raster.canvas.height = size;
    raster.pixels = raster.context.createImageData(size,size);
  }
  // A little fill light keeps the cloud bands readable when inspecting the night side.
  const paint = paintOpts.cloud ? drakonSurface(axes,sun,.17,paintOpts) : litSphere(sun,.17);
  const {view,right,up}=camera;
  const {data}=raster.pixels;
  const rgb=[0,0,0];
  for(let row=0;row<size;row++) {
    const v=1-2*(row+.5)/size;
    for(let col=0;col<size;col++) {
      const u=2*(col+.5)/size-1;
      const r2=u*u+v*v, i=(row*size+col)*4;
      if(r2>=1) {
        data[i+3]=0;
        continue;
      }
      const z=Math.sqrt(1-r2);
      paint(u*right[0]+v*up[0]+z*view[0],u*right[1]+v*up[1]+z*view[1],
        u*right[2]+v*up[2]+z*view[2],1-z,rgb);
      const rim = .085*(1-z)**8;
      data[i]=(rgb[0]+rim)*255;
      data[i+1]=(rgb[1]+rim*.6)*255;
      data[i+2]=(rgb[2]+rim*1.5)*255;
      data[i+3]=255*clamp((1-Math.sqrt(r2))*size/2,0,1);
    }
  }
  raster.context.putImageData(raster.pixels,0,0);
  ctx.drawImage(raster.canvas,center[0]-radius,center[1]-radius,2*radius,2*radius);
}

function canvasFrame(element, devicePixelRatio) {
  const width = element.clientWidth;
  const height = element.clientHeight;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  const pixelWidth = Math.round(width * ratio), pixelHeight = Math.round(height * ratio);
  if (element.width !== pixelWidth || element.height !== pixelHeight) {
    element.width = pixelWidth;
    element.height = pixelHeight;
  }
  const ctx = element.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.font = "11px system-ui, sans-serif";
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  return {ctx, width, height};
}

function strokePath(ctx, points, color, dash = [], lineWidth = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.setLineDash(dash);
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.stroke();
  ctx.setLineDash([]);
}

function disc(ctx, [x, y], radius, color, outline) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, tau);
  if (color) { ctx.fillStyle = color; ctx.fill(); }
  if (outline) { ctx.strokeStyle = outline; ctx.lineWidth = 1; ctx.stroke(); }
}

function drawSolarOrbit(element, geometry, camera, art) {
  const {ctx, width, height} = canvasFrame(element, art.devicePixelRatio);
  if (!width || !height) return;
  ctx.font = "12px system-ui, sans-serif";
  const center = [width * .5, height * .5];
  const basis = cameraBasis(camera.yaw,camera.pitch);
  const {right,up} = basis;
  drawSpace(ctx,width,height,basis);
  const apsis = geometry.solar.longitude - geometry.solar.anomaly + Math.PI;
  // Exaggerate the ellipse in this diagram for legibility.
  const diagramEccentricity = .46;
  const majorAxis = [cos(apsis),sin(apsis),0];
  const radius = Math.min(height * .42 / (1 + diagramEccentricity * Math.abs(dot(majorAxis,up))), width * .27);
  const project = vector => [center[0]+radius*dot(vector,right),center[1]-radius*dot(vector,up)];
  const atAngle = anomaly => {
    const r = (1 - diagramEccentricity ** 2) / (1 + diagramEccentricity * cos(anomaly));
    return project([r * cos(apsis + anomaly), r * sin(apsis + anomaly), 0]);
  };
  const giant = atAngle(geometry.solar.anomaly);
  strokePath(ctx,Array.from({length:97},(_,i)=>atAngle(i*tau/96)),"#806990");
  drawArrow(ctx,atAngle(.47),atAngle(.65),"#e0b7ef");
  strokePath(ctx, [center, giant], "#a07b63", [], 1.2);

  const nodeLength = Math.min(radius * .63, width * .13);
  const nodeEnds = node => {
    const axis = [cos(node), sin(node), 0];
    return [-1, 1].map(sign => [
      giant[0] + sign * dot(axis, right) * nodeLength,
      giant[1] - sign * dot(axis, up) * nodeLength
    ]);
  };
  strokePath(ctx, nodeEnds(geometry.nodes.actual), "#d2a2f3", [], 1.8);
  drawEschara(ctx,center,9);
  const toward = [cos(geometry.solar.longitude),sin(geometry.solar.longitude),0];
  drawDrakon(ctx,giant,Math.min(17,height*.087),basis,geometry.drakonAxes,toward,art);
}

function drawEschara(ctx,center,radius) {
  const glow = ctx.createRadialGradient(...center, radius*.4, ...center, radius*4.2);
  glow.addColorStop(0, "#fff4d5");
  glow.addColorStop(.22, "#ffd48cb8");
  glow.addColorStop(.52, "#f6a35c4a");
  glow.addColorStop(1, "#e88a4100");
  disc(ctx,center,radius*4.2,glow);
  disc(ctx,center,radius,"#ffdda4");
  disc(ctx,center,radius*.72,"#fffbed");
}

// `camera` is the panel's own {yaw, pitch} in radians; when `following` is true it is written in
// place from the moon's direction (panels-map §1.8).
// Aurora strokes on the moon orbit (phase 8 Task 4, panels-map §6). Ctx units are CSS px (the canvas
// transform carries the DPR), so the widths and radius are not scaled by dpr again.
const auroraFloor = .001;
// The tube runs teal, violet, rose from the moon to the giant (sim/aurora.js tubeColour), with pulses running along it.
const auroraHalo = {width: 5, factor: .18};
const auroraCore = {width: 1.2, factor: .55};
const auroraFootprint = {radius: 3, factor: .6};
const tubeRGB = (along, whiten = 0) => tubeColour(along).map(value => Math.round(255 * (value + (1 - value) * whiten)));
const auroraAlpha = (factor, intensity) => clamp(factor * intensity / BASELINE * .5, 0, 1);
const rgba = (colour, alpha) => `rgba(${colour[0]},${colour[1]},${colour[2]},${alpha})`;

// Each arc, split into segments on the back (depth sum <= 0) or the front (> 0), like the orbit. Each segment carries
// how far along its arc it is (0 at the moon, 1 at the giant).
function auroraSegments(arcs, depth) {
  const back = [], front = [];
  for (const arc of arcs) {
    for (let i = 1; i < arc.length; i++) {
      const segment = [arc[i - 1], arc[i], (i - .5) / (arc.length - 1)];
      (depth(segment[0]) + depth(segment[1]) <= 0 ? back : front).push(segment);
    }
  }
  return {back, front};
}

// glow: {intensity, seconds, surge}. Each segment takes the tube's colour at its place, brightened where a pulse is.
function strokeAuroraSegments(ctx, segments, project, glow) {
  for (const [a, b, along] of segments) {
    const points = [project(a), project(b)];
    const pulse = tubePulse(along, glow.seconds, glow.surge);
    const boost = 1 + 1.5 * pulse;
    strokePath(ctx, points, rgba(tubeRGB(along), auroraAlpha(auroraHalo.factor * boost, glow.intensity)), [], auroraHalo.width * (1 + .4 * pulse));
    strokePath(ctx, points, rgba(tubeRGB(along, .3 * Math.min(1, pulse)), auroraAlpha(auroraCore.factor * boost, glow.intensity)), [], auroraCore.width);
  }
}

// `aurora` is {tube, intensity, seconds, surge} or null. Absent, or below the floor, nothing is drawn.
function drawMoonOrbit(element, geometry, coverage, camera, following, zenith, art, aurora = null) {
  const {ctx, width, height} = canvasFrame(element, art.devicePixelRatio);
  if (!width || !height) return;
  ctx.font = "12px system-ui, sans-serif";
  const toward = [cos(geometry.solar.longitude), sin(geometry.solar.longitude), 0];
  const center = [width * .5, height * .5];
  if(following) {
    const [x,y,z] = geometry.moon;
    camera.yaw = Math.atan2(y,x);
    camera.pitch = Math.atan2(z,hypot(x,y));
  }
  const basis = cameraBasis(camera.yaw,camera.pitch);
  const {view,right,up} = basis;
  drawSpace(ctx,width,height,basis);
  const scale = Math.min(height * .39, width * .32);
  const project = vector => [center[0]+scale*dot(vector,right),center[1]-scale*dot(vector,up)];
  const depth = vector => dot(vector,view);
  const glow = aurora?.tube && aurora.intensity > auroraFloor ? aurora : null;
  const arcs = glow ? [glow.tube.north, glow.tube.south].map(arc => arc.map(point => geometry.toSolarPlane(point.map(value => value / distance)))) : [];
  const segments = glow ? auroraSegments(arcs, depth) : null;
  const circle = Array.from({length:81}, (_, i) => {
    const a = i * tau / 80;
    return [cos(a), sin(a), 0];
  });
  const orbit = circle.map((_, i) => geometry.toSolarPlane(orbitPoint(tau * i / 80)));
  const bodyRadius = scale * giantRadius / distance;
  // Place Eschara toward the edge in its projected direction. Looking along
  // the light axis leaves the planet's phase as the cue.
  const sx=dot(toward,right), sy=-dot(toward,up);
  const projection=hypot(sx,sy);
  if(projection>.08) {
    const x=sx/projection, y=sy/projection;
    const inset=Math.min(width,height)*.09;
    const limit=Math.min((width/2-inset)/Math.abs(x),(height/2-inset)/Math.abs(y));
    const offset=Math.min(scale*1.9,limit);
    ctx.globalAlpha=smooth(.08,.28,projection);
    drawEschara(ctx,[center[0]+x*offset,center[1]+y*offset],6.5/geometry.solar.range);
    ctx.globalAlpha=1;
  }
  strokePath(ctx,circle.map(project),"#a490b495",[3,4]);
  strokePath(ctx,orbit.map(project),"#9974b2",[],1.45);
  const moonRadiusOnScreen = Math.max(5.5, scale * moonRadius / distance * 1.2);
  const moonInFront = depth(geometry.moon) >= 0;
  if(!following && !moonInFront) drawOrbitMoon(ctx,project,depth,geometry,coverage,scale,moonRadiusOnScreen,zenith);
  if(glow) strokeAuroraSegments(ctx,segments.back,project,glow);
  drawDrakon(ctx,center,bodyRadius,basis,geometry.drakonAxes,toward,art);
  for(let i=1;i<orbit.length;i++){
    if(depth(orbit[i-1])+depth(orbit[i])>0){
      strokePath(ctx, [project(orbit[i-1]),project(orbit[i])], "#d2a2f3", [], 2);
    }
  }
  if(glow) {
    strokeAuroraSegments(ctx,segments.front,project,glow);
    for(const arc of arcs) {
      const foot = arc[arc.length-1];
      if(depth(foot)>=0) disc(ctx,project(foot),auroraFootprint.radius,
        rgba(tubeRGB(1),auroraAlpha(auroraFootprint.factor,glow.intensity)));
    }
  }
  if(!following && moonInFront) drawOrbitMoon(ctx,project,depth,geometry,coverage,scale,moonRadiusOnScreen,zenith);
}

function drawOrbitMoon(ctx,project,depth,geometry,coverage,scale,moonRadiusOnScreen,zenith) {
  const moon = project(geometry.moon);
  const eclipsed = coverage > .001;
  if(eclipsed) disc(ctx, moon, 12, "#e9bbfa30", "#ecbdf6");
  disc(ctx, moon, moonRadiusOnScreen, eclipsed ? "#a882c6" : "#d6c8e6", "#f6e7ff");
  const axis = geometry.toSurfaceFrame([0, 0, 1]);
  const axisLength = (moonRadiusOnScreen + 9) / scale;
  const poles = [-1, 1].map(sign =>
    project(geometry.moon.map((coordinate,i) => coordinate + sign * axis[i] * axisLength))
  );
  const axisColor = "#eee6f49e";
  if (hypot(poles[1][0] - poles[0][0], poles[1][1] - poles[0][1]) < 3) {
    disc(ctx, moon, 2, null, axisColor);
  } else {
    strokePath(ctx, poles, "#30243e", [2, 2], 2.2);
    strokePath(ctx, poles, axisColor, [2, 2], 1);
  }
  const normal = geometry.toSurfaceFrame(zenith);
  const normalPoint = length => project(geometry.moon.map((coordinate,i)=>coordinate+normal[i]*length));
  const foot = normalPoint(moonRadiusOnScreen/scale);
  const tip = normalPoint((moonRadiusOnScreen+28)/scale);
  strokePath(ctx,[foot,tip],"#ffce86",depth(normal)<0?[3,2]:[],2);
  disc(ctx,tip,2.3,"#ffce86","#3b2542");

}

function drawArrow(ctx, start, end, color) {
  const dx=end[0]-start[0], dy=end[1]-start[1];
  const length=hypot(dx,dy);
  if(length<1) return;
  const x=dx/length, y=dy/length;
  strokePath(ctx,[start,end],color,[],1.6);
  strokePath(ctx,[
    [end[0]-7*x+4*y,end[1]-7*y-4*x],end,
    [end[0]-7*x-4*y,end[1]-7*y+4*x]
  ],color,[],1.6);
}

// Handoff defaults, in radians (panels-map §1.3). Reset restores these.
export const viewDefaults = {
  systemOrbit:{yaw:-tau/4,pitch:tau/4},
  moonOrbit:{yaw:epochLongitude+56*rad,pitch:32*rad}
};

// Shadow index into data-label-shadows (panels-map §4).
export function shadowIndex(reading) {
  if (reading.coverage >= .999) return 3;
  if (reading.coverage > .001) return 2;
  return alt(reading.sun) > -reading.solar.radius ? 0 : 1;
}

const fieldOfView = tau / 4;          // the surface's fixed 90° (handoff fieldOfView)
const keySteps = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]};
const keyStep = 8 * rad;
const pitchLimit = tau / 4;

const defaultOffscreen = () => document.createElement("canvas");

export function createDiagrams({
  solarCanvas, moonCanvas, followButton, resetButtons = [], cameras, followMoon = false,
  onChange = () => {},
  getDevicePixelRatio = () => globalThis.devicePixelRatio,
  makeOffscreen = defaultOffscreen,
}) {
  const toRadians = ({yaw, pitch}) => ({yaw: yaw * rad, pitch: pitch * rad});
  const views = {
    systemOrbit: toRadians(cameras.systemOrbit),
    moonOrbit: toRadians(cameras.moonOrbit),
  };
  let followingMoon = !!followMoon;
  const visible = {eschara: true, drakon: true};
  const rasters = {
    eschara: makeRaster(makeOffscreen),
    drakon: makeRaster(makeOffscreen),
  };
  const listeners = [];
  const listen = (target, type, fn) => {
    target.addEventListener(type, fn);
    listeners.push(() => target.removeEventListener(type, fn));
  };

  let last = null;   // the arguments of the most recent draw(), reused by input redraws

  const artFor = key => ({
    devicePixelRatio: getDevicePixelRatio(),
    paintOpts: {rotation: cloudRotation(last.time), cloud: last.cloud, weather: last.weather},
    raster: rasters[key],
  });

  function drawSolar() {
    drawSolarOrbit(solarCanvas, last.geometry, views.systemOrbit, artFor("eschara"));
  }

  function drawMoon() {
    const {reading, geometry, location} = last;
    drawMoonOrbit(moonCanvas, geometry, reading.coverage, views.moonOrbit, followingMoon,
      location.zenith, artFor("drakon"),
      {tube: last.tube, intensity: last.aurora, seconds: last.weather?.seconds ?? 0, surge: surgeLevel(last.time)});
    const shadows = moonCanvas.dataset.labelShadows.split("|");
    const shadow = shadows[shadowIndex(reading)];
    moonCanvas.setAttribute("aria-label", moonCanvas.dataset.labelTemplate.split("{shadow}").join(shadow));
  }

  // Redraws one panel, only if it is visible and a draw has happened.
  function redraw(id) {
    if (!last) return;
    if (id === "systemOrbit" && visible.eschara) drawSolar();
    if (id === "moonOrbit" && visible.drakon) drawMoon();
  }

  function setTracking(active) {
    followingMoon = active;
    followButton?.setAttribute("aria-pressed", String(active));
  }

  function turnView(id, yaw, pitch) {
    if (id === "moonOrbit" && followingMoon) setTracking(false);
    const camera = views[id];
    camera.yaw = wrap(camera.yaw + yaw, tau);
    camera.pitch = clamp(camera.pitch + pitch, -pitchLimit, pitchLimit);
    redraw(id);
    onChange();
  }

  const panels = [
    {id: "systemOrbit", element: solarCanvas},
    {id: "moonOrbit", element: moonCanvas},
  ];
  for (const {id, element} of panels) {
    let drag = null;
    listen(element, "pointerdown", event => {
      if (event.button !== 0 || drag) return;
      element.setPointerCapture(event.pointerId);
      drag = {id: event.pointerId, x: event.clientX, y: event.clientY};
    });
    listen(element, "pointermove", event => {
      if (drag?.id !== event.pointerId) return;
      const sensitivity = fieldOfView / Math.max(element.clientHeight, 1);
      turnView(id, (drag.x - event.clientX) * sensitivity, (event.clientY - drag.y) * sensitivity);
      drag.x = event.clientX;
      drag.y = event.clientY;
    });
    listen(element, "lostpointercapture", () => { drag = null; });
    listen(element, "keydown", event => {
      const step = keySteps[event.key];
      if (!step) return;
      event.preventDefault();
      turnView(id, step[0] * keyStep, step[1] * keyStep);
    });
  }

  if (followButton) {
    listen(followButton, "click", () => {
      setTracking(!followingMoon);
      redraw("moonOrbit");
      onChange();
    });
    followButton.setAttribute("aria-pressed", String(followingMoon));
  }

  for (const button of resetButtons) {
    const id = button.dataset.reset;
    if (!(id in viewDefaults)) continue;
    listen(button, "click", () => {
      if (id === "moonOrbit") setTracking(false);
      views[id] = {...viewDefaults[id]};
      redraw(id);
      onChange();
    });
  }

  return {
    draw({ time, reading, geometry, location, cloud, weather, tube = null, aurora = 0 }) {
      last = {time, reading, geometry, location, cloud, weather, tube, aurora};
      if (visible.eschara) drawSolar();
      if (visible.drakon) drawMoon();
    },
    setVisible(key, isVisible) {
      if (!(key in visible)) throw new Error(`Unknown diagram: ${key}`);
      visible[key] = !!isVisible;
    },
    get cameras() {
      return {
        systemOrbit: {yaw: views.systemOrbit.yaw / rad, pitch: views.systemOrbit.pitch / rad},
        moonOrbit: {yaw: views.moonOrbit.yaw / rad, pitch: views.moonOrbit.pitch / rad},
      };
    },
    get followMoon() {
      return followingMoon;
    },
    destroy() {
      while (listeners.length) listeners.pop()();
    },
  };
}

function makeRaster(makeOffscreen) {
  const canvas = makeOffscreen();
  return {canvas, context: canvas.getContext("2d"), pixels: null};
}
