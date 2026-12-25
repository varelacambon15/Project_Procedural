// Ragdoll contra Rapier de verdad (encargo 70: «los ragdoll están raros y algunos atraviesan el suelo»).
// Cubre los arreglos: impulso heredado con tope y escalado por masa, nacimiento sin clavar el suelo (plataformas
// a otra altura), nada bajo el suelo tras 200 pasos con impulso fuerte, reposo en ≤ 2,5 s y piernas de una sola
// pieza (muñecos de peana del campo de tiro).
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Physics, STEP } from "../src/game/physics";
import { Ragdoll, planRagdoll, type HumanoidParts, type SegId } from "../src/game/ragdoll";

/** Muñeco con la misma estructura que los del juego (torso, cabeza, brazos con codo y piernas con rodilla). */
function makeHumanoid(y = 0, fusedLegs = false, scale = 1): HumanoidParts {
  const body = new THREE.Group(); body.scale.setScalar(scale);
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

/** Humanoide pesado con las cajas reales del GLB «large» (escala 1,4 incluida): torso ancho/profundo y antebrazo derecho enorme. */
function makeHeavy(): HumanoidParts {
  const body = new THREE.Group();
  const box = (parent: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d)); m.position.set(x, y, z); parent.add(m); return m;
  };
  box(body, 1.10, 1.004, 0.838, 0, 1.70, -0.07);
  const headG = new THREE.Group(); headG.position.set(0, 2.11, 0); body.add(headG);
  box(headG, 0.414, 0.513, 0.448, 0, 0.23, -0.11);
  const arm = (s: number, w: number, h: number, d: number, lx: number, ly: number, lz: number) => {
    const sh = new THREE.Group(); sh.position.set(0.37 * s, 2.01, 0); body.add(sh);
    box(sh, 0.359, 0.574, 0.323, 0.06 * s, -0.16, -0.10);
    const el = new THREE.Group(); el.position.set(0.05 * s, -0.43, 0.06); sh.add(el);
    box(el, w, h, d, lx, ly, lz);
    return [sh, el] as [THREE.Object3D, THREE.Object3D];
  };
  const leg = (s: number): [THREE.Object3D, THREE.Object3D] => {
    const hip = new THREE.Group(); hip.position.set(0.15 * s, 1.27, 0); body.add(hip);
    box(hip, 0.368, 0.621, 0.350, 0.01 * s, -0.19, -0.09);
    const knee = new THREE.Group(); knee.position.set(0.02 * s, -0.50, 0.05); hip.add(knee);
    box(knee, 0.274, 0.782, 0.504, 0.01 * s, -0.38, -0.13);
    return [hip, knee];
  };
  body.updateMatrixWorld(true);
  // (antebrazo derecho: caja de 1,41 m de fondo por el arma; izquierdo: 0,526 m)
  return {
    body, head: [headG],
    arms: [
      arm(-1, 0.282, 0.616, 0.526, -0.04, -0.25, -0.39),
      arm(1, 0.276, 0.776, 1.411, 0.04, -0.34, -0.69),
    ],
    legs: [leg(-1), leg(1)],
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

  it("enemigo grande: cae de espaldas (no se queda sentado) y reposa en ≤ 2,5 s", async () => {
    const ph = new Physics(await Physics.load()); ph.addGround(0);
    type Body = { rotation(): { x: number; y: number; z: number; w: number }; translation(): { x: number; y: number; z: number } };
    const seg = (r: Ragdoll, id: SegId) => (r as unknown as { segs: Map<SegId, { body: Body }> }).segs.get(id)!.body;
    // (disparo desde delante: empuje hacia -Z; escalas y golpes flojos y fuertes como los del «large» y jefes)
    for (const [scale, v] of [[1.4, 1.2], [1.4, 2.08], [2.0, 1.2], [2.4, 1.2]] as const) {
      const r = new Ragdoll(ph, new THREE.Scene(), makeHumanoid(0, false, scale), new THREE.Vector3(0, 0.12, -v), null, () => 0);
      let restT = Infinity;
      for (let i = 0; i < 180; i++) {
        ph.update(STEP, () => { r.guard(); r.limitCones(); r.settle(); }); r.sync(STEP);
        if (restT === Infinity && Math.max(...r.bodies.map(speed)) < 0.15 && r.age > 0.6) restT = r.age;
      }
      const t = seg(r, "torso"), h = seg(r, "head"), f = seg(r, "shinL");
      const q = t.rotation(), up = new THREE.Vector3(0, 1, 0).applyQuaternion(new THREE.Quaternion(q.x, q.y, q.z, q.w));
      const tt = t.translation(), ht = h.translation(), ft = f.translation();
      expect(up.z, `escala ${scale} v ${v}: tumbado boca arriba hacia -Z`).toBeLessThan(-0.7);
      expect(Math.abs(up.y), `escala ${scale} v ${v}: sin quedar sentado`).toBeLessThan(0.45);
      expect(ht.z, `escala ${scale} v ${v}: cabeza más adelante que el torso`).toBeLessThan(tt.z - 0.4);
      expect(tt.z, `escala ${scale} v ${v}: el torso avanza con la caída`).toBeLessThan(-0.9);
      expect(ft.z, `escala ${scale} v ${v}: pies cerca del origen`).toBeGreaterThan(tt.z + 0.6);
      for (const b of r.bottoms()) expect(b.y, `escala ${scale} v ${v}: ${b.id} bajo el suelo`).toBeGreaterThan(-0.05);
      expect(restT, `escala ${scale} v ${v}: reposa`).toBeLessThanOrEqual(2.5);
    }
  });

  it("enemigo grande del GLB: el torso ancho/profundo también vuelca de espaldas (no se queda sentado)", async () => {
    const ph = new Physics(await Physics.load()); ph.addGround(0);
    type Body = { rotation(): { x: number; y: number; z: number; w: number }; translation(): { x: number; y: number; z: number } };
    const seg = (r: Ragdoll, id: SegId) => (r as unknown as { segs: Map<SegId, { body: Body }> }).segs.get(id)!.body;
    const r = new Ragdoll(ph, new THREE.Scene(), makeHeavy(), new THREE.Vector3(0, 0.12, -2.08), null, () => 0);
    let restT = Infinity;
    for (let i = 0; i < 180; i++) {
      ph.update(STEP, () => { r.guard(); r.limitCones(); r.settle(); }); r.sync(STEP);
      if (restT === Infinity && Math.max(...r.bodies.map(speed)) < 0.15 && r.age > 0.6) restT = r.age;
    }
    const t = seg(r, "torso"), h = seg(r, "head"), f = seg(r, "shinL");
    const q = t.rotation(), up = new THREE.Vector3(0, 1, 0).applyQuaternion(new THREE.Quaternion(q.x, q.y, q.z, q.w));
    const tt = t.translation(), ht = h.translation(), ft = f.translation();
    expect(up.z, "tumbado boca arriba hacia -Z").toBeLessThan(-0.7);
    expect(Math.abs(up.y), "sin quedar sentado").toBeLessThan(0.45);
    expect(ht.z, "cabeza por delante del torso").toBeLessThan(tt.z - 0.4);
    expect(tt.z, "el torso avanza con la caída").toBeLessThan(-0.9);
    expect(ft.z, "los pies quedan atrás").toBeGreaterThan(tt.z + 0.3);
    expect(restT, "reposa").toBeLessThanOrEqual(2.5);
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

describe("ragdoll: jefes de proporciones estiradas, lejos del origen", () => {
  it("con otra escala en cada eje y a 650 m, cada pieza nace donde se dibuja y el cuerpo cae al suelo", async () => {
    const ph = new Physics(await Physics.load()); ph.addGround(0);
    const parts = makeHumanoid(), nivel = new THREE.Group(); nivel.position.set(654, 0, 92); nivel.add(parts.body); parts.body.scale.set(2.9, 2.4, 2.6);
    for (const [k, a] of parts.arms.entries()) { a[0].rotation.set(-0.9, 0.4, k ? 0.5 : -0.5); a[1].rotation.set(-1.1, 0, 0.3); } // (empuñando el arma: giro + estirón)
    nivel.updateMatrixWorld(true);
    const centro = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()), quiere = centro(parts.arms[1][1]), torso = centro(parts.body).y;
    const r = new Ragdoll(ph, new THREE.Scene(), parts, new THREE.Vector3(1.2, 0.12, 0), null, () => 0);
    const seg = (id: SegId) => (r as unknown as { segs: Map<SegId, { body: { translation(): { x: number; y: number; z: number } } }> }).segs.get(id)!.body.translation();
    const f = seg("foreR"); expect(quiere.distanceTo(new THREE.Vector3(f.x, f.y, f.z))).toBeLessThan(0.6);
    let alto = 0; for (let i = 0; i < 150; i++) { ph.update(STEP, () => { r.guard(); r.limitCones(); r.settle(); }); r.sync(STEP); alto = Math.max(alto, seg("torso").y); }
    expect(alto).toBeLessThan(torso + 1.6); expect(seg("torso").y).toBeLessThan(torso * 0.75);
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
describe("ragdoll: trozos y desprendimiento para cortar cadáveres (E21)", () => {
  it("chunkOf copia solo lo visible con materiales propios sin planos de recorte; detach quita cuerpos y dispose no resucita", async () => {
    const ph = new Physics(await Physics.load()); ph.addGround(0);
    const scene = new THREE.Scene(), holder = new THREE.Group(), parts = makeHumanoid(); holder.add(parts.body); scene.add(holder);
    const r = new Ragdoll(ph, scene, parts, new THREE.Vector3(1, 0, 0), null, () => 0);
    run(ph, r, 3);
    expect(r.ids().length).toBe(10);
    const [shoulder, elbow] = parts.arms[0];
    const armMesh = shoulder.children.find((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh;
    const foreMesh = elbow.children.find((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh;
    (armMesh.material as THREE.MeshStandardMaterial).clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)];
    // (trozo de brazo+antebrazo: dos mallas, materiales clonados sin el recorte del cadáver)
    const ch = r.chunkOf(["armL", "foreL"]);
    expect(ch.children.length).toBe(2);
    for (const c of ch.children) {
      const mats = ([] as THREE.Material[]).concat((c as THREE.Mesh).material);
      expect(mats.some((m) => m === armMesh.material)).toBe(false);
      for (const m of mats) expect(m.clippingPlanes).toBeNull();
    }
    // (una malla hija oculta no cuenta como malla propia visible; la del segmento sí)
    foreMesh.visible = false;
    expect(r.hasVisibleOwn("foreL")).toBe(false);
    expect(r.hasVisibleOwn("armL")).toBe(true);
    expect(r.segAt(elbow)).toBe("foreL");
    foreMesh.visible = true;
    expect(r.segAt(armMesh)).toBe("armL");
    // (rama: brazo y antebrazo son la misma extremidad; cabeza y muslo son ramas propias)
    expect(r.limbRoot("foreL")).toBe("armL");
    expect(r.limbRoot("shinR")).toBe("thighR");
    expect(r.limbRoot("head")).toBe("head");
    // (desprender brazo con antebrazo: fuera cuerpos, pivotes y articulaciones; nodos devueltos a su padre original)
    const bodies0 = ph.world.bodies.len(), kids0 = scene.children.length;
    const roots = r.detach("armL", true);
    expect(r.ids()).not.toContain("armL"); expect(r.ids()).not.toContain("foreL");
    expect(ph.world.bodies.len()).toBe(bodies0 - 2);
    expect(scene.children.length).toBe(kids0 - 2);
    expect(roots).toEqual(expect.arrayContaining([shoulder, elbow]));
    expect(shoulder.parent).toBe(parts.body); expect(elbow.parent).toBe(shoulder);
    for (const o of roots) expect(o.visible).toBe(false);
    expect(r.segAt(armMesh)).toBeNull();
    expect(r.ids().length).toBe(8);
    // (dispose del resto no toca lo ya desprendido ni lo vuelve visible)
    r.dispose();
    for (const o of roots) expect(o.visible).toBe(false);
    expect(ph.world.bodies.len()).toBe(1); // (solo el suelo; los 8 cuerpos restantes se retiran)
    expect(scene.children.length).toBe(1); // (solo el holder)
  });
});
