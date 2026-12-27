// Diseños de un mismo enemigo (`enemydesign.ts`): tres equipos por cuerpo, pegados al modelo y dentro del presupuesto.
import "./fakedom";
import * as THREE from "three";
import { afterEach, describe, expect, it } from "vitest";
import { conDisenos, eligeDiseno, forzarDiseno, ponDiseno, type Diseno } from "../src/game/enemydesign";
import { AS_IS, DETALLADOS, HUMANOID_FOR_KIND, humanoidSilhouette, type HumanoidShape } from "../src/game/enemymodels";
import { decalMesh, FOE_RANK, makeVariant } from "../src/game/enemyvariant";
import { buildHumanoid } from "./glb1612";

const tris = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.attributes.position.count) / 3;
const forma = (k: string) => (HUMANOID_FOR_KIND as Record<string, HumanoidShape>)[k];
/** El modelo de los tests no trae materiales: se le ponen los cuatro de siempre y el visor. */
const monta = (k: string) => { const b = buildHumanoid(forma(k)); let i = 0; b.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = new THREE.MeshStandardMaterial({ name: ["mat_traje", "mat_chaleco", "mat_oscuro", "mat_acento", "mat_visor"][i++ % 5] }); }); return b; };
const kinds = Object.keys(FOE_RANK).filter((k) => DETALLADOS.has(forma(k)) && !AS_IS.test(k));
afterEach(() => forzarDiseno(null));

describe("diseños de los enemigos", () => {
  it("salen los cuatro, y el de siempre no pasa de uno de cada tres", () => {
    const n = [0, 0, 0, 0]; for (let i = 0; i < 1000; i++) n[eligeDiseno(() => i / 1000)]++; expect(n.every((x) => x > 200)).toBe(true); expect(n[0]).toBeLessThan(334);
    forzarDiseno(2); expect(eligeDiseno()).toBe(2);
  });
  it("cada soldado, con cualquier diseño, cabe en 8.200 triángulos y enseña piezas nuevas", () => {
    for (const k of kinds) for (const d of [1, 2, 3] as Diseno[]) {
      const b = monta(k), v = makeVariant(k, () => 0.4)!; humanoidSilhouette(b.root, b.rig, k, v.dress.mochila); const L = ponDiseno(b.root, forma(k), d, true); expect(L.length, `${k} ${d}`).toBeGreaterThan(1);
      const extra = L.reduce((n, m) => n + tris(m.geometry), 0) + tris(decalMesh(v, `t|${k}|${d}`, b.rig.get("mov_torso")!)!.geometry); expect(8000 + extra, `${k} ${d}`).toBeLessThanOrEqual(8200);
      for (const m of L) expect(m.userData.zone, `${k} ${d} ${m.name}`).toBe(m.parent!.children.find((c) => (c as THREE.Mesh).isMesh && c !== m)!.userData.zone ?? "body");
    }
  });
  it("ninguna pieza flota: su caja se mete en la del hueso y no sobresale más de lo que mide una antena", () => {
    for (const k of kinds) for (const d of [1, 2, 3] as Diseno[]) { const b = monta(k); for (const m of ponDiseno(b.root, forma(k), d, true)) { const c = new THREE.Box3(); for (const h of m.parent!.children) if (h !== m && (h as THREE.Mesh).isMesh && !h.userData.diseno) { const g = (h as THREE.Mesh).geometry; g.computeBoundingBox(); h.updateMatrix(); c.union(g.boundingBox!.clone().applyMatrix4(h.matrix)); } m.geometry.computeBoundingBox(); const q = m.geometry.boundingBox!, todo = new THREE.Box3(); for (const h of m.parent!.children) if (h.userData.diseno) { (h as THREE.Mesh).geometry.computeBoundingBox(); todo.union((h as THREE.Mesh).geometry.boundingBox!); } expect(todo.intersectsBox(c), `${k} ${d} ${m.name}`).toBe(true); for (const e of ["x", "y", "z"] as const) { expect(q.max[e] - c.max[e], `${k} ${d} ${m.name} +${e}`).toBeLessThan(0.62); expect(c.min[e] - q.min[e], `${k} ${d} ${m.name} -${e}`).toBeLessThan(0.2); } } }
  });
  it("el de serie no cambia nada, y los que se quedan como están no tienen diseños", () => {
    const b = monta("basic"); expect(ponDiseno(b.root, forma("basic"), 0, true)).toEqual([]);
    expect(conDisenos("humanoide_granadero", true, false)).toBe(false); expect(conDisenos("roller", false, false)).toBe(false); expect(conDisenos("spider", false, false)).toBe(true);
  });
});
