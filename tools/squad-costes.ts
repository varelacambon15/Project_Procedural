// Coste por tick del sistema de escuadra (src/game/squad.ts Squad.tick:69) subdividido
// por tramos reales desde squad.ts, sin tocar squadai.ts (sus funciones quedan dentro
// del tramo que las llama) ni waves.ts (su trabajo tras tick() no se cuenta).
// ANTES: sin sonda, cronometraje externo de cada squad.tick (mediana por tick) con el
// resumen observable del lote. DESPUES (si existe squadProbe): tramos
// prep/roles/dyn/peek/hurt/threat/holdSupp/avisos/gren por tick + coste por llamada
// del reparto de roles (cada 0,5 s) y total por tick.
// Llamador real: Waves.squadTick(dt) waves.ts:565->427, dt de frame; aqui dt=1/60 fijo,
// now acumulado como waves.clock. covers() replica el filtro de waves.ts:418-425 sobre
// las cajas que deja el rig de la muestra; env.los/open replican waves.squadEnv():413-414.
// Estados (posiciones fijas: el snapshot quewaves pasaria cada tick, sin simular Dummy):
//  - combate: 6 miembros que ven al jugador (capitan, comandante, medico, francotirador,
//    fusilero con hurt 0,9 y guardian), alcance>0 en los de distancia.
//  - sinver: los mismos tras 60 ticks viendo; luego nadie ve (supresion/ganada flush).
//  - amenaza: combate + amenaza de granada constante sobre el fusilero (age 10, r 4).
//  - solo: 1 fusilero que ve al jugador (minimo del llamador; covers() no se pide).
// Uso: npx vite-node tools/squad-costes.ts
import * as THREE from "three";
import { rig } from "../tests/salabot";
import { RAID_THEMES, type RaidMap } from "../src/game/raidgen";
import { TASK_KINDS } from "../src/game/roomtask";
import { Squad, type SquadMember } from "../src/game/squad";
import { blockers, segmentBlocked, setBlockers } from "../src/game/projblock";
import * as squadMod from "../src/game/squad";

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
let cajasRig: THREE.Box3[] = [];
for (const caso of CASOS) {
  const r = rig(caso.opts, caso.seed);
  const cuenta: Record<string, number> = {};
  for (const room of r.map.rooms) for (const e of room.enemies) {
    const k = typeof e === "string" ? e : (e as { key?: string })?.key ?? String(e);
    cuenta[k] = (cuenta[k] ?? 0) + 1;
  }
  poblacion[caso.id] = cuenta;
  if (!cajasRig.length) cajasRig = [...blockers()];
  console.log(`${caso.id}: enemigos=${Object.values(cuenta).reduce((a, b) => a + b, 0)} blockersTrasRig=${blockers().length}`);
  r.raid.end();
}
console.log(`cajasRig=${cajasRig.length}`);

interface SquadProbe {
  on: boolean;
  prepMs: number; rolesMs: number; dynMs: number; peekMs: number; hurtMs: number; threatMs: number;
  holdSuppMs: number; avisosMs: number; grenMs: number; totalMs: number; calls: number;
  roleMs: number; roleCalls: number;
  reset(): void;
}
const probe = (squadMod as unknown as { squadProbe?: SquadProbe }).squadProbe;
const PLAYER = { x: 0, z: 0 };
const _va = new THREE.Vector3(), _vb = new THREE.Vector3();
function covers() {
  const out: { min: { x: number; z: number }; max: { x: number; z: number } }[] = [];
  for (const b of blockers()) {
    const w = b.max.x - b.min.x, d = b.max.z - b.min.z;
    if (b.max.y - b.min.y >= 0.9 && b.min.y < 0.5 && Math.min(w, d) >= 0.4 && Math.max(w, d) <= 6) out.push({ min: { x: b.min.x, z: b.min.z }, max: { x: b.max.x, z: b.max.z } });
  }
  return out;
}
function envDe(threats: { id: number; at: { x: number; z: number }; r: number; age: number }[]) {
  const at = (p: { x: number; z: number }, y: number, o: THREE.Vector3) => o.set(p.x, y, p.z);
  return {
    threats,
    los: (a: { x: number; z: number }, b: { x: number; z: number }) => !segmentBlocked(at(a, 1.3, _va), at(b, 1.4, _vb)),
    open: (a: { x: number; z: number }, b: { x: number; z: number }) => !segmentBlocked(at(a, 0.7, _va), at(b, 0.7, _vb)),
  };
}
type Estado = "combate" | "sinver" | "amenaza" | "solo";
function miembrosDe(estado: Estado): SquadMember[] {
  if (estado === "solo") return [{ num: 5, key: "cyberrifle", pos: { x: 8, z: 6 }, alive: true, sees: true, reach: 20, hurt: 0, shots: 0 }];
  const sees = estado !== "sinver";
  return [
    { num: 1, key: "cybercaptain", pos: { x: 10, z: 4 }, alive: true, sees, reach: 20, hurt: 0, shots: 0 },
    { num: 2, key: "commander", pos: { x: -9, z: 7 }, alive: true, sees, reach: 20, hurt: 0, shots: 0 },
    { num: 3, key: "medic", pos: { x: -6, z: -10 }, alive: true, sees, reach: 14, hurt: 0, shots: 0 },
    { num: 4, key: "sniper", pos: { x: 16, z: -14 }, alive: true, sees, reach: 30, hurt: 0, shots: 0 },
    { num: 5, key: "cyberrifle", pos: { x: 7, z: 9 }, alive: true, sees, reach: 20, hurt: 0.9, shots: 0 },
    { num: 6, key: "guardian", pos: { x: 3, z: -6 }, alive: true, sees, reach: 0, hurt: 0, shots: 0 },
  ];
}
function threatsDe(estado: Estado) {
  return estado === "amenaza" ? [{ id: 7, at: { x: 7, z: 9 }, r: 4, age: 10 }] : [];
}
function preparar(estado: Estado) {
  setBlockers(cajasRig);
  const sq = new Squad();
  const members = miembrosDe(estado);
  const env = envDe(threatsDe(estado));
  let now = 0;
  const paso = () => { now += DT; return sq.tick(DT, now, members, PLAYER, covers, env); };
  for (let i = 0; i < 60; i++) paso();
  if (estado === "sinver") for (const m of members) m.sees = false;
  return { sq, paso, members };
}
function resumen(outs: ReturnType<Squad["tick"]>[]) {
  return {
    goals: outs[outs.length - 1]?.goals.size ?? 0,
    holding: outs.reduce((a, o) => a + o.holding.size, 0),
    grenades: outs.reduce((a, o) => a + o.grenades.length, 0),
    turrets: outs.reduce((a, o) => a + o.turrets.length, 0),
    domes: outs.reduce((a, o) => a + o.domes.length, 0),
    mines: outs.reduce((a, o) => a + o.mines.length, 0),
    suppress: outs.reduce((a, o) => a + o.suppress.size, 0),
    running: outs.reduce((a, o) => a + o.running.size, 0),
    callouts: outs.reduce((a, o) => a + o.callouts.length, 0),
  };
}
function corridaExterna(estado: Estado) {
  const { paso } = preparar(estado);
  const tiempos: number[] = [], outs: ReturnType<Squad["tick"]>[] = [];
  for (let i = 0; i < 600; i++) { const t0 = performance.now(); outs.push(paso()); tiempos.push(performance.now() - t0); }
  return { medianaUs: us(mediana(tiempos)), totalUs: us(tiempos.reduce((a, b) => a + b, 0)), ...resumen(outs) };
}
function corridaSonda(estado: Estado) {
  if (!probe) return undefined;
  const { paso } = preparar(estado);
  probe.reset(); probe.on = true;
  const outs: ReturnType<Squad["tick"]>[] = [];
  for (let i = 0; i < 600; i++) outs.push(paso());
  probe.on = false;
  const n = Math.max(1, probe.calls);
  const por = (ms: number) => us(ms / n);
  return {
    calls: probe.calls, totalUs: por(probe.totalMs),
    prepUs: por(probe.prepMs), rolesUs: por(probe.rolesMs), dynUs: por(probe.dynMs),
    peekUs: por(probe.peekMs), hurtUs: por(probe.hurtMs), threatUs: por(probe.threatMs),
    holdSuppUs: por(probe.holdSuppMs), avisosUs: por(probe.avisosMs), grenUs: por(probe.grenMs),
    difUs: us(Math.abs(probe.prepMs + probe.rolesMs + probe.dynMs + probe.peekMs + probe.hurtMs + probe.threatMs + probe.holdSuppMs + probe.avisosMs + probe.grenMs - probe.totalMs) / n),
    roleCalls: probe.roleCalls, roleUs: probe.roleCalls ? us(probe.roleMs / probe.roleCalls) : 0,
    ...resumen(outs),
  };
}

const ESTADOS: Estado[] = ["combate", "sinver", "amenaza", "solo"];
const salida: Record<string, unknown> = { sonda: !!probe, dt: DT, poblacion, cajasRig: cajasRig.length, estados: {} };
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
console.log(JSON.stringify(salida, null, 1));
