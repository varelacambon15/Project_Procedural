// Marcador de objetivo en pantalla (campaña): posición en píxeles a partir del objetivo ya proyectado. Puro (sin three
// ni DOM) para que el juego y las pruebas usen el mismo criterio. Si el objetivo se ve dentro del margen, el marcador
// va sobre él; si no, se queda en el borde más cercano y en la dirección real del objetivo: lo que queda detrás de la
// cámara se proyecta espejado y, sin corregirlo, el marcador señalaba al lado contrario.
export const MARK_MARGIN = { left: 44, right: 44, top: 44, bottom: 96 } as const;

export interface MarkSpot { x: number; y: number; /** true si el objetivo queda fuera de cámara y el marcador está en el borde */ off: boolean }

export function objMarkAt(sx: number, sy: number, behind: boolean, W: number, H: number): MarkSpot {
  let x = behind ? W - sx : sx, y = behind ? H - sy : sy;
  const off = behind || x < MARK_MARGIN.left || x > W - MARK_MARGIN.right || y < MARK_MARGIN.top || y > H - MARK_MARGIN.bottom;
  if (off) { x = Math.max(MARK_MARGIN.left, Math.min(W - MARK_MARGIN.right, x)); y = Math.max(MARK_MARGIN.top, Math.min(H - MARK_MARGIN.bottom, y)); }
  return { x, y, off };
}
