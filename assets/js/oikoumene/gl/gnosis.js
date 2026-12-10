// Synydron's gnosis by night (docs/design-plans/2026-12-01-synydron.md, step 7): the shared clock and colour for the
// city floor (gl/city-floor.js: the lenses, pools, canals, sluices and capillaries) and the academy (gl/academy.js:
// the confluences, the spires' helices and crowns). One night, in order:
//  1. Dusk: the eyes well up from their lenses and brim (the wake, by the day's fall).
//  2. The network fills: a front runs out from the pools along the canals as the sun sinks NET_START → NET_END.
//  3. Early in it, each confluence lights as the front reaches its crossing (the light rising from the crossing to
//     the needle over CONFLUENCE_RISE km of the front's travel). Then the silver spills out of the confluences,
//     catches on the glyphwork (the honeycomb of streets round the rosettes) and spreads through the whole city,
//     waking each building as it arrives, until the spires begin (sim/city.js silverNetwork).
//  4. Last, as the sun sinks SPIRE_START → SPIRE_END: each inner eye fills the sluice to the spire it looks at, the
//     light climbs the spire's helix, and its crown blooms (the phases split at SPIRE_SLUICE and SPIRE_CLIMB).
// Everything is a function of the sun and the day, so dawn runs it all backward.
import { gnosisNetwork, silverNetwork } from "../sim/city.js"

// The colour (the user: "a deep, bright, magical-unnatural purple" that matters elsewhere in the setting).
export const GNOSIS_DEEP = [.2, .03, .5], GNOSIS = [.55, .14, 1.0], GNOSIS_HOT = [.88, .66, 1.0]
// The capillaries' silver (the user: "silvery capillaries"), faintly lilac.
export const SILVER = [.8, .8, .95]
// Day below which the gnosis wakes fully, and above which it sleeps.
export const GNOSIS_WAKE = [.08, .4]
// Gnosis's share of the giant's light: the floor at new giant, rising to 1 at full.
export const GATHER_FLOOR = .5
// Sines of the sun's altitude. Synydron is 6° from the equator, so the sun always sinks past 38°.
const sinDeg = d => Math.sin(d * Math.PI / 180)
export const NET_START = sinDeg(-8), NET_END = sinDeg(-26)
export const SPIRE_START = sinDeg(-26), SPIRE_END = sinDeg(-37)
export const CONFLUENCE_RISE = .3
// The silver starts once the confluences are this far risen, and has reached everywhere as the spires begin.
const SILVER_AFTER = .6
// The silver front's crest (km), and how long a building takes to wake once it arrives (km of the front's travel).
export const SILVER_CREST = .05, WAKE_SPAN = .15
export const SPIRE_SLUICE = .2, SPIRE_CLIMB = .8
// The spires start a little apart (a fraction of their span each, in turn).
const SPIRE_STAGGER = .06
// The front's crest (km) along the canals.
export const NET_CREST = .04

const f = v => v.toFixed(4)
// gnosisColour(level): deep, then the bright purple, then hot at the top; and silverColour(level).
export const GNOSIS_GLSL = `
vec3 gnosisColour(float level) {
  vec3 c = mix(vec3(${GNOSIS_DEEP.map(f).join(", ")}), vec3(${GNOSIS.map(f).join(", ")}), smoothstep(0., .6, level));
  return mix(c, vec3(${GNOSIS_HOT.map(f).join(", ")}), smoothstep(.75, 1.3, level)) * level;
}
vec3 silverColour(float level) {
  return mix(vec3(${GNOSIS.map(f).join(", ")}) * .6, vec3(${SILVER.map(f).join(", ")}), smoothstep(.1, .7, level)) * level;
}
// Light climbing a part (coordinate 0 at its start, 1 at its end) behind a front at \`front\` (0–1, past 1 once
// done): filled below the front, a crest riding it.
float climb(float coord, float front, float crest) {
  float ahead = coord - front;
  return (1. - smoothstep(-crest, 0., ahead)) + .9 * exp(-ahead * ahead / (crest * crest)) * step(.001, front);
}`

const clamp01 = x => Math.min(1, Math.max(0, x))
const smooth01 = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t) }

let network = null
// The network's lengths (computed once; the same as the worker's bake): { maxCost, confluences: [{ x, y, arrive }],
// silverMax }.
export function gnosisLayout() {
  if (!network) network = { ...gnosisNetwork(), silverMax: silverNetwork().maxCost }
  return network
}

// The night's state for this frame: { brightness, wake, netFront (km), confluence[4] (0–1), silverFront (km),
// spire[4] (0–1) }.
export function gnosisState(frame) {
  const { maxCost, confluences, silverMax } = gnosisLayout()
  const brightness = GATHER_FLOOR + (1 - GATHER_FLOOR) * (frame.reading?.phase ?? 1)
  const wake = smooth01(GNOSIS_WAKE[1], GNOSIS_WAKE[0], frame.day)
  const sunZ = frame.sun[2]
  // A little past the farthest channel, so the crest runs off the ends.
  const netSpan = maxCost + NET_CREST * 3
  const netFront = clamp01((NET_START - sunZ) / (NET_START - NET_END)) * netSpan
  const confluence = confluences.map(c => clamp01((netFront - c.arrive) / CONFLUENCE_RISE))
  // The silver's own clock: from when the first confluence is SILVER_AFTER risen until the spires begin.
  const first = Math.min(...confluences.map(c => c.arrive)) + CONFLUENCE_RISE * SILVER_AFTER
  const silverStart = NET_START + (NET_END - NET_START) * first / netSpan
  const silverFront = clamp01((silverStart - sunZ) / (silverStart - SPIRE_START)) * (silverMax + SILVER_CREST * 3 + WAKE_SPAN)
  const late = clamp01((SPIRE_START - sunZ) / (SPIRE_START - SPIRE_END))
  const spire = [0, 1, 2, 3].map(k => clamp01((late - k * SPIRE_STAGGER) / (1 - 3 * SPIRE_STAGGER)))
  return { brightness, wake, netFront, confluence, silverFront, spire }
}
