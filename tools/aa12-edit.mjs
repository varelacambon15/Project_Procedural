// Edición geométrica de la base AA-12 (assets/weapons/modern/w-aa12.glb), reproducible e idempotente.
// Uso:
//   node tools/aa12-edit.mjs            (edita el GLB y actualiza triangles en assets/weapons/manifest.json)
//   node tools/aa12-edit.mjs --medir    (mide el GLB y la entrada del manifest; no edita)
// Motivo: w-aa12 se curó a mano desde raw/sin_miras y tools/build-assets.mjs w-aa12 NO lo reproduce
// (el OBJ crudo da 1.538 tris y una caja rota), así que se edita el GLB curado directamente.
// Cambios:
//   - front (guardamanos, comp 0): 5 ranuras de ventilación por cara lateral (z = ±0,0294), hundidas
//     3 mm con bisel de 1,2 mm; se conserva el contorno exterior exacto (19 puntos) y el cañón intacto.
//   - magazine (tambor): tapas laterales rehundidas 4,2 mm con bisel perimetral, cubo central y 8 nervios
//     radiales por cara; se conservan los aros exteriores y el anillo de borde exactos -> bbox idéntico.
//   - receiver, stock y grip no se tocan. Se conservan POSITION/NORMAL/COLOR_0 (normales planas) y materiales.
// Escribe: assets/weapons/modern/w-aa12.glb y solo `triangles` de w-aa12 en assets/weapons/manifest.json.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GLB = path.join(ROOT, "assets/weapons/modern/w-aa12.glb");
const MANIFEST = path.join(ROOT, "assets/weapons/manifest.json");

// Parámetros de las ranuras del guardamanos (coordenadas de mundo del GLB, metros).
const SLOT = { x0: 0.095, x1: 0.272, n: 5, gap: 0.008, y0: 0.0355, y1: 0.0495, depth: 0.003, chamfer: 0.0012 };
// Parámetros de las tapas del tambor (fracciones del radio del borde y profundidades en metros).
const DRUM = {
  bevelFrac: 0.905, dishDepth: 0.0042,
  hubFrac: 0.3, hubTopDepth: 0.0010,
  ribs: 8, ribHalfW: 0.0032, ribInFrac: 0.25, ribOutFrac: 0.895, ribTopInset: 0.002, ribTopChamfer: 0.0012, ribTopDepth: 0.0012,
};

// ---------------- E/S GLB ----------------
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
/** Devuelve un array de triángulos { p:[3][3], n:[3][3], c:[3][3] } por nodo con malla. */
function readTriangles(json, bin) {
  const byNode = new Map();
  for (const n of json.nodes) {
    if (n.mesh === undefined) continue;
    const prim = json.meshes[n.mesh].primitives[0];
    const pos = accessor(json, bin, prim.attributes.POSITION);
    const nor = accessor(json, bin, prim.attributes.NORMAL);
    const col = accessor(json, bin, prim.attributes.COLOR_0);
    const idx = prim.indices !== undefined ? accessor(json, bin, prim.indices) : null;
    const nt = (idx ? idx.length : pos.length / 3) / 3;
    const tris = [];
    for (let t = 0; t < nt; t++) {
      const p = [], nn = [], cc = [];
      for (let k = 0; k < 3; k++) {
        const vi = idx ? idx[t * 3 + k] : t * 3 + k;
        p.push([pos[vi * 3], pos[vi * 3 + 1], pos[vi * 3 + 2]]);
        nn.push([nor[vi * 3], nor[vi * 3 + 1], nor[vi * 3 + 2]]);
        cc.push([col[vi * 3], col[vi * 3 + 1], col[vi * 3 + 2]]);
      }
      tris.push({ p, n: nn, c: cc });
    }
    byNode.set(n.name, tris);
  }
  return byNode;
}
function triNormal(p) {
  const [a, b, c] = p;
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const L = Math.hypot(n[0], n[1], n[2]);
  if (L < 1e-12) throw new Error("triángulo degenerado");
  return [n[0] / L, n[1] / L, n[2] / L];
}
/** Construye un triángulo con normales planas (convención del GLB de AA-12: vn = fn). */
function flatTri(p, c) {
  const n = triNormal(p);
  return { p: p.map((q) => [q[0], q[1], q[2]]), n: [n, n, n], c: c.map((v) => (Array.isArray(v) ? [v[0], v[1], v[2]] : [v, v, v])) };
}
function writeGLB(origJson, byNode) {
  const json = {
    asset: origJson.asset,
    scene: origJson.scene ?? 0,
    scenes: origJson.scenes,
    nodes: origJson.nodes,
    materials: origJson.materials,
    meshes: [], accessors: [], bufferViews: [], buffers: [],
  };
  const chunks = []; let offset = 0;
  const addView = (typed, target) => {
    const pad = (4 - (offset % 4)) % 4;
    if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; }
    const buf = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
    json.bufferViews.push({ buffer: 0, byteLength: buf.length, byteOffset: offset, target });
    chunks.push(buf); offset += buf.length;
    return json.bufferViews.length - 1;
  };
  for (const mesh of origJson.meshes) {
    const nodeName = origJson.nodes.find((n) => n.mesh !== undefined && origJson.meshes[n.mesh] === mesh).name;
    const tris = byNode.get(nodeName);
    const mp = mesh.primitives[0];
    const nv = tris.length * 3;
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3);
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    tris.forEach((t, ti) => {
      for (let k = 0; k < 3; k++) {
        const o = (ti * 3 + k) * 3;
        for (let a = 0; a < 3; a++) {
          pos[o + a] = t.p[k][a]; nor[o + a] = t.n[k][a]; col[o + a] = t.c[k][a];
          if (t.p[k][a] < mn[a]) mn[a] = t.p[k][a];
          if (t.p[k][a] > mx[a]) mx[a] = t.p[k][a];
        }
      }
    });
    const posAcc = json.accessors.length;
    json.accessors.push({ bufferView: addView(pos, 34962), componentType: 5126, count: nv, max: mx, min: mn, type: "VEC3" });
    const norAcc = json.accessors.length;
    json.accessors.push({ bufferView: addView(nor, 34962), componentType: 5126, count: nv, type: "VEC3" });
    const colAcc = json.accessors.length;
    json.accessors.push({ bufferView: addView(col, 34962), componentType: 5126, count: nv, type: "VEC3" });
    let idx;
    if (nv <= 65535) { idx = new Uint16Array(nv); for (let i = 0; i < nv; i++) idx[i] = i; }
    else { idx = new Uint32Array(nv); for (let i = 0; i < nv; i++) idx[i] = i; }
    const idxAcc = json.accessors.length;
    json.accessors.push({ bufferView: addView(idx, 34963), componentType: nv <= 65535 ? 5123 : 5125, count: nv, type: "SCALAR" });
    json.meshes.push({ name: mesh.name, primitives: [{ attributes: { POSITION: posAcc, NORMAL: norAcc, COLOR_0: colAcc }, indices: idxAcc, material: mp.material }] });
  }
  const padEnd = (4 - (offset % 4)) % 4;
  if (padEnd) { chunks.push(Buffer.alloc(padEnd)); offset += padEnd; }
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

// ---------------- guardamanos (front) ----------------
function boundaryLoop(ts) {
  const key = (p) => p.map((v) => v.toFixed(6)).join(",");
  const ec = new Map();
  for (const V of ts) for (let e = 0; e < 3; e++) {
    const a = V.p[e], b = V.p[(e + 1) % 3], ka = key(a), kb = key(b);
    const k = ka < kb ? ka + ">" + kb : kb + ">" + ka;
    if (!ec.has(k)) ec.set(k, { ka: ka < kb ? ka : kb, kb: ka < kb ? kb : ka, pa: ka < kb ? a : b, pb: ka < kb ? b : a, c: 1 });
    else ec.get(k).c++;
  }
  const bd = [...ec.values()].filter((e) => e.c === 1);
  const adj = new Map(), P = new Map();
  for (const e of bd) {
    P.set(e.ka, e.pa); P.set(e.kb, e.pb);
    if (!adj.has(e.ka)) adj.set(e.ka, []);
    if (!adj.has(e.kb)) adj.set(e.kb, []);
    adj.get(e.ka).push(e.kb); adj.get(e.kb).push(e.ka);
  }
  if ([...adj.values()].some((v) => v.length !== 2)) throw new Error("contorno lateral no es un ciclo simple");
  const start = [...adj.keys()][0];
  let prev = null, cur = start; const loop = [];
  do {
    loop.push(P.get(cur));
    const nbs = adj.get(cur);
    const nx = nbs[0] === prev ? nbs[1] : nbs[0];
    prev = cur; cur = nx;
  } while (cur !== start && loop.length < 500);
  if (loop.length !== bd.length) throw new Error("ciclo de contorno incompleto");
  return loop;
}
/** Triangula la franja entre dos cadenas x-monótonas (izquierda→derecha) a z fija. */
function stripTri(top, bot, z) {
  const out = [];
  const emit = (a, b, c) => {
    const cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(cr) < 1e-12) throw new Error("triángulo degenerado en franja");
    const q = cr > 0 ? [a, b, c] : [a, c, b];
    out.push({ p: q.map((v) => [v[0], v[1], z]), c: [[1, 1, 1], [1, 1, 1], [1, 1, 1]] });
  };
  let i = 0, j = 0;
  while (i < top.length - 1 || j < bot.length - 1) {
    if (j === bot.length - 1 || (i < top.length - 1 && top[i + 1][0] <= bot[j + 1][0])) { emit(top[i], top[i + 1], bot[j]); i++; }
    else { emit(top[i], bot[j + 1], bot[j]); j++; }
  }
  return out;
}
/** Construye una cara lateral del guardamanos (+Z) con 5 ranuras rehundidas y biseladas, conservando el contorno exacto. */
function buildSlottedSideFace(points) {
  const zFace = Math.abs(points[0][2]);
  if (!points.every((p) => Math.abs(Math.abs(p[2]) - zFace) < 1e-6)) throw new Error("cara lateral no plana");
  const minX = Math.min(...points.map((p) => p[0]));
  const top = points.filter((p) => p[1] > 0.06).map((p) => [p[0], p[1]]).sort((a, b) => a[0] - b[0]);
  const bot = points.filter((p) => p[1] < 0.03).map((p) => [p[0], p[1]]).sort((a, b) => a[0] - b[0]);
  if (top.length !== 9 || bot.length !== 9) throw new Error("contorno lateral inesperado: top " + top.length + " bot " + bot.length);
  const topL = top[0], topR = top[top.length - 1], botL = bot[0], botR = bot[bot.length - 1];
  if (Math.abs(topL[0] - minX) > 1e-6 || Math.abs(botL[0] - minX) > 1e-6) throw new Error("extremo izquierdo inesperado");
  // El resto de puntos del contorno (si los hay) deben caer en la arista izquierda o en la derecha (p. ej. cortes de bandas).
  const onSeg = (p, a, b) => Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) < 1e-6 && p[0] >= Math.min(a[0], b[0]) - 1e-6 && p[0] <= Math.max(a[0], b[0]) + 1e-6 && p[1] >= Math.min(a[1], b[1]) - 1e-6 && p[1] <= Math.max(a[1], b[1]) + 1e-6;
  for (const p of points) {
    const inChains = top.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-6) || bot.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-6);
    if (!inChains && !onSeg([p[0], p[1]], topL, botL) && !onSeg([p[0], p[1]], topR, botR)) throw new Error("punto de contorno lateral fuera de las aristas esperadas: " + p);
  }
  for (let i = 0; i + 1 < top.length; i++) if (!(top[i + 1][0] > top[i][0] + 1e-6)) throw new Error("cadena superior no monótona");
  for (let i = 0; i + 1 < bot.length; i++) if (!(bot[i + 1][0] > bot[i][0] + 1e-6)) throw new Error("cadena inferior no monótona");
  const xRightAt = (y) => topR[0] + ((botR[0] - topR[0]) * (topR[1] - y)) / (topR[1] - botR[1]);
  const interp = (chain, x) => {
    for (let i = 0; i + 1 < chain.length; i++) {
      if (x <= chain[i + 1][0] + 1e-12) return chain[i][1] + ((chain[i + 1][1] - chain[i][1]) * (x - chain[i][0])) / (chain[i + 1][0] - chain[i][0]);
    }
    return chain[chain.length - 1][1];
  };
  const { x0, x1, n, gap, y0, y1, depth, chamfer } = SLOT;
  const sw = (x1 - x0 - (n - 1) * gap) / n;
  const slots = Array.from({ length: n }, (_, i) => { const a = x0 + i * (sw + gap); return [a, a + sw]; });
  for (const [a, b] of slots) {
    for (const x of [a, b]) {
      if (topAtSafe(top, x) < y1 + 0.008) throw new Error("ranura demasiado cerca del borde superior en x=" + x);
      if (botAtSafe(bot, x) > y0 - 0.005) throw new Error("ranura demasiado cerca del borde inferior en x=" + x);
    }
  }
  if (xRightAt(y1) <= slots[n - 1][1] + 0.01 || xRightAt(y0) <= slots[n - 1][1] + 0.01) throw new Error("borde derecho inesperado");
  function topAtSafe(chain, x) {
    // mínimo de la cadena superior en el entorno de x (la muesca derecha baja a y≈0.0646)
    let m = interp(chain, x);
    for (const p of chain) if (Math.abs(p[0] - x) < 0.02) m = Math.min(m, p[1]);
    return m;
  }
  function botAtSafe(chain, x) {
    let m = interp(chain, x);
    for (const p of chain) if (Math.abs(p[0] - x) < 0.02) m = Math.max(m, p[1]);
    return m;
  }
  const uniq = (arr) => [...new Set(arr.map((v) => +v.toFixed(9)))].sort((a, b) => a - b);
  const gen = [];
  const expect = (p0, p1, p2, dir, what) => {
    const nn = triNormal([p0, p1, p2]);
    if (nn[0] * dir[0] + nn[1] * dir[1] + nn[2] * dir[2] < 0.5) throw new Error("orientación inesperada en " + what + ": " + nn);
  };
  const tri = (p0, p1, p2, c0, c1, c2, dir, what) => {
    expect(p0, p1, p2, dir, what);
    gen.push({ p: [p0, p1, p2].map((q) => [q[0], q[1], q[2]]), c: [[c0, c0, c0], [c1, c1, c1], [c2, c2, c2]] });
  };
  const quad = (p0, p1, p2, p3, c0, c1, c2, c3, dir, what) => {
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    if (dist(p1, p2) < 1e-9) { tri(p0, p1, p3, c0, c1, c3, dir, what); return; }
    if (dist(p0, p1) < 1e-9) { tri(p0, p2, p3, c0, c2, c3, dir, what); return; }
    tri(p0, p1, p2, c0, c1, c2, dir, what); tri(p0, p2, p3, c0, c2, c3, dir, what);
  };
  const Z = [0, 0, 1];
  // 1) Banda superior: cadena superior real (incluida la muesca) y recta y=y1.
  const topLineY1 = uniq([topL[0], ...slots.flat(), xRightAt(y1)]).map((x) => [x, y1]);
  for (const t of stripTri(top, topLineY1, zFace)) gen.push(t);
  // 2) Banda inferior: recta y=y0 y cadena inferior real.
  const botLineY0 = uniq([botL[0], ...slots.flat(), xRightAt(y0)]).map((x) => [x, y0]);
  for (const t of stripTri(botLineY0, bot, zFace)) gen.push(t);
  // 3) Franja central: pilares entre ranuras y región derecha hasta el borde inclinado.
  const fx = (x, y) => [x, y, zFace];
  const rect = (L, R) => quad(fx(L, y0), fx(R, y0), fx(R, y1), fx(L, y1), 1, 1, 1, 1, Z, "pilar");
  rect(topL[0], slots[0][0]);
  for (let i = 0; i + 1 < slots.length; i++) rect(slots[i][1], slots[i + 1][0]);
  quad(fx(slots[n - 1][1], y0), fx(xRightAt(y0), y0), fx(xRightAt(y1), y1), fx(slots[n - 1][1], y1), 1, 1, 1, 1, Z, "laterales derechos");
  // 4) Ranuras: paredes inclinadas (bisel) y fondo rehundido.
  const zi = zFace - depth;
  for (const [a, b] of slots) {
    const A = (x, y) => [x, y, zFace], I = (x, y) => [x, y, zi];
    quad(A(a, y0), A(b, y0), I(b - chamfer, y0 + chamfer), I(a + chamfer, y0 + chamfer), 0.98, 0.98, 0.84, 0.84, [0, 0.7, 0.7], "pared inferior");
    quad(A(b, y1), A(a, y1), I(a + chamfer, y1 - chamfer), I(b - chamfer, y1 - chamfer), 0.98, 0.98, 0.84, 0.84, [0, -0.7, 0.7], "pared superior");
    quad(A(a, y1), A(a, y0), I(a + chamfer, y0 + chamfer), I(a + chamfer, y1 - chamfer), 0.98, 0.98, 0.84, 0.84, [0.7, 0, 0.7], "pared izquierda");
    quad(A(b, y0), A(b, y1), I(b - chamfer, y1 - chamfer), I(b - chamfer, y0 + chamfer), 0.98, 0.98, 0.84, 0.84, [-0.7, 0, 0.7], "pared derecha");
    quad(I(a + chamfer, y0 + chamfer), I(b - chamfer, y0 + chamfer), I(b - chamfer, y1 - chamfer), I(a + chamfer, y1 - chamfer), 0.8, 0.8, 0.8, 0.8, Z, "fondo");
  }
  return gen;
}
function editFront(tris) {
  // Zona de las caras laterales (incluye ranuras ya hechas, para que el script sea idempotente).
  const zFace = 0.029407236725091934;
  const zMin = zFace - SLOT.depth - 0.0002;
  const sideSets = { 1: [], [-1]: [] }, keep = [];
  for (const t of tris) {
    const inRegion = t.p.every((q) => q[0] > 0.055 && q[0] < 0.304 && q[1] > 0.009 && q[1] < 0.073 && Math.abs(q[2]) >= zMin && Math.abs(q[2]) <= zFace + 1e-5);
    const side = t.p.every((q) => q[2] > 0.025) ? 1 : t.p.every((q) => q[2] < -0.025) ? -1 : 0;
    if (inRegion && side) { sideSets[side].push(t); continue; }
    keep.push(t);
  }
  if (sideSets[1].length !== 49 && sideSets[1].length !== 100) throw new Error("cara lateral +Z inesperada: " + sideSets[1].length + " tris");
  if (sideSets[-1].length !== 49 && sideSets[-1].length !== 100) throw new Error("cara lateral -Z inesperada: " + sideSets[-1].length + " tris");
  const added = [];
  for (const side of [1, -1]) {
    const loop = boundaryLoop(sideSets[side]);
    const gen = buildSlottedSideFace(loop);
    for (const t of gen) {
      if (side === 1) {
        if (!(triNormal(t.p)[2] > 0)) throw new Error("cara +Z invertida");
        added.push(flatTri(t.p, t.c));
      } else {
        // Espejo en Z: se invierte el orden de vértices para conservar la orientación exterior.
        const p = [t.p[0].map((v, a) => (a === 2 ? -v : v)), t.p[2].map((v, a) => (a === 2 ? -v : v)), t.p[1].map((v, a) => (a === 2 ? -v : v))];
        const c = [t.c[0], t.c[2], t.c[1]];
        if (!(triNormal(p)[2] < 0)) throw new Error("cara -Z invertida");
        added.push(flatTri(p, c));
      }
    }
  }
  return [...keep, ...added];
}

// ---------------- tambor (magazine) ----------------
function meanAxis(faceTris) {
  // Eje del tambor a partir de las caras planas (normales ±eje), ponderando por área.
  let s = [0, 0, 0];
  for (const t of faceTris) {
    if (Math.abs(t.n[0][0]) < 0.99 || Math.abs(t.n[0][1]) > 0.06 || Math.abs(t.n[0][2]) > 0.02) continue;
    const [a, b, c] = t.p;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const cr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const area = Math.hypot(cr[0], cr[1], cr[2]) / 2;
    const n = triNormal(t.p);
    const sg = n[0] < 0 ? -1 : 1;
    s = [s[0] + n[0] * sg * area, s[1] + n[1] * sg * area, s[2] + n[2] * sg * area];
  }
  const L = Math.hypot(s[0], s[1], s[2]);
  if (!(L > 0)) throw new Error("no se pudo obtener el eje del tambor");
  return [s[0] / L, s[1] / L, s[2] / L];
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const L = Math.hypot(a[0], a[1], a[2]); return [a[0] / L, a[1] / L, a[2] / L]; };
function buildDrumFace(rim, o) {
  // rim: 16 vértices exactos del borde de la cara; o: normal exterior de la cara.
  let c = [0, 0, 0]; for (const p of rim) c = add(c, p); c = mul(c, 1 / rim.length);
  // Base ortonormal (u0, v0, o) dextrógira para ordenar los vértices en CCW visto desde fuera.
  const up = Math.abs(dot(o, [0, 1, 0])) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u0 = norm(sub(up, mul(o, dot(up, o))));
  const v0 = cross(o, u0);
  const entries = rim.map((p) => {
    const raw = sub(p, c);
    const rad = sub(raw, mul(o, dot(raw, o)));
    const R = Math.hypot(rad[0], rad[1], rad[2]);
    const ang = Math.atan2(dot(rad, v0), dot(rad, u0));
    return { p, rad, dir: mul(rad, 1 / R), R, ang };
  }).sort((a, b) => a.ang - b.ang);
  if (entries.length !== 16) throw new Error("borde del tambor con " + entries.length + " puntos");
  const Rmean = entries.reduce((s, e) => s + e.R, 0) / entries.length;
  const gen = [];
  const push = (p0, p1, p2, c0, c1, c2) => gen.push(flatTri([p0, p1, p2], [c0, c1, c2]));
  const ring = (frac, depth) => entries.map((e) => add(add(c, mul(e.dir, Rmean * frac)), mul(o, -depth)));
  const ringExact = entries.map((e) => e.p);
  const inner = ring(DRUM.bevelFrac, DRUM.dishDepth);
  // Bisel perimetral (anillo del borde rehundido)
  for (let i = 0; i < 16; i++) {
    const j = (i + 1) % 16;
    push(ringExact[i], ringExact[j], inner[j], 0.97, 0.97, 0.85);
    push(ringExact[i], inner[j], inner[i], 0.97, 0.85, 0.85);
  }
  // Fondo de la tapa rehundida
  const dishC = add(c, mul(o, -DRUM.dishDepth));
  for (let i = 0; i < 16; i++) {
    const j = (i + 1) % 16;
    push(dishC, inner[i], inner[j], 0.8, 0.82, 0.82);
  }
  // Cubo central
  const hubBase = ring(DRUM.hubFrac, DRUM.dishDepth);
  const hubTop = ring(DRUM.hubFrac, DRUM.hubTopDepth);
  const hubC = add(c, mul(o, -DRUM.hubTopDepth));
  for (let i = 0; i < 16; i++) {
    const j = (i + 1) % 16;
    push(hubBase[i], hubBase[j], hubTop[j], 0.84, 0.84, 1.0);
    push(hubBase[i], hubTop[j], hubTop[i], 0.84, 1.0, 1.0);
    push(hubC, hubTop[i], hubTop[j], 1.0, 1.0, 1.0);
  }
  // Nervios radiales (8), con bisel en la cabeza
  const w = DRUM.ribHalfW, wt = w - DRUM.ribTopChamfer;
  const r0 = Rmean * DRUM.ribInFrac, r1 = Rmean * DRUM.ribOutFrac;
  const r0t = r0 + DRUM.ribTopInset, r1t = r1 - DRUM.ribTopInset;
  for (let k = 0; k < DRUM.ribs; k++) {
    const e = entries[(k * (16 / DRUM.ribs)) % 16];
    const rdir = e.dir, tdir = cross(o, rdir);
    const P = (r, t, depth) => add(add(c, add(mul(rdir, r), mul(tdir, t))), mul(o, -depth));
    const base = [P(r0, -w, DRUM.dishDepth), P(r1, -w, DRUM.dishDepth), P(r1, w, DRUM.dishDepth), P(r0, w, DRUM.dishDepth)];
    const top = [P(r0t, -wt, DRUM.ribTopDepth), P(r1t, -wt, DRUM.ribTopDepth), P(r1t, wt, DRUM.ribTopDepth), P(r0t, wt, DRUM.ribTopDepth)];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      push(base[i], base[j], top[j], 0.84, 0.84, 0.98);
      push(base[i], top[j], top[i], 0.84, 0.98, 0.98);
    }
    push(top[0], top[1], top[2], 1, 1, 1);
    push(top[0], top[2], top[3], 1, 1, 1);
  }
  return gen;
}
function editMagazine(tris) {
  const faceTris = tris.filter((t) => {
    const n = triNormal(t.p);
    return Math.abs(n[0]) > 0.99 && Math.abs(n[1]) < 0.06 && Math.abs(n[2]) < 0.02;
  });
  const axis = meanAxis(faceTris);
  const sOf = (p) => dot(p, axis);
  const allS = tris.flatMap((t) => t.p.map(sOf));
  const minS = Math.min(...allS), maxS = Math.max(...allS);
  // Idempotencia: si las tapas ya están rehundidas (planos interiores perpendiculares al eje), no se tocan.
  const already = tris.some((t) => {
    const n = triNormal(t.p);
    if (Math.abs(dot(n, axis)) < 0.99) return false;
    const ss = t.p.map(sOf);
    return ss.every((s) => (s > minS + 0.0005 && s < minS + 0.0055) || (s > maxS - 0.0055 && s < maxS - 0.0005));
  });
  if (already) return { tris, axis, minS, maxS, removed: 0, added: 0, skipped: true };
  const sideInfo = (isLeft) => {
    const lo = isLeft ? minS - 0.0002 : maxS - 0.0060;
    const hi = isLeft ? minS + 0.0060 : maxS + 0.0002;
    const inBand = (p) => sOf(p) >= lo && sOf(p) <= hi;
    const cand = faceTris.filter((t) => t.p.every(inBand));
    const verts = new Map();
    for (const t of cand) for (const p of t.p) {
      if (Math.abs(sOf(p) - (isLeft ? minS : maxS)) < 0.0006) verts.set(p.map((v) => v.toFixed(7)).join(","), p);
    }
    let c = [0, 0, 0]; for (const p of verts.values()) c = add(c, p); c = mul(c, 1 / verts.size);
    const withR = [...verts.values()].map((p) => { const raw = sub(p, c); const ax = dot(raw, axis); return { p, r: Math.hypot(...sub(raw, mul(axis, ax))) }; });
    const maxR = Math.max(...withR.map((v) => v.r));
    const rim = withR.filter((v) => v.r > 0.9 * maxR).map((v) => v.p);
    return { lo, hi, cand, rim };
  };
  const left = sideInfo(true), right = sideInfo(false);
  if (left.rim.length !== 16 || right.rim.length !== 16) throw new Error("aros del tambor inesperados: " + left.rim.length + "/" + right.rim.length);
  const keep = tris.filter((t) => !t.p.every((p) => {
    const s = sOf(p);
    return (s >= left.lo && s <= left.hi) || (s >= right.lo && s <= right.hi);
  }));
  const added = [
    ...buildDrumFace(left.rim, mul(axis, -1)),
    ...buildDrumFace(right.rim, axis),
  ];
  return { tris: [...keep, ...added], axis, minS, maxS, removed: tris.length - keep.length, added: added.length };
}

// ---------------- manifiesto ----------------
function findBraceBlock(text, openIdx) {
  let depth = 0;
  for (let i = openIdx; i < text.length; i++) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}") { depth--; if (depth === 0) return { start: openIdx, end: i + 1 }; }
  }
  return null;
}
function updateManifestTriangles(total) {
  let text = readFileSync(MANIFEST, "utf8");
  const m = /"id"\s*:\s*"w-aa12"/.exec(text);
  if (!m) throw new Error("manifest sin w-aa12");
  const open = text.lastIndexOf("{", m.index);
  const b = findBraceBlock(text, open);
  const before = text.slice(b.start, b.end);
  if (!/("triangles"\s*:\s*)\d+/.test(before)) throw new Error("triangles de w-aa12 no encontrado en el manifest");
  const after = before.replace(/("triangles"\s*:\s*)\d+/, (_, a) => a + total);
  if (before === after) return false; // ya actualizado: idempotente
  text = text.slice(0, b.start) + after + text.slice(b.end);
  writeFileSync(MANIFEST, text);
  return true;
}

// ---------------- medición ----------------
function bboxOfTris(tris) {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const t of tris) for (const p of t.p) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], p[a]); mx[a] = Math.max(mx[a], p[a]); }
  return { min: mn.map((v) => +v.toFixed(5)), max: mx.map((v) => +v.toFixed(5)) };
}
function measure() {
  const { json, bin } = parseGLB(GLB);
  const byNode = readTriangles(json, bin);
  const out = { glb: {}, manifest: null };
  let total = 0;
  for (const [name, tris] of byNode) {
    const bb = bboxOfTris(tris);
    let colMin = 9, colMax = -9;
    for (const t of tris) for (const c of t.c) { colMin = Math.min(colMin, c[0]); colMax = Math.max(colMax, c[0]); }
    out.glb[name] = { tris: tris.length, bbox: bb, color: [+colMin.toFixed(3), +colMax.toFixed(3)] };
    total += tris.length;
  }
  out.glbTotal = total;
  const man = JSON.parse(readFileSync(MANIFEST, "utf8"));
  const w = man.weapons.find((x) => x.id === "w-aa12");
  if (w) out.manifest = { triangles: w.triangles, partBounds: w.partBounds, bounds: w.bounds, sockets: w.sockets, joints: w.joints, modular: w.modular, approved: w.approved };
  return out;
}

if (process.argv[1] && process.argv[1].endsWith("aa12-edit.mjs")) {
  const args = process.argv.slice(2);
  if (args[0] === "--medir") {
    console.log(JSON.stringify(measure(), null, 1));
  } else {
    const { json, bin } = parseGLB(GLB);
    const byNode = readTriangles(json, bin);
    const origTotal = [...byNode.values()].reduce((s, t) => s + t.length, 0);
    const beforeBBox = Object.fromEntries([...byNode].map(([k, t]) => [k, bboxOfTris(t)]));
    const front = editFront(byNode.get("front"));
    byNode.set("front", front);
    const mag = editMagazine(byNode.get("magazine"));
    byNode.set("magazine", mag.tris);
    const afterBBox = Object.fromEntries([...byNode].map(([k, t]) => [k, bboxOfTris(t)]));
    for (const name of ["front", "magazine"]) {
      if (JSON.stringify(beforeBBox[name]) !== JSON.stringify(afterBBox[name])) {
        throw new Error("bbox cambiado en " + name + ": " + JSON.stringify(beforeBBox[name]) + " -> " + JSON.stringify(afterBBox[name]));
      }
    }
    const total = [...byNode.values()].reduce((s, t) => s + t.length, 0);
    writeFileSync(GLB, writeGLB(json, byNode));
    updateManifestTriangles(total);
    console.log(`AA-12 editado: front ${byNode.get("front").length} tris, magazine ${mag.tris.length} tris (${mag.skipped ? "ya editado, sin cambios" : mag.removed + " quitados, " + mag.added + " nuevos"}); total ${origTotal} -> ${total} tris`);
  }
}
