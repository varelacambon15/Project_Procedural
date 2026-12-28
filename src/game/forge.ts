// Forja digital (contenido 03/12, punto 5). Lógica pura sobre el WeaponSpec (sin escena ni DOM; la usa main.ts y
// la prueba tests/forge.test.ts). Gasta créditos y DATOS (DT): la moneda que se trae de la ProcNet.
//  - Reforjar: vuelve a tirar UN efecto del arma (el jugador elige cuál) dentro de su mismo nivel (A o B) y con las
//    mismas reglas de combinación del generador. La firma L de una legendaria no se reforja. El coste sube con cada
//    reforja de esa arma.
//  - Subir de rareza: una sola vez por arma y como mucho hasta épica (las legendarias salen de jefes). Gana el
//    presupuesto de la rareza nueva y los niveles de efecto que le falten; piezas, acabado y retoques se conservan.
//  - Fabricar: una copia de un accesorio suelto o un módulo ya existente (nunca las piezas legendarias).
// Tras reforjar o subir de rareza, quien llama hace `gen.refresh(spec)` para recalcular estadísticas y nombre.
import { ACCESSORIES } from "../weapons/accessories";
import type { AccKind } from "../weapons/accbank";
import { EFFECTS_A, EFFECTS_B, legalWith, pickEffect } from "../weapons/effects";
import { RARITIES } from "../weapons/generator";
import { MODULES, XP_MODULE } from "../weapons/modules";
import { hashString, mulberry32, pick, type Rng } from "../weapons/rng";
import type { Effect, RarityId, StatKey, WeaponSpec } from "../weapons/types";
import { MAX_LEVEL } from "./progress";

export interface Cost { cr: number; dt: number }

export const FORGE = {
  /** Reforja n-ésima (desde 0): créditos y datos que crecen con cada intento sobre la misma arma. */
  reforgeCr: 120, reforgeDt: 8, reforgeGrowth: 1.5,
  /** Subida de rareza: coste según la rareza de destino. */
  upgrade: { poco: { cr: 250, dt: 15 }, rara: { cr: 700, dt: 45 }, epica: { cr: 1800, dt: 110 } } as Partial<Record<RarityId, Cost>>,
  /** Subir el nivel del arma (hasta el del jugador): el coste crece con el nivel de destino. */
  levelUpCr: 50, levelUpCrPer: 12, levelUpDt: 3, levelUpDtPer: 0.8,
  /** Fabricar un accesorio: coste por clase. */
  craft: { muzzle: { cr: 90, dt: 6 }, light: { cr: 90, dt: 6 }, device: { cr: 130, dt: 10 }, optic: { cr: 160, dt: 12 }, module: { cr: 220, dt: 18 } } as Record<AccKind | "module", Cost>,
  /** Acumulador de experiencia: caro, por unidades, y no se consigue de otra forma. */ xpModule: { cr: 3000, dt: 180 } as Cost,
  /** Datos que da la ProcNet: fracción de lo extraído en el hack y por nivel de campaña completado. */
  hackShare: 0.2, campaignPerLevel: 12,
} as const;

const rarityIndex = (id: RarityId) => RARITIES.findIndex((r) => r.id === id);

// ---------- Subir el nivel del arma ----------
/** Tope: el nivel del jugador (por encima de él el arma penaliza el daño). */
export const levelCap = (playerLevel: number) => Math.max(1, Math.min(MAX_LEVEL, Math.floor(playerLevel)));
/** Nivel al que subiría (null si ya está en el tope). */
export function levelUpTarget(w: WeaponSpec, playerLevel: number): number | null {
  return w.level < levelCap(playerLevel) ? w.level + 1 : null;
}
/** Coste de subir un nivel: crece con el nivel de destino. */
export function levelUpCost(w: WeaponSpec): Cost {
  const t = w.level + 1;
  return { cr: Math.round(FORGE.levelUpCr + FORGE.levelUpCrPer * t), dt: Math.round(FORGE.levelUpDt + FORGE.levelUpDtPer * t) };
}
/** Sube un nivel (si no está en el tope). Quien llama hace `gen.refresh(spec)`. */
export function levelUp(w: WeaponSpec, playerLevel: number): boolean {
  if (levelUpTarget(w, playerLevel) == null) return false;
  w.level += 1; w.bandRef = undefined; return true;
}

// ---------- Reforjar ----------
export const reforgeCount = (w: WeaponSpec) => w.forge?.reforges ?? 0;
export function reforgeCost(w: WeaponSpec): Cost {
  const k = FORGE.reforgeGrowth ** reforgeCount(w);
  return { cr: Math.round(FORGE.reforgeCr * k), dt: Math.round(FORGE.reforgeDt * k) };
}
/** Candidatos para sustituir el efecto i: mismo nivel, distinto del actual y legal con los demás. */
export function reforgePool(w: WeaponSpec, i: number) {
  const e = w.effects[i]; if (!e || e.tier === "L") return [];
  const others = w.effects.filter((_, j) => j !== i);
  return (e.tier === "A" ? EFFECTS_A : EFFECTS_B).filter((d) => d.id !== e.id && legalWith(others, d, w.type, w.rarity.id));
}
export const canReforge = (w: WeaponSpec, i: number) => reforgePool(w, i).length > 0;

export function rollEffect(r: Rng, def: (typeof EFFECTS_A)[number]): Effect {
  return { id: def.id, tier: def.tier, family: def.family, element: def.element, icon: def.icon, color: def.color, value: def.range ? def.range[0] + Math.floor(r() * (def.range[1] - def.range[0] + 1)) : undefined };
}
/** Cambia el efecto i por otro de su nivel (determinista por la semilla del arma y el nº de reforja). Devuelve el nuevo. */
export function reforge(w: WeaponSpec, i: number): Effect | null {
  const pool = reforgePool(w, i); if (!pool.length) return null;
  const n = reforgeCount(w), r = mulberry32(hashString(`${w.seed}#forja#${n}#${i}`));
  const e = rollEffect(r, pickEffect(r, pool));
  w.effects[i] = e; w.forge = { ...w.forge, reforges: n + 1 };
  return e;
}

// ---------- Subir de rareza ----------
/** Rareza a la que subiría (null si ya se subió una vez, si es épica o legendaria). */
export function upgradeTarget(w: WeaponSpec): RarityId | null {
  if (w.forge?.upgraded) return null;
  const next = RARITIES[rarityIndex(w.rarity.id) + 1];
  return next && FORGE.upgrade[next.id] ? next.id : null;
}
export const upgradeCost = (w: WeaponSpec): Cost | null => { const t = upgradeTarget(w); return t ? FORGE.upgrade[t]! : null; };
/** Sube una rareza: presupuesto nuevo, efectos de los niveles que falten y reparto de estadísticas si no tenía. */
export function upgradeRarity(w: WeaponSpec): boolean {
  const to = upgradeTarget(w); if (!to) return false;
  const rar = RARITIES[rarityIndex(to)], r = mulberry32(hashString(`${w.seed}#forja-rareza#${to}`));
  // Niveles que faltan (rara: A; épica: B y A). Se respetan los que ya tiene.
  const have = w.effects.map((e) => e.tier);
  for (const tier of rar.tiers) {
    const i = have.indexOf(tier); if (i >= 0) { have.splice(i, 1); continue; }
    const pool = (tier === "A" ? EFFECTS_A : EFFECTS_B).filter((d) => legalWith(w.effects, d, w.type, to));
    if (pool.length) w.effects.push(rollEffect(r, pickEffect(r, pool)));
  }
  if (!Object.keys(w.bonus ?? {}).length) {                 // (común: sin reparto; se tira como en el generador)
    const keys: StatKey[] = ["dano", "cadencia", "precision", "alcance", "manejo", "cargador"], n = 1 + Math.floor(r() * 3), chosen: StatKey[] = [];
    while (chosen.length < n) { const k = pick(r, keys); if (!chosen.includes(k)) chosen.push(k); }
    const shares = chosen.map(() => 0.5 + r()), sum = shares.reduce((a, b) => a + b, 0), bonus: Partial<Record<StatKey, number>> = {};
    chosen.forEach((k, i) => (bonus[k] = shares[i] / sum)); w.bonus = bonus;
  }
  w.rarity = { ...rar }; w.forge = { ...w.forge, upgraded: true };
  w.bandRef = undefined;                                   // (la banda de poder se reancla al primer montaje)
  return true;
}

// ---------- Fabricar ----------
export interface Craftable { kind: AccKind; id: string; cls: AccKind | "module"; /** Tipos de arma que la admiten (si falta, todas). */ for?: string[]; /** Precio propio (si falta, el de su clase). */ cost?: Cost }
/** Catálogo fabricable: accesorios del catálogo propio (sin legendarias) y módulos internos (van en la ranura `light`). */
export const CRAFTABLE: Craftable[] = [
  ...ACCESSORIES.filter((a) => !a.legendary && !a.ubgl).map((a) => ({ kind: a.kind, id: a.id, cls: a.kind, for: a.for }) as Craftable),
  { kind: "light", id: XP_MODULE, cls: "module", cost: FORGE.xpModule },
  ...MODULES.map((m) => ({ kind: "light" as const, id: m.id, cls: "module" as const })),
];
export const craftCost = (c: Craftable): Cost => c.cost ?? FORGE.craft[c.cls];

// ---------- Moneda ----------
export const canPay = (have: { credits: number; data: number }, c: Cost) => have.credits >= c.cr && have.data >= c.dt;
/** Datos que se guardan al salir de la ProcNet: una parte de lo extraído (además de los créditos de siempre). */
export const hackDataGain = (pay: number) => Math.max(0, Math.round(pay * FORGE.hackShare));
