// Coste del interior del subbloque dress al construir un Dummy (llamada
// bulkUp+dressKind en build, dummies.ts:1070 en la base, solo si hay look):
// bulkUp (:1804) crea armadura acolchada (materiales nuevos por creacion,
// casco/visor, hombreras/peto/espaldar, mochila/cables y muslos acolchados
// x2 bajo las caderas) y pone huntch=0.08; dressKind (:1829) anade el rasgo
// de cada tipo (basic/cyberrifle/guardian no tienen caso: 0 piezas, solo los
// helpers M/box/cyl/glow).
// ANTES: solo cronometraje externo de la creacion completa (tipos humanoides
// basic/cyberrifle/guardian; roller no corre build: va por buildRobot).
// DESPUES (si existe dressProbe): mats/casco/torso/mochila/muslos/kind por
// creacion; suma = total dress (llamada :1070).
// Frio vs caliente: pasada 1 = primera creacion de cada tipo en este proceso
// (orden basic, cyberrifle, guardian; basic paga el frio compartido tras
// importar: materiales de modulo ya creados, geometrias y materiales
// MeshStandard nuevos por pieza en cada creacion, sin cache por tipo) y
// pasada 2 = repetido en caliente en el mismo proceso (24x).
import "../tests/salabot";
import * as THREE from "three";
import { Dummy, KINDS, randomLook } from "../src/game/dummies";
import * as dummiesMod from "../src/game/dummies";

interface DressProbe {
  on: boolean;
  matsMs: number; cascoMs: number; torsoMs: number; mochilaMs: number; muslosMs: number; kindMs: number;
  totalMs: number; calls: number;
  reset(): void;
}
const probe = (dummiesMod as unknown as { dressProbe?: DressProbe }).dressProbe;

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
  let mallas = 0, grupos = 0, mallasPiernas = 0, acolchados = 0;
  const x = d as unknown as { mats?: unknown[]; own?: Set<unknown>; legs?: THREE.Object3D[]; knees?: THREE.Object3D[]; huntch?: number };
  for (const pierna of x.legs ?? []) pierna.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    mallasPiernas++;
    const p = (m.geometry as THREE.BoxGeometry).parameters;
    if (m.geometry.type === "BoxGeometry" && p && Math.abs(p.width - 0.17) < 1e-9 && Math.abs(p.height - 0.3) < 1e-9) acolchados++;
  });
  d.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) mallas++; if (o.isGroup) grupos++; });
  return {
    mallas, grupos, mats: x.mats?.length ?? -1, hitboxes: d.hitboxes.length,
    propios: x.own?.size ?? -1, extras: d.look?.extras?.join("+") ?? "",
    piernas: x.legs?.length ?? -1, rodillas: x.knees?.length ?? -1, mallasPiernas, acolchados,
    huntch: x.huntch ?? -1,
    desdeGlb: !!(d as unknown as { model?: { fromGlb?: boolean } }).model?.fromGlb,
  };
}
function leerProbe(n: number) {
  if (!probe) return undefined;
  const suma = probe.matsMs + probe.cascoMs + probe.torsoMs + probe.mochilaMs + probe.muslosMs + probe.kindMs;
  const por = (v: number) => us(v / n);
  return {
    dressUs: por(probe.totalMs), difUs: us(Math.abs(suma - probe.totalMs) / n), calls: probe.calls,
    matsUs: por(probe.matsMs), cascoUs: por(probe.cascoMs), torsoUs: por(probe.torsoMs),
    mochilaUs: por(probe.mochilaMs), muslosUs: por(probe.muslosMs), kindUs: por(probe.kindMs),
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
  frio[tipo] = { extUs: us(extMs), sondaDress: probe ? leerProbe(1) : undefined, conteos: conteos(d) };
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
  caliente[tipo] = { extUs: us(mediana(tiempos)), sondaDress: sonda, extApagadaUs, conteos: primero ? conteos(primero) : undefined };
  console.log(`caliente ${tipo} extUs=${us(mediana(tiempos))} ${JSON.stringify(caliente[tipo])}`);
}

const salida = { sonda: !!probe, ordenFrio: [...TIPOS], frio, caliente };
console.log(JSON.stringify(salida, null, 1));
