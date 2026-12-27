// Módulos internos de la ranura Módulo: no tienen malla ni necesitan un raíl físico.
// Los modificadores de estadísticas usan el mismo formato que los accesorios; el resto son multiplicadores (1 = sin cambio).
import type { FireMode, Stats, WeaponSpec } from "./types";
import { isUbgl } from "./accessories";

export type ModuleId =
  | "mod-mag-ext" | "mod-mag-fast" | "mod-stabilizer" | "mod-rangefinder"
  | "mod-select-auto" | "mod-select-semi" | "mod-select-burst"
  | "mod-bolt-light" | "mod-recoil-damp" | "mod-hair-trigger" | "mod-quickdraw"
  | "mod-heartbeat" | "mod-targetmark" | "mod-ammogauge" | "mod-flankalert" | "mod-xp";

export interface WeaponModuleDef {
  id: ModuleId;
  mods: Partial<Stats>;
  /** Multiplicador del tiempo de recarga (1 = sin cambio). */
  reloadMult: number;
  /** Modo de disparo que impone mientras está montado (selectores); al quitarlo vuelve el del arma. */
  mode?: FireMode;
  /** Disparos por ráfaga que impone el selector. */
  burst?: number;
  /** Multiplicadores del disparo (1 = sin cambio): daño, retroceso en ambos ejes, retroceso vertical y dispersión. */
  dmgMult: number; recoilMult: number; recoilVMult: number; spreadMult: number;
  /** Segundos sin disparar para que el módulo aplique su spreadMult solo al primer disparo (gatillo de pelo). */
  spreadGap?: number;
  /** Velocidad al apuntar (1 = sin cambio; >1 = más rápido) y multiplicador del tiempo de sacar/guardar (<1 = más rápido). */
  adsMult: number; equipMult: number;
  /** Cadencia dentro de la ráfaga (1 = sin cambio). */
  burstRate: number;
  /** Modos de disparo del arma que admiten el módulo (si falta, cualquiera que admita cambiar de modo). */
  modes?: FireMode[];
  /** Módulo de información (83d-B): no cambia el disparo, solo añade una pantallita al HUD. */
  info?: true;
}

const BASE = { reloadMult: 1, dmgMult: 1, recoilMult: 1, recoilVMult: 1, spreadMult: 1, adsMult: 1, equipMult: 1, burstRate: 1 };

export const MODULES: WeaponModuleDef[] = [
  { ...BASE, id: "mod-mag-ext", mods: { cargador: 20, manejo: -4 }, reloadMult: 1.08 },
  { ...BASE, id: "mod-mag-fast", mods: {}, reloadMult: 0.82 },
  { ...BASE, id: "mod-stabilizer", mods: { precision: 5, manejo: -4 } },
  { ...BASE, id: "mod-rangefinder", mods: { alcance: 8, cadencia: -2 } },
  // Selectores de disparo: el módulo fija el modo; al quitarlo el arma vuelve al suyo.
  { ...BASE, id: "mod-select-auto", mods: { dano: -8 }, mode: "auto", recoilMult: 1.15 },
  { ...BASE, id: "mod-select-semi", mods: { dano: 10 }, mode: "semi", recoilMult: 0.85 },
  { ...BASE, id: "mod-select-burst", mods: {}, mode: "burst", burst: 3, spreadMult: 0.9, burstRate: 1.08 },
  // Piezas internas.
  { ...BASE, id: "mod-bolt-light", mods: { cadencia: 10 }, recoilMult: 1.1, modes: ["auto", "semi"] },
  { ...BASE, id: "mod-recoil-damp", mods: {}, recoilVMult: 0.88, dmgMult: 0.96 },
  { ...BASE, id: "mod-hair-trigger", mods: {}, spreadMult: 0.65, spreadGap: 0.6, modes: ["auto", "semi", "burst"] },
  { ...BASE, id: "mod-quickdraw", mods: { manejo: -4 }, adsMult: 1.2, equipMult: 1 / 1.4 },
  // Módulos de información (83d-B): no cambian el disparo; su lógica vive en infomodules.ts y el HUD en ui/modulehud.ts.
  { ...BASE, id: "mod-heartbeat", mods: {}, info: true },
  { ...BASE, id: "mod-targetmark", mods: {}, info: true },
  { ...BASE, id: "mod-ammogauge", mods: {}, info: true },
  { ...BASE, id: "mod-flankalert", mods: {}, info: true },
];

/** Acumulador de experiencia (armaxp.ts): fuera de MODULES a propósito, para que no salga en botín ni cápsulas; solo se vende en la forja. */
export const XP_MODULE = "mod-xp" as const;
const XP_DEF: WeaponModuleDef = { ...BASE, id: XP_MODULE, mods: {}, info: true };

export const moduleDef = (id: string | null | undefined) => (id === XP_MODULE ? XP_DEF : MODULES.find((m) => m.id === id) ?? null);
/** Un módulo interno o un lanzador bajo el cañón (93): las piezas que se montan en la ranura Módulo y no pasan por la banda. */
export const isModule = (id: string | null | undefined) => !!moduleDef(id) || isUbgl(id);
export const moduleReloadMult = (id: string | null | undefined) => moduleDef(id)?.reloadMult ?? 1;

type ModeHost = Pick<WeaponSpec, "type" | "archetype" | "fireMode" | "stats" | "tweaks">;
type ModeSpec = Pick<WeaponSpec, "fireMode" | "tweaks">;

/** Modo de disparo efectivo: el que impone el módulo montado o, si no hay, el del arma. */
export const effectiveFireMode = (w: ModeSpec): FireMode => moduleDef(w.tweaks?.light?.id)?.mode ?? w.fireMode;
/** Disparos por ráfaga efectivos (el selector de ráfaga impone 3). */
export const effectiveBurst = (w: Pick<WeaponSpec, "tweaks" | "burst">) => moduleDef(w.tweaks?.light?.id)?.burst ?? w.burst;

/** Armas que no admiten cambiar de modo: cerrojo, corredera/bombeo, basculante, revólver y las de un solo disparo. */
export function canSwitchMode(w: ModeHost): boolean {
  if (w.type === "revolver" || w.type === "launcher") return false;
  if (w.archetype === "bolt" || w.archetype === "pump" || w.archetype === "double") return false;
  if (w.fireMode === "pump" || w.fireMode === "bolt") return false;
  if (w.stats.cargador <= 1) return false;
  return w.fireMode === "auto" || w.fireMode === "semi" || w.fireMode === "burst";
}

/** Motivo de i18n por el que el módulo no encaja en el arma (null si encaja). */
export function moduleFit(w: ModeHost, id: string): string | null {
  const m = moduleDef(id); if (!m) return null;
  // Las piezas de control del disparo solo tienen sentido donde se puede disparar en auto/semi (83b).
  if ((m.modes || m.mode) && !canSwitchMode(w)) return "acc.modeNoFit";
  if (m.modes && !m.modes.includes(w.fireMode)) return "acc.modeNoFit";
  // Solo si cambia algo respecto al modo propio del arma (quitar el selector ya devuelve ese modo).
  if (m.mode && w.fireMode === m.mode) return "acc.modeSame";
  return null;
}

export interface ModuleShotMults { dmg: number; recoil: number; recoilV: number; spread: number }
/**
 * Multiplicadores que aplica el módulo al siguiente disparo.
 * `sinceShot` = segundos desde el disparo anterior: si el módulo exige pausa (spreadGap) y no se llega,
 * la dispersión no cambia (gatillo de pelo: solo el primer disparo tras ≥0,6 s sin disparar).
 */
export function moduleShotMults(id: string | null | undefined, sinceShot?: number): ModuleShotMults {
  const m = moduleDef(id);
  const gapOk = !m?.spreadGap || (sinceShot !== undefined && sinceShot >= m.spreadGap);
  return { dmg: m?.dmgMult ?? 1, recoil: m?.recoilMult ?? 1, recoilV: m?.recoilVMult ?? 1, spread: gapOk ? m?.spreadMult ?? 1 : 1 };
}
/** Multiplicador de velocidad al apuntar (>1 = más rápido). */
export const moduleAdsMult = (id: string | null | undefined) => moduleDef(id)?.adsMult ?? 1;
/** Multiplicador del tiempo de sacar/guardar el arma (<1 = más rápido). */
export const moduleEquipMult = (id: string | null | undefined) => moduleDef(id)?.equipMult ?? 1;
/** Multiplicador de la cadencia dentro de la ráfaga. */
export const moduleBurstRate = (id: string | null | undefined) => moduleDef(id)?.burstRate ?? 1;
