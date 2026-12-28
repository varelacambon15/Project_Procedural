// Director de música (02/12): elige la pista según el sitio, el modo y la intensidad del combate, y la cruza con
// fundidos. Las capas de un mismo modo (exploración / alerta / combate) comparten tempo y tonalidad, así que al
// cambiar de capa la nueva entra en el mismo punto del compás. Pistas en assets/music (ver tools/musica/PROMPTS.md).
import { onSettings, settings } from "./settings";

export type MusicScene = "title" | "loading" | "hall" | "range" | "command" | "raid" | "procnet" | "procnet5" | "boss" | "defense" | "shaft" | "silent" | /** Cargando: sigue lo que sonaba, en su capa tranquila. */ "hold";
/** 0 = exploración, 1 = alerta (hay enemigos), 2 = combate. */
export type Intensity = 0 | 1 | 2;
export interface MusicCtx { scene: MusicScene; intensity: Intensity; bossPhase?: 1 | 2; wave?: boolean; /** SHAFT//: la cabina viaja (calma). */ travel?: boolean; /** El Purgador está en la planta: manda sobre todo lo demás. */ purga?: boolean }

/** Pistas del hall: se alternan (la de siempre y la nueva) en vez de repetir una sola. */
export const HALL_PLAYLIST = ["ambient-03", "h1"] as const;
export const STINGS = { levelUp: "e1", victory: "e2", defeat: "e3", legendary: "e4", levelDone: "e5" } as const;
export type StingId = keyof typeof STINGS;
/** Segundos audibles de cada momento: lo que dura la música agachada. */
const STING_LEN: Record<StingId, number> = { levelUp: 9, victory: 7, defeat: 5, legendary: 8, levelDone: 4 };
const DUCK = 0.44;

/** Pista que toca en cada situación (null = silencio; "hall" = lista del hall). Pura, para los tests. */
export function pickTrack(c: MusicCtx): string | null {
  const i = c.intensity;
  switch (c.scene) {
    case "title": return "t1";
    case "loading": return "l1";
    case "hall": return "hall";
    case "range": return "r1";
    case "command": return "s1";
    case "raid": return ["i1", "i2", "i3"][i];
    case "procnet": return ["p1", "p2", "p3"][i];
    case "procnet5": return i === 0 ? "p1" : "p4";
    case "boss": return c.bossPhase === 2 ? "j2" : "j1";
    case "defense": return c.wave ? "d2" : "d1";
    case "shaft": return c.purga ? "u1" : c.travel ? "s1" : ["i1", "i2", "i3"][i]; // (calma en el viaje; en la planta, las capas de la incursión)
    default: return null;
  }
}
/** Capas que se sincronizan entre sí (misma familia, tempo y tonalidad). */
export function layerGroup(id: string): string | null {
  if (/^i[123]$/.test(id)) return "raid";
  if (/^p[1234]$/.test(id)) return "procnet";
  if (/^j[12]$/.test(id)) return "boss";
  if (/^d[12]$/.test(id)) return "defense";
  return null;
}

/**
 * Intensidad con histéresis: sube al momento y baja con retardo (el combate se sostiene unos segundos tras el
 * último disparo o golpe, y la alerta tras quedar la sala vacía), para que la música no dé tumbos.
 */
export class IntensityTracker {
  value: Intensity = 0;
  private holdCombat = 0; private holdAlert = 0;
  constructor(readonly combatHold = 8, readonly alertHold = 5) {}
  update(dt: number, enemies: boolean, fighting: boolean): Intensity {
    if (fighting) this.holdCombat = this.combatHold; else this.holdCombat = Math.max(0, this.holdCombat - dt);
    if (enemies || fighting) this.holdAlert = this.alertHold; else this.holdAlert = Math.max(0, this.holdAlert - dt);
    this.value = this.holdCombat > 0 ? 2 : this.holdAlert > 0 ? 1 : 0;
    return this.value;
  }
  reset() { this.value = 0; this.holdCombat = 0; this.holdAlert = 0; }
}

/**
 * Rejilla de cada pista, MEDIDA sobre los ficheros (no la del encargo): todas tienen el primer tiempo del compás en
 * el segundo 0 y tempo constante. `end` = último segundo con sonido (d1, i2, i3 y p2 acaban en cola casi muda).
 * Sin `bpm`, la pista no tiene pulso (l1) o no hace falta cuadrarla (ambient-03).
 */
export const GRID: Record<string, { bpm?: number; end?: number }> = {
  t1: { bpm: 90, end: 120 }, l1: { end: 29.5 }, h1: { bpm: 92, end: 120 }, r1: { bpm: 128, end: 120 }, s1: { bpm: 92, end: 120 },
  i1: { bpm: 150, end: 120 }, i2: { bpm: 150, end: 115.5 }, i3: { bpm: 150, end: 117 },
  p1: { bpm: 140, end: 120 }, p2: { bpm: 140, end: 110 }, p3: { bpm: 140, end: 120 }, p4: { bpm: 140, end: 120 },
  j1: { bpm: 160, end: 119.5 }, j2: { bpm: 160, end: 120 }, d1: { bpm: 172, end: 112.5 }, d2: { bpm: 172, end: 120 }, u1: { bpm: 176, end: 87.2 },
};
const beatOf = (id: string) => (GRID[id]?.bpm ? 60 / GRID[id].bpm! : 0);

export const XFADE = 2.5;       // fundido al cambiar de pista o al cerrar el bucle (s)
export const LAYER_XFADE = 1.2; // fundido entre capas del mismo modo (s)
export const LAYER_BAJA = 4;    // el mismo fundido cuando se vuelve a la calma: que se apague, no que se corte (s)
const LEAD = 0.25;       // margen para buscar el punto y tener datos antes de la entrada (s)
const SETTLE_MAX = 1.2;  // tope para cuadrar una capa en silencio antes de cruzarla (s)
const CLOCK_HOLD = 0.2;  // el reloj del navegador salta tras arrancar o buscar: se espera antes de medir (s)
const DUCK_DOWN = 0.5, DUCK_UP = 3; // la música baja y vuelve en rampa con los momentos cortos (s)
const LOAD_TIMEOUT = 6;  // gracia tras fallar la pista nueva (error o sin fuente) antes de retirar la vieja (s)

/** Siguiente pulso (o compás) de una pista a partir de `t`; sin rejilla, el propio `t`. */
export function nextCue(id: string, t: number, unit: "beat" | "bar"): number {
  const u = beatOf(id) * (unit === "bar" ? 4 : 1);
  return u ? Math.ceil((t - 0.005) / u) * u : t;
}
/** Segundo en que entra la copia siguiente del bucle: un compás exacto que deja sitio al fundido antes del final. */
export function loopPoint(id: string, dur: number): number {
  const end = Math.min(GRID[id]?.end ?? dur, dur), bar = beatOf(id) * 4;
  return Math.max(0, bar ? Math.floor((end - XFADE) / bar + 1e-6) * bar : end - XFADE);
}
/**
 * Reparto de un cruce a potencia constante: la suma de potencias vale siempre 1 aunque haya tres capas a medias
 * (con rampas lineales caía 3 dB a mitad, y hasta 10 dB si la intensidad iba y venía).
 */
export function mixGains(vols: number[]): number[] {
  const g = vols.map((v) => Math.sin(Math.max(0, Math.min(1, v)) * Math.PI / 2)), p = Math.sqrt(g.reduce((a, x) => a + x * x, 0));
  return g.map((x) => (p > 0 ? x / p : 0));
}

interface Deck {
  id: string; el: HTMLAudioElement; vol: number; target: number; rate: number; looped: boolean; started: boolean;
  /** Fundido de entrada (y de salida de las demás cuando esta empiece a sonar). */
  fade: number;
  /** Pista que suena y manda el compás mientras esta espera su entrada. */
  lead: Deck | null; sync: boolean; unit: "beat" | "bar"; launched: boolean; wait: number; settle: number; hold: number; skip: number; measured: boolean;
  /** Segundo de `lead` en que entra, y segundo propio desde el que entra. */
  cue: number | null; pos: number;
}

export class MusicDirector {
  private decks: Deck[] = [];
  private want: string | null = null;
  private hallIdx = 0;
  /** Envolvente del conjunto: sube al salir del silencio y baja al volver a él; en los cruces se queda a 1. */
  private env = 0;
  private duck = 1; private duckT = 0;
  private muted = false;
  /** Corte en seco (el Purgador llega): segundos de silencio, y altura de lo que suena después (1 = la suya). */
  private corteT = 0; private sil = 1; private altura = 1;
  corta(s: number) { this.corteT = s; }
  /** Baja la tonalidad (y el tempo) de lo que suene, como una cinta frenada. */
  tono(k: number) { this.altura = k; }
  /** Lo que tarda este equipo en sonar tras pedirlo (s): se mide en cada entrada y la siguiente se adelanta otro tanto. */
  private lag = 0.07;
  private unlocked = false;
  /** Copias ya descargándose de pistas que pueden tocar pronto: al entrar no empiezan a cargar en ese momento. */
  private pool = new Map<string, HTMLAudioElement>();
  constructor(private readonly base = "./music/") {
    // Precarga: las dos primeras pistas (título y carga) se piden ya, antes del primer gesto.
    this.warm("t1"); this.warm("l1");
    if (typeof addEventListener !== "undefined") {
      const go = () => { this.unlocked = true; for (const d of this.decks) if (d.launched && d.el.paused && !this.muted) void d.el.play().catch(() => undefined); };
      for (const ev of ["pointerdown", "keydown", "gamepadconnected"]) addEventListener(ev, go);
    }
    onSettings(() => this.applyVolumes());
  }
  /** Disco elegido en la gramola del hall (null: la lista de siempre). */
  private disco: string | null = null;
  setDisco(id: string | null) { this.disco = id && GRID[id] ? id : null; }
  /** Pulsos por minuto de lo que suena (0 si no hay pulso). */
  get bpm() { return GRID[this.current ?? ""]?.bpm ?? 0; }
  /** La radio del hall sustituye a la música del hall (solo allí). */
  setRadio(on: boolean) { this.muted = on; }
  /** Fija la situación de este fotograma y avanza entradas, fundidos y bucles. */
  update(dt: number, c: MusicCtx) {
    let id = c.scene === "hold" ? this.calma() : pickTrack(c);
    if (id === "hall") id = this.muted ? null : this.disco ?? HALL_PLAYLIST[this.hallIdx % HALL_PLAYLIST.length];
    if (id !== this.want) this.switchTo(id);
    this.loop(c);
    for (const d of [...this.decks]) if (!d.started) this.enter(d, dt);
    this.duckT = Math.max(0, this.duckT - dt); this.corteT = Math.max(0, this.corteT - dt); this.sil = this.corteT > 0 ? Math.max(0, this.sil - dt / 0.06) : Math.min(1, this.sil + dt / 0.8);
    for (const d of this.decks) if (Math.abs(d.el.playbackRate - this.altura) > 0.001) { d.el.preservesPitch = false; d.el.playbackRate = this.altura; }
    this.duck = this.duckT > 0 ? Math.max(DUCK, this.duck - dt * (1 - DUCK) / DUCK_DOWN) : Math.min(1, this.duck + dt * (1 - DUCK) / DUCK_UP);
    const main = this.decks.find((d) => d.started && d.target > 0);
    if (main) {
      this.env = Math.min(1, this.env + dt / main.rate);
      for (const d of this.decks) {
        if (!d.started) continue;
        const step = dt / Math.max(0.05, d.rate);
        d.vol = d.vol < d.target ? Math.min(d.target, d.vol + step) : Math.max(d.target, d.vol - step);
      }
      this.decks = this.decks.filter((d) => { if (d.started && d.vol <= 0 && d.target === 0) { this.retire(d); return false; } return true; });
    } else if (this.decks.some((d) => d.started)) { // hacia el silencio: baja el conjunto, sin tocar el reparto
      this.env = Math.max(0, this.env - dt / XFADE);
      if (this.env <= 0) this.decks = this.decks.filter((d) => { if (d.started) this.retire(d); return !d.started; });
    }
    this.applyVolumes();
  }
  /** Lo que sigue sonando durante una carga: la pista de antes, sin la capa de combate (al arrancar el juego, la de carga). */
  private calma() { const w = this.want, g = w ? layerGroup(w) : null; return g === "raid" ? "i1" : g === "procnet" ? "p1" : w ?? "l1"; }
  /** Momento corto (subir de nivel, victoria…): suena encima y baja la música mientras dura. */
  sting(which: StingId) {
    if (typeof Audio === "undefined") return;
    const a = new Audio(this.base + STINGS[which] + ".ogg");
    a.volume = this.level(); void a.play().catch(() => undefined);
    this.duckT = STING_LEN[which];
  }
  /** Pista que manda ahora (para pruebas). */
  get current(): string | null { return this.decks.find((d) => d.target > 0)?.id ?? null; }

  private level() { return Math.max(0, Math.min(1, settings.volume * settings.music)); }
  private applyVolumes() {
    const k = this.level() * this.duck * this.env * this.sil, g = mixGains(this.decks.map((d) => d.vol));
    // (a volumen 0 exacto Chrome lleva otro reloj y al subir salta ~25 ms: la capa se cuadra a un hilo inaudible, -60 dB)
    this.decks.forEach((d, i) => {
      const v = Math.max(d.launched && d.sync && !d.started ? 0.001 * k : 0, Math.min(1, g[i] * k)), ya = d.el.volume;
      // (escribir el volumen avisa al reproductor del sistema cada vez: solo si se va a oír el cambio, o para llegar justo a 0)
      if (Math.abs(v - ya) > 0.003 || (v !== ya && (v < 0.01 || this.decks.length < 2))) d.el.volume = v;
    });
  }
  private fadeOut(d: Deck, s: number) { d.target = 0; d.rate = s; }
  private switchTo(id: string | null) {
    this.want = id;
    for (const d of this.decks) if (!d.started) this.retire(d); // entradas que ya no hacen falta: no han sonado
    this.decks = this.decks.filter((d) => d.started);
    if (!id) { for (const d of this.decks) this.fadeOut(d, XFADE); return; }
    const lead = this.decks.find((d) => d.target > 0) ?? this.decks.reduce<Deck | null>((a, d) => (!a || d.vol > a.vol ? d : a), null);
    const same = !!lead && layerGroup(lead.id) !== null && layerGroup(lead.id) === layerGroup(id);
    const fade = !same ? XFADE : +id.slice(-1) < +lead!.id.slice(-1) ? LAYER_BAJA : LAYER_XFADE;
    // Si la pista pedida aún se está yendo, vuelve desde donde está en vez de entrar otra copia desde cero.
    const back = this.decks.find((d) => d.id === id && !d.looped);
    if (back) { for (const d of this.decks) if (d !== back) this.fadeOut(d, fade); back.target = 1; back.rate = fade; }
    else this.addDeck(id, lead, same, same ? "beat" : "bar", fade);
    this.warmSoon(id);
  }
  /** Cierre del bucle: antes del final entra otra copia desde el principio, en un compás exacto. */
  private loop(c: MusicCtx) {
    const cur = this.decks.find((d) => d.target > 0 && d.started);
    if (!cur || cur.looped || this.decks.some((d) => !d.started) || !isFinite(cur.el.duration) || cur.el.duration <= 0) return;
    const at = loopPoint(cur.id, cur.el.duration);
    if (cur.el.currentTime < at - 1) return;
    cur.looped = true;
    if (c.scene === "hall" && !this.disco && HALL_PLAYLIST.includes(cur.id as (typeof HALL_PLAYLIST)[number])) {
      this.hallIdx++; this.switchTo(HALL_PLAYLIST[this.hallIdx % HALL_PLAYLIST.length]); // siguiente de la lista
      return;
    }
    const d = this.addDeck(cur.id, cur, true, "bar", XFADE);
    if (d) { d.cue = Math.max(at, cur.el.currentTime); d.pos = d.cue - at; }
    this.warm(cur.id);
  }
  /** Fija en qué punto de la pista que suena entra `d`, y desde qué punto propio. */
  private cueUp(d: Deck, margin: number) {
    const l = d.lead!;
    d.cue = nextCue(l.id, l.el.currentTime + margin, d.unit);
    if (d.sync) {
      // Capa del mismo modo: mismo punto del compás. Si a esa altura la nueva ya está en su cola, una vuelta antes.
      const wrap = loopPoint(d.id, isFinite(d.el.duration) ? d.el.duration : 120);
      d.pos = d.id !== l.id && d.cue >= wrap - 1 ? d.cue - wrap : d.cue;
    }
    if (d.pos > 0) try { d.el.currentTime = d.pos; } catch { /* sin metadatos: align() lo corrige */ }
  }
  /**
   * Entrada de una pista: espera al pulso de la que suena, y hasta que no suena de verdad ni sube ella ni bajan las
   * demás. Así no hay hueco mudo mientras carga ni golpe a volumen pleno al llegar.
   */
  private enter(d: Deck, dt: number) {
    if (d.lead && (!d.lead.started || d.lead.el.paused || !this.decks.includes(d.lead))) { d.lead = null; d.cue = null; }
    if (!d.launched) {
      if (!d.lead) this.launch(d);
      else if (d.el.readyState >= 1) {
        const t = d.lead.el.currentTime;
        if (d.cue === null) this.cueUp(d, LEAD);
        // Sin datos a tiempo: al siguiente pulso (nunca a destiempo)
        else if (t > d.cue + 0.06 && d.lead.id !== d.id) this.cueUp(d, LEAD);
        if (t >= d.cue! - this.lag - dt / 2 && (d.el.readyState >= 3 || d.lead.id === d.id)) this.launch(d);
      }
    }
    // «Suena» = el reloj del reproductor avanza de verdad, no solo que se le haya pedido.
    if (d.launched && !d.el.paused && d.el.readyState >= 2 && d.el.currentTime > d.pos + 0.01) {
      // Capa: primero se cuadra en silencio con la que suena (el arranque real tarda decenas de ms) y luego se cruza.
      if (d.sync && d.lead) {
        d.settle += dt;
        if (!this.align(d, dt) && d.settle < SETTLE_MAX) return;
      }
      d.started = true;
      for (const o of this.decks) if (o !== d && o.started) this.fadeOut(o, d.fade);
    } else if (!d.el.paused || !d.launched) {
      d.wait += dt;
      // La vieja solo se retira si la nueva ha fallado de verdad (error o sin fuente): no dejar la música
      // equivocada sonando. Si solo va lenta, se espera a que suene sin hueco (carga 10 s: -40 dB -> 0 dB).
      const failed = d.el.error != null || d.el.networkState === 3;
      if (failed && d.wait > LOAD_TIMEOUT) for (const o of this.decks) if (o !== d && o.started && o.target > 0) this.fadeOut(o, XFADE);
    }
  }
  /**
   * Cuadra en silencio la capa nueva con la que lleva el compás: mide el desfase y salta una vez, contando lo que
   * tarda el propio salto. (Variar la velocidad no sirve: el reloj del navegador se descuadra y quedaban 30-60 ms.)
   */
  private align(d: Deck, dt: number): boolean {
    if ((d.hold += dt) < CLOCK_HOLD) return false;
    const own = d.lead!.el.currentTime - d.cue! + d.pos, err = own - d.el.currentTime;
    if (!d.measured) { d.measured = true; this.lag = Math.max(0, Math.min(0.2, this.lag + err)); }
    if (Math.abs(err) < 0.015) return true;
    d.skip += err; d.hold = 0;
    try { d.el.currentTime = own + d.skip; } catch { return true; }
    return false;
  }
  /** Retira una pista: la copia se guarda para la próxima entrada (o se suelta si ya hay otra esperando). */
  private retire(d: Deck) {
    d.el.pause(); d.el.volume = 0;
    if (this.pool.has(d.id)) { d.el.src = ""; return; }
    try { d.el.currentTime = 0; } catch { /* sin metadatos: ya está al principio */ }
    this.pool.set(d.id, d.el);
  }
  /** Deja una copia de `id` descargándose para la próxima entrada (bucle o cambio de capa). */
  private warm(id: string) {
    if (typeof Audio === "undefined" || this.pool.has(id)) return;
    const el = new Audio(this.base + id + ".ogg"); el.preload = "auto"; el.volume = 0;
    this.pool.set(id, el);
  }
  /** Precarga las pistas que pueden sonar en los próximos segundos (hermanas de capa, jefe y siguiente del hall). */
  private warmSoon(id: string) {
    const g = layerGroup(id);
    const next = g === "raid" ? ["i1", "i2", "i3", "j1"] : g === "procnet" ? ["p1", "p2", "p3", "p4", "j1"] : g === "boss" ? ["j1", "j2"]
      : g === "defense" ? ["d1", "d2"] : id === "l1" ? ["i1", "i2", "p1", "p2", "d1"] : id === "ambient-03" || id === "h1" ? HALL_PLAYLIST : [];
    for (const t of next) this.warm(t);
    this.warm(id); // copia para el siguiente bucle
  }
  private addDeck(id: string, lead: Deck | null, sync: boolean, unit: "beat" | "bar", fade: number): Deck | null {
    if (typeof Audio === "undefined") return null;
    const el = this.pool.get(id) ?? new Audio(this.base + id + ".ogg");
    this.pool.delete(id);
    el.preload = "auto"; el.volume = 0;
    const d: Deck = { id, el, vol: 0, target: 1, rate: fade, fade, looped: false, started: false, lead, sync, unit, launched: false, wait: 0, settle: 0, hold: 0, skip: 0, measured: false, cue: null, pos: 0 };
    this.decks.push(d);
    // Si el fichero llega justo en el pulso, entra ya; si no, update() lo lanza en el siguiente.
    if (lead && el.readyState < 1) el.addEventListener("loadedmetadata", () => {
      if (d.launched || !this.decks.includes(d) || !d.lead || d.lead.el.paused || d.cue !== null) return;
      this.cueUp(d, 0);
      if (d.cue! - d.lead.el.currentTime < 0.01) this.launch(d); else d.cue = null;
    }, { once: true });
    return d;
  }
  private launch(d: Deck) { d.launched = true; this.play(d.el); }
  /** Respeta el bloqueo de autoplay del navegador; si se rechaza, el gesto del jugador lo reintenta. */
  private play(el: HTMLAudioElement) {
    if (typeof navigator !== "undefined" && "userActivation" in navigator &&
      !(navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive && !this.unlocked) return;
    void el.play().catch(() => undefined);
  }
}
