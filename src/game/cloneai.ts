// Cacería del clon: cerebro PURO del clon (sin three ni DOM; lo usa clonehunt.ts y lo prueba tests/cloneai.test.ts).
// El clon caza al jugador igual que el jugador le caza a él:
//  - sabe dónde está el jugador si lo ve (línea de visión, hasta `sight` m), si le oye disparar cerca o cuando recibe
//    un pulso (cada `pulseEvery` s, y cada vez que el jugador usa un terminal: el terminal también le delata);
//  - con el jugador a la vista y a tiro, se planta y dispara moviéndose de lado; si no, va por el grafo de calles y
//    tejados hasta el último punto conocido (sube con el gancho si el jugador está en un tejado) y allí lo busca;
//  - herido, se retira lejos del jugador hasta regenerarse; en combate largo usa su súper (sobremarcha).
import { type District, findPath, linkKind, nearestNode, type P3 } from "./districtgen";

/**
 * Única perilla de dificultad del clon (0 = muy blando · 1 = brutal). Todo lo demás se deriva de aquí, para que
 * el usuario pueda subirla o bajarla en un sitio. Por defecto, un valor cómodo: derrotable pero con respeto.
 * Puntos de calibración (con un arma normal en manos del jugador):
 *  - TTK del jugador contra el clon: ~8-15 s (multiplicador de vida `8 + 7·diff` sobre el DPS del jugador).
 *  - El clon tarda >3 s en matar al jugador a quemarropa: la cadencia real baja por puntería, ráfagas con pausas
 *    y tiempo de reacción al verse. Con `diff` 0,45, a quemarropa se le va al suelo en ~6 s de fuego sostenido.
 */
export const CLONE_DIFFICULTY = 0.45;

/** Tiempo (s) que tarda en abrir fuego tras ver al jugador por primera vez. Menos, cuanto más difícil. */
export function cloneReactionTime(diff = CLONE_DIFFICULTY): number { return 1.15 - 0.65 * diff; }
/** Segundos de disparo sostenido antes de una pausa (ráfaga). Más, cuanto más difícil. */
export function cloneBurstTime(diff = CLONE_DIFFICULTY): number { return 1.2 + 0.5 * diff; }
/** Segundos de pausa entre ráfagas (respira). Menos, cuanto más difícil. */
export function clonePauseTime(diff = CLONE_DIFFICULTY): number { return 1.45 - 1.1 * diff; }

export const CLONE = {
  /** Vista (m), distancia a la que se planta a disparar y a la que oye los disparos. */ sight: 60, engage: 30, hear: 46,
  /** Pulso de posición del jugador (s). */ pulseEvery: 28,
  /** Retirada por debajo de esta vida y vuelta a la caza por encima; regeneración (fracción/s) tras `regenDelay` s sin daño. */ retreat: 0.4, back: 0.9, regen: 0.05, regenDelay: 4,
  /** Súper: carga en s y duración; multiplica la cadencia. */ superCharge: 55, superTime: 5, superRate: 1.6,
  /** Llegada a un nodo (m) y tiempo buscando en el último punto conocido antes de patrullar. */ reach: 1.2, search: 6,
} as const;

export type CloneMode = "hunt" | "engage" | "search" | "retreat" | "patrol";
export interface CloneSense {
  pos: P3; hp: number; /** El jugador está a la vista (sin pared en medio y dentro de `sight`). */ sees: boolean;
  player: P3; /** El jugador ha disparado este paso. */ shot?: boolean; /** Pulso forzado (el jugador ha usado un terminal). */ ping?: boolean;
  /** Daño recibido este paso. */ hurt?: boolean;
}
export interface CloneOrder {
  mode: CloneMode;
  /** Punto al que andar (null = quieto o de lado). */ move: P3 | null;
  /** Subir con el gancho a este punto (tejado) o dejarse caer a este (calle). */ zip?: P3; drop?: P3;
  /** Disparar al jugador, desplazamiento lateral (−1..1) y si la súper está activa. */ fire: boolean; strafe: number; overdrive: boolean;
  /** Ha recibido un pulso este paso (para avisar por radio). */ pinged: boolean;
}

const d2 = (a: P3, b: P3) => Math.hypot(a.x - b.x, a.z - b.z);

export class CloneBrain {
  mode: CloneMode = "patrol";
  lastKnown: P3 | null = null;
  private path: number[] = []; private goalNode = -1; private at = -1;
  private pulseT: number; private searchT = 0; private hurtT = 99; private seenT = 0;
  private strafeT = 0; private strafeDir = 1;
  private burstLeft: number; private restLeft = 0; // ráfagas: dispara `burstLeft` s y descansa `restLeft` s
  superT = 0; overT = 0;
  constructor(readonly d: District, private rnd: () => number = Math.random, firstPulse = 8, readonly diff = CLONE_DIFFICULTY) {
    this.pulseT = firstPulse; this.burstLeft = cloneBurstTime(diff);
  }

  /** Vida que regenera este paso (fracción de la vida máxima). */
  regen(dt: number, hp: number) { return this.hurtT >= CLONE.regenDelay && hp < 1 ? CLONE.regen * dt : 0; }

  /**
   * ¿Puede disparar ESTE paso? Respeta el tiempo de reacción (no dispara hasta verte `cloneReactionTime` s),
   * y las ráfagas con pausa (dispara un rato, baja el arma un rato). Se llama solo cuando el clon QUERÍA disparar.
   */
  private mayFire(dt: number): boolean {
    if (this.seenT < cloneReactionTime(this.diff)) return false; // aún reaccionando a haberte visto
    if (this.restLeft > 0) { this.restLeft -= dt; return false; } // en pausa entre ráfagas
    this.burstLeft -= dt;
    if (this.burstLeft <= 0) { this.burstLeft = cloneBurstTime(this.diff); this.restLeft = clonePauseTime(this.diff); }
    return true;
  }

  tick(s: CloneSense, dt: number): CloneOrder {
    this.hurtT = s.hurt ? 0 : this.hurtT + dt; this.pulseT -= dt; this.strafeT -= dt;
    this.superT = Math.min(CLONE.superCharge, this.superT + dt); this.overT = Math.max(0, this.overT - dt);
    // Lo que sabe del jugador
    let pinged = false;
    if (this.pulseT <= 0 || s.ping) { this.pulseT = CLONE.pulseEvery; this.lastKnown = { ...s.player }; pinged = true; }
    const dist = d2(s.pos, s.player) + Math.abs(s.pos.y - s.player.y) * 0.5;
    if (s.sees) { this.lastKnown = { ...s.player }; this.seenT += dt; } else this.seenT = 0;
    if (s.shot && dist < CLONE.hear) this.lastKnown = { ...s.player };
    // Modo
    if (this.mode === "retreat") { if (s.hp >= CLONE.back) this.setMode("hunt"); }
    else if (s.hp < CLONE.retreat) this.setMode("retreat");
    else if (s.sees && dist < CLONE.engage) this.setMode("engage");
    else if (this.lastKnown) this.setMode("hunt");
    else if (this.mode !== "patrol") this.setMode("patrol");

    const out: CloneOrder = { mode: this.mode, move: null, fire: false, strafe: 0, overdrive: this.overT > 0, pinged };
    if (this.mode === "engage") {
      // Plantado: dispara (con reacción y ráfagas) y se mueve de lado a ratos (cambia de lado cada 0,8–2 s)
      if (this.strafeT <= 0) { this.strafeT = 0.8 + this.rnd() * 1.2; this.strafeDir = this.rnd() < 0.5 ? -1 : 1; }
      out.fire = this.mayFire(dt); out.strafe = this.strafeDir;
      if (this.superT >= CLONE.superCharge && this.seenT > 2) { this.superT = 0; this.overT = CLONE.superTime; out.overdrive = true; }
      this.path = []; this.goalNode = -1;
      return out;
    }
    // A tiro pero lejos: dispara mientras se acerca (si ya reaccionó y le toca la ráfaga)
    if (s.sees && dist < CLONE.sight * 0.6 && this.mode === "hunt" && this.mayFire(dt)) out.fire = true;
    // Destino según el modo
    let goal = -1;
    if (this.mode === "hunt" && this.lastKnown) goal = nearestNode(this.d, this.lastKnown);
    else if (this.mode === "retreat") goal = this.goalNode >= 0 && this.mode === "retreat" ? this.goalNode : this.farNode(s);
    else if (this.mode === "search" || this.mode === "patrol") goal = this.goalNode >= 0 ? this.goalNode : this.randomNode(s.pos);
    if (goal !== this.goalNode) { this.goalNode = goal; this.at = nearestNode(this.d, s.pos); this.path = findPath(this.d, this.at, goal); }
    // Siguiente nodo del camino
    while (this.path.length) {
      const n = this.d.nodes[this.path[0]];
      if (d2(s.pos, n) < CLONE.reach && Math.abs(s.pos.y - n.y) < 1.5) { this.at = this.path.shift()!; continue; }
      const kind = linkKind(this.d, this.at, this.path[0]);
      if (kind === "zip") out.zip = { x: n.x, y: n.y, z: n.z };
      else if (kind === "drop") out.drop = { x: n.x, y: n.y, z: n.z };
      else out.move = { x: n.x, y: n.y, z: n.z };
      if (out.zip || out.drop) out.fire = false; // el clon no dispara mientras usa el gancho (sube o cae)
      return out;
    }
    // Ha llegado: en la caza, mira por ahí un rato; luego patrulla
    if (this.mode === "hunt") { this.lastKnown = null; this.setMode("search"); this.searchT = CLONE.search; }
    else if (this.mode === "search") { this.searchT -= dt; if (this.searchT <= 0) this.setMode("patrol"); else this.goalNode = -1; }
    else if (this.mode === "patrol") this.goalNode = -1;
    return out;
  }

  private setMode(m: CloneMode) { if (this.mode !== m) { this.mode = m; this.goalNode = -1; this.path = []; } }
  /** Nodo de calle lejos del jugador y no demasiado lejos de sí (para retirarse). */
  private farNode(s: CloneSense) {
    let best = 0, bs = -Infinity;
    this.d.nodes.forEach((n, i) => { if (n.roof != null) return; const v = d2(n, s.player) - 0.5 * d2(n, s.pos); if (v > bs) { bs = v; best = i; } });
    return best;
  }
  /** Nodo de calle al azar a 20–70 m (búsqueda y patrulla). */
  private randomNode(p: P3) {
    const c = this.d.nodes.map((n, i) => ({ n, i })).filter(({ n }) => n.roof == null && d2(n, p) > 20 && d2(n, p) < 70);
    return c.length ? c[Math.floor(this.rnd() * c.length)].i : nearestNode(this.d, p);
  }
}

/**
 * Probabilidad de que una bala del clon acierte: buena de cerca y peor de lejos, contra un jugador que corre, salta o
 * se desliza. Antes llegaba a 0,75 de base y un tope de 0,85 (casi nunca fallaba de cerca). Ahora la puntería parte
 * más baja y sube solo con la dificultad (`diff`): a quemarropa, ~0,68 con el valor cómodo; menos si te mueves.
 * Es lo que hace que moverse y cubrirse importe.
 */
export function cloneHitChance(dist: number, playerSpeed: number, airborne: boolean, diff = CLONE_DIFFICULTY): number {
  const acc = 0.55 + 0.3 * diff; // techo de acierto a quemarropa (0,55 · 0,685 · 0,85 para diff 0 · 0,45 · 1)
  const range = Math.max(0.15, 1 - dist / CLONE.sight);
  const move = playerSpeed > 7 ? 0.5 : playerSpeed > 3 ? 0.72 : 1;
  return Math.min(acc, acc * range * move * (airborne ? 0.55 : 1));
}

/**
 * Lo que dispara el clon con tu arma: cadencia (disparos por segundo) y daño por bala calculados para que su daño por
 * segundo (si acertara todo) sea parecido entre armas. La cadencia base era fija (30 de vida/s, pensada para diff 1);
 * ahora depende de `diff` (30 · 33,6 · 38 para diff 0 · 0,45 · 1). La pausa entre ráfagas y la puntería lo bajan más.
 */
export function cloneWeapon(stats: { dano: number; cadencia: number }, pellets = 1, diff = CLONE_DIFFICULTY) {
  const dps = 30 + 8 * diff; // daño bruto por segundo si no fallara ningún tiro
  const rate = Math.min(9, Math.max(0.7, stats.cadencia / 60));
  return { rate, dmg: Math.max(3, Math.min(30, dps / rate)), pellets: Math.min(pellets, 1) };
}
/**
 * Vida del clon, parametrizada por la dificultad para clavar el TTK del jugador (objetivo 8-15 s con arma normal):
 * multiplica su DPS real por `8 + 7·diff` (8 · 11,15 · 15 s de fuego sostenido para diff 0 · 0,45 · 1), acotado a
 * 700-1800. Antes era `DPS·5` entre 900 y 4000: con armas flojas el suelo de 900 la hacía interminable.
 */
export function cloneHealth(stats: { dano: number; cadencia: number }, pellets = 1, diff = CLONE_DIFFICULTY) {
  const mult = 8 + 7 * diff;
  return Math.round(Math.min(1800, Math.max(700, stats.dano * pellets * (stats.cadencia / 60) * mult)));
}
