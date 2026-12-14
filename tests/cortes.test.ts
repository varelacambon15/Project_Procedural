// Cortes en los cuerpos al matar (LISTA 5, encargo `sonnet/cortes`): cada tipo de muerte deja las piezas previstas.
// Sin navegador: se construyen los muñecos procedurales (el GLB no carga en Node y el respaldo es el mismo cuerpo con
// sus junturas) y se comprueba qué piezas se sueltan, el carbonizado y la caída tiesa del eléctrico.
import "./cortesdom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Dummy, KINDS } from "../src/game/dummies";

function make(): Dummy {
  const overlay = (document as unknown as { createElement: (t: string) => HTMLElement }).createElement("div");
  const d = new Dummy(KINDS.basic, "cortes", new THREE.Vector3(0, 0, 0), overlay, () => {});
  const scene = new THREE.Scene(); scene.add(d.group);
  d.damage(1e9, null, false, d.center); // (muerto por un golpe neutro: el corte lo decide el tipo de baja)
  return d;
}
const hidden = (d: Dummy, zone: string) => d.hitboxes.filter((m) => m.userData.zone === zone && !m.visible).length;

describe("cortes al matar (LISTA 5)", () => {
  it("cabeza: se separa y rueda (una pieza, el resto del cuerpo sigue entero)", () => {
    const d = make();
    d.deathCut("head", d.center, 1);
    expect(d.cutLog).toEqual(["head"]);
    expect(hidden(d, "head")).toBeGreaterThan(0);
    expect(hidden(d, "limb")).toBe(0);
  });

  it("explosión: parte en 2–3 pedazos por las junturas ya marcadas", () => {
    const a = make();
    a.deathCut("explosion", a.center, 1.1);
    expect(a.cutLog.length).toBe(2);
    const b = make();
    b.deathCut("explosion", b.center, 1.7);
    expect(b.cutLog.length).toBe(3);
  });

  it("fuego: carboniza (material oscuro) y luego se deshace por las junturas", () => {
    const d = make();
    d.deathCut("fire", d.center);
    expect(d.burned).toBe(true);
    let dark = 0;
    d.body.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mat = (m.material as THREE.MeshStandardMaterial);
      if (mat.color && mat.color.getHSL({ h: 0, s: 0, l: 0 }).l < 0.12) dark++;
    });
    expect(dark).toBeGreaterThan(0);
    expect(d.noRagdoll).toBe(true);
    d.cutTick(2.2); // (los cortes aplazados: brazos, piernas y cabeza)
    expect(d.cutLog.filter((k) => k === "limb").length).toBe(3);
    expect(d.cutLog).toContain("head");
  });

  it("electricidad: chispas y caída tiesa (sin cortes, sin ragdoll)", () => {
    const d = make();
    d.deathCut("shock", d.center);
    expect(d.cutLog).toEqual([]);
    expect(d.noRagdoll).toBe(true);
  });
});