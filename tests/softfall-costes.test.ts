// Sonda de SoftFall (dummies.ts softProbe, solo en el punto de llamada): apagada por defecto
// y sin efecto; encendida cronometra make/update sin cambiar ni una rotación ni los ticks
// hasta dormirse. La medición vive en tools/softfall-costes.ts.
import "./cortesdom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Dummy, KINDS, randomLook, softProbe } from "../src/game/dummies";
import { HUMANOID_FOR_KIND, humanoidBasePose, type EnemyModel } from "../src/game/enemymodels";
import { buildHumanoid } from "./glb1612";

const lookFijo = randomLook();
const cam = new THREE.PerspectiveCamera();
function dummyDe(key: string) {
  const d = new Dummy({ ...KINDS[key] }, `soft-${key}`, new THREE.Vector3(), { appendChild: () => {} } as unknown as HTMLElement, () => {}, JSON.parse(JSON.stringify(lookFijo)));
  const m = buildHumanoid(HUMANOID_FOR_KIND[key]);
  humanoidBasePose(m.root, m.rig);
  m.root.updateMatrixWorld(true);
  for (const n of ["izq", "der"]) {
    const th = m.rig.get("mov_muslo_" + n)!, sh = m.rig.get("mov_espinilla_" + n)!;
    if (sh.parent !== th) th.attach(sh);
  }
  for (const o of m.rig.values()) o.userData.rest ??= { p: o.position.clone(), r: o.rotation.clone() };
  (d as unknown as { useModel(m: EnemyModel, l: boolean): void }).useModel({ root: m.root, rig: m.rig, humanoid: true, fromGlb: false } as EnemyModel, false);
  const foe = new THREE.Vector3(0, 0, 30);
  d.needsLos = false; d.seesPlayer = true;
  d.chase = { target: () => foe, speed: 2, range: 5, interval: 99, damage: 1, cd: 99, onAttack: () => {} };
  const x = d as unknown as { strafeDir: number; strafeT: number };
  d.group.position.set(0, 0, 0); d.group.rotation.set(0, 0, 0);
  x.strafeDir = 0; x.strafeT = 1e9;
  return { d, rig: m.rig };
}
function instantanea(rig: Map<string, THREE.Object3D>) {
  return [...rig.entries()].map(([k, o]) => [k, o.position.x, o.position.y, o.position.z, o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w]);
}
let semilla = 12345;
const aleatorio = () => { semilla ^= semilla << 13; semilla ^= semilla >>> 17; semilla ^= semilla << 5; return ((semilla >>> 0) / 4294967296); };
function hastaDormido(key: string, conSonda: boolean) {
  semilla = 12345;
  const { d, rig } = dummyDe(key);
  for (let i = 0; i < 20; i++) d.update(1 / 60, cam, 800, 600);
  d.damage(100000, null, false, d.center);
  softProbe.reset(); softProbe.on = conSonda;
  let ticks = 0;
  for (let i = 0; i < 600; i++) { d.update(1 / 60, cam, 800, 600); ticks++; if (d.softFall?.asleep) break; }
  softProbe.on = false;
  return {
    d, rig, ticks, asleep: !!d.softFall?.asleep, snap: instantanea(rig),
    makeCalls: softProbe.makeCalls, fallCalls: softProbe.fallCalls, settleCalls: softProbe.settleCalls, sleepCalls: softProbe.sleepCalls,
  };
}

describe("softfall-costes: sonda apagada por defecto y sin efecto en la caída", () => {
  it("cyberrifle: no acumula apagada; encendida da los mismos ticks y la misma pose final", () => {
    expect(softProbe.on).toBe(false);
    const original = Math.random;
    Math.random = aleatorio;
    try {
      const sinSonda = hastaDormido("cyberrifle", false);
      expect(sinSonda.asleep).toBe(true);
      expect(sinSonda.makeCalls).toBe(0);
      expect(sinSonda.fallCalls).toBe(0);
      expect(sinSonda.settleCalls).toBe(0);
      expect(sinSonda.sleepCalls).toBe(0);
      const conSonda = hastaDormido("cyberrifle", true);
      expect(conSonda.asleep).toBe(true);
      expect(conSonda.ticks).toBe(sinSonda.ticks);
      expect(conSonda.snap).toEqual(sinSonda.snap);
      expect(conSonda.makeCalls).toBe(1);
      expect(conSonda.fallCalls + conSonda.settleCalls).toBe(conSonda.ticks);
      expect(conSonda.fallCalls).toBeGreaterThan(0);
      expect(conSonda.settleCalls).toBeGreaterThan(0);
    } finally {
      Math.random = original; softProbe.on = false; softProbe.reset();
    }
  });

  it("guardian dormido: 60 ticks extra no mueven el cuerpo y cuestan ~0 por llamada", () => {
    const original = Math.random;
    Math.random = aleatorio;
    try {
      const antes = hastaDormido("guardian", true);
      expect(antes.asleep).toBe(true);
      const snap0 = antes.snap;
      const porLlamadaCaida = softProbe.fallMs / Math.max(1, antes.fallCalls);
      softProbe.reset(); softProbe.on = true;
      for (let i = 0; i < 60; i++) antes.d.update(1 / 60, cam, 800, 600);
      softProbe.on = false;
      expect(instantanea(antes.rig)).toEqual(snap0);
      expect(softProbe.sleepCalls).toBe(60);
      const porLlamadaDormido = softProbe.sleepMs / Math.max(1, softProbe.sleepCalls);
      expect(softProbe.makeMs).toBe(0);
      expect(porLlamadaDormido).toBeLessThan(porLlamadaCaida);
    } finally {
      Math.random = original; softProbe.on = false; softProbe.reset();
    }
  });
});
