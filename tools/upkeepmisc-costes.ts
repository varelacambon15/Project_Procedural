// Coste de los bloques Upkeep (inicio de Dummy.update, dummies.ts:1968-2004) y Misc
// (tras la animacion, :2167-2222) subdivididos desde dummies.ts, sin tocar otros
// ficheros (stasisTick/timegrenade y gore quedan como cajas negras dentro de su tramo).
// ANTES: sin sonda, cronometraje externo de cada d.update (mediana por tick, incluye el
// resto de update). DESPUES (si existe upkeepProbe): subbloques de ambos bloques en
// 600 ticks por estado.
// Estados reproducibles (dt 1/60, 60 ticks de calentamiento excluidos):
//  - vivo: cyberrifle persiguiendo a 30 m (alcance 5, sin gateos de glitch/patrulla/burn).
//  - estasis: igual + stasisB={y:2,target:2,t:20,...} fijado tras el calentamiento.
//  - glitch: tipo glitch persiguiendo (su tramo Misc corre cada tick).
//  - patrulla: cyberrifle sin chase con path fijada (0,0,0)->(12,0,0) a 2 m/s.
//  - quemadura: cyberrifle persiguiendo con burnT=30, burnDps=2 fijados tras calentar.
// Uso: npx vite-node tools/upkeepmisc-costes.ts
import * as THREE from "three";
import { rig } from "../tests/salabot";
import { RAID_THEMES, type RaidMap } from "../src/game/raidgen";
import { TASK_KINDS } from "../src/game/roomtask";
import { Dummy, KINDS, randomLook } from "../src/game/dummies";
import { HUMANOID_FOR_KIND, humanoidBasePose, type EnemyModel } from "../src/game/enemymodels";
import { buildHumanoid } from "../tests/glb1612";
import * as dummiesMod from "../src/game/dummies";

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

interface UpkeepProbe {
  on: boolean;
  timersMs: number; calleesMs: number; stasisMs: number; groundMs: number; knockMs: number; fallHeldMs: number;
  upkeepTotalMs: number; upkeepCalls: number;
  glitchMs: number; pathMs: number; burnMs: number; springsMs: number;
  miscTotalMs: number; miscCalls: number;
  reset(): void;
}
const probe = (dummiesMod as unknown as { upkeepProbe?: UpkeepProbe }).upkeepProbe;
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
    if (HUMANOID_FOR_KIND[k]) cuenta[k] = (cuenta[k] ?? 0) + 1;
  }
  poblacion[caso.id] = cuenta;
  console.log(`${caso.id}: humanoides=${Object.values(cuenta).reduce((a, b) => a + b, 0)} ${JSON.stringify(cuenta)}`);
  r.raid.end();
}

const cam = new THREE.PerspectiveCamera();
Dummy.weaponProvider = null;
type Estado = "vivo" | "estasis" | "glitch" | "patrulla" | "quemadura";
function dummyDe(estado: Estado) {
  const key = estado === "glitch" ? "glitch" : "cyberrifle";
  const d = new Dummy({ ...KINDS[key] }, `um-${estado}`, new THREE.Vector3(), { appendChild: () => {} } as unknown as HTMLElement, () => {}, randomLook());
  const m = buildHumanoid(HUMANOID_FOR_KIND[key]);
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
  for (let i = 0; i < 60; i++) d.update(DT, cam, 800, 600);
  if (estado === "estasis") d.stasisB = { y: 2, target: 2, t: 20, fallV: 0, falling: false };
  if (estado === "quemadura") { x.burnT = 30; x.burnDps = 2; }
  return d;
}
function corridaExterna(d: Dummy) {
  const tiempos: number[] = [];
  for (let i = 0; i < 600; i++) { const t0 = performance.now(); d.update(DT, cam, 800, 600); tiempos.push(performance.now() - t0); }
  return { medianaUs: us(mediana(tiempos)), totalUs: us(tiempos.reduce((a, b) => a + b, 0)), posX: Math.round(100 * d.group.position.x) / 100, posZ: Math.round(100 * d.group.position.z) / 100, burnT: Math.round(10 * ((d as unknown as { burnT: number }).burnT)) / 10, stasis: !!d.stasisB };
}
function corridaSonda(estado: Estado) {
  if (!probe) return undefined;
  const d = dummyDe(estado);
  probe.reset(); probe.on = true;
  for (let i = 0; i < 600; i++) d.update(DT, cam, 800, 600);
  probe.on = false;
  const nu = Math.max(1, probe.upkeepCalls), nm = Math.max(1, probe.miscCalls);
  const por = (ms: number, n: number) => us(ms / n);
  return {
    upkeepCalls: probe.upkeepCalls, miscCalls: probe.miscCalls,
    upkeepUs: por(probe.upkeepTotalMs, nu), timersUs: por(probe.timersMs, nu), calleesUs: por(probe.calleesMs, nu),
    stasisUs: por(probe.stasisMs, nu), groundUs: por(probe.groundMs, nu), knockUs: por(probe.knockMs, nu), fallHeldUs: por(probe.fallHeldMs, nu),
    difUpUs: us(Math.abs(probe.timersMs + probe.calleesMs + probe.stasisMs + probe.groundMs + probe.knockMs + probe.fallHeldMs - probe.upkeepTotalMs) / nu),
    miscUs: por(probe.miscTotalMs, nm), glitchUs: por(probe.glitchMs, nm), pathUs: por(probe.pathMs, nm),
    burnUs: por(probe.burnMs, nm), springsUs: por(probe.springsMs, nm),
    difMiUs: us(Math.abs(probe.glitchMs + probe.pathMs + probe.burnMs + probe.springsMs - probe.miscTotalMs) / nm),
    posX: Math.round(100 * d.group.position.x) / 100, posZ: Math.round(100 * d.group.position.z) / 100, stasis: !!d.stasisB,
  };
}

const ESTADOS: Estado[] = ["vivo", "estasis", "glitch", "patrulla", "quemadura"];
const salida: Record<string, unknown> = { sonda: !!probe, dt: DT, poblacion, estados: {} };
for (const estado of ESTADOS) {
  const ext = corridaExterna(dummyDe(estado));
  const fila: Record<string, unknown> = { ext };
  if (probe) {
    fila.sonda = corridaSonda(estado);
    fila.extApagada = corridaExterna(dummyDe(estado));
  }
  (salida.estados as Record<string, unknown>)[estado] = fila;
  console.log(`${estado} ext=${JSON.stringify(ext)}${fila.sonda ? ` sonda=${JSON.stringify(fila.sonda)} extApagada=${JSON.stringify(fila.extApagada)}` : ""}`);
}
console.log(JSON.stringify(salida, null, 1));
