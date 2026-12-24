// Venta (suelta y en lote) con deshacer. Lógica sin dibujo: qué se puede vender, por cuánto, y la foto para volver atrás.
// Los precios son los de siempre (arma: tabla de shop.json; lo demás: un tercio de su precio de escaparate).
import { ARMOR_RARITY } from "./armor";
import { GADGET_RARITY } from "./gadgets";
import { GRENADE_RARITY } from "./grenades";
import type { Inventory, Item } from "./inventory";
import { record, sellPrice, type Purchase, type ShopState } from "./shop";
import { RARITY_ORDER } from "./weaponlist";
import { accessoriesOf } from "../weapons/accbank";
import type { RarityId } from "../weapons/types";

export type SellKind = "weapon" | "grenade" | "armor" | "gadget";
export const SELL_KINDS: SellKind[] = ["weapon", "grenade", "armor", "gadget"];
/** Algo que se puede vender. `key` lo identifica en pantalla; `equipped`: lo llevas puesto; `fav`: bloqueado. */
export interface Sellable { key: string; kind: SellKind; uid: number; rarity: RarityId; price: number; equipped: boolean; fav: boolean; acc: number }

/** Todo lo vendible que llevas encima (lo del almacén no se vende desde la tienda). */
export function sellables(inv: Inventory): Sellable[] {
  const one = (kind: SellKind, uid: number, rarity: RarityId, price: number, equipped: boolean, fav = false, acc = 0): Sellable => ({ key: `${kind}:${uid}`, kind, uid, rarity, price, equipped, fav, acc });
  return [
    ...inv.carried.map((it) => one("weapon", it.uid, it.spec.rarity.id, sellPrice(it.spec), inv.equip.includes(it), !!it.spec.fav, accessoriesOf(it.spec).length)),
    ...inv.grenades.map((g) => one("grenade", g.uid, g.rarity, Math.round(GRENADE_RARITY[g.rarity].price / 3), g === inv.grenade)),
    ...inv.armors.map((a) => one("armor", a.uid, a.rarity, Math.round(ARMOR_RARITY[a.rarity].price / 3), inv.worn[a.slot] === a.uid)),
    ...inv.gadgets.map((g) => one("gadget", g.uid, g.rarity, Math.round(GADGET_RARITY[g.rarity].price / 3), g === inv.gadget)),
  ];
}
/** ¿Entra al marcar un grupo entero? Lo que llevas puesto solo se marca a mano, y una favorita, nunca. */
export const inGroup = (s: Sellable) => !s.fav && !s.equipped;

export interface SellSummary { n: number; total: number; byRarity: { id: RarityId; n: number }[]; equipped: number; acc: number }
/** Cuántas, de qué rarezas (de mejor a peor) y cuánto dan. */
export function summarize(list: readonly Sellable[]): SellSummary {
  const ok = list.filter((s) => !s.fav);
  return {
    n: ok.length, total: ok.reduce((a, s) => a + s.price, 0), equipped: ok.filter((s) => s.equipped).length, acc: ok.reduce((a, s) => a + s.acc, 0),
    byRarity: [...RARITY_ORDER].reverse().map((id) => ({ id, n: ok.filter((s) => s.rarity === id).length })).filter((r) => r.n),
  };
}

/** Cómo estaba todo antes de una venta. */
export interface SellUndo { n: number; total: number; back: () => void }
export interface SellResult { sold: Sellable[]; items: Item[]; total: number; undo: SellUndo }
/**
 * Vende lo marcado que siga estando y no sea favorito (se comprueba aquí, no solo en la pantalla). Devuelve lo vendido y
 * cómo deshacerlo: cada cosa a su hueco, los créditos y el historial como estaban. El deshacer solo vale mientras no se
 * toque nada más; quien llama lo tira en cuanto se compra algo o se cierra la tienda.
 */
export function sell(inv: Inventory, st: ShopState, keys: Iterable<string>, nameOf: (s: Sellable) => string, now = Date.now()): SellResult | null {
  const want = new Set(keys), sold = sellables(inv).filter((s) => want.has(s.key) && !s.fav); if (!sold.length) return null;
  const was = { equip: [...inv.equip], pack: [...inv.pack], active: inv.active, grenades: [...inv.grenades], ga: inv.grenadeActive, gadgets: [...inv.gadgets], gd: inv.gadgetActive, armors: [...inv.armors], worn: { ...inv.worn }, history: [...st.history] as Purchase[] };
  const nade = inv.grenade, gadget = inv.gadget, items: Item[] = [], total = sold.reduce((a, s) => a + s.price, 0);
  for (const s of sold) record(st, { tier: "sell", rarity: s.rarity, name: nameOf(s), price: -s.price, at: now });
  const gone = (kind: SellKind) => new Set(sold.filter((s) => s.kind === kind).map((s) => s.uid)), guns = gone("weapon"), n = gone("grenade"), g = gone("gadget"), a = gone("armor");
  for (const list of [inv.equip, inv.pack]) list.forEach((it, i) => { if (it && guns.has(it.uid)) { items.push(it); list[i] = null; } });
  if (!inv.current) { const other = inv.equip.findIndex(Boolean); if (other >= 0) inv.active = other; }
  inv.grenades = inv.grenades.filter((x) => !n.has(x.uid)); inv.grenadeActive = nade ? inv.grenades.indexOf(nade) : -1;
  inv.gadgets = inv.gadgets.filter((x) => !g.has(x.uid)); inv.gadgetActive = gadget ? inv.gadgets.indexOf(gadget) : -1;
  inv.armors = inv.armors.filter((x) => !a.has(x.uid));
  for (const slot of ["head", "torso", "legs"] as const) if (inv.worn[slot] != null && a.has(inv.worn[slot]!)) inv.worn[slot] = null;
  inv.credits += total;
  const back = () => {
    was.equip.forEach((x, i) => { inv.equip[i] = x; }); was.pack.forEach((x, i) => { inv.pack[i] = x; }); inv.active = was.active;
    inv.grenades = was.grenades; inv.grenadeActive = was.ga; inv.gadgets = was.gadgets; inv.gadgetActive = was.gd; inv.armors = was.armors; inv.worn = was.worn;
    st.history = was.history; inv.credits -= total; inv.changed();
  };
  inv.changed();
  return { sold, items, total, undo: { n: sold.length, total, back } };
}
