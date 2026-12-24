// Paso del inventario a la partida guardada y al revés, sin dibujo. Dos reglas: lo prestado por un modo (reto diario,
// ruleta) nunca se guarda en lugar de lo tuyo, y un arma que no se pueda montar o que no quepa nunca se tira.
import type { WeaponSpec } from "../weapons/types";
import { makeItem, type Inventory, type Item } from "./inventory";
import type { SavedWeapon } from "./save";

/** Modo con armas prestadas en curso: las tuyas (apartadas), la activa y los uid de las prestadas. */
export interface Loan { equip: (Item | null)[]; active: number; uids: ReadonlySet<number> }

/** Armas que se guardan. Con un préstamo en curso: las tuyas en su sitio, y lo recogido durante el modo, a un hueco libre. */
export function savedWeapons(inv: Inventory, loan: Loan | null): { weapons: SavedWeapon[]; active: number } {
  const equip = loan ? loan.equip : inv.equip, mine = (it: Item | null) => (it && !loan?.uids.has(it.uid) ? it : null);
  const pack = inv.pack.map(mine), storage = [...inv.storage];
  if (loan) for (const it of inv.equip) {
    if (!mine(it) || loan.equip.includes(it)) continue;
    const p = pack.indexOf(null), s = storage.indexOf(null);
    if (p >= 0) pack[p] = it; else if (s >= 0) storage[s] = it; else storage.push(it);
  }
  const weapons: SavedWeapon[] = [];
  for (const [area, list] of [["equip", equip], ["pack", pack], ["storage", storage]] as const)
    list.forEach((it, index) => { if (it) weapons.push({ spec: it.spec, ammo: it.ammo, area, index }); });
  return { weapons, active: loan ? loan.active : inv.active };
}

/** Coloca las armas cargadas. `refresh` recalcula el arma desde sus piezas. Devuelve las que no se pueden montar, tal cual venían. (No avisa del cambio: lo hace quien carga, al acabar.) */
export function placeWeapons(inv: Inventory, weapons: SavedWeapon[], refresh: (s: WeaponSpec) => void): SavedWeapon[] {
  const bad: SavedWeapon[] = [], homeless: { it: Item; area: SavedWeapon["area"] }[] = [];
  for (const w of weapons) {
    const copy = structuredClone(w), spec = w.spec;
    try {
      refresh(spec);
      if (!(spec.stats.cargador > 0) || !Object.values(spec.stats).every((v) => typeof v !== "number" || Number.isFinite(v))) throw new Error("estadísticas");
    } catch { bad.push(copy); continue; }
    const it = makeItem(spec, Math.max(0, Math.min(Number.isFinite(w.ammo) ? w.ammo : spec.stats.cargador, spec.stats.cargador)));
    const list = inv.list(w.area);
    if (w.index >= 0 && w.index < list.length && !list[w.index]) list[w.index] = it; else homeless.push({ it, area: w.area });
  }
  // Sin sitio propio (índice repetido o fuera de rango): un hueco de su zona, la mochila, el almacén o al final de él
  for (const { it, area } of homeless) {
    const list = [area, "pack", "storage"].map((a) => inv.list(a as SavedWeapon["area"])).find((l) => l.includes(null));
    if (list) list[list.indexOf(null)] = it; else inv.storage.push(it);
  }
  return bad;
}
