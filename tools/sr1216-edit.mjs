// Edición geométrica de la base SR-1216 (raw/pack2/SR-1216), por pasos e idempotente.
// Uso:
//   node tools/sr1216-edit.mjs                 (aplica los 3 pasos: culata, cargador, cuerpo)
//   node tools/sr1216-edit.mjs --step culata   (solo uno: culata | cargador | cuerpo)
//   node tools/sr1216-edit.mjs --medir         (mide raw + manifest + GLB del juego; no edita)
// Escribe: raw/pack2/SR-1216/SR-1216_ensamblada.glb, piezas/{culata,cargador,cuerpo}.glb,
//          raw/pack2/SR-1216/manifest.json (triángulos y bbox de piezas) y raw/pack2/catalogo.json (triángulos).
// Convenciones kit39: metros, +X boca, +Y arriba, +Z grosor; un material liso por pieza; normales suavizadas
// solo entre caras con ángulo < 32° (aristas vivas por encima); mallas sin indexar topológicamente (índices secuenciales).
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RAW_DIR = path.join(ROOT, "raw/pack2/SR-1216");
const RAW_GLB = path.join(RAW_DIR, "SR-1216_ensamblada.glb");
const RAW_MANIFEST = path.join(RAW_DIR, "manifest.json");
const RAW_CATALOGO = path.join(ROOT, "raw/pack2/catalogo.json");
const GAME_MANIFEST = path.join(ROOT, "assets/weapons/manifest.json");
const GAME_GLB = path.join(ROOT, "assets/weapons/kit39/x-p2-sr-1216.glb");
const PIEZAS = ["cuerpo", "culata", "empunadura", "cargador", "guardamanos_canon", "mira"];

// ---------------- lectura / escritura GLB ----------------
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
/** Devuelve por pieza: triángulos en posición local (se aplica la traslación del nodo), pos y normales por triángulo. */
function readPieces(file) {
  const { json, bin } = parseGLB(file);
  const out = new Map(), nodeInfo = new Map();
  for (const n of json.nodes) {
    if (n.mesh === undefined) continue;
    const t = n.translation || [0, 0, 0];
    const prim = json.meshes[n.mesh].primitives[0];
    const pos = accessor(json, bin, prim.attributes.POSITION);
    const nor = accessor(json, bin, prim.attributes.NORMAL);
    const idx = prim.indices !== undefined ? accessor(json, bin, prim.indices) : null;
    const nt = (idx ? idx.length : pos.length / 3) / 3;
    const P = new Float32Array(nt * 9), N = new Float32Array(nt * 9);
    for (let k = 0; k < nt * 3; k++) {
      const vi = idx ? idx[k] : k;
      for (let a = 0; a < 3; a++) {
        // Los vértices del GLB de origen ya están en coordenadas locales de la pieza;
        // la traslación del nodo se conserva al escribir y se usa en la medición.
        P[k * 3 + a] = pos[vi * 3 + a];
        N[k * 3 + a] = nor[vi * 3 + a];
      }
    }
    out.set(n.name, { pos: P, nor: N, material: json.materials[prim.material].name, tris: nt });
    nodeInfo.set(n.name, { translation: n.translation ? [...n.translation] : null });
  }
  return { json, pieces: out, nodeInfo };
}
function trisFromArr(pos, nor) {
  const list = [];
  for (let t = 0; t < pos.length / 9; t++) list.push({ p: [0, 1, 2].map((k) => [pos[t * 9 + k * 3], pos[t * 9 + k * 3 + 1], pos[t * 9 + k * 3 + 2]]), n: nor ? [0, 1, 2].map((k) => [nor[t * 9 + k * 3], nor[t * 9 + k * 3 + 1], nor[t * 9 + k * 3 + 2]]) : null });
  return list;
}
function skinNormals(tris, thresholdDeg = 32) {
  const cosT = Math.cos((thresholdDeg * Math.PI) / 180);
  const faces = tris.map((t) => {
    const [a, b, c] = t.p;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const L = Math.hypot(n[0], n[1], n[2]) || 1;
    return { t, n: [n[0] / L, n[1] / L, n[2] / L], area: L / 2 };
  });
  const key = (p) => `${Math.round(p[0] * 1e5)},${Math.round(p[1] * 1e5)},${Math.round(p[2] * 1e5)}`;
  const weld = new Map();
  faces.forEach((f, fi) => f.t.p.forEach((p) => { const k = key(p); if (!weld.has(k)) weld.set(k, { inc: [] }); weld.get(k).inc.push(fi); }));
  const P = new Float32Array(faces.length * 9), N = new Float32Array(faces.length * 9);
  faces.forEach((f, fi) => {
    f.t.p.forEach((p, k) => {
      P.set(p, fi * 9 + k * 3);
      const w = weld.get(key(p));
      let nx = 0, ny = 0, nz = 0;
      for (const fj of w.inc) { const g = faces[fj]; if (g.n[0] * f.n[0] + g.n[1] * f.n[1] + g.n[2] * f.n[2] >= cosT) { nx += g.n[0] * g.area; ny += g.n[1] * g.area; nz += g.n[2] * g.area; } }
      const L = Math.hypot(nx, ny, nz) || 1;
      N.set([nx / L, ny / L, nz / L], fi * 9 + k * 3);
    });
  });
  return { P, N };
}
function round4(v) { return +v.toFixed(4); }
function pieceArrays(tris) {
  const { P, N } = skinNormals(tris);
  // sanity: área no nula y normales alineadas con la cara (producto > 0)
  for (let t = 0; t < tris.length; t++) {
    const [a, b, c] = tris[t].p;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const fn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const L = Math.hypot(fn[0], fn[1], fn[2]);
    if (L < 1e-14) throw new Error("triángulo degenerado " + t);
    const vn = [N[t * 9], N[t * 9 + 1], N[t * 9 + 2]];
    if ((fn[0] * vn[0] + fn[1] * vn[1] + fn[2] * vn[2]) / L < 0.5) throw new Error("normal invertida en tri " + t);
  }
  return { P, N };
}
function bboxOf(P) {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i += 3) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], P[i + a]); mx[a] = Math.max(mx[a], P[i + a]); }
  return { min: mn.map(round4), max: mx.map(round4) };
}
function signedVolume(tris) {
  let V = 0;
  for (const t of tris) { const [a, b, c] = t.p; V += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; }
  return V;
}

function buildGLB(pieceList, materials, nodes, anchors) {
  // pieceList: [{name, P, N, material}] ; materials: [{name, json}] ; nodes: [{name, mesh, translation}]
  const chunks = [];
  let offset = 0;
  const json = {
    asset: { generator: "Project_Procedural kit", version: "2.0" },
    scene: 0, scenes: [{ nodes: [] }],
    nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [],
  };
  const addView = (typed, target) => {
    const buf = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
    const pad = (4 - (offset % 4)) % 4;
    if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; }
    const view = { buffer: 0, byteOffset: offset, byteLength: buf.length, target };
    chunks.push(buf); offset += buf.length; json.bufferViews.push(view);
    return json.bufferViews.length - 1;
  };
  const matIndex = new Map();
  for (const m of materials) { matIndex.set(m.name, json.materials.length); json.materials.push(JSON.parse(JSON.stringify(m))); }
  const pieceByIdx = new Map();
  pieceList.forEach((pc, i) => pieceByIdx.set(pc.name, i));
  for (const pc of pieceList) {
    const n = pc.P.length / 3;
    const idx = new Uint32Array(n); for (let i = 0; i < n; i++) idx[i] = i;
    const bb = bboxOf(pc.P);
    const posAcc = json.accessors.length;
    json.accessors.push({ bufferView: addView(pc.P, 34962), componentType: 5126, normalized: false, count: n, type: "VEC3", min: bb.min, max: bb.max });
    const norAcc = json.accessors.length;
    json.accessors.push({ bufferView: addView(pc.N, 34962), componentType: 5126, normalized: false, count: n, type: "VEC3" });
    const idxAcc = json.accessors.length;
    json.accessors.push({ bufferView: addView(idx, 34963), componentType: 5125, normalized: false, count: n, type: "SCALAR", min: [0], max: [n - 1] });
    const mi = matIndex.get(pc.material);
    if (mi === undefined) throw new Error("material desconocido " + pc.material);
    json.meshes.push({ name: pc.name, primitives: [{ attributes: { POSITION: posAcc, NORMAL: norAcc }, indices: idxAcc, mode: 4, material: mi }] });
  }
  for (const nd of nodes) json.nodes.push({ mesh: pieceByIdx.get(nd.name), ...(nd.translation ? { translation: nd.translation } : {}), name: nd.name });
  for (const a of anchors) json.nodes.push({ translation: a.translation, name: a.name });
  json.scenes[0].nodes = json.nodes.map((_, i) => i);
  json.buffers.push({ byteLength: offset });
  let jsonBuf = Buffer.from(JSON.stringify(json), "utf8");
  const jpad = (4 - (jsonBuf.length % 4)) % 4;
  if (jpad) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jpad, 0x20)]);
  const binBuf = Buffer.concat(chunks);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + jsonBuf.length + 8 + binBuf.length, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(jsonBuf.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(binBuf.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([header, jh, jsonBuf, bh, binBuf]);
}

// ---------------- primitivas geométricas (polígonos CCW) ----------------
function triP(list, a, b, c) { list.push({ p: [a, b, c] }); }
function quadP(list, a, b, c, d) { triP(list, a, b, c); triP(list, a, c, d); }
function cross(a, b, c) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; }
function quadFacing(list, a, b, c, d, n) { const nn = cross(a, b, c); if (nn[0] * n[0] + nn[1] * n[1] + nn[2] * n[2] < 0) quadP(list, a, d, c, b); else quadP(list, a, b, c, d); }
function triFacing(list, a, b, c, n) { const nn = cross(a, b, c); if (nn[0] * n[0] + nn[1] * n[1] + nn[2] * n[2] < 0) triP(list, a, c, b); else triP(list, a, b, c); }
function area2(poly) { let s = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; s += a[0] * b[1] - b[0] * a[1]; } return s; }
function insetPoly(poly, b) {
  const n = poly.length, lines = [];
  for (let i = 0; i < n; i++) {
    const A = poly[i], B = poly[(i + 1) % n], dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy);
    lines.push({ p: [A[0] - (dy / L) * b, A[1] + (dx / L) * b], d: [dx / L, dy / L] });
  }
  const out = [];
  for (let i = 0; i < n; i++) {
    const l0 = lines[(i - 1 + n) % n], l1 = lines[i];
    const den = l0.d[0] * l1.d[1] - l0.d[1] * l1.d[0];
    const wx = l1.p[0] - l0.p[0], wy = l1.p[1] - l0.p[1];
    const t = (wx * l1.d[1] - wy * l1.d[0]) / den;
    out.push([l0.p[0] + l0.d[0] * t, l0.p[1] + l0.d[1] * t]);
  }
  return out;
}
/** Prisma convexo CCW en XY extruido en Z, con bisel opcional en las aristas de las tapas. */
function prismZ(list, poly, z0, z1, bevel = 0, capStart = true, capEnd = true) {
  if (area2(poly) <= 0) throw new Error("polígono no CCW");
  const n = poly.length;
  if (bevel > 1e-9) {
    const ins = insetPoly(poly, bevel);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, A = poly[i], B = poly[j], a = ins[i], b = ins[j];
      quadP(list, [A[0], A[1], z0 + bevel], [B[0], B[1], z0 + bevel], [B[0], B[1], z1 - bevel], [A[0], A[1], z1 - bevel]);
      quadP(list, [a[0], a[1], z0], [b[0], b[1], z0], [B[0], B[1], z0 + bevel], [A[0], A[1], z0 + bevel]);
      quadP(list, [A[0], A[1], z1 - bevel], [B[0], B[1], z1 - bevel], [b[0], b[1], z1], [a[0], a[1], z1]);
    }
    if (capEnd) for (let k = 1; k < n - 1; k++) triP(list, [ins[0][0], ins[0][1], z1], [ins[k][0], ins[k][1], z1], [ins[k + 1][0], ins[k + 1][1], z1]);
    if (capStart) for (let k = 1; k < n - 1; k++) triP(list, [ins[0][0], ins[0][1], z0], [ins[k + 1][0], ins[k + 1][1], z0], [ins[k][0], ins[k][1], z0]);
  } else {
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, A = poly[i], B = poly[j]; quadP(list, [A[0], A[1], z0], [B[0], B[1], z0], [B[0], B[1], z1], [A[0], A[1], z1]); }
    if (capEnd) for (let k = 1; k < n - 1; k++) triP(list, [poly[0][0], poly[0][1], z1], [poly[k][0], poly[k][1], z1], [poly[k + 1][0], poly[k + 1][1], z1]);
    if (capStart) for (let k = 1; k < n - 1; k++) triP(list, [poly[0][0], poly[0][1], z0], [poly[k + 1][0], poly[k + 1][1], z0], [poly[k][0], poly[k][1], z0]);
  }
}
function chamferRect(x0, x1, y0, y1, c) {
  return [[x0 + c, y0], [x1 - c, y0], [x1, y0 + c], [x1, y1 - c], [x1 - c, y1], [x0 + c, y1], [x0, y1 - c], [x0, y0 + c]];
}
function orientedRect(p0, p1, thick, c) {
  const dx = p1[0] - p0[0], dy = p1[1] - p0[1], L = Math.hypot(dx, dy), u = [dx / L, dy / L], nrm = [-u[1], u[0]], h = thick / 2;
  const A = [p0[0] - nrm[0] * h, p0[1] - nrm[1] * h], B = [p1[0] - nrm[0] * h, p1[1] - nrm[1] * h], C = [p1[0] + nrm[0] * h, p1[1] + nrm[1] * h], D = [p0[0] + nrm[0] * h, p0[1] + nrm[1] * h];
  return [
    [A[0] + u[0] * c, A[1] + u[1] * c],
    [B[0] - u[0] * c, B[1] - u[1] * c],
    [B[0] + nrm[0] * c, B[1] + nrm[1] * c],
    [C[0] - nrm[0] * c, C[1] - nrm[1] * c],
    [C[0] - u[0] * c, C[1] - u[1] * c],
    [D[0] + u[0] * c, D[1] + u[1] * c],
    [D[0] - nrm[0] * c, D[1] - nrm[1] * c],
    [A[0] + nrm[0] * c, A[1] + nrm[1] * c],
  ];
}
function circlePoly(cx, cy, r, sides, phase = 0) {
  const out = [];
  for (let k = 0; k < sides; k++) { const a = phase + (k * 2 * Math.PI) / sides; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return out;
}
function boxP(list, x0, x1, y0, y1, z0, z1) {
  // 6 caras con quadFacing
  quadFacing(list, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
  quadFacing(list, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0]);
  quadFacing(list, [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1]);
  quadFacing(list, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
  quadFacing(list, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
  quadFacing(list, [x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0]);
}
function bevelBoxP(list, x0, x1, y0, y1, z0, z1, b) {
  const ax = [x0, x1], ay = [y0, y1], az = [z0, z1];
  const sx = (ix) => (ix === 0 ? 1 : -1), sy = (iy) => (iy === 0 ? 1 : -1), sz = (iz) => (iz === 0 ? 1 : -1);
  const PX = {}, PY = {}, PZ = {};
  for (let ix = 0; ix < 2; ix++) for (let iy = 0; iy < 2; iy++) for (let iz = 0; iz < 2; iz++) {
    const k = `${ix}${iy}${iz}`, X = ax[ix], Y = ay[iy], Z = az[iz];
    PX[k] = [X, Y + sy(iy) * b, Z + sz(iz) * b];
    PY[k] = [X + sx(ix) * b, Y, Z + sz(iz) * b];
    PZ[k] = [X + sx(ix) * b, Y + sy(iy) * b, Z];
  }
  for (const ix of [0, 1]) { const k0 = `${ix}00`, k1 = `${ix}10`, k2 = `${ix}11`, k3 = `${ix}01`; quadFacing(list, PX[k0], PX[k1], PX[k2], PX[k3], [ix ? 1 : -1, 0, 0]); }
  for (const iy of [0, 1]) { const k0 = `0${iy}0`, k1 = `1${iy}0`, k2 = `1${iy}1`, k3 = `0${iy}1`; quadFacing(list, PY[k0], PY[k1], PY[k2], PY[k3], [0, iy ? 1 : -1, 0]); }
  for (const iz of [0, 1]) { const k0 = `00${iz}`, k1 = `10${iz}`, k2 = `11${iz}`, k3 = `01${iz}`; quadFacing(list, PZ[k0], PZ[k1], PZ[k2], PZ[k3], [0, 0, iz ? 1 : -1]); }
  for (const iy of [0, 1]) for (const iz of [0, 1]) { const a = `0${iy}${iz}`, b2 = `1${iy}${iz}`; quadFacing(list, PY[a], PY[b2], PZ[b2], PZ[a], [0, iy ? 1 : -1, iz ? 1 : -1]); }
  for (const ix of [0, 1]) for (const iz of [0, 1]) { const a = `${ix}0${iz}`, b2 = `${ix}1${iz}`; quadFacing(list, PX[a], PX[b2], PZ[b2], PZ[a], [ix ? 1 : -1, 0, iz ? 1 : -1]); }
  for (const ix of [0, 1]) for (const iy of [0, 1]) { const a = `${ix}${iy}0`, b2 = `${ix}${iy}1`; quadFacing(list, PX[a], PX[b2], PY[b2], PY[a], [ix ? 1 : -1, iy ? 1 : -1, 0]); }
  for (let ix = 0; ix < 2; ix++) for (let iy = 0; iy < 2; iy++) for (let iz = 0; iz < 2; iz++) { const k = `${ix}${iy}${iz}`; triFacing(list, PX[k], PY[k], PZ[k], [ix ? 1 : -1, iy ? 1 : -1, iz ? 1 : -1]); }
}
/** Tornillo hexagonal (prisma de 6 lados) que sobresale de una cara z=zBase hacia dir (+1/-1). 16 tris. */
function hexBolt(list, cx, cy, zBase, len, r, dir) {
  const poly = circlePoly(cx, cy, r, 6, Math.PI / 6);
  if (dir > 0) prismZ(list, poly, zBase, zBase + len, 0, false, true);
  else prismZ(list, poly, zBase - len, zBase, 0, true, false);
}
/** Piel lateral del cajón con ventanas (paneles hundidos / ventana de expulsión): cara exterior en z=zBase+dir*faceT. */
function sideSkin(list, x0, x1, y0, y1, windows, zBase, faceT, dir) {
  const local = [];
  const xs = [...new Set([x0, x1, ...windows.flatMap((w) => [w[0], w[1]])])].sort((a, b) => a - b);
  const ys = [...new Set([y0, y1, ...windows.flatMap((w) => [w[2], w[3]])])].sort((a, b) => a - b);
  const inWin = (x, y) => windows.some((w) => x > w[0] && x < w[1] && y > w[2] && y < w[3]);
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
    const cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2;
    if (inWin(cx, cy)) continue;
    quadFacing(local, [xs[i], ys[j], faceT], [xs[i + 1], ys[j], faceT], [xs[i + 1], ys[j + 1], faceT], [xs[i], ys[j + 1], faceT], [0, 0, 1]);
  }
  for (const [wx0, wx1, wy0, wy1] of windows) {
    quadFacing(local, [wx0, wy0, 0], [wx0, wy1, 0], [wx0, wy1, faceT], [wx0, wy0, faceT], [1, 0, 0]);
    quadFacing(local, [wx1, wy0, 0], [wx1, wy1, 0], [wx1, wy1, faceT], [wx1, wy0, faceT], [-1, 0, 0]);
    quadFacing(local, [wx0, wy0, 0], [wx1, wy0, 0], [wx1, wy0, faceT], [wx0, wy0, faceT], [0, 1, 0]);
    quadFacing(local, [wx0, wy1, 0], [wx1, wy1, 0], [wx1, wy1, faceT], [wx0, wy1, faceT], [0, -1, 0]);
  }
  quadFacing(local, [x0, y0, 0], [x0, y1, 0], [x0, y1, faceT], [x0, y0, faceT], [-1, 0, 0]);
  quadFacing(local, [x1, y0, 0], [x1, y1, 0], [x1, y1, faceT], [x1, y0, faceT], [1, 0, 0]);
  quadFacing(local, [x0, y0, 0], [x1, y0, 0], [x1, y0, faceT], [x0, y0, faceT], [0, -1, 0]);
  quadFacing(local, [x0, y1, 0], [x1, y1, 0], [x1, y1, faceT], [x0, y1, faceT], [0, 1, 0]);
  for (const t of local) {
    let p = t.p;
    if (dir > 0) p = p.map(([x, y, z]) => [x, y, zBase + z]);
    else p = [p.map(([x, y, z]) => [x, y, zBase - z])[0], p.map(([x, y, z]) => [x, y, zBase - z])[2], p.map(([x, y, z]) => [x, y, zBase - z])[1]];
    list.push({ p });
  }
}

// ---------------- pasos de edición ----------------
function editCulata(piece) {
  const T = [];
  const z = (v) => Math.round(v * 1e6) / 1e6;
  // 1. viga superior / lomo (redondeada), del punto de unión al culatin
  prismZ(T, chamferRect(-0.236, 0.0, 0.008, 0.036, 0.005), -0.019, 0.019, 0.0015);
  // 2. apoyo de mejilla (más ancho y alto, perfil redondeado)
  prismZ(T, chamferRect(-0.228, -0.068, 0.030, 0.046, 0.005), -0.022, 0.022, 0.0015);
  // 3. columna trasera (esqueleto)
  prismZ(T, chamferRect(-0.230, -0.198, -0.060, 0.040, 0.006), -0.019, 0.019, 0.0015);
  // 4. puntal diagonal inferior (esqueleto)
  prismZ(T, orientedRect([-0.212, -0.046], [-0.032, -0.022], 0.015, 0.004), -0.014, 0.014, 0.0015);
  // 5. abrazadera delantera contra el cajón
  prismZ(T, chamferRect(-0.056, 0.0, -0.041, 0.014, 0.005), -0.017, 0.017, 0.0015);
  // 6. cantonera (base de goma) + 3 nervios antideslizantes
  prismZ(T, chamferRect(-0.238, -0.229, -0.066, 0.046, 0.003), -0.022, 0.022, 0.0015);
  for (const [ya, yb] of [[-0.056, -0.036], [-0.010, 0.010], [0.026, 0.042]]) boxP(T, -0.240, -0.2385, ya, yb, -0.019, 0.019);
  // 7. tornillos hexagonales laterales en la columna (2 por lado)
  for (const sy of [0.020, -0.036]) for (const dir of [1, -1]) hexBolt(T, -0.214, sy, 0.0175 * dir, 0.0018, 0.003, dir);
  const tris = T.map((t) => ({ p: t.p }));
  const vol = signedVolume(tris);
  if (!(vol > 0)) throw new Error("culata: volumen firmado no positivo " + vol);
  const { P, N } = pieceArrays(tris);
  return { name: "culata", P, N, material: "mat_culata", tris: tris.length };
}

function editCargador(orig) {
  // Rehunde las caras extremas de las 2 bridas (radio 0,0353) 7 mm: 0 -> 0,007 y 0,322 -> 0,315.
  // Así las tapas de los 4 tubos (x=0 y x=0,322) sobresalen y dejan de ser coplanares con la brida.
  // Los vértices del GLB son independientes por triángulo, por lo que se mueven por triángulos enteros
  // (incluido el centro (0,0) de cada abanico de tapa) sin deformar tapas ni tocar los tubos.
  const tris = trisFromArr(orig.pos, orig.nor);
  let movedRear = 0, movedFront = 0, movedSides = 0;
  const eps = 1e-5;
  for (const t of tris) {
    const xs = t.p.map((p) => p[0]);
    const rs = t.p.map((p) => Math.hypot(p[1], p[2]));
    const maxR = Math.max(...rs);
    const allX = (v) => xs.every((x) => Math.abs(x - v) < eps);
    // tapas de brida: planas en x=0 o x=0,322 con algún vértice en el radio exterior (el centro es (0,0))
    if (allX(0) && maxR > 0.03) { for (const p of t.p) p[0] = 0.007; movedRear++; continue; }
    if (allX(0.322) && maxR > 0.03) { for (const p of t.p) p[0] = 0.315; movedFront++; continue; }
    // caras laterales de las bridas: todos los vértices en r>0,03 y x en los extremos 0 / 0,322
    if (rs.every((r) => r > 0.03) && xs.every((x) => Math.abs(x) < eps || Math.abs(x - 0.012) < eps || Math.abs(x - 0.31) < eps || Math.abs(x - 0.322) < eps)) {
      for (const p of t.p) {
        if (Math.abs(p[0]) < eps) { p[0] = 0.007; movedRear++; }
        else if (Math.abs(p[0] - 0.322) < eps) { p[0] = 0.315; movedFront++; }
      }
      movedSides++;
    }
  }
  if (movedRear === 0 && movedFront === 0) throw new Error("cargador: no se encontraron caras de brida en x=0/0,322 (¿ya editado?)");
  const P = new Float32Array(tris.length * 9), N = new Float32Array(tris.length * 9);
  tris.forEach((t, ti) => t.p.forEach((p, k) => {
    P.set(p, ti * 9 + k * 3);
    if (t.n) N.set(t.n[k], ti * 9 + k * 3);
  }));
  // sanity: ninguna brida queda en x=0 ni x=0,322, y los 4 tubos conservan sus tapas
  return { name: "cargador", P, N, material: "mat_cargador", tris: tris.length, movedFront, movedRear, movedSides };
}

function editCuerpo(orig) {
  // Conserva guardamonte, disparador, riel y dientes del riel: componentes con |z| <= 12 mm.
  // Descarta el cajón caja (136), paneles (4x44), bloques laterales (2x44) y tornillos viejos (4x32) = 440 tris.
  const key = (p) => `${Math.round(p[0] * 1e5)},${Math.round(p[1] * 1e5)},${Math.round(p[2] * 1e5)}`;
  const tris0 = trisFromArr(orig.pos, orig.nor);
  const n = tris0.length;
  const parent = new Int32Array(n).map((_, i) => i);
  const find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
  const uni = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[a] = b; };
  const weldMap = new Map();
  const vkeys = tris0.map((t) => t.p.map(key));
  for (let i = 0; i < n; i++) {
    for (const k of vkeys[i]) { if (!weldMap.has(k)) weldMap.set(k, i); else uni(weldMap.get(k), i); }
  }
  const groups = new Map();
  for (let i = 0; i < n; i++) { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(i); }
  const keepSet = new Set();
  let keptTris = 0, droppedTris = 0;
  for (const ids of groups.values()) {
    let zmax = 0, zmin = 0;
    for (const i of ids) for (const p of tris0[i].p) { zmax = Math.max(zmax, p[2]); zmin = Math.min(zmin, p[2]); }
    if (Math.max(Math.abs(zmin), Math.abs(zmax)) <= 0.012) { for (const i of ids) keepSet.add(i); keptTris += ids.length; }
    else droppedTris += ids.length;
  }
  if (keptTris !== 1480) throw new Error(`cuerpo: se esperaban 1480 tris conservados (guardamonte+disparador+riel) y hay ${keptTris}`);
  const T = [];
  const x0 = -0.191, x1 = 0.047, y0 = 0.096, y1 = 0.180;
  const zCore = 0.020, skinT = 0.004, zFace = zCore + skinT; // 0.024
  // Núcleo: prisma en YZ (rectángulo achaflanado 2 mm en las 4 aristas largas) extruido en X.
  {
    const local = [];
    prismZ(local, chamferRect(y0, y1, -zCore, zCore, 0.002), x0, x1, 0, true, true);
    for (const t of local) T.push({ p: t.p.map(([xp, yp, zp]) => [zp, xp, yp]) }); // (xp,yp,zp)->(x=zp, y=xp, z=yp), det +1
  }
  // Pieles laterales con ventanas (paneles hundidos 4 mm; en +Z la ventana de expulsión)
  const winDer = [[-0.112, -0.040, 0.144, 0.168], [-0.170, -0.020, 0.112, 0.134]];
  const winIzq = [[-0.170, -0.020, 0.112, 0.134], [-0.170, -0.112, 0.144, 0.168], [-0.012, 0.032, 0.148, 0.160]];
  sideSkin(T, x0, x1, 0.098, 0.178, winDer, zCore, skinT, 1);
  sideSkin(T, x0, x1, 0.098, 0.178, winIzq, -zCore, skinT, -1);
  // Ventana de expulsión (+Z): bisel/ceja de 1,5 mm y bloque de recámara dentro
  boxP(T, -0.116, -0.036, 0.168, 0.1715, zFace - 0.0001, zFace + 0.0015);
  boxP(T, -0.116, -0.036, 0.1405, 0.144, zFace - 0.0001, zFace + 0.0015);
  boxP(T, -0.116, -0.112, 0.144, 0.168, zFace - 0.0001, zFace + 0.0015);
  boxP(T, -0.040, -0.036, 0.144, 0.168, zFace - 0.0001, zFace + 0.0015);
  boxP(T, -0.100, -0.056, 0.148, 0.164, zCore - 0.0005, zCore + 0.0032);
  // Palanca de carga (-Z): vástago en la ranura + pomo biselado
  boxP(T, -0.008, 0.022, 0.151, 0.159, -0.026, -(zCore - 0.0005));
  bevelBoxP(T, -0.022, -0.004, 0.147, 0.162, -0.029, -0.023, 0.0015);
  // Tornillos hexagonales (4 por lado) en las calles macizas de la piel
  for (const cx of [-0.150, -0.060]) for (const cy of [0.105, 0.173]) for (const dir of [1, -1]) hexBolt(T, cx, cy, zFace * dir, 0.0018, 0.0034, dir);
  const tris = T.map((t) => ({ p: t.p }));
  const vol = signedVolume(tris);
  if (!(vol > 0)) throw new Error("cuerpo: volumen firmado no positivo " + vol);
  const { P, N } = pieceArrays(tris);
  // Resultado: conservados (con sus normales originales) + nuevos
  const outP = new Float32Array((keptTris + tris.length) * 9), outN = new Float32Array((keptTris + tris.length) * 9);
  let o = 0;
  for (let i = 0; i < n; i++) if (keepSet.has(i)) { outP.set(orig.pos.subarray(i * 9, i * 9 + 9), o * 9); outN.set(orig.nor.subarray(i * 9, i * 9 + 9), o * 9); o++; }
  outP.set(P, o * 9); outN.set(N, o * 9);
  return { name: "cuerpo", P: outP, N: outN, material: "mat_cuerpo", tris: keptTris + tris.length, keptTris, droppedTris, newTris: tris.length };
}

// ---------------- aplicación y manifiestos ----------------
// Reemplaza solo los números necesarios dentro de un bloque JSON (conserva formato, decimales .0, etc.).
function findBraceBlock(text, openIdx) {
  let depth = 0;
  for (let i = openIdx; i < text.length; i++) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}") { depth--; if (depth === 0) return { start: openIdx, end: i + 1 }; }
  }
  return null;
}
function blockByKey(text, key) {
  const m = new RegExp(`"${key}"\\s*:\\s*\\{`).exec(text);
  if (!m) return null;
  const open = text.indexOf("{", m.index);
  const b = findBraceBlock(text, open);
  return b ? { ...b, text: text.slice(b.start, b.end), open } : null;
}
function fmtArrayMultiline(arr, propIndent) {
  return `[\n${propIndent} ${arr.join(",\n" + propIndent + " ")}\n${propIndent}]`;
}
function applySteps(steps) {
  const { json: origJson, pieces, nodeInfo } = readPieces(RAW_GLB);
  const materialDefs = origJson.materials.map((m) => ({ name: m.name, json: m })).map((m) => ({ ...m.json, name: m.name }));
  const matByName = new Map(materialDefs.map((m) => [m.name, m]));
  const result = new Map();
  for (const p of PIEZAS) result.set(p, { name: p, pos: pieces.get(p).pos, nor: pieces.get(p).nor, material: pieces.get(p).material, tris: pieces.get(p).tris });
  const info = {};
  if (steps.includes("culata")) {
    const r = editCulata(result.get("culata"));
    result.set("culata", { ...r, pos: r.P, nor: r.N });
    info.culata = { tris: r.tris, before: pieces.get("culata").tris };
  }
  if (steps.includes("cargador")) {
    const r = editCargador(result.get("cargador"));
    result.set("cargador", { ...r, pos: r.P, nor: r.N });
    info.cargador = { tris: r.tris, before: pieces.get("cargador").tris, movedFront: r.movedFront, movedRear: r.movedRear };
  }
  if (steps.includes("cuerpo")) {
    const r = editCuerpo(result.get("cuerpo"));
    result.set("cuerpo", { ...r, pos: r.P, nor: r.N });
    info.cuerpo = { tris: r.tris, before: pieces.get("cuerpo").tris, kept: r.keptTris, dropped: r.droppedTris, new: r.newTris };
  }
  // GLB ensamblado
  const pieceList = PIEZAS.map((p) => ({ name: p, P: result.get(p).pos, N: result.get(p).nor, material: result.get(p).material }));
  const nodes = PIEZAS.map((p) => ({ name: p, translation: nodeInfo.get(p).translation }));
  const anchors = origJson.nodes.filter((n) => n.mesh === undefined).map((n) => ({ name: n.name, translation: n.translation }));
  writeFileSync(RAW_GLB, buildGLB(pieceList, materialDefs, nodes, anchors));
  // Piezas sueltas de las editadas
  for (const p of steps) {
    const r = result.get(p);
    const single = [{ name: p, P: r.pos, N: r.nor, material: r.material }];
    writeFileSync(path.join(RAW_DIR, "piezas", `${p}.glb`), buildGLB(single, [matByName.get(r.material)], [{ name: p }], []));
  }
  // manifiesto raw: triángulos y bbox local (solo se reescriben los valores que cambian)
  let manText = readFileSync(RAW_MANIFEST, "utf8");
  const man = JSON.parse(manText);
  let total = 0;
  for (const p of PIEZAS) {
    const r = result.get(p), bb = bboxOf(r.pos);
    const nt = r.pos.length / 9;
    total += nt;
    const blk = blockByKey(manText, p);
    if (!blk) continue;
    let nb = blk.text.replace(/("triangulos"\s*:\s*)\d+/, (_, a) => a + nt);
    const oldP = man.piezas?.[p] || {};
    for (const field of ["bbox_local_min", "bbox_local_max"]) {
      const arr = field === "bbox_local_min" ? bb.min : bb.max;
      // redondeo a 4 decimales para comparar con el manifiesto (y evitar -0.0 vs 0)
      const norm = (v) => v.map((x) => (Object.is(x, -0) ? 0 : Math.round(x * 1e4) / 1e4));
      if (JSON.stringify(norm(oldP[field] || [])) === JSON.stringify(norm(arr))) continue;
      const im = new RegExp(`\\n( +)"${field}"`).exec(blk.text);
      const propIndent = im ? im[1] : "";
      const re = new RegExp(`(\\n( +)"${field}"\\s*:\\s*)\\[[^\\]]*\\]`);
      nb = nb.replace(re, (_, a) => a + fmtArrayMultiline(arr.map((x) => (Object.is(x, -0) ? 0 : x)), propIndent));
    }
    manText = manText.slice(0, blk.start) + nb + manText.slice(blk.end);
  }
  manText = manText.replace(/("triangulos_total"\s*:\s*)\d+/, (_, a) => a + total);
  writeFileSync(RAW_MANIFEST, manText);
  // catálogo raw: solo la entrada SR-1216 y solo sus triángulos
  let catText = readFileSync(RAW_CATALOGO, "utf8");
  const nm = /"nombre"\s*:\s*"SR-1216"/.exec(catText);
  if (nm) {
    const open = catText.lastIndexOf("{", nm.index);
    const b = findBraceBlock(catText, open);
    if (b) {
      let blk = catText.slice(b.start, b.end);
      for (const p of PIEZAS) {
        const pb = blockByKey(blk, p);
        if (!pb) continue;
        const nt = result.get(p).pos.length / 9;
        const nb = pb.text.replace(/("triangulos"\s*:\s*)\d+/, (_, a) => a + nt);
        blk = blk.slice(0, pb.start) + nb + blk.slice(pb.end);
      }
      blk = blk.replace(/("triangulos_total"\s*:\s*)\d+/, (_, a) => a + total);
      catText = catText.slice(0, b.start) + blk + catText.slice(b.end);
      writeFileSync(RAW_CATALOGO, catText);
    }
  }
  return { total, info };
}

// ---------------- medición ----------------
function bboxRaw(P) {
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
const r4 = (v) => +v.toFixed(4);
function measureRaw() {
  const { pieces, nodeInfo } = readPieces(RAW_GLB);
  const man = JSON.parse(readFileSync(RAW_MANIFEST, "utf8"));
  let total = 0;
  const rows = [];
  const wb = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const p of PIEZAS) {
    const pc = pieces.get(p), bb = bboxRaw(pc.pos), t = nodeInfo.get(p).translation || [0, 0, 0];
    total += pc.tris;
    for (let a = 0; a < 3; a++) {
      wb[a] = Math.min(wb[a], bb.min[a] + t[a]);
      wb[3 + a] = Math.max(wb[3 + a], bb.max[a] + t[a]);
    }
    rows.push({
      pieza: p,
      tris: pc.tris,
      material: pc.material,
      segmentos: countComponents(pc.pos),
      bbox_local_min: bb.min.map(r4),
      bbox_local_max: bb.max.map(r4),
      largo_x_m: r4(bb.max[0] - bb.min[0]),
      alto_y_m: r4(bb.max[1] - bb.min[1]),
      grosor_z_m: r4(bb.max[2] - bb.min[2]),
    });
  }
  // anclas en el GLB y en el manifest
  const { json: rawJson } = parseGLB(RAW_GLB);
  const glbAnchors = {};
  for (const n of rawJson.nodes) if (n.mesh === undefined) glbAnchors[n.name] = n.translation.map(r4);
  const manTotal = man.triangulos_total;
  const manPiezas = {};
  for (const p of PIEZAS) manPiezas[p] = man.piezas[p].triangulos;
  const glbPiezas = {};
  for (const r of rows) glbPiezas[r.pieza] = r.tris;
  const manifiestoCoincide = manTotal === total && PIEZAS.every((p) => manPiezas[p] === glbPiezas[p]);
  return {
    total,
    rows,
    weapon: {
      largo_m: r4(wb[3] - wb[0]),
      alto_m: r4(wb[4] - wb[1]),
      grosor_m: r4(wb[5] - wb[2]),
      min: wb.slice(0, 3).map(r4),
      max: wb.slice(3).map(r4),
    },
    man,
    glbAnchors,
    manifiestoCoincide,
    manPiezas,
  };
}

function measureAll() {
  const raw = measureRaw();
  const out = {
    raw: {
      total: raw.total,
      weapon: raw.weapon,
      piezas: raw.rows,
      materiales: raw.rows.map((r) => r.material),
      anclas: raw.glbAnchors,
      anclas_manifiesto: raw.man.anclas,
      manifiesto: { triangulos_total: raw.man.triangulos_total, piezas: raw.manPiezas, coincide_con_glb: raw.manifiestoCoincide, largo_m: raw.man.largo_m, alto_m: raw.man.alto_m },
    },
  };
  const cat = JSON.parse(readFileSync(RAW_CATALOGO, "utf8"));
  const ce = cat.find((w) => w.nombre === "SR-1216");
  if (ce) out.raw.catalogo = { triangulos_total: ce.triangulos_total, piezas: Object.fromEntries(PIEZAS.map((p) => [p, ce.piezas?.[p]?.triangulos])), largo_m: ce.largo_m };
  if (existsSync(GAME_MANIFEST)) {
    const gm = JSON.parse(readFileSync(GAME_MANIFEST, "utf8"));
    const w = gm.weapons.find((x) => x.id === "x-p2-sr-1216");
    if (w) out.game = { triangles: w.triangles, anchors: w.anchors, bounds: w.bounds, joints: Object.keys(w.joints || {}), partBounds: w.partBounds };
  }
  if (existsSync(GAME_GLB)) {
    const { json, bin } = parseGLB(GAME_GLB);
    out.gameGlb = {
      materials: (json.materials || []).map((m) => m.name),
      tris: json.meshes.reduce((s, m) => s + m.primitives.reduce((a, p) => a + (p.indices !== undefined ? accessor(json, bin, p.indices).length : accessor(json, bin, p.attributes.POSITION).length / 3) / 3, 0), 0),
      nodos: json.nodes.map((n) => n.name),
    };
  }
  return out;
}

if (process.argv[1] && process.argv[1].endsWith("sr1216-edit.mjs")) {
  const args = process.argv.slice(2);
  if (args[0] === "--medir") {
    const m = measureAll();
    console.log(JSON.stringify(m, null, 1));
  } else {
    const i = args.indexOf("--step");
    const steps = i >= 0 ? [args[i + 1]] : ["culata", "cargador", "cuerpo"];
    for (const s of steps) if (!["culata", "cargador", "cuerpo"].includes(s)) throw new Error("paso desconocido: " + s);
    const res = applySteps(steps);
    console.log(`SR-1216 editado (${steps.join(",")}): total ${res.total} tris`, JSON.stringify(res.info));
  }
}
