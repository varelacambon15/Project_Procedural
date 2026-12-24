// Sonda del bloque de combate+movimiento de update (dummies.ts combatProbe): apagada por
// defecto y sin efecto; encendida subdivide sin cambiar posiciones ni disparos. La medición
// vive en tools/combatmove-costes.ts.
import "./cortesdom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Dummy, KINDS, combatProbe, randomLook } from "../src/game/dummies";
import { HUMANOID_FOR_KIND, humanoidBasePose, type EnemyModel } from "../src/game/enemymodels";
import { buildHumanoid } from "./glb1612";
import { setBlockers } from "../src/game/projblock";

const lookFijo = randomLook();
const cam = new THREE.PerspectiveCamera();
type Estado = "persigue" | "alcance";
function dummyDe(estado: Estado) {
  setBlockers([]);
  const shots = { n: 0 };
  const d = new Dummy({ ...KINDS.cyberrifle }, `cm-${estado}`, new THREE.Vector3(), { appendChild: () => {} } as unknown as HTMLElement, () => {}, JSON.parse(JSON.stringify(lookFijo)));
  const m = buildHumanoid(HUMANOID_FOR_KIND.cyberrifle);
  humanoidBasePose(m.root, m.rig);
  m.root.updateMatrixWorld(true);
  for (const n of ["izq", "der"]) {
    const th = m.rig.get("mov_muslo_" + n)!, sh = m.rig.get("mov_espinilla_" + n)!;
    if (sh.parent !== th) th.attach(sh);
  }
  for (const o of m.rig.values()) o.userData.rest ??= { p: o.position.clone(), r: o.rotation.clone() };
  (d as unknown as { useModel(m: EnemyModel, l: boolean): void }).useModel({ root: m.root, rig: m.rig, humanoid: true, fromGlb: false } as EnemyModel, false);
  const foe = estado === "persigue" ? new THREE.Vector3(0, 0, 30) : new THREE.Vector3(0, 0, 10);
  d.needsLos = estado !== "persigue"; d.seesPlayer = false;
  d.chase = {
    target: () => foe, speed: 2, range: estado === "persigue" ? 5 : 20,
    interval: estado === "persigue" ? 99 : 0.5, damage: 1, cd: estado === "persigue" ? 99 : 0,
    onAttack: () => { shots.n++; },
  };
  const x = d as unknown as { strafeDir: number; strafeT: number; walkT: number };
  d.group.position.set(0, 0, 0); d.group.rotation.set(0, 0, 0);
  x.strafeDir = 0; x.strafeT = 1e9; x.walkT = 1.234;
  for (let i = 0; i < 60; i++) d.update(1 / 60, cam, 800, 600);
  shots.n = 0;
  return { d, shots };
}
function instantanea(d: Dummy, shots: { n: number }) {
  const x = d as unknown as { walkT: number; speedNow: number; aimW: number };
  return {
    pos: [d.group.position.x, d.group.position.y, d.group.position.z], rotY: d.group.rotation.y,
    walkT: x.walkT, speedNow: x.speedNow, aimW: x.aimW, sees: d.seesPlayer,
    cd: d.chase?.cd ?? -1, shots: shots.n,
  };
}
let semilla = 12345;
const aleatorio = () => { semilla ^= semilla << 13; semilla ^= semilla >>> 17; semilla ^= semilla << 5; return ((semilla >>> 0) / 4294967296); };
function corrida(estado: Estado, conSonda: boolean, ticks: number) {
  semilla = 12345;
  const { d, shots } = dummyDe(estado);
  combatProbe.reset(); combatProbe.on = conSonda;
  for (let i = 0; i < ticks; i++) d.update(1 / 60, cam, 800, 600);
  combatProbe.on = false;
  return {
    snap: instantanea(d, shots), calls: combatProbe.calls, losCalls: combatProbe.losCalls,
    shotsSonda: combatProbe.shots, total: combatProbe.totalMs,
    suma: combatProbe.prepMs + combatProbe.losMs + combatProbe.moveMs + combatProbe.combatMs + combatProbe.turnWalkMs,
  };
}

describe("combatmove-costes: sonda apagada por defecto y sin efecto", () => {
  it("en alcance: no acumula apagada; encendida da mismas posiciones y disparos", () => {
    expect(combatProbe.on).toBe(false);
    const original = Math.random;
    Math.random = aleatorio;
    try {
      const sinSonda = corrida("alcance", false, 120);
      expect(sinSonda.calls).toBe(0);
      expect(sinSonda.losCalls).toBe(0);
      expect(sinSonda.shotsSonda).toBe(0);
      expect(sinSonda.total).toBe(0);
      const conSonda = corrida("alcance", true, 120);
      expect(conSonda.snap).toEqual(sinSonda.snap);
      expect(conSonda.shotsSonda).toBe(sinSonda.snap.shots);
      expect(conSonda.calls).toBe(120);
      expect(conSonda.losCalls).toBeGreaterThan(0);
      expect(conSonda.total).toBeGreaterThan(0);
      expect(Math.abs(conSonda.suma - conSonda.total)).toBeLessThanOrEqual(Math.max(0.05, conSonda.total * 0.15));
    } finally {
      Math.random = original; combatProbe.on = false; combatProbe.reset();
    }
  });

  it("persiguiendo: encendida da el mismo avance y ningún disparo", () => {
    const original = Math.random;
    Math.random = aleatorio;
    try {
      const sinSonda = corrida("persigue", false, 120);
      expect(sinSonda.snap.shots).toBe(0);
      expect(sinSonda.snap.pos[2]).toBeGreaterThan(1);
      const conSonda = corrida("persigue", true, 120);
      expect(conSonda.snap).toEqual(sinSonda.snap);
      expect(conSonda.calls).toBe(120);
      expect(conSonda.shotsSonda).toBe(0);
    } finally {
      Math.random = original; combatProbe.on = false; combatProbe.reset();
    }
  });
});
