// Martillo de los revólveres de acción simple: se separa del cajón con el modelo real y se mueve al amartillar.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { MARTILLO, martilloEn, separarMartillo } from "../src/game/hammer";
// @ts-expect-error utilidad de herramientas sin tipos
import { leerGLB } from "../tools/lib/glb-general.mjs";

const manifest = JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as { weapons: { id: string; type: string; action?: string; modular?: boolean; excluded?: boolean }[] };
async function cajon(id: string) {
  const g = await leerGLB(readFileSync(new URL(`../assets/weapons/kit39/${id}.glb`, import.meta.url))), o = new THREE.Group();
  for (const m of g.mallas as { name: string; P: Float64Array; T: ArrayLike<number> }[]) { if (m.name !== "receiver") continue; const b = new THREE.BufferGeometry(); b.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(m.P), 3)); b.setIndex(Array.from(m.T)); o.add(new THREE.Mesh(b, new THREE.MeshStandardMaterial())); }
  return o;
}
const cuenta = (o: THREE.Object3D) => { let n = 0; o.traverse((m) => { const g = (m as THREE.Mesh).geometry; if (g) n += (g.index ? g.index.count : g.attributes.position.count) / 3; }); return n; };

describe("martillo de acción simple", () => {
  it("todo revólver de acción simple del pool tiene su martillo medido", () => {
    for (const w of manifest.weapons) if (w.type === "revolver" && w.modular && !w.excluded && w.action === "revolver_simple") expect(MARTILLO[w.id], w.id).toBeTruthy();
  });
  for (const id of Object.keys(MARTILLO)) it(`${id}: se separa entero, sin perder triángulos ni moverse en reposo`, async () => {
    const c = await cajon(id), antes = cuenta(c), caja = new THREE.Box3().setFromObject(c), piv = separarMartillo(c, id)!;
    expect(piv).toBeTruthy(); expect(cuenta(c)).toBe(antes);
    expect(cuenta(piv)).toBeGreaterThan(100); expect(cuenta(piv)).toBeLessThan(antes * 0.2);
    const d = new THREE.Box3().setFromObject(c); expect(d.min.distanceTo(caja.min) + d.max.distanceTo(caja.max)).toBeLessThan(1e-4);
    const x0 = new THREE.Box3().setFromObject(piv).min.x; piv.rotation.z = 0.6; expect(new THREE.Box3().setFromObject(piv).min.x).toBeLessThan(x0 - 0.004); // (va hacia atrás)
    expect(separarMartillo(c, id)).toBe(piv); // (no se separa dos veces)
  });
  it("cae al disparar y acaba montado", () => { expect(martilloEn(0.05)).toBe(0); expect(martilloEn(0.45)).toBeGreaterThan(0.3); expect(martilloEn(0.7)).toBe(1); expect(martilloEn(null)).toBe(1); });
});
