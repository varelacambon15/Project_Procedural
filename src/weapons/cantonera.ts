import * as T from "three";
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import perfiles from "./cantoneras.json";

function montar(node: T.Group, piezas: T.BufferGeometry[], name: string) {
  const mesh = new T.Mesh(mergeGeometries(piezas).scale(.001,.001,.001),
    new T.MeshStandardMaterial({name:"rubber",color:0x28282a,roughness:.86}));
  mesh.name = name;
  mesh.userData.soloDetalle = true;
  node.add(mesh);
}

/** Labios de goma con canto achaflanado. La parte central toca la cara medida. */
export function cantonera(node: T.Group, id: string) {
  const bands = (perfiles as Record<string, number[][]>)[id];
  if (!bands) return;
  const piezas = bands.map(([x,y,w],i) => {
    const h = i===0 || i===bands.length-1 ? 2 : 2.8;
    const s = new T.Shape();
    s.moveTo(3,-h); s.lineTo(-2,-h); s.lineTo(-4,-h+.95);
    s.lineTo(-4,h-.95); s.lineTo(-2,h); s.lineTo(3,h); s.closePath();
    return new T.ExtrudeGeometry(s,{depth:2*w-.8,bevelSegments:1,bevelThickness:.4,bevelSize:.35,bevelOffset:-.35})
      .translate(x,y,.4-w);
  });
  montar(node,piezas,"cantonera");
}

/** Placa protectora calada a ambos lados del cajón de la MAULER. */
export function placaLateral(node: T.Group) {
  const shape = new T.Shape();
  shape.moveTo(-223,35); shape.lineTo(-212,53); shape.lineTo(-127,53);
  shape.lineTo(-120,47); shape.lineTo(-127,35); shape.closePath();
  for(let i=0;i<8;i++){
    const x=-211+i*10.8, p=new T.Path();
    p.moveTo(x,38); p.lineTo(x+5,50); p.lineTo(x+10,50); p.lineTo(x+5,38); p.closePath();
    shape.holes.push(p);
  }
  const pad=new T.ExtrudeGeometry(shape,{depth:4,bevelThickness:.6,bevelSize:.6,bevelSegments:1}).translate(0,0,18);
  montar(node,[pad,pad.clone().translate(0,0,-40)],"placa");
}
