// Sonidos de materiales (petición del usuario, 24/12: fuera los pitidos «de píxel»; «un poco más serios, puedes guiarte por
// juegos modernos»). Nada de notas de oscilador: cada sonido es un golpe sobre algo (plástico, chapa, cerrojo, vidrio) hecho
// con los modos propios de ese cuerpo —parciales no armónicos que se apagan cada uno a su ritmo—, el chasquido del contacto y,
// si pesa, un empujón grave. Lo continuo (energía, aire, motores) es ruido que resuena, no una onda pura.
// Las recetas son funciones puras que dan muestras; se calculan una vez y se guardan.

export interface Golpe {
  /** Cuándo (s). */ at?: number; /** Volumen. */ v: number;
  /** Modos del cuerpo: frecuencia (Hz), lo que tarda en apagarse (s) y peso. */ m: readonly (readonly [number, number, number])[];
  /** Chasquido del contacto: duración (s), paso bajo (Hz) y peso. */ c?: readonly [number, number, number];
  /** Peso grave: de qué frecuencia a cuál (Hz), duración (s) y peso. */ g?: readonly [number, number, number, number];
}
/** Suma los golpes en una pista mono (pico ≤ 1). `rnd` da la variación entre tomas. */
export function pinta(golpes: readonly Golpe[], sr: number, rnd: () => number): Float32Array {
  const fin = Math.max(...golpes.map((q) => (q.at ?? 0) + Math.max(q.c?.[0] ?? 0, q.g?.[2] ?? 0, ...q.m.map((x) => x[1] * 3.2)))) + 0.01;
  const out = new Float32Array(Math.ceil(fin * sr));
  for (const q of golpes) {
    const i0 = Math.floor((q.at ?? 0) * sr), n = out.length - i0;
    for (const [f, d, w] of q.m) {
      const f1 = f * (0.985 + 0.03 * rnd()), ph = rnd() * 6.283, w0 = (6.28318 * f1) / sr, k = Math.exp(-1 / (d * 0.45 * sr)); let e = q.v * w;
      for (let i = 0; i < n && e > 1e-5; i++, e *= k) out[i0 + i] += Math.sin(ph + w0 * i) * e * Math.min(1, i / 24);
    }
    if (q.c) { const [len, lp, w] = q.c, a = 1 - Math.exp((-6.28318 * lp) / sr), N = Math.floor(len * sr); let y = 0, z = 0; for (let i = 0; i < N && i < n; i++) { y += a * (rnd() * 2 - 1 - y); z += a * (y - z); const s = 1 - i / N; out[i0 + i] += z * s * s * s * w * q.v * 2.2; } }
    if (q.g) { const [f0, f1, len, w] = q.g, N = Math.floor(len * sr); let ph = 0; for (let i = 0; i < N && i < n; i++) { const x = i / N; ph += (6.28318 * f0 * Math.pow(f1 / f0, x)) / sr; const s = 1 - x; out[i0 + i] += Math.sin(ph) * s * s * w * q.v * Math.min(1, i / 60); } }
  }
  let p = 0; for (const s of out) p = Math.max(p, Math.abs(s)); if (p > 0.98) for (let i = 0; i < out.length; i++) out[i] *= 0.98 / p;
  return out;
}
/** Pieza de polímero (tecla, tapa): sorda y corta. */ const plastico = (at: number, v: number, k = 1): Golpe => ({ at, v, m: [[310 * k, 0.022, 0.5], [742 * k, 0.014, 0.34], [1390 * k, 0.007, 0.16]], c: [0.006, 3200, 0.8] });
/** Cerrojo o encaje de acero, apagado por lo que lo sujeta. */ const cerrojo = (at: number, v: number, k = 1): Golpe => ({ at, v, m: [[228 * k, 0.05, 0.42], [611 * k, 0.036, 0.36], [1187 * k, 0.026, 0.24], [2140 * k, 0.014, 0.12]], c: [0.01, 4200, 0.9], g: [120, 58, 0.07, 0.5] });
/** Chapa gruesa que recibe un golpe. */ const chapa = (at: number, v: number, k = 1): Golpe => ({ at, v, m: [[96 * k, 0.24, 0.5], [173 * k, 0.2, 0.42], [331 * k, 0.13, 0.3], [587 * k, 0.09, 0.2], [1021 * k, 0.05, 0.12]], c: [0.03, 1800, 0.9], g: [82, 34, 0.3, 0.9] });
/** Vaina o pieza pequeña de latón. */ const laton = (at: number, v: number, k = 1): Golpe => ({ at, v, m: [[1730 * k, 0.05, 0.2], [2890 * k, 0.034, 0.13], [4310 * k, 0.02, 0.07], [690 * k, 0.03, 0.2]], c: [0.004, 5200, 0.5] });

export type Materia = "uiMueve" | "uiOk" | "uiAtras" | "cierre" | "carga" | "vacio" | "pieza" | "guardia" | "gana" | "detecta" | "nucleo" | "aviso" | "alarma" | "fallo" | "acierto" | "casco" | "chapa" | "cuerpo" | "baja"
  | "botin0" | "botin1" | "botin2" | "botin3" | "botin4";
/** Botín: la caja que cae y se abre; cuanto mejor, más peso y más cola metálica. */
const botin = (n: number): Golpe[] => [cerrojo(0, 0.5 + n * 0.06, 1 - n * 0.06), ...(n > 0 ? [cerrojo(0.075, 0.42, 1.15 - n * 0.05)] : []), ...(n > 1 ? [chapa(0.09, 0.2 + n * 0.1, 1.2 - n * 0.09)] : []),
  ...(n > 2 ? [{ at: 0.12, v: 0.22, m: [[146, 0.9, 0.5], [219.6, 0.8, 0.34], [403, 0.6, 0.2], [788, 0.42, 0.09]], g: [58, 40, 0.7, 1.1] } as Golpe] : []), ...(n > 3 ? [chapa(0.34, 0.6, 0.62), { at: 0.34, v: 0.3, m: [[73, 1.3, 0.6], [110.3, 1.2, 0.5], [184, 1, 0.3], [369, 0.7, 0.14]], g: [46, 30, 1.1, 1.4] } as Golpe] : [])];
export const RECETA: Record<Materia, readonly Golpe[]> = {
  uiMueve: [plastico(0, 0.3, 0.82)], uiOk: [plastico(0, 0.42, 0.7), cerrojo(0.034, 0.4, 0.86)], uiAtras: [cerrojo(0, 0.3, 0.72), plastico(0.045, 0.24, 0.58)],
  cierre: [cerrojo(0, 0.6), cerrojo(0.05, 0.42, 1.18)], carga: [cerrojo(0, 0.45, 0.9), laton(0.05, 0.2), cerrojo(0.075, 0.6, 1.1)], vacio: [cerrojo(0, 0.55, 1.35), plastico(0.018, 0.2, 1.2)], pieza: [laton(0, 0.4), laton(0.06, 0.22, 1.08)],
  guardia: [chapa(0, 0.7, 0.9), cerrojo(0.03, 0.25, 0.8)], gana: [cerrojo(0, 0.4, 0.7), { at: 0.03, v: 0.4, m: [[132, 0.3, 0.5], [265, 0.22, 0.2]], g: [70, 96, 0.3, 0.8] }],
  detecta: [{ v: 0.5, m: [[176, 0.34, 0.6], [263, 0.26, 0.24], [523, 0.1, 0.1]], c: [0.012, 1500, 0.5], g: [94, 70, 0.22, 0.6] }], nucleo: [chapa(0, 0.9, 0.55), { at: 0.02, v: 0.7, m: [[52, 0.8, 0.6], [79, 0.7, 0.4]], g: [64, 26, 0.9, 1.6] }],
  aviso: [cerrojo(0, 0.55, 0.62), cerrojo(0.11, 0.55, 0.62)], alarma: [chapa(0, 0.75, 1.1), chapa(0.17, 0.75, 1.1)], fallo: [plastico(0, 0.5, 0.45), plastico(0.07, 0.35, 0.4)], acierto: [cerrojo(0, 0.6, 1.25), chapa(0.004, 0.3, 1.9)],
  casco: [{ v: 0.75, m: [[540, 0.05, 0.4], [1260, 0.04, 0.3], [2270, 0.022, 0.16]], c: [0.012, 5200, 1.1], g: [190, 80, 0.07, 0.7] }], chapa: [chapa(0, 0.6, 2.1), laton(0.002, 0.18, 0.8)],
  cuerpo: [{ v: 0.8, m: [[118, 0.05, 0.5], [242, 0.03, 0.2]], c: [0.035, 1100, 1.5], g: [150, 58, 0.09, 1] }], baja: [{ v: 0.9, m: [[92, 0.09, 0.5]], c: [0.06, 1500, 1.4], g: [128, 38, 0.2, 1.4] }, cerrojo(0.045, 0.34, 0.8)],
  botin0: botin(0), botin1: botin(1), botin2: botin(2), botin3: botin(3), botin4: botin(4),
};
const TOMAS = 3, hechas = new Map<string, AudioBuffer>();
/** Suena una receta (tres tomas distintas, para que repetida no sea calcada). */
export function materia(a: AudioContext, dest: AudioNode, k: Materia, vol: number, rate = 1, at = 0) {
  const n = Math.floor(Math.random() * TOMAS), id = `${k}:${n}`; let b = hechas.get(id);
  if (!b) { const d = pinta(RECETA[k], a.sampleRate, Math.random); b = a.createBuffer(1, d.length, a.sampleRate); b.copyToChannel(d, 0); hechas.set(id, b); }
  const s = a.createBufferSource(), g = a.createGain(); s.buffer = b; s.playbackRate.value = rate * (0.97 + Math.random() * 0.06); g.gain.value = vol; s.connect(g); g.connect(dest); s.start(at || a.currentTime);
}
let ruido: AudioBuffer | null = null;
/** Energía, aire o motor: ruido que resuena de `f0` a `f1` (con un segundo modo no armónico por encima). Ocupa el lugar de los barridos de onda pura. */
export function resuena(a: AudioContext, dest: AudioNode, f0: number, f1: number, at: number, len: number, vol: number, q = 7) {
  if (!ruido || ruido.sampleRate !== a.sampleRate) { ruido = a.createBuffer(1, a.sampleRate * 2, a.sampleRate); const d = ruido.getChannelData(0); let y = 0; for (let i = 0; i < d.length; i++) { y += 0.35 * (Math.random() * 2 - 1 - y); d[i] = y * 1.6; } }
  const g = a.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), at + Math.min(0.02, len * 0.15)); g.gain.exponentialRampToValueAtTime(0.0001, at + len); g.connect(dest);
  for (const [k, w] of [[1, 1], [2.32, 0.4]] as const) {
    const s = a.createBufferSource(), f = a.createBiquadFilter(), w1 = a.createGain(); s.buffer = ruido; s.loop = true; f.type = "bandpass"; f.Q.value = q; const A = Math.min(9000, Math.max(30, f0 * k)), B = Math.min(9000, Math.max(30, f1 * k));
    f.frequency.setValueAtTime(A, at); f.frequency.exponentialRampToValueAtTime(B, at + len); w1.gain.value = w * Math.sqrt(q) * 2.4; s.connect(f); f.connect(w1); w1.connect(g); s.start(at, Math.random() * 1.5); s.stop(at + len + 0.02);
  }
}
