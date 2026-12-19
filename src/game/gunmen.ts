// Soldados cibernéticos (E06): fusilero, pistolero y escopetero. Datos puros (sin three): cada variante dispara con su
// propio patrón de balas con estela y fogonazo, no con la línea amarilla del artillero. Daño, alcance y cadencia
// viven en `waves.json` (`ranged`); aquí solo el patrón de disparo.
export const GUNMEN = ["cyberrifle", "cyberpistol", "cybershotgun"] as const;
export type GunmanId = (typeof GUNMEN)[number];
export type GunmanWeapon = "rifle" | "pistol" | "shotgun";

export interface GunmanProfile {
  weapon: GunmanWeapon;
  /** Disparos por andanada y pausa entre ellos (s); la escopeta los suelta todos a la vez (`pellets`). */
  shots: number; gap: number;
  /** Perdigones por disparo (1 salvo la escopeta) y abanico (rad) entre los extremos. */
  pellets: number; spread: number;
  /** Dispersión aleatoria por disparo (rad). */
  jitter: number;
  tracer: { color: number; len: number; thick: number };
  flash: { color: number; size: number };
}

export const GUNMAN: Record<GunmanId, GunmanProfile> = {
  // fusilero: ráfagas medias y precisas, estela blanco-azulada
  cyberrifle: { weapon: "rifle", shots: 4, gap: 0.09, pellets: 1, spread: 0, jitter: 0.04, tracer: { color: 0xd8f6ff, len: 1.1, thick: 0.035 }, flash: { color: 0xbfeaff, size: 0.34 } },
  // pistolero: dos tiros rápidos y flojos, estela cian corta
  cyberpistol: { weapon: "pistol", shots: 2, gap: 0.16, pellets: 1, spread: 0, jitter: 0.07, tracer: { color: 0x7ae8ff, len: 0.7, thick: 0.03 }, flash: { color: 0x7ae8ff, size: 0.26 } },
  // escopetero: un disparo de siete perdigones en abanico, estela corta y naranja
  cybershotgun: { weapon: "shotgun", shots: 1, gap: 0, pellets: 7, spread: 0.42, jitter: 0.02, tracer: { color: 0xffb870, len: 0.55, thick: 0.045 }, flash: { color: 0xffa050, size: 0.6 } },
};

export const gunmanOf = (kind: string): GunmanProfile | null => (GUNMAN as Record<string, GunmanProfile>)[kind] ?? null;

/** Ángulos (rad) de cada perdigón de un disparo: centrado en 0 y repartido por el abanico. */
export function pelletAngles(p: GunmanProfile): number[] {
  if (p.pellets <= 1) return [0];
  return Array.from({ length: p.pellets }, (_, i) => (i / (p.pellets - 1) - 0.5) * p.spread);
}
