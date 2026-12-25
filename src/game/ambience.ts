// Ambiente sonoro: hace sonar lo que describen ambdefs.ts (capas y sucesos por sitio) con las recetas de ambsynth.ts,
// dentro de la mezcla de mixbus.ts. Una instancia por contexto: la de la partida la crea audio.ts y las medidas montan
// la suya sobre un OfflineAudioContext. Todo nodo que crea se para y se suelta solo (ver `stats`).
import { AMBIENCES, ambOfTheme, bedMix, eventPool, gainOf, MOOD_PACE, pickEvent, placeEvent, reactionOf, STYLE_EVENTS, type AmbId, type AmbScene, type EventDef, type P3, type Reaction, type Role } from "./ambdefs";
import type { Space } from "./acoustics";
import { VARIANTS, type EventId, type TextureId } from "./ambsynth";
import { esMezcla, mezcla } from "./mezclas";
import { renderJob, toBuffer, type RenderQueue } from "./ambrender";
import type { Mix } from "./mixbus";

export interface Quat4 { x: number; y: number; z: number; w: number }
export interface Ear { pos: P3; quat: Quat4 }
/** Punto del mundo en el espacio del oyente (Web Audio escucha hacia −Z desde el origen). */
export function toEar(p: P3, e: Ear): P3 {
  const dx = p.x - e.pos.x, dy = p.y - e.pos.y, dz = p.z - e.pos.z, { x, y, z } = { x: -e.quat.x, y: -e.quat.y, z: -e.quat.z }, w = e.quat.w;
  const tx = 2 * (y * dz - z * dy), ty = 2 * (z * dx - x * dz), tz = 2 * (x * dy - y * dx);
  return { x: dx + w * tx + (y * tz - z * ty), y: dy + w * ty + (z * tx - x * tz), z: dz + w * tz + (x * ty - y * tx) };
}
/** Nivel de las camas y de los sucesos sobre sus referencias (dB): todo lo demás son diferencias. */
export const LEVELS = { bed: -18, event: -6 } as const;
/** Sucesos de las reacciones: hacen falta en cualquier sitio. */
const REACT: EventId[] = ["sacudida", "cierre", "apertura", "apagado", "compuerta", "frenada"];
const XFADE = 1.6, MAX_EVENTS = 5, ROLES: Role[] = ["aire", "maquina", "vida", "tension"];

interface Bed { id: AmbId; out: GainNode; tone: BiquadFilterNode; roles: Record<Role, GainNode>; sources: AudioScheduledSourceNode[]; nodes: AudioNode[] }
interface Live { src: AudioBufferSourceNode; pan: PannerNode; nodes: AudioNode[]; pos: P3 }

export class AmbientSound {
  private bed: Bed | null = null; private dying = new Set<Bed>(); private live = new Set<Live>();
  private tex = new Map<TextureId, AudioBuffer>(); private evs = new Map<string, AudioBuffer>();
  private scene: AmbScene | null = null; private ear: Ear = { pos: { x: 0, y: 0, z: 0 }, quat: { x: 0, y: 0, z: 0, w: 1 } };
  private nextT = 3; private last?: EventId; private mixKey = ""; private level = -1; private quiet = 0; private pool: EventDef[] = []; private poolKey = "";
  constructor(private a: BaseAudioContext, private mix: Mix, private rand: () => number = Math.random, private queue: RenderQueue | null = null) {}

  /** Lo que tiene vivo ahora: camas (la que suena y las que se apagan), sucesos y convoluciones. */
  stats() { return { beds: (this.bed ? 1 : 0) + this.dying.size, events: this.live.size, rooms: this.mix.room.active, textures: this.tex.size, buffers: this.evs.size, pending: this.queue?.pending ?? 0 }; }
  get current(): AmbId | null { return this.bed?.id ?? null; }

  /** Búfer ya calculado, o null si acaba de pedirse (sin cola se calcula aquí mismo). */
  private texture(id: TextureId): AudioBuffer | null {
    const b = this.tex.get(id); if (b) return b;
    if (this.queue) { this.queue.ask("tex:" + id, { kind: "tex", id }, (r) => this.tex.set(id, toBuffer(this.a, r))); return null; }
    const n = toBuffer(this.a, renderJob({ kind: "tex", id })); this.tex.set(id, n); return n;
  }
  private eventBuffer(id: EventId, v: number): AudioBuffer | null {
    const m = `suceso.${id}`; if (esMezcla(m)) return mezcla(m, this.rand);
    const key = `${id}#${v}`, b = this.evs.get(key), sr = this.a.sampleRate; if (b) return b;
    if (this.queue) { this.queue.ask("ev:" + key, { kind: "ev", id, v, sr }, (r) => this.evs.set(key, toBuffer(this.a, r)), false); return null; }
    const n = toBuffer(this.a, renderJob({ kind: "ev", id, v, sr })); this.evs.set(key, n); return n;
  }
  /** Pide las texturas de un sitio y dice si ya están todas. */
  private ready(id: AmbId) { return AMBIENCES[id].layers.map((l) => this.texture(l.tex)).every(Boolean); }
  /** Pide lo de un nivel durante su pantalla de carga: texturas del tema, respuestas de todas sus salas y sucesos. */
  prepare(theme: string, rooms: Space[]) {
    const id = ambOfTheme(theme); this.keepOnly(id); this.ready(id);
    for (const s of rooms) this.mix.room.prepare(s);
    this.enqueue(id);
  }
  private enqueue(id: AmbId, styles: readonly string[] = []) {
    if (!this.queue) return; // (sin cola, cada suceso se calcula al sonar por primera vez)
    this.queue.dropEvents();
    const ids = new Set<EventId>([...REACT, AMBIENCES[id].debris, ...eventPool(id, styles).map((e) => e.id)]);
    for (let v = 0; v < VARIANTS; v++) for (const e of ids) this.eventBuffer(e, v);
  }
  /** Suelta lo de otros sitios (cada tema ocupa unos megas): se quedan el actual y el que viene. */
  private keepOnly(id: AmbId) {
    const keep = new Set<AmbId>([id, ...(this.bed ? [this.bed.id] : [])]), tx = new Set<string>(), es = new Set<string>(REACT);
    for (const k of keep) { for (const l of AMBIENCES[k].layers) tx.add(l.tex); for (const e of eventPool(k, Object.keys(STYLE_EVENTS))) es.add(e.id); es.add(AMBIENCES[k].debris); }
    for (const k of this.tex.keys()) if (!tx.has(k)) this.tex.delete(k);
    for (const k of this.evs.keys()) if (!es.has(k.split("#")[0])) this.evs.delete(k);
  }

  private start(id: AmbId): Bed {
    const a = this.a, t = a.currentTime, def = AMBIENCES[id], out = a.createGain(), tone = a.createBiquadFilter(), nodes: AudioNode[] = [out, tone], sources: AudioScheduledSourceNode[] = [];
    out.gain.setValueAtTime(0, t); tone.type = "lowpass"; tone.Q.value = 0.5; tone.frequency.value = 7000; tone.connect(out); out.connect(this.mix.bed);
    const roles = {} as Record<Role, GainNode>; for (const r of ROLES) { const g = a.createGain(); g.gain.value = 0; g.connect(tone); roles[r] = g; nodes.push(g); }
    for (const l of def.layers) {
      const src = a.createBufferSource(), g = a.createGain(); const buf = this.tex.get(l.tex)!; src.buffer = buf; src.loop = true; src.playbackRate.value = l.rate ?? 1;
      const base = gainOf(l.db + (l.role === "tension" ? 0 : def.trim) + LEVELS.bed); g.gain.value = base; nodes.push(g); sources.push(src);
      let head: AudioNode = src;
      if (l.filter) { const f = a.createBiquadFilter(); f.type = l.filter.type; f.frequency.value = l.filter.f; f.Q.value = l.filter.q ?? 0.7; src.connect(f); head = f; nodes.push(f); if (l.lfo?.on === "filtro") this.lfo(l.lfo.hz, l.lfo.depth * 1200, f.detune, nodes, sources); }
      head.connect(g); g.connect(roles[l.role]); if (l.lfo?.on === "nivel") this.lfo(l.lfo.hz, l.lfo.depth * base, g.gain, nodes, sources);
      src.start(t, this.rand() * buf.duration);
    }
    return { id, out, tone, roles, sources, nodes };
  }
  private lfo(hz: number, depth: number, p: AudioParam, nodes: AudioNode[], sources: AudioScheduledSourceNode[]) {
    const o = this.a.createOscillator(), g = this.a.createGain(); o.frequency.value = hz; g.gain.value = depth; o.connect(g); g.connect(p); o.start(); nodes.push(g); sources.push(o);
  }
  private retire(b: Bed, fade: number) {
    const t = this.a.currentTime; this.dying.add(b);
    b.out.gain.cancelScheduledValues(t); b.out.gain.setValueAtTime(b.out.gain.value, t); b.out.gain.linearRampToValueAtTime(0, t + fade);
    let left = b.sources.length;
    for (const s of b.sources) { s.onended = () => { s.disconnect(); if (--left === 0) { for (const n of b.nodes) n.disconnect(); this.dying.delete(b); } }; s.stop(t + fade + 0.05); }
  }

  /** Escena de este momento (null = silencio). Cruza camas al cambiar de sitio y acomoda capas y sala al cambiar de sala. */
  set(s: AmbScene | null) {
    const a = this.a, t = a.currentTime, ramp = (p: AudioParam, v: number, tau: number) => { p.cancelScheduledValues(t); p.setTargetAtTime(v, t, tau); };
    this.scene = s;
    if (!s) { this.hush(); this.mix.room.setRoom(null); return; }
    // (en pausa un rato, las camas se paran del todo: ni suenan ni gastan)
    if (s.level === 0) { if (this.level !== 0) { this.level = 0; if (this.bed) ramp(this.bed.out.gain, 0, 0.08); this.cut(0.12); } return; }
    if (this.bed?.id !== s.id) {
      if (!this.ready(s.id)) { if (this.bed && this.level !== s.level) { this.level = s.level; ramp(this.bed.out.gain, s.level, 0.25); } return; } // (calculándose: sigue el sitio de antes)
      if (this.bed) this.retire(this.bed, XFADE);
      this.keepOnly(s.id);
      this.bed = this.start(s.id); this.mixKey = ""; this.level = -1; this.nextT = 1.5 + this.rand() * 2; this.enqueue(s.id);
    }
    if (this.level !== s.level) { ramp(this.bed.out.gain, s.level, this.level < 0 ? XFADE / 3 : 0.25); this.level = s.level; }
    const key = `${s.type}|${s.mood}|${s.space.w}|${s.space.d}|${s.space.h}`;
    if (key !== this.mixKey) {
      const m = bedMix(s.type, s.mood, s.space), first = !this.mixKey; this.mixKey = key;
      // (la tensión entra rápido y se va despacio)
      for (const r of ROLES) ramp(this.bed.roles[r].gain, gainOf(m.db[r]), first ? 0.05 : r === "tension" && s.mood !== "combate" ? 1.8 : 0.5);
      ramp(this.bed.tone.frequency, m.cutoff, first ? 0.05 : 0.4);
    }
    this.mix.room.setRoom(s.space);
  }
  private hush() { if (this.bed) { this.retire(this.bed, 0.6); this.bed = null; } this.mixKey = ""; this.level = -1; this.cut(0.3); }
  /** Corta los sucesos en curso (pausa, salida del nivel). */
  private cut(time: number) { const t = this.a.currentTime; for (const l of this.live) { const g = l.nodes[0] as GainNode; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, time / 3); try { l.src.stop(t + time); } catch { /* ya parado */ } } }
  /** Apaga todo (salir del nivel, pestaña oculta). La próxima escena lo vuelve a encender. */
  stop() { this.scene = null; this.hush(); this.mix.room.setRoom(null); }

  /** Un paso: mueve el oído, calcula lo pendiente y lanza el suceso que toque. */
  update(dt: number, ear: Ear) {
    this.ear = ear; const s = this.scene;
    this.mix.room.sweep();
    for (const l of this.live) this.aim(l);
    if (!s) return;
    if (s.level === 0) { this.quiet += dt; if (this.quiet > 4 && this.bed) { this.retire(this.bed, 0.05); this.bed = null; this.mixKey = ""; } return; }
    this.quiet = 0;
    if (s.level < 1 || (this.nextT -= dt) > 0) return;
    const def = AMBIENCES[s.id], [lo, hi] = def.every; this.nextT = (lo + this.rand() * (hi - lo)) * MOOD_PACE[s.mood];
    const pk = s.id + "|" + s.styles.join(); if (pk !== this.poolKey) { this.poolKey = pk; this.pool = eventPool(s.id, s.styles); this.enqueue(s.id, s.styles); }
    const e = pickEvent(this.pool, this.rand, this.last); if (!e) return; this.last = e.id;
    const at = placeEvent(e, ear.pos, s.center, s.space, this.rand, s.props);
    this.play(e.id, at, e.db ?? 0, { far: at.far });
  }
  private aim(l: Live) { const v = toEar(l.pos, this.ear), t = this.a.currentTime; l.pan.positionX.setTargetAtTime(v.x, t, 0.03); l.pan.positionY.setTargetAtTime(v.y, t, 0.03); l.pan.positionZ.setTargetAtTime(v.z, t, 0.03); }
  /** Suena un suceso en un punto del mundo. Devuelve false si ya hay demasiados. */
  play(id: EventId, pos: P3, db = 0, o: { at?: number; far?: boolean; variant?: number; force?: boolean } = {}): boolean {
    if (this.live.size >= MAX_EVENTS && !o.force) return false;
    const data = this.eventBuffer(id, o.variant ?? Math.floor(this.rand() * VARIANTS)) ?? this.eventBuffer(id, 0); if (!data) return false;
    const a = this.a, t = a.currentTime + (o.at ?? 0), src = a.createBufferSource(), g = a.createGain(), pan = a.createPanner(), nodes: AudioNode[] = [g, pan];
    src.buffer = data; src.playbackRate.value = 0.94 + this.rand() * 0.12;
    g.gain.value = gainOf(db + LEVELS.event);
    pan.panningModel = "equalpower"; pan.distanceModel = "inverse"; pan.refDistance = 3; pan.rolloffFactor = 0.6; pan.maxDistance = 80;
    const v = toEar(pos, this.ear); pan.positionX.value = v.x; pan.positionY.value = v.y; pan.positionZ.value = v.z;
    let head: AudioNode = src; if (o.far) { const f = a.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 1100; src.connect(f); head = f; nodes.push(f); }
    head.connect(g); g.connect(pan); pan.connect(this.mix.events);
    const l: Live = { src, pan, nodes, pos }; this.live.add(l);
    src.onended = () => { src.disconnect(); for (const n of nodes) n.disconnect(); this.live.delete(l); };
    src.start(t); return true;
  }
  /** La sala contesta a algo que ha pasado en `pos` (explosión, puerta, sala despejada). */
  react(kind: Reaction, pos: P3) {
    const s = this.scene; if (!s || s.level === 0) return;
    const d = Math.hypot(pos.x - this.ear.pos.x, pos.z - this.ear.pos.z), now = this.a.currentTime;
    if (kind === "explosion") { if (d > 40 || now - this.boomT < 0.6) return; this.boomT = now; } // (una cadena de explosiones no apila crujidos)
    for (const e of reactionOf(kind, s.id, d)) {
      // el crujido sale del techo de la sala, no del cráter
      const at = e.id === "sacudida" ? { x: s.center.x, y: this.ear.pos.y + Math.min(6, s.space.h), z: s.center.z } : pos;
      const k = Math.hypot(at.x - this.ear.pos.x, at.z - this.ear.pos.z), n = k > 14 ? 14 / k : 1;
      this.play(e.id, { x: this.ear.pos.x + (at.x - this.ear.pos.x) * n, y: at.y, z: this.ear.pos.z + (at.z - this.ear.pos.z) * n }, e.db, { at: e.at, force: true });
    }
  }
  private boomT = -9;
}
