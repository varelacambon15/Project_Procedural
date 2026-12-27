// Lo que se mueve y arrastra en los niveles a mano: cintas transportadoras y montacargas. La cuenta es pura (se prueba sin pantalla);
// montarlo y enseñarlo lo hace lugar.ts.
import type { Brazo, Cinta, Plataforma } from "../../data/niveles/tipos";
import { NORMAL } from "./planta";

/** Metros entre bulto y bulto de una cinta. */
export const PASO_BULTO = 3.6;
/** Medio lado y alto de un bulto. */
export const BULTO = { r: 0.46, h: 0.95 };

/** Dónde está cada bulto de una cinta a los `t` segundos: centros [x, z] dentro del tramo. Dos tramos en línea con la misma velocidad casan. */
export function bultosEn(c: Cinta, t: number): [number, number][] {
  if (!c.bultos) return []; const [dx, dz] = NORMAL[c.hacia], s = dx + dz, a = dx ? c.x0 : c.z0, b = dx ? c.x1 : c.z1, f = (((t * c.v * s) % PASO_BULTO) + PASO_BULTO) % PASO_BULTO, out: [number, number][] = [];
  for (let u = Math.floor(a / PASO_BULTO) * PASO_BULTO + f; u < b; u += PASO_BULTO) if (u > a) out.push(dx ? [u, (c.z0 + c.z1) / 2] : [(c.x0 + c.x1) / 2, u]);
  return out;
}
/** Metros por segundo que lleva a quien esté de pie en (x, y, z); nulo si no pisa la cinta. */
export function arrastre(c: Cinta, x: number, y: number, z: number): [number, number] | null {
  if (x < c.x0 || x > c.x1 || z < c.z0 || z > c.z1 || Math.abs(y - c.y) > 0.12) return null; const [dx, dz] = NORMAL[c.hacia]; return [dx * c.v, dz * c.v];
}

/** Un montacargas: dónde está y adónde va. Con `auto`, viene a buscar a quien espera abajo y sube a quien se monta. */
export class Montacargas {
  y: number; private de: number; private va: number; private t = 0; private s = 0; private quieto = 0;
  constructor(readonly p: Plataforma) { this.y = this.de = this.va = p.y; }
  get mueve() { return this.s > 0; } get baja() { return this.s > 0 && this.va < this.y; }
  dentro(x: number, z: number, m = 0) { const p = this.p; return x > p.x0 - m && x < p.x1 + m && z > p.z0 - m && z < p.z1 + m; }
  /** Va en la plataforma: de pie en ella, subido a su carga o en mitad de un salto. */
  encima(x: number, y: number, z: number) { return this.dentro(x, z) && y > this.y - 0.3 && y < this.y + 2.2; }
  ve(a: number, s: number) { if (Math.abs(a - this.y) < 0.01) return; this.de = this.y; this.va = a; this.t = 0; this.s = s; }
  /** Avanza. Devuelve los metros que se ha movido y si acaba de llegar. */
  tick(dt: number, yo: { x: number; y: number; z: number }, tiene: (m: string) => boolean): { dy: number; llega: boolean } {
    if (!this.s) {
      const l = (this.p.auto ?? []).filter((q) => tiene(q.con)), arriba = l[l.length - 1]?.a; if (arriba === undefined) return { dy: 0, llega: false };
      const p = this.p, monta = this.encima(yo.x, yo.y, yo.z) && arriba - this.y > 0.1, piso = [p.suelo, ...p.paradas].find((y) => Math.abs(y - yo.y) < 0.6), llama = piso !== undefined && Math.abs(piso - this.y) > 0.5 && this.dentro(yo.x, yo.z, 2.4); // (también si se espera justo debajo: baja hasta dos metros y termina al apartarse)
      const solo = !llama && this.y > p.suelo + 0.5 && yo.y < this.y - 0.5; // (quien se ha tirado y anda por otro sitio: baja igual y lo espera en el suelo)
      this.quieto = monta || llama || solo ? this.quieto + dt : 0; if (this.quieto > (monta ? 0.9 : llama ? 1.6 : 2.5)) { this.quieto = 0; const a = monta ? arriba : llama ? piso! : p.suelo; this.ve(a, Math.max(1.5, Math.abs(a - this.y) / 1.15)); }
      return { dy: 0, llega: false };
    }
    const antes = this.y, debajo = this.va < this.y && this.dentro(yo.x, yo.z, 0.3) && yo.y < this.y - 0.5 && this.y - yo.y < 2.3; if (debajo) return { dy: 0, llega: false }; // (no aplasta a nadie)
    this.t = Math.min(this.s, this.t + dt); const k = this.t / this.s, r = Math.min(0.4, 0.5 / this.s), v = k < r ? (k * k) / (2 * r * (1 - r)) : k > 1 - r ? 1 - ((1 - k) * (1 - k)) / (2 * r * (1 - r)) : (k - r / 2) / (1 - r); // (arranca y frena suave)
    this.y = this.de + (this.va - this.de) * v; if (this.t >= this.s) { this.y = this.va; this.s = 0; return { dy: this.y - antes, llega: true }; }
    return { dy: this.y - antes, llega: false };
  }
}

/** Segundos que tarda un brazo en cada parada: viaje, giro, coger o dejar, y vuelta al centro. */
export const VUELTA = 8.4;
const suave = (t: number, a: number, b: number) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
/** Dónde está un brazo a los `t` segundos: carro, altura, giro (0 = a lo largo del raíl), lo que saca la pinza (0..1) y si lleva un cartucho. */
export function posaBrazo(b: Brazo, t: number): { z: number; y: number; giro: number; saca: number; lleva: boolean; i: number } {
  const n = b.paradas.length, i = Math.floor(t / VUELTA), u = t - i * VUELTA, de = b.paradas[(i + n - 1) % n], a = b.paradas[i % n], v = suave(u, 0, 3.6), g = suave(u, 3.4, 4.4) - suave(u, 7.2, 8.2);
  return { z: de[0] + (a[0] - de[0]) * v, y: de[1] + (a[1] - de[1]) * v, giro: (a[2] === "e" ? 1 : -1) * g * (Math.PI / 2), saca: suave(u, 4.5, 5.4) - suave(u, 6.1, 7), lleva: (i % 2 === 0) === u > 5.75, i };
}
