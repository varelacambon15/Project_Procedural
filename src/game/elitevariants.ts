// Variantes de élite de la campaña «Into the ProcNet» (encargo «que haya de todo»): cada una tiene un rasgo claro y
// reconocible sobre un enemigo ya existente, sin mallas nuevas. Puro (sin three ni DOM) para poder probarlo y para
// mezclarlas de forma determinista por etapa.
import { rng } from "./raidgen";

export type EliteTrait = "shield" | "fast" | "healer" | "gunner";
export const ELITE_TRAITS: readonly EliteTrait[] = ["shield", "fast", "healer", "gunner"];

export interface EliteVariant {
  trait: EliteTrait;
  /** Tipo de muñeco que la representa (clave de `KINDS` en dummies.ts). */
  kind: string;
  /** Clave de texto del nombre en es/en. */
  nameKey: string;
  /** Clave de texto del rasgo (qué la hace distinta). */
  descKey: string;
}

/** Las 4 variantes usan enemigos que ya existen y ya tienen ese comportamiento: escudo frontal, salto rápido,
 *  reparación de aliados y ráfagas a media distancia. */
export const ELITE_VARIANTS: Record<EliteTrait, EliteVariant> = {
  shield: { trait: "shield", kind: "guardian", nameKey: "cp.elite.shield", descKey: "cp.elited.shield" },
  fast: { trait: "fast", kind: "hound", nameKey: "cp.elite.fast", descKey: "cp.elited.fast" },
  healer: { trait: "healer", kind: "repairer", nameKey: "cp.elite.healer", descKey: "cp.elited.healer" },
  gunner: { trait: "gunner", kind: "gunroller", nameKey: "cp.elite.gunner", descKey: "cp.elited.gunner" },
};

const cache = new Map<number, EliteVariant[]>();
/**
 * Mezcla de élites de una etapa: 2 rasgos distintos, rotando con la etapa para que cada una se sienta diferente
 * (e1: escudo+veloz, e2: sanador+artillero, e3: escudo+veloz… pero barajado por etapa). Determinista.
 */
export function stageEliteMix(stage: number): EliteVariant[] {
  const hit = cache.get(stage); if (hit) return hit;
  const r = rng((0x9e3779b1 ^ Math.imul(Math.max(1, stage), 0x85ebca77)) >>> 0);
  const order = [...ELITE_TRAITS];
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const out = order.slice(0, 2).map((t) => ELITE_VARIANTS[t]);
  cache.set(stage, out);
  return out;
}

/** Sustituye los `elite` de una lista de enemigos por las variantes de la etapa (una distinta por sala). */
export function applyEliteMix(enemies: readonly string[], stage: number, roomIndex = 0): string[] {
  const mix = stageEliteMix(stage);
  if (!mix.length) return [...enemies];
  const out = [...enemies];
  let at = out.indexOf("cyberelite");
  if (at < 0) return out;
  do { out[at] = mix[(roomIndex + at) % mix.length].kind; at = out.indexOf("cyberelite", at + 1); } while (at >= 0);
  return out;
}