// Rediseño de sniper_2 (raw/kit39/sniper_2): recompone cuerpo, culata, guardamanos_canon, empuñadura y cargador
// con geometría procedural (escala real, 1 material por pieza) y conserva la mira original tal cual.
// Escribe raw/kit39/sniper_2/sniper_2_ensamblada.glb, su manifest.json y la entrada de raw/kit39/catalogo.json.
// Uso: node tools/redisenar-sniper-2.mjs
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GLB = path.join(ROOT, "raw/kit39/sniper_2/sniper_2_ensamblada.glb");
const MAN = path.join(ROOT, "raw/kit39/sniper_2/manifest.json");
const CAT = path.join(ROOT, "raw/kit39/catalogo.json");

// ---------- utilidades numéricas ----------
const r4 = (v) => +v.toFixed(4);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

class MB {
  constructor() { this.pos = []; this.nrm = []; }
  tri(a, b, c, na, nb, nc, hint) {
    let n = cross(sub(b, a), sub(c, a));
    const l = Math.hypot(...n);
    if (l < 1e-12) return;
    n = [n[0] / l, n[1] / l, n[2] / l];
    if (hint && dot(n, hint) < 0) { [b, c] = [c, b]; [nb, nc] = [nc, nb]; n = [-n[0], -n[1], -n[2]]; }
    this.pos.push(...a, ...b, ...c);
    this.nrm.push(...(na || n), ...(nb || n), ...(nc || n));
  }
  quad(a, b, c, d, hint, smoothN) {
    if (smoothN) { this.tri(a, b, c, smoothN[0], smoothN[1], smoothN[2], hint); this.tri(a, c, d, smoothN[0], smoothN[2], smoothN[3], hint); }
    else { this.tri(a, b, c, null, null, null, hint); this.tri(a, c, d, null, null, null, hint); }
  }
  poly(pts, hint) { for (let i = 1; i < pts.length - 1; i++) this.tri(pts[0], pts[i], pts[i + 1], null, null, null, hint); }
  box(x0, x1, y0, y1, z0, z1) {
    const P = (x, y, z) => [x, y, z];
    this.quad(P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1), [1, 0, 0]);
    this.quad(P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0), [-1, 0, 0]);
    this.quad(P(x0, y1, z0), P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), [0, 1, 0]);
    this.quad(P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1), [0, -1, 0]);
    this.quad(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), [0, 0, 1]);
    this.quad(P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), P(x1, y0, z0), [0, 0, -1]);
  }
  // Caja con bisel de 1 segmento (6 caras + 12 aristas + 8 esquinas = 44 tris)
  bevelBox(x0, x1, y0, y1, z0, z1, b) {
    b = Math.min(b, (x1 - x0) / 3, (y1 - y0) / 3, (z1 - z0) / 3);
    const lo = [x0, y0, z0], hi = [x1, y1, z1];
    const corner = (s) => [s[0] > 0 ? x1 : x0, s[1] > 0 ? y1 : y0, s[2] > 0 ? z1 : z0];
    // vértice en la cara a (signo sa) para la esquina s: inset b en los otros dos ejes
    const fv = (s, a) => {
      const c = corner(s), p = [...c];
      for (let k = 0; k < 3; k++) if (k !== a) p[k] += (s[k] > 0 ? -b : b);
      return p;
    };
    const corners = []; for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) corners.push([sx, sy, sz]);
    // caras
    for (let a = 0; a < 3; a++) for (const sa of [-1, 1]) {
      const cs = corners.filter((s) => s[a] === sa);
      // ordenar alrededor del eje a
      const u = (a + 1) % 3, v = (a + 2) % 3;
      cs.sort((p, q) => Math.atan2(p[v], p[u]) - Math.atan2(q[v], q[u]));
      const hint = [0, 0, 0]; hint[a] = sa;
      this.poly(cs.map((s) => fv(s, a)), hint);
    }
    // aristas: dos ejes fijos con signo, el tercero varía
    for (let a = 0; a < 3; a++) for (let c = a + 1; c < 3; c++) {
      const free = 3 - a - c;
      for (const sa of [-1, 1]) for (const sc of [-1, 1]) {
        const s0 = [0, 0, 0], s1 = [0, 0, 0]; s0[a] = s1[a] = sa; s0[c] = s1[c] = sc; s0[free] = -1; s1[free] = 1;
        const hint = [0, 0, 0]; hint[a] = sa; hint[c] = sc;
        this.quad(fv(s0, a), fv(s1, a), fv(s1, c), fv(s0, c), hint);
      }
    }
    // esquinas
    for (const s of corners) this.tri(fv(s, 0), fv(s, 1), fv(s, 2), null, null, null, s);
  }
  // Prisma extruido en Z desde un polígono simple en XY
  extrudeZ(points, z0, z1) {
    let pts = points.map((p) => [p[0], p[1]]);
    let area = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; }
    if (area < 0) pts.reverse();
    const tris = earClip(pts);
    for (const [i, j, k] of tris) {
      const a = [pts[i][0], pts[i][1]], b = [pts[j][0], pts[j][1]], c = [pts[k][0], pts[k][1]];
      this.tri([a[0], a[1], z1], [b[0], b[1], z1], [c[0], c[1], z1], null, null, null, [0, 0, 1]);
      this.tri([a[0], a[1], z0], [b[0], b[1], z0], [c[0], c[1], z0], null, null, null, [0, 0, -1]);
    }
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const nrm = norm([b[1] - a[1], -(b[0] - a[0]), 0]);
      this.quad([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1], nrm);
    }
  }
  // Cilindro/prisma a lo largo de un eje ('x' | 'y' | 'z')
  cyl(axis, a0, a1, c1, c2, r, n, { smooth = true, caps = true, flat = false } = {}) {
    const pt = (a, u, v) => axis === "x" ? [a, c1 + u * r, c2 + v * r] : axis === "y" ? [c1 + u * r, a, c2 + v * r] : [c1 + u * r, c2 + v * r, a];
    const radial = (u, v) => axis === "x" ? [0, u, v] : axis === "y" ? [u, 0, v] : [u, v, 0];
    if (a1 < a0) [a0, a1] = [a1, a0];
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * Math.PI * 2, t1 = ((i + 1) / n) * Math.PI * 2;
      const u0 = Math.cos(t0), v0 = Math.sin(t0), u1 = Math.cos(t1), v1 = Math.sin(t1);
      const p00 = pt(a0, u0, v0), p01 = pt(a0, u1, v1), p10 = pt(a1, u0, v0), p11 = pt(a1, u1, v1);
      const n0 = radial(u0, v0), n1 = radial(u1, v1), hint = radial(u0 + u1, v0 + v1);
      if (smooth && !flat) {
        // quad con normales suaves por vértice
        this.tri(p00, p10, p11, n0, n0, n1, hint);
        this.tri(p00, p11, p01, n0, n1, n1, hint);
      } else {
        this.quad(p00, p10, p11, p01, hint);
      }
    }
    if (caps) for (let i = 1; i < n - 1; i++) {
      const t0 = 0, ti = (i / n) * Math.PI * 2, tj = ((i + 1) / n) * Math.PI * 2;
      const c0 = pt(a1, Math.cos(t0), Math.sin(t0)), ci = pt(a1, Math.cos(ti), Math.sin(ti)), cj = pt(a1, Math.cos(tj), Math.sin(tj));
      const ha = axis === "x" ? [1, 0, 0] : axis === "y" ? [0, 1, 0] : [0, 0, 1];
      this.tri(c0, ci, cj, null, null, null, ha);
      const d0 = pt(a0, Math.cos(t0), Math.sin(t0)), di = pt(a0, Math.cos(ti), Math.sin(ti)), dj = pt(a0, Math.cos(tj), Math.sin(tj));
      this.tri(d0, di, dj, null, null, null, [-ha[0], -ha[1], -ha[2]]);
    }
  }
  // Tornillo hexagonal en la cara z = zs, saliendo hacia dir (+1/-1)
  hexScrew(x, y, zs, dir, r = 0.0038, h = 0.0022) {
    this.cyl("z", dir > 0 ? zs : zs - h, dir > 0 ? zs + h : zs, x, y, r, 6, { smooth: false });
  }
  ico(center, r) {
    const t = (1 + Math.sqrt(5)) / 2;
    let v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map((p) => { const l = Math.hypot(...p); return [p[0] / l, p[1] / l, p[2] / l]; });
    const f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    for (const [a, b, c] of f) {
      const P = (i) => [center[0] + v[i][0] * r, center[1] + v[i][1] * r, center[2] + v[i][2] * r];
      const hint = [v[a][0] + v[b][0] + v[c][0], v[a][1] + v[b][1] + v[c][1], v[a][2] + v[b][2] + v[c][2]];
      this.tri(P(a), P(b), P(c), null, null, null, hint);
    }
  }
  translate(o) { for (let i = 0; i < this.pos.length; i += 3) { this.pos[i] -= o[0]; this.pos[i + 1] -= o[1]; this.pos[i + 2] -= o[2]; } return this; }
  tris() { return this.pos.length / 9; }
  bbox() {
    const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let i = 0; i < this.pos.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], this.pos[i + k]); mx[k] = Math.max(mx[k], this.pos[i + k]); }
    return { mn, mx };
  }
}

function earClip(pts) {
  const n = pts.length, idx = pts.map((_, i) => i), out = [];
  const area2 = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const inside = (p, a, b, c) => { const d1 = area2(a, b, p), d2 = area2(b, c, p), d3 = area2(c, a, p); return d1 >= -1e-12 && d2 >= -1e-12 && d3 >= -1e-12; };
  let guard = 0;
  while (idx.length > 3 && guard++ < 5000) {
    let clipped = false;
    for (let i = 0; i < idx.length; i++) {
      const i0 = idx[(i + idx.length - 1) % idx.length], i1 = idx[i], i2 = idx[(i + 1) % idx.length];
      const a = pts[i0], b = pts[i1], c = pts[i2];
      if (area2(a, b, c) <= 1e-12) continue;
      let ok = true;
      for (const j of idx) { if (j === i0 || j === i1 || j === i2) continue; const p = pts[j]; if (inside(p, a, b, c)) { ok = false; break; } }
      if (!ok) continue;
      out.push([i0, i1, i2]); idx.splice(i, 1); clipped = true; break;
    }
    if (!clipped) break;
  }
  if (idx.length === 3) out.push([idx[0], idx[1], idx[2]]);
  return out;
}

// ---------- lectura del GLB original (para conservar la mira) ----------
function parseGLB(file) {
  const b = readFileSync(file);
  let off = 12, json = null, bin = null;
  while (off < b.length) {
    const len = b.readUInt32LE(off), type = b.readUInt32LE(off + 4);
    const ch = b.subarray(off + 8, off + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(ch.toString("utf8")); else if (type === 0x004e4942) bin = ch;
    off += 8 + len;
  }
  return { json, bin };
}
const COMP = { 5120: [Int8Array, 1], 5121: [Uint8Array, 1], 5122: [Int16Array, 2], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] };
function readAcc(g, i) {
  const a = g.json.accessors[i], bv = g.json.bufferViews[a.bufferView], [Ctor, sz] = COMP[a.componentType], n = a.type === "VEC3" ? 3 : a.type === "VEC2" ? 2 : 1;
  const start = bv.byteOffset || 0 + (a.byteOffset || 0);
  const base = (bv.byteOffset || 0) + (a.byteOffset || 0);
  const stride = bv.byteStride || sz * n, dv = new DataView(g.bin.buffer, g.bin.byteOffset + base, a.count * stride);
  const out = new Float64Array(a.count * n);
  for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) {
    const o = k * stride + c * sz;
    out[k * n + c] = a.componentType === 5126 ? dv.getFloat32(o, true) : a.componentType === 5123 ? dv.getUint16(o, true) : a.componentType === 5125 ? dv.getUint32(o, true) : a.componentType === 5122 ? dv.getInt16(o, true) : a.componentType === 5121 ? dv.getUint8(o) : dv.getInt8(o);
  }
  return out;
}
const srcGLB = parseGLB(GLB);
const miraNode = srcGLB.json.nodes.find((n) => n.name === "mira");
const miraMat = srcGLB.json.materials[srcGLB.json.meshes[miraNode.mesh].primitives[0].material];
const miraColor = miraMat.pbrMetallicRoughness.baseColorFactor.slice(0, 3);

// ---------- geometría nueva (coordenadas del mundo, metros) ----------
// Ejes: +X boca, +Y arriba, Z grosor. Largo total 1.180 m (-0.590 .. +0.590).
const ORIGINS = {
  cuerpo: [0, 0, 0],
  culata: [-0.350, 0.178, 0],
  guardamanos_canon: [0.000, 0.178, 0],
  empunadura: [-0.255, 0.150, 0],
  cargador: [-0.155, 0.150, 0],
  mira: [-0.210, 0.218, 0],
};
const ANCHORS = {
  "boca": [0.590, 0.182, 0],
  "pozo_cargador": [-0.155, 0.150, 0],
  "raíl_superior": [-0.210, 0.218, 0],
  "cara_culata": [-0.350, 0.178, 0],
  "cara_guardamanos": [0.000, 0.178, 0],
  "cara_empunadura": [-0.255, 0.150, 0],
  "centro_lente": [-0.210 - 0.2031, 0.218 + 0.0515, 0],
  "raíl_frontal": [0.254, 0.218, 0],
};

// --- cuerpo (cajón + cerrojo + raíl; x -0.350..0.000 = 35.0 cm) ---
const cuerpo = new MB();
cuerpo.bevelBox(-0.350, 0.000, 0.150, 0.206, -0.029, 0.029, 0.0015);
// paneles laterales en relieve (dejan paneles hundidos y ventana de expulsión)
for (const s of [-1, 1]) {
  const z0 = s > 0 ? 0.029 : -0.0325, z1 = s > 0 ? 0.0325 : -0.029;
  // trasero y delantero; en +Z el hueco central es la ventana de expulsión
  const rearX1 = s > 0 ? -0.185 : -0.280;
  cuerpo.box(-0.342, rearX1, 0.158, 0.198, z0, z1);
  cuerpo.box(-0.085, -0.006, 0.158, 0.198, z0, z1);
  cuerpo.hexScrew(-0.311, 0.178, s * 0.0325, s);
  cuerpo.hexScrew(-0.045, 0.178, s * 0.0325, s);
}
// cerrojo con maneta (lado derecho +Z)
cuerpo.cyl("x", -0.240, -0.140, 0.182, 0.0365, 0.0095, 12, { smooth: true });
{
  const a = [-0.160, 0.184, 0.041], b = [-0.160, 0.160, 0.058];
  const ax = norm(sub(b, a)), len = Math.hypot(...sub(b, a));
  // maneta como cilindro orientado: base local en a
  const u = norm(cross(ax, [0, 0, 1])), v = cross(ax, u), r = 0.0048, n = 8;
  for (let i = 0; i < n; i++) {
    const t0 = (i / n) * 2 * Math.PI, t1 = ((i + 1) / n) * 2 * Math.PI;
    const d0 = [u[0] * Math.cos(t0) + v[0] * Math.sin(t0), u[1] * Math.cos(t0) + v[1] * Math.sin(t0), u[2] * Math.cos(t0) + v[2] * Math.sin(t0)];
    const d1 = [u[0] * Math.cos(t1) + v[0] * Math.sin(t1), u[1] * Math.cos(t1) + v[1] * Math.sin(t1), u[2] * Math.cos(t1) + v[2] * Math.sin(t1)];
    const p00 = a.map((x, k) => x + d0[k] * r), p01 = a.map((x, k) => x + d1[k] * r);
    const p10 = b.map((x, k) => x + d0[k] * r), p11 = b.map((x, k) => x + d1[k] * r);
    const hint = [d0[0] + d1[0], d0[1] + d1[1], d0[2] + d1[2]];
    cuerpo.tri(p00, p10, p11, d0, d0, d1, hint); cuerpo.tri(p00, p11, p01, d0, d1, d1, hint);
    cuerpo.tri(a, p00, p01, null, null, null, ax.map((x) => -x));
    cuerpo.tri(b, p10, p11, null, null, null, ax);
  }
  cuerpo.ico(b, 0.0095);
}
// raíl superior con ranuras (15 dientes)
cuerpo.box(-0.347, -0.008, 0.206, 0.212, -0.0145, 0.0145);
for (let i = 0; i < 15; i++) { const x0 = -0.342 + i * 0.022; cuerpo.box(x0, x0 + 0.014, 0.212, 0.218, -0.016, 0.016); }
// labio del pozo de cargador
cuerpo.box(-0.197, -0.113, 0.144, 0.151, -0.022, 0.022);

// --- culata (esqueleto con carrillera y cantonera; x -0.590..-0.350 = 24.0 cm) ---
const culata = new MB();
culata.bevelBox(-0.400, -0.350, 0.150, 0.206, -0.030, 0.030, 0.0015);
// viga superior inclinada (extruida en Z)
culata.extrudeZ([[-0.570, 0.190], [-0.570, 0.228], [-0.395, 0.228], [-0.395, 0.190]], -0.022, 0.022);
// carrillera
culata.bevelBox(-0.558, -0.425, 0.228, 0.242, -0.026, 0.026, 0.0012);
// cantonera
culata.bevelBox(-0.590, -0.570, 0.100, 0.242, -0.028, 0.028, 0.002);
culata.box(-0.570, -0.558, 0.112, 0.236, -0.024, 0.024);
// puntal inferior inclinado (deja hueco de esqueleto)
culata.extrudeZ([[-0.568, 0.110], [-0.568, 0.130], [-0.400, 0.168], [-0.400, 0.150]], -0.016, 0.016);
// tornillos hexagonales
for (const s of [-1, 1]) {
  culata.hexScrew(-0.375, 0.178, s * 0.030, s);
  culata.hexScrew(-0.580, 0.135, s * 0.028, s);
  culata.hexScrew(-0.580, 0.215, s * 0.028, s);
}

// --- guardamanos_canon (guardamanos octogonal + cañón estriado + freno de boca; x 0..0.590 = 59.0 cm) ---
const gmc = new MB();
{
  // loft octogonal en YZ a lo largo de X
  const ring = (x, w, y0, y1, c) => [[w - c, y0], [w, y0 + c], [w, y1 - c], [w - c, y1], [-(w - c), y1], [-w, y1 - c], [-w, y0 + c], [-(w - c), y0]].map(([z, y]) => [x, y, z]);
  const rings = [
    ring(0.000, 0.030, 0.150, 0.206, 0.0010),
    ring(0.030, 0.031, 0.150, 0.206, 0.0110),
    ring(0.272, 0.031, 0.150, 0.206, 0.0110),
    ring(0.300, 0.026, 0.156, 0.200, 0.0100),
  ];
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < 8; i++) {
    const a = rings[r][i], b = rings[r][(i + 1) % 8], c = rings[r + 1][(i + 1) % 8], d = rings[r + 1][i];
    const mid = [(a[1] + c[1]) / 2 - 0.178, (a[2] + c[2]) / 2];
    gmc.quad(a, b, c, d, [0, mid[0], mid[1]]);
  }
  for (const [rg, hint] of [[rings[0], [-1, 0, 0]], [rings[rings.length - 1], [1, 0, 0]]]) {
    const cen = [rg[0][0], 0.178, 0];
    for (let i = 0; i < 8; i++) gmc.tri(cen, rg[i], rg[(i + 1) % 8], null, null, null, hint);
  }
}
// paneles laterales hundidos (listones + separadores)
for (const s of [-1, 1]) {
  const z0 = s > 0 ? 0.031 : -0.0340, z1 = s > 0 ? 0.0340 : -0.031;
  gmc.box(0.040, 0.270, 0.184, 0.194, z0, z1);
  gmc.box(0.040, 0.270, 0.162, 0.172, z0, z1);
  for (const x of [0.110, 0.195]) gmc.box(x - 0.006, x + 0.006, 0.172, 0.184, z0, z1);
  gmc.hexScrew(0.052, 0.178, s * 0.034, s, 0.0032, 0.002);
  gmc.hexScrew(0.258, 0.178, s * 0.034, s, 0.0032, 0.002);
}
// raíl frontal con ranuras (3 dientes)
gmc.box(0.205, 0.268, 0.206, 0.212, -0.013, 0.013);
for (let i = 0; i < 3; i++) { const x0 = 0.210 + i * 0.019; gmc.box(x0, x0 + 0.012, 0.212, 0.218, -0.014, 0.014); }
// cañón: refuerzo, tramo estriado octogonal y collarín
gmc.cyl("x", 0.298, 0.332, 0.182, 0, 0.0125, 12, { smooth: true });
gmc.cyl("x", 0.330, 0.507, 0.182, 0, 0.0118, 8, { smooth: false, flat: true });
gmc.cyl("x", 0.505, 0.547, 0.182, 0, 0.0118, 12, { smooth: true });
// freno de boca con lumbreras (perfil en XY extruido en Z)
{
  const x0 = 0.546, x1 = 0.590, yc = 0.182, h = 0.0175, hf = 0.0152, core = 0.0095;
  const ports = [[0.554, 0.561], [0.571, 0.578]];
  const top = [[x0, yc + h]];
  for (const [p0, p1] of ports) top.push([p0, yc + h], [p0, yc + core], [p1, yc + core], [p1, yc + h]);
  top.push([0.583, yc + h], [x1, yc + hf]);
  const path = [...top, [x1, yc - hf]];
  for (let i = ports.length - 1; i >= 0; i--) { const [p0, p1] = ports[i]; path.push([0.583, yc - h], [p1, yc - h], [p1, yc - core], [p0, yc - core], [p0, yc - h]); }
  path.push([x0, yc - h]);
  gmc.extrudeZ(path, -0.016, 0.016);
}

// --- empuñadura (pistola con ángulo + guardamonte + gatillo; origen en cara_empunadura) ---
const emp = new MB();
// perfil de la empuñadura (coordenadas del mundo relativas: x = -0.255 + px, y = 0.150 + py)
{
  const O = ORIGINS.empunadura;
  const grip = [[-0.020, 0.000], [-0.026, -0.050], [-0.052, -0.142], [-0.040, -0.150], [-0.012, -0.148], [0.016, -0.052], [0.020, -0.010], [0.018, 0.000]].map(([x, y]) => [O[0] + x, O[1] + y]);
  emp.extrudeZ(grip, -0.019, 0.019);
  const guard = [[0.002, -0.030], [0.030, -0.032], [0.044, -0.041], [0.046, -0.054], [0.036, -0.064], [-0.004, -0.066], [-0.002, -0.057], [0.031, -0.056], [0.037, -0.051], [0.035, -0.046], [0.027, -0.039], [0.002, -0.022]].map(([x, y]) => [O[0] + x, O[1] + y]);
  emp.extrudeZ(guard, -0.010, 0.010);
  const trig = [[0.012, -0.006], [0.021, -0.006], [0.018, -0.044], [0.010, -0.050], [0.008, -0.040]].map(([x, y]) => [O[0] + x, O[1] + y]);
  emp.extrudeZ(trig, -0.0045, 0.0045);
  // resalte trasero (lomo) y tornillos hexagonales
  emp.box(O[0] - 0.030, O[0] - 0.018, O[1] - 0.105, O[1] - 0.012, -0.008, 0.008);
  for (const s of [-1, 1]) emp.hexScrew(O[0] - 0.018, O[1] - 0.075, s * 0.019, s, 0.0035, 0.002);
}

// --- cargador (caja extraíble 11.2 cm; origen en pozo_cargador) ---
const carg = new MB();
{
  const O = ORIGINS.cargador;
  carg.bevelBox(O[0] - 0.038, O[0] + 0.038, O[1] - 0.100, O[1], -0.018, 0.018, 0.0015);
  carg.bevelBox(O[0] - 0.041, O[0] + 0.041, O[1] - 0.112, O[1] - 0.099, -0.021, 0.021, 0.0012);
  for (const s of [-1, 1]) {
    const z0 = s > 0 ? 0.018 : -0.0205, z1 = s > 0 ? 0.0205 : -0.018;
    carg.box(O[0] - 0.021, O[0] - 0.015, O[1] - 0.088, O[1] - 0.014, z0, z1);
    carg.box(O[0] + 0.009, O[0] + 0.015, O[1] - 0.088, O[1] - 0.014, z0, z1);
  }
  carg.box(O[0] + 0.038, O[0] + 0.043, O[1] - 0.025, O[1] - 0.010, -0.008, 0.008);
}

// --- mira: se copia la malla original tal cual (mismos vértices, normales y material) ---
const mira = new MB();
{
  const prim = srcGLB.json.meshes[miraNode.mesh].primitives[0];
  const pos = readAcc(srcGLB, prim.attributes.POSITION), nrm = readAcc(srcGLB, prim.attributes.NORMAL);
  if (prim.indices !== undefined) {
    const idx = readAcc(srcGLB, prim.indices);
    for (let i = 0; i < idx.length; i++) { const v = idx[i]; mira.pos.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); mira.nrm.push(nrm[v * 3], nrm[v * 3 + 1], nrm[v * 3 + 2]); }
  } else { for (let i = 0; i < pos.length; i++) { mira.pos.push(pos[i]); mira.nrm.push(nrm[i]); } }
}

const PIECES = [
  { name: "guardamanos_canon", mb: gmc, color: [0.16, 0.16, 0.17], origen_local: "cara_guardamanos" },
  { name: "cuerpo", mb: cuerpo, color: [0.28, 0.28, 0.30], origen_local: "origen del arma" },
  { name: "culata", mb: culata, color: [0.22, 0.22, 0.24], origen_local: "cara_culata" },
  { name: "empunadura", mb: emp, color: [0.14, 0.14, 0.15], origen_local: "cara_empunadura" },
  { name: "cargador", mb: carg, color: [0.09, 0.09, 0.10], origen_local: "pozo_cargador" },
  { name: "mira", mb: mira, color: miraColor, origen_local: "raíl_superior" },
];
for (const p of PIECES) if (p.name !== "mira") p.mb.translate(ORIGINS[p.name]);

// ---------- escritura GLB ----------
function writeGLB(file, pieces, anchors) {
  const binParts = [], views = [], accessors = [], meshes = [], materials = [], nodes = [];
  let offset = 0;
  const addView = (arr, target) => {
    const buf = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength);
    const pad = (4 - (buf.length % 4)) % 4;
    views.push({ buffer: 0, byteOffset: offset, byteLength: buf.length, target });
    binParts.push(buf, Buffer.alloc(pad));
    offset += buf.length + pad;
  };
  const addAcc = (arr, type, comp, target, withMinMax) => {
    const n = arr.length / (type === "VEC3" ? 3 : 1);
    const view = views.length;
    addView(arr, target);
    const a = { bufferView: view, componentType: comp, count: n, type };
    if (withMinMax) {
      const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], arr[i * 3 + k]); mx[k] = Math.max(mx[k], arr[i * 3 + k]); }
      a.min = mn.map((v) => +v.toFixed(6)); a.max = mx.map((v) => +v.toFixed(6));
    }
    accessors.push(a);
    return accessors.length - 1;
  };
  pieces.forEach((p, i) => {
    const pos = new Float32Array(p.mb.pos), nrm = new Float32Array(p.mb.nrm);
    // normalizar normales
    for (let k = 0; k < nrm.length; k += 3) { const l = Math.hypot(nrm[k], nrm[k + 1], nrm[k + 2]) || 1; nrm[k] /= l; nrm[k + 1] /= l; nrm[k + 2] /= l; }
    const aPos = addAcc(pos, "VEC3", 5126, 34962, true), aNrm = addAcc(nrm, "VEC3", 5126, 34962, false);
    materials.push({ pbrMetallicRoughness: { baseColorFactor: [...p.color, 1], metallicFactor: 0, roughnessFactor: 1 }, emissiveFactor: [0, 0, 0], alphaMode: "OPAQUE", doubleSided: false, name: `mat_${p.name}` });
    meshes.push({ name: p.name, primitives: [{ attributes: { POSITION: aPos, NORMAL: aNrm }, material: i, mode: 4 }] });
    const node = { name: p.name, mesh: i };
    const o = ORIGINS[p.name]; if (o.some((v) => Math.abs(v) > 1e-9)) node.translation = o;
    nodes.push(node);
  });
  for (const [name, t] of Object.entries(anchors)) nodes.push({ name, translation: t });
  const json = { asset: { version: "2.0", generator: "redisenar-sniper-2" }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, materials, accessors, bufferViews: views, buffers: [{ byteLength: offset }] };
  let jsonBuf = Buffer.from(JSON.stringify(json), "utf8");
  const jpad = (4 - (jsonBuf.length % 4)) % 4; if (jpad) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jpad, 0x20)]);
  const bin = Buffer.concat(binParts);
  const header = Buffer.alloc(12); header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + jsonBuf.length + 8 + bin.length, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(jsonBuf.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(bin.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  writeFileSync(file, Buffer.concat([header, jh, jsonBuf, bh, bin]));
}
writeGLB(GLB, PIECES, ANCHORS);

// ---------- manifest ----------
const oldMan = JSON.parse(readFileSync(MAN, "utf8"));
const piezasMan = {}, secciones = {
  guardamanos_canon: { alto: 0.056, ancho: 0.060 },
  culata: { alto: 0.056, ancho: 0.060 },
  empunadura: { largo: 0.098, ancho: 0.038 },
  cargador: { largo: 0.084, ancho: 0.042 },
  mira: { largo: 0, ancho: 0.0518 },
};
let total = 0, gmin = [1e9, 1e9, 1e9], gmax = [-1e9, -1e9, -1e9];
for (const p of PIECES) {
  const bb = p.mb.bbox(), tris = p.mb.tris(); total += tris;
  for (let k = 0; k < 3; k++) { gmin[k] = Math.min(gmin[k], bb.mn[k] + ORIGINS[p.name][k]); gmax[k] = Math.max(gmax[k], bb.mx[k] + ORIGINS[p.name][k]); }
  const e = { triangulos: tris, origen_local: p.origen_local, posicion_en_arma: ORIGINS[p.name].map(r4), bbox_local_min: bb.mn.map(r4), bbox_local_max: bb.mx.map(r4), material: `mat_${p.name}`, color: p.color.map(r4) };
  if (secciones[p.name]) e.seccion_union_m = secciones[p.name];
  if (p.name === "mira") { e.tipo_mira = oldMan.piezas.mira.tipo_mira; e.aumento = oldMan.piezas.mira.aumento; e.centro_lente_local = oldMan.piezas.mira.centro_lente_local; e.apertura_m = oldMan.piezas.mira.apertura_m; }
  piezasMan[p.name] = e;
}
const anch = Object.fromEntries(Object.entries(ANCHORS).map(([k, v]) => [k, v.map((x) => +x.toFixed(4))]));
const man = {
  nombre: "sniper_2", tipo_pack: "sniper", tipo_juego: "sniper", chasis: "convencional", escala_aplicada: oldMan.escala_aplicada,
  largo_m: r4(gmax[0] - gmin[0]), alto_m: r4(gmax[1] - gmin[1]),
  orientacion: oldMan.orientacion, unidades: "metros", origen_arma: oldMan.origen_arma, normales: oldMan.normales, bisel: "1.5 mm, aristas > 30°",
  piezas: piezasMan, anclas: anch, triangulos_total: total,
  mira_integrada: null, boca_diametro_m: 0.035, era_sugerida: null, piezas_ausentes: [],
};
writeFileSync(MAN, JSON.stringify(man, null, 1) + "\n");

// ---------- catálogo (solo se reemplaza la entrada de sniper_2 para no reformatear el resto) ----------
{
  const txt = readFileSync(CAT, "utf8");
  const at = txt.indexOf('"nombre": "sniper_2"');
  if (at >= 0) {
    const start = txt.lastIndexOf("\n {", at);
    let i = txt.indexOf("{", start), depth = 0, end = -1, inStr = false, esc = false;
    for (; i < txt.length; i++) {
      const ch = txt[i];
      if (inStr) { if (esc) esc = false; else if (ch === "\\") esc = true; else if (ch === '"') inStr = false; continue; }
      if (ch === '"') inStr = true; else if (ch === "{") depth++; else if (ch === "}") { depth--; if (depth === 0) { end = i + 1; break; } }
    }
    if (end > start) {
      const ce = JSON.parse(txt.slice(txt.indexOf("{", start), end));
      ce.largo_m = man.largo_m; ce.triangulos_total = total; ce.boca_diametro_m = man.boca_diametro_m;
      for (const [k, e] of Object.entries(piezasMan)) {
        ce.piezas[k] ??= {};
        ce.piezas[k].triangulos = e.triangulos;
        if (e.seccion_union_m) ce.piezas[k].seccion_union_m = e.seccion_union_m;
      }
      ce.anclas = anch;
      const rep = JSON.stringify(ce, null, 1).split("\n").map((l) => " " + l).join("\n");
      writeFileSync(CAT, txt.slice(0, start + 1) + rep + txt.slice(end));
    }
  }
}
console.log(`sniper_2: ${total} tris, largo ${man.largo_m} m, alto ${man.alto_m} m`);
for (const p of PIECES) console.log(` ${p.name.padEnd(18)} ${String(p.mb.tris()).padStart(5)} tris  bbox ${man.piezas[p.name].bbox_local_min.map((v) => v.toFixed(3))} .. ${man.piezas[p.name].bbox_local_max.map((v) => v.toFixed(3))}`);
