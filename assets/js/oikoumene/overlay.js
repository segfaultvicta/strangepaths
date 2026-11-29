// Sky overlay: the Alsos Machedatos trees, drawn each frame on a 2D canvas over the surface sky. The
// overlay is pure CPU, so it draws without WebGL. The Telesterion flowers moved to WebGL (gl/flowers.js).
// Constellation figure lines and names are deliberately not drawn (both removed at the user's request,
// 2026-11-29); the sky shows the stars alone.
import {
  dot, hash, tau, rad, moonRadius, sites, makeTerrainSampler, surfaceVistaSample,
} from "./sim/index.js"

const sin = Math.sin, cos = Math.cos

let alsosTrees;
function drawAlsosTrees(ctx,width,height,forward,right,up,focal,vista,day,maps){
  if(!alsosTrees){
    const sample=makeTerrainSampler("alsos",maps);
    const eye=sample(0,0).height+.00172;
    const heading=sites.alsos.azimuth*rad;
    alsosTrees=Array.from({length:86},(_,i)=>{
      const az=heading+tau*(i/86+(hash(i,581)-.5)*.029);
      const range=.016+.15*hash(i,583)**1.7;
      const east=range*sin(az), north=range*cos(az);
      const height=.007+.018*hash(i,587);
      const z=sample(east,north).height-eye-range*range/(2*moonRadius);
      return {east,north,z,range,height,seed:i};
    }).sort((a,b)=>b.range-a.range);
  }
  const light=.19+.81*day;
  ctx.save();
  for(const tree of alsosTrees){
    const {east,north,z,range,seed}=tree;
    const top=[east,north,z+tree.height];
    const d=dot(top,forward);
    if(d<=.006) continue;
    const x=width/2+focal*dot(top,right)/d;
    const y=height/2-focal*dot(top,up)/d;
    const size=focal*tree.height/d;
    if(x+size<0 || x-size>width || y+size<0 || y>height) continue;
    const hit=surfaceVistaSample(east,north,top[2]/Math.hypot(...top),vista);
    if(hit>=0 && vista.depths[hit]<range-.003) continue;
    const base=[east,north,z];
    const baseDepth=dot(base,forward);
    if(baseDepth<=.002) continue;
    const bx=width/2+focal*dot(base,right)/baseDepth;
    const by=height/2-focal*dot(base,up)/baseDepth;
    const bend=(hash(seed,589)-.5)*size*.22;
    ctx.strokeStyle="rgb("+[57,49,38].map(value=>Math.round(value*light)).join(",")+")";
    ctx.lineWidth=Math.max(1,size*.062);
    ctx.beginPath();
    ctx.moveTo(bx,by);
    ctx.quadraticCurveTo(bx+bend,by-size*.55,x,y+size*.18);
    ctx.stroke();
    for(let branch=0;branch<5;branch++){
      const spread=(hash(seed,593+branch)-.5)*size*.78;
      const cy=y+size*(.14+hash(seed,607+branch)*.30);
      const cx=x+spread;
      ctx.lineWidth=Math.max(.65,size*.032);
      ctx.beginPath();
      ctx.moveTo(bx+bend*.5,by-size*.37);
      ctx.lineTo(cx,cy);
      ctx.stroke();
      const tint=hash(seed,617+branch);
      ctx.fillStyle="rgb("+[37+tint*19,68+tint*32,38+tint*15]
        .map(value=>Math.round(value*light)).join(",")+")";
      ctx.beginPath();
      const crown=size*(.12+.10*tint);
      for(let tip=0;tip<11;tip++){
        const angle=tip*tau/11;
        const radius=crown*(.65+.45*hash(seed+tip,641+branch));
        const px=cx+cos(angle)*radius*1.42, py=cy+sin(angle)*radius*.75;
        if(tip===0) ctx.moveTo(px,py);
        else ctx.lineTo(px,py);
      }
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

export function createOverlay() {
  function draw(ctx, view) {
    const { f, vista, maps, site, width, height } = view
    if (maps && site === "alsos") {
      drawAlsosTrees(ctx, width, height, f.forward, f.right, f.up, 1 / f.pixel, vista, f.day, maps)
    }
  }

  // Drops the lazily built tree cache (it is rebuilt on the next draw that needs it).
  function destroy() {
    alsosTrees = undefined
  }

  return { draw, destroy }
}
