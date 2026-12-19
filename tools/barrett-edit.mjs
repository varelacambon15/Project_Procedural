// Edicion geometrica de la base w-barrett (assets/weapons/modern/w-barrett.glb), reproducible e idempotente.
// Uso:
//   node tools/barrett-edit.mjs          (decima el GLB y actualiza triangles en assets/weapons/manifest.json)
//   node tools/barrett-edit.mjs --medir  (mide el GLB y la entrada del manifest; no edita)
// Motivo: el GLB de juego trae 13136 tris (front 8212) inflados por la subdivision AO del conversor
// (tools/convert/convert.js subdivideLarge, hasta 3x por malla) sobre 6078 tris de raw
// (raw/weapons-obj/WeaponsOBJ.obj, objetos Barett + Barett_Magazine). build-assets NO se fuerza:
// se edita el GLB curado directamente (mismo criterio que tools/aa12-edit.mjs).
// Metodo: clustering de vertices por pieza: se sueldan los vertices duplicados de la sopa, se agrupan
// en celdas de CELLS metros y cada celda pasa a un solo vertice (centroide); los triangulos degenerados
// se descartan. La celda que toca un plano extremo del bbox de la pieza (o un plano de corte extra)
// se ajusta a ese plano, asi que el bbox de cada pieza no cambia (se verifica y aborta si cambia).
// Se conservan nodos, materiales, COLOR_0 (AO promediado por vertice/celda) y normales planas.
// magazine no se toca (76 tris). Idempotente: reejecutar no cambia el resultado (los centroides ya
// caen en celdas distintas de la misma rejilla).
// Escribe: assets/weapons/modern/w-barrett.glb y solo `triangles` de w-barrett en el manifest.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GLB = path.join(ROOT, "assets/weapons/modern/w-barrett.glb");
const MANIFEST = path.join(ROOT, "assets/weapons/manifest.json");

// Celda de clustering (m) por pieza. Objetivo: total < 6000 en manifest y GLB real, con margen.
const CELLS = { front: 0.009, receiver: 0.009, stock: 0.011, grip: 0.012 };
// Planos extra fijos por pieza: [eje, valor] (la cara de corte de la empunadura en receiver no es bbox).
const EXTRA_LOCKS = { receiver: [[1, 0.0155]] };
const EPS = 1e-6;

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
/** Devuelve un array de triangulos { p:[3][3], n:[3][3], c:[3][3] } por nodo con malla. */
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
  return L < 1e-12 ? null : [n[0] / L, n[1] / L, n[2] / L];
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

// ---------------- clustering de vertices ----------------
function clusterPiece(name, trisIn, cell) {
  // Soldar vertices por posicion (la sopa los duplica por cara) y promediar su COLOR_0.
  const vmap = new Map(), verts = [], faces = [];
  const vOf = (p) => {
    const k = p.map((v) => v.toFixed(5)).join(",");
    let i = vmap.get(k);
    if (i === undefined) { i = verts.length; vmap.set(k, i); verts.push({ p: [...p], c: [0, 0, 0], cn: 0 }); }
    return i;
  };
  for (const t of trisIn) {
    const ids = t.p.map(vOf);
    t.c.forEach((c, k) => { const V = verts[ids[k]]; V.c[0] += c[0]; V.c[1] += c[1]; V.c[2] += c[2]; V.cn++; });
    faces.push(ids);
  }
  for (const V of verts) V.c = V.c.map((x) => x / Math.max(1, V.cn));
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const V of verts) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], V.p[a]); mx[a] = Math.max(mx[a], V.p[a]); }
  const extra = EXTRA_LOCKS[name] || [];
  // Una celda por clave de rejilla; su representante es el centroide de sus vertices soldados.
  const cells = new Map();
  verts.forEach((V, vi) => {
    const key = V.p.map((v) => Math.floor(v / cell)).join(",");
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(vi);
  });
  const rep = new Array(verts.length);
  for (const members of cells.values()) {
    const c = [0, 0, 0], col = [0, 0, 0];
    for (const vi of members) { for (let a = 0; a < 3; a++) { c[a] += verts[vi].p[a]; col[a] += verts[vi].c[a]; } }
    for (let a = 0; a < 3; a++) { c[a] /= members.length; col[a] /= members.length; }
    // Ajuste a planos extremos/corte si la celda toca ese plano (bbox de la pieza intacto).
    for (let a = 0; a < 3; a++) {
      if (members.some((vi) => Math.abs(verts[vi].p[a] - mn[a]) < EPS)) c[a] = mn[a];
      if (members.some((vi) => Math.abs(verts[vi].p[a] - mx[a]) < EPS)) c[a] = mx[a];
    }
    for (const [a, val] of extra) if (members.some((vi) => Math.abs(verts[vi].p[a] - val) < EPS)) c[a] = val;
    // Redondear a float32 (como se escribe en el GLB) para que la salida sea punto fijo al reejecutar.
    const pf = c.map((v) => Math.fround(v)), cf = col.map((v) => Math.fround(v));
    for (const vi of members) rep[vi] = { p: pf, c: cf };
  }
  const out = [];
  for (const f of faces) {
    const p = f.map((vi) => rep[vi].p);
    if (new Set(p.map((q) => q.join(","))).size < 3) continue; // degenerado tras agrupar
    const n = triNormal(p); if (!n) continue;
    out.push({ p: p.map((q) => [...q]), n: [n, n, n], c: f.map((vi) => [...rep[vi].c]) });
  }
  return out;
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
  const m = /"id"\s*:\s*"w-barrett"/.exec(text);
  if (!m) throw new Error("manifest sin w-barrett");
  const open = text.lastIndexOf("{", m.index);
  const b = findBraceBlock(text, open);
  const before = text.slice(b.start, b.end);
  if (!/("triangles"\s*:\s*)\d+/.test(before)) throw new Error("triangles de w-barrett no encontrado en el manifest");
  const after = before.replace(/("triangles"\s*:\s*)\d+/, (_, a) => a + total);
  if (before === after) return false;
  text = text.slice(0, b.start) + after + text.slice(b.end);
  writeFileSync(MANIFEST, text);
  return true;
}

// ---------------- medicion ----------------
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
    let colMin = 9, colMax = -9;
    for (const t of tris) for (const c of t.c) { colMin = Math.min(colMin, c[0]); colMax = Math.max(colMax, c[0]); }
    out.glb[name] = { tris: tris.length, bbox: bboxOfTris(tris), color: [+colMin.toFixed(3), +colMax.toFixed(3)] };
    total += tris.length;
  }
  out.glbTotal = total;
  const man = JSON.parse(readFileSync(MANIFEST, "utf8"));
  const w = man.weapons.find((x) => x.id === "w-barrett");
  if (w) out.manifest = { triangles: w.triangles, partBounds: w.partBounds, bounds: w.bounds, sockets: w.sockets, joints: w.joints, modular: w.modular, approved: w.approved };
  return out;
}

if (process.argv[1] && process.argv[1].endsWith("barrett-edit.mjs")) {
  const args = process.argv.slice(2);
  if (args[0] === "--medir") {
    console.log(JSON.stringify(measure(), null, 1));
  } else {
    const { json, bin } = parseGLB(GLB);
    const byNode = readTriangles(json, bin);
    const origTotal = [...byNode.values()].reduce((s, t) => s + t.length, 0);
    const beforeBBox = Object.fromEntries([...byNode].map(([k, t]) => [k, bboxOfTris(t)]));
    const detail = [];
    for (const [name, cell] of Object.entries(CELLS)) {
      const before = byNode.get(name).length;
      byNode.set(name, clusterPiece(name, byNode.get(name), cell));
      detail.push(`${name} ${before}->${byNode.get(name).length}`);
    }
    for (const tris of byNode.values()) for (const t of tris) { const n = triNormal(t.p); if (!n) throw new Error("triangulo degenerado a la salida"); t.n = [n, n, n]; }
    const afterBBox = Object.fromEntries([...byNode].map(([k, t]) => [k, bboxOfTris(t)]));
    for (const name of Object.keys(CELLS)) {
      if (JSON.stringify(beforeBBox[name]) !== JSON.stringify(afterBBox[name])) {
        throw new Error("bbox cambiado en " + name + ": " + JSON.stringify(beforeBBox[name]) + " -> " + JSON.stringify(afterBBox[name]));
      }
    }
    const total = [...byNode.values()].reduce((s, t) => s + t.length, 0);
    writeFileSync(GLB, writeGLB(json, byNode));
    updateManifestTriangles(total);
    console.log(`w-barrett editado: ${detail.join(", ")}; total ${origTotal} -> ${total} tris`);
  }
}
