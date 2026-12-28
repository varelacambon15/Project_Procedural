// Tipos de rayo de energía (energia.ts): aparte y sin three, para que los usen los modelos, la tienda y las pruebas.
import type { GrenadeKind } from "./grenades";

export const ENERGY_KINDS = ["ebeam", "espread", "orb", "epulse", "estream", "eblade"] as const satisfies readonly GrenadeKind[];
export type EnergyKind = (typeof ENERGY_KINDS)[number];
export const isEnergy = (k: string): k is EnergyKind => (ENERGY_KINDS as readonly string[]).includes(k);
