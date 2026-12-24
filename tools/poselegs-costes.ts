// Coste de la llamada poseLegs(...) desde el lado B (dummies.ts:1506 en esta base, dentro de
// stepFeet:1496), sin abrir footwork.ts:78 (caja negra: solo se cronometra la llamada).
// ANTES: cronometraje externo directo de poseLegs con las entradas congeladas tras 60 ticks
// reales de update (calentamiento excluido de las medianas). DESPUES (si existe poseProbe en
// dummies.ts): la misma medicion con la sonda apagada + lotes de update reales (600 ticks,
// dt 1/60) cronometrando cada llamada y clasificando repeticion por igualdad exacta de:
//  - escalares que pasa dummies: s, floor (group.y) y w (feetW);
//  - completo: escalares + pies de Footwork (x,z,yaw,y,pitch: lo que lee poseLegs) + inner.matrixWorld.
// Buckets: mover (objetivo a 30 m con alcance 5: se aproxima a 2 m/s todo el lote de 600\n// ticks sin llegar) y parado (objetivo en
// el propio grupo, velocidad ~0). Muestra de A x2. Uso: npx vite-node tools/poselegs-costes.ts
import * as THREE from "three";
import { rig } from "../tests/salabot";
import { RAID_THEMES, type RaidMap } from "../src/game/raidgen";
import { TASK_KINDS } from "../src/game/roomtask";
import { Dummy, KINDS, randomLook } from "../src/game/dummies";
import { HUMANOID_FOR_KIND, humanoidBasePose, type EnemyModel } from "../src/game/enemymodels";
import { buildHumanoid } from "../tests/glb1612";
import { poseLegs, type Footwork, type LegGeo } from "../src/game/footwork";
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

interface PoseProbe {
  on: boolean;
  totalMs: number; calls: number;
  sameMs: number; sameCalls: number; sameScalCalls: number;
  lastKey: string; lastScal: string;
  reset(): void;
}
const probe = (dummiesMod as unknown as { poseProbe?: PoseProbe }).poseProbe;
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
  const d = new Dummy({ ...KINDS[key] }, `pl-${key}`, new THREE.Vector3(), { appendChild: () => {} } as unknown as HTMLElement, () => {}, randomLook());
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
  d.chase = { target: () => foe, speed: 2, range: modo === "mover" ? 5 : 50, interval: 99, damage: 1, cd: 99, onAttack: () => {} };
  const x = d as unknown as { strafeDir: number; strafeT: number };
  x.strafeDir = 0; x.strafeT = 1e9;
  for (let i = 0; i < 60; i++) d.update(DT, cam, 800, 600);
  return d;
}
function medirCongelada(d: Dummy) {
  const x = d as unknown as { model: EnemyModel; legsGeo: LegGeo | null; feetW: number; footwork: Footwork };
  const rigM = x.model.rig;
  const inner = rigM.get("mov_muslo_der")!.parent!;
  const s = d.kind.scale ?? 1, floor = d.group.position.y, w = x.feetW;
  const tiempos: number[] = [];
  for (let i = 0; i < 300; i++) { const t0 = performance.now(); poseLegs(x.footwork, rigM, inner, x.legsGeo!, s, floor, w); tiempos.push(performance.now() - t0); }
  return us(mediana(tiempos));
}
function medirSonda(d: Dummy, llamadas: number) {
  if (!probe) return undefined;
  (d as unknown as { strafeT: number }).strafeT = 1e9;
  probe.reset(); probe.on = true;
  for (let i = 0; i < llamadas; i++) d.update(DT, cam, 800, 600);
  probe.on = false;
  const n = Math.max(1, probe.calls);
  const difCalls = probe.calls - probe.sameCalls;
  return {
    calls: probe.calls, totalUs: us(probe.totalMs / n),
    sameCalls: probe.sameCalls, samePct: Math.round(1000 * probe.sameCalls / n) / 10,
    sameUs: probe.sameCalls ? us(probe.sameMs / probe.sameCalls) : 0,
    sameScalPct: Math.round(1000 * probe.sameScalCalls / n) / 10,
    diffUs: difCalls ? us((probe.totalMs - probe.sameMs) / difCalls) : 0,
  };
}

const tipos = [...new Set(Object.values(poblacion).flatMap((c) => Object.keys(c)))].sort();
const SUB = ["cyberrifle", "guardian", "caster", "medic"];
const salida: Record<string, unknown> = { sonda: !!probe, dt: DT, poblacion, mover: {}, parado: {} };
for (const key of tipos) {
  const d = dummyDe(key, "mover");
  const fila = { congeladaUs: medirCongelada(d), sonda: medirSonda(d, 600) };
  (salida.mover as Record<string, unknown>)[key] = fila;
  console.log(`${key}/mover cong=${fila.congeladaUs}us${fila.sonda ? ` sonda=${JSON.stringify(fila.sonda)}` : ""}`);
}
for (const key of SUB) {
  const d = dummyDe(key, "parado");
  const fila = { congeladaUs: medirCongelada(d), sonda: medirSonda(d, 600) };
  (salida.parado as Record<string, unknown>)[key] = fila;
  console.log(`${key}/parado cong=${fila.congeladaUs}us${fila.sonda ? ` sonda=${JSON.stringify(fila.sonda)}` : ""}`);
}
console.log(JSON.stringify(salida, null, 1));
