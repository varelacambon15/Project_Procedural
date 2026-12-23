// Retos opcionales (puro, sin three): un poste en una sala ya despejada propone una prueba corta con premio. No cierran
// nada, no quitan vida y se repiten sin límite: si los ignoras, no pasa nada.
//  - puntería: seis placas que se encienden de una en una; hay que dar al menos a cinco;
//  - carrera: tocar seis balizas en orden antes de que acabe el tiempo (sale del camino real entre ellas);
//  - memoria: cuatro placas se encienden en un orden y hay que repetirlo a tiros.
import type { DareKind } from "./secretplan";
import type { Pt, RoomGrid } from "./roomgrid";

export type DareEvent = "go" | "light" | "hit" | "miss" | "win" | "lose";
export interface DareSetup { kind: DareKind; /** Poste. */ x: number; z: number; /** Placas (con altura) o balizas en orden. */ spots: { x: number; y: number; z: number }[]; /** Segundos de la carrera. */ limit: number }
export const AIM = { need: 5, open: 2.6, gap: 0.35 } as const;
export const ECHO = { lit: 0.55, gap: 0.22, lead: 0.7, idle: 25 } as const;

/** Segundos para la carrera: camino a 5,2 m/s (andar son 4,6 y esprintar 7,2) más cuatro de margen. */
export const runLimit = (walk: number) => Math.ceil(walk / 5.2 + 4);

type Zone = { x0: number; x1: number; z0: number; z1: number }; type P3 = { x: number; y: number; z: number };
/**
 * Coloca el poste y sus blancos en el suelo libre de la sala (`sees` = línea de tiro entre dos puntos). Si no caben los de
 * una clase se prueba otra; null si no hay sitio para ninguna.
 */
export function setupDare(kind: DareKind, g: RoomGrid, mid: Pt, rnd: () => number, sees: (a: P3, b: P3) => boolean, keepOff: readonly Zone[] = []): DareSetup | null {
  // (varios sitios para el poste antes de cambiar de prueba: en salas con mucho bulto, el primero no siempre tiene tiro)
  for (const d of [4.5, 6.5, 3, 8.5]) { const s = place(kind, g, mid, rnd, sees, keepOff, d); if (s?.kind === kind) return s; } return place(kind, g, mid, rnd, sees, keepOff, 4.5);
}
function place(kind: DareKind, g: RoomGrid, mid: Pt, rnd: () => number, sees: (a: P3, b: P3) => boolean, keepOff: readonly Zone[], dist: number): DareSetup | null {
  const off = (x: number, z: number, m: number) => keepOff.some((q) => x > q.x0 - m && x < q.x1 + m && z > q.z0 - m && z < q.z1 + m);
  const at = g.pick(1.6, (x, z) => { const d = Math.hypot(x - mid.x, z - mid.z); return off(x, z, 0.9) || d < 2.4 ? Infinity : Math.abs(d - dist); });
  if (!at || at.clear < 0.8) return null;
  const eye = { x: at.x, y: 1.6, z: at.z }, cells: { x: number; z: number; d: number }[] = [];
  for (let n = 0; n < g.reach.length; n++) if (g.reach[n] && g.clear(n) >= 0.5) { const x = g.x(n), z = g.z(n), d = Math.hypot(x - at.x, z - at.z); if (!off(x, z, 0.5)) cells.push({ x, z, d }); }
  const spread = (list: typeof cells, n: number, sep: number) => { const out: typeof cells = [], l = list.map((c) => ({ c, k: rnd() })).sort((a, b) => a.k - b.k); for (const { c } of l) { if (out.length >= n) break; if (out.every((o) => Math.hypot(o.x - c.x, o.z - c.z) >= sep)) out.push(c); } return out; };
  // (delante de quien usa el poste, que mira hacia el centro de la sala: nada de buscarlas a la espalda)
  const look = Math.atan2(mid.x - at.x, mid.z - at.z), side = (c: { x: number; z: number }) => Math.abs(Math.atan2(Math.sin(Math.atan2(c.x - at.x, c.z - at.z) - look), Math.cos(Math.atan2(c.x - at.x, c.z - at.z) - look)));
  for (const k of [kind, ...(["run", "aim", "echo"] as const).filter((x) => x !== kind)]) {
    if (k === "run") {
      // La primera, delante y a la vista: que el reloj no empiece a correr con la baliza a tu espalda
      const first = spread(cells.filter((c) => c.d > 3.5 && c.d < 10 && side(c) < 0.6 && [0.6, 1.7].every((h) => sees(eye, { x: c.x, y: h, z: c.z }))), 1, 0)[0]; if (!first) continue;
      const pts = spread(cells.filter((c) => c.d > 3 && Math.hypot(c.x - first.x, c.z - first.z) >= 4.5), 5, 4.5); if (pts.length < 4) continue;
      // (de cada una a la más cercana que quede: una vuelta por la sala, sin idas y venidas)
      const order: Pt[] = [first], left = [...pts]; let from: Pt = first, walk = g.field(at)[g.cell(first)];
      while (left.length) { const f = g.field(from); left.sort((a, b) => f[g.cell(a)] - f[g.cell(b)]); const p = left.shift()!; walk += f[g.cell(p)]; order.push(p); from = p; }
      if (!Number.isFinite(walk)) continue;
      return { kind: k, x: at.x, z: at.z, spots: order.map((p) => ({ x: p.x, y: 0, z: p.z })), limit: runLimit(walk) };
    }
    const want = k === "aim" ? 6 : 4, y = (i: number) => (k === "aim" ? 1.5 + ((i * 0.53) % 1) * 1.1 : 1.7);
    const far = cells.filter((c) => c.d > 3.8 && c.d < (k === "aim" ? 14 : 12) && side(c) < (k === "aim" ? 1.4 : 1.1) && [1.5, 2.6].every((h) => sees(eye, { x: c.x, y: h, z: c.z })));
    const list = spread(far, want, k === "aim" ? 2.4 : 1.8); if (list.length < 4) continue;
    while (list.length < want) list.push(list[list.length - 4]); // (con cuatro sitios basta: en puntería solo hay una placa a la vez)
    return { kind: k, x: at.x, z: at.z, spots: list.map((c, i) => ({ x: c.x, y: y(i), z: c.z })), limit: 0 };
  }
  return null;
}

export class Dare {
  status: "idle" | "run" | "done" = "idle";
  /** Placa o baliza de ahora (−1 = ninguna), aciertos y tiros gastados. */ at = -1; hits = 0; shown = 0;
  /** Memoria: orden y si toca repetirlo. */ order: number[] = []; playing = false; step = 0;
  private t = 0; private away = 0;
  constructor(readonly set: DareSetup, private rnd: () => number) {}
  get left() { return this.set.kind === "run" ? Math.max(0, this.set.limit - this.t) : 0; }
  begin(): DareEvent[] {
    if (this.status !== "idle") return [];
    this.status = "run"; this.t = this.away = 0; this.hits = this.shown = this.step = 0; this.playing = false; this.at = this.set.kind === "run" ? 0 : -1;
    if (this.set.kind === "echo") { const l = [0, 1, 2, 3].map((i) => ({ i, k: this.rnd() })).sort((a, b) => a.k - b.k).map((x) => x.i); this.order = l; }
    return ["go"];
  }
  private stop(win: boolean): DareEvent { this.status = win ? "done" : "idle"; this.at = -1; this.playing = false; return win ? "win" : "lose"; }
  /** Avanza la prueba. `inside` = el jugador sigue en la sala (si se va cinco segundos, se deja estar). */
  update(dt: number, p: Pt, inside: boolean): DareEvent[] {
    if (this.status !== "run") return [];
    this.away = inside ? 0 : this.away + dt; if (this.away > 5) return [this.stop(false)];
    this.t += dt; const { kind, spots } = this.set;
    if (kind === "run") {
      const s = spots[this.at]; if (Math.hypot(p.x - s.x, p.z - s.z) < 1.1) { this.hits++; if (++this.at >= spots.length) return ["hit", this.stop(true)]; return ["hit"]; }
      return this.t >= this.set.limit ? [this.stop(false)] : [];
    }
    if (kind === "aim") {
      if (this.at < 0) { if (this.t < (this.shown ? AIM.gap : 1)) return []; if (this.shown >= spots.length) return [this.stop(this.hits >= AIM.need)]; this.at = this.shown++; this.t = 0; return ["light"]; }
      if (this.t < AIM.open) return [];
      this.at = -1; this.t = 0; return this.shown - this.hits > spots.length - AIM.need ? ["miss", this.stop(false)] : ["miss"];
    }
    if (this.playing) return this.t > ECHO.idle ? [this.stop(false)] : [];
    // Enseña la secuencia: una placa cada vez, con un hueco entre ellas
    const each = ECHO.lit + ECHO.gap, u = this.t - ECHO.lead, i = Math.floor(u / each), on = u >= 0 && i < 4 && u - i * each < ECHO.lit ? this.order[i] : -1, was = this.at; this.at = on;
    if (u >= 4 * each) { this.playing = true; this.step = 0; this.t = 0; this.at = -1; return []; }
    return on >= 0 && on !== was ? ["light"] : [];
  }
  /** Disparo a la placa `i`. */
  shoot(i: number): DareEvent[] {
    if (this.status !== "run" || this.set.kind === "run") return [];
    if (this.set.kind === "aim") { if (i !== this.at) return []; this.hits++; this.at = -1; this.t = 0; return this.hits >= AIM.need ? ["hit", this.stop(true)] : ["hit"]; }
    if (!this.playing) return [];
    if (i !== this.order[this.step]) { this.playing = false; this.t = -0.4; this.step = 0; return ["miss"]; } // (mal: la vuelve a enseñar)
    this.t = 0; return ++this.step >= 4 ? ["hit", this.stop(true)] : ["hit"];
  }
  hud(): { key: string; p: Record<string, string | number>; frac: number } | null {
    if (this.status !== "run") return null; const n = this.set.spots.length;
    if (this.set.kind === "run") return { key: "da.run.go", p: { n: this.hits, of: n, s: Math.ceil(this.left) }, frac: this.hits / n };
    if (this.set.kind === "aim") return { key: "da.aim.go", p: { n: this.hits, of: AIM.need }, frac: this.hits / AIM.need };
    return this.playing ? { key: "da.echo.play", p: { n: this.step, of: 4 }, frac: this.step / 4 } : { key: "da.echo.watch", p: {}, frac: 0 };
  }
}
