// Sonido procedural de los jefes de etapa (stageboss.ts): golpes y resonancias (materia.ts), sin muestras.
// Se engancha al contexto de audio del juego (audio.ts) para respetar el silencio general.
import { audio, cueOut } from "./audio";
import { materia, resuena } from "./materia";
import type { StageBossKind } from "./stageboss";

export type BossCue = "warn" | "fire" | "phase" | "down" | "clone" | "break" | "death";

/** Tono base de cada jefe (Hz): el carrion grave y húmedo, el verdugo seco, la sobrecarga eléctrica y el clon agudo. */
const BASE: Record<StageBossKind, number> = { carrion: 90, butcher: 130, overcharge: 320, polymorph: 210 };
const CUE: Record<BossCue, { mul: number; dur: number; gain: number; slide: number }> = {
  warn: { mul: 1.4, dur: 0.22, gain: 0.05, slide: 0.4 },
  fire: { mul: 0.7, dur: 0.28, gain: 0.055, slide: -0.35 },
  phase: { mul: 0.5, dur: 0.5, gain: 0.04, slide: 1.2 },
  down: { mul: 0.35, dur: 0.4, gain: 0.05, slide: -0.6 },
  clone: { mul: 1.8, dur: 0.25, gain: 0.04, slide: 0.8 },
  break: { mul: 0.8, dur: 0.16, gain: 0.05, slide: -0.5 },
  death: { mul: 1.1, dur: 1.1, gain: 0.06, slide: -0.9 },
};

/** Toca un aviso corto del jefe. Silencioso si el navegador aún no tiene contexto (política de autoplay). */
export function stageBossSfx(kind: StageBossKind, cue: BossCue) {
  try {
    const ac = audio(), c = CUE[cue], t = ac.currentTime;
    const f = Math.max(40, BASE[kind] * c.mul); // (voz de máquina o de bestia: ruido que resuena en su tono, con un golpe detrás)
    resuena(ac, cueOut(), f, Math.max(35, f * (1 + c.slide)), t, c.dur * 1.4, c.gain * 1.6, 5);
    if (cue === "death" || cue === "down" || cue === "phase") materia(ac, cueOut(), "nucleo", 0.45); else materia(ac, cueOut(), cue === "warn" ? "aviso" : "guardia", 0.32, 0.8);
  } catch { /* sin audio disponible */ }
}