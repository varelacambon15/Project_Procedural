// Entrega del botín de campaña (encargo 74/82b): pieza pura y testeable del flujo que en main.ts usa rollWeapon +
// markBossLegendary + stow. Sin three ni DOM.
import type { Rewards } from "./campaign";
import type { Item } from "./inventory";
import type { RarityId } from "../weapons/types";
import { markBossLegendary } from "./tension";

/** Inventario mínimo para colocar el botín (Inventory lo cumple). */
export interface LootInventory {
  add(it: Item): boolean;
  storage: (Item | null)[];
  changed(): void;
}

/** Coloca un arma ganada: ranuras y mochila primero, luego el almacén; si está TODO lleno entra en el almacén por
 *  encima del tope (se guarda y se restaura al cargar): la legendaria del jefe nunca se pierde por falta de hueco (encargo 82b). */
export function stowLoot(inv: LootInventory, it: Item): void {
  if (inv.add(it)) return;
  const i = inv.storage.indexOf(null);
  if (i >= 0) inv.storage[i] = it; else inv.storage.push(it);
  inv.changed();
}

/**
 * Entrega el botín de un nivel superado: si `rewards.guaranteed` (jefe final la primera vez), pide una legendaria y la
 * marca como garantizada del jefe; si no, pide la rareza normal. Devuelve el arma entregada o null si no hay botín.
 * `roll` en main.ts es `(rareza) => makeItem(rollWeapon(rareza))`.
 */
export function deliverCampaignLoot(rewards: Pick<Rewards, "rarity" | "guaranteed">, inv: LootInventory, roll: (rarity: RarityId) => Item): Item | null {
  if (!rewards.rarity) return null;
  const it = roll(rewards.guaranteed ? "legendaria" : rewards.rarity);
  if (rewards.guaranteed) markBossLegendary(it);
  stowLoot(inv, it);
  return it;
}
