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
  alsos:{compression:4.1,start:8,end:58,base:.6,exaggeration:2.1,roughness:.8,stone:null},
  rim:{compression:2.35,start:22,end:91,base:1.2,exaggeration:4.9,roughness:1.0,stone:null},
  far:{compression:7.4,start:6,end:24,base:2.1,exaggeration:6.0,roughness:1.5,stone:[132,94,85]}
};

// Globe/DOM order used by the handoff's site buttons and the template.
export const siteOrder = ["near", "pole", "rim", "far", "alsos"]
export const defaultSite = "near"
