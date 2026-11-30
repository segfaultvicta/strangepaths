// The surface view's projection, shared by every pass (2026-11-29, at the user's request): a Panini projection whose
// strength d ramps up as the view widens (sim/surface-frame.js paniniStrength). d = 0 is the plain pinhole
// (rectilinear) projection, exactly as before; d = 1 is classic Panini, which keeps verticals vertical and strongly
// reduces the sideways stretch at the edges of a wide view.
//
// In camera space (x right, y up, z forward, h = length(x, z)) a point projects to
//   X = (d + 1)·x / (d·h + z),   Y = (d + 1)·y / (d·h + z)          (in "plane" units: X / (plane·aspect) is NDC)
// which is the pinhole divide with its w = z replaced by d·h + z. So geometry passes keep their homogeneous clip
// coordinates and simply use paniniDepth(p) = (d·h + z) / (d + 1) where they used z: the GPU still clips where it is not
// positive (behind the view). Full-screen passes invert it per pixel with paniniRay.
//
// Shaders that include PROJECTION_GLSL must declare uForward, uRight and uUp before it; it declares uPanini.
export const PROJECTION_GLSL = `
uniform float uPanini;
// The projection's depth of a point (eye frame): what the pinhole projection's depth along uForward becomes.
float paniniDepth(vec3 p) {
  float x = dot(p, uRight), z = dot(p, uForward);
  return (uPanini * length(vec2(x, z)) + z) / (uPanini + 1.);
}
// The view ray through a point of the image plane (X, Y in plane units: what the pinhole passes called uv).
vec3 paniniRay(vec2 at) {
  float d = uPanini;
  float k = at.x * at.x / ((d + 1.) * (d + 1.));
  float c = (-k * d + sqrt(1. + k * (1. - d * d))) / (k + 1.);
  float s = (at.x < 0. ? -1. : 1.) * sqrt(max(0., 1. - c * c));
  float t = at.y * (d + c) / (d + 1.);
  return normalize(uRight * s + uUp * t + uForward * c);
}`

// The same, on the CPU (for the 2D overlay and tests). p is a point in the eye frame, frame the surface frame.
export function paniniDepth(p, { forward, right, panini = 0 }) {
  const x = p[0] * right[0] + p[1] * right[1] + p[2] * right[2]
  const z = p[0] * forward[0] + p[1] * forward[1] + p[2] * forward[2]
  return (panini * Math.hypot(x, z) + z) / (panini + 1)
}

export function paniniRay([X, Y], { forward, right, up, panini = 0 }) {
  const d = panini
  const k = X * X / ((d + 1) * (d + 1))
  const c = (-k * d + Math.sqrt(1 + k * (1 - d * d))) / (k + 1)
  const s = (X < 0 ? -1 : 1) * Math.sqrt(Math.max(0, 1 - c * c))
  const t = Y * (d + c) / (d + 1)
  const ray = [0, 1, 2].map(i => right[i] * s + up[i] * t + forward[i] * c)
  const length = Math.hypot(...ray)
  return ray.map(value => value / length)
}
