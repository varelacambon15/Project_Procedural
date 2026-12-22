// Lanzadores bajo el cañón (encargo 93): datos puros de munición, recarga y daño. Sin DOM ni three.
// La pieza vive en la ranura Módulo (`tweaks.light`) y su estado de munición se guarda con el arma (`ubglAmmo`).
import { accessory, type UbglDef } from "../weapons/accessories";
import type { UbglAmmo, WeaponSpec } from "../weapons/types";

export type UbglKind = "grenade" | "shotgun" | "plasma";

/** Perdigones de la escopeta auxiliar (los mismos que una escopeta, 8). */
export const UBGL_PELLETS = 8;
/** Daño de la granada de 40 mm (la fragmentación común × 1,2) y radio de la explosión. */
export const UBGL_GRENADE = { damage: 260 * 1.2, radius: 4 };
/** Bola de plasma: daño de área pequeño; vuela lenta, rebota 2 veces y estalla a los 3 s. */
export const UBGL_PLASMA = { damage: 140, radius: 2.5, speed: 14, bounces: 2, fuse: 3 };
/** Fracción de la reserva máxima que repone cada caja de munición. */
export const UBGL_BOX_FRACTION = 0.25;

/** Daño por perdigón de la escopeta auxiliar: 60 % del de una escopeta común del mismo nivel. */
export function shotgunPelletDamage(level: number): number {
  // (base de la escopeta común: 15 por perdigón; el nivel la escala como el resto del generador)
  return 15 * (1 + (level - 8) * 0.06) * 0.6;
}

/** Lanzador montado en el arma (id y def de munición) o null si no lleva o no es un lanzador. */
export function ubglOf(w: Pick<WeaponSpec, "tweaks"> | null | undefined): { id: string; def: UbglDef } | null {
  const id = w?.tweaks?.light?.id;
  const def = id ? accessory(id)?.ubgl : null;
  return id && def ? { id, def } : null;
}

const full = (def: UbglDef): UbglAmmo => ({ kind: def.kind, loaded: def.mag, reserve: def.reserve });
const clampInt = (n: unknown, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(Number(n) || 0)));

/**
 * Estado de munición del lanzador montado, saneado (cargador y reserva dentro de sus máximos). Si falta o es de otro
 * lanzador, se devuelve uno lleno: la pieza nueva viene lista para usar. No escribe en el arma (ver ensureUbglState).
 */
export function ubglState(w: WeaponSpec): UbglAmmo | null {
  const u = ubglOf(w); if (!u) return null;
  const raw = w.ubglAmmo;
  if (!raw || raw.kind !== u.def.kind) return full(u.def);
  return { kind: raw.kind, loaded: clampInt(raw.loaded, 0, u.def.mag), reserve: clampInt(raw.reserve, 0, u.def.reserve) };
}

/** Estado saneado; lo escribe en el arma si faltaba o no coincidía (para que el guardado lo conserve). */
export function ensureUbglState(w: WeaponSpec): UbglAmmo | null {
  const st = ubglState(w); if (!st) return null;
  const raw = w.ubglAmmo;
  if (!raw || raw.kind !== st.kind || raw.loaded !== st.loaded || raw.reserve !== st.reserve) w.ubglAmmo = { ...st };
  return w.ubglAmmo ?? st;
}

/** Gasta una carga. False si no hay lanzador o está vacío (no toca la reserva). */
export function fireUbgl(w: WeaponSpec): boolean {
  const st = ensureUbglState(w);
  if (!st || st.loaded <= 0) return false;
  st.loaded--; return true;
}

/** Pasa munición de la reserva al cargador (lo que quepa). False si no hace falta o no queda reserva. */
export function reloadUbgl(w: WeaponSpec): boolean {
  const u = ubglOf(w), st = ensureUbglState(w);
  if (!u || !st || st.loaded >= u.def.mag || st.reserve <= 0) return false;
  const n = Math.min(u.def.mag - st.loaded, st.reserve);
  st.loaded += n; st.reserve -= n; return true;
}

/** Recarga propia del lanzador en curso (segundos que faltan y duración total, para la animación). */
export interface UbglReloadState { remaining: number; duration: number }

/**
 * E13: recarga del lanzador como curva pura de fases (sin three ni DOM), para que la mano haga un recorrido real:
 * traba/tubo -> abrir -> cartuchera (ida y vuelta con el proyectil) -> insertar -> cerrar -> volver al apoyo. `f` es el
 * progreso 0..1 de la recarga (1 - remaining/duration). Cada canal va de 0 a 1 y las fases encadenan sin saltos.
 */
export interface UbglReloadAnim {
  phase: "latch" | "open" | "fetch" | "insert" | "close" | "return";
  /** Traba/pivote del tubo girado (abre al principio y se suelta al cerrar). */
  latch: number;
  /** Recamara/tubo abierto (solo entre medias de la recarga). */
  open: number;
  /** Viaje de la mano: 0 = en el lanzador, 1 = en la cartuchera (ida y vuelta por el mismo canal). */
  fetch: number;
  /** Proyectil en la mano (aparece al cogerlo de la cartuchera y desaparece al alojarlo). */
  carry: number;
  /** Proyectil alojado en el tubo (0 = en la mano, 1 = dentro). */
  insert: number;
  /** Mano de vuelta al apoyo normal (0 = en el lanzador, 1 = en el guardamanos). */
  ret: number;
}

const seg = (f: number, a: number, b: number) => (f <= a ? 0 : f >= b ? 1 : (f - a) / (b - a));

export function ubglReloadAnim(f: number): UbglReloadAnim {
  const x = Math.min(1, Math.max(0, f));
  const phase: UbglReloadAnim["phase"] = x < 0.18 ? "latch" : x < 0.32 ? "open" : x < 0.6 ? "fetch" : x < 0.74 ? "insert" : x < 0.86 ? "close" : "return";
  return {
    phase,
    latch: seg(x, 0.02, 0.18) - seg(x, 0.79, 0.88),
    open: seg(x, 0.18, 0.32) - seg(x, 0.72, 0.85),
    fetch: seg(x, 0.32, 0.46) - seg(x, 0.46, 0.6),
    carry: seg(x, 0.4, 0.46) * (1 - seg(x, 0.7, 0.76)),
    insert: seg(x, 0.6, 0.74),
    ret: seg(x, 0.86, 1),
  };
}

/** Segundos que tarda la recarga propia del lanzador; no depende de la recarga del arma base. */
export function ubglReloadDuration(def: UbglDef, perksReload = 0): number {
  return (def.kind === "shotgun" ? 0.85 : 1.15) * Math.max(0.5, 1 - perksReload);
}

/** Arranca una recarga propia del lanzador si falta carga y queda reserva; null si no procede. */
export function startUbglReload(w: WeaponSpec, perksReload = 0): UbglReloadState | null {
  const u = ubglOf(w), st = ensureUbglState(w);
  if (!u || !st || st.loaded >= u.def.mag || st.reserve <= 0) return null;
  const duration = ubglReloadDuration(u.def, perksReload);
  return { remaining: duration, duration };
}

/**
 * Avanza la recarga propia del lanzador. Devuelve el estado nuevo (null al terminar), el progreso 0..1 para la pose y
 * si acaba de completar; al completar pasa la munición de la reserva al cargador con reloadUbgl. `state` null = cancelada.
 */
export function tickUbglReload(w: WeaponSpec, state: UbglReloadState | null, dt: number): { state: UbglReloadState | null; progress: number; completed: boolean } {
  if (!state) return { state: null, progress: 0, completed: false };
  const remaining = Math.max(0, state.remaining - Math.max(0, dt));
  const progress = 1 - remaining / state.duration;
  if (remaining > 0) return { state: { remaining, duration: state.duration }, progress, completed: false };
  reloadUbgl(w);
  return { state: null, progress: 1, completed: true };
}

/** Repone munición de reserva (caja de munición): un 25 % del máximo, redondeado y al menos 1. Devuelve cuánto entró. */
export function addUbglAmmo(w: WeaponSpec): number {
  const u = ubglOf(w), st = ensureUbglState(w);
  if (!u || !st) return 0;
  const add = Math.min(u.def.reserve - st.reserve, Math.max(1, Math.round(u.def.reserve * UBGL_BOX_FRACTION)));
  st.reserve += add; return add;
}

/** Sin carga ni reserva: el arma vuelve sola (la comprobación la usa gun.ts). */
export function ubglEmpty(w: WeaponSpec): boolean {
  const st = ubglState(w);
  return !st || (st.loaded <= 0 && st.reserve <= 0);
}

/** Segundos fuera de combate que tarda la reserva del lanzador en regenerar una carga (despacio, en segundo plano). */
export const UBGL_REGEN_SECONDS = 20;

/** Opciones de la regeneración de reserva del lanzador: intervalo configurable y si el jugador está en combate. */
export interface UbglRegenOpts {
  /** Segundos por proyectil (por defecto UBGL_REGEN_SECONDS). */
  seconds?: number;
  /** En combate no avanza el contador (se conserva lo acumulado para cuando termine). */
  inCombat?: boolean;
}

/**
 * Regeneración lenta de la reserva del lanzador (nota: «que se vaya generando con el tiempo la de reserva, aunque sea
 * lentamente»): 1 proyectil cada `seconds` (~20 s) fuera de combate, sin superar el máximo. `acc` es el acumulador de
 * segundos de la llamada anterior en el mismo lanzador. Devuelve la reserva que entró (0 si está llena, en combate o
 * aún no toca) y el acumulador nuevo. No regenera el cargador: eso sigue siendo la recarga.
 */
export function regenUbglReserve(w: WeaponSpec, dt: number, acc: number, opts: UbglRegenOpts = {}): { added: number; acc: number } {
  const u = ubglOf(w), st = ensureUbglState(w);
  if (!u || !st) return { added: 0, acc: 0 };
  if (opts.inCombat) return { added: 0, acc: Math.max(0, acc) };
  if (st.reserve >= u.def.reserve) return { added: 0, acc: 0 };
  const period = opts.seconds != null && opts.seconds > 0 ? opts.seconds : UBGL_REGEN_SECONDS;
  let t = Math.max(0, acc) + Math.max(0, dt), added = 0;
  while (t >= period && st.reserve < u.def.reserve) { t -= period; st.reserve++; added++; }
  if (st.reserve >= u.def.reserve) t = 0;
  return { added, acc: t };
}
