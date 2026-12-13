// Galería de tiro con puntuación (contenido 03/12, punto 7): ronda de 60 s en el campo de tiro con blancos abatibles
// que se levantan y se esconden. Lógica pura (sin escena): calendario de apariciones con semilla, puntos, racha y fin.
//  - placa: 100 puntos; la cabeza (disco pequeño de arriba) puntúa doble;
//  - rápida: se esconde enseguida y vale un 50 % más;
//  - blindada: necesita dos impactos;
//  - rehén: no se dispara; tocarla resta 300 y corta la racha;
//  - reacción: hasta +60 si aciertas nada más levantarse; racha: +0,1 al multiplicador por acierto seguido (máx. ×3),
//    y una placa que se esconde sin tocar la corta.

export type GKind = "plate" | "fast" | "armored" | "hostage";
export interface GSpawn { id: number; t: number; slot: number; kind: GKind; up: number }

export const GALLERY = {
  duration: 60, slots: 12, base: 100, head: 2, fast: 1.5, reactMax: 60, reactWindow: 1.2,
  streakStep: 0.1, streakMax: 3, hostage: -300, hostageShare: 0.12, armoredShare: 0.14, fastShare: 0.18,
  /** Créditos al batir el récord: base + 1 por cada 100 puntos (con tope). */ prizeBase: 40, prizeCap: 400,
  /** Bonificaciones de fin de ronda (punto 36): ronda limpia, puntería y respetar a los rehenes. */
  bonusPerfect: 500, bonusAccuracy: 250, bonusNoHostage: 150, accuracyGood: 0.9,
} as const;

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

/** Calendario de la ronda: cada vez más deprisa y con menos tiempo arriba; nunca dos blancos en el mismo hueco. */
export function gallerySchedule(seed: number): GSpawn[] {
  const r = rng(seed), out: GSpawn[] = [], busyUntil = new Array<number>(GALLERY.slots).fill(-1);
  let t = 1.2, id = 0;
  while (t < GALLERY.duration - 1) {
    const k = t / GALLERY.duration;                          // 0 → 1 a lo largo de la ronda
    const roll = r();
    const kind: GKind = roll < GALLERY.hostageShare ? "hostage" : roll < GALLERY.hostageShare + GALLERY.armoredShare ? "armored"
      : roll < GALLERY.hostageShare + GALLERY.armoredShare + GALLERY.fastShare ? "fast" : "plate";
    const up = kind === "fast" ? 0.95 - k * 0.25 : kind === "armored" ? 2.6 - k * 0.6 : 2.2 - k * 0.9;
    let slot = Math.floor(r() * GALLERY.slots);
    for (let i = 0; i < GALLERY.slots && busyUntil[slot] > t; i++) slot = (slot + 1) % GALLERY.slots;
    if (busyUntil[slot] <= t) { out.push({ id: id++, t, slot, kind, up }); busyUntil[slot] = t + up + 0.4; }
    t += 0.95 - k * 0.45 + r() * 0.25;                      // de ~1 s entre blancos al principio a ~0,55 s al final
  }
  return out;
}

export interface GalleryEvents { raise: GSpawn[]; lower: { s: GSpawn; missed: boolean }[] }
interface Live { s: GSpawn; hp: number; age: number }

export class GalleryRound {
  readonly plan: GSpawn[];
  t = 0; score = 0; streak = 0; best = 0; hits = 0; heads = 0; missed = 0; hostagesHit = 0;
  private next = 0; private live = new Map<number, Live>();
  constructor(seed: number) { this.plan = gallerySchedule(seed); }

  get mult() { return Math.min(GALLERY.streakMax, 1 + this.streak * GALLERY.streakStep); }
  get timeLeft() { return Math.max(0, GALLERY.duration - this.t); }
  get done() { return this.t >= GALLERY.duration && this.live.size === 0; }
  isUp(id: number) { return this.live.has(id); }

  /** Avanza el reloj: qué blancos se levantan y cuáles se esconden (y si se escaparon sin tocar). */
  update(dt: number): GalleryEvents {
    const ev: GalleryEvents = { raise: [], lower: [] };
    this.t += dt;
    while (this.next < this.plan.length && this.plan[this.next].t <= this.t) {
      const s = this.plan[this.next++]; this.live.set(s.id, { s, hp: s.kind === "armored" ? 2 : 1, age: 0 }); ev.raise.push(s);
    }
    for (const [id, l] of this.live) {
      l.age += dt;
      if (l.age >= l.s.up || this.t >= GALLERY.duration) {
        this.live.delete(id);
        const missed = l.s.kind !== "hostage" && this.t < GALLERY.duration;
        if (missed) { this.missed++; this.streak = 0; }
        ev.lower.push({ s: l.s, missed });
      }
    }
    return ev;
  }

  /** Impacto en un blanco levantado: devuelve los puntos (negativos con un rehén) y si cae; null si no estaba arriba. */
  hit(id: number, head: boolean): { points: number; down: boolean } | null {
    const l = this.live.get(id); if (!l) return null;
    if (l.s.kind === "hostage") {
      this.live.delete(id); this.hostagesHit++; this.streak = 0; this.score = Math.max(0, this.score + GALLERY.hostage);
      return { points: GALLERY.hostage, down: true };
    }
    if (--l.hp > 0) return { points: 0, down: false };      // blindada: el primer impacto solo le quita el blindaje
    this.live.delete(id);
    const react = Math.round(GALLERY.reactMax * Math.max(0, 1 - l.age / GALLERY.reactWindow));
    const base = GALLERY.base * (l.s.kind === "fast" ? GALLERY.fast : 1) * (head ? GALLERY.head : 1) + react;
    const points = Math.round(base * this.mult);
    this.score += points; this.hits++; if (head) this.heads++; this.streak++; this.best = Math.max(this.best, this.streak);
    return { points, down: true };
  }

  /** Premio en créditos si se bate el récord anterior (0 si no). */
  prize(record: number) { return this.score > record ? Math.min(GALLERY.prizeCap, GALLERY.prizeBase + Math.floor(this.score / 100)) : 0; }

  /** Bonificaciones de fin de ronda: se aplican una sola vez (idempotente) y se devuelven para el aviso. */
  finalize(): { key: string; points: number }[] {
    if (this.finalized) return this.finalBonuses;
    this.finalized = true;
    const out: { key: string; points: number }[] = [];
    const targets = this.plan.filter((s) => s.kind !== "hostage").length;
    const reached = targets - this.missed;
    // (ronda perfecta: no se escapó ningún blanco y no se tocó a ningún rehén)
    if (targets > 0 && reached >= targets && this.hostagesHit === 0) out.push({ key: "gl.b.perfect", points: GALLERY.bonusPerfect });
    else if (reached > 0 && reached / Math.max(1, targets) >= GALLERY.accuracyGood) out.push({ key: "gl.b.accuracy", points: GALLERY.bonusAccuracy });
    if (this.hostagesHit === 0 && this.hits > 0) out.push({ key: "gl.b.noHostage", points: GALLERY.bonusNoHostage });
    this.finalBonuses = out;
    for (const b of out) this.score += b.points;
    return out;
  }
  private finalized = false;
  private finalBonuses: { key: string; points: number }[] = [];
}
