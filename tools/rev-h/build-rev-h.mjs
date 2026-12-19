// Genera raw/kit39/REV-H/REV-H_ensamblada.glb + manifest.json del revólver REV-H (kit39).
// Uso: node tools/rev-h/build-rev-h.mjs   (escribe en raw/kit39/REV-H/ y actualiza su manifest)
// Convenciones kit39: metros, +X boca, +Y arriba, Z grosor; origen centrado en X/Z y base en Y=0.
// Piezas: cuerpo (armazón+caza+martillo+guardamonte+grúa), tambor (cargador), guardamanos_canon (cañón+varilla),
// empunadura (cachas curvadas con relieve, sin guardamonte) y mira (alza). Anclas como nodos vacíos.
import * as THREE from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

if (typeof globalThis.FileReader === "undefined") {
  globalThis.FileReader = class {
    readAsArrayBuffer(blob) { blob.arrayBuffer().then((b) => { this.result = b; this.onloadend?.(); }); }
    readAsDataURL(blob) { blob.arrayBuffer().then((b) => { this.result = "data:" + blob.type + ";base64," + Buffer.from(b).toString("base64"); this.onloadend?.(); }); }
  };
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT_DIR = path.join(ROOT, "raw/kit39/REV-H");
const OUT_GLB = path.join(OUT_DIR, "REV-H_ensamblada.glb");
const OUT_MAN = path.join(OUT_DIR, "manifest.json");

// ---- medidas de diseño ----
const D = {
  L: 0.270, H: 0.1134,
  axisY: 0.086,           // eje del cañón y del tambor
  frameFrontX: -0.0216,   // cara_guardamanos (inicio del cañón)
  muzzleX: 0.135,
  drumX: -0.0435, drumLen: 0.044, drumR: 0.0155,
  gripAnchor: [-0.085, 0.089, 0],
  railY: 0.1085, railX: -0.050,
  frameW: 0.022,
};

// ---- utilidades de geometría (todo no indexado con normales) ----
function flat(g) { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute("uv"); n.deleteAttribute("normal"); n.computeVertexNormals(); return n; }
function smooth(g) { g.deleteAttribute("uv"); g.computeVertexNormals(); return g.index ? g.toNonIndexed() : g; }
function merge(list) {
  let count = 0; for (const g of list) count += g.attributes.position.count;
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3);
  let o = 0;
  for (const g of list) {
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    pos.set(p, o * 3); nor.set(n, o * 3); o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  return out;
}
function xf(g, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1 } = {}) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));
  g.applyMatrix4(m); return g;
}
function box(w, h, d, { x = 0, y = 0, z = 0, rz = 0 } = {}) { return xf(flat(new THREE.BoxGeometry(w, h, d)), { x, y, z, rz }); }
function cyl(r, len, sides, axis = "x", { x = 0, y = 0, z = 0, smoothSide = true } = {}) {
  const g = new THREE.CylinderGeometry(r, r, len, sides, 1, false);
  if (axis === "x") g.rotateZ(-Math.PI / 2); else if (axis === "z") g.rotateX(Math.PI / 2);
  const out = smoothSide ? smooth(g) : flat(g);
  return xf(out, { x, y, z });
}
function extrude(points, depth, bevel = 0.001, holes = null) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  if (holes) for (const h of holes) shape.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.0001, depth - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, steps: 1, curveSegments: 1 });
  g.computeBoundingBox(); const zc = (g.boundingBox.min.z + g.boundingBox.max.z) / 2;
  g.translate(0, 0, -zc);
  return flat(g);
}
// loft de anillos (cada anillo: array de [x,y,z] con el mismo número de puntos)
function loft(rings, { closed = true, caps = true, shade = "flat" } = {}) {
  const nr = rings.length, n = rings[0].length;
  const pos = [], idx = [];
  for (const ring of rings) for (const p of ring) pos.push(p[0], p[1], p[2]);
  const segs = closed ? n : n - 1;
  for (let r = 0; r < nr - 1; r++) for (let i = 0; i < segs; i++) {
    const a = r * n + i, b = r * n + (i + 1) % n, c = (r + 1) * n + i, d = (r + 1) * n + (i + 1) % n;
    idx.push(a, c, b, b, c, d);
  }
  if (caps) {
    for (const [ri, flip] of [[0, true], [nr - 1, false]]) {
      let cx = 0, cy = 0, cz = 0; for (const p of rings[ri]) { cx += p[0]; cy += p[1]; cz += p[2]; }
      const ci = pos.length / 3; pos.push(cx / n, cy / n, cz / n);
      for (let i = 0; i < n; i++) { const a = ri * n + i, b = ri * n + (i + 1) % n; if (flip) idx.push(ci, b, a); else idx.push(ci, a, b); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return shade === "smooth" ? smooth(g) : flat(g);
}

// ---- CUERPO: armazón, caza, caja de martillo, guardamonte, gatillo, grúa, tornillos ----
function buildCuerpo() {
  const parts = [];
  const hw = D.frameW / 2;
  // banda superior (sobre el tambor) con chaflán
  parts.push(extrude([[-0.072, 0.102], [-0.0216, 0.102], [-0.0216, 0.1068], [-0.0245, 0.1085], [-0.068, 0.1085], [-0.072, 0.106]], D.frameW, 0.0012));
  // escudo de retroceso (cara trasera del tambor)
  parts.push(extrude([[-0.073, 0.067], [-0.073, 0.102], [-0.063, 0.102], [-0.063, 0.067]], D.frameW, 0.0012));
  // armazón trasero superior (lomo / caja del martillo)
  parts.push(extrude([[-0.088, 0.078], [-0.088, 0.097], [-0.083, 0.1055], [-0.072, 0.1055], [-0.072, 0.078]], D.frameW, 0.0012));
  // armazón inferior / caja del gatillo
  parts.push(extrude([[-0.090, 0.058], [-0.089, 0.081], [-0.060, 0.081], [-0.052, 0.074], [-0.052, 0.062], [-0.062, 0.055], [-0.082, 0.054]], D.frameW, 0.0012));
  // pilón frontal bajo el tambor (donde engancha el cañón y gira la grúa)
  parts.push(extrude([[-0.034, 0.059], [-0.0216, 0.059], [-0.0216, 0.086], [-0.029, 0.086], [-0.034, 0.078]], D.frameW, 0.0012));
  // grúa: puente bajo el tambor
  parts.push(extrude([[-0.067, 0.0615], [-0.024, 0.0615], [-0.024, 0.0692], [-0.061, 0.0692], [-0.067, 0.0655]], 0.017, 0.001));
  // eje/bisagra de la grúa (cilindros de 10 y 8 lados)
  parts.push(cyl(0.0038, 0.024, 10, "z", { x: -0.0265, y: 0.0655, z: 0 }));
  parts.push(cyl(0.0028, 0.020, 8, "x", { x: -0.060, y: 0.066, z: 0 }));
  // guardamonte redondeado (arco oval con hueco)
  const outer = [[-0.091, 0.073], [-0.091, 0.052], [-0.084, 0.043], [-0.060, 0.0385], [-0.037, 0.042], [-0.029, 0.052], [-0.027, 0.073]];
  const hole = [[-0.082, 0.065], [-0.082, 0.053], [-0.077, 0.049], [-0.060, 0.0455], [-0.042, 0.049], [-0.036, 0.055], [-0.036, 0.065]];
  parts.push(extrude(outer, 0.017, 0.0012, [hole]));
  // gatillo curvo
  parts.push(extrude([[-0.059, 0.066], [-0.053, 0.066], [-0.050, 0.060], [-0.047, 0.055], [-0.049, 0.051], [-0.054, 0.053], [-0.058, 0.058], [-0.060, 0.062]], 0.007, 0.0008));
  // martillo con cuerpo y espuela (cola)
  parts.push(extrude([[-0.078, 0.083], [-0.087, 0.089], [-0.089, 0.098], [-0.086, 0.104], [-0.078, 0.105], [-0.073, 0.100], [-0.071, 0.090], [-0.074, 0.083]], 0.009, 0.0008));
  parts.push(extrude([[-0.085, 0.095], [-0.098, 0.0995], [-0.103, 0.1035], [-0.101, 0.1068], [-0.094, 0.1065], [-0.082, 0.103]], 0.010, 0.0008));
  // estrías de la espuela (3 resaltes)
  for (const [sx, sy] of [[-0.0885, 0.1045], [-0.0925, 0.1054], [-0.0965, 0.1060]]) parts.push(box(0.0015, 0.0011, 0.0084, { x: sx, y: sy, z: 0, rz: -0.35 }));
  // tornillos laterales (cilindros de 8 lados con alojamiento hexagonal)
  const screws = [[-0.079, 0.0745], [-0.060, 0.0755], [-0.030, 0.0735], [-0.079, 0.0975], [-0.068, 0.0680], [-0.0265, 0.0760]];
  for (const [sx, sy] of screws) for (const sg of [1, -1]) {
    parts.push(cyl(0.0023, 0.0024, 8, "z", { x: sx, y: sy, z: sg * (hw + 0.0002), smoothSide: false }));
    parts.push(cyl(0.0012, 0.0022, 6, "z", { x: sx, y: sy, z: sg * (hw + 0.0006), smoothSide: false }));
  }
  return merge(parts);
}

// ---- TAMBOR: cilindro estriado de 24 caras, 6 estrías, muelles, recámaras y trinquete ----
function buildTambor() {
  const parts = [];
  const HL = D.drumLen / 2, R = D.drumR, Rg = 0.0142;
  const prof = [];
  for (let j = 0; j < 6; j++) {
    const base = (j * Math.PI) / 3;
    for (const [da, r] of [[-30, R], [-10, Rg], [10, Rg], [30, R]]) prof.push([base + (da * Math.PI) / 180, r]);
  }
  const scaleAt = ([]);
  const ring = (x, sc) => prof.map(([a, r]) => [x, Math.sin(a) * r * sc, Math.cos(a) * r * sc]);
  parts.push(loft([ring(-HL, 0.90), ring(-HL + 0.0025, 1), ring(HL - 0.0025, 1), ring(HL, 0.90)], { shade: "smooth" }));
  // muelles (aros) delante y detrás
  for (const sg of [1, -1]) {
    const x = sg * 0.0172;
    parts.push(cyl(R + 0.0004, 0.0022, 16, "x", { x, y: 0, z: 0 }));
    parts.push(cyl(R + 0.0006, 0.0010, 16, "x", { x: x + sg * 0.0014, y: 0, z: 0 }));
  }
  // recámaras (discos de 10 lados) en la cara delantera y trasera
  for (const sg of [1, -1]) for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    const rr = sg > 0 ? 0.0098 : 0.0094;
    parts.push(cyl(sg > 0 ? 0.0036 : 0.0033, 0.0012, 10, "x", { x: sg * (HL + 0.0002), y: Math.sin(a) * rr, z: Math.cos(a) * rr, smoothSide: false }));
  }
  // trinquete trasero (estrella de 6 dientes)
  const star = [];
  for (let k = 0; k < 12; k++) { const a = (k * Math.PI) / 6; const r = k % 2 ? 0.0042 : 0.0068; star.push([Math.sin(a) * r, Math.cos(a) * r]); }
  const st0 = star.map(([y, z]) => [-HL - 0.0002, y, z]), st1 = star.map(([y, z]) => [-HL - 0.0016, y, z]);
  parts.push(loft([st0, st1], { shade: "flat" }));
  // eje delantero
  parts.push(cyl(0.0032, 0.0014, 8, "x", { x: HL + 0.0002, y: 0, z: 0, smoothSide: false }));
  return merge(parts);
}

// ---- EMPUÑADURA: cachas curvadas con lomo, talón, paneles en relieve y estrías ----
const GRIP_SLICES = [
  // y, xFront, xBack, halfZ
  [0.089, -0.0695, -0.1010, 0.0128],
  [0.080, -0.0700, -0.1060, 0.0136],
  [0.070, -0.0690, -0.1120, 0.0140],
  [0.058, -0.0705, -0.1180, 0.0144],
  [0.045, -0.0740, -0.1240, 0.0146],
  [0.032, -0.0790, -0.1290, 0.0146],
  [0.019, -0.0870, -0.1330, 0.0144],
  [0.008, -0.0950, -0.1350, 0.0140],
  [0.000, -0.1010, -0.1330, 0.0128],
];
function gripAt(y) {
  const S = GRIP_SLICES;
  if (y <= S[S.length - 1][0]) return S[S.length - 1].slice(1);
  if (y >= S[0][0]) return S[0].slice(1);
  for (let i = 0; i < S.length - 1; i++) if (y <= S[i][0] && y >= S[i + 1][0]) {
    const t = (S[i][0] - y) / (S[i][0] - S[i + 1][0]);
    return [0, 1, 2].map((k) => S[i][k + 1] + (S[i + 1][k + 1] - S[i][k + 1]) * t);
  }
  return S[0].slice(1);
}
function gripRing(y, xF, xB, hw, c = 0.0042) {
  return [
    [xF - c, y, hw], [xF, y, hw - c], [xF, y, -hw + c], [xF - c, y, -hw],
    [xB + c, y, -hw], [xB, y, -hw + c], [xB, y, hw - c], [xB + c, y, hw],
  ];
}
function buildEmpunaduraWorld() {
  const parts = [];
  parts.push(loft(GRIP_SLICES.map(([y, xF, xB, hw]) => gripRing(y, xF, xB, hw)), { shade: "flat" }));
  // paneles de las cachas con relieve (a ambos lados)
  const panelY = [0.011, 0.020, 0.032, 0.044, 0.056, 0.068, 0.080];
  for (const sg of [1, -1]) {
    const rings = panelY.map((y) => {
      const [xF, xB, hw] = gripAt(y);
      const x0 = xB + 0.0065, x1 = xF - 0.0065, zi = sg * (hw - 0.0006), zo = sg * (hw + 0.0014);
      return [[x0, y, zi], [x1, y, zi], [x1, y, zo], [x0, y, zo]];
    });
    parts.push(loft(rings, { shade: "flat" }));
    // estrías horizontales en relieve de la cacha
    for (const y of [0.027, 0.041, 0.055, 0.068]) {
      const [xF, xB, hw] = gripAt(y);
      const x0 = xB + 0.008, x1 = xF - 0.008;
      parts.push(box(x1 - x0, 0.0024, 0.0018, { x: (x0 + x1) / 2, y, z: sg * (hw + 0.0016) }));
    }
  }
  // lomo (nervio trasero) y talón
  const spineY = [0.080, 0.068, 0.056, 0.044, 0.032, 0.020, 0.008];
  const spine = spineY.map((y) => {
    const [, xB] = gripAt(y);
    const xo = xB - 0.0018, xi = xB + 0.0016;
    return [[xi, y, -0.0042], [xi, y, 0.0042], [xo, y, 0.0042], [xo, y, -0.0042]];
  });
  parts.push(loft(spine, { shade: "flat" }));
  // talón: refuerzo inferior
  const [xFb, xBb, hwb] = gripAt(0.002);
  parts.push(box((xFb - xBb) * 0.72, 0.0040, hwb * 1.55, { x: (xFb + xBb) / 2, y: 0.002, z: 0 }));
  return merge(parts);
}

// ---- GUARDAMANOS_CANON: cañón 16 lados, nervio superior, shroud, varilla extractora, punto de mira ----
function buildCanonLocal() {
  const parts = [];
  const Lb = D.muzzleX - D.frameFrontX; // 0.1566
  // cañón: collar de recámara, tubo y boca
  parts.push(cyl(0.0095, 0.008, 16, "x", { x: 0.004, y: 0, z: 0 }));
  parts.push(cyl(0.0072, Lb - 0.004, 16, "x", { x: (0.007 + Lb - 0.005) / 2, y: 0, z: 0 }));
  parts.push(cyl(0.0084, 0.008, 16, "x", { x: Lb - 0.004, y: 0, z: 0 }));
  parts.push(cyl(0.0078, 0.0022, 16, "x", { x: Lb - 0.0011, y: 0, z: 0 }));
  // nervio superior con chaflán (perfil hexagonal en YZ)
  const ribP = (x) => [[x, 0.0060, -0.0055], [x, 0.0060, 0.0055], [x, 0.0128, 0.0052], [x, 0.0144, 0.0028], [x, 0.0144, -0.0028], [x, 0.0128, -0.0052]];
  parts.push(loft([ribP(0.0), ribP(Lb)], { shade: "flat" }));
  // ranuras del nervio (6 resaltes transversales)
  for (let i = 0; i < 6; i++) parts.push(box(0.0020, 0.0014, 0.0064, { x: 0.084 + i * 0.010, y: 0.0147, z: 0 }));
  // shroud inferior (alojamiento de la varilla)
  const lugP = (x, s) => [[x, -0.0070 * s, -0.0085 * s], [x, -0.0070 * s, 0.0085 * s], [x, -0.0115 * s, 0.0088 * s], [x, -0.0190 * s, 0.0060 * s], [x, -0.0190 * s, -0.0060 * s], [x, -0.0115 * s, -0.0088 * s]];
  parts.push(loft([lugP(0.0, 1), lugP(0.0995, 0.88)], { shade: "flat" }));
  // varilla extractora (8 lados): cuello, vástago y punta moleteada
  parts.push(cyl(0.0034, 0.006, 8, "x", { x: 0.023, y: -0.0155, z: 0 }));
  parts.push(cyl(0.0025, 0.120, 8, "x", { x: 0.080, y: -0.0155, z: 0 }));
  parts.push(cyl(0.0039, 0.0106, 8, "x", { x: 0.1443, y: -0.0155, z: 0 }));
  // punto de mira: rampa + hoja
  parts.push(extrude([[0.133, 0.0135], [0.1515, 0.0135], [0.1515, 0.0205], [0.147, 0.0205], [0.133, 0.0165]], 0.0075, 0.0006));
  parts.push(extrude([[0.1445, 0.0195], [0.1500, 0.0195], [0.1500, 0.0262], [0.1472, 0.0262]], 0.0040, 0.0005));
  return merge(parts);
}

// ---- MIRA (alza): base, orejetas con muesca y tornillo de deriva ----
function buildMiraLocal() {
  const parts = [];
  parts.push(extrude([[-0.008, 0], [-0.008, 0.0012], [-0.0065, 0.0022], [0.0065, 0.0022], [0.008, 0.0012], [0.008, 0]], 0.015, 0.0005));
  const ear = [[-0.0036, 0.0018], [0.0036, 0.0018], [0.0022, 0.0049], [-0.0022, 0.0049]];
  for (const sg of [1, -1]) { const e = extrude(ear, 0.0048, 0.0005); e.translate(0, 0, sg * 0.0046); parts.push(e); }
  parts.push(cyl(0.0018, 0.0172, 8, "z", { x: 0.0058, y: 0.0013, z: 0, smoothSide: false }));
  return merge(parts);
}

function geomInfo(g) {
  g.computeBoundingBox();
  return { tris: g.attributes.position.count / 3, bb: g.boundingBox };
}

// ---- construir piezas ----
const cuerpo = buildCuerpo();
const tambor = buildTambor();
const canonLocal = buildCanonLocal();
const gripWorld = buildEmpunaduraWorld();
const miraLocal = buildMiraLocal();

const pieces = [
  { name: "empunadura", mat: "mat_empunadura", color: [0.14, 0.14, 0.15], pos: D.gripAnchor, geo: (() => { const g = gripWorld.clone(); g.translate(-D.gripAnchor[0], -D.gripAnchor[1], -D.gripAnchor[2]); return g; })(), noMerge: true },
  { name: "cuerpo", mat: "mat_cuerpo", color: [0.28, 0.28, 0.3], pos: [0, 0, 0], geo: cuerpo },
  { name: "tambor", mat: "mat_tambor", color: [0.1, 0.1, 0.11], pos: [D.drumX, D.axisY, 0], geo: tambor },
  { name: "guardamanos_canon", mat: "mat_guardamanos_canon", color: [0.16, 0.16, 0.17], pos: [D.frameFrontX, D.axisY, 0], geo: canonLocal },
  { name: "mira", mat: "mat_mira", color: [0.06, 0.06, 0.07], pos: [D.railX, D.railY, 0], geo: miraLocal },
];
const anchors = {
  "boca": [D.muzzleX, D.axisY, 0],
  "eje_tambor": [D.drumX, D.axisY, 0],
  "raíl_superior": [D.railX, D.railY, 0],
  "cara_culata": [-0.088, 0.086, 0],
  "cara_guardamanos": [D.frameFrontX, D.axisY, 0],
  "cara_empunadura": D.gripAnchor,
  "linea_mira": [D.railX, 0.1120, 0],
  "raíl_frontal": [0.122, 0.0992, 0],
};

const scene = new THREE.Scene();
const info = {};
let total = 0;
for (const p of pieces) {
  const i = geomInfo(p.geo);
  info[p.name] = i; total += i.tris;
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...p.color), roughness: 0.62, metalness: 0.35, flatShading: true });
  mat.name = p.mat;
  const mesh = new THREE.Mesh(p.geo, mat);
  mesh.name = p.name;
  mesh.position.set(...p.pos);
  scene.add(mesh);
}
for (const [n, pos] of Object.entries(anchors)) {
  const e = new THREE.Object3D(); e.name = n; e.position.set(...pos); scene.add(e);
}

// ---- exportar GLB ----
const buf = await new GLTFExporter().parseAsync(scene, { binary: true });
writeFileSync(OUT_GLB, Buffer.from(buf));

// ---- manifest ----
const round4 = (v) => +v.toFixed(4);
const bbOf = (name) => { const b = info[name].bb; return { min: [round4(b.min.x), round4(b.min.y), round4(b.min.z)], max: [round4(b.max.x), round4(b.max.y), round4(b.max.z)] }; };
const worldBB = (p) => { const b = info[p.name].bb; return { min: [b.min.x + p.pos[0], b.min.y + p.pos[1], b.min.z + p.pos[2]], max: [b.max.x + p.pos[0], b.max.y + p.pos[1], b.max.z + p.pos[2]] }; };
const allBB = () => { const mn = [9, 9, 9], mx = [-9, -9, -9]; for (const p of pieces) { const b = worldBB(p); for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], b.min[k]); mx[k] = Math.max(mx[k], b.max[k]); } } return { mn, mx }; };
const wbb = allBB();
const largo = round4(wbb.mx[0] - wbb.mn[0]), alto = round4(wbb.mx[1] - wbb.mn[1]);
const piezas = {};
for (const p of pieces) {
  const b = bbOf(p.name);
  const o = {
    triangulos: info[p.name].tris,
    origen_local: p.name === "cuerpo" ? "origen del arma" : p.name === "tambor" ? "eje_tambor" : p.name === "guardamanos_canon" ? "cara_guardamanos" : p.name === "empunadura" ? "cara_empunadura" : "raíl_superior",
    posicion_en_arma: p.pos.map(round4),
    bbox_local_min: b.min, bbox_local_max: b.max,
    material: p.mat, color: p.color,
  };
  if (p.name === "empunadura") o.seccion_union_m = { largo: 0.040, ancho: 0.028 };
  if (p.name === "tambor") { o.equivale_a = "cargador"; o.tipo_cargador = "tambor_revolver"; }
  if (p.name === "guardamanos_canon") o.seccion_union_m = { alto: 0.036, ancho: 0.022 };
  if (p.name === "mira") { o.seccion_union_m = { largo: 0.016, ancho: 0.015 }; o.tipo_mira = "alza"; o.aumento = 1; }
  piezas[p.name] = o;
}
const manifest = {
  nombre: "REV-H",
  tipo_pack: "hard-surface reh echo (low-poly paramétrico)",
  tipo_juego: "revolver",
  chasis: "revolver",
  escala_aplicada: null,
  largo_m: largo,
  alto_m: alto,
  orientacion: "+X = boca, +Y = arriba, Z = grosor (derecha +Z)",
  unidades: "metros",
  origen_arma: "centro en X y Z, base en Y = 0",
  normales: "aristas vivas por encima de 32°",
  bisel: "1-2 mm (modelado)",
  piezas,
  anclas: Object.fromEntries(Object.entries(anchors).map(([k, v]) => [k, v.map(round4)])),
  triangulos_total: total,
  mira_integrada: "alza",
  boca_diametro_m: 0.0168,
  era_sugerida: "clásica",
  piezas_ausentes: ["culata"],
};
writeFileSync(OUT_MAN, JSON.stringify(manifest, null, 1) + "\n");

// ---- actualizar SOLO la entrada de REV-H en raw/kit39/catalogo.json (sin reformatear el resto) ----
const CAT = path.join(ROOT, "raw/kit39/catalogo.json");
if (existsSync(CAT)) {
  const txt = readFileSync(CAT, "utf8");
  const key = '"nombre": "REV-H"';
  const ki = txt.indexOf(key);
  if (ki >= 0) {
    const start = txt.lastIndexOf("{", ki);
    let depth = 0, end = -1, inStr = false, esc = false;
    for (let p = start; p < txt.length; p++) {
      const c = txt[p];
      if (inStr) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === '"') inStr = false; continue; }
      if (c === '"') inStr = true;
      else if (c === "{") depth++;
      else if (c === "}" && --depth === 0) { end = p + 1; break; }
    }
    if (end > start) {
      const w = JSON.parse(txt.slice(start, end));
      w.largo_m = largo;
      w.triangulos_total = total;
      w.boca_diametro_m = manifest.boca_diametro_m;
      w.piezas = Object.fromEntries(Object.entries(piezas).map(([k, v]) => [k, {
        triangulos: v.triangulos,
        ...(v.seccion_union_m ? { seccion_union_m: v.seccion_union_m } : {}),
        ...(v.tipo_cargador ? { tipo_cargador: v.tipo_cargador } : {}),
      }]));
      w.anclas = manifest.anclas;
      const body = JSON.stringify(w, null, 1).split("\n").map((l, i) => (i ? " " + l : l)).join("\n");
      writeFileSync(CAT, txt.slice(0, start) + body + txt.slice(end));
    }
  }
}
console.log(JSON.stringify({ total, largo, alto, ratio: round4(alto / largo), info: Object.fromEntries(Object.entries(info).map(([k, v]) => [k, { tris: v.tris, min: [round4(v.bb.min.x), round4(v.bb.min.y), round4(v.bb.min.z)], max: [round4(v.bb.max.x), round4(v.bb.max.y), round4(v.bb.max.z)] }])) }, null, 1));
