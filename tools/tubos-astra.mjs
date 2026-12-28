// Sustituye solo las tres ópticas facetadas. Se conserva el centro antiguo de cada lente.
import { readFileSync, writeFileSync } from "node:fs";
import { boxOf, build, parse, profile, r4 } from "./glb-piezas.mjs";
import { circulo, espejo, modelo } from "./lib/modelar.mjs";
const dir = "assets/weapons/", file = dir+"manifest.json", manifest=JSON.parse(readFileSync(file));
function parte(base,{T}) {
  return {...base,P:T.P,N:T.N,C:{d:T.C,k:3},idx:Array.from({length:T.P.length/3},(_,i)=>i)};
}
for (const [name,x0,x1,y,z,r] of [
  ["east",-66,55,39.58,0,16.82],
  ["west",-68.7,47.8,44.63,0,15.7],
  ["lp4mgg33",-42.9,42.9,44.1,-1.9,20],
]) {
  const part=manifest.kit.find(k=>k.id==="k-att-magnified-"+name);
  const old=parse(readFileSync(dir+part.file)), lens=old.find(p=>p.role==="lens");
  const kit=old.find(p=>p.role!=="lens"), m=modelo(), glass=modelo();
  const a=(x0+x1)/2, h=y-r-3;
  const ring=(p,c=.9,opts={})=>m.tor("x",p,[y,z],c,{n:40,...opts});
  ring([[x0,r],[x0,r+2.6],[x0+2,r+4],[x0+14,r+4],[x0+18,r+2.8],[x1-24,r+2.8],[x1-13,r+4],[x1-1,r+4],[x1,r+3],[x1,r]]);
  ring([[x1,r],[x0,r]],.29);
  ring([[x0+3,r+3.7],[x0+4,r+5],[x0+11,r+5],[x0+12,r+3.7]],.68,{n:64,mol:.7});
  ring([[x1-9,r+3.5],[x1-8,r+4.6],[x1-4,r+4.6],[x1-3,r+3.5]],.73);
  m.garra(a-22,a+22,8);
  m.ext("x",espejo([[12,6],[12,10],[9,h+3],[5,h+4]]),a-17,a+17,.7,{bisel:1});
  m.pomo("y",y+r+1,y+r+9,9,[a,z],.7);
  m.pomo("z",z-r-2,z-r-10,8,[a,y],.75);
  const x = part.lens ? part.lens[0]*1000 : (x0+x1)/2;
  const color=lens.C?[0,1,2].map(i=>lens.C.d[i]):[1,1,1];
  glass.ext("x",circulo(z,y,r+.08,40),x,x+.18,color,{bisel:0});
  const result=[parte(kit,m),parte(lens,glass)], box=boxOf(result);
  writeFileSync(dir+part.file,build(result));
  part.bounds={min:box.lo.map(r4),max:box.hi.map(r4)};
  if(part.profile)part.profile=profile(result,part.profile.top.length);
  part.triangles=result.reduce((a,p)=>a+p.idx.length/3,0);
}
writeFileSync(file,JSON.stringify(manifest,null,1)+"\n");
