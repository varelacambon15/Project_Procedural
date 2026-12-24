// Coste interior de Dummy.stepFeet(dt) (dummies.ts:1496 en esta base; llamada una vez por
// tick desde el bloque final de update, dummies.ts:2256, incondicional con retorno temprano
// si no hay modelo humanoide o el cuerpo va «off»: muerto/ragdoll/derribo/suelto/aire).
// ANTES: cronometraje directo de stepFeet tras 60 ticks reales de update (calentamiento
// excluido); en movimiento, cada llamada directa adelanta el grupo hacia el objetivo a
// 2 m/s como hace la persecucion real (mismos inputs de Footwork que en update).
// DESPUES (si existe stepProbe en dummies.ts): el mismo bucle subdividido en prep/Footwork.step
// (caja negra footwork.ts:31) /dip/matrices/poseLegs (caja negra footwork.ts:78), sin editarlos.
// Estados: mover (objetivo a 30 m, persecucion real) y parado (objetivo en el propio grupo,
// strafe anulado: velocidad ~0). Muestra de A x2. Uso: npx vite-node tools/stepfeet-costes.ts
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

interface StepProbe {
  on: boolean;
  prepMs: number; stepMs: number; dipMs: number; matricesMs: number; poseLegsMs: number; totalMs: number; calls: number;
  reset(): void;
}
const probe = (dummiesMod as unknown as { stepProbe?: StepProbe }).stepProbe;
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
type Modo = "mover" | "parado";
function dummyDe(key: string, modo: Modo) {
  const d = new Dummy({ ...KINDS[key] }, `sf-${key}`, new THREE.Vector3(), { appendChild: () => {} } as unknown as HTMLElement, () => {}, randomLook());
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
  const x = d as unknown as { strafeDir: number; strafeT: number };
  x.strafeDir = 0; x.strafeT = 99;
  for (let i = 0; i < 60; i++) d.update(DT, cam, 800, 600);
  return { d, foe };
}
const stepFeetDe = (d: Dummy) => (d as unknown as { stepFeet(dt: number): void }).stepFeet.bind(d);
function avanzar(d: Dummy, foe: THREE.Vector3) {
  const dir = new THREE.Vector3().subVectors(foe, d.group.position); dir.y = 0;
  const len = dir.length(); if (len < 1e-4) return;
  dir.normalize(); d.group.position.addScaledVector(dir, 2 * DT);
  d.group.rotation.y = Math.atan2(dir.x, dir.z);
}
function medirExterno(d: Dummy, foe: THREE.Vector3, modo: Modo, llamadas: number) {
  const sf = stepFeetDe(d); const tiempos: number[] = [];
  for (let i = 0; i < llamadas; i++) { if (modo === "mover") avanzar(d, foe); const s = performance.now(); sf(DT); tiempos.push(performance.now() - s); }
  return us(mediana(tiempos));
}
function medirSonda(d: Dummy, foe: THREE.Vector3, modo: Modo, llamadas: number) {
  if (!probe) return undefined;
  const sf = stepFeetDe(d);
  probe.reset(); probe.on = true;
  for (let i = 0; i < llamadas; i++) { if (modo === "mover") avanzar(d, foe); sf(DT); }
  probe.on = false;
  const n = Math.max(1, probe.calls);
  const suma = probe.prepMs + probe.stepMs + probe.dipMs + probe.matricesMs + probe.poseLegsMs;
  return {
    calls: probe.calls, totalUs: us(probe.totalMs / n),
    prepUs: us(probe.prepMs / n), stepUs: us(probe.stepMs / n), dipUs: us(probe.dipMs / n),
    matricesUs: us(probe.matricesMs / n), poseLegsUs: us(probe.poseLegsMs / n),
    difSumaUs: us((suma - probe.totalMs) / n),
  };
}

const tipos = [...new Set(Object.values(poblacion).flatMap((c) => Object.keys(c)))].sort();
const SUB = ["cyberrifle", "guardian", "caster", "medic"];
const salida: Record<string, unknown> = { sonda: !!probe, dt: DT, poblacion, mover: {}, parado: {} };
for (const key of tipos) {
  const { d, foe } = dummyDe(key, "mover");
  const fila = { externaUs: medirExterno(d, foe, "mover", 300), sonda: medirSonda(d, foe, "mover", 3000) };
  (salida.mover as Record<string, unknown>)[key] = fila;
  console.log(`${key}/mover ext=${fila.externaUs}us${fila.sonda ? ` sonda=${JSON.stringify(fila.sonda)}` : ""}`);
}
for (const key of SUB) {
  const { d, foe } = dummyDe(key, "parado");
  const fila = { externaUs: medirExterno(d, foe, "parado", 300), sonda: medirSonda(d, foe, "parado", 3000) };
  (salida.parado as Record<string, unknown>)[key] = fila;
  console.log(`${key}/parado ext=${fila.externaUs}us${fila.sonda ? ` sonda=${JSON.stringify(fila.sonda)}` : ""}`);
}
console.log(JSON.stringify(salida, null, 1));
