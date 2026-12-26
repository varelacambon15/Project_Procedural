// Torretas desplegadas por el jugador: vida real y blanco que pueden elegir los enemigos.
// La malla y su duración siguen siendo de gadgetfx, remote o superfx; aquí solo se comparte el daño.
import * as THREE from "three";
import { GADGET_RARITY, type GadgetRarity } from "./gadgets";

export type TurretKind = "turret" | "suppress" | "rturret" | "sentry";
export const TURRET_HP: Record<TurretKind, number> = { turret: 180, suppress: 220, rturret: 260, sentry: 600 };

export interface TurretTarget {
  readonly kind: TurretKind;
  /** Posición de la base; se conserva el mismo vector mientras viva. */ readonly pos: THREE.Vector3;
  /** Altura del punto al que apuntan y chocan los disparos enemigos. */ readonly aimY: number;
  hp: number;
  readonly maxHp: number;
  /** Daño enemigo; no cura, no admite cantidades negativas y solo avisa una vez al llegar a cero. */ hit(dmg: number): void;
}

/** Un blanco estable: la IA puede conservarlo sin que se le quede vieja una copia de `hp`. */
export function createTurretTarget(kind: TurretKind, pos: THREE.Vector3, rarity: GadgetRarity = "comun", onDamage?: (applied: number, hp: number) => void): TurretTarget {
  const maxHp = Math.round(TURRET_HP[kind] * (kind === "sentry" ? 1 : GADGET_RARITY[rarity].mult));
  const target: TurretTarget = {
    kind, pos, aimY: kind === "sentry" ? 0.95 : 0.65, hp: maxHp, maxHp,
    hit(dmg: number) {
      if (!(dmg > 0) || target.hp <= 0) return;
      const before = target.hp; target.hp = Math.max(0, target.hp - dmg);
      onDamage?.(before - target.hp, target.hp);
    },
  };
  return target;
}

export const TURRET_AGGRO = 18;
/**
 * Una torreta cercana distrae al enemigo, pero no convierte todas las torretas en señuelos globales.
 * Conserva el blanco actual mientras viva y siga cerca; sin él, elige el más próximo si está muy cerca
 * o claramente más cerca que el jugador. La línea de visión la comprueba quien llama.
 */
export function pickTurretTarget<T extends Pick<TurretTarget, "pos" | "hp">>(from: THREE.Vector3, player: THREE.Vector3, targets: readonly T[], previous: T | null = null, range = TURRET_AGGRO): T | null {
  if (previous?.hp && previous.hp > 0 && targets.includes(previous) && previous.pos.distanceTo(from) <= range * 1.5) return previous;
  const playerDist = player.distanceTo(from);
  let best: T | null = null, bestDist = Infinity;
  for (const t of targets) {
    if (t.hp <= 0) continue;
    const dist = t.pos.distanceTo(from);
    if (dist > range || (dist >= 6 && dist >= playerDist * 0.85) || dist >= bestDist) continue;
    best = t; bestDist = dist;
  }
  return best;
}
