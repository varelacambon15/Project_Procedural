// Sonido de los jefes de etapa (stageboss.ts): mezclas de grabaciones (materia.ts).
// Se engancha al contexto de audio del juego (audio.ts) para respetar el silencio general.
import { audio, cueOut } from "./audio";
import { materia } from "./materia";
import type { StageBossKind } from "./stageboss";

export type BossCue = "warn" | "fire" | "phase" | "down" | "clone" | "break" | "death";

/** Con qué cuerpo suena cada jefe: el carrion y el verdugo, masa y hierro; la sobrecarga, cristal y aire; el clon, interferencia. */
const VOZ: Record<StageBossKind, "coloso" | "bruto" | "eter" | "fallo"> = { carrion: "coloso", butcher: "bruto", overcharge: "eter", polymorph: "fallo" };

/** Toca un aviso corto del jefe. Silencioso si el navegador aún no tiene contexto (política de autoplay). */
export function stageBossSfx(kind: StageBossKind, cue: BossCue) {
  try {
    const ac = audio(), v = VOZ[kind];
    if (cue === "fire") materia(ac, cueOut(), "guardia", 0.32, 0.8);
    else if (cue === "death" || cue === "down") { materia(ac, cueOut(), `voz.${v}_muere`, 1.1); materia(ac, cueOut(), "nucleo", 0.45); }
    else if (cue === "break") materia(ac, cueOut(), `voz.${v}_ay`, 1);
    else { materia(ac, cueOut(), `voz.${v}`, 1, cue === "clone" ? 1.2 : 1); if (cue === "phase") materia(ac, cueOut(), "nucleo", 0.45); }
  } catch { /* sin audio disponible */ }
}
