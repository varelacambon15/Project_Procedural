// Repaso y gente de un nivel generado: quita lo que tapa el paso, busca sitios de pie y reparte grupos. Puro, sin three.
import type { Efecto, Nivel } from "../../data/niveles/tipos";
import { cajasDe, puertasDe } from "../lugar/cajas";
import { levanta } from "../lugar/planta";
import { Red } from "../lugar/red";
import { DE, type Azar, type Lienzo, type R } from "./lienzo";

export type Tipos = readonly (readonly [string, number])[];
/** Quién sale en cada dificultad. */
export const TROPA: readonly Tipos[] = [
  [["cyberpistol", 5], ["cyberrifle", 4], ["cyberblade", 2], ["cybershotgun", 1], ["hound", 1]],
  [["cyberpistol", 2], ["cyberrifle", 5], ["cybershotgun", 3], ["cyberblade", 2], ["cybershock", 1], ["cybersuppress", 1], ["medic", 1], ["hound", 1]],
  [["cyberrifle", 5], ["cybershotgun", 3], ["cyberbreacher", 2], ["cybersuppress", 2], ["cyberplate", 1], ["cyberaxe", 1], ["medic", 1], ["cyberelite", 1], ["hound", 1], ["cybershock", 1]],
];
export const redDe = (n: Nivel, obra = levanta(n)) => new Red(obra, cajasDe(n, obra).map((c) => c.c), puertasDe(n));

export class Gente {
  red!: Red; private v!: ReturnType<Red["alcance"]>; readonly tomados: [number, number, number][] = []; enemigos = 0;
  /** `suelos`: alturas que tienen que ser alcanzables enteras. `intocables`: muebles que no se quitan. */
  constructor(private readonly z: Lienzo, private readonly a: Azar, private readonly suelos: readonly number[], intocable: (x: number, z: number) => boolean = () => false) {
    const n = z.n, mira = () => { this.red = redDe(n, levanta(z.acaba())); this.v = this.red.alcance({ x: n.inicio.x, y: n.inicio.y ?? 0, z: n.inicio.z }); }; mira(); this.tomados.push([n.inicio.x, n.inicio.y ?? 0, n.inicio.z]);
    for (let i = 0; i < 24; i++) {
      const { red, v } = this, malos: number[] = []; for (let k = 0; k < red.px.length; k++) if (!v[k] && this.ras(red.py[k])) malos.push(k); if (!malos.length) break;
      const quita = new Set<number>(); for (const k of malos) { let mj = -1, md = 3.2; n.muebles.forEach((m, j) => { if (m.blando || Math.abs((m.y ?? 0) - red.py[k]) > 0.5) return; const d = Math.hypot(m.x - red.px[k], m.z - red.pz[k]); if (d < md) { md = d; mj = j; } }); if (mj >= 0 && !intocable(n.muebles[mj].x, n.muebles[mj].z)) quita.add(mj); if (quita.size > 2) break; }
      if (!quita.size) break; n.muebles = n.muebles.filter((_, j) => !quita.has(j)); mira();
    }
  }
  private ras(y: number) { return this.suelos.some((s) => Math.abs(s - y) < 0.01); }
  private bien(k: number) { return !!this.v[k] && this.red.tapa[k] < 0 && this.red.vecinos[k].length === 8; }
  /** ¿Se llega andando hasta aquí? */
  llega(x: number, y: number, z: number, r = 0.45) { const k = this.red.nodo({ x, y, z }, r); return k >= 0 && !!this.v[k] && Math.abs(this.red.py[k] - y) < 0.1; }
  /** Un sitio de pie dentro de un rectángulo, apartado de los demás. */
  sitio(r: R, y: number, m = 1.5, ok: (x: number, zz: number) => boolean = () => true): [number, number] | null {
    const { red } = this, l: number[] = []; for (let k = Math.floor(r.z0 * 2); k < r.z1 * 2; k++) for (let i = Math.floor(r.x0 * 2); i < r.x1 * 2; i++) for (const q of red.casilla[k * red.nx + i] ?? []) if (Math.abs(red.py[q] - y) < 0.05 && this.bien(q) && ok(red.px[q], red.pz[q]) && this.tomados.every(([x, yy, zz]) => Math.abs(yy - y) > 1 || Math.hypot(x - red.px[q], zz - red.pz[q]) > m)) l.push(q);
    if (!l.length) return null; const q = this.a.de(l); this.tomados.push([red.px[q], y, red.pz[q]]); return [red.px[q], red.pz[q]];
  }
  /** Un grupo repartido por un rectángulo; parte de ellos ronda. Devuelve si ha cabido alguien. */
  grupo(id: string, r: R, y: number, zona: string, k: number, tipos: Tipos, o: { fijo?: number; ronda?: boolean; al?: Efecto[]; tras?: number; puesto?: boolean; lejos?: readonly [number, number, number] } = {}): boolean {
    const { a, red } = this; const tropa = Array.from({ length: k }, (_, i) => {
      const s = this.sitio(r, y, 1.5, o.lejos ? (x, zz) => Math.hypot(x - o.lejos![0], zz - o.lejos![1]) > o.lejos![2] : undefined); if (!s) return null; const [x, zz] = s; let ronda: [number, number] | undefined;
      if (o.ronda !== false && a.si(0.35)) for (let j = 0; j < 8 && !ronda; j++) { const g = this.sitio(r, y, 0.4, (u, w) => Math.hypot(u - x, w - zz) > 3); if (!g) break; this.tomados.pop(); if (red.derecho({ x, y, z: zz }, { x: g[0], y, z: g[1] })) ronda = g; }
      return { tipo: a.peso(tipos), x, z: zz, ...(y ? { y } : {}), mira: a.de(["n", "s", "e", "o"] as const), ...(ronda ? { ronda } : {}), ...(o.fijo ? { fijo: o.fijo } : {}), ...(o.tras !== undefined ? { tras: o.tras + i * 0.7 } : {}) };
    }).filter((q): q is NonNullable<typeof q> => !!q);
    if (!tropa.length) return false; if (o.puesto !== false) this.enemigos += tropa.length; this.z.encuentro({ id, zona, puesto: o.puesto !== false, tropa, ...(o.al ? { al: o.al } : {}) }); return true;
  }
}
/** Lo que impide jugar un nivel, en palabras (vacío = bien). */
export function pegasDe(n: Nivel, suelos: readonly number[]): string[] {
  const red = redDe(n), malos: string[] = [], y0 = n.inicio.y ?? 0, v = red.alcance({ x: n.inicio.x, y: y0, z: n.inicio.z }), pisa = (x: number, y: number, z: number, r: number) => { const k = red.nodo({ x, y, z }, r); return k >= 0 && !!v[k] && Math.abs(red.py[k] - y) < 0.3; };
  const sueltos: string[] = []; for (let k = 0; k < red.px.length; k++) if (!v[k] && suelos.some((s) => Math.abs(s - red.py[k]) < 0.01)) sueltos.push(`(${red.px[k]}, ${red.py[k].toFixed(1)}, ${red.pz[k]})`); if (sueltos.length) malos.push(`${sueltos.length} casillas sin salida: ${sueltos.slice(0, 6).join(" ")}`);
  for (const e of n.encuentros) for (const t of e.tropa) if (!pisa(t.x, t.y ?? 0, t.z, 0.6)) malos.push(`${e.id}: ${t.tipo} mal puesto`);
  for (const a of n.aparatos) { const [dx, dz] = DE[a.mira]; if (!pisa(a.x + dx * 0.8, a.y - (a.forma === "nada" ? 1 : 1.5), a.z + dz * 0.8, 1.2)) malos.push(`${a.id}: no se llega`); }
  for (const c of n.cofres) if (!pisa(c.x, c.y ?? 0, c.z, 1.4)) malos.push(`${c.id}: no se llega`); return malos;
}
