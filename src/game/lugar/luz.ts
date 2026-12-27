// Luz cocida de los niveles a mano: sin luces reales. Se calcula una vez al montar el nivel, sobre una rejilla de vóxeles de
// 0,25 m, qué lámparas ve cada punto (con sombra blanda y rincones oscuros), en dos estados: emergencia y con corriente.
// Puro: matrices de números; las texturas las hace obra.ts.
import type { Caja } from "./planta";

export interface Foco { x: number; y: number; z: number; /** Color por fuerza. */ r: number; g: number; b: number; /** Medio largo de la fuente en x y en z (sombra blanda). */ lx: number; lz: number; alcance: number; /** 0 = emergencia, 1 = con corriente, 2 = siempre. */ estado: 0 | 1 | 2; /** Alumbra hacia abajo (1) o a todas partes (0). */ baja: number }
const V = 0.25;
export class Voxeles {
  readonly nx: number; readonly ny: number; readonly nz: number; readonly v: Uint8Array;
  constructor(ancho: number, alto: number, fondo: number) { this.nx = Math.ceil(ancho / V); this.ny = Math.ceil(alto / V); this.nz = Math.ceil(fondo / V); this.v = new Uint8Array(this.nx * this.ny * this.nz); }
  /** Marca los vóxeles cuyo centro cae dentro de la caja. */
  pon(c: Caja, valor = 1) {
    const i0 = Math.max(0, Math.ceil(c.x0 / V - 0.5)), i1 = Math.min(this.nx - 1, Math.floor(c.x1 / V - 0.5 - 1e-6)), j0 = Math.max(0, Math.ceil(c.y0 / V - 0.5)), j1 = Math.min(this.ny - 1, Math.floor(c.y1 / V - 0.5 - 1e-6)), k0 = Math.max(0, Math.ceil(c.z0 / V - 0.5)), k1 = Math.min(this.nz - 1, Math.floor(c.z1 / V - 0.5 - 1e-6));
    for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) { const f = (k * this.ny + j) * this.nx; this.v.fill(valor, f + i0, f + i1 + 1); }
  }
  lleno(x: number, y: number, z: number) { const i = Math.floor(x / V), j = Math.floor(y / V), k = Math.floor(z / V); return i < 0 || j < 0 || k < 0 || i >= this.nx || j >= this.ny || k >= this.nz || this.v[(k * this.ny + j) * this.nx + i] !== 0; }
  /** ¿Se ve el cielo en esa dirección? (salirse por arriba o por los lados es cielo) */
  alCielo(x: number, y: number, z: number, d: readonly [number, number, number]) { const { nx, ny, nz, v } = this, s = 0.8; for (let t = 1; t < 400; t++) { const i = Math.floor(x / V + d[0] * t * s), j = Math.floor(y / V + d[1] * t * s), k = Math.floor(z / V + d[2] * t * s); if (j >= ny || i < 4 || k < 4 || i >= nx - 4 || k >= nz - 4) return j >= 14; if (v[(k * ny + j) * nx + i]) return false; } return true; }
  /** ¿Hay línea libre entre dos puntos? (los vóxeles de los dos extremos no cuentan) */
  libre(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const { nx, ny, nz, v } = this; let x = ax / V, y = ay / V, z = az / V; const ex = bx / V, ey = by / V, ez = bz / V, dx = ex - x, dy = ey - y, dz = ez - z;
    let i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); const fi = Math.floor(ex), fj = Math.floor(ey), fk = Math.floor(ez);
    const si = dx > 0 ? 1 : -1, sj = dy > 0 ? 1 : -1, sk = dz > 0 ? 1 : -1, tx = dx ? Math.abs(1 / dx) : Infinity, ty = dy ? Math.abs(1 / dy) : Infinity, tz = dz ? Math.abs(1 / dz) : Infinity;
    let mx = dx ? (dx > 0 ? i + 1 - x : x - i) * tx : Infinity, my = dy ? (dy > 0 ? j + 1 - y : y - j) * ty : Infinity, mz = dz ? (dz > 0 ? k + 1 - z : z - k) * tz : Infinity;
    for (let n = 0; n < 400; n++) {
      if (i === fi && j === fj && k === fk) return true;
      if (mx <= my && mx <= mz) { if (mx > 1) return true; i += si; mx += tx; } else if (my <= mz) { if (my > 1) return true; j += sj; my += ty; } else { if (mz > 1) return true; k += sk; mz += tz; }
      if (i === fi && j === fj && k === fk) return true;
      if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) return false;
      if (v[(k * ny + j) * nx + i]) return false;
    }
    return true;
  }
}
/** Direcciones de la semiesfera para los rincones (6 inclinadas y una derecha), en ejes (u, v, normal). */
const RAYOS = [0, 1, 2, 3, 4, 5].map((i) => { const a = (i * Math.PI) / 3 + 0.4, s = i % 2 ? 0.92 : 0.72; return [Math.cos(a) * s, Math.sin(a) * s, Math.sqrt(1 - s * s)] as const; });

export class Cocina {
  /** Focos por casilla de 4 m, para no mirarlos todos en cada punto. */
  private celdas = new Map<number, Foco[]>();
  constructor(readonly vox: Voxeles, readonly focos: readonly Foco[], readonly relleno: (x: number, y: number, z: number, estado: 0 | 1) => readonly [number, number, number], /** Sol: dirección (hacia él) y color. */ readonly sol: { d: readonly [number, number, number]; r: number; g: number; b: number } | null = null, /** El relleno se mira delante de la pared y no en su plano (si no, la mitad de los muros se quedan sin él). */ readonly justo = false) {}
  private cerca(x: number, z: number): Foco[] {
    const cx = Math.floor(x / 4), cz = Math.floor(z / 4), k = cz * 1000 + cx; let l = this.celdas.get(k);
    if (!l) { const mx = cx * 4 + 2, mz = cz * 4 + 2; l = this.focos.filter((f) => Math.hypot(f.x - mx, f.z - mz) < f.alcance + 2.9); this.celdas.set(k, l); }
    return l;
  }
  /** Luz que llega a un punto con normal `n`: [r, g, b] en emergencia y [r, g, b] con corriente, escrita en `out` desde `o`. */
  punto(x: number, y: number, z: number, nx: number, ny: number, nz: number, out: Float32Array, o: number, fina = true) {
    const px = x + nx * 0.14, py = y + ny * 0.14, pz = z + nz * 0.14, q = this.justo ? [px, py, pz] as const : [x, y, z] as const, a = this.relleno(...q, 0), b = this.relleno(...q, 1);
    let ao = 1;
    if (fina) {
      // Rincones: rayos cortos; cuenta más lo que tapa de cerca
      const ux = Math.abs(ny) > 0.5 ? 1 : 0, uy = Math.abs(ny) > 0.5 ? 0 : 1, wx = ny * 0 - nz * uy, wy = nz * ux, wz = nx * uy - ny * ux; let s = 0;
      for (const [p, q, r] of RAYOS) { const dx = ux * p + wx * q + nx * r, dy = uy * p + wy * q + ny * r, dz = wz * q + nz * r; let t = 1; for (let d = 0.3; d <= 1.5; d += 0.3) if (this.vox.lleno(px + dx * d, py + dy * d, pz + dz * d)) { t = d / 1.7; break; } s += t; }
      ao = 0.18 + 0.82 * (s / RAYOS.length);
    }
    out[o] = a[0] * ao; out[o + 1] = a[1] * ao; out[o + 2] = a[2] * ao; out[o + 3] = b[0] * ao; out[o + 4] = b[1] * ao; out[o + 5] = b[2] * ao;
    const dao = 0.45 + 0.55 * ao;
    if (this.sol) { const { d, r, g, b: az } = this.sol, c = d[0] * nx + d[1] * ny + d[2] * nz; if (c > 0 && this.vox.alCielo(px, py, pz, d)) { const k = c * dao; out[o] += r * k; out[o + 1] += g * k; out[o + 2] += az * k; out[o + 3] += r * k; out[o + 4] += g * k; out[o + 5] += az * k; } }
    for (const f of this.cerca(x, z)) {
      const dx = f.x - px, dy = f.y - py, dz = f.z - pz, d2 = dx * dx + dy * dy + dz * dz; if (d2 > f.alcance * f.alcance) continue;
      const d = Math.sqrt(d2) + 1e-4, cos = (dx * nx + dy * ny + dz * nz) / d; if (cos <= -0.15) continue;
      const w = Math.max(0, cos * 0.87 + 0.13), abajo = 1 - f.baja + f.baja * Math.max(0.06, dy / d), borde = 1 - (d2 / (f.alcance * f.alcance)) ** 2, e = (w * abajo * borde * borde) / (d2 + 0.7); if (e * Math.max(f.r, f.g, f.b) < 0.004) continue;
      const largo = Math.max(f.lx, f.lz), n = !fina ? 1 : largo > 0.4 ? 3 : 1; let ve = 0;
      for (let i = 0; i < n; i++) { const t = n > 1 ? (i / (n - 1)) * 1.6 - 0.8 : 0; if (this.vox.libre(px, py, pz, f.x + t * f.lx, f.y, f.z + t * f.lz)) ve++; }
      if (!ve) continue; const k = (e * ve * dao) / n;
      if (f.estado !== 1) { out[o] += f.r * k; out[o + 1] += f.g * k; out[o + 2] += f.b * k; }
      if (f.estado !== 0) { out[o + 3] += f.r * k; out[o + 4] += f.g * k; out[o + 5] += f.b * k; }
    }
  }
}

/** Reparto de piezas rectangulares en una lámina, por baldas. Medidas en téxeles; deja 1 de margen por lado. */
export class Lamina {
  private baldas: { y: number; h: number; x: number }[] = []; private y = 0;
  constructor(readonly ancho: number) {}
  get alto() { return this.y; }
  pon(w: number, h: number): [number, number] {
    let b = this.baldas.find((k) => h <= k.h && h > k.h * 0.7 && k.x + w <= this.ancho);
    if (!b) { b = { y: this.y, h, x: 0 }; this.y += h; this.baldas.push(b); }
    const at: [number, number] = [b.x, b.y]; b.x += w; return at;
  }
}
/** De luz a byte (raíz, hasta 4): lo deshace el sombreador con `(4·t)²/4`. */
export const codifica = (v: number) => Math.max(0, Math.min(255, Math.round(Math.sqrt(Math.max(0, v) / 4) * 255)));
