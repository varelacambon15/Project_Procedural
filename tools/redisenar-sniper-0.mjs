// Rediseno de sniper_0 (raw/kit39/sniper_0): silueta de fusil de cerrojo a escala real.
// Critica DRAVA-76/MOSIN: grosor 22-28 cm -> 7-8 cm, calados pasantes del armazon -> hundidos con marco,
// largo en juego 1,31 -> 1,2 m. Reconstruye cuerpo, culata, guardamanos_canon, empuñadura, cargador y mira
// con cajas/biselados (1-2 mm), sin tablones ni calados atraviesados: ventana de expulsión hundida con marco,
// cerrojo con maneta, culata con volumen y cantonera, cañón con estrías en la boca, raíl con ranuras.
// Contrato kit39 intacto: mismas piezas, mismas anclas de unión, 1 material liso por pieza, cañón solo en
// guardamanos_canon, <6.000 tris. Conserva seccion_union_m.culata.alto (0.0944) y el ancho de empuñadura
// (0.1379) para no romper la puerta de juntas del generador.
// Uso: node tools/redisenar-sniper-0.mjs [refGit=ee3469e]
import { writeFileSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = "raw/kit39/sniper_0";

// ---------- utilidades numericas ----------
const r4 = (v) => +v.toFixed(4);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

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
    const corner = (s) => [s[0] > 0 ? x1 : x0, s[1] > 0 ? y1 : y0, s[2] > 0 ? z1 : z0];
    const fv = (s, a) => { const c = corner(s), p = [...c]; for (let k = 0; k < 3; k++) if (k !== a) p[k] += (s[k] > 0 ? -b : b); return p; };
    const corners = []; for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) corners.push([sx, sy, sz]);
    for (let a = 0; a < 3; a++) for (const sa of [-1, 1]) {
      const cs = corners.filter((s) => s[a] === sa);
      const u = (a + 1) % 3, v = (a + 2) % 3;
      cs.sort((p, q) => Math.atan2(p[v], p[u]) - Math.atan2(q[v], q[u]));
      const hint = [0, 0, 0]; hint[a] = sa;
      this.poly(cs.map((s) => fv(s, a)), hint);
    }
    for (let a = 0; a < 3; a++) for (let c = a + 1; c < 3; c++) {
      const free = 3 - a - c;
      for (const sa of [-1, 1]) for (const sc of [-1, 1]) {
        const s0 = [0, 0, 0], s1 = [0, 0, 0]; s0[a] = s1[a] = sa; s0[c] = s1[c] = sc; s0[free] = -1; s1[free] = 1;
        const hint = [0, 0, 0]; hint[a] = sa; hint[c] = sc;
        this.quad(fv(s0, a), fv(s1, a), fv(s1, c), fv(s0, c), hint);
      }
    }
    for (const s of corners) this.tri(fv(s, 0), fv(s, 1), fv(s, 2), null, null, null, s);
  }
  // Prisma extruido en Z desde un poligono simple en XY
  extrudeZ(points, z0, z1) {
    let pts = points.map((p) => [p[0], p[1]]);
    let area = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; }
    if (area < 0) pts = [...pts].reverse();
    for (const [i, j, k] of earClip(pts)) {
      const a = pts[i], b = pts[j], c = pts[k];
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
  cyl(axis, a0, a1, c1, c2, r, n, { smooth = true, caps = true } = {}) {
    const pt = (a, u, v) => axis === "x" ? [a, c1 + u * r, c2 + v * r] : axis === "y" ? [c1 + u * r, a, c2 + v * r] : [c1 + u * r, c2 + v * r, a];
    const radial = (u, v) => axis === "x" ? [0, u, v] : axis === "y" ? [u, 0, v] : [u, v, 0];
    if (a1 < a0) [a0, a1] = [a1, a0];
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * Math.PI * 2, t1 = ((i + 1) / n) * Math.PI * 2;
      const u0 = Math.cos(t0), v0 = Math.sin(t0), u1 = Math.cos(t1), v1 = Math.sin(t1);
      const p00 = pt(a0, u0, v0), p01 = pt(a0, u1, v1), p10 = pt(a1, u0, v0), p11 = pt(a1, u1, v1);
      const n0 = radial(u0, v0), n1 = radial(u1, v1), hint = radial(u0 + u1, v0 + v1);
      if (smooth) { this.tri(p00, p10, p11, n0, n0, n1, hint); this.tri(p00, p11, p01, n0, n1, n1, hint); }
      else this.quad(p00, p10, p11, p01, hint);
    }
    if (caps) for (let i = 1; i < n - 1; i++) {
      const ti = (i / n) * Math.PI * 2, tj = ((i + 1) / n) * Math.PI * 2;
      const c0 = pt(a1, 1, 0), ci = pt(a1, Math.cos(ti), Math.sin(ti)), cj = pt(a1, Math.cos(tj), Math.sin(tj));
      const ha = axis === "x" ? [1, 0, 0] : axis === "y" ? [0, 1, 0] : [0, 0, 1];
      this.tri(c0, ci, cj, null, null, null, ha);
      const d0 = pt(a0, 1, 0), di = pt(a0, Math.cos(ti), Math.sin(ti)), dj = pt(a0, Math.cos(tj), Math.sin(tj));
      this.tri(d0, di, dj, null, null, null, [-ha[0], -ha[1], -ha[2]]);
    }
  }
  // Corona de boca: anillo (pared exterior, interior y anillos frontal/trasero), eje en y = cy
  annulus(x0, x1, rOut, rIn, n, cy) {
    const ring = (x, r) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [x, cy + Math.cos(a) * r, Math.sin(a) * r]; });
    const O0 = ring(x0, rOut), O1 = ring(x1, rOut), I0 = ring(x0, rIn), I1 = ring(x1, rIn);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = ((i + 0.5) / n) * Math.PI * 2;
      const ro = [0, Math.cos(a), Math.sin(a)];
      this.quad(O0[i], O0[j], O1[j], O1[i], ro); // pared exterior
      this.quad(I0[i], I0[j], I1[j], I1[i], [-ro[0], -ro[1], -ro[2]]); // pared interior (anima)
      this.quad(O1[i], O1[j], I1[j], I1[i], [1, 0, 0]); // anillo frontal
      this.quad(O0[i], O0[j], I0[j], I0[i], [-1, 0, 0]); // anillo trasero
    }
  }
  // Tornillo hexagonal en la cara z = zs, saliendo hacia dir (+1/-1)
  hexScrew(x, y, zs, dir, r = 0.0035, h = 0.002) {
    this.cyl("z", dir > 0 ? zs : zs - h, dir > 0 ? zs + h : zs, x, y, r, 6, { smooth: false });
  }
  ico(center, r) {
    const t = (1 + Math.sqrt(5)) / 2;
    const v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map((p) => { const l = Math.hypot(...p); return [p[0] / l, p[1] / l, p[2] / l]; });
    const f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    for (const [a, b, c] of f) {
      const P = (i) => [center[0] + v[i][0] * r, center[1] + v[i][1] * r, center[2] + v[i][2] * r];
      const hint = [v[a][0] + v[b][0] + v[c][0], v[a][1] + v[b][1] + v[c][1], v[a][2] + v[b][2] + v[c][2]];
      this.tri(P(a), P(b), P(c), null, null, null, hint);
    }
  }
  // Cilindro orientado entre dos puntos (maneta del cerrojo)
  cylBetween(a, b, r, n) {
    const ax = norm(sub(b, a));
    const u = norm(cross(ax, Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    const w = cross(ax, u);
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * 2 * Math.PI, t1 = ((i + 1) / n) * 2 * Math.PI;
      const d0 = [u[0] * Math.cos(t0) + w[0] * Math.sin(t0), u[1] * Math.cos(t0) + w[1] * Math.sin(t0), u[2] * Math.cos(t0) + w[2] * Math.sin(t0)];
      const d1 = [u[0] * Math.cos(t1) + w[0] * Math.sin(t1), u[1] * Math.cos(t1) + w[1] * Math.sin(t1), u[2] * Math.cos(t1) + w[2] * Math.sin(t1)];
      const p00 = a.map((x, k) => x + d0[k] * r), p01 = a.map((x, k) => x + d1[k] * r);
      const p10 = b.map((x, k) => x + d0[k] * r), p11 = b.map((x, k) => x + d1[k] * r);
      const hint = [d0[0] + d1[0], d0[1] + d1[1], d0[2] + d1[2]];
      this.tri(p00, p10, p11, d0, d0, d1, hint); this.tri(p00, p11, p01, d0, d1, d1, hint);
      this.tri(a, p00, p01, null, null, null, ax.map((x) => -x));
      this.tri(b, p10, p11, null, null, null, ax);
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
      for (const j of idx) { if (j === i0 || j === i1 || j === i2) continue; if (inside(pts[j], a, b, c)) { ok = false; break; } }
      if (!ok) continue;
      out.push([i0, i1, i2]); idx.splice(i, 1); clipped = true; break;
    }
    if (!clipped) break;
  }
  if (idx.length === 3) out.push([idx[0], idx[1], idx[2]]);
  return out;
}

// ---------- geometria nueva (coordenadas del mundo, metros) ----------
// +X boca, +Y arriba, Z grosor. Largo total 1.180 m (-0.590 .. +0.590), cano en y = 0.215.
// Juntas intactas: cara_culata (-0.3605, 0.2247), cara_guardamanos (0, 0.1572), cara_empunadura
// (-0.2621, 0.1532) y pozo_cargador (-0.115, 0.148) = mismos anclajes que el manifest original,
// y la empuñadura conserva su caja (0.1379 x 0.1532): las puertas de juntas del generador no cambian.
const ORIGINS = {
  cuerpo: [0, 0, 0],
  culata: [-0.3605, 0.2247, 0],
  guardamanos_canon: [0, 0.1572, 0],
  empunadura: [-0.2621, 0.1532, 0],
  cargador: [-0.115, 0.148, 0],
  mira: [-0.2961, 0.264, 0],
};
const ANCHORS = {
  "boca": [0.59, 0.215, 0],
  "raíl_superior": [-0.2961, 0.264, 0],
  "raíl_inferior": [0.3, 0.153, 0],
  "raíl_frontal": [0.184, 0.264, 0],
  "cara_culata": [-0.3605, 0.2247, 0],
  "cara_guardamanos": [0, 0.1572, 0],
  "cara_empunadura": [-0.2621, 0.1532, 0],
  "pozo_cargador": [-0.115, 0.148, 0],
  "centro_lente": [-0.4261, 0.294, 0],
};

// --- cuerpo (cajón + cerrojo + raíl; x -0.3605..0.060, y 0.148..0.252, z ±0.030) ---
const cuerpo = new MB();
cuerpo.bevelBox(-0.3605, 0.060, 0.148, 0.252, -0.030, 0.030, 0.0015);
// bloque inferior (metal del gatillo) y labio del pozo de cargador
cuerpo.bevelBox(-0.3605, -0.130, 0.118, 0.150, -0.028, 0.028, 0.0012);
cuerpo.box(-0.157, -0.073, 0.114, 0.118, -0.026, 0.026);
// paneles hundidos con marco (los listones sobresalen 5 mm del cara a cara)
for (const s of [1, -1]) {
  const z0 = s > 0 ? 0.030 : -0.035, z1 = s > 0 ? 0.035 : -0.030;
  if (s > 0) {
    // lado derecho: marco alrededor de la ventana de expulsión
    cuerpo.box(-0.350, -0.196, 0.240, 0.248, z0, z1);
    cuerpo.box(-0.350, -0.020, 0.156, 0.164, z0, z1);
    cuerpo.box(-0.350, -0.342, 0.164, 0.240, z0, z1);
    cuerpo.box(-0.030, -0.022, 0.164, 0.240, z0, z1);
    // ventana de expulsión: marco hundido con respecto a sus listones
    cuerpo.box(-0.190, -0.070, 0.238, 0.248, 0.030, 0.036);
    cuerpo.box(-0.190, -0.070, 0.178, 0.188, 0.030, 0.036);
    cuerpo.box(-0.192, -0.182, 0.188, 0.238, 0.030, 0.036);
    cuerpo.box(-0.078, -0.068, 0.188, 0.238, 0.030, 0.036);
    // cerrojo asomando dentro de la ventana (placa + rueda de cerrojo)
    cuerpo.box(-0.170, -0.100, 0.196, 0.230, 0.030, 0.034);
    cuerpo.cyl("z", 0.030, 0.0345, -0.115, 0.213, 0.010, 8, { smooth: false });
    // maneta del cerrojo: brazo abajo-derecha y pomo (z máx 0.039)
    cuerpo.cylBetween([-0.155, 0.224, 0.026], [-0.151, 0.203, 0.033], 0.005, 6);
    cuerpo.ico([-0.1505, 0.1985, 0.033], 0.006);
    cuerpo.hexScrew(-0.346, 0.244, 0.035, 1);
    cuerpo.hexScrew(-0.026, 0.202, 0.035, 1);
  } else {
    // lado izquierdo: panel enmarcado liso
    cuerpo.box(-0.350, -0.022, 0.240, 0.248, z0, z1);
    cuerpo.box(-0.350, -0.022, 0.156, 0.164, z0, z1);
    cuerpo.box(-0.350, -0.342, 0.164, 0.240, z0, z1);
    cuerpo.box(-0.030, -0.022, 0.164, 0.240, z0, z1);
    cuerpo.hexScrew(-0.346, 0.244, -0.035, -1);
    cuerpo.hexScrew(-0.026, 0.202, -0.035, -1);
  }
}
// raíl superior con ranuras (15 dientes)
cuerpo.box(-0.347, -0.008, 0.252, 0.258, -0.015, 0.015);
for (let i = 0; i < 15; i++) { const x0 = -0.342 + i * 0.022; cuerpo.box(x0, x0 + 0.014, 0.258, 0.264, -0.016, 0.016); }

// --- culata (volumen con carrillera, cantonera y paneles; x -0.590..-0.3605) ---
const culata = new MB();
culata.bevelBox(-0.574, -0.470, 0.0752, 0.272, -0.026, 0.026, 0.002);   // bastidor
culata.bevelBox(-0.590, -0.572, 0.080, 0.266, -0.029, 0.029, 0.002);    // cantonera
culata.bevelBox(-0.555, -0.430, 0.256, 0.283, -0.022, 0.022, 0.0015);   // carrillera
culata.bevelBox(-0.490, -0.440, 0.250, 0.2715, -0.023, 0.023, 0.0015);  // transición al cuello
culata.bevelBox(-0.470, -0.3605, 0.150, 0.260, -0.024, 0.024, 0.0015);  // cuello hasta el cajón
culata.bevelBox(-0.362, -0.3505, 0.1576, 0.252, -0.020, 0.020, 0.001);  // lengüeta de junta (sección 0.0944)
// paneles hundidos con marco en el bastidor
for (const s of [1, -1]) {
  const z0 = s > 0 ? 0.026 : -0.0295, z1 = s > 0 ? 0.0295 : -0.026;
  culata.box(-0.570, -0.474, 0.240, 0.262, z0, z1);
  culata.box(-0.570, -0.474, 0.088, 0.110, z0, z1);
  culata.box(-0.570, -0.548, 0.110, 0.240, z0, z1);
  culata.box(-0.496, -0.474, 0.110, 0.240, z0, z1);
  culata.hexScrew(-0.559, 0.251, s * 0.0295, s);
  culata.hexScrew(-0.485, 0.099, s * 0.0295, s);
}

// --- guardamanos_canon (octógono + paneles + raíl + cañón estriado + boca; x 0..0.590) ---
const gmc = new MB();
{
  // loft octogonal en YZ a lo largo de X (y 0.165..0.252, cano en 0.215)
  const ring = (x, w, y0, y1, c) => [[w - c, y0], [w, y0 + c], [w, y1 - c], [w - c, y1], [-(w - c), y1], [-w, y1 - c], [-w, y0 + c], [-(w - c), y0]].map(([z, y]) => [x, y, z]);
  const rings = [
    ring(0.000, 0.027, 0.165, 0.252, 0.010),
    ring(0.030, 0.028, 0.165, 0.252, 0.011),
    ring(0.300, 0.028, 0.165, 0.252, 0.011),
    ring(0.330, 0.024, 0.170, 0.247, 0.010),
  ];
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < 8; i++) {
    const a = rings[r][i], b = rings[r][(i + 1) % 8], c = rings[r + 1][(i + 1) % 8], d = rings[r + 1][i];
    const mid = [(a[1] + c[1]) / 2 - 0.2085, (a[2] + c[2]) / 2];
    gmc.quad(a, b, c, d, [0, mid[0], mid[1]]);
  }
  for (const [rg, hint] of [[rings[0], [-1, 0, 0]], [rings[rings.length - 1], [1, 0, 0]]]) {
    const cen = [rg[0][0], 0.2085, 0];
    for (let i = 0; i < 8; i++) gmc.tri(cen, rg[i], rg[(i + 1) % 8], null, null, null, hint);
  }
}
// paneles hundidos con marco en las faldas del octógono (z ±0.028 cara, ±0.0315 listones)
for (const s of [1, -1]) {
  const z0 = s > 0 ? 0.028 : -0.0315, z1 = s > 0 ? 0.0315 : -0.028;
  gmc.box(0.040, 0.290, 0.225, 0.240, z0, z1);
  gmc.box(0.040, 0.290, 0.177, 0.192, z0, z1);
  gmc.box(0.040, 0.060, 0.192, 0.225, z0, z1);
  gmc.box(0.270, 0.290, 0.192, 0.225, z0, z1);
  gmc.hexScrew(0.052, 0.232, s * 0.0315, s, 0.0032, 0.002);
  gmc.hexScrew(0.278, 0.184, s * 0.0315, s, 0.0032, 0.002);
}
// raíl superior con ranuras (12 dientes) y raíl inferior
gmc.box(0.030, 0.300, 0.252, 0.258, -0.015, 0.015);
for (let i = 0; i < 12; i++) { const x0 = 0.035 + i * 0.022; gmc.box(x0, x0 + 0.014, 0.258, 0.264, -0.016, 0.016); }
gmc.box(0.240, 0.320, 0.159, 0.165, -0.013, 0.013);
for (let i = 0; i < 3; i++) { const x0 = 0.246 + i * 0.024; gmc.box(x0, x0 + 0.015, 0.153, 0.159, -0.014, 0.014); }
// cañón: collarín, tramo octogonal estriado y boca con corona hundida
gmc.cyl("x", 0.330, 0.350, 0.215, 0, 0.0135, 12, { smooth: true });
gmc.cyl("x", 0.348, 0.545, 0.215, 0, 0.0118, 8, { smooth: false });
gmc.cyl("x", 0.543, 0.578, 0.215, 0, 0.0128, 12, { smooth: true });
gmc.annulus(0.578, 0.590, 0.0145, 0.0058, 10, 0.215);

// --- empuñadura (pistola + guardamonte + gatillo; caja 0.1379 x 0.1532 intacta) ---
const emp = new MB();
{
  const grip = [
    [-0.331, 0.1532], [-0.331, 0.118], [-0.327, 0.048], [-0.320, 0.010], [-0.310, 0.000],
    [-0.268, 0.003], [-0.256, 0.062], [-0.249, 0.132], [-0.254, 0.1532],
  ];
  emp.extrudeZ(grip, -0.0295, 0.0295);
  // guardamonte en banda (marco) con el hueco tapado por una placa hundida a ±0.008
  const band = [
    [-0.254, 0.144], [-0.214, 0.137], [-0.198, 0.118], [-0.193, 0.094], [-0.206, 0.080], [-0.240, 0.078],
    [-0.246, 0.092], [-0.214, 0.095], [-0.207, 0.106], [-0.217, 0.123], [-0.252, 0.131],
  ];
  emp.extrudeZ(band, -0.019, 0.019);
  const web = [[-0.258, 0.134], [-0.217, 0.123], [-0.207, 0.106], [-0.214, 0.095], [-0.246, 0.092], [-0.258, 0.098]];
  emp.extrudeZ(web, -0.008, 0.008);
  const trig = [[-0.247, 0.132], [-0.237, 0.130], [-0.241, 0.104], [-0.249, 0.100], [-0.253, 0.108]];
  emp.extrudeZ(trig, -0.011, 0.011);
  // paneles hundidos con marco en los flancos del puño
  for (const s of [1, -1]) {
    const z0 = s > 0 ? 0.0295 : -0.0335, z1 = s > 0 ? 0.0335 : -0.0295;
    emp.box(-0.331, -0.321, 0.118, 0.145, z0, z1);
    emp.box(-0.325, -0.260, 0.140, 0.150, z0, z1);
    emp.box(-0.318, -0.272, 0.010, 0.020, z0, z1);
    emp.hexScrew(-0.326, 0.130, s * 0.0335, s, 0.0032, 0.002);
  }
}

// --- cargador (caja extraíble; origen en pozo_cargador, y 0.0175..0.148) ---
const carg = new MB();
{
  carg.bevelBox(-0.137, -0.093, 0.0175, 0.148, -0.033, 0.033, 0.0015);
  carg.bevelBox(-0.140, -0.090, 0.0145, 0.0215, -0.036, 0.036, 0.0012); // placa base
  for (const s of [1, -1]) {
    const z0 = s > 0 ? 0.033 : -0.0365, z1 = s > 0 ? 0.0365 : -0.033;
    carg.box(-0.133, -0.127, 0.030, 0.140, z0, z1);
    carg.box(-0.103, -0.097, 0.030, 0.140, z0, z1);
  }
  carg.box(-0.104, -0.096, 0.126, 0.136, 0.033, 0.0365); // botón de retención
}

// --- mira (visor de serie; coordenadas LOCALES, origen en raíl_superior) ---
const mira = new MB();
{
  const cy = 0.030; // eje óptico a 30 mm del raíl
  mira.box(-0.11, 0.11, -0.010, 0.002, 0.016, 0.021); // abrazaderas laterales sobre los dientes
  mira.box(-0.11, 0.11, -0.010, 0.002, -0.021, -0.016);
  mira.box(-0.115, 0.115, 0.000, 0.032, -0.012, 0.012); // silla que llena el hueco con el tubo
  mira.cyl("x", -0.13, 0.13, cy, 0, 0.023, 14);          // tubo
  mira.cyl("x", 0.09, 0.13, cy, 0, 0.026, 14);           // objetivo
  mira.cyl("x", -0.13, -0.085, cy, 0, 0.025, 14);        // oculare
  mira.cyl("x", -0.13, -0.122, cy, 0, 0.027, 12);        // sombrero ocular
  mira.cyl("y", 0.050, 0.066, -0.020, 0, 0.011, 8);      // torreta de elevación
  mira.cyl("z", 0.020, 0.030, -0.020, cy, 0.010, 8);     // torreta de deriva
}

const PIECES = [
  { name: "guardamanos_canon", mb: gmc, origen_local: "cara_guardamanos" },
  { name: "cuerpo", mb: cuerpo, origen_local: "origen del arma" },
  { name: "culata", mb: culata, origen_local: "cara_culata" },
  { name: "empunadura", mb: emp, origen_local: "cara_empunadura" },
  { name: "mira", mb: mira, origen_local: "raíl_superior" },
  { name: "cargador", mb: carg, origen_local: "pozo_cargador" },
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
    for (let k = 0; k < nrm.length; k += 3) { const l = Math.hypot(nrm[k], nrm[k + 1], nrm[k + 2]) || 1; nrm[k] /= l; nrm[k + 1] /= l; nrm[k + 2] /= l; }
    const aPos = addAcc(pos, "VEC3", 5126, 34962, true), aNrm = addAcc(nrm, "VEC3", 5126, 34962, false);
    materials.push({ pbrMetallicRoughness: { baseColorFactor: [...p.color, 1], metallicFactor: 0, roughnessFactor: 1 }, emissiveFactor: [0, 0, 0], alphaMode: "OPAQUE", doubleSided: false, name: `mat_${p.name}` });
    meshes.push({ name: p.name, primitives: [{ attributes: { POSITION: aPos, NORMAL: aNrm }, material: i, mode: 4 }] });
    const node = { name: p.name, mesh: i };
    const o = ORIGINS[p.name]; if (o.some((v) => Math.abs(v) > 1e-9)) node.translation = o;
    nodes.push(node);
  });
  for (const [name, t] of Object.entries(anchors)) nodes.push({ name, translation: t });
  const json = { asset: { version: "2.0", generator: "redisenar-sniper-0" }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, materials, accessors, bufferViews: views, buffers: [{ byteLength: offset }] };
  let jsonBuf = Buffer.from(JSON.stringify(json), "utf8");
  const jpad = (4 - (jsonBuf.length % 4)) % 4; if (jpad) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jpad, 0x20)]);
  const bin = Buffer.concat(binParts);
  const header = Buffer.alloc(12); header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + jsonBuf.length + 8 + bin.length, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(jsonBuf.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(bin.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  writeFileSync(file, Buffer.concat([header, jh, jsonBuf, bh, bin]));
}

// ---------- manifest ----------
const GLB = path.join(ROOT, DIR, "sniper_0_ensamblada.glb");
const MAN = path.join(ROOT, DIR, "manifest.json");
const CAT = path.join(ROOT, "raw/kit39/catalogo.json");
const oldMan = JSON.parse(readFileSync(MAN, "utf8"));
for (const p of PIECES) p.color = oldMan.piezas[p.name]?.color ?? [0.2, 0.2, 0.2];
writeGLB(GLB, PIECES, ANCHORS);
// secciones de unión: la de culata (0.0944 = la lengüeta) y el ancho de la empuñadura se conservan
// tal cual, porque de ellas dependen las puertas de juntas del generador (jointOk/jointScale).
const secciones = {
  guardamanos_canon: { alto: 0.087, ancho: 0.056 },
  culata: { alto: 0.0944, ancho: 0.04 },
  empunadura: { largo: 0.1379, ancho: 0.059 },
  cargador: { largo: 0.1305, ancho: 0.072 },
  mira: { largo: 0.26, ancho: 0.054 },
};
const CENTRO_LENTE = [-0.13, 0.03, 0];
const piezasMan = {};
let total = 0, gmin = [1e9, 1e9, 1e9], gmax = [-1e9, -1e9, -1e9];
for (const p of PIECES) {
  const bb = p.mb.bbox(), tris = p.mb.tris(); total += tris;
  const o = ORIGINS[p.name];
  for (let k = 0; k < 3; k++) { gmin[k] = Math.min(gmin[k], bb.mn[k] + o[k]); gmax[k] = Math.max(gmax[k], bb.mx[k] + o[k]); }
  const e = {
    triangulos: tris, origen_local: p.origen_local, posicion_en_arma: o.map(r4),
    bbox_local_min: bb.mn.map(r4), bbox_local_max: bb.mx.map(r4),
    material: `mat_${p.name}`, color: (oldMan.piezas[p.name]?.color ?? [0.2, 0.2, 0.2]).map(r4),
  };
  if (secciones[p.name]) e.seccion_union_m = secciones[p.name];
  if (oldMan.piezas[p.name]?.tipo_cargador) e.tipo_cargador = oldMan.piezas[p.name].tipo_cargador;
  if (p.name === "mira") {
    const m = oldMan.piezas.mira;
    e.tipo_mira = m.tipo_mira; e.aumento = m.aumento;
    e.centro_lente_local = CENTRO_LENTE.map(r4); e.apertura_m = m.apertura_m;
  }
  piezasMan[p.name] = e;
}
const anch = Object.fromEntries(Object.entries(ANCHORS).map(([k, v]) => [k, v.map((x) => +x.toFixed(4))]));
const man = {
  nombre: "sniper_0", tipo_pack: "sniper", tipo_juego: "sniper", chasis: "convencional",
  escala_aplicada: oldMan.escala_aplicada,
  largo_m: r4(gmax[0] - gmin[0]), alto_m: r4(gmax[1] - gmin[1]),
  orientacion: oldMan.orientacion, unidades: "metros", origen_arma: oldMan.origen_arma,
  normales: oldMan.normales, bisel: "1.5 mm, aristas > 30°",
  piezas: piezasMan, anclas: anch, triangulos_total: total,
  mira_integrada: null, boca_diametro_m: null, era_sugerida: oldMan.era_sugerida, piezas_ausentes: [],
};
writeFileSync(MAN, JSON.stringify(man, null, 2) + "\n");

// ---------- catálogo (solo se reemplaza la entrada de sniper_0) ----------
{
  const txt = readFileSync(CAT, "utf8");
  const at = txt.indexOf('"nombre": "sniper_0"');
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
      ce.largo_m = man.largo_m; ce.triangulos_total = total; ce.boca_diametro_m = null;
      for (const [k, e] of Object.entries(piezasMan)) {
        ce.piezas[k] ??= {};
        ce.piezas[k].triangulos = e.triangulos;
        if (e.seccion_union_m) ce.piezas[k].seccion_union_m = e.seccion_union_m;
      }
      if (ce.piezas.mira) ce.piezas.mira.centro_lente_local = CENTRO_LENTE.map(r4);
      if (ce.mira) ce.mira.centro_lente_local = CENTRO_LENTE.map(r4);
      ce.anclas = anch;
      const rep = JSON.stringify(ce, null, 1).split("\n").map((l) => " " + l).join("\n");
      writeFileSync(CAT, txt.slice(0, start + 1) + rep + txt.slice(end));
    } else throw new Error("entrada de sniper_0 no encontrada en el catálogo");
  } else throw new Error("sniper_0 no está en el catálogo");
}

// ---------- resumen ----------
console.log(`sniper_0: ${total} tris, largo ${man.largo_m} m, alto ${man.alto_m} m`);
let zmin = 1e9, zmax = -1e9;
for (const p of PIECES) {
  const bb = p.mb.bbox(), o = ORIGINS[p.name];
  zmin = Math.min(zmin, bb.mn[2] + o[2]); zmax = Math.max(zmax, bb.mx[2] + o[2]);
  console.log(` ${p.name.padEnd(18)} ${String(p.mb.tris()).padStart(5)} tris  bbox local ${bb.mn.map((v) => v.toFixed(3))} .. ${bb.mx.map((v) => v.toFixed(3))}`);
}
console.log(` grosor total ${(zmax - zmin).toFixed(4)} m (z ${zmin.toFixed(4)}..${zmax.toFixed(4)})`);
