// Soldados cibernéticos (E06): fusilero, pistolero y escopetero. Datos puros (sin three): cada variante dispara con su
// propio patrón de balas con estela y fogonazo, no con la línea amarilla del artillero. Daño, alcance y cadencia
// viven en `waves.json` (`ranged`); aquí solo el patrón de disparo.
import { SUPRESION } from "./tanda27";
export const GUNMEN = ["cyberrifle", "cyberpistol", "cybershotgun", "cyberelite", "cybercaptain", "cybermarker", "cybersuppress", "cybersapper", "cybertech", "cyberplate"] as const;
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
  // elite: ráfagas largas y muy precisas, estela dorada
  cyberelite: { weapon: "rifle", shots: 5, gap: 0.07, pellets: 1, spread: 0, jitter: 0.015, tracer: { color: 0xffe08a, len: 1.2, thick: 0.04 }, flash: { color: 0xffd060, size: 0.38 } },
  // capitán: dos tiros medidos, estela violeta
  cybercaptain: { weapon: "pistol", shots: 2, gap: 0.14, pellets: 1, spread: 0, jitter: 0.04, tracer: { color: 0xe880ff, len: 0.8, thick: 0.032 }, flash: { color: 0xe040ff, size: 0.28 } },
  // marcador: dos tiros flojos y sueltos; su peligro es el láser (tanda27.ts)
  cybermarker: { weapon: "rifle", shots: 2, gap: 0.14, pellets: 1, spread: 0, jitter: 0.06, tracer: { color: 0xffb0a0, len: 0.9, thick: 0.03 }, flash: { color: 0xff9a80, size: 0.28 } },
  // artillero de supresión: ráfaga larga y abierta; el peligro es quedarse delante (tanda27.ts)
  cybersuppress: { weapon: "rifle", shots: SUPRESION.tiros, gap: SUPRESION.pausa, pellets: 1, spread: 0, jitter: 0.075, tracer: { color: 0xffd070, len: 1.3, thick: 0.04 }, flash: { color: 0xffc060, size: 0.42 } },
  // zapador: dos tiros de pistola; lo suyo son las minas
  // placa: avanza tirando de tres en tres
  cyberplate: { weapon: "rifle", shots: 3, gap: 0.12, pellets: 1, spread: 0, jitter: 0.07, tracer: { color: 0xffe0a0, len: 0.85, thick: 0.034 }, flash: { color: 0xffb070, size: 0.3 } },
  // técnico: dos tiros de pistola; lo suyo es la torreta
  cybertech: { weapon: "pistol", shots: 2, gap: 0.2, pellets: 1, spread: 0, jitter: 0.075, tracer: { color: 0xc8ffe0, len: 0.7, thick: 0.03 }, flash: { color: 0xffb070, size: 0.26 } },
  cybersapper: { weapon: "pistol", shots: 2, gap: 0.18, pellets: 1, spread: 0, jitter: 0.07, tracer: { color: 0xffc890, len: 0.7, thick: 0.03 }, flash: { color: 0xffb070, size: 0.26 } },
  cybershotgun: { weapon: "shotgun", shots: 1, gap: 0, pellets: 7, spread: 0.42, jitter: 0.02, tracer: { color: 0xffb870, len: 0.55, thick: 0.045 }, flash: { color: 0xffa050, size: 0.6 } },
};

/** E12: el cibersoldado raso sale con pistola o con subfusil (variante por aparición): ráfaga de tres, más suelta. */
const GUNMAN_SMG: GunmanProfile = { weapon: "pistol", shots: 3, gap: 0.08, pellets: 1, spread: 0, jitter: 0.09, tracer: { color: 0x7ae8ff, len: 0.6, thick: 0.028 }, flash: { color: 0x7ae8ff, size: 0.24 } };
/** Frágiles: el recluta tira de uno en uno y se le va la mano; el androide, un tiro medido desde lejos. */
const FRAGILES: Record<string, GunmanProfile> = {
  cyberrecruit: { weapon: "pistol", shots: 1, gap: 0, pellets: 1, spread: 0, jitter: 0.1, tracer: { color: 0xf0f4e0, len: 0.6, thick: 0.028 }, flash: { color: 0xffe8b0, size: 0.24 } },
  cyberlight: { weapon: "rifle", shots: 1, gap: 0, pellets: 1, spread: 0, jitter: 0.045, tracer: { color: 0xffe46a, len: 1, thick: 0.03 }, flash: { color: 0xffdc60, size: 0.28 } },
};
/** Torreta ligera del técnico: ráfagas de tres balas (no es un soldado: va aparte). */
const TORRETA: GunmanProfile = { weapon: "rifle", shots: 3, gap: 0.09, pellets: 1, spread: 0, jitter: 0.05, tracer: { color: 0xffd890, len: 0.8, thick: 0.03 }, flash: { color: 0xffb070, size: 0.26 } };
export const gunmanOf = (kind: string, smg = false): GunmanProfile | null => (kind === "fieldturret" ? TORRETA : smg && (kind === "cyberpistol" || kind === "cyberrecruit") ? GUNMAN_SMG : FRAGILES[kind] ?? (GUNMAN as Record<string, GunmanProfile>)[kind] ?? null);

/** Ángulos (rad) de cada perdigón de un disparo: centrado en 0 y repartido por el abanico. */
export function pelletAngles(p: GunmanProfile): number[] {
  if (p.pellets <= 1) return [0];
  return Array.from({ length: p.pellets }, (_, i) => (i / (p.pellets - 1) - 0.5) * p.spread);
}
