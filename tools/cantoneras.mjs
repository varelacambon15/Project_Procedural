// Mide una vez sobre el modelo de origen, antes de estirar la pieza por zonas.
import { readFileSync, writeFileSync } from "node:fs";
import * as T from "three";
import { parse } from "./glb-piezas.mjs";
const dir = "assets/weapons/";
const table = {};
for (const w of JSON.parse(readFileSync(dir+"manifest.json")).weapons) {
  if (!(w.type==="shotgun" || ["x-k-mauler-b","x-t-liron"].includes(w.id)) || !w.partBounds?.stock) continue;
  const shapes = parse(readFileSync(dir+w.file)).filter(p=>p.role==="stock").map(p=>
    new T.Mesh(new T.BufferGeometry().setAttribute("position",new T.Float32BufferAttribute(p.P,3)).setIndex(p.idx),new T.MeshBasicMaterial({side:T.DoubleSide})));
  const {min,max}=w.partBounds.stock, pads=[];
  const surface=(y,z)=>new T.Raycaster(new T.Vector3(min[0]-.01,y,z),new T.Vector3(1,0,0),0,.04)
    .intersectObjects(shapes)[0]?.point.x;
  for(let y=min[1]+.006;y<max[1]-.004;y+=.008){
    const x=surface(y,0);
    if(x===undefined)continue;
    let width=0;
    for(let i=1;i<=16;i++) {
      if(![-1,1].every(s=>[-.0015,0,.0015].every(d=>Math.abs(surface(y+d,i*s*.001)-x)<.0025)))break;
      width=i;
    }
    if(width>=5)pads.push([Math.round(x*1e4)/10,Math.round(y*1e4)/10,width]);
  }
  console.log(w.id,pads.length);
  if(pads.length>=2)table[w.id]=pads;
}
writeFileSync("src/weapons/cantoneras.json",JSON.stringify(table,null,1).replace(/\[\s+([-\d.]+),\s+([-\d.]+),\s+(\d+)\s+\]/g,"[$1,$2,$3]")+"\n");
