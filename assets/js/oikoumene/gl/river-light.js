// The light the Anyder carries by night, on its way from the city's heart to the sea: shared by the water (gl/anyder.js),
// the city floor and the fields it waters (gl/land.js). It is a row of LIGHT_POINTS values along LIGHT_REACH km from the
// heart, uploaded each frame by gl/anyder.js and read through RIVER_CARRIES_GLSL.
import { anyderCourse } from "../sim/anyder.js"
import { gnosisState } from "./gnosis.js"

// How fast it runs (km a second), and the texture unit it is read from (the city floor uses 0 to 3).
export const LIGHT_SPEED = .4, LIGHT_UNIT = 4
// (Over the reef it runs at half speed, so each km there counts twice.)
export const LIGHT_POINTS = 256, LIGHT_REACH = 31
const HEART_ALONG = (() => { const { enter, leave, step } = anyderCourse(); return (enter + leave) / 2 * step })()

export const RIVER_CARRIES_GLSL = `
uniform sampler2D uRiverLight;
// How much of the heart's light is passing s km along the course (0 above the heart).
float riverCarries(float s) {
  float d = s - ${HEART_ALONG.toFixed(4)};
  return d < 0. ? 0. : textureLod(uRiverLight, vec2(d / ${LIGHT_REACH.toFixed(1)}, .5), 0.).r;
}`

// How strongly what it carries shows: brighter the fuller the giant. Daylight doesn't dim it (the user, 2026-12-12): it
// goes only when the heart has no more to give.
export const riverGlow = frame => gnosisState(frame).brightness

// What the heart sends down the river, and where it has got to: a record of the last few minutes, read back by how long
// ago each place's light left the heart. Wall clock. Pure.
// step(seconds, { charge, arrived, fed }): the heart's charge now, how many sparks it has been fed in all, and whether
// it still holds tonight's light (gl/filigree.js drain: until noon), which keeps at least RIVER_REST running; returns the light along the river (LIGHT_POINTS values, 0 dark, about 1 full).
const RIVER_REST = .42
export function createRiverLight() {
  const TICK = .25, TICKS = Math.ceil(LIGHT_REACH / LIGHT_SPEED / TICK) + 8
  const sent = new Float32Array(TICKS), out = new Float32Array(LIGHT_POINTS)
  let tick = null, last = null, seen = null, surge = 0, swell = 0, rest = 0, now = 0
  return {
    step(seconds, { charge = 0, arrived = 0, fed = false } = {}) {
      const dt = last === null ? 0 : Math.max(0, seconds - last)
      last = seconds
      // Each spark that reaches the heart sends a surge down, on top of the steady draw on what the heart holds.
      surge = surge * Math.exp(-dt / 1.3) + Math.max(0, seen === null ? 0 : arrived - seen) * .5
      seen = arrived
      swell += (surge - swell) * (1 - Math.exp(-dt / .45))
      rest += ((fed ? RIVER_REST : 0) - rest) * (1 - Math.exp(-dt / 6))
      now = Math.max(rest, 1 - Math.exp(-(charge * .09 + swell * .7)))
      const t = Math.floor(seconds / TICK)
      if (tick === null) tick = t
      for (let k = Math.max(tick + 1, t - TICKS + 1); k <= t; k++) sent[k % TICKS] = now
      tick = Math.max(tick, t)
      for (let i = 0; i < LIGHT_POINTS; i++) {
        const at = (seconds - (i + .5) / LIGHT_POINTS * LIGHT_REACH / LIGHT_SPEED) / TICK, k = Math.floor(at)
        const read = n => (n < 0 || n <= tick - TICKS ? 0 : n > tick ? now : sent[n % TICKS])
        out[i] = read(k) + (read(k + 1) - read(k)) * (at - k)
      }
      return out
    },
  }
}
