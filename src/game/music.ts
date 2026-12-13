// Director de música (02/12): elige la pista según el sitio, el modo y la intensidad del combate, y la cruza con
// fundidos. Las capas de un mismo modo (exploración / alerta / combate) comparten tempo y tonalidad, así que al
// cambiar de capa la nueva entra en el mismo punto del compás. Pistas en assets/music (ver tools/musica/PROMPTS.md).
import { onSettings, settings } from "./settings";

export type MusicScene = "title" | "loading" | "hall" | "range" | "command" | "raid" | "procnet" | "procnet5" | "boss" | "defense" | "shaft" | "silent";
/** 0 = exploración, 1 = alerta (hay enemigos), 2 = combate. */
export type Intensity = 0 | 1 | 2;
export interface MusicCtx { scene: MusicScene; intensity: Intensity; bossPhase?: 1 | 2; wave?: boolean; /** SHAFT//: la cabina viaja (calma). */ travel?: boolean }

/** Pistas del hall: se alternan (la de siempre y la nueva) en vez de repetir una sola. */
export const HALL_PLAYLIST = ["ambient-03", "h1"] as const;
export const STINGS = { levelUp: "e1", victory: "e2", defeat: "e3", legendary: "e4", levelDone: "e5" } as const;
export type StingId = keyof typeof STINGS;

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
    case "shaft": return c.travel ? "s1" : ["i1", "i2", "i3"][i]; // (calma en el viaje; en la planta, las capas de la incursión)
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

type Meta = Record<string, { dur: number; loopEnd: number }>;
interface Deck { id: string; el: HTMLAudioElement; vol: number; target: number; rate: number; looped: boolean; started: boolean }

const XFADE = 2.5;       // fundido al cambiar de pista o al cerrar el bucle (s)
const LAYER_XFADE = 1.2; // fundido entre capas del mismo modo (s)

export class MusicDirector {
  private decks: Deck[] = [];
  private meta: Meta = {};
  private want: string | null = null;
  private hallIdx = 0;
  private duck = 1; private duckT = 0;
  private muted = false;
  private unlocked = false;
  /** Copias ya descargándose de pistas que pueden tocar pronto: al entrar no empiezan a cargar en ese momento. */
  private pool = new Map<string, HTMLAudioElement>();
  constructor(private readonly base = "./music/") {
    if (typeof fetch !== "undefined") void fetch(this.base + "musica.json").then((r) => (r.ok ? r.json() : {})).then((m: Meta) => { this.meta = m; }).catch(() => undefined);
    // Precarga: las dos primeras pistas (título y carga) se piden ya, antes del primer gesto.
    this.warm("t1"); this.warm("l1");
    if (typeof addEventListener !== "undefined") {
      const go = () => { this.unlocked = true; for (const d of this.decks) if (d.el.paused && !this.muted) void d.el.play().catch(() => undefined); };
      for (const ev of ["pointerdown", "keydown", "gamepadconnected"]) addEventListener(ev, go);
    }
    onSettings(() => this.applyVolumes());
  }
  /** La radio del hall sustituye a la música del hall (solo allí). */
  setRadio(on: boolean) { this.muted = on; }
  /** Fija la situación de este fotograma y avanza fundidos y bucles. */
  update(dt: number, c: MusicCtx) {
    let id = pickTrack(c);
    if (id === "hall") id = this.muted ? null : HALL_PLAYLIST[this.hallIdx % HALL_PLAYLIST.length];
    if (id !== this.want) this.switchTo(id);
    // Bucles: antes del final (o del fundido que traiga la pista) entra otra copia desde el principio
    const cur = this.decks.find((d) => d.target > 0 && d.started);
    if (cur && !cur.looped && isFinite(cur.el.duration) && cur.el.duration > 0) {
      const end = Math.min(this.meta[cur.id]?.loopEnd ?? cur.el.duration, cur.el.duration);
      if (cur.el.currentTime >= end - XFADE) {
        cur.looped = true;
        if (c.scene === "hall" && HALL_PLAYLIST.includes(cur.id as (typeof HALL_PLAYLIST)[number])) {
          this.hallIdx++; this.want = null; // siguiente de la lista
        } else { this.fadeOut(cur, XFADE); this.addDeck(cur.id, 0, XFADE); this.warm(cur.id); }
      }
    }
    if (this.duckT > 0) { this.duckT -= dt; if (this.duckT <= 0) this.duck = 1; }
    for (const d of this.decks) {
      // La entrada solo avanza cuando el archivo ya está sonando: si el fundido corre mientras carga (o mientras
      // el navegador aún bloquea el autoplay), la pista aparecía de golpe a volumen pleno ("entra cortada").
      if (!d.started) {
        if (d.el.paused || d.el.readyState < 2) continue;
        d.started = true;
      }
      const step = dt / Math.max(0.05, d.rate);
      d.vol = d.vol < d.target ? Math.min(d.target, d.vol + step) : Math.max(d.target, d.vol - step);
    }
    this.decks = this.decks.filter((d) => { if (d.vol <= 0 && d.target === 0) { d.el.pause(); d.el.src = ""; return false; } return true; });
    this.applyVolumes();
  }
  /** Momento corto (subir de nivel, victoria…): suena encima y baja la música mientras dura. */
  sting(which: StingId) {
    if (typeof Audio === "undefined") return;
    const a = new Audio(this.base + STINGS[which] + ".ogg");
    a.volume = this.level(); void a.play().catch(() => undefined);
    this.duck = 0.35; this.duckT = this.meta[STINGS[which]]?.dur ?? 8;
  }
  /** Pista que suena ahora (para pruebas). */
  get current(): string | null { return this.decks.find((d) => d.target > 0)?.id ?? null; }

  private level() { return Math.max(0, Math.min(1, settings.volume * settings.music)); }
  private applyVolumes() { const k = this.level() * this.duck; for (const d of this.decks) d.el.volume = Math.max(0, Math.min(1, d.vol * k)); }
  private fadeOut(d: Deck, s: number) { d.target = 0; d.rate = s; }
  private switchTo(id: string | null) {
    const prev = this.decks.find((d) => d.target > 0 && d.started) ?? this.decks.find((d) => d.target > 0);
    this.want = id;
    const same = prev && id && layerGroup(prev.id) !== null && layerGroup(prev.id) === layerGroup(id);
    const fade = same ? LAYER_XFADE : XFADE;
    for (const d of this.decks) this.fadeOut(d, fade);
    if (!id) return;
    // Capa del mismo modo: entra en el mismo punto para no romper el compás. El punto se lee cuando la capa nueva
    // ya tiene metadatos (no al pedirla), para que el tiempo de carga no la desfase.
    const at = same && prev ? () => prev.el.currentTime : 0;
    this.addDeck(id, at, fade);
    this.warmSoon(id);
  }
  /** Deja una copia de `id` descargándose para la próxima entrada (bucle o cambio de capa). */
  private warm(id: string) {
    if (typeof Audio === "undefined" || this.pool.has(id)) return;
    const el = new Audio(this.base + id + ".ogg"); el.preload = "auto"; el.volume = 0;
    this.pool.set(id, el);
  }
  /** Precarga las pistas que pueden sonar en los próximos segundos (hermanas de capa y siguiente del hall). */
  private warmSoon(id: string) {
    const g = layerGroup(id);
    if (g === "raid") ["i1", "i2", "i3"].forEach((t) => this.warm(t));
    else if (g === "procnet") ["p1", "p2", "p3", "p4"].forEach((t) => this.warm(t));
    else if (g === "boss") ["j1", "j2"].forEach((t) => this.warm(t));
    else if (g === "defense") ["d1", "d2"].forEach((t) => this.warm(t));
    else if (id.startsWith("ambient-") || id === "h1") HALL_PLAYLIST.forEach((t) => this.warm(t));
    this.warm(id); // copia para el siguiente bucle
  }
  private addDeck(id: string, at: number | (() => number), fade: number) {
    if (typeof Audio === "undefined") return;
    const el = this.pool.get(id) ?? new Audio(this.base + id + ".ogg");
    this.pool.delete(id);
    el.preload = "auto"; el.volume = 0;
    const d: Deck = { id, el, vol: 0, target: 1, rate: fade, looped: false, started: false };
    this.decks.push(d);
    const start = () => {
      // Capa sincronizada: fija el punto justo antes de sonar (si no, el seek tras el play sonaba a salto).
      const t = typeof at === "function" ? at() : at;
      if (t > 0) {
        try { el.currentTime = Math.min(t, Math.max(0, (isFinite(el.duration) ? el.duration : t) - XFADE * 2)); }
        catch { /* aún sin metadatos: se queda desde el principio */ }
      }
      this.play(el);
    };
    if (typeof at === "number" && at <= 0) start();
    else if (el.readyState >= 1) start();
    else el.addEventListener("loadedmetadata", start, { once: true });
  }
  /** Respeta el bloqueo de autoplay del navegador; si se rechaza, el gesto del jugador lo reintenta. */
  private play(el: HTMLAudioElement) {
    if (typeof navigator !== "undefined" && "userActivation" in navigator &&
      !(navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive && !this.unlocked) return;
    void el.play().catch(() => undefined);
  }
}
