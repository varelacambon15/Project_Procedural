import {expect, it} from "vitest";
import {BoxGeometry,Group,Mesh,Vector3} from "three";
import {readFileSync} from "node:fs";
import type {Manifest} from "../src/weapons/types";
import {rebuild,secciones} from "../src/weapons/cargadores3";

const catalog: Manifest = JSON.parse(readFileSync("assets/weapons/manifest.json","utf8"));
it.each(Object.keys(secciones))("el cargador %s sigue dentro de la envolvente del donante", id=>{
  const box=catalog.weapons.find(w=>w.id===id)!.partBounds!.magazine!;
  const min=new Vector3(...box.min),max=new Vector3(...box.max);
  const size=max.clone().sub(min), center=min.clone().lerp(max,.5);
  const g=new Group(), m=new Mesh(new BoxGeometry(size.x,size.y,size.z).translate(center.x,center.y,center.z));
  g.add(m);
  rebuild(g,id);
  const p=m.geometry.getAttribute("position");
  expect(p.count).toBeGreaterThan(100);
  expect(p.array.every(Number.isFinite)).toBe(true);
  m.geometry.computeBoundingBox();
  const result=m.geometry.boundingBox!;
  for(const k of ["x","y","z"] as const){
    expect(result.min[k]).toBeGreaterThanOrEqual(min[k]-.0001);
    expect(result.max[k]).toBeLessThanOrEqual(max[k]+.0001);
  }
  expect(result.max.y).toBeCloseTo(max.y,4);
});
