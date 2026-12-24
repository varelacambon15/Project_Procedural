import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { mergeByVertexPbr } from "../src/game/vcmerge";
import { CABLE_TOP, clipGeometry, cyborg, montaje } from "../src/game/props/cyborg";

// (aquí el modelo del soldado no se carga: se comprueba el cuerpo; las placas se suman al llegar el GLB)
describe("cyborgs a medio montar de los tanques del laboratorio", () => {
  const all = [0, 1, 2].map(cyborg), geos = (g: THREE.Group) => g.children.map((o) => (o as THREE.Mesh).geometry), tris = (g: THREE.Group) => geos(g).reduce((n, q) => n + q.attributes.position.count / 3, 0);
  it("dos mallas por cuerpo, dentro de su presupuesto y con datos válidos", () => {
    for (const g of all) { expect(g.children.length).toBe(2); expect(tris(g)).toBeLessThanOrEqual(15500); expect(tris(g)).toBeGreaterThan(5000); for (const q of geos(g)) for (const k of ["position", "normal", "color"]) expect((q.attributes[k].array as Float32Array).every(Number.isFinite)).toBe(true); }
  });
  it("caben en el tanque (0,8 m de radio, de la base a la tapa) y los tres son distintos", () => {
    const b = all.map((g) => { g.updateMatrixWorld(true); const v = new THREE.Vector3(), o = new THREE.Box3(); let r = 0; for (const m of g.children as THREE.Mesh[]) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); r = Math.max(r, Math.hypot(v.x, v.z)); o.expandByPoint(v); } } expect(r).toBeLessThan(0.78); return o; });
    for (const o of b) { expect(o.min.y).toBeGreaterThan(-0.06); expect(o.max.y).toBeLessThan(CABLE_TOP + 0.03); }
    expect(new Set(all.map(tris)).size).toBe(3); expect(b[1].min.y).toBeGreaterThan(0.2); // (el abierto en canal no tiene piernas)
  });
  it("comparten geometría entre partidas y el corte deja solo el lado pedido", () => {
    for (const i of [0, 1, 2]) geos(cyborg(i)).forEach((q, k) => expect(q).toBe(geos(all[i])[k]));
    const c = clipGeometry(new THREE.BoxGeometry(1, 1, 1), [new THREE.Plane(new THREE.Vector3(1, 0, 0), 0)]); c.computeBoundingBox(); expect(c.boundingBox!.min.x).toBeCloseTo(0); expect(c.boundingBox!.max.x).toBeCloseTo(0.5);
  });
  it("con el soldado comprimido (normales en bytes, como en los GLB del juego) las placas se funden sin fallar", () => {
    const root = new THREE.Group();
    for (const n of ["pelvis", "mov_torso", "mov_muslo_izq", "pieza_casco_pesado"]) {
      const p = new THREE.Group(), g = new THREE.BoxGeometry(0.3, 0.5, 0.3), N = g.attributes.normal; p.name = n; p.position.y = 1.2;
      g.setAttribute("normal", new THREE.BufferAttribute(Int8Array.from(N.array as Float32Array, (v) => Math.round(v * 127)), 3, true));
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ name: "mat_traje" })); m.name = `${n}_malla`; p.add(m); root.add(p);
    }
    for (const i of [0, 1, 2]) { const q = montaje(i, root); expect(q.armor.attributes.normal.array).toBeInstanceOf(Float32Array); expect(q.armor.attributes.position.count).toBeGreaterThan(100); }
  });
});

// (24/12: los soldados comprimidos traen las normales en 8 bits; al fundirlos con piezas en decimales salía `null` y el nivel no cargaba)
it("se funden piezas con normales comprimidas y sin comprimir", () => {
  const p = new THREE.Group(), a = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), b = a.clone(), n = a.attributes.normal, c = new Int8Array(n.count * 4);
  for (let i = 0; i < n.count; i++) for (let k = 0; k < 3; k++) c[i * 4 + k] = Math.round(n.getComponent(i, k) * 127);
  b.setAttribute("normal", new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(c, 4), 3, 0, true)); const m = [a, b].map((g) => new THREE.Mesh(g, new THREE.MeshStandardMaterial())); p.add(...m);
  const f = mergeByVertexPbr(m, new THREE.MeshStandardMaterial(), undefined, true)!; expect(f).not.toBeNull(); const q = f.geometry.attributes.normal; for (let i = 0; i < n.count; i++) expect(q.getX(i + n.count)).toBeCloseTo(q.getX(i), 2);
});
