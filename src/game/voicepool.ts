// Reparto de voces de los enemigos: cuántos sonidos pueden sonar a la vez y quién cede el sitio a quién. Lógica pura (sin
// Web Audio), para probarla con Vitest; foestrips.ts la lleva a nodos y foesound.ts decide qué pedir.
//
// Orden: te está atacando > te ve > está cerca > el resto. A igualdad de peligro manda el tipo de sonido (aviso, disparo,
// radio, voz, paso, motor) y, dentro de él, la cercanía. Quien no cabe solo entra si supera con margen al peor que suena.

/** aviso: ataque que se prepara · disparo · radio: frase de la escuadra · voz: quejidos y señales · paso · motor: bucles. */
export type Group = "aviso" | "disparo" | "radio" | "voz" | "paso" | "motor";
export const CAPS = {
  /** A la vez, en total. */ total: 16,
  /** Del mismo tipo de enemigo (pasos, motores y voces): un enjambre no se queda con todas las voces. */ kind: 5,
  /** Del mismo enemigo (sin contar avisos). */ foe: 3,
  group: { aviso: 5, disparo: 6, radio: 1, voz: 3, paso: 6, motor: 4 } as Record<Group, number>,
} as const;
/** Canales de más: donde acaban de apagarse los que ceden el sitio. */
export const SPARE = 6;
/** Segundos del fundido de quien cede el sitio (sin clic) y margen de puntos para quitárselo a otro. */
export const CUT = 0.05, MARGIN = 25;
/** Separación mínima entre dos sonidos iguales del mismo tipo de enemigo (s). */
export const GAP: Record<Group, number> = { aviso: 0.06, disparo: 0.025, radio: 0, voz: 0.22, paso: 0.03, motor: 0 };
const RANK: Record<Group, number> = { aviso: 5, disparo: 4, radio: 3, voz: 2, paso: 1, motor: 0 };
/** «Cerca»: por debajo de esta distancia (m) se oye antes que uno lejano aunque no te haya visto. */
export const NEAR = 12;

export type Threat = 0 | 1 | 2 | 3;
/** Peligro: 3 te ataca, 2 te ve, 1 está cerca, 0 el resto. */
export const threatOf = (o: { attacking: boolean; sees: boolean; dist: number }): Threat => (o.attacking ? 3 : o.sees ? 2 : o.dist < NEAR ? 1 : 0);
/** Puntos de un sonido: el peligro manda sobre el tipo de sonido, y este sobre la cercanía. Un aviso está siempre arriba. */
export function scoreOf(group: Group, threat: Threat, dist: number): number {
  return (group === "aviso" ? 4 : threat) * 1000 + RANK[group] * 100 + 99 * (1 - Math.min(1, Math.max(0, dist) / 60));
}

export interface Ask { /** Quién suena ("" si no es de nadie). */ foe: string; kind: string; group: Group; score: number; /** Duración prevista (s); Infinity en los bucles. */ secs: number }
export interface Voice extends Ask { slot: number; from: number; until: number }

export class VoicePool {
  readonly slots: (Voice | null)[]; private free: number[]; private last = new Map<string, { t: number; score: number }>();
  constructor(readonly caps = CAPS, spare = SPARE) { const n = caps.total + spare; this.slots = new Array<Voice | null>(n).fill(null); this.free = new Array<number>(n).fill(0); }
  get live(): Voice[] { return this.slots.filter((v): v is Voice => !!v); }
  /** Canales sonando, contando los que se están apagando: nunca pasa de `caps.total + spare`. */
  busy(now: number) { let n = 0; this.slots.forEach((v, i) => { if (v || this.free[i] > now) n++; }); return n; }

  /** Pide sitio. Devuelve el canal y las voces que hay que cortar, o null si no suena. */
  ask(now: number, a: Ask): { voice: Voice; cut: Voice[] } | null {
    const key = a.group + ":" + a.kind, l = this.last.get(key); if (l && now - l.t < GAP[a.group] && a.score < l.score + 500) return null; // (salvo que sea bastante más peligroso que el de antes)
    const live = this.live, cut: Voice[] = [];
    /** Hace sitio en un subconjunto con tope: quita al de menos puntos si el nuevo le gana con margen. */
    const fit = (cap: number, mine: (v: Voice) => boolean, own = false) => {
      const set = live.filter((v) => mine(v) && !cut.includes(v)); if (set.length < cap) return true;
      const worst = set.reduce((w, v) => (v.score < w.score || (v.score === w.score && v.from < w.from) ? v : w));
      if (!own && a.score <= worst.score + MARGIN) return false;
      cut.push(worst); return true;
    };
    const plain = (v: Voice) => v.group === "paso" || v.group === "motor" || v.group === "voz";
    if (a.foe) {
      // (el mismo enemigo se releva a sí mismo: el paso nuevo corta al viejo; en los disparos quedan dos colas)
      if (a.group === "voz" || a.group === "motor" || a.group === "radio") { if (live.some((v) => v.foe === a.foe && v.group === a.group)) return null; }
      else if (!fit(a.group === "disparo" ? 2 : 1, (v) => v.foe === a.foe && v.group === a.group, true)) return null;
      if (a.group !== "aviso" && !fit(this.caps.foe, (v) => v.foe === a.foe && v.group !== "aviso")) return null;
    }
    if (!fit(this.caps.group[a.group], (v) => v.group === a.group)) return null;
    if (plain(a as Voice) && !fit(this.caps.kind, (v) => v.kind === a.kind && plain(v))) return null;
    if (!fit(this.caps.total, () => true)) return null;
    const slot = this.slots.findIndex((v, i) => !v && this.free[i] <= now); if (slot < 0) return null;
    for (const v of cut) this.release(v, now);
    const voice: Voice = { ...a, slot, from: now, until: now + a.secs }; this.slots[slot] = voice; this.last.set(key, { t: now, score: a.score });
    return { voice, cut };
  }
  /** Suelta una voz que se está cortando: su canal queda ocupado hasta que acaba el fundido. */
  release(v: Voice, now: number, fade = CUT) { if (this.slots[v.slot] !== v) return; this.slots[v.slot] = null; this.free[v.slot] = now + fade; }
  /** Voz que ha acabado sola. */
  ended(v: Voice) { if (this.slots[v.slot] === v) this.slots[v.slot] = null; }
  /** Red de seguridad: las que ya deberían haber acabado (por si el navegador no avisa del final). */
  overdue(now: number, slack = 0.5): Voice[] { return this.live.filter((v) => v.until + slack < now); }
}
