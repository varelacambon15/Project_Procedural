// Avisos sonoros de los ataques enemigos: se calculan una vez (audio procedural, sin archivos) y suenan en el sitio del
// que atacan. Cada sonido sube hacia el momento del golpe, así se oye CUÁNDO llega además de por dónde.
import { audio, playSampleAt, type Quat, type SampleHandle, type Vec3 } from "./audio";

/** melee: brazo que coge impulso · shot: arma que se encara · charge: robot que carga · beam: láser del francotirador ·
 *  fall: bomba, misil o granada que cae · beep: kamikaze que se acerca o mina que se arma. */
export type WarnKind = "melee" | "shot" | "charge" | "beam" | "fall" | "beep";

export const WARN_SFX = {
  /** A la vez, como mucho; con todas ocupadas, solo entra uno más cercano que el más lejano. */ voices: 5,
  /** Separación mínima entre dos avisos del mismo tipo (s): un pelotón no suena como una ametralladora. */ gap: 0.09,
  /** Más lejos no suenan (m); el láser y lo que cae avisan siempre. */ far: 32,
  gain: { melee: 0.42, shot: 0.26, charge: 0.36, beam: 0.24, fall: 0.4, beep: 0.24 } as Record<WarnKind, number>,
};

/** Onda del aviso (mono, pico 0,9), de `dur` segundos. Determinista: sirve para medirla en los tests. */
export function renderWarn(kind: WarnKind, dur: number, heavy: boolean, sr = 48000): Float32Array {
  const n = Math.max(1, Math.round(dur * sr)), o = new Float32Array(n);
  let ph = 0, ph2 = 0, lp = 0, bp = 0, bv = 0, seed = 7 + kind.length * 31 + (heavy ? 97 : 0);
  const noise = () => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return seed / 2147483648; };
  for (let i = 0; i < n; i++) {
    const t = i / sr, k = i / n, end = Math.min(1, (n - i) / (0.012 * sr)), ini = Math.min(1, i / (0.006 * sr));
    let s = 0;
    if (kind === "melee") { // aire desplazado (banda que sube) y un gruñido grave de esfuerzo si pega fuerte
      const fc = (heavy ? 160 : 320) * Math.pow(heavy ? 5 : 4.5, k), f = 2 * Math.sin(Math.PI * fc / sr);
      bv += f * (noise() - bp - 0.45 * bv); bp += f * bv; s = bp * 0.9 * k * k;
      ph += (heavy ? 62 + 38 * k : 120 + 40 * k) / sr; const saw = 2 * (ph % 1) - 1; lp += 0.06 * (saw - lp); s += lp * (heavy ? 0.9 : 0.25) * Math.sin(Math.PI * Math.min(1, k * 1.15));
    } else if (kind === "shot") { // seguro que se quita (dos chasquidos metálicos) y tensión corta que sube
      const click = (at: number, f: number) => { const u = t - at; return u < 0 || u > 0.05 ? 0 : Math.exp(-u * 130) * (Math.sin(6.283 * f * u) + 0.6 * Math.sin(6.283 * f * 2.76 * u) + 0.5 * noise()); };
      ph += (heavy ? 420 + 520 * k * k : 640 + 760 * k * k) / sr; s = click(0.004, 1900) + 0.8 * click(0.075, 2600) + 0.22 * k * Math.sin(6.283 * ph);
    } else if (kind === "charge") { // bobina que carga: dos sierras desafinadas, filtro que se abre y trémolo que acelera
      const f = (heavy ? 95 : 190) * Math.pow(heavy ? 3.4 : 4, k * k); ph += f / sr; ph2 += f * 1.008 / sr;
      const x = 2 * (ph % 1) - 1 + 2 * (ph2 % 1) - 1, c = Math.min(0.9, 0.03 + 0.4 * k * k); lp += c * (x - lp);
      s = lp * (0.25 + 0.75 * k) * (0.72 + 0.28 * Math.sin(6.283 * (14 * t + 16 * t * t / Math.max(0.2, dur))));
    } else if (kind === "beam") { // tono fino que late cada vez más deprisa hasta fundirse
      const rate = 6 * t + 9 * t * t / dur; ph += (1750 + 260 * k) / sr;
      s = Math.sin(6.283 * ph) * (0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.cos(6.283 * rate), 3)) * (0.35 + 0.65 * k);
    } else if (kind === "fall") { // silbido que baja y se acerca, con el aire que arrastra
      const f = 1650 * Math.pow(0.3, k); ph += f * (1 + 0.012 * Math.sin(6.283 * 7 * t)) / sr; const fc = 2 * Math.sin(Math.PI * f * 0.8 / sr);
      bv += fc * (noise() - bp - 0.6 * bv); bp += fc * bv; s = (0.6 * Math.sin(6.283 * ph) + 0.12 * Math.sin(12.566 * ph) + 0.5 * bp) * (0.12 + 0.88 * k * k);
    } else { ph += 1180 / sr; s = (Math.sin(6.283 * ph) + 0.35 * Math.sin(18.85 * ph)) * Math.min(1, (1 - k) * 3); }
    o[i] = s * ini * end;
  }
  let pk = 0; for (const v of o) pk = Math.max(pk, Math.abs(v)); if (pk > 0) for (let i = 0; i < n; i++) o[i] *= 0.9 / pk;
  return o;
}

/** ¿Suena este aviso? Reparte las voces: respeta la separación por tipo y da paso al más cercano. Devuelve la voz que hay que cortar (−1: ninguna) o null si no suena. */
export function pickVoice(now: number, kind: WarnKind, dist: number, busy: readonly { until: number; dist: number }[], last: number): number | null {
  if (now - last < WARN_SFX.gap && kind !== "beam" && kind !== "fall") return null;
  if (dist > WARN_SFX.far && kind !== "beam" && kind !== "fall") return null;
  const live = busy.filter((b) => b.until > now); if (live.length < WARN_SFX.voices) return -1;
  let w = -1; busy.forEach((b, i) => { if (b.until > now && (w < 0 || b.dist > busy[w].dist)) w = i; });
  return w >= 0 && busy[w].dist > dist ? w : null;
}

/** Reproductor: guarda las ondas ya calculadas (duración redondeada a 50 ms) y las voces en marcha. */
export class WarnSounds {
  private cache = new Map<string, AudioBuffer>(); private voices: { until: number; dist: number; h: SampleHandle }[] = []; private last: Partial<Record<WarnKind, number>> = {};
  /** `dur`: segundos hasta el golpe; en `beep`, cercanía 0..1 (sube el tono). */
  play(kind: WarnKind, at: Vec3, dur: number, heavy: boolean, ear: Vec3, quat: Quat) {
    try {
      const a = audio(), now = a.currentTime, dist = Math.hypot(at.x - ear.x, at.y - ear.y, at.z - ear.z), beep = kind === "beep", len = beep ? 0.09 : Math.max(0.1, Math.min(1.6, Math.round(dur * 20) / 20));
      this.voices = this.voices.filter((v) => v.until > now);
      const w = pickVoice(now, kind, dist, this.voices, this.last[kind] ?? -9); if (w === null) return;
      if (w >= 0) { const v = this.voices[w]; v.h.g.gain.cancelScheduledValues(now); v.h.g.gain.setTargetAtTime(0, now, 0.015); v.h.src.stop(now + 0.08); this.voices.splice(w, 1); }
      const key = `${kind}:${len}:${heavy}`; let b = this.cache.get(key);
      if (!b) { const x = renderWarn(kind, len, heavy, a.sampleRate); b = a.createBuffer(1, x.length, a.sampleRate); b.copyToChannel(x, 0); this.cache.set(key, b); }
      const h = playSampleAt(b, WARN_SFX.gain[kind] * (heavy ? 1.15 : 1), at, ear, quat, { rate: beep ? 1 + 0.5 * dur : 1, fadeIn: 0.003, rolloff: 0.55 }); if (!h) return;
      this.last[kind] = now; this.voices.push({ until: now + len, dist, h });
    } catch { /* sin audio disponible */ }
  }
}
