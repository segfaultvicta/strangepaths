// The Round repeats (user, 2026-12-11: "everything repeats every 52 years, that's the design intent"). The astrolabe
// wraps the simulation clock from the Round's end back to its start, so anything driven by the simulation clock must
// give the same value one Round apart, or it snaps at the turn. sim/core.js is periodic by construction (whole turns of
// every orbit in 18980 days); these helpers make the rest so, leaving every value inside the Round as it was.
import { calendarRound, newYearTotality } from "./core.js"
import { smooth, mix } from "./maths.js"

export const ROUND = calendarRound
const mod = (x, m) => ((x % m) + m) % m

// An integer key (a night, a half-day slot, a Long Night), wrapped so that keys one Round apart agree. `perRound` is how
// many keys a Round holds; `first` is the key at the Round's start, which keeps keys inside the Round unchanged.
export const roundKey = (key, perRound, first) => first + mod(key - first, perRound)

// Day keys: Math.floor(time - offset) for a key that turns over `offset` days into the calendar day (noon to noon is
// .5), wrapped over the Round.
export const roundDay = (key, offset = 0) => roundKey(key, ROUND, Math.floor(newYearTotality - offset))

// A smooth function of simulation time made to repeat over the Round: unchanged until the last `blendDays`, then
// cross-faded into its own values one Round earlier, so it meets its start at the turn.
export function roundPeriodic(f, time, blendDays = 6) {
  const r = mod(time - newYearTotality, ROUND)
  const now = f(newYearTotality + r)
  const w = smooth(ROUND - blendDays, ROUND, r)
  return w > 0 ? mix(now, f(newYearTotality + r - ROUND), w) : now
}
