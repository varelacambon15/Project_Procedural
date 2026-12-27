// Progresión (24/12): qué se abre y cuándo. Una sola tabla para los mostradores del hall (por nivel del jugador) y los
// modos (por avance en Into the ProcNet), y una sola curva para los tipos de arma que salen en cualquier fuente.
// Lógica pura, sin DOM ni three: la usan main.ts, la tienda, los contratos, el hall (hallbloqueo.ts) y las pruebas.
import { LEVELS_PER_STAGE, levelId, levelPos, linearIndex, type CampaignState } from "./campaign";
import { PARTE_BULLPUP, claseDe } from "../weapons/clase";
import type { BullpupClase, WeaponSpec, WeaponType } from "../weapons/types";
import type { SaveData } from "./save";

// ---------------------------------------------------------------- mostradores y modos
export type MostradorId = "storage" | "gallery" | "workbench" | "chest" | "contracts" | "furniture" | "forge";
export type ModoId = "hack" | "raid" | "edificio" | "survival" | "shaft" | "defense" | "hunt";
export type AbreId = MostradorId | ModoId;
/** `nivel`: nivel de jugador que lo abre. `tras`: nivel de Into the ProcNet que hay que superar. `antes`: nivel de jugador
 *  con el que una partida ANTERIOR a esta tabla lo conserva abierto aunque no haya jugado la campaña. */
export interface Desbloqueo { id: AbreId; clase: "mostrador" | "modo"; nivel?: number; tras?: string; antes?: number }
export const DESBLOQUEOS: readonly Desbloqueo[] = [
  { id: "storage", clase: "mostrador", nivel: 1 }, { id: "gallery", clase: "mostrador", nivel: 1 },
  { id: "workbench", clase: "mostrador", nivel: 2 }, { id: "chest", clase: "mostrador", nivel: 3 },
  { id: "contracts", clase: "mostrador", nivel: 4 }, { id: "furniture", clase: "mostrador", nivel: 6 }, { id: "forge", clase: "mostrador", nivel: 8 },
  { id: "hack", clase: "modo", nivel: 1 },
  { id: "raid", clase: "modo", tras: levelId(1, 3), antes: 4 }, { id: "edificio", clase: "modo", tras: levelId(1, 5), antes: 6 }, { id: "survival", clase: "modo", tras: levelId(1, 6), antes: 6 },
  { id: "shaft", clase: "modo", tras: levelId(1, 10), antes: 9 }, { id: "defense", clase: "modo", tras: levelId(2, 4), antes: 12 },
  { id: "hunt", clase: "modo", tras: levelId(2, 10), antes: 14 },
];
const POR_ID = new Map<string, Desbloqueo>(DESBLOQUEOS.map((d) => [d.id, d]));
export const desbloqueo = (id: string): Desbloqueo | undefined => POR_ID.get(id);
export const MODOS: readonly ModoId[] = DESBLOQUEOS.filter((d) => d.clase === "modo").map((d) => d.id as ModoId);

/** Lo que se guarda. Nada de esto vuelve atrás: lo que se abre una vez queda abierto aunque cambie la tabla. */
export interface Progreso {
  abierto: string[];
  /** Ya se ha presentado en el hall («Nuevo en el hall»). */ avisado: string[];
  /** El jugador ya ha estado en él (deja de llevar la marca «NUEVO»). */ visto: string[];
  /** Tipos de arma que ha tenido alguna vez (para el estreno de tipos de la campaña). */ tipos: string[];
  /** Tipos que una partida anterior ya usaba: salen a peso pleno a cualquier nivel. */ libres: string[];
}
export interface Avance { nivel: number; camp: Pick<CampaignState, "levels"> }

const DE_SERIE = DESBLOQUEOS.filter((d) => d.nivel === 1).map((d) => d.id as string);
export const nuevoProgreso = (): Progreso => ({ abierto: [...DE_SERIE], avisado: [...DE_SERIE], visto: [...DE_SERIE], tipos: [], libres: [] });

const hecho = (a: Avance, id: string) => a.camp.levels[id]?.done === true;
/** Niveles de la campaña superados hasta `id`, él incluido (para la barra de progreso). */
function superadosHasta(a: Avance, id: string): number {
  const p = levelPos(id); if (!p) return 0; let n = 0;
  for (let k = 0; k <= linearIndex(p.e, p.n); k++) if (hecho(a, levelId(1 + Math.floor(k / LEVELS_PER_STAGE), 1 + (k % LEVELS_PER_STAGE)))) n++;
  return n;
}
/** Lo que falta: valor actual, meta y si ya se cumple. */
export function requisito(d: Desbloqueo, a: Avance): { clase: "nivel" | "campana"; hay: number; meta: number; cumple: boolean; e: number; n: number } {
  if (d.tras) {
    const p = levelPos(d.tras)!, meta = linearIndex(p.e, p.n) + 1, cumple = hecho(a, d.tras);
    return { clase: "campana", hay: cumple ? meta : Math.min(meta - 1, superadosHasta(a, d.tras)), meta, cumple, e: p.e, n: p.n };
  }
  const meta = d.nivel ?? 1; return { clase: "nivel", hay: Math.min(meta, a.nivel), meta, cumple: a.nivel >= meta, e: 0, n: 0 };
}
/** Abre lo que toque y devuelve solo lo nuevo, en el orden de la tabla. */
export function actualiza(p: Progreso, a: Avance): Desbloqueo[] {
  const out = DESBLOQUEOS.filter((d) => !p.abierto.includes(d.id) && requisito(d, a).cumple);
  for (const d of out) p.abierto.push(d.id);
  return out;
}
/** El siguiente modo de juego por abrir (el más cercano), o null. */
export const siguienteModo = (p: Progreso): Desbloqueo | null => DESBLOQUEOS.find((d) => d.clase === "modo" && !p.abierto.includes(d.id)) ?? null;
/** Qué modo abre superar este nivel de la campaña, si queda por abrir. */
export const abreNivel = (p: Progreso, nivel: string): Desbloqueo | null => DESBLOQUEOS.find((d) => d.tras === nivel && !p.abierto.includes(d.id)) ?? null;

// ---------------------------------------------------------------- partidas guardadas
type Obj = Record<string, unknown>;
const obj = (x: unknown): Obj => (x && typeof x === "object" && !Array.isArray(x) ? (x as Obj) : {});
const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : 0);
/** Lo que una partida demuestra haber usado: eso no se cierra jamás, diga lo que diga la tabla. */
export function usado(d: SaveData): AbreId[] {
  const out = new Set<AbreId>(), si = (c: unknown, id: AbreId) => { if (c) out.add(id); };
  const n = obj(obj(d.achievements).n), r = d.records ?? {}, ch = d.challenges, armas = d.weapons.map((w) => w.spec);
  const sc = d.shop.showcase;
  si(d.shop.spent > 0 || d.shop.history.length || d.shop.freeUsed === true || sc?.sold.some(Boolean) || sc?.round, "chest");
  si(d.loadouts?.length || d.bank.length || armas.some((s) => s.customName), "workbench");
  si(d.contracts?.list.some((c) => c.claimed) || ch?.weekPaid || num(ch?.tries) > 0, "contracts");
  si(d.furniture?.length || d.placed?.length, "furniture");
  si(armas.some((s) => (s as unknown as Obj).forge), "forge");
  si(num(d.raidsDone) > 0, "raid"); si(num(d.raidsDone) > 0, "edificio"); si(num(r.survival) > 0 || num(ch?.tries) > 0 || num(ch?.stage) > 0, "survival");
  si(num(r.shaft) > 0 || num(ch?.stage) > 1, "shaft"); si(num(r.defense) > 0, "defense"); si(num(n.hunts) > 0, "hunt");
  return [...out];
}
const une = (...l: string[][]) => [...new Set(l.flat())];
const textos = (x: unknown) => (Array.isArray(x) ? x.filter((y): y is string => typeof y === "string") : []);
/**
 * Progreso de una partida cargada. Con el campo guardado: se respeta tal cual. Sin él (partida
 * anterior a la progresión): se abre todo lo que le toca por nivel y avance reales, lo que haya usado y, para los modos,
 * lo que un jugador de su nivel ya tendría; entra ya presentado y visto, sin avisos en cadena.
 */
export function migraProgreso(raw: unknown, d: SaveData, a: Avance): Progreso {
  const o = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Obj) : null, p = nuevoProgreso();
  const tiene: string[] = d.weapons.map((w) => claseDe(w.spec)), n = obj(obj(d.achievements).n), conBajas: string[] = ORDEN_TIPOS.filter((t) => num(n[`w.${t}`]) > 0);
  if (o) {
    p.abierto = une(p.abierto, textos(o.abierto)); p.avisado = une(p.avisado, textos(o.avisado)); p.visto = une(p.visto, textos(o.visto));
    p.tipos = une(textos(o.tipos), tiene, conBajas); p.libres = textos(o.libres);
    return p;
  }
  p.abierto = une(p.abierto, usado(d), DESBLOQUEOS.filter((x) => requisito(x, a).cumple || (x.antes !== undefined && a.nivel >= x.antes)).map((x) => x.id));
  p.avisado = [...p.abierto]; p.visto = [...p.abierto];
  p.tipos = une(tiene, conBajas); p.libres = [...p.tipos];
  return p;
}

// ---------------------------------------------------------------- tipos de arma
/** Orden en que se van presentando. */
export const ORDEN_TIPOS = ["pistol", "revolver", "smg", "shotgun", "rifle", "sniper", "lmg"] as const;
export type TipoArma = (typeof ORDEN_TIPOS)[number];
/** Porcentaje de cada tipo según el nivel (entre columnas, en línea recta). Al nivel 20 salen todos por igual, como antes. */
export const PESO_NIVEL = [1, 3, 5, 8, 12, 20] as const;
export const PESO_TIPO: Record<TipoArma, readonly number[]> = {
  pistol: [78, 45, 27, 19, 15.5, 100 / 7], revolver: [14, 22, 19, 16, 14.5, 100 / 7], smg: [8, 22, 23, 18, 15.5, 100 / 7], shotgun: [0, 10, 18, 17, 15, 100 / 7],
  rifle: [0, 1, 12, 17, 15, 100 / 7], sniper: [0, 0, 1, 9, 13.5, 100 / 7], lmg: [0, 0, 0, 4, 11, 100 / 7],
};
const PLENO = 100 / 7;
/** Parte de bullpups respecto a la normal: ninguno hasta el nivel 4 y todos desde el 14. */
export const parteBullpup = (nivel: number) => Math.max(0, Math.min(1, (nivel - 4) / 10));
/** Pesos (suman 100) de cada tipo a un nivel. `libres`: tipos que la partida ya usaba, nunca por debajo del reparto igualado. */
export function pesosTipo(nivel: number, libres: readonly string[] = []): Record<TipoArma, number> {
  const L = PESO_NIVEL, x = Math.max(L[0], Math.min(L[L.length - 1], nivel));
  let i = 0; while (i < L.length - 2 && x > L[i + 1]) i++;
  const k = (x - L[i]) / (L[i + 1] - L[i]), out = {} as Record<TipoArma, number>; let sum = 0;
  for (const t of ORDEN_TIPOS) { const f = PESO_TIPO[t], w = f[i] + (f[i + 1] - f[i]) * k; sum += out[t] = libres.includes(t) ? Math.max(w, PLENO) : w; }
  for (const t of ORDEN_TIPOS) out[t] = (out[t] / sum) * 100;
  return out;
}
/** Sorteo único de tipo para TODAS las fuentes de armas. `sin`: tipos a evitar (escaparate sin repetidos), si queda otro. */
export function sorteaTipo(nivel: number, r: () => number, o: { libres?: readonly string[]; sin?: ReadonlySet<string>; fijo?: TipoArma } = {}): { type: WeaponType; clase?: BullpupClase; tipo: TipoArma } {
  const w = pesosTipo(nivel, o.libres); let tipo: TipoArma | undefined = o.fijo;
  if (!tipo) {
    let pool = ORDEN_TIPOS.filter((t) => w[t] > 0 && !o.sin?.has(t)); if (!pool.length) pool = ORDEN_TIPOS.filter((t) => w[t] > 0);
    let x = r() * pool.reduce((a, t) => a + w[t], 0); tipo = pool[pool.length - 1];
    for (const t of pool) { if (x < w[t]) { tipo = t; break; } x -= w[t]; }
  }
  // (el bullpup es la disposición de una parte de los subfusiles, fusiles, escopetas y de precisión, no una categoría)
  const parte = (PARTE_BULLPUP[tipo] ?? 0) * (o.libres?.includes(tipo) ? 1 : parteBullpup(nivel));
  return parte && r() < parte ? { type: "bullpup", clase: tipo as BullpupClase, tipo } : { type: tipo, tipo };
}
/** Desde este peso un tipo puede estrenarse como recompensa y pedirse en un contrato. */
export const PESO_ESTRENO = 3.5;
export const tiposDisponibles = (nivel: number, libres: readonly string[] = []): TipoArma[] => { const w = pesosTipo(nivel, libres); return ORDEN_TIPOS.filter((t) => w[t] >= PESO_ESTRENO - 1e-9); };
/** Tipo que se estrena al superar un nivel nuevo de la campaña: el primero disponible que el jugador no ha tenido nunca. */
export const tipoEstreno = (nivel: number, tipos: readonly string[], libres: readonly string[] = []): TipoArma | null => tiposDisponibles(nivel, libres).find((t) => !tipos.includes(t)) ?? null;

/** Primera arma: siempre pistola, y cada partida la suya (semilla y rareza elegidas por ser distintas entre sí). */
export const PISTOLAS_INICIALES: readonly { seed: number; rarity: "comun" | "poco" }[] = [
  { seed: 321, rarity: "poco" }, { seed: 631, rarity: "poco" }, { seed: 755, rarity: "poco" }, { seed: 445, rarity: "poco" }, { seed: 1437, rarity: "poco" }, { seed: 879, rarity: "poco" },
];

// ---------------------------------------------------------------- estado en juego
/** Progreso de la partida en curso. `todo` (solo pruebas y menú de desarrollo): todo abierto, sin tocar lo guardado. */
export class Progresion {
  todo = false;
  p: Progreso = nuevoProgreso();
  constructor(private avance: () => Avance) {}
  abierto(id: string) { return this.todo || !POR_ID.has(id) || this.p.abierto.includes(id); }
  /** Abierto y ya presentado: el hall no levanta la persiana hasta que el jugador puede verlo. */
  presentado(id: string) { return this.todo || !POR_ID.has(id) || (this.p.abierto.includes(id) && this.p.avisado.includes(id)); }
  esNuevo(id: string) { return !this.todo && POR_ID.has(id) && this.p.avisado.includes(id) && !this.p.visto.includes(id); }
  requisito(id: string) { return requisito(POR_ID.get(id)!, this.avance()); }
  /** Nivel que manda en los tipos de arma: el del jugador o, si va por delante, su avance en la campaña. */
  get nivelArmas() { const a = this.avance(); return this.todo ? 99 : Math.max(a.nivel, 1 + Object.values(a.camp.levels).filter((l) => l.done).length); }
  /** Abre lo que toque y devuelve lo que falta por presentar. */
  pendientes(): Desbloqueo[] { actualiza(this.p, this.avance()); return this.todo ? [] : DESBLOQUEOS.filter((d) => this.p.abierto.includes(d.id) && !this.p.avisado.includes(d.id)); }
  avisa(ids: readonly string[]) { this.p.avisado = une(this.p.avisado, [...ids]); }
  /** Devuelve true la primera vez que se visita. */
  visita(id: string): boolean { if (!this.esNuevo(id)) return false; this.p.visto.push(id); return true; }
  anota(armas: Iterable<Pick<WeaponSpec, "type"> & { clase?: BullpupClase }>) { for (const s of armas) { const t = claseDe(s); if (!this.p.tipos.includes(t)) this.p.tipos.push(t); } }
  sortea(r: () => number, o: { sin?: ReadonlySet<string>; fijo?: TipoArma } = {}) { return sorteaTipo(this.nivelArmas, r, { ...o, libres: this.p.libres }); }
  estreno() { return tipoEstreno(this.nivelArmas, this.p.tipos, this.p.libres); }
  disponibles() { return tiposDisponibles(this.nivelArmas, this.p.libres); }
}
