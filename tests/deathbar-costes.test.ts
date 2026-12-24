// Sonda del bloque final de Dummy.update (dummies.ts deathProbe): apagada por defecto y sin
// efecto; encendida acumula por subbloques sin cambiar el estado observable ni las escrituras
// de barra. La medición vive en tools/deathbar-costes.ts (DOM falso: cota del harness).
import "./cortesdom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Dummy, KINDS, deathProbe, randomLook } from "../src/game/dummies";
import { HUMANOID_FOR_KIND, humanoidBasePose, type EnemyModel } from "../src/game/enemymodels";
import { buildHumanoid } from "./glb1612";

const lookFijo = randomLook();
const cam = new THREE.PerspectiveCamera();
function dummyDe(key: string) {
  const d = new Dummy({ ...KINDS[key] }, `death-${key}`, new THREE.Vector3(), { appendChild: () => {} } as unknown as HTMLElement, () => {}, JSON.parse(JSON.stringify(lookFijo)));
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
  const x = d as unknown as { strafeDir: number; strafeT: number; walkT: number; engagedT: number };
  d.group.position.set(0, 0, 0); d.group.rotation.set(0, 0, 0);
  x.strafeDir = 0; x.strafeT = 1; x.walkT = 1.234; x.engagedT = 2;
  return d;
}
function instantanea(d: Dummy) {
  const x = d as unknown as {
    body: THREE.Group; walkT: number; deathTilt: number; deadT: number; soft: unknown;
    bar: HTMLElement; scan: THREE.Mesh;
  };
  const hp = d.layers[d.layers.length - 1];
  return {
    pos: [d.group.position.x, d.group.position.y, d.group.position.z], rotY: d.group.rotation.y,
    walkT: x.walkT, alive: d.alive, hp: hp.value,
    bodyRot: [x.body.rotation.x, x.body.rotation.y, x.body.rotation.z],
    bodyPos: [x.body.position.x, x.body.position.y, x.body.position.z],
    deathTilt: x.deathTilt, deadT: x.deadT, soft: !!x.soft,
    scanOpacity: (x.scan.material as THREE.MeshBasicMaterial).opacity,
    barOpacity: x.bar.style.opacity, barDisplay: x.bar.style.display, barSt: x.bar.dataset.st ?? "",
  };
}
let semilla = 12345;
const aleatorio = () => { semilla ^= semilla << 13; semilla ^= semilla >>> 17; semilla ^= semilla << 5; return ((semilla >>> 0) / 4294967296); };
function corrida(d: Dummy, veces: number, conSonda: boolean) {
  semilla = 12345; deathProbe.reset(); deathProbe.on = conSonda;
  for (let i = 0; i < veces; i++) d.update(1 / 60, cam, 800, 600);
  deathProbe.on = false;
  return instantanea(d);
}

describe("deathbar-costes: sonda apagada por defecto y sin efecto en el estado", () => {
  it("dañado vivo: no acumula apagada; encendida da el mismo estado y la misma barra", () => {
    expect(deathProbe.on).toBe(false);
    const original = Math.random;
    Math.random = aleatorio;
    try {
      const preparar = (d: Dummy) => { const hp = d.layers[d.layers.length - 1]; hp.value = hp.max * 0.4; };
      const a = dummyDe("cyberrifle"); preparar(a);
      const sinSonda = corrida(a, 20, false);
      expect(deathProbe.calls).toBe(0);
      expect(deathProbe.totalMs).toBe(0);

      const b = dummyDe("cyberrifle"); preparar(b);
      const conSonda = corrida(b, 20, true);
      expect(conSonda).toEqual(sinSonda);
      expect(deathProbe.calls).toBe(20);
      expect(deathProbe.totalMs).toBeGreaterThan(0);
      const suma = deathProbe.deathPoseMs + deathProbe.matsMs + deathProbe.bodyKnockMs + deathProbe.stepFeetMs
        + deathProbe.scanMs + deathProbe.barLifeMs + deathProbe.barProjMs;
      expect(Math.abs(suma - deathProbe.totalMs)).toBeLessThanOrEqual(Math.max(0.05, deathProbe.totalMs * 0.15));
    } finally {
      Math.random = original; deathProbe.on = false; deathProbe.reset();
    }
  });

  it("muerto humanoide: encendida da el mismo estado (SoftFall y scan incluidos)", () => {
    const original = Math.random;
    Math.random = aleatorio;
    try {
      const a = dummyDe("cyberrifle"); a.damage(100000, null, false, a.center);
      const sinSonda = corrida(a, 20, false);
      const b = dummyDe("cyberrifle"); b.damage(100000, null, false, b.center);
      const conSonda = corrida(b, 20, true);
      expect(conSonda).toEqual(sinSonda);
      expect(deathProbe.calls).toBe(20);
    } finally {
      Math.random = original; deathProbe.on = false; deathProbe.reset();
    }
  });

  it("jefe: el return temprano de su barra también cierra la medición", () => {
    const original = Math.random;
    Math.random = aleatorio;
    try {
      const b = dummyDe("boss");
      corrida(b, 5, true);
      expect(deathProbe.calls).toBe(5);
    } finally {
      Math.random = original; deathProbe.on = false; deathProbe.reset();
    }
  });
});
