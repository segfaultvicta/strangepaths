# Synydron's land and the Anyder (2026-12-12)

The user's pass on Synydron's land, after the sea. Decided with them: farmland thick round the city and along the river,
thinning to wild forest and bare volcano (the Akademia is a major landmark, on some of the most fertile land there is);
Synydron is wine country outside the Akademia; the Anyder is magical, and its light runs out over the reef; the river
through the city must look like water, not "a blue carpet"; the river's place must make sense with the hills.

1. **The land as a real surface, and the river (built; approved 2026-12-12).**
   - The old river left the city at 275 m and climbed to 570 m. Now the course comes first (`sim/anyder.js`: spring,
     falls, the city's own lines, bends, lakes, delta; its level only falls), the bake carves its valley and wears the
     island by rain draining to it or the sea (`scripts/lib/land-bake.mjs`, `--only land`, about 2 minutes).
   - `gl/land.js` draws it as a mesh; `gl/anyder.js` the water, its light by night and the plume over the reef; the city
     floor draws the same water. Synydron's vista builds in about 2 s instead of 21 s (Node).
   - The river's light comes out of the heart's pool, fed by the filigree's sparks, and drains it (the user: it
     shouldn't "turn on like a flashlight as soon as it's dark").
2. **The land itself.** Organic everywhere: the Akademia decides nothing outside its sigil (the user).
   - **Vines, fields and orchards (built; to be judged by the user).** `scripts/lib/land-use-bake.mjs` says where each
     belongs (`synydron-land-use.png`); `gl/land.js` `workedLand` draws the parcels: terraces along the contours, strips
     back from the river, orchards in dots. By night the Anyder's light seeps out along their channels, later the
     farther they lie from it ("all part of the unique terroir").
   - The user on it: colour good as a baseline, the cracked-glaze parcels "a cool and good look", night glow "PERFECT":
     leave these alone.
   - **Villages, roads, harbour, lava, lamps (built; to be judged by the user).** `scripts/lib/land-places-bake.mjs`
     chooses the places (`synydron-places.json`) and runs the lava down (the land-use picture's last channel);
     `gl/places.js` draws roads, houses, boats and lamps. Also a few unexplained places: the user wants to find them and
     tell stories about what they were. Don't name, explain or point them out.
   - **The delta redrawn (the user: the sandbars at the forks and the outlets looked unnatural; to be looked at).** Four
     arms that leave the way the water is going; no banks where two waters meet; mouths that widen and pale into the sea.
   - **Woods (built; to be judged by the user).** Single crowns up close, clumps from farther off; ragged edges with trees
     standing out alone, crisp ones where land was cleared; shade on the side away from the sun; oak, pines on dry ridges
     and near the sea, poplars by the streams, cypresses by farms and roads. An old forest, larger and darker, about the
     volcano's skirts away from the city (user's wish). The Alsos must stay "The Forest Area". No magic above the heart.
   - **After the user's look:** delta and woods approved. The night light's spill redone (it had a hard line at the beach
     and ignored the new mouths): the river's own strands now run out of each mouth and spread. The platform cut from 5 m
     of frosted glass to a 48 cm step of clear glass, at the user's wish. To be looked at.
   - **Heath (built; to be judged by the user).** Cushions of scrub with stony ground between, along the woods' edges, on
     dry unworked ground, and in a belt up the mountain between the last trees and the cinders. Broom (yellow, Epiklysis to
     Ombroessa) lower down, heather (purple, about Phyllokrypta) higher up, the rest grey-green.
3. **The land through the year (built; the user: "INCREDIBLY freaking cool"; snow, flowers, lanterns and colours liked; figs made a clearer violet, to be looked at).** `sim/land-year.js`: winter has bare vines, dark
   earth, green grass and snow on the mountain; Auxesis blossom; the wet months lush; Anthoessa meadow flowers;
   Kaumateion bleached, the first grain ripe (the first summer's colours, approved, are about its end); Sykophoria figs;
   Botryophoria the vines crimson, russet, amber and gold, picked by lantern light (`gl/places.js`, which hillsides
   changing by the night; the villages stay up late); Stachyophoria the grain gold and cut strip by strip; Phyllokrypta
   leaves down; Spodokrypta stubble burnt to ash, turned in by the year's end.

Fast renders: build the vista in Node and draw single frames with the renderers alone; the real page takes 80–160 s a shot.

## The waterfalls (2026-12-12; the user approved the plan)

Step 1 (built; to be judged): glassy water sliding to a ragged lip curved back in the middle, a curtain of fine white
strands with the cliff showing between, a round deep pool where it lands (white water where the curtain hits, lace
round its edge, shallow stones at the rim, foam trailing downstream), dark wet rock beside the drop, moss round the
pool. Plain by night (no magic above the heart): only a faint gleam. The user: "perfect".

Step 2 (built; to be judged): spray drifting from each landing, brighter seen toward the sun, and a real bow (40.6–42.4°
from the point opposite the sun, a faint second one at 50–53°) showing in the spray and curtain only when the geometry
is right: for each fall, an hour or so a day, mid-morning or mid-afternoon depending on the fall.

