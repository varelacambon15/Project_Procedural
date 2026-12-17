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
/** Área material (mm²) y extents de la sección perpendicular a x: bucles cerrados del corte. */
function crossSection(P, x) {
  const eps = 1e-9, segs = [], nt = P.length / 9;
  const key = (p) => `${Math.round(p[0] * 1e6)},${Math.round(p[1] * 1e6)}`;
  const pts = new Map();
  const idxOf = (p) => { const k = key(p); if (!pts.has(k)) pts.set(k, { i: pts.size, p }); return pts.get(k).i; };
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
    if (hit.length >= 2) segs.push([idxOf(hit[0]), idxOf(hit[1])]);
  }
  if (!segs.length) return { area: 0, h: 0, w: 0, fill: 0, loops: 0, open: false };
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
    let s = 0;
    for (let k = 0; k < loop.length; k++) {
      const p = byIdx[loop[k]].p, q = byIdx[loop[(k + 1) % loop.length]].p;
      s += p[0] * q[1] - q[0] * p[1];
    }
    area += Math.abs(s) / 2;
    loops++;
  }
  const open = loops === 0 || openEdges > 0;
  let ymin = Infinity, ymax = -Infinity, zmin = Infinity, zmax = -Infinity;
  for (const { p } of pts.values()) { ymin = Math.min(ymin, p[0]); ymax = Math.max(ymax, p[0]); zmin = Math.min(zmin, p[1]); zmax = Math.max(zmax, p[1]); }
  const h = (ymax - ymin) * 1000, w = (zmax - zmin) * 1000;
  const fill = h * w > 0 ? (area * 1e6) / (h * w) : 0;
  return { area: area * 1e6, h, w, fill, loops, open };
}
/** Secciones en 11 posiciones (5%..95%) a lo largo de X. */
function sections(P) {
  const bb = bbox(P), x0 = bb.min[0], x1 = bb.max[0], L = x1 - x0;
  const out = [];
  for (let i = 1; i <= 11; i++) {
    const x = x0 + L * (i / 12);
    out.push({ t: +(i / 12).toFixed(3), x: r3(x), ...crossSection(P, x) });
  }
  return { x0: r3(x0), x1: r3(x1), largo: r3(L), out };
}
function stats(sec) {
  const areas = sec.out.map((s) => s.area).sort((a, b) => a - b);
  const fills = sec.out.map((s) => s.fill).sort((a, b) => a - b);
  const med = (a) => a[Math.floor(a.length / 2)];
  return {
    area_min: r1(areas[0]), area_med: r1(med(areas)), area_max: r1(areas[areas.length - 1]),
    fill_med: +med(fills).toFixed(2), fill_min: +fills[0].toFixed(2),
    varillas: sec.out.filter((s) => s.area < 150).length,
    abierto: sec.out.filter((s) => s.open).length,
  };
}
function pieceReport(name, pc) {
  const bb = bbox(pc.pos), sec = sections(pc.pos);
  return {
    pieza: name, tris: pc.tris, material: pc.material, componentes: countComponents(pc.pos),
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
  console.log(JSON.stringify({ archivo: file, ...pieceReport(name, pc), secciones: sections(pc.pos).out.map((s) => ({ x: s.x, area_mm2: r1(s.area), alto_mm: r1(s.h), ancho_mm: r1(s.w), relleno: +s.fill.toFixed(2), bucles: s.loops })) }, null, 1));
}

const args = process.argv.slice(2);
if (args[0] === "--donantes") donantes();
else if (args[0] === "--archivo") archivo(path.resolve(ROOT, args[1]), args[2]);
else medir();
