// Giant clouds, flow, lightning and drakon axes. Ported verbatim from
// docs/reference/oikoumene/world-that-was.html (lines 526–548, 550–664, 667, 669–670, 675–692,
// 694–736, 738–745, 749). Changes: module boundaries, the flow array passed in to flowSample,
// the weather state moved into createWeather(), and cloudRotation parameterised by time.
import { tau, wrap, clamp, hash, mix, smooth, cloud, unit, cross } from "./maths.js"
import { earthHoursPerDay } from "./core.js"
import { ROUND } from "./round.js"

const sin = Math.sin, cos = Math.cos, exp = Math.exp, hypot = Math.hypot

export const storms = [
  {x:-.12,y:-.06,w:.37,h:.205,turn:1, warm:.87,strength:.81},
  {x:-.51,y:.29,w:.174,h:.116,turn:-1,warm:.28,strength:.49},
  {x:-.15,y:.39,w:.125,h:.088,turn:1,warm:.39,strength:.36},
  {x:.23,y:.30,w:.187,h:.110,turn:-1,warm:.63,strength:.54},
  {x:.56,y:.41,w:.131,h:.084,turn:1,warm:.17,strength:.44},
  {x:.48,y:.025,w:.194,h:.127,turn:1,warm:.32,strength:.58},
  {x:-.57,y:-.18,w:.141,h:.092,turn:-1,warm:.19,strength:.42},
  {x:-.37,y:-.43,w:.171,h:.101,turn:1,warm:.56,strength:.43},
  {x:.035,y:-.43,w:.13,h:.107,turn:-1,warm:.26,strength:.48},
  {x:.39,y:-.35,w:.162,h:.094,turn:1,warm:.32,strength:.39}
];

function periodicNoise(longitude, y, columns) {
  const x=(longitude/tau+.5)*columns;
  const i=Math.floor(x), j=Math.floor(y);
  const u=x-i, v=y-j;
  const a=u*u*(3-2*u), b=v*v*(3-2*v);
  const left=wrap(i,columns), right=(left+1)%columns;
  return mix(mix(hash(left,j),hash(right,j),a),mix(hash(left,j+1),hash(right,j+1),a),b);
}

const strikeVariants = [0, 1, 2];

const strikeBearings=storms.map((_,i)=>strikeVariants.map(variant=>{
  const angle=.75+i*2.293+variant*2.1;
  return {cosine:cos(angle),sine:sin(angle)};
}));

// The cloud recipe at one point (longitude, latitude in radians): its colour (0–1) into rgb, and, when lightning
// ({ sheets, forks, owners }, one slot per strike variant) is given, the strongest storm's strike shapes there.
function cloudPoint(longitude, latitude, rgb, lightning) {
  const latitudeScale=Math.max(.24,cos(latitude));
  let x=longitude, y=latitude;
  let stormWeight=0, stormColor=0, stormWarmth=0;
  if(lightning){
    lightning.sheets.fill(0);
    lightning.forks.fill(0);
    lightning.owners.fill(0);
  }
  for(let i=0;i<storms.length;i++){
    const eye=storms[i];
    const delta=longitude-eye.x;
    const around=delta>Math.PI?delta-tau:delta< -Math.PI?delta+tau:delta;
    const across=latitude-eye.y;
    if(Math.abs(across)>eye.h*2.2 || Math.abs(around)*latitudeScale>eye.w*3.45) continue;
    const qx=around*latitudeScale/eye.w;
    const qy=across/eye.h + .10*qx;
    const r=hypot(qx,qy);
    const downwind=Math.max(0,qx*eye.turn);
    const wake=exp(-((qy-.36*sin(downwind*2.25))**2)*3.5) *
      smooth(.25,1.0,downwind)*(1-smooth(1.1,3.25,downwind));
    y+=eye.h*.39*wake*sin(downwind*2.8+i*.43);
    if(r>1.9) continue;
    const a=Math.atan2(qy,qx);
    const curl=eye.turn*2.7*exp(-r*r*.95);
    const wx=r*cos(a+curl), wy=r*sin(a+curl);
    const influence=(1-smooth(.84,1.88,r))*.85;
    x+=(wx-qx)*eye.w*influence/latitudeScale;
    y+=(wy-qy)*eye.h*influence;
    const largeEddy=cloud(5.2*wx+i*6.7,5.4*wy+5.2);
    const fineEddy=cloud(18*wx+i*4.2,16*wy);
    const fray=.07*sin(4*a+i)+.072*sin(7*a-2*r+i);
    const core=smooth(.08,.40,r);
    const coil=.5+.5*sin(17*r+1.85*eye.turn*a+4.0*largeEddy+1.4*fineEddy);
    const filaments=smooth(.38,.94,coil)*core;
    const bank=exp(-(((r-.60+fray)/.34)**2));
    const breaks=.34+.66*smooth(.29,.73,largeEddy);
    const strength=eye.strength*(1-smooth(.74,1.52,r+.16*(largeEddy-.5)));
    if(strength>stormWeight){
      stormWeight=strength;
      stormWarmth=eye.warm;
      stormColor=clamp(.36+.22*largeEddy+.19*fineEddy+.28*filaments*breaks+.13*bank*breaks,0,1);
    }

    // Shape the light with the cloud bank so flashes pick out separate wisps.
    if(!lightning) continue;
    const {sheets,forks,owners}=lightning;
    const undercloud = .34 + .66 * smooth(.24,.75,largeEddy);
    const opening = 1 - smooth(.40,.68,fineEddy);
    for(const variant of strikeVariants) {
      const {cosine,sine}=strikeBearings[i][variant];
      const along=qx*cosine+qy*sine;
      const crosswise=qy*cosine-qx*sine;
      const arc=smooth(.34,.56,along)*(1-smooth(.86,1.12,along));
      if(arc===0) continue;
      const path=.075*sin(25*along+i+variant)+.024*sin(68*along);
      const mainFork=1-smooth(.010,.034,Math.abs(crosswise-path));
      const branch=(1-smooth(.009,.030,Math.abs(crosswise-path-.58*Math.max(0,along-.65))))*
        smooth(.63,.72,along)*(1-smooth(.83,.92,along));
      const sheet=arc*exp(-(((crosswise-.03)/.27)**2))*undercloud;
      if(sheet>sheets[variant]) {
        sheets[variant]=sheet;
        forks[variant]=arc*Math.max(mainFork,branch*.72)*opening;
        owners[variant]=i;
      }
    }
  }

  const wave=periodicNoise(x,7*y+2,11);
  const fine=periodicNoise(x+.10*wave,36*y,51);
  const wind=y+.10*sin(3*x+5*y)+.13*(wave-.5)+.023*(fine-.5);
  const belts=.5+.5*sin(28*wind+1.0*sin(8*wind));
  const cirrus=.5+.5*sin(97*wind+4*periodicNoise(x,13*y,23)+2.9*fine);
  const grains=periodicNoise(x+.07*fine,158*wind,227);
  const streaks=periodicNoise(x+.11*wave,65*wind+2*fine,31);
  const body=clamp(.13+.31*belts+.31*streaks+.12*cirrus+.17*grains,0,1);
  const warmBand=smooth(.59,.86,body+.17*(wave-.5))*(.4+.6*fine);
  const coolBand=smooth(.41,.73,periodicNoise(x,5*y-7,6))*.32;
  let red=mix(.15,.73,body), green=mix(.091,.56,body), blue=mix(.25,.84,body);
  red=mix(red,.75+.22*body,warmBand);
  green=mix(green,.50+.27*body,warmBand);
  blue=mix(blue,.48+.13*body,warmBand);
  red=mix(red,.22+.29*body,coolBand);
  green=mix(green,.26+.37*body,coolBand);
  blue=mix(blue,.43+.48*body,coolBand);

  const copper=mix(.48,.91,stormColor);
  const silver=mix(.43,.83,stormColor);
  red=mix(red,mix(silver,copper,stormWarmth),stormWeight);
  green=mix(green,mix(.33+.47*stormColor,.22+.48*stormColor,stormWarmth),stormWeight);
  blue=mix(blue,mix(.55+.40*stormColor,.27+.40*stormColor,stormWarmth),stormWeight);
  rgb[0]=red;
  rgb[1]=green;
  rgb[2]=blue;
}

// The runtime-sized maps (the size the handoff used, and the lightning maps' size in the baked set).
export const CLOUD_MAP_WIDTH = 1440, CLOUD_MAP_HEIGHT = 720;

// The baked cloud images (scripts/lib/clouds-bake.mjs), decoded to RGBA pixels, as a cloud map:
// { width, height, color } for the colour and { lightningWidth, lightningHeight, lightningMaps } for the three
// strike variants (stacked top to bottom in the lightning image), all RGB bytes.
export function cloudFromImages(colour, lightning) {
  const rgb = ({ data }, from, count) => {
    const out = new Uint8Array(count * 3);
    for (let i = 0; i < count; i++) {
      out[3 * i] = data[4 * (from + i)];
      out[3 * i + 1] = data[4 * (from + i) + 1];
      out[3 * i + 2] = data[4 * (from + i) + 2];
    }
    return out;
  };
  const lightningHeight = lightning.height / strikeVariants.length;
  const plane = lightning.width * lightningHeight;
  return {
    width: colour.width, height: colour.height, color: rgb(colour, 0, colour.width * colour.height),
    lightningWidth: lightning.width, lightningHeight,
    lightningMaps: strikeVariants.map(variant => rgb(lightning, variant * plane, plane)),
  };
}

// The giant's cloud map: { width, height, color (RGB bytes), lightningMaps (three RGB byte maps, or none) }.
// samples > 1 averages samples × samples points spread over each texel instead of the one at its centre: the
// recipe has detail finer than a texel (the bands' grains, the storms' fine eddies), and a single sample per texel
// caught it as a fixed speckle. The offline bake (scripts/bake-oikoumene.mjs) uses this; lightning is always taken
// at the texel centre, since its owner is a storm index and cannot be averaged.
export function buildCloudMap({ width = CLOUD_MAP_WIDTH, height = CLOUD_MAP_HEIGHT, samples = 1, lightning = true } = {}) {
  const color=new Uint8ClampedArray(width*height*3);
  const lightningMaps=lightning ? strikeVariants.map(()=>new Uint8Array(width*height*3)) : [];
  const strikes=lightning ? {
    sheets:new Float32Array(strikeVariants.length),
    forks:new Float32Array(strikeVariants.length),
    owners:new Uint8Array(strikeVariants.length),
  } : null;
  const rgb=[0,0,0];
  for(let row=0;row<height;row++){
    for(let col=0;col<width;col++){
      const index=(row*width+col)*3;
      if(strikes){
        cloudPoint(((col+.5)/width-.5)*tau, ((row+.5)/height-.5)*Math.PI, rgb, strikes);
        for(const variant of strikeVariants) {
          const map=lightningMaps[variant];
          map[index]=strikes.owners[variant];
          map[index+1]=255*strikes.sheets[variant];
          map[index+2]=255*strikes.forks[variant];
        }
      }
      if(samples>1 || !strikes){
        let red=0, green=0, blue=0;
        for(let j=0;j<samples;j++){
          const latitude=((row+(j+.5)/samples)/height-.5)*Math.PI;
          for(let i=0;i<samples;i++){
            cloudPoint(((col+(i+.5)/samples)/width-.5)*tau, latitude, rgb, null);
            red+=rgb[0]; green+=rgb[1]; blue+=rgb[2];
          }
        }
        const n=samples*samples;
        rgb[0]=red/n; rgb[1]=green/n; rgb[2]=blue/n;
      }
      color[index]=255*rgb[0];
      color[index+1]=255*rgb[1];
      color[index+2]=255*rgb[2];
    }
  }
  return {width,height,color,lightningWidth:width,lightningHeight:height,lightningMaps};
}

export const flowWidth = 144, flowHeight = 73;
const flowBands = new Float32Array(flowWidth*flowHeight);
const flowStorms = storms.map(()=>[]);

for(let row=0;row<flowHeight;row++) {
  const latitude = Math.PI * (row/(flowHeight-1) - .5);
  const latitudeScale = Math.max(.3,cos(latitude));
  for(let col=0;col<flowWidth;col++) {
    const longitude = tau * (col/flowWidth - .5);
    const index = row*flowWidth+col;
    flowBands[index] = cos(latitude)**2 * sin(8*latitude + .55*sin(3*longitude));
    storms.forEach((eye,storm)=>{
      const dx=wrap(longitude-eye.x+Math.PI,tau)-Math.PI;
      const dy=latitude-eye.y;
      const r2=(dx*latitudeScale/eye.w)**2 + (dy/eye.h)**2;
      if(r2>=2.9) return;
      const weight = (1-r2/2.9)**2;
      flowStorms[storm].push({index:index*2, weight, curlX:-dy*eye.w/(eye.h*latitudeScale)*weight,
        curlY:dx*eye.h*latitudeScale/eye.w*weight});
    });
  }
}

// Wall-clock weather on the giant. Lightning rescheduling depends on call cadence,
// exactly as in the handoff (an expired flash is rescheduled from the moment of the
// call that notices it), so this is stateful by design.
export function createWeather() {
  const flow = new Float32Array(flowWidth*flowHeight*2);
  const stormLightning = storms.map((_,index)=>({start:1.5 + hash(index,84)*4,burst:0}));
  const lightningSheet = strikeVariants.map(()=>new Float32Array(storms.length));
  const lightningFork = strikeVariants.map(()=>new Float32Array(storms.length));
  // Each storm's light by depth layer (deep core, middle, wide), three per storm: [variant][storm * 3 + layer].
  const lightningLayers = strikeVariants.map(()=>new Float32Array(storms.length*3));
  // Bolts (tier 4, step 2): each storm's crisp bolt brightness and a seed for its shape, [variant][storm]. Only the
  // later strokes of an episode (the break-through near the tops) carry bolts, and always the last one.
  const lightningBolt = strikeVariants.map(()=>new Float32Array(storms.length));
  const lightningBoltSeed = strikeVariants.map(()=>new Float32Array(storms.length));
  let weatherVisualSeconds=0;
  return {
    update(moment) {
    weatherVisualSeconds=moment;
    const shear = .054*sin(moment*.103) + .022*sin(moment*.041);
    for(let i=0;i<flowBands.length;i++) {
      flow[2*i]=flowBands[i]*shear;
      flow[2*i+1]=0;
    }
    for(const variant of strikeVariants) {
      lightningSheet[variant].fill(0);
      lightningFork[variant].fill(0);
      lightningLayers[variant].fill(0);
      lightningBolt[variant].fill(0);
    }
    storms.forEach((eye,i)=>{
      const phase = moment * (.064 + .004*(i%5)) + i*1.62;
      const twist=.31*sin(phase)*eye.turn;
      const driftX=.024*sin(phase*.59+i), driftY=.012*cos(phase*.71+i);
      for(const point of flowStorms[i]) {
        flow[point.index] += point.curlX*twist + point.weight*driftX;
        flow[point.index+1] += point.curlY*twist + point.weight*driftY;
      }
  
      // A lightning episode (2026-11-30, at the user's request): not one brief flash but a couple of seconds of strokes
      // that rise through the deck in one place (one strike pattern per episode). Early strokes light the deep layer (a
      // muffled, diffuse glow), then the middle, and the last ones break through near the tops. Episodes come less often
      // than the old flashes did, so the total lightning is about the same.
      const flash=stormLightning[i];
      const age=moment-flash.start;
      if(age<0) return;
      const seed=flash.burst*13+i;
      const duration=1.1+1.4*hash(seed,107);
      if(age>duration+.4) {
        flash.burst++;
        flash.start=moment + 3 + 7*hash(i,flash.burst+110);
        return;
      }
      const strokes=3+Math.floor(4*hash(seed,113));
      for(let k=0;k<strokes;k++) {
        const at=k===0 ? 0 : duration*(k+.7*(hash(seed,200+k)-.5))/strokes;
        const t=age-at;
        if(t<0 || t>.45) continue;
        const envelope=smooth(0,.04,t)*(1-smooth(.07,.2+.18*hash(seed,300+k),t));
        if(envelope<=0) continue;
        const variant=Math.floor(hash(seed,91)*strikeVariants.length);
        const strength=(.4+.6*hash(seed,500+k))*(k===0 ? 1 : .85);
        const progress=at/duration;
        const light=envelope*strength;
        // Deep, middle, top: the light rises as the episode goes on.
        const layers=[1-.85*smooth(.1,.65,progress), .25+.75*(1-Math.abs(2*progress-1)), .05+.95*smooth(.45,.9,progress)];
        layers.forEach((weight,layer)=>{
          const slot=i*3+layer;
          lightningLayers[variant][slot]=Math.max(lightningLayers[variant][slot], light*weight);
        });
        lightningSheet[variant][i]=Math.max(lightningSheet[variant][i], light);
        if((progress>=.45 && hash(seed,600+k)<.75) || k===strokes-1) {
          if(light>lightningBolt[variant][i]) {
            lightningBolt[variant][i]=light;
            lightningBoltSeed[variant][i]=(seed*7.31+k*1.97)%97;
          }
        }
        if(k===0 && hash(seed,99)<.35) lightningFork[variant][i]=light;
      }
    });
    },
    get flow() { return flow },
    get lightningSheet() { return lightningSheet },
    get lightningFork() { return lightningFork },
    get lightningLayers() { return lightningLayers },
    get lightningBolt() { return lightningBolt },
    get lightningBoltSeed() { return lightningBoltSeed },
    get seconds() { return weatherVisualSeconds },
  }
}

export function flowSample(flow, index, right, down, downRight, axis, u, v) {
  return mix(mix(flow[index+axis],flow[right+axis],u),
    mix(flow[down+axis],flow[downRight+axis],u),v);
}

export function drakonAxes(frame, transform) {
  const prime = unit(frame.moon);
  return {
    prime: transform(prime),
    east: transform(cross([0,0,1],prime)),
    north: transform([0,0,1])
  };
}

// The giant's clouds turn once every 14 hours of simulation time (handoff line 749), give or take: a whole number of
// turns in the Round (32537, about 14 h 0.2 s each), so the giant and its flux tube are where they were when the
// astrolabe wraps the clock at the Round's turn (sim/round.js).
const GIANT_TURNS_PER_ROUND = Math.round(ROUND * earthHoursPerDay / 14)
export const cloudRotation = time => tau * wrap(time * GIANT_TURNS_PER_ROUND / ROUND, 1)

// Handoff lines 747–794, with the cloud rotation, cloud map and weather state passed in.
export function drakonSurface(axes, sun, ambient, { rotation, cloud, weather }) {
  const {prime,east,north}=axes;
  const {width,height,color,lightningMaps}=cloud;
  const lightningWidth=cloud.lightningWidth??width, lightningHeight=cloud.lightningHeight??height;
  // The downstream tap stays three lightning-map (runtime-size) texels along the drift, whatever the colour's size.
  const downstreamTexels=Math.round(3*width/lightningWidth);
  return (nx,ny,nz, limb, rgb)=>{
    const latitude = Math.asin(clamp(nx*north[0]+ny*north[1]+nz*north[2],-1,1));
    const longitude = Math.atan2(nx*east[0]+ny*east[1]+nz*east[2],nx*prime[0]+ny*prime[1]+nz*prime[2]);
    const u = wrap((longitude+rotation)/tau+.5,1);
    const v = latitude/Math.PI+.5;
    const fxGrid=u*flowWidth, fyGrid=v*(flowHeight-1);
    const col=Math.floor(fxGrid), row=Math.floor(fyGrid);
    const nextCol=(col+1)%flowWidth, nextRow=Math.min(row+1,flowHeight-1);
    const aFlow=2*(row*flowWidth+col), bFlow=2*(row*flowWidth+nextCol);
    const cFlow=2*(nextRow*flowWidth+col), dFlow=2*(nextRow*flowWidth+nextCol);
    const du=fxGrid-col, dv=fyGrid-row;
    const drift=flowSample(weather.flow,aFlow,bFlow,cFlow,dFlow,0,du,dv);
    const lift=flowSample(weather.flow,aFlow,bFlow,cFlow,dFlow,1,du,dv);
    const x = wrap(u+drift/tau,1)*width-.5;
    const y = clamp((v+lift/Math.PI)*height-.5,0,height-1);
    const ix=Math.floor(x), iy=Math.floor(y);
    const fx=x-ix, fy=y-iy;
    const x0=ix<0?width-1:ix, x1=(x0+1)%width;
    const row0=iy*width, row1=Math.min(iy+1,height-1)*width;
    const a=3*(row0+x0), b=3*(row0+x1), c=3*(row1+x0), d=3*(row1+x1);
    // Nearest lightning texel (the lightning maps may be smaller than the colour map).
    const lx=wrap(u+drift/tau,1)*lightningWidth-.5;
    const ly=clamp((v+lift/Math.PI)*lightningHeight-.5,0,lightningHeight-1);
    const flash = 3*(Math.min(lightningHeight-1,Math.round(ly))*lightningWidth+wrap(Math.round(lx),lightningWidth));
    let sheet=0, fork=0;
    // A cloud map built without lightning (buildCloudMap({ lightning: false })) has no maps to read.
    if(lightningMaps.length) for(const variant of strikeVariants) {
      const map=lightningMaps[variant];
      const owner=map[flash];
      sheet += weather.lightningSheet[variant][owner]*map[flash+1];
      fork += weather.lightningFork[variant][owner]*map[flash+2];
    }
    sheet=Math.min(1,sheet/255);
    fork=Math.min(1,fork/255);
    const sunlit = Math.max(0,nx*sun[0]+ny*sun[1]+nz*sun[2]);
    const lighting = ambient + (1.025-ambient)*sunlit**.69;
    const edge = .29 * limb**4 * sunlit;
    const downstream=3*(row0+wrap(x0+downstreamTexels*Math.sign(drift),width));
    const mixing = Math.min(.14,2*Math.abs(drift)+2*Math.abs(lift));
    for(let i=0;i<3;i++) {
      const cloudColor=mix(mix(color[a+i],color[b+i],fx),mix(color[c+i],color[d+i],fx),fy);
      rgb[i] = mix(cloudColor,color[downstream+i],mixing)/255 * lighting;
    }
    rgb[0] = mix(rgb[0],.63,edge)+.23*sheet+.50*fork;
    rgb[1] = mix(rgb[1],.32,edge)+.29*sheet+.58*fork;
    rgb[2] = mix(rgb[2],.81,edge)+.48*sheet+.75*fork;
  };
}
