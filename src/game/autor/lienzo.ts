// Lienzo para dibujar niveles por programa en el mismo formato que los hechos a mano (data/niveles/tipos.ts): planos de letras
// por planta, con una letra por sector, y lo que se cuelga de ellos. Puro, sin three.
import type { Encuentro, Lado, Lampara, Letrero, Mueble, Nivel, Puerta, Sector, Txt, Ventana } from "../../data/niveles/tipos";

/** Rectángulo de casillas: x0 y z0 dentro, x1 y z1 fuera. */
export interface R { x0: number; z0: number; x1: number; z1: number }
export const T = (es: string, en: string): Txt => ({ es, en });
export const ancho = (r: R) => r.x1 - r.x0, fondo = (r: R) => r.z1 - r.z0, area = (r: R) => ancho(r) * fondo(r);
export const dentro = (r: R, x: number, z: number, m = 0) => x > r.x0 + m && x < r.x1 - m && z > r.z0 + m && z < r.z1 - m;
export const GIROS: Record<Lado, number> = { s: 0, e: Math.PI / 2, n: Math.PI, o: -Math.PI / 2 };
export const DE: Record<Lado, readonly [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], o: [-1, 0] };
export const OPUESTO: Record<Lado, Lado> = { n: "s", s: "n", e: "o", o: "e" };

export class Azar {
  constructor(private s: number) { this.s = (s >>> 0) || 1; for (let i = 0; i < 4; i++) this.n(); }
  /** 0–1 */ n() { let t = (this.s += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  entre(a: number, b: number) { return a + (b - a) * this.n(); } /** Entero, los dos extremos dentro. */ i(a: number, b: number) { return a + Math.floor(this.n() * (b - a + 1)); }
  si(p: number) { return this.n() < p; } de<Q>(l: readonly Q[]): Q { return l[Math.floor(this.n() * l.length)]; }
  mezcla<Q>(l: readonly Q[]): Q[] { const o = [...l]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(this.n() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; }
  peso<Q>(l: readonly (readonly [Q, number])[]): Q { let k = this.n() * l.reduce((a, q) => a + q[1], 0); for (const [q, w] of l) if ((k -= w) <= 0) return q; return l[l.length - 1][0]; }
}

const LETRAS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõöøùúûüýþÿĀāĂăĄąĆćĈĉĊċČčĎďĐđĒēĔĕĖėĘęĚěĜĝĞğĠġĢģĤĥĦħĨĩĪīĬĭĮįİıĴĵĶķĸĹĺĻļĽľŁłŃńŅņŇňŊŋŌōŎŏŐőŒœŔŕŖŗŘřŚśŜŝŞşŠšŢţŤťŦŧŨũŪūŬŭŮůŰűŲųŴŵŶŷŸŹźŻżŽžΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩαβγδεζηθικλμνξοπρστυφχψωАБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдежзийклмнопрстуфхцчшщъыьэюя";
export class Lienzo {
  readonly plantas: string[][][]; readonly n: Nivel; private readonly claves = new Map<string, string>();
  constructor(readonly W: number, readonly D: number, pisos: number, id: string, base: Pick<Nivel, "inicio" | "niebla" | "foco"> & Partial<Nivel>) {
    this.plantas = Array.from({ length: pisos }, () => Array.from({ length: D }, () => Array<string>(W).fill(".")));
    this.n = { id, ancho: W, fondo: D, plantas: [], leyenda: {}, zonas: {}, escaleras: [], pasarelas: [], barandas: [], ventanas: [], puertas: [], lamparas: [], muebles: [], tramos: [], letreros: [], manchas: [], aparatos: [], encuentros: [], disparadores: [], pasos: [], cofres: [], ...base };
  }
  /** Letra de un sector (los iguales comparten la suya). */
  letra(s: Sector): string {
    const k = JSON.stringify(s); let c = this.claves.get(k); if (!c) { c = LETRAS[this.claves.size]; if (!c) throw new Error("faltan letras"); this.claves.set(k, c); this.n.leyenda[c] = s; } return c;
  }
  pinta(p: number, r: R, s: Sector, solo = false) { const c = this.letra(s); for (let z = Math.max(0, r.z0); z < Math.min(this.D, r.z1); z++) for (let x = Math.max(0, r.x0); x < Math.min(this.W, r.x1); x++) if (!solo || this.plantas[p][z][x] === ".") this.plantas[p][z][x] = c; }
  borra(p: number, r: R) { for (let z = r.z0; z < r.z1; z++) for (let x = r.x0; x < r.x1; x++) this.plantas[p][z][x] = "."; }
  lampara(l: Lampara) { this.n.lamparas.push(l); } mueble(m: Mueble) { this.n.muebles.push(m); return m; } letrero(l: Letrero) { this.n.letreros.push(l); } ventana(v: Ventana) { this.n.ventanas.push(v); return v; } puerta(p: Puerta) { this.n.puertas.push(p); return p; } encuentro(e: Encuentro) { this.n.encuentros.push(e); return e; }
  acaba(): Nivel { this.n.plantas = this.plantas.map((p) => p.map((f) => f.join(""))); return this.n; }
}
