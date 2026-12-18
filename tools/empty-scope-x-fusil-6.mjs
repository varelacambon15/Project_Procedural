// Vaciado de la mira de serie de x-fusil-6 tras regenerar con build-assets (equivalente puntual de
// tools/sinmiras86.mjs solo para esta arma): el pipeline restaura la pieza mira como scope real
// (con ownSight visor 4x), pero el estado contractual en esta rama es el de sinmiras86 para el kit39:
// mira vaciada en el GLB (1 triangulo resto) y fuera del alta (sin parte scope, sin ownSight ni
// sockets.optic, sin scope en partBounds/profiles y bounds recalculado sin ella; triangles cuenta
// solo las piezas del alta, como en el resto del pack kit39).
// Uso: node tools/empty-scope-x-fusil-6.mjs   (idempotente: si scope ya tiene 1 tri, no toca el GLB)
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GLB = path.join(ROOT, "assets/weapons/kit39/x-fusil-6.glb");
const MANIFEST = path.join(ROOT, "assets/weapons/manifest.json");
const ID = "x-fusil-6";

// ---------------- GLB (mismo lector/escritor que tools/empty-scope-x-fusil-1.mjs, patron reutilizado) ----------------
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

// ---------------- manifest (edición quirúrgica solo en la entrada) ----------------
function findBraceBlock(text, openIdx) {
  let depth = 0;
  for (let i = openIdx; i < text.length; i++) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}") { depth--; if (depth === 0) return { start: openIdx, end: i + 1 }; }
  }
  return null;
}
function removeKeyBlock(seg, key) {
  // quita `"key": {...}` dentro del segmento, con su coma (la trasera o, si es la ultima clave, la previa)
  const m = new RegExp(`"${key}"\\s*:\\s*\\{`).exec(seg);
  if (!m) return { seg, removed: false };
  const open = seg.indexOf("{", m.index);
  const b = findBraceBlock(seg, open);
  let start = m.index, end = b.end;
  if (seg[end] === ",") end++; // coma tras el bloque
  else { // sin coma trasera: quitar la coma previa
    let s = start - 1;
    while (s >= 0 && /[ \t\r\n]/.test(seg[s])) s--;
    if (seg[s] === ",") start = s;
  }
  return { seg: seg.slice(0, start) + seg.slice(end), removed: true };
}
function updateManifest(totalPartsTris) {
  let text = readFileSync(MANIFEST, "utf8");
  const m = new RegExp(`"id"\\s*:\\s*"${ID}"`).exec(text);
  if (!m) throw new Error("manifest sin " + ID);
  const open = text.lastIndexOf("{", m.index);
  const b = findBraceBlock(text, open);
  let seg = text.slice(b.start, b.end);
  const before = seg;
  // 1) parte scope fuera del alta
  seg = seg.replace(/,\s*\{\s*"role":\s*"scope",\s*"node":\s*"scope",\s*"source":\s*"[^"]*"\s*\}/, "");
  // 2) scope fuera de approved (ultimo elemento, una linea por elemento)
  seg = seg.replace(/,(\s*)"scope"(?=\s*\])/, "");
  seg = seg.replace(/\n[ \t]*"scope",/, "\n"); // por si quedara primero (no es el caso)
  // 3) ownSight y sockets.optic fuera
  let r = removeKeyBlock(seg, "ownSight"); seg = r.seg; const hadOwn = r.removed;
  r = removeKeyBlock(seg, "optic"); seg = r.seg; const hadOptic = r.removed;
  seg = seg.replace(/[ \t]+\n/g, "\n"); // lineas que solo quedaban con la indentacion de la clave quitada
  // 5) scope fuera de partBounds y profiles; bounds recalculado desde las piezas del alta
  seg = removeKeyBlock(seg, "scope").seg;
  seg = removeKeyBlock(seg, "scope").seg;
  seg = seg.replace(/[ \t]+\n/g, "\n");
  const entryObj = JSON.parse(seg);
  const pb = Object.values(entryObj.partBounds || {});
  if (pb.length && entryObj.partBounds && entryObj.partBounds.scope) throw new Error("partBounds.scope sigue presente");
  if (pb.length) {
    const mn = [0, 1, 2].map((i) => Math.min(...pb.map((b) => b.min[i])));
    const mx = [0, 1, 2].map((i) => Math.max(...pb.map((b) => b.max[i])));
    const bi = seg.indexOf('"bounds"');
    const bOpen = seg.indexOf("{", bi);
    const bb = findBraceBlock(seg, bOpen);
    const fi = seg.slice(seg.lastIndexOf("\n", bi) + 1, bi);
    const arrL = (vals) => vals.map((v) => `${fi}  ${JSON.stringify(v)}`).join(",\n");
    const block = `"bounds": {\n${fi} "min": [\n${arrL(mn)}\n${fi} ],\n${fi} "max": [\n${arrL(mx)}\n${fi} ]\n${fi}}`;
    seg = seg.slice(0, bi) + block + seg.slice(bb.end);
  }
  // 4) triangles = tris de las piezas del alta (sin el tri resto del scope)
  if (!/("triangles"\s*:\s*)\d+/.test(seg)) throw new Error("triangles no encontrado");
  seg = seg.replace(/("triangles"\s*:\s*)\d+/, (_, a) => a + totalPartsTris);
  if (seg === before) return { changed: false, hadOwn, hadOptic };
  text = text.slice(0, b.start) + seg + text.slice(b.end);
  JSON.parse(text); // valida el manifest entero antes de escribir
  writeFileSync(MANIFEST, text);
  return { changed: true, hadOwn, hadOptic };
}

// ---------------- principal ----------------
const { json, bin } = parseGLB(GLB);
const byNode = readTriangles(json, bin);
const scopeTris = byNode.get("scope");
if (!scopeTris) throw new Error("nodo scope no hallado");
let glbChanged = false;
if (scopeTris.length !== 1) {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity], col = [0, 0, 0];
  let cn = 0;
  for (const t of scopeTris) for (const p of t.p) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], p[a]); mx[a] = Math.max(mx[a], p[a]); }
  for (const t of scopeTris) for (const c of t.c) { col[0] += c[0]; col[1] += c[1]; col[2] += c[2]; cn++; }
  const cen = mn.map((v, i) => (v + mx[i]) / 2), avg = col.map((v) => Math.fround(v / Math.max(1, cn)));
  const e = 0.00025;
  const tri = {
    p: [[Math.fround(cen[0] - e), Math.fround(cen[1] - e), 0], [Math.fround(cen[0] + e), Math.fround(cen[1] - e), 0], [Math.fround(cen[0]), Math.fround(cen[1] + e), 0]],
    n: [[0, 0, 1], [0, 0, 1], [0, 0, 1]],
    c: [avg, avg, avg],
  };
  byNode.set("scope", [tri]);
  writeFileSync(GLB, writeGLB(json, byNode));
  glbChanged = true;
}
const total = [...byNode.values()].reduce((s, t) => s + t.length, 0);
const partsTris = total - 1; // el tri resto del scope no cuenta (convención sinmiras86)
const res = updateManifest(partsTris);
console.log(`${ID}: scope ${scopeTris.length}->1 tris (glb ${glbChanged ? "reescrito" : "intacto"}), total GLB=${total}, triangles manifest=${partsTris}, ownSight=${res.hadOwn ? "quitado" : "ausente"}, sockets.optic=${res.hadOptic ? "quitado" : "ausente"}, manifest=${res.changed ? "actualizado" : "sin cambios"}`);
