// Coste por tick del sistema de jefes subdividido por tramos reales desde los wrappers
// B: CoreBossFight.update (waves.ts:734) y StageBossFight.update (bossfight.ts:94),
// con coreboss.ts/stageboss.ts como caja negra dentro de su tramo step. ANTES: sin
// sonda, cronometraje externo de cada update con el resumen observable (fase, modo,
// ataques, avisos). DESPUES (si existen coreProbe/stageProbe): tramos por tick
// (suma = total) + ticks de transicion de fase medidos aparte en el estimulo.
// Llamadores reales: raid.ts:1644-1645 (por tick, dt de la sala) tras construirlos en
// raid.ts:1691 (core) y :1715 (etapa). Aqui dt=1/60 fijo, jugador fijo en el rig,
// mundo stub que crea Dummies reales de modulo/parte como raid.ts:1694-1698,1719-1723.
// Fases (reproducibles con estimulos entre ticks, declarados en preparar):
//  - core-p1: nucleo cerrado con 4 modulos; core-p2: modulos muertos (open) y nucleo
//    al 50 % (oleada+invocacion); core-p3: nucleo al 25 % (2 modulos nuevos, doble laser).
//  - etapa-<kind>-p1: los 4 tipos en fase 1 (carrion, butcher, overcharge, polymorph).
//  - etapa-carrion-p2: nodulos muertos y cuerpo al 55 % (fase 2, nodulos reaparecen).
// No reproducidos: raid.bossPhases (warden/boss/mech, necesita Raid entera) y los
// volleys de jefe de oleadas (turno 62, ~0 sin jefe en la muestra).
import * as THREE from "three";
import { rig } from "../tests/salabot";
import { RAID_THEMES, type RaidMap } from "../src/game/raidgen";
import { TASK_KINDS } from "../src/game/roomtask";
import { Dummy, KINDS, randomLook } from "../src/game/dummies";
import { CoreBossFight, type CoreFightWorld } from "../src/game/waves";
import { StageBossFight, type StageFightWorld } from "../src/game/bossfight";
import type { StageBossKind } from "../src/game/stageboss";
import * as wavesMod from "../src/game/waves";
import * as bossfightMod from "../src/game/bossfight";

{
  const grad = { addColorStop: () => {} };
  const ctx = new Proxy({}, { get: (_t, k) => k === "createRadialGradient" || k === "createLinearGradient" ? () => grad : () => ({ data: new Uint8ClampedArray(4) }), set: () => true });
  const element = (): any => ({
    width: 0, height: 0, style: {}, dataset: {}, children: [] as unknown[], classList: { add() {}, remove() {}, toggle() {} },
    appendChild(c: any) { this.children.push(c); c.parentElement = this; return c; },
    remove() {}, removeChild() {}, addEventListener() {}, setAttribute() {},
    querySelector() { return element(); }, querySelectorAll() { return []; },
    getContext() { return ctx; }, innerHTML: "", textContent: "", className: "",
  });
  (globalThis as unknown as { document: unknown }).document = {
    createElement: () => element(), createElementNS: () => element(), getElementById: () => element(),
    documentElement: element(), querySelectorAll: () => [], body: { classList: { contains: () => false } },
  };
}

interface CoreProbe {
  on: boolean;
  dmgMs: number; stepMs: number; eventsMs: number; fxMs: number; coreMs: number; modsMs: number; laserMs: number; waveMs: number;
  totalMs: number; calls: number;
  reset(): void;
}
interface StageProbe {
  on: boolean;
  dmgMs: number; stepMs: number; eventsMs: number; bodyMs: number; partsMs: number; telegraphMs: number; hitMs: number;
  totalMs: number; calls: number;
  reset(): void;
}
const coreProbe = (wavesMod as unknown as { coreProbe?: CoreProbe }).coreProbe;
const stageProbe = (bossfightMod as unknown as { stageProbe?: StageProbe }).stageProbe;
const forced = (first: number) => (m: RaidMap) => { m.rooms.filter((x) => x.kind === "fight").forEach((f, k) => { f.goal = TASK_KINDS[(first + k) % TASK_KINDS.length]; f.limit = 0; }); };
type Caso = { id: string; seed: number; opts: Parameters<typeof rig>[0] };
const CASOS: Caso[] = [
  { id: "objetivos-t0", seed: 3, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[0].id }, prep: forced(0) } },
  { id: "objetivos-t5", seed: 503, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[5].id }, prep: forced(5) } },
  { id: "secretas-con", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena", secrets: true } } },
  { id: "secretas-sin", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena" } } },
];
const mediana = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const us = (ms: number) => Math.round(ms * 1000);
const DT = 1 / 60;
const overlay = { appendChild: () => {} } as unknown as HTMLElement;
Dummy.weaponProvider = null;

const poblacion: Record<string, Record<string, number>> = {};
for (const caso of CASOS) {
  const r = rig(caso.opts, caso.seed);
  const cuenta: Record<string, number> = {};
  for (const room of r.map.rooms) for (const e of room.enemies) {
    const k = typeof e === "string" ? e : (e as { key?: string })?.key ?? String(e);
    if (k === "core" || k === "carrion" || k === "butcher" || k === "overcharge" || k === "polymorph" || k === "warden") cuenta[k] = (cuenta[k] ?? 0) + 1;
  }
  poblacion[caso.id] = cuenta;
  console.log(`${caso.id}: jefes=${JSON.stringify(cuenta)}`);
  r.raid.end();
}

function dummyDe(kind: keyof typeof KINDS, nombre: string, pos: THREE.Vector3) {
  return new Dummy({ ...KINDS[kind] }, nombre, pos, overlay, () => {}, randomLook());
}
function contar(xs: string[]) { const m: Record<string, number> = {}; for (const x of xs) m[x] = (m[x] ?? 0) + 1; return m; }

type EstadoId = "core-p1" | "core-p2" | "core-p3" | "carrion-p1" | "butcher-p1" | "overcharge-p1" | "polymorph-p1" | "carrion-p2";
function preparar(estado: EstadoId) {
  const P = new THREE.Vector3(10, 0, 6);
  const anuncios: string[] = [];
  let hits = 0;
  const transiciones: number[] = [];
  const crono = { ms: 0 };
  const paso = (tick: () => void) => { const t0 = performance.now(); tick(); crono.ms = performance.now() - t0; return crono.ms; };
  if (estado.startsWith("core")) {
    const scene = new THREE.Scene();
    const core = dummyDe("core", "boss-core", new THREE.Vector3(0, 2.7, 0));
    const modulos: Dummy[] = [];
    let summons = 0;
    const world: CoreFightWorld = {
      player: () => P,
      hit: () => { hits++; },
      spawnModule: (hp) => {
        const m = dummyDe("coremod", `mod-${modulos.length}`, core.group.position.clone());
        m.chase = null; m.layers[0].max = m.layers[0].value = hp;
        modulos.push(m); return m;
      },
      summon: (n) => { summons += n; },
      announce: (k) => { anuncios.push(k); },
      radius: 14,
    };
    const fight = new CoreBossFight(scene, core, world, 777);
    const tick = () => fight.update(DT);
    const hastaFase = (n: number) => { for (let i = 0; i < 240 && fight.state.phase < n; i++) transiciones.push(paso(tick) * 1000); };
    for (let i = 0; i < 60; i++) paso(tick);
    if (estado !== "core-p1") {
      for (const m of modulos) if (m.alive) m.layers[0].value = 0;
      core.layers[0].value = Math.round(core.layers[0].max * 0.5);
      hastaFase(2);
      for (let i = 0; i < 60; i++) paso(tick);
    }
    if (estado === "core-p3") {
      core.layers[0].value = Math.round(core.layers[0].max * 0.25);
      hastaFase(3);
      for (let i = 0; i < 60; i++) paso(tick);
    }
    const resumen = () => ({
      phase: fight.state.phase, open: fight.state.open, hp: Math.round(fight.state.hp),
      attack: fight.state.attack ? `${fight.state.attack.kind}/${fight.state.attack.stage}` : null,
      modulos: modulos.length, modulosVivos: fight.state.modules.filter((m) => m.alive).length,
      summons, hits, anuncios: contar(anuncios),
      transicionUs: transiciones.length ? Math.round(mediana(transiciones)) : 0, transiciones: transiciones.length,
    });
    return { paso: () => paso(tick), resumen, fight };
  }
  const kind = (estado.startsWith("carrion") ? "carrion" : estado.split("-")[0]) as StageBossKind;
  const scene = new THREE.Scene();
  const boss = dummyDe(kind, `boss-${kind}`, new THREE.Vector3(0, 0, 0));
  const partes: Dummy[] = [];
  const world: StageFightWorld = {
    player: () => P,
    centre: () => new THREE.Vector3(0, 0, 0),
    hit: () => { hits++; },
    spawnPart: (part, hp) => {
      const m = dummyDe(part, `${part}-${partes.length}`, new THREE.Vector3(0, 0, 0));
      m.chase = null; m.layers[0].max = m.layers[0].value = hp;
      partes.push(m); return m;
    },
    announce: (k) => { anuncios.push(k); },
    radius: 14,
  };
  const fight = new StageBossFight(scene, boss, kind, world, 4242);
  const tick = () => fight.update(DT);
  for (let i = 0; i < 60; i++) paso(tick);
  if (estado === "carrion-p2") {
    for (const p of partes) if (p.alive) p.layers[0].value = 0;
    boss.layers[0].value = Math.round(boss.layers[0].max * 0.55);
    for (let i = 0; i < 240 && fight.state.phase < 2; i++) transiciones.push(paso(tick) * 1000);
    for (let i = 0; i < 60; i++) paso(tick);
  }
  const resumen = () => ({
    phase: fight.state.phase, mode: fight.state.mode, hp: Math.round(fight.state.hp),
    attack: fight.state.attack ? `${fight.state.attack.kind}/${fight.state.attack.stage}` : null,
    partes: partes.length, partesVivas: fight.state.parts.filter((p) => p.alive).length,
    clone: !!fight.state.clone?.alive, hits, anuncios: contar(anuncios),
    transicionUs: transiciones.length ? Math.round(mediana(transiciones)) : 0, transiciones: transiciones.length,
  });
  return { paso: () => paso(tick), resumen, fight };
}
function corridaExterna(estado: EstadoId) {
  const { paso, resumen } = preparar(estado);
  const tiempos: number[] = [];
  for (let i = 0; i < 600; i++) tiempos.push(paso());
  return { medianaUs: us(mediana(tiempos)), totalUs: us(tiempos.reduce((a, b) => a + b, 0)), ...resumen() };
}
function corridaSondaCore(estado: EstadoId) {
  if (!coreProbe) return undefined;
  const { paso, resumen } = preparar(estado);
  coreProbe.reset(); coreProbe.on = true;
  for (let i = 0; i < 600; i++) paso();
  coreProbe.on = false;
  const n = Math.max(1, coreProbe.calls);
  const por = (ms: number) => us(ms / n);
  const suma = coreProbe.dmgMs + coreProbe.stepMs + coreProbe.eventsMs + coreProbe.fxMs + coreProbe.coreMs + coreProbe.modsMs + coreProbe.laserMs + coreProbe.waveMs;
  return {
    calls: coreProbe.calls, totalUs: por(coreProbe.totalMs), dmgUs: por(coreProbe.dmgMs), stepUs: por(coreProbe.stepMs),
    eventsUs: por(coreProbe.eventsMs), fxUs: por(coreProbe.fxMs), coreUs: por(coreProbe.coreMs), modsUs: por(coreProbe.modsMs),
    laserUs: por(coreProbe.laserMs), waveUs: por(coreProbe.waveMs), difUs: us(Math.abs(suma - coreProbe.totalMs) / n),
    ...resumen(),
  };
}
function corridaSondaStage(estado: EstadoId) {
  if (!stageProbe) return undefined;
  const { paso, resumen } = preparar(estado);
  stageProbe.reset(); stageProbe.on = true;
  for (let i = 0; i < 600; i++) paso();
  stageProbe.on = false;
  const n = Math.max(1, stageProbe.calls);
  const por = (ms: number) => us(ms / n);
  const suma = stageProbe.dmgMs + stageProbe.stepMs + stageProbe.eventsMs + stageProbe.bodyMs + stageProbe.partsMs + stageProbe.telegraphMs + stageProbe.hitMs;
  return {
    calls: stageProbe.calls, totalUs: por(stageProbe.totalMs), dmgUs: por(stageProbe.dmgMs), stepUs: por(stageProbe.stepMs),
    eventsUs: por(stageProbe.eventsMs), bodyUs: por(stageProbe.bodyMs), partsUs: por(stageProbe.partsMs),
    telegraphUs: por(stageProbe.telegraphMs), hitUs: por(stageProbe.hitMs), difUs: us(Math.abs(suma - stageProbe.totalMs) / n),
    ...resumen(),
  };
}

const ESTADOS: EstadoId[] = ["core-p1", "core-p2", "core-p3", "carrion-p1", "butcher-p1", "overcharge-p1", "polymorph-p1", "carrion-p2"];
const salida: Record<string, unknown> = { sonda: !!(coreProbe && stageProbe), dt: DT, poblacionJefes: poblacion, estados: {} };
for (const estado of ESTADOS) {
  const ext = corridaExterna(estado);
  const fila: Record<string, unknown> = { ext };
  if (coreProbe && stageProbe) {
    fila.sonda = estado.startsWith("core") ? corridaSondaCore(estado) : corridaSondaStage(estado);
    fila.extApagada = corridaExterna(estado);
  }
  (salida.estados as Record<string, unknown>)[estado] = fila;
  console.log(`${estado} ext=${JSON.stringify(ext)}${fila.sonda ? ` sonda=${JSON.stringify(fila.sonda)} extApagada=${JSON.stringify(fila.extApagada)}` : ""}`);
}
console.log(JSON.stringify(salida, null, 1));
