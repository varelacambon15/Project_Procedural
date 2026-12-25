// SHAFT//, el Descenso: armas del pozo con truco (diseño §2, «Armas del pozo»). Inestable: cambia de efecto al bajar.
// Corrupta: pega más, pero cada cargador que vacías sube la corrupción. Lógica pura.
import { mulberry32 } from "../weapons/rng";
import type { Effect, WeaponSpec } from "../weapons/types";
import { reforgePool, rollEffect } from "./forge";
import { stratumOf } from "./shaftpartida";

export type MarcaPozo = NonNullable<WeaponSpec["pozo"]>;
export const ARMA_POZO = { /** Probabilidad de que un arma del pozo salga inestable (desde el estrato 2). */ inestable: 0.14, /** …y corrupta, con esta Codicia o más. */ corrupta: 0.22, codicia: 1.6, dano: 1.25, vacia: 1 } as const;
/** Marca de un arma que acaba de salir (null: normal). */
export function marcaArma(w: WeaponSpec, floor: number, codicia: number, r: () => number): MarcaPozo | null {
  if (codicia >= ARMA_POZO.codicia && r() < ARMA_POZO.corrupta) return "corrupta"; return stratumOf(floor) >= 2 && w.effects.some((_, k) => reforgePool(w, k).length > 0) && r() < ARMA_POZO.inestable ? "inestable" : null;
}
/** Una inestable cambia uno de sus efectos normales por otro del mismo nivel. Devuelve los dos (null si no tiene ninguno que cambiar). */
export function cambiaInestable(w: WeaponSpec, seed: number): { antes: Effect; ahora: Effect } | null {
  if (w.pozo !== "inestable") return null; const i = w.effects.findIndex((e, k) => e.tier === "A" && reforgePool(w, k).length > 0), k = i >= 0 ? i : w.effects.findIndex((_, q) => reforgePool(w, q).length > 0); if (k < 0) return null;
  const r = mulberry32((seed ^ Math.imul(w.statSeed || 1, 0x2545f491)) >>> 0), p = reforgePool(w, k), antes = w.effects[k], ahora = rollEffect(r, p[Math.floor(r() * p.length)]); w.effects[k] = ahora; return { antes, ahora };
}
