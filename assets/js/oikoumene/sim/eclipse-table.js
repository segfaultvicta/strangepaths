// The Round's eclipses, baked offline (scripts/lib/eclipse-bake.mjs → priv/static/images/oikoumene/eclipse-events.json)
// so the calendar astrolabe can answer "when is the next eclipse seen from here?" anywhere in the Round at once.
//
// The file holds one entry per eclipse in the Round, as core.js eclipseEvents reports them year by year: `day`, the
// civil day of the global conjunction (the same for every site), and per site whether it is seen from there and the
// civil day of its best view (visibleNear, which can be two hours off the conjunction away from Synydron).
// Numbers are stored as integers in units of 1/ECLIPSE_TABLE_UNIT day: the days delta-encoded (each the gap from the
// one before, the first from zero), and each site's best views as offsets from their event's day, one per seen event,
// in order. `seen` is a string of "0" and "1", one per event.

export const ECLIPSE_TABLE_UNIT = 10000

// Encodes eclipse events (an array of {day, visible, best} over the whole Round, in order, per site key) into the
// file's JSON object. `sites` maps key → {heightKm, events}; every site must list the same events.
export function encodeEclipseTable(sites) {
  const keys = Object.keys(sites)
  const reference = sites[keys[0]].events
  const days = reference.map(event => Math.round(event.day * ECLIPSE_TABLE_UNIT))
  const encoded = {}
  for (const key of keys) {
    const { heightKm, events } = sites[key]
    if (events.length !== reference.length) throw new Error(`eclipse table: ${key} lists ${events.length} events, not ${reference.length}`)
    const best = []
    events.forEach((event, i) => {
      if (Math.round(event.day * ECLIPSE_TABLE_UNIT) !== days[i]) throw new Error(`eclipse table: ${key} event ${i} is on a different day`)
      if (event.visible) best.push(Math.round(event.best * ECLIPSE_TABLE_UNIT) - days[i])
    })
    encoded[key] = { heightKm, seen: events.map(event => (event.visible ? "1" : "0")).join(""), best }
  }
  return {
    unit: ECLIPSE_TABLE_UNIT,
    count: days.length,
    days: days.map((day, i) => (i ? day - days[i - 1] : day)),
    sites: encoded,
  }
}

// Decodes the file's JSON object: { count, days: Float64Array (civil days, increasing),
// sites: { key: { heightKm, seen: Uint8Array (1 = seen), best: Float64Array (civil day of the best view; NaN if unseen) } } }.
export function decodeEclipseTable(table) {
  const unit = table.unit
  const ticks = new Float64Array(table.count)
  let acc = 0
  table.days.forEach((delta, i) => { ticks[i] = acc += delta })
  const days = ticks.map(tick => tick / unit)
  const sites = {}
  for (const [key, site] of Object.entries(table.sites)) {
    const seen = new Uint8Array(table.count)
    const best = new Float64Array(table.count).fill(NaN)
    let next = 0
    for (let i = 0; i < table.count; i++) {
      if (site.seen.charCodeAt(i) !== 49) continue
      seen[i] = 1
      best[i] = (ticks[i] + site.best[next++]) / unit
    }
    if (next !== site.best.length) throw new Error(`eclipse table: ${key} has ${site.best.length} best views for ${next} seen eclipses`)
    sites[key] = { heightKm: site.heightKm, seen, best }
  }
  return { count: table.count, days, sites }
}
