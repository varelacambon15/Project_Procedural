// Módulos internos de la ranura Módulo: no tienen malla ni necesitan un raíl físico.
// Los modificadores de estadísticas usan el mismo formato que los accesorios; la recarga multiplica su duración.
import type { Stats } from "./types";

export type ModuleId = "mod-mag-ext" | "mod-mag-fast" | "mod-stabilizer" | "mod-rangefinder";
export interface WeaponModuleDef {
  id: ModuleId;
  mods: Partial<Stats>;
  /** Multiplicador del tiempo de recarga (1 = sin cambio). */
  reloadMult: number;
}

export const MODULES: WeaponModuleDef[] = [
  { id: "mod-mag-ext", mods: { cargador: 20, manejo: -4 }, reloadMult: 1.08 },
  { id: "mod-mag-fast", mods: { cargador: -10 }, reloadMult: 0.82 },
  { id: "mod-stabilizer", mods: { precision: 5, manejo: -4 }, reloadMult: 1 },
  { id: "mod-rangefinder", mods: { alcance: 8, cadencia: -2 }, reloadMult: 1 },
];

export const moduleDef = (id: string | null | undefined) => MODULES.find((m) => m.id === id) ?? null;
export const isModule = (id: string | null | undefined) => !!moduleDef(id);
export const moduleReloadMult = (id: string | null | undefined) => moduleDef(id)?.reloadMult ?? 1;
