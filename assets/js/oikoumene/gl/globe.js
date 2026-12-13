// The moon globe: a WebGL2 port of the handoff's per-pixel relief ray-march (docs/reference/
// oikoumene/world-that-was.html 2445–2623), following docs/implementation-plans/2026-11-28-
// oikoumene-observatory/panels-map.md §2 and §3–§5. The shader and sim/globe.js globeRay share
// globeConstants(maps), the step sizes, the 5-step bisection and the 1e-7 tolerance, so spots and
// pixels agree. Changes from the handoff:
//   - the canvas renders at clientSize × min(dpr, 2) rather than a fixed 320²;
//   - the relief texture holds raw metres and the shader does the same 4-tap bilinear as
//     globeRadiusAt, then max(0, ·) and the height scale;
//   - globeDragging and the stride-2 projection cache are dropped;
//   - the reset button is an optional `resetButton` argument (not in the design's signature).
import { tau, rad, wrap, clamp, dot, alt } from "../sim/maths.js"
import { locationFor, moonFrame, solarOrbitAt, starAt, distance, giantRadius, moonRadius } from "../sim/core.js"
import { surfaceLight } from "../sim/orbit-geometry.js"
import { globeConstants, globeRadiusAt, globeRay, cameraBasis } from "../sim/globe.js"
import { terrainShade } from "../sim/terrain.js"
import { sites } from "../sim/sites.js"
import { program, texture, fullscreenTriangle } from "./context.js"
import { TUBE_TEAL } from "../sim/aurora.js"

// Light multipliers per surfaceLight state: night, day, partial, total (panels-map §2.1).
const globeLight = [[.62, .64, .78], [1.05, 1.04, 1.02], [.86, .72, .93], [.62, .44, .76]];
const fieldOfView = tau / 4;                  // the handoff's fixed 90°, shared with the diagrams
const keySteps = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1]};
const keyStep = 8 * rad;
const pitchLimit = tau / 4;
const spotTolerance = .035;                   // handoff line 2610
const resetView = {yaw: 0, pitch: 14};        // degrees (panels-map §3)
// Aurora entry glow (phase 8 Task 5, panels-map §6). A visible glow shimmers on the wall clock, so
// while it is above the floor the globe redraws at most every 33 ms (about 30 fps).
const auroraFloor = .001;
const auroraInterval = 33;

const vertexSource = `#version 300 es
layout(location = 0) in vec2 aPosition;
void main() { gl_Position = vec4(aPosition, 0.0, 1.0); }
`;

// Fragment shader: panels-map §2.4 (ray-march), §2.2 (surfaceLight, covered) and §2.5 (shading).
// Only the step count is data dependent, and it is bounded by the loop cap (96, measured max 85).
// The map dimensions are passed in, so the shader indexes the same grid as the textures it reads.
function fragmentSource(mapWidth, mapHeight) {
  return `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

uniform sampler2D uRelief;      // R32F raw metres, width x height, row 0 = north
uniform sampler2D uColors;      // RGBA8 surface colours
uniform sampler2D uShade;       // R32F hillshade (terrainShade)

uniform vec3 uView;
// Always 1: loop counts are multiplied by it so Direct3D's compiler cannot unroll them.
uniform int uOne;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec2 uCentrePx;         // device px, gl_FragCoord space
uniform float uRadiusPx;        // device px per unit sphere radius
uniform vec3 uSun;              // body frame, unit
uniform vec3 uGiant;            // km, body frame, Drakon centre from the moon centre
uniform float uSolarRadius;
uniform float uSineRadius;
uniform float uOuter;           // globeOuterRadius (Ro)
uniform float uHeightScale;     // globeHeightScale
uniform float uGiantRadius;     // km
uniform float uMoonRadius;      // km
uniform vec3 uGlobeLight[4];
uniform vec3 uAuroraEntry[2];   // unit body-frame entry directions (north, south)
uniform float uAuroraI;         // intensity, 0 when there is no glow
// The Egregore (sim/egregore.js): its direction (body frame, unit; w 1 when shown) and its trail, newest first.
uniform vec4 uEgregore;
uniform vec3 uTrail[${EGREGORE_TRAIL}];
// The tube's colour where it enters the moon: its teal end (sim/aurora.js tubeColour).
const int EGREGORE_TRAIL = ${EGREGORE_TRAIL};
// Its colours: the amphilyke's cool glow, a lit face and a shaded one.
const vec3 EGREGORE_GLOW = vec3(.68, .76, .98);
const vec3 EGREGORE_LIT = vec3(.86, .89, .95), EGREGORE_SHADE = vec3(.46, .5, .6);
const vec3 AURORA_COLOR = vec3(${TUBE_TEAL.map(value => value.toFixed(3)).join(", ")});

const float TAU = 6.283185307179586;
const float PI = 3.141592653589793;
const int MAP_W = ${mapWidth};
const int MAP_H = ${mapHeight};

out vec4 fragColor;

// globeRadiusAt: texel-centre bilinear on metres, then max(0, .) and the height scale.
float reliefRadius(float lat, float lon) {
  float f = lon / TAU + 0.5;
  f = f - floor(f);
  float x = f * float(MAP_W) - 0.5;
  float y = clamp((0.5 - lat / PI) * float(MAP_H) - 0.5, 0.0, float(MAP_H - 1));
  int xi = int(floor(x));
  int left = xi < 0 ? xi + MAP_W : xi;
  int right = left + 1;
  if (right >= MAP_W) right -= MAP_W;
  float fx = x - floor(x);
  int yi = int(floor(y));
  int southRow = min(yi + 1, MAP_H - 1);
  float fy = y - floor(y);
  float nw = texelFetch(uRelief, ivec2(left, yi), 0).r;
  float ne = texelFetch(uRelief, ivec2(right, yi), 0).r;
  float sw = texelFetch(uRelief, ivec2(left, southRow), 0).r;
  float se = texelFetch(uRelief, ivec2(right, southRow), 0).r;
  float metres = mix(mix(nw, ne, fx), mix(sw, se, fx), fy);
  return 1.0 + max(0.0, metres) * uHeightScale;
}

// One sample of the march (panels-map §2.4 under()). Sets lat/lon; true if the point is inside relief.
bool under(vec3 p, float s2, float d, out float lat, out float lon) {
  vec3 P = p + d * uView;
  float r = max(sqrt(s2 + d * d), 1e-9);
  lat = asin(clamp(P.z / r, -1.0, 1.0));
  lon = atan(P.y, P.x);
  return r <= reliefRadius(lat, lon) + 1e-7;
}

// covered() from handoff 253–259.
float covered(float separation, float large, float small) {
  if (separation >= large + small) return 0.0;
  if (separation <= large - small) return 1.0;
  float a = acos(clamp((separation * separation + small * small - large * large) / (2.0 * separation * small), -1.0, 1.0));
  float b = acos(clamp((separation * separation + large * large - small * small) / (2.0 * separation * large), -1.0, 1.0));
  return clamp((small * small * (a - sin(a) * cos(a)) + large * large * (b - sin(b) * cos(b))) / (PI * small * small), 0.0, 1.0);
}

// surfaceLight (orbit-geometry.js): 0 night, 1 day, 2 partial, 3 total.
int surfaceLightState(vec3 n, vec3 sun, vec3 giant, float radius, float sineRadius) {
  if (dot(n, sun) <= -sineRadius) return 0;
  vec3 g = giant - uMoonRadius * n;
  float range2 = dot(g, g);
  float towardSun = dot(g, sun);
  if (towardSun <= 0.0) return 1;
  float range = sqrt(range2);
  float edge2 = range2 - towardSun * towardSun;
  float margin = range * sineRadius;
  float inner = uGiantRadius - margin;
  float outer = uGiantRadius + margin;
  if (edge2 < inner * inner) return 3;
  if (edge2 > outer * outer) return 1;
  float separation = acos(clamp(towardSun / range, -1.0, 1.0));
  float cover = covered(separation, asin(clamp(uGiantRadius / range, -1.0, 1.0)), radius);
  return cover >= 0.999 ? 3 : (cover > 0.001 ? 2 : 1);
}

// The Egregore's marker: a small diamond (an octahedron, point down, one side lit) hovering at its position, with a soft
// glow; nothing when it is round the back of the globe. Returns colour and coverage.
vec4 egregoreMarker() {
  if (uEgregore.w < .5 || dot(uEgregore.xyz, uView) < .05) return vec4(0.);
  vec3 at = uEgregore.xyz * (uOuter + .01);
  vec2 centre = uCentrePx + vec2(dot(at, uRight), dot(at, uUp)) * uRadiusPx;
  float size = max(8., uRadiusPx * .06);
  vec2 d = (gl_FragCoord.xy - centre) / size;
  float shape = abs(d.x) / .62 + abs(d.y);
  float body = 1. - smoothstep(.92, 1.02, shape);
  float glow = exp(-max(shape - 1., 0.) * 3.) * .45;
  vec3 face = mix(EGREGORE_SHADE, EGREGORE_LIT, step(d.x, 0.)) * (d.y > 0. ? 1. : .85);
  // The waist (its widest edge) catches the glow.
  face += EGREGORE_GLOW * .35 * (1. - smoothstep(0., .08, abs(d.y))) * body;
  return vec4(mix(EGREGORE_GLOW * glow, face, body), max(body, glow));
}
// The Egregore's trail on the surface at n: faint, fading toward its oldest end; 0–1.
float egregoreTrail(vec3 n) {
  if (uEgregore.w < .5) return 0.;
  float width = 1.6 / uRadiusPx, best = 0.;
  for (int i = 0; i < (EGREGORE_TRAIL - 1) * uOne; i++) {
    vec3 a = uTrail[i], b = uTrail[i + 1], ab = b - a;
    float l2 = dot(ab, ab);
    if (l2 < 1e-12) continue;
    float t = clamp(dot(n - a, ab) / l2, 0., 1.);
    float d = length(n - (a + ab * t));
    float age = (float(i) + t) / float(EGREGORE_TRAIL - 1);
    best = max(best, (1. - smoothstep(width * .5, width * 1.5, d)) * (1. - age) * .7);
  }
  return best;
}

void main() {
  vec4 marker = egregoreMarker();
  if (marker.a > .98) { fragColor = vec4(marker.rgb, 1.); return; }
  vec2 uv = (gl_FragCoord.xy - uCentrePx) / uRadiusPx;
  float s2 = dot(uv, uv);
  float Ro = uOuter;
  if (s2 >= Ro * Ro) { if (marker.a > .01) { fragColor = vec4(marker.rgb, marker.a); return; } discard; }
  vec3 p = uv.x * uRight + uv.y * uUp;
  float nearD = sqrt(Ro * Ro - s2);
  float farD = s2 < 1.0 ? sqrt(1.0 - s2) : -nearD;
  float stepSize = s2 < 0.88 ? 0.036 : 0.018;
  int steps = max(4, int(ceil((nearD - farD) / stepSize)));
  float aboveD = nearD;
  float belowD = 1e9;
  bool hit = false;
  float lat = 0.0;
  float lon = 0.0;
  for (int i = 1; i <= 96 * uOne; i++) {
    if (i > steps) break;
    float d = mix(nearD, farD, float(i) / float(steps));
    if (under(p, s2, d, lat, lon)) { belowD = d; hit = true; break; }
    aboveD = d;
  }
  if (!hit) { if (marker.a > .01) { fragColor = vec4(marker.rgb, marker.a); return; } discard; }
  for (int k = 0; k < 5; k++) {
    float m = 0.5 * (aboveD + belowD);
    if (under(p, s2, m, lat, lon)) belowD = m; else aboveD = m;
  }
  under(p, s2, belowD, lat, lon);

  float cl = cos(lat);
  vec3 n = vec3(cl * cos(lon), cl * sin(lon), sin(lat));
  int light = surfaceLightState(n, uSun, uGiant, uSolarRadius, uSineRadius);
  float fLon = lon / TAU + 0.5;
  fLon = fLon - floor(fLon);
  int mapCol = clamp(int(floor(fLon * float(MAP_W))), 0, MAP_W - 1);
  int mapRow = clamp(int(floor((0.5 - lat / PI) * float(MAP_H))), 0, MAP_H - 1);
  vec3 colour = texelFetch(uColors, ivec2(mapCol, mapRow), 0).rgb;
  float hillshade = texelFetch(uShade, ivec2(mapCol, mapRow), 0).r;
  float shading = (0.82 + 0.18 * max(0.0, dot(n, uView))) * hillshade;
  vec3 mul = light == 0 ? uGlobeLight[0] : (light == 1 ? uGlobeLight[1] : (light == 2 ? uGlobeLight[2] : uGlobeLight[3]));
  vec3 col = clamp(colour * mul * shading, 0.0, 1.0);
  // The aurora glow is added after the light multiply, so it survives daylight, and only on the
  // ray's hit point, so the relief occludes it.
  for (int i = 0; i < 2; i++) {
    float w = acos(clamp(dot(n, uAuroraEntry[i]), -1.0, 1.0)) / 0.09;
    col += AURORA_COLOR * uAuroraI * 1.4 * exp(-w * w);
  }
  col = mix(col, EGREGORE_GLOW, egregoreTrail(n));
  col = mix(col, marker.rgb, marker.a);
  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;
}

// The Egregore's trail: this many points, a day apart, newest first.
export const EGREGORE_TRAIL = 24

const uniformNames = ["uOne", 
  "uRelief", "uColors", "uShade", "uView", "uRight", "uUp", "uCentrePx", "uRadiusPx", "uSun", "uGiant",
  "uSolarRadius", "uSineRadius", "uOuter", "uHeightScale", "uGiantRadius", "uMoonRadius", "uGlobeLight",
  "uAuroraEntry", "uAuroraI", "uEgregore", "uTrail",
];

// Compiles the program, uploads the three maps and sets the constant uniforms. Throws on any
// GL failure; createGlobe turns that into the no-WebGL state. Each object goes into `made` as soon
// as it exists, so after a throw the caller can release exactly what was created.
function setupGL(gl, maps, constants, made) {
  made.prog = program(gl, vertexSource, fragmentSource(maps.width, maps.height));
  made.vao = fullscreenTriangle(gl);
  const elevation = maps.elevation instanceof Float32Array ? maps.elevation : Float32Array.from(maps.elevation);
  made.textures.push(texture(gl, {width: maps.width, height: maps.height, internalFormat: gl.R32F, format: gl.RED,
    type: gl.FLOAT, data: elevation, filter: gl.NEAREST}));
  made.textures.push(texture(gl, {width: maps.width, height: maps.height, internalFormat: gl.RGBA8, format: gl.RGBA,
    type: gl.UNSIGNED_BYTE, data: maps.colors, filter: gl.NEAREST}));
  made.textures.push(texture(gl, {width: maps.width, height: maps.height, internalFormat: gl.R32F, format: gl.RED,
    type: gl.FLOAT, data: terrainShade(maps), filter: gl.NEAREST}));
  const uniforms = {};
  gl.useProgram(made.prog);
  for (const name of uniformNames) uniforms[name] = gl.getUniformLocation(made.prog, name);
  gl.uniform1i(uniforms.uRelief, 0);
  gl.uniform1i(uniforms.uColors, 1);
  gl.uniform1i(uniforms.uShade, 2);
  gl.uniform1i(uniforms.uOne, 1);
  gl.uniform1f(uniforms.uOuter, constants.globeOuterRadius);
  gl.uniform1f(uniforms.uHeightScale, constants.globeHeightScale);
  gl.uniform1f(uniforms.uGiantRadius, giantRadius);
  gl.uniform1f(uniforms.uMoonRadius, moonRadius);
  gl.uniform3fv(uniforms.uGlobeLight, globeLight.flat());
  return {prog: made.prog, vao: made.vao, textures: made.textures, uniforms};
}

// Releases GL objects and loses the context, so its memory (the uploaded maps) is freed at once.
// Used both after a failed setup (only what was created) and on destroy (everything).
function releaseGL(gl, {prog = null, vao = null, textures = []} = {}) {
  if (prog) gl.deleteProgram(prog);
  for (const texture of textures) gl.deleteTexture(texture);
  if (vao) gl.deleteVertexArray(vao);
  gl.getExtension("WEBGL_lose_context")?.loseContext();
}

// Creates the moon globe on `canvas`. `spots` are the [data-site] buttons (dataset.site is the
// site key), `camera` is {yaw, pitch} in degrees and `resetButton` is [data-reset="moonGlobe"].
// Returns {draw, setVisible, get camera, destroy}. Without WebGL2 the spots stay hidden and draw
// does nothing. `draw` renders only when something changed (or the panel was just shown), and
// input redraws straight away, as the diagrams do. While the aurora glow is visible (`tube` given and
// `aurora` above the floor) it redraws at most every 33 ms, so the shimmer runs without a flood of frames.
export function createGlobe({
  canvas, spots = [], maps, camera, onChange = () => {}, resetButton = null,
  getDevicePixelRatio = () => globalThis.devicePixelRatio,
}) {
  const staticLabel = canvas.getAttribute("aria-label");
  let view = {yaw: camera.yaw * rad, pitch: camera.pitch * rad};
  let visible = true;
  let dirty = true;
  let renderedKey = null;
  let renderedAt = -Infinity;         // clock time of the last render, for the aurora cadence
  let renderedGlowing = false;
  let last = null;                    // arguments of the most recent draw, reused by input
  let destroyed = false;
  const listeners = [];
  const listen = (target, type, fn) => {
    target.addEventListener(type, fn);
    listeners.push(() => target.removeEventListener(type, fn));
  };

  const constants = globeConstants(maps);
  const spotData = spots.map(button => {
    const site = sites[button.dataset.site];
    return {button, direction: site ? locationFor(site.lat, site.lon).zenith : null};
  });
  for (const {button} of spotData) button.hidden = true;

  // A failed setup releases what it made and the context, then the globe runs in the no-WebGL state.
  let gpu = null;
  const made = {prog: null, vao: null, textures: []};
  let gl = null;
  try {
    gl = canvas.getContext("webgl2", {alpha: true, antialias: false, premultipliedAlpha: false});
    if (gl) gpu = {gl, ...setupGL(gl, maps, constants, made)};
  } catch (error) {
    console.error("Moon globe disabled:", error);
    gpu = null;
    if (gl) {
      try {
        releaseGL(gl, made);
      } catch (releaseError) {
        console.error(releaseError);
      }
    }
  }

  // Hides every spot. A spot that holds focus hands it to the canvas first, so focus is not lost.
  function hideSpots() {
    const doc = canvas.ownerDocument ?? globalThis.document;
    for (const {button} of spotData) {
      if (doc?.activeElement === button) canvas.focus();
      button.hidden = true;
    }
  }

  // A lost context cannot draw, so the globe stops: draw becomes a no-op, the spot marches end and
  // no spot stays clickable over an empty globe (AC6.1). The context is not restored.
  // The template's static label describes the globe without live state; it is restored on loss so
  // screen readers are not told about a lit globe and visible site that are no longer shown.
  listen(canvas, "webglcontextlost", event => {
    event.preventDefault();
    gpu = null;
    hideSpots();
    if (staticLabel != null) canvas.setAttribute("aria-label", staticLabel);
  });

  // The last drawn sphere (CSS px in the canvas: centre, the radius-1 sphere's radius, the camera basis), for the
  // orrery's rings round it (orrery.js).
  let lastGeometry = null;

  function render({time, reading, frame, siteKey, tube = null, aurora = 0, egregore = null}, ratio) {
    const cssWidth = canvas.clientWidth, cssHeight = canvas.clientHeight;
    if (!cssWidth || !cssHeight) return false;
    const pixelWidth = Math.round(cssWidth * ratio), pixelHeight = Math.round(cssHeight * ratio);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    const {gl, prog, vao, textures, uniforms} = gpu;
    const basis = cameraBasis(view.yaw, view.pitch);
    const solar = reading?.solar ?? solarOrbitAt(time);
    const bodyFrame = frame ?? moonFrame(time);
    const sun = starAt(time, bodyFrame, solar);
    const giant = bodyFrame.toBody(bodyFrame.moon).map(value => -distance * value);
    const sineRadius = Math.sin(solar.radius);
    const Ro = constants.globeOuterRadius;
    // panels-map §2.5: the radius-1 sphere in CSS px.
    const radius = Math.min(cssWidth * .43, cssHeight * .44, .49 * Math.min(cssWidth, cssHeight) / Ro);
    const center = [cssWidth / 2, cssHeight / 2];
    lastGeometry = { centre: center, radius, basis };

    gl.viewport(0, 0, pixelWidth, pixelHeight);
    gl.useProgram(prog);
    gl.uniform3fv(uniforms.uView, basis.view);
    gl.uniform3fv(uniforms.uRight, basis.right);
    gl.uniform3fv(uniforms.uUp, basis.up);
    gl.uniform2f(uniforms.uCentrePx, pixelWidth / 2, pixelHeight / 2);
    gl.uniform1f(uniforms.uRadiusPx, radius * ratio);
    // Entries and intensity: no daylight fade (seen from space). No tube means no glow.
    const glowing = Boolean(tube) && aurora > auroraFloor;
    const entries = tube ? [bodyFrame.toBody(tube.entry.north), bodyFrame.toBody(tube.entry.south)] : [[0, 0, 0], [0, 0, 0]];
    gl.uniform3fv(uniforms.uAuroraEntry, [...entries[0], ...entries[1]]);
    gl.uniform1f(uniforms.uAuroraI, glowing ? aurora : 0);
    // The Egregore: its direction and trail (egregore = { vector, trail: EGREGORE_TRAIL unit vectors, newest first }).
    gl.uniform4f(uniforms.uEgregore, ...(egregore ? egregore.vector : [0, 0, 1]), egregore ? 1 : 0);
    gl.uniform3fv(uniforms.uTrail, egregore ? egregore.trail.flat() : new Float32Array(EGREGORE_TRAIL * 3));
    gl.uniform3fv(uniforms.uSun, sun);
    gl.uniform3fv(uniforms.uGiant, giant);
    gl.uniform1f(uniforms.uSolarRadius, solar.radius);
    gl.uniform1f(uniforms.uSineRadius, sineRadius);
    textures.forEach((texture, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
    });
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Spots (handoff 2602–2615): the marker sits at the site's relief point and is hidden when
    // the back of the globe or a nearer mountain covers it.
    const doc = canvas.ownerDocument ?? globalThis.document;
    for (const {button, direction} of spotData) {
      if (!direction) { button.hidden = true; continue; }
      const height = globeRadiusAt(alt(direction), Math.atan2(direction[1], direction[0]), maps);
      const horizontal = height * dot(direction, basis.right);
      const vertical = height * dot(direction, basis.up);
      const depth = height * dot(direction, basis.view);
      const ray = globeRay(horizontal, vertical, basis, maps);
      const spotVisible = depth >= 0 && (ray === null || ray.depth <= depth + spotTolerance);
      if (!spotVisible && doc?.activeElement === button) canvas.focus();
      button.hidden = !spotVisible;
      if (spotVisible) {
        button.style.left = `${center[0] + radius * horizontal}px`;
        button.style.top = `${center[1] - radius * vertical}px`;
      }
    }

    // Accessible label (panels-map §4).
    const selected = spotData.find(({button}) => button.dataset.site === siteKey)?.button;
    const centreState = surfaceLight(basis.view[0], basis.view[1], basis.view[2], sun, giant, solar.radius, sineRadius);
    const stateText = canvas.dataset.labelStates.split("|")[centreState];
    const siteName = selected ? selected.getAttribute("aria-label") ?? "" : "";
    const visibilityText = canvas.dataset.labelVisibility.split("|")[!selected || selected.hidden ? 1 : 0];
    canvas.setAttribute("aria-label", canvas.dataset.labelTemplate
      .split("{state}").join(stateText)
      .split("{site}").join(siteName)
      .split("{visibility}").join(visibilityText));
    return true;
  }

  const currentRatio = () => Math.min(getDevicePixelRatio() || 1, 2);

  function refresh() {
    if (last) draw(last);
  }

  function turn(yaw, pitch) {
    view.yaw = wrap(view.yaw + yaw, tau);
    view.pitch = clamp(view.pitch + pitch, -pitchLimit, pitchLimit);
    dirty = true;
    onChange();
    refresh();
  }

  let drag = null;
  listen(canvas, "pointerdown", event => {
    if (event.button !== 0 || drag) return;
    canvas.setPointerCapture(event.pointerId);
    drag = {id: event.pointerId, x: event.clientX, y: event.clientY};
  });
  listen(canvas, "pointermove", event => {
    if (drag?.id !== event.pointerId) return;
    const sensitivity = fieldOfView / Math.max(canvas.clientHeight, 1);
    turn((drag.x - event.clientX) * sensitivity, (event.clientY - drag.y) * sensitivity);
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  listen(canvas, "lostpointercapture", () => { drag = null; });
  listen(canvas, "keydown", event => {
    const step = keySteps[event.key];
    if (!step) return;
    event.preventDefault();
    turn(step[0] * keyStep, step[1] * keyStep);
  });

  if (resetButton) {
    listen(resetButton, "click", () => {
      view = {yaw: resetView.yaw * rad, pitch: resetView.pitch * rad};
      dirty = true;
      onChange();
      refresh();
    });
  }

  function draw(args) {
    if (destroyed || !gpu || !visible) return;
    // Recorded before any skip, so an input redraw after a skipped frame draws the current state.
    last = args;
    const ratio = currentRatio();
    const key = [args.time, view.yaw, view.pitch, args.siteKey, canvas.clientWidth, canvas.clientHeight, ratio].join("|");
    const glowing = Boolean(args.tube) && args.aurora > auroraFloor;
    const now = args.now ?? (globalThis.performance?.now?.() ?? 0);
    if (glowing) {
      if (!dirty && now - renderedAt < auroraInterval) return;
    } else if (!dirty && key === renderedKey && !renderedGlowing) {
      return;
    }
    if (render(args, ratio)) {
      dirty = false;
      renderedKey = key;
      renderedAt = now;
      renderedGlowing = glowing;
    }
  }

  return {
    draw,
    setVisible(next) {
      const shown = !!next;
      if (shown && !visible) dirty = true;
      visible = shown;
    },
    get geometry() { return lastGeometry; },
    get camera() {
      return {yaw: view.yaw / rad, pitch: view.pitch / rad};
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      while (listeners.length) listeners.pop()();
      if (gpu) {
        releaseGL(gpu.gl, gpu);
        gpu = null;
      }
      for (const {button} of spotData) button.hidden = true;
      last = null;
    },
  };
}
