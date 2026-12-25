// Golpes y mecanismos sueltos: suenan mezclas de grabaciones (mezclas.ts), nunca notas calculadas. Lo continuo que cambia con
// la partida (energía, aire, motores) es ruido filtrado en bandas anchas: un soplo, no un silbido.
import { mezcla, type MezclaId } from "./mezclas";

export type Materia = MezclaId;
/** Suena una mezcla (una de sus tomas, con el tono algo cambiado para que repetida no sea calcada). */
export function materia(a: AudioContext, dest: AudioNode, k: Materia, vol: number, rate = 1, at = 0) {
  const b = mezcla(k); if (!b) return;
  const s = a.createBufferSource(), g = a.createGain(); s.buffer = b; s.playbackRate.value = rate * (0.97 + Math.random() * 0.06); g.gain.value = vol; s.connect(g); g.connect(dest); s.start(at || a.currentTime);
}
let ruido: AudioBuffer | null = null;
/** Lo más estrecha que puede ser la banda: a partir de Q 1,5 el ruido empieza a silbar en su tono y vuelve a sonar a sintetizador. */
export const Q_MAX = 1.3;
/** Energía, aire o motor: ruido que se mueve de `f0` a `f1` (con una segunda banda por encima). Ocupa el lugar de los barridos de onda pura. */
export function resuena(a: AudioContext, dest: AudioNode, f0: number, f1: number, at: number, len: number, vol: number, q0 = 7) {
  const q = Math.min(q0, Q_MAX);
  if (!ruido || ruido.sampleRate !== a.sampleRate) { ruido = a.createBuffer(1, a.sampleRate * 2, a.sampleRate); const d = ruido.getChannelData(0); let y = 0; for (let i = 0; i < d.length; i++) { y += 0.35 * (Math.random() * 2 - 1 - y); d[i] = y * 1.6; } }
  const g = a.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), at + Math.min(0.02, len * 0.15)); g.gain.exponentialRampToValueAtTime(0.0001, at + len); g.connect(dest);
  for (const [k, w] of [[1, 1], [2.32, 0.3]] as const) {
    const s = a.createBufferSource(), f = a.createBiquadFilter(), w1 = a.createGain(); s.buffer = ruido; s.loop = true; f.type = "bandpass"; f.Q.value = q; const A = Math.min(9000, Math.max(30, f0 * k)), B = Math.min(9000, Math.max(30, f1 * k));
    f.frequency.setValueAtTime(A, at); f.frequency.exponentialRampToValueAtTime(B, at + len); w1.gain.value = w * Math.sqrt(q) * 2.4; s.connect(f); f.connect(w1); w1.connect(g); s.start(at, Math.random() * 1.5); s.stop(at + len + 0.02);
  }
}
