import * as T from "three";
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** La malla antigua de MAGNUM incluía parte de la ventana en el tambor.
 * Mantener la ventana en el armazón permite girar solo la pieza circular. */
export function tamborNuevo(id: string) {
  const grande = id === "x-p5-magnum";
  const r = grande ? 17.3 : 14.4, y = grande ? 28.9 : 26.05;
  const start = grande ? -62 : -59.4, end = grande ? -14.5 : -17.7;
  const piezas: T.BufferGeometry[] = [];
  function anillo(x: number, largo: number, radio: number, canal: number) {
    const s = new T.Shape();
    for (let i=0; i<60; i++) {
      const a=i*Math.PI/30, d=radio-canal*Math.max(0, Math.cos(6*a))**1.5;
      const u=d*Math.cos(a), v=d*Math.sin(a);
      if (i===0) s.moveTo(u,v); else s.lineTo(u,v);
    }
    s.closePath();
    for (let i=0; i<6; i++) {
      const a=(i+.5)*Math.PI/3, hole=new T.Path();
      hole.absarc(.61*r*Math.cos(a),.61*r*Math.sin(a),r*.24,0,Math.PI*2,true);
      s.holes.push(hole);
    }
    const bevel=.32;
    const g=new T.ExtrudeGeometry(s,{depth:largo-2*bevel,bevelThickness:bevel,bevelSize:bevel,bevelOffset:-bevel,bevelSegments:1,curveSegments:5});
    piezas.push(g.rotateY(Math.PI/2).translate(x+bevel,y,0));
  }
  anillo(start,7,r,0);
  anillo(start+7,end-start-7,r,grande?2.3:1.9);
  return mergeGeometries(piezas).scale(.001,.001,.001);
}

export function ventanaYMartillo(g: T.Group, id: string) {
  const grande = id === "x-p5-magnum";
  const metal = (g.children[0] as T.Mesh).material;
  function perfil(p: number[][], ancho: number, nombre: string) {
    const s = new T.Shape(p.map(([x,y])=>new T.Vector2(x,y)));
    const geo = new T.ExtrudeGeometry(s,{depth:ancho-.5,bevelSegments:1,bevelThickness:.25,bevelSize:.25})
      .translate(0,0,.25-ancho/2).scale(.001,.001,.001);
    const m = new T.Mesh(geo, (Array.isArray(metal)?metal[0]:metal).clone());
    m.name = nombre;
    g.add(m);
  }
  // El espolón queda dentro de la caja de separación del martillo móvil.
  const x = grande ? -89 : -92, y = grande ? 41 : 43;
  perfil([[x, y-1],[x+5,y-3],[x+6,y-1],[x+4,y],[x+3,y+1],[x+2,y+.5],[x+1,y+1],[x,y+.5]],grande?8:9,"espolon");
  const a = grande ? -63 : -60, b = grande ? 29 : 26;
  perfil([[a-7,b-9],[a-3,b-13],[a,b-12],[a,b+10],[a-2,b+12],[a-6,b+8],[a-4,b+4],[a-4,b-4]],grande?32:27,"ventana");
}
