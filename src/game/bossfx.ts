// Sonido procedural de los jefes de etapa (stageboss.ts): pitidos y golpes sintetizados con WebAudio, sin muestras.
// Se engancha al contexto de audio del juego (audio.ts) para respetar el silencio general.
import { audio, cueOut } from "./audio";
import type { StageBossKind } from "./stageboss";

export type BossCue = "warn" | "fire" | "phase" | "down" | "clone" | "break" | "death";

/** Tono base de cada jefe (Hz): el carrion grave y húmedo, el verdugo seco, la sobrecarga eléctrica y el clon agudo. */
const BASE: Record<StageBossKind, number> = { carrion: 90, butcher: 130, overcharge: 320, polymorph: 210 };
const CUE: Record<BossCue, { mul: number; dur: number; type: OscillatorType; gain: number; slide: number }> = {
  warn: { mul: 1.4, dur: 0.22, type: "triangle", gain: 0.05, slide: 0.4 },
  fire: { mul: 0.7, dur: 0.28, type: "sawtooth", gain: 0.055, slide: -0.35 },
  phase: { mul: 0.5, dur: 0.5, type: "square", gain: 0.04, slide: 1.2 },
  down: { mul: 0.35, dur: 0.4, type: "sawtooth", gain: 0.05, slide: -0.6 },
  clone: { mul: 1.8, dur: 0.25, type: "triangle", gain: 0.04, slide: 0.8 },
  break: { mul: 0.8, dur: 0.16, type: "square", gain: 0.05, slide: -0.5 },
  death: { mul: 1.1, dur: 1.1, type: "sawtooth", gain: 0.06, slide: -0.9 },
};

/** Toca un aviso corto del jefe. Silencioso si el navegador aún no tiene contexto (política de autoplay). */
export function stageBossSfx(kind: StageBossKind, cue: BossCue) {
  try {
    const ac = audio(), c = CUE[cue], t = ac.currentTime;
    const osc = ac.createOscillator(), g = ac.createGain();
    osc.type = c.type;
    osc.frequency.setValueAtTime(Math.max(30, BASE[kind] * c.mul), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, BASE[kind] * c.mul * (1 + c.slide)), t + c.dur);
    g.gain.setValueAtTime(c.gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + c.dur);
    osc.connect(g).connect(cueOut());
    osc.start(t); osc.stop(t + c.dur + 0.02);
  } catch { /* sin audio disponible */ }
}