// Relieve de los pasillos de incursión: datos puros (sin Three.js). Solo decoración: nada con colisión ni que pare balas.
// Ejes locales del tramo: u = a lo largo (0..len), v = a lo ancho (0 en el centro, pared en ±W/2), y = altura.

export type DecorMat = "beam" | "dark" | "plate" | "accent" | "pipe";
export interface DecorBox { u: number; v: number; y: number; lu: number; h: number; lv: number; m: DecorMat }

/** Lo que más puede sobresalir de la pared (menos que el radio del jugador). */
export const DECOR_DEPTH = 0.3;
const STEP = 4.5;
/** Los pilares no se acercan a las puertas: taparian el marco luminoso. */
const DOOR_GAP = 1.5;

export function corridorDecor(len: number, W: number, H: number): DecorBox[] {
  const out: DecorBox[] = [];
  if (len < 3.5) return out;
  const n = Math.max(1, Math.round(len / STEP)), bay = len / n;
  for (const side of [-1, 1]) {
    const wall = (side * W) / 2;
    /** Caja pegada a la pared: `depth` es cuánto sobresale. */
    const on = (u: number, lu: number, y: number, h: number, depth: number, m: DecorMat) =>
      out.push({ u, v: wall - (side * depth) / 2, y, lu, h, lv: depth, m });
    // Zócalo, cornisa, conductos junto al techo y sombra de contacto pintada en el suelo
    on(len / 2, len, 0.2, 0.4, 0.14, "dark");
    on(len / 2, len, 0.43, 0.06, 0.17, "beam");
    on(len / 2, len, 3.12, 0.2, 0.2, "beam");
    on(len / 2, len, H - 0.55, 0.16, 0.18, "pipe");
    on(len / 2, len, H - 0.28, 0.1, 0.12, "pipe");
    on(len / 2, len, 0.006, 0.012, 0.55, "dark");
    for (let i = 0; i <= n; i++) {
      const u = Math.min(len - DOOR_GAP, Math.max(DOOR_GAP, i * bay));
      // Pilar escalonado (bisel): base ancha, cara estrecha y capitel
      on(u, 0.62, H / 2, H, 0.18, "beam");
      on(u, 0.34, H / 2, H, DECOR_DEPTH, "beam");
      on(u, 0.66, 0.35, 0.7, DECOR_DEPTH, "dark");
      on(u, 0.66, H - 0.85, 0.3, DECOR_DEPTH, "dark");
      on(u, 0.08, 1.9, 1.3, DECOR_DEPTH, "accent");
    }
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) * bay, pw = bay - 1.3;
      if (pw < 0.8) continue;
      on(u, pw, 1.75, 2.0, 0.07, "dark");
      if ((i + (side > 0 ? 1 : 0)) % 2 === 0) {
        // Plancha con ribete
        on(u, pw - 0.3, 1.75, 1.7, 0.11, "plate");
        on(u, pw - 0.6, 2.72, 0.05, 0.12, "accent");
      } else {
        // Rejilla de lamas
        for (let k = 0; k < 6; k++) on(u, pw - 0.35, 1.05 + k * 0.28, 0.09, 0.14, "beam");
      }
    }
  }
  // Costillas del techo en cada pilar
  for (let i = 0; i <= n; i++) out.push({ u: Math.min(len - DOOR_GAP, Math.max(DOOR_GAP, i * bay)), v: 0, y: H - 0.12, lu: 0.34, h: 0.24, lv: W, m: "beam" });
  return out;
}
