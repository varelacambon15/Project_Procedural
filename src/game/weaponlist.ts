// Listas de armas (inventario, almacén, taller y venta): orden, filtro y comparación de dos armas. Lógica sin dibujo.
import { PELLETS, RARITIES } from "../weapons/generator";
import { claseDe } from "../weapons/clase";
import { PERDIGONADA_ID, effectDef } from "../weapons/effects";
import { displayName } from "../weapons/naming";
import type { StatKey, WeaponSpec } from "../weapons/types";

export type Sort = "rarity" | "level" | "damage" | "class" | "era" | "recent" | "name";
export const SORTS: Sort[] = ["rarity", "level", "damage", "class", "era", "recent", "name"];
export const ERAS = ["all", "classic", "modern", "rustic", "scifi"];
/** Filtro por marca: todas, solo favoritas o solo las que no lo son. */
export type Mark = "all" | "fav" | "nofav";
export const MARKS: Mark[] = ["all", "fav", "nofav"];
export interface WeaponFilter { rarity: string; cls: string; era: string; mark: Mark }
export const noFilter = (): WeaponFilter => ({ rarity: "all", cls: "all", era: "all", mark: "all" });
export const RARITY_ORDER = RARITIES.map((r) => r.id);
/** Clase para filtrar: cada bullpup va con la suya (subfusil, fusil, escopeta o precisión). */
export const classOf = (s: WeaponSpec) => claseDe(s) as string;
/** El valor siguiente de una lista (vuelve al principio; un valor que ya no está cuenta como el primero). */
export const cycle = <T>(list: readonly T[], cur: T): T => list[(Math.max(0, list.indexOf(cur)) + 1) % list.length];

/** Daño de un disparo entero, con todos sus perdigones: «20 ×8» son 160 (así se ordenan y comparan las escopetas). */
export function shotDamage(s: WeaponSpec): number {
  const p = s.effects.some((e) => e.id === PERDIGONADA_ID) ? effectDef(PERDIGONADA_ID)?.params : undefined;
  if (p?.pellets && p.total) return s.stats.dano * p.total;
  return s.stats.dano * (PELLETS[claseDe(s)] ?? 1) * (s.effects.some((e) => e.id === "doble") ? 2 : 1);
}

export function matches(s: WeaponSpec, f: WeaponFilter): boolean {
  return (f.rarity === "all" || s.rarity.id === f.rarity) && (f.cls === "all" || classOf(s) === f.cls)
    && (f.era === "all" || (s.era ?? "modern") === f.era) && (f.mark === "all" || !!s.fav === (f.mark === "fav"));
}
const by = (a: number | string, b: number | string) => (a < b ? -1 : a > b ? 1 : 0);
const KEY: Record<Sort, (s: WeaponSpec) => number | string> = {
  rarity: (s) => -RARITY_ORDER.indexOf(s.rarity.id), level: (s) => -s.level, damage: (s) => -shotDamage(s), class: classOf,
  era: (s) => s.era ?? "modern", recent: (s) => -(s.got ?? 0), name: (s) => displayName(s).toLowerCase(),
};
/** Compara para ordenar; a igualdad, mejor rareza, más nivel y nombre (así el orden no baila entre redibujos). */
export function compareBy(sort: Sort, a: WeaponSpec, b: WeaponSpec): number {
  for (const k of [sort, "rarity", "level", "name"] as Sort[]) { const c = by(KEY[k](a), KEY[k](b)); if (c) return c; }
  return 0;
}
/** Las armas que pasan el filtro, ordenadas (no toca la lista original). */
export function arrange<T extends { spec: WeaponSpec }>(list: readonly T[], f: WeaponFilter, sort: Sort): T[] {
  return list.filter((x) => matches(x.spec, f)).sort((a, b) => compareBy(sort, a.spec, b.spec));
}

/** Fila de la comparación: valores de las dos y quién gana (1: la segunda, −1: la primera, 0: igual). */
export interface CompareRow { key: "dano" | StatKey; a: number; b: number; diff: number; win: -1 | 0 | 1 }
const COMPARED: StatKey[] = ["cadencia", "precision", "alcance", "manejo", "cargador"];
/** Compara dos armas cifra a cifra (en todas, más es mejor). Las diferencias se cuentan sobre lo que se lee, ya redondeado. */
export function compareWeapons(a: WeaponSpec, b: WeaponSpec): CompareRow[] {
  const row = (key: CompareRow["key"], x: number, y: number): CompareRow => {
    const p = Math.round(x), q = Math.round(y), d = q - p; return { key, a: p, b: q, diff: d, win: d > 0 ? 1 : d < 0 ? -1 : 0 };
  };
  return [row("dano", shotDamage(a), shotDamage(b)), ...COMPARED.map((k) => row(k, a.stats[k], b.stats[k]))];
}
/** Diferencia escrita con flecha y signo («▲ +12», «▼ −3», «=»): se entiende sin ver el color. */
export const diffText = (d: number) => (Math.round(d) === 0 ? "=" : d > 0 ? `▲ +${Math.round(d)}` : `▼ −${Math.abs(Math.round(d))}`);
export const diffClass = (d: number) => (Math.round(d) === 0 ? "" : d > 0 ? "up" : "down");
