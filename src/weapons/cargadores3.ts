import * as T from "three";
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {prism} from "./detail";
import type {P2} from "./loft";

// Extremos X en mm a 32 % y 60 % del alto. La inclinación no se deduce
// de la caja completa porque la base sobresale a ambos lados.
export const secciones: Record<string,number[]> = {
  "x-pistol-3": [-81.7, -50.5, -81.8, -50.7],
  "x-p2-sg-226": [-95.3, -65.2, -91.1, -60.9],
  "x-pistol-2": [-91.1, -55.2, -85.2, -49.3],
  "x-pistol-6": [-3.3, 17.5, 0.9, 21.8],
  "c-pistol-1": [-91.9, -55.1, -89.3, -52.5],
  "c-pistol-3": [-93.6, -55.9, -90.9, -53.3],
  "c-smg-6": [-146.2, -101.9, -141.9, -97.6],
  "c-smg-5": [-70.7, -41.9, -63.1, -34.3],
  "c-pistol-2": [-99, -53.8, -92.6, -47.4],
  "c-rifle-2": [-151.9, -41.7, -151.9, -41.7],
  "c-pistol-6": [-22.4, 6.7, -25.8, 3.3],
  "c-smg-7": [-156, -112.4, -151.1, -107.5],
  "c-pistol-5": [-78.4, -53.6, -68.3, -43.5],
  "c-sniper-1": [-70.5, 47.3, -70.5, 47.3],
  "w-glock17": [-92.6, -49.7, -83.1, -41.9],
  "w-deagle": [-79.5, -49.3, -72.8, -43.7],
  "w-m1911": [-95.3, -58, -85.3, -49.4],
  "c-smg-8": [-22.9, 44.2, -22.9, 44.2],
  "w-luger": [-98.4, -63, -83.3, -47.5],
  "x-k-morava-9": [-61.9, -36, -64.4, -35.4],
};
export function rebuild(g: T.Group, id: string) {
  const section = secciones[id];
  if (!section || g.children.length !== 1) return;
  const mesh = g.children[0] as T.Mesh;
  mesh.geometry.computeBoundingBox();
  const {min,max} = mesh.geometry.boundingBox!;
  const [a,b,c,d] = section, height = max.y-min.y, z = (max.z-min.z)/2;
  const wide = b-a>55, foot = wide ? .08 : .105;
  const left = (t:number) => (a+(c-a)*(t-.32)/.28)*.001;
  const right = (t:number) => (b+(d-b)*(t-.32)/.28)*.001;
  const point = (t:number, u:number):P2 => {
    const x = left(t)+(right(t)-left(t))*u;
    return [Math.max(min.x,Math.min(max.x,x)),min.y+height*t];
  };
  const parts: T.BufferGeometry[] = [];
  function panel(path:P2[], low:number, high:number, bevel:number, color:number) {
    const p = prism(path,low,high,"procmetal",bevel);
    const v=p.geometry.attributes.color;
    for(let i=0;i<v.count;i++)v.setXYZ(i,v.getX(i)*color,v.getY(i)*color,v.getZ(i)*color);
    parts.push(p.geometry);
  }
  const shell = .85*z;
  panel([point(.07,0),point(.07,1),point(.94,1),point(1,.9),point(1,.1),point(.94,0)],-shell,shell,.00145,.9);
  panel([point(0,-.08),point(0,1.08),point(foot*.35,1.12),point(foot,1.08),point(foot,-.09),point(foot*.55,-.12)],-z,z,.001,.54);
  const count = wide ? 4 : b-a>35 ? 3 : 2;
  for(let i=0;i<count;i++) {
    const u=(i+1)/(count+1), w=.24/(count+1), t=.7+.13*(i%2);
    const rib=[point(.17,u),point(.2,u+w),point(t,u+w),point(t+.03,u),point(t,u-w),point(.2,u-w)];
    panel(rib,shell*.95,z*.985,.00048,1.08);
    panel(rib,-z*.985,-shell*.95,.00048,1.08);
  }
  mesh.geometry=mergeGeometries(parts).translate(0,0,(min.z+max.z)/2);
}
