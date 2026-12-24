// Sonda de stepFeet (dummies.ts stepProbe): apagada por defecto y sin efecto; encendida acumula
// por subbloques sin cambiar ni una rotación. La medición vive en tools/stepfeet-costes.ts.
import "./cortesdom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Dummy, KINDS, randomLook, stepProbe } from "../src/game/dummies";
import { HUMANOID_FOR_KIND, humanoidBasePose, type EnemyModel } from "../src/game/enemymodels";
import { buildHumanoid } from "./glb1612";

const lookFijo = randomLook();
const cam = new THREE.PerspectiveCamera();
type Modo = "mover" | "parado";
function dummyDe(key: string, modo: Modo) {
  const d = new Dummy({ ...KINDS[key] }, `sf-${key}`, new THREE.Vector3(), { appendChild: () => {} } as unknown as HTMLElement, () => {}, JSON.parse(JSON.stringify(lookFijo)));
  const m = buildHumanoid(HUMANOID_FOR_KIND[key]);
  humanoidBasePose(m.root, m.rig);
  m.root.updateMatrixWorld(true);
  for (const n of ["izq", "der"]) {
    const th = m.rig.get("mov_muslo_" + n)!, sh = m.rig.get("mov_espinilla_" + n)!;
    if (sh.parent !== th) th.attach(sh);
  }
  for (const o of m.rig.values()) o.userData.rest ??= { p: o.position.clone(), r: o.rotation.clone() };
  (d as unknown as { useModel(m: EnemyModel, l: boolean): void }).useModel({ root: m.root, rig: m.rig, humanoid: true, fromGlb: false } as EnemyModel, false);
  const foe = modo === "mover" ? new THREE.Vector3(0, 0, 30) : new THREE.Vector3(0, 0, 0);
  d.needsLos = false; d.seesPlayer = true;
  d.chase = { target: () => foe, speed: 2, range: 50, interval: 99, damage: 1, cd: 99, onAttack: () => {} };
  const x = d as unknown as { strafeDir: number; strafeT: number; walkT: number };
  d.group.position.set(0, 0, 0); d.group.rotation.set(0, 0, 0);
  x.strafeDir = 0; x.strafeT = 99; x.walkT = 1.234;
  return { d, rig: m.rig };
}
function instantanea(d: Dummy, rig: Map<string, THREE.Object3D>) {
  const hueso = (n: string) => { const o = rig.get(n); return o ? [o.rotation.x, o.rotation.y, o.rotation.z] : null; };
  const fw = (d as unknown as { footwork: { phase: number; dip: number; feet: { x: number; z: number; yaw: number; y: number; pitch: number; swing: boolean }[] }; walkT: number }).footwork;
  const x = d as unknown as { walkT: number };
  return {
    pos: [d.group.position.x, d.group.position.y, d.group.position.z], rotY: d.group.rotation.y, walkT: x.walkT,
    musloIzq: hueso("mov_muslo_izq"), musloDer: hueso("mov_muslo_der"),
    espinillaIzq: hueso("mov_espinilla_izq"), espinillaDer: hueso("mov_espinilla_der"),
    pieIzq: hueso("pie_izq"), pieDer: hueso("pie_der"),
    phase: fw.phase, dip: fw.dip,
    pies: fw.feet.map((f) => [f.x, f.z, f.yaw, f.y, f.pitch, f.swing]),
  };
}
let semilla = 12345;
const aleatorio = () => { semilla ^= semilla << 13; semilla ^= semilla >>> 17; semilla ^= semilla << 5; return ((semilla >>> 0) / 4294967296); };
function corrida(modo: Modo, conSonda: boolean) {
  const { d, rig } = dummyDe("cyberrifle", modo);
  semilla = 12345; stepProbe.reset(); stepProbe.on = conSonda;
  for (let i = 0; i < 20; i++) d.update(1 / 60, cam, 800, 600);
  stepProbe.on = false;
  return { snap: instantanea(d, rig), calls: stepProbe.calls, total: stepProbe.totalMs };
}

describe("stepfeet-costes: sonda apagada por defecto y sin efecto en las piernas", () => {
  it("en movimiento: no acumula apagada; encendida da las mismas rotaciones y pies", () => {
    expect(stepProbe.on).toBe(false);
    const original = Math.random;
    Math.random = aleatorio;
    try {
      const sinSonda = corrida("mover", false);
      expect(sinSonda.calls).toBe(0);
      expect(sinSonda.total).toBe(0);
      const conSonda = corrida("mover", true);
      expect(conSonda.snap).toEqual(sinSonda.snap);
      expect(conSonda.calls).toBe(20);
      expect(conSonda.total).toBeGreaterThan(0);
      const suma = stepProbe.prepMs + stepProbe.stepMs + stepProbe.dipMs + stepProbe.matricesMs + stepProbe.poseLegsMs;
      expect(Math.abs(suma - stepProbe.totalMs)).toBeLessThanOrEqual(Math.max(0.05, stepProbe.totalMs * 0.15));
    } finally {
      Math.random = original; stepProbe.on = false; stepProbe.reset();
    }
  });

  it("parado: encendida da el mismo estado que apagada", () => {
    const original = Math.random;
    Math.random = aleatorio;
    try {
      const sinSonda = corrida("parado", false);
      const conSonda = corrida("parado", true);
      expect(conSonda.snap).toEqual(sinSonda.snap);
      expect(conSonda.calls).toBe(20);
    } finally {
      Math.random = original; stepProbe.on = false; stepProbe.reset();
    }
  });
});
