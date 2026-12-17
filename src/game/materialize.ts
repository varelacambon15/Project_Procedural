// Barrido holográfico de materialización de sala (07): lógica pura, sin Three.js ni DOM.
// Al entrar por primera vez en una sala del mapa se barre un plano holográfico de suelo a techo en ~0,6 s.
// En calidad Baja no se activa. Una sala ya materializada no repite el barrido al seguir dentro ni al volver.
export const MATERIALIZE = {
  /** Duración del barrido en segundos. */
  dur: 0.6,
  /** Opacidad máxima del plano aditivo (sin luces reales). */
  peakOpacity: 0.3,
  /** Fracción inicial en la que aparece la estela. */
  fadeIn: 0.15,
  /** Fracción final en la que se apaga. */
  fadeOut: 0.3,
  /** Ninguna sala en curso. */
  none: -1,
} as const;

export interface MaterializeState {
  /** Sala cuyo barrido está en curso (`none` si ninguno). */
  room: number;
  /** Segundos transcurridos del barrido activo. */
  t: number;
  /** Salas ya materializadas en el mapa actual. */
  seen: Set<number>;
  /** Sala en la que estaba el jugador en el paso anterior (`null` = pasillo). */
  inside: number | null;
}

export interface MaterializeFrame {
  /** Sala que se está materializando (`none` si ninguna). */
  room: number;
  /** Progreso 0..1 del barrido (1 = terminado). */
  progress: number;
  /** Opacidad del plano holográfico (0 = no se dibuja). */
  opacity: number;
  /** true mientras dura el barrido. */
  active: boolean;
}

export function newMaterializeState(): MaterializeState {
  return { room: MATERIALIZE.none, t: MATERIALIZE.dur, seen: new Set(), inside: null };
}

export function resetMaterializeState(s: MaterializeState): void {
  s.room = MATERIALIZE.none; s.t = MATERIALIZE.dur; s.seen.clear(); s.inside = null;
}

/** Opacidad del barrido en un progreso 0..1: sube una vez y baja una vez (un solo pulso, sin parpadeos). */
export function materializeOpacity(p: number): number {
  if (p <= 0 || p >= 1) return 0;
  const rise = Math.min(1, p / MATERIALIZE.fadeIn);
  const fall = Math.min(1, (1 - p) / MATERIALIZE.fadeOut);
  return MATERIALIZE.peakOpacity * Math.min(rise, fall);
}

/**
 * Un paso del barrido. `room` = índice (`room.i`) de la sala en la que está el jugador (`null` = pasillo).
 * `low` = calidad Baja activa: nunca se activa y, si se cambia a Baja a mitad, se corta en seco.
 */
export function materializeStep(s: MaterializeState, room: number | null, dt: number, low: boolean): MaterializeFrame {
  if (low) {
    if (room !== null && room !== s.inside) s.seen.add(room);
    s.inside = room;
    s.room = MATERIALIZE.none; s.t = MATERIALIZE.dur;
    return { room: MATERIALIZE.none, progress: 1, opacity: 0, active: false };
  }
  if (room !== s.inside) {
    s.inside = room;
    if (room !== null && !s.seen.has(room)) {
      s.seen.add(room);
      s.room = room; s.t = 0;
    }
  }
  if (s.room === MATERIALIZE.none) return { room: MATERIALIZE.none, progress: 1, opacity: 0, active: false };
  // (avanza con el dt real del fotograma: el time-stop solo frena a los muñecos, no a este efecto de pantalla)
  s.t += Math.max(0, dt);
  if (s.t >= MATERIALIZE.dur) {
    const done = s.room; s.room = MATERIALIZE.none; s.t = MATERIALIZE.dur;
    return { room: done, progress: 1, opacity: 0, active: false };
  }
  const progress = s.t / MATERIALIZE.dur;
  return { room: s.room, progress, opacity: materializeOpacity(progress), active: true };
}
