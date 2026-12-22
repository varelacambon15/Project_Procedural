// E21: cortar, desmembrar, carbonizar y desintegrar un cadáver que YA está en ragdoll (física activa).
// Monta un muñeco procedural de verdad, lo mata y le engancha un Ragdoll de Rapier como hace `PhysicsLayer`.
import "./cortesdom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Physics, STEP } from "../src/game/physics";
import { Ragdoll } from "../src/game/ragdoll";
import { Dummy, KINDS } from "../src/game/dummies";

async function corpse() {
  const ph = new Physics(await Physics.load()); ph.addGround(0);
  const scene = new THREE.Scene();
  const overlay = document.createElement("div") as unknown as HTMLElement;
  const d = new Dummy(KINDS.basic, "ragdollcut", new THREE.Vector3(0, 0, 0), overlay, () => {});
  scene.add(d.group);
  const base = ph.world.bodies.len();
  d.damage(1e9, null, false, d.center.clone()); // (muerto neutro: sin corte al morir)
  const parts = d.ragdollParts()!;
  const r = new Ragdoll(ph, scene, parts, new THREE.Vector3(0.8, 0.1, 0.2), null, () => 0);
  d.ragdolled = true; d.physRagdoll = r;
  for (let i = 0; i < 90; i++) { ph.update(STEP, () => { r.guard(); r.limitCones(); r.settle(); }); r.sync(STEP); }
  scene.updateMatrixWorld(true);
  return { ph, scene, d, r, parts, base };
}

const worldPos = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());

describe("E21: cortar un cadáver que ya es ragdoll", () => {
  it("corte por plano: oculta la mitad alta, deja recortada la baja y retira los segmentos sin malla visible", async () => {
    const { d, r } = await corpse();
    const head = d.hitboxes.find((h) => h.userData.zone === "head" && h.visible)!;
    expect(head).toBeTruthy();
    const torso = r.torso()!;
    const tPos = new THREE.Vector3(torso.x, torso.y, torso.z);
    const n = worldPos(head).sub(tPos).setY(0); if (n.lengthSq() < 1e-4) n.set(0, 0, 1); n.normalize();
    const origin = tPos.clone().lerp(worldPos(head), 0.45);
    const visible0 = d.hitboxes.filter((h) => h.visible).length;
    const ids0 = r.ids().length;
    const ok = d.slice(origin, n, new THREE.Vector3(-n.z, 0, n.x).multiplyScalar(2));
    expect(ok).toBe(true);
    // (la mitad alta desaparece: hay mallas ocultas y el plano con su tapa está aplicado a las que quedan)
    expect(d.hitboxes.filter((h) => h.visible).length).toBeLessThan(visible0);
    let caps = 0;
    for (const p of r.pivots()) p.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return;
      if (m.userData.sliceCap && m.visible) { caps++; const cl = (m.material as THREE.Material).clippingPlanes; expect(cl && cl.length).toBe(2); }
    });
    expect(caps).toBeGreaterThan(0);
    // (ningún segmento fantasma: los que perdieron todas sus mallas propias salen del ragdoll y se ocultan)
    for (const id of r.ids()) expect(r.hasVisibleOwn(id)).toBe(true);
    expect(r.ids().length).toBeLessThanOrEqual(ids0);
    expect(r.hasVisibleOwn("head")).toBe(false);
    expect(d.hitboxes.filter((h) => h.userData.zone === "head" && h.visible).length).toBe(0);
  });

  it("decapitar y desmembrar después de muerto: desprende el segmento físico, sin dejar el cuerpo fantasma", async () => {
    const { ph, d, r, base } = await corpse();
    const bodies0 = ph.world.bodies.len();
    const head = d.hitboxes.find((h) => h.userData.zone === "head" && h.visible)!;
    d.deathCut("head", worldPos(head), 1);
    expect(d.cutLog).toContain("head");
    expect(r.ids()).not.toContain("head");
    expect(ph.world.bodies.len()).toBe(bodies0 - 1);
    expect(r.segAt(head)).toBeNull();
    expect(d.hitboxes.filter((h) => h.userData.zone === "head" && h.visible).length).toBe(0);
    // (explosión sobre el cadáver ya en ragdoll: arranca 2 piezas más y quita sus cuerpos)
    d.deathCut("explosion", worldPos(r.pivots()[0]), 1.1);
    expect(d.cutLog.filter((k) => k === "piece").length).toBe(2);
    expect(ph.world.bodies.len()).toBeLessThan(bodies0 - 1);
    expect(r.ids().length).toBeLessThan(8);
    for (const id of r.ids()) expect(r.hasVisibleOwn(id)).toBe(true);
    expect(base).toBe(1);
  });

  it("fuego en ragdoll: carboniza todas las piezas y los cortes aplazados apuntan al torso físico", async () => {
    const { d, r } = await corpse();
    d.deathCut("fire", d.center.clone());
    expect(d.burned).toBe(true);
    let dark = 0;
    for (const p of r.pivots()) p.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const mat = m.material as THREE.MeshStandardMaterial; if (mat.color && mat.color.getHSL({ h: 0, s: 0, l: 0 }).l < 0.12) dark++; });
    expect(dark).toBeGreaterThan(0);
    d.cutTick(2.2);
    expect(d.cutLog.filter((k) => k === "limb").length).toBe(3);
    expect(d.cutLog).toContain("head");
    expect(r.ids()).not.toContain("head");
  });

  it("derezz en ragdoll: oculta todas las mallas, retira todos los cuerpos y no deja pivotes en la escena", async () => {
    const { ph, d, r, base } = await corpse();
    const pivots = r.pivots();
    d.derezz(new THREE.Vector3(0, 1, 0), 1.2);
    expect(r.ids().length).toBe(0);
    expect(ph.world.bodies.len()).toBe(base);
    for (const p of pivots) expect(p.parent).toBeNull();
    for (const h of d.hitboxes) expect(h.visible).toBe(false);
    expect(d.noRagdoll).toBe(true);
  });

  it("al reaparecer se restauran las piezas desprendidas y la jerarquía original del cuerpo", async () => {
    const { d, r, parts } = await corpse();
    d.derezz(new THREE.Vector3(0, 1, 0), 1.2);
    expect(d.hitboxes.some((h) => h.visible)).toBe(false);
    expect(parts.body.parent).toBe(d.group);
    const cam = new THREE.PerspectiveCamera(); cam.updateMatrixWorld(true);
    d.update(5, cam, 800, 600); // (deadT > 4,8 y respawn = true)
    expect(d.alive).toBe(true);
    expect(d.ragdolled).toBe(false);
    expect(d.physRagdoll).toBeNull();
    expect(d.hitboxes.every((h) => h.visible)).toBe(true);
    expect(r.ids().length).toBe(0);
  });
});
