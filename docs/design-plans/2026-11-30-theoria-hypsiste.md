# Theoria Hypsiste: the view from the peak

_Started 2026-11-30. A lightweight, collaborative plan like the Alsos plan: small steps, and a stop after each so the user can look. The user makes the aesthetic calls._

## The aim

Stand on a marble pillar on the summit of the great massif seen from the Alsos, and feel the enormous bulk of rock underfoot. Theoria's own crest runs out north-east and steps down into the real highland range. Below the snowline, a sea of clouds fills the lowlands, with lower peaks poking through. Overhead, a darker, high-altitude sky. The giant shows only its top over the dipped horizon.

## Decided (user, 2026-11-30)

- **The default view faces the giant** at every site that can see it (`VIEW_OVERRIDES` in `camera.js`): Synydron, Telesterion, Alsos and Theoria. Teratourgeion can't see it.
- **The pillar** is the Telesterion's tower as it is (`TOWERS.rim` in `sim/shrine.js`).
- **The range lies north-east.** On the real heightmap the highlands lie from about 30° to 75°, from about 700 km out to past 3,500 km, with peaks of 4–7 km.

## Steps

1. **Summit and geometry** (done, below).
2. **Snow** (done).
3. **The far ground, the sea of clouds and the Teratourgeion's plume** (done).
4. **The high-altitude sky** (done, for the user to judge).

## Built

- **The diorama (2026-11-30).** The rim style compresses distance 22-fold from 8 to 40 km of view, caps the view at 160 km and curves the ground gently up (`curvature` −2). The highlands get extra lift (`mountains`, lift 1.5, ridges .35). The far relief is calmed (`farRelief`): the exaggeration falls to half from 25 to 80 km, and the map is blurred far out, because compressed, five-fold exaggerated slopes became needles.
- **The summit (2026-11-30).** The rim's terrain is exaggerated about five-fold and scaled by 1.62, so the eye is about 70 km up in the scene's units, and shaping done before that scaling was dwarfed by the map's own bulk. The summit is shaped in the sampler (`sim/terrain.js`, the summit block and the crest after it), with its settings in `summit` in the rim style:
  - **The mass:** a broad mass (`fall` 1.5, `scale` 3) that comes down in benches (`steps`).
  - **Rock detail:** rounded crags further out (`crag`), turning toothy within about 3 km, and rock towers and buttress ribs (`towers`). Each rises at most three-quarters of the way back toward the top: capping heights at the summit flattened them into a table.
  - **The crest:** one crest along 60° (`ridge`), from the summit's height down to the real range's crest height (measured once from the sampler) by `join` km of view. It has peaks, crags, gendarmes and notches, its flanks are ribbed and fade in across the summit, and the ground beside it falls away (`prominence`). The summit's rock detail stays off it.
- **What went wrong along the way, kept for reference:**
  - Ridged noise fed bearing and distance at similar rates made rows of pyramids, and knife edges finer than the vista's distance steps sawtoothed.
  - Many radial arêtes read as a puckered dimple.
  - A steep near drop lost the bulk.
- **Known:** past the view cap the ground ends in a circle about 24° below the horizon. The current geometry hides it; fading the land into the haze near the cap is the fix if it shows again.
- **Snow (2026-11-30).** It lies within `summit.snowDepth` (4) of the top, its line falling with distance as the crest does so the far range keeps snow; it settles on gentler ground (`snow.slope`, eased far out by `snow.farEase` where compression makes every slope steep, which leaves streaks the user likes: "PSX-era"); the crest and rock towers are wind-scoured (`bare` from the sampler).
- **The far ground (2026-11-30).** From a 70 km eye the band between the horizon and the vista's edge looked past the end of the terrain (a flat sea fill). It is painted from the map: `buildFarRing` (`sim/terrain.js`) builds a 2048×96 strip (bearing × distance, 3,500–6,500 km of world, turned 15° clockwise by the user's choice, land 60–140° tinted rust: dry ferric highlands), read in the shader's distant-sea branch (`uFarRing`, `uFarRingZ`), fading into haze.
- **The sea of clouds (2026-11-30, many rounds).** `cloudDeck` in `gl/surface.js`, in the scene program's CLOUDS variant (compiled only at Theoria; variants generalised from the forest's). A soft density slab 50 km under the eye (16 jittered samples, each lit by the cloud toward the sun), sheets of even thickness with rounded lumps on top, feathered edges, and holes and channels between, the whole drifting as masses; surface texture in the light only; a milky haze 8 km under the base whose opacity drifts, over everything below the base. Dead ends: a hard heightfield (salt piles, terraces), billows and towers and a morphing cross-fade (odd humps that swelled in place), fine octaves and short shadows (crunchy), a time-varying jitter (fizz) and an interleaved one (hatching). Known: a fine static grain from the jitter.
- **The Teratourgeion's plume (2026-11-30).** `plume()` in the CLOUDS variant: on its true bearing (96°; about 7,900 km away), rising 10° from behind the horizon, widening and leaning, spreading into a ragged smear on top, churning upward; lit sunward, an ember glow at its foot by night. Its churn is in plain degrees (scaled by the width it combed the top into streaks).
- **The high-altitude sky (2026-11-30).** At the rim the sky darkens toward violet overhead with a bright, narrow horizon band, and terrain haze is about half.
- **Low-sun effects (2026-11-30; the user: "excellent").** All in the CLOUDS variant of `gl/surface.js`:
  1. **Theoria's shadow** on the clouds and haze (`theoriaShadow`, against `massifTop`: the measured profile plus the crest). It's sampled densely where the sunward line passes the summit, because sparse samples missed the narrow cone, so the tip never reached the glory.
  2. **The glory** (`glory`): rainbow rings and an enlarged pillar's shadow at the point opposite the sun, on cloud only, sitting on the tip of the mountain's shadow.
  3. **The planet's shadow and the Belt of Venus** rising opposite the sinking sun, with the summit's shadow continuing into the sky as a wedge.
  4. **The terminator crossing the clouds** (`deckSun`, `lowLight`: white to gold to crimson to none, by each point's own sun height). Plus alpenglow on the summit within about 10 km, and the plume's top lit red from below after sunset.
