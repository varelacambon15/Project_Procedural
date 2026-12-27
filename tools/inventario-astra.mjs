// Proyección ortográfica de diagnóstico. Uso: node tools/inventario-astra.mjs
import {readFileSync,writeFileSync} from "node:fs";
import {GLTFLoader} from "three/examples/jsm/loaders/GLTFLoader.js";
import {trisOf} from "./glb-piezas.mjs";
const dir="assets/weapons/", out="docs/astra/armas3/";
const m=JSON.parse(readFileSync(dir+"manifest.json")), rows=[];
const W=144,H=84;
function render(parts){
 const z=new Float32Array(W*H).fill(-Infinity), img=Buffer.alloc(W*H,224);
 let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
 const faces=[];
 let bad=0,area=0,big=0;
 for(const {P,N,idx} of parts){
  const vertices=[];
  for(let i=0;i<P.length;i+=3){
   const x=.94*P[i]+.342*P[i+2],d=.94*P[i+2]-.342*P[i],y=.94*P[i+1]-.342*d;
   left=Math.min(x,left);right=Math.max(x,right);bottom=Math.min(y,bottom);top=Math.max(y,top);
   vertices.push([x,y,.94*d+.342*P[i+1],Math.round(100+85*N[i+1]+42*N[i+2]-25*N[i])]);
  }
  for(let i=0;i<idx.length;i+=3){
   const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3;
   const u=[0,1,2].map(k=>P[b+k]-P[a+k]),v=[0,1,2].map(k=>P[c+k]-P[a+k]);
   const n=[0,1,2].map(k=>u[(k+1)%3]*v[(k+2)%3]-v[(k+1)%3]*u[(k+2)%3]);
   const size=Math.hypot(...n);
   if(n.reduce((s,t,k)=>s+t*(N[a+k]+N[b+k]+N[c+k]),0)<-size)bad++;
   area+=size;big=Math.max(big,size);
   faces.push([a,b,c].map(j=>vertices[j/3]));
  }
 }
 const scale=Math.min((W-6)/(right-left),(H-6)/(top-bottom));
 for(const face of faces){
  const [[x,y,d,l],[b,c,e,f],[g,h,j,k]]=face.map(([x,y,d,l])=>[(x-(left+right)/2)*scale+W/2,(y-(top+bottom)/2)*scale+H/2,d,l]);
  const det=(b-x)*(h-y)-(c-y)*(g-x);
  if(!det)continue;
  for(let Y=Math.ceil(Math.min(y,c,h));Y<=Math.max(y,c,h);Y++)
   for(let X=Math.ceil(Math.min(x,b,g));X<=Math.max(x,b,g);X++){
    const u=((X-x)*(h-y)-(Y-y)*(g-x))/det,v=((Y-y)*(b-x)-(X-x)*(c-y))/det,t=1-u-v;
    if(Math.min(u,v,t)<0)continue;
    const depth=t*d+u*e+v*j,i=Y*W+X;
    if(depth>z[i]){z[i]=depth;img[i]=Math.max(14,Math.round(t*l+u*f+v*k));}
   }
 }
 const tris=trisOf(parts), coverage=z.filter(Number.isFinite).length/((right-left)*(top-bottom)*scale**2);
 return {img,tris,bad,large:big/area,coverage,score:Math.round(100*(3/Math.sqrt(tris)+big/area+bad/tris+Math.abs(coverage-.6)*.2))};
}
for(const {id,file} of [...m.weapons,...m.kit,...m.iron.flatMap(w=>["rear","front"].map(side=>({id:w.id+"-"+side,file:w[side].file})))]){
 const data=readFileSync(dir+file),parts=[];
 const {scene}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),"");
 scene.updateMatrixWorld(true);
 scene.traverse(o=>{
  if(!o.isMesh)return;
  const g=o.geometry.clone().applyMatrix4(o.matrixWorld);
  if(!g.attributes.normal)g.computeVertexNormals();
  parts.push({role:o.userData.role||o.name.replace(/_?\d+$/,""),P:g.attributes.position.array,N:g.attributes.normal.array,idx:g.index?.array??Array.from({length:g.attributes.position.count},(_,i)=>i)});
 });
 for(const [role,group] of Object.entries(Object.groupBy(parts,p=>p.role)))rows.push({id,role,...render(group)});
}
rows.sort((a,b)=>b.score-a.score||a.tris-b.tris);
writeFileSync(out+"piezas.tsv",["orden\tid\tnodo\ttriángulos\tnormales opuestas\tmayor cara %\tocupación %\tprioridad",...rows.map((r,i)=>[i+1,r.id,r.role,r.tris,r.bad,(100*r.large).toFixed(2),(100*r.coverage).toFixed(1),r.score].join("\t"))].join("\n")+"\n");
const cols=10,height=H*Math.ceil(rows.length/cols), pixels=Buffer.alloc(W*cols*height,224);
rows.forEach(({img},i)=>{for(let y=0;y<H;y++)img.copy(pixels,((Math.floor(i/cols)*H+y)*cols+i%cols)*W,y*W,(y+1)*W);});
writeFileSync(out+"hoja.pgm",Buffer.concat([Buffer.from(`P5\n${cols*W} ${height}\n255\n`),pixels]));
