// Ragdoll contra Rapier de verdad (encargo 70: «los ragdoll están raros y algunos atraviesan el suelo»).
// Cubre los arreglos: impulso heredado con tope y escalado por masa, nacimiento sin clavar el suelo (plataformas
// a otra altura), nada bajo el suelo tras 200 pasos con impulso fuerte, reposo en ≤ 2,5 s y piernas de una sola
// pieza (muñecos de peana del campo de tiro).
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Physics, STEP } from "../src/game/physics";
import { Ragdoll, planRagdoll, type HumanoidParts, type SegId } from "../src/game/ragdoll";

/** Muñeco con la misma estructura que los del juego (torso, cabeza, brazos con codo y piernas con rodilla). */
function makeHumanoid(y = 0, fusedLegs = false): HumanoidParts {
  const body = new THREE.Group();
  const mesh = (parent: THREE.Object3D, w: number, h: number, d: number, x: number, ly: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d)); m.position.set(x, ly, z); parent.add(m); return m;
  };
  mesh(body, 0.5, 0.7, 0.28, 0, 1.5 + y, 0);
  const head = [mesh(body, 0.26, 0.3, 0.26, 0, 2.13 + y, 0)];
  const arm = (x: number): [THREE.Object3D, THREE.Object3D] => {
    const sh = new THREE.Group(); sh.position.set(x, 1.86 + y, 0); body.add(sh);
    mesh(sh, 0.12, 0.35, 0.12, 0, -0.2, 0);
    const el = new THREE.Group(); el.position.set(0, -0.4, 0); sh.add(el);
    mesh(el, 0.1, 0.35, 0.1, 0, -0.18, 0);
    return [sh, el];
  };
  const leg = (x: number): [THREE.Object3D, THREE.Object3D] => {
    const hip = new THREE.Group(); hip.position.set(x, 1.27 + y, 0); body.add(hip);
    mesh(hip, 0.16, 0.55, 0.16, 0, -0.3, 0);
    const knee = new THREE.Group(); knee.position.set(0, -0.6, 0); hip.add(knee);
    mesh(knee, 0.13, 0.6, 0.13, 0, -0.32, 0);
    return [hip, knee];
  };
  // (muñeco de peana: cada pierna es una sola pieza fija, sin cadera ni rodilla)
  const fused = (x: number): [THREE.Object3D] => [mesh(body, 0.17, 1.25, 0.17, x, 0.675 + y, 0)];
  body.updateMatrixWorld(true);
  return {
    body, head,
    arms: [arm(-0.3), arm(0.3)],
    legs: fusedLegs ? [fused(-0.11), fused(0.11)] : [leg(-0.11), leg(0.11)],
    isSevered: () => false,
  };
}

const speed = (b: { linvel(): { x: number; y: number; z: number } }) => { const l = b.linvel(); return Math.hypot(l.x, l.y, l.z); };
const run = (ph: Physics, r: Ragdoll, n: number) => {
  for (let i = 0; i < n; i++) { ph.update(STEP, () => { r.guard(); r.limitCones(); r.settle(); }); r.sync(STEP); }
};

describe("ragdoll: suelo, impulsos y reposo (encargo 70)", () => {
  it("plan: las piernas de una sola pieza entran como muslo, sin rodilla y sin duplicar objetos", () => {
    const plan = planRagdoll(new Set<SegId>(["torso", "head", "thighL", "thighR"]), new Set());
    expect([...plan.segs].sort()).toEqual(["head", "thighL", "thighR", "torso"]);
    expect(plan.joints.map((j) => j.child).sort()).toEqual(["head", "thighL", "thighR"]);
    for (const j of plan.joints) expect(j.child).not.toMatch(/shin|fore/);
  });

  it("impulso fuerte: se topea, nadie acaba bajo el suelo en 200 pasos y todo queda quieto", async () => {
    const ph = new Physics(await Physics.load()); ph.addGround(0);
    // (40 m/s heredados del impacto: el ragdoll los topea a KICK_MAX; antes, las piezas ligeras salían disparadas)
    const r = new Ragdoll(ph, new THREE.Scene(), makeHumanoid(), new THREE.Vector3(40, 5, 0), null, () => 0);
    for (const b of r.bodies) expect(speed(b)).toBeLessThanOrEqual(4.6);
    run(ph, r, 200);
    for (const b of r.bottoms()) expect(b.y).toBeGreaterThan(-0.05); // ningún segmento bajo el suelo
    for (const b of r.bodies) expect(speed(b)).toBeLessThan(0.25); // ni flotando ni rebotando para siempre
  });

  it("plataforma a otra altura: nace sin clavarla (aunque los pies interpenetren) y no la atraviesa", async () => {
    const ph = new Physics(await Physics.load()); ph.addGround(0);
    ph.addStaticBox({ x: 0, y: 0.6, z: 0 }, { x: 3.5, y: 0.6, z: 3.5 }); // (cara superior en y = 1,2; amplia, para que la caída no se vaya por el borde)
    const groundAt = (_x: number, _z: number, maxY: number) => (1.2 <= maxY ? 1.2 : 0);
    // pies en y = 1,1: nace 10 cm clavado en la plataforma
    const r = new Ragdoll(ph, new THREE.Scene(), makeHumanoid(1.05), new THREE.Vector3(0.5, 0, 0), null, groundAt);
    for (const b of r.bottoms()) expect(b.y).toBeGreaterThanOrEqual(1.15);
    run(ph, r, 200);
    for (const b of r.bottoms()) expect(b.y).toBeGreaterThan(1.15); // no atraviesa la plataforma
  });

  it("con piernas de una sola pieza (muñeco de peana) también cae sin clavar el suelo", async () => {
    const ph = new Physics(await Physics.load()); ph.addGround(0);
    const r = new Ragdoll(ph, new THREE.Scene(), makeHumanoid(0, true), new THREE.Vector3(25, 0, 0), null, () => 0);
    run(ph, r, 200);
    for (const b of r.bottoms()) expect(b.y).toBeGreaterThan(-0.05);
    for (const b of r.bodies) expect(speed(b)).toBeLessThan(0.25);
  });

  it("se queda quieto (y dormido) en ≤ 2,5 s", async () => {
    const ph = new Physics(await Physics.load()); ph.addGround(0);
    const r = new Ragdoll(ph, new THREE.Scene(), makeHumanoid(), new THREE.Vector3(1.2, 0, 0), null, () => 0);
    let restT = Infinity;
    for (let i = 0; i < 150; i++) {
      ph.update(STEP, () => { r.limitCones(); r.settle(); }); r.sync(STEP);
      if (restT === Infinity && Math.max(...r.bodies.map(speed)) < 0.15) restT = (i + 1) * STEP;
    }
    expect(restT).toBeLessThanOrEqual(2.5);
    expect(Math.max(...r.bodies.map(speed))).toBeLessThan(0.15);
    expect(r.bodies.some((b) => b.isSleeping())).toBe(true);
  });
});

describe("ragdoll: si una articulación falla, se deshace y el enemigo no desaparece", () => {
  it("devuelve las piezas a su sitio, sin pivotes sueltos ni cuerpos vivos, y relanza el error", async () => {
    const ph = new Physics(await Physics.load()); ph.addGround(0);
    const scene = new THREE.Scene(), holder = new THREE.Group(), parts = makeHumanoid(); holder.add(parts.body); // (como en el juego, el cuerpo cuelga de un padre)
    const placed = () => { const out: [THREE.Object3D, THREE.Object3D | null][] = []; parts.body.traverse((o) => out.push([o, o.parent])); return out; };
    const before = placed(), bodies0 = ph.world.bodies.len();
    ph.spherical = () => { throw new Error("expected instance of j"); };
    expect(() => new Ragdoll(ph, scene, parts, new THREE.Vector3(2, 0.1, 0), null, () => 0)).toThrow("expected instance");
    expect(scene.children.length).toBe(0); // (sin pivotes sueltos)
    expect(ph.world.bodies.len()).toBe(bodies0);
    for (const [o, p] of before) { expect(o.parent).toBe(p); expect(o.visible).toBe(true); }
  });
});