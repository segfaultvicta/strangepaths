# The orrery and the globe

_Started 2026-12-11. Follows the calendar astrolabe (`2026-12-11-calendar-astrolabe.md`), whose step 4 this is._

## Decisions (user, 2026-12-11)

- **The orrery replaces both orbit diagrams** (the solar orbit and the moon orbit panels).
- **Placement:** the orrery top left, the globe bottom right. The astrolabe stays lower left.
- **One object:** the orrery connects to the chronometer by a brass axle; the globe connects to the readout's tubes by a brass axle. The whole interface reads as one machine.
- **The orrery is for show.** The astrolabe stays the only time control. The orrery turns with time.
- **No flux tube on the orrery** ("that'd look mawkish").
- The globe stays a rendered moon (shadows, the Egregore, the aurora glow) and stays the site picker.

## Open

- Further changes, judged against the working observatory (user, 2026-12-11, approving version 5).

## Steps

1. Sketch, live (it runs the real astrolabe): `2026-12-11-orrery-and-globe-sketch.mjs`, built into the `.html` beside
   it by `2026-12-11-orrery-and-globe-build.mjs` (run from the repo root). It shows all seven proposals so the user
   can judge them: the lopsided year (a telescoping arm on an eccentric rail, month dots bunching far out), the node
   bar with crystal tips lit through eclipse seasons, the moon's daily lap, crystal marks lit as each part passes its
   place at the Round's turn, the chosen site's pin on the orrery's moon, the banded giant turning every 14 hours,
   and the giant's shadow (a faint violet cone with motes). The orrery's shaft rises from behind the crest and
   turns through a gearbox; the globe stands on a pedestal on the readout's axle, its sites as crystal pins.
2. Version 2, after the user's notes (2026-12-11): (a) the orrery's moon stylised as cloisonné enamel, not terrain;
   (b) the orrery's giant enamelled from its real cloud map (violet bands by lightness, peach streaks) with the storm
   cluster inlaid as spirals from `sim/weather.js` `storms`, not beige bands; (c) the year's ellipse with the sun at a
   focus, the long axis across the picture and the eccentricity exaggerated as the solar panel's (0.46), so near in
   summer and far in winter reads; (d) built like a real tellurion so nothing passes through anything: a slim stem
   under the sun, arms from collars at different heights, a telescoping arm with a roller on an eccentric track,
   the giant on a post and crank on its tilted axle, the moon's ring held from above, the moon's arm from below, the
   drive a straight diagonal with universal joints from the crest to a knot that hangs below the track; (e) the
   globe levitates over a cup, with a filigree half-meridian that follows the Egregore (a crystal and a trail of
   dust a day apart); (f) no big drum under the sun.
3. Version 3 (2026-12-11): the moon went through the sun's crystal near perihelion (21 units deep, by a sweep over
   the Round); the track is now 460 × 0.40 with a 135 ring and a 22 moon, keeping it 58 units clear at its closest
   (it can still pass in front of or behind the sun in the picture). The globe's armature became two thin gold rings
   round the globe crossing at the Egregore (its meridian and the great circle at right angles there), following it
   with weight, each carrying a small circle round the crystal set a little along its own ring, the meridian's under.
4. Version 4 (2026-12-11): the globe's stand is a filigree tripod (S-scroll legs to curled feet on the axle's line,
   the drive entering the left foot; C-scrolls under a beaded cup; a crystal hung in a ring), no block base. The
   orrery is smaller and tucked into the top-left corner: at most three-quarters of the height above the astrolabe
   and a third of the window's width, 6 px from the left and 4 px from the top; the drive lengthens to reach it.
5. Version 5 (2026-12-11): the giant's shadow cone is dropped (user: it can't look right on the orrery; the violet
   halo on the moon while it is in the shadow stays). The globe's eclipse shadow had a hard edge: the sketch only
   tested the eclipse where the giant stood above a cutoff on the local horizon. The test is now only whether the
   giant lies toward the sun (it is large in the sky), with the sun's apparent size of the moment. The page's real
   globe (gl/globe.js) was never affected; this was the sketch's own CPU globe.
6. Port (2026-12-11): version 5 approved ("further changes I'd need to see against the actual working
   observatory"). `assets/js/oikoumene/orrery.js` + `orrery-model.js` replace the two orbit panels (`diagrams.js` is
   gone, with the orbit cameras and the near-side flag in the saved state; old saves restore without them). The
   orrery draws on one canvas over the page behind the astrolabe (`[data-machine]`); the real WebGL globe stays, in a
   square panel that `index.js` places over the stand, with the near halves of the rings on a canvas over it
   (`[data-globe-rings]`); the site pins are brass balls (the chosen one a crystal). The enamels are built at load
   from the maps and the cloud images the page loads anyway (about 0.2 s), nothing new baked. A draw costs 5–13 ms
   headless at DPR 1, so the orrery keeps the old panels' 65 ms throttle while time plays.
7. In the page (2026-12-11): the rings stepped behind the globe as it turned (they drew with the orrery, under its
   65 ms throttle, while the globe redraws at once). They now have their own two canvases round the globe, under and
   over it, and redraw every frame the globe or the Egregore moves. The site pins lose their visible names (user:
   they make no sense inside the world); the names stay for screen readers.
8. (2026-12-11) A third ring round the globe, at right angles to both others (the great circle with the Egregore as
   its pole: the three are mutually orthogonal, like a gimbal's). The pins, nameless now, glow as the pointer
   approaches them (within 140 px). Not this plan's, but asked for at the same time: dragging the astrolabe's
   eclipse, solar or Round ring keeps the time of day (`keepClock` in astrolabe-model.js).
9. (2026-12-11) The rings became a gimbal (user: clear the mountains, look like a real gimbal). Three nested brass
   bars of rectangular section at 1.32, 1.41 and 1.5 globe radii (the relief reaches 1.256): the Egregore's meridian
   innermost, turning in the middle ring on the Egregore's own axis through two hollow collared bearings round the
   crystal (they replace the offset loops); the middle ring turning in the outer one on solid pins at right angles to
   that; the outer ring, with the Egregore as its pole, engraved every 15°. The stand dropped (cup at 1.52 r below the
   globe's centre) so the cup clears the cage. Redrawing the gimbal costs about 2–9 ms (72 segments a ring).
10. (2026-12-11) The collared bearings hid the Egregore: the offset loops are back, on the inner and middle rings
    (the inner's under). Nothing at the opposite point but a small hollow four-pointed brass star with a faint violet
    glint, marking the anti-Egregore point (the Telesterion at every New Year, when the Egregore docks at the south
    pole).
11. (2026-12-11) The loops slid off the crystal at oblique views (they rode the rings at 1.32 and 1.41, the crystal
    hovers at 1.266) and the bars still crossed it. Now the loops sit at the crystal's height, the two rings through
    the Egregore open just past their loops and dip to them on stems, and the far crossing is an eight-pointed brass
    compass rose like the Telesterion floor's (cardinal points long, intercardinal .62), open so the ground shows.
