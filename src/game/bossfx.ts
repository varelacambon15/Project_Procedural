// Sonido de los jefes de etapa (stageboss.ts): mezclas de grabaciones (materia.ts).
// Se engancha al contexto de audio del juego (audio.ts) para respetar el silencio general.
import { audio, cueOut } from "./audio";
import { materia, type Materia } from "./materia";
import { mezcla } from "./mezclas";
import type { BossAttackKind, StageBossKind } from "./stageboss";

type BossCue = "warn" | "fire" | "phase" | "down" | "clone" | "break" | "death";

/** Con qué cuerpo suena cada jefe: el carrion y el verdugo, masa y hierro; la sobrecarga, cristal y aire; el clon, interferencia. */
const VOZ: Record<StageBossKind, "coloso" | "bruto" | "eter" | "fallo"> = { carrion: "coloso", butcher: "bruto", overcharge: "eter", polymorph: "fallo" };

/** El golpe de cada ataque: [mezcla, volumen, velocidad, retraso]. Antes los cinco sonaban con el mismo golpe seco. */
export const GOLPE: Record<BossAttackKind, readonly (readonly [Materia, number, number, number])[]> = {
  vomit: [["secreto.dull", 0.8, 0.8, 0], ["cuerpo", 0.8, 0.55, 0.02], ["cuerpo", 0.7, 0.62, 0.1], ["cuerpo", 0.6, 0.5, 0.19]], // (tres charcos que revientan)
  claw: [["guardia", 0.35, 1.05, 0], ["cuerpo", 0.7, 0.8, 0.05]],
  slam: [["suceso.golpe", 0.9, 0.85, 0], ["suceso.cascotes", 0.4, 1, 0.12]],
  stripe: [["suceso.chispas", 0.8, 0.8, 0], ["guardia", 0.3, 0.6, 0]],
  lunge: [["voz.fallo_salto", 0.8, 0.95, 0], ["guardia", 0.3, 1.2, 0.04]],
};

/** Toca un aviso corto del jefe. Silencioso si el navegador aún no tiene contexto (política de autoplay). */
export function stageBossSfx(kind: StageBossKind, cue: BossCue, ataque?: BossAttackKind) {
  try {
    const ac = audio(), v = VOZ[kind];
    if (cue === "warn" && ataque) for (const [m] of GOLPE[ataque]) mezcla(m); // (pide las tomas en el aviso: el golpe llega 0,9 s después)
    if (cue === "fire") for (const [m, vol, rate, dt] of GOLPE[ataque ?? "claw"]) materia(ac, cueOut(), m, vol, rate, ac.currentTime + dt);
    else if (cue === "death" || cue === "down") { materia(ac, cueOut(), `voz.${v}_muere`, 1.1); materia(ac, cueOut(), "nucleo", 0.45); }
    else if (cue === "break") materia(ac, cueOut(), `voz.${v}_ay`, 1);
    else { materia(ac, cueOut(), `voz.${v}`, 1, cue === "clone" ? 1.2 : 1); if (cue === "phase") materia(ac, cueOut(), "nucleo", 0.45); }
  } catch { /* sin audio disponible */ }
}
