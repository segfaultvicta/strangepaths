import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { readPNG } from "../../scripts/lib/png.mjs"
import { siteEvents, ROUND_YEARS } from "../../scripts/lib/eclipse-bake.mjs"
import { decodeEclipseTable, encodeEclipseTable, ECLIPSE_TABLE_UNIT } from "../../js/oikoumene/sim/eclipse-table.js"
import { decodeHeightmapRG, observerHeightKm } from "../../js/oikoumene/sim/terrain.js"
import { sites } from "../../js/oikoumene/sim/sites.js"
import { calendarRound } from "../../js/oikoumene/sim/core.js"

const dir = new URL("../../../priv/static/images/oikoumene/", import.meta.url)
const raw = JSON.parse(readFileSync(new URL("eclipse-events.json", dir), "utf8"))
const table = decodeEclipseTable(raw)
const png = readPNG(readFileSync(new URL("heightmap-rg.png", dir)))
const maps = { width: png.width, height: png.height, elevation: decodeHeightmapRG(png.data, png.width, png.height, png.channels) }
const half = .5 / ECLIPSE_TABLE_UNIT + 1e-9
// Years spread over the Round; recomputing all 52 for five sites takes about 25 s, these about 2 s.
const SAMPLE_YEARS = [0, 1, 26, ROUND_YEARS - 1]

test("the baked eclipses match freshly computed ones, sampled across the Round (else re-run the bake: npm run bake:oikoumene --prefix assets -- --only eclipses)", () => {
  assert.deepEqual(Object.keys(table.sites).sort(), Object.keys(sites).sort(), "every site is baked")
  for (const key of Object.keys(sites)) {
    const site = table.sites[key]
    assert.equal(site.heightKm, observerHeightKm(key, maps), `${key}: the observer stands where the page puts it`)
    for (const year of SAMPLE_YEARS) {
      const fresh = siteEvents(key, maps, [year])
      const lo = year * 365, hi = lo + 365
      const baked = []
      for (let i = 0; i < table.count; i++) if (table.days[i] >= lo - half && table.days[i] < hi - half) baked.push(i)
      assert.equal(baked.length, fresh.length, `${key} year ${year}: event count`)
      fresh.forEach((event, n) => {
        const i = baked[n]
        assert.ok(Math.abs(table.days[i] - event.day) <= half, `${key} year ${year} event ${n}: day`)
        assert.equal(site.seen[i] === 1, event.visible, `${key} year ${year} event ${n}: seen`)
        if (event.visible) assert.ok(Math.abs(site.best[i] - event.best) <= half * 2, `${key} year ${year} event ${n}: best view`)
        else assert.ok(Number.isNaN(site.best[i]), `${key} year ${year} event ${n}: no best view`)
      })
    }
  }
})

test("the baked eclipses cover the Round in order, one per eclipse day", () => {
  assert.ok(table.count > 10000, `count ${table.count}`)
  assert.ok(table.days[0] >= 0 && table.days[table.count - 1] < calendarRound)
  for (let i = 1; i < table.count; i++) assert.ok(table.days[i] > table.days[i - 1], `event ${i} follows ${i - 1}`)
})

test("the eclipse table round-trips through encode and decode", () => {
  const events = [{ day: 0.0127, visible: true, best: 0.0101 }, { day: 1.01283, visible: false, best: null }, { day: 2.0129, visible: true, best: 1.95 }]
  const decoded = decodeEclipseTable(encodeEclipseTable({ a: { heightKm: 0, events }, b: { heightKm: 8.3, events: events.map(e => ({ ...e, visible: false, best: null })) } }))
  assert.deepEqual([...decoded.days], [0.0127, 1.0128, 2.0129])
  assert.deepEqual([...decoded.sites.a.seen], [1, 0, 1])
  assert.deepEqual([...decoded.sites.a.best].map(v => (Number.isNaN(v) ? "-" : v)), [0.0101, "-", 1.95])
  assert.deepEqual([...decoded.sites.b.seen], [0, 0, 0])
  assert.equal(decoded.sites.b.heightKm, 8.3)
})
