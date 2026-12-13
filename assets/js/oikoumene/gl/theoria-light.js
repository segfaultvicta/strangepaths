// Theoria's light on its sea of clouds (2026-11-30; shared 2026-12-13 by the scene's old deck in gl/surface.js and the
// volume sea in gl/cloud-sea.js): the summit's shadow across the clouds, the glory at the point opposite the sun, and
// the terminator crossing the clouds (each point's own sun height, and the colour of sunlight at it). Needs uSun and
// uOne declared. Frame: km from the eye (x east, y north), heights relative to the eye.
export const THEORIA_LIGHT_GLSL = `
// Theoria's own shadow (2026-11-30, low-sun effects step 1): whether sunlight reaching the point (horizontal km from
// the eye; height km relative to the eye) passes through the summit's mass, modelled as the measured profile (about
// 1.3 km down at 1 km out, 5 km at 10 km, then plunging) plus the crest along 60°, falling slowly. 0–1, softened.
// At a low sun it lays a long, pointed shadow across the cloud sea away from the sun.
float massifTop(vec2 at) {
#ifdef THEORIA_GROUND
  // Over the baked massif, the real ground (a shader that has it defines theoriaGround; gl/cloud-sea.js).
  if (theoriaGroundOn()) return theoriaGround(at);
#endif
  float d = length(at);
  float top = -1.3 * pow(max(d, .01), .55) - 70. * smoothstep(9., 30., d);
  float along = dot(at, vec2(.866, .5)), across = dot(at, vec2(-.5, .866));
  if (along > 0.) top = max(top, -(1.3 * pow(max(along, .01), .55) + .12 * along) - pow(abs(across) / (1.5 + along * .08), 2.) * 6.);
  return top;
}
float theoriaShadow(vec2 at, float z) {
  vec2 sunFlat = uSun.xy;
  float flatLength = length(sunFlat);
  if (flatLength < 1e-3 || uSun.z > .5) return 0.;
  vec2 toward = sunFlat / flatLength;
  float rise = uSun.z / flatLength;
  // Along the sunward line, densely around where it passes closest to the summit (spread over the whole line, the
  // samples stepped over the narrow summit cone, so the shadow's tip, which must reach the glory at the point opposite
  // the sun, was missing), and out along it for the crest.
  float closest = max(dot(-at, toward), 0.);
  float shade = 0.;
  for (int k = 0; k < 11 * uOne; k++) {
    float offset = float(k - 5);
    float sAt = max(closest + sign(offset) * offset * offset * 1.2, 0.);
    vec2 q = at + toward * sAt;
    shade = max(shade, smoothstep(-.4, .6, massifTop(q) - (z + rise * sAt)));
  }
  return shade;
}

// The glory (2026-11-30, low-sun effects step 2): looking straight down-sun onto the cloud sea, the pillar's shadow at
// the point opposite the sun, ringed by small rainbow halos (blue inside, red outside, repeating fainter outward).
// The real shadow would be a speck at this distance; it is drawn about a degree tall, as a Brocken spectre seems far
// larger than life: a column with the wider gallery on top, standing on the point (the eye's own shadow, at the
// gallery) and reaching down toward the shadow of the tower's foot. Returns (light to add, how much to darken).
vec4 glory(vec3 r) {
#ifdef LAB_NO_GLORY
  return vec4(0.);
#endif
  vec3 anti = -uSun;
  float sunUp = smoothstep(-.02, .06, uSun.z);
  float angle = acos(clamp(dot(r, anti), -1., 1.)) * 57.29578;   // degrees from the point opposite the sun
  if (angle > 9. || sunUp <= 0.) return vec4(0.);
  // The rings: three orders, hue running blue to red outward within each.
  vec3 rings = vec3(0.);
  for (int k = 0; k < 3 * uOne; k++) {
    float radius = 1.6 + float(k) * 1.55, width = .55 + float(k) * .12;
    float x = (angle - radius) / width;   // −1 inside edge, +1 outside
    float band = exp(-x * x * 2.2);
    vec3 hue = clamp(vec3(.5 + 1.2 * x, 1. - abs(x) * 1.3, .5 - 1.2 * x), 0., 1.);
    rings += hue * band * (.42 / (1. + float(k) * .9));
  }
  rings += vec3(1., .97, .9) * .22 * exp(-angle * angle / .9);   // a bright core around the shadow
  // The pillar's shadow, in the view's own up and across around the point.
  vec3 upAxis = normalize(vec3(0., 0., 1.) - anti * anti.z);
  vec3 acrossAxis = normalize(cross(anti, upAxis));
  float u = dot(r - anti, acrossAxis) * 57.29578, v = dot(r - anti, upAxis) * 57.29578;
  float gallery = step(abs(u), .42) * step(-.16, v) * step(v, .1);
  float column = step(abs(u), .16) * step(-1.3, v) * step(v, 0.);
  float plinth = step(abs(u), .26) * step(-1.42, v) * step(v, -1.28);
  float figure = max(gallery, max(column, plinth));
  return vec4(rings * sunUp, figure * .75 * sunUp);
}

// Low-sun effects step 4, the terminator crossing the clouds: the sun's height as seen from a point of the deck (km
// from the eye): lower than from the summit (the deck lies far below it), and lower still the further it lies away
// from the sun, so as the sun sinks the line between day and night sweeps across the cloud sea toward the summit.
float deckSun(vec2 at) {
  vec2 sunFlat = uSun.xy;
  float flatLength = max(length(sunFlat), 1e-3);
  return uSun.z + dot(at, sunFlat / flatLength) * .0011 - .035;
}
// The colour of sunlight at a given sun height: white high up, gold, then crimson at the very last, then none.
vec3 lowLight(float sunZ) {
  vec3 colour = mix(vec3(1., .36, .22), vec3(1., .72, .46), smoothstep(.0, .07, sunZ));
  colour = mix(colour, vec3(1., .98, .94), smoothstep(.07, .3, sunZ));
  return colour * smoothstep(-.012, .02, sunZ);
}
`
