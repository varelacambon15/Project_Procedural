// Coste del bloque de combate+movimiento de Dummy.update (dummies.ts:2005-2148 en esta
// base: if chase&&alive&&!held) subdividido desde el punto de llamada, sin tocar otros
// ficheros. ANTES: sin sonda, cronometraje externo de cada d.update (mediana por tick,
// incluye el resto de update) + disparos contados en el rig. DESPUES (si existe
// combatProbe en dummies.ts): subbloques prep/los/move/combat/turnWalk + llamadas LOS y
// disparos, 600 ticks por estado.
// Estados reproducibles (dt 1/60, 60 ticks de calentamiento excluidos):
//  - persigue: objetivo a 30 m, alcance 5, cd 99: solo desplazamiento (tipos SUB).
//  - alcance: objetivo a 10 m, alcance 20, cd 0, intervalo 0.5, needsLos, sin cajas:
//    ve, se reacomoda y dispara (cyberrifle).
//  - alcance-sinLOS: igual pero setBlockers con un muro entre ambos: no ve, no dispara y
//    avanza hacia el objetivo (cyberrifle).
// Uso: npx vite-node tools/combatmove-costes.ts
import * as THREE from "three";
import { rig } from "../tests/salabot";
import { RAID_THEMES, type RaidMap } from "../src/game/raidgen";
import { TASK_KINDS } from "../src/game/roomtask";
import { Dummy, KINDS, randomLook } from "../src/game/dummies";
import { HUMANOID_FOR_KIND, humanoidBasePose, type EnemyModel } from "../src/game/enemymodels";
import { buildHumanoid } from "../tests/glb1612";
import { setBlockers } from "../src/game/projblock";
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

interface CombatProbe {
  on: boolean;
  prepMs: number; losMs: number; moveMs: number; combatMs: number; turnWalkMs: number; totalMs: number;
  calls: number; losCalls: number; shots: number;
  reset(): void;
}
const probe = (dummiesMod as unknown as { combatProbe?: CombatProbe }).combatProbe;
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
setBlockers([]);

const cam = new THREE.PerspectiveCamera();
Dummy.weaponProvider = null;
type Estado = "persigue" | "alcance" | "alcance-sinLOS";
const MURO = new THREE.Box3(new THREE.Vector3(-30, 0, 4), new THREE.Vector3(30, 5, 4.6));
function dummyDe(key: string, estado: Estado) {
  setBlockers(estado === "alcance-sinLOS" ? [MURO] : []);
  const shots = { n: 0 };
  const d = new Dummy({ ...KINDS[key] }, `cm-${key}-${estado}`, new THREE.Vector3(), { appendChild: () => {} } as unknown as HTMLElement, () => {}, randomLook());
  const m = buildHumanoid(HUMANOID_FOR_KIND[key]);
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
  for (let i = 0; i < 60; i++) d.update(DT, cam, 800, 600);
  shots.n = 0;
  return { d, shots };
}
function corridaExterna(d: Dummy, shots: { n: number }) {
  const tiempos: number[] = [];
  for (let i = 0; i < 600; i++) { const t0 = performance.now(); d.update(DT, cam, 800, 600); tiempos.push(performance.now() - t0); }
  return { medianaUs: us(mediana(tiempos)), totalUs: us(tiempos.reduce((a, b) => a + b, 0)), shots: shots.n, posX: Math.round(100 * d.group.position.x) / 100, posZ: Math.round(100 * d.group.position.z) / 100 };
}
function corridaSonda(key: string, estado: Estado) {
  if (!probe) return undefined;
  const { d, shots } = dummyDe(key, estado);
  probe.reset(); probe.on = true;
  for (let i = 0; i < 600; i++) d.update(DT, cam, 800, 600);
  probe.on = false;
  const n = Math.max(1, probe.calls);
  const por = (ms: number) => us(ms / n);
  return {
    calls: probe.calls, totalUs: por(probe.totalMs),
    prepUs: por(probe.prepMs), losUs: por(probe.losMs), moveUs: por(probe.moveMs), combatUs: por(probe.combatMs), turnWalkUs: por(probe.turnWalkMs),
    difUs: us(Math.abs(probe.prepMs + probe.losMs + probe.moveMs + probe.combatMs + probe.turnWalkMs - probe.totalMs) / n),
    losCalls: probe.losCalls, shotsSonda: probe.shots, shotsRig: shots.n,
    sees: d.seesPlayer, posX: Math.round(100 * d.group.position.x) / 100, posZ: Math.round(100 * d.group.position.z) / 100,
  };
}

const SUB = ["cyberrifle", "cyberpistol", "guardian", "caster", "medic"];
const salida: Record<string, unknown> = { sonda: !!probe, dt: DT, poblacion, persigue: {}, alcance: {}, sinLOS: {} };
for (const key of SUB) {
  const a = dummyDe(key, "persigue");
  const ext = corridaExterna(a.d, a.shots);
  const fila: Record<string, unknown> = { ext };
  if (probe) {
    fila.sonda = corridaSonda(key, "persigue");
    const off = dummyDe(key, "persigue");
    probe.on = false;
    fila.extApagada = corridaExterna(off.d, off.shots);
  }
  (salida.persigue as Record<string, unknown>)[key] = fila;
  console.log(`${key}/persigue ext=${JSON.stringify(ext)}${fila.sonda ? ` sonda=${JSON.stringify(fila.sonda)} extApagada=${JSON.stringify(fila.extApagada)}` : ""}`);
}
for (const estado of ["alcance", "alcance-sinLOS"] as Estado[]) {
  const a = dummyDe("cyberrifle", estado);
  const ext = corridaExterna(a.d, a.shots);
  const fila: Record<string, unknown> = { ext };
  if (probe) {
    fila.sonda = corridaSonda("cyberrifle", estado);
    const off = dummyDe("cyberrifle", estado);
    probe.on = false;
    fila.extApagada = corridaExterna(off.d, off.shots);
  }
  (salida[estado === "alcance" ? "alcance" : "sinLOS"] as Record<string, unknown>).cyberrifle = fila;
  console.log(`cyberrifle/${estado} ext=${JSON.stringify(ext)}${fila.sonda ? ` sonda=${JSON.stringify(fila.sonda)} extApagada=${JSON.stringify(fila.extApagada)}` : ""}`);
}
setBlockers([]);
console.log(JSON.stringify(salida, null, 1));
