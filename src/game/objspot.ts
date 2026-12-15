// Colocación de los marcadores y anclas de objetivo de campaña (terminal de hack, generadores, interruptores…):
// puro (sin three ni DOM) para que el juego y las pruebas usen exactamente el mismo criterio. Un ancla nunca debe
// caer dentro de una cobertura sólida (pilar, muro interior, caja, mueble…) ni tan pegada a una pared que el jugador
// no pueda acercarse a ella.
import type { RaidBox, RaidRoom } from "./raidgen";

/** Coberturas que no son sólidas para un ancla: el impulsor y el foso de energía. */
const PASSABLE = new Set<RaidBox["kind"]>(["pad", "hazard"]);

/** Primera cobertura sólida que ocupa el punto (con margen `pad`), o null si está libre. */
export function spotBlockedBy(room: RaidRoom, x: number, z: number, pad = 0.6): RaidBox | null {
  for (const c of room.covers) {
    if (PASSABLE.has(c.kind)) continue;
    if (Math.abs(x - c.x) < c.w / 2 + pad && Math.abs(z - c.z) < c.d / 2 + pad) return c;
  }
  return null;
}

/** ¿El punto está dentro de la sala con el margen pedido? */
export function spotInside(room: RaidRoom, x: number, z: number, margin = 1.4): boolean {
  return Math.abs(x - room.cx) <= room.w / 2 - margin && Math.abs(z - room.cz) <= room.d / 2 - margin;
}

export interface SpotOpts {
  /** Margen alrededor de las coberturas (por defecto 0.6 m). */
  pad?: number;
  /** Distancia mínima a las paredes de la sala (por defecto 1.4 m). */
  margin?: number;
  /** Ángulo preferido para repartir los anclas alrededor de la zona de búsqueda. */
  prefer?: number;
  /** Centro de búsqueda (por defecto, el centro de la sala). */
  around?: { x: number; z: number };
  /** Descarte extra (muebles con colisión, puertas, otros anclas…). */
  avoid?: (x: number, z: number) => boolean;
}

/**
 * Busca un punto libre de coberturas dentro de la sala. Prueba primero el punto de partida (centro de la sala o
 * `around`) y luego anillos crecientes a su alrededor; si el margen estricto no encuentra hueco, lo relaja un poco.
 * Determinista: misma sala → mismo punto.
 */
export function pickObjectiveSpot(room: RaidRoom, opts: SpotOpts = {}): { x: number; z: number } {
  const pad = opts.pad ?? 0.6, margin = opts.margin ?? 1.4, prefer = opts.prefer ?? 0;
  const bx = opts.around?.x ?? room.cx, bz = opts.around?.z ?? room.cz;
  const ok = (x: number, z: number, p: number) => {
    if (!spotInside(room, x, z, margin)) return false;
    if (spotBlockedBy(room, x, z, p)) return false;
    if (opts.avoid?.(x, z)) return false;
    return true;
  };
  if (ok(bx, bz, pad)) return { x: bx, z: bz };
  // (el radio máximo cubre toda la sala desde el punto de partida)
  const rmax = Math.hypot(room.w, room.d);
  for (const p of [pad, Math.min(pad, 0.4)]) {
    for (let r = 1.2; r <= rmax; r += 1.2) {
      const n = Math.max(12, Math.ceil((2 * Math.PI * r) / 1.1));
      for (let i = 0; i < n; i++) {
        const a = prefer + (i / n) * Math.PI * 2, x = bx + Math.cos(a) * r, z = bz + Math.sin(a) * r;
        if (ok(x, z, p)) return { x, z };
      }
    }
  }
  return { x: room.cx, z: room.cz };
}
