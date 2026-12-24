// Sondas de jefes (waves.ts coreProbe, bossfight.ts stageProbe): apagadas por defecto
// y sin efecto; encendidas subdividen sin cambiar fase ni emisiones. La medicion
// vive en tools/boss-costes.ts.
import "./cortesdom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Dummy, KINDS, randomLook } from "../src/game/dummies";
import { CoreBossFight, coreProbe, type CoreFightWorld } from "../src/game/waves";
import { StageBossFight, stageProbe, type StageFightWorld } from "../src/game/bossfight";

const DT = 1 / 60;
const overlay = { appendChild: () => {} } as unknown as HTMLElement;
Dummy.weaponProvider = null;
function dummyDe(kind: keyof typeof KINDS, nombre: string) {
  return new Dummy({ ...KINDS[kind] }, nombre, new THREE.Vector3(0, 0, 0), overlay, () => {}, randomLook());
}
function contar(xs: string[]) { const m: Record<string, number> = {}; for (const x of xs) m[x] = (m[x] ?? 0) + 1; return m; }
let semilla = 12345;
const aleatorio = () => { semilla ^= semilla << 13; semilla ^= semilla >>> 17; semilla ^= semilla << 5; return ((semilla >>> 0) / 4294967296); };
const r2 = (x: number) => Math.round(100 * x) / 100;

function corridaCore(conSonda: boolean) {
  semilla = 12345;
  const P = new THREE.Vector3(10, 0, 6);
  const anuncios: string[] = [];
  let hits = 0;
  const modulos: Dummy[] = [];
  const core = dummyDe("core", "boss-core");
  const world: CoreFightWorld = {
    player: () => P,
    hit: () => { hits++; },
    spawnModule: (hp) => {
      const m = dummyDe("coremod", `mod-${modulos.length}`);
      m.chase = null; m.layers[0].max = m.layers[0].value = hp;
      modulos.push(m); return m;
    },
    summon: () => {},
    announce: (k) => { anuncios.push(k); },
    radius: 14,
  };
  const fight = new CoreBossFight(new THREE.Scene(), core, world, 777);
  coreProbe.reset(); coreProbe.on = conSonda;
  for (let i = 0; i < 180; i++) fight.update(DT);
  coreProbe.on = false;
  return {
    snap: {
      phase: fight.state.phase, open: fight.state.open, t: r2(fight.state.t), hp: Math.round(fight.state.hp),
      attack: fight.state.attack ? `${fight.state.attack.kind}/${fight.state.attack.stage}` : null,
      modsVivos: fight.state.modules.filter((m) => m.alive).length,
      modHp: fight.state.modules.map((m) => Math.round(m.hp)),
      modulos: modulos.length, hits, anuncios: contar(anuncios),
    },
    calls: coreProbe.calls, total: coreProbe.totalMs,
    suma: coreProbe.dmgMs + coreProbe.stepMs + coreProbe.eventsMs + coreProbe.fxMs + coreProbe.coreMs + coreProbe.modsMs + coreProbe.laserMs + coreProbe.waveMs,
  };
}
function corridaStage(conSonda: boolean) {
  semilla = 12345;
  const P = new THREE.Vector3(10, 0, 6);
  const anuncios: string[] = [];
  let hits = 0;
  const boss = dummyDe("carrion", "boss-carrion");
  const world: StageFightWorld = {
    player: () => P,
    centre: () => new THREE.Vector3(0, 0, 0),
    hit: () => { hits++; },
    spawnPart: (part, hp) => {
      const m = dummyDe(part, `part-${part}-${hp}`);
      m.chase = null; m.layers[0].max = m.layers[0].value = hp;
      return m;
    },
    announce: (k) => { anuncios.push(k); },
    radius: 14,
  };
  const fight = new StageBossFight(new THREE.Scene(), boss, "carrion", world, 4242);
  stageProbe.reset(); stageProbe.on = conSonda;
  for (let i = 0; i < 180; i++) fight.update(DT);
  stageProbe.on = false;
  return {
    snap: {
      phase: fight.state.phase, mode: fight.state.mode, t: r2(fight.state.t), hp: Math.round(fight.state.hp),
      attack: fight.state.attack ? `${fight.state.attack.kind}/${fight.state.attack.stage}` : null,
      partesVivas: fight.state.parts.filter((p) => p.alive).length,
      hits, anuncios: contar(anuncios),
    },
    calls: stageProbe.calls, total: stageProbe.totalMs,
    suma: stageProbe.dmgMs + stageProbe.stepMs + stageProbe.eventsMs + stageProbe.bodyMs + stageProbe.partsMs + stageProbe.telegraphMs + stageProbe.hitMs,
  };
}

describe("boss-costes: sondas apagadas por defecto y sin efecto", () => {
  it("core: no acumula apagada; encendida da misma fase y emisiones", () => {
    expect(coreProbe.on).toBe(false);
    const original = Math.random;
    Math.random = aleatorio;
    try {
      corridaCore(false); // calienta caches de una sola vez; no se compara
      const sinSonda = corridaCore(false);
      expect(sinSonda.calls).toBe(0);
      expect(sinSonda.total).toBe(0);
      const conSonda = corridaCore(true);
      expect(conSonda.snap).toEqual(sinSonda.snap);
      expect(conSonda.calls).toBe(180);
      expect(conSonda.total).toBeGreaterThan(0);
      expect(Math.abs(conSonda.suma - conSonda.total)).toBeLessThanOrEqual(Math.max(0.05, conSonda.total * 0.15));
    } finally {
      Math.random = original; coreProbe.on = false; coreProbe.reset();
    }
  });

  it("etapa (carrion): encendida da la misma fase y emisiones que apagada", () => {
    expect(stageProbe.on).toBe(false);
    const original = Math.random;
    Math.random = aleatorio;
    try {
      const sinSonda = corridaStage(false);
      expect(sinSonda.calls).toBe(0);
      expect(sinSonda.total).toBe(0);
      const conSonda = corridaStage(true);
      expect(conSonda.snap).toEqual(sinSonda.snap);
      expect(conSonda.calls).toBe(180);
      expect(Math.abs(conSonda.suma - conSonda.total)).toBeLessThanOrEqual(Math.max(0.05, conSonda.total * 0.15));
    } finally {
      Math.random = original; stageProbe.on = false; stageProbe.reset();
    }
  });
});

