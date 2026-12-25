// Vagonetas de los niveles a mano: van por su vía (a lo largo de x), solo hacia delante, y llevan encima cosas que tapan y a quien
// se suba. La cuenta es pura (se prueba sin pantalla); montarlas y enseñarlas lo hace lugar.ts.
import type { Vagoneta } from "../../data/niveles/tipos";

/** Metros por segundo al cuadrado al arrancar y al frenar. */
const ARRANCA = 1.1, FRENA = 1.6;
export class Rodante {
  x: number; v = 0; /** Metros rodados (giran las ruedas y suenan las juntas de la vía). */ rodado = 0;
  /** Segundos parada donde se baja quien huye (−1 = todavía no ha llegado). */ quieta = -1;
  constructor(readonly d: Vagoneta) { this.x = d.x0; }
  /** Medio largo. */ get m() { return this.d.largo / 2; }
  dentro(x: number, z: number, r = 0) { const d = this.d; return x > this.x - this.m - r && x < this.x + this.m + r && z > d.z - d.ancho / 2 - r && z < d.z + d.ancho / 2 + r; }
  /** De pie en ella, en su carga o saltando encima. */
  encima(x: number, y: number, z: number) { return this.dentro(x, z, 0.3) && y > this.d.alto - 0.12 && y < this.d.alto + 2.6; }
  /** Adónde puede llegar ahora: el último tope que se cumple y, si va detrás o delante de otra cosa, a la distancia que se diga. */
  hasta(tiene: (m: string) => boolean, ref: number | null): number { let h = this.d.x0; for (const t of this.d.topes) if (!t.con || tiene(t.con)) h = Math.max(h, t.hasta); return this.d.tras && ref !== null && (!this.d.tras.con || tiene(this.d.tras.con)) ? Math.min(h, ref + this.d.tras.d) : h; }
  /** Final de su vía. */ get llegada() { return Math.max(...this.d.topes.map((t) => t.hasta)); }
  /** Se bajan los que van subidos: ha llegado al final o adonde se apea el que huye. */ get apea() { return this.v === 0 && (this.quieta >= 0 || this.x > this.llegada - 0.05); }
  /** Avanza y devuelve los metros. `monta`: hay alguien encima. `tapa`: hay alguien delante (no se atropella a quien juega). */
  tick(dt: number, tiene: (m: string) => boolean, ref: number | null, monta: boolean, tapa: boolean): number {
    const libre = !this.d.monta || monta || (!!this.d.sola && tiene(this.d.sola)), queda = Math.max(0, this.hasta(tiene, ref) - this.x), quiere = libre && !tapa ? Math.min(this.d.lenta && tiene(this.d.lenta[0]) ? this.d.lenta[1] : this.d.v, Math.sqrt(2 * FRENA * queda)) : 0;
    this.v = tapa ? 0 : this.v < quiere ? Math.min(quiere, this.v + ARRANCA * dt) : Math.max(quiere, this.v - FRENA * 1.6 * dt); if (this.v < 0.02 && queda < 0.02) this.v = 0;
    const dx = Math.min(queda, this.v * dt); this.x += dx; this.rodado += dx;
    const h = this.d.huye; if (h && this.v === 0 && this.x > h.en - 0.05) this.quieta = this.quieta < 0 ? 0 : this.quieta + dt; return dx;
  }
}
