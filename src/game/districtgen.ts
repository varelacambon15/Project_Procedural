// Cacería del clon (contenido 03/12, punto 3, opción A): generador PURO del distrito de ciudad (sin three ni DOM; lo usa
// clonehunt.ts y lo prueba tests/districtgen.test.ts). Coordenadas locales en metros, centradas en 0, +Y arriba.
//  - Unos 200 × 200 m: calles en cuadrícula (avenidas más anchas), manzanas partidas en 1–3 edificios bajos con
//    callejones entre ellos y tejados planos a los que se llega con el gancho.
//  - Un anillo de rascacielos cierra el borde (se pierden en la niebla); no tienen tejado accesible.
//  - Grafo de navegación para el clon: cruces de calle unidos por las calles (las calles están libres por
//    construcción), puntos de acceso al pie de cada edificio bajo y el centro de su tejado (subir = gancho, bajar = saltar).
//  - Terminales, salidas, extracción y decorado (rótulos, hologramas gigantes, rejillas de vapor, puestos, cables).
import { mulberry32, type Rng } from "../weapons/rng";

export const DISTRICT = {
  /** Lado del distrito (m) y fondo del anillo de rascacielos del borde. */ size: 200, edge: 14,
  /** Ancho de calle y de avenida; cada cuántas calles hay una avenida. */ street: [9, 12] as [number, number], avenue: 15, avenueEvery: 3,
  /** Lado de manzana (m) y ancho de callejón entre edificios. */ block: [22, 34] as [number, number], alley: 3.5,
  /** Alturas: bajos (tejado accesible), medios y rascacielos del borde. */ low: [5, 14] as [number, number], mid: [16, 24] as [number, number], tower: [45, 110] as [number, number],
  /** Terminales, rótulos, hologramas, rejillas de vapor, puestos y cables. */ terminals: 5, holos: 5, vents: 16, stalls: 9, cables: 28,
} as const;

export interface P3 { x: number; y: number; z: number }
export interface Bld {
  /** Centro de la planta y medidas (m); la base está en y = 0. */ x: number; z: number; w: number; d: number; h: number;
  tower: boolean; /** Tejado accesible (edificios bajos y medios). */ roof: boolean;
}
export type LinkKind = "walk" | "zip" | "drop";
export interface NavNode { x: number; y: number; z: number; /** Edificio si es un tejado. */ roof?: number; links: { to: number; kind: LinkKind }[] }
/** Cara de un edificio que da a una calle: punto en la fachada, normal hacia la calle y ancho de la cara. */
export interface Face { b: number; x: number; z: number; nx: number; nz: number; w: number }
export interface Sign { x: number; y: number; z: number; nx: number; nz: number; w: number; h: number; text: number; color: number; vertical: boolean }
export interface Holo { x: number; y: number; z: number; nx: number; nz: number; w: number; h: number; ad: number; color: number }
export interface Stall { x: number; z: number; nx: number; nz: number; w: number; color: number }
export interface District {
  seed: number; size: number; blds: Bld[]; nodes: NavNode[];
  /** Calles: tramos [desde, hasta] en X (calles que corren a lo largo de Z) y en Z. */ streetsX: [number, number][]; streetsZ: [number, number][];
  terminals: P3[]; spawn: { player: P3; yaw: number; clone: P3 }; extract: P3;
  signs: Sign[]; holos: Holo[]; vents: P3[]; stalls: Stall[]; cables: [P3, P3][]; faces: Face[];
}

/** Paleta: naranja de neón, cian y magenta (sobre azul petróleo). */
export const NEON = [0xff8a2a, 0x36e0ff, 0xff3fb4] as const;
/** Textos de los rótulos (inventados) y anuncios de los hologramas. */
export const SIGN_TEXTS = ["NOVA RAMEN", "KAIRO", "DATAHAUS", "SYNTH·LIFE", "OKAMI 24H", "VOLTA", "MERIDIAN", "HIKARI", "PROCNET", "LUMEN BAR", "ZERO KARMA", "NEURO·SPA", "HOTEL ARCO", "ORBITA", "TSUKI", "PACHI·NEON"] as const;
export const HOLO_ADS = ["ORBITA", "SYNTH·LIFE", "NOVA", "KAIRO", "LUMEN"] as const;

const range = (r: Rng, [a, b]: readonly [number, number]) => a + r() * (b - a);

/** Reparte [a, b] en manzanas separadas por calles: devuelve los tramos de calle (la primera y la última pegadas al borde). */
function cuts(r: Rng, a: number, b: number): [number, number][] {
  const out: [number, number][] = [];
  let x = a, i = 0;
  for (let guard = 0; guard < 4096; guard++) { // (tope: cada vuelta avanza al menos una calle; nunca se alcanza)
    const w = i % DISTRICT.avenueEvery === DISTRICT.avenueEvery - 1 ? DISTRICT.avenue : range(r, DISTRICT.street);
    out.push([x, x + w]); x += w; i++;
    const rest = b - x;
    if (rest < DISTRICT.block[0] + DISTRICT.street[0]) { out[out.length - 1][1] = b; break; } // (el último tramo llega al borde)
    let blk = range(r, DISTRICT.block);
    if (rest - blk < DISTRICT.block[0] + 2 * DISTRICT.street[0]) blk = rest - DISTRICT.street[1]; // (cierra con una calle)
    x += blk;
  }
  return out;
}

const dist2 = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

export function generateDistrict(seed: number): District {
  const r = mulberry32(seed >>> 0), S = DISTRICT.size, H = S / 2, E = DISTRICT.edge;
  const inner0 = -H + E, inner1 = H - E;
  const streetsX = cuts(r, inner0, inner1), streetsZ = cuts(r, inner0, inner1);
  const blds: Bld[] = [];

  // Manzanas entre calles: 1–3 edificios a lo largo del lado largo, con callejones
  for (let i = 0; i < streetsX.length - 1; i++) for (let j = 0; j < streetsZ.length - 1; j++) {
    const x0 = streetsX[i][1], x1 = streetsX[i + 1][0], z0 = streetsZ[j][1], z1 = streetsZ[j + 1][0];
    const alongX = x1 - x0 >= z1 - z0, len = alongX ? x1 - x0 : z1 - z0;
    const n = len > 30 ? 1 + Math.floor(r() * 3) : 1 + Math.floor(r() * 2);
    const gaps = n - 1, part = (len - gaps * DISTRICT.alley) / n;
    // (a lo ancho: si la manzana es honda, a veces se parte también en dos con un callejón)
    const wide = alongX ? z1 - z0 : x1 - x0, m = wide > 24 && r() < 0.6 ? 2 : 1, wpart = (wide - (m - 1) * DISTRICT.alley) / m;
    for (let k = 0; k < n; k++) for (let q = 0; q < m; q++) {
      const a = (alongX ? x0 : z0) + k * (part + DISTRICT.alley), b = a + part;
      const c = (alongX ? z0 : x0) + q * (wpart + DISTRICT.alley), e = c + wpart;
      const mid = r() < 0.18, h = Math.round(range(r, mid ? DISTRICT.mid : DISTRICT.low) * 2) / 2;
      const bx = alongX ? (a + b) / 2 : (c + e) / 2, bz = alongX ? (c + e) / 2 : (a + b) / 2;
      blds.push({ x: bx, z: bz, w: alongX ? part : wpart, d: alongX ? wpart : part, h, tower: false, roof: true });
    }
  }
  // Anillo de rascacielos: cuatro bandas de torres contiguas (cierran el distrito)
  const ring = (fixed: "x" | "z", c: number) => {
    let s = -H;
    while (s < H - 0.01) {
      let w = Math.min(H - s, 10 + r() * 8); if (H - s - w < 4) w = H - s; // (sin rodajas finas al final)
      const h = Math.round(range(r, DISTRICT.tower));
      blds.push(fixed === "x" ? { x: c, z: s + w / 2, w: E, d: w, h, tower: true, roof: false } : { x: s + w / 2, z: c, w: w, d: E, h, tower: true, roof: false });
      s += w;
    }
  };
  ring("x", -H + E / 2); ring("x", H - E / 2);
  // (las bandas norte y sur sin las esquinas, que ya cubren las de este y oeste)
  { const save = blds.length; ring("z", -H + E / 2); ring("z", H - E / 2); for (let i = blds.length - 1; i >= save; i--) { const b = blds[i]; if (Math.abs(b.x) + b.w / 2 > H - E + 0.01) { const x0 = Math.max(b.x - b.w / 2, -H + E), x1 = Math.min(b.x + b.w / 2, H - E); if (x1 - x0 < 3) { blds.splice(i, 1); continue; } b.x = (x0 + x1) / 2; b.w = x1 - x0; } } }

  // ---------- Grafo de navegación ----------
  const nodes: NavNode[] = [];
  const cx = streetsX.map(([a, b]) => (a + b) / 2), cz = streetsZ.map(([a, b]) => (a + b) / 2);
  const grid: number[][] = cx.map((x) => cz.map((z) => nodes.push({ x, y: 0, z, links: [] }) - 1));
  const link = (a: number, b: number, kind: LinkKind = "walk") => { nodes[a].links.push({ to: b, kind }); if (kind === "walk") nodes[b].links.push({ to: a, kind }); };
  // Calles: cada calle es una cadena de nodos ordenada; los accesos a tejados se insertan en su tramo
  const chainsX: Map<number, { t: number; n: number }[]> = new Map(), chainsZ: Map<number, { t: number; n: number }[]> = new Map();
  cx.forEach((_, i) => chainsX.set(i, cz.map((z, j) => ({ t: z, n: grid[i][j] }))));
  cz.forEach((_, j) => chainsZ.set(j, cx.map((x, i) => ({ t: x, n: grid[i][j] }))));
  // Caras que dan a la calle (para rótulos, puestos y accesos)
  const faces: Face[] = [];
  blds.forEach((b, bi) => {
    if (b.tower) {
      // (torres: solo la cara que mira al interior, para hologramas)
      const nx = Math.abs(b.x) > H - E - 0.01 ? -Math.sign(b.x) : 0, nz = nx === 0 ? -Math.sign(b.z) : 0;
      faces.push({ b: bi, x: b.x + nx * b.w / 2, z: b.z + nz * b.d / 2, nx, nz, w: nx ? b.d : b.w });
      return;
    }
    const ends = (v: number, list: [number, number][]) => list.some(([, c]) => Math.abs(c - v) < 0.05);
    const starts = (v: number, list: [number, number][]) => list.some(([a]) => Math.abs(a - v) < 0.05);
    if (ends(b.x - b.w / 2, streetsX)) faces.push({ b: bi, x: b.x - b.w / 2, z: b.z, nx: -1, nz: 0, w: b.d });
    if (starts(b.x + b.w / 2, streetsX)) faces.push({ b: bi, x: b.x + b.w / 2, z: b.z, nx: 1, nz: 0, w: b.d });
    if (ends(b.z - b.d / 2, streetsZ)) faces.push({ b: bi, x: b.x, z: b.z - b.d / 2, nx: 0, nz: -1, w: b.w });
    if (starts(b.z + b.d / 2, streetsZ)) faces.push({ b: bi, x: b.x, z: b.z + b.d / 2, nx: 0, nz: 1, w: b.w });
  });
  // Tejados: nodo en el centro del tejado y un acceso en el eje de la calle frente a una de sus caras
  blds.forEach((b, bi) => {
    if (!b.roof) return;
    const f = faces.find((q) => q.b === bi); if (!f) return;
    const roof = nodes.push({ x: b.x, y: b.h, z: b.z, roof: bi, links: [] }) - 1;
    let acc: number;
    if (f.nx !== 0) { // calle que corre a lo largo de Z, en x = eje
      const si = streetsX.findIndex(([a, c]) => Math.abs((f.nx < 0 ? c : a) - f.x) < 0.05);
      acc = nodes.push({ x: cx[si], y: 0, z: b.z, links: [] }) - 1; chainsX.get(si)!.push({ t: b.z, n: acc });
    } else {
      const sj = streetsZ.findIndex(([a, c]) => Math.abs((f.nz < 0 ? c : a) - f.z) < 0.05);
      acc = nodes.push({ x: b.x, y: 0, z: cz[sj], links: [] }) - 1; chainsZ.get(sj)!.push({ t: b.x, n: acc });
    }
    link(acc, roof, "zip"); link(roof, acc, "drop");
  });
  for (const ch of [...chainsX.values(), ...chainsZ.values()]) { ch.sort((a, b) => a.t - b.t); for (let k = 1; k < ch.length; k++) link(ch[k - 1].n, ch[k].n); }

  // ---------- Salidas, terminales y extracción (en cruces) ----------
  const cross = grid.flat();
  const corner = cross.reduce((best, n) => (nodes[n].x + nodes[n].z < nodes[best].x + nodes[best].z ? n : best), cross[0]);
  const pl = nodes[corner];
  const clone = cross.reduce((best, n) => (dist2(nodes[n], pl) > dist2(nodes[best], pl) ? n : best), cross[0]);
  const chosen = [corner, clone];
  const terminals: P3[] = [];
  for (let k = 0; k < DISTRICT.terminals; k++) { // (muestreo del más alejado: repartidos por todo el distrito)
    let best = -1, bd = -1;
    for (const n of cross) { if (chosen.includes(n)) continue; const d = Math.min(...chosen.map((c) => dist2(nodes[c], nodes[n]))) + r() * 6; if (d > bd) { bd = d; best = n; } }
    chosen.push(best); terminals.push({ x: nodes[best].x, y: 0, z: nodes[best].z });
  }
  const far = cross.filter((n) => !chosen.includes(n) && dist2(nodes[n], pl) > 70 && dist2(nodes[n], nodes[clone]) > 50);
  const ex = far.length ? far[Math.floor(r() * far.length)] : clone;
  const yaw = Math.atan2(-(nodes[clone].x - pl.x), -(nodes[clone].z - pl.z));

  // ---------- Decorado ----------
  const low = faces.filter((f) => !blds[f.b].tower), towers = faces.filter((f) => blds[f.b].tower);
  const signs: Sign[] = [];
  for (const f of low) {
    if (r() > 0.55) continue;
    const b = blds[f.b], vertical = r() < 0.35 && b.h > 7;
    const w = vertical ? 1.1 : Math.min(f.w * 0.6, 3 + r() * 4), h = vertical ? Math.min(b.h - 3, 3.5 + r() * 3) : 0.9 + r() * 0.6;
    const along = (r() - 0.5) * Math.max(0, f.w - w - 1);
    const y = vertical ? 3 + h / 2 : Math.min(b.h - h / 2 - 0.4, 3.2 + r() * Math.max(0, b.h - 5));
    signs.push({ x: f.x + (f.nx ? 0 : along) + f.nx * 0.08, y, z: f.z + (f.nz ? 0 : along) + f.nz * 0.08, nx: f.nx, nz: f.nz, w, h, text: Math.floor(r() * SIGN_TEXTS.length), color: NEON[Math.floor(r() * 3)], vertical });
  }
  const holos: Holo[] = [];
  const tw = [...towers].sort(() => r() - 0.5);
  for (let k = 0; k < Math.min(DISTRICT.holos, tw.length); k++) {
    const f = tw[k], b = blds[f.b], hh = 16 + r() * 10;
    holos.push({ x: f.x + f.nx * 1.5, y: Math.min(b.h - hh / 2 - 2, 22 + r() * 18), z: f.z + f.nz * 1.5, nx: f.nx, nz: f.nz, w: Math.min(f.w - 1, hh * 0.55), h: hh, ad: k % HOLO_ADS.length, color: NEON[k % 3] });
  }
  // Rejillas de vapor (en la acera), puestos callejeros (contra la fachada) y cables entre fachadas enfrentadas
  const vents: P3[] = [], stalls: Stall[] = [], cables: [P3, P3][] = [];
  for (let k = 0; k < DISTRICT.vents; k++) { const f = low[Math.floor(r() * low.length)]; const t = (r() - 0.5) * (f.w - 2); vents.push({ x: f.x + f.nx * 2.2 + (f.nx ? 0 : t), y: 0, z: f.z + f.nz * 2.2 + (f.nz ? 0 : t) }); }
  const used = new Set<number>();
  for (let k = 0; k < DISTRICT.stalls * 4 && stalls.length < DISTRICT.stalls; k++) {
    const fi = Math.floor(r() * low.length); if (used.has(fi)) continue; const f = low[fi]; if (f.w < 6) continue; used.add(fi);
    const t = (r() - 0.5) * (f.w - 5);
    stalls.push({ x: f.x + f.nx * 1.3 + (f.nx ? 0 : t), z: f.z + f.nz * 1.3 + (f.nz ? 0 : t), nx: f.nx, nz: f.nz, w: 2.4 + r() * 1.4, color: NEON[Math.floor(r() * 3)] });
  }
  for (let k = 0; k < DISTRICT.cables * 6 && cables.length < DISTRICT.cables; k++) {
    const a = low[Math.floor(r() * low.length)];
    // la cara de enfrente: misma normal opuesta, dentro de la anchura de calle y solapando a lo largo
    const opp = low.filter((q) => q.nx === -a.nx && q.nz === -a.nz && (a.nx ? Math.abs(q.z - a.z) < (q.w + a.w) / 2 - 2 && (q.x - a.x) * a.nx > 0 && (q.x - a.x) * a.nx < 17 : Math.abs(q.x - a.x) < (q.w + a.w) / 2 - 2 && (q.z - a.z) * a.nz > 0 && (q.z - a.z) * a.nz < 17));
    if (!opp.length) continue;
    const b = opp[Math.floor(r() * opp.length)];
    const ha = blds[a.b].h, hb = blds[b.b].h, y = Math.min(ha, hb) - 0.6 - r() * 2.5; if (y < 4.5) continue;
    const t = a.nx ? (Math.max(a.z - a.w / 2, b.z - b.w / 2) + Math.min(a.z + a.w / 2, b.z + b.w / 2)) / 2 : (Math.max(a.x - a.w / 2, b.x - b.w / 2) + Math.min(a.x + a.w / 2, b.x + b.w / 2)) / 2;
    const j = (r() - 0.5) * 3;
    cables.push(a.nx ? [{ x: a.x, y, z: t + j }, { x: b.x, y: y - r(), z: t + j + (r() - 0.5) * 2 }] : [{ x: t + j, y, z: a.z }, { x: t + j + (r() - 0.5) * 2, y: y - r(), z: b.z }]);
  }

  return {
    seed, size: S, blds, nodes, streetsX, streetsZ, faces,
    terminals, spawn: { player: { x: pl.x, y: 0, z: pl.z }, yaw, clone: { x: nodes[clone].x, y: 0, z: nodes[clone].z } },
    extract: { x: nodes[ex].x, y: 0, z: nodes[ex].z }, signs, holos, vents, stalls, cables,
  };
}

// ---------- Consultas (las usa la IA del clon) ----------
/** ¿El punto (a la altura de la calle) está dentro de algún edificio (con margen)? */
export function insideBuilding(d: District, x: number, z: number, margin = 0.4): boolean {
  for (const b of d.blds) if (Math.abs(x - b.x) < b.w / 2 + margin && Math.abs(z - b.z) < b.d / 2 + margin) return true;
  return false;
}
/** Edificio cuyo tejado contiene el punto (x, z) a la altura y (±1,2 m), o −1. */
export function roofAt(d: District, x: number, y: number, z: number): number {
  return d.blds.findIndex((b) => b.roof && Math.abs(y - b.h) < 1.2 && Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2);
}
/** Nodo más cercano: en un tejado, el de ese tejado; en la calle, el nodo de calle más cercano. */
export function nearestNode(d: District, p: P3): number {
  const rb = p.y > 1.5 ? roofAt(d, p.x, p.y, p.z) : -1;
  if (rb >= 0) { const n = d.nodes.findIndex((q) => q.roof === rb); if (n >= 0) return n; }
  let best = 0, bd = Infinity;
  d.nodes.forEach((n, i) => { if (n.roof != null) return; const dd = (n.x - p.x) ** 2 + (n.z - p.z) ** 2; if (dd < bd) { bd = dd; best = i; } });
  return best;
}
/** Coste de cada tipo de tramo: subir con el gancho cuesta más que andar; bajar, poco. */
const LINK_COST: Record<LinkKind, number> = { walk: 1, zip: 1.4, drop: 1.1 };
/** Camino más corto (Dijkstra) de un nodo a otro: lista de nodos, sin el de partida. [] si ya está o no hay camino. */
export function findPath(d: District, from: number, to: number): number[] {
  if (from === to) return [];
  const N = d.nodes.length, dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), done = new Uint8Array(N);
  dist[from] = 0;
  for (let it = 0; it <= N; it++) { // (Dijkstra cierra un nodo por vuelta: como mucho N)
    let u = -1, bu = Infinity;
    for (let i = 0; i < N; i++) if (!done[i] && dist[i] < bu) { bu = dist[i]; u = i; }
    if (u < 0 || u === to) break;
    done[u] = 1;
    const a = d.nodes[u];
    for (const l of a.links) {
      const b = d.nodes[l.to], c = bu + (Math.hypot(a.x - b.x, a.z - b.z) + Math.abs(a.y - b.y)) * LINK_COST[l.kind] + (l.kind === "walk" ? 0 : 3);
      if (c < dist[l.to]) { dist[l.to] = c; prev[l.to] = u; }
    }
  }
  if (prev[to] < 0) return [];
  const path: number[] = []; for (let n = to; n !== from; n = prev[n]) path.unshift(n);
  return path;
}
/** Tipo de tramo entre dos nodos enlazados (walk si no hay enlace directo). */
export const linkKind = (d: District, a: number, b: number): LinkKind => d.nodes[a].links.find((l) => l.to === b)?.kind ?? "walk";
