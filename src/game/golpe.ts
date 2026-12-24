// Golpe con el arma (sustituye a la patada): recorrido por clase, en poses clave. Solo lógica y datos.
//
// Cada clave es [x, y, z, cabeceo, guiñada, alabeo] sobre la pose que tenga el arma, en el espacio de la cámara y girando
// EN LA EMPUÑADURA (los convenios de vmpose.ts). Girar en el origen del arma la sacaba de la vista en las largas (AST-017).
import type { Gun6, Key } from "./vmpose";
import { sampleVec } from "./vmpose";

export interface Strike { /** Duración (s), momento del contacto y desde cuándo se puede volver a disparar. */ dur: number; hit: number; free: number; gun: Key<Gun6>[] }
const Z: Gun6 = [0, 0, 0, 0, 0, 0];
/** Anticipación corta, golpe acelerado hasta el contacto, un instante clavado y vuelta que frena al llegar. */
const swing = (dur: number, hit: number, back: Gun6, on: Gun6, past: Gun6): Strike => ({
  dur, hit, free: dur * 0.82,
  gun: [{ t: 0, v: Z }, { t: (hit * 0.4) / dur, v: back, e: "o" }, { t: hit / dur, v: on, e: "i" }, { t: (hit + 0.045) / dur, v: past, e: "o" }, { t: 1, v: Z }],
});
const STRIKES: Readonly<Record<string, Strike>> = {
  // Cortas: el arma sube al hombro derecho y cruza de canto hacia la izquierda, con la corredera por delante
  pistol: swing(0.38, 0.13, [0.09, 0.08, 0.04, 0.6, -0.4, -0.5], [-0.05, 0.1, -0.13, 0.3, 0.7, 0.8], [-0.12, 0.06, -0.12, 0.18, 0.95, 1.0]),
  revolver: swing(0.4, 0.135, [0.09, 0.08, 0.04, 0.6, -0.4, -0.5], [-0.05, 0.1, -0.13, 0.3, 0.7, 0.8], [-0.12, 0.06, -0.12, 0.18, 0.95, 1.0]),
  // Largas: la boca se va a la izquierda y la culata entra desde la derecha hasta el centro de la vista
  smg: swing(0.42, 0.14, [0.05, -0.02, 0.05, 0.25, 0.5, -0.35], [-0.24, 0.08, -0.2, 0.1, 2.0, 0.25], [-0.26, 0.07, -0.23, 0.08, 2.1, 0.3]),
  rifle: swing(0.46, 0.155, [0.05, -0.02, 0.05, 0.25, 0.5, -0.35], [-0.23, 0.08, -0.21, 0.1, 1.95, 0.22], [-0.25, 0.07, -0.24, 0.07, 2.05, 0.27]),
  shotgun: swing(0.47, 0.16, [0.05, -0.02, 0.05, 0.25, 0.5, -0.35], [-0.25, 0.09, -0.22, 0.2, 1.95, 0.35], [-0.27, 0.08, -0.25, 0.18, 2.05, 0.4]),
  sniper: swing(0.5, 0.165, [0.05, -0.02, 0.05, 0.25, 0.45, -0.3], [-0.15, 0.08, -0.22, 0.12, 1.65, 0.25], [-0.17, 0.07, -0.25, 0.1, 1.75, 0.3]),
  // Bullpup: corto y con el cargador detrás: golpe con el canto, la boca arriba
  bullpup: swing(0.44, 0.15, [0.04, -0.01, 0.06, 0.3, 0.3, -0.3], [-0.12, 0.09, -0.24, 0.75, 1.1, 0.5], [-0.14, 0.07, -0.26, 0.7, 1.2, 0.55]),
  // Ametralladora: empujón de cuerpo, casi sin giro
  lmg: swing(0.54, 0.172, [0.03, -0.03, 0.07, 0.1, 0.3, -0.1], [-0.14, 0.03, -0.17, 0.2, 1.15, 0.35], [-0.16, 0.02, -0.19, 0.18, 1.22, 0.4]),
};
export const strikeOf = (type: string): Strike => STRIKES[type] ?? STRIKES.rifle;
/** Desplazamiento y giro del golpe a los `t` segundos. */
export const strikePose = (s: Strike, t: number): Gun6 => sampleVec(s.gun, t / s.dur, Z);
/** Espera entre golpes (s): la misma que tenía la patada. */
export const STRIKE_CD = 0.85;
/** Alcance (m), daño y empuje: los de la patada. */
export const STRIKE = { reach: 2.5, dmg: 55, push: 2.4 };
