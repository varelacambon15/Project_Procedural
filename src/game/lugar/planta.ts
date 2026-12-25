// Del plano dibujado a mano (src/data/niveles) a geometría pura: huecos por celda, macizos con los que se choca y las caras
// que se ven (suelos, techos y paños de muro), ya fundidas en rectángulos grandes. Sin three ni pantalla: se prueba tal cual.
import type { Lado, Nivel, Sector } from "../../data/niveles/tipos";

export interface Caja { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number }
export interface Hueco { y0: number; y1: number; s: Sector }
export interface Rect { x0: number; z0: number; x1: number; z1: number; y: number; s: Sector }
/** Paño de muro: va de `a` a `b` a lo largo de su eje, en el plano `en`, y mira hacia `mira`. */
export interface Pano { mira: Lado; en: number; a: number; b: number; y0: number; y1: number; /** Suelo y techo del hueco al que da. */ suelo: number; techo: number; s: Sector; /** Los extremos doblan hacia dentro (rincón) o hacia fuera (esquina o vano). */ rincon: [boolean, boolean] }
export interface Obra { ancho: number; fondo: number; alto: number; huecos: Hueco[][]; macizos: Caja[]; suelos: Rect[]; techos: Rect[]; panos: Pano[] }

const LADOS: [Lado, number, number][] = [["n", 0, -1], ["s", 0, 1], ["e", 1, 0], ["o", -1, 0]];
/** Hacia dónde mira cada lado: [x, z] y giro en Y (0 = +z). */
export const NORMAL: Record<Lado, readonly [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], o: [-1, 0] };
export const GIRO: Record<Lado, number> = { s: 0, e: Math.PI / 2, n: Math.PI, o: -Math.PI / 2 };

/** Quita a [y0, y1] los tramos abiertos de `h`: lo que queda es pared. */
function resta(y0: number, y1: number, h: readonly Hueco[]): [number, number][] {
  let l: [number, number][] = [[y0, y1]];
  for (const q of h) l = l.flatMap(([a, b]) => (q.y1 <= a || q.y0 >= b ? [[a, b]] : [[a, q.y0], [q.y1, b]].filter(([p, r]) => r - p > 1e-6)) as [number, number][]);
  return l;
}

export function levanta(n: Nivel): Obra {
  const W = n.ancho, D = n.fondo, huecos: Hueco[][] = Array.from({ length: W * D }, () => []);
  let alto = 0;
  for (const pl of n.plantas) pl.forEach((fila, z) => { for (let x = 0; x < fila.length; x++) { const c = fila[x]; if (c === "." || c === " ") continue; const s = n.leyenda[c]; if (!s) throw new Error(`${n.id}: letra «${c}» sin leyenda en (${x}, ${z})`); huecos[z * W + x].push({ y0: s.suelo, y1: s.techo, s }); alto = Math.max(alto, s.techo); } });
  for (const h of huecos) h.sort((a, b) => a.y0 - b.y0);
  alto += 0.6;
  const en = (x: number, z: number) => (x < 0 || z < 0 || x >= W || z >= D ? [] : huecos[z * W + x]);
  const obra: Obra = { ancho: W, fondo: D, alto, huecos, macizos: [], suelos: [], techos: [], panos: [] };

  // ---------- Rectángulos por clave (voraz: ancho y luego fondo) ----------
  const funde = (clave: (x: number, z: number) => string[], pon: (k: string, x0: number, z0: number, x1: number, z1: number) => void) => {
    const claves = Array.from({ length: W * D }, (_, i) => clave(i % W, Math.floor(i / W))), hecho = claves.map(() => new Set<string>());
    for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) for (const k of claves[z * W + x]) {
      if (hecho[z * W + x].has(k)) continue;
      const libre = (a: number, b: number) => a < W && b < D && claves[b * W + a].includes(k) && !hecho[b * W + a].has(k);
      let x1 = x; while (libre(x1 + 1, z)) x1++;
      let z1 = z; while (z1 + 1 < D) { let ok = true; for (let a = x; ok && a <= x1; a++) ok = libre(a, z1 + 1); if (!ok) break; z1++; }
      for (let b = z; b <= z1; b++) for (let a = x; a <= x1; a++) hecho[b * W + a].add(k);
      pon(k, x, z, x1 + 1, z1 + 1);
    }
  };
  // Macizos: lo que no es hueco, solo cerca de donde se está (lo de detrás de los muros no lo toca nadie)
  const cerca = (x: number, z: number) => { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (en(x + a, z + b).length) return true; return false; };
  funde((x, z) => (cerca(x, z) ? resta(0, alto, en(x, z)).map(([a, b]) => `${a}|${b}`) : []), (k, x0, z0, x1, z1) => { const [y0, y1] = k.split("|").map(Number); obra.macizos.push({ x0, y0, z0, x1, y1, z1 }); });
  // Suelos y techos por sector
  const letras = Object.keys(n.leyenda), letra = new Map(letras.map((c) => [n.leyenda[c], c]));
  funde((x, z) => en(x, z).map((h) => letra.get(h.s)!), (k, x0, z0, x1, z1) => { const s = n.leyenda[k]; obra.suelos.push({ x0, z0, x1, z1, y: s.suelo, s }); obra.techos.push({ x0, z0, x1, z1, y: s.techo, s }); });
  // Paños de muro
  for (const [mira0, dx, dz] of LADOS) {
    const alLargoX = dz !== 0, N = alLargoX ? D : W, M = alLargoX ? W : D;
    // (la pared está en el lado (dx, dz) de la celda: mira hacia el contrario)
    const mira: Lado = mira0 === "n" ? "s" : mira0 === "s" ? "n" : mira0 === "e" ? "o" : "e";
    for (let f = 0; f < N; f++) {
      let abiertos = new Map<string, Pano>();
      for (let c = 0; c <= M; c++) {
        const x = alLargoX ? c : f, z = alLargoX ? f : c, sig = new Map<string, Pano>();
        if (c < M) for (const h of en(x, z)) for (const [y0, y1] of resta(h.y0, h.y1, en(x + dx, z + dz))) {
          const k = `${y0}|${y1}|${letra.get(h.s)}`, ya = abiertos.get(k);
          if (ya) { ya.b = c + 1; sig.set(k, ya); }
          else { const p: Pano = { mira, en: f + (dx + dz > 0 ? 1 : 0), a: c, b: c + 1, y0, y1, suelo: h.y0, techo: h.y1, s: h.s, rincon: [false, false] }; obra.panos.push(p); sig.set(k, p); }
        }
        abiertos = sig;
      }
    }
  }
  for (const p of obra.panos) {
    const alLargoX = p.mira === "n" || p.mira === "s", dentro = NORMAL[p.mira], ym = (p.y0 + p.y1) / 2, u = Math.floor(p.en + (alLargoX ? dentro[1] : dentro[0]) * 0.5);
    const abierto = (c: number) => en(alLargoX ? c : u, alLargoX ? u : c).some((h) => h.y0 < ym && h.y1 > ym);
    p.rincon = [!abierto(p.a - 1), !abierto(p.b)];
  }
  return obra;
}
/** Hueco (zona) en el que está un punto; null si es macizo. */
export function huecoEn(o: Obra, x: number, y: number, z: number): Hueco | null {
  const cx = Math.floor(x), cz = Math.floor(z); if (cx < 0 || cz < 0 || cx >= o.ancho || cz >= o.fondo) return null;
  const l = o.huecos[cz * o.ancho + cx]; let m: Hueco | null = null; for (const h of l) if (y >= h.y0 - 0.3 && y < h.y1 + 0.3) m = h; return m;
}
/** Peldaños de una escalera: cajas de 0,3 m de huella con contrahuella ≤ 0,2 m. */
export function peldanos(e: Nivel["escaleras"][number]): Caja[] {
  const n = Math.round((e.y1 - e.y0) / 0.2), dy = (e.y1 - e.y0) / n, [dx, dz] = NORMAL[e.sube], out: Caja[] = [];
  for (let i = 0; i < n; i++) {
    const c = i * 0.3 + 0.15, x = e.x + dx * c, z = e.z + dz * c, hx = dx ? 0.15 : e.ancho / 2, hz = dz ? 0.15 : e.ancho / 2, y1 = e.y0 + (i + 1) * dy;
    out.push({ x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz, y0: e.maciza ? e.y0 : Math.max(e.y0, y1 - 0.42), y1 });
  }
  return out;
}
/** Largo en planta de una escalera. */
export const largoEscalera = (e: { y0: number; y1: number }) => Math.round((e.y1 - e.y0) / 0.2) * 0.3;
