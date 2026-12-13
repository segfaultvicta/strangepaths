import { tau, rad, wrap, clamp, unit, smooth, mix, noise, cloud, hash } from "./maths.js"
import { moonRadius, locationFor } from "./core.js"
import { sites, surfaceTerrainStyles, groundReliefScale, theoriaSummit } from "./sites.js"
import { eyeAboveGroundKm } from "./shrine.js"
import { landHeight } from "./land.js"
import { massifHeight, massifWet, massifSummit, MASSIF_SEA_KM } from "./massif.js"
import { wadiRelief } from "./wadi.js"

// Synydron's sea level (km, on the terrain's scale): the island's sea lies here (gl/ocean.js meets it exactly).
export const ISLAND_SEA_KM=-.05;
// Its waterline: how far out (km) the island's coast lies on a bearing (rad, east of north). The terrain, the scene's
// exact coast and the surf (gl/ocean.js) all take it from here.
export const islandShore=(island,bearing)=>
  island.coast*(1+island.ragged*(noise(Math.cos(bearing)*2.5+7,Math.sin(bearing)*2.5-3)-.5)*2);
// The sea's own colour, deep and in the shallows (over ISLE_SHALLOWS_KM from the coast), and the beach's sand (bytes).
export const ISLE_SEA_DEEP=[18,52,96], ISLE_SEA_SHALLOW=[56,168,170], ISLE_SAND=[222,206,160];
export const ISLE_SHALLOWS_KM=2.2;

// How far the vista's copy of the baked land lies under it (km), and its colour (bytes).
export const VISTA_UNDER_KM=.06;
// How far Theoria's view reaches over its massif (km): past the horizon (326 km from the summit).
export const MASSIF_VIEW_KM=355;
const LAND_PLAIN=[92,112,56];

const sin = Math.sin, cos = Math.cos, exp = Math.exp

// maps = { width: 1440, height: 720,
//          elevation: Float32Array (metres; sea negative),
//          colors: Uint8ClampedArray (RGBA, the surface-colours PNG as-is) }
export const mapWidth = 1440, mapHeight = 720

// heightmap-rg.png (baked in Phase 3) stores the handoff's 16-bit sample as
// R = high byte, G = low byte. Elevation in metres is (sample - 32768) / 2.
// channels = 4 for browser getImageData (RGBA); Node's readPNG of the RGB file gives 3.
export function decodeHeightmapRG(data, width = mapWidth, height = mapHeight, channels = 4) {
  const elevation = new Float32Array(width * height)
  for (let i = 0; i < elevation.length; i++) {
    elevation[i] = (((data[i * channels] << 8) | data[i * channels + 1]) - 32768) / 2
  }
  return elevation
}

// Handoff lines 2438-2442, parameterised on maps.
export function theoriaHeight(maps){
  const col=Math.floor(wrap(theoriaSummit.lon/360+.5,1)*maps.width);
  const row=Math.floor((.5-theoriaSummit.lat/180)*maps.height);
  return maps.elevation[row*maps.width+col];
}

// Only Theoria Hypsiste observes from its real station altitude (handoff line 494).
export const observerHeightKm = (key, maps) => (key === "rim" ? theoriaHeight(maps) / 1000 : 0)

export const siteLocation = (key, maps) =>
  locationFor(sites[key].lat, sites[key].lon, observerHeightKm(key, maps))

// Handoff lines 821-901, parameterised on maps.
// The maps are latitude-longitude grids, so near the north pole a row's columns are all the same few square km seen
// from different compass directions. Sampling them by longitude there gives height and colour that change only with
// bearing: stripes radiating from the observer (glade step 2). For the pole site the first POLAR_ROWS rows are
// replaced by their mean over every column, blending back to the real map between POLAR_BLEND rows.
const POLAR_ROWS=4, POLAR_BLEND=[1.5,3.5];
function polarMeans(maps){
  const rows=[];
  for(let row=0;row<POLAR_ROWS;row++){
    let height=0; const colour=[0,0,0];
    for(let col=0;col<maps.width;col++){
      const i=row*maps.width+col;
      height+=maps.elevation[i];
      for(let channel=0;channel<3;channel++) colour[channel]+=maps.colors[i*4+channel];
    }
    rows.push({height:height/maps.width,colour:colour.map(value=>value/maps.width)});
  }
  return rows;
}

export function makeTerrainSampler(key, maps){
  // Synydron's baked land (maps.land, sim/land.js), where it is in: only the vista reads it, which lies VISTA_UNDER_KM
  // lower so that the land drawn as a surface (gl/land.js) always covers it, and whose colour is a plain green.
  const built=surfaceTerrainStyles[key].island;
  if(built && maps?.land) return (east,north)=>{
    const inland=islandShore(built,Math.atan2(east,north))-Math.hypot(east,north), water=inland<=0;
    const height=water?ISLAND_SEA_KM:Math.max(ISLAND_SEA_KM,landHeight(maps.land,east,north)-VISTA_UNDER_KM*smooth(0,1.5,inland));
    return {height,water,inland,polarWeight:1,polarColour:water?ISLE_SEA_DEEP:LAND_PLAIN,snowLift:0,rock:0,bare:0,volcanic:0,ruddy:0,
      way:0,wayKerb:0,park:0,parkTree:0,parkPath:0,city:0,isleUp:-1,gully:0,river:0,riverBank:0,row:0,lower:0,col:0,next:0,u:0,v:0,tint:0,canopy:0,valley:0};
  };
  // Theoria's baked massif (maps.massif, sim/massif.js), at true scale: like Synydron's land, only the vista reads it,
  // VISTA_UNDER_KM lower so the surface drawn over it (gl/massif.js) always covers it; plain colours.
  if(key==="rim" && maps?.massif) return (east,north)=>{
    const h=massifHeight(maps.massif,east,north), water=h<=MASSIF_SEA_KM;
    const height=water?MASSIF_SEA_KM:Math.max(MASSIF_SEA_KM,h-VISTA_UNDER_KM);
    const wet=massifWet(maps.massif,east,north);
    return {height,water,inland:water?0:1,polarWeight:1,polarColour:water?ISLE_SEA_DEEP:height>5.6?[220,226,236]:wet>.5?[52,78,50]:[132,108,82],snowLift:0,rock:0,bare:0,volcanic:0,ruddy:0,
      way:0,wayKerb:0,park:0,parkTree:0,parkPath:0,city:0,isleUp:-1,gully:0,river:0,riverBank:0,row:0,lower:0,col:0,next:0,u:0,v:0,tint:0,canopy:0,valley:0};
  };
  const observer=sites[key];
  const style=surfaceTerrainStyles[key];
  const polar=key==="pole"?polarMeans(maps):null;
  const latitude=observer.lat*rad, longitude=observer.lon*rad;
  const zenith=[cos(latitude)*cos(longitude),cos(latitude)*sin(longitude),sin(latitude)];
  const eastward=[-sin(longitude),cos(longitude),0];
  const northward=[-sin(latitude)*cos(longitude),-sin(latitude)*sin(longitude),cos(latitude)];
  let summitTop=null;   // the summit's own height (km), for a site with a summit massif (style.summit)
  let rangeTop=null;    // the real range's crest height where the summit's ridge meets it
  let parkLevel=null;   // the park's ground height (km), for a site with a park (style.park)
  // The Alsos's hills (style.hills): { height (km), slope (0–1, for the gullies: 0 in the bottoms, 1 on the crests),
  // valley (0–1, how far down a valley, for the mist) } at a point (km east and north of the pillar). Broad swells
  // (`height`, `width` km) and, where `ridges` is given, Smoky-Mountain ridges: ridged noise (1 − |2n − 1|) on a
  // warped domain, so the crests branch and wander, rounded at the top and falling into V-valleys, `ridges.height` km
  // from bottom to crest, `ridges.width` km apart, with spurs `ridges.spurWidth` km apart off their flanks.
  const hillShape=(east,north)=>{
    const {height:hillHeight,width:hillWidth,ridges}=style.hills;
    const swell=noise(east/hillWidth+41,north/hillWidth-17);
    const bump=noise(east/(hillWidth*.38)-8,north/(hillWidth*.38)+23);
    // Value noise mostly stays near its middle, so its contrast is stretched before the rounding.
    const shape=clamp((swell*.75+bump*.25-.5)*2.4+.5,0,1);
    const rounded=shape*shape*(3-2*shape);
    let height=hillHeight*(rounded-.5);
    if(!ridges) return {height,slope:rounded,valley:1-smooth(.18,.5,rounded)};
    const warp=ridges.warp;
    const we=east+warp*(noise(east/6.3+3,north/6.3-5)-.5), wn=north+warp*(noise(east/6.3-9,north/6.3+11)-.5);
    const crest=n=>1-Math.abs(2*n-1);
    const main=crest(noise(we/ridges.width+12,wn/ridges.width-31));
    const spur=crest(noise(we/ridges.spurWidth-4,wn/ridges.spurWidth+19));
    // Broad rounded crests and narrow V-valleys (the ridged value's complement raised to a power: wide near the top,
    // pinched at the bottom), spurs strongest on the main ridges' upper flanks.
    const ridge=1-(1-main)**2.2;
    const lifted=clamp(ridge*.8+.32*spur*spur*smooth(.15,.7,main),0,1);
    // Taller with distance (ridges.far: `height` km by `to` km out, from `from`), so the ridges stand in layers
    // toward the horizon, as from a Smoky Mountain lookout; near the pillar they are folds.
    const range=Math.hypot(east,north);
    const ridgeHeight=ridges.far?mix(ridges.height,ridges.far.height,smooth(ridges.far.from,ridges.far.to,range)):ridges.height;
    height+=ridgeHeight*(lifted-.45);
    return {height,slope:lifted,valley:Math.max(1-smooth(.12,.42,lifted),.6*(1-smooth(.18,.5,rounded)))};
  };
  const pillarHills=style.hills?hillShape(0,0).height:0;
  const sampler=(east,north)=>{
    const range=Math.hypot(east,north);
    const distanceScale=1+style.compression*smooth(style.start,style.end,range);
    const azimuthRadius=range*distanceScale/moonRadius;
    const arc=range===0?0:sin(azimuthRadius)/range;
    const base=cos(azimuthRadius);
    const globeX=base*zenith[0]+arc*(east*eastward[0]+north*northward[0]);
    const globeY=base*zenith[1]+arc*(east*eastward[1]+north*northward[1]);
    const globeZ=base*zenith[2]+arc*north*northward[2];
    const x=wrap(Math.atan2(globeY,globeX)/tau+.5,1)*maps.width-.5;
    const y=clamp((.5-Math.asin(clamp(globeZ,-1,1))/Math.PI)*maps.height-.5,0,maps.height-1);
    const col=wrap(Math.floor(x),maps.width), next=(col+1)%maps.width;
    const row=Math.floor(y)*maps.width, lower=Math.min(maps.height-1,Math.floor(y)+1)*maps.width;
    const u=x-Math.floor(x), v=y-Math.floor(y);
    let regionalHeight=mix(mix(maps.elevation[row+col],maps.elevation[row+next],u),
      mix(maps.elevation[lower+col],maps.elevation[lower+next],u),v)/1000;
    // The farthest map blurred (style.farRelief.blur: up to that many map texels, from `blurFrom` to `blurTo` km of
    // view): compressed far ground turns every small bump of the map into a spire.
    const far=style.farRelief;
    if(far?.blur){
      const radius=far.blur*smooth(far.blurFrom,far.blurTo,range);
      if(radius>.05){
        const at=(px,py)=>{
          const c=wrap(Math.floor(px),maps.width), c1=(c+1)%maps.width;
          const qy=clamp(py,0,maps.height-1), r0=Math.floor(qy)*maps.width, r1=Math.min(maps.height-1,Math.floor(qy)+1)*maps.width;
          const fu=px-Math.floor(px), fv=qy-Math.floor(qy);
          return mix(mix(maps.elevation[r0+c],maps.elevation[r0+c1],fu),mix(maps.elevation[r1+c],maps.elevation[r1+c1],fu),fv)/1000;
        };
        regionalHeight=(2*regionalHeight+at(x+radius,y)+at(x-radius,y)+at(x,y+radius)+at(x,y-radius)
          +at(x+radius*.7,y+radius*.7)+at(x-radius*.7,y-radius*.7))/8;
      }
    }
    let polarWeight=0, polarColour=null;
    if(polar && y<POLAR_BLEND[1]){
      const r0=Math.min(POLAR_ROWS-1,Math.floor(y)), r1=Math.min(POLAR_ROWS-1,r0+1), f=y-Math.floor(y);
      polarWeight=1-smooth(POLAR_BLEND[0],POLAR_BLEND[1],y);
      regionalHeight=mix(regionalHeight,mix(polar[r0].height,polar[r1].height,f)/1000,polarWeight);
      polarColour=[0,1,2].map(channel=>mix(polar[r0].colour[channel],polar[r1].colour[channel],f));
    }
    // The far relief calmed (style.farRelief.scale of the exaggeration by `to` km of view, from `from`): compressed
    // 20-odd-fold sideways but not in height, five-fold exaggerated slopes became near-vertical needles.
    const exaggeration=style.exaggeration*(far?.scale!==undefined?mix(1,far.scale,smooth(far.from,far.to,range)):1);
    let uplift=exaggeration*Math.max(0,regionalHeight-style.base)
      *smooth(style.base,style.base+2.4,regionalHeight);
    // Far highlands raised into mountains (the Alsos diorama, sites.js).
    if(style.mountains && regionalHeight>style.mountains.from){
      const {from,lift,near,far,ridges=0}=style.mountains;
      // Sharp ridges (ridged noise, 1 − |2n − 1|: knife-edge crests, about 3 km apart in the diorama, with a finer
      // octave of peaks on them), in place of the map's smooth swells.
      let shape=1;
      if(ridges){
        const broad=1-Math.abs(2*noise(east/3.1+71,north/3.1-29)-1);
        const fine=1-Math.abs(2*noise(east/1.1-13,north/1.1+57)-1);
        shape=mix(1,.35+1.1*broad*broad*(.6+.4*fine),ridges);
      }
      // The crest rising toward Theoria Hypsiste (style.theoria): the range is lower away from its bearing.
      let toward=1;
      if(style.theoria){
        const off=Math.abs(((Math.atan2(east,north)/rad-style.theoria.bearing)%360+540)%360-180);
        toward=mix(style.theoria.crestLow,1,1-smooth(0,style.theoria.crestSpan,off));
      }
      uplift+=lift*(regionalHeight-from)*smooth(near,far,range)*shape*toward;
    }
    // Theoria Hypsiste itself (the Alsos): the real summit is about 2,460 km away, past even the diorama's reach, so a
    // massif is placed by hand on its true bearing near the far edge: a great cone with arêtes radiating from the
    // summit (ridged noise around it), towering over the range.
    let snowLift=0;
    if(style.theoria){
      const {bearing,range:at,radius,height:peak}=style.theoria;
      const b=bearing*rad;
      const dx=east-at*sin(b), dy=north-at*cos(b);
      const d=Math.hypot(dx,dy)/radius;
      if(d<1){
        // A few bold arêtes (their bearing wanders as they descend), faces broken by a finer rough octave, so the
        // flanks read as ridges and faces rather than the vertical stripes of a pattern that only turned with angle.
        const around=Math.atan2(dx,dy)+.9*(noise(d*2.3+3,7)-.5);
        const arete=1-Math.abs(2*noise(Math.cos(around)*1.3+d*2.6+5,Math.sin(around)*1.3-d*2.1-8)-1);
        const rough=noise(dx/1.6+9,dy/1.6-4);
        const cone=(1-d)**1.6;
        uplift+=peak*cone*(.72+.38*arete*arete*smooth(.08,.35,d)+.12*(rough-.5)+.3*(1-smooth(0,.15,d)));
        // Its own snowline, about two fifths of the way up, ragged; bare rock below.
        snowLift=Math.max(snowLift,(peak*.4+1.2*(noise(dx/2.5-6,dy/2.5+2)-.5))*(1-smooth(.8,1,d)));
      }
    }
    const detailWeight=(1-smooth(1.1,9,range))*smooth(.025,.12,regionalHeight);
    let relief=0, tint=0;
    if(detailWeight>0){
      const along=east*.84+north*.54;
      const across=north*.84-east*.54;
      const rolling=noise(along*.52+16,across*.96+4);
      const hollows=noise(along*2.3+rolling*.65+9,across*.93-13);
      const rock=noise(along*17+4,across*10.3+hollows*1.3-2);
      const crevices=noise(along*94-6,across*76+8);
      const close=1-smooth(.035,.18,range);
      const broken=noise(along*290+7,across*205+crevices*.8);
      const grit=noise(along*860+3,across*710-4);
      relief=style.roughness*detailWeight*((rolling-.5)*.030+(hollows-.5)*.012
        +(rock-.5)*.0026+(crevices-.5)*.00065*(1-smooth(.20,1.2,range))
        +close*((broken-.5)*.00072+(grit-.5)*.00018));
      tint=detailWeight*((rolling-.5)*13+(hollows-.5)*9+(rock-.5)*15+(crevices-.5)*6
        +close*((broken-.5)*22+(grit-.5)*12));
      if(key==="pole" && style.hummocks!==false){
        relief+=detailWeight*.007*smooth(.38,.74,rolling*.43+hollows*.57);
      }
    }
    if(key==="far" && regionalHeight>0 && range<65){
      const ridges=cloud(east*.12+27,north*.24-13);
      const seams=noise(east*.77+ridges*.9,north*.62+14);
      const ash=(1-smooth(40,65,range))*smooth(.4,2.1,regionalHeight);
      relief+=ash*((ridges-.5)*.075+(seams-.5)*.018);
      tint+=ash*((ridges-.5)*22+(seams-.5)*11);
    }
    // Rolling hills (the Alsos): broad swells of smooth noise and, since 2026-12-10, Smoky-Mountain ridges (the user:
    // the ground round the pillar felt artificially flat; the canopy looks best on terrain that isn't): a branching
    // network of rounded crests and V-valleys with spurs off them (alsosHills), gullies down their slopes, the pillar on
    // a summit that nothing near rises above. All fading out with distance, where the compressed far ground would only
    // alias them.
    let valley=0;
    if(style.hills && regionalHeight>0){
      const {height:hillHeight,reach,knoll:rise=0}=style.hills;
      const fade=(1-smooth(reach*.6,reach,range))*smooth(.02,.12,regionalHeight);
      if(fade>0){
        const here=hillShape(east,north);
        let hills=here.height;
        // Gullies and spurs down the slopes (so a slope isn't one smooth face): ridged noise stretched along the fall
        // line, so its creases run downhill, about 500 m apart; strongest mid-slope, none on the crests and in the
        // bottoms. And faint benches across the slopes. (Brought in to about 150 m of the pillar, 2026-12-10; they
        // were kept past 1.2 km while the crowns streaked on slopes.)
        if(style.hills.gullies){
          const e=.05;
          const fall=[hillShape(east+e,north).height-here.height,hillShape(east,north+e).height-here.height];
          const length=Math.hypot(fall[0],fall[1])||1;
          const dx=fall[0]/length, dy=fall[1]/length;
          const across=(east*-dy+north*dx)/.5, down=(east*dx+north*dy)/2.2;
          const crease=1-Math.abs(2*noise(across+5,down-3)-1);
          const slope=4*here.slope*(1-here.slope)*smooth(.15,.6,range);
          hills-=hillHeight*style.hills.gullies*slope*(crease**3-.15);
          hills+=hillHeight*.03*slope*Math.sin(here.slope*Math.PI*7);
        }
        // The pillar on a summit: nothing near rises above a ceiling climbing `summit.grade` km per km from the
        // pillar's own ground, met softly (a smooth minimum), so the far view stays open over the near ridges.
        // Only near the pillar (`summit.reach` km, faded out over the next as much again): further out the ridges keep
        // their own rounded crests (a ceiling there flattened them into mesas).
        if(style.hills.summit){
          const {grade,soft,reach:summitReach}=style.hills.summit;
          const ceiling=pillarHills+grade*range;
          const k=soft, h=clamp(.5+.5*(ceiling-hills)/k,0,1);
          const capped=mix(ceiling,hills,h)-k*h*(1-h);
          hills=mix(capped,hills,smooth(summitReach,summitReach*2,range));
        }
        relief+=fade*hills;
        // How far down a valley this is (0 on the slopes and crests, 1 in the bottoms), for the mist.
        valley=fade*here.valley;
      }
      // The pillar stands on a knoll (so the hills around don't hide the view).
      if(rise) relief+=hillHeight*rise*Math.exp(-((range/.9)**2));
    }
    let canopy=0;
    if(style.forest){
      // The Alsos: forest over all the land below the treeline (the shader draws its crowns).
      if(regionalHeight>0) canopy=1-smooth(style.forest.treeline,style.forest.treeline+style.forest.fade,regionalHeight+uplift+relief);
      // The treetops, as part of the ground's height away from the pillar (so crests are crowned, not bare lines):
      // stands taller and shorter, lumpy at about a crown's width. Faded out near the pillar, where the shader draws
      // the crowns standing on the ground itself.
      if(style.forest.tops && canopy>0){
        const {height:topHeight,from,full}=style.forest.tops;
        const stands=noise(east/.3+5,north/.3-2);
        const lumps=noise(east/.016+3,north/.016-9);
        relief+=canopy*smooth(from,full,range)*topHeight*(.7+.4*stands+.5*(lumps-.5));
      }
    } else if((key==="pole" || key==="alsos") && regionalHeight>0 && range<8){
      // Rounded crowns cluster at the margins of a shallow clearing.
      const gladeBearing=observer.azimuth*rad;
      const along=east*sin(gladeBearing)+north*cos(gladeBearing);
      const across=east*cos(gladeBearing)-north*sin(gladeBearing);
      const boundary=across+.015*(noise(along*12+7,3)-.5);
      const clearing=smooth(.014,.052,Math.abs(boundary));
      const opening=along>0?mix(key==="alsos"?.08:.22,1,clearing):1;
      const density=smooth(.024,.061,range)*opening*(1-smooth(4,8,range));
      if(density>0){
        const patch=noise(east*13+1,north*11-4);
        const crown=noise(east*136+77+patch,north*147-51);
        const clustered=smooth(.22,.77,patch*.35+crown*.65);
        canopy=density*clustered;
        if(style.canopyRelief!==false) relief+=(key==="alsos"?.008+.013*patch:.012+.015*patch)*canopy;
      }
    }
    // Keep the very top clear of generated bumps. Refine the descent off the
    // atlas cell so the eye-level view reads as a summit.
    if(key==="rim" && range<12){
      const shoulder=.078*(1-exp(-range/.5))*(1-smooth(3,12,range));
      relief=relief*smooth(.012,.11,range)-shoulder;
    }
    // A summit massif under the observer (Theoria Hypsiste, as it is seen from the Alsos): the ground falls away
    // steeply on every side from a sharp top, and a few bold arêtes run down from it like spokes (ridged noise around
    // the summit, their bearings wandering as they descend), with snowy faces and couloirs between. Snow lies within
    // `snowDepth` km of the top, its edge ragged; bare rock below.
    let rock=0;
    if(style.summit){
      // A summit massif under the observer (Theoria Hypsiste): the ground falls steeply from a sharp top (`cliff` km
      // within a few hundred metres, then `fall` km more with an e-folding distance of `scale`) and stays low; one major
      // sharp ridge runs from the top along `ridge.bearing`, toward the rest of the range, which continues along it as
      // a chain of peaks slowly falling away into the distance; a few faint spurs elsewhere. (Many strong radial
      // arêtes read as a puckered dimple, not a mountain.) Snow lies within `snowDepth` km of the top, ragged.
      const {fall,scale,cliff,spurs,outTo}=style.summit;
      const out=Math.max(0,range-.008);
      // Faded out by `outTo` km, so the far range keeps its full height.
      const drop=(fall*(1-exp(-out/scale))+cliff*(1-exp(-out/.3)))*(1-smooth(outTo*.5,outTo,range));
      // Faint spurs: rounded humps by bearing (see the Alsos-side Theoria: by bearing, barely by distance, or the
      // noise's lattice shows as rows of pyramids; rounded, or the vista's distance steps saw them into teeth).
      const bearing=Math.atan2(east,north)+.5*(noise(range*.12+3,7)-.5);
      const n=noise(Math.cos(bearing)*2+range*.04+5,Math.sin(bearing)*2-8);
      const spur=(1-(2*n-1)**2)**3;
      let ground=-drop*(1-spurs*spur*smooth(.05,.6,range))+drop*.05*(noise(east/.9+9,north/.9-4)-.5);
      relief+=ground;
      rock=1;
      if(summitTop!==null && style.snow)
        // The snowline falls with distance as the crest does (from the summit's height toward the range's, by the
        // crest's join), so the far range keeps snow on its own upper slopes rather than lying wholly below a line
        // set from the summit.
        snowLift=summitTop-style.summit.snowDepth+.25*(noise(east/1.7-6,north/1.7+2)-.5)*2-style.snow.line
          -(rangeTop!==null&&style.summit.ridge?(summitTop-rangeTop)*smooth(0,style.summit.ridge.join,range):0);
    }
    let height=(style.reliefScale??groundReliefScale)*Math.max(0,regionalHeight+uplift+relief);
    // Theoria's crest (style.summit.ridge), in final heights (this site's relief is exaggerated about five-fold and
    // scaled, so shaping before that was dwarfed by the map's own bulk): one ridge from the summit along `bearing`,
    // its crest running from the summit's height down to the real range's (rangeTop) by `join` km, with peaks and
    // saddles along it, flanks steep and widening, handing over to the range past the join.
    const ridge=style.summit?.ridge;
    let crestWeight=0;   // how much of this point is the crest (the summit's rock detail stays off it)
    let bare=0;          // wind-scoured rock (0–1) that sheds snow: the crest line and the tops of the rock towers
    if(ridge && rangeTop!==null){
      const b=ridge.bearing*rad;
      const along=east*sin(b)+north*cos(b), across=east*cos(b)-north*sin(b);
      if(along>-.3){
        const wobble=across-ridge.wander*(noise(along/9+3,4)-.5)*Math.min(1,Math.max(0,along)/6);
        const width=ridge.width*(.8+along/8);
        // Buttresses and gullies down the flanks (ribs across the crest) break up its edges; the flanks are steep and
        // nearly straight (a tent's concave curve looked plastic).
        const rib=noise(along/.3+8,Math.abs(wobble)/1.5-3);
        const reachOut=1.6*width*(.7+.6*rib);
        // Faded in across the line through the summit (switched on there, it stood as a wall beside the summit).
        const flank=Math.max(0,1-Math.hypot(wobble,width*.1)/reachOut)**1.4*(1-smooth(ridge.join,ridge.join*1.5,along))
          *smooth(-.3,1,along);
        const f=smooth(0,ridge.join,along);
        const fall=summitTop-rangeTop;
        const peaks=1-(2*noise(along/3.4+7,-2)-1)**2;
        // Crags: a finer, rougher octave along and across the crest (smooth noise, not ridged: knife edges come out
        // sawtoothed on the vista's distance steps), strongest on the crest and fading down its flanks.
        const crags=.6*(noise(along/1.1-4,wobble/.7+9)-.5)+.4*(noise(along/.45+2,wobble/.3-6)-.5);
        // Near the summit (all you see of the crest from the gallery): gendarmes and notches along it, a few hundred
        // metres apart, and fine rough rock, in absolute km (not scaled to the whole fall), fading out past about
        // 10 km where the vista's grid coarsens.
        const near=1-smooth(6,14,along);
        const towers=(1-(2*noise(along/.55+4,1.3)-1)**2)**3;
        const rough=noise(along/.18+3,wobble/.18-5)-.5;
        // The crest's line falls from the top (`drop` km over its first couple of km, then on down to the range); its detail
        // rises at most most of the way back toward the top (capping it at the top flattened it into a table).
        const base=summitTop-fall*Math.pow(Math.max(f,0),.8)-ridge.drop*(1-exp(-Math.max(along,0)/1.2));
        const detail=fall*smooth(.5,4,along)*(1-f*.5)*(ridge.peaks*(peaks-.5)+ridge.crags*crags)
          +near*smooth(.03,.25,along)*(ridge.towers*(towers-.35)+ridge.rough*rough-ridge.towers*.15*along/6);
        const crest=base+Math.min(detail,.75*(summitTop-base));
        // The crest replaces the ground along its line (rather than only rising above it: near the summit the dome
        // was higher than the crest, so the crest's detail was hidden inside it).
        // The crest stands proud: the ground beside it falls away (up to `prominence` km, more with distance from
        // the crest, fading in over its first km and out toward the join).
        const beside=smooth(0,3*width,Math.abs(wobble))*smooth(0,1.5,along)*(1-smooth(ridge.join*.5,ridge.join,along));
        height-=(ridge.prominence??0)*beside;
        height=mix(height,crest,flank);
        crestWeight=flank;
      }
    }
    // Craggy rock over the whole summit area (the dome falling away under the gallery read as smooth plastic): three
    // rounded octaves from about 600 m down to 100 m, in absolute km, held at zero at the top so the pillar stays
    // highest, fading out past about 10 km where the vista's grid coarsens.
    if(style.summit?.crag){
      const near=(1-smooth(5,12,range))*smooth(.02,.3,range);
      // Close to the pillar (where the vista's grid is fine: its distance steps are about 5% of the distance) the rock
      // turns sharp and toothy: each octave goes from rounded (1 − (2n − 1)²) to ridged (1 − |2n − 1|) within about
      // 3 km, and a fine spiky octave is added within about 1.5 km.
      const sharp=1-smooth(1,4,range);
      const octave=n=>mix(1-(2*n-1)**2,1-Math.abs(2*n-1),sharp)-.6;
      const crag=.55*octave(noise(east/.6+3,north/.6-7))+.3*octave(noise(east/.25-9,north/.25+2))+.15*octave(noise(east/.1+5,north/.1+8))
        +.05*(1-smooth(.8,1.6,range))*octave(noise(east/.04-2,north/.04+6));
      const offCrest=1-crestWeight;
      height+=near*style.summit.crag*crag*offCrest;
      // Depth on the broad mass under the gallery (rather than one smooth dome): it comes down in shoulders and
      // benches (the fall below the top terraced: flatter ledges, steeper risers, `steps` km apart), with big rock
      // towers standing on it (`towers` km tall, a couple of km apart) and buttress ribs down it between gullies.
      const {steps,towers:towerHeight}=style.summit;
      if(steps && summitTop!==null){
        const below=Math.max(0,summitTop-height)/steps;
        // Phased so the top is a riser, not a ledge (a ledge there was a flat table at the summit).
        const terraced=below+.32*Math.sin(tau*below)/tau*2;
        height=mix(height,summitTop-terraced*steps,offCrest);
      }
      if(towerHeight){
        const n=noise(east/1.9+13,north/1.9-21);
        const tower=Math.max(0,1-(2*n-1)**2)**5;
        bare=Math.max(bare,smooth(.25,.7,tower)*near*offCrest);
        const ribAround=Math.atan2(east,north);
        const rib=1-(2*noise(Math.cos(ribAround)*3.2+range*.05-6,Math.sin(ribAround)*3.2+range*.04+2)-1)**2;
        // Each rises at most most of the way back up toward the top from where it stands, so nothing reaches the
        // summit (capping heights there instead flattened them into a plateau).
        const room=summitTop!==null?Math.max(0,summitTop-height):towerHeight;
        const lift=towerHeight*tower+towerHeight*.4*(rib-.5);
        height+=near*smooth(.4,1.5,range)*Math.min(lift,.75*room)*offCrest;
      }
    }
    bare=Math.max(bare,crestWeight*.85);
    // The Teratourgeion (style.volcano; 2026-11-30): the real summit is 420 km away on a vast shield, so a mountain is
    // placed by hand on its bearing and pulled in close: its foot `range − radius` km from the eye, its flanks concave
    // (steepening toward the top, `concave`), a caldera `caldera` of its radius across sunk `calderaDepth` of its height
    // inside a raised lip, faint ribs down the flanks and rough rock; rust-red (volcanic, for the colour).
    // The park (style.park; Teratourgeion step 2): the ground around the pillar calmed to a level plateau (within
    // `calm` km, easing out by twice that) so the mountain's foot shows beside it; within `radius` km a tended park:
    // lawn, gravel paths (a ring and spokes, one toward the mountain), and round ornamental trees standing in it.
    let park=0, parkTree=0, parkPath=0;
    const parkStyle=style.park;
    if(parkStyle && parkLevel!==null){
      const {radius,calm}=parkStyle;
      const settle=1-smooth(calm,calm*2.2,range);
      height=mix(height,parkLevel+.0015*(noise(east/.08+2,north/.08-5)-.5),settle);
      park=1-smooth(radius*.85,radius,range);
      if(park>0){
        const bearing=Math.atan2(east,north);
        const spoke=Math.min(...[303,33,123,213].map(b=>{
          const a=bearing-b*rad; return Math.abs(Math.sin(a))*range+(Math.cos(a)<0?1:0);
        }));
        const ring=Math.abs(range-radius*.45);
        parkPath=(1-smooth(.0016,.0026,Math.min(spoke,ring)))*smooth(.012,.016,range);
        // The trees are drawn by the shader (gl/surface.js parkTree), not in the ground's height.
      }
    }
    // The processional way: the park's path toward the mountain carried on past the park's edge to the foot of the
    // grand stair (style.park.way: its bearing and half-width, km), paved, with darker kerbs (a gap of bare ground there
    // left the stair unreached).
    let way=0, wayKerb=0;
    if(parkStyle?.way && style.volcano){
      const wb=parkStyle.way.bearing*rad;
      const along=east*sin(wb)+north*cos(wb), across=Math.abs(east*cos(wb)-north*sin(wb));
      // It runs on up the mountain's gentle lowest slope to where the city (and the stair) begins, about 3.5% of the
      // radius in, at the stair's own width and in its own stone, so the way becomes the stair (flaring from a narrow
      // pale road into a broad stair, it made an hourglass of a third kind of road).
      const end=style.volcano.range-style.volcano.radius*.962;
      const half=parkStyle.way.half;
      const on=smooth(parkStyle.radius*.8,parkStyle.radius*.95,along)*(1-smooth(end+.02,end+.06,along));
      way=on*(1-smooth(half*.82,half*.88,across));
      wayKerb=on*smooth(half*.82,half*.88,across)*(1-smooth(half,half*1.06,across));
      // A forecourt where the garden path meets the way, at the park's gate: a paved square in the way's stone
      // (`forecourt` km across), kerbed, with a darker inset band, so the change from path to way is deliberate.
      const court=parkStyle.way.forecourt;
      if(court){
        const centre=parkStyle.radius+court*.4;
        const box=Math.max(Math.abs(along-centre),across)/(court/2);   // 0 at the centre, 1 at the edge
        const inside=1-smooth(.95,1,box);
        const kerb=smooth(.9,.95,box)*inside+smooth(.97,1,box)*(1-smooth(1,1.04,box));
        const inset=smooth(.62,.66,box)*(1-smooth(.7,.74,box));
        // (The way runs on through its front and back edges, as openings in the kerb.)
        way=Math.max(way,inside*(1-kerb)*(1-inset*.6));
        wayKerb=Math.max(wayKerb*(1-inside),Math.max(kerb,inset*.6)*(1-way));
      }
    }
    let volcanic=0, ruddy=0, wadiRise=0;
    const volcano=style.volcano;
    if(volcano){
      const b=volcano.bearing*rad;
      const dx=east-volcano.range*sin(b), dy=north-volcano.range*cos(b);
      const dRaw=Math.hypot(dx,dy)/volcano.radius;
      // Great tiers (volcano.tiers): at each, a level ledge `ledge` of the radius wide, then a steep wall `wall` wide
      // down to the slope (the profile read at a warped distance: held on the ledge, hurried down the wall).
      let d=dRaw;
      for(const at of volcano.tiers??[])
        d+=-clamp(dRaw-at,0,volcano.ledge)+volcano.ledge/volcano.wall*clamp(dRaw-at-volcano.ledge,0,volcano.wall);
      // The mountain stands on level ground (the park's): the map's own high ground under its far side lifted the far
      // rim above the near one, and parted from the shader's copy of the mountain, which places the city.
      if(parkLevel!==null) height=mix(height,parkLevel,1-smooth(.98,1.12,dRaw));
      // The ruddy highlands around it (style.highlands; Teratourgeion, 2026-11-30), so it stands as a mountain among
      // mountains rather than a tower on a plain: broken ridges rising from `from` to `full` km out (`height` km at
      // most, `scale` km across), merging as shoulders into its lower slopes; and lesser peaks flanking it.
      const highlands=style.highlands;
      // The valley floor ruddy too, everywhere outside the park (the old desert ground showed through pale).
      if(highlands) ruddy=Math.max(ruddy,.85*(1-park));
      if(highlands && parkLevel!==null){
        // From the mountain's foot, low at first and growing away from it, as foothills (a flat band left it in a
        // bowl; rising up its lower slopes, they stood as walls either side of it).
        // (Wadi Rum's jebels stand right up to the mountain's foot, on the sand.)
        const rise=maps.wadi?smooth(highlands.from,highlands.from+2,range)*smooth(1.,1.15,dRaw):smooth(highlands.from,highlands.full,range)*smooth(1.,1.7,dRaw);
        if(rise>0){
          const sc=highlands.scale;
          if(maps.wadi){
            // Wadi Rum's jebels on their sand floor (sim/wadi.js; 2026-12-13, the user's choice), in place of the noise.
            height+=rise*wadiRelief(maps.wadi,east,north);
            wadiRise=rise;
          }else{
            const n1=1-Math.abs(2*noise(east/sc+3,north/sc-7)-1);
            const n2=1-Math.abs(2*noise(east/(sc*.4)-11,north/(sc*.4)+5)-1);
            const n3=noise(east/(sc*2.6)+2,north/(sc*2.6)+9);
            height+=rise*highlands.height*(Math.pow(n1,1.6)*.65+n2*.2+.35*n3);
          }
          ruddy=Math.max(ruddy,rise);
        }
        for(const [pb,pr,pRadius,pHeight] of maps.wadi?[]:highlands.peaks??[]){
          const bb=pb*rad, px=east-pr*sin(bb), py=north-pr*cos(bb);
          const pd=Math.hypot(px,py)/pRadius;
          if(pd<1){
            const around=Math.atan2(px,py);
            const rib=1-(2*noise(Math.cos(around)*3+pd+5,Math.sin(around)*3-pd-2)-1)**2;
            height+=pHeight*Math.pow(1-pd,1.7)*(1+.12*(rib-.5))*smooth(.75,1.1,dRaw);
            ruddy=Math.max(ruddy,smooth(1,.8,pd));
          }
        }
      }
      if(dRaw<1){
        const {height:peak,concave,caldera,calderaDepth}=volcano;
        let shape=cachedVolcanoProfile(volcano).shape(dRaw);
        shape+=.025*Math.exp(-(((d-caldera)/.03)**2));
        const around=Math.atan2(dx,dy);
        const rib=1-(2*noise(Math.cos(around)*4.5+d*.8+3,Math.sin(around)*4.5-d*.5-7)-1)**2;
        // Ribs and rough rock on the open slopes only: on the tiers they raised humps along the ledges (the shader's
        // copy of the mountain, which places the city, has no ribs).
        const onTier=Math.max(0,...(volcano.tiers??[]).map(at=>smooth(at-.012,at,dRaw)*(1-smooth(at+volcano.ledge+volcano.wall,at+volcano.ledge+volcano.wall+.012,dRaw))));
        shape*=1+(.06*(rib-.5)*smooth(caldera,.4,d)+.03*(noise(dx/1.3+5,dy/1.3-2)-.5))*(1-onTier);
        height+=peak*shape*(1-smooth(.96,1,dRaw));
        volcanic=smooth(1,.94,dRaw);
        snowLift=dRaw;   // (unused at this site; carries how far up the mountain this is, for the colour)
      }
    }
    // Synydron (style.island and style.city; 2026-12-01). The island is built by hand in place of the map: a plain at
    // `level` km with low ridged foothills; the great volcano (`volcano`) behind the pillar, which stands partway down
    // its broad southern flank (its profile steep near the summit and easing out, so the slopes below the pillar are
    // in view); lesser cones (`cones`) bracketing the city; the coast about `coast` km out (ragged by `ragged`), open
    // sea beyond. The city is a level circle on the plain, never sea.
    let city=0, dry=false, sea=false, isleUp=-1, inland=0, gully=0;
    const island=style.island, cityStyle=style.city;
    if(island){
      const {level}=island;
      const cityAt=cityStyle?Math.hypot(east-cityStyle.range*sin(cityStyle.bearing*rad),north-cityStyle.range*cos(cityStyle.bearing*rad))/cityStyle.radius:9;
      // Low foothills, ridged, kept off the city and the volcano's own flanks.
      const ridged=1-Math.abs(2*noise(east/2.6+4,north/2.6-6)-1);
      const hills=island.hills*Math.pow(ridged,2.2)*smooth(1.15,1.7,cityAt)+.06*noise(east/.9+1,north/.9+3);
      let h=level+hills, up=0;
      const v=island.volcano, vb=v.bearing*rad;
      const dv=Math.hypot(east-v.range*sin(vb),north-v.range*cos(vb))/v.radius;
      if(dv<1){
        const around=Math.atan2(east-v.range*sin(vb),north-v.range*cos(vb));
        const rib=1-(2*noise(Math.cos(around)*5+3,Math.sin(around)*5-2+dv*2)-1)**2;
        // (The foot eased onto the plain: a hard foot creased the ground where it met it.)
        const fall=(v.height-level)*(1-Math.pow(dv,v.power))*(1+.05*(rib-.5)*smooth(.05,.3,dv))*smooth(1,.82,dv);
        // Gullies scored down the fall line (step 2): ridged noise round the volcano, stretched along its radius, deepest
        // on the middle flanks, none at the summit or the foot.
        // A finer set branches between the main ones (the finer vista resolves them; 2026-12-01).
        const gc=island.gullies.count;
        const g=1-Math.abs(2*noise(Math.cos(around)*gc,Math.sin(around)*gc+dv*1.6)-1);
        const g2=1-Math.abs(2*noise(Math.cos(around)*gc*2.6+11,Math.sin(around)*gc*2.6-4+dv*4.5)-1);
        const flank=smooth(.08,.3,dv)*(1-smooth(.7,.95,dv));
        const scour=(Math.pow(1-g,2.2)*.75+Math.pow(1-g2,2)*.35*smooth(.15,.4,dv))*flank;
        h=Math.max(h,level+fall-island.gullies.depth*scour);
        gully=Math.max(gully,Math.min(1,scour));
        up=Math.max(up,1-Math.pow(dv,v.power));
      }
      for(const [cb,cr,cRadius,cHeight] of island.cones){
        const bb=cb*rad, dx=east-cr*sin(bb), dy=north-cr*cos(bb);
        const d=Math.hypot(dx,dy)/cRadius;
        if(d<1){
          // A cone with a small crater at its top.
          const ca=Math.atan2(dx,dy);
          const cg=1-Math.abs(2*noise(Math.cos(ca)*11+cb,Math.sin(ca)*11-cb+d*1.6)-1);
          const cg2=1-Math.abs(2*noise(Math.cos(ca)*26-cb,Math.sin(ca)*26+cb+d*3.5)-1);
          const scored=(Math.pow(1-cg,1.8)*.75+Math.pow(1-cg2,1.8)*.35)*smooth(.15,.35,d)*(1-smooth(.7,.95,d));
          const cone=cHeight*Math.pow(1-d,1.25)-cHeight*.12*(1-smooth(.06,.16,d))-cHeight*.12*scored;
          gully=Math.max(gully,scored);
          h=Math.max(h,level+cone);
          up=Math.max(up,.75*Math.pow(1-d,1.25));
        }
      }
      height=h;
      const around=Math.atan2(east,north);
      const shore=islandShore(island,around);
      const out=smooth(shore*.9,shore,range);
      height=mix(height,ISLAND_SEA_KM,out);
      // Sea from where the land has come down to its level. (From halfway down, as it was, the sea began about 1 km
      // inland, on the slope, over the beach.)
      sea=range>=shore;
      dry=!sea;
      isleUp=up;
      inland=shore-range;
    }
    if(cityStyle){
      const b=cityStyle.bearing*rad;
      const dc=Math.hypot(east-cityStyle.range*sin(b),north-cityStyle.range*cos(b))/cityStyle.radius;
      height=mix(height,island?.level??height,1-smooth(1,1.08,dc));
      // (Just inside the floor mesh's rim, which covers it: gl/city-floor.js. Out to the rim, it stair-stepped past it.)
      city=1-smooth(.975,.99,dc);
      if(dc<1.1){ dry=true; sea=false; }
    }
    // Synydron's river (style.river; step 3): the distance to its course, the course wandering outside the city's
    // zigzag scratch; a shallow channel, water, and darker banks.
    let river=0, riverBank=0;
    const riverStyle=style.river;
    if(riverStyle && !sea){
      const pts=riverStyle.points, [s0,s1]=riverStyle.scratch;
      const nearCity=cityStyle?smooth(1.05,1.5,Math.hypot(east-cityStyle.range*sin(cityStyle.bearing*rad),north-cityStyle.range*cos(cityStyle.bearing*rad))/cityStyle.radius):1;
      let best=Infinity, at=0, straight=false;
      for(let i=0;i<pts.length-1;i++){
        const [ax,ay]=pts[i], [bx,by]=pts[i+1];
        const inScratch=i>=s0&&i<s1;
        // Outside the scratch the course wanders: the sample is shifted by slow noise before measuring.
        // (It runs straight near the city too, so the vista's course meets the city floor's exactly: sim/city.js.)
        const w=inScratch?0:riverStyle.wander*nearCity;
        const qx=east+w*(noise(north/1.3+3,east/1.3-1)-.5)*2, qy=north+w*(noise(east/1.3-6,north/1.3+4)-.5)*2;
        const dx=bx-ax, dy=by-ay, len2=dx*dx+dy*dy;
        const t=clamp(((qx-ax)*dx+(qy-ay)*dy)/len2,0,1);
        const d=Math.hypot(qx-ax-t*dx,qy-ay-t*dy);
        if(d<best){ best=d; at=i+t; straight=inScratch; }
      }
      const half=riverStyle.width/2*(straight?1:mix(.35,1,smooth(0,s0,at)));
      // Softly edged, and by colour only: the colour fades into the banks over a wide band. (Drawn as water, each vista
      // pixel was water or not, and the river came out in stair-steps.)
      river=1-smooth(half*.55,half*1.05,best);
      riverBank=smooth(half*.7,half*1.05,best)*(1-smooth(half*1.2,half*1.9,best));
      if(river>0){ height-=.025*river; dry=true; }
    }
    return {height,snowLift,rock,bare,volcanic,ruddy,wadiRise,way,wayKerb,park,parkTree,parkPath,city,isleUp,inland,gully,river,riverBank,row,lower,col,next,u,v,
      water:sea||(regionalHeight<=0&&!dry),tint,canopy,polarWeight,polarColour,valley};
  };
  if(style.park) parkLevel=sampler(0,0).height;
  if(style.summit){
    summitTop=sampler(0,0).height;
    const ridge=style.summit.ridge;
    if(ridge){
      // The real range's crest height where Theoria's ridge meets it: the highest ground near the ridge's line there.
      const b=ridge.bearing*rad;
      let top=0;
      for(let along=ridge.join*.8;along<=ridge.join*1.6;along+=ridge.join*.05)
        for(let across=-3;across<=3;across+=1) top=Math.max(top,sampler(along*sin(b)+across*cos(b),along*cos(b)-across*sin(b)).height);
      rangeTop=top;
    }
  }
  return sampler;
}

// Handoff lines 906-967, parameterised on maps. The surfaceVistas cache (line 905) is not ported.
// The vista's rows are spread unevenly over the sine of elevation (2026-11-30): bunched near the horizon, where far
// hills and the Alsos mountains are only a degree or two tall, sparser looking up or down. A row's coordinate is
// asinh(z / VISTA_ROW_BEND) normalised to −1..1; smaller bends bunch harder. gl/surface.js VISTA_TEXEL_GLSL mirrors it.
export const VISTA_ROW_BEND = .15
const vistaBendNorm = Math.asinh(1 / VISTA_ROW_BEND)
export const vistaRowCoord = z => Math.asinh(z / VISTA_ROW_BEND) / vistaBendNorm
export const vistaRowZ = g => VISTA_ROW_BEND * Math.sinh(g * vistaBendNorm)
export const VISTA_COLUMNS = 3072, VISTA_ROWS = 1200

export function buildSurfaceVista(key, maps){
  const sampleTerrain=makeTerrainSampler(key, maps);
  const {stone}=surfaceTerrainStyles[key];
  const columns=VISTA_COLUMNS, rows=VISTA_ROWS, highest=1, bottom=-1;
  const rowScale=(rows-1)/(highest-bottom);
  const depths=new Float32Array(columns*rows);
  const colors=new Uint8ClampedArray(columns*rows*3);
  const normals=new Int8Array(columns*rows*3);
  const material=new Uint8Array(columns*rows);
  // On the shrine's top terrace at the pole, on the ground elsewhere (sim/shrine.js).
  // (Synydron's is fixed: style.island.standing.)
  const massif=key==="rim"&&maps?.massif;
  const eye=(surfaceTerrainStyles[key].island?.standing??(massif?massifSummit(maps.massif):sampleTerrain(0,0).height))+eyeAboveGroundKm(key);
  const distances=[];
  // The view reaches 545 km, or less where the site's diorama stops it (maxDistance; past it only sky). curvature
  // scales the moon's fall-away (1 normally; negative curves the far ground up, a shallow bowl).
  // (Theoria's massif is at true scale: the real fall-away, out past the horizon.)
  const reach=massif?MASSIF_VIEW_KM:surfaceTerrainStyles[key].maxDistance ?? 545;
  const curvature=massif?1:surfaceTerrainStyles[key].curvature ?? 1;
  const snow=massif?null:surfaceTerrainStyles[key].snow;
  // Finer steps across an island's coast (5% of 22 km is over a kilometre, which drew the coast in broad steps).
  const coastal=surfaceTerrainStyles[key].island;
  const [coastFrom,coastTo]=coastal?[coastal.coast*(1-coastal.ragged)*.98,coastal.coast*(1+coastal.ragged)*1.02]:[0,0];
  for(let distance=.00024;distance<reach;distance*=distance>=coastFrom&&distance<coastTo?1.007:1.053) distances.push(distance);

  // The ground's look at one step along a column: its colour, normal, water and canopy. Taken once per distance step
  // (5% apart) and interpolated for the row bands between steps: sampling every band afresh (five terrain samples
  // each) tripled the build time once the rows were bunched near the horizon.
  const look=(distance,surface,eastward,northward)=>{
    const east=distance*eastward, north=distance*northward;
    const step=clamp(distance*.010,.00038,.58);
    const eastSlope=(sampleTerrain(east+step,north).height-sampleTerrain(east-step,north).height)/(2*step);
    const northSlope=(sampleTerrain(east,north+step).height-sampleTerrain(east,north-step).height)/(2*step);
    const normal=surface.water?[0,0,1]:unit([-eastSlope,-northSlope,1]);
    const nearStone=stone && !surface.water ? .42*(1-smooth(.06,1.2,distance)):0;
    // Snow on the high ground, thinner on steep slopes (bluish white: blue in the shade).
    const line=snow?snow.line+(surface.snowLift??0):0;
    // Snow settles on the gentler ground (the site's `snow.slope` range of the normal's upright part, default .55–.85);
    // wind-scoured rock (the summit's crest and rock towers, surface.bare) sheds most of it.
    // The rule eases far out, where compression makes every slope steep (`snow.farEase` off both ends by `snow.farAt` km).
    const ease=(snow?.farEase??0)*smooth(snow?.farAt?.[0]??0,snow?.farAt?.[1]??1,distance);
    const [flatFrom,flatTo]=(snow?.slope??[.55,.85]).map(v=>v-ease);
    const snowCover=snow && !surface.water ? smooth(line,line+(snow.full-snow.line),surface.height)*smooth(flatFrom,flatTo,normal[2])*(1-(surface.bare??0)):0;
    // Bare rock above the treeline (the Alsos mountains), grey-brown in place of the map's green.
    const treeline=surfaceTerrainStyles[key].forest?.treeline;
    const rockCover=surface.water ? 0 : Math.max(treeline ? smooth(treeline,treeline+.6,surface.height)*(1-surface.canopy) : 0, surface.rock??0);
    const {row,lower,col,next,u,v}=surface;
    const colour=[0,1,2].map(channel=>{
      const upper=mix(maps.colors[(row+col)*4+channel],maps.colors[(row+next)*4+channel],u);
      const lowerRow=mix(maps.colors[(lower+col)*4+channel],maps.colors[(lower+next)*4+channel],u);
      const mapped=mix(upper,lowerRow,v);
      const tint=(surface.polarColour?mix(mapped,surface.polarColour[channel],surface.polarWeight):mapped)+surface.tint;
      const leaf=surface.canopy*(channel===1?8:-13);
      const ground=(nearStone?mix(tint,stone[channel]+surface.tint,nearStone):tint)+leaf;
      const bare=rockCover?mix(ground,[98,92,86][channel]+surface.tint*.5,rockCover):ground;
      // The Teratourgeion's red mountain: rust low down, darker and deeper toward the caldera.
      const volcano=surfaceTerrainStyles[key].volcano;
      const red=surface.volcanic&&volcano?mix(bare,mix(volcano.colour[channel],volcano.top[channel],smooth(.8,.1,surface.snowLift))+surface.tint*.4,surface.volcanic):bare;
      // The ruddy highlands: rust-brown, by their own colour.
      const highlandColour=surfaceTerrainStyles[key].highlands?.colour;
      const ruddied=surface.ruddy&&highlandColour?mix(red,highlandColour[channel]+surface.tint*.5,surface.ruddy*(1-(surface.volcanic??0))):red;
      // The park: lawn, pale gravel paths, dark round trees.
      let tended=ruddied;
      if(surface.park){
        const lawn=[62+surface.tint*.3,96+surface.tint*.4,52][channel];
        tended=mix(tended,lawn,surface.park);
        tended=mix(tended,[176,160,136][channel],surface.parkPath*surface.park);
        tended=mix(tended,[34,58,38][channel]*(.8+.3*surface.parkTree),surface.parkTree>0?surface.park:0);
      }
      if(surface.way||surface.wayKerb){
        // The stair's stone (gl/surface.js cityCity: the mountain's red, paler) and its dark parapets.
        tended=mix(tended,[75,34,23][channel],surface.wayKerb??0);
        tended=mix(tended,[170,76,46][channel]+surface.tint*.15,surface.way??0);
      }
      // Synydron's island (2026-12-01, step 2): its own bright volcanic palette in place of the map's. Deep blue sea
      // and turquoise shallows off the coast, a pale sand beach, a green-gold plain, and the volcano banded from green
      // lower slopes through ochre and rust to dark basalt with sulphur streaks near the summit.
      if(surface.isleUp>-1){
        const n=noise(east/1.7+3,north/1.7-8), fine=noise(east/.45-2,north/.45+6);
        const around=Math.atan2(east,north);
        const streak=noise(Math.cos(around)*14+5,Math.sin(around)*14-1+distance*.15);   // down-slope streaks
        if(surface.water){
          const shallow=smooth(-ISLE_SHALLOWS_KM,0,surface.inland);
          tended=mix(ISLE_SEA_DEEP[channel],ISLE_SEA_SHALLOW[channel],shallow);
        }else{
          const up=clamp(surface.isleUp,0,1);
          // Patchy cover (step 2): dark forest in the gullies and in clumps on the plain and lower slopes, golden
          // grassland between; bare rock showing through high up.
          // (2026-12-01, with the finer vista.) Forest denser in some regions than others, along the drainage and in
          // the low ground, sparse on ridges and higher foothills; clumps at three scales; crowns inside the forest; the
          // grassland greener in the hollows and golder on the ridges.
          const region=noise(east/6+9,north/6-4);
          // Rich, fertile land (the user): a good deal of forest. Clumps at two scales with soft edges (a 120 m scale
          // with sharp edges was finer than the vista's rows and aliased into blocks). On the cones, forest follows
          // only the deeper gullies, leaving grass and rock between the ribs.
          const clump=noise(east/1.3-5,north/1.3+2)*.62+noise(east/.42+3,north/.42-1)*.38;
          const rise=clamp((surface.height-.3)/.5,0,1);   // up the foothills (the plain is .3 km)
          const threshold=.47-.2*(region-.5)+.1*rise;
          const forest=Math.max(smooth(threshold-.1,threshold+.1,clump),smooth(.5,.85,surface.gully??0)*.9)*(1-smooth(.45,.6,surface.isleUp));
          const crowns=.78+.36*noise(east/.07+2,north/.07-9);
          const grass=mix([88,130,54][channel],[164,152,72][channel],clamp(smooth(.3,.75,n)*.6+rise*.5-(surface.gully??0)*.4,0,1));
          const plain=mix(grass,[34,72,40][channel]*crowns,forest);
          const lower=mix(mix([62,110,48][channel],[34,72,40][channel]*crowns,forest),[160,118,52][channel],smooth(.34,.52,up+.12*(streak-.5)));
          const upper=mix([160,118,52][channel],[142,62,38][channel],smooth(.5,.7,up+.15*(streak-.5)));
          const top=mix(upper,[46,40,40][channel],smooth(.74,.92,up+.12*(streak-.5)));
          let ground=up<.02?plain:mix(plain,lower,smooth(.0,.06,up));
          if(up>=.45) ground=mix(lower,top,smooth(.45,.6,up));
          ground=mix(ground,[214,196,58][channel],smooth(.72,.8,streak)*smooth(.82,.95,up)*.8);   // sulphur
          ground=mix(ground,[96,90,86][channel],smooth(.6,.8,up)*smooth(.55,.75,fine)*.6);   // bare rock
          ground=mix(ground,ground*.72,smooth(.3,.8,surface.gully??0)*smooth(.1,.3,up));      // shade in the gullies
          ground=ground*(.88+.24*fine);
          const beach=smooth(.35,.1,surface.inland)*(surface.city?0:1);
          tended=mix(ground,ISLE_SAND[channel],beach);
          tended=mix(tended,[52,64,44][channel],(surface.riverBank??0)*.8);   // the river's banks
          tended=mix(tended,[44,104,118][channel],surface.river??0);          // its water, fading into them
        }
      }
      // Synydron's city (placeholder until its fabric is built): pale stone.
      if(surface.city) tended=mix(tended,[196,188,170][channel]+surface.tint*.2,surface.city*(1-Math.max(surface.river??0,(surface.riverBank??0)*.8)));
      return snowCover?mix(tended,[226,234,248][channel],snowCover):tended;
    });
    return {normal,colour,water:surface.water,canopy:surface.canopy,valley:surface.valley,volcanic:surface.volcanic??0,way:surface.way??0,wayKerb:surface.wayKerb??0};
  };

  // Finer colour (style.fineLook; Synydron, 2026-12-01): where one distance step covers several rows, each row takes
  // its own look rather than a blend of the steps either side (from 7 km up, a step covered a few hundred metres and
  // the plain's forest clumps came out as blocks). Several times the build time, so only where it is asked for.
  const fineLook=surfaceTerrainStyles[key].fineLook && !(surfaceTerrainStyles[key].island && maps.land);
  for(let column=0;column<columns;column++){
    const azimuth=(column+.5)*tau/columns;
    const eastward=sin(azimuth), northward=cos(azimuth);
    let lastRow=-1, lastDistance=0, lastSlope=-Infinity, lastSurface=null, lastLook=null;
    for(const distance of distances){
      const east=distance*eastward, north=distance*northward;
      const surface=sampleTerrain(east,north);
      const slope=(surface.height-eye-curvature*distance*distance/(2*moonRadius))/distance;
      const rise=slope/Math.hypot(1,slope);
      const row=Math.min(rows-1,Math.floor((vistaRowCoord(rise)-bottom)*rowScale));
      let here=null;
      if(row>lastRow){
        here=look(distance,surface,eastward,northward);
        const before=lastSurface ? (lastLook ?? look(lastDistance,lastSurface,eastward,northward)) : here;
        for(let band=lastRow+1;band<=row;band++){
          const z=vistaRowZ(bottom+band/rowScale);
          const raySlope=z/Math.sqrt(Math.max(.00001,1-z*z));
          const f=lastDistance===0?0:clamp((raySlope-lastSlope)/(slope-lastSlope),0,1);
          const depth=mix(lastDistance,distance,f);
          const index=band*columns+column, offset=index*3;
          depths[index]=depth+.001;
          const water=f<.5?before.water:here.water;
          // The low three bits: water 1, canopy 2, else 0; above them, how far down a valley it is (0–15), for the mist.
          const valleyLevel=Math.round(15*clamp(mix(before.valley,here.valley,f),0,1));
          // Material 3: the Teratourgeion's mountain (the shader draws its city there).
          const city=mix(before.volcanic,here.volcanic,f)>.5;
          material[index]=(water?1:mix(before.canopy,here.canopy,f)>.30?2:city?3:0)|(valleyLevel<<3);
          const own=fineLook&&row-lastRow>1&&f>0&&f<1&&!water ? look(depth,sampleTerrain(depth*eastward,depth*northward),eastward,northward) : null;
          const normal=water?[0,0,1]:own?own.normal:unit([0,1,2].map(i=>mix(before.normal[i],here.normal[i],f)));
          for(let channel=0;channel<3;channel++){
            colors[offset+channel]=own?own.colour[channel]:mix(before.colour[channel],here.colour[channel],f);
            normals[offset+channel]=Math.round(normal[channel]*127);
          }
        }
        lastRow=row;
      }
      lastDistance=distance;
      lastSlope=slope;
      lastSurface=surface;
      lastLook=here;
      if(lastRow===rows-1) break;
    }
  }
  // The eye's height and, at Synydron, the city floor's level (km), for the passes that draw on the ground in the eye's
  // frame (gl/city-floor.js).
  const view={height:eye,level:surfaceTerrainStyles[key].island?.level};
  return {columns,rows,rowScale,highest,bottom,depths,colors,normals,material,eye:view};
}

// Handoff lines 969-975, unchanged.
export function surfaceVistaSample(east,north,z,vista){
  if(!vista || z>vista.highest) return -1;
  const column=Math.floor(wrap(Math.atan2(east,north)/tau,1)*vista.columns);
  const row=clamp(Math.round((vistaRowCoord(z)-vista.bottom)*vista.rowScale),0,vista.rows-1);
  const index=row*vista.columns+column;
  return vista.depths[index]>0?index:-1;
}

// Hillshade only (handoff lines 2352–2375, shade[i] part). The colour, biome and snow
// lines are not ported. The slope and texture lines feed only colour, so they are omitted.
export function terrainShade(maps) {
  const mapWidth = maps.width, mapHeight = maps.height, elevation = maps.elevation;
  const terrainDegreesPerPixel = 360 / mapWidth;
  const shade=new Float32Array(elevation.length);
  const stride=2;
  for(let row=0;row<mapHeight;row++){
    const lat=90-(row+.5)*terrainDegreesPerPixel;
    const eastScale=Math.max(.18,cos(lat*rad));
    const north=Math.max(0,row-stride)*mapWidth;
    const south=Math.min(mapHeight-1,row+stride)*mapWidth;
    for(let col=0;col<mapWidth;col++){
      const i=row*mapWidth+col;
      const height=elevation[i];
      if(height<0){shade[i]=1;continue;}
      const lon=(col+.5)*terrainDegreesPerPixel-180;
      const east=row*mapWidth+(col+stride)%mapWidth;
      const west=row*mapWidth+(col+mapWidth-stride)%mapWidth;
      const dx=(Math.max(0,elevation[east])-Math.max(0,elevation[west]))/(1550*eastScale);
      const dy=(Math.max(0,elevation[north+col])-Math.max(0,elevation[south+col]))/1550;
      const divide=smooth(113,123,lon)*(1-smooth(171,178,lon))
        *smooth(-35,-28,lat)*(1-smooth(31,38,lat));
      const contrast=(.60*dx-.59*dy)/Math.hypot(1,dx,dy);
      shade[i]=clamp(1+contrast*(.55+.50*divide),.42,1.52);
    }
  }
  return shade;
}

// The far ground past the edge of a site's view (style.farRing; 2026-11-30, Theoria Hypsiste): from a very high eye,
// the band between the dipped horizon and the circle where the vista stops (maxDistance) looks past the end of the
// terrain, which the shader used to fill with a flat sea colour. Instead it is painted from the map: a small strip
// indexed by bearing (u, from north, clockwise) and by v from that circle (0) to the horizon (1), each texel the map's
// colour on the great circle from the observer at a world distance running from `from` to `to` km (v² between), with
// the land in a bearing sector tinted (`tint`: dry ferric highlands). Returns { width, height, data (RGBA8), capZ },
// capZ the view ray's upward component at that circle; null where the site has none.
export function buildFarRing(key, maps, { width = 2048, height = 96 } = {}) {
  const style = surfaceTerrainStyles[key]
  const ring = style?.farRing
  if (!ring) return null
  const sampler = makeTerrainSampler(key, maps)
  const eye = sampler(0, 0).height + eyeAboveGroundKm(key)
  const reach = style.maxDistance ?? 545
  const curvature = style.curvature ?? 1
  const slope = (0 - eye - curvature * reach * reach / (2 * moonRadius)) / reach
  const capZ = slope / Math.hypot(1, slope)
  const { lat, lon } = sites[key]
  const p1 = lat * rad, l1 = lon * rad
  const data = new Uint8Array(width * height * 4)
  for (let j = 0; j < height; j++) {
    const v = (j + .5) / height
    const d = (ring.from + (ring.to - ring.from) * v * v) / moonRadius
    for (let i = 0; i < width; i++) {
      const bearing = (i + .5) / width * 360
      // Turned `rotate`° clockwise: what lies at bearing B on the map is drawn at B + rotate.
      const b = (bearing - (ring.rotate ?? 0)) * rad
      const p2 = Math.asin(sin(p1) * cos(d) + cos(p1) * sin(d) * cos(b))
      const l2 = l1 + Math.atan2(sin(b) * sin(d) * cos(p1), cos(d) - sin(p1) * sin(p2))
      const latitude = p2 / rad, longitude = l2 / rad
      // Read between the map's texels (nearest, each came out as a hard block about 28 km across).
      const x = wrap(longitude / 360 + .5, 1) * maps.width - .5
      const y = clamp((.5 - latitude / 180) * maps.height - .5, 0, maps.height - 1)
      const c0 = wrap(Math.floor(x), maps.width), c1 = (c0 + 1) % maps.width
      const r0 = Math.floor(y) * maps.width, r1 = Math.min(maps.height - 1, Math.floor(y) + 1) * maps.width
      const fu = x - Math.floor(x), fv = y - Math.floor(y)
      const blend = (values, stride, c) => mix(mix(values[(r0 + c0) * stride + c], values[(r0 + c1) * stride + c], fu),
        mix(values[(r1 + c0) * stride + c], values[(r1 + c1) * stride + c], fu), fv)
      const water = blend(maps.elevation, 1, 0) <= 0
      let colour = [0, 1, 2].map(c => blend(maps.colors, 4, c))
      if (ring.tint && !water) {
        const { from: b0, to: b1, edge, colour: rust, amount } = ring.tint
        const inside = smooth(b0 - edge, b0, bearing) * (1 - smooth(b1, b1 + edge, bearing))
        colour = colour.map((c, k) => mix(c, rust[k], inside * amount))
      }
      const o = (j * width + i) * 4
      data[o] = colour[0]; data[o + 1] = colour[1]; data[o + 2] = colour[2]; data[o + 3] = water ? 255 : 0
    }
  }
  return { width, height, data, capZ }
}

// The Teratourgeion's mountain profile (style.volcano), shared by the terrain, the shader's exact copy (gl/surface.js
// cityShape) and the vents. warp: the distance read held on each tier's ledge and hurried down its wall. Its flank is
// the concave curve (1 − w)^concave sampled at the tiers' edges and joined by straight lines (a curve between tiers
// dished each one into a saucer once the outline was exact). knots: [w, height 0–1] from the caldera's rim to the
// foot. shape(d): height over the foot (0–1) at the true distance fraction d.
// The profile is built once per volcano (it was rebuilt for every terrain sample inside the mountain, about 1 s of the
// Teratourgeion's vista build).
const volcanoProfiles = new WeakMap()
function cachedVolcanoProfile(volcano) {
  let profile = volcanoProfiles.get(volcano)
  if (!profile) volcanoProfiles.set(volcano, profile = volcanoProfile(volcano))
  return profile
}
export function volcanoProfile(volcano) {
  const { tiers = [], ledge = 0, wall = 1, concave, caldera, calderaDepth } = volcano
  const warp = d => tiers.reduce((w, at) => w - Math.min(Math.max(d - at, 0), ledge)
    + ledge / wall * Math.min(Math.max(d - at - ledge, 0), wall), d)
  const curve = w => Math.pow(Math.max(1 - w, 0), concave)
  const ws = [caldera, 1, ...tiers.flatMap(at => [warp(at), warp(at + ledge + wall)])]
    .filter(w => w >= caldera && w <= 1).sort((a, b) => a - b)
  const knots = ws.filter((w, i) => i === 0 || w - ws[i - 1] > 1e-6).map(w => [w, curve(w)])
  const flank = w => {
    for (let i = 1; i < knots.length; i++)
      if (w <= knots[i][0]) {
        const [w0, h0] = knots[i - 1], [w1, h1] = knots[i]
        return h0 + (h1 - h0) * (w - w0) / Math.max(w1 - w0, 1e-9)
      }
    return 0
  }
  const shape = d => {
    const w = warp(d)
    return w > caldera ? flank(w) : curve(caldera) - calderaDepth * (1 - (w / caldera) ** 2)
  }
  return { warp, knots, shape }
}
