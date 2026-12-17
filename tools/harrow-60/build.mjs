// Genera la fuente HARROW-60 (raw/pack19_kermet/juego/harrow-60/harrow-60_ensamblada.glb)
// sin dependencias: 5 piezas + 6 anclas del kit39, 1 material liso ("m") por malla, triángulos contados aquí.
// Uso: node tools/harrow-60/build.mjs [salida.glb]
import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";

const OUT = process.argv[2] || "raw/pack19_kermet/juego/harrow-60/harrow-60_ensamblada.glb";

// ---------- utilidades de geometría ----------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

class Mesh {
  constructor(name) { this.name = name; this.tris = []; }
  /** Triángulo con normal plana; si ref se da, se orienta para que la normal mire away de ref (flip invierte). */
  tri(a, b, c, ref, flip = false) {
    let n = cross(sub(b, a), sub(c, a));
    if (len(n) < 1e-12) return;
    if (ref) {
      const fc = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
      let d = dot(n, sub(fc, ref));
      if (flip) d = -d;
      if (d < 0) { const t = b; b = c; c = t; n = [-n[0], -n[1], -n[2]]; }
    }
    this.tris.push([a, b, c, norm(n)]);
  }
  poly(pts, ref, flip = false) { for (let i = 1; i < pts.length - 1; i++) this.tri(pts[0], pts[i], pts[i + 1], ref, flip); }
  hexa(corners) {
    const c = [0, 1, 2].map((k) => corners.reduce((s, p) => s + p[k], 0) / 8);
    const F = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
    for (const f of F) this.poly(f.map((i) => corners[i]), c);
  }
  box(mn, mx) {
    const [x0, y0, z0] = mn, [x1, y1, z1] = mx;
    this.hexa([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]);
  }
  /** Octógono (rectángulo con las 4 esquinas achaflanadas) alrededor de (ca,cb) en el plano (a,b). */
  static oct(ca, cb, ha, hb, ch) {
    const c = Math.min(ch, ha * 0.45, hb * 0.45);
    return [[ca - ha + c, cb - hb], [ca + ha - c, cb - hb], [ca + ha, cb - hb + c], [ca + ha, cb + hb - c], [ca + ha - c, cb + hb], [ca - ha + c, cb + hb], [ca - ha, cb + hb - c], [ca - ha, cb - hb + c]];
  }
  /** Prisma convexo: perfil 2D en el plano (a,b), extruido en el eje c de c0 a c1. Eje 'x' → perfil (y,z); 'y' → (x,z); 'z' → (x,y). */
  prism(axis, profile, c0, c1) {
    const P = ([a, b, c]) => axis === "x" ? [c, a, b] : axis === "y" ? [a, c, b] : [a, b, c];
    const a = profile.map((p) => P([p[0], p[1], c0])), b = profile.map((p) => P([p[0], p[1], c1]));
    const all = [...a, ...b], cen = [0, 1, 2].map((k) => all.reduce((s, p) => s + p[k], 0) / all.length);
    this.poly(a, cen); this.poly(b, cen);
    for (let i = 0; i < profile.length; i++) { const j = (i + 1) % profile.length; this.poly([a[i], a[j], b[j], b[i]], cen); }
  }
  /** Tronco/loft a lo largo de X con secciones octogonales {x, cy, hy, hz, ch} en el plano (y,z). */
  loftX(stations) {
    const loops = stations.map((s) => Mesh.oct(s.cy, 0, s.hy, s.hz, s.ch).map(([y, z]) => [s.x, y, z]));
    for (let k = 0; k < stations.length - 1; k++) {
      const A = loops[k], B = loops[k + 1], s0 = stations[k], s1 = stations[k + 1];
      const ref = [(s0.x + s1.x) / 2, (s0.cy + s1.cy) / 2, 0];
      for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; this.poly([A[i], A[j], B[j], B[i]], ref); }
    }
    const s0 = stations[0], s1 = stations[stations.length - 1];
    this.poly(loops[0], [s0.x + 0.05, s0.cy, 0]);
    this.poly(loops[loops.length - 1], [s1.x - 0.05, s1.cy, 0]);
  }
  /** Tronco/loft a lo largo de Y con secciones octogonales {y, cx, hx, hz, ch} en el plano (x,z). */
  loftY(stations) {
    const loops = stations.map((s) => Mesh.oct(s.cx, 0, s.hx, s.hz, s.ch).map(([x, z]) => [x, s.y, z]));
    for (let k = 0; k < stations.length - 1; k++) {
      const A = loops[k], B = loops[k + 1], s0 = stations[k], s1 = stations[k + 1];
      const ref = [(s0.cx + s1.cx) / 2, (s0.y + s1.y) / 2, 0];
      for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; this.poly([A[i], A[j], B[j], B[i]], ref); }
    }
    const s0 = stations[0], s1 = stations[stations.length - 1];
    this.poly(loops[0], [s0.cx, (s0.y + s1.y) / 2, 0]);
    this.poly(loops[loops.length - 1], [s1.cx, (s1.y + stations[stations.length - 2].y) / 2, 0]);
  }
  /** Torno alrededor de un eje (ca,cb = las otras dos coords): anillos [{a, r}] en orden creciente de a. */
  lathe(axis, ca, cb, rings, sides, { startCap = false, endCap = false, inward = false, capSides = sides } = {}) {
    const P = (a, u, v) => axis === "x" ? [a, u, v] : axis === "y" ? [u, a, v] : [u, v, a];
    const A = (a) => P(a, ca, cb);
    const ringPts = (ring, n = sides) => Array.from({ length: n }, (_, i) => {
      const th = (i / n) * Math.PI * 2;
      return P(ring.a, ca + ring.r * Math.sin(th), cb + ring.r * Math.cos(th));
    });
    for (let k = 0; k < rings.length - 1; k++) {
      const r0 = rings[k], r1 = rings[k + 1], ref = A((r0.a + r1.a) / 2);
      const p0 = ringPts(r0), p1 = ringPts(r1);
      for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; this.poly([p0[i], p0[j], p1[j], p1[i]], ref, inward); }
    }
    const cap = (ring, prev, n) => {
      const dir = Math.sign(ring.a - prev.a) || 1;
      this.poly(ringPts(ring, n), A(ring.a - dir * 0.01));
    };
    if (startCap && rings.length > 1) cap(rings[0], rings[1], capSides);
    if (endCap && rings.length > 1) cap(rings[rings.length - 1], rings[rings.length - 2], capSides);
  }
  /** Disco (tapa plana) perpendicular a un eje, con normal hacia +facing. */
  disc(axis, ca, cb, a, r, sides, facing = 1) {
    const P = (aa, u, v) => axis === "x" ? [aa, u, v] : axis === "y" ? [u, aa, v] : [u, v, aa];
    const pts = Array.from({ length: sides }, (_, i) => { const th = (i / sides) * Math.PI * 2; return P(a, ca + r * Math.sin(th), cb + r * Math.cos(th)); });
    this.poly(pts, P(a - facing * 0.01, ca, cb));
  }
  /** Perno/taco saliente con tapa: base en 'surface', sobresale 'dir'*h. */
  stud(axis, c1, c2, surface, dir, r = 0.0032, h = 0.002, sides = 6) {
    const lo = Math.min(surface, surface + dir * h), hi = Math.max(surface, surface + dir * h);
    const rings = [{ a: lo, ca: c1, cb: c2, r }, { a: hi, ca: c1, cb: c2, r }];
    if (dir > 0) this.lathe(axis, c1, c2, rings, sides, { endCap: true });
    else this.lathe(axis, c1, c2, rings, sides, { startCap: true });
  }
  hexBolt(axis, c1, c2, surface, dir, r = 0.0032, h = 0.002) { this.stud(axis, c1, c2, surface, dir, r, h, 6); }
  /** Arandela anular en el plano YZ (eje X) entre radio exterior e interior, con normal ±X. */
  annulusX(yc, zc, x, rOut, rIn, sides, facing = 1) {
    const ring = (r) => Array.from({ length: sides }, (_, i) => { const th = (i / sides) * Math.PI * 2; return [x, yc + r * Math.sin(th), zc + r * Math.cos(th)]; });
    const o = ring(rOut), n = ring(rIn), ref = [x - facing * 0.01, yc, zc];
    for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; this.poly([o[i], o[j], n[j], n[i]], ref); }
  }
}

// ---------- constantes del arma (metros, espacio fuente; X boca, Y arriba, Z grosor) ----------
const X_BUTT = -0.540, X_JOIN = -0.236, X_R1 = 0.050, X_MUZZLE = 0.614;
const AXIS_Y = 0.150, BARREL_SIDES = 14, TUBE_SIDES = 10;
const STOCK_ALTO = 0.050, FRONT_ALTO = 0.060;
const MAG_X = -0.100, MAG_TOP = 0.086;
const RAIL_Y = 0.188, RAIL_X = -0.1175;

const meshes = {
  cuerpo: new Mesh("cuerpo"),
  culata: new Mesh("culata"),
  guardamanos_canon: new Mesh("guardamanos_canon"),
  empunadura: new Mesh("empunadura"),
  cargador: new Mesh("cargador"),
};

// =================== CUERPO (receptor) ===================
{
  const m = meshes.cuerpo;
  // Cajón principal achaflanado y tapa de alimentación con bisagra (izquierda) y pestillo (derecha)
  m.prism("x", Mesh.oct(0.137, 0, 0.037, 0.024, 0.004), X_JOIN, X_R1);
  m.prism("x", Mesh.oct(0.178, 0, 0.006, 0.0225, 0.0025), -0.232, 0.038);
  m.lathe("x", 0.180, -0.0245, [{ a: -0.226, r: 0.0040 }, { a: 0.030, r: 0.0040 }], 8, { startCap: true, endCap: true });
  m.box([-0.058, 0.174, 0.0205], [-0.040, 0.184, 0.0260]);
  m.prism("z", Mesh.oct(-0.049, 0.179, 0.007, 0.004, 0.0015), 0.0260, 0.0295);
  m.box([-0.034, 0.184, -0.016], [0.034, 0.1865, 0.016]); // bandeja de alimentación
  // Raíl superior con 10 dientes (anclaje de óptica: raíl_superior)
  m.box([-0.190, 0.182, -0.009], [-0.045, 0.185, 0.009]);
  for (let i = 0; i < 10; i++) { const x0 = -0.188 + i * 0.0142; m.box([x0, 0.185, -0.0115], [x0 + 0.007, RAIL_Y, 0.0115]); }
  // Alza trasera (base, orejeras y hoja con abertura)
  m.box([-0.230, 0.182, -0.012], [-0.196, 0.188, 0.012]);
  for (const side of [-1, 1]) m.box([-0.224, 0.188, side * 0.009 - 0.002], [-0.204, 0.202, side * 0.009 + 0.002]);
  m.box([-0.220, 0.188, -0.006], [-0.208, 0.199, 0.006]);
  // Ventana de expulsión (lado derecho, +Z) con placas, labios, cerrojo y deflector
  m.box([-0.2335, 0.109, 0.0230], [-0.1410, 0.1610, 0.0268]);
  m.box([-0.0530, 0.108, 0.0230], [0.0460, 0.1620, 0.0268]);
  m.box([-0.1410, 0.1500, 0.0230], [-0.0530, 0.1610, 0.0264]);
  m.box([-0.1410, 0.1080, 0.0230], [-0.0530, 0.1200, 0.0268]);
  m.box([-0.132, 0.124, 0.0238], [-0.064, 0.142, 0.0261]);
  m.box([-0.110, 0.131, 0.0261], [-0.086, 0.135, 0.0278]);
  m.box([-0.150, 0.128, 0.0266], [-0.138, 0.148, 0.0295]);
  // Palanca de carga derecha (ranura + mango octogonal)
  m.box([-0.050, 0.149, 0.0235], [0.042, 0.157, 0.0260]);
  m.prism("z", Mesh.oct(-0.040, 0.153, 0.012, 0.006, 0.002), 0.026, 0.031);
  m.prism("z", Mesh.oct(-0.041, 0.153, 0.009, 0.0045, 0.0015), 0.031, 0.0335);
  // Paneles laterales con marco saliente (efecto panel hundido) y tornillos hexagonales
  m.box([-0.222, 0.110, -0.0268], [0.032, 0.162, -0.0230]); // panel izquierdo
  for (const side of [-1, 1]) {
    const z0 = side > 0 ? 0.0268 : -0.0290, z1 = side > 0 ? 0.0290 : -0.0268;
    const xa = side > 0 ? -0.225 : -0.212, xb = side > 0 ? -0.150 : 0.022, ya = 0.118, yb = 0.154, w = 0.004;
    m.box([xa, yb - w, z0], [xb, yb, z1]); m.box([xa, ya, z0], [xb, ya + w, z1]);
    m.box([xa, ya + w, z0], [xa + w, yb - w, z1]); m.box([xb - w, ya + w, z0], [xb, yb - w, z1]);
  }
  for (const side of [-1, 1]) {
    const xs = side > 0 ? [-0.215, -0.160] : [-0.202, -0.170, 0.000, 0.012];
    const ys = side > 0 ? [0.125, 0.125] : [0.125, 0.147, 0.125, 0.147];
    for (let i = 0; i < xs.length; i++) m.hexBolt("z", xs[i], ys[i], side * 0.0268, side, 0.0032, 0.0018);
  }
  // Bloque inferior (empuñadura/guardamonte) y brocal del cargador
  m.prism("x", Mesh.oct(0.089, 0, 0.013, 0.023, 0.003), -0.234, -0.056);
  m.prism("y", Mesh.oct(MAG_X, 0, 0.048, 0.030, 0.006), 0.068, 0.078);
  // Guardamonte (delante de la empuñadura, sin invadir el cargador) y gatillo
  m.prism("x", Mesh.oct(0.068, 0, 0.004, 0.0075, 0.0018), -0.214, -0.152);
  m.prism("y", Mesh.oct(-0.156, 0, 0.004, 0.0075, 0.0018), 0.070, 0.080);
  m.prism("z", [[-0.198, 0.076], [-0.190, 0.076], [-0.185, 0.084], [-0.188, 0.092], [-0.194, 0.098], [-0.199, 0.092]], -0.0045, 0.0045);
  // Pasadores, selector y retenida del cargador
  for (const side of [-1, 1]) {
    for (const [px, py] of [[-0.165, 0.089], [-0.205, 0.089]]) m.hexBolt("z", px, py, side * 0.023, side, 0.0038, 0.0018);
  }
  m.stud("z", -0.195, 0.090, -0.023, -1, 0.0050, 0.0020, 8);
  m.box([-0.203, 0.087, -0.0270], [-0.187, 0.093, -0.0250]);
  m.box([-0.064, 0.076, -0.0280], [-0.046, 0.096, -0.0240]);
  // Remaches del panel izquierdo
  for (const [px, py] of [[-0.190, 0.144], [-0.120, 0.144], [-0.050, 0.144], [0.010, 0.144]]) m.hexBolt("z", px, py, -0.0268, -1, 0.0024, 0.0014);
}

// =================== CULATA ===================
{
  const m = meshes.culata;
  // Cuerpo de madera con volumen: culata ancha que se estrecha al puño (octógonos en YZ)
  m.loftX([
    { x: -0.530, cy: 0.136, hy: 0.064, hz: 0.0215, ch: 0.009 },
    { x: -0.512, cy: 0.137, hy: 0.062, hz: 0.0215, ch: 0.009 },
    { x: -0.440, cy: 0.139, hy: 0.054, hz: 0.0205, ch: 0.008 },
    { x: -0.360, cy: 0.139, hy: 0.040, hz: 0.0185, ch: 0.007 },
    { x: -0.290, cy: 0.137, hy: 0.030, hz: 0.0170, ch: 0.006 },
    { x: X_JOIN, cy: 0.136, hy: STOCK_ALTO / 2, hz: 0.0160, ch: 0.005 },
  ]);
  // Cantonera con 3 tacos de goma
  m.prism("x", Mesh.oct(0.136, 0, 0.066, 0.0225, 0.010), -0.538, -0.530);
  for (const [ya, yb] of [[0.085, 0.115], [0.120, 0.150], [0.155, 0.185]]) m.box([X_BUTT, ya, -0.018], [-0.538, yb, 0.018]);
  // Apoyo de mejilla que sigue la pendiente del lomo
  m.loftX([
    { x: -0.486, cy: 0.199, hy: 0.007, hz: 0.014, ch: 0.004 },
    { x: -0.430, cy: 0.197, hy: 0.007, hz: 0.014, ch: 0.004 },
    { x: -0.376, cy: 0.184, hy: 0.007, hz: 0.014, ch: 0.004 },
  ]);
  // Anilla de correa (lado izquierdo) y tornillos hexagonales laterales
  m.stud("z", -0.495, 0.105, -0.0215, -1, 0.0065, 0.0028, 8);
  m.stud("z", -0.495, 0.105, -0.0243, -1, 0.0032, 0.0018, 8);
  m.hexBolt("z", -0.495, 0.105, 0.0215, 1, 0.0040, 0.0018);
  for (const side of [-1, 1]) {
    m.hexBolt("z", -0.470, 0.142, side * 0.0203, side, 0.0032, 0.0018);
  }
}

// =================== GUARDAMANOS + CAÑÓN ===================
{
  const m = meshes.guardamanos_canon;
  // Bloque de unión al cajón (cara_guardamanos)
  m.prism("x", Mesh.oct(0.140, 0, 0.030, 0.025, 0.006), X_R1, 0.076);
  // Cañón cilíndrico de 14 lados con escalones, freno de boca ranurado y boca hueca
  const rings = [
    { a: 0.050, r: 0.0150 }, { a: 0.078, r: 0.0150 }, { a: 0.082, r: 0.0118 },
    { a: 0.248, r: 0.0110 }, { a: 0.256, r: 0.0100 }, { a: 0.438, r: 0.0096 },
    { a: 0.452, r: 0.0120 }, { a: 0.466, r: 0.0120 }, { a: 0.472, r: 0.0100 },
    { a: 0.560, r: 0.0098 }, { a: 0.566, r: 0.0138 }, { a: 0.578, r: 0.0138 },
    { a: 0.580, r: 0.0112 }, { a: 0.592, r: 0.0112 }, { a: 0.594, r: 0.0138 },
    { a: 0.606, r: 0.0138 }, { a: 0.610, r: 0.0118 }, { a: X_MUZZLE, r: 0.0118 },
  ].map((r) => ({ ...r, ca: AXIS_Y, cb: 0 }));
  m.lathe("x", AXIS_Y, 0, rings, BARREL_SIDES, { startCap: true });
  m.annulusX(AXIS_Y, 0, X_MUZZLE, 0.0118, 0.0058, BARREL_SIDES, 1);
  m.lathe("x", AXIS_Y, 0, [{ a: 0.570, ca: AXIS_Y, cb: 0, r: 0.0058 }, { a: X_MUZZLE, ca: AXIS_Y, cb: 0, r: 0.0058 }], BARREL_SIDES, { inward: true });
  m.disc("x", AXIS_Y, 0, 0.570, 0.0058, BARREL_SIDES, 1);
  // Tubo de gases (10 lados) sobre el cañón
  m.lathe("x", 0.173, 0, [{ a: 0.262, ca: 0.173, cb: 0, r: 0.0058 }, { a: 0.462, ca: 0.173, cb: 0, r: 0.0058 }], TUBE_SIDES, { startCap: true, endCap: true });
  // Bloque de gases con tornillos, alza delantera (orejeras y poste)
  m.prism("x", Mesh.oct(0.158, 0, 0.028, 0.015, 0.005), 0.452, 0.490);
  for (const side of [-1, 1]) m.hexBolt("z", 0.474, AXIS_Y, side * 0.015, side, 0.0032, 0.0018);
  m.box([0.454, 0.186, -0.011], [0.482, 0.196, 0.011]);
  for (const side of [-1, 1]) m.box([0.458, 0.196, side * 0.009 - 0.002], [0.478, 0.232, side * 0.009 + 0.002]);
  m.box([0.465, 0.196, -0.0022], [0.471, 0.238, 0.0022]);
  // Guardamanos: 5 anillos octogonales con ranuras de ventilación (se ve el cañón)
  const hg = Mesh.oct(0.147, 0, 0.030, 0.023, 0.007);
  for (let i = 0; i < 5; i++) { const x0 = 0.080 + i * 0.042; m.prism("x", hg, x0, x0 + 0.031); }
  // Riel inferior de accesorios (base + 5 dientes)
  m.box([0.092, 0.112, -0.008], [0.254, 0.118, 0.008]);
  for (let i = 0; i < 5; i++) { const x0 = 0.100 + i * 0.030; m.box([x0, 0.107, -0.010], [x0 + 0.008, 0.112, 0.010]); }
  // Asa de transporte sobre el guardamanos (postes + barra octogonal)
  for (const [x0, x1] of [[0.128, 0.137], [0.191, 0.200]]) m.box([x0, 0.179, -0.006], [x1, 0.210, 0.006]);
  m.prism("x", Mesh.oct(0.214, 0, 0.006, 0.011, 0.003), 0.116, 0.212);
  // Bípode plegado bajo el cañón (bisagra, dos patas octogonales y topes)
  m.box([0.440, 0.120, -0.021], [0.456, 0.142, 0.021]);
  for (const side of [-1, 1]) {
    m.prism("x", Mesh.oct(0.130, side * 0.016, 0.006, 0.0045, 0.002), 0.292, 0.448);
    m.box([0.284, 0.122, side * 0.016 - 0.006], [0.296, 0.138, side * 0.016 + 0.006]);
  }
}

// =================== EMPUÑADURA ===================
{
  const m = meshes.empunadura;
  // Agarre de madera inclinado hacia atrás, con volumen (octógonos en XZ)
  const spec = [
    { y: 0.104, cx: -0.234, hx: 0.027, hz: 0.016, ch: 0.005 },
    { y: 0.090, cx: -0.235, hx: 0.027, hz: 0.017, ch: 0.005 },
    { y: 0.064, cx: -0.242, hx: 0.024, hz: 0.017, ch: 0.005 },
    { y: 0.036, cx: -0.251, hx: 0.022, hz: 0.016, ch: 0.005 },
    { y: 0.014, cx: -0.258, hx: 0.020, hz: 0.015, ch: 0.004 },
    { y: 0.004, cx: -0.261, hx: 0.018, hz: 0.013, ch: 0.004 },
  ];
  m.loftY(spec);
  const interp = (y) => {
    for (let k = 0; k < spec.length - 1; k++) if (y <= spec[k].y && y >= spec[k + 1].y) {
      const t = (y - spec[k].y) / (spec[k + 1].y - spec[k].y), L = (f) => spec[k][f] * (1 - t) + spec[k + 1][f] * t;
      return { cx: L("cx"), hx: L("hx"), hz: L("hz") };
    }
    const s = spec[spec.length - 1]; return { cx: s.cx, hx: s.hx, hz: s.hz };
  };
  // Estrías delantera y trasera (nervios para los dedos)
  for (const y of [0.070, 0.048, 0.026]) {
    const { cx, hx } = interp(y), xf = cx + hx, xb = cx - hx;
    m.box([xf - 0.001, y - 0.0035, -0.009], [xf + 0.0024, y + 0.0035, 0.009]);
    m.box([xb - 0.0024, y - 0.0032, -0.008], [xb + 0.001, y + 0.0032, 0.008]);
  }
  // Tornillos hexagonales laterales
  for (const side of [-1, 1]) for (const [x, y] of [[-0.240, 0.076], [-0.249, 0.040]]) {
    m.hexBolt("z", x, y, side * interp(y).hz, side, 0.0030, 0.0016);
  }
}

// =================== CARGADOR ===================
{
  const m = meshes.cargador;
  // Caja del cargador ligeramente curvada con bandas de refuerzo y placa base
  const stations = [
    { y: MAG_TOP, cx: MAG_X, hx: 0.042, hz: 0.0255, ch: 0.006 },
    { y: 0.074, cx: -0.100, hx: 0.043, hz: 0.026, ch: 0.006 },
    { y: 0.026, cx: -0.098, hx: 0.043, hz: 0.026, ch: 0.006 },
    { y: -0.004, cx: -0.096, hx: 0.042, hz: 0.026, ch: 0.006 },
    { y: -0.016, cx: -0.095, hx: 0.040, hz: 0.025, ch: 0.006 },
  ];
  m.loftY(stations);
  m.prism("y", Mesh.oct(-0.095, 0, 0.044, 0.027, 0.007), -0.024, -0.016);
  for (const [y0, y1, cx, hx, hz] of [[0.044, 0.056, -0.099, 0.045, 0.028], [-0.004, 0.008, -0.096, 0.044, 0.028]]) {
    m.prism("y", Mesh.oct(cx, 0, hx, hz, 0.007), y0, y1);
  }
  // Nervio frontal y tornillos laterales
  m.box([-0.060, -0.012, -0.008], [-0.054, 0.068, 0.008]);
  for (const side of [-1, 1]) m.hexBolt("z", -0.099, 0.050, side * 0.028, side, 0.0036, 0.0016);
}

// ---------- anclas del kit39 ----------
const anchors = {
  "boca": [X_MUZZLE, AXIS_Y, 0],
  "cara_culata": [X_JOIN, 0.136, 0],
  "cara_empunadura": [-0.236, 0.104, 0],
  "cara_guardamanos": [X_R1, 0.140, 0],
  "pozo_cargador": [MAG_X, MAG_TOP, 0],
  "raíl_superior": [RAIL_X, RAIL_Y, 0],
};

// ---------- validación de volumen (normales hacia fuera) ----------
const report = {};
for (const [name, m] of Object.entries(meshes)) {
  let vol = 0, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (const [a, b, c] of m.tris) {
    vol += dot(a, cross(b, c)) / 6;
    for (const p of [a, b, c]) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p[k]); mx[k] = Math.max(mx[k], p[k]); }
  }
  report[name] = { tris: m.tris.length, vol_cm3: +(vol * 1e6).toFixed(1), min: mn.map((v) => +v.toFixed(4)), max: mx.map((v) => +v.toFixed(4)) };
  if (!(vol > 0)) throw new Error(`${name}: volumen no positivo (${vol}) → normales mal`);
}
const totalTris = Object.values(meshes).reduce((s, m) => s + m.tris.length, 0);
if (totalTris >= 6000) throw new Error(`demasiados triángulos: ${totalTris}`);

// ---------- escribir GLB ----------
const bufParts = []; let offset = 0;
const bufferViews = [], accessors = [], meshesJson = [], nodes = [];
const pushView = (typed, target) => {
  const bytes = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
  const pad = (4 - (bytes.length % 4)) % 4;
  const chunk = Buffer.concat([bytes, Buffer.alloc(pad)]);
  bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length, target });
  bufParts.push(chunk); offset += chunk.length;
  return bufferViews.length - 1;
};
let meshIdx = 0;
for (const [name, m] of Object.entries(meshes)) {
  const n = m.tris.length * 3;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3);
  let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  m.tris.forEach(([a, b, c, nn], t) => {
    [a, b, c].forEach((p, k) => { const i = (t * 3 + k) * 3; P[i] = p[0]; P[i + 1] = p[1]; P[i + 2] = p[2]; N[i] = nn[0]; N[i + 1] = nn[1]; N[i + 2] = nn[2]; for (let j = 0; j < 3; j++) { mn[j] = Math.min(mn[j], p[j]); mx[j] = Math.max(mx[j], p[j]); } });
  });
  const bvP = pushView(P, 34962), bvN = pushView(N, 34962);
  accessors.push({ bufferView: bvP, componentType: 5126, count: n, type: "VEC3", min: mn, max: mx });
  const aP = accessors.length - 1;
  accessors.push({ bufferView: bvN, componentType: 5126, count: n, type: "VEC3" });
  const aN = accessors.length - 1;
  meshesJson.push({ name, primitives: [{ attributes: { POSITION: aP, NORMAL: aN }, material: 0, mode: 4 }] });
  nodes.push({ name, mesh: meshIdx++ });
}
for (const [name, t] of Object.entries(anchors)) nodes.push({ name, translation: t });
const json = {
  asset: { version: "2.0", generator: "tools/harrow-60/build.mjs" },
  scene: 0,
  scenes: [{ nodes: nodes.map((_, i) => i) }],
  nodes, meshes: meshesJson, accessors, bufferViews,
  buffers: [{ byteLength: offset }],
  materials: [{ doubleSided: true, name: "m", pbrMetallicRoughness: { baseColorFactor: [0.8, 0.8, 0.8, 1], metallicFactor: 0, roughnessFactor: 0.5 } }],
};
let jsonBuf = Buffer.from(JSON.stringify(json), "utf8");
const jpad = (4 - (jsonBuf.length % 4)) % 4;
if (jpad) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jpad, 0x20)]);
const bin = Buffer.concat(bufParts);
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + jsonBuf.length + 8 + bin.length, 8);
const jh = Buffer.alloc(8); jh.writeUInt32LE(jsonBuf.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
const bh = Buffer.alloc(8); bh.writeUInt32LE(bin.length, 0); bh.writeUInt32LE(0x004e4942, 4);
mkdirSync(path.dirname(path.resolve(OUT)), { recursive: true });
writeFileSync(OUT, Buffer.concat([header, jh, jsonBuf, bh, bin]));
console.log("escrito", OUT, "tris totales", totalTris);
console.table(report);
console.log("anclas", JSON.stringify(anchors));
