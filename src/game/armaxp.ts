// Acumulador de experiencia (módulo «mod-xp», solo se consigue en la forja): las bajas hechas con el arma que lo lleva
// llenan su barra y, al llenarse, el arma sube un nivel. Lógica pura; la barra la pinta gun.ts y el aviso lo da main.ts.
import type { WeaponSpec } from "../weapons/types";
import { XP_MODULE } from "../weapons/modules";
import { levelUp, levelUpTarget } from "./forge";

/** Bajas para subir del nivel `n` al siguiente (una baja normal vale 1). */
export const ARMA_XP = { base: 20, porNivel: 2, max: 120, elite: 3, jefe: 10 } as const;
export const bajasPara = (nivel: number) => Math.min(ARMA_XP.max, ARMA_XP.base + ARMA_XP.porNivel * nivel);
export const llevaAcumulador = (w: WeaponSpec | null | undefined) => w?.tweaks?.light?.id === XP_MODULE;
/** Lo llena que está la barra, 0–1. */
export const barraXp = (w: WeaponSpec) => Math.max(0, Math.min(1, (w.xp ?? 0) / bajasPara(w.level)));

/**
 * Apunta una baja. En el tope (el nivel del jugador) la barra se queda llena y espera: sube con la primera baja después
 * de que suba el jugador. Devuelve si ha subido de nivel; quien llama hace `gen.refresh(spec)`.
 */
export function sumaBaja(w: WeaponSpec, nivelJugador: number, tipo: "normal" | "elite" | "jefe" = "normal"): boolean {
  if (!llevaAcumulador(w)) return false;
  const need = bajasPara(w.level), xp = (w.xp ?? 0) + (tipo === "jefe" ? ARMA_XP.jefe : tipo === "elite" ? ARMA_XP.elite : 1);
  if (xp < need || levelUpTarget(w, nivelJugador) == null) { w.xp = Math.min(xp, need); return false; }
  w.xp = xp - need; return levelUp(w, nivelJugador);
}
