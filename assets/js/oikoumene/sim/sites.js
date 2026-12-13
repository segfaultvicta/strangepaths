export const theoriaSummit = {lat:-22.125, lon:125.125};
export const groundReliefScale=1.62;
export const sites = {
  near:{name:"Synydron", lat:-6.25, lon:5.9, azimuth:174, elevation:24},
  pole:{name:"Telesterion", lat:90, lon:0, azimuth:173, elevation:11},
  alsos:{name:"Alsos Machedatos", lat:-15, lon:103, azimuth:72, elevation:5},
  rim:{name:"Theoria Hypsiste", ...theoriaSummit, azimuth:250, elevation:-7},
  far:{name:"Teratourgeion", lat:-12.1, lon:-160.8, azimuth:344, elevation:4}
};
// The summit crater belongs to the atlas. The observer stands on its outer slope.
export const teratourgeionSummit = {lat:-10, lon:-164};
export const surfaceTerrainStyles={
  // Synydron (2026-12-01, docs/design-plans/2026-12-01-synydron.md), built by hand in place of the map (`island`):
  // a plain at `level` km with ridged foothills up to `hills` km; gullies down the volcano (`gullies`: about `count`
  // round it, `depth` km deep); the great volcano behind and below the floating
  // gallery (`volcano`: summit `bearing`° and `range` km out, `radius` km across, `height` km, steep near the top by
  // `power`), the gallery out over its southern foot; lesser cones bracketing the city (`cones`: [bearing°, range, radius, height]);
  // the coast about `coast` km out, ragged by `ragged`, open sea beyond. The circular city lies on the plain (`city`:
  // centre `bearing`° and `range` km out, `radius` km across). fineLook: each vista row takes its own colour (sim/terrain.js).
  near:{compression:6.8,start:.85,end:10,base:.3,exaggeration:2.3,roughness:.65,stone:[106,100,79],fineLook:true,
    // (standing: the ground under the pillar, km, which the eye's height is measured from; fixed, so the city's and the sea's
    // place in the view never depends on the baked land: sim/land.js.)
    island:{level:.3,hills:.5,standing:.85018,coast:22,ragged:.18,gullies:{count:9,depth:.35},
      volcano:{bearing:8,range:9,height:6.5,radius:10.5,power:.7},
      cones:[[132,10,3.2,1.7],[232,11.5,3.6,2.0],[262,7,2.2,1.1]]},
    city:{bearing:182,range:7,radius:4},
    // The river (step 3): off the volcano's flank, through the city, to the sea, through `points` (east, north km);
    // across the city (`scratch`: the points from and to which it runs straight) on the sigil's own lines (step 4: down
    // the lattice line through a petal tip to the north-east circle's centre, through the seed's centre to the opposite
    // circle's centre, and out parallel to how it came in: sim/city.js), elsewhere wandering by `wander` km; `width` km
    // wide at the city, narrowing toward its source.
    // (spring: how high it rises, km. Outside the city its course is sim/anyder.js now; these points serve only where the
    // baked land can't be had.)
    river:{width:.18,spring:2.9,wander:.35,scratch:[4,7],points:[[2.2,5.2],[1.3,2.7],[.6,.5],[.75,-1.6],
      [0.925,-3.170],[0.925,-6.321],[-1.413,-7.671],[-1.413,-10.821],[-.9,-13.8],[.5,-17.2],[-.7,-20.5],[-.4,-26]]}},
  // Telesterion (2026-11-29 glade step 1): no relief exaggeration, gentle rolling ground, and no canopy bumps or
  // pole hummocks in the height (the jungle will be its own layer). Canopy still tints the ground.
  pole:{compression:3.0,start:12,end:73,base:.7,exaggeration:1.2,roughness:.15,stone:[69,103,79],
    reliefScale:1,canopyRelief:false,hummocks:false},
  // Alsos Machedatos (2026-11-30, docs/design-plans/2026-11-30-alsos-machedatos.md step 1): rolling, tree-covered
  // hills. No relief exaggeration, no canopy bumps, little jagged detail; instead deliberate gentle hills (hills: the
  // largest swell's height and width in km, and how far out they reach).
  // Step 3, the far view as a diorama: the real coast (700–1,200 km west) and highlands (east) are hidden by the moon's
  // curve from any plausible pillar, so the far world is pulled close (compression 14 from 5 to 35 km), the view stops
  // at 100 km of view distance (about 1,500 km of world; past it only sky), and the ground curves gently *up* with
  // distance (curvature −4: a shallow bowl instead of the moon's fall-away), lifting the sea and the mountains into view.
  // mountains: land above `from` km, `near`–`far` km out, is lifted by `lift` per km above it into peaks, shaped into sharp crests by
  // `ridges` (0–1); snow lies
  // above `line` km, full by `full`, thinner on steep slopes.
  alsos:{compression:14,start:5,end:35,base:.6,exaggeration:2.1,roughness:.15,stone:null,
    reliefScale:1,canopyRelief:false,hills:{height:.2,width:3.2,reach:45,knoll:.45,gullies:.25,
      // Smoky-Mountain ridges (2026-12-10, docs/design-plans/2026-12-10-alsos-seasons.md step 1): crest to bottom,
      // spacing, spur spacing (km), and how far the domain is warped (km) so the crests branch and wander, growing to
      // `far.height` km by `far.to` km out (layered ridges toward the horizon); the pillar
      // on a summit (within `reach` km, nothing rises above a ceiling `grade` km per km above its ground, met over `soft` km).
      ridges:{height:.52,width:3.6,spurWidth:1.4,warp:2.2,far:{height:1.1,from:2.5,to:14}},summit:{grade:.06,soft:.06,reach:3}},
    maxDistance:100,curvature:-4,mountains:{from:.8,lift:8,near:15,far:35,ridges:1},
    // Theoria Hypsiste on its true bearing (112°, east-south-east), placed `range` km out in the diorama, `radius` km
    // across its base and `height` km tall; the range's crest rises toward it (from `crestLow` of full height
    // `crestSpan`° away).
    theoria:{bearing:112,range:82,radius:14,height:14,crestLow:.45,crestSpan:70},snow:{line:2.4,full:2.55},
    // Step 4: forest over all the land below the treeline (km), thinning out over `fade` km above it.
    forest:{treeline:1.7,fade:.4,tops:{height:.024,from:.25,full:.7}}},
  // Theoria Hypsiste's summit (2026-11-30; sim/terrain.js, the summit block): the ground falls `cliff` km near the
  // top and `fall` km more over about `scale` km (before the relief scale, 1.62), faded out by `outTo` km so the far
  // range keeps its height, with faint `spurs` (0–1) and craggy rock of
  // about `crag` km over the summit area, which comes down in benches `steps` km apart, with rock towers of `towers` km. One crest runs along `ridge.bearing`° (the real range lies
  // north-east), from the summit's height down to the range's by `ridge.join` km of view, peaks and saddles of about
  // `ridge.peaks` of that fall and finer crags of `ridge.crags`; near the top, gendarmes of `ridge.towers`
  // km and rough rock of `ridge.rough` km; flanks `ridge.width` km wide near the top and widening, wandering `ridge.wander` km, the ground beside it
  // falling away up to `ridge.prominence` km so it stands proud.
  // Snow within `snowDepth` km of the top.
  // The far view as a diorama, as at the Alsos (2026-11-30): the real range lies north-east to east-north-east,
  // from 700 km out to past 3,500 km (peaks 4–7 km), so distance is compressed 22-fold from 8 to 40 km of view
  // (about 1,000 km of world at 45 km, 3,500 km at 150), the view stops at 160 km, the ground curves gently up (a
  // bowl) so the range rises into sight, and the highlands are lifted further (mountains, as at the Alsos).
  // (Before: compression 2.35 from 22 to 91 km, view to 545 km.)
  rim:{compression:22,start:8,end:40,base:1.2,exaggeration:4.9,roughness:1.0,stone:null,maxDistance:160,curvature:-2,
    mountains:{from:2,lift:1.5,near:20,far:45,ridges:.35},
    // The far relief calmed: the exaggeration falls to `scale` of itself from `from` to `to` km of view, and the map is
    // blurred by up to `blur` texels from `blurFrom` to `blurTo` km (closer spires kept).
    farRelief:{from:25,to:80,scale:.5,blur:2.5,blurFrom:60,blurTo:130},
    // The far ground past the view's edge, painted from the map (sim/terrain.js buildFarRing): world distances from
    // `from` to `to` km between that edge and the horizon, the whole turned `rotate`° clockwise; land between bearings `tint.from` and `tint.to` (edges
    // `tint.edge`°) tinted toward `tint.colour` by `tint.amount`: dry ferric highlands to the east.
    // The sea of clouds (gl/surface.js cloudDeck): its base `below` km under the eye, sheets `amplitude` km thick,
    // puffs about `size` km across, sparse towering billows up to `towers` km more;
    // `gaps` (0–1) how much of the sky is open (holes and channels between the sheets); `haze`: a milky layer
    // [km under the deck's base, thinnest opacity, thickest opacity], drifting between them.
    clouds:{below:50,amplitude:3,size:9,towers:0,gaps:.36,haze:[8,.25,.7]},
    // The Teratourgeion's plume (gl/surface.js plume): on `bearing`°, rising `height`° above the horizon, `base`° wide at
    // its foot and `top`° near its top, leaning `lean`° downwind, its top spreading into a smear.
    plume:{bearing:96,height:10,base:.8,top:3,lean:2.5},
    farRing:{from:3500,to:6500,rotate:15,tint:{from:60,to:140,edge:20,colour:[158,86,50],amount:.7}},
    summit:{fall:1.5,scale:3,cliff:.25,spurs:.3,outTo:30,crag:.25,steps:.6,towers:.35,snowDepth:4,
      ridge:{bearing:60,join:38,peaks:.3,crags:.12,towers:.4,rough:.08,width:.85,wander:2.5,prominence:.6,drop:.7}},snow:{line:0,full:.15,slope:[.62,.85],farEase:.45,farAt:[15,50]}},
  // Teratourgeion (2026-11-30, docs/design-plans/2026-11-30-teratourgeion.md): the red mountain, placed by hand on
  // the real summit's bearing (303°) and pulled in close: `range` km to its centre, `radius` km to its foot (about
  // 1.5 km from the eye), `height` km tall, flanks steepening toward the top (`concave`), a caldera `caldera` of its
  // radius across sunk `calderaDepth` of its height; rust `colour` low down, `top` near the caldera.
  far:{compression:7.4,start:6,end:24,base:2.1,exaggeration:6.0,roughness:1.5,stone:[132,94,85],
    // The black stone towers in and beyond the hills all round the park, rising above them (none toward the mountain
    // and its flanking peaks) ([bearing°, range km, height km above the park, half-width km at the foot, stages,
    // lantern 0/1]; gl/surface.js blackTower).
    towers:[[8,17,9.5,.46,4,1],[31,14,7.8,.38,3,0],[56,19,10.5,.5,4,1],[79,15,8.4,.4,3,0],[104,19,10,.48,4,1],
      [123,14,8,.38,3,0],[143,17,9.6,.46,4,1],[166,15,8.6,.42,3,1],[190,18,10.2,.48,4,0],[216,14,8,.38,3,1],
      [238,17,9.4,.44,4,0]],
    // The ruddy highlands around the mountain (sim/terrain.js, in the volcano block): broken ridges from `from` to
    // `full` km out, `height` km at most, `scale` km across, in `colour`; `peaks` flanking it ([bearing°, range km,
    // radius km, height km]).
    highlands:{from:2.5,full:12,height:5,scale:6,colour:[128,60,42],peaks:[[268,27,10,14],[340,29,11,12]]},
    // The park around the pillar: the ground calmed within `calm` km, a tended park within `radius` km.
    park:{radius:.22,calm:.9,way:{bearing:303,half:.0145,forecourt:.05}},
    // Great tiers at fractions of the radius from the centre (`tiers`), each a ledge `ledge` wide and a wall `wall` wide.
    volcano:{bearing:303,range:22,radius:20.5,height:22,concave:1.8,caldera:.09,calderaDepth:.12,
      tiers:[.3,.46,.63,.8],ledge:.03,wall:.014,
      colour:[136,62,42],top:[112,50,42]}}
};

// Globe/DOM order used by the handoff's site buttons and the template.
export const siteOrder = ["near", "pole", "rim", "far", "alsos"]
export const defaultSite = "near"
