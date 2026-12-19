// Genera la fuente MAULER-B (raw/pack19_kermet/juego/mauler-b/mauler-b_ensamblada.glb)
// sin dependencias: 5 piezas + 6 anclas del kit39, 1 material liso ("m") por malla, triángulos contados aquí.
// Uso: node tools/mauler-b/build.mjs <salida.glb>
import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";

const OUT = process.argv[2] || "raw/pack19_kermet/juego/mauler-b/mauler-b_ensamblada.glb";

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
  /** Caja orientada alrededor del eje Z: centro (cx,cy), ángulo, intervalo radial [r0,r1], semiancho tangencial w, z [z0,z1]. */
  radialBox(cx, cy, ang, r0, r1, w, z0, z1) {
    const cs = Math.cos(ang), sn = Math.sin(ang);
    const pt = (r, t, z) => [cx + r * cs - t * sn, cy + r * sn + t * cs, z];
    const q = [[r0, -w], [r1, -w], [r1, w], [r0, w]];
    const bot = q.map(([r, t]) => pt(r, t, z0)), top = q.map(([r, t]) => pt(r, t, z1));
    this.hexa([...bot, ...top]);
  }
  /** Arandela anular en el plano YZ (eje X) entre radio exterior e interior, con normal ±X. */
  annulusX(yc, zc, x, rOut, rIn, sides, facing = 1) {
    const ring = (r) => Array.from({ length: sides }, (_, i) => { const th = (i / sides) * Math.PI * 2; return [x, yc + r * Math.sin(th), zc + r * Math.cos(th)]; });
    const o = ring(rOut), n = ring(rIn), ref = [x - facing * 0.01, yc, zc];
    for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; this.poly([o[i], o[j], n[j], n[i]], ref); }
  }
}

// ---------- constantes del arma (metros, espacio fuente; X boca, Y arriba, Z grosor) ----------
const X0 = -0.2097, X1 = 0.0327, YB = 0.0651, YM = 0.0976, YT = 0.1415, ZH = 0.016;
const AXIS_Y = 0.1037, AXIS_Z = 0;
const DRUM_X = -0.1655, DRUM_R = 0.0429, DRUM_HZ = 0.0235, DRUM_TOP = YB + 0.0345 /* 0.0996 */, DRUM_CY = DRUM_TOP - DRUM_R;
const DRUM_SIDES = 16, BARREL_SIDES = 14;
const MUZZLE_X = 0.2877, STOCK_X = -0.2723, TOP_Y = 0.1654;

const meshes = { cuerpo: new Mesh("cuerpo"), culata: new Mesh("culata"), guardamanos_canon: new Mesh("guardamanos_canon"), empunadura: new Mesh("empunadura"), cargador: new Mesh("cargador") };

// =================== CUERPO (receptor) ===================
{
  const m = meshes.cuerpo;
  const profUpper = Mesh.oct((YM + YT) / 2, 0, (YT - YM) / 2, ZH, 0.002); // (y,z)
  // Cajón superior: tramo trasero, tramo de ventana de expulsión (+Z rebajado a z=0.010), tramo delantero
  m.prism("x", profUpper, X0, -0.064);
  m.prism("x", Mesh.oct((YM + YT) / 2, -0.003, (YT - YM) / 2, 0.013, 0.002), -0.064, -0.004);
  m.prism("x", profUpper, -0.004, X1);
  // Marco de la ventana: labio inferior y techo en el lado derecho (+Z)
  m.box([-0.064, YM, 0.010], [-0.004, 0.1021, ZH]);
  m.box([-0.064, 0.1235, 0.010], [-0.004, YT, ZH]);
  // Cerrojo visible dentro de la ventana + nervio extractor
  m.box([-0.056, 0.1040, 0.0060], [-0.012, 0.1215, 0.0128]);
  m.box([-0.048, 0.1110, 0.0128], [-0.018, 0.1150, 0.0150]);
  // Deflector de latón tras la ventana (lado derecho)
  m.box([-0.076, 0.1021, ZH], [-0.064, 0.1235, 0.0215]);
  // Bloque inferior delantero (grupo de disparo / trunnion)
  m.prism("x", Mesh.oct((YB + YM) / 2, 0, (YM - YB) / 2, ZH, 0.002), -0.050, X1);
  // Riel superior del cajón con ranuras (9 dientes) y base
  m.box([-0.150, YT, -0.0095], [-0.018, YT + 0.003, 0.0095]);
  for (let i = 0; i < 9; i++) { const x0 = -0.144 + i * 0.0135; m.box([x0, YT + 0.003, -0.0115], [x0 + 0.0065, YT + 0.0055, 0.0115]); }
  // Mira trasera compacta sobre el cajón (base + 2 orejeras + puente + poste delantero)
  m.box([-0.022, YT, -0.012], [0.024, YT + 0.003, 0.012]);
  const yB = YT + 0.003;
  m.box([-0.016, yB, 0.008], [-0.008, TOP_Y, 0.012]);
  m.box([-0.016, yB, -0.012], [-0.008, TOP_Y, -0.008]);
  m.box([-0.016, 0.1588, -0.008], [-0.008, TOP_Y, 0.008]);
  m.box([0.010, yB, -0.010], [0.022, yB + 0.005, 0.010]);
  m.box([0.0135, yB + 0.005, -0.0018], [0.0185, yB + 0.0135, 0.0018]);
  // Paneles laterales con marco saliente (efecto panel hundido) y tornillos hexagonales
  for (const side of [-1, 1]) {
    const z = side * ZH, zo = side * (ZH + 0.0015);
    const zlo = Math.min(z, zo), zhi = Math.max(z, zo);
    const xa = side < 0 ? -0.196 : -0.198, xb = -0.078, ya = 0.106, yb = 0.132, w = 0.0028;
    m.box([xa, yb - w, zlo], [xb, yb, zhi]);
    m.box([xa, ya, zlo], [xb, ya + w, zhi]);
    m.box([xa, ya + w, zlo], [xa + w, yb - w, zhi]);
    m.box([xb - w, ya + w, zlo], [xb, yb - w, zhi]);
    for (const [sx, sy] of [[xa + 0.0105, ya + 0.0105], [xb - 0.0105, ya + 0.0105], [xa + 0.0105, yb - 0.0105], [xb - 0.0105, yb - 0.0105]])
      m.hexBolt("z", sx, sy, z, side, 0.0028, 0.0016);
  }
  // Palanca de carga derecha (delante de la ventana)
  m.prism("z", Mesh.oct(0.004, 0.1155, 0.007, 0.0045, 0.0015), ZH, 0.0245);
  // Pasadores de desmontaje (2 por lado, 8 lados)
  for (const side of [-1, 1]) for (const [px, py] of [[-0.198, 0.1030], [0.018, 0.0830]]) {
    m.stud("z", px, py, side * ZH, side, 0.0036, 0.0020, 8);
  }
  // Selector de fuego (lado izquierdo, -Z): disco + palanca
  m.stud("z", -0.030, 0.083, -ZH, -1, 0.0046, 0.0018, 8);
  m.box([-0.039, 0.0802, -ZH - 0.0026], [-0.021, 0.0858, -ZH - 0.0006]);
  // Botón de retenida del cargador (lado derecho, +Z)
  m.prism("z", Mesh.oct(-0.038, 0.074, 0.007, 0.005, 0.0015), ZH, ZH + 0.003);
  // Nervios antideslizamiento en la tapa superior trasera
  for (let i = 0; i < 3; i++) { const x = -0.192 + i * 0.010; m.box([x, YT, -0.012], [x + 0.004, YT + 0.0018, 0.012]); }
}

// =================== CULATA ===================
{
  const m = meshes.culata;
  // Cuerpo de culata achaflanado (octógono en YZ)
  m.prism("x", Mesh.oct(0.088, 0, 0.0469, ZH, 0.0025), -0.2650, -0.2097);
  // Apoyo de mejilla hasta la altura del cajón
  m.prism("x", Mesh.oct(0.1382, 0, 0.0033, 0.013, 0.0018), -0.2590, -0.2130);
  // Cantonera: base + 4 tacos de goma con ranuras
  m.box([-0.2690, 0.0411, -0.0175], [-0.2650, 0.1415, 0.0175]);
  const y0 = 0.0411, gap = 0.0032, lug = (0.1004 - 3 * gap) / 4;
  for (let i = 0; i < 4; i++) { const ya = y0 + i * (lug + gap); m.box([STOCK_X, ya, -0.0175], [-0.2680, ya + lug, 0.0175]); }
  // Paneles laterales con marco (hundidos) y tornillos
  for (const side of [-1, 1]) {
    const z = side * ZH, zo = side * (ZH + 0.0015), zlo = Math.min(z, zo), zhi = Math.max(z, zo), w = 0.0026;
    const xa = -0.257, xb = -0.217, ya = 0.068, yb = 0.118;
    m.box([xa, yb - w, zlo], [xb, yb, zhi]); m.box([xa, ya, zlo], [xb, ya + w, zhi]);
    m.box([xa, ya + w, zlo], [xa + w, yb - w, zhi]); m.box([xb - w, ya + w, zlo], [xb, yb - w, zhi]);
    m.hexBolt("z", -0.246, 0.093, z, side, 0.0030, 0.0016);
    m.hexBolt("z", -0.228, 0.093, z, side, 0.0030, 0.0016);
  }
  // Anillas de correa (tacos hexagonales con rebaje)
  for (const side of [-1, 1]) {
    m.stud("z", -0.239, 0.060, side * ZH, side, 0.0065, 0.0030, 8);
    m.stud("z", -0.239, 0.060, side * (ZH + 0.0030), side, 0.0032, 0.0020, 8);
  }
}

// =================== GUARDAMANOS + CAÑÓN ===================
{
  const m = meshes.guardamanos_canon;
  // Cañón cilíndrico de 14 lados con escalones y freno de boca; boca hueca (ánulo + ánima + fondo)
  const rings = [{ a: 0.0327, r: 0.0105 }, { a: 0.2340, r: 0.0100 }, { a: 0.2360, r: 0.0128 }, { a: 0.2520, r: 0.0128 }, { a: 0.2540, r: 0.0104 }, { a: 0.2740, r: 0.0104 }, { a: 0.2760, r: 0.0124 }, { a: 0.2850, r: 0.0124 }, { a: MUZZLE_X, r: 0.0118 }].map((r) => ({ ...r, ca: AXIS_Y, cb: AXIS_Z }));
  m.lathe("x", AXIS_Y, AXIS_Z, rings, BARREL_SIDES, { startCap: true });
  m.annulusX(AXIS_Y, AXIS_Z, MUZZLE_X, 0.0118, 0.0050, BARREL_SIDES, 1);
  m.lathe("x", AXIS_Y, AXIS_Z, [{ a: 0.2720, ca: AXIS_Y, cb: AXIS_Z, r: 0.0050 }, { a: MUZZLE_X, ca: AXIS_Y, cb: AXIS_Z, r: 0.0050 }], BARREL_SIDES, { inward: true });
  m.disc("x", AXIS_Y, AXIS_Z, 0.2720, 0.0050, BARREL_SIDES, 1);
  // Guardamanos fino: 5 anillos octogonales (43 × 35 mm) separados por ranuras de ventilación (se ve el cañón)
  const hg = Mesh.oct(AXIS_Y, 0, 0.0215, 0.0175, 0.007);
  for (let i = 0; i < 5; i++) { const x0 = 0.0327 + i * 0.036; m.prism("x", hg, x0, x0 + 0.026); }
  // Riel superior del guardamanos con base y 12 dientes
  const railTop = AXIS_Y + 0.0215;
  m.box([0.0327, railTop, -0.0085], [0.2027, railTop + 0.003, 0.0085]);
  for (let i = 0; i < 12; i++) { const x0 = 0.042 + i * 0.013; m.box([x0, railTop + 0.003, -0.0105], [x0 + 0.006, railTop + 0.0055, 0.0105]); }
  // Riel inferior de accesorios (base + 5 dientes)
  const railBot = AXIS_Y - 0.0215;
  m.box([0.045, railBot - 0.003, -0.0075], [0.190, railBot, 0.0075]);
  for (let i = 0; i < 5; i++) { const x0 = 0.055 + i * 0.026; m.box([x0, railBot - 0.0055, -0.0090], [x0 + 0.007, railBot - 0.003, 0.0090]); }
  // Tornillos hexagonales en anillos 1 y 5, y tomas QD a media longitud
  for (const x of [0.0457, 0.1897]) for (const side of [-1, 1]) m.hexBolt("z", x, AXIS_Y, side * 0.0175, side, 0.0030, 0.0020);
  for (const side of [-1, 1]) m.stud("z", 0.1177, AXIS_Y, side * 0.0175, side, 0.0050, 0.0022, 8);
  // Bloque de gases (octógono) con tornillos y punto de mira con orejeras y poste
  m.prism("x", Mesh.oct(AXIS_Y, 0, 0.0150, 0.0140, 0.0040), 0.2280, 0.2520);
  for (const side of [-1, 1]) m.hexBolt("z", 0.2400, AXIS_Y, side * 0.0140, side, 0.0032, 0.0020);
  m.box([0.2330, AXIS_Y + 0.0150, -0.0090], [0.2470, AXIS_Y + 0.0250, 0.0090]);
  for (const side of [-1, 1]) m.box([0.2350, AXIS_Y + 0.0250, side * 0.0055 - 0.0018], [0.2450, AXIS_Y + 0.0445, side * 0.0055 + 0.0018]);
  m.box([0.2385, AXIS_Y + 0.0250, -0.0018], [0.2415, AXIS_Y + 0.0470, 0.0018]);
}

// =================== EMPUÑADURA + GUARDAMONTE ===================
{
  const m = meshes.empunadura;
  // Cuerpo de empuñadura por anillos (octógono en XZ), inclinada hacia atrás
  const spec = [
    [0.0976, -0.1180, 0.0240, 0.0120],
    [0.0850, -0.1155, 0.0225, 0.0135],
    [0.0600, -0.1090, 0.0205, 0.0140],
    [0.0300, -0.0990, 0.0190, 0.0140],
    [0.0050, -0.0900, 0.0185, 0.0135],
    [-0.0045, -0.0870, 0.0180, 0.0125],
  ];
  const P = (y, xc, hx, hz) => Mesh.oct(xc, 0, hx, hz, 0.003).map(([x, z]) => [x, y, z]);
  const loops = spec.map(([y, xc, hx, hz]) => P(y, xc, hx, hz));
  for (let k = 0; k < loops.length - 1; k++) {
    const A = loops[k], B = loops[k + 1], ref = [-0.105, (spec[k][0] + spec[k + 1][0]) / 2, 0];
    for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; m.poly([A[i], A[j], B[j], B[i]], ref); }
  }
  const avgX = spec.reduce((s, r) => s + r[1], 0) / spec.length;
  m.poly(loops[0], [avgX, 0.0976 - 0.02, 0]);
  m.poly(loops[loops.length - 1], [avgX, -0.0045 + 0.02, 0]);
  // Estrías: 3 nervios delanteros (dedos) y 3 traseros
  const interp = (y) => {
    for (let k = 0; k < spec.length - 1; k++) if (y <= spec[k][0] && y >= spec[k + 1][0]) {
      const t = (y - spec[k][0]) / (spec[k + 1][0] - spec[k][0]);
      const L = (i) => spec[k][i] * (1 - t) + spec[k + 1][i] * t;
      return { xc: L(1), hx: L(2), hz: L(3) };
    }
    return { xc: spec[spec.length - 1][1], hx: spec[spec.length - 1][2], hz: spec[spec.length - 1][3] };
  };
  for (const y of [0.070, 0.052, 0.034]) {
    const { xc, hx } = interp(y), xf = xc + hx, xb = xc - hx;
    m.box([xf - 0.001, y - 0.0032, -0.0080], [xf + 0.0022, y + 0.0032, 0.0080]);
    m.box([xb - 0.0022, y - 0.0030, -0.0072], [xb + 0.001, y + 0.0030, 0.0072]);
  }
  // Tornillos hexagonales laterales (2 por lado)
  for (const side of [-1, 1]) for (const [x, y] of [[-0.1150, 0.0780], [-0.0990, 0.0300]]) {
    m.hexBolt("z", x, y, side * interp(y).hz, side, 0.0030, 0.0018);
  }
  // Guardamonte: barra inferior (octógono en YZ) y columna delantera hasta el bloque inferior
  m.prism("x", Mesh.oct(0.0005, 0, 0.0050, 0.0075, 0.0015), -0.105, -0.038);
  m.prism("y", Mesh.oct(-0.0420, 0, 0.0055, 0.0075, 0.0015), -0.0045, YB);
  // Gatillo curvo (perfil en XY, convexo, extruido en Z)
  m.prism("z", [[-0.066, YB], [-0.060, YB], [-0.057, 0.045], [-0.060, 0.030], [-0.065, 0.022], [-0.070, 0.030]], -0.0045, 0.0045);
  // Pasador del gatillo (8 lados, con tapas)
  m.lathe("z", -0.063, 0.032, [{ a: -0.0095, ca: -0.063, cb: 0.032, r: 0.0032 }, { a: 0.0095, ca: -0.063, cb: 0.032, r: 0.0032 }], 8, { startCap: true, endCap: true });
}

// =================== TAMBOR (cargador) ===================
{
  const m = meshes.cargador;
  // Cuerpo: cilindro de 16 lados (Ø 85,8 mm), bisel en cantos y banda central resaltada; grosor 50 mm
  const body = [
    [-0.0235, 0.0398], [-0.0215, DRUM_R], [-0.0075, DRUM_R], [-0.0060, 0.0442],
    [0.0060, 0.0442], [0.0075, DRUM_R], [0.0215, DRUM_R], [0.0235, 0.0398],
  ].map(([a, r]) => ({ a, ca: DRUM_X, cb: DRUM_CY, r }));
  m.lathe("z", DRUM_X, DRUM_CY, body, DRUM_SIDES, { startCap: true, endCap: true });
  // Cubo central y tornillo hexagonal en ambas caras + 8 nervios radiales por cara
  for (const side of [-1, 1]) {
    m.stud("z", DRUM_X, DRUM_CY, side * 0.0235, side, 0.0175, 0.0008, DRUM_SIDES);
    m.hexBolt("z", DRUM_X, DRUM_CY, side * 0.0243, side, 0.0048, 0.0007);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const z0 = side * 0.0235, z1 = side * 0.0248;
      m.radialBox(DRUM_X, DRUM_CY, ang, 0.0185, 0.0375, 0.0030, Math.min(z0, z1), Math.max(z0, z1));
    }
  }
}

// ---------- anclas del kit39 ----------
const anchors = {
  "boca": [MUZZLE_X, AXIS_Y, 0],
  "cara_culata": [X0, 0.088, 0],
  "cara_empunadura": [-0.118, YM, 0],
  "cara_guardamanos": [X1, 0.1036, 0],
  "pozo_cargador": [DRUM_X, DRUM_TOP, 0],
  "raíl_superior": [-0.0874, YT + 0.0055, 0],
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
    [a, b, c].forEach((p, k) => { const i = (t * 3 + k) * 3; P[i] = p[0]; P[i + 1] = p[1]; P[i + 2] = p[2]; N[i] = nn[0]; N[i + 1] = nn[1]; N[i + 2] = nn[2]; for (let j = 0; j < 3; j++) { mn[j] = Math.min(mn[j], p[j]); mx[j] = Math.max(mx[j], p[j]); } }); });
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
  asset: { version: "2.0", generator: "tools/mauler-b/build.mjs" },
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
