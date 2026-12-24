// Coste de SoftFall (make una vez + update por tick hasta dormirse) desde el lado B, sin
// abrir src/game/softfall.ts:29 (caja negra): solo se cronometran las llamadas que hace
// Dummy.update en dummies.ts:2229 (make) y :2232 (update). Fases citadas de la definicion:
// caida act<=1.3 (softfall.ts:207), asentamiento act>1.3 hasta asleep (:211, quiet>=4 con
// vm<0.02*STEP), dormido asleep (:237 update retorna sin coste). La sonda (si existe en
// dummies.ts) clasifica por act/asleep leidos antes de cada llamada.
// ANTES: sin sonda. make externo repetido (200x, misma opts salvo boxes:[] y ground:()=>0,
// sin arma) tras dano letal y antes del primer update; y cronometraje externo de cada
// d.update hasta asleep (incluye el resto del tick). DESPUES: sonda encendida (make: mediana
// de 10 muertes frescas de 2 ticks; update: una muerte completa + 60 ticks dormido) + una
// corrida externa con la sonda apagada para su coste.
// Uso: npx vite-node tools/softfall-costes.ts
import * as THREE from "three";
import { rig } from "../tests/salabot";
import { RAID_THEMES, type RaidMap } from "../src/game/raidgen";
import { TASK_KINDS } from "../src/game/roomtask";
import { Dummy, KINDS, randomLook } from "../src/game/dummies";
import { HUMANOID_FOR_KIND, humanoidBasePose, type EnemyModel } from "../src/game/enemymodels";
import { buildHumanoid } from "../tests/glb1612";
import { SoftFall } from "../src/game/softfall";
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

interface SoftProbe {
  on: boolean;
  makeMs: number; makeCalls: number;
  fallMs: number; fallCalls: number;
  settleMs: number; settleCalls: number;
  sleepMs: number; sleepCalls: number;
  reset(): void;
}
const probe = (dummiesMod as unknown as { softProbe?: SoftProbe }).softProbe;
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
function dummyMuerto(key: string) {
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
  const foe = new THREE.Vector3(0, 0, 30);
  d.needsLos = false; d.seesPlayer = true;
  d.chase = { target: () => foe, speed: 2, range: 5, interval: 99, damage: 1, cd: 99, onAttack: () => {} };
  const x = d as unknown as { strafeDir: number; strafeT: number };
  d.group.position.set(0, 0, 0); d.group.rotation.set(0, 0, 0);
  x.strafeDir = 0; x.strafeT = 1e9;
  for (let i = 0; i < 60; i++) d.update(DT, cam, 800, 600);
  d.damage(100000, null, false, d.center);
  return { d, rig: m.rig };
}
function medirMakeExterna(d: Dummy, rigM: Map<string, THREE.Object3D>) {
  const x = d as unknown as { deathHit: unknown; launch: THREE.Vector3 | null; stiffDeath: boolean };
  const opts = { hit: (x.deathHit ?? null) as never, launch: x.launch ?? null, scale: d.kind.scale ?? 1, boxes: [] as THREE.Box3[], ground: () => 0, gun: null, rigid: !!x.stiffDeath };
  const tiempos: number[] = [];
  for (let i = 0; i < 200; i++) { const t0 = performance.now(); SoftFall.make(rigM, opts); tiempos.push(performance.now() - t0); }
  return us(mediana(tiempos));
}
function corridaExterna(d: Dummy) {
  const tiempos: number[] = [];
  let ticks = 0;
  for (let i = 0; i < 600; i++) {
    const t0 = performance.now(); d.update(DT, cam, 800, 600); tiempos.push(performance.now() - t0); ticks++;
    if (d.softFall?.asleep) break;
  }
  return { ticks, medianaUs: us(mediana(tiempos)), totalUs: us(tiempos.reduce((a, b) => a + b, 0)) };
}
function makesSonda(key: string, n: number) {
  if (!probe) return 0;
  const valores: number[] = [];
  for (let i = 0; i < n; i++) {
    const { d } = dummyMuerto(key);
    probe.reset(); probe.on = true;
    d.update(DT, cam, 800, 600); d.update(DT, cam, 800, 600);
    probe.on = false;
    if (probe.makeCalls === 1) valores.push(probe.makeMs);
  }
  return us(mediana(valores));
}
function corridaSonda(key: string) {
  if (!probe) return undefined;
  const { d } = dummyMuerto(key);
  probe.reset(); probe.on = true;
  let ticks = 0;
  for (let i = 0; i < 600; i++) { d.update(DT, cam, 800, 600); ticks++; if (d.softFall?.asleep) break; }
  const ticksAsleep = ticks;
  for (let i = 0; i < 60; i++) d.update(DT, cam, 800, 600);
  probe.on = false;
  const porLlamada = (ms: number, n: number) => (n ? us(ms / n) : 0);
  return {
    ticksAsleep, makeCalls: probe.makeCalls, makeUs: porLlamada(probe.makeMs, probe.makeCalls),
    fallCalls: probe.fallCalls, fallUs: porLlamada(probe.fallMs, probe.fallCalls),
    settleCalls: probe.settleCalls, settleUs: porLlamada(probe.settleMs, probe.settleCalls),
    sleepCalls: probe.sleepCalls, sleepUs: porLlamada(probe.sleepMs, probe.sleepCalls),
    totalMuerteUs: us(probe.makeMs + probe.fallMs + probe.settleMs),
  };
}

const SUB = ["cyberrifle", "guardian", "caster", "medic"];
const salida: Record<string, unknown> = { sonda: !!probe, dt: DT, poblacion, tipos: {} };
for (const key of SUB) {
  const a = dummyMuerto(key);
  const makeExtUs = medirMakeExterna(a.d, a.rig);
  const ext = corridaExterna(a.d);
  const fila: Record<string, unknown> = { makeExtUs, extTicks: ext.ticks, extMedianaUs: ext.medianaUs, extTotalUs: ext.totalUs };
  if (probe) {
    fila.makeSondaUs = makesSonda(key, 10);
    fila.sonda = corridaSonda(key);
    const off = dummyMuerto(key);
    probe.on = false;
    fila.extApagada = corridaExterna(off.d);
  }
  (salida.tipos as Record<string, unknown>)[key] = fila;
  console.log(`${key} makeExt=${makeExtUs}us ext=${JSON.stringify(ext)}${fila.sonda ? ` sonda=${JSON.stringify(fila.sonda)} makeSonda=${fila.makeSondaUs}us extApagada=${JSON.stringify(fila.extApagada)}` : ""}`);
}
console.log(JSON.stringify(salida, null, 1));
