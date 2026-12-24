// Sonda de Waves.update (waves.ts wavesProbe): apagada por defecto y sin efecto;
// encendida subdivide sin cambiar spawns ni progresion. La medicion vive en
// tools/waves-costes.ts.
import "./cortesdom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Dummy } from "../src/game/dummies";
import { HUMANOID_FOR_KIND, humanoidBasePose, type EnemyModel } from "../src/game/enemymodels";
import { Waves, wavesProbe, type WaveEvents } from "../src/game/waves";
import { buildHumanoid } from "./glb1612";

const DT = 1 / 60;
let semilla = 12345;
const aleatorio = () => { semilla ^= semilla << 13; semilla ^= semilla >>> 17; semilla ^= semilla << 5; return ((semilla >>> 0) / 4294967296); };
Dummy.weaponProvider = null;
function corrida(conSonda: boolean, estado: "oleada" | "entre") {
  semilla = 12345;
  const P = new THREE.Vector3(0, 0, 0);
  const dummies: Dummy[] = [];
  const conteos = { waveStart: 0, waveEnd: 0, hits: 0, shots: 0 };
  const ev = {
    onWaveEnd: () => { conteos.waveEnd++; },
    onWaveStart: () => { conteos.waveStart++; },
    onAllDone: () => {},
    onPlayerHit: () => { conteos.hits++; },
    onEnemyShot: () => { conteos.shots++; },
    onWarn: () => {},
    onFoeShot: () => {},
  } as unknown as WaveEvents;
  const w = new Waves(new THREE.Scene(), dummies, { appendChild: () => {} } as unknown as HTMLElement, () => P, () => {}, ev);
  const I = w as unknown as { queue: unknown[]; alive: Dummy[]; orbs: unknown[]; pauseT: number };
  const cam = new THREE.PerspectiveCamera();
  const adjuntos = new Set<Dummy>();
  const adjuntar = (d: Dummy) => {
    const key = d.kind.key;
    if (adjuntos.has(d) || !HUMANOID_FOR_KIND[key]) return;
    adjuntos.add(d);
    const m = buildHumanoid(HUMANOID_FOR_KIND[key]);
    humanoidBasePose(m.root, m.rig);
    for (const o of m.rig.values()) o.userData.rest ??= { p: o.position.clone(), r: o.rotation.clone() };
    (d as unknown as { useModel(m: EnemyModel, l: boolean): void }).useModel({ root: m.root, rig: m.rig, humanoid: true, fromGlb: false } as EnemyModel, false);
  };
  const paso = () => {
    const vivos = dummies.filter((d) => d.alive && !d.gone);
    for (const d of vivos) adjuntar(d);
    for (const d of vivos) d.update(DT, cam, 800, 600);
    w.update(DT);
  };
  w.start();
  wavesProbe.reset(); wavesProbe.on = conSonda;
  for (let i = 0; i < 60; i++) paso();
  if (estado === "entre") {
    I.queue.length = 0;
    for (const d of I.alive) (d as unknown as { alive: boolean }).alive = false;
    for (let i = 0; i < 5; i++) paso();
    I.pauseT = 1e9;
    for (let i = 0; i < 60; i++) paso();
  } else {
    for (let i = 0; i < 120; i++) paso();
  }
  wavesProbe.on = false;
  const r2 = (x: number) => Math.round(100 * x) / 100;
  return {
    snap: {
      index: w.index, queue: I.queue.length, living: I.alive.filter((d) => d.alive).length,
      spawned: dummies.length, orbs: I.orbs.length, ...conteos,
      enemigos: dummies.map((d) => [d.kind.key, r2(d.group.position.x), r2(d.group.position.z), r2(d.health), d.alive]),
    },
    calls: wavesProbe.calls, spawnCalls: wavesProbe.spawnCalls, total: wavesProbe.totalMs,
    suma: wavesProbe.paintMs + wavesProbe.orbsMs + wavesProbe.buffMs + wavesProbe.squadBlackMs + wavesProbe.domesMs
      + wavesProbe.tellKeepMs + wavesProbe.burstsMs + wavesProbe.aimsMs + wavesProbe.strikesMs
      + wavesProbe.salvoVolleyMs + wavesProbe.spawnSegMs + wavesProbe.progressMs,
  };
}

describe("waves-costes: sonda apagada por defecto y sin efecto", () => {
  it("oleada: no acumula apagada; encendida da mismos spawns, progresion y posiciones", () => {
    expect(wavesProbe.on).toBe(false);
    const original = Math.random;
    Math.random = aleatorio;
    try {
      corrida(false, "oleada"); // calienta caches de una sola vez (geometrías/modelos); no se compara
      const sinSonda = corrida(false, "oleada");
      expect(sinSonda.calls).toBe(0);
      expect(sinSonda.spawnCalls).toBe(0);
      expect(sinSonda.total).toBe(0);
      const conSonda = corrida(true, "oleada");
      expect(conSonda.snap).toEqual(sinSonda.snap);
      expect(conSonda.snap.spawned).toBe(6);
      expect(conSonda.calls).toBe(180);
      expect(conSonda.spawnCalls).toBeGreaterThanOrEqual(5);
      expect(conSonda.total).toBeGreaterThan(0);
      expect(Math.abs(conSonda.suma - conSonda.total)).toBeLessThanOrEqual(Math.max(0.05, conSonda.total * 0.15));
    } finally {
      Math.random = original; wavesProbe.on = false; wavesProbe.reset();
    }
  });

  it("entre oleadas: encendida da la misma progresion que apagada", () => {
    const original = Math.random;
    Math.random = aleatorio;
    try {
      const sinSonda = corrida(false, "entre");
      const conSonda = corrida(true, "entre");
      expect(conSonda.snap).toEqual(sinSonda.snap);
      expect(conSonda.snap.waveEnd).toBe(1);
      expect(conSonda.snap.living).toBe(0);
      expect(conSonda.calls).toBe(125);
    } finally {
      Math.random = original; wavesProbe.on = false; wavesProbe.reset();
    }
  });
});
