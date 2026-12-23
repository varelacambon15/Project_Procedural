// Navegación por direcciones (cruceta y flechas): a qué elemento se salta desde el actual. Geometría pura, sin DOM.
export type Dir = "up" | "down" | "left" | "right";
export interface Box { left: number; top: number; width: number; height: number }
/** Índice del más cercano en esa dirección (pesa más desviarse a los lados que estar lejos); −1 si no hay ninguno. */
export function pickNext(from: Box, boxes: readonly Box[], dir: Dir): number {
  const ax = from.left + from.width / 2, ay = from.top + from.height / 2;
  let best = -1, bestScore = Infinity;
  boxes.forEach((b, i) => {
    const dx = b.left + b.width / 2 - ax, dy = b.top + b.height / 2 - ay;
    const along = dir === "right" ? dx : dir === "left" ? -dx : dir === "down" ? dy : -dy;
    if (along <= 4) return;
    const score = along + (dir === "left" || dir === "right" ? Math.abs(dy) : Math.abs(dx)) * 2.2;
    if (score < bestScore) { bestScore = score; best = i; }
  });
  return best;
}
