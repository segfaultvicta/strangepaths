# Theoria Hypsiste: the terrain, composed

_Started 2026-12-13. A lightweight plan like the other site plans: small steps, a stop after each for the user to look. The user makes the aesthetic calls. Follows the Theoria pass's cloud sea (steps 1–2 done, the rain shadow built but off) and replaces the terrain of `docs/design-plans/2026-11-30-theoria-hypsiste.md`._

Drawing: `2026-12-13-theoria-terrain.svg` (plan from above, and a cross-section).

## The aim (user, 2026-12-13)

Standing on Everest. **One dramatic ridge crowned by the massif**, not mountains in every direction: the ridge builds up to the summit from the north-north-east; on one side it falls into forested hills that become the Alsos, on the other into the Teratourgeion's highlands. Snowy and glaciated: the glaciers must come through. The rain shadow must be visible: cloud banked on the Alsos's side, clear over the far side. **The Theoria overlooks the sea** (established in the text): to the south the massif drops steeply to a coastal plain and the sea, a real expanse seen from above, not a line under the horizon.

The world map (`2026-12-13-theoria-surroundings.png`: 450 km round the summit, north up, rings at 48 km and the 326 km horizon) is very rough (about 28 km a texel). It is followed for the drop to the south and the coast there (user, 2026-12-13), exaggerated; not for the ridge or the sides, where this plan's composition stands.

## Why a plan first

A first bake from real elevation data (a high glaciated range, turned so its highest peak is under the pillar and its main crest runs north-north-east) gave real ridges and glacier valleys, but it is mountains for 48 km in every direction. The real data belongs only along the ridge; the rest has to be shaped to the composition.

## The composition

| Band | West (the Alsos's side, wet) | Along the crest | East (the far side, dry) |
|---|---|---|---|
| 0–8 km | The summit's west faces, glaciers pouring off them | The summit pyramid, the crest's first steps | The east face, steep, little ice |
| 8–48 km (the detailed bake) | Spurs stepping down; glacier tongues ending about 4.5–5 km; forested foothills below the treeline | **Real elevation data in a corridor along the crest**, widest at the massif, the second great peak 27 km out | A steep drop off the crest to a high, open, rolling plateau (about 4.5 km), dry valleys, scattered small peaks |
| 48 km to the horizon (326 km) | Foothills falling to lowland forest, mostly under the cloud sea | The range running on north-north-east, lower, toward the real highlands | Rust highlands, mesas and dry basins toward the Teratourgeion |
| South (all bands) | | | The massif's south face drops steeply straight to **the sea, its coast pulled in to about 35–50 km** (the map has it at 220–330 km), a bay reaching in toward the massif: from the summit the sea lies about 10–13° below level, a wide expanse of water from about south-east round to south-west |
| Beyond the horizon | (The Alsos, 2,460 km away, is not in sight: the direction carries its forest and weather) | (The distant range) | The Teratourgeion's plume on the horizon (92°), as now |

The giant's sliver over the horizon, the pillar, the glory, the summit's shadow, the terminator and the high sky all stay.

## Decisions for the user

**A. True scale beyond the bake, or stretched.** From the summit the horizon lies 2.9° below level, and the ground at the bake's edge (48 km) lies 5–8° below. At true scale, everything from 48 km to the horizon is a band 2–5° tall: thin, hazy layers, as in photographs from high peaks, with the drama in the near crest and its glaciers. The current terrain instead stretches distance about 22-fold past 8 km (a diorama), which gives the far lands more height on the screen but makes every distant slope steep and the near ground small. _Recommended: true scale, with depth carried by haze and the cloud sea; reconsider only if the far lands read as too thin._

**B. How wide the ridge corridor is.** The real data's corridor: about 6–10 km either side of the crest, widest (about 15 km) round the summit, so the great faces and the glaciers below them are real and the shaping begins beyond.

**C. The west's treeline and forest.** Forest up to about 3.8 km on the wet side (the Alsos's canopy colours, seen from far above), alpine meadow and scree above it to the snowline (5.35 km).

**D. The east plateau's height and character.** About 4.5 km, open and rolling, brown to rust, with a few low dry peaks; no forest.

**E. How close the sea comes (user, 2026-12-13).** Closer than 60 km, fairly dramatic, little or no coastal plain: the coast about 35–50 km south, with a bay reaching in toward the massif (the world map shows an inlet there). In the story a short, steep glacial-melt river, full of waterfalls, cut it; it isn't modelled, but it is why there is no plain. Whether the cloud sea reaches over the coastal plain and the water (a marine layer) or stops short of the coast is the cloud pass's question, after the terrain.

## Steps (after the decisions)

1. **The composed bake.** A wide, coarse base out to the horizon (the ridge running on, the foothills' fall to the west, the plateau to the east) and the detailed bake on top: real data in the corridor, blended into the shaped flanks with the real data's fine texture kept, softened, so the flanks don't look procedural; glaciers modelled on the result. Checked in the harness from the summit and the air.
2. **On the page.** Drawn as a mesh like Synydron's land (`gl/land.js`), replacing the rim style's diorama; the vista built from the bake, so the clouds and the rest can occlude against it. The glory and the summit's shadow use the bake's real profile.
3. **Materials.** Rock with strata; snow by slope and aspect; glaciers with crevasses, icefalls and debris-covered tongues; scree; alpine meadow; forest; the dry plateau.
4. **The cloud sea at true scale**, banked against the real crest, and the rain shadow switched back on.
5. **The sea to the south**: the open sea's shading (`gl/ocean.js`, Synydron's) seen from far above, its glitter under a low sun.

## Notes

- Real elevation data: Copernicus DEM (90 m), free with attribution; the bake fetches it into an ignored cache, and only the baked output is committed (as with Synydron). The attribution notice goes in the bake's source.
- First bake's code: `assets/scripts/lib/geotiff.mjs` (reader), `assets/scripts/lib/massif-bake.mjs` (`bakeMassifFromDEM`; the earlier procedural bake in the same file is to be removed).

## Progress

- **Composed bake and page (2026-12-13).** Built as planned (`scripts/lib/massif-bake.mjs` `bakeTheoria`, `gl/massif.js`). On the page the user adjusted the composition (they can't judge harness sketches; show the page early): east and south-east dry highlands to the horizon (no sea under the plume); the sea only to the south-west, the inlet a narrow fjord with land either side; west land to the horizon, the giant rising over forest; the mountains turning swiftly into foothills on the wet side, the real valleys brought down toward forest away from the crest. User: "Terrain all looks GREAT now."
- **Meltwater rivers (2026-12-13).** User: the glaciers must turn into big meltwater rivers, visible from far off. Built: each glacier's melt feeds its river, braided gravel beds below the snouts, rivers drawn crisply at any distance, out to the far land. User: "looks great, it breaks the terrain up."
- **Cloud sea at true scale (2026-12-13), piece 1 of step 4:** base about 1.8 km, tops 1.2–5.5 km by the weather, the haze a low sheet over the lowlands. Awaiting the user's look. Next pieces: the land shaping the cloud (banked on the west, through the saddles, mist in the valleys, the rain shadow on), then the glory and the summit's shadow on the real summit.
- Not yet: materials (step 3), the inlet's steep river and its falls, the sea's own shading (step 5).
