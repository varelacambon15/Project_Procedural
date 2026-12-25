// HUD que se aparta: cada bloque se queda a la vista un rato después de cambiar y luego se atenúa. Lógica pura.

/** Segundos que un bloque sigue entero tras su último cambio. */
export const VISTA = { vida: 4, arma: 3.5, equipo: 3.5, objetivo: 7, ayuda: 20 } as const;
export type Bloque = keyof typeof VISTA;

export class Calma {
  private firma = new Map<Bloque, string>(); private t = new Map<Bloque, number>();
  /**
   * `firma` = lo que enseña el bloque; al cambiar, vuelve a verse entero. `fijo` lo deja siempre entero (vida baja, recarga…).
   * Devuelve true si ya toca atenuarlo.
   */
  mira(b: Bloque, firma: string, dt: number, fijo = false): boolean {
    if (this.firma.get(b) !== firma || fijo) { this.firma.set(b, firma); this.t.set(b, 0); return false; }
    const t = (this.t.get(b) ?? 0) + dt; this.t.set(b, t); return t > VISTA[b];
  }
  /** Enseña todo otra vez (al volver de un menú o empezar un modo). La ayuda de teclas, no: con verla una vez basta. */
  despierta() { for (const b of this.t.keys()) if (b !== "ayuda") { this.t.delete(b); this.firma.delete(b); } }
}
