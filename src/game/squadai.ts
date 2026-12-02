// Coordinación pura de escuadras humanoides: no depende de la escena ni del DOM.
import { flankPoint, type P2 } from "./enemyai";

export type Role = "advance" | "flank" | "suppress" | "hold";
type Member = { id: number; pos: P2; alive: boolean; kind: string };
type Assignment = { role: Role; side?: 1 | -1 };

const dist = (a: P2, b: P2) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * Reparte roles entre los vivos. Los flancos se miden sobre la línea del que avanza al jugador; los empates se
 * resuelven por el orden de entrada. Sin datos de visibilidad, `suppress` usa un gunner libre o el más alejado.
 */
export function assignRoles(members: Member[], player: P2): Map<number, Assignment> {
  const out = new Map<number, Assignment>();
  const alive = members.filter((m) => m.alive);
  if (!alive.length) return out;

  let advance = alive[0];
  for (const m of alive.slice(1)) if (dist(m.pos, player) < dist(advance.pos, player)) advance = m;
  out.set(advance.id, { role: "advance" });
  let remaining = alive.filter((m) => m !== advance);

  const dx = player.x - advance.pos.x, dz = player.z - advance.pos.z, len = Math.hypot(dx, dz);
  if (len > 1e-6) {
    for (const side of [1, -1] as const) {
      let best: Member | null = null, mostLateral = 0;
      for (const m of remaining) {
        const rx = m.pos.x - advance.pos.x, rz = m.pos.z - advance.pos.z;
        const lateral = (-dz * rx + dx * rz) / len * side;
        if (lateral > mostLateral) { best = m; mostLateral = lateral; }
      }
      if (!best) continue;
      out.set(best.id, { role: "flank", side });
      remaining = remaining.filter((m) => m !== best);
    }
  }

  if (remaining.length) {
    let suppress = remaining.find((m) => m.kind === "gunner") ?? remaining[0];
    if (!remaining.some((m) => m.kind === "gunner")) {
      for (const m of remaining.slice(1)) if (dist(m.pos, player) > dist(suppress.pos, player)) suppress = m;
    }
    out.set(suppress.id, { role: "suppress" });
    remaining = remaining.filter((m) => m !== suppress);
  }
  for (const m of remaining) out.set(m.id, { role: "hold" });
  return out;
}

/** Destino de flanqueo, con la misma geometría que el resto de la IA enemiga. */
export function flankTarget(self: P2, player: P2, side: 1 | -1): P2 {
  return flankPoint(self, player, side);
}

/** Punto a 0,6 m de la cara oculta de una caja, priorizando distancia táctica al jugador y cercanía al soldado. */
export function pickCover(self: P2, player: P2, covers: { min: P2; max: P2 }[], taken: P2[], maxDist = 12): P2 | null {
  let best: P2 | null = null, bestSelf = Infinity, bestBand = Infinity;
  for (const box of covers) {
    const center = { x: (box.min.x + box.max.x) * 0.5, z: (box.min.z + box.max.z) * 0.5 };
    const dx = center.x - player.x, dz = center.z - player.z, d = Math.hypot(dx, dz);
    if (d < 1e-6) continue;
    const nx = dx / d, nz = dz / d;
    const halfX = Math.abs(box.max.x - box.min.x) * 0.5, halfZ = Math.abs(box.max.z - box.min.z) * 0.5;
    const support = Math.abs(nx) * halfX + Math.abs(nz) * halfZ;
    const point = { x: center.x + nx * (support + 0.6), z: center.z + nz * (support + 0.6) };
    const selfDist = dist(point, self);
    if (selfDist > maxDist || taken.some((p) => dist(point, p) < 1.5)) continue;

    const playerDist = dist(point, player);
    const band = playerDist >= 6 && playerDist <= 18 ? 0 : 1;
    if (band < bestBand || (band === bestBand && selfDist < bestSelf)) {
      best = point; bestSelf = selfDist; bestBand = band;
    }
  }
  return best;
}

/** Las granadas castigan al jugador estático o cubierto, sin riesgo para aliados ni dos lanzamientos seguidos. */
export function shouldThrowGrenade(s: {
  dist: number; playerStillFor: number; playerInCover: boolean;
  squadCooldown: number; selfCooldown: number; friendlyNearTarget: boolean;
}): boolean {
  return s.dist >= 6 && s.dist <= 22 && (s.playerStillFor >= 2.5 || s.playerInCover)
    && s.squadCooldown <= 0 && s.selfCooldown <= 0 && !s.friendlyNearTarget;
}

export const GRENADE_SQUAD_COOLDOWN = 9;
export const GRENADE_SELF_COOLDOWN = 16;

/** Limita la charla de radio globalmente y por situación; solo las llamadas aceptadas actualizan los tiempos. */
export class CalloutGate {
  private lastGlobal = -Infinity;
  private lastBySituation = new Map<string, number>();
  constructor(private globalGap = 2.2) {}

  tryCallout(situacion: string, now: number, perSituationGap = 6): boolean {
    if (now - this.lastGlobal < this.globalGap) return false;
    if (now - (this.lastBySituation.get(situacion) ?? -Infinity) < perSituationGap) return false;
    this.lastGlobal = now;
    this.lastBySituation.set(situacion, now);
    return true;
  }
}

/** Índice de frase en 1..count; si hay última válida, el azar se reparte entre todas las demás. */
export function pickLine(count: number, last: number | null, rnd = Math.random): number {
  const n = Math.max(1, Math.floor(count));
  if (n === 1) return 1;
  const skip = last != null && Number.isInteger(last) && last >= 1 && last <= n ? last : null;
  const slots = n - (skip === null ? 0 : 1);
  const raw = rnd();
  const unit = Number.isFinite(raw) ? Math.max(0, Math.min(1 - Number.EPSILON, raw)) : 0;
  let line = 1 + Math.floor(unit * slots);
  if (skip !== null && line >= skip) line++;
  return line;
}
