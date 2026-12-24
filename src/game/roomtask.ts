// Objetivos de sala (puro, sin three): escoltar el carro, defender la antena, apagar el reactor, piratear con cortes y cazar a
// un objetivo con guardaespaldas. Los comparten la incursión (raidgen.ts: goal) y la campaña (campaign.ts: objective). Aquí
// está qué hay que hacer, cuánto falta, cuándo se falla y qué dice el HUD; raid.ts pone enemigos, daño y puertas, y
// goalview.ts lo dibuja.
//
// Que siempre se puedan acabar no depende de la suerte: los sitios salen de roomgrid.ts (suelo al que se llega andando desde
// la puerta), lo sólido deja paso libre alrededor, el daño a lo que se protege tiene un tope por segundo calculado con el
// tiempo que hace falta, y los límites de tiempo salen de lo que se tarda andando en ESTA sala.
import { escortRoute, routeAt, routeLen, type Pt, type RoomGrid } from "./roomgrid";

export type TaskKind = "escort" | "defend" | "reactor" | "hack" | "hunt";
export const TASK_KINDS: readonly TaskKind[] = ["escort", "defend", "reactor", "hack", "hunt"];
export const isTask = (k: string): k is TaskKind => (TASK_KINDS as readonly string[]).includes(k);

/** Andar del jugador (m/s) con el que se calculan los tiempos: sin correr. */
const WALK = 4.6;
/** Medio lado (m) y alto de lo sólido de cada pieza. */
export const TASK_SIZE = { antenna: [0.6, 1.5], reactor: [1.05, 2.5], valve: [0.3, 1.15], console: [0.45, 1.1], breaker: [0.4, 1.9], relay: [0.3, 1.3], cart: [0.62, 0.78], kiosk: [1.0, 2.2], leak: [0.45, 0.9] } as const;
export type SpotKind = keyof typeof TASK_SIZE | "dock";
export interface TaskSpot extends Pt { kind: SpotKind; /** Lleva colisión (hay paso libre alrededor). */ solid: boolean; /** Cuartos de vuelta: hacia dónde mira. */ q: number }
export interface TaskHud { key: string; p: Record<string, string | number>; frac: number | null }
export type TaskEvent =
  | { t: "say"; key: string; p?: Record<string, string | number> }
  /** Llegan `n` enemigos. */ | { t: "squad"; n: number }
  /** Descarga del reactor: daña a `r` metros de (x, z) a quien no esté tras una cobertura. */ | { t: "burst"; x: number; z: number; r: number; dmg: number }
  /** Paso cumplido (sonido). */ | { t: "step" }
  /** Alarma de rastreo del pirateo: raid la pasa a onTask("alarm"). */ | { t: "alarm" };
export interface TaskIn {
  x: number; y: number; z: number;
  /** Solo caza: ¿sigue vivo el objetivo? y guardaespaldas que lo cubren ahora mismo. */ target?: boolean; guards?: number;
}
export interface TaskOpts {
  /** Incursión: se puede fallar sin perder la partida. Campaña: sin fallo salvo la escolta. */ raid: boolean; difficulty: number;
  /** Segundos (defender, piratear) o metros (escolta) si los fija el nivel. */ hold?: number; dist?: number; hp?: number;
}

const near = (i: TaskIn, p: Pt, r: number) => i.y < 1.7 && Math.hypot(i.x - p.x, i.z - p.z) < r;

export abstract class RoomTask {
  abstract readonly kind: TaskKind;
  status: "run" | "done" | "failed" = "run"; t = 0;
  readonly spots: TaskSpot[] = [];
  private queue: TaskEvent[] = [];
  constructor(readonly opt: TaskOpts) {}
  protected say(key: string, p?: Record<string, string | number>) { this.queue.push({ t: "say", key, p }); }
  protected emit(e: TaskEvent) { this.queue.push(e); }
  drain(): TaskEvent[] { const q = this.queue; this.queue = []; return q; }
  protected finish(ok: boolean) { if (this.status === "run") this.status = ok ? "done" : "failed"; }
  tick(dt: number, i: TaskIn) { if (this.status !== "run") return; this.t += dt; this.step(dt, i); }
  protected abstract step(dt: number, i: TaskIn): void;
  /** Lo que atacan los enemigos (null: van a por el jugador). */ core(): Pt | null { return null; }
  /** Daño que hacen los enemigos a lo que se protege. */ hit(_dmg: number) { /* nada que proteger */ }
  /** Adónde hay que ir ahora. */ abstract guide(): Pt | null;
  abstract hud(): TaskHud;
  /** Enemigos vivos que mantiene la presión (0: solo los de la sala). */ press() { return 0; }
}

/** Daño con tope por segundo: por muchos que disparen, lo protegido aguanta el tiempo calculado. */
class Guarded {
  hp: number; private pool = 0;
  constructor(readonly max: number, readonly cap: number) { this.hp = max; }
  refill(dt: number) { this.pool = Math.min(this.cap, this.pool + this.cap * dt); }
  hit(d: number) { const k = Math.min(this.pool, Math.max(0, d)); this.pool -= k; this.hp = Math.max(0, this.hp - k); return this.hp <= 0; }
}

// ---------- Escolta: un carro de carga que va solo por una ruta de suelo libre ----------
export class EscortTask extends RoomTask {
  readonly kind = "escort"; readonly len: number; readonly speed: number; readonly body: Guarded;
  s = 0; down = false; fix = 0; /** Averías que quedan antes de perderlo. */ lives = 3; moving = false; private blockT = 0; why: "go" | "far" | "block" = "go";
  static readonly NEAR = 9; static readonly FIX = 3.2;
  constructor(opt: TaskOpts, readonly route: Pt[]) {
    super(opt); this.len = Math.max(0.1, routeLen(route)); this.speed = Math.max(1.8, Math.min(2.8, this.len / 40));
    const max = opt.hp ?? 260 + 60 * opt.difficulty; this.body = new Guarded(max, max / (0.85 * (this.len / this.speed) * 1.25));
    const e = route[route.length - 1]; this.spots.push({ kind: "dock", x: e.x, z: e.z, solid: false, q: 0 });
  }
  get at() { return routeAt(this.route, this.s); }
  core() { return this.down ? null : this.at; }
  hit(d: number) {
    if (this.down || this.status !== "run" || !this.body.hit(d)) return;
    this.lives--; this.down = true; this.fix = 0;
    if (this.lives <= 0) this.finish(false); else this.say("ob.escort.broke", { n: this.lives - 1 });
  }
  protected step(dt: number, i: TaskIn) {
    this.body.refill(dt); this.moving = false; const p = this.at, d = Math.hypot(i.x - p.x, i.z - p.z);
    if (this.down) {
      if (i.y < 1.7 && d < 2.8) this.fix += dt;
      if (this.fix >= EscortTask.FIX) { this.down = false; this.body.hp = this.body.max * 0.5; this.emit({ t: "step" }); this.say("ob.escort.fixed"); }
      return;
    }
    // Se para un momento si el jugador está justo delante, y del todo si se queda solo
    const ahead = (i.x - p.x) * Math.sin(p.yaw) + (i.z - p.z) * Math.cos(p.yaw);
    const inWay = i.y < 0.6 && d < 1.35 && ahead > 0.2 && this.len - this.s > 1.6; this.blockT = inWay ? this.blockT + dt : 0;
    this.why = d >= EscortTask.NEAR ? "far" : inWay && this.blockT < 1.5 ? "block" : "go"; // (a los 1,5 s pasa igual: nadie lo deja clavado en un rincón)
    if (this.why !== "go") return;
    this.moving = true; this.s = Math.min(this.len, this.s + this.speed * dt);
    if (this.len - this.s < (d < 1.6 ? 1.5 : 0.05)) this.finish(true);
  }
  guide() { return this.down || this.why === "far" || this.s < 1 ? this.at : routeAt(this.route, this.len); }
  press() { return 4 + this.opt.difficulty; }
  hud(): TaskHud {
    if (this.down) return { key: "ob.escort.down", p: { s: Math.max(0, Math.ceil(EscortTask.FIX - this.fix)) }, frac: this.fix / EscortTask.FIX };
    return { key: this.why === "far" ? "ob.escort.far" : this.why === "block" ? "ob.escort.block" : "ob.escort.go", p: { n: Math.round(this.s), of: Math.round(this.len), hp: Math.ceil((this.body.hp / this.body.max) * 100) }, frac: this.s / this.len };
  }
}

// ---------- Defender: una antena con vida que transmite mientras se aguanta ----------
export class DefendTask extends RoomTask {
  readonly kind = "defend"; readonly hold: number; readonly body: Guarded; sent = 0; down = false; fix = 0; falls = 0; inside = false;
  static readonly R = 10; static readonly FIX = 3;
  constructor(opt: TaskOpts, readonly at: Pt) {
    super(opt); this.hold = opt.hold ?? 30 + 4 * opt.difficulty;
    const max = opt.hp ?? 320 + 60 * opt.difficulty; this.body = new Guarded(max, max / (0.75 * this.hold));
  }
  core() { return this.down ? null : this.at; }
  hit(d: number) {
    if (this.down || this.status !== "run" || !this.body.hit(d)) return;
    this.down = true; this.fix = 0; this.falls++; this.sent = Math.max(0, this.sent - this.hold * 0.08);
    if (this.opt.raid && this.falls >= 3) this.finish(false); else this.say("ob.defend.off");
  }
  protected step(dt: number, i: TaskIn) {
    this.body.refill(dt); this.inside = near(i, this.at, DefendTask.R) || (i.y >= 1.7 && Math.hypot(i.x - this.at.x, i.z - this.at.z) < DefendTask.R); // (también vale desde un balcón)
    if (this.down) {
      if (near(i, this.at, 2.8)) this.fix += dt;
      if (this.fix >= DefendTask.FIX) { this.down = false; this.body.hp = this.body.max * 0.65; this.emit({ t: "step" }); this.say("ob.defend.on"); }
      return;
    }
    if (!this.inside) return;
    const a = this.sent / this.hold; this.sent += dt; const b = this.sent / this.hold;
    for (const k of [1 / 3, 2 / 3]) if (a < k && b >= k) { this.emit({ t: "squad", n: 3 + this.opt.difficulty }); this.say("ob.defend.wave"); }
    if (b >= 1) this.finish(true);
  }
  guide() { return this.at; }
  press() { return 5 + this.opt.difficulty; }
  hud(): TaskHud {
    if (this.down) return { key: "ob.defend.down", p: { s: Math.max(0, Math.ceil(DefendTask.FIX - this.fix)) }, frac: this.fix / DefendTask.FIX };
    return { key: this.inside ? "ob.defend.go" : "ob.defend.far", p: { s: Math.max(0, Math.ceil(this.hold - this.sent)), hp: Math.ceil((this.body.hp / this.body.max) * 100) }, frac: this.sent / this.hold };
  }
}

// ---------- Reactor: válvulas, barras y seccionador, con la temperatura subiendo ----------
export class ReactorTask extends RoomTask {
  readonly kind = "reactor"; heat = 0; /** Segundos de aviso que quedan antes de la descarga (0: no hay). */ warn = 0; bursts = 0;
  readonly valves: { at: TaskSpot; k: number }[]; rods = 0; trip = 0; private readonly rise: number;
  static readonly VALVE = 2.2; static readonly RODS = 4; static readonly TRIP = 1.2; static readonly WARN = 3; static readonly BLAST = 7.5;
  constructor(opt: TaskOpts, readonly at: TaskSpot, valves: TaskSpot[], readonly console: TaskSpot, readonly breaker: TaskSpot, ideal: number) {
    super(opt); this.valves = valves.map((v) => ({ at: v, k: 0 })); this.spots.push(at, ...valves, console, breaker);
    this.rise = 1 / Math.max(36 - 4 * opt.difficulty, ideal * 0.85); // (a la primera descarga no llega quien va directo)
  }
  get phase(): "valves" | "rods" | "trip" { return this.valves.some((v) => v.k < 1) ? "valves" : this.rods < 1 ? "rods" : "trip"; }
  /** Lo que se está manipulando ahora (para el dibujo). */ using: TaskSpot | null = null;
  protected step(dt: number, i: TaskIn) {
    this.using = null; const ph = this.phase;
    if (ph === "valves") {
      const v = this.valves.find((x) => x.k < 1 && near(i, x.at, 1.9));
      if (v) { this.using = v.at; v.k = Math.min(1, v.k + dt / ReactorTask.VALVE); if (v.k >= 1) { this.heat = Math.max(0, this.heat - 0.2); this.emit({ t: "step" }); const left = this.valves.filter((x) => x.k < 1).length; this.say(left ? "ob.reactor.valve" : "ob.reactor.rods", { n: left }); if (!left) this.emit({ t: "squad", n: 2 + this.opt.difficulty }); } }
    } else if (ph === "rods") {
      if (near(i, this.console, 2.1)) { this.using = this.console; this.rods = Math.min(1, this.rods + dt / ReactorTask.RODS); if (this.rods >= 1) { this.emit({ t: "step" }); this.say("ob.reactor.trip"); } }
    } else if (near(i, this.breaker, 2)) { this.using = this.breaker; this.trip += dt / ReactorTask.TRIP; if (this.trip >= 1) { this.finish(true); return; } }
    if (this.warn > 0) {
      this.warn -= dt; if (this.warn > 0) return;
      this.warn = 0; this.heat = 0.45; this.bursts++; this.emit({ t: "burst", x: this.at.x, z: this.at.z, r: ReactorTask.BLAST, dmg: 38 + 8 * this.opt.difficulty });
      if (this.opt.raid && this.bursts >= 3) this.finish(false);
      return;
    }
    this.heat = Math.min(1, this.heat + this.rise * dt * (ph === "rods" ? 0.75 : 1)); // (las barras entrando frenan la subida)
    if (this.heat >= 1) { this.warn = ReactorTask.WARN; this.say("ob.reactor.warn"); }
  }
  guide(): Pt { const ph = this.phase; if (ph === "rods") return this.console; if (ph === "trip") return this.breaker; return this.valves.find((v) => v.k > 0 && v.k < 1)?.at ?? this.valves.find((v) => v.k < 1)!.at; }
  press() { return 3 + this.opt.difficulty; }
  hud(): TaskHud {
    if (this.warn > 0) return { key: "ob.reactor.run", p: { s: Math.ceil(this.warn), r: Math.round(ReactorTask.BLAST) }, frac: 1 };
    const c = Math.round(320 + 880 * this.heat);
    if (this.phase === "valves") return { key: "ob.reactor.go1", p: { n: this.valves.filter((v) => v.k >= 1).length, of: this.valves.length, c }, frac: this.heat };
    return { key: this.phase === "rods" ? "ob.reactor.go2" : "ob.reactor.go3", p: { n: Math.round(this.rods * 100), c }, frac: this.heat };
  }
}

// ---------- Piratear: el enlace se corta al alejarse y el cortafuegos tira repetidores que hay que rearmar ----------
export class HackTask extends RoomTask {
  readonly kind = "hack"; readonly hold: number; prog = 0; /** Enlace 0..1: la primera vez entra al momento; al volver hay que reconectar. */ link = 1; private wasOn = false; private hint = 0;
  /** Repetidor caído (índice) o −1. */ cut = -1; fix = 0; private readonly cutAt: number[]; private done = 0; inside = false;
  /** Umbrales de rastreo ya avisados en esta tarea (una alarma por umbral). */ private traceSeen = new Set<number>();
  /** Rastreo del cortafuegos (0..1): sube mientras no se transmite. Al llenarse, se pierde el pirateo. */ trace = 0; private readonly traceS: number;
  static readonly R = 3.5; static readonly LINK = 0.9; static readonly FIX = 1.2;
  constructor(opt: TaskOpts, readonly at: TaskSpot, readonly relays: TaskSpot[], ideal: number) {
    super(opt); this.hold = opt.hold ?? 18 + 3 * opt.difficulty; this.spots.push(at, ...relays);
    this.cutAt = relays.map((_, k) => ((k + 1) / (relays.length + 1)) * this.hold); this.traceS = 32 + ideal * 2.2;
  }
  protected step(dt: number, i: TaskIn) {
    this.inside = near(i, this.at, HackTask.R); this.hint -= dt;
    if (this.cut >= 0) {
      this.link = 0; this.wasOn = false;
      if (near(i, this.relays[this.cut], 1.9)) { this.fix += dt; if (this.fix >= HackTask.FIX) { this.cut = -1; this.fix = 0; this.emit({ t: "step" }); this.say("ob.hack.relayOk"); } }
    } else if (this.inside) { this.link = Math.min(1, this.link + dt / HackTask.LINK); if (this.link >= 1) this.wasOn = true; }
    else {
      if (this.wasOn) this.link = Math.max(0, this.link - dt / 0.5);
      if (this.wasOn && this.link <= 0) { this.wasOn = false; this.hint = 6; this.say("ob.hack.lost"); }
      else if (this.hint <= 0 && this.t > 5) { this.hint = 8; this.say("cp.hackOut"); }
    }
    if (this.on) {
      this.prog += dt; this.trace = Math.max(0, this.trace - dt / this.traceS);
      if (this.done < this.cutAt.length && this.prog >= this.cutAt[this.done]) { this.cut = this.done++; this.fix = 0; this.emit({ t: "squad", n: 2 + this.opt.difficulty }); this.say("ob.hack.cut"); }
      else if (this.prog >= this.hold) this.finish(true);
    } else if (this.opt.raid && this.t > 6) {
      this.trace += dt / this.traceS;
      for (const a of traceAlerts(this.trace, this.traceSeen)) { this.traceSeen.add(a); this.emit({ t: "alarm" }); }
      if (this.trace >= 1) this.finish(false);
    }
  }
  /** Transmitiendo ahora mismo. */ get on() { return this.inside && this.link >= 1 && this.cut < 0; }
  guide(): Pt { return this.cut >= 0 ? this.relays[this.cut] : this.at; }
  press() { return 4 + this.opt.difficulty * 2; }
  hud(): TaskHud {
    const tr = Math.round(this.trace * 100), s = Math.max(0, Math.ceil(this.hold - this.prog)), frac = Math.min(1, this.prog / this.hold);
    const k = this.cut >= 0 ? "ob.hack.relay" : this.on ? "ob.hack.go" : this.inside ? "ob.hack.link" : "ob.hack.far";
    return { key: this.opt.raid && this.trace > 0.25 ? `${k}T` : k, p: { s, tr }, frac };
  }
}

/**
 * Umbrales de alarma del rastreo del pirateo (fracción 0..1): el primero es el declarado por el HUD
 * (a partir de 0,25 la clave cambia a la variante con rastreo, HackTask.hud); siguen 0,5 y 0,75.
 * `traceAlerts` devuelve los recién cruzados y aún no avisados: el que llama guarda los ya emitidos
 * (seen) en su tarea, así bajar el rastreo transmitiendo y volver a subirlo no repite (una alarma por
 * umbral). No es voz de radio: devuelve números, sin situación.
 */
export const TRACE_ALERTS: readonly number[] = [0.25, 0.5, 0.75];
export function traceAlerts(trace: number, seen: ReadonlySet<number>): number[] {
  return TRACE_ALERTS.filter((t) => trace >= t && !seen.has(t));
}

// ---------- Cazar: un objetivo marcado al que cubren sus guardaespaldas ----------
export class HuntTask extends RoomTask {
  readonly kind = "hunt"; readonly limit: number; guards = 0; private up = true; shieldT = 0; pos: Pt | null = null; called = false;
  /** Segundos que aguanta el escudo como mucho: nadie se queda sin poder dañarlo. */ static readonly SHIELD = 40;
  constructor(opt: TaskOpts, readonly total: number) { super(opt); this.limit = 80 + 8 * total; }
  get shielded() { return this.up && this.status === "run"; }
  get left() { return Math.max(0, this.limit - this.t); }
  protected step(dt: number, i: TaskIn) {
    if (!i.target) { this.finish(true); return; }
    this.guards = i.guards ?? 0;
    if (this.up) { this.shieldT += dt; if (this.t > 0.6 && (!this.guards || this.shieldT > HuntTask.SHIELD)) { this.up = false; this.emit({ t: "step" }); this.say("ob.hunt.open"); } }
    if (this.t < this.limit || this.called) return;
    this.called = true; // (incursión: transmite y se pierde el cofre; campaña: pide refuerzos y se sigue)
    if (this.opt.raid) this.finish(false); else { this.emit({ t: "squad", n: 3 + this.opt.difficulty }); this.say("ob.hunt.called"); }
  }
  guide() { return this.pos; }
  hud(): TaskHud {
    const p = { s: Math.ceil(this.left), n: this.guards }, frac = this.opt.raid ? this.left / this.limit : null;
    return { key: `ob.hunt.${this.up ? "shield" : "go"}${this.opt.raid ? "" : "C"}`, p, frac };
  }
}

// ---------- Colocación ----------
/** Hueco que hace falta alrededor de una pieza sólida para que se pueda rodear andando (así nunca corta el paso). */
const need = (half: number) => half * Math.SQRT2 + 0.45 + 1;

export class Placer {
  readonly taken: (Pt & { r: number })[] = [];
  constructor(readonly g: RoomGrid, readonly rnd: () => number, readonly player: Pt) {}
  /** Pone una pieza donde menos cueste, separada de las demás y del jugador. */
  put(kind: Exclude<SpotKind, "dock">, cost: (x: number, z: number, n: number) => number, face?: Pt): TaskSpot {
    const half = TASK_SIZE[kind][0], want = need(half);
    const far = (x: number, z: number, pad: number) => this.taken.every((q) => Math.hypot(q.x - x, q.z - z) > q.r + want + pad) && Math.hypot(this.player.x - x, this.player.z - z) > half + 1.2;
    const at = this.g.pick(want, (x, z, n) => (far(x, z, 0) ? cost(x, z, n) : Infinity)) ?? this.g.pick(0.9, (x, z, n) => (far(x, z, half - want) ? cost(x, z, n) : Infinity)) ?? this.g.pick(0, (x, z) => -Math.hypot(this.player.x - x, this.player.z - z)) ?? { ...this.player, clear: 0 };
    const solid = at.clear >= want && far(at.x, at.z, 0); this.taken.push({ x: at.x, z: at.z, r: want });
    const f = face ?? { x: (this.g.rect.x0 + this.g.rect.x1) / 2, z: (this.g.rect.z0 + this.g.rect.z1) / 2 };
    return { kind, x: at.x, z: at.z, solid, q: ((Math.round(Math.atan2(f.x - at.x, f.z - at.z) / (Math.PI / 2)) % 4) + 4) % 4 };
  }
  /** Coste para repartir piezas por la sala: a unos `d` metros de camino de `from`, arrimadas a algo. */
  around(from: Pt, d: number): (x: number, z: number, n: number) => number {
    const f = this.g.field(from), jit = this.rnd() * 7;
    return (x, z, n) => (f[n] === Infinity ? Infinity : Math.abs(f[n] - d) + this.g.clear(n) * 1.2 + (Math.sin(x * 1.7 + jit) + Math.cos(z * 1.3 + jit)) * 0.8);
  }
  walk(...pts: Pt[]) { let d = 0; for (let i = 1; i < pts.length; i++) { const w = this.g.walk(pts[i - 1], pts[i]); d += w < Infinity ? w : 40; } return d; }
}

/** ¿Cabe este objetivo en la sala? (suelo alcanzable en m²) */
export function taskFits(kind: TaskKind, g: RoomGrid): boolean { return g.area * 0.25 > ({ escort: 90, defend: 60, reactor: 90, hack: 60, hunt: 40 } as const)[kind]; }

/** Monta el objetivo en una sala. `player` = por dónde se ha entrado; `guards` solo cuenta para la caza. */
export function makeTask(kind: TaskKind, g: RoomGrid, opt: TaskOpts, player: Pt, rnd: () => number, guards = 0): RoomTask {
  const pl = new Placer(g, rnd, player), mid: Pt = { x: (g.rect.x0 + g.rect.x1) / 2, z: (g.rect.z0 + g.rect.z1) / 2 };
  const central = (x: number, z: number, n: number) => Math.hypot(x - mid.x, z - mid.z) - Math.min(5, g.clear(n)) * 0.9;
  if (kind === "hunt") return new HuntTask(opt, guards);
  if (kind === "defend") { const at = pl.put("antenna", central, player), t = new DefendTask(opt, at); t.spots.push(at); return t; }
  if (kind === "escort") {
    // El carro espera a unos metros de la entrada y va hacia lo más hondo de la sala
    const f = g.field(player), from = g.pick(1.2, (_x, _z, n) => (f[n] === Infinity ? Infinity : Math.abs(f[n] - 5) + Math.max(0, 1.6 - g.clear(n)) * 2)) ?? { ...player };
    return new EscortTask(opt, escortRoute(g, from, opt.dist ?? 26 + Math.floor(rnd() * 10)));
  }
  if (kind === "hack") {
    const hold = opt.hold ?? 18, at = pl.put("console", (x, z, n) => central(x, z, n) * 0.6 + g.clear(n) * 0.5 + (Math.hypot(x - player.x, z - player.z) < 6 ? 6 : 0), player);
    const n = opt.raid ? 2 : hold < 10 ? 0 : hold < 14 ? 1 : 2, relays: TaskSpot[] = []; // (los pirateos cortos no se cortan)
    for (let i = 0; i < n; i++) { const c = pl.around(at, 11 + 3 * i), prev = relays[0]; relays.push(pl.put("relay", (x, z, m) => c(x, z, m) + (prev ? Math.max(0, 12 - Math.hypot(x - prev.x, z - prev.z)) : 0), at)); }
    return new HackTask(opt, at, relays, relays.reduce((a, q) => a + (2 * pl.walk(at, q)) / WALK + HackTask.FIX + 2, 0));
  }
  const core = pl.put("reactor", central, player), valves: TaskSpot[] = [], nv = 2 + (opt.difficulty > 0 || g.area * 0.25 > 260 ? 1 : 0), a0 = rnd() * 6.28;
  for (let i = 0; i < nv; i++) { const c = pl.around(core, 11), a = a0 + (i / nv) * Math.PI * 2; valves.push(pl.put("valve", (x, z, n) => c(x, z, n) - 6 * Math.cos(Math.atan2(x - core.x, z - core.z) - a), core)); }
  const con = pl.put("console", (x, z) => Math.abs(Math.hypot(x - core.x, z - core.z) - 4.6), core), far = pl.around(con, 14), brk = pl.put("breaker", far, core);
  const ideal = pl.walk(player, ...valves, con, brk) / WALK + nv * ReactorTask.VALVE + ReactorTask.RODS + ReactorTask.TRIP + 4;
  return new ReactorTask(opt, core, valves, con, brk, ideal);
}
