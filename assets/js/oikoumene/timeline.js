import { calendarRound, eclipseYear, solarYear } from "./sim/core.js";
import { clamp } from "./sim/maths.js";

export const rateCurveScale = .015                    // handoff line 417
export const fastestRate = 12                         // line 418, days per second

// Exponential response with a true zero at the left end (lines 1337–1339).
export const rateFromSlider = s =>
  s === 1 ? fastestRate : rateCurveScale * Math.expm1(s * Math.log1p(fastestRate / rateCurveScale))

// Speed readout text (lines 1340–1347). Playback rate is in days per second.
export function rateLabel(rate) {
  let text = "0 · Paused"
  if (rate > 0) {
    const [amount, unit] = rate >= 1 ? [rate, "days"]
      : rate >= 1 / 24 ? [rate * 24, "hours"]
      : rate >= 1 / 1440 ? [rate * 1440, "min"]
      : [rate * 86400, "sec"]
    text = Number(amount.toPrecision(2)) + " " + unit + "/sec"
  }
  return text
}

export const spanFromZoom = z => calendarRound ** (1 - z)            // line 1364
export const zoomFromSpan = span => 1 - Math.log(span) / Math.log(calendarRound)   // line 1362

// Zoom readout text (lines 1356–1358). The caller appends " in view" for aria-valuetext.
export function zoomLabel(span) {
  return span === calendarRound ? "Full round · 52 years"
    : span >= solarYear * 2 ? Number((span / solarYear).toPrecision(2)) + " years"
    : span === 1 ? "1 day" : span < 2 ? Number(span.toPrecision(2)) + " days" : Math.round(span) + " days"
}

export const centerWindow = (day, span) => clamp(day - span / 2, 0, calendarRound - span)  // lines 467–469

export const isNewYear = civil => Math.abs(civil - Math.round(civil / eclipseYear) * eclipseYear) < 1e-8  // line 480

// Scrub keyboard target in civil days, or null for keys the scrubber ignores (lines 1373–1385).
export function scrubKeyTarget(key, { day, shiftKey, windowStart, windowSpan, trackWidth }) {
  const offset = windowSpan / Math.max(100, trackWidth)
  const arrow = shiftKey ? 1 / 1440 : Math.max(offset, 1 / 1440)
  switch (key) {
    case "ArrowLeft": case "ArrowDown": return day - arrow
    case "ArrowRight": case "ArrowUp": return day + arrow
    case "Home": return windowStart
    case "End": return windowStart + windowSpan
    case "PageUp": return (Math.ceil((day - 1e-8) / eclipseYear) - 1) * eclipseYear
    case "PageDown": return (Math.floor((day + 1e-8) / eclipseYear) + 1) * eclipseYear
    default: return null
  }
}

// Click-to-snap to an Eclipse New Year mark within 5 px (lines 1393–1402); null if no snap.
export function newYearSnap(clickDay, { windowStart, windowSpan, trackWidth }) {
  const pixelsPerDay = trackWidth / windowSpan
  if (pixelsPerDay * eclipseYear < 26) return null
  const newYear = Math.round(clickDay / eclipseYear) * eclipseYear
  if (newYear >= windowStart - 1e-9 && newYear <= windowStart + windowSpan + 1e-9 &&
      Math.abs(newYear - clickDay) * pixelsPerDay <= 5) return newYear
  return null
}
