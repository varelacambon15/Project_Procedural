// Avisos de los primeros minutos: una frase corta la primera vez que cada mecánica viene al caso (tarea 19). Lógica
// pura, sin DOM: main.ts le pasa cada fotograma lo que está pasando (`Facts`) y pinta `book.now`. Reglas:
//  - uno a la vez y con descanso entre dos; se va solo al hacer lo que dice o al agotarse su tiempo;
//  - lo que ya has hecho por tu cuenta no se explica;
//  - lo visto se recuerda en este navegador (`pp.tips`), también entre partidas; en Ajustes se apagan o se repiten.
export type TipId = "cover" | "reload" | "super" | "grenade" | "gadget" | "workshop" | "inventory" | "skills";

export interface Facts {
  /** Jugando (sin menús, sin morir ni lanzar un súper). */ playing: boolean;
  /** Golpe dado o recibido hace nada y con enemigos vivos. */ fighting: boolean;
  /** Vida 0..1, y si te acaban de dar. */ hp: number; hurt: boolean; crouched: boolean;
  /** Balas en el cargador 0..1; null si no aplica (puños, armas de calor). */ ammo: number | null; reloading: boolean;
  enemies: number;
  /** Cargas listas (0 si no llevas). */ nades: number; gadgets: number; superReady: boolean;
  /** Fuera de los modos, en el hall. */ hub: boolean;
  armed: boolean; benchNear: boolean; spare: boolean; points: number;
}

interface Tip {
  id: TipId;
  /** Segundos en pantalla como mucho. */ time: number;
  /** Segundos seguidos que tiene que cumplirse antes de salir (evita avisos por un instante suelto). */ hold: number;
  when: (f: Facts) => boolean;
  /** Deja de venir al caso: se quita, y si aún no se ha leído (`READ`) queda para otra vez. */ off?: (f: Facts) => boolean;
}

/** Orden = prioridad: primero lo que te salva ahora. */
export const TIPS: readonly Tip[] = [
  { id: "cover", time: 8, hold: 0.2, when: (f) => f.hurt && f.enemies > 0 && f.hp < 0.7 },
  { id: "reload", time: 5, hold: 0.3, when: (f) => f.fighting && !f.reloading && f.ammo !== null && f.ammo <= 0.25 },
  { id: "super", time: 8, hold: 1, when: (f) => f.fighting && f.superReady, off: (f) => !f.superReady },
  { id: "grenade", time: 7, hold: 1.5, when: (f) => f.fighting && f.nades > 0 && f.enemies >= 2, off: (f) => f.enemies === 0 },
  { id: "gadget", time: 7, hold: 3, when: (f) => f.fighting && f.gadgets > 0, off: (f) => f.enemies === 0 },
  { id: "workshop", time: 9, hold: 0.6, when: (f) => f.hub && f.armed && f.benchNear, off: (f) => !f.hub },
  { id: "skills", time: 9, hold: 2, when: (f) => f.points > 0 && !f.fighting && f.enemies === 0, off: (f) => f.points === 0 },
  { id: "inventory", time: 9, hold: 1.5, when: (f) => f.spare && !f.fighting && f.enemies === 0, off: (f) => !f.spare },
];
export const TIP_IDS = TIPS.map((x) => x.id);
/** Descanso entre dos avisos (s) y al empezar a jugar. */ export const GAP = 12, FIRST = 2;
/** Tiempo en pantalla a partir del cual se da por leído. */ export const READ = 2.5;

const KEY = "pp.tips";
export interface TipStore { load(): string | null; save(s: string): void }
const local: TipStore = {
  load: () => { try { return localStorage.getItem(KEY); } catch { return null; } },
  save: (s) => { try { localStorage.setItem(KEY, s); } catch { /* sin almacenamiento: solo se recuerdan en esta sesión */ } },
};

export class TipBook {
  /** Aviso en pantalla. */ now: TipId | null = null;
  private seen = new Set<TipId>(); private shown = 0; private rest = FIRST; private held = new Map<TipId, number>();
  constructor(private store: TipStore = local) {
    try { const d = JSON.parse(store.load() ?? "[]"); if (Array.isArray(d)) for (const x of d) if (TIP_IDS.includes(x)) this.seen.add(x); } catch { /* dato dañado: se empieza de cero */ }
  }
  has(id: TipId) { return this.seen.has(id); }
  private mark(id: TipId) { if (this.seen.has(id)) return; this.seen.add(id); this.store.save(JSON.stringify([...this.seen])); }
  private hide() { this.now = null; this.rest = GAP; }
  /** Ya lo ha hecho: se da por aprendido y, si se estaba explicando, se quita. */
  learn(id: TipId) { this.mark(id); if (this.now === id) this.hide(); }
  /** «Volver a ver los avisos». */
  reset() { this.seen.clear(); this.store.save("[]"); this.now = null; this.rest = FIRST; this.held.clear(); }

  update(dt: number, f: Facts, on = true) {
    if (!on) { this.now = null; return; }
    if (!f.playing) return; // (en un menú se queda como está: ni gasta tiempo ni sale otro)
    // Lo que haces por tu cuenta ya no hace falta explicarlo
    if (f.crouched && f.fighting && !this.seen.has("cover")) this.learn("cover");
    if (f.reloading) this.learn("reload");
    if (this.now) {
      const tip = TIPS.find((x) => x.id === this.now)!; this.shown += dt;
      if (this.shown >= READ) this.mark(tip.id);
      if (this.shown >= tip.time || (this.shown > 0.5 && tip.off?.(f))) this.hide();
      return;
    }
    this.rest -= dt;
    for (const tip of TIPS) {
      if (this.seen.has(tip.id)) continue;
      const h = tip.when(f) ? (this.held.get(tip.id) ?? 0) + dt : 0; this.held.set(tip.id, h);
      if (h >= tip.hold && this.rest <= 0) { this.now = tip.id; this.shown = 0; this.held.clear(); return; }
    }
  }
}
