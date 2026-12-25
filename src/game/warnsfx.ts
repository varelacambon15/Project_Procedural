// Avisos sonoros de los ataques enemigos: mezclas de grabaciones (`aviso.*` en tools/mezcla-sonidos.py) que suenan en el
// sitio del que ataca. Cada una acaba en el momento del golpe, así se oye CUÁNDO llega además de por dónde (foesound.ts).

/** melee: brazo que coge impulso · shot: arma que se encara · charge: robot que carga · beam: láser del francotirador ·
 *  fall: bomba, misil o granada que cae · beep: kamikaze que se acerca o mina que se arma. */
export type WarnKind = "melee" | "shot" | "charge" | "beam" | "fall" | "beep";

export const WARN_SFX = {
  /** A la vez, como mucho; con todas ocupadas, solo entra uno más cercano que el más lejano. */ voices: 5,
  /** Separación mínima entre dos avisos del mismo tipo (s): un pelotón no suena como una ametralladora. */ gap: 0.09,
  /** Más lejos no suenan (m); el láser y lo que cae avisan siempre. */ far: 32,
  gain: { melee: 0.42, shot: 0.26, charge: 0.36, beam: 0.24, fall: 0.4, beep: 0.24 } as Record<WarnKind, number>,
};

/** ¿Suena este aviso? Reparte las voces: respeta la separación por tipo y da paso al más cercano. Devuelve la voz que hay que cortar (−1: ninguna) o null si no suena. */
export function pickVoice(now: number, kind: WarnKind, dist: number, busy: readonly { until: number; dist: number }[], last: number): number | null {
  if (now - last < WARN_SFX.gap && kind !== "beam" && kind !== "fall") return null;
  if (dist > WARN_SFX.far && kind !== "beam" && kind !== "fall") return null;
  const live = busy.filter((b) => b.until > now); if (live.length < WARN_SFX.voices) return -1;
  let w = -1; busy.forEach((b, i) => { if (b.until > now && (w < 0 || b.dist > busy[w].dist)) w = i; });
  return w >= 0 && busy[w].dist > dist ? w : null;
}
