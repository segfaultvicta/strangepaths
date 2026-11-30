# Telesterion Glade: Shrine, Flowers, Mist and Light

_Written 2026-11-29. A working document for a collaboration, not a contract. It changes whenever we learn something by looking._

## What we're making

From Telesterion you stand on the top terrace of a small white marble step-pyramid, a shrine, just clear of the canopy. It is not the monumental structure that also stands at Telesterion; this view doesn't show that one. Below and around you lies a weird, alien jungle, thick and lush (Alsos Machedatos is the recognisable forest; this one isn't). Drakon sits on the horizon across the treetops.

In the Long Night the jungle comes alive with bioluminescence. Flowers of several kinds, each with its own look and habits, grow along the terraces and through the glade below. Light spreads through them in waves. A gentle low mist lies on the canopy, lit from inside. Some of it shows up only at particular times, for players to discover.

In the Long Day it has to look good too, through shape and colour rather than light: the white shrine against strange greens.

## How we work

- **Small steps, frequent stops.** Every step below ends with something you can look at. I stop there and wait for your feedback before going on. If something isn't working, we change course early, not after a day of usage.
- **You make the aesthetic calls.** I propose and build. You judge with your own eyes. I use headless renders only to catch objective bugs (missing geometry, blown-out colour, slivers), never to decide taste.
- **The handoff is not a target.** It was a rough draft of the concept.
- **Animation runs on real time.** Flowers, light waves and mist move on real elapsed time, like Drakon's clouds and lightning, whatever the playback speed or pause. They keep going whenever flowers are on screen.
- **Light testing.** Tests only where they protect something: pure maths, setup and teardown of the GL objects. There are no acceptance-criteria gates.
- **Each step names its open questions.** We settle them when we get there, not all up front.

## Steps

### 1. Calm the ground

Telesterion gets its own height setting, so the other four sites keep their look. We reduce the exaggeration: the global 1.62× (`groundReliefScale`), the pole's distance compression (3.0× from 12–73 km) and its 1.2× uplift. We remove the canopy-as-bumps noise at the pole. The jungle will be its own thing in step 6, and those bumps are most of what reads as "jagged hills". The glade becomes a low, gentle basin.

**Stop and look:** is the jank gone? Is Drakon clear on the horizon from the default view? Does the day view still look reasonable with bare ground?

**Done (first pass):** the near ground rose 26–42 m above eye level within 60–200 m (up to 24° of the view). Telesterion now uses no exaggeration (`reliefScale: 1`), roughness .15 and no canopy or hummock height. The ground within 15 km is now within about 8 m of eye level. The pole sits on a near-flat plateau in the heightmap, so the near field is flat rather than a basin. Distant compression is unchanged.

**Open:** should distant land stay somewhat compressed so the horizon has interest, or go fully flat?

### 2. The shrine

The shrine gets its own draw pass. A few square terraces of white marble, small (maybe 4–6 steps), drawn crisply. The simplest approach is a full-screen pass that ray-casts a handful of boxes, which gives sharp edges and costs little. The viewer's eye moves to the top terrace, a little above the canopy line.

The shrine is lit by the scene's sun, sky and Drakon's light in the Long Day, and by the flowers' light in the Long Night (wired up in step 3). The flowers and the aurora need to hide behind it, so the box test is shared with their shaders.

**Stop and look:** proportions, height, colour and weathering of the stone, how it frames the view, day and night.

**Decided:** the canopy is low (about 10–15 m), dense and strange, as the user has long described it.

**Built (second pass, replacing the step pyramid):** the step pyramid couldn't read as one from a fixed eye, so the user chose a slender eight-sided marble observation tower. It served a religious purpose in the ancient world; it is the world's own kind of building (the user's brain reached for minarets). The gallery is open to the sky ("they'd have wanted to see the stars"). It is plain and clean for now. Dimensions: gallery floor 18 m up, 5.2 m across the flats, with a 1.1 m parapet. A compass rose is inlaid at the centre of the floor: eight dark-stone points in a ring, none singled out. In lore it marks the eight mundane directions a person could walk, to reveal by contrast the ninth, up out of the map. A corbel band carries the gallery out from a 3.2 m shaft, on a plinth. The observer stands 0.6 m from the parapet's inner south face, the side the default 173° view looks out over (moved there from the centre at the user's request). The tower body below the gallery is never in view, because the camera can't lean out. The ground near the pole is the map rows averaged over every longitude (it had radial stripes). The look of the marble waits until the rest is right (user, 2026-11-29). Revised 2026-11-30 at the user's request: the eye is back at the centre of the compass rose, and the gallery floor (now 90 cm thick) has a strong bevel round its rim, 80 cm wide and dropping 35 cm. The marble was then reworked and approved: near-white stone with soft mottling, three directional vein systems (bold blue-charcoal primaries, a finer crossing set, faint hairlines) and a gentle polish (`gl/shrine.js`).

**Decided:** the rose points nowhere in particular (see above).

**Open:**
- Plain stone or carved? Worn edges? Moss or growth in the joints?
- Does the shrine face Drakon?

### 3. Flowers, several kinds

We replace the single flower type with a few kinds, perhaps three to five to start. Each differs in shape, size, colour range and habit. Flowers grow in the terrace joints and edges, where they're near enough to show detail, and across the glade below, where they make the spreading glow. Their light falls on the marble.

Some ideas for kinds, to choose and change together:
- the common glow, close to the current flower;
- a tall, sparse kind that opens only deep in the Long Night;
- a kind that opens only during aurora surges, or at eclipses;
- a ground-hugging carpet kind that glows faintly and spreads light easily;
- a rare one that players have to look for.

The schedules come from the simulation clock and site, because opening depends on *when* in the world it is. The motion itself runs on real time.

**Stop and look**, once per kind or two at a time, not all at once.

**Decided (user, 2026-11-29):** all six kinds (lanterns, veilbells, surge-flowers, eclipse-blooms, glowmoss, one singular bloom), one at a time; lanterns sparser to compensate; by day the flowers are closed, dim buds; a few flowers grow along the parapet.

**Built (increment 1):** the kind machinery (`KIND`, `kindOpenness` from the simulation clock, per-kind head shape, a stem pass, a daytime pigment mode for closed buds), lanterns cut from 28 to 18 stems per patch, and veilbells (30 groups of one to three, 15–260 m out, stems 1.5–2.9 m, cups 30–46 cm, cold blue-white to pale violet, opening only at floralNight .72–.95). Veilbells tripled to 90 groups (about 190 stems) and lanterns cut to 15 per patch (1,080), at the user's request. Also revised at the user's request: veilbells now open slowly over the whole Long Night (`longNightProgress`, from the sun's seasonal longitude) and are brightest (1.8× a lantern) just before the dawn twilight. The polar day and night follow the eclipse year (260 days): the Long Night is about 122 days, the Long Day about 138, and dusk and dawn fall in the eclipse seasons.

**Built (increment 2): surge-flowers.** 9 drifts of about 20, 20–200 m out, heads 0.6–1 m (showier than lanterns, with a larger on-screen cap). Each head is a starburst of 9–14 curling filaments with beads at their tips, flickering on wall-clock time, in the aurora's colours. They open only on the strongest aurora surges (`surgeBloom`: surge level 5.5–6.8, so about one surge in six), night or day, 8 minutes behind the sky, and linger with a 3-hour afterglow. That's about ten openings per eclipse year, four or five in a Long Night, each about 7 hours of simulation time. By day they open as pale, unlit starbursts. Enlarged at the user's request ("they happen so rarely we can be a little silly with them"): heads 3–5 m across on 0.8–1.6 m stems, drifts 25–45 m across, a 110 px on-screen cap, and closed buds only 15% of the burst so the glade keeps the secret. A known surge for checking: Sundered Wolf 2 Typheion, Sunwise 1:1, 18:30 (simulation day ≈ 202.26), peak 7.5×, opens them fully.

**Built (increment 3): eclipse-blooms.** At Telesterion the eclipse seasons fall at the Long Night's dawn and dusk. Drakon is about 35° in radius, so for about five weeks each season the sun goes behind it once a day, for 1 to 4.6 hours. About 70 of these eclipses a year happen with the sun up, nearly all of them total. The user chose: open on every daytime eclipse, a corona ring, and less silly than the surge-flowers. Built: 12 clusters of about 12, 15–220 m out, rings 1–1.6 m across that face the eye. Each has a dark centre, a pale-gold rim, faint streamers and three deep-red flickers on the rim. Far off they are dim warm points. They open on `eclipseBloom` (coverage .8–.98, sun above the horizon), and their light ignores `floralNight`, so in a daytime eclipse they are the only lights in the glade. Example: the Selason run, around simulation day 51.4. Revised at the user's request: 30 clusters of about 18 (about 540 in all), and bigger, brighter red prominences (five tongues per ring, at least a few pixels long and wide, also reddening the streamers near them). Fades (user: "rather than feeling like a light switch got flipped"): in simulation time they fade in over 15 minutes and out with a 30-minute e-folding, about 1.5 hours in all (`eclipseBloomAt`, looking back 2.5 hours of coverage, about 0.1 ms a frame). On screen, `index.js` eases them on real time (0.6 s in, 1.5 s out), capped while playing to 0.04 / 0.15 of a simulated day, so they are dark again before the next day's eclipse (the user saw them linger into it at a moderate rate with a fixed 5 s fade). **Parapet removed** at the user's request, switchable: `TOWER.parapet` in `sim/shrine.js` (false now; true restores the walls exactly).

**Built (increment 4): glowmoss, a cellular automaton.** The user: Conway's Life is a persistent religious metaphor in the ancient culture, so the moss uses Life-like rules as a visible nod for whoever knows to look, in wild patches all over, seeded by the date of the Long Night. No easter eggs or planted patterns, just aleatorics; but if a patch's light dies out before the Long Night is over, it sparks up again. Built (`sim/moss.js`, `gl/moss.js`): classic B3/S23 (a one-line constant to swap), 16 ragged patches 15–300 m out, cells about half a metre, 40–88 cells across. Each Long Night (`longNightIndex`, which changes in the middle of the Long Day) seeds every patch with a 32% soup fixed by the date. A generation every 0.7 s of real time; dead patches (under 1.5% alive) re-spark with a seeded disc of soup while the night lasts. The look: live cells foxfire green, births flash pale, dying cells leave a teal afterglow, light spills onto neighbouring cells, cross-faded between generations; far patches blend into an average glow rather than aliasing. By day (the user didn't say) it keeps running as dark, unlit moss cells. Revised at the user's request (much more of it, more subtle, less like distinct circles): 64 patches out to 350 m, packed into atlas rows; a glow gain of .3, down from 1.3; and instead of a disc per cell, the live, newborn and dying measures are blended smoothly between cell centres, sampled through a gentle noise warp (about a third of a cell) and broken by fine mottling, so living cells read as organic, lichen-like growths without a visible lattice. Day moss is fainter too.

**Built (increment 5): the singular bloom, the New Year's flower.** One flower, far out toward Drakon in a gap the other flowers leave: first at bearing 173°, 270 m out, then brought in at the user's request to bearing 175°, 66 m out, 11 m from any other flower, about 10° wide in the default view. The user's image was an iridescent, translucent, lotus-like flower with a glowing heart, and we built our own from those qualities rather than copying any game's design. It's a cupped lotus about 12 m across in three layers of pointed translucent petals (an outer fan, a middle ring, an inner upright cluster) with brighter rims and veins. The hue drifts along and between the petals and slowly over time, softened toward pearl white, around a blue-white heart, with a 15 m pool of light on the ground. It opens through the evening before Eclipse New Year, is fully open at its stroke and has closed by morning (`newYearBloom`), eased on screen like the eclipse-blooms. At Telesterion, New Year always falls about 70% through the Long Night. The time bar's Page Up and Page Down land exactly on it. (The user didn't answer how long it should stay open; it is open for that one night.) Then, at the user's request ("I want the Telesterion to go crazy on New Years'"): the heart toned down to about half, and about 40 more New Year's blooms wherever there is room (at least 9 m from any other flower and 30 m from each other, 20–330 m out), 8–14 m across, each with its own colour phase. The first stays at its spot toward Drakon. The nearest others land around 66 m and beyond, because closer in is full.

**Open:** which kinds, their colours, how rare the hidden ones should be, and whether players get any hint they exist.

### 4. Low mist

A gentle mist lies on the canopy and pools in the low places, thickest below the shrine and thinning toward the horizon. In the Long Night it is lit from inside by the flowers near it, so the glow shows through it. In the Long Day it is a pale, faint haze, or absent.

**Stop and look:** density, colour, motion (slow drift on real time), and whether it helps or muddies the view.

**Decided and built (2026-11-29):** about a metre deep, with a faint dark blue-violet of its own. The gallery-edge flowers from step 3 were dropped along with the parapet. `sim/mist.js` builds a 128×128 light map over ±360 m every 150 ms (about 4.5 ms), with every flower, moss patch and New Year's bloom adding light by kind and openness, then blurred. `gl/mist.js` is a full-screen pass after the flowers and before the tower. A view ray's path through the layer is the layer's depth over the sine of its depression (a faint veil looking down, thicker toward the horizon), broken into wisps drifting on real time and lit by the light map over its own colour. By day it's a faint pale haze. Revised at the user's request (more strongly lit by the flowers, thicker, wispier): light gain 5 (was 2), density 0.1 per metre (was 0.055), opacity up to 0.8, and high-contrast wisps stretched along the drift and warped into strands. Then: the light map blurred less (one pass of radius 1) and pushed to 2.2× saturation in the shader, so the mist takes each patch's own colour. The New Year's blooms are drawn in their own pass after the mist (`onlyKind` / `skipKind` on the flower draw), so they cut through it.

### 5. Light that spreads

Light passes from flower to flower in waves across the glade, the way fireflies slowly fall into step. The glade drifts toward sync and breaks apart again over minutes. Each kind responds differently: some carry waves, some ignore them, and some only start them. The mist brightens as waves pass under it.

**Stop and look** early with a crude version, then tune its speed, range and rhythm together.

**Open:** how fast and how far waves travel; whether the aurora can set them off; whether a quiet glade is ever fully dark.

### Aside: the auroral flux tube's look (2026-11-29)

The user asked to make the tube less uniform, imaginatively. Agreed: thin field-aligned strands that meander and drift (at least about a pixel wide, so they hold up when the tube passes near the observer); colour running teal-green at the moon, violet midway, rose at the giant; pulses travelling moon to giant and back; a breathing, pinched and flared width. No twist (it would make the drift and braid illegible). Surges add more and faster pulses and push the colours; a distinct surge character ("idea 6": white-hot core, rippling colour, strands peeling off) waits until the user has seen this. The panels get a much simplified version, after the surface view. **Built (surface view):** `gl/aurora.js` fragment shader, plus Catmull-Rom refinement of the arcs (`refineArc`) so the strands don't kink where the tube bends tightly near the observer, and an edge fade so the ribbon has no hard border. Revised at the user's request (the strands looked straight and static): the strands now wander widely and quickly, neighbouring pairs join and part, widths vary along them, and clumps of light drift down them. The wander is laid out over log distance from the observer, so the near strands, seen almost end-on, curve as much as the far ones. No distinct surge look (the user: surges already look impressive). **Panels (simplified):** the Drakon orbit diagram's tube strokes take the same teal, violet, rose gradient, with pulses running along them (`tubePulse`: more and faster in a surge). The globe's entry glow is the tube's teal end, and the scene's footprint glow on Drakon is its rose end. The shared colours, `surgeLevel` and `tubePulse` live in `sim/aurora.js`. **Foot flare fixed (user noticed the foot looked like a thread):** the ribbon's real width now flares from 2,000 km at the moon to 20,000 km at the giant (`ribbonWidthKm`, `RIBBON_FOOT_FLARE` 10). The earlier flare only reshaped the glow inside a fixed 2,000 km ribbon, which is a thread at 100,000 km.

**Decided and built (2026-11-29):** started anywhere at random ("the aleatorics is where the magic comes in"), carried largely by lanterns and moss, slow swells taking about a minute, brightening the mist. `sim/waves.js`: a new swell about every 14 s of real time (jittered) at a random place within 330 m. It's a soft ring 30 m wide spreading at 6 m/s, rising over 5 s and fading over the second half of its 70 s. `waveBoost` is up to ×2.2 on the ring. The same sum runs in GLSL (`WAVES_GLSL`, `uWaves[8]`) in the lantern vertex shader and the moss fragment shader, and on the CPU in `buildLightMap`, so the mist brightens above it. No firefly-style sync drift (not asked for). Also at the user's request: no New Year's blooms on the very first Eclipse New Year, the moment the simulation opens on, so people have to find them.

### 6. The jungle: a treeline on the horizon only (decided 2026-11-29)

The user decided against a jungle in the basin: anything there would get in the way of the flowers, and "a magic swamp basin in the jungle" is better than complicated geometry. Instead there's a ring of silhouettes on the horizon, about 500 m out, beyond every flower. It frames the basin and gives the Long Day an edge, and being far and dark is a reason to be ambiguous and as weird as we like. `sim/treeline.js` rasterises, seeded, into an 8192 × 384 mask over azimuth and elevation (in the worker, about 0.4 s). It holds a lumpy canopy body (the basin's rim lifts it to a dark band rising just above the horizon, with rounded crowns) and 110 emergents: spires, bulbs on stalks, mushroom caps, hoops you can see the sky through, antler forks and frond fans. `gl/treeline.js` draws it after the mist and before the New Year's blooms and the tower: near-black with faint flickering bioluminescent specks by night, dark green-grey hazed by day. Revised (the user: by day "it looks like a construction-paper cutout"). We agreed a list of fixes: ranks at several distances, light and texture inside the silhouettes, organic edges, and a hazy foot. Ranks and edges first. Built: three ranks (480, 900 and 1,800 m, on land rising away from the basin so each peeks over the one in front; 80/70/60 emergents, smaller with distance) in one RGB mask (one channel per rank), hazed progressively toward the sky and composited back to front. Every outline is nudged by a lumpy noise scaled to each shape plus a fine fringe, so hoops, caps and spires are irregular and crowns are leafy. The build takes about 1.6 s in the worker. Then, at the user's request: the near rank shorter (crowns 24 m, emergents 0.75× as big), plus light and texture inside the silhouettes (a sky-lit rim on top edges, a stronger rim on edges facing a low sun, mottled clumps scaled to each rank's distance) and a hazy foot (each rank fades into the ground haze over its lowest stretch). Then, at the user's request, everything pushed harder: foliage clumps at three scales with about three times the contrast, rims twice as bright, and colour that drifts in round patches between deep teal, violet-grey, olive and rust (by night only a faint tint). Also fixed: tall, thin hoops were clipped, because their raster box was sized from width only.

## Technical notes

- **Draw order:** sky, stars, scene (terrain and Drakon), aurora, shrine, mist, flowers. The shrine hides the aurora, the flowers and the terrain behind it. The flowers on the terraces sit in front of it.
- **Occlusion:** the terrain depth table (the vista) is coarse near the viewer. The shrine shouldn't rely on it, and the flowers on the shrine are tested against the shrine boxes directly.
- **Flower and mist animation** stay in the shaders, driven by `weather.seconds`. Schedules (which kinds are open) are computed on the CPU per frame from the simulation time and passed in as uniforms.
- **Changes to the terrain builder** (step 1) run in the worker, so `priv/static/assets/oikoumene/worker.js` must be rebuilt and committed.
- **The other four sites** must not change, apart from where we decide otherwise.
