// The Egregore (docs/design-plans/2026-12-10-egregore.md): a vast floating octahedron of amphilyke, point down, that
// drifts round the world Observing, covering ground (land, where people live), lingering over the five sites now and
// then, and returning once a year to its dock at a borehole at the south pole for the five named days that end the year
// (Kenōsis … Nostos), setting out again at the new year.
//
// Its itinerary is a pure function of the simulation clock and the maps, so every visitor sees it in the same place on
// the same date. Each solar year has its own tour, seeded by the year: from the dock, through two or three sites (and
// on about one year in POLE_EVERY, Telesterion at the north pole), with waypoints between them that meander over land,
// and home again. It travels at whatever steady pace brings it back to the dock exactly as Kenōsis begins (bounded by
// MIN/MAX_KM_PER_DAY; the waypoints' meander is tuned to aim for TARGET_KM_PER_DAY), easing in and out of each stop
// over EASE_DAYS.
import { solarYear, calendarRound, moonRadius } from "./core.js"
import { sites } from "./sites.js"
import { tau, rad, clamp, wrap, dot, cross, unit } from "./maths.js"

export const EGREGORE = {
  // Point to point (km), and its lower point's height above the ground (km).
  heightKm: 4, baseKm: 1.5,
  // One slow turn about its vertical axis (days).
  turnDays: 4,
  // Days lingering near each site it visits, and how far off it lingers (km; a seeded bearing each visit).
  dwellDays: 4,
  lingerKm: [12, 25],
}
// The year: 360 days of months, then the five named days, when it is docked.
export const DOCK_DAY = 360
const SITES_ROUND = ["near", "alsos", "rim", "far"]
const POLE_EVERY = 4
const TARGET_KM_PER_DAY = 115, MIN_KM_PER_DAY = 60, MAX_KM_PER_DAY = 170
// Waypoints between stops about this far apart (km), each pushed sideways by up to the meander (km), toward land.
const WAYPOINT_KM = 1400, MAX_MEANDER_KM = 2400

// Unit vectors on the world (the body frame of sim/core.js locationFor) from latitude and longitude (degrees), and back.
export const toVector = (lat, lon) => {
  const p = lat * rad, l = lon * rad
  return [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)]
}
export const toLatLon = v => [Math.asin(clamp(v[2], -1, 1)) / rad, Math.atan2(v[1], v[0]) / rad]
const arc = (a, b) => Math.acos(clamp(dot(a, b), -1, 1))
// The point a fraction f of the way along the great circle from a to b.
function slerp(a, b, f) {
  const w = arc(a, b)
  if (w < 1e-9) return a.slice()
  const s = Math.sin(w), ka = Math.sin((1 - f) * w) / s, kb = Math.sin(f * w) / s
  return [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb]
}
// A small seeded generator (mulberry32), so a year's tour is the same everywhere.
function generator(seed) {
  let t = (seed * 2654435761) >>> 0
  return () => {
    t = (t + 0x6D2B79F5) >>> 0
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}
// Land at a point, from the heightmap (metres above sea level > 0); everywhere counts as land without maps.
function landTest(maps) {
  if (!maps) return () => true
  return v => {
    const [lat, lon] = toLatLon(v)
    const x = wrap(Math.floor((lon / 360 + .5) * maps.width), maps.width)
    const y = clamp(Math.floor((.5 - lat / 180) * maps.height), 0, maps.height - 1)
    return maps.elevation[y * maps.width + x] > 0
  }
}

const DOCK = toVector(-90, 0)
const siteVector = key => toVector(sites[key].lat, sites[key].lon)
// The point `km` from v on the bearing (degrees from north, toward east).
function offset(v, bearing, km) {
  let east = cross([0, 0, 1], v)
  east = Math.hypot(...east) > 1e-9 ? unit(east) : [0, 1, 0]
  const north = cross(v, east), b = bearing * rad, a = km / moonRadius
  return unit(v.map((c, i) => c * Math.cos(a) + (east[i] * Math.sin(b) + north[i] * Math.cos(b)) * Math.sin(a)))
}

// The stops of year y's tour, in order, starting and ending at the dock: [{ key ("dock" or a site), v }].
export function tourStops(year) {
  const rng = generator(year * 7919 + 13)
  // Two of the four lowland sites in turn (so each comes round every other year), sometimes a third.
  const start = (year * 2) % SITES_ROUND.length
  const chosen = [SITES_ROUND[start], SITES_ROUND[(start + 1) % SITES_ROUND.length]]
  if (rng() < .4) chosen.push(SITES_ROUND[(start + 2) % SITES_ROUND.length])
  // Round the world one way or the other, by longitude.
  const east = rng() < .5
  chosen.sort((a, b) => (east ? 1 : -1) * (sites[a].lon - sites[b].lon))
  // Telesterion about one year in POLE_EVERY: up to the north pole in the middle of the tour.
  if (year % POLE_EVERY === POLE_EVERY - 1) chosen.splice(Math.ceil(chosen.length / 2), 0, "pole")
  // It lingers nearby, not overhead: a seeded bearing and distance for each visit.
  const [near, far] = EGREGORE.lingerKm
  const stops = chosen.map(key => ({ key, v: offset(siteVector(key), rng() * 360, near + (far - near) * rng()) }))
  return [{ key: "dock", v: DOCK }, ...stops, { key: "dock", v: DOCK }]
}

// A leg between two stops as a path of points, meandering sideways by up to `meander` km toward land.
function legPath(a, b, meander, rng, land) {
  const length = arc(a, b) * moonRadius
  const steps = Math.max(1, Math.round(length / WAYPOINT_KM))
  const points = [a]
  for (let i = 1; i < steps; i++) {
    const on = slerp(a, b, i / steps)
    // Sideways: across the leg, along the normal of its great circle (tangent to the world at every point on it).
    const axis = cross(a, b)
    const side = Math.hypot(...axis) > 1e-9 ? unit(axis) : unit(cross(on, [1, 0, 0]))
    // A few tries at a sideways push; the first that lands on land is kept, else the last.
    let pick = on
    for (let tries = 0; tries < 6; tries++) {
      const push = (rng() * 2 - 1) * meander / moonRadius
      const candidate = unit(on.map((c, k) => c * Math.cos(push) + side[k] * Math.sin(push)))
      pick = candidate
      if (land(candidate)) break
    }
    points.push(pick)
  }
  points.push(b)
  return points
}
const pathLength = points => points.slice(1).reduce((sum, p, i) => sum + arc(points[i], p), 0) * moonRadius

// Year y's tour: { legs: [{ from, to (stop keys), points, lengths (cumulative km), start, end (days into the year) }],
// stops: [{ key, arrive, leave }], kmPerDay }. Departs the dock on day 0, home by DOCK_DAY.
export function buildTour(year, maps = null) {
  const land = landTest(maps)
  const stops = tourStops(year)
  const dwell = EGREGORE.dwellDays * (stops.length - 2)
  const travelDays = DOCK_DAY - dwell
  // Tune the meander so the pace comes out near the target (more meander, more ground covered).
  const legsFor = meander => {
    const rng = generator(year * 104729 + 7)
    return stops.slice(1).map((stop, i) => legPath(stops[i].v, stop.v, meander, rng, land))
  }
  let low = 0, high = MAX_MEANDER_KM, paths = legsFor(0)
  const total = ps => ps.reduce((sum, p) => sum + pathLength(p), 0)
  if (total(paths) / travelDays < TARGET_KM_PER_DAY) {
    for (let i = 0; i < 14; i++) {
      const mid = (low + high) / 2, ps = legsFor(mid)
      if (total(ps) / travelDays < TARGET_KM_PER_DAY) { low = mid; paths = ps } else high = mid
    }
  }
  const km = total(paths)
  const kmPerDay = clamp(km / travelDays, MIN_KM_PER_DAY, MAX_KM_PER_DAY)
  // Each leg's share of the travelling time is its share of the distance (so the pace is steady); then the dwells.
  let day = 0
  const legs = [], visits = []
  paths.forEach((points, i) => {
    const lengths = [0]
    for (let k = 1; k < points.length; k++) lengths.push(lengths[k - 1] + arc(points[k - 1], points[k]) * moonRadius)
    const days = travelDays * lengths[lengths.length - 1] / km
    legs.push({ from: stops[i].key, to: stops[i + 1].key, points, lengths, start: day, end: day + days })
    day += days
    if (i < paths.length - 1) { visits.push({ key: stops[i + 1].key, v: stops[i + 1].v, arrive: day, leave: day + EGREGORE.dwellDays }); day += EGREGORE.dwellDays }
  })
  return { year, legs, visits, kmPerDay }
}

// Easing into and out of each stop (days): a steady pace between, slowing to nothing over the last EASE_DAYS before a
// stop and gathering pace over the first after one.
const EASE_DAYS = 1.5
// The position along a leg `days` into it.
function alongLeg(leg, days) {
  const T = leg.end - leg.start, L = leg.lengths[leg.lengths.length - 1]
  const r = Math.min(EASE_DAYS, T / 4), v = L / (T - r), t = clamp(days, 0, T)
  const s = t < r ? v * t * t / (2 * r) : t > T - r ? L - v * (T - t) * (T - t) / (2 * r) : v * (t - r / 2)
  let k = 1
  while (k < leg.lengths.length - 1 && leg.lengths[k] < s) k++
  const a = leg.lengths[k - 1], b = leg.lengths[k]
  return slerp(leg.points[k - 1], leg.points[k], b > a ? (s - a) / (b - a) : 0)
}

// Returns { at(time), tour(year), visitsBetween(from, to) }. at(time) gives { vector (unit, body frame), lat, lon,
// turn (radians about its axis), docked, over (the site key it is lingering near, or null) }. Tours are built once per
// year and kept.
export function createItinerary(maps = null) {
  const tours = new Map()
  const tour = year => {
    if (!tours.has(year)) tours.set(year, buildTour(year, maps))
    return tours.get(year)
  }
  function at(time) {
    const inRound = wrap(time, calendarRound)
    const year = Math.floor(inRound / solarYear), day = inRound - year * solarYear
    const turn = wrap(tau * time / EGREGORE.turnDays, tau)
    let vector = DOCK, docked = day >= DOCK_DAY, over = null
    if (!docked) {
      const t = tour(year)
      const visit = t.visits.find(v => day >= v.arrive && day < v.leave)
      if (visit) { over = visit.key; vector = visit.v }
      else {
        const leg = t.legs.find(l => day >= l.start && day < l.end) ?? t.legs[t.legs.length - 1]
        vector = alongLeg(leg, day - leg.start)
      }
    }
    const [lat, lon] = toLatLon(vector)
    return { vector, lat, lon, turn, docked, over }
  }
  // Its visits to the sites between two times (days): [{ key, arrive, leave }] in simulation days.
  function visitsBetween(from, to) {
    const out = []
    for (let start = Math.floor(from / solarYear) * solarYear; start < to; start += solarYear) {
      const year = Math.floor(wrap(start, calendarRound) / solarYear)
      for (const v of tour(year).visits) {
        const arrive = start + v.arrive, leave = start + v.leave
        if (leave > from && arrive < to) out.push({ key: v.key, arrive, leave })
      }
    }
    return out
  }
  return { at, tour, visitsBetween }
}

// Where the crystal's centre is from an observer (sim/core.js locationFor), in the observer's local frame (km: east,
// north, up), and how far.
export function egregoreFrom(where, position) {
  const centreKm = moonRadius + EGREGORE.baseKm + EGREGORE.heightKm / 2
  const body = position.vector.map(c => c * centreKm)
  const eye = where.zenith.map(c => c * (moonRadius + (where.height ?? 0)))
  const local = where.local(body.map((c, i) => c - eye[i]))
  return { local, distance: Math.hypot(...local) }
}
