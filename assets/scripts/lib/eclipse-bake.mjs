// The Round's eclipses for every site (sim/eclipse-table.js describes the file), from core.js eclipseEvents year by
// year, with each site's observer placed exactly as the page places it (terrain.js siteLocation, so the rim stands at
// Theoria Hypsiste's height on the baked heightmap). About 25 s.
import { eclipseEvents } from "../../js/oikoumene/sim/core.js"
import { sites } from "../../js/oikoumene/sim/sites.js"
import { siteLocation, observerHeightKm } from "../../js/oikoumene/sim/terrain.js"
import { encodeEclipseTable } from "../../js/oikoumene/sim/eclipse-table.js"

export const ROUND_YEARS = 52

// The events of the given solar years for one site, as eclipseEvents reports them.
export function siteEvents(key, maps, years) {
  const where = siteLocation(key, maps)
  return years.flatMap(year => eclipseEvents(year, where))
}

export function bakeEclipses(maps) {
  const years = Array.from({ length: ROUND_YEARS }, (_, year) => year)
  const bySite = {}
  for (const key of Object.keys(sites)) bySite[key] = { heightKm: observerHeightKm(key, maps), events: siteEvents(key, maps, years) }
  return encodeEclipseTable(bySite)
}
