// Rework de shotgun_1 (raw/kit39/shotgun_1), reproducible desde el commit base.
// Uso: node tools/shotgun1-rework.mjs [refGit=ee3469e]
// - A) Biseles de 1,5 mm (hundido 0,5 mm) en las caras planas del cajón: bloques ±Z (z=±0.0496),
//    panel ±0.0474, frente +X (x=0.0769) y trasero -X (x=-0.0769).
// - B) Separa el guardamanos del cajón: inset de 4 mm de toda la sección del collar (x 0.0769..0.0959)
//    hacia el centro (0.1791, 0); queda un anillo de ~4 mm del frente del cajón visible y una banda rebajada.
// - C) Ventana de expulsión en el panel +Z: marco rectangular en relieve (bisel 2,5 mm) + perno interior.
// - D) 4 tornillos hexagonales (2 por lado) en los bloques planos del cajón (x=±0.062, y=0.170).
// - F) Banda ventilada: 6 segmentos de raíl sobre el lomo del cañón (x 0.14..0.42).
// Reescribe el GLB ensamblada y parchea manifest + catálogo (solo la entrada shotgun_1). No toca piezas/.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REF = process.argv[2] || "ee3469e";
const DIR = "raw/kit39/shotgun_1";
const GLB = `${DIR}/shotgun_1_ensamblada.glb`;
const CAT = "raw/kit39/catalogo.json";
const gitShow = (rel) => execFileSync("git", ["show", `${REF}:${rel}`], { cwd: ROOT, maxBuffer: 64 << 20 });
const gitShowText = (rel) => gitShow(rel).toString("utf8");

// ---------- GLB lectura/escritura mínima (sin dependencias) ----------
function parseGLB(buf) {
  const magic = buf.readUInt32LE(0), ver = buf.readUInt32LE(4), len = buf.readUInt32LE(8);
  if (magic !== 0x46546c67 || ver !== 2) throw new Error("GLB no válido");
  let off = 12, json = null, bin = null;
  while (off < len) {
    const clen = buf.readUInt32LE(off), ctype = buf.readUInt32LE(off + 4);
    const data = buf.subarray(off + 8, off + 8 + clen);
    if (ctype === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(data));
    else if (ctype === 0x004e4942) bin = data;
    off += 8 + clen;
  }
  return { json, bin };
}
const COMP = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array };
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function readAccessor(json, bin, idx) {
  const a = json.accessors[idx], bv = json.bufferViews[a.bufferView];
  const Arr = COMP[a.componentType], n = NCOMP[a.type];
  const start = (bv.byteOffset || 0) + (a.byteOffset || 0);
  const out = new Arr(a.count * n);
  const src = new Arr(bin.buffer, bin.byteOffset + start, a.count * n);
  out.set(src);
  return out;
}
function writeGLB({ json, bin }) {
  let jbuf = Buffer.from(JSON.stringify(json), "utf8");
  while (jbuf.length % 4) jbuf = Buffer.concat([jbuf, Buffer.from(" ")]);
  let bbuf = Buffer.from(bin);
  while (bbuf.length % 4) bbuf = Buffer.concat([bbuf, Buffer.from([0])]);
  const total = 12 + 8 + jbuf.length + 8 + bbuf.length;
  const out = Buffer.alloc(total);
  out.writeUInt32LE(0x46546c67, 0); out.writeUInt32LE(2, 4); out.writeUInt32LE(total, 8);
  out.writeUInt32LE(jbuf.length, 12); out.writeUInt32LE(0x4e4f534a, 16); jbuf.copy(out, 20);
  const o2 = 20 + jbuf.length;
  out.writeUInt32LE(bbuf.length, o2); out.writeUInt32LE(0x004e4942, o2 + 4); bbuf.copy(out, o2 + 8);
  return out;
}

// ---------- Geometría (mundos en coordenadas de arma, metros) ----------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : null; };
const flatN = (p) => norm(cross(sub(p[1], p[0]), sub(p[2], p[0])));
function addTri(piece, a, b, c) {
  const n = flatN([a, b, c]) ?? [0, 1, 0];
  piece.push({ p: [a, b, c], n: [n, n, n] });
}
function addQuad(piece, a, b, c, d, dir) {
  const n = cross(sub(b, a), sub(c, a));
  if (dot(n, dir) < 0) { addTri(piece, a, d, c); addTri(piece, a, c, b); } else { addTri(piece, a, b, c); addTri(piece, a, c, d); }
}
function addBox(piece, min, max, skip = []) {
  const [x0, y0, z0] = min, [x1, y1, z1] = max;
  const F = (k) => !skip.includes(k);
  if (F("+x")) addQuad(piece, [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0]);
  if (F("-x")) addQuad(piece, [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0], [-1, 0, 0]);
  if (F("+y")) addQuad(piece, [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0]);
  if (F("-y")) addQuad(piece, [x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [0, -1, 0]);
  if (F("+z")) addQuad(piece, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
  if (F("-z")) addQuad(piece, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]);
}
// Tornillo hexagonal sobre una cara ±Z (base hundida en el material, cabeza saliente).
function addHexScrew(piece, cx, cy, zSurf, s, r = 0.003, h = 0.0027, embed = 0.0003) {
  const zBase = zSurf - s * embed, zTop = zSurf + s * h;
  const ring = (z) => Array.from({ length: 6 }, (_, i) => { const a = (Math.PI / 3) * i + Math.PI / 6; return [cx + r * Math.cos(a), cy + r * Math.sin(a), z]; });
  const R0 = ring(zBase), R1 = ring(zTop);
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6, a = ((i + 0.5) * Math.PI) / 3 + Math.PI / 6;
    addQuad(piece, R0[i], R0[j], R1[j], R1[i], [Math.cos(a), Math.sin(a), 0]);
  }
  const cap = [...R1];
  const n0 = cross(sub(cap[1], cap[0]), sub(cap[2], cap[0]));
  if (dot(n0, [0, 0, s]) < 0) cap.reverse();
  for (let i = 1; i < cap.length - 1; i++) addTri(piece, cap[0], cap[i], cap[i + 1]);
}
// Marco rectangular de la ventana de expulsión (anillo macizo entre rectángulo exterior e interior).
function addPortFrame(piece, ox0, ox1, oy0, oy1, ix0, ix1, iy0, iy1, z0, z1) {
  const O = [[ox0, oy0], [ox1, oy0], [ox1, oy1], [ox0, oy1]];
  const I = [[ix0, iy0], [ix1, iy0], [ix1, iy1], [ix0, iy1]];
  const P = (q, z) => [q[0], q[1], z];
  for (let k = 0; k < 4; k++) {
    const k2 = (k + 1) % 4;
    // cara superior (anillo) e inferior (enterrada en el panel)
    addQuad(piece, P(O[k], z1), P(O[k2], z1), P(I[k2], z1), P(I[k], z1), [0, 0, 1]);
    addQuad(piece, P(O[k], z0), P(O[k2], z0), P(I[k2], z0), P(I[k], z0), [0, 0, -1]);
    // pared exterior
    const mid = [(O[k][0] + O[k2][0]) / 2, (O[k][1] + O[k2][1]) / 2];
    const outD = [mid[0] - (ox0 + ox1) / 2, mid[1] - (oy0 + oy1) / 2, 0];
    addQuad(piece, P(O[k], z0), P(O[k2], z0), P(O[k2], z1), P(O[k], z1), outD);
    // pared interior (normal hacia el hueco)
    const imid = [(I[k][0] + I[k2][0]) / 2, (I[k][1] + I[k2][1]) / 2];
    const inD = [(ox0 + ox1) / 2 - imid[0], (oy0 + oy1) / 2 - imid[1], 0];
    addQuad(piece, P(I[k], z0), P(I[k2], z0), P(I[k2], z1), P(I[k], z1), inD);
  }
}

// ---------- Leer GLB original ----------
const orig = parseGLB(gitShow(GLB));
const oj = orig.json, ob = orig.bin;
if (oj.animations?.length) throw new Error("GLB con animaciones: no soportado");
const pieces = {}; // name -> { tris, node, meshIndex }
for (const [mi, m] of oj.meshes.entries()) {
  if (m.primitives.length !== 1) throw new Error(`malla ${m.name} con ${m.primitives.length} primitivas`);
  const prim = m.primitives[0];
  const extra = Object.keys(prim.attributes).filter((k) => k !== "POSITION" && k !== "NORMAL");
  if (extra.length || prim.targets) throw new Error(`malla ${m.name} con atributos extra: ${extra}`);
  const nd = oj.nodes.find((x) => x.mesh === mi);
  const t = nd.translation ?? [0, 0, 0];
  const pos = readAccessor(oj, ob, prim.attributes.POSITION);
  const nor = readAccessor(oj, ob, prim.attributes.NORMAL);
  const idx = readAccessor(oj, ob, prim.indices);
  const tris = [];
  for (let i = 0; i < idx.length; i += 3) {
    const ids = [idx[i], idx[i + 1], idx[i + 2]];
    const p = ids.map((k) => [pos[k * 3] + t[0], pos[k * 3 + 1] + t[1], pos[k * 3 + 2] + t[2]]);
    const n = ids.map((k) => norm([nor[k * 3], nor[k * 3 + 1], nor[k * 3 + 2]]) ?? [0, 1, 0]);
    tris.push({ p, n });
  }
  pieces[m.name] = { tris, node: nd, meshIndex: mi };
}
const body = pieces.cuerpo.tris, fore = pieces.guardamanos_canon.tris;
const stats = (label) => {
  const per = Object.entries(pieces).map(([n, v]) => `${n}=${v.tris.length}`);
  const total = Object.values(pieces).reduce((s, v) => s + v.tris.length, 0);
  const all = Object.values(pieces).flatMap((v) => v.tris).flatMap((t) => t.p);
  const bb = [0, 1, 2].map((c) => [Math.min(...all.map((p) => p[c])), Math.max(...all.map((p) => p[c]))]);
  console.log(`${label}: total=${total} | ${per.join(" ")}`);
  console.log(`  bbox arma: x ${bb[0][0].toFixed(4)}..${bb[0][1].toFixed(4)}  y ${bb[1][0].toFixed(4)}..${bb[1][1].toFixed(4)}  z ${bb[2][0].toFixed(4)}..${bb[2][1].toFixed(4)}`);
  return { total, bb };
};
const before = stats("ANTES");

// ---------- B) Inset del collar del guardamanos (separación visual con el cajón) ----------
const YC = 0.1791, ZC = 0, D = 0.004;
const X0 = 0.07685, X1 = 0.0965; // planos de vértices del collar: 0.0769 (tapón) .. 0.0959 (frente)
let insetTouched = 0;
for (const tr of fore) {
  let hit = false;
  const np = tr.p.map(([x, y, z]) => {
    if (x >= X0 && x <= X1) {
      hit = true;
      return [x, y - D * Math.sign(y - YC), z - D * Math.sign(z - ZC)];
    }
    return [x, y, z];
  });
  if (hit) {
    insetTouched++;
    tr.p = np;
    const n = flatN(np);
    if (n) tr.n = [n, n, n];
  }
}
console.log(`B) collar inset 4 mm: ${insetTouched} tris tocados en guardamanos_canon`);

// ---------- A) Biseles de las caras planas del cajón ----------
// Ejes en orden diestro: e_a1 x e_a2 = signo * e_axis (la normal de la cara).
const inPlane = (axis, sign) => (axis === 2 ? (sign > 0 ? [0, 1] : [1, 0]) : sign > 0 ? [1, 2] : [2, 1]);
function bevelFace(tris, nOrig, axis, sign, plane, inset = 0.0015, depth = 0.0005) {
  const [a1, a2] = inPlane(axis, sign);
  const eps = 2e-4;
  const cand = [];
  for (let i = 0; i < nOrig; i++) {
    const tr = tris[i];
    if (tr.n[0][axis] * sign < 0.999) continue;
    if (!tr.p.every((p) => Math.abs(p[axis] - plane) < eps)) continue;
    cand.push(i);
  }
  if (!cand.length) return { regions: 0, strips: 0, stripTris: [] };
  const key = (p) => `${p[0].toFixed(6)},${p[1].toFixed(6)},${p[2].toFixed(6)}`;
  // componentes conexas por vértices compartidos
  const vToTris = new Map();
  for (const ti of cand) for (const p of tris[ti].p) {
    const k = key(p);
    if (!vToTris.has(k)) vToTris.set(k, []);
    vToTris.get(k).push(ti);
  }
  const seen = new Set(), regions = [];
  for (const start of cand) {
    if (seen.has(start)) continue;
    const comp = [], stack = [start];
    seen.add(start);
    while (stack.length) {
      const ti = stack.pop();
      comp.push(ti);
      for (const p of tris[ti].p) for (const nb of vToTris.get(key(p))) if (!seen.has(nb)) { seen.add(nb); stack.push(nb); }
    }
    regions.push(comp);
  }
  const strips = [];
  for (const region of regions) {
    // vértices de la región
    const vmap = new Map();
    for (const ti of region) for (const p of tris[ti].p) {
      const k = key(p);
      if (!vmap.has(k)) vmap.set(k, { o: [...p], boundary: false, sum: [0, 0] });
    }
    // silueta original de la región en el plano: el inset nunca debe sobresalir de ella
    let b1min = Infinity, b1max = -Infinity, b2min = Infinity, b2max = -Infinity;
    for (const v of vmap.values()) {
      if (v.o[a1] < b1min) b1min = v.o[a1];
      if (v.o[a1] > b1max) b1max = v.o[a1];
      if (v.o[a2] < b2min) b2min = v.o[a2];
      if (v.o[a2] > b2max) b2max = v.o[a2];
    }
    // aristas de contorno (neto de direcciones; cancela triangulos degenerados)
    const ec = new Map();
    for (const ti of region) {
      const p = tris[ti].p;
      for (let k = 0; k < 3; k++) {
        const ka = key(p[k]), kb = key(p[(k + 1) % 3]);
        if (ka === kb) continue;
        const f = `${ka}>${kb}`;
        ec.set(f, (ec.get(f) || 0) + 1);
      }
    }
    const boundary = [];
    for (const [f, c] of ec) {
      const [ka, kb] = f.split(">");
      const net = c - (ec.get(`${kb}>${ka}`) || 0);
      for (let q = 0; q < net; q++) boundary.push([ka, kb]);
    }
    // dirección hacia dentro por vértice (media de normales izquierdas de sus aristas)
    for (const [ka, kb] of boundary) {
      const A = vmap.get(ka).o, B = vmap.get(kb).o;
      const d = [B[a1] - A[a1], B[a2] - A[a2]];
      const l = Math.hypot(d[0], d[1]);
      if (l < 1e-9) continue;
      const inw = [-d[1] / l, d[0] / l]; // izquierda en (a1,a2) = interior de la región
      vmap.get(ka).sum[0] += inw[0]; vmap.get(ka).sum[1] += inw[1];
      vmap.get(kb).sum[0] += inw[0]; vmap.get(kb).sum[1] += inw[1];
      vmap.get(ka).boundary = true; vmap.get(kb).boundary = true;
    }
    // mover: contorno = inset + hundido; interior = solo hundido (mantiene planaridad)
    const moved = new Map();
    for (const [k, v] of vmap) {
      const m = [...v.o];
      if (v.boundary) {
        const s = v.sum, l = Math.hypot(s[0], s[1]);
        if (l > 1e-9) {
          m[a1] += inset * (s[0] / l);
          m[a2] += inset * (s[1] / l);
          // clamp a la silueta original (contornos cóncavos pueden apuntar el inset hacia fuera)
          m[a1] = Math.min(Math.max(m[a1], b1min), b1max);
          m[a2] = Math.min(Math.max(m[a2], b2min), b2max);
        }
      }
      m[axis] = plane - depth * sign;
      moved.set(k, m);
    }
    // reescribir los tris de la región
    for (const ti of region) {
      const tr = tris[ti];
      tr.p = tr.p.map((p) => moved.get(key(p)));
      const n = flatN(tr.p);
      if (n) tr.n = [n, n, n];
    }
    // tiras: del borde original (que conservan las caras adyacentes) al borde movido
    for (const [ka, kb] of boundary) {
      const A = vmap.get(ka).o, B = vmap.get(kb).o;
      const A2 = moved.get(ka), B2 = moved.get(kb);
      strips.push({ p: [A, B, B2] }, { p: [A, B2, A2] });
    }
  }
  for (const s of strips) {
    const n = flatN(s.p);
    s.n = [n ?? [0, 0, sign], n ?? [0, 0, sign], n ?? [0, 0, sign]];
  }
  return { regions: regions.length, strips: strips.length, stripTris: strips };
}
const nOrigBody = body.length;
let bevelTotal = 0, stripAll = [];
for (const [axis, sign, plane, what] of [
  [2, +1, 0.0496, "bloques +Z"],
  [2, -1, -0.0496, "bloques -Z"],
  [2, +1, 0.0474, "panel +Z"],
  [2, -1, -0.0474, "panel -Z"],
  [0, +1, 0.0769, "frente +X"],
  [0, -1, -0.0769, "trasero -X"],
]) {
  const r = bevelFace(body, nOrigBody, axis, sign, plane);
  if (r.regions) console.log(`A) bisel ${what}: ${r.regions} regiones, ${r.strips} tiras (+${r.stripTris.length} tris)`);
  bevelTotal += r.stripTris.length;
  stripAll.push(...r.stripTris);
}
body.push(...stripAll);
console.log(`A) bisel total: +${bevelTotal} tris`);

// ---------- C) Ventana de expulsión en el panel +Z ----------
const detBody = [];
// marco: exterior x[-0.0325,0.0325] y[0.1515,0.1860]; interior x[-0.030,0.030] y[0.1540,0.1835]
addPortFrame(detBody, -0.0325, 0.0325, 0.1515, 0.1860, -0.030, 0.030, 0.1540, 0.1835, 0.0471, 0.0504);
// perno interior (1,2 mm sobre el panel, dentro del hueco del marco)
addBox(detBody, [0.008, 0.1570, 0.0471], [0.028, 0.1810, 0.0486]);
console.log(`C) ventana de expulsión: +${detBody.length} tris`);

// ---------- D) Tornillos hexagonales (2 por lado) ----------
const screws = [];
for (const [cx, s] of [[-0.062, +1], [0.062, +1], [-0.062, -1], [0.062, -1]]) {
  addHexScrew(screws, cx, 0.170, s * 0.0491, s);
}
console.log(`D) tornillos: +${screws.length} tris`);

// ---------- F) Banda ventilada sobre el lomo del cañón ----------
const detFore = [];
for (let i = 0; i < 6; i++) {
  const x0 = 0.14 + i * 0.0493;
  addBox(detFore, [x0, 0.2210, -0.007], [x0 + 0.0333, 0.2298, 0.007], ["-y"]);
}
console.log(`F) banda ventilada: +${detFore.length} tris`);

body.push(...detBody, ...screws);
fore.push(...detFore);

// ---------- Validaciones de geometría ----------
for (const [n, v] of Object.entries(pieces)) {
  for (const tr of v.tris) for (const p of tr.p) if (!p.every(Number.isFinite)) throw new Error(`NaN en ${n}`);
}
const collar = fore.flatMap((t) => t.p).filter((p) => p[0] <= X1);
const cz = Math.max(...collar.map((p) => Math.abs(p[2])));
const cyMax = Math.max(...collar.map((p) => p[1])), cyMin = Math.min(...collar.map((p) => p[1]));
const bz = Math.max(...body.flatMap((t) => t.p).map((p) => Math.abs(p[2])));
const portTop = Math.max(...body.flatMap((t) => t.p).filter((p) => p[0] > -0.035 && p[0] < 0.035 && p[1] > 0.15 && p[1] < 0.19).map((p) => p[2]));
const ribTops = fore.flatMap((t) => t.p).filter((p) => p[1] > 0.2297 && p[0] > 0.13 && p[0] < 0.43).length;
const after = stats("DESPUÉS");
const chk = (ok, msg) => { if (!ok) throw new Error("CHECK: " + msg); };
chk(after.total < 6000, `tris ${after.total} >= 6000`);
chk(Math.abs(cz - 0.0456) < 0.0008, `collar z=${cz.toFixed(4)} (esperado 0.0456)`);
chk(Math.abs(cyMax - 0.2291) < 0.001 && Math.abs(cyMin - 0.1291) < 0.001, `collar y ${cyMin.toFixed(4)}..${cyMax.toFixed(4)} (esperado 0.1291..0.2291)`);
chk(Math.abs(bz - 0.0518) < 0.0005, `cuerpo |z|max=${bz.toFixed(4)} (esperado 0.0518 por tornillos)`);
chk(Math.abs(portTop - 0.0504) < 0.0005, `marco z=${portTop.toFixed(4)} (esperado 0.0504)`);
chk(ribTops >= 12, `techos de raíl ${ribTops} < 12`);
console.log(`checks: collar z=${cz.toFixed(4)} y=${cyMin.toFixed(4)}..${cyMax.toFixed(4)}; cuerpo |z|max=${bz.toFixed(4)}; marco=${portTop.toFixed(4)}; tris techo raíl=${ribTops}`);

// ---------- Reescribir el GLB (mismos nodos/materiales/escena) ----------
function buildAssembledGlb() {
  const json = structuredClone(oj);
  json.accessors = []; json.bufferViews = []; json.buffers = [{ byteLength: 0 }];
  const chunks = []; let offset = 0;
  const pushView = (buf, target) => {
    while (offset % 4) { chunks.push(Buffer.alloc(1)); offset++; }
    const bv = { buffer: 0, byteOffset: offset, byteLength: buf.length };
    if (target) bv.target = target;
    chunks.push(buf); offset += buf.length;
    json.bufferViews.push(bv);
    return json.bufferViews.length - 1;
  };
  for (const [mi, m] of oj.meshes.entries()) {
    const name = m.name;
    const nd = oj.nodes.find((x) => x.mesh === mi);
    const t = nd.translation ?? [0, 0, 0];
    const tris = pieces[name].tris;
    const nV = tris.length * 3;
    const pos = new Float32Array(nV * 3), nor = new Float32Array(nV * 3), idx = new Uint32Array(nV);
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    tris.forEach((tr, ti) => {
      for (let k = 0; k < 3; k++) {
        const v = ti * 3 + k;
        const p = [tr.p[k][0] - t[0], tr.p[k][1] - t[1], tr.p[k][2] - t[2]];
        const n = tr.n[k];
        pos[v * 3] = p[0]; pos[v * 3 + 1] = p[1]; pos[v * 3 + 2] = p[2];
        nor[v * 3] = n[0]; nor[v * 3 + 1] = n[1]; nor[v * 3 + 2] = n[2];
        idx[v] = v;
        for (let c = 0; c < 3; c++) { if (p[c] < mn[c]) mn[c] = p[c]; if (p[c] > mx[c]) mx[c] = p[c]; }
      }
    });
    const aPos = json.accessors.length;
    json.accessors.push({ bufferView: pushView(Buffer.from(pos.buffer), 34962), componentType: 5126, count: nV, type: "VEC3", min: mn, max: mx });
    const aNor = json.accessors.length;
    json.accessors.push({ bufferView: pushView(Buffer.from(nor.buffer), 34962), componentType: 5126, count: nV, type: "VEC3" });
    const aIdx = json.accessors.length;
    json.accessors.push({ bufferView: pushView(Buffer.from(idx.buffer), 34963), componentType: 5125, count: nV, type: "SCALAR", min: [0], max: [nV - 1] });
    const prim0 = m.primitives[0];
    json.meshes[mi].primitives = [{ ...prim0, attributes: { ...prim0.attributes, POSITION: aPos, NORMAL: aNor }, indices: aIdx }];
  }
  const bin = Buffer.concat(chunks);
  json.buffers[0].byteLength = bin.length;
  return writeGLB({ json, bin });
}
const newGlb = buildAssembledGlb();
// releer en memoria para confirmar que parsea (se escribe al final, con el resto)
const reread = parseGLB(newGlb);
if (reread.json.meshes.length !== oj.meshes.length) throw new Error("GLB reescrito corrupto");
console.log(`GLB validado en memoria: ${(newGlb.length / 1024).toFixed(1)} KiB, ${reread.json.meshes.length} mallas`);

// ---------- Manifest (parche de texto: conserva formato) ----------
const localBBox = (name) => {
  const nd = pieces[name].node, t = nd.translation ?? [0, 0, 0];
  const pts = pieces[name].tris.flatMap((tr) => tr.p).map(([x, y, z]) => [x - t[0], y - t[1], z - t[2]]);
  const mn = [0, 1, 2].map((c) => Math.min(...pts.map((p) => p[c])));
  const mx = [0, 1, 2].map((c) => Math.max(...pts.map((p) => p[c])));
  return { min: mn.map((v) => +v.toFixed(4)), max: mx.map((v) => +v.toFixed(4)) };
};
const num = (v) => (Number.isInteger(v) ? String(v) : String(+v.toFixed(4)));
const arrBlock = (field, vals) => `   "${field}": [\n${vals.map((v) => `    ${num(v)}`).join(",\n")}\n   ]`;
let manText = gitShowText(`${DIR}/manifest.json`);
const totalNew = after.total;
for (const name of ["cuerpo", "guardamanos_canon"]) {
  const i = manText.indexOf(`  "${name}": {`);
  if (i < 0) throw new Error("pieza no hallada en manifest: " + name);
  const end = manText.indexOf("\n  }", i);
  if (end < 0) throw new Error("cierre de pieza no hallado: " + name);
  let blk = manText.slice(i, end);
  const n = pieces[name].tris.length;
  if (!/"triangulos": \d+/.test(blk)) throw new Error("triangulos no hallado: " + name);
  blk = blk.replace(/"triangulos": \d+/, `"triangulos": ${n}`);
  const b = localBBox(name);
  if (/"bbox_local_min": \[[\s\S]*?\n   \]/.test(blk)) {
    blk = blk.replace(/   "bbox_local_min": \[[\s\S]*?\n   \]/, arrBlock("bbox_local_min", b.min));
    blk = blk.replace(/   "bbox_local_max": \[[\s\S]*?\n   \]/, arrBlock("bbox_local_max", b.max));
  } else console.log(`  (manifest ${name}: sin bbox_local, se deja igual)`);
  manText = manText.slice(0, i) + blk + manText.slice(end);
}
manText = manText.replace(/"triangulos_total": \d+/, `"triangulos_total": ${totalNew}`);
// largo/alto solo si cambian de verdad (>0,5 mm)
{
  const largoNew = +(after.bb[0][1] - after.bb[0][0]).toFixed(4);
  const altoNew = +(after.bb[1][1] - after.bb[1][0]).toFixed(4);
  const mL = /"largo_m": ([\d.]+)/.exec(manText), mH = /"alto_m": ([\d.]+)/.exec(manText);
  if (mL && Math.abs(+mL[1] - largoNew) > 0.0005) { manText = manText.replace(/"largo_m": [\d.]+/, `"largo_m": ${largoNew}`); console.log(`  manifest largo_m -> ${largoNew}`); }
  if (mH && Math.abs(+mH[1] - altoNew) > 0.0005) { manText = manText.replace(/"alto_m": [\d.]+/, `"alto_m": ${altoNew}`); console.log(`  manifest alto_m -> ${altoNew}`); }
}
JSON.parse(manText);
// (escritura al final, con el resto)

// ---------- Catálogo (solo la entrada shotgun_1) ----------
let catText = gitShowText(CAT);
const i0 = catText.indexOf('"nombre": "shotgun_1"');
if (i0 < 0) throw new Error("entrada shotgun_1 no hallada en catálogo");
const i1 = catText.indexOf('"nombre":', i0 + 10);
const end = i1 < 0 ? catText.length : i1;
let entry = catText.slice(i0, end);
entry = entry.replace(/"triangulos_total":\s*\d+/, `"triangulos_total": ${totalNew}`);
for (const pname of ["guardamanos_canon", "cuerpo"]) {
  const pi = entry.indexOf(`"${pname}"`);
  if (pi < 0) { console.log(`  (catálogo: sin pieza ${pname})`); continue; }
  const m = /"triangulos":\s*\d+/.exec(entry.slice(pi));
  if (!m) { console.log(`  (catálogo: sin triangulos de ${pname})`); continue; }
  const at = pi + m.index;
  entry = entry.slice(0, at) + `"triangulos": ${pieces[pname].tris.length}` + entry.slice(at + m[0].length);
}
catText = catText.slice(0, i0) + entry + catText.slice(end);
JSON.parse(catText);

// ---------- Escritura final (GLB + manifest + catálogo, solo si todo validó) ----------
writeFileSync(path.join(ROOT, GLB), newGlb);
writeFileSync(path.join(ROOT, DIR, "manifest.json"), manText);
writeFileSync(path.join(ROOT, CAT), catText);
console.log(`escrito: ${GLB}, ${DIR}/manifest.json, ${CAT}`);
console.log(`manifest y catálogo parcheados: triangulos_total=${totalNew}, cuerpo=${pieces.cuerpo.tris.length}, guardamanos_canon=${pieces.guardamanos_canon.tris.length}`);
console.log(`bbox local cuerpo ${JSON.stringify(localBBox("cuerpo"))}`);
console.log(`bbox local guardamanos_canon ${JSON.stringify(localBBox("guardamanos_canon"))}`);
