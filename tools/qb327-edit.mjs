// Edición geométrica de la base QB327 (raw/pack4/QB327), idempotente y reproducible.
// Uso:
//   node tools/qb327-edit.mjs            (reconstruye el cargador y actualiza manifest/catálogo raw)
//   node tools/qb327-edit.mjs --medir    (mide raw + manifest + GLB del juego; no edita)
// Motivo: el cargador original medía 22,78 cm (23,7 cm en juego) y gastaba 1.028 tris
// (810 en 3 cartuchos ocultos dentro de la caja + 218 en una caja lisa). Se reconstruye más corto
// (15,8 cm locales; 2 cm por debajo de la empuñadura), con bisel de 1,5 mm, tapa inferior biselada
// y 3 nervios inclinados por cara, sin cambiar la huella X/Z ni el origen en pozo_cargador.
// Escribe: raw/pack4/QB327/QB327_ensamblada.glb, piezas/cargador.glb,
//          raw/pack4/QB327/manifest.json y raw/pack4/catalogo.json (QB327).
// Convenciones kit39: metros, +X boca, +Y arriba, +Z grosor; un material liso por pieza; normales
// suavizadas solo entre caras con ángulo < 32° (aristas vivas por encima); mallas sin indexar.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RAW_DIR = path.join(ROOT, "raw/pack4/QB327");
const RAW_GLB = path.join(RAW_DIR, "QB327_ensamblada.glb");
const RAW_MANIFEST = path.join(RAW_DIR, "manifest.json");
const RAW_CATALOGO = path.join(ROOT, "raw/pack4/catalogo.json");
const GAME_MANIFEST = path.join(ROOT, "assets/weapons/manifest.json");
const GAME_GLB = path.join(ROOT, "assets/weapons/kit39/x-p4-qb327.glb");
const PIEZAS = ["guardamanos_canon", "cuerpo", "cargador", "empunadura"];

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
/** Devuelve por pieza: triángulos en posición local (la traslación del nodo se conserva al escribir), pos y normales por triángulo. */
function readPieces(file) {
  const { json: origJson, bin } = parseGLB(file);
  const out = new Map(), nodeInfo = new Map();
  for (const n of origJson.nodes) {
    if (n.mesh === undefined) continue;
    const prim = origJson.meshes[n.mesh].primitives[0];
    const pos = accessor(origJson, bin, prim.attributes.POSITION);
    const nor = accessor(origJson, bin, prim.attributes.NORMAL);
    const idx = prim.indices !== undefined ? accessor(origJson, bin, prim.indices) : null;
    const nt = (idx ? idx.length : pos.length / 3) / 3;
    const P = new Float32Array(nt * 9), N = new Float32Array(nt * 9);
    for (let k = 0; k < nt * 3; k++) {
      const vi = idx ? idx[k] : k;
      for (let a = 0; a < 3; a++) {
        P[k * 3 + a] = pos[vi * 3 + a];
        N[k * 3 + a] = nor[vi * 3 + a];
      }
    }
    out.set(n.name, { pos: P, nor: N, material: origJson.materials[prim.material].name, tris: nt });
    nodeInfo.set(n.name, { translation: n.translation ? [...n.translation] : null });
  }
  return { json: origJson, pieces: out, nodeInfo };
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
function boxP(list, x0, x1, y0, y1, z0, z1) {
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

// ---------------- paso de edición: cargador ----------------
// Perfil del cargador en XY local (origen en pozo_cargador). La cara superior queda dentro del
// pozo (x [-0.0537, 0.0963] en y = -0.0294, igual que la pieza original) y el cuerpo baja hasta
// y = -0.149 con un ligero avance (el cargador original ya inclinaba hacia delante).
// La tapa inferior biselada ocupa y [-0.158, -0.146] y mantiene la huella X/Z original.
const MAG = {
  topY: -0.0294, bodyBotY: -0.149,
  topRearX: -0.0537, topFrontX: 0.0963,
  botRearX: -0.0475, botFrontX: 0.113,
  zBody: 0.0202, zOut: 0.0228,
  plate: { x0: -0.052, x1: 0.1203, y0: -0.158, y1: -0.146, z0: -0.0228, z1: 0.0228, bevel: 0.0015 },
  rib: { yTop: -0.052, yBot: -0.149, halfW: 0.0045, z0: 0.0197, z1: 0.0228, bevel: 0.0008, fracs: [0.22, 0.5, 0.78] },
};
function magBodyEdgesAt(y) {
  const t = (MAG.topY - y) / (MAG.topY - MAG.bodyBotY); // 0 arriba, 1 abajo
  const rear = MAG.topRearX + (MAG.botRearX - MAG.topRearX) * t;
  const front = MAG.topFrontX + (MAG.botFrontX - MAG.topFrontX) * t;
  return [rear, front];
}
function editCargador() {
  const T = [];
  // 1. Cuerpo: prisma trapezoidal inclinado con bisel de 1,5 mm en las tapas.
  const bodyPoly = [[MAG.botRearX, MAG.bodyBotY], [MAG.botFrontX, MAG.bodyBotY], [MAG.topFrontX, MAG.topY], [MAG.topRearX, MAG.topY]];
  prismZ(T, bodyPoly, -MAG.zBody, MAG.zBody, 0.0015);
  // 2. Tapa inferior biselada (asiento del cargador), mantiene la huella X/Z original.
  const p = MAG.plate;
  bevelBoxP(T, p.x0, p.x1, p.y0, p.y1, p.z0, p.z1, p.bevel);
  // 3. Tres nervios por cara, siguiendo la inclinación del cuerpo, con bisel de 0,8 mm.
  const r = MAG.rib;
  const [rt, ft] = magBodyEdgesAt(r.yTop), [rb, fb] = magBodyEdgesAt(r.yBot);
  for (const fc of r.fracs) {
    const xt = rt + fc * (ft - rt), xb = rb + fc * (fb - rb);
    const poly = [[xb - r.halfW, r.yBot], [xb + r.halfW, r.yBot], [xt + r.halfW, r.yTop], [xt - r.halfW, r.yTop]];
    prismZ(T, poly, r.z0, r.z1, r.bevel); // cara +Z
    prismZ(T, poly, -r.z1, -r.z0, r.bevel); // cara -Z
  }
  const tris = T.map((t) => ({ p: t.p }));
  const vol = signedVolume(tris);
  if (!(vol > 0)) throw new Error("cargador: volumen firmado no positivo " + vol);
  const { P, N } = pieceArrays(tris);
  const bb = bboxOf(P);
  if (bb.min[2] !== -0.0228 || bb.max[2] !== 0.0228) throw new Error("cargador: huella Z cambiada " + JSON.stringify(bb));
  if (bb.min[0] !== -0.0537 || bb.max[0] !== 0.1203) throw new Error("cargador: huella X cambiada " + JSON.stringify(bb));
  if (bb.min[1] !== -0.158) throw new Error("cargador: alto inesperado " + JSON.stringify(bb));
  return { name: "cargador", P, N, material: "mat_cargador", tris: tris.length, bbox: bb, volume: +vol.toFixed(6) };
}

// ---------------- actualización de manifiestos ----------------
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
function replaceBBoxArray(blockText, field, arr) {
  const re = new RegExp(`("${field}"\\s*:\\s*)\\[[^\\]]*\\]`);
  const m = re.exec(blockText);
  if (!m) throw new Error("no se encontró " + field);
  const eol = blockText.includes("\r\n") ? "\r\n" : "\n";
  const lineStart = blockText.lastIndexOf("\n", m.index) + 1;
  const indent = /^\s*/.exec(blockText.slice(lineStart))[0];
  const fmt = (v) => { const x = +v.toFixed(4); return String(Object.is(x, -0) ? 0 : x); };
  const rep = `${m[1]}[${eol}${indent} ${arr.map(fmt).join("," + eol + indent + " ")}${eol}${indent}]`;
  return blockText.slice(0, m.index) + rep + blockText.slice(m.index + m[0].length);
}
function replaceNumber(blockText, key, val) {
  const re = new RegExp(`("${key}"\\s*:\\s*)-?\\d+(?:\\.\\d+)?`);
  if (!re.test(blockText)) throw new Error("no se encontró " + key);
  return blockText.replace(re, (_, a) => a + val);
}
function applyEdit() {
  const { json: origJson, pieces, nodeInfo } = readPieces(RAW_GLB);
  const materialDefs = origJson.materials.map((m) => ({ ...m }));
  const matByName = new Map(materialDefs.map((m) => [m.name, m]));
  const result = new Map();
  for (const p of PIEZAS) result.set(p, { name: p, pos: pieces.get(p).pos, nor: pieces.get(p).nor, material: pieces.get(p).material, tris: pieces.get(p).tris });
  const beforeMag = pieces.get("cargador").tris;
  const mag = editCargador();
  result.set("cargador", { ...mag, pos: mag.P, nor: mag.N });
  // GLB ensamblado
  const pieceList = PIEZAS.map((p) => ({ name: p, P: result.get(p).pos, N: result.get(p).nor, material: result.get(p).material }));
  const nodes = PIEZAS.map((p) => ({ name: p, translation: nodeInfo.get(p).translation }));
  const anchors = origJson.nodes.filter((n) => n.mesh === undefined).map((n) => ({ name: n.name, translation: n.translation }));
  writeFileSync(RAW_GLB, buildGLB(pieceList, materialDefs, nodes, anchors));
  // Pieza suelta
  writeFileSync(path.join(RAW_DIR, "piezas", "cargador.glb"), buildGLB([{ name: "cargador", P: mag.P, N: mag.N, material: "mat_cargador" }], [matByName.get("mat_cargador")], [{ name: "cargador" }], []));
  // Manifest raw: solo pieza cargador y total
  let manText = readFileSync(RAW_MANIFEST, "utf8");
  const total = PIEZAS.reduce((s, p) => s + result.get(p).pos.length / 9, 0);
  const blk = blockByKey(manText, "cargador");
  if (!blk) throw new Error("manifest raw sin pieza cargador");
  let nb = replaceNumber(blk.text, "triangulos", mag.tris);
  nb = replaceBBoxArray(nb, "bbox_local_min", mag.bbox.min);
  nb = replaceBBoxArray(nb, "bbox_local_max", mag.bbox.max);
  manText = manText.slice(0, blk.start) + nb + manText.slice(blk.end);
  manText = manText.replace(/("triangulos_total"\s*:\s*)\d+/, (_, a) => a + total);
  writeFileSync(RAW_MANIFEST, manText);
  // Catálogo raw: solo triangulos_total de la entrada QB327
  let catText = readFileSync(RAW_CATALOGO, "utf8");
  const nm = /"nombre"\s*:\s*"QB327"/.exec(catText);
  if (!nm) throw new Error("catálogo raw sin QB327");
  const open = catText.lastIndexOf("{", nm.index);
  const cb = findBraceBlock(catText, open);
  if (!cb) throw new Error("no se pudo abrir la entrada QB327 del catálogo");
  const cbNew = replaceNumber(catText.slice(cb.start, cb.end), "triangulos_total", total);
  catText = catText.slice(0, cb.start) + cbNew + catText.slice(cb.end);
  writeFileSync(RAW_CATALOGO, catText);
  return { total, beforeMag, magTris: mag.tris, magBBox: mag.bbox, volume: mag.volume };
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
function measure() {
  const { pieces, nodeInfo, json } = readPieces(RAW_GLB);
  const man = JSON.parse(readFileSync(RAW_MANIFEST, "utf8"));
  let total = 0; const rows = []; const wb = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const p of PIEZAS) {
    const pc = pieces.get(p), bb = bboxRaw(pc.pos), t = nodeInfo.get(p).translation || [0, 0, 0];
    total += pc.tris;
    for (let a = 0; a < 3; a++) { wb[a] = Math.min(wb[a], bb.min[a] + t[a]); wb[3 + a] = Math.max(wb[3 + a], bb.max[a] + t[a]); }
    rows.push({ pieza: p, tris: pc.tris, material: pc.material, segmentos: countComponents(pc.pos),
      bbox_local_min: bb.min.map(r4), bbox_local_max: bb.max.map(r4),
      largo_x_m: r4(bb.max[0] - bb.min[0]), alto_y_m: r4(bb.max[1] - bb.min[1]), grosor_z_m: r4(bb.max[2] - bb.min[2]) });
  }
  const glbAnchors = {};
  for (const n of json.nodes) if (n.mesh === undefined) glbAnchors[n.name] = n.translation.map(r4);
  const manPiezas = Object.fromEntries(PIEZAS.map((p) => [p, man.piezas[p].triangulos]));
  const manifiestoCoincide = man.triangulos_total === total && PIEZAS.every((p) => manPiezas[p] === rows.find((r) => r.pieza === p).tris);
  const out = {
    raw: { total, weapon: { largo_m: r4(wb[3] - wb[0]), alto_m: r4(wb[4] - wb[1]), grosor_m: r4(wb[5] - wb[2]), min: wb.slice(0, 3).map(r4), max: wb.slice(3).map(r4) },
      piezas: rows, materiales: rows.map((r) => r.material), anclas: glbAnchors, anclas_manifiesto: man.anclas,
      manifiesto: { triangulos_total: man.triangulos_total, piezas: manPiezas, coincide_con_glb: manifiestoCoincide, largo_m: man.largo_m, alto_m: man.alto_m } },
  };
  const cat = JSON.parse(readFileSync(RAW_CATALOGO, "utf8"));
  const ce = cat.find((w) => w.nombre === "QB327");
  if (ce) out.raw.catalogo = { triangulos_total: ce.triangulos_total };
  if (existsSync(GAME_MANIFEST)) {
    const gm = JSON.parse(readFileSync(GAME_MANIFEST, "utf8"));
    const w = gm.weapons.find((x) => x.id === "x-p4-qb327");
    if (w) out.game = { triangles: w.triangles, anchors: w.anchors, bounds: w.bounds, joints: Object.fromEntries(Object.entries(w.joints || {}).map(([k, v]) => [k, v.pos])), sockets: w.sockets, partBounds: w.partBounds, approved: w.approved, parts: w.parts };
  }
  if (existsSync(GAME_GLB)) {
    const { json: gj, bin: gb } = parseGLB(GAME_GLB);
    out.gameGlb = { materials: (gj.materials || []).map((m) => m.name), nodos: gj.nodes.map((n) => n.name),
      tris: gj.meshes.reduce((s, m) => s + m.primitives.reduce((a, pr) => a + (pr.indices !== undefined ? accessor(gj, gb, pr.indices).length : accessor(gj, gb, pr.attributes.POSITION).length / 3) / 3, 0), 0) };
  }
  return out;
}

if (process.argv[1] && process.argv[1].endsWith("qb327-edit.mjs")) {
  const args = process.argv.slice(2);
  if (args[0] === "--medir") {
    console.log(JSON.stringify(measure(), null, 1));
  } else {
    const res = applyEdit();
    console.log(`QB327 editado: cargador ${res.beforeMag} -> ${res.magTris} tris; total ${res.total} tris; bbox ${JSON.stringify(res.magBBox)}; vol ${res.volume}`);
  }
}
