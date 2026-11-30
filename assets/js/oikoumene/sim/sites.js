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
  near:{compression:6.8,start:.85,end:10,base:.3,exaggeration:2.3,roughness:.65,stone:[106,100,79]},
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
    reliefScale:1,canopyRelief:false,hills:{height:.26,width:3.2,reach:45,knoll:.45,gullies:.25},
    maxDistance:100,curvature:-4,mountains:{from:.8,lift:8,near:15,far:35,ridges:1},
    // Theoria Hypsiste on its true bearing (112°, east-south-east), placed `range` km out in the diorama, `radius` km
    // across its base and `height` km tall; the range's crest rises toward it (from `crestLow` of full height
    // `crestSpan`° away).
    theoria:{bearing:112,range:82,radius:14,height:14,crestLow:.45,crestSpan:70},snow:{line:2.4,full:2.55},
    // Step 4: forest over all the land below the treeline (km), thinning out over `fade` km above it.
    forest:{treeline:1.7,fade:.4,tops:{height:.024,from:.25,full:.7}}},
  rim:{compression:2.35,start:22,end:91,base:1.2,exaggeration:4.9,roughness:1.0,stone:null},
  far:{compression:7.4,start:6,end:24,base:2.1,exaggeration:6.0,roughness:1.5,stone:[132,94,85]}
};

// Globe/DOM order used by the handoff's site buttons and the template.
export const siteOrder = ["near", "pole", "rim", "far", "alsos"]
export const defaultSite = "near"
