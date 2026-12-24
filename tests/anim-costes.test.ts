// Sonda de animHumanoid (dummies.ts animProbe): apagada por defecto y sin efecto; encendida acumula
// por bloques sin cambiar ni una rotación. La medición vive en tools/anim-costes.ts.
import "./cortesdom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Dummy, KINDS, animProbe, randomLook } from "../src/game/dummies";
import { HUMANOID_FOR_KIND, humanoidBasePose, type EnemyModel } from "../src/game/enemymodels";
import { buildHumanoid } from "./glb1612";

const lookFijo = randomLook();
function dummyDe(key: string) {
  const m = buildHumanoid(HUMANOID_FOR_KIND[key]);
  humanoidBasePose(m.root, m.rig);
  m.root.updateMatrixWorld(true);
  for (const n of ["izq", "der"]) {
    const th = m.rig.get("mov_muslo_" + n)!, sh = m.rig.get("mov_espinilla_" + n)!;
    if (sh.parent !== th) th.attach(sh);
  }
  for (const o of m.rig.values()) o.userData.rest ??= { p: o.position.clone(), r: o.rotation.clone() };
  Dummy.weaponProvider = null;
  const d = new Dummy({ ...KINDS[key] }, `anim-${key}`, new THREE.Vector3(), { appendChild: () => {} } as unknown as HTMLElement, () => {}, lookFijo);
  (d as unknown as { useModel(m: EnemyModel, l: boolean): void }).useModel({ root: m.root, rig: m.rig, humanoid: true, fromGlb: false } as EnemyModel, false);
  return { d, rig: m.rig };
}
function instantanea(d: Dummy, rig: Map<string, THREE.Object3D>) {
  const huesos = [...rig.entries()].sort((a, b) => a[0].localeCompare(b[0]))
    .map(([n, o]) => [n, o.rotation.x, o.rotation.y, o.rotation.z]);
  const pose = (d as unknown as { pose: Record<string, number> }).pose;
  return { huesos, pose: { dip: pose.dip, lean: pose.lean, roll: pose.roll } };
}
const animar = (d: Dummy, veces: number) => {
  const animModel = (d as unknown as { animModel(dt: number, mv: number): void }).animModel.bind(d);
  for (let i = 0; i < veces; i++) animModel(1 / 60, 1);
};

describe("anim-costes: sonda apagada por defecto y sin efecto en las poses", () => {
  it("apagada: no acumula; encendida da rotaciones y pose idénticas", () => {
    expect(animProbe.on).toBe(false);
    animProbe.reset();
    const igualar = (d: Dummy) => {
      const x = d as unknown as { walkT: number; aimW: number; aimDir: THREE.Vector3; aimYaw: number };
      x.walkT = 1.234; x.aimW = 0.5; x.aimDir.set(1, 0.1, 0.2).normalize(); x.aimYaw = 0.3;
      d.group.rotation.set(0, 0, 0);
    };
    const a = dummyDe("cyberrifle");
    igualar(a.d);
    animProbe.reset();
    animar(a.d, 1);
    const sinSonda = instantanea(a.d, a.rig);
    expect(animProbe.calls).toBe(0);
    expect(animProbe.totalMs).toBe(0);

    const b = dummyDe("cyberrifle");
    igualar(b.d);
    animProbe.reset(); animProbe.on = true;
    animar(b.d, 1);
    animProbe.on = false;
    const conSonda = instantanea(b.d, b.rig);
    expect(conSonda).toEqual(sinSonda);
    expect(animProbe.calls).toBe(1);
    expect(animProbe.totalMs).toBeGreaterThan(0);
    expect(Math.abs(animProbe.strideMs + animProbe.branchMs + animProbe.applyMs - animProbe.totalMs))
      .toBeLessThanOrEqual(Math.max(0.05, animProbe.totalMs * 0.15));
    animProbe.reset();
  });
});
