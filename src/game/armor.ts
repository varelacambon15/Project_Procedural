// Armaduras equipables (casco, torso y parte inferior): cada pieza tiene rareza, variante, reducción de daño y una o
// dos ventajas. Datos y generación puros (sin DOM ni three): los usan main.ts (daño y ventajas), la tienda, el botín y
// el inventario. Los modelos los diseñará el usuario; de momento cada variante tiene su forma básica por código.

export type ArmorSlot = "head" | "torso" | "legs";
export type ArmorRarity = "comun" | "poco" | "rara" | "epica" | "legendaria";
export const ARMOR_SLOTS: ArmorSlot[] = ["head", "torso", "legs"];

/** Variantes por ranura: ligera (más ventajas, menos protección), estándar y pesada (más protección, algo de lentitud). */
export type ArmorVariant = "light" | "standard" | "heavy";
export const ARMOR_VARIANTS: ArmorVariant[] = ["light", "standard", "heavy"];

/** Ventajas posibles (valor por rango de rareza). Cada pieza saca una (dos desde épica) de las de su ranura. */
export type ArmorPerk =
  | "health" | "regen" | "regenDelay" | "speed" | "superGain" | "nadeRecharge" | "reload" | "critDmg"
  | "headshotGuard" | "explosiveGuard" | "fireGuard" | "shockGuard" | "meleeGuard" | "orbGuard";
export const ARMOR_PERKS: Record<ArmorSlot, ArmorPerk[]> = {
  head: ["headshotGuard", "superGain", "critDmg", "shockGuard", "orbGuard"],
  torso: ["health", "regen", "explosiveGuard", "fireGuard", "meleeGuard"],
  legs: ["speed", "regenDelay", "nadeRecharge", "reload", "explosiveGuard"],
};
/** Valor de cada ventaja por punto (se multiplica por la rareza). */
export const PERK_VALUE: Record<ArmorPerk, number> = {
  health: 0.05, regen: 0.1, regenDelay: 0.08, speed: 0.025, superGain: 0.06, nadeRecharge: 0.07, reload: 0.05, critDmg: 0.06,
  headshotGuard: 0.08, explosiveGuard: 0.1, fireGuard: 0.12, shockGuard: 0.12, meleeGuard: 0.08, orbGuard: 0.08,
};

/** Efectos únicos de las épicas (uno al azar de su ranura; diseño 22b aprobado el 03/12; escudos 16-12). */
export type ArmorEpic = "hawkeye" | "neuralSurge" | "ping" | "steady" | "lastStand" | "leech" | "reactivePlate" | "heatsink" | "kickoff" | "hardLanding" | "runGun" | "ghostStep"
  | "shieldCap" | "shieldDelay" | "shieldRate";
export const ARMOR_EPICS: Record<ArmorSlot, ArmorEpic[]> = {
  head: ["hawkeye", "neuralSurge", "ping", "steady", "shieldCap", "shieldDelay", "shieldRate"],
  torso: ["lastStand", "leech", "reactivePlate", "heatsink", "shieldCap", "shieldDelay", "shieldRate"],
  legs: ["kickoff", "hardLanding", "runGun", "ghostStep", "shieldCap", "shieldDelay", "shieldRate"],
};
/** Legendarias: una por ranura y línea, con efecto fijo. */
export type ArmorLegendary = "architectCrown" | "reactorHeart" | "zeroStride" | "blackMirror" | "shaftEye" | "titanPistons";
export const ARMOR_LEGENDARIES: Record<ArmorLegendary, { slot: ArmorSlot; variant: ArmorVariant }> = {
  architectCrown: { slot: "head", variant: "light" }, shaftEye: { slot: "head", variant: "standard" },
  reactorHeart: { slot: "torso", variant: "heavy" }, blackMirror: { slot: "torso", variant: "standard" },
  zeroStride: { slot: "legs", variant: "light" }, titanPistons: { slot: "legs", variant: "heavy" },
};
const legendaryFor = (slot: ArmorSlot, variant: ArmorVariant) =>
  (Object.keys(ARMOR_LEGENDARIES) as ArmorLegendary[]).find((k) => ARMOR_LEGENDARIES[k].slot === slot && ARMOR_LEGENDARIES[k].variant === variant);
/** Constantes de los efectos, en un solo sitio para afinarlas (los enganches en el juego las leen de aquí). */
export const ARMOR_FX = {
  hawkeyeAim: 1, hawkeyeMark: 4, neuralSurge: 0.15, pingEvery: 8, pingRange: 20, steadyRecoil: 0.2, steadyCalm: 2,
  lastStandAt: 0.25, lastStandShield: 40, lastStandTime: 3, lastStandCd: 30, leechHeal: 8, reactiveRadius: 5,
  kickoffSpeed: 0.25, kickoffTime: 2, hardLandingFall: 2, ghostStepDetect: 0.5, crownDecoy: 3, reactorRadius: 8,
  reactorStun: 2, mirrorChance: 0.15, titanRamDamage: 60,
};
/** Bonus de conjunto (2 o 3 piezas épicas o legendarias de la misma línea). */
export const ARMOR_SET_FX = {
  light: { two: { speed: 0.06 }, three: { slideFirstShot: 0.3 } },
  standard: { two: { nadeRecharge: 0.10 }, three: { emptyReloadRof: 0.15, time: 3 } },
  heavy: { two: { explosiveGuard: 0.20 }, three: { burstGuard: 0.25, threshold: 50, time: 2 } },
};

export interface ArmorSpec {
  uid: number; slot: ArmorSlot; variant: ArmorVariant; rarity: ArmorRarity; seed: number;
  /** Reducción del daño recibido (0..1) que aporta la pieza. */ reduction: number;
  /** Escudo máximo que suma esta pieza puesta (espec 16-12; ya incluye el bonus del épico shieldCap). */ shieldMax: number;
  perks: { id: ArmorPerk; value: number }[];
  /** Penalización de velocidad de las pesadas (fracción). */ slow: number;
  /** Efecto único de las épicas (y de las legendarias de una variante sin legendaria). Opcional: guardados viejos. */ epic?: ArmorEpic;
  /** Efecto legendario fijo. */ legendary?: ArmorLegendary;
}

/** Reducción base por ranura y variante (el torso protege más; las pesadas, más). */
const BASE: Record<ArmorSlot, number> = { head: 0.04, torso: 0.08, legs: 0.05 };
const VAR: Record<ArmorVariant, { red: number; slow: number; perkMul: number }> = {
  light: { red: 0.7, slow: 0, perkMul: 1.3 }, standard: { red: 1, slow: 0, perkMul: 1 }, heavy: { red: 1.45, slow: 0.03, perkMul: 0.8 },
};
export const ARMOR_RARITY: Record<ArmorRarity, { mult: number; perks: number; color: string; price: number }> = {
  comun: { mult: 1, perks: 1, color: "#c9c9c9", price: 120 },
  poco: { mult: 1.2, perks: 1, color: "#5fc26a", price: 200 },
  rara: { mult: 1.45, perks: 1, color: "#4a90e8", price: 330 },
  epica: { mult: 1.75, perks: 2, color: "#a35cf0", price: 520 },
  legendaria: { mult: 2.1, perks: 2, color: "#f2a541", price: 860 },
};
export const ARMOR_RARITIES = Object.keys(ARMOR_RARITY) as ArmorRarity[];
/** Tope de reducción total con las tres piezas (que nunca se vuelva invulnerable). */
export const MAX_REDUCTION = 0.6;

/* ---- Escudo de armadura (espec 16-12) ----
   Cada pieza puesta suma escudo: escudo base por hueco × variante × rareza × tirada (0,85–1,15) por semilla.
   El épico shieldCap sube un 20 % el shieldMax de ESA pieza; shieldDelay y shieldRate afectan a la regeneración. */
export const SHIELD_BASE: Record<ArmorSlot, number> = { head: 6, torso: 22, legs: 12 };
export const SHIELD_VAR: Record<ArmorVariant, number> = { light: 0.75, standard: 1.0, heavy: 1.35 };
export const SHIELD_RAR: Record<ArmorRarity, number> = { comun: 1.0, poco: 1.2, rara: 1.45, epica: 1.75, legendaria: 2.1 };
export const SHIELD = {
  /** Tirada por pieza: 0,85–1,15 con el mismo generador sembrado que la reducción. */ rollMin: 0.85, rollSpan: 0.30,
  /** regenDelay base desde el último daño (escudo o vida) y su recorte por el épico shieldDelay (mínimo incluido). */ delay: 3.5, delayCut: 1, delayMin: 1.5,
  /** regenRate base por segundo y bonus por cada épico shieldRate (acumulan dos piezas). */ rate: 12, rateBonus: 0.5,
  /** Bonus del épico shieldCap sobre el shieldMax de la pieza. */ capBonus: 0.2,
};

function rng(seed: number) { let s = seed >>> 0 || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

/** Escudo máximo de una pieza (espec 16-12): stream propio sembrado por `seed`, independiente del orden de sorteos.
 *  Para guardados viejos sin `shieldMax` se recalcula aquí; sin seed guardada la tirada vale 1,0. */
export function shieldMaxFor(a: { slot: ArmorSlot; variant: ArmorVariant; rarity: ArmorRarity; seed?: number; epic?: ArmorEpic }): number {
  // La primera salida del LCG para semillas consecutivas va casi recta: se descarta dos veces (3.ª salida) para que 100
  // semillas seguidas barran toda la banda de la tirada.
  const g = () => { const q = rng(a.seed as number); q(); q(); return q(); };
  const roll = Number.isFinite(a.seed) ? SHIELD.rollMin + SHIELD.rollSpan * g() : 1;
  const base = SHIELD_BASE[a.slot] * SHIELD_VAR[a.variant] * SHIELD_RAR[a.rarity];
  let v = Math.max(1, Math.round(base * roll));
  if (a.epic === "shieldCap") v = Math.max(1, Math.round(v * (1 + SHIELD.capBonus)));
  return v;
}
/** ShieldMax de la pieza, recalculándolo si viene de un guardado sin el campo. */
export const shieldOf = (a: ArmorSpec): number => (Number.isFinite(a.shieldMax) && a.shieldMax > 0 ? a.shieldMax : shieldMaxFor(a));
/** Rellena `shieldMax` en piezas cargadas de guardados viejos (se persiste al siguiente autosave). */
export function ensureShieldMax(a: ArmorSpec): ArmorSpec {
  if (!Number.isFinite(a.shieldMax) || a.shieldMax == null) a.shieldMax = shieldMaxFor(a);
  return a;
}
let uid = 1;
export const setArmorUid = (n: number) => { uid = Math.max(uid, n); };

/** Pieza nueva (ranura, variante y rareza al azar si no se dan), con algo de variación por semilla. */
export function makeArmor(seed: number, slot?: ArmorSlot, rarity?: ArmorRarity, variant?: ArmorVariant): ArmorSpec {
  const r = rng(seed);
  const sl = slot ?? ARMOR_SLOTS[Math.floor(r() * 3)];
  let va = variant ?? ARMOR_VARIANTS[Math.floor(r() * 3)];
  const ra = rarity ?? (["comun", "comun", "comun", "poco", "poco", "rara", "epica", "legendaria"] as ArmorRarity[])[Math.floor(r() * 8)];
  const q = ARMOR_RARITY[ra], v = VAR[va];
  const pool = [...ARMOR_PERKS[sl]], perks: ArmorSpec["perks"] = [];
  for (let i = 0; i < q.perks && pool.length; i++) {
    const id = pool.splice(Math.floor(r() * pool.length), 1)[0];
    perks.push({ id, value: +(PERK_VALUE[id] * q.mult * v.perkMul * (0.9 + r() * 0.2)).toFixed(3) });
  }
  const a: ArmorSpec = { uid: uid++, slot: sl, variant: va, rarity: ra, seed, reduction: +(BASE[sl] * v.red * q.mult * (0.92 + r() * 0.16)).toFixed(3), perks, slow: v.slow, shieldMax: 0 }; // shieldMax se fija al final, con la variante y el épico ya definitivos
  // Efectos (los sorteos van al final para que las piezas de común a rara salgan igual que antes con la misma semilla).
  if (ra === "epica" || ra === "legendaria") {
    let leg = ra === "legendaria" ? legendaryFor(sl, va) : undefined;
    if (ra === "legendaria" && !variant) {
      // Sin variante pedida: la legendaria elige una línea que tenga legendaria en esa ranura (y recalcula sus números).
      const lines = ARMOR_VARIANTS.filter((x) => legendaryFor(sl, x));
      const nv = lines[Math.floor(r() * lines.length)];
      if (nv !== va) {
        const k = VAR[nv].red / VAR[va].red, m = VAR[nv].perkMul / VAR[va].perkMul;
        a.variant = va = nv; a.slow = VAR[nv].slow;
        a.reduction = +(a.reduction * k).toFixed(3);
        for (const p of a.perks) p.value = +(p.value * m).toFixed(3);
      }
      leg = legendaryFor(sl, va);
    }
    if (leg) a.legendary = leg;
    else { const pool = ARMOR_EPICS[sl]; a.epic = pool[Math.floor(r() * pool.length)]; }
  }
  // Escudo de la pieza (16-12): al final, con la variante y el épico ya definitivos; no toca los sorteos previos.
  a.shieldMax = shieldMaxFor(a);
  return a;
}

/** Efecto conjunto de lo que se lleva puesto. */
export interface ArmorTotals {
  reduction: number; slow: number; perk: Record<ArmorPerk, number>;
  /** Efectos activos de las piezas puestas. */ epics: ArmorEpic[]; legendaries: ArmorLegendary[];
  /** Bonus de conjunto: 2 o 3 piezas épicas o legendarias de la misma línea. */ set: { line: ArmorVariant; count: 2 | 3 } | null;
  /** Escudo total de las piezas puestas (0 sin armadura: no hay escudo ni barra). */ shieldCap: number;
  /** Segundos de silencio tras el daño antes de regenerar (un solo shieldDelay; mínimo 1,5 s). */ shieldDelay: number;
  /** Escudo recuperado por segundo (shieldRate: +50 % cada pieza, dos acumulan +100 %). */ shieldRate: number;
}
export function armorTotals(worn: (ArmorSpec | null)[]): ArmorTotals {
  const perk = Object.fromEntries(Object.keys(PERK_VALUE).map((k) => [k, 0])) as Record<ArmorPerk, number>;
  let red = 0, slow = 0, shieldCap = 0, shieldDelayCut = 0, shieldRateStacks = 0;
  const epics: ArmorEpic[] = [], legendaries: ArmorLegendary[] = [], lines: Record<ArmorVariant, number> = { light: 0, standard: 0, heavy: 0 };
  for (const a of worn) {
    if (!a) continue;
    red += a.reduction; if (a.legendary !== "titanPistons") slow += a.slow;
    for (const p of a.perks) perk[p.id] += p.value;
    if (a.epic) epics.push(a.epic);
    if (a.legendary) legendaries.push(a.legendary);
    if (a.rarity === "epica" || a.rarity === "legendaria") lines[a.variant]++;
    // Escudo (16-12): se suman los shieldMax de las piezas; los épicos de regen no acumulan delay, sí rate.
    shieldCap += shieldOf(a);
    if (a.epic === "shieldDelay") shieldDelayCut = 1;
    if (a.epic === "shieldRate") shieldRateStacks++;
  }
  const best = ARMOR_VARIANTS.reduce((b, x) => (lines[x] > lines[b] ? x : b), ARMOR_VARIANTS[0]);
  const set = lines[best] >= 2 ? { line: best, count: Math.min(3, lines[best]) as 2 | 3 } : null;
  if (set?.line === "light") perk.speed += ARMOR_SET_FX.light.two.speed;
  if (set?.line === "standard") perk.nadeRecharge += ARMOR_SET_FX.standard.two.nadeRecharge;
  if (set?.line === "heavy") perk.explosiveGuard += ARMOR_SET_FX.heavy.two.explosiveGuard;
  const shieldDelay = Math.max(SHIELD.delayMin, SHIELD.delay - (shieldDelayCut ? SHIELD.delayCut : 0));
  const shieldRate = SHIELD.rate * (1 + SHIELD.rateBonus * Math.min(2, shieldRateStacks));
  return { reduction: Math.min(MAX_REDUCTION, red), slow, perk, epics, legendaries, set, shieldCap, shieldDelay, shieldRate };
}

/** Elemento del daño, aparte de su categoría (un orbe puede ser de fuego): activa fireGuard o shockGuard. */
export type DamageElement = "fire" | "shock";

/** Fracción del daño que llega al jugador según el tipo de golpe (cuerpo a cuerpo, esfera, explosión, fuego…). `element` (opcional)
 *  añade la resistencia al elemento sin quitar la de la categoría (undefined = igual que sin elemento). */
export function damageTaken(t: ArmorTotals, kind: "melee" | "orb" | "explosive" | "fire" | "shock" | "bullet" = "melee", head = false, element?: DamageElement): number {
  const extra = kind === "melee" ? t.perk.meleeGuard : kind === "orb" ? t.perk.orbGuard : kind === "explosive" ? t.perk.explosiveGuard : kind === "fire" ? t.perk.fireGuard : kind === "shock" ? t.perk.shockGuard : 0;
  const elem = element === "fire" ? t.perk.fireGuard : element === "shock" ? t.perk.shockGuard : 0;
  const hs = head ? t.perk.headshotGuard : 0;
  return Math.max(0.25, (1 - t.reduction) * (1 - Math.min(0.5, extra)) * (1 - Math.min(0.5, elem)) * (1 - Math.min(0.4, hs)));
}
