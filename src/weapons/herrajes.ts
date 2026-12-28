import * as T from "three";
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Herrajes locales del cajón. Se insertan antes de separar las piezas móviles. */
export function herrajes(node: T.Group, id: string) {
  const geo: T.BufferGeometry[] = [];
  function torno(x:number,y:number,profile:number[][]) {
    const g=new T.LatheGeometry(profile.map(([z,r])=>new T.Vector2(r,z)),24);
    geo.push(g.rotateX(Math.PI/2).translate(x,y,0).toNonIndexed());
  }
  if(id==="x-k-tundra-7") {
    const p=[[35,7],[37,11],[39,12]];
    for(let i=0;i<4;i++) {
      const z=40+i*3;
      p.push([z,12.6],[z+1,12.6],[z+1.6,11.8],[z+2.4,11.8]);
    }
    p.push([52,11.8],[55,9],[56,7],[56,4],[55,3],[55,0]);
    torno(-190,7,p);
  } else if(id==="x-t-zorro") {
    torno(-106,57,[[19,5],[24,5],[25,3.8],[31,3.8],[32,5],[35,5],[36,4],[36,2],[35,1],[35,0]]);
  } else if(id==="x-p5-mg4hk") {
    const s=new T.Shape();
    s.moveTo(-291,62); s.lineTo(-282,75); s.lineTo(-158,75);
    s.lineTo(-148,67); s.lineTo(-154,62); s.closePath();
    for(let i=0;i<9;i++){
      const x=-277+i*13, h=new T.Path();
      h.moveTo(x,65); h.lineTo(x+4,72); h.lineTo(x+11,72); h.lineTo(x+7,65); h.closePath();
      s.holes.push(h);
    }
    const panel=new T.ExtrudeGeometry(s,{depth:5,bevelThickness:.7,bevelSize:.6,bevelSegments:1}).translate(0,0,20);
    geo.push(panel,panel.clone().translate(0,0,-45));
    for(const x of [-282,-157])torno(x,68,[[18,4],[25,4],[26,3],[26,1.5],[25,1],[25,0]]);
  } else return;
  const mesh=new T.Mesh(mergeGeometries(geo).scale(.001,.001,.001),new T.MeshStandardMaterial({name:"procmetal",color:0x393a3b,roughness:.48,metalness:.65}));
  mesh.name="herraje";
  node.add(mesh);
}
