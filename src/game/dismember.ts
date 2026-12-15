// Reglas del desmembramiento (15/12). Módulo PURO: sin three ni DOM, solo decisión y topes, para poder testear.
//
// Idea de fondo (petición del usuario):
//  · Un disparo a la CABEZA con arma de MUCHO daño la hace ESTALLAR (fragmentos + salpicadura), nunca la corta limpia.
//  · El CORTE de miembros queda reservado a daño CORTANTE (filo/cuchillo) y a EXPLOSIONES (arrancan pedazos).
//  · Los disparos normales NO cortan miembros: como mucho herida local y el cuerpo cae (ragdoll).
//  · Fuego carboniza y electricidad deja tieso: eso lo decide `dummies.ts` (die), aquí solo se clasifica.
import type { Element } from "./dummies";

/** Categoría de un golpe, derivada del elemento, de si es cuerpo a cuerpo y de su daño relativo a la vida. */
export type DamageCategory = "bullet" | "heavyBullet" | "slash" | "explosion" | "fire" | "electric" | "blunt";
/** Zona alcanzada (misma clave que `Zone` en dummies.ts). */
export type GoreZone = "head" | "body" | "limb" | "shield";
/** Qué le pasa al cuerpo al morir por ese golpe. `fall` = solo cae (ragdoll/animación), sin despedazar. */
export type DeathKind = "headExplode" | "decapitate" | "limbSever" | "blowApart" | "char" | "stiff" | "fall";

// --- Umbrales (relativos a la vida máxima del enemigo, con suelo absoluto; ajustables en un sitio) --------------
/** Bala "pesada": hace al menos esta fracción de la vida máxima de un disparo, o este daño absoluto. */
export const HEAVY_BULLET_HP_FRACTION = 0.35;
export const HEAVY_BULLET_MIN_DAMAGE = 90;
/** Un tiro a la cabeza la HACE ESTALLAR si hace al menos esta fracción de la vida máxima, o este daño absoluto. */
export const HEAD_EXPLODE_HP_FRACTION = 0.5;
export const HEAD_EXPLODE_MIN_DAMAGE = 140;

// --- Presupuesto de partículas por muerte (duro, no depende del azar) -------------------------------------------
/** Fragmentos máximos que puede pedir cada tipo de baja (el pool global de gore ya tiene su tope aparte). */
export const DEATH_BIT_BUDGET = { headExplode: 46, slash: 20, explosion: 40 } as const;
/** Piezas sueltas (miembros/cabezas volando) vivas que admite una sola muerte: por debajo siempre del tope global. */
export const DEATH_CHUNK_BUDGET = { headExplode: 1, slash: 1, explosion: 3 } as const;

/** ¿Un disparo de este daño se considera "pesado" (de arma gorda) respecto a este enemigo? */
export function isHeavyHit(dmg: number, maxHp: number): boolean {
  return dmg >= HEAVY_BULLET_MIN_DAMAGE || (maxHp > 0 && dmg >= maxHp * HEAVY_BULLET_HP_FRACTION);
}

/** ¿Un tiro a la cabeza con este daño la hace estallar? */
export function shouldExplodeHead(dmg: number, maxHp: number): boolean {
  return dmg >= HEAD_EXPLODE_MIN_DAMAGE || (maxHp > 0 && dmg >= maxHp * HEAD_EXPLODE_HP_FRACTION);
}

export interface DamageTags {
  /** Elemento que lleva el daño (bala = null; filo = "cortante"). */
  element?: Element;
  /** Cuerpo a cuerpo contundente (puños, patada, culatazo): no corta. */
  melee?: boolean;
  dmg: number;
  maxHp: number;
}

/** Traduce lo que recibe el enemigo (elemento/melee/daño) a una categoría de daño. */
export function categorize(t: DamageTags): DamageCategory {
  switch (t.element) {
    case "explosive": return "explosion";
    case "fuego": return "fire";
    case "electrico": return "electric";
    case "cortante": return "slash";
    default: break;
  }
  if (t.melee) return "blunt";
  return isHeavyHit(t.dmg, t.maxHp) ? "heavyBullet" : "bullet";
}

/**
 * Decide la baja. Los disparos (bala/bala pesada) NUNCA cortan: solo la cabeza muy golpeada estalla y el resto cae.
 * El filo corta (decapita o segará miembro); la explosión despedaza; fuego/eléctrico tienen su muerte propia.
 */
export function decideDeathKind(cat: DamageCategory, zone: GoreZone, dmg: number, maxHp: number): DeathKind {
  switch (cat) {
    case "explosion": return "blowApart";
    case "fire": return "char";
    case "electric": return "stiff";
    case "slash": return zone === "head" ? "decapitate" : "limbSever";
    case "blunt": return "fall";
    case "heavyBullet":
    case "bullet":
      // Un disparo normal no separa nada: la cabeza solo estalla si el impacto es muy fuerte.
      if (zone === "head" && shouldExplodeHead(dmg, maxHp)) return "headExplode";
      return "fall";
  }
}

/** ¿Implica separar/restar geometría del cuerpo (o es solo caer)? */
export function seversMember(kind: DeathKind): boolean {
  return kind === "headExplode" || kind === "decapitate" || kind === "limbSever" || kind === "blowApart";
}

/**
 * Fragmentos a emitir por una muerte, recortados a su presupuesto fijo. Con violencia reducida devuelve 0
 * (no hay restos: la pieza se desvanece), así el llamador omite salpicaduras y trozos.
 */
export function deathBitCount(cause: keyof typeof DEATH_BIT_BUDGET, want: number, reduced: boolean): number {
  if (reduced) return 0;
  const cap = DEATH_BIT_BUDGET[cause];
  return Math.max(0, Math.min(cap, Math.floor(want)));
}

/** Piezas sueltas (chunk) que puede lanzar una muerte, recortadas a su presupuesto. */
export function deathChunkCount(cause: keyof typeof DEATH_CHUNK_BUDGET, want: number, reduced: boolean): number {
  if (reduced) return 0;
  return Math.max(0, Math.min(DEATH_CHUNK_BUDGET[cause], Math.floor(want)));
}
