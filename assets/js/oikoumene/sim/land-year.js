// Synydron's land through the year (2026-12-12, docs/design-plans/2026-12-12-synydron-land.md, step 3): what stands in
// the fields, vines, orchards, woods and meadows on a date, for gl/land.js and gl/places.js. Pure, on the simulation
// clock; a function of the day of the solar year alone, so it repeats with it.
//
// The year (days of it; the months are twenty days each). Winter, Pachnon to Selason: bare vines, dark earth, snow on
// the mountain, yet green, as southern winters are. Auxesis: blossom, the vines in bud. Epiklysis to Ombroessa, the
// wet months: everything lush. Anthoessa: the meadows in flower. Then it dries: Kaumateion bleaches the grass, and the
// first grain is ripe. Sykophoria: figs. Botryophoria: the vines turn, and are picked by lantern light. Stachyophoria:
// the grain, all gold, cut strip by strip. Phyllokrypta: leaves down. Spodokrypta: stubble burnt, ash on the fields.
import { solarYear } from "./core.js"
import { solarMonths, monthLength } from "./calendar.js"
import { mix, smooth, wrap } from "./maths.js"
import { roundDay } from "./round.js"

// By month and for the year-end days. lush: the wild grass, −1 bleached to 1 lush (0 as the land was first drawn);
// snow: how far it comes down the mountain (0–1).
const TABLE = [
  ["Pachnon", .1, .9], ["Glaukon", .1, 1], ["Selason", .3, .8], ["Auxesis", .55, .45], ["Epiklysis", .9, .2], ["Ardeusis", 1, .05],
  ["Ombroessa", 1, 0], ["Anthoessa", .6, 0], ["Koralloessa", .25, 0], ["Eschareion", -.1, 0], ["Typheion", -.3, 0], ["Kaumateion", -.9, 0],
  ["Sykophoria", -1, 0], ["Botryophoria", -.75, 0], ["Stachyophoria", -.5, 0], ["Phyllokrypta", -.1, .06], ["Omichlokrypta", .15, .35], ["Spodokrypta", .15, .7],
  ["year-end", .1, .85],
]
export const LAND_YEAR = TABLE
const MIDDLES = TABLE.map((_, i) => i < solarMonths.length ? (i + .5) * monthLength : (solarMonths.length * monthLength + solarYear) / 2)
function byMonth(day, column) {
  const next = MIDDLES.findIndex(middle => middle > day), to = next < 0 ? 0 : next, from = wrap(to - 1, MIDDLES.length)
  const start = MIDDLES[from] - (next === 0 ? solarYear : 0), end = MIDDLES[to] + (next < 0 ? solarYear : 0)
  return mix(TABLE[from][column], TABLE[to][column], smooth(start, end, day))
}

const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t))
const SOIL = [.43, .31, .20], STUBBLE = [.80, .70, .43], ASH = [.20, .185, .18], GOLD = [.98, .73, .15]
// The crops, in the shader's order, with the share of the strips each has. (The first summer's colours, which the user
// liked as a baseline, are what stands about the end of Kaumateion.)
export const CROP_SHARES = [.28, .16, .16, .12, .20, .08]
const GRAINS = [true, true, false, false, true, false]

function crops(day, lush) {
  const grain = (sown, up, green, ripens, ripe, gold) => blend(blend(SOIL, green, smooth(sown, up, day)), gold, smooth(ripens, ripe, day))
  const dry = Math.max(0, -lush)
  const flax = blend(blend(SOIL, [.34, .52, .20], smooth(60, 95, day)), [.40, .47, .66], smooth(118, 135, day))
  return [
    grain(34, 78, [.40, .60, .17], 204, 234, [.80, .66, .24]),        // sown in spring, ripe first
    grain(8, 38, [.55, .64, .19], 244, 276, GOLD),                    // sown in winter
    // Greens all year, half of them gone to seed and gold for the harvest.
    blend(blend([.15, .40, .12], [.20, .34, .15], 1 - smooth(20, 70, day) * (1 - smooth(315, 345, day))), GOLD, .5 * smooth(255, 280, day) * (1 - smooth(296, 318, day))),
    blend([.52, .35, .21], [.36, .46, .18], .6 * Math.max(0, lush)),  // fallow, weeds in the wet months
    grain(14, 46, [.33, .55, .16], 252, 281, [.93, .66, .13]),        // late grain
    blend(blend(flax, [.66, .57, .30], smooth(212, 238, day)), SOIL, smooth(300, 325, day) * (1 - .3 * dry)),
  ]
}

// The land on a date. See the fields below.
export function landYearAt(time) {
  const day = wrap(time, solarYear), lush = byMonth(day, 1)
  const standing = crops(day, lush)
  // Cut strip by strip through Stachyophoria (0–1: how many are down). What is left is stubble, burnt in Spodokrypta and
  // turned in by the year's end, when it looks as the sown ground does on the first day.
  const cut = smooth(281, 299, day)
  const stubble = blend(blend(STUBBLE, ASH, smooth(326, 344, day)), SOIL, smooth(352, solarYear, day))
  const mean = [0, 1, 2].map(i => standing.reduce((sum, colour, k) => sum + CROP_SHARES[k] * (GRAINS[k] ? mix(colour[i], stubble[i], cut) : colour[i]), 0))
  const harvest = smooth(258, 262, day) * (1 - smooth(279, 283, day))
  return {
    lush, snow: byMonth(day, 2),
    crops: standing, stubble, cut, fields: mean,
    // The vines' leaves (0 bare, 1 full), how far they have turned, and the trees': blossom, ripe figs, turned, bare.
    leaf: smooth(66, 120, day) * (1 - smooth(298, 324, day)),
    turned: smooth(250, 278, day),
    blossom: smooth(56, 68, day) * (1 - smooth(84, 98, day)),
    fruit: smooth(226, 242, day) * (1 - smooth(262, 276, day)),
    fall: smooth(270, 302, day) * (1 - smooth(352, solarYear, day)),
    bare: Math.max(1 - smooth(60, 100, day), smooth(300, 328, day)),
    flowers: smooth(112, 144, day) * (1 - smooth(160, 182, day)),
    // The heath's two flowerings: broom, yellow through the wet spring; heather, purple as the leaves come down.
    broom: smooth(82, 104, day) * (1 - smooth(138, 164, day)),
    heather: smooth(282, 304, day) * (1 - smooth(320, 344, day)),
    // The grape harvest by night: lanterns in the vines, and the villages awake late; which hillsides, by the night.
    harvest, night: roundDay(Math.floor(time - .5), .5),
  }
}
