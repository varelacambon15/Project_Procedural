// El sonido de los efectos: cada cosa que dibuja animefx.ts avisa por `AnimeFx.oye` y aquí se decide qué suena, dónde y
// a qué volumen. Un compresor propio pega las capas entre sí; el reparto evita que veinte estallidos a la vez sean ruido:
// tope de voces, separación mínima por sonido y «el grande tapa al pequeño» (una explosión no suena además a chispas).
import type { Mix } from "./mixbus";
import { toBuffer, type RenderQueue } from "./ambrender";
import { FX_IDS, FX_SR, renderFx, variantes, type FxBucle, type FxSoundId } from "./fxsynth";

export interface P3 { x: number; y: number; z: number }
export interface Oido { pos: P3; quat: { x: number; y: number; z: number; w: number } }
/** Volumen a un paso, importancia (la mayor manda) y separación mínima entre dos iguales (s). */
export const FX_MEZCLA: Record<Exclude<FxSoundId, FxBucle>, { g: number; peso: number; cada: number }> = {
  plasmaGrande: { g: 0.95, peso: 9, cada: 0.1 }, boomGrande: { g: 0.95, peso: 9, cada: 0.1 }, trueno: { g: 0.85, peso: 8, cada: 0.07 }, plasma: { g: 0.72, peso: 7, cada: 0.05 }, boom: { g: 0.72, peso: 7, cada: 0.05 },
  onda: { g: 0.8, peso: 7, cada: 0.12 }, haz: { g: 0.7, peso: 6, cada: 0.09 }, hielo: { g: 0.6, peso: 6, cada: 0.08 }, succion: { g: 0.6, peso: 6, cada: 0.3 }, tiempoPara: { g: 1, peso: 10, cada: 0.5 }, tiempoSigue: { g: 0.85, peso: 10, cada: 0.5 }, pulso: { g: 0.5, peso: 4, cada: 0.12 }, rayo: { g: 0.5, peso: 4, cada: 0.05 }, chispa: { g: 0.3, peso: 2, cada: 0.045 },
  canon: { g: 0.6, peso: 5, cada: 0.04 }, placa: { g: 0.6, peso: 6, cada: 0.05 }, pisada: { g: 0.75, peso: 5, cada: 0.15 },
};
export const FX_VOL_BUCLE: Record<FxBucle, number> = { carga: 0.3, zumbido: 0.2, chorro: 0.42, vortice: 0.42, fuego: 0.26, roce: 0.34, rotores: 0.24, motorcito: 0.24, servo: 0.16, sierra: 0.5 };
export const FX_VOCES = 14;
/** Se calculan antes que el ambiente: son los que pueden sonar nada más empezar. */ const PRIMERO = new Set<FxSoundId>(["boom", "boomGrande", "plasma", "rayo", "chispa"]);
/** Cuánto tapa un sonido a los más pequeños que salen con él, y hasta dónde. */
const TAPA_S = 0.16, TAPA_M = 7;

/** Lo que llega al oído: volumen por distancia, lado (−1 a 1) y brillo (Hz) que se come el aire. */
export function situar(p: P3, o: Oido): { gain: number; pan: number; brillo: number; dist: number } {
  const dx = p.x - o.pos.x, dy = p.y - o.pos.y, dz = p.z - o.pos.z, d = Math.hypot(dx, dy, dz), q = o.quat;
  // eje derecho del oyente
  const rx = 1 - 2 * (q.y * q.y + q.z * q.z), ry = 2 * (q.x * q.y + q.w * q.z), rz = 2 * (q.x * q.z - q.w * q.y);
  return { dist: d, gain: 1 / (1 + Math.pow(d / 9, 1.5)), pan: d < 0.01 ? 0 : ((dx * rx + dy * ry + dz * rz) / d) * 0.75 * Math.min(1, d / 3), brillo: Math.max(900, 19000 * Math.exp(-d / 26)) };
}

export class FxSounds {
  private banco = new Map<string, AudioBuffer>(); private bus: AudioNode; private oido: Oido = { pos: { x: 0, y: 0, z: 0 }, quat: { x: 0, y: 0, z: 0, w: 1 } };
  private ultimo = new Map<string, number>(); private vez = new Map<string, number>(); private vivas: { peso: number; fin: number; g: GainNode; s: AudioBufferSourceNode }[] = []; private grandes: { t: number; peso: number; p: P3 }[] = [];
  private bucles = new Map<FxBucle, { s: AudioBufferSourceNode; g: GainNode; pan: StereoPannerNode; f: BiquadFilterNode; quiere: number; rate: number; p: number; visto: number }>();
  private reloj = 0; private listo = false;
  constructor(private ctx: BaseAudioContext, mix: Mix, private cola: RenderQueue | null) {
    const c = ctx.createDynamicsCompressor(); c.threshold.value = -13; c.ratio.value = 4; c.knee.value = 8; c.attack.value = 0.004; c.release.value = 0.14; c.connect(mix.sfx); this.bus = c; // (4 ms de ataque: el chasquido pasa entero)
  }
  /** Calcula el banco en segundo plano (unos 7 MB). Se llama una vez; mientras no esté, el efecto sale callado. */
  preparar() {
    if (this.listo) return; this.listo = true;
    for (const id of FX_IDS) for (let v = 0; v < variantes(id); v++) {
      const key = `${id}:${v}`, pon = (b: AudioBuffer) => { this.banco.set(key, b); };
      if (this.cola) this.cola.ask(`fx:${key}`, { kind: "fx", id, v, sr: FX_SR }, (r) => pon(toBuffer(this.ctx, r)), PRIMERO.has(id)); else pon(toBuffer(this.ctx, { sr: FX_SR, ch: [renderFx(id, v)] }));
    }
  }
  /** ¿Suena? Devuelve false si lo tapa otro, si repite demasiado seguido o si no hay sitio. */
  suena(id: Exclude<FxSoundId, FxBucle>, p: P3, tam = 1, vol = 1): boolean {
    const m = FX_MEZCLA[id], t = this.ctx.currentTime, s = situar(p, this.oido), ganancia = m.g * vol * s.gain; if (ganancia < 0.012 || t - (this.ultimo.get(id) ?? -9) < m.cada) return false;
    this.grandes = this.grandes.filter((g) => t - g.t < TAPA_S); if (this.grandes.some((g) => g.peso > m.peso && Math.hypot(g.p.x - p.x, g.p.y - p.y, g.p.z - p.z) < TAPA_M)) return false;
    this.vivas = this.vivas.filter((v) => v.fin > t);
    if (this.vivas.length >= FX_VOCES) { const flojo = this.vivas.reduce((a, b) => (b.peso < a.peso || (b.peso === a.peso && b.fin < a.fin) ? b : a)); if (flojo.peso > m.peso) return false; this.corta(flojo, t); this.vivas.splice(this.vivas.indexOf(flojo), 1); }
    const n = this.vez.get(id) ?? 0, b = this.banco.get(`${id}:${n % variantes(id)}`); this.vez.set(id, n + 1); if (!b) return false;
    const rate = Math.max(0.62, Math.min(1.5, Math.pow(1 / Math.max(0.2, tam), 0.28))) * (0.95 + Math.random() * 0.1), src = this.ctx.createBufferSource(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter(), pan = this.ctx.createStereoPanner();
    src.buffer = b; src.playbackRate.value = rate; g.gain.value = ganancia; f.type = "lowpass"; f.frequency.value = s.brillo; pan.pan.value = s.pan;
    src.connect(f).connect(g).connect(pan).connect(this.bus); src.onended = () => pan.disconnect(); src.start(t + Math.min(0.12, s.dist / 340)); // (lo lejano llega un pelo después)
    this.ultimo.set(id, t); this.vivas.push({ peso: m.peso, fin: t + b.duration / rate, g, s: src }); if (m.peso >= 6) this.grandes.push({ t, peso: m.peso, p: { x: p.x, y: p.y, z: p.z } }); return true;
  }
  /** Bucle que dura mientras se siga llamando (cada fotograma). `k` 0–1: fuerza; sube también el tono. */
  sigue(id: FxBucle, p: P3, k: number, tono = 1) {
    const s = situar(p, this.oido), v = FX_VOL_BUCLE[id] * Math.min(1, k) * s.gain; let b = this.bucles.get(id); if (v < 0.006 && !b) return;
    if (!b) {
      const buf = this.banco.get(`${id}:0`); if (!buf) return; const c = this.ctx, src = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), pan = c.createStereoPanner();
      src.buffer = buf; src.loop = true; g.gain.value = 0; f.type = "lowpass"; src.connect(f).connect(g).connect(pan).connect(this.bus); src.start(0, Math.random() * buf.duration); b = { s: src, g, pan, f, quiere: 0, rate: 1, p: 0, visto: 0 }; this.bucles.set(id, b);
    }
    if (b.visto !== this.reloj || v > b.quiere) { b.quiere = v; b.rate = tono; b.p = s.pan; b.f.frequency.value = s.brillo; } b.visto = this.reloj; // (varios a la vez: manda el que más se oye)
  }
  update(oido: Oido) {
    this.oido = oido; const t = this.ctx.currentTime;
    for (const [id, b] of this.bucles) {
      const fuera = this.reloj - b.visto > 1; b.g.gain.setTargetAtTime(fuera ? 0 : b.quiere, t, fuera ? 0.07 : 0.04); b.s.playbackRate.setTargetAtTime(b.rate, t, 0.05); b.pan.pan.setTargetAtTime(b.p, t, 0.05);
      if (this.reloj - b.visto > 40) { try { b.s.stop(); } catch { /* ya parado */ } b.pan.disconnect(); this.bucles.delete(id); }
    }
    this.reloj++;
  }
  /** Pausa, menú o cambio de zona: los bucles callan (los golpes sueltos acaban solos). */
  stop() { const t = this.ctx.currentTime; for (const b of this.bucles.values()) { b.g.gain.setTargetAtTime(0, t, 0.04); try { b.s.stop(t + 0.25); } catch { /* ya parado */ } } this.bucles.clear(); }
  private corta(v: { g: GainNode; s: AudioBufferSourceNode }, t: number) { v.g.gain.setTargetAtTime(0, t, 0.012); try { v.s.stop(t + 0.06); } catch { /* ya parado */ } }
  get estado() { return { banco: this.banco.size, vivas: this.vivas.filter((v) => v.fin > this.ctx.currentTime).length, bucles: this.bucles.size }; }
}
export const TOTAL_FX = FX_IDS.reduce((n, id) => n + variantes(id), 0);
