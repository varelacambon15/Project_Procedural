// Navegación de los niveles a mano: por dónde se puede andar, con varias plantas. Rejilla de 0,5 m con una altura por piso en
// cada casilla, sacada de las MISMAS cajas con las que choca el jugador; escalones y rampas unen pisos. La usan los enemigos
// (ground.ts → dummies.ts) y las pruebas de que todo se alcanza. Pura.
import { type Caja, type Obra } from "./planta";

const L = 0.5, SUBE = 0.45, ALTO = 1.85;
export interface P3 { x: number; y: number; z: number }
export class Red {
  readonly nx: number; readonly nz: number;
  /** Nodos: posición, y por casilla la lista de los suyos. */ readonly px: number[] = []; readonly py: number[] = []; readonly pz: number[] = [];
  readonly casilla: number[][]; readonly vecinos: number[][] = [];
  /** Puerta que tapa cada nodo (−1 = ninguna). */ readonly tapa: Int16Array;
  constructor(obra: Obra, cajas: readonly Caja[], puertas: readonly Caja[] = [], readonly r = 0.37, pozos: readonly { x0: number; z0: number; x1: number; z1: number; paradas: number[]; fijo?: boolean }[] = [], monta = false, saltos: readonly (readonly [readonly [number, number, number], readonly [number, number, number]])[] = []) {
    cajas = [...cajas, ...pozos.flatMap((p) => p.paradas.map((y) => ({ x0: p.x0, x1: p.x1, z0: p.z0, z1: p.z1, y0: y - 0.2, y1: y })))];
    const nx = (this.nx = Math.ceil(obra.ancho / L)), nz = (this.nz = Math.ceil(obra.fondo / L)); this.casilla = Array.from({ length: nx * nz }, () => []);
    const cubos = new Map<number, Caja[]>(), C = 2;
    for (const c of cajas) for (let k = Math.floor((c.z0 - r) / C); k <= Math.floor((c.z1 + r) / C); k++) for (let i = Math.floor((c.x0 - r) / C); i <= Math.floor((c.x1 + r) / C); i++) { const q = k * 500 + i; (cubos.get(q) ?? cubos.set(q, []).get(q)!).push(c); }
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
      const x = (i + 0.5) * L, z = (k + 0.5) * L, huecos = obra.huecos[Math.floor(z) * obra.ancho + Math.floor(x)]; if (!huecos?.length) continue;
      const cer = cubos.get(Math.floor(z / C) * 500 + Math.floor(x / C)) ?? [], hs = new Set<number>(); if (huecos[0].y0 === 0) hs.add(0);
      for (const c of cer) if (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1) hs.add(c.y1);
      for (const h of [...hs].sort((a, b) => a - b)) {
        if (!huecos.some((q) => h >= q.y0 - 0.01 && h + ALTO < q.y1)) continue;
        if (cer.some((c) => c.y1 > h + 0.01 && c.y0 < h + 0.5 && x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1)) continue; // (dentro de un peldaño o de una caja)
        if (cer.some((c) => c.y0 < h + ALTO && c.y1 > h + 0.45 && x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r)) continue;
        this.casilla[k * nx + i].push(this.px.length); this.px.push(x); this.py.push(h); this.pz.push(z);
      }
    }
    this.tapa = new Int16Array(this.px.length).fill(-1);
    puertas.forEach((c, id) => { for (let n = 0; n < this.px.length; n++) if (this.px[n] > c.x0 - r && this.px[n] < c.x1 + r && this.pz[n] > c.z0 - r && this.pz[n] < c.z1 + r && this.py[n] > c.y0 - 0.5 && this.py[n] < c.y1) this.tapa[n] = id; });
    for (let n = 0; n < this.px.length; n++) {
      const i = Math.floor(this.px[n] / L), k = Math.floor(this.pz[n] / L), v: number[] = [], lado = (a: number, b: number) => (i + a < 0 || k + b < 0 || i + a >= nx || k + b >= nz ? -1 : this.casilla[(k + b) * nx + i + a].find((m) => Math.abs(this.py[m] - this.py[n]) <= SUBE) ?? -1);
      const e = lado(1, 0), o = lado(-1, 0), s = lado(0, 1), t = lado(0, -1); for (const m of [e, o, s, t]) if (m >= 0) v.push(m);
      if (e >= 0 && s >= 0) v.push(lado(1, 1)); if (e >= 0 && t >= 0) v.push(lado(1, -1)); if (o >= 0 && s >= 0) v.push(lado(-1, 1)); if (o >= 0 && t >= 0) v.push(lado(-1, -1));
      this.vecinos.push(v.filter((m) => m >= 0));
    }
    // En montacargas se va de una parada a la siguiente (solo quien juega: los enemigos no lo cogen)
    if (monta) for (const p of pozos) if (!p.fijo) for (let n = 0; n < this.px.length; n++) { const x = this.px[n], z = this.pz[n]; if (x < p.x0 || x > p.x1 || z < p.z0 || z > p.z1) continue; for (const m of this.casilla[Math.floor(z / L) * nx + Math.floor(x / L)]) if (m !== n) this.vecinos[n].push(m); }
    if (monta) for (const [a, b] of saltos) { const m = this.nodo({ x: a[0], y: a[1], z: a[2] }), n = this.nodo({ x: b[0], y: b[1], z: b[2] }); if (m >= 0 && n >= 0) { this.vecinos[m].push(n); this.vecinos[n].push(m); } }
  }
  /** Nodos por los que ahora no se pasa (cubiertos de agua). */ hondos: Uint8Array | null = null;
  /** Nodo más cercano a un punto (a menos de `max` m); −1 si no hay. */
  nodo(p: P3, max = 1.6, abierto?: (id: number) => boolean): number {
    const i0 = Math.floor(p.x / L), k0 = Math.floor(p.z / L), R = Math.ceil(max / L); let m = -1, md = Infinity;
    for (let k = Math.max(0, k0 - R); k <= Math.min(this.nz - 1, k0 + R); k++) for (let i = Math.max(0, i0 - R); i <= Math.min(this.nx - 1, i0 + R); i++) for (const n of this.casilla[k * this.nx + i]) {
      if (abierto && this.tapa[n] >= 0 && !abierto(this.tapa[n])) continue;
      const d = Math.hypot(this.px[n] - p.x, this.pz[n] - p.z) + Math.abs(this.py[n] - p.y) * 2; if (d < md && Math.abs(this.py[n] - p.y) < 2.4) { md = d; m = n; }
    }
    return md <= max * 2 ? m : -1;
  }
  /** Nodos a los que se llega desde un punto con las puertas que se digan abiertas. */
  alcance(desde: P3, abierta: (id: number) => boolean = () => true): Uint8Array {
    const v = new Uint8Array(this.px.length), s = this.nodo(desde); if (s < 0) return v; const q = [s]; v[s] = 1;
    while (q.length) for (const m of this.vecinos[q.pop()!]) if (!v[m] && (this.tapa[m] < 0 || abierta(this.tapa[m]))) { v[m] = 1; q.push(m); }
    return v;
  }
  /** Camino de nodos (A*); null si no se llega. */
  camino(a: P3, b: P3, abierta: (id: number) => boolean = () => true): number[] | null {
    const s = this.nodo(a, 1.6, abierta), t = this.nodo(b, 2, abierta); if (s < 0 || t < 0) return null; if (s === t) return [s];
    const N = this.px.length, g = this.g?.length === N ? this.g : (this.g = new Float32Array(N)), prev = this.prev?.length === N ? this.prev : (this.prev = new Int32Array(N)); g.fill(Infinity); prev.fill(-1);
    const h = (n: number) => Math.hypot(this.px[n] - this.px[t], this.pz[n] - this.pz[t]) + Math.abs(this.py[n] - this.py[t]);
    const heap: number[] = [s], key: number[] = [h(s)], sw = (i: number, j: number) => { let q = heap[i]; heap[i] = heap[j]; heap[j] = q; q = key[i]; key[i] = key[j]; key[j] = q; }; g[s] = 0;
    while (heap.length) {
      const n = heap[0], kn = key[0], l = heap.length - 1; sw(0, l); heap.pop(); key.pop();
      for (let i = 0; 2 * i + 1 < l;) { const a1 = 2 * i + 1, a2 = a1 + 1; let m = i; if (a1 < l && key[a1] < key[m]) m = a1; if (a2 < l && key[a2] < key[m]) m = a2; if (m === i) break; sw(i, m); i = m; }
      if (n === t) { const out = [t]; for (let p = prev[t]; p >= 0; p = prev[p]) out.push(p); return out.reverse(); }
      if (kn > g[n] + h(n) + 1e-3) continue;
      for (const m of this.vecinos[n]) {
        if (this.hondos?.[m] && !this.hondos[n]) continue; // (quien ya está dentro puede salir)
        if (this.tapa[m] >= 0 && !abierta(this.tapa[m])) continue;
        const c = g[n] + Math.hypot(this.px[m] - this.px[n], this.pz[m] - this.pz[n]) + (this.vecinos[m].length < 8 ? 0.12 : 0); if (c >= g[m] - 1e-5) continue; // (algo más caro rozando paredes)
        g[m] = c; prev[m] = n; heap.push(m); key.push(c + h(m)); for (let q = heap.length - 1; q > 0;) { const p = (q - 1) >> 1; if (key[p] <= key[q]) break; sw(p, q); q = p; }
      }
    }
    return null;
  }
  private g?: Float32Array; private prev?: Int32Array;
  /** ¿Se va derecho de un punto a otro sin salirse de los nodos? */
  derecho(a: P3, b: P3, abierta: (id: number) => boolean = () => true): boolean {
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), n = Math.ceil(d / 0.25), ox = d ? (-dz / d) * 0.24 : 0, oz = d ? (dx / d) * 0.24 : 0; let y = a.y;
    const en = (x: number, z: number) => this.casilla[Math.floor(z / L) * this.nx + Math.floor(x / L)]?.find((q) => Math.abs(this.py[q] - y) <= SUBE) ?? -1;
    for (let i = 1; i <= n; i++) {
      const x = a.x + (dx * i) / n, z = a.z + (dz * i) / n, m = en(x, z); if (m < 0 || this.hondos?.[m] || (this.tapa[m] >= 0 && !abierta(this.tapa[m]))) return false;
      if (en(x + ox, z + oz) < 0 || en(x - ox, z - oz) < 0) return false; // (el cuerpo tiene ancho: si no, se roza la jamba y se queda uno enganchado)
      y = this.py[m];
    }
    return Math.abs(y - b.y) < 1.3; // (encima o debajo del destino, en otra planta, no es haber llegado)
  }
  /** Siguiente punto hacia `b`, o null si se puede ir derecho o no hay camino. */
  siguiente(a: P3, b: P3, abierta: (id: number) => boolean = () => true): P3 | null {
    if (this.derecho(a, b, abierta)) return null; const c = this.camino(a, b, abierta); if (!c || c.length < 2) return null;
    const p = (n: number) => ({ x: this.px[n], y: this.py[n], z: this.pz[n] }); let k = 1; for (let i = Math.min(c.length - 1, 14); i > 1; i--) if (this.derecho(a, p(c[i]), abierta)) { k = i; break; } return p(c[k]);
  }
}
