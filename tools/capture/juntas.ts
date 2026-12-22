// E31 (22/12): huecos, solapes y escalas entre las piezas de un arma MONTADA (geometría real, no los perfiles del
// manifiesto). Monta cada arma en Node con el ensamblador del juego y, pieza a pieza, mide:
//  · hueco: distancia mínima (mm) entre la superficie de la pieza y la de la pieza a la que va unida (el cajón o
//    cualquier otra estructural si es la empuñadura o la boca). > 2 mm se ve como pieza flotando.
//  · solape: voxeliza en sólido (celdas de 2 mm) el cajón y la pieza; vol. común / vol. de la pieza (%) y cuánto se
//    mete la pieza dentro del cajón a lo largo del arma (mm).
//  · asoma: lo que la pieza sobresale por los lados del cajón en la zona donde se solapan (mm en z, por lado): una
//    pieza más ancha que el cajón metida en él se ve como un manguito o una pieza atravesándolo.
//  · escalón: diferencia de alto (techo y suelo, mm) y razón de anchos entre el final del cajón y el principio de la
//    pieza en la junta (culata y guardamanos).
// Uso: node node_modules/vite-node/vite-node.mjs tools/capture/juntas.ts -- [--n 40] [--tipos rifle,smg,...] [--out f.json]
//      [--seeds tipo:semilla:rareza,...] [--solape] [--dbg]   (npx tarda minutos en arrancar en este equipo)
import { readFileSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import * as THREE from "three";
import { WeaponGenerator } from "../../src/weapons/generator";
import { WeaponAssembler, type AssembledWeapon } from "../../src/weapons/assembler";
import type { Manifest, RarityId, WeaponSpec } from "../../src/weapons/types";

// DOM mínimo (texturas de lienzo) y `fetch` de disco, como en los tests del ensamblador
const grad = { addColorStop: () => {} };
const ctx = new Proxy({}, { get: (_t, k) => (k === "createRadialGradient" || k === "createLinearGradient" ? () => grad : () => ({ data: new Uint8ClampedArray(4) })), set: () => true });
(globalThis as unknown as { document: unknown }).document = {
  createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }),
  createElementNS: () => ({ style: {}, setAttribute: () => {}, addEventListener: () => {} }),
};
(globalThis as unknown as { self: unknown }).self = { ...(globalThis as object) };
const RAIZ = process.cwd();
globalThis.fetch = (async (input: RequestInfo | URL) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const buf = await readFile(resolve(RAIZ, "assets", url.replace(/^\.?\//, "")));
  return new Response(buf, { status: 200 });
}) as typeof fetch;

const argv = process.argv.slice(2);
const arg = (k: string, d: string) => { const i = argv.indexOf("--" + k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : d; };
const N = Number(arg("n", "40"));
const TIPOS = arg("tipos", "pistol,revolver,smg,rifle,bullpup,shotgun,sniper,lmg").split(",");
const RAR = arg("rareza", "comun") as RarityId;
const OUT = arg("out", "");
const SEEDS = arg("seeds", "");
const START = Number(arg("start", "1"));
const DBG = argv.includes("--dbg");
const SOLAPE = argv.includes("--solape"); // (vóxeles: solape y «asoma»; lento)

const gen = new WeaponGenerator(JSON.parse(readFileSync(resolve(RAIZ, "assets/weapons/manifest.json"), "utf8")) as Manifest);
const asm = new WeaponAssembler(gen, "./weapons/");
asm.noAO = true; // (la oclusión no cambia la geometría)

const VOX = 0.002;
type Piece = { key: string; role: string; id: string; objs: THREE.Object3D[] };
type Grid = { x0: number; y0: number; z0: number; nx: number; ny: number; nz: number; solid: Uint8Array; surf: Float32Array; count: number };

/** Puntos de la superficie (triángulos muestreados cada ~2 mm) en coordenadas del arma. */
function surfacePoints(objs: THREE.Object3D[], step = 0.002): Float32Array {
  const out: number[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3();
  for (const root of objs) root.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh || !m.visible) return;
    let vis = true; for (let q: THREE.Object3D | null = m; q; q = q.parent) if (!q.visible) vis = false;
    if (!vis) return;
    const pos = m.geometry.attributes.position; if (!pos) return;
    const idx = m.geometry.index; const n = idx ? idx.count : pos.count;
    for (let t = 0; t + 2 < n; t += 3) {
      const i0 = idx ? idx.getX(t) : t, i1 = idx ? idx.getX(t + 1) : t + 1, i2 = idx ? idx.getX(t + 2) : t + 2;
      a.fromBufferAttribute(pos, i0).applyMatrix4(m.matrixWorld); b.fromBufferAttribute(pos, i1).applyMatrix4(m.matrixWorld); c.fromBufferAttribute(pos, i2).applyMatrix4(m.matrixWorld);
      const L = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a));
      const k = Math.min(150, Math.max(1, Math.ceil(L / step)));
      for (let i = 0; i <= k; i++) for (let j = 0; j <= k - i; j++) {
        const u = i / k, v = j / k;
        p.copy(a).multiplyScalar(1 - u - v).addScaledVector(b, u).addScaledVector(c, v);
        out.push(p.x, p.y, p.z);
      }
    }
  });
  return new Float32Array(out);
}

/** Sólido voxelizado: superficie marcada y relleno de lo que no se alcanza desde fuera (6-vecindad). */
function voxelize(pts: Float32Array): Grid | null {
  if (!pts.length) return null;
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < pts.length; i += 3) { x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); y0 = Math.min(y0, pts[i + 1]); y1 = Math.max(y1, pts[i + 1]); z0 = Math.min(z0, pts[i + 2]); z1 = Math.max(z1, pts[i + 2]); }
  x0 -= 2 * VOX; y0 -= 2 * VOX; z0 -= 2 * VOX;
  const nx = Math.ceil((x1 - x0) / VOX) + 3, ny = Math.ceil((y1 - y0) / VOX) + 3, nz = Math.ceil((z1 - z0) / VOX) + 3;
  if (nx * ny * nz > 40e6) return null;
  const solid = new Uint8Array(nx * ny * nz);
  const id = (i: number, j: number, k: number) => (k * ny + j) * nx + i;
  for (let q = 0; q < pts.length; q += 3) solid[id(Math.floor((pts[q] - x0) / VOX), Math.floor((pts[q + 1] - y0) / VOX), Math.floor((pts[q + 2] - z0) / VOX))] = 1;
  // relleno desde fuera (cola de enteros, 6-vecindad)
  const tot = nx * ny * nz, out = new Uint8Array(tot), queue = new Int32Array(tot); let qh = 0, qt = 0; queue[qt++] = 0; out[0] = 1;
  const nxy = nx * ny;
  while (qh < qt) {
    const v = queue[qh++]; const i = v % nx, j = ((v / nx) | 0) % ny, k = (v / nxy) | 0;
    if (i > 0 && !out[v - 1] && !solid[v - 1]) { out[v - 1] = 1; queue[qt++] = v - 1; }
    if (i < nx - 1 && !out[v + 1] && !solid[v + 1]) { out[v + 1] = 1; queue[qt++] = v + 1; }
    if (j > 0 && !out[v - nx] && !solid[v - nx]) { out[v - nx] = 1; queue[qt++] = v - nx; }
    if (j < ny - 1 && !out[v + nx] && !solid[v + nx]) { out[v + nx] = 1; queue[qt++] = v + nx; }
    if (k > 0 && !out[v - nxy] && !solid[v - nxy]) { out[v - nxy] = 1; queue[qt++] = v - nxy; }
    if (k < nz - 1 && !out[v + nxy] && !solid[v + nxy]) { out[v + nxy] = 1; queue[qt++] = v + nxy; }
  }
  let count = 0;
  for (let v = 0; v < solid.length; v++) { if (!out[v]) { solid[v] = 1; count++; } }
  return { x0, y0, z0, nx, ny, nz, solid, surf: pts, count };
}
const at = (g: Grid, x: number, y: number, z: number) => {
  const i = Math.floor((x - g.x0) / VOX), j = Math.floor((y - g.y0) / VOX), k = Math.floor((z - g.z0) / VOX);
  if (i < 0 || j < 0 || k < 0 || i >= g.nx || j >= g.ny || k >= g.nz) return 0;
  return g.solid[(k * g.ny + j) * g.nx + i];
};

/** Distancia mínima entre dos nubes de puntos de superficie (rejilla de celdas de 5 mm; tope R = 3 cm). */
function minDist(A: Float32Array, B: Float32Array, R = 0.03): number {
  if (!A.length || !B.length) return R;
  const C = 0.005;
  const key = (i: number, j: number, k: number) => ((i + 1000) * 2048 + (j + 1000)) * 2048 + (k + 1000);
  const cells = (P: Float32Array) => { const H = new Map<number, number[]>(); for (let q = 0; q < P.length; q += 3) { const kk = key(Math.floor(P[q] / C), Math.floor(P[q + 1] / C), Math.floor(P[q + 2] / C)); let l = H.get(kk); if (!l) H.set(kk, (l = [])); l.push(q); } return H; };
  const HB = cells(B), HA = cells(A);
  let bx0 = Infinity, by0 = Infinity, bz0 = Infinity, bx1 = -Infinity, by1 = -Infinity, bz1 = -Infinity;
  for (let q = 0; q < B.length; q += 3) { bx0 = Math.min(bx0, B[q]); bx1 = Math.max(bx1, B[q]); by0 = Math.min(by0, B[q + 1]); by1 = Math.max(by1, B[q + 1]); bz0 = Math.min(bz0, B[q + 2]); bz1 = Math.max(bz1, B[q + 2]); }
  let best = R;
  for (const [kk, la] of HA) {
    const k0 = (kk % 2048) - 1000, j0 = (Math.floor(kk / 2048) % 2048) - 1000, i0 = Math.floor(kk / 2048 / 2048) - 1000;
    const cx = (i0 + 0.5) * C, cy = (j0 + 0.5) * C, cz = (k0 + 0.5) * C;
    const lb = Math.hypot(Math.max(0, bx0 - cx, cx - bx1), Math.max(0, by0 - cy, cy - by1), Math.max(0, bz0 - cz, cz - bz1)) - C;
    if (lb > best) continue;
    const r = Math.ceil(best / C) + 1;
    for (let i = i0 - r; i <= i0 + r; i++) for (let j = j0 - r; j <= j0 + r; j++) for (let k = k0 - r; k <= k0 + r; k++) {
      const lbq = Math.max(0, Math.hypot(Math.max(0, Math.abs(i - i0) - 1), Math.max(0, Math.abs(j - j0) - 1), Math.max(0, Math.abs(k - k0) - 1)) * C);
      if (lbq > best) continue;
      const l = HB.get(key(i, j, k)); if (!l) continue;
      for (const a of la) for (const w of l) { const dx = A[a] - B[w], dy = A[a + 1] - B[w + 1], dz = A[a + 2] - B[w + 2], d = dx * dx + dy * dy + dz * dz; if (d < best * best) best = Math.sqrt(d); }
      if (best < 1e-4) return 0;
    }
  }
  return best;
}

const boxCache = new WeakMap<Float32Array, number[]>();
function boxOf(P: Float32Array): number[] {
  let b = boxCache.get(P); if (b) return b;
  b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let q = 0; q < P.length; q += 3) for (let a = 0; a < 3; a++) { b[a] = Math.min(b[a], P[q + a]); b[a + 3] = Math.max(b[a + 3], P[q + a]); }
  boxCache.set(P, b); return b;
}
const CORE = new Set(["receiver", "body", "frame"]);
const SKIP = new Set(["charging"]); // (marcas grabadas, vetas, adaptadores: no son piezas)
/** Piezas a las que se puede ir unido (las miras, la boca y los accesorios cuelgan de estas). */
const STRUCT = new Set(["receiver", "body", "frame", "slide", "stock", "front", "grip", "magazine", "barrel", "pump", "trigger"]);

export type JointRow = { pieza: string; id: string; hueco: number; con: string; solapePct: number; mete: number; asoma: number; techo: number; suelo: number; anchos: number;
  /** Frente a la pieza propia del cajón (misma función en el modelo original): razón de alto y ancho, y desfase del centro en alto (mm). */
  rAlto?: number; rAncho?: number; dCentro?: number };
export type WeaponRow = { tipo: string; semilla: number; rareza: string; nombre: string; layout: string; base: string; piezas: string; filas: JointRow[]; peorHueco: number; peorAsoma: number; peorEscalon: number; nota: number };

export function measure(spec: WeaponSpec, built: AssembledWeapon): WeaponRow {
  built.group.updateMatrixWorld(true);
  const pieces = new Map<string, Piece>();
  for (const p of built.parts) {
    if (SKIP.has(p.role) || p.object.visible === false) continue;
    const key = p.role + ":" + p.from.id + (p.role === "scope" ? ":" + pieces.size : "");
    const pc = pieces.get(key) ?? { key, role: p.role, id: p.from.id, objs: [] };
    pc.objs.push(p.object); pieces.set(key, pc);
  }
  const list = [...pieces.values()];
  const pts = new Map<string, Float32Array>(), grids = new Map<string, Grid | null>();
  let t0 = Date.now();
  for (const pc of list) pts.set(pc.key, surfacePoints(pc.objs));
  if (DBG) console.log("  puntos", Date.now() - t0, "ms", [...pts.values()].reduce((a, p) => a + p.length / 3, 0)); t0 = Date.now();
  const core = list.find((p) => CORE.has(p.role));
  const coreG = core && SOLAPE ? voxelize(pts.get(core.key)!) : null;
  if (core) grids.set(core.key, coreG);
  const rows: JointRow[] = [];
  for (const pc of list) {
    if (pc === core) continue;
    const A = pts.get(pc.key)!; if (!A.length) continue;
    // Hueco: al cajón (piezas principales) o a la estructural más cercana (miras, boca, accesorios)
    // Hueco: a la pieza estructural más cercana (una mira puede apoyar en un raíl o un taco, también piezas «scope»)
    let hueco = Infinity, con = "";
    const targets = list.filter((q) => q !== pc && (STRUCT.has(q.role) || (pc.role === "scope" && q.role === "scope" && /^(riser|rail)$/.test(q.id)) || (pc.role === "muzzle" && q.role === "muzzle")));
    // (primero el cajón: casi siempre es el contacto y corta la búsqueda en 0)
    targets.sort((a, b) => (b === core ? 1 : 0) - (a === core ? 1 : 0));
    const bbA = boxOf(A);
    for (const q of targets) {
      const B = pts.get(q.key)!; if (!B.length) continue;
      const bbB = boxOf(B), lb = Math.hypot(Math.max(0, bbB[0] - bbA[3], bbA[0] - bbB[3]), Math.max(0, bbB[1] - bbA[4], bbA[1] - bbB[4]), Math.max(0, bbB[2] - bbA[5], bbA[2] - bbB[5]));
      if (lb >= Math.min(hueco, 0.03)) continue;
      const d = minDist(A, B, Math.min(hueco, 0.03)); if (d < hueco) { hueco = d; con = q.role; } if (hueco < 1e-4) break;
    }
    if (!Number.isFinite(hueco)) hueco = 0.03;
    let solapePct = 0, mete = 0, asoma = 0, techo = 0, suelo = 0, anchos = 1;
        // escalón en la junta (culata atrás, guardamanos delante): sección del cajón en su extremo y de la pieza en el suyo
    if (core && (pc.role === "stock" || pc.role === "front")) {
      const sec = (P: Float32Array, x0: number, x1: number) => { let lo = Infinity, hi = -Infinity, zl = Infinity, zh = -Infinity; for (let q = 0; q < P.length; q += 3) if (P[q] >= x0 && P[q] <= x1) { lo = Math.min(lo, P[q + 1]); hi = Math.max(hi, P[q + 1]); zl = Math.min(zl, P[q + 2]); zh = Math.max(zh, P[q + 2]); } return lo === Infinity ? null : { lo, hi, w: zh - zl }; };
      const C = pts.get(core!.key)!;
      let cx0 = Infinity, cx1 = -Infinity; for (let q = 0; q < C.length; q += 3) { cx0 = Math.min(cx0, C[q]); cx1 = Math.max(cx1, C[q]); }
      let px0 = Infinity, px1 = -Infinity; for (let q = 0; q < A.length; q += 3) { px0 = Math.min(px0, A[q]); px1 = Math.max(px1, A[q]); }
      // la junta: donde acaba el cajón por ese lado y empieza la pieza (lo que quede más hacia fuera de los dos)
      const S = 0.012;
      const cs = pc.role === "front" ? sec(C, cx1 - S, cx1) : sec(C, cx0, cx0 + S);
      const ps = pc.role === "front" ? sec(A, Math.max(px0, cx1 - S), Math.max(px0, cx1 - S) + S) : sec(A, Math.min(px1, cx0 + S) - S, Math.min(px1, cx0 + S));
      if (cs && ps) { techo = ps.hi - cs.hi; suelo = ps.lo - cs.lo; anchos = ps.w / Math.max(1e-4, cs.w); }
    }
    if (coreG && ["stock", "front", "grip", "magazine", "barrel", "pump"].includes(pc.role)) {
      const g = voxelize(A);
      if (g) {
        // vol. común
        let common = 0, xMin = Infinity, xMax = -Infinity;
        for (let k = 0; k < g.nz; k++) for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) {
          if (!g.solid[(k * g.ny + j) * g.nx + i]) continue;
          const x = g.x0 + (i + 0.5) * VOX, y = g.y0 + (j + 0.5) * VOX, z = g.z0 + (k + 0.5) * VOX;
          if (at(coreG, x, y, z)) { common++; xMin = Math.min(xMin, x); xMax = Math.max(xMax, x); }
        }
        solapePct = (100 * common) / Math.max(1, g.count);
        mete = common ? xMax - xMin : 0;
        // asoma: en las columnas x donde se solapan, cuánto sobresale la pieza del cajón por los lados (z) a la misma altura
        if (common) {
          let worst = 0;
          for (let q = 0; q < A.length; q += 3) {
            const x = A[q], y = A[q + 1], z = A[q + 2];
            if (x < xMin || x > xMax) continue;
            // ¿hay cajón en esta fila (x, y)? su ancho a esa altura
            const i = Math.floor((x - coreG.x0) / VOX), j = Math.floor((y - coreG.y0) / VOX);
            if (i < 0 || j < 0 || i >= coreG.nx || j >= coreG.ny) continue;
            let zlo = Infinity, zhi = -Infinity;
            for (let k = 0; k < coreG.nz; k++) if (coreG.solid[(k * coreG.ny + j) * coreG.nx + i]) { const zz = coreG.z0 + (k + 0.5) * VOX; zlo = Math.min(zlo, zz); zhi = Math.max(zhi, zz); }
            if (zlo === Infinity) continue;
            const out = Math.max(zlo - z, z - zhi);
            if (out > worst) worst = out;
          }
          asoma = worst;
        }
      }
    }
    if (DBG) { console.log("  pieza", pc.key, Date.now() - t0, "ms"); t0 = Date.now(); }
    const row: JointRow = { pieza: pc.role, id: pc.id, hueco: +(hueco * 1000).toFixed(1), con, solapePct: +solapePct.toFixed(1), mete: +(mete * 1000).toFixed(0), asoma: +(asoma * 1000).toFixed(1), techo: +(techo * 1000).toFixed(0), suelo: +(suelo * 1000).toFixed(0), anchos: +anchos.toFixed(2) };
    // Escala frente a la pieza propia del modelo base (sus cajas del manifiesto, llevadas al arma montada por el cajón)
    const be = gen.byId.get(spec.parts[0].from), own = be?.partBounds?.[pc.role as "stock"], recB = be?.partBounds?.receiver ?? be?.partBounds?.body;
    if (core && own && recB && pc.id !== be!.id && ["stock", "front", "grip", "magazine"].includes(pc.role) && !/^(proc|pp-|pl-|add-|era-|drum)/.test(pc.id)) {
      const C = pts.get(core.key)!; let cy0 = Infinity, cy1 = -Infinity; for (let q = 1; q < C.length; q += 3) { cy0 = Math.min(cy0, C[q]); cy1 = Math.max(cy1, C[q]); }
      const sz = (cy1 - cy0) / Math.max(1e-4, recB.max[1] - recB.min[1]); // (escala propia del modelo, BASE_SIZE)
      const dy = cy0 - recB.min[1] * sz;
      let y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (let q = 0; q < A.length; q += 3) { y0 = Math.min(y0, A[q + 1]); y1 = Math.max(y1, A[q + 1]); z0 = Math.min(z0, A[q + 2]); z1 = Math.max(z1, A[q + 2]); }
      row.rAlto = +((y1 - y0) / ((own.max[1] - own.min[1]) * sz)).toFixed(2);
      row.rAncho = +((z1 - z0) / ((own.max[2] - own.min[2]) * sz)).toFixed(2);
      row.dCentro = +((((y0 + y1) / 2) - (dy + ((own.min[1] + own.max[1]) / 2) * sz)) * 1000).toFixed(0);
    }
    rows.push(row);
  }
  const peorHueco = Math.max(0, ...rows.map((r) => r.hueco));
  const peorAsoma = Math.max(0, ...rows.map((r) => r.asoma));
  const peorEscalon = Math.max(0, ...rows.filter((r) => r.pieza === "stock" || r.pieza === "front").map((r) => Math.max(Math.abs(r.techo), Math.abs(r.suelo))));
  return { tipo: spec.type, semilla: spec.seed, rareza: spec.rarity.id, nombre: spec.name, layout: spec.layout, base: spec.parts[0].from, piezas: spec.parts.map((p) => `${p.role[0]}:${p.from}`).join(" "), filas: rows, peorHueco, peorAsoma, peorEscalon, nota: peorHueco + peorAsoma * 0.5 };
}

async function main() {
  const lista: { t: string; s: number; r: RarityId }[] = [];
  if (SEEDS) for (const x of SEEDS.split(",")) { const [t, s, r] = x.split(":"); lista.push({ t, s: Number(s), r: (r || RAR) as RarityId }); }
  else for (const t of TIPOS) { const vistas = new Set<string>(); for (let s = START; s < START + 4000 && vistas.size < N; s++) { let w: WeaponSpec; try { w = gen.generate(s, t as never, RAR); } catch { continue; } const k = w.parts.map((p) => p.from).join("|"); if (vistas.has(k)) continue; vistas.add(k); lista.push({ t, s, r: RAR }); } }
  const out: WeaponRow[] = [];
  let n = 0;
  for (const it of lista) {
    n++;
    const spec = gen.generate(it.s, it.t as never, it.r);
    let built: AssembledWeapon;
    const t0 = Date.now();
    try { built = await asm.assemble(spec); if (DBG) console.log("  montaje", Date.now() - t0, "ms"); } catch (e) { console.log(`#${n} ${it.t}:${it.s} error ${(e as Error).message}`); continue; }
    const row = measure(spec, built);
    out.push(row);
    const mal = row.filas.filter((f) => f.hueco > 1.5 || (f.rAlto ?? 1) > 1.3 || (f.rAlto ?? 1) < 0.7 || Math.abs(f.dCentro ?? 0) > 15);
    console.log(`#${n} ${it.t}:${it.s} ${row.nombre} [${row.layout}] hueco ${row.peorHueco}  ${mal.map((f) => `${f.pieza}:${f.id} h${f.hueco}${f.con ? "→" + f.con : ""} alto×${f.rAlto ?? "-"} ancho×${f.rAncho ?? "-"} dy${f.dCentro ?? "-"}`).join(" | ")}`);
  }
  if (OUT) writeFileSync(OUT, JSON.stringify(out, null, 1));
}
await main();
process.exit(0);
