// Súperes (habilidades): se elige una en la pestaña Habilidades del inventario y se carga matando enemigos.
// Este módulo es puro (sin DOM ni three): datos, medidor y muestreo de la línea de tiempo de la animación de
// invocación en primera persona. Los números de cada animación están en supers.json (ajustables sin tocar código).
import data from "./supers.json";

export type SuperId = "overload" | "shockwave" | "storm" | "inferno" | "stasis" | "orbital" | "seekers" | "aegis" | "deadeye" | "vortex" | "sentry" | "zerog" | "timestop" | "leech" | "decoy" | "spirit" | "railgun" | "dash" | "dome" | "shards" | "core" | "torrent" | "disc" | "swap" | "mutiny" | "echoes" | "titan" | "leviathan" | "rift" | "ascend";
/** (El Leviatán está retirado desde el 24/12: una serpiente gigante no pega con el juego. Pendiente de sustituto.) */
export const SUPER_IDS: SuperId[] = ["overload", "shockwave", "storm", "inferno", "stasis", "orbital", "seekers", "aegis", "deadeye", "vortex", "sentry", "zerog", "timestop", "leech", "decoy", "spirit", "railgun", "dash", "dome", "shards", "core", "torrent", "disc", "swap", "mutiny", "echoes", "titan", "rift", "ascend"];
/** Supremas (24/12): más fuertes, se cargan más despacio y solo salen en el sorteo cuando ya tienes unas cuantas normales. */
export const SUPREMES: readonly SuperId[] = ["spirit", "titan", "rift", "ascend"];
export const isSupreme = (id: SuperId | null | undefined) => SUPREMES.includes(id as SuperId);
/** Velocidad de carga de las supremas y cuántas normales hay que tener para que entren en el sorteo. */
export const SUPREME = { charge: 0.6, needs: 5 } as const;
/** Glifo de cada súper (antes solo vivía en la pantalla de inventario; el HUD lo reutiliza para no
 *  dibujar iconos nuevos). */
export const SUPER_GLYPH: Record<SuperId, string> = { overload: "⟐", shockwave: "◎", storm: "ϟ", inferno: "♨", stasis: "❄", orbital: "⊕", seekers: "⁂", aegis: "⬡", deadeye: "◉", vortex: "@", sentry: "⊤", zerog: "⇡", timestop: "⧗", leech: "♥", decoy: "♙", spirit: "☀", railgun: "═", dash: "»", dome: "◠", shards: "✧", core: "✺", torrent: "⋙", disc: "⌾", swap: "⇄", mutiny: "⚑", echoes: "⁝", titan: "✊", leviathan: "§", rift: "⚔", ascend: "▲" };

/** Clave de mano. `index` = cierre del índice (si falta, el de los demás dedos; sirve para señalar). */
export interface HandKey { t: number; pos: [number, number, number]; rot: [number, number, number]; curl: number; thumb: number; index?: number; /** Cómo llega a esta clave: `in` acelera (golpe), `out` frena (tirón), `back` se pasa y vuelve; sin él, suave. */ ease?: Ease }
export type Ease = "in" | "out" | "back"
export interface Timeline {
  duration: number; hit: number; cost: number;
  /** Segundos que dura el efecto tras invocar (sobrecarga, tormenta). */ active?: number;
  /** Holograma señuelo: daño por bala, alcance, balas por ráfaga y pausa entre ráfagas (s). */ shot?: number; shotRange?: number; burst?: number; pause?: number; damage?: number; radius?: number; rate?: number; interval?: number; range?: number;
  /** Estasis: daño extra que reciben los congelados. Égida: fracción del daño que se recibe. Ojo letal: daño crítico. */
  vuln?: number; guard?: number; crit?: number;
  /** Enjambre: misiles. Vórtice: radio de atracción y daño de cada tic. */
  count?: number; pull?: number; tick?: number;
  /** Detonación de núcleo: número de oleadas de choque y segundos entre ellas. Enjambre: número de salvas. */
  waves?: number; waveDelay?: number; salvos?: number;
  /** Sanguijuela: fracción del daño drenado que cura. Gravedad cero: altura. Dilatación: velocidad del resto. */ heal?: number; lift?: number; slow?: number;
  /** Gravedad cero: daño de la caída como fracción de la vida máxima (jefes aparte) y altura a la que flotas tú. */ frac?: number; bossFrac?: number; float?: number;
  right: HandKey[]; left: HandKey[]; fov: [number, number][]; roll: [number, number][]; lower: [number, number][]; /** Cabeceo de la cámara (grados). */ pitch: [number, number][]; /** Temblor de las manos (mm). */ tremble: [number, number][];
  /** Dónde se junta la energía mientras carga (sin él, no hay bola) y su tamaño. */ ball?: "right" | "left" | "both"; ballSize?: number;
}
export const SUPERS = data as unknown as Record<SuperId, Timeline>;

const ease = (x: number) => x * x * (3 - 2 * x);
const EASES: Record<Ease, (x: number) => number> = { in: (x) => x * x * x, out: (x) => 1 - (1 - x) ** 3, back: (x) => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2 };

/** Valor de una pista de pares [t, v] en el instante t (suavizado entre claves; fuera de rango, el extremo). */
export function track(k: [number, number][], t: number): number {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (t <= k[i][0]) { const a = k[i - 1], b = k[i]; return a[1] + (b[1] - a[1]) * ease((t - a[0]) / (b[0] - a[0])); }
  return k[k.length - 1][1];
}

/** Pose de una mano en el instante t: interpola posición, giro (grados) y cierre entre las dos claves vecinas. */
export function sampleHand(keys: HandKey[], t: number): Omit<HandKey, "t" | "ease"> {
  const pick = (a: HandKey, b: HandKey, u: number) => {
    const m = (x: number, y: number) => x + (y - x) * u;
    return { pos: a.pos.map((v, i) => m(v, b.pos[i])) as HandKey["pos"], rot: a.rot.map((v, i) => m(v, b.rot[i])) as HandKey["rot"], curl: m(a.curl, b.curl), thumb: m(a.thumb, b.thumb), index: m(a.index ?? a.curl, b.index ?? b.curl) };
  };
  if (t <= keys[0].t) return pick(keys[0], keys[0], 0);
  const last = keys[keys.length - 1]; if (t >= last.t) return pick(last, last, 0); // (exacto al final: sin error de redondeo)
  for (let i = 1; i < keys.length; i++) if (t <= keys[i].t) return pick(keys[i - 1], keys[i], (keys[i].ease ? EASES[keys[i].ease!] : ease)((t - keys[i - 1].t) / (keys[i].t - keys[i - 1].t)));
  const l = keys[keys.length - 1]; return pick(l, l, 0);
}

/**
 * Oleadas de la Detonación de núcleo: `waves` pulsos de choque escalonados cada `waveDelay` s desde el impacto.
 * El daño total en el centro se reparte entre las oleadas (igual que el golpe único de antes) y el radio crece
 * un 12 % por oleada, así las lejanas siguen recibiendo algo. `t` es relativo al instante del impacto.
 */
export function coreWaves(tl: Pick<Timeline, "damage" | "radius" | "waves" | "waveDelay">): { t: number; dmg: number; r: number }[] {
  const n = Math.max(1, Math.round(tl.waves ?? 3)), delay = Math.max(0.05, tl.waveDelay ?? 0.4), base = tl.damage ?? 900, r0 = tl.radius ?? 13;
  return Array.from({ length: n }, (_, i) => ({ t: i * delay, dmg: base / n, r: r0 * (1 + 0.12 * i) }));
}
/**
 * Salvas del Enjambre de buscadores: los `count` misiles salen en `salvos` oleadas (por defecto 2) desde el
 * lanzamiento; dentro de cada salva se escalonan 0,05 s. Devuelve los tramos en orden, con su retardo y cuántos
 * misiles lleva cada uno (suman `count`).
 */
export function seekerSalvos(tl: Pick<Timeline, "count" | "salvos">): { delay: number; count: number }[] {
  const n = Math.max(1, Math.round(tl.count ?? 10)), s = Math.max(1, Math.min(n, Math.round(tl.salvos ?? 2)));
  const per = Math.floor(n / s);
  return Array.from({ length: s }, (_, i) => ({ delay: i * 0.32, count: i < s - 1 ? per : n - per * (s - 1) }));
}

/** Medidor del súper: sube con las bajas (y un poco con el tiempo) y se gasta al invocarlo. */
export class SuperMeter {
  charge = 0;
  /** Ritmo de la súper equipada (las supremas cargan más despacio). */ private rate = 1;
  /** Cambia el ritmo al equipar otra: la carga que llevas se convierte, para que no salga a cuenta cargar con una y soltar otra. */
  setRate(r: number) { if (r === this.rate) return; this.charge = Math.min(1, this.charge * (r / this.rate)); this.rate = r; }
  /** Multiplicador de carga (habilidades del árbol). */ gain = 1;
  static readonly PER_KILL = 0.08; static readonly BOSS = 0.35; static readonly PASSIVE = 1 / 240;
  get ready() { return this.charge >= 1; }
  kill(boss = false) { this.charge = Math.min(1, this.charge + (boss ? SuperMeter.BOSS : SuperMeter.PER_KILL) * this.gain * this.rate); }
  update(dt: number) { this.charge = Math.min(1, this.charge + dt * SuperMeter.PASSIVE * this.gain * this.rate); }
  /** Gasta el medidor; false si no está lleno. */
  use(): boolean { if (!this.ready) return false; this.charge = 0; return true; }
}

/** Súperes que entran en el sorteo de las fichas: todas menos Spirit Nova (legendaria y secreta). */
export const ROLLABLE_IDS: SuperId[] = SUPER_IDS.filter((id) => id !== "spirit");
/**
 * Umbrales de Spirit Nova (acordados 22/11, fáciles de cambiar aquí): oleada 15 en defensa del núcleo y
 * oleada 20 en supervivencia, además de completar la campaña Hack. Se desbloquea sola al cumplir las tres.
 */
export const SPIRIT_REQ = { defense: 15, survival: 20 } as const;
export interface SpiritProgress { campaign: boolean; defense: number; survival: number }
/** ¿Se cumplen las tres condiciones secretas de Spirit Nova? */
export const spiritUnlocked = (p: SpiritProgress) => p.campaign && p.defense >= SPIRIT_REQ.defense && p.survival >= SPIRIT_REQ.survival;
/** El progreso de las tres condiciones solo se muestra al conseguir la primera. */
export const spiritProgressVisible = (p: SpiritProgress) => p.campaign || p.defense >= SPIRIT_REQ.defense || p.survival >= SPIRIT_REQ.survival;
/** Súper al azar de las bloqueadas que sí entran en el sorteo (null si ya están todas). `rnd` en [0,1). Las supremas esperan a que tengas `SUPREME.needs` normales. */
export function rollSuperToken(owned: readonly SuperId[], rnd: number): SuperId | null {
  const listas = owned.filter((id) => !isSupreme(id)).length >= SUPREME.needs, left = ROLLABLE_IDS.filter((id) => !owned.includes(id) && (listas || !isSupreme(id)));
  if (!left.length) return null;
  const r = Math.max(0, Math.min(0.999999999, rnd));
  return left[Math.floor(r * left.length)];
}
