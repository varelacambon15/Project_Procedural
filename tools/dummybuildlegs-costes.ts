// Coste del interior del subbloque legs al construir un Dummy (tramo inline en
// Dummy.build, dummies.ts:1003-1024 en la base; NO es poseLegs de footwork.ts):
// sin look -> peana + 2 capsulas; con look (el spawn con randomLook) -> por
// pierna (x2): esqueleto cadera/rodilla + muslo/espinilla/pie (base), rodillera/
// espinillera/bota/suela (armor), vena de luz si el tipo la tiene (vein).
// ANTES: solo cronometraje externo de la creacion completa (tipos humanoides
// basic/cyberrifle/guardian; roller no corre este tramo: va por buildRobot).
// DESPUES (si existe legsProbe): subbloques peana/base/armor/vein por creacion;
// suma = total del tramo legs.
// Frio vs caliente: pasada 1 = primera creacion de cada tipo en este proceso
// (orden basic, cyberrifle, guardian; basic paga el frio compartido tras
// importar: materiales de modulo ya creados, geometrias Capsule/Box nuevas por
// pieza en cada creacion, veinMat sin cache) y pasada 2 = repetido en caliente
// en el mismo proceso (24x). El spawn real siempre pasa look (randomLook en
// waves.ts:213), asi que la rama peana no se recorre en la muestra.
import "../tests/salabot";
import * as THREE from "three";
import { Dummy, KINDS, randomLook } from "../src/game/dummies";
import * as dummiesMod from "../src/game/dummies";

interface LegsProbe {
  on: boolean;
  peanaMs: number; baseMs: number; armorMs: number; veinMs: number;
  totalMs: number; calls: number;
  reset(): void;
}
const probe = (dummiesMod as unknown as { legsProbe?: LegsProbe }).legsProbe;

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
  let mallas = 0, grupos = 0, mallasPiernas = 0;
  const x = d as unknown as { mats?: unknown[]; own?: Set<unknown>; legs?: THREE.Object3D[]; knees?: THREE.Object3D[] };
  for (const pierna of x.legs ?? []) pierna.traverse((o) => { if ((o as THREE.Mesh).isMesh) mallasPiernas++; });
  d.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) mallas++; if (o.isGroup) grupos++; });
  return {
    mallas, grupos, mats: x.mats?.length ?? -1, hitboxes: d.hitboxes.length,
    propios: x.own?.size ?? -1, extras: d.look?.extras?.join("+") ?? "",
    piernas: x.legs?.length ?? -1, rodillas: x.knees?.length ?? -1, mallasPiernas,
    desdeGlb: !!(d as unknown as { model?: { fromGlb?: boolean } }).model?.fromGlb,
  };
}
function leerProbe(n: number) {
  if (!probe) return undefined;
  const suma = probe.peanaMs + probe.baseMs + probe.armorMs + probe.veinMs;
  return {
    legsTotalUs: us(probe.totalMs / n), difUs: us(Math.abs(suma - probe.totalMs) / n), calls: probe.calls,
    peanaUs: us(probe.peanaMs / n), baseUs: us(probe.baseMs / n), armorUs: us(probe.armorMs / n), veinUs: us(probe.veinMs / n),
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
  frio[tipo] = { extUs: us(extMs), sondaLegs: probe ? leerProbe(1) : undefined, conteos: conteos(d) };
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
  caliente[tipo] = { extUs: us(mediana(tiempos)), sondaLegs: sonda, extApagadaUs, conteos: primero ? conteos(primero) : undefined };
  console.log(`caliente ${tipo} extUs=${us(mediana(tiempos))} ${JSON.stringify(caliente[tipo])}`);
}

const salida = { sonda: !!probe, ordenFrio: [...TIPOS], frio, caliente };
console.log(JSON.stringify(salida, null, 1));
