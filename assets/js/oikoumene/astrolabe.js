// The calendar astrolabe: the observatory's time control, a brass-and-crystal device in Synydron's make
// (docs/design-plans/2026-12-11-calendar-astrolabe.md; the sketch it was ported from is beside it). Nested rings show
// the day (a 12-hour hand), the eclipse year, the solar year and the 52-year Round; dragging a ring, or the arrow keys
// on it, moves time. A lever on a ball hinge sets the speed, nine notches each way, straight out paused; a flyball
// governor spins with it and drives a gauge. Crystal seeds on the eclipse ring, a dark disc on the dial and two
// pushers show the eclipses (from the baked table). The drum plaque along the bottom edge spells out the date.
//
// The device keeps the time: `target` (where time is going) and `shown` (where it is, following with weight). The
// page reads `step(dt)` each frame. Its state works without any DOM, so the page and its tests can drive it headless;
// it draws only when the template's [data-astrolabe] and [data-readout] are present.
import { eclipseSigns, solarMonths, yearDirections, yearEndDays } from "./sim/calendar.js"
import {
  ROUND, RATES, NOTCH_MAX, RING_PERIOD, keepClock, mod, wrapCivil, clampNotch, rateForNotch, rateText, ringKeyTarget,
  dateParts, fullDate, realignment, governorLevel, needleAt, spinGoal, seenEclipse, seeds, disc,
  sunTime, equationOfTime, camProfile, TURNABLE, turnDrum,
} from "./astrolabe-model.js"

const SOLAR = 365, ECLIPSE = 260
const SUN_FOLLOW_S = .35      // the sun hand swings to a new site's hour with this weight
const FOLLOW_S = .09          // the damped follow of `shown` toward `target` (no momentum)
const GOVERNOR_S = .45        // the governor's lift and spin follow the speed with this weight
const LEVER_S = .035          // the lever settles into its notch
const NOTCH_DEGREES = 8
const PUSH_LEAD = 10 / 1440   // a pusher lands ten minutes before the eclipse…
const PUSH_NOTCH = 2          // …running at one minute a second
const SVG_NS = "http://www.w3.org/2000/svg"
const P = "oik-ast-"          // id prefix for the device's gradients and filter

// ---- Drawing helpers (the sketch's face is 1000 units across, origin at the centre, top is 12 o'clock) ----
const f2 = x => x.toFixed(2)
const pol = (r, deg) => { const a = deg * Math.PI / 180; return [r * Math.cos(a), r * Math.sin(a)] }
const ang = u => u * 360 - 90
const url = id => `url(#${P}${id})`
function sector(r0, r1, u0, u1) {
  const a0 = ang(u0), a1 = ang(u1), large = (u1 - u0) > .5 ? 1 : 0
  const [x0, y0] = pol(r1, a0), [x1, y1] = pol(r1, a1), [x2, y2] = pol(r0, a1), [x3, y3] = pol(r0, a0)
  return `M${f2(x0)} ${f2(y0)}A${r1} ${r1} 0 ${large} 1 ${f2(x1)} ${f2(y1)}L${f2(x2)} ${f2(y2)}A${r0} ${r0} 0 ${large} 0 ${f2(x3)} ${f2(y3)}Z`
}
function radial(r0, r1, u, extra) { const [x0, y0] = pol(r0, ang(u)), [x1, y1] = pol(r1, ang(u)); return `<line x1="${f2(x0)}" y1="${f2(y0)}" x2="${f2(x1)}" y2="${f2(y1)}" ${extra}/>` }
function lozenge(r, u, len, wid) {
  const a = ang(u), [cx, cy] = pol(r, a), [ox, oy] = pol(len / 2, a), [px, py] = pol(wid / 2, a + 90)
  return `<polygon points="${f2(cx + ox)},${f2(cy + oy)} ${f2(cx + px)},${f2(cy + py)} ${f2(cx - ox)},${f2(cy - oy)} ${f2(cx - px)},${f2(cy - py)}" fill="${url("crystal")}" stroke="#eafcff" stroke-width=".8"/>`
}
const DIRECTION = ["#e8cf8a", "#8fa9c9", "#c4643f", "#cf8a9c"]          // Sunwise, Widdershins, Emberwise, Rosewise
const SEASON = ["#bcd3d9", "#93b07e", "#6fa3a0", "#cf8648", "#c9a24a", "#77708f"]

const defs = `<defs>
<radialGradient id="${P}brass" cx="0" cy="0" r="480" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#f4dfa6"/><stop offset=".55" stop-color="#c89a52"/><stop offset=".8" stop-color="#e2c27e"/><stop offset="1" stop-color="#7c5a27"/></radialGradient>
<linearGradient id="${P}brassLin" x1="0" y1="-480" x2="0" y2="480" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#f6e3ac"/><stop offset=".5" stop-color="#b98a45"/><stop offset="1" stop-color="#e9cc8c"/></linearGradient>
<linearGradient id="${P}crystal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4feff" stop-opacity=".95"/><stop offset=".5" stop-color="#9fd6ea" stop-opacity=".8"/><stop offset="1" stop-color="#8a7de0" stop-opacity=".85"/></linearGradient>
<linearGradient id="${P}lens" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#dff8ff" stop-opacity=".1"/><stop offset=".35" stop-color="#fff" stop-opacity=".35"/><stop offset=".6" stop-color="#b9e6f5" stop-opacity=".12"/><stop offset="1" stop-color="#a99cff" stop-opacity=".22"/></linearGradient>
<radialGradient id="${P}lacquer" cx="0" cy="0" r="200" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#26304f"/><stop offset="1" stop-color="#0e1326"/></radialGradient>
<radialGradient id="${P}shadow" cx="0" cy="0" r="290" gradientUnits="userSpaceOnUse"><stop offset=".7" stop-color="#1b2140"/><stop offset="1" stop-color="#2d2a55"/></radialGradient>
<linearGradient id="${P}crownLin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7c5a27"/><stop offset=".3" stop-color="#f6e3ac"/><stop offset=".55" stop-color="#c89a52"/><stop offset="1" stop-color="#5a3f17"/></linearGradient>
<filter id="${P}glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9"/></filter>
</defs>`

// A ring's focus mark: a pale circle at its outer edge, shown by CSS when the ring has keyboard focus.
const focusMark = r => `<circle class="oikoumene-astrolabe-focus" r="${r}" fill="none" stroke="#9fd6ea" stroke-width="6"/>`

// The Round ring: 52 year cells coloured by direction, each with its year-bearer's bar-and-dot numeral, and 73
// crystal ticks for the eclipse years.
function roundRing() {
  const o = [`<circle r="459" fill="${url("brass")}"/>`]
  for (let k = 0; k < 52; k++) {
    const u0 = k / 52, u1 = (k + 1) / 52, mid = (u0 + u1) / 2
    o.push(`<path d="${sector(421, 455, u0 + .0015, u1 - .0015)}" fill="${DIRECTION[k % 4]}" stroke="#4d3612" stroke-width="1.2"/>`)
    const n = k % 13 + 1, bars = Math.floor(n / 5), dots = n % 5
    for (let b = 0; b < bars; b++) {
      const r = 429 + b * 7, [x0, y0] = pol(r, ang(mid) - 1.9), [x1, y1] = pol(r, ang(mid) + 1.9)
      o.push(`<line x1="${f2(x0)}" y1="${f2(y0)}" x2="${f2(x1)}" y2="${f2(y1)}" stroke="#2c1f0a" stroke-width="3.2" stroke-linecap="round"/>`)
    }
    const rd = 429 + bars * 7 + (bars ? 1 : 0)
    for (let d = 0; d < dots; d++) { const [x, y] = pol(rd, ang(mid) + (d - (dots - 1) / 2) * 1.25); o.push(`<circle cx="${f2(x)}" cy="${f2(y)}" r="2.1" fill="#2c1f0a"/>`) }
  }
  o.push(`<path d="${sector(398, 419, 0, .99999)}" fill="#20264a"/>`)
  for (let j = 0; j < 73; j++) o.push(lozenge(408.5, j / 73, 16, 4.2))
  o.push(lozenge(426.5, 0, 60, 9))
  return o.join("") + focusMark(459)
}
// The solar ring: six seasons of three months, the five year-end days dark with crystal studs.
function solarRing() {
  const o = [`<circle r="394" fill="#3a2a10"/><circle r="391" fill="${url("brass")}"/>`]
  for (let s = 0; s < 6; s++) o.push(`<path d="${sector(304, 370, s * 60 / SOLAR + .0015, (s + 1) * 60 / SOLAR - .0015)}" fill="${SEASON[s]}" stroke="#4d3612" stroke-width="1.4"/>`)
  o.push(`<path d="${sector(300, 391, 360 / SOLAR, .99999)}" fill="#141a33" stroke="#4d3612" stroke-width="1.2"/>`)
  for (let d = 0; d < 5; d++) o.push(lozenge(347, (360 + d + .5) / SOLAR, 22, 3.6))
  for (let m = 0; m <= 18; m++) o.push(radial(300, 391, m * 20 / SOLAR, `stroke="#3a2a10" stroke-width="${m % 3 ? 1.2 : 2.4}"`))
  for (let d = 0; d < 360; d++) o.push(radial(d % 5 ? 382 : 375, 391, (d + .5) / SOLAR, `stroke="#4d3612" stroke-width=".8"`))
  o.push(lozenge(345.5, 0, 92, 10))
  return o.join("") + focusMark(394)
}
// The eclipse ring: the two eclipse seasons shadowed, a tick per day, and the seeds (drawn per frame).
function eclipseRing() {
  const o = [`<circle r="298" fill="#3a2a10"/><circle r="295" fill="${url("brass")}"/>`]
  for (const [a, b] of [[0, 78], [130, 208]]) {
    o.push(`<path d="${sector(214, 281, a / ECLIPSE, b / ECLIPSE)}" fill="${url("shadow")}" stroke="#9fd6ea" stroke-width=".8" stroke-opacity=".6"/>`)
    for (let i = a + 6; i < b; i += 6) o.push(radial(218, 277, i / ECLIPSE, `stroke="#9fd6ea" stroke-width=".5" opacity=".35"`))
    o.push(lozenge(247.5, (a + 39) / ECLIPSE, 40, 9))
  }
  for (let d = 0; d < ECLIPSE; d++) o.push(radial(d % 13 ? 286 : 279, 295, (d + .5) / ECLIPSE, `stroke="#4d3612" stroke-width="${d % 13 ? .7 : 1.4}"`))
  o.push(`<path d="${sector(205, 212, 0, .99999)}" fill="#3a2a10"/>`)
  o.push(lozenge(253.5, 0, 84, 10))
  o.push(`<g data-part="seeds" pointer-events="none"></g>`)
  return o.join("") + focusMark(298)
}
// The 12-hour dial (12 o'clock is midnight and noon), with a day/night window.
function dial() {
  const o = [`<circle r="204" fill="#3a2a10"/><circle r="200" fill="${url("lacquer")}"/>`]
  for (let i = 0; i < 48; i++) {
    const u = i / 48, [x0, y0] = pol(60, ang(u) - 1.6), [x1, y1] = pol(60, ang(u) + 1.6), [x2, y2] = pol(i % 2 ? 150 : 176, ang(u))
    o.push(`<polygon points="${f2(x0)},${f2(y0)} ${f2(x2)},${f2(y2)} ${f2(x1)},${f2(y1)}" fill="#c89a52" opacity="${i % 2 ? .18 : .32}"/>`)
  }
  for (let h = 0; h < 12; h++) o.push(radial(h % 3 ? 184 : 174, 197, h / 12, `stroke="#e2c27e" stroke-width="${h % 3 ? 1.6 : 3}"`))
  for (let m = 0; m < 60; m++) if (m % 5) o.push(radial(192, 197, m / 60, `stroke="#e2c27e" stroke-width=".8" opacity=".7"`))
  o.push(`<circle cx="0" cy="118" r="26" fill="#3a2a10"/>`)
  o.push(`<g data-part="day-window"><circle cx="0" cy="118" r="23" fill="#2f5d86"/><circle cx="0" cy="118" r="9" fill="#f6e3ac"/>${[0, 1, 2, 3, 4, 5, 6, 7].map(i => { const [x0, y0] = pol(12, i * 45), [x1, y1] = pol(17, i * 45); return `<line x1="${f2(x0)}" y1="${f2(118 + y0)}" x2="${f2(x1)}" y2="${f2(118 + y1)}" stroke="#f6e3ac" stroke-width="1.6"/>` }).join("")}</g>`)
  o.push(`<g data-part="night-window"><circle cx="0" cy="118" r="23" fill="#070a16"/>${[[-9, 110, 1.8], [6, 106, 1.3], [11, 122, 2], [-4, 128, 1.2], [1, 116, 1.5], [-13, 121, 1]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#eafcff"/>`).join("")}</g>`)
  o.push(`<circle cx="0" cy="118" r="23" fill="none" stroke="#e2c27e" stroke-width="1.5"/>`)
  return o.join("")
}
// The steady hand: the clock's mean time, blued steel, a lozenge at its tip and a counterweight.
function hand() {
  return `<line x1="0" y1="34" x2="0" y2="-176" stroke="#0e1424" stroke-width="7" stroke-linecap="round"/>` +
    `<line x1="0" y1="34" x2="0" y2="-176" stroke="#7d9bd0" stroke-width="3.6" stroke-linecap="round"/>` +
    `<polygon points="0,-194 8,-178 0,-164 -8,-178" fill="#7d9bd0" stroke="#0e1424" stroke-width="1.6"/>` +
    `<circle cx="0" cy="38" r="9" fill="#2a3d63" stroke="#0e1424" stroke-width="1.6"/>`
}
// The sun hand: the sun's own hour here, gilded and shorter, with the sun's disc at its tip.
function sunHand() {
  const o = [`<line x1="0" y1="22" x2="0" y2="-128" stroke="#5a3f17" stroke-width="6" stroke-linecap="round"/>`,
    `<line x1="0" y1="22" x2="0" y2="-128" stroke="#f0d79a" stroke-width="3.4" stroke-linecap="round"/>`,
    `<circle cx="0" cy="-136" r="11" fill="#f6e3ac" stroke="#7c5a27" stroke-width="2"/>`,
    `<circle cx="0" cy="-136" r="5" fill="#ffcf5c"/>`]
  for (let i = 0; i < 12; i++) { const [x0, y0] = pol(13, i * 30), [x1, y1] = pol(19, i * 30); o.push(`<line x1="${f2(x0)}" y1="${f2(-136 + y0)}" x2="${f2(x1)}" y2="${f2(-136 + y1)}" stroke="#f6e3ac" stroke-width="1.6"/>`) }
  return o.join("")
}

// ---- The cut-away in the dial: the equation cam. A brass wheel geared to the eclipse ring turns once an eclipse
// year; on it a kidney cam whose edge is the sun's lead on the clock through the year; a roller rides the edge, and
// its arm sets the sun hand ahead or behind. ----
const CUT = { x: 0, y: -94, r: 56 }
const CAM = { x: -12, y: -92, r: 22, k: 13 / .028, wheel: 38 }
const ROLLER = 4.2
const camRadius = eot => CAM.r + CAM.k * eot
function gearPath(r, teeth, depth) {
  const pts = []
  for (let i = 0; i < teeth * 4; i++) {
    const a = i / (teeth * 4) * 360, rr = (i % 4 === 1 || i % 4 === 2) ? r : r - depth
    const [x, y] = pol(rr, a); pts.push(`${f2(x)},${f2(y)}`)
  }
  return `M${pts.join("L")}Z`
}
function wheel(r, teeth, spokes, fill) {
  const o = [`<path d="${gearPath(r, teeth, 3.2)}" fill="${fill}" stroke="#2c1f0a" stroke-width="1"/>`,
    `<circle r="${f2(r - 7)}" fill="#120d06"/>`]
  for (let i = 0; i < spokes; i++) { const [x, y] = pol(r - 6, i * 360 / spokes); o.push(`<line x1="0" y1="0" x2="${f2(x)}" y2="${f2(y)}" stroke="${fill}" stroke-width="3.2"/>`) }
  o.push(`<circle r="${f2(r * .22)}" fill="${fill}" stroke="#2c1f0a" stroke-width="1"/>`)
  return o.join("")
}
function camShape() {
  const profile = camProfile(120), n = profile.length
  // A point at the cam's own angle φ sits under the roller (at 0°, to the right) at eclipse-year phase φ/360.
  const pts = profile.map((eot, i) => { const [x, y] = pol(camRadius(eot), (i + .5) / n * 360); return `${f2(x)},${f2(y)}` })
  return `<path d="M${pts.join("L")}Z" fill="${url("brass")}" stroke="#2c1f0a" stroke-width="1.4"/>` +
    `<circle r="4" fill="#2c1f0a"/><circle r="2" fill="#e2c27e"/>`
}
function cutaway() {
  const { x, y, r } = CUT
  const pinion = [x + 33, y + 34], screw = (sx, sy) => `<circle cx="${sx}" cy="${sy}" r="3.4" fill="${url("brass")}" stroke="#2c1f0a" stroke-width=".8"/><line x1="${sx - 2.4}" y1="${sy}" x2="${sx + 2.4}" y2="${sy}" stroke="#2c1f0a" stroke-width="1"/>`
  return `<clipPath id="${P}cut"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath>` +
    `<circle cx="${x}" cy="${y}" r="${r + 4}" fill="#2c1f0a"/>` +
    `<g clip-path="url(#${P}cut)">` +
    `<circle cx="${x}" cy="${y}" r="${r}" fill="#0b0906"/>` +
    // the plate behind, with its jewel
    `<circle cx="${x + 20}" cy="${y - 30}" r="5" fill="#8e1f3a" stroke="#c89a52" stroke-width="1.4"/>` +
    `<g transform="translate(${pinion[0]} ${pinion[1]})"><g data-part="cam-pinion">${wheel(13, 10, 4, "#b8863e")}</g></g>` +
    `<g transform="translate(${CAM.x} ${CAM.y})"><g data-part="cam-wheel">${wheel(CAM.wheel, 40, 6, "#9b7434")}${camShape()}</g></g>` +
    // the follower: an arm from its pivot to the roller, which slides along the cam's radius at 0°
    `<g data-part="follower"></g>` +
    `</g>` +
    `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#e2c27e" stroke-width="2"/>` +
    `<circle cx="${x}" cy="${y}" r="${r + 3}" fill="none" stroke="#7c5a27" stroke-width="1"/>` +
    screw(x - r * .72, y + r * .72) + screw(x + r * .72, y - r * .72)
}
const PIVOT_F = [CAM.x + 44, CAM.y - 30]
function followerSVG(eot) {
  const rx = CAM.x + camRadius(eot) + ROLLER, ry = CAM.y
  return `<line x1="${f2(PIVOT_F[0])}" y1="${f2(PIVOT_F[1])}" x2="${f2(rx)}" y2="${f2(ry)}" stroke="#c89a52" stroke-width="3.4" stroke-linecap="round"/>` +
    `<line x1="${f2(PIVOT_F[0])}" y1="${f2(PIVOT_F[1])}" x2="${f2(PIVOT_F[0] - 26)}" y2="${f2(PIVOT_F[1] - 16)}" stroke="#c89a52" stroke-width="3" stroke-linecap="round"/>` +
    `<circle cx="${f2(rx)}" cy="${f2(ry)}" r="${ROLLER}" fill="#f0d79a" stroke="#2c1f0a" stroke-width="1"/>` +
    `<circle cx="${f2(PIVOT_F[0])}" cy="${f2(PIVOT_F[1])}" r="3.6" fill="#8e1f3a" stroke="#e2c27e" stroke-width="1.2"/>`
}
function bezel() {
  const o = [`<circle r="482" fill="#5a3f17"/><circle r="478" fill="${url("brass")}"/><circle r="462" fill="#3a2a10"/>`]
  for (let i = 0; i < 144; i++) o.push(radial(465, 476, i / 144, `stroke="#7a5726" stroke-width="${i % 4 ? 1 : 2.2}"`))
  o.push(`<circle r="470" fill="none" stroke="#f3dda0" stroke-width=".8" opacity=".6"/>`)
  return o.join("")
}
const crest = `<polygon points="-70,-470 -52,-520 -30,-520 -22,-548 22,-548 30,-520 52,-520 70,-470" fill="${url("brassLin")}" stroke="#5a3f17" stroke-width="2"/>
${[-1, 1].map(s => [0, 1, 2, 3, 4].map(i => `<line x1="0" y1="-476" x2="${s * (14 + i * 13)}" y2="-542" stroke="#6b4c1e" stroke-width="1.2"/>`).join("")).join("")}
<polygon points="0,-560 10,-540 0,-526 -10,-540" fill="${url("crystal")}" stroke="#eafcff" stroke-width="1" opacity=".6"/>`
// The readout's axle leaves the case a little round from 6 o'clock (at y AXLE_Y) and runs right to the first tube
// (astrolabe CSS: the readout starts at x 292 and centres on this line).
const AXLE_Y = 440
const axle = `<g aria-hidden="true" pointer-events="none">` +
  `<rect x="150" y="${AXLE_Y - 6}" width="160" height="12" fill="${url("crownLin")}" stroke="#4d3612" stroke-width="1"/>` +
  `<rect x="196" y="${AXLE_Y - 15}" width="16" height="30" rx="3" fill="${url("crownLin")}" stroke="#4d3612" stroke-width="1.2"/>` +
  `<rect x="214" y="${AXLE_Y - 11}" width="8" height="22" rx="2" fill="${url("crownLin")}" stroke="#4d3612" stroke-width="1"/></g>`
// The index: a brass bar with a crystal lens over each ring (Round, solar, eclipse), from the crest down.
const LENSES = [[398, 457, 30], [300, 392, 34], [212, 296, 38]]
const index = `<rect x="-3" y="-470" width="6" height="250" fill="#5a3f17"/>` + LENSES.map(([r0, r1, w], k) =>
  `<rect data-part="lens-glow-${k}" x="${-w / 2 - 6}" y="${-r1 - 6}" width="${w + 12}" height="${r1 - r0 + 12}" rx="8" fill="#bff3ff" opacity="0" filter="${url("glow")}"/>` +
  `<rect x="${-w / 2}" y="${-r1}" width="${w}" height="${r1 - r0}" rx="3" fill="${url("lens")}" stroke="#eafcff" stroke-width="1.4"/>` +
  `<line x1="${-w / 2 + 5}" y1="${-r1 + 4}" x2="${-w / 2 + 5}" y2="${-r0 - 4}" stroke="#fff" stroke-width="1.5" opacity=".7"/>`).join("")
const realignLine = `<g data-part="line" opacity="0"><rect x="-10" y="-548" width="20" height="520" rx="10" fill="#bff3ff" opacity=".6" filter="${url("glow")}"/><rect x="-2" y="-530" width="4" height="490" fill="#f4feff" opacity=".85"/><circle cx="0" cy="-543" r="34" fill="#dffaff" opacity=".8" filter="${url("glow")}"/><polygon points="0,-560 10,-540 0,-526 -10,-540" fill="#f4feff" stroke="#fff" stroke-width="1.2"/></g>`

// Chronograph pushers at 2 and 4 o'clock: upper jumps to the next eclipse seen from the site, lower to the previous.
function pushers(labels) {
  return [[-30, "next", labels.next], [30, "previous", labels.previous]].map(([deg, key, label]) =>
    `<g class="oikoumene-astrolabe-pusher" data-pusher="${key}" role="button" tabindex="0" aria-label="${escapeAttr(label)}" transform="rotate(${deg})">` +
    `<rect x="476" y="-11" width="30" height="22" fill="${url("crownLin")}" stroke="#4d3612" stroke-width="1.4"/>` +
    `<rect x="472" y="-15" width="10" height="30" rx="2" fill="${url("crownLin")}" stroke="#4d3612" stroke-width="1.2"/>` +
    `<g data-part="push-move"><rect x="504" y="-14" width="14" height="28" rx="3" fill="${url("crownLin")}" stroke="#4d3612" stroke-width="1.4"/>` +
    `<path class="oikoumene-astrolabe-cap" d="M518 -12 Q532 0 518 12 Z" fill="${url("crystal")}" stroke="#eafcff" stroke-width="1.2"/></g>` +
    `<rect x="466" y="-20" width="72" height="40" fill="transparent"/></g>`).join("")
}

// ---- The lever, the governor and its gauge, on a stub from the case at 3 o'clock (drawn in a frame scaled 1.3
// about x 470, the case's edge). ----
const MECH_SCALE = 1.3, MECH_ORIGIN = 470
const PIVOT = 676, LEVER_LEN = 104
const GAUGE = { x: 586, y: 192, r: 72 }, gaugeAngle = u => (110 + 320 * u) * Math.PI / 180
const HINGE = 540, ARM = 56, LINK = .7
const fan = (r, a0, a1) => { const p = a => `${f2(PIVOT + r * Math.cos(a * Math.PI / 180))},${f2(r * Math.sin(a * Math.PI / 180))}`; return `M${PIVOT},0 L${p(a0)} A${r},${r} 0 0 1 ${p(a1)} Z` }
function gaugeStatic() {
  const { x, y, r } = GAUGE
  let o = `<line x1="${x}" y1="${f2(91.6 + 2 * 9 * 4 / (2 * Math.PI) + 1)}" x2="${x}" y2="${y - r}" stroke="#5a3f17" stroke-width="5"/>` +
    `<circle cx="${x}" cy="${y}" r="${r + 5}" fill="${url("crownLin")}" stroke="#4d3612" stroke-width="1.6"/>` +
    `<circle cx="${x}" cy="${y}" r="${r}" fill="#171b30" stroke="#5a3f17" stroke-width="1"/>`
  // A brass slice covers the gap; its leading edge is the last notch's tick, reaching almost to the boss.
  const pt = (u, rr) => `${f2(x + rr * Math.cos(gaugeAngle(u)))},${f2(y + rr * Math.sin(gaugeAngle(u)))}`
  o += `<path d="M${x},${y} L${pt(1, r)} A${r},${r} 0 0 1 ${pt(0, r)} Z" fill="${url("crownLin")}" stroke="#4d3612" stroke-width="1.2"/>`
  // Each notch's tick grows with its sweep, winding inward like a spiral.
  for (const days of RATES) {
    const u = needleAt(governorLevel(days)), r0 = r - 1 - (r - 12) * u, c = Math.cos(gaugeAngle(u)), s = Math.sin(gaugeAngle(u))
    if (u < 1) o += `<line x1="${f2(x + r0 * c)}" y1="${f2(y + r0 * s)}" x2="${f2(x + (r - 1) * c)}" y2="${f2(y + (r - 1) * s)}" stroke="#c89a52" stroke-width="${f2(1.4 + 1.6 * u)}" stroke-linecap="round"/>`
  }
  const a0 = gaugeAngle(0), at = (rr, dx, dy) => `${f2(x + rr * Math.cos(a0) + dx)},${f2(y + rr * Math.sin(a0) + dy)}`
  o += `<polygon points="${at(r - 12, 0, -4)} ${at(r - 7, 3, 0)} ${at(r - 12, 0, 4)} ${at(r - 17, -3, 0)}" fill="${url("crystal")}" stroke="#eafcff" stroke-width=".7"/>`
  return o + `<g data-part="needle"></g>`
}
function mechanism(labels) {
  const notches = Array.from({ length: 2 * NOTCH_MAX + 1 }, (_, i) => {
    const k = i - NOTCH_MAX, a = -k * NOTCH_DEGREES * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), r0 = k ? 86 : 80, r1 = 100
    return `<line x1="${f2(PIVOT + r0 * c)}" y1="${f2(r0 * s)}" x2="${f2(PIVOT + r1 * c)}" y2="${f2(r1 * s)}" stroke="${k ? "#4d3612" : "#eafcff"}" stroke-width="${k ? 2.4 : 3}"/>` +
      (k ? `<circle cx="${f2(PIVOT + 93 * c)}" cy="${f2(93 * s)}" r="${f2(1.2 + Math.abs(k) * .28)}" fill="${k > 0 ? "#fff3cf" : "#9fd6ea"}" opacity=".85"/>` : "")
  }).join("")
  const engraving = Array.from({ length: 35 }, (_, i) => { const a = (-76 + i * 152 / 34) * Math.PI / 180; return `<line x1="${PIVOT}" y1="0" x2="${f2(PIVOT + 76 * Math.cos(a))}" y2="${f2(76 * Math.sin(a))}" stroke="#c89a52" stroke-width="${i % 2 ? .6 : 1.2}" opacity="${i % 2 ? .35 : .6}"/>` }).join("")
  return `<g transform="translate(${MECH_ORIGIN} 0) scale(${MECH_SCALE}) translate(${-MECH_ORIGIN} 0)">
<polygon points="470,-30 512,-30 512,-22 522,-22 522,22 512,22 512,30 470,30" fill="${url("crownLin")}" stroke="#4d3612" stroke-width="1.5"/>
<rect x="520" y="-6" width="140" height="12" fill="${url("crownLin")}" stroke="#4d3612" stroke-width="1"/>
<g data-part="governor"></g>
${gaugeStatic()}
<rect x="526" y="-74" width="108" height="148" rx="22" fill="${url("crystal")}" opacity=".28" stroke="#eafcff" stroke-width="1.6"/>
<line x1="538" y1="-62" x2="538" y2="62" stroke="#fff" stroke-width="2" opacity=".6"/>
<rect x="520" y="-80" width="12" height="160" rx="3" fill="${url("crownLin")}" stroke="#4d3612" stroke-width="1"/>
<rect x="628" y="-80" width="12" height="160" rx="3" fill="${url("crownLin")}" stroke="#4d3612" stroke-width="1"/>
<path d="${fan(108, -80, 80)}" fill="${url("crownLin")}" stroke="#4d3612" stroke-width="1.6"/>
<path d="${fan(100, -78, 78)}" fill="#171b30" stroke="#5a3f17" stroke-width="1"/>
<path d="${fan(78, -76, 76)}" fill="#2a2416"/>
${engraving}${notches}
<polygon points="${PIVOT + 86},0 ${PIVOT + 93},-6 ${PIVOT + 100},0 ${PIVOT + 93},6" fill="${url("crystal")}" stroke="#eafcff" stroke-width="1"/>
<circle cx="${PIVOT}" cy="0" r="22" fill="${url("crownLin")}" stroke="#4d3612" stroke-width="1.6"/>
<g data-part="lever">
  <polygon points="${PIVOT + 8},-5 ${PIVOT + LEVER_LEN - 10},-3 ${PIVOT + LEVER_LEN - 10},3 ${PIVOT + 8},5" fill="${url("crownLin")}" stroke="#4d3612" stroke-width="1.2"/>
  <line x1="${PIVOT + 14}" y1="-1.5" x2="${PIVOT + LEVER_LEN - 14}" y2="-1.5" stroke="#fff6d6" stroke-width="1" opacity=".6"/>
  <polygon points="${PIVOT + 82},-6 ${PIVOT + 90},0 ${PIVOT + 82},6" fill="#4d3612"/>
  <circle cx="${PIVOT + LEVER_LEN}" cy="0" r="14" fill="${url("crystal")}" stroke="#eafcff" stroke-width="1.4"/>
  <circle cx="${PIVOT + LEVER_LEN - 4}" cy="-5" r="4" fill="#fff" opacity=".75"/>
</g>
<circle cx="${PIVOT}" cy="0" r="15" fill="${url("brass")}" stroke="#4d3612" stroke-width="1.4"/>
<circle cx="${PIVOT - 5}" cy="-5" r="5" fill="#fff6d6" opacity=".8"/>
<path class="oikoumene-astrolabe-lever" data-part="lever-hit" d="${fan(124, -82, 82)}" fill="transparent" tabindex="0" role="slider" aria-label="${escapeAttr(labels.lever)}" aria-valuemin="${-NOTCH_MAX}" aria-valuemax="${NOTCH_MAX}"/>
</g>`
}

// A flyball governor seen side-on, spinning about the stub's axis: each ball orbits the spindle, narrowing and dimming
// as it swings behind. level (0..1) sets the arms' angle; the sleeve follows from the linkage, unevenly, and drives a
// rack and pinion to the gauge, whose needle sweeps as needleAt(level).
function governorSVG(level, theta) {
  const rad = (11 + 49 * level) * Math.PI / 180, sleeve = HINGE + 2 * ARM * LINK * Math.cos(rad)
  const reach = ARM * Math.sin(rad), along = ARM * Math.cos(rad)
  const balls = [0, Math.PI].map(off => ({ y: reach * Math.cos(theta + off), z: Math.sin(theta + off), x: HINGE + along })).sort((p, q) => p.z - q.z)
  let o = ""
  for (const b of balls) {
    const k = .5 + .5 * (b.z + 1) / 2, r = 11 * (.85 + .15 * b.z), my = b.y * LINK, mx = HINGE + along * LINK
    o += `<g opacity="${f2(.55 + .45 * k)}"><line x1="${HINGE}" y1="0" x2="${f2(b.x)}" y2="${f2(b.y)}" stroke="#e2c27e" stroke-width="${f2(2 + b.z)}"/>` +
      `<line x1="${f2(mx)}" y1="${f2(my)}" x2="${f2(sleeve)}" y2="0" stroke="#c89a52" stroke-width="${f2(1.5 + .7 * b.z)}"/>` +
      `<circle cx="${f2(b.x)}" cy="${f2(b.y)}" r="${f2(r)}" fill="${url("brass")}" stroke="#4d3612" stroke-width="1.4"/>` +
      `<circle cx="${f2(b.x - r * .3)}" cy="${f2(b.y - r * .3)}" r="${f2(r * .32)}" fill="#fff6d6" opacity="${f2(.3 + .55 * k)}"/></g>`
  }
  const glint = Math.cos(theta * 2)
  o += `<rect x="${HINGE - 5}" y="-9" width="10" height="18" fill="#9b7434" stroke="#4d3612" stroke-width="1"/>` +
    `<rect x="${f2(sleeve - 6)}" y="-10" width="12" height="20" fill="#9b7434" stroke="#4d3612" stroke-width="1"/>` +
    `<rect x="${f2(sleeve - 5)}" y="${f2(-2 + glint * 6)}" width="10" height="3" fill="#fff6d6" opacity=".7"/>`
  const rackL = sleeve - 42, rackR = sleeve + 10
  o += `<line x1="${f2(sleeve)}" y1="10" x2="${f2(sleeve)}" y2="86" stroke="#c89a52" stroke-width="2.4"/>` +
    `<rect x="${f2(rackL)}" y="84" width="${f2(rackR - rackL)}" height="5" fill="${url("crownLin")}" stroke="#4d3612" stroke-width=".8"/>`
  for (let tx = sleeve - 2; tx > rackL; tx -= 4) o += `<rect x="${f2(tx - 1)}" y="89" width="2" height="2.6" fill="#9b7434"/>`
  const pr = 9 * 4 / (2 * Math.PI), py = 91.6 + pr, turn = (sleeve - HINGE) / pr
  o += `<circle cx="${GAUGE.x}" cy="${f2(py)}" r="${f2(pr)}" fill="${url("brass")}" stroke="#4d3612" stroke-width=".8"/>`
  for (let t = 0; t < 9; t++) { const a = turn + t * 2 * Math.PI / 9; o += `<line x1="${f2(GAUGE.x + pr * Math.cos(a))}" y1="${f2(py + pr * Math.sin(a))}" x2="${f2(GAUGE.x + (pr + 2.2) * Math.cos(a))}" y2="${f2(py + (pr + 2.2) * Math.sin(a))}" stroke="#9b7434" stroke-width="1.8"/>` }
  return o
}
function needleSVG(level) {
  const a = gaugeAngle(needleAt(level)), { x, y, r } = GAUGE, c = Math.cos(a), s = Math.sin(a)
  return `<line x1="${f2(x - 12 * c)}" y1="${f2(y - 12 * s)}" x2="${f2(x + (r - 6) * c)}" y2="${f2(y + (r - 6) * s)}" stroke="#eafcff" stroke-width="2.4"/>` +
    `<circle cx="${f2(x + (r - 8) * c)}" cy="${f2(y + (r - 8) * s)}" r="3.4" fill="${url("crystal")}" stroke="#eafcff" stroke-width=".8"/>` +
    `<circle cx="${x}" cy="${y}" r="6.5" fill="${url("brass")}" stroke="#4d3612" stroke-width="1"/><circle cx="${x - 2}" cy="${y - 2}" r="2" fill="#fff6d6" opacity=".8"/>`
}

function seedsSVG(list) {
  return list.map(({ angle, lit }) => {
    const [x, y] = pol(221, ang(angle))
    return lit
      ? `<circle cx="${f2(x)}" cy="${f2(y)}" r="4.6" fill="#bff3ff" opacity=".35"/><circle cx="${f2(x)}" cy="${f2(y)}" r="2.3" fill="#f4feff"/>`
      : `<circle cx="${f2(x)}" cy="${f2(y)}" r="2" fill="#1a2238" stroke="#9fd6ea" stroke-width=".6" opacity=".55"/>`
  }).join("")
}
function discSVG(d) {
  if (!d) return ""
  const [x, y] = pol(168, ang(d.angle))
  return `<g opacity="${f2(Math.max(0, d.fade))}">` +
    (d.lit ? `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(18 + 14 * d.meet)}" fill="#bff3ff" opacity="${f2(.18 + .5 * d.meet)}" filter="${url("glow")}"/>` : "") +
    `<circle cx="${f2(x)}" cy="${f2(y)}" r="13" fill="#05070f" stroke="${d.lit ? "#eafcff" : "#6a7896"}" stroke-width="${d.lit ? 2.2 : 1.4}" opacity="${d.lit ? 1 : .8}"/>` +
    (d.lit && d.meet > 0 ? `<circle cx="${f2(x)}" cy="${f2(y)}" r="16" fill="none" stroke="#f4feff" stroke-width="${f2(1 + 2 * d.meet)}" opacity="${f2(d.meet)}"/>` : "") +
    `</g>`
}

function escapeAttr(text = "") {
  return String(text).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")
}

// ---- The readout: a row of brass tubes on one axle, which runs into the case near 6 o'clock. Each tube's window is as
// wide as its widest value, so the row never changes width; a changing value rolls past in its window, like a
// calendar watch's drums. The interpunct is a bead on the axle, the colon two spheres on stems from it. ----

// A bar-and-dot numeral, 0 to 19: bars of five at the bottom, dots above; zero is the shell.
function glyph(n, after = false) {
  const cls = "oikoumene-glyph" + (after ? " oikoumene-glyph-after" : "")
  if (n === 0) {
    return `<svg class="${cls}" viewBox="0 0 20 20" aria-hidden="true"><ellipse cx="10" cy="11" rx="8.5" ry="5.5" fill="none" stroke="currentColor" stroke-width="1.8"/>` +
      `<path d="M4.5 10 Q10 6.5 15.5 10 M5.5 13.5 Q10 10.5 14.5 13.5" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>`
  }
  const bars = Math.floor(n / 5), dots = n % 5
  let o = ""
  for (let b = 0; b < bars; b++) o += `<rect x="1" y="${16 - b * 5}" width="18" height="2.8" rx="1.4" fill="currentColor"/>`
  const y = bars ? 16 - bars * 5 + 1 : 11
  for (let d = 0; d < dots; d++) o += `<circle cx="${10 + (d - (dots - 1) / 2) * 4.8}" cy="${y}" r="2.2" fill="currentColor"/>`
  return `<svg class="${cls}" viewBox="0 0 20 20" aria-hidden="true">${o}</svg>`
}
const range = (a, b, f = String) => Array.from({ length: b - a + 1 }, (_, i) => f(a + i))
const pad2 = n => String(n).padStart(2, "0")
const text = value => `<span>${value}</span>`
const SIGN_HTML = eclipseSigns.map((name, i) => glyph(i + 1) + text(name))
const BEARER_HTML = eclipseSigns.map((_, i) => glyph(i + 1))
const SUN_MARK = `<svg viewBox="-10 -10 20 20" aria-hidden="true"><circle r="4.2" fill="currentColor"/>${[0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i * Math.PI / 4; return `<line x1="${f2(6 * Math.cos(a))}" y1="${f2(6 * Math.sin(a))}" x2="${f2(8.8 * Math.cos(a))}" y2="${f2(8.8 * Math.sin(a))}" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>` }).join("")}</svg>`
const DAY_HTML = range(0, 19).map(n => text(n) + glyph(Number(n), true))
// [key, values (HTML)], or [mark, class] for engraved punctuation, or "gap".
const FIELDS = [
  ["sign", SIGN_HTML], ["day", [...DAY_HTML, ""]], ["month", [...solarMonths, ...yearEndDays].map(text)],
  ["bearer", BEARER_HTML], ["direction", yearDirections.map(text)], ["solarYear", range(1, 52).map(text)],
  ["·", "dot"], ["eclipseYear", range(1, 73).map(text)],
  "gap", ["hours", range(0, 23, pad2).map(text), "clock"], [":", "colon"], ["minutes", range(0, 59, pad2).map(text), "clock"],
  // The sun's own hour here, on gilded tubes after an engraved sun.
  "gap", [SUN_MARK, "sun"], ["sunHours", range(0, 23, pad2).map(text), "sun"], [":", "colon"], ["sunMinutes", range(0, 59, pad2).map(text), "sun"],
]
// The drums' values for a civil time.
function drumValues(civil, sun = mod(civil, 1)) {
  const p = dateParts(civil)
  const sunMinutes = Math.floor(mod(sun, 1) * 1440 + 1e-6) % 1440
  return {
    sunHours: text(pad2(Math.floor(sunMinutes / 60))), sunMinutes: text(pad2(sunMinutes % 60)),
    sign: SIGN_HTML[p.sign], day: p.day === null ? "" : DAY_HTML[p.day], month: text(p.month),
    bearer: BEARER_HTML[p.bearer], direction: text(p.direction), solarYear: text(p.solarYear),
    eclipseYear: text(p.eclipseYear), hours: text(p.hours), minutes: text(p.minutes),
  }
}

// Turning a drum: a drag of this many em (up runs later), or this much wheel.
const TURN_EM = .9, TURN_WHEEL = 60

// options: { onTurn(key, step), onLink() → Promise (copy a link to this moment) }. The turnable drums are spin
// buttons; their names, and the link's, come from the readout's data-label-* attributes.
function createPlaque(plaque, { onTurn = () => {}, onLink = null } = {}) {
  const doc = plaque.ownerDocument
  const drums = {}
  const labels = plaque.dataset
  const listeners = []
  const listen = (element, type, fn, options) => { element.addEventListener(type, fn, options); listeners.push(() => element.removeEventListener(type, fn, options)) }
  // The axle's telescoping stretch from the case (CSS sizes it from the screen's width).
  plaque.insertAdjacentHTML("beforeend", `<span class="oikoumene-readout-telescope"></span>`)
  for (const field of FIELDS) {
    if (field === "gap") { plaque.insertAdjacentHTML("beforeend", `<span class="oikoumene-readout-gap" aria-hidden="true"></span>`); continue }
    if (typeof field[1] === "string") { plaque.insertAdjacentHTML("beforeend", `<span class="oikoumene-readout-mark oikoumene-readout-${field[1]}" aria-hidden="true">${field[0]}</span>`); continue }
    const [key, values, kind] = field
    // A brass tube on the axle, with a window cut in it; the values roll past inside as the tube turns.
    const tube = doc.createElement("span")
    tube.className = "oikoumene-drum" + (kind ? " oikoumene-drum-" + kind : "")
    tube.innerHTML = `<span class="oikoumene-drum-window"><span class="oikoumene-drum-face"></span><span class="oikoumene-drum-face oikoumene-drum-next"></span></span>`
    plaque.appendChild(tube)
    const win = tube.firstChild
    win.setAttribute("aria-hidden", "true")
    drums[key] = { win, values, current: win.firstChild, next: win.lastChild, value: null, changedAt: 0, animations: [] }
    const label = labels["labelTurn" + key[0].toUpperCase() + key.slice(1)]
    if (TURNABLE.includes(key) && label) turnable(tube, key, label)
    else tube.setAttribute("aria-hidden", "true")
  }
  if (onLink && labels.labelLink) linkButton()

  // A drum you can turn: drag it up or down, wheel over it, or focus it and use the arrow keys.
  function turnable(tube, key, label) {
    tube.classList.add("oikoumene-drum-turnable")
    tube.tabIndex = 0
    tube.setAttribute("role", "spinbutton")
    tube.setAttribute("aria-label", label)
    let drag = null, wheel = 0
    const em = () => parseFloat(globalThis.getComputedStyle(plaque).fontSize) || 16
    listen(tube, "pointerdown", event => {
      event.stopPropagation(); event.preventDefault()
      tube.focus({ preventScroll: true })
      drag = { id: event.pointerId, y: event.clientY }
      tube.setPointerCapture?.(event.pointerId)
      tube.classList.add("oikoumene-drum-held")
      if (event.pointerType === "touch") tube.classList.add("oikoumene-drum-lifted")
    })
    listen(tube, "pointermove", event => {
      if (!drag || event.pointerId !== drag.id) return
      const size = TURN_EM * em(), steps = Math.trunc((drag.y - event.clientY) / size)
      if (steps) { drag.y -= steps * size; onTurn(key, steps) }
    })
    const release = event => {
      if (!drag || event.pointerId !== drag.id) return
      drag = null
      tube.classList.remove("oikoumene-drum-held", "oikoumene-drum-lifted")
    }
    listen(tube, "pointerup", release)
    listen(tube, "pointercancel", release)
    listen(tube, "wheel", event => {
      event.preventDefault(); event.stopPropagation()
      wheel += event.deltaMode === 1 ? event.deltaY * 20 : event.deltaY
      const steps = Math.trunc(wheel / TURN_WHEEL)
      if (steps) { wheel -= steps * TURN_WHEEL; onTurn(key, steps) }
    }, { passive: false })
    listen(tube, "keydown", event => {
      const step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 5, PageDown: -5 }[event.key]
      if (!step) return
      event.preventDefault(); event.stopPropagation()
      onTurn(key, step)
    })
  }

  // The finial at the axle's end: copies a link to this moment (the time, the site and the view).
  function linkButton() {
    const button = doc.createElement("button")
    button.type = "button"
    button.className = "oikoumene-readout-link"
    button.setAttribute("aria-label", labels.labelLink)
    button.title = labels.labelLink
    button.innerHTML = `<svg viewBox="-10 -10 20 20" aria-hidden="true"><polygon points="0,-8 6,-2 0,8 -6,-2" fill="currentColor" opacity=".85"/><polygon points="0,-8 6,-2 0,0" fill="#fff" opacity=".45"/><polygon points="-6,-2 0,0 0,8" fill="#6b5fc4" opacity=".35"/></svg><span class="oikoumene-readout-link-done" aria-live="polite"></span>`
    plaque.appendChild(button)
    const done = button.lastChild
    let timer = 0
    listen(button, "pointerdown", event => event.stopPropagation())
    listen(button, "click", async event => {
      event.stopPropagation()
      let ok = false
      try { ok = (await onLink()) !== false } catch { ok = false }
      done.textContent = ok ? labels.labelLinkDone ?? "" : labels.labelLinkFailed ?? ""
      button.classList.add("oikoumene-readout-link-shown")
      clearTimeout(timer)
      timer = setTimeout(() => { button.classList.remove("oikoumene-readout-link-shown"); done.textContent = "" }, 2200)
    })
    listeners.push(() => clearTimeout(timer))
  }
  // Each window is as wide as its widest value, in em, measured once the plaque's font is in.
  function measure() {
    const probe = doc.createElement("span")
    probe.className = "oikoumene-drum-probe"
    plaque.appendChild(probe)
    const em = parseFloat(globalThis.getComputedStyle(plaque).fontSize) || 16
    for (const drum of Object.values(drums)) {
      let width = 0
      for (const value of drum.values) { probe.innerHTML = value; width = Math.max(width, probe.getBoundingClientRect().width) }
      drum.win.style.width = (width / em + .7).toFixed(3) + "em"
    }
    probe.remove()
  }
  measure()
  doc.fonts?.ready?.then(() => { if (plaque.isConnected) measure() })

  function roll(drum, value, direction, now) {
    if (drum.value === value) return
    const interval = now - drum.changedAt
    drum.changedAt = now
    for (const animation of drum.animations) animation.finish()
    drum.animations = []
    drum.value = value
    // Faster than a roll can show: the drum blurs past, so the window simply shows the new value.
    if (interval < 90 || !drum.current.innerHTML || typeof drum.current.animate !== "function") { drum.current.innerHTML = value; return }
    const ms = Math.min(220, interval * .7), from = direction >= 0 ? 100 : -100, easing = "cubic-bezier(.3,.7,.35,1)"
    drum.next.innerHTML = value
    drum.next.style.visibility = "visible"
    drum.animations.push(drum.current.animate([{ transform: "translateY(0)" }, { transform: `translateY(${-from}%)` }], { duration: ms, easing }))
    const incoming = drum.next.animate([{ transform: `translateY(${from}%)` }, { transform: "translateY(0)" }], { duration: ms, easing })
    drum.animations.push(incoming)
    incoming.onfinish = () => { drum.current.innerHTML = value; drum.next.style.visibility = "hidden" }
  }
  return {
    show(civil, direction, now, sun) {
      const values = drumValues(civil, sun)
      for (const key in drums) roll(drums[key], values[key], direction, now)
    },
    // Each turnable drum's spoken value: the whole date.
    describe(text) { for (const tube of plaque.querySelectorAll("[role=spinbutton]")) tube.setAttribute("aria-valuetext", text) },
    destroy() {
      for (const drum of Object.values(drums)) for (const animation of drum.animations) animation.cancel()
      while (listeners.length) listeners.pop()()
    },
  }
}

// ---- The device ----
// options: { civil (the starting civil time), notch (the saved lever notch), onNotch(notch), getSiteKey() }.
export function createAstrolabe(root, { civil = 0, notch = 1, onNotch = () => {}, getSiteKey = () => "near", onLink = null } = {}) {
  const host = root.querySelector?.("[data-astrolabe]") ?? null
  const plaqueElement = root.querySelector?.("[data-readout]") ?? null
  const dateElement = root.querySelector?.("[data-astrolabe-date]") ?? null
  const cleanups = []
  const listen = (element, type, fn, options) => {
    element.addEventListener(type, fn, options)
    cleanups.push(() => element.removeEventListener(type, fn, options))
  }

  let target = civil, shown = civil       // civil days, unwrapped; `shown` follows `target` with weight
  let lever = clampNotch(notch), resume = lever || 1
  let eclipses = null
  let monthDay = 0                        // the day of the month the month drum lands on, leaving the year-end days
  let sunLead = 0                         // the sun hand's shown lead on the clock, days (follows the site's)
  let drag = null                         // a ring being dragged: { ring, angle, id, raw, clock } (raw: where the drag
                                          // alone would take the time; clock: the time of day it keeps, rings but the hand)
  let governor = 0, spin = 0, spinRate = 0, leverAngle = lever * NOTCH_DEGREES
  let lastShown = shown, lastDate = "", lastSeedKey = ""
  const rate = () => rateForNotch(lever)

  function setNotch(value) {
    const next = clampNotch(value)
    if (next) resume = next
    if (next === lever) { describeLever(); return }
    lever = next
    describeLever()
    onNotch(lever)
  }
  const togglePause = () => setNotch(lever ? 0 : resume)

  // Jumps to the next or previous eclipse seen from the site, landing a little early at one minute a second.
  function jumpToEclipse(direction) {
    const moment = eclipses ? seenEclipse(eclipses, getSiteKey(), target, direction) : null
    if (moment === null) return false
    target = moment - PUSH_LEAD
    setNotch(PUSH_NOTCH)
    return true
  }

  // A key on a focused ring moves the target; `shown` follows with weight.
  function ringKey(ring, key, shiftKey) {
    const next = ringKeyTarget(ring, key, { civil: target, shiftKey })
    if (next === null) return false
    target = next
    return true
  }

  // ---- Drawing (only with the template's elements) ----
  let parts = null, plaque = null, describeLever = () => {}
  if (host) {
    const labels = {
      device: host.dataset.labelDevice ?? "",
      lever: host.dataset.labelLever ?? "",
      next: host.dataset.labelNext ?? "",
      previous: host.dataset.labelPrevious ?? "",
      rings: {
        round: host.dataset.labelRound ?? "", solar: host.dataset.labelSolar ?? "",
        eclipse: host.dataset.labelEclipse ?? "", day: host.dataset.labelDay ?? "",
      },
    }
    const ringGroup = (ring, inner) =>
      `<g class="oikoumene-astrolabe-ring" data-ring="${ring}" tabindex="0" role="slider" aria-label="${escapeAttr(labels.rings[ring])}" aria-valuemin="0" aria-valuemax="${ROUND}">${inner}</g>`
    const svg = host.ownerDocument.createElementNS(SVG_NS, "svg")
    svg.setAttribute("class", "oikoumene-astrolabe-svg")
    svg.setAttribute("viewBox", "-500 -560 1400 1060")
    svg.setAttribute("role", "group")
    svg.setAttribute("aria-label", labels.device)
    svg.innerHTML = defs +
      mechanism(labels) +
      `<g aria-hidden="true">${crest}</g>` +
      pushers(labels) +
      axle +
      `<g aria-hidden="true">${bezel()}</g>` +
      ringGroup("round", `<g data-part="round">${roundRing()}</g>`) +
      ringGroup("solar", `<g data-part="solar">${solarRing()}</g>`) +
      ringGroup("eclipse", `<g data-part="eclipse">${eclipseRing()}</g>`) +
      ringGroup("day", `${dial()}<g aria-hidden="true">${cutaway()}</g><g data-part="sun-hand" pointer-events="none">${sunHand()}</g><g data-part="hand">${hand()}</g><g data-part="disc" pointer-events="none"></g>` +
        `<polygon points="0,-40 28,-28 40,0 28,28 0,40 -28,28 -40,0 -28,-28" fill="${url("crystal")}" stroke="#eafcff" stroke-width="1.2"/><polygon points="0,-40 28,-28 0,0" fill="#fff" opacity=".35"/><polygon points="40,0 28,28 0,0" fill="#6b5fc4" opacity=".25"/>` +
        focusMark(204)) +
      `<g pointer-events="none" aria-hidden="true">${index}${realignLine}</g>`
    host.replaceChildren(svg)
    cleanups.push(() => host.replaceChildren())
    const part = name => svg.querySelector(`[data-part="${name}"]`)
    parts = {
      svg,
      round: part("round"), solar: part("solar"), eclipse: part("eclipse"), hand: part("hand"),
      sunHand: part("sun-hand"), camWheel: part("cam-wheel"), camPinion: part("cam-pinion"), follower: part("follower"),
      dayWindow: part("day-window"), nightWindow: part("night-window"),
      lenses: [0, 1, 2].map(k => part(`lens-glow-${k}`)), line: part("line"),
      seeds: part("seeds"), disc: part("disc"), governor: part("governor"), needle: part("needle"),
      lever: part("lever"), leverHit: part("lever-hit"),
      rings: [...svg.querySelectorAll("[data-ring]")],
    }
    describeLever = () => {
      parts.leverHit.setAttribute("aria-valuenow", String(lever))
      parts.leverHit.setAttribute("aria-valuetext", rateText(rate()))
    }
    describeLever()
    if (plaqueElement) {
      plaque = createPlaque(plaqueElement, { onTurn: turn, onLink })
      cleanups.push(() => { plaque.destroy(); plaqueElement.replaceChildren() })
    }

    // Pointer positions in the face's own units.
    const toFace = event => {
      const point = svg.createSVGPoint()
      point.x = event.clientX
      point.y = event.clientY
      return point.matrixTransform(svg.getScreenCTM().inverse())
    }
    const toMechanism = event => { const p = toFace(event); return { x: (p.x - MECH_ORIGIN) / MECH_SCALE + MECH_ORIGIN - PIVOT, y: p.y / MECH_SCALE } }
    const capture = (element, id) => { try { element.setPointerCapture(id) } catch { /* capture is a nicety */ } }

    // Rings: dragging turns them. The hand turns with time; the rings turn against it (a ring moved clockwise
    // brings earlier days to the index).
    listen(svg, "pointerdown", event => {
      const ring = event.target.closest?.("[data-ring]")
      if (!ring) return
      const p = toFace(event)
      drag = { ring: ring.dataset.ring, angle: Math.atan2(p.y, p.x), id: event.pointerId, raw: target, clock: mod(target, 1) }
      capture(svg, event.pointerId)
      ring.focus?.({ preventScroll: true })
      event.preventDefault()
    })
    listen(svg, "pointermove", event => {
      if (!drag || event.pointerId !== drag.id) return
      const p = toFace(event), a = Math.atan2(p.y, p.x)
      const d = Math.atan2(Math.sin(a - drag.angle), Math.cos(a - drag.angle))
      drag.angle = a
      if (drag.ring === "day") { target += d / (2 * Math.PI) * RING_PERIOD.day; return }
      drag.raw -= d / (2 * Math.PI) * RING_PERIOD[drag.ring]
      target = keepClock(drag.raw, drag.clock)
    })
    const endDrag = event => { if (drag && event.pointerId === drag.id) drag = null }
    listen(svg, "pointerup", endDrag)
    listen(svg, "pointercancel", endDrag)
    for (const ring of parts.rings) {
      listen(ring, "keydown", event => {
        if (ringKey(ring.dataset.ring, event.key, event.shiftKey)) event.preventDefault()
      })
    }

    // The lever: the pointer's angle about the hinge picks the nearest notch; a click on the knob pauses and resumes.
    let leverDrag = null
    const notchAt = event => { const { x, y } = toMechanism(event); return clampNotch(-Math.atan2(y, x) * 180 / Math.PI / NOTCH_DEGREES) }
    const onKnob = event => {
      const { x, y } = toMechanism(event), a = -leverAngle * Math.PI / 180
      return Math.hypot(x - LEVER_LEN * Math.cos(a), y - LEVER_LEN * Math.sin(a)) < 20
    }
    const leverHit = parts.leverHit
    listen(leverHit, "pointerdown", event => {
      event.stopPropagation()
      event.preventDefault()
      leverDrag = { id: event.pointerId, start: lever, moved: false, knob: onKnob(event) }
      capture(leverHit, event.pointerId)
      leverHit.focus?.({ preventScroll: true })
      if (!leverDrag.knob) { leverDrag.moved = true; setNotch(notchAt(event)) }
    })
    listen(leverHit, "pointermove", event => {
      if (!leverDrag || event.pointerId !== leverDrag.id) return
      const n = notchAt(event)
      if (n !== leverDrag.start) leverDrag.moved = true
      if (leverDrag.moved) setNotch(n)
    })
    const endLever = event => {
      if (!leverDrag || event.pointerId !== leverDrag.id) return
      if (event.type === "pointerup" && !leverDrag.moved && leverDrag.knob) togglePause()
      leverDrag = null
    }
    listen(leverHit, "pointerup", endLever)
    listen(leverHit, "pointercancel", endLever)
    listen(leverHit, "wheel", event => { event.preventDefault(); setNotch(lever + (event.deltaY < 0 ? 1 : -1)) }, { passive: false })
    listen(leverHit, "keydown", event => {
      const key = event.key
      if (key === "ArrowUp" || key === "ArrowRight") setNotch(lever + 1)
      else if (key === "ArrowDown" || key === "ArrowLeft") setNotch(lever - 1)
      else if (key === " " || key === "Enter") togglePause()
      else if (key === "Home") setNotch(0)
      else return
      event.preventDefault()
    })

    // The pushers.
    for (const pusher of svg.querySelectorAll("[data-pusher]")) {
      const direction = pusher.dataset.pusher === "next" ? 1 : -1
      const press = () => {
        pusher.querySelector("[data-part='push-move']")?.animate?.(
          [{ transform: "translateX(0)" }, { transform: "translateX(-6px)" }, { transform: "translateX(0)" }],
          { duration: 160, easing: "ease-out" })
        jumpToEclipse(direction)
      }
      listen(pusher, "pointerdown", event => { event.stopPropagation(); event.preventDefault() })
      listen(pusher, "click", event => { event.stopPropagation(); press() })
      listen(pusher, "keydown", event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); press() } })
    }
  }

  // A drum turned on the readout: the time goes to the new date (the device follows with its usual weight), every
  // other drum kept. The step is taken from where time is going, so quick turns add up.
  function turn(key, step) {
    const from = wrapCivil(target)
    const day = dateParts(from).day
    if (day !== null) monthDay = day
    const to = turnDrum(key, from, step, { monthDay })
    target += mod(to - from + ROUND / 2, ROUND) - ROUND / 2
  }

  function render(dt, now) {
    const t = wrapCivil(shown)
    const fRound = t / ROUND, fSolar = mod(t, SOLAR) / SOLAR, fEclipse = mod(t, ECLIPSE) / ECLIPSE, fDay = mod(t, 1), f12 = mod(t, .5) / .5
    parts.round.setAttribute("transform", `rotate(${f2(-fRound * 360)})`)
    parts.solar.setAttribute("transform", `rotate(${f2(-fSolar * 360)})`)
    parts.eclipse.setAttribute("transform", `rotate(${f2(-fEclipse * 360)})`)
    parts.hand.setAttribute("transform", `rotate(${f2(f12 * 360)})`)
    // The sun hand: the sun's hour here, its lead on the clock followed with weight so it swings when the site changes
    // (at the pole, which has no hour of its own, it folds onto the steady hand).
    const sun = sunTime(t, getSiteKey())
    const lead = sun === null ? 0 : mod(sun - fDay + .5, 1) - .5
    sunLead += (mod(lead - sunLead + .5, 1) - .5) * (1 - Math.exp(-dt / SUN_FOLLOW_S))
    const sunShown = mod(fDay + sunLead, 1)
    parts.sunHand.setAttribute("transform", `rotate(${f2(mod(sunShown, .5) / .5 * 360)})`)
    const eot = equationOfTime(t)
    parts.camWheel.setAttribute("transform", `rotate(${f2(-fEclipse * 360)})`)
    parts.camPinion.setAttribute("transform", `rotate(${f2(fEclipse * 360 * CAM.wheel / 13)})`)
    parts.follower.innerHTML = followerSVG(eot)
    const daytime = sunShown >= .25 && sunShown < .75
    parts.dayWindow.style.display = daytime ? "" : "none"
    parts.nightWindow.style.display = daytime ? "none" : ""
    const light = realignment(t)
    light.lenses.forEach((value, k) => parts.lenses[k].setAttribute("opacity", f2(value * .55)))
    parts.line.setAttribute("opacity", f2(light.line))
    // Seeds change only as the window moves on (every six hours of time) or the site changes.
    const site = getSiteKey()
    const seedKey = eclipses ? site + ":" + Math.floor(t * 4) : ""
    if (seedKey !== lastSeedKey) { lastSeedKey = seedKey; parts.seeds.innerHTML = eclipses ? seedsSVG(seeds(eclipses, site, t)) : "" }
    const discMarkup = eclipses ? discSVG(disc(eclipses, site, t)) : ""
    if (parts.disc.innerHTML !== discMarkup) parts.disc.innerHTML = discMarkup
    parts.governor.innerHTML = governorSVG(governor, spin)
    parts.needle.innerHTML = needleSVG(governor)
    parts.lever.setAttribute("transform", `rotate(${f2(-leverAngle)} ${PIVOT} 0)`)
    plaque?.show(t, Math.sign(shown - lastShown), now, sun === null ? fDay : sunShown)
  }

  // The full date for screen readers: the hidden line under the plaque, and each ring's value (heard after a step).
  function describeDate(t) {
    const date = fullDate(t)
    if (date === lastDate) return
    lastDate = date
    if (dateElement) dateElement.textContent = date
    plaque?.describe(date)
    for (const ring of parts?.rings ?? []) {
      ring.setAttribute("aria-valuenow", String(Math.floor(t)))
      ring.setAttribute("aria-valuetext", date)
    }
  }

  return {
    // One frame: time runs at the lever's speed (not while a ring is held), `shown` follows, the device draws.
    // Returns the civil time shown, wrapped into the Round.
    step(dt, now = 0) {
      if (!drag) target += rate() * dt
      shown += (target - shown) * (1 - Math.exp(-dt / FOLLOW_S))
      if (Math.abs(target - shown) < 2e-4) shown = target   // land exactly (a follow never quite arrives: 17:59)
      // Keep both near the Round so they never lose precision; the wrap is invisible (the Round repeats exactly).
      if (Math.abs(shown) > 2 * ROUND) {
        const shift = Math.floor(shown / ROUND) * ROUND
        target -= shift; shown -= shift; lastShown -= shift
        if (drag) drag.raw -= shift
      }
      const r = rate()
      governor += (governorLevel(r) - governor) * (1 - Math.exp(-dt / GOVERNOR_S))
      spinRate += (spinGoal(r) - spinRate) * (1 - Math.exp(-dt / GOVERNOR_S))
      spin += spinRate * 2 * Math.PI * dt
      leverAngle += (lever * NOTCH_DEGREES - leverAngle) * (1 - Math.exp(-dt / LEVER_S))
      if (parts) render(dt, now)
      describeDate(wrapCivil(shown))
      lastShown = shown
      return wrapCivil(shown)
    },
    // Jumps straight to a civil time, without the follow (a restore).
    setTime(value) { target = shown = lastShown = value },
    rate,
    notch: () => lever,
    setNotch,
    togglePause,
    ringKey,
    jumpToEclipse,
    setEclipses(table) { eclipses = table; lastSeedKey = "" },
    syncSite() { lastSeedKey = "" },
    destroy() { while (cleanups.length) cleanups.pop()() },
  }
}
