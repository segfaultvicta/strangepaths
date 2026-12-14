// The calendar astrolabe's pure maths (docs/design-plans/2026-12-11-calendar-astrolabe.md): its speeds, its rings'
// periods and keyboard steps, the plaque's fields, the realignment's light, the governor, and the eclipses it shows.
// No DOM; astrolabe.js draws and drives the device from these. Times here are civil days since the Round began
// (sim time − newYearTotality), and the Round wraps: everything repeats every 52 years.
import { calendarRound, solarYear, eclipseYear, skyAt, globalView, newYearTotality } from "./sim/core.js"
import { sites } from "./sim/sites.js"
import { eclipseSigns, solarMonths, yearDirections, yearEndDays, monthLength } from "./sim/calendar.js"

export const ROUND = calendarRound
const MINUTE = 1 / 1440

export const mod = (x, m) => ((x % m) + m) % m
export const wrapCivil = civil => mod(civil, ROUND)

// ---- The lever: nine notches each way, straight out is paused. Days per second, outward from the middle. ----
export const RATES = [1 / 86400, 1 / 1440, 10 / 1440, 1 / 24, 6 / 24, 1, 5, 20, 60]
export const NOTCH_MAX = RATES.length
// A first visit runs forward at one second a second (user decision 2026-12-11).
export const DEFAULT_NOTCH = 1
export const clampNotch = notch => Math.max(-NOTCH_MAX, Math.min(NOTCH_MAX, Math.round(notch)))
export const rateForNotch = notch => (notch === 0 ? 0 : Math.sign(notch) * RATES[Math.abs(notch) - 1])

// The speed readout (exempt from the label rule, like the time bar's was).
export function rateText(rate) {
  if (rate === 0) return "Paused"
  const a = Math.abs(rate), direction = rate > 0 ? "later" : "earlier"
  const amount = a >= 1 ? `${a} day${a > 1 ? "s" : ""}`
    : a >= 1 / 24 ? `${Math.round(a * 24)} h`
    : a >= MINUTE ? `${Math.round(a * 1440)} min`
    : `${Math.round(a * 86400)} s`
  return `${amount} a second, ${direction}`
}

// ---- The rings: the hand turns once in 12 hours; the others once in their year or the Round. ----
export const RING_PERIOD = { day: .5, eclipse: eclipseYear, solar: solarYear, round: ROUND }

// A drag on the eclipse, solar or Round ring keeps the time of day it was grabbed at (user decision 2026-12-11): the
// time it would reach, `raw`, is taken to the nearest day with the same clock, `clock` (a fraction of a day, 0–1). The
// device's weight smooths the day steps. The hand (day ring) scrubs freely.
export function keepClock(raw, clock) {
  return clock + Math.round(raw - clock)
}

// A key on a focused ring: the new civil time, or null for keys the ring ignores. Up and right run later. The hand
// steps 10 minutes (Shift: 1); the eclipse ring a day, and Page Up/Down to the previous or next Eclipse New Year; the
// solar ring a month; the Round ring a year (user decision 2026-12-11).
export function ringKeyTarget(ring, key, { civil, shiftKey = false }) {
  const later = key === "ArrowUp" || key === "ArrowRight"
  const earlier = key === "ArrowDown" || key === "ArrowLeft"
  if (ring === "eclipse" && key === "PageUp") return (Math.ceil((civil - 1e-8) / eclipseYear) - 1) * eclipseYear
  if (ring === "eclipse" && key === "PageDown") return (Math.floor((civil + 1e-8) / eclipseYear) + 1) * eclipseYear
  if (!later && !earlier) return null
  const step = { day: shiftKey ? MINUTE : 10 * MINUTE, eclipse: 1, solar: monthLength, round: solarYear }[ring]
  return step === undefined ? null : civil + (later ? step : -step)
}

// ---- The plaque: one value per drum. Days of the month count from zero (0–19; user decision 2026-12-11); on the
// five year-end days the day drum is blank (null) and the month drum names the day. ----
const pad2 = n => String(n).padStart(2, "0")
export function dateParts(civil) {
  const minutes = Math.floor((wrapCivil(civil) + 1e-8) * 1440)
  const dayInRound = Math.floor(minutes / 1440) % ROUND
  const solarDay = dayInRound % solarYear, month = Math.floor(solarDay / monthLength)
  const yearIndex = Math.floor(dayInRound / solarYear)
  return {
    sign: dayInRound % eclipseSigns.length,                      // 0–12; its numeral is sign + 1
    day: month < solarMonths.length ? solarDay % monthLength : null,
    month: month < solarMonths.length ? solarMonths[month] : yearEndDays[solarDay - solarMonths.length * monthLength],
    bearer: yearIndex % eclipseSigns.length,                     // the year-bearer's sign, 0–12
    direction: yearDirections[yearIndex % yearDirections.length],
    solarYear: yearIndex + 1,
    eclipseYear: Math.floor(dayInRound / eclipseYear) + 1,
    hours: pad2(Math.floor(minutes % 1440 / 60)),
    minutes: pad2(minutes % 60),
  }
}

// The whole date as one line, for screen readers (date text, exempt from the label rule). Beside a clock the year
// numbers take an interpunct, not a colon.
export function fullDate(civil) {
  const p = dateParts(civil)
  const solarDate = p.day === null ? p.month : `${p.day} ${p.month}`
  return `${eclipseSigns[p.sign]} ${solarDate}, ${p.direction} ${p.solarYear}·${p.eclipseYear}, ${p.hours}:${p.minutes}`
}

// ---- The realignment: each lens catches light as its ring's origin spoke passes under the index; the line to the
// crest gem lights only when every spoke and the hand line up (at the Round's turn). ----
const near = (f, widthDegrees) => Math.max(0, 1 - Math.min(f, 1 - f) * 360 / widthDegrees)
export function realignment(civil) {
  const t = wrapCivil(civil)
  const lenses = [near(t / ROUND, 1.2), near(mod(t, solarYear) / solarYear, 2.5), near(mod(t, eclipseYear) / eclipseYear, 3)]
  return { lenses, line: Math.min(...lenses, near(mod(t, .5) / .5, 4)) }
}

// ---- The governor: its level is the log of the speed (0 at rest, 1 at 60 days a second); the gauge's needle
// sweeps as seconds per second to the power 0.35, so real time barely stirs it. ----
const LOG_TOP = Math.log1p(60 * 1440)
export const governorLevel = rate => Math.log1p(Math.abs(rate) * 1440) / LOG_TOP
export const needleAt = level => Math.pow(Math.expm1(level * LOG_TOP) / 86400, .35)
// Turns a second: up to 2.6, never slower than one turn in 16 s while time runs, in time's direction.
export const spinGoal = rate => (rate ? Math.sign(rate) * Math.max(1 / 16, 2.6 * governorLevel(rate)) : 0)

// ---- Eclipses, from the baked table (sim/eclipse-table.js decodeEclipseTable). ----

// The index of the first event on or after `day` (0..count).
function lowerBound(days, day) {
  let lo = 0, hi = days.length
  while (lo < hi) { const m = (lo + hi) >> 1; if (days[m] < day) lo = m + 1; else hi = m } return lo
}

// Events whose day falls in [a, b), where a and b may run past either end of the Round: [{ index, day }] in order,
// `day` on the same unwrapped axis as a and b.
export function eventsIn(table, a, b) {
  const out = []
  for (let k = Math.floor(a / ROUND); k * ROUND < b; k++) {
    const offset = k * ROUND
    for (let i = lowerBound(table.days, a - offset); i < table.count && table.days[i] + offset < b; i++) {
      out.push({ index: i, day: table.days[i] + offset })
    }
  }
  return out
}

const BEST_MARGIN = 4 / 24
// When an eclipse is at its best from the site, on the event's unwrapped axis: its best view if it is seen there (up to
// about two and a quarter hours off the conjunction), else the conjunction.
const momentOf = (table, site, event) =>
  (site.seen[event.index] ? event.day + site.best[event.index] - table.days[event.index] : event.day)

// The next or previous eclipse seen from the site, as the civil moment of its best view on the unwrapped axis, or
// null if nothing is ever seen from there. Next is more than `after` days ahead (so a second press moves on from the
// one just reached); previous is before now.
export function seenEclipse(table, siteKey, civil, direction, after = 15 * MINUTE) {
  const site = table.sites[siteKey]
  if (!site || !site.seen.includes(1)) return null
  // Searched by conjunction, with a margin: a best view can lie a few hours either side of its conjunction.
  const span = direction > 0 ? [civil - BEST_MARGIN, civil + ROUND + 1] : [civil - ROUND - 1, civil + BEST_MARGIN]
  const events = eventsIn(table, span[0], span[1]).filter(event => site.seen[event.index])
  const moments = events.map(event => momentOf(table, site, event))
  if (direction > 0) return moments.find(moment => moment > civil + after) ?? null
  return moments.reverse().find(moment => moment < civil) ?? null
}

// The eclipse ring's seeds: every eclipse within half an eclipse year either side of now, at its day of the eclipse
// year, lit if it is seen from the site.
export function seeds(table, siteKey, civil) {
  const site = table.sites[siteKey]
  return eventsIn(table, civil - eclipseYear / 2, civil + eclipseYear / 2).map(event => ({
    angle: mod(event.day, eclipseYear) / eclipseYear,
    lit: Boolean(site?.seen[event.index]),
  }))
}

// The disc on the 12-hour dial: the next eclipse within 11.5 hours, at the hour of its best view from the site (the
// conjunction if unseen), lingering an hour after. Null if there is none. `angle` is its place on the 12-hour dial
// (0–1 from the top), `fade` its opacity, `meet` how close the sun hand is (1 when it covers the disc).
export const DISC_AHEAD = 11.5 / 24
export function disc(table, siteKey, civil) {
  const site = table.sites[siteKey]
  if (!site) return null
  // Best views can sit a few hours off their conjunctions, so look a little wider than the disc's own window.
  for (const event of eventsIn(table, civil - BEST_MARGIN, civil + DISC_AHEAD + BEST_MARGIN)) {
    const lit = Boolean(site.seen[event.index]), moment = momentOf(table, site, event), dt = moment - civil
    if (dt < -1 / 24 || dt > DISC_AHEAD) continue
    return {
      angle: mod(moment, .5) / .5,
      lit,
      fade: dt < 0 ? 1 + dt * 24 : Math.min(1, (DISC_AHEAD - dt) * 48),
      meet: Math.max(0, 1 - Math.abs(dt) * 1440 / 20),
    }
  }
  return null
}

// ---- Sun time: the sun's own hour at a place (true local solar time), against the clock ----
// The clock is mean time on a meridian near 180° (civil days count from the New Year totality, at about half past
// eleven by the day count). The sun runs up to about 40 minutes fast or slow of it, over the eclipse year (the
// seasons' cycle), which the device shows on a cam turned by the eclipse ring.
// The sun's hour on the prime meridian (0–1, .5 at noon), at a civil time.
function sunHourAtZero(civil) {
  const sun = skyAt(newYearTotality + civil, globalView).sun
  return mod(.5 - Math.atan2(sun[1], sun[0]) / (2 * Math.PI), 1)
}
const signed = x => mod(x + .5, 1) - .5
// The clock's mean offset from the sun on the prime meridian, in days, averaged over two eclipse years.
const MEAN_OFFSET = (() => {
  let total = 0, n = 0
  for (let d = .5; d < 2 * eclipseYear; d += 2) { total += signed(sunHourAtZero(d) - mod(d, 1) - .5) + .5; n++ }
  return total / n
})()
// How far the sun runs ahead of (positive) or behind the clock's mean, in days (about ±.028).
export const equationOfTime = civil => signed(sunHourAtZero(civil) - mod(civil, 1) - MEAN_OFFSET)
// The sun's hour at a site (0–1, .5 at noon), or null where it has none (the pole).
export function sunTime(civil, siteKey) {
  const site = sites[siteKey]
  if (!site || Math.abs(site.lat) > 89.5) return null
  return mod(sunHourAtZero(civil) + site.lon / 360, 1)
}
// The cam's profile: the equation of time through one eclipse year, `n` samples from the eclipse year's start.
export const camProfile = (n = 96) => Array.from({ length: n }, (_, i) => equationOfTime((i + .5) / n * eclipseYear + .5))

// ---- Turning the readout's drums: one step of a drum, every other drum kept (the day of the month, the year, the
// time of day). Each drum wraps within its own values: the day within its month, the month (with the year-end days
// as five more entries) within its year, the hours within the day, the minutes within the hour; the years round the
// Round. `monthDay` is the day of the month to land on when the month drum leaves the year-end days. ----
export const TURNABLE = ["day", "month", "bearer", "direction", "solarYear", "eclipseYear", "hours", "minutes"]
export function turnDrum(key, civil, step, { monthDay = 0 } = {}) {
  const c = wrapCivil(civil), dayInRound = Math.floor(c + 1e-9), clock = Math.max(0, c - dayInRound)
  const yearStart = Math.floor(dayInRound / solarYear) * solarYear, solarDay = dayInRound - yearStart
  const months = solarMonths.length, monthDays = months * monthLength, inMonth = solarDay < monthDays
  switch (key) {
    case "day":
      if (inMonth) return yearStart + Math.floor(solarDay / monthLength) * monthLength + mod(solarDay % monthLength + step, monthLength) + clock
      return yearStart + monthDays + mod(solarDay - monthDays + step, yearEndDays.length) + clock
    case "month": {
      const entries = months + yearEndDays.length
      const entry = inMonth ? Math.floor(solarDay / monthLength) : months + solarDay - monthDays
      const next = mod(entry + step, entries)
      const day = inMonth ? solarDay % monthLength : monthDay
      return yearStart + (next < months ? next * monthLength + day : monthDays + next - months) + clock
    }
    case "bearer": case "direction": case "solarYear": return wrapCivil(c + step * solarYear)
    case "eclipseYear": return wrapCivil(c + step * eclipseYear)
    case "hours": return dayInRound + mod(clock + step / 24, 1)
    case "minutes": {
      const m = clock * 1440, hour = Math.floor(m / 60 + 1e-9), minute = Math.floor(m - hour * 60 + 1e-6)
      return dayInRound + (hour * 60 + mod(minute + step, 60) + Math.max(0, m - hour * 60 - minute)) / 1440
    }
  }
  return c
}
