// Reconstruye la base kit39 LS-556 (x-p2-ls-556, raw/pack2) con detalle low-poly barato.
// Contrato intacto (raw/kit39/LEEME_integracion.md): mismas 6 piezas, mismos origenes/anclas,
// misma escala real y envolvente por pieza, un material liso por pieza, canon solo en guardamanos_canon.
// Uso: node tools/build-ls556.mjs   (regenera piezas + ensamblada raw, su manifest/catalogo y assets kit39)
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const r4 = (v) => +v.toFixed(4);

// ---------- constructor de mallas (triangulos planos, normales por cara) ----------
class B {
  constructor() { this.p = []; }
  tri(a, b, c) { this.p.push(...a, ...b, ...c); }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  get tris() { return this.p.length / 9; }
  bbox() {
    const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let i = 0; i < this.p.length; i += 3) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], this.p[i + a]); mx[a] = Math.max(mx[a], this.p[i + a]); }
    return { min: mn, max: mx };
  }
}
function box(b, x0, x1, y0, y1, z0, z1) {
  b.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]);
  b.quad([x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0]);
  b.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
  b.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
  b.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
  b.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
}
function boxAt(b, cx, cy, cz, sx, sy, sz, rz = 0, ry = 0, rx = 0) {
  const cs = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]
    .map(([x, y, z]) => [x * sx / 2, y * sy / 2, z * sz / 2]);
  const rot = ([x, y, z]) => {
    let t = [x, y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
    t = [t[0] * Math.cos(ry) + t[2] * Math.sin(ry), t[1], -t[0] * Math.sin(ry) + t[2] * Math.cos(ry)];
    return [cx + t[0] * Math.cos(rz) - t[1] * Math.sin(rz), cy + t[0] * Math.sin(rz) + t[1] * Math.cos(rz), cz + t[2]];
  };
  const v = cs.map(rot);
  for (const f of [[1, 2, 6, 5], [4, 7, 3, 0], [7, 6, 2, 3], [0, 1, 5, 4], [4, 5, 6, 7], [1, 0, 3, 2]]) b.quad(v[f[0]], v[f[1]], v[f[2]], v[f[3]]);
}
// Perfil rectangular con esquinas recortadas (biseles de 1-2 mm), en CCW en su plano.
function rectChamfer(a0, a1, c0, c1, bev) {
  const b = Math.max(0, Math.min(bev, (a1 - a0) / 2 - 1e-6, (c1 - c0) / 2 - 1e-6));
  return [[a0 + b, c0], [a1 - b, c0], [a1, c0 + b], [a1, c1 - b], [a1 - b, c1], [a0 + b, c1], [a0, c1 - b], [a0, c0 + b]];
}
function prismX(b, prof, x0, x1) { // prof (y,z) CCW
  for (let i = 1; i < prof.length - 1; i++) {
    b.tri([x1, ...prof[0]], [x1, ...prof[i]], [x1, ...prof[i + 1]]);
    b.tri([x0, ...prof[0]], [x0, ...prof[i + 1]], [x0, ...prof[i]]);
  }
  for (let i = 0; i < prof.length; i++) {
    const j = (i + 1) % prof.length;
    b.quad([x0, ...prof[i]], [x0, ...prof[j]], [x1, ...prof[j]], [x1, ...prof[i]]);
  }
}
function prismZ(b, prof, z0, z1) { // prof (x,y) CCW
  for (let i = 1; i < prof.length - 1; i++) {
    b.tri([...prof[0], z1], [...prof[i], z1], [...prof[i + 1], z1]);
    b.tri([...prof[0], z0], [...prof[i + 1], z0], [...prof[i], z0]);
  }
  for (let i = 0; i < prof.length; i++) {
    const j = (i + 1) % prof.length;
    b.quad([...prof[i], z0], [...prof[j], z0], [...prof[j], z1], [...prof[i], z1]);
  }
}
function prismY(b, prof, y0, y1) { // prof (x,z) CW
  for (let i = 1; i < prof.length - 1; i++) {
    b.tri([prof[0][0], y1, prof[0][1]], [prof[i][0], y1, prof[i][1]], [prof[i + 1][0], y1, prof[i + 1][1]]);
    b.tri([prof[0][0], y0, prof[0][1]], [prof[i + 1][0], y0, prof[i + 1][1]], [prof[i][0], y0, prof[i][1]]);
  }
  for (let i = 0; i < prof.length; i++) {
    const j = (i + 1) % prof.length;
    b.quad([prof[i][0], y0, prof[i][1]], [prof[j][0], y0, prof[j][1]], [prof[j][0], y1, prof[j][1]], [prof[i][0], y1, prof[i][1]]);
  }
}
const BX = (b, x0, x1, y0, y1, z0, z1, bev = 0.002) => prismX(b, rectChamfer(y0, y1, z0, z1, bev), x0, x1);
const BZ = (b, x0, x1, y0, y1, z0, z1, bev = 0.002) => prismZ(b, rectChamfer(x0, x1, y0, y1, bev), z0, z1);
const BY = (b, x0, x1, y0, y1, z0, z1, bev = 0.002) => prismY(b, rectChamfer(x0, x1, z0, z1, bev).reverse(), y0, y1);
function circle(c1, c2, r, n, ph = 0) { return Array.from({ length: n }, (_, i) => { const t = ph + i / n * Math.PI * 2; return [c1 + r * Math.cos(t), c2 + r * Math.sin(t)]; }); }
const cylX = (b, x0, x1, cy, cz, r, n = 14, ph = 0) => prismX(b, circle(cy, cz, r, n, ph), x0, x1);
const cylZ = (b, z0, z1, cx, cy, r, n = 12, ph = 0) => prismZ(b, circle(cx, cy, r, n, ph), z0, z1);
// Tubo abierto por la boca (canon): exterior, anillo frontal, interior y fondo del anima.
function tubeX(b, x0, x1, cy, cz, rO, rI, n, bore = 0.03) {
  const ph = 0, o = circle(cy, cz, rO, n, ph), inn = circle(cy, cz, rI, n, ph), xb = x1 - bore;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    b.quad([x0, ...o[i]], [x0, ...o[j]], [x1, ...o[j]], [x1, ...o[i]]);
    b.quad([x1, ...o[i]], [x1, ...o[j]], [x1, ...inn[j]], [x1, ...inn[i]]);
    b.quad([xb, ...inn[i]], [x1, ...inn[i]], [x1, ...inn[j]], [xb, ...inn[j]]);
  }
  for (let i = 1; i < n - 1; i++) {
    b.tri([xb, ...inn[0]], [xb, ...inn[i]], [xb, ...inn[i + 1]]);
    b.tri([x0, ...o[0]], [x0, ...o[i + 1]], [x0, ...o[i]]);
  }
}
// Panel hundido: marco que sobresale y placa casi a ras (lee como ventana/escotilla sin agujero real).
function panelZ(b, x0, x1, y0, y1, zFace, side, fw = 0.004, proud = 0.0012) {
  const zm = Math.min(zFace, zFace + side * 0.0004), zp = Math.max(zFace, zFace + side * 0.0004);
  box(b, x0 + fw, x1 - fw, y0 + fw, y1 - fw, Math.min(zm, zp), Math.max(zm, zp));
  const f0 = zFace - side * 0.001, f1 = zFace + side * proud, za = Math.min(f0, f1), zb = Math.max(f0, f1);
  box(b, x0, x1, y1 - fw, y1, za, zb); box(b, x0, x1, y0, y0 + fw, za, zb);
  box(b, x0, x0 + fw, y0 + fw, y1 - fw, za, zb); box(b, x1 - fw, x1, y0 + fw, y1 - fw, za, zb);
}
const hexZ = (b, cx, cy, zFace, side, r = 0.0038) => cylZ(b, Math.min(zFace + side * 0.0012, zFace - side * 0.001), Math.max(zFace + side * 0.0012, zFace - side * 0.001), cx, cy, r, 6, Math.PI / 6);
function openCylX(b, x0, x1, cy, cz, r, n = 14, ph = 0) {
  const o = circle(cy, cz, r, n, ph);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; b.quad([x0, ...o[i]], [x0, ...o[j]], [x1, ...o[j]], [x1, ...o[i]]); }
}

// ---------- piezas (coordenadas locales de cada pieza; cuerpo en coords. del arma) ----------
function buildCuerpo() {
  const b = new B(), zc = -0.001;
  BX(b, -0.3345, -0.0245, 0.095, 0.171, zc - 0.028, zc + 0.028);                       // cajon principal (techo a 0,171: el rail sube a 0,173)
  prismZ(b, [[-0.295, 0.065], [-0.205, 0.065], [-0.195, 0.095], [-0.305, 0.095]], zc - 0.019, zc + 0.019); // carcasa inferior
  BX(b, -0.170, -0.050, 0.171, 0.196, zc - 0.022, zc + 0.022);                          // tapa de alimentacion
  for (const cx of [-0.151, -0.111, -0.071]) BX(b, cx - 0.004, cx + 0.004, 0.174, 0.198, zc - 0.0235, zc + 0.0235, 0.0015);
  cylZ(b, zc - 0.0235, zc + 0.0235, -0.162, 0.180, 0.0042, 12);                         // pasador de la tapa
  box(b, -0.330, -0.172, 0.171, 0.173, zc - 0.011, zc + 0.011);                         // rail trasero (rasante a 0,173)
  for (const cx of [-0.288, -0.272, -0.256, -0.240, -0.224, -0.208, -0.192]) box(b, cx - 0.003, cx + 0.003, 0.1715, 0.173, zc - 0.0118, zc + 0.0118);
  box(b, -0.048, -0.026, 0.171, 0.173, zc - 0.011, zc + 0.011);                         // rail delantero
  BX(b, -0.030, -0.0245, 0.1043, 0.1617, zc - 0.026, zc + 0.026, 0.0015);               // cuello: cara guardamanos (0,0574 x 0,052)
  BX(b, -0.3345, -0.326, 0.1082, 0.1578, zc - 0.0202, zc + 0.0202, 0.0015);             // cuello: cara culata (0,0496 x 0,0404)
  // ventana de expulsion (derecha) y paneles hundidos
  panelZ(b, -0.185, -0.105, 0.128, 0.156, zc + 0.028, +1);
  box(b, -0.185, -0.105, 0.140, 0.144, zc + 0.027, zc + 0.0292);                        // barra de la ventana
  panelZ(b, -0.305, -0.230, 0.108, 0.122, zc + 0.028, +1);
  panelZ(b, -0.290, -0.210, 0.115, 0.150, zc - 0.028, -1);
  hexZ(b, -0.200, 0.142, zc + 0.028, +1); hexZ(b, -0.095, 0.142, zc + 0.028, +1);
  hexZ(b, -0.300, 0.160, zc - 0.028, -1); hexZ(b, -0.220, 0.160, zc - 0.028, -1);
  cylZ(b, -0.0303, 0.0283, -0.255, 0.135, 0.0042, 12);                                  // pasador grande (fija el ancho)
  cylZ(b, -0.0298, 0.0278, -0.065, 0.120, 0.0038, 12);
  cylZ(b, -0.0303, -0.0272, -0.285, 0.118, 0.0058, 12);                                 // selector
  boxAt(b, -0.276, 0.110, -0.0288, 0.020, 0.005, 0.0030, -0.45);
  box(b, -0.086, -0.078, 0.088, 0.102, -0.0303, 0.0283);                                // bocas del pozo (delante/detras del cargador)
  box(b, -0.219, -0.211, 0.088, 0.102, -0.0303, 0.0283);
  return b;
}
function buildCulata() {
  const b = new B();
  prismZ(b, [[-0.258, -0.054], [-0.200, -0.050], [-0.100, -0.040], [-0.030, -0.0248], [0, -0.0248],
             [0, 0.0248], [-0.030, 0.028], [-0.120, 0.034], [-0.190, 0.042], [-0.258, 0.042]], -0.0215, 0.0215);
  box(b, -0.240, -0.160, 0.026, 0.039, 0.0215, 0.0228);                                 // mejillas
  box(b, -0.240, -0.160, 0.026, 0.039, -0.0228, -0.0215);
  BZ(b, -0.256, -0.248, -0.053, 0.041, -0.023, 0.023, 0.002);                           // culatín
  for (const cy of [-0.035, -0.005, 0.025]) box(b, -0.258, -0.2535, cy - 0.003, cy + 0.003, -0.020, 0.020);
  cylZ(b, -0.023, 0.023, -0.050, 0.002, 0.005, 6, Math.PI / 6);                         // tornillo de ajuste
  panelZ(b, -0.220, -0.170, -0.020, 0.005, 0.0215, +1);
  box(b, -0.070, -0.005, -0.034, -0.027, -0.012, 0.012);                                // rail inferior delantero
  return b;
}
function buildGuardamanos() {
  const b = new B();
  BX(b, 0, 0.010, -0.0287, 0.0287, -0.026, 0.026, 0.0015);                              // cara de union (0,0574 x 0,052)
  BX(b, 0.008, 0.300, -0.010, 0.034, -0.0255, 0.0255);                                  // guardamanos
  BX(b, 0.100, 0.300, -0.030, -0.010, -0.020, 0.020);                                   // extension inferior
  box(b, 0.010, 0.300, 0.034, 0.0352, -0.011, 0.011);                                   // cubierta del rail
  for (let i = 0; i < 8; i++) { const cx = 0.035 + i * 0.032; box(b, cx - 0.0035, cx + 0.0035, 0.0352, 0.036, -0.0115, 0.0115); }
  for (const cx of [0.050, 0.110, 0.170, 0.230, 0.288]) BX(b, cx - 0.004, cx + 0.004, -0.0125, 0.0355, -0.0269, 0.0269, 0.0015); // anillos/estrias
  BX(b, 0.292, 0.315, -0.013, 0.0355, -0.026, 0.026, 0.0015);                           // collar frontal
  for (const side of [1, -1]) for (const cy of [0.002, 0.016]) for (const cx of [0.060, 0.120, 0.180, 0.240])
    box(b, cx - 0.014, cx + 0.014, cy - 0.0025, cy + 0.0025, side > 0 ? 0.0248 : -0.0262, side > 0 ? 0.0262 : -0.0248); // ranuras laterales
  cylX(b, 0.160, 0.515, -0.032, 0, 0.0065, 12);                                         // tubo de gases bajo el canon
  box(b, 0.160, 0.185, -0.032, -0.010, -0.008, 0.008);
  tubeX(b, 0.280, 0.617, 0, 0, 0.0122, 0.008, 14);                                      // canon (14 lados) con anima
  openCylX(b, 0.572, 0.575, 0, 0, 0.0125, 14, 0);                                      // anillos del canon (sin tapar el anima)
  openCylX(b, 0.583, 0.586, 0, 0, 0.0125, 14, 0);
  BX(b, 0.495, 0.545, -0.018, 0.0135, -0.021, 0.021);                                   // bloque de gases
  BX(b, 0.505, 0.535, -0.057, -0.018, -0.0135, 0.0135, 0.0015);                         // pieza inferior del bloque
  cylZ(b, -0.0165, 0.0165, 0.520, -0.038, 0.0075, 12);                                  // pivote del bipode
  box(b, 0.280, 0.310, -0.045, -0.028, -0.020, 0.020);                                  // montura del bipode
  for (const side of [1, -1]) {                                                          // patas plegadas bajo el canon
    boxAt(b, 0.400, -0.0465, side * 0.016, 0.235, 0.009, 0.007, -0.04);
    box(b, 0.500, 0.522, -0.055, -0.045, side > 0 ? 0.0125 : -0.0195, side > 0 ? 0.0195 : -0.0125);
  }
  return b;
}
function buildEmpunadura() {
  const b = new B();
  prismZ(b, [[-0.048, -0.098], [-0.020, -0.098], [-0.004, -0.070], [0.006, -0.035], [0.014, -0.015],
             [0.0179, 0], [-0.0173, 0], [-0.030, -0.006], [-0.044, -0.028], [-0.0514, -0.062]], -0.014, 0.014);
  box(b, -0.0495, -0.0185, -0.098, -0.090, -0.0145, 0.0145);                            // tapa de la base (fija el ancho)
  panelZ(b, -0.040, -0.005, -0.085, -0.032, 0.014, +1, 0.003, 0.0005);
  panelZ(b, -0.040, -0.005, -0.085, -0.032, -0.014, -1, 0.003, 0.0005);
  cylZ(b, -0.0145, 0.0145, -0.006, -0.014, 0.0042, 6, Math.PI / 6);                     // tornillo superior
  const path = [[0.012, -0.006], [0.0135, -0.025], [0.010, -0.040], [0.002, -0.050], [-0.010, -0.054], [-0.002, -0.062]];
  for (let i = 0; i < path.length - 1; i++) {
    const [x1, y1] = path[i], [x2, y2] = path[i + 1], mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    boxAt(b, mx, my, 0, Math.hypot(x2 - x1, y2 - y1) + 0.004, 0.0055, 0.009, Math.atan2(y2 - y1, x2 - x1));
  }
  boxAt(b, 0.004, -0.038, 0, 0.005, 0.028, 0.007, 0.26);                                // gatillo
  return b;
}
function buildCargador() {
  const b = new B();
  BY(b, -0.06415, 0.06415, -0.030, 0, -0.0286, 0.0306);                                // cuello (seccion de union 0,1283 x 0,0592)
  BY(b, -0.0655, 0.0665, -0.078, -0.020, -0.0285, 0.0305, 0.0025);                      // cuerpo
  BY(b, -0.064, 0.065, -0.0835, -0.060, -0.0265, 0.0285);                               // estrechamiento inferior
  BY(b, -0.0679, 0.0688, -0.087, -0.079, -0.030, 0.032);                                // tapa de base (fija la envolvente)
  for (const cx of [-0.045, -0.022, 0.001, 0.024, 0.047]) {
    box(b, cx - 0.0035, cx + 0.0035, -0.072, -0.030, 0.0305, 0.0318);
    box(b, cx - 0.0035, cx + 0.0035, -0.072, -0.030, -0.0298, -0.0285);
  }
  box(b, -0.060, 0.061, -0.058, -0.052, 0.0305, 0.0318);                                // estria horizontal
  box(b, -0.060, 0.061, -0.058, -0.052, -0.0298, -0.0285);
  cylZ(b, 0.0298, 0.0318, 0.0355, -0.045, 0.0035, 6, Math.PI / 6);
  cylZ(b, -0.0298, -0.0278, 0.0355, -0.045, 0.0035, 6, Math.PI / 6);
  cylZ(b, 0.0298, 0.0318, -0.056, -0.045, 0.0035, 6, Math.PI / 6);
  cylZ(b, -0.0298, -0.0278, -0.056, -0.045, 0.0035, 6, Math.PI / 6);
  return b;
}
function buildMira() {
  const b = new B();
  BX(b, -0.130, -0.110, 0, 0.004, -0.0105, 0.0105, 0.001);                             // base (0,020 x 0,022)
  box(b, -0.129, -0.111, 0.004, 0.012, 0.0055, 0.011);
  box(b, -0.129, -0.111, 0.004, 0.012, -0.011, -0.0055);
  box(b, -0.128, -0.112, 0.0095, 0.012, 0.0032, 0.0105);                                // puente con abertura central
  box(b, -0.128, -0.112, 0.0095, 0.012, -0.0105, -0.0032);
  box(b, -0.1212, -0.1188, 0.004, 0.010, -0.0012, 0.0012);                              // punto delantero
  return b;
}

// ---------- escritura GLB ----------
function normals(p) {
  const n = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 9) {
    const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2];
    const vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2];
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
    for (let k = 0; k < 3; k++) { n[i + k * 3] = x; n[i + k * 3 + 1] = y; n[i + k * 3 + 2] = z; }
  }
  return n;
}
function writeGLB(file, nodes, meshes, materials, withColor = false) {
  // meshes: [{name, builder, material}] ; nodes: [{name, mesh?, translation?}]
  const views = [], accs = [], bins = [];
  let off = 0;
  const push = (arr, type, ncomp, computeMinMax) => {
    const bytes = Buffer.from(new Float32Array(arr).buffer);
    views.push({ buffer: 0, byteOffset: off, byteLength: bytes.length });
    bins.push(bytes); off += bytes.length;
    const a = { bufferView: views.length - 1, componentType: 5126, count: arr.length / ncomp, type: ncomp === 3 ? "VEC3" : "SCALAR" };
    if (computeMinMax) {
      const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      for (let i = 0; i < arr.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], arr[i + k]); mx[k] = Math.max(mx[k], arr[i + k]); }
      a.min = mn; a.max = mx;
    }
    accs.push(a); return accs.length - 1;
  };
  const glbMeshes = meshes.map((m) => {
    const pos = m.builder.p, nor = normals(pos);
    const at = { POSITION: push(pos, "f", 3, true), NORMAL: push(nor, "f", 3, false) };
    if (withColor) at.COLOR_0 = push(new Float32Array(pos.length).fill(1), "f", 3, false);
    return { name: m.name ?? "", primitives: [{ attributes: at, material: m.material }] };
  });
  const bin = Buffer.concat(bins);
  const json = {
    asset: { version: "2.0" }, scene: 0,
    scenes: [{ nodes: nodes.map((_, i) => i) }],
    nodes: nodes.map((n) => ({ name: n.name, ...(n.mesh !== undefined ? { mesh: n.mesh } : {}), ...(n.translation ? { translation: n.translation } : {}) })),
    meshes: glbMeshes, materials, accessors: accs, bufferViews: views,
    buffers: [{ byteLength: bin.length }],
  };
  let js = Buffer.from(JSON.stringify(json), "utf8"); while (js.length % 4) js = Buffer.concat([js, Buffer.from(" ")]);
  let bn = bin; while (bn.length % 4) bn = Buffer.concat([bn, Buffer.from([0])]);
  const head = Buffer.alloc(12); head.write("glTF", 0, "ascii"); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + bn.length, 8);
  const c1 = Buffer.alloc(8); c1.writeUInt32LE(js.length, 0); c1.write("JSON", 4, "ascii");
  const c2 = Buffer.alloc(8); c2.writeUInt32LE(bn.length, 0); c2.write("BIN\0", 4, "ascii");
  writeFileSync(file, Buffer.concat([head, c1, js, c2, bn]));
}
const matRaw = (name, rgb) => ({ name: "mat_" + name, pbrMetallicRoughness: { baseColorFactor: [...rgb, 1], metallicFactor: 0, roughnessFactor: 1 }, emissiveFactor: [0, 0, 0], alphaMode: "OPAQUE", doubleSided: false });
const matKit = (name, rgb) => ({ name, pbrMetallicRoughness: { baseColorFactor: [...rgb, 1], metallicFactor: 0, roughnessFactor: 1 }, doubleSided: false });

// ---------- definicion de piezas ----------
const rawMan = JSON.parse(readFileSync(path.join(ROOT, "raw/pack2/LS-556/manifest.json"), "utf8"));
const ORDER = ["cuerpo", "empunadura", "cargador", "guardamanos_canon", "culata", "mira"];
const BUILD = { cuerpo: buildCuerpo, empunadura: buildEmpunadura, cargador: buildCargador, guardamanos_canon: buildGuardamanos, culata: buildCulata, mira: buildMira };
const ROLE = { cuerpo: "receiver", culata: "stock", guardamanos_canon: "front", empunadura: "grip", cargador: "magazine", mira: "scope" };
const builders = {}, colors = {};
for (const p of ORDER) { builders[p] = BUILD[p](); colors[p] = rawMan.piezas[p].color; }

const EXPECTED = {
  cuerpo: [[-0.3345, 0.065, -0.0303], [-0.0245, 0.198, 0.0283]],
  empunadura: [[-0.0514, -0.098, -0.0145], [0.0179, 0, 0.0145]],
  cargador: [[-0.0679, -0.087, -0.03], [0.0688, 0, 0.032]],
  guardamanos_canon: [[0, -0.057, -0.0269], [0.617, 0.036, 0.0269]],
  culata: [[-0.258, -0.054, -0.023], [0, 0.042, 0.023]],
  mira: [[-0.13, 0, -0.011], [-0.11, 0.012, 0.011]],
};
let fail = false;
for (const p of ORDER) {
  const bb = builders[p].bbox(), [emn, emx] = EXPECTED[p];
  const d = [...bb.min.map((v, i) => Math.abs(v - emn[i])), ...bb.max.map((v, i) => Math.abs(v - emx[i]))];
  if (Math.max(...d) > 0.0002) { console.error(`ENVOLVENTE ${p}: min=${bb.min.map(r4)} max=${bb.max.map(r4)} esperado ${emn}..${emx}`); fail = true; }
}
if (fail) process.exit(1);

// posicions en el arma (del manifest original, sin tocar)
const POS = {}, ANCH = rawMan.anclas;
for (const p of ORDER) POS[p] = rawMan.piezas[p].posicion_en_arma;

// 1) piezas sueltas raw
for (const p of ORDER)
  writeGLB(path.join(ROOT, `raw/pack2/LS-556/piezas/${p}.glb`), [{ name: p, mesh: 0 }],
    [{ name: p, builder: builders[p], material: 0 }], [matRaw(p, colors[p])]);
// 2) ensamblada raw (nodos en su ancla + nodos vacios de ancla)
{
  const nodes = ORDER.map((p, i) => ({ name: p, mesh: i, translation: POS[p] }));
  for (const [name, pos] of Object.entries(ANCH)) nodes.push({ name, translation: pos });
  writeGLB(path.join(ROOT, "raw/pack2/LS-556/LS-556_ensamblada.glb"), nodes,
    ORDER.map((p) => ({ name: p, builder: builders[p], material: ORDER.indexOf(p) })),
    ORDER.map((p) => matRaw(p, colors[p])));
}
// 3) assets kit39: misma transformacion que convertKit39 (TARGET lmg 1.15, lengthMul del job)
const kLen = (1.15 / 1.185) * 1.1394230769230769;
const C = [0, 0.099, 0];
const toAssets = (p) => {
  const src = builders[p].p, out = new B(), t = POS[p];
  for (let i = 0; i < src.length; i += 3)
    out.p.push(kLen * (src[i] + t[0] - C[0]), kLen * (src[i + 1] + t[1] - C[1]), kLen * (src[i + 2] + t[2] - C[2]));
  return out;
};
const aBuilders = {}; for (const p of ORDER) aBuilders[p] = toAssets(p);
const AS_ORDER = ["cuerpo", "culata", "guardamanos_canon", "empunadura", "cargador", "mira"];
writeGLB(path.join(ROOT, "assets/weapons/kit39/x-p2-ls-556.glb"),
  AS_ORDER.map((p, i) => ({ name: ROLE[p], mesh: i })),
  AS_ORDER.map((p) => ({ name: "", builder: aBuilders[p], material: AS_ORDER.indexOf(p) })),
  AS_ORDER.map((p) => matKit(p, colors[p])), true);

// 4) manifest raw + catalogo pack2: edicion quirurgica del texto (solo triangulos de esta arma;
//    bbox y resto quedan byte a byte como estaban, sin reformatear el fichero)
const TRI = {}; let totalNew = 0;
for (const p of ORDER) { TRI[p] = Math.round(builders[p].tris); totalNew += TRI[p]; }
const oldTotal = rawMan.triangulos_total;
function setTriText(text, piece, val) {
  const re = new RegExp(`("${piece}"\\s*:\\s*\\{\\s*"triangulos":\\s*)\\d+`);
  if (!re.test(text)) throw new Error("sin triangulos de " + piece);
  return text.replace(re, "$1" + val);
}
{
  const f = path.join(ROOT, "raw/pack2/LS-556/manifest.json");
  let t = readFileSync(f, "utf8");
  for (const p of ORDER) t = setTriText(t, p, TRI[p]);
  t = t.replace(/("triangulos_total":\s*)\d+/, "$1" + totalNew);
  writeFileSync(f, t);
}
{
  const f = path.join(ROOT, "raw/pack2/catalogo.json");
  let t = readFileSync(f, "utf8");
  const i0 = t.indexOf('"nombre": "LS-556"'), i1 = t.indexOf('"nombre":', i0 + 1);
  let blk = t.slice(i0, i1 < 0 ? undefined : i1);
  for (const p of ORDER) if (new RegExp(`"${p}"\\s*:\\s*\\{\\s*"triangulos":`).test(blk)) blk = setTriText(blk, p, TRI[p]);
  blk = blk.replace(/("triangulos_total":\s*)\d+/, "$1" + totalNew);
  writeFileSync(f, t.slice(0, i0) + blk + (i1 < 0 ? "" : t.slice(i1)));
}

// 5) entrada del manifest de assets (bounds/partBounds/profiles/sockets como en convert.js)
const manPath = path.join(ROOT, "assets/weapons/manifest.json");
const man = JSON.parse(readFileSync(manPath, "utf8"));
const entry = man.weapons.find((w) => w.id === "x-p2-ls-556");
const bbOf = (b) => b.bbox();
const allPts = AS_ORDER.flatMap((p) => aBuilders[p].p);
const gmin = [1e9, 1e9, 1e9], gmax = [-1e9, -1e9, -1e9];
for (let i = 0; i < allPts.length; i += 3) for (let a = 0; a < 3; a++) { gmin[a] = Math.min(gmin[a], allPts[i + a]); gmax[a] = Math.max(gmax[a], allPts[i + a]); }
entry.bounds = { min: gmin.map(r4), max: gmax.map(r4) };
entry.partBounds = {};
for (const p of AS_ORDER) { const bb = bbOf(aBuilders[p]); entry.partBounds[ROLE[p]] = { min: bb.min.map(r4), max: bb.max.map(r4) }; }
function profileOf(arr, N = 24) {
  let x0 = 1e9, x1 = -1e9; for (let i = 0; i < arr.length; i += 3) { x0 = Math.min(x0, arr[i]); x1 = Math.max(x1, arr[i]); }
  const L = Math.max(1e-6, x1 - x0), top = new Array(N).fill(-Infinity), bot = new Array(N).fill(Infinity);
  for (let t = 0; t + 8 < arr.length; t += 9) {
    const xs = [arr[t], arr[t + 3], arr[t + 6]], ys = [arr[t + 1], arr[t + 4], arr[t + 7]];
    const k0 = Math.max(0, Math.floor(((Math.min(...xs) - x0) / L) * N)), k1 = Math.min(N - 1, Math.floor(((Math.max(...xs) - x0) / L) * N));
    for (let k = k0; k <= k1; k++) { top[k] = Math.max(top[k], Math.max(...ys)); bot[k] = Math.min(bot[k], Math.min(...ys)); }
  }
  const rr = (v) => (Number.isFinite(v) ? r4(v) : null);
  return { x0: r4(x0), x1: r4(x1), top: top.map(rr), bot: bot.map(rr) };
}
entry.profiles = {};
for (const p of AS_ORDER) entry.profiles[ROLE[p]] = profileOf(aBuilders[p].p);
{
  const S = entry.sockets, front = aBuilders.guardamanos_canon.p, fb = bbOf(aBuilders.guardamanos_canon);
  const fx = fb.max[0], tol = (fb.max[0] - fb.min[0]) * 0.03;
  let ys = 0, zs = 0, n = 0, ylo = Infinity, yhi = -Infinity;
  for (let i = 0; i < front.length; i += 3) if (front[i] > fx - tol) { ys += front[i + 1]; zs += front[i + 2]; n++; ylo = Math.min(ylo, front[i + 1]); yhi = Math.max(yhi, front[i + 1]); }
  S.muzzle.pos = [r4(fx), r4((ylo + yhi) / 2), r4(n ? zs / n : 0)]; S.muzzle.diameter = r4(Math.max(0.004, yhi - ylo));
  const mb = bbOf(aBuilders.cargador); S.magazine = { ...S.magazine, pos: [r4((mb.min[0] + mb.max[0]) / 2), r4(mb.max[1]), 0], size: [r4(mb.max[0] - mb.min[0]), r4(mb.max[1] - mb.min[1])] };
  const sb = bbOf(aBuilders.mira); S.optic = { ...S.optic, pos: [r4((sb.min[0] + sb.max[0]) / 2), r4(sb.min[1]), 0], size: [r4(sb.max[0] - sb.min[0]), r4(sb.max[1] - sb.min[1])] };
  const rb = bbOf(aBuilders.cuerpo); S.top = { ...S.top, pos: [r4((rb.min[0] + rb.max[0]) / 2), r4(rb.max[1]), 0] };
  const L = rb.max[0] - rb.min[0], x0 = rb.min[0] + L * 0.15, x1 = rb.min[0] + L * 0.85, N = 14, tops = new Array(N).fill(-Infinity), rp = aBuilders.cuerpo.p;
  for (let i = 0; i < rp.length; i += 3) { const x = rp[i]; if (x > x0 && x < x1) { const kk = Math.min(N - 1, Math.floor(((x - x0) / (x1 - x0)) * N)); tops[kk] = Math.max(tops[kk], rp[i + 1]); } }
  const valid = tops.filter((v) => v > -Infinity).sort((a, b) => a - b);
  if (valid.length) S.rail = { ...S.rail, pos: [r4((x0 + x1) / 2), r4(valid[Math.floor(valid.length * 0.4)]), 0], length: r4(x1 - x0) };
}
entry.triangles = totalNew;
writeFileSync(manPath, JSON.stringify(man, null, 1));

console.log(`LS-556: ${oldTotal} -> ${totalNew} tris`);
for (const p of ORDER) console.log(`  ${p} ${builders[p].tris} tris  bbox ${builders[p].bbox().min.map(r4)}..${builders[p].bbox().max.map(r4)}`);
console.log("assets bounds", entry.bounds, "muzzle", entry.sockets.muzzle, "rail", entry.sockets.rail);
