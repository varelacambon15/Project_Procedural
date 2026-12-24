// Coste del interior de Dummy.build (dummies.ts:994-1083, llamado desde el
// constructor :885 solo para humanoides sin shape de robot) subdividido por
// subbloques reales en orden: glb (cache GLB de enemymodels + useModel si
// acierta), legs (piernas/peana), torso, arms, head (cuello/cabeza/anillo/
// chaleco), armor (extras + armadura si hay look), dress (bulkUp+dressKind),
// gun (gunProp/crossbowProp), shield (guardian). ANTES: solo cronometraje
// externo de la creacion completa con los tipos humanoides donde build mandaba
// en dummycreate-costes (turno 64). DESPUES (si existe buildProbe): subbloques
// de build por creacion; suma = total de build.
// Frio vs caliente: pasada 1 = primera creacion de cada tipo en este proceso
// (orden basic, cyberrifle, guardian; basic paga el frio compartido tras
// importar: materiales de modulo ya creados, geometrias nuevas por pieza en
// cada creacion, cache GLB de humanoides fria/sin cargar en este proceso) y
// pasada 2 = repetido en caliente en el mismo proceso (24x, misma sesion).
// Fuera de muestra: tipos con GLB ya en cache (build retorna por useModel),
// shapes de robot (buildRobot) y jefes.
import "../tests/salabot";
import * as THREE from "three";
import { Dummy, KINDS, randomLook } from "../src/game/dummies";
import * as dummiesMod from "../src/game/dummies";

interface BuildProbe {
  on: boolean;
  glbMs: number; legsMs: number; torsoMs: number; armsMs: number; headMs: number; armorMs: number; dressMs: number; gunMs: number; shieldMs: number;
  totalMs: number; calls: number;
  reset(): void;
}
const probe = (dummiesMod as unknown as { buildProbe?: BuildProbe }).buildProbe;

let semilla = 555123;
const aleatorio = () => { semilla ^= semilla << 13; semilla ^= semilla >>> 17; semilla ^= semilla << 5; return (semilla >>> 0) / 4294967296; };
Math.random = aleatorio;
const mediana = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const us = (ms: number) => Math.round(ms * 1000);
const overlay = { appendChild: () => {} } as unknown as HTMLElement;
Dummy.weaponProvider = null;
const POS = new THREE.Vector3(0, 0, 0);
const TIPOS = ["basic", "cyberrifle", "guardian"] as const;
type Tipo = (typeof TIPOS)[number];

function crear(kind: Tipo) {
  return new Dummy({ ...KINDS[kind] }, `wave-${kind}-test`, POS, overlay, () => {}, randomLook());
}
function conteos(d: Dummy) {
  let mallas = 0, grupos = 0;
  d.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) mallas++; if (o.isGroup) grupos++; });
  const x = d as unknown as { mats?: unknown[]; own?: Set<unknown> };
  return {
    mallas, grupos, mats: x.mats?.length ?? -1, hitboxes: d.hitboxes.length,
    propios: x.own?.size ?? -1, extras: d.look?.extras?.join("+") ?? "",
    desdeGlb: !!(d as unknown as { model?: { fromGlb?: boolean } }).model?.fromGlb,
  };
}
const BLOQUES = ["glbMs", "legsMs", "torsoMs", "armsMs", "headMs", "armorMs", "dressMs", "gunMs", "shieldMs"] as const;
function leerProbe(n: number) {
  if (!probe) return undefined;
  const suma = BLOQUES.reduce((a, k) => a + probe[k], 0);
  const por = (k: (typeof BLOQUES)[number]) => us(probe[k] / n);
  return {
    buildTotalUs: us(probe.totalMs / n), difUs: us(Math.abs(suma - probe.totalMs) / n), calls: probe.calls,
    glbUs: por("glbMs"), legsUs: por("legsMs"), torsoUs: por("torsoMs"), armsUs: por("armsMs"), headUs: por("headMs"),
    armorUs: por("armorMs"), dressUs: por("dressMs"), gunUs: por("gunMs"), shieldUs: por("shieldMs"),
  };
}

// ---- Pasada 1: FRIO (primera creacion de cada tipo en este proceso) ----
const frio: Record<string, unknown> = {};
for (const tipo of TIPOS) {
  if (probe) { probe.reset(); probe.on = true; }
  const t0 = performance.now();
  const d = crear(tipo);
  const extMs = performance.now() - t0;
  if (probe) probe.on = false;
  frio[tipo] = { extUs: us(extMs), sondaBuild: probe ? leerProbe(1) : undefined, conteos: conteos(d) };
  console.log(`frio ${tipo} extUs=${us(extMs)} ${JSON.stringify(frio[tipo])}`);
}

// ---- Pasada 2: CALIENTE (repetido en el mismo proceso) ----
const caliente: Record<string, unknown> = {};
for (const tipo of TIPOS) {
  const tiempos: number[] = [];
  let primero: Dummy | null = null;
  if (probe) { probe.reset(); probe.on = true; }
  for (let i = 0; i < 24; i++) {
    const t0 = performance.now();
    const d = crear(tipo);
    tiempos.push(performance.now() - t0);
    if (!primero) primero = d;
  }
  let sonda: ReturnType<typeof leerProbe>;
  let extApagadaUs: number | undefined;
  if (probe) {
    sonda = leerProbe(24);
    probe.on = false;
    const ts: number[] = [];
    for (let i = 0; i < 12; i++) { const t0 = performance.now(); crear(tipo); ts.push(performance.now() - t0); }
    extApagadaUs = us(mediana(ts));
  }
  caliente[tipo] = { extUs: us(mediana(tiempos)), sondaBuild: sonda, extApagadaUs, conteos: primero ? conteos(primero) : undefined };
  console.log(`caliente ${tipo} extUs=${us(mediana(tiempos))} ${JSON.stringify(caliente[tipo])}`);
}

const salida = { sonda: !!probe, ordenFrio: [...TIPOS], frio, caliente };
console.log(JSON.stringify(salida, null, 1));
