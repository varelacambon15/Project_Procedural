// Sonda de Upkeep+Misc de update (dummies.ts upkeepProbe): apagada por defecto y sin
// efecto; encendida subdivide sin cambiar posiciones ni temporizadores. La medición
// vive en tools/upkeepmisc-costes.ts.
import "./cortesdom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Dummy, KINDS, randomLook, upkeepProbe } from "../src/game/dummies";
import { HUMANOID_FOR_KIND, humanoidBasePose, type EnemyModel } from "../src/game/enemymodels";
import { buildHumanoid } from "./glb1612";

const lookFijo = randomLook();
const cam = new THREE.PerspectiveCamera();
type Estado = "vivo" | "estasis" | "patrulla" | "quemadura";
function dummyDe(estado: Estado) {
  const d = new Dummy({ ...KINDS.cyberrifle }, `um-${estado}`, new THREE.Vector3(), { appendChild: () => {} } as unknown as HTMLElement, () => {}, JSON.parse(JSON.stringify(lookFijo)));
  const m = buildHumanoid(HUMANOID_FOR_KIND.cyberrifle);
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
  const x = d as unknown as { strafeDir: number; strafeT: number; path: unknown; burnT: number; burnDps: number };
  d.group.position.set(0, 0, 0); d.group.rotation.set(0, 0, 0);
  x.strafeDir = 0; x.strafeT = 1e9;
  if (estado === "patrulla") {
    d.chase = null;
    x.path = { a: new THREE.Vector3(0, 0, 0), b: new THREE.Vector3(12, 0, 0), speed: 2, t: 0.1 };
  }
  for (let i = 0; i < 60; i++) d.update(1 / 60, cam, 800, 600);
  if (estado === "estasis") d.stasisB = { y: 2, target: 2, t: 20, fallV: 0, falling: false };
  if (estado === "quemadura") { x.burnT = 30; x.burnDps = 2; }
  return d;
}
function instantanea(d: Dummy) {
  const x = d as unknown as Record<string, number>;
  const timers = ["walkT", "stunT", "holdT", "vulnT", "dodgeT", "dodgeCd", "staggerT", "fallCd", "recentDmg", "reloadT", "reloadIn", "buffT", "slowT", "looseT", "landW", "looseW", "dropW", "emitT", "flash", "burnT", "burnDps", "burnTick"].map((k) => x[k]);
  return {
    pos: [d.group.position.x, d.group.position.y, d.group.position.z], rotY: d.group.rotation.y,
    timers, stasis: !!d.stasisB, alive: d.alive,
  };
}
let semilla = 12345;
const aleatorio = () => { semilla ^= semilla << 13; semilla ^= semilla >>> 17; semilla ^= semilla << 5; return ((semilla >>> 0) / 4294967296); };
function corrida(estado: Estado, conSonda: boolean) {
  semilla = 12345;
  const d = dummyDe(estado);
  upkeepProbe.reset(); upkeepProbe.on = conSonda;
  for (let i = 0; i < 120; i++) d.update(1 / 60, cam, 800, 600);
  upkeepProbe.on = false;
  return {
    snap: instantanea(d),
    upCalls: upkeepProbe.upkeepCalls, miCalls: upkeepProbe.miscCalls,
    upTotal: upkeepProbe.upkeepTotalMs, miTotal: upkeepProbe.miscTotalMs,
    upSuma: upkeepProbe.timersMs + upkeepProbe.calleesMs + upkeepProbe.stasisMs + upkeepProbe.groundMs + upkeepProbe.knockMs + upkeepProbe.fallHeldMs,
    miSuma: upkeepProbe.glitchMs + upkeepProbe.pathMs + upkeepProbe.burnMs + upkeepProbe.springsMs,
  };
}

describe("upkeepmisc-costes: sonda apagada por defecto y sin efecto", () => {
  it("vivo: no acumula apagada; encendida da mismas posiciones y temporizadores", () => {
    expect(upkeepProbe.on).toBe(false);
    const original = Math.random;
    Math.random = aleatorio;
    try {
      const sinSonda = corrida("vivo", false);
      expect(sinSonda.upCalls).toBe(0);
      expect(sinSonda.miCalls).toBe(0);
      expect(sinSonda.upTotal).toBe(0);
      expect(sinSonda.miTotal).toBe(0);
      const conSonda = corrida("vivo", true);
      expect(conSonda.snap).toEqual(sinSonda.snap);
      expect(conSonda.upCalls).toBe(120);
      expect(conSonda.miCalls).toBe(120);
      expect(Math.abs(conSonda.upSuma - conSonda.upTotal)).toBeLessThanOrEqual(Math.max(0.05, conSonda.upTotal * 0.15));
      expect(Math.abs(conSonda.miSuma - conSonda.miTotal)).toBeLessThanOrEqual(Math.max(0.05, conSonda.miTotal * 0.15));
    } finally {
      Math.random = original; upkeepProbe.on = false; upkeepProbe.reset();
    }
  });

  it("estasis, patrulla y quemadura: encendida da el mismo estado que apagada", () => {
    const original = Math.random;
    Math.random = aleatorio;
    try {
      for (const estado of ["estasis", "patrulla", "quemadura"] as Estado[]) {
        const sinSonda = corrida(estado, false);
        const conSonda = corrida(estado, true);
        expect(conSonda.snap).toEqual(sinSonda.snap);
        expect(conSonda.upCalls).toBe(120);
        expect(conSonda.miCalls).toBe(120);
      }
      expect(corrida("estasis", true).snap.stasis).toBe(true);
      expect(corrida("quemadura", true).snap.timers).toBeDefined();
    } finally {
      Math.random = original; upkeepProbe.on = false; upkeepProbe.reset();
    }
  });
});
