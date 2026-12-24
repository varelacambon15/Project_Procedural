// Coste por tick del sistema de oleadas (src/game/waves.ts Waves.update:538) subdividido
// por tramos reales desde waves.ts, sin tocar squad.ts ni dummies.ts: la llamada a
// Squad.tick (waves.ts:565) se cronometra como caja negra dentro de su tramo y
// Dummy.update se cronometra aparte en el bucle externo (en partida va en
// main.ts:3511-3513, fuera de Waves.update). ANTES: sin sonda, cronometraje externo
// de cada w.update y del bucle de Dummy.update. DESPUES (si existe wavesProbe):
// tramos paint/orbs/buff/squadBlack/domes/tellKeep/bursts/aims/strikes/salvoVolley/
// spawnSeg/progress por tick (suma = total; propio = total - squadBlack), spawns por
// llamada y total propio por tick.
// Llamador real: main.ts:3442 waves.update(wdt*ts) por tick de frame (dt escalado por
// hitstop/timeScale en :3440-3441); aqui dt=1/60 fijo. Tambien mobs en raid/hunt
// (main.ts:3446-3447). Sin start() la oleada no corre pero los tramos previos a
// waves.ts:625 si (escuadra incluida, con la lista vacia).
// Estados (jugador fijo en origen, campo abierto sin blockers, modelos humanoides
// adjuntos tras aparecer como en tests/ia-escuadra-sim.ts):
//  - oleada: start() de la oleada de diseno 0 (6 enemigos, spawn cada 0,45 s).
//  - entre: oleada vaciada (queue=[] y vivos dados por muertos) con pauseT enorme:
//    solo progresion/pausa cada tick.
//  - inactiva: Waves sin start(), sin enemigos.
//  - directos: 6 humanoides de spawnAt sin oleada (capitan, comandante, medico,
//    francotirador, fusilero, guardian) frente al jugador.
// Uso: npx vite-node tools/waves-costes.ts
import * as THREE from "three";
import { rig } from "../tests/salabot";
import { RAID_THEMES, type RaidMap } from "../src/game/raidgen";
import { TASK_KINDS } from "../src/game/roomtask";
import { Dummy } from "../src/game/dummies";
import { HUMANOID_FOR_KIND, humanoidBasePose, type EnemyModel } from "../src/game/enemymodels";
import { Waves, type WaveEvents } from "../src/game/waves";
import { buildHumanoid } from "../tests/glb1612";
import * as wavesMod from "../src/game/waves";
import { setBlockers } from "../src/game/projblock";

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

interface WavesProbe {
  on: boolean;
  paintMs: number; orbsMs: number; buffMs: number; squadBlackMs: number; domesMs: number;
  tellKeepMs: number; burstsMs: number; aimsMs: number; strikesMs: number; salvoVolleyMs: number;
  spawnSegMs: number; progressMs: number; totalMs: number; calls: number;
  spawnCalls: number;
  reset(): void;
}
const probe = (wavesMod as unknown as { wavesProbe?: WavesProbe }).wavesProbe;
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

const poblacion: Record<string, Record<string, number>> = {};
for (const caso of CASOS) {
  const r = rig(caso.opts, caso.seed);
  const cuenta: Record<string, number> = {};
  for (const room of r.map.rooms) for (const e of room.enemies) {
    const k = typeof e === "string" ? e : (e as { key?: string })?.key ?? String(e);
    cuenta[k] = (cuenta[k] ?? 0) + 1;
  }
  poblacion[caso.id] = cuenta;
  console.log(`${caso.id}: enemigos=${Object.values(cuenta).reduce((a, b) => a + b, 0)}`);
  r.raid.end();
}

setBlockers([]);
Dummy.weaponProvider = null;
type Estado = "oleada" | "entre" | "inactiva" | "directos";
interface Internos { queue: unknown[]; alive: Dummy[]; orbs: unknown[]; bursts: unknown[]; pauseT: number }
function preparar(estado: Estado) {
  setBlockers([]);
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
  const I = w as unknown as Internos;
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
    const t0 = performance.now();
    for (const d of vivos) d.update(DT, cam, 800, 600);
    const t1 = performance.now();
    w.update(DT);
    const t2 = performance.now();
    return { dummyMs: t1 - t0, wavesMs: t2 - t1 };
  };
  if (estado === "directos") {
    const kinds = ["cybercaptain", "commander", "medic", "sniper", "cyberrifle", "guardian"];
    const at: [number, number][] = [[6, 12], [-7, 11], [-4, 16], [10, 18], [3, 9], [0, 13]];
    kinds.forEach((k, i) => adjuntar(w.spawnAt(k as never, new THREE.Vector3(at[i][0], 0, at[i][1]))));
  } else if (estado !== "inactiva") {
    w.start();
  }
  for (let i = 0; i < 60; i++) paso();
  if (estado === "entre") {
    I.queue.length = 0;
    for (const d of I.alive) (d as unknown as { alive: boolean }).alive = false;
    for (let i = 0; i < 5; i++) paso();
    I.pauseT = 1e9;
  }
  const resumen = () => ({
    index: w.index, queue: I.queue.length, living: I.alive.filter((d) => d.alive).length,
    spawned: dummies.length, orbs: I.orbs.length, bursts: I.bursts.length,
    waveStart: conteos.waveStart, waveEnd: conteos.waveEnd, hits: conteos.hits, shots: conteos.shots,
  });
  return { paso, resumen };
}
function corridaExterna(estado: Estado) {
  const { paso, resumen } = preparar(estado);
  const tw: number[] = [], td: number[] = [];
  for (let i = 0; i < 600; i++) { const r = paso(); tw.push(r.wavesMs); td.push(r.dummyMs); }
  return { medianaUs: us(mediana(tw)), totalUs: us(tw.reduce((a, b) => a + b, 0)), dummyMedianaUs: us(mediana(td)), ...resumen() };
}
function corridaSonda(estado: Estado) {
  if (!probe) return undefined;
  const { paso, resumen } = preparar(estado);
  probe.reset(); probe.on = true;
  const td: number[] = [];
  for (let i = 0; i < 600; i++) td.push(paso().dummyMs);
  probe.on = false;
  const n = Math.max(1, probe.calls);
  const por = (ms: number) => us(ms / n);
  const suma = probe.paintMs + probe.orbsMs + probe.buffMs + probe.squadBlackMs + probe.domesMs + probe.tellKeepMs
    + probe.burstsMs + probe.aimsMs + probe.strikesMs + probe.salvoVolleyMs + probe.spawnSegMs + probe.progressMs;
  return {
    calls: probe.calls, totalUs: por(probe.totalMs), squadBlackUs: por(probe.squadBlackMs),
    propioUs: por(probe.totalMs - probe.squadBlackMs),
    paintUs: por(probe.paintMs), orbsUs: por(probe.orbsMs), buffUs: por(probe.buffMs), domesUs: por(probe.domesMs),
    tellKeepUs: por(probe.tellKeepMs), burstsUs: por(probe.burstsMs), aimsUs: por(probe.aimsMs),
    strikesUs: por(probe.strikesMs), salvoVolleyUs: por(probe.salvoVolleyMs),
    spawnSegUs: por(probe.spawnSegMs), progressUs: por(probe.progressMs),
    difUs: us(Math.abs(suma - probe.totalMs) / n),
    spawnCalls: probe.spawnCalls, spawnUs: probe.spawnCalls ? us(probe.spawnSegMs / probe.spawnCalls) : 0,
    dummyMedianaUs: us(mediana(td)),
    ...resumen(),
  };
}

const ESTADOS: Estado[] = ["oleada", "entre", "inactiva", "directos"];
const salida: Record<string, unknown> = { sonda: !!probe, dt: DT, poblacion, estados: {} };
for (const estado of ESTADOS) {
  const ext = corridaExterna(estado);
  const fila: Record<string, unknown> = { ext };
  if (probe) {
    fila.sonda = corridaSonda(estado);
    fila.extApagada = corridaExterna(estado);
  }
  (salida.estados as Record<string, unknown>)[estado] = fila;
  console.log(`${estado} ext=${JSON.stringify(ext)}${fila.sonda ? ` sonda=${JSON.stringify(fila.sonda)} extApagada=${JSON.stringify(fila.extApagada)}` : ""}`);
}
setBlockers([]);
console.log(JSON.stringify(salida, null, 1));
