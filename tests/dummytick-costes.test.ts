// Sonda de Dummy.update (dummies.ts tickProbe): apagada por defecto y sin efecto; encendida
// acumula por bloques sin cambiar el estado observable. La medición vive en tools/dummytick-costes.ts.
import "./cortesdom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Dummy, KINDS, randomLook, tickProbe } from "../src/game/dummies";
import { HUMANOID_FOR_KIND, humanoidBasePose, type EnemyModel } from "../src/game/enemymodels";
import { buildHumanoid } from "./glb1612";

const lookFijo = randomLook();
const cam = new THREE.PerspectiveCamera();
function dummyDe(key: string) {
  const d = new Dummy({ ...KINDS[key] }, `tick-${key}`, new THREE.Vector3(), { appendChild: () => {} } as unknown as HTMLElement, () => {}, JSON.parse(JSON.stringify(lookFijo)));
  const shape = HUMANOID_FOR_KIND[key];
  if (shape) {
    const m = buildHumanoid(shape);
    humanoidBasePose(m.root, m.rig);
    m.root.updateMatrixWorld(true);
    for (const n of ["izq", "der"]) {
      const th = m.rig.get("mov_muslo_" + n)!, sh = m.rig.get("mov_espinilla_" + n)!;
      if (sh.parent !== th) th.attach(sh);
    }
    for (const o of m.rig.values()) o.userData.rest ??= { p: o.position.clone(), r: o.rotation.clone() };
    (d as unknown as { useModel(m: EnemyModel, l: boolean): void }).useModel({ root: m.root, rig: m.rig, humanoid: true, fromGlb: false } as EnemyModel, false);
  }
  const foe = new THREE.Vector3(0, 0, 30);
  d.needsLos = false; d.seesPlayer = true;
  d.chase = { target: () => foe, speed: 2, range: 50, interval: 99, damage: 1, cd: 99, onAttack: () => {} };
  const x = d as unknown as { strafeDir: number; walkT: number; speedNow: number; aimW: number; aimDir: THREE.Vector3; aimYaw: number; strafeT: number };
  d.group.position.set(0, 0, 0); d.group.rotation.set(0, 0, 0);
  x.strafeDir = 0; x.strafeT = 1; x.walkT = 1.234; x.speedNow = 0; x.aimW = 0.5; x.aimYaw = 0.3;
  x.aimDir.set(1, 0.1, 0.2).normalize();
  return d;
}
function instantanea(d: Dummy) {
  const pose = (d as unknown as { pose: Record<string, number> }).pose;
  const x = d as unknown as { walkT: number; speedNow: number; aimW: number; strafeDir: number };
  return {
    pos: [d.group.position.x, d.group.position.y, d.group.position.z],
    rotY: d.group.rotation.y, walkT: x.walkT, speedNow: x.speedNow, aimW: x.aimW, strafeDir: x.strafeDir,
    hp: d.layers[0].value, pose: { dip: pose.dip, lean: pose.lean, roll: pose.roll },
  };
}
let semilla = 12345;
const aleatorio = () => { semilla ^= semilla << 13; semilla ^= semilla >>> 17; semilla ^= semilla << 5; return ((semilla >>> 0) / 4294967296); };

describe("dummytick-costes: sonda apagada por defecto y sin efecto en el estado", () => {
  it("apagada: no acumula; encendida da el mismo estado tras los mismos ticks", () => {
    expect(tickProbe.on).toBe(false);
    const original = Math.random;
    Math.random = aleatorio;
    try {
      const a = dummyDe("cyberrifle");
      semilla = 12345; tickProbe.reset();
      for (let i = 0; i < 20; i++) a.update(1 / 60, cam, 800, 600);
      const sinSonda = instantanea(a);
      expect(tickProbe.calls).toBe(0);
      expect(tickProbe.totalMs).toBe(0);

      const b = dummyDe("cyberrifle");
      semilla = 12345; tickProbe.reset(); tickProbe.on = true;
      for (let i = 0; i < 20; i++) b.update(1 / 60, cam, 800, 600);
      tickProbe.on = false;
      expect(instantanea(b)).toEqual(sinSonda);
      expect(tickProbe.calls).toBe(20);
      expect(tickProbe.totalMs).toBeGreaterThan(0);
      const suma = tickProbe.upkeepMs + tickProbe.combatMs + tickProbe.animMs + tickProbe.miscMs + tickProbe.deathMs;
      expect(Math.abs(suma - tickProbe.totalMs)).toBeLessThanOrEqual(Math.max(0.05, tickProbe.totalMs * 0.15));
    } finally {
      Math.random = original; tickProbe.on = false; tickProbe.reset();
    }
  });

  it("jefe: el return temprano de la barra también cierra la medición", () => {
    const original = Math.random;
    Math.random = aleatorio;
    try {
      const b = dummyDe("boss");
      semilla = 999; tickProbe.reset(); tickProbe.on = true;
      for (let i = 0; i < 5; i++) b.update(1 / 60, cam, 800, 600);
      tickProbe.on = false;
      expect(tickProbe.calls).toBe(5);
    } finally {
      Math.random = original; tickProbe.on = false; tickProbe.reset();
    }
  });
});
