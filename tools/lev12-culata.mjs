// Medición de culatas del kit39 (raw/kit39): tris, bbox, secciones transversales reales y relleno.
// Uso:
//   node tools/lev12-culata.mjs --medir       (LEV-12: raw + manifiesto + catálogo + GLB de juego)
//   node tools/lev12-culata.mjs --donantes    (todas las culatas de raw/kit39: busca varillas)
//   node tools/lev12-culata.mjs --archivo <glb> [nodo]   (una pieza concreta)
// Sección real = área material del corte perpendicular a X (bucles cerrados del mallado). Una culata
// maciza mantiene cientos de mm² en todo el recorrido; una varilla/esqueleto se queda por debajo.
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RAW_GLB = path.join(ROOT, "raw/kit39/LEV-12/LEV-12_ensamblada.glb");
const RAW_MANIFEST = path.join(ROOT, "raw/kit39/LEV-12/manifest.json");
const RAW_CATALOGO = path.join(ROOT, "raw/kit39/catalogo.json");
const GAME_MANIFEST = path.join(ROOT, "assets/weapons/manifest.json");
const GAME_GLB = path.join(ROOT, "assets/weapons/kit39/x-lev-12.glb");

// ---------------- lectura GLB ----------------
function parseGLB(file) {
  const buf = readFileSync(file);
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error("no es GLB: " + file);
  let off = 12, json = null, bin = null;
  while (off < buf.length) {
    const len = buf.readUInt32LE(off), type = buf.readUInt32LE(off + 4);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(data.toString("utf8"));
    else if (type === 0x004e4942) bin = data;
    off += 8 + len;
  }
  return { json, bin };
}
function accessor(json, bin, idx) {
  const a = json.accessors[idx], bv = json.bufferViews[a.bufferView];
  const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
  const size = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }[a.componentType];
  const read = { 5121: (b, o) => b.readUInt8(o), 5123: (b, o) => b.readUInt16LE(o), 5125: (b, o) => b.readUInt32LE(o), 5126: (b, o) => b.readFloatLE(o) }[a.componentType];
  const stride = bv.byteStride || size * comps, base = (bv.byteOffset || 0) + (a.byteOffset || 0);
  const out = new Float64Array(a.count * comps);
  for (let i = 0; i < a.count; i++) for (let c = 0; c < comps; c++) out[i * comps + c] = read(bin, base + i * stride + c * size);
  return out;
}
/** Piezas del GLB en coordenadas locales (triángulos como arrays de 3 puntos). */
function readPieces(file) {
  const { json, bin } = parseGLB(file);
  const pieces = new Map();
  for (const n of json.nodes) {
    if (n.mesh === undefined) continue;
    const prim = json.meshes[n.mesh].primitives[0];
    const pos = accessor(json, bin, prim.attributes.POSITION);
    const idx = prim.indices !== undefined ? accessor(json, bin, prim.indices) : null;
    const nt = (idx ? idx.length : pos.length / 3) / 3;
    const P = new Float32Array(nt * 9);
    for (let k = 0; k < nt * 3; k++) {
      const vi = idx ? idx[k] : k;
      P[k * 3 + 0] = pos[vi * 3 + 0]; P[k * 3 + 1] = pos[vi * 3 + 1]; P[k * 3 + 2] = pos[vi * 3 + 2];
    }
    pieces.set(n.name, { pos: P, tris: nt, material: json.materials?.[prim.material]?.name ?? null });
  }
  return { json, pieces };
}

// ---------------- medidas ----------------
const r3 = (v) => +v.toFixed(3);
const r1 = (v) => +v.toFixed(1);
function bbox(P) {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i += 3) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], P[i + a]); mx[a] = Math.max(mx[a], P[i + a]); }
  return { min: mn, max: mx };
}
function countComponents(P) {
  const nt = P.length / 9, par = new Int32Array(nt);
  for (let i = 0; i < nt; i++) par[i] = i;
  const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
  const uni = (a, b) => { a = find(a); b = find(b); if (a !== b) par[a] = b; };
  const wm = new Map();
  for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) {
    const o = (t * 3 + k) * 3;
    const key = `${Math.round(P[o] * 1e5)},${Math.round(P[o + 1] * 1e5)},${Math.round(P[o + 2] * 1e5)}`;
    if (!wm.has(key)) wm.set(key, t); else uni(wm.get(key), t);
  }
  let n = 0;
  for (let i = 0; i < nt; i++) if (find(i) === i) n++;
  return n;
}
/** Componentes (islantes) de una pieza: nº de triángulos y bbox de cada uno, ordenados por posición en X. */
function groupComponents(P) {
  const nt = P.length / 9, par = new Int32Array(nt);
  for (let i = 0; i < nt; i++) par[i] = i;
  const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
  const uni = (a, b) => { a = find(a); b = find(b); if (a !== b) par[a] = b; };
  const wm = new Map();
  for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) {
    const o = (t * 3 + k) * 3;
    const key = `${Math.round(P[o] * 1e5)},${Math.round(P[o + 1] * 1e5)},${Math.round(P[o + 2] * 1e5)}`;
    if (!wm.has(key)) wm.set(key, t); else uni(wm.get(key), t);
  }
  const groups = new Map();
  for (let t = 0; t < nt; t++) {
    const root = find(t);
    if (!groups.has(root)) groups.set(root, { tris: 0, min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] });
    const g = groups.get(root);
    g.tris++;
    for (let k = 0; k < 3; k++) for (let a = 0; a < 3; a++) {
      const v = P[t * 9 + k * 3 + a];
      g.min[a] = Math.min(g.min[a], v); g.max[a] = Math.max(g.max[a], v);
    }
  }
  return [...groups.values()]
    .map((g) => ({ tris: g.tris, x0: r3(g.min[0]), x1: r3(g.max[0]), y0: r3(g.min[1]), y1: r3(g.max[1]), z0: r3(g.min[2]), z1: r3(g.max[2]) }))
    .sort((a, b) => a.x0 - b.x0);
}
/** Área material (mm²) y extents de la sección perpendicular a x: bucles cerrados del corte.
 *  `area` = suma de bucles (sobrecuenta solapes de mallas superpuestas); `area_union` = unión real
 *  (raster 0,5 mm con regla nonzero; solo si opts.union). `loops_detail` da cada bucle por separado. */
function crossSection(P, x, opts = {}) {
  const eps = 1e-9, segs = [], nt = P.length / 9;
  const key = (p) => `${Math.round(p[0] * 1e6)},${Math.round(p[1] * 1e6)}`;
  const pts = new Map();
  const idxOf = (p) => { const k = key(p); if (!pts.has(k)) pts.set(k, { i: pts.size, p }); return pts.get(k).i; };
  const raw = [];
  for (let t = 0; t < nt; t++) {
    const v = [[0, 0], [0, 0], [0, 0]].map((_, k) => [P[t * 9 + k * 3 + 1], P[t * 9 + k * 3 + 2]]);
    const d = [0, 1, 2].map((k) => P[t * 9 + k * 3] - x);
    const hit = [];
    for (let k = 0; k < 3; k++) {
      const k2 = (k + 1) % 3, a = d[k], b = d[k2];
      if (Math.abs(a) < eps) hit.push(v[k]);
      else if ((a > 0) !== (b > 0) && Math.abs(b) >= eps) {
        const s = a / (a - b);
        hit.push([v[k][0] + (v[k2][0] - v[k][0]) * s, v[k][1] + (v[k2][1] - v[k][1]) * s]);
      }
    }
    if (hit.length >= 2) {
      raw.push([hit[0], hit[1]]);
      const a = idxOf(hit[0]), b = idxOf(hit[1]);
      if (a !== b) segs.push([a, b]);
    }
  }
  if (!segs.length) return { area: 0, area_union: 0, h: 0, w: 0, fill: 0, loops: 0, open: true, loops_detail: [], y0: 0, y1: 0, z0: 0, z1: 0 };
  const byIdx = [...pts.values()].sort((a, b) => a.i - b.i);
  const deg = new Int32Array(pts.size), adj = new Map();
  for (const [a, b] of segs) {
    if (a === b) continue;
    deg[a]++; deg[b]++;
    if (!adj.has(a)) adj.set(a, []); adj.get(a).push(b);
    if (!adj.has(b)) adj.set(b, []); adj.get(b).push(a);
  }
  const ekey = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
  const used = new Set();
  const ekeyOf = (a, b) => ekey(a, b);
  let area = 0, loops = 0, openEdges = 0;
  const loopsDetail = [];
  for (let start = 0; start < pts.size; start++) {
    if (deg[start] !== 2) { if (deg[start] > 0) openEdges++; continue; }
    if ((adj.get(start) || []).some((n) => used.has(ekeyOf(start, n)))) continue;
    // camina el bucle desde start
    const loop = [start];
    let cur = start, prev = -1, ok = true;
    for (;;) {
      const cands = (adj.get(cur) || []).filter((n) => !used.has(ekeyOf(cur, n)));
      if (!cands.length) { ok = false; break; }
      const nxt = cands[0];
      used.add(ekeyOf(cur, nxt));
      if (nxt === start) break;
      loop.push(nxt); prev = cur; cur = nxt; // eslint-disable-line no-unused-vars
      if (loop.length > pts.size + 2) { ok = false; break; }
    }
    if (!ok || loop.length < 3) continue;
    let s = 0, ly0 = Infinity, ly1 = -Infinity, lz0 = Infinity, lz1 = -Infinity;
    for (let k = 0; k < loop.length; k++) {
      const p = byIdx[loop[k]].p, q = byIdx[loop[(k + 1) % loop.length]].p;
      s += p[0] * q[1] - q[0] * p[1];
      ly0 = Math.min(ly0, p[0]); ly1 = Math.max(ly1, p[0]);
      lz0 = Math.min(lz0, p[1]); lz1 = Math.max(lz1, p[1]);
    }
    const a = Math.abs(s) / 2;
    area += a;
    loops++;
    loopsDetail.push({ area_mm2: r1(a * 1e6), y_mm: [r1(ly0 * 1000), r1(ly1 * 1000)], z_mm: [r1(lz0 * 1000), r1(lz1 * 1000)] });
  }
  const open = loops === 0 || openEdges > 0;
  let ymin = Infinity, ymax = -Infinity, zmin = Infinity, zmax = -Infinity;
  for (const { p } of pts.values()) { ymin = Math.min(ymin, p[0]); ymax = Math.max(ymax, p[0]); zmin = Math.min(zmin, p[1]); zmax = Math.max(zmax, p[1]); }
  const h = (ymax - ymin) * 1000, w = (zmax - zmin) * 1000;
  const fill = h * w > 0 ? (area * 1e6) / (h * w) : 0;
  return { area: area * 1e6, area_union: opts.union ? unionAreaMM2(raw) : 0, h, w, fill, loops, open, loops_detail: loopsDetail, y0: ymin, y1: ymax, z0: zmin, z1: zmax };
}
/** Área de unión de los segmentos del corte (m² de y·z) por rasterización con regla nonzero. */
function unionAreaMM2(raw) {
  let y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [a, b] of raw) for (const p of [a, b]) { y0 = Math.min(y0, p[0]); y1 = Math.max(y1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
  const step = 0.0005;
  let count = 0;
  for (let py = y0 + step / 2; py < y1; py += step) {
    for (let pz = z0 + step / 2; pz < z1; pz += step) {
      let wind = 0;
      for (const [a, b] of raw) {
        if ((a[0] <= py && b[0] > py) || (b[0] <= py && a[0] > py)) {
          const t = (py - a[0]) / (b[0] - a[0]);
          const zi = a[1] + (b[1] - a[1]) * t;
          if (zi > pz) wind += b[0] > a[0] ? 1 : -1;
        }
      }
      if (wind !== 0) count++;
    }
  }
  return count * step * step * 1e6;
}
/** Secciones en 11 posiciones (5%..95%) a lo largo de X. */
function sections(P, opts = {}) {
  const bb = bbox(P), x0 = bb.min[0], x1 = bb.max[0], L = x1 - x0;
  const out = [];
  for (let i = 1; i <= 11; i++) {
    const x = x0 + L * (i / 12);
    out.push({ t: +(i / 12).toFixed(3), x: r3(x), ...crossSection(P, x, opts) });
  }
  return { x0: r3(x0), x1: r3(x1), largo: r3(L), out };
}
function stats(sec) {
  const areas = sec.out.map((s) => s.area).sort((a, b) => a - b);
  const unions = sec.out.map((s) => s.area_union).sort((a, b) => a - b);
  const fills = sec.out.map((s) => s.fill).sort((a, b) => a - b);
  const med = (a) => a[Math.floor(a.length / 2)];
  return {
    area_min: r1(areas[0]), area_med: r1(med(areas)), area_max: r1(areas[areas.length - 1]),
    union_min: r1(unions[0]), union_med: r1(med(unions)), union_max: r1(unions[unions.length - 1]),
    fill_med: +med(fills).toFixed(2), fill_min: +fills[0].toFixed(2),
    varillas: sec.out.filter((s) => s.area < 150).length,
    abierto: sec.out.filter((s) => s.open).length,
  };
}
function pieceReport(name, pc, opts = {}) {
  const bb = bbox(pc.pos), sec = sections(pc.pos, opts);
  return {
    pieza: name, tris: pc.tris, material: pc.material, componentes: countComponents(pc.pos),
    componentes_detalle: groupComponents(pc.pos),
    bbox_min: bb.min.map(r3), bbox_max: bb.max.map(r3),
    largo: sec.largo, ...stats(sec),
  };
}

// ---------------- modos ----------------
function medir() {
  const { pieces } = readPieces(RAW_GLB);
  const man = JSON.parse(readFileSync(RAW_MANIFEST, "utf8"));
  const out = { raw: { total: 0, piezas: [], anclas: man.anclas, triangulos_manifesto: man.triangulos_total } };
  for (const [name, pc] of pieces) {
    const rep = pieceReport(name, pc);
    out.raw.total += pc.tris;
    out.raw.piezas.push(rep);
  }
  const cul = pieces.get("culata");
  if (cul) out.raw.culata_secciones = sections(cul.pos).out.map((s) => ({ x: s.x, area_mm2: r1(s.area), alto_mm: r1(s.h), ancho_mm: r1(s.w), relleno: +s.fill.toFixed(2), bucles: s.loops }));
  out.raw.manifiesto_coincide = out.raw.total === man.triangulos_total;
  const cat = JSON.parse(readFileSync(RAW_CATALOGO, "utf8"));
  const ce = cat.find((w) => w.nombre === "LEV-12");
  if (ce) out.raw.catalogo = { triangulos_total: ce.triangulos_total, piezas: Object.fromEntries(Object.entries(ce.piezas ?? {}).map(([k, v]) => [k, v.triangulos])) };
  if (existsSync(GAME_MANIFEST)) {
    const gm = JSON.parse(readFileSync(GAME_MANIFEST, "utf8"));
    const w = gm.weapons.find((x) => x.id === "x-lev-12");
    if (w) out.juego = { triangles: w.triangles, bounds: w.bounds, partBounds: w.partBounds, joints: w.joints, era: w.era, approved: w.approved };
  }
  if (existsSync(GAME_GLB)) {
    const { json, bin } = parseGLB(GAME_GLB);
    out.juego_glb = {
      nodos: json.nodes.map((n) => n.name),
      materiales: (json.materials || []).map((m) => m.name),
      tris: json.meshes.reduce((s, m) => s + m.primitives.reduce((a, p) => a + (p.indices !== undefined ? accessor(json, bin, p.indices).length : accessor(json, bin, p.attributes.POSITION).length / 3) / 3, 0), 0),
    };
  }
  console.log(JSON.stringify(out, null, 1));
}
function donantes() {
  const base = path.join(ROOT, "raw/kit39");
  const rows = [];
  for (const d of readdirSync(base)) {
    const dir = path.join(base, d);
    if (!statSync(dir).isDirectory()) continue;
    const glb = readdirSync(dir).find((f) => f.endsWith("_ensamblada.glb"));
    if (!glb) continue;
    let pieces;
    try { ({ pieces } = readPieces(path.join(dir, glb))); } catch (e) { rows.push({ arma: d, error: String(e.message) }); continue; }
    const cul = pieces.get("culata");
    if (!cul) { rows.push({ arma: d, culata: "AUSENTE" }); continue; }
    const rep = pieceReport("culata", cul);
    rows.push({ arma: d, tris: rep.tris, largo: rep.largo, area_min: rep.area_min, area_med: rep.area_med, fill_med: rep.fill_med, varillas: rep.varillas, componentes: rep.componentes });
  }
  rows.sort((a, b) => (a.area_med ?? 0) - (b.area_med ?? 0));
  console.log(JSON.stringify(rows, null, 1));
}
function archivo(file, node) {
  const { pieces } = readPieces(file);
  const name = node ?? [...pieces.keys()][0];
  const pc = pieces.get(name);
  if (!pc) throw new Error(`nodo ${name} no está en ${file}; hay: ${[...pieces.keys()].join(", ")}`);
  const sec = sections(pc.pos, { union: true });
  console.log(JSON.stringify({
    archivo: file, ...pieceReport(name, pc, { union: true }),
    secciones: sec.out.map((s) => ({
      x: s.x, area_mm2: r1(s.area), union_mm2: r1(s.area_union), alto_mm: r1(s.h), ancho_mm: r1(s.w),
      y_mm: [r1(s.y0 * 1000), r1(s.y1 * 1000)], z_mm: [r1(s.z0 * 1000), r1(s.z1 * 1000)],
      relleno: +s.fill.toFixed(2), bucles: s.loops, detalle: s.loops_detail,
    })),
  }, null, 1));
}

const args = process.argv.slice(2);
if (args[0] === "--donantes") donantes();
else if (args[0] === "--archivo") archivo(path.resolve(ROOT, args[1]), args[2]);
else if (args[0] === "--tramos") {
  // secciones en n tramos entre x0 y x1 (nodos del GLB, en sus coords locales)
  const [f, node, x0s, x1s, ns] = args.slice(1);
  const { pieces } = readPieces(path.resolve(ROOT, f));
  const pc = pieces.get(node);
  if (!pc) throw new Error(`nodo ${node} no está; hay: ${[...pieces.keys()].join(", ")}`);
  const x0 = +x0s, x1 = +x1s, n = +ns;
  const out = [];
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * i) / (n - 1);
    const s = crossSection(pc.pos, x, { union: true });
    out.push({ x: r3(x), area_mm2: r1(s.area), union_mm2: r1(s.area_union), alto_mm: r1(s.h), ancho_mm: r1(s.w),
      y_mm: [r1(s.y0 * 1000), r1(s.y1 * 1000)], z_mm: [r1(s.z0 * 1000), r1(s.z1 * 1000)], bucles: s.loops, detalle: s.loops_detail });
  }
  console.log(JSON.stringify({ archivo: f, nodo: node, tramos: out }, null, 1));
} else medir();
