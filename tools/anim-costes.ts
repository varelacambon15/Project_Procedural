// Coste por llamada de animHumanoid (dummies.ts:1527 en esta base), tal cual se invoca hoy:
// Dummy.update -> animModel (dummies.ts:2166) -> animHumanoid si model.humanoid (:1400),
// una vez por tick por Dummy vivo con modelo. Sin poses nuevas ni cambios de frecuencia.
// ANTES: cronometraje externo de animModel (su unico camino a animHumanoid) sobre Dummy reales
// con modelos de tests/glb1612.ts (los GLB de assets), tras ticks de calentamiento caminando.
// DESPUES (si existe animProbe en dummies.ts): el mismo bucle con la sonda midiendo los bloques
// reales del cuerpo (zancada / rama por tipo / aplicacion con holdWeapon aparte).
// Muestra de A x2 para la poblacion por caso. Uso: npx vite-node tools/anim-costes.ts
import * as THREE from "three";
import { rig } from "../tests/salabot";

// document combinado tras los imports: fakedom (salabot) cubre canvas/gradientes y cortesdom
// los divs con querySelector; ninguno solo basta para rig()+Dummy.update en el mismo proceso.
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
import { RAID_THEMES, type RaidMap } from "../src/game/raidgen";
import { TASK_KINDS } from "../src/game/roomtask";
import { Dummy, KINDS, randomLook } from "../src/game/dummies";
import { HUMANOID_FOR_KIND, humanoidBasePose, type EnemyModel } from "../src/game/enemymodels";
import { buildHumanoid } from "../tests/glb1612";
import * as dummiesMod from "../src/game/dummies";

interface AnimProbe {
  on: boolean;
  strideMs: number; branchMs: number; applyMs: number; holdMs: number; totalMs: number; calls: number;
  reset(): void;
}
const probe = (dummiesMod as unknown as { animProbe?: AnimProbe }).animProbe;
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

// Poblacion por caso desde el rig (especies de las salas).
const poblacion: Record<string, Record<string, number>> = {};
for (const caso of CASOS) {
  const r = rig(caso.opts, caso.seed);
  const cuenta: Record<string, number> = {};
  for (const room of r.map.rooms) for (const e of room.enemies) {
    const k = typeof e === "string" ? e : (e as { key?: string })?.key ?? String(e);
    if (HUMANOID_FOR_KIND[k]) cuenta[k] = (cuenta[k] ?? 0) + 1;
  }
  poblacion[caso.id] = cuenta;
  const total = Object.values(cuenta).reduce((a, b) => a + b, 0);
  console.log(`${caso.id}: humanoides=${total} ${JSON.stringify(cuenta)}`);
  r.raid.end();
}

// Dummy representativo por tipo presente (mismo montaje que tests/enemigos-pisada.ts).
const cam = new THREE.PerspectiveCamera();
Dummy.weaponProvider = null;
function dummyDe(key: string) {
  const shape = HUMANOID_FOR_KIND[key];
  const m = buildHumanoid(shape);
  humanoidBasePose(m.root, m.rig);
  m.root.updateMatrixWorld(true);
  for (const n of ["izq", "der"]) {
    const th = m.rig.get("mov_muslo_" + n)!, sh = m.rig.get("mov_espinilla_" + n)!;
    if (sh.parent !== th) th.attach(sh);
  }
  for (const o of m.rig.values()) o.userData.rest ??= { p: o.position.clone(), r: o.rotation.clone() };
  const d = new Dummy({ ...KINDS[key] }, `anim-${key}`, new THREE.Vector3(), { appendChild: () => {} } as unknown as HTMLElement, () => {}, randomLook());
  (d as unknown as { useModel(m: EnemyModel, l: boolean): void }).useModel({ root: m.root, rig: m.rig, humanoid: true, fromGlb: false } as EnemyModel, false);
  const foe = new THREE.Vector3(0, 0, 30);
  d.needsLos = false; d.seesPlayer = true;
  d.chase = { target: () => foe, speed: 2, range: 50, interval: 99, damage: 1, cd: 99, onAttack: () => {} };
  (d as unknown as { strafeDir: number; dodge: unknown }).strafeDir = 0;
  for (let i = 0; i < 60; i++) d.update(1 / 60, cam, 800, 600); // calentamiento caminando (poses reales del llamador)
  return d;
}

const tipos = [...new Set(Object.values(poblacion).flatMap((c) => Object.keys(c)))].sort();
const porTipo: Record<string, { medianaUs: number; loteUs: number; sonda?: Record<string, number> }> = {};
const salida: Record<string, unknown> = { sonda: !!probe, poblacion, porTipo: {} };
for (const key of tipos) {
  const d = dummyDe(key);
  const animModel = (d as unknown as { animModel(dt: number, mv: number): void }).animModel.bind(d);
  const tiempos: number[] = [];
  for (let i = 0; i < 200; i++) { const s = performance.now(); animModel(1 / 60, 1); tiempos.push(performance.now() - s); }
  const tLote = performance.now();
  for (let i = 0; i < 2000; i++) animModel(1 / 60, 1);
  const loteUs = us((performance.now() - tLote) / 2000);
  const fila: { medianaUs: number; loteUs: number; sonda?: Record<string, number> } = { medianaUs: us(mediana(tiempos)), loteUs };
  if (probe) {
    probe.reset(); probe.on = true;
    for (let i = 0; i < 2000; i++) animModel(1 / 60, 1);
    probe.on = false;
    const n = Math.max(1, probe.calls);
    fila.sonda = {
      calls: probe.calls,
      totalUs: us(probe.totalMs / n),
      strideUs: us(probe.strideMs / n), branchUs: us(probe.branchMs / n), applyUs: us(probe.applyMs / n), holdUs: us(probe.holdMs / n),
      difSumaUs: us((probe.strideMs + probe.branchMs + probe.applyMs - probe.totalMs) / n),
    };
  }
  porTipo[key] = fila;
  console.log(`${key}: mediana=${fila.medianaUs}us lote=${loteUs}us${fila.sonda ? ` sonda=${JSON.stringify(fila.sonda)}` : ""}`);
}

for (const caso of CASOS) {
  const cuenta = poblacion[caso.id];
  let tickUs = 0, tickSondaUs = 0;
  for (const [k, n] of Object.entries(cuenta)) {
    tickUs += n * (porTipo[k]?.medianaUs ?? 0);
    tickSondaUs += n * (porTipo[k]?.sonda?.totalUs ?? 0);
  }
  const fila = { tickEquivalenteUs: Math.round(tickUs), ...(probe ? { tickSondaUs: Math.round(tickSondaUs) } : {}) };
  console.log(`${caso.id}: tick-equivalente=${JSON.stringify(fila)}`);
  (salida as Record<string, Record<string, unknown>>)[caso.id] = fila;
}
console.log(JSON.stringify(salida, null, 1));
