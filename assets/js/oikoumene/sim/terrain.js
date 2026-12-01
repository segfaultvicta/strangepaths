import { tau, rad, wrap, clamp, unit, smooth, mix, noise, cloud } from "./maths.js"
import { moonRadius, locationFor } from "./core.js"
import { sites, surfaceTerrainStyles, groundReliefScale, theoriaSummit } from "./sites.js"
import { eyeAboveGroundKm } from "./shrine.js"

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
  const observer=sites[key];
  const style=surfaceTerrainStyles[key];
  const polar=key==="pole"?polarMeans(maps):null;
  const latitude=observer.lat*rad, longitude=observer.lon*rad;
  const zenith=[cos(latitude)*cos(longitude),cos(latitude)*sin(longitude),sin(latitude)];
  const eastward=[-sin(longitude),cos(longitude),0];
  const northward=[-sin(latitude)*cos(longitude),-sin(latitude)*sin(longitude),cos(latitude)];
  let summitTop=null;   // the summit's own height (km), for a site with a summit massif (style.summit)
  let rangeTop=null;    // the real range's crest height where the summit's ridge meets it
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
    // Gentle rolling hills (the Alsos): two octaves of smooth noise, rounded, on land, fading out with distance (where
    // the compressed far ground would only alias them).
    let valley=0;
    if(style.hills && regionalHeight>0){
      const {height:hillHeight,width:hillWidth,reach,knoll:rise=0}=style.hills;
      const fade=(1-smooth(reach*.6,reach,range))*smooth(.02,.12,regionalHeight);
      if(fade>0){
        const swell=noise(east/hillWidth+41,north/hillWidth-17);
        const bump=noise(east/(hillWidth*.38)-8,north/(hillWidth*.38)+23);
        // Value noise mostly stays near its middle, so its contrast is stretched before the rounding.
        const shape=clamp((swell*.75+bump*.25-.5)*2.4+.5,0,1);
        const rounded=shape*shape*(3-2*shape);
        relief+=fade*hillHeight*(rounded-.5);
        // Gullies and spurs down the slopes (so a hill isn't one smooth swell): ridged noise stretched along the
        // slope's fall line, so its creases run downhill, about 500 m apart; strongest mid-slope, none on the tops and
        // bottoms. And faint benches across the slopes.
        if(style.hills.gullies){
          const e=.05;
          const fall=[noise((east+e)/hillWidth+41,north/hillWidth-17)-swell,noise(east/hillWidth+41,(north+e)/hillWidth-17)-swell];
          const length=Math.hypot(fall[0],fall[1])||1;
          const dx=fall[0]/length, dy=fall[1]/length;
          const across=(east*-dy+north*dx)/.5, down=(east*dx+north*dy)/2.2;
          const crease=1-Math.abs(2*noise(across+5,down-3)-1);
          // Kept gentle and away from the pillar: the crowns are drawn as if on nearly level ground, and on steep
          // slopes (90 m creases 350 m apart, the first try) they stretched into long streaks.
          const slope=4*rounded*(1-rounded)*smooth(.4,1.2,range);
          relief-=fade*hillHeight*style.hills.gullies*slope*(crease**3-.15);
          relief+=fade*hillHeight*.03*slope*Math.sin(rounded*Math.PI*7);
        }
        // How far down a valley this is (0 on the slopes and tops, 1 in the bottoms), for the mist.
        valley=fade*(1-smooth(.18,.5,rounded));
      }
      // The pillar stands on a knoll (so the taller hills around don't hide the view).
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
    return {height,snowLift,rock,bare,row,lower,col,next,u,v,
      water:regionalHeight<=0,tint,canopy,polarWeight,polarColour,valley};
  };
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
  const eye=sampleTerrain(0,0).height+eyeAboveGroundKm(key);
  const distances=[];
  // The view reaches 545 km, or less where the site's diorama stops it (maxDistance; past it only sky). curvature
  // scales the moon's fall-away (1 normally; negative curves the far ground up, a shallow bowl).
  const reach=surfaceTerrainStyles[key].maxDistance ?? 545;
  const curvature=surfaceTerrainStyles[key].curvature ?? 1;
  const snow=surfaceTerrainStyles[key].snow;
  for(let distance=.00024;distance<reach;distance*=1.053) distances.push(distance);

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
      return snowCover?mix(bare,[226,234,248][channel],snowCover):bare;
    });
    return {normal,colour,water:surface.water,canopy:surface.canopy,valley:surface.valley};
  };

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
          material[index]=(water?1:mix(before.canopy,here.canopy,f)>.30?2:0)|(valleyLevel<<3);
          const normal=water?[0,0,1]:unit([0,1,2].map(i=>mix(before.normal[i],here.normal[i],f)));
          for(let channel=0;channel<3;channel++){
            colors[offset+channel]=mix(before.colour[channel],here.colour[channel],f);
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
  return {columns,rows,rowScale,highest,bottom,depths,colors,normals,material};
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
