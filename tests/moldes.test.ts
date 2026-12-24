// Montar un enemigo repetido reutiliza la forma: tiene que salir idéntico a fundirlo desde cero, con sus propios colores.
import { expect, it } from "vitest";
import * as THREE from "three";
import { mergeByVertexPbr, moldesActivos } from "../src/game/vcmerge";

const geos = [new THREE.BoxGeometry(1, 2, 0.5), new THREE.SphereGeometry(0.4, 10, 8), new THREE.CylinderGeometry(0.2, 0.3, 1, 9)];
{ const n = geos[1].attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.fill(0.4 + (i % 7) * 0.08, i * 3, i * 3 + 3); geos[1].setAttribute("color", new THREE.BufferAttribute(c, 3)); }
function pieza(colores: number[], detail: boolean, centro?: THREE.Vector3) {
  const p = new THREE.Group(); const m = geos.map((g, i) => { const x = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ name: ["mat_traje", "mat_visor", "mat_chaleco"][i], color: colores[i], roughness: 0.3 + i * 0.2, emissive: i === 1 ? 0x40ff80 : 0 })); x.position.set(i, i * 0.5, 0); x.rotation.y = i; p.add(x); return x; });
  return mergeByVertexPbr(m, new THREE.MeshStandardMaterial(), (s) => s.name === "mat_visor", detail, centro)!;
}
it.each([[true, undefined], [false, undefined], [true, new THREE.Vector3(0.3, 1, -0.2)]] as const)("igual con y sin molde (detalle %s)", (detail, centro) => {
  moldesActivos.on = true; const a = pieza([0x112233, 0x445566, 0x778899], detail, centro), b = pieza([0xff0000, 0x00ff00, 0x0000ff], detail, centro);
  moldesActivos.on = false; const c = pieza([0x112233, 0x445566, 0x778899], detail, centro), d = pieza([0xff0000, 0x00ff00, 0x0000ff], detail, centro); moldesActivos.on = true;
  expect(a.geometry.attributes.position).toBe(b.geometry.attributes.position); expect(a.geometry.attributes.color).not.toBe(b.geometry.attributes.color);
  for (const [x, y] of [[a, c], [b, d]]) { expect(x.position.toArray()).toEqual(y.position.toArray()); for (const k of Object.keys(y.geometry.attributes)) expect(Array.from(x.geometry.attributes[k].array), k).toEqual(Array.from(y.geometry.attributes[k].array)); }
  a.geometry.dispose(); expect(a.geometry.attributes.position).toBe(b.geometry.attributes.position);
});
