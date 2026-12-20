// E09 (19/12): feedback de impacto en los enemigos, torreta enemiga clavada a su base y muertos que se quedan
// suspendidos durante la parada del tiempo. Lógica pura + Rapier de verdad para los ragdolls; sin navegador.
import "./cortesdom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Dummy, IMPACT, KINDS, impactKnock } from "../src/game/dummies";
import { Physics, STEP } from "../src/game/physics";
import { Ragdoll, type HumanoidParts } from "../src/game/ragdoll";
import { bodyDt } from "../src/game/physworld";
import { TIME_STOP } from "../src/game/audio";

const overlay = () => (document as unknown as { createElement: (t: string) => HTMLElement }).createElement("div");
function make(key: keyof typeof KINDS, x = 0): Dummy {
  const d = new Dummy({ ...KINDS[key] }, `e09-${key}`, new THREE.Vector3(x, 0, 0), overlay(), () => {});
  new THREE.Scene().add(d.group);
  return d;
}
const step = (d: Dummy, n: number, dt = 1 / 60) => { const cam = new THREE.PerspectiveCamera(); for (let i = 0; i < n; i++) d.update(dt, cam, 800, 600); };

describe("feedback de impacto (E09)", () => {
  it("retroceso: 7 cm un tiro de 30, 13 cm uno de 60 (antes 4 y 9 cm) y nada en los fijos", () => {
    const gone = (v: number) => v / 9; // (la velocidad se frena con exp(-9 t): recorre v/9 m)
    expect(gone(impactKnock(30, false, 1))).toBeCloseTo(0.067, 2);
    expect(gone(impactKnock(60, false, 1))).toBeCloseTo(0.133, 2);
    expect(gone(impactKnock(60, false, 1))).toBeGreaterThan(1.4 * gone(0.5 * 0.8)); // (antes: 0,8 m/s como mucho en un tiro suave)
    expect(impactKnock(200, false, 1)).toBe(IMPACT.knock); // (tope: no crece sin límite con el daño)
    expect(impactKnock(30, true, 1)).toBeGreaterThan(impactKnock(30, false, 1) * 1.9); // (golpe fuerte: el doble)
    expect(impactKnock(120, true, 1.96)).toBeCloseTo(IMPACT.knockBig / 1.96, 6); // (los grandes pesan más)
    expect(impactKnock(120, true, 1, true)).toBe(0);
  });
  it("inclinación: los tres valores suben respecto a los de antes (2,4 / 1,8 / 1,2) y la cabeza va primero", () => {
    expect(IMPACT.flinch.head).toBeGreaterThan(2.4);
    expect(IMPACT.flinch.body).toBeGreaterThan(1.8);
    expect(IMPACT.flinch.limb).toBeGreaterThanOrEqual(1.2 * 1.25);
    expect(IMPACT.flinch.head).toBeLessThan(2.4 * 1.35); // (pero sin pasarse: el cuerpo no se dobla en cada tiro)
    expect(IMPACT.flinch.head).toBeGreaterThan(IMPACT.flinch.body);
  });
  it("sonido del cuerpo a cuerpo: metal en blindaje, escudo y robots; carne en un soldado sin chaleco", () => {
    expect(make("basic").impactSound("body")).toBe("body");
    expect(make("basic").impactSound("head")).toBe("head");
    expect(make("sturdy").impactSound("body")).toBe("metal");
    expect(make("guardian").impactSound("shield")).toBe("metal");
    expect(make("turret").impactSound("body")).toBe("metal");
  });
});

describe("torreta enemiga (E09): no se desplaza ni atraviesa paredes", () => {
  const dir = new THREE.Vector3(1, 0, 0);
  const shoot = (d: Dummy, n: number) => { for (let i = 0; i < n; i++) { d.react("body", d.center, dir, 25, false, false); step(d, 6); } };
  it("un soldado sigue retrocediendo con los disparos (el feedback no se ha quitado)", () => {
    const d = make("basic", 2); shoot(d, 10); step(d, 30);
    expect(d.group.position.x - 2).toBeGreaterThan(0.3);
  });
  it("la torreta no retrocede con 20 disparos seguidos", () => {
    const d = make("turret"); shoot(d, 20); step(d, 30);
    expect(d.group.position.x).toBe(0); expect(d.group.position.z).toBe(0);
  });
  it("explosiones, vórtices y empujes de otras armas no la mueven; si algo la desplaza, vuelve a su base", () => {
    const d = make("turret");
    d.push(dir, 1); d.drag(new THREE.Vector3(5, 0, 0), 2); step(d, 10);
    expect(d.group.position.x).toBe(0);
    d.group.position.set(1.5, 0, -2); // (un efecto que escribe la posición a mano)
    step(d, 1);
    expect(d.group.position.x).toBe(0); expect(d.group.position.z).toBe(0);
  });
  it("sigue en pie, entera y con sus zonas de impacto (cuerpo y núcleo débil)", () => {
    const d = make("turret");
    const zones = d.hitboxes.map((m) => m.userData.zone);
    expect(zones.filter((z) => z === "head").length).toBeGreaterThan(0);
    expect(zones.filter((z) => z === "body").length).toBeGreaterThan(8);
    expect(d.group.position.y).toBe(0);
    // (las tres zapatas tocan el suelo y nada queda por debajo; la altura total no cambia: 1,9 m)
    d.group.updateMatrixWorld(true);
    const feet = d.hitboxes.filter((m) => m.userData.zone === "limb" && (m.geometry as THREE.BoxGeometry).parameters.width === 0.2);
    expect(feet.length).toBe(3);
    const ys = feet.map((m) => { const b = new THREE.Box3().setFromObject(m); return [b.min.y, b.max.y]; });
    for (const [lo, hi] of ys) { expect(lo).toBeGreaterThanOrEqual(0); expect(hi).toBeLessThan(0.1); }
    const all = new THREE.Box3().setFromObject(d.group);
    expect(all.min.y).toBeGreaterThanOrEqual(-0.001); expect(all.max.y).toBeGreaterThan(1.6); expect(all.max.y).toBeLessThan(2.0);
    expect(new Set(ys.map(([lo]) => lo.toFixed(3))).size).toBe(1); // (las tres a la misma altura: trípode bien montado)
  });
});

/** Muñeco con la misma estructura que los del juego (como en ragdoll.test.ts). */
function humanoid(): HumanoidParts {
  const body = new THREE.Group();
  const mesh = (parent: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d)); m.position.set(x, y, z); parent.add(m); return m;
  };
  mesh(body, 0.5, 0.7, 0.28, 0, 1.5, 0);
  const head = [mesh(body, 0.26, 0.3, 0.26, 0, 2.13, 0)];
  const arm = (x: number): [THREE.Object3D, THREE.Object3D] => {
    const sh = new THREE.Group(); sh.position.set(x, 1.86, 0); body.add(sh);
    mesh(sh, 0.12, 0.35, 0.12, 0, -0.2, 0);
    const el = new THREE.Group(); el.position.set(0, -0.4, 0); sh.add(el);
    mesh(el, 0.1, 0.35, 0.1, 0, -0.18, 0);
    return [sh, el];
  };
  const leg = (x: number): [THREE.Object3D, THREE.Object3D] => {
    const hip = new THREE.Group(); hip.position.set(x, 1.27, 0); body.add(hip);
    mesh(hip, 0.16, 0.55, 0.16, 0, -0.3, 0);
    const knee = new THREE.Group(); knee.position.set(0, -0.6, 0); hip.add(knee);
    mesh(knee, 0.13, 0.6, 0.13, 0, -0.32, 0);
    return [hip, knee];
  };
  body.updateMatrixWorld(true);
  return { body, head, arms: [arm(-0.3), arm(0.3)], legs: [leg(-0.11), leg(0.11)], isSevered: () => false, push: new THREE.Vector3(3, 0.4, 0) };
}

describe("parada del tiempo (E09): el muerto se queda suspendido con su pose y cae al reanudarse", () => {
  it("el tiempo de los cuerpos es 0 con el tiempo parado y el real cuando corre", () => {
    expect(bodyDt(1 / 60, 0)).toBe(0);
    expect(bodyDt(1 / 60, 1)).toBeCloseTo(1 / 60);
  });
  it("ragdoll: congelado 3 s no se mueve ni cambia de pose; al volver el tiempo, cae y se reposa", async () => {
    const ph = new Physics(await Physics.load()); ph.addGround(0);
    const r = new Ragdoll(ph, new THREE.Scene(), humanoid(), new THREE.Vector3(0, 0, 0), null, () => 0);
    const run = (n: number, dt: number) => {
      for (let i = 0; i < n; i++) { ph.update(dt, () => { r.guard(); r.limitCones(); r.settle(); }); r.sync(dt); }
    };
    run(20, STEP); // (muerto por un empujón: va volando)
    const p0 = r.torso()!, q0 = r.bodies.map((b) => b.rotation());
    expect(q0.length).toBeGreaterThan(3);
    run(180, bodyDt(STEP, 0)); // (3 s de tiempo parado)
    const p1 = r.torso()!;
    expect(Math.hypot(p1.x - p0.x, p1.y - p0.y, p1.z - p0.z)).toBeLessThan(1e-6);
    r.bodies.forEach((b, i) => { const q = b.rotation(); const a = q0[i]; expect(Math.hypot(q.x - a.x, q.y - a.y, q.z - a.z, q.w - a.w)).toBeLessThan(1e-6); });
    run(200, bodyDt(STEP, 1));
    const p2 = r.torso()!;
    expect(p2.y).toBeLessThan(p1.y - 0.3); // (cae)
    expect(r.bodies.every((b) => { const l = b.linvel(); return Math.hypot(l.x, l.y, l.z) < 0.3; })).toBe(true); // (y se queda quieto)
  });
});

describe("sonido de la parada del tiempo (E09): reloj que se para", () => {
  const ok = (e: { f0: number; f1: number; at: number; len: number; vol: number }) => [e.f0, e.f1, e.at, e.len, e.vol].every(Number.isFinite) && e.f0 > 0 && e.f1 > 0 && e.len > 0 && e.vol > 0;
  it("las tres recetas son válidas y no atraviesan el oído: nada por encima de 0,5", () => {
    for (const k of ["stop", "tick", "resume"] as const) { expect(TIME_STOP[k].length).toBeGreaterThan(0); for (const e of TIME_STOP[k]) { expect(ok(e)).toBe(true); expect(e.vol).toBeLessThanOrEqual(0.5); } }
  });
  it("al pararse, el tictac se va espaciando y el mecanismo baja de tono hasta el cierre metálico", () => {
    const ticks = TIME_STOP.stop.filter((e) => e.wave === "noise" && e.filter === "bandpass").map((e) => e.at);
    expect(ticks.length).toBe(5);
    const gaps = ticks.slice(1).map((t, i) => t - ticks[i]);
    expect(gaps.every((g, i) => i === 0 || g > gaps[i - 1])).toBe(true); // (cada vez más lento: el reloj se frena)
    const gear = TIME_STOP.stop.find((e) => e.wave === "triangle")!;
    expect(gear.f1).toBeLessThan(gear.f0 / 10); // (el mecanismo se queda casi parado)
    expect(gear.at + gear.len).toBeLessThanOrEqual(1.3);
    const end = Math.max(...TIME_STOP.stop.filter((e) => e.vol >= 0.05).map((e) => e.at + e.len));
    expect(end).toBeLessThan(1.6); // (queda en silencio, salvo el fino zumbido agudo)
  });
  it("al reanudarse, el mecanismo arranca hacia arriba y remata con un golpe grave", () => {
    const gear = TIME_STOP.resume.find((e) => e.wave === "triangle")!;
    expect(gear.f1).toBeGreaterThan(gear.f0 * 10);
    const boom = TIME_STOP.resume.filter((e) => e.wave === "sine" && e.f0 < 120);
    expect(boom.length).toBe(1); expect(boom[0].vol).toBeGreaterThanOrEqual(0.4);
  });
});
