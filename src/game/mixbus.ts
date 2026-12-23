// Mezcla del juego: reparte lo que suena en buses y aplica dos cosas que antes no había, la reverberación de la sala y
// la atenuación del ambiente cuando hay disparos o avisos. Se construye sobre cualquier BaseAudioContext, así que las
// medidas (OfflineAudioContext) usan exactamente el mismo grafo que la partida.
//
//   efectos ──┬──────────────────────────────► salida
//             ├─► sala (0-2 convoluciones) ──► salida
//             └─► detector ─┐
//   avisos ───┬─────────────│────────────────► salida      (los avisos van secos: nítidos en cualquier sala)
//             └─► detector ─│──────┐
//   enemigos ──────► atenuador ─► atenuador ─► salida y sala (pasos, motores y voces: foesound.ts)
//   ambiente ──────► atenuador ─► atenuador ─► salida (y los sucesos, también a la sala)
import { spaceKey, wetDb, type Space } from "./acoustics";
import { renderJob, toBuffer, type RenderQueue } from "./ambrender";

/**
 * Atenuación del ambiente: dos detectores en serie, uno para efectos y otro para avisos. Cada uno rectifica su señal
 * (con ganancia `drive` y tope `clip`), la suaviza con una media móvil (`tau` s) y resta hasta `depth` dB entre `lo` y
 * `hi`. El tope alto frente a `hi` hace que baje en milisegundos, aguante un poco y vuelva despacio, sin bombeo.
 */
export interface DuckSpec { depth: number; /** Lo que baja a los sucesos sueltos, si no es lo mismo que a las camas. */ events?: number; drive: number; clip: number; lo: number; hi: number }
export const DUCK_TAU = 0.15;
/** Lo que se apartan pasos, motores y voces de los enemigos (foesound.ts) mientras hay disparos o avisos (dB). */
export const FOE_DUCK = { sfx: 4, cue: 14 } as const;
export const DUCK: { sfx: DuckSpec; cue: DuckSpec } = {
  /** Pasos y casquillos se quedan por debajo de `lo`; cualquier disparo, también el silenciado, pasa de `hi`. */
  sfx: { depth: 12, drive: 1, clip: 0.35, lo: 0.02, hi: 0.05 },
  /** Los avisos suenan flojos y duran 35-60 ms: el detector los satura para reaccionar igual a todos. Un suceso a 5 m
   * suena más que un aviso, así que mientras dura el aviso casi desaparece. */
  cue: { depth: 18, events: 34, drive: 60, clip: 1, lo: 0.02, hi: 0.07 },
};
/** Ganancia que resta el atenuador para un nivel del detector (0 = nada … 1−10^(−depth/20)). Suave en decibelios. */
export function duckAmount(level: number, d: DuckSpec = DUCK.sfx): number {
  const k = Math.min(1, Math.max(0, Math.log(Math.max(1e-6, level) / d.lo) / Math.log(d.hi / d.lo)));
  return 1 - Math.pow(10, (-d.depth * k) / 20);
}
/** Segundos de cruce al cambiar de sala. */
export const ROOM_FADE = 0.7;

/** Reverberación de la sala: una convolución, y dos solo mientras se cruza de una sala a otra. */
export class RoomReverb {
  readonly input: GainNode;
  private hp: BiquadFilterNode; private cur: { key: string; conv: ConvolverNode; send: GainNode; ret: GainNode; off?: number } | null = null;
  private old: NonNullable<RoomReverb["cur"]>[] = [];
  private cache = new Map<string, AudioBuffer>();
  constructor(private a: BaseAudioContext, private dest: AudioNode, private queue: RenderQueue | null = null) {
    this.input = a.createGain(); this.hp = a.createBiquadFilter(); this.hp.type = "highpass"; this.hp.frequency.value = 130; this.hp.Q.value = 0.6;
    this.input.connect(this.hp);
  }
  get key() { return this.cur?.key ?? null; }
  /** Convoluciones conectadas ahora mismo (1; 2 durante un cruce; 0 sin sala). */
  get active() { return (this.cur ? 1 : 0) + this.old.length; }
  get cached() { return this.cache.size; }
  /**
   * Respuesta de una sala: se calcula una vez (al cargar el nivel se piden todas) y se guarda. null si aún está en la
   * cola de cálculo.
   */
  prepare(s: Space): AudioBuffer | null {
    const key = spaceKey(s), b = this.cache.get(key), sr = this.a.sampleRate;
    if (b) { this.cache.delete(key); this.cache.set(key, b); return b; } // (la usada pasa al final: se tira la más vieja)
    const keep = (x: AudioBuffer) => { this.cache.set(key, x); if (this.cache.size > 14) this.cache.delete(this.cache.keys().next().value!); return x; };
    if (!this.queue) return keep(toBuffer(this.a, renderJob({ kind: "ir", space: s, sr })));
    this.queue.ask("ir:" + key, { kind: "ir", space: s, sr }, (r) => keep(toBuffer(this.a, r)));
    return null;
  }
  /** Pasa a la sala `s` (null = sin reverberación) con un cruce. No hace nada si ya suena esa. */
  setRoom(s: Space | null, fade = ROOM_FADE) {
    const key = s ? spaceKey(s) : null; this.sweep();
    if (key === this.key) return;
    const ir = s ? this.prepare(s) : null; if (s && !ir) return; // (aún se está calculando: sigue la sala de antes)
    const a = this.a, t = a.currentTime;
    if (this.cur) {
      const o = this.cur; this.cur = null; o.off = t + fade; this.old.push(o);
      o.ret.gain.cancelScheduledValues(t); o.ret.gain.setValueAtTime(o.ret.gain.value, t); o.ret.gain.linearRampToValueAtTime(0, t + fade);
      while (this.old.length > 1) this.drop(this.old.shift()!); // (nunca más de dos a la vez)
    }
    if (!s || !key || !ir) return;
    const conv = a.createConvolver(), send = a.createGain(), ret = a.createGain();
    conv.normalize = false; conv.buffer = ir;
    ret.gain.setValueAtTime(0, t); ret.gain.linearRampToValueAtTime(Math.pow(10, wetDb(s) / 20), t + fade);
    this.hp.connect(send); send.connect(conv); conv.connect(ret); ret.connect(this.dest);
    this.cur = { key, conv, send, ret };
  }
  /** Suelta las convoluciones que ya han terminado su fundido. */
  sweep() { const t = this.a.currentTime; this.old = this.old.filter((o) => { if ((o.off ?? 0) > t) return true; this.drop(o); return false; }); }
  private drop(o: { conv: ConvolverNode; send: GainNode; ret: GainNode }) { try { this.hp.disconnect(o.send); } catch { /* ya suelto */ } o.send.disconnect(); o.conv.disconnect(); o.ret.disconnect(); o.conv.buffer = null; }
}

export interface Mix {
  /** Efectos del mundo (disparos, pasos, explosiones): llevan sala. */ sfx: GainNode;
  /** Avisos e interfaz: secos, y bajan el ambiente. */ cue: GainNode;
  /** Camas del ambiente. */ bed: GainNode; /** Sucesos del ambiente (también van a la sala). */ events: GainNode;
  /** Pasos, motores y voces de los enemigos: con sala; se apartan con disparos y avisos y no mueven el ambiente. */ foe: GainNode;
  room: RoomReverb;
}
export function buildMix(a: BaseAudioContext, dest: AudioNode, queue: RenderQueue | null = null): Mix {
  const g = (v = 1) => { const n = a.createGain(); n.gain.value = v; return n; };
  const sfx = g(), cue = g(), bed = g(), events = g(), foe = g(), duckFoe = [g(), g()], duckBed = [g(), g()], duckEv = [g(), g()], room = new RoomReverb(a, dest, queue);
  sfx.connect(dest); cue.connect(dest); sfx.connect(room.input);
  bed.connect(duckBed[0]).connect(duckBed[1]).connect(dest); events.connect(duckEv[0]).connect(duckEv[1]); duckEv[1].connect(dest); duckEv[1].connect(room.input);
  foe.connect(duckFoe[0]).connect(duckFoe[1]); duckFoe[1].connect(dest); duckFoe[1].connect(room.input);
  const N = 4097, shaper = (f: (x: number) => number) => { const c = new Float32Array(N), w = a.createWaveShaper(); for (let i = 0; i < N; i++) c[i] = f((i / (N - 1)) * 2 - 1); w.curve = c; return w; };
  ([[sfx, DUCK.sfx], [cue, DUCK.cue]] as [GainNode, DuckSpec][]).forEach(([from, d], i) => {
    const mono = g(d.drive), k = Math.exp(-1 / (DUCK_TAU * a.sampleRate)), avg = a.createIIRFilter([1 - k], [1, -k]), abs = shaper((x) => Math.min(d.clip, Math.abs(x))), law = shaper((x) => -duckAmount(x, d)), lawEv = d.events ? shaper((x) => -duckAmount(x, { ...d, depth: d.events! })) : law;
    mono.channelCount = 1; mono.channelCountMode = "explicit";
    from.connect(mono).connect(abs).connect(avg).connect(law); if (lawEv !== law) avg.connect(lawEv);
    law.connect(duckBed[i].gain); lawEv.connect(duckEv[i].gain);
    avg.connect(shaper((x) => -duckAmount(x, { ...d, depth: i ? FOE_DUCK.cue : FOE_DUCK.sfx }))).connect(duckFoe[i].gain);
  });
  return { sfx, cue, bed, events, foe, room };
}
