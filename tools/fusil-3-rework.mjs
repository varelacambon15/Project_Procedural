// Rework puntual de FUSIL_3 (raw/kit39/fusil_3), reproducible desde el commit base ee3469e.
// Por qué: el GLB de juego se infla a 13.894 tris por la subdivisión AO del conversor
// (aristas >20 mm, tope 3x/malla) sobre caras grandes; grosor 10 cm y guardamanos de ~18 cm de alto.
// Hace: decimación por clustering a ~2.400 tris (el conversor subdivide con tope 3x/malla),
// grosor ~7 cm raw (~6,2 cm en juego), guardamanos aplastado x0,42 sobre el eje del cañón,
// culata ensanchada a ~6,8 cm raw, ventana de expulsión, tornillos hex, lugs de rail, banda del
// guardamanos, anillo de boca, cantonera base del cargador. Anclas de contrato intactas.
// Uso: node tools/fusil-3-rework.mjs
import { writeFileSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REF = process.argv[2] || "ee3469e";
const DIR = "raw/kit39/fusil_3";
const A = 0.2551, ZC = -0.0008; // eje del cañón (ancla boca)
const isBarrel = (v) => Math.abs(v[1] - A) <= 0.0275 && Math.abs(v[2] - ZC) <= 0.0275;
const squashK = (x) => (x <= 0.40 ? 0.42 : x >= 0.44 ? 1 : 0.42 + ((x - 0.40) / 0.04) * 0.58);
const squashY = (x, y) => A + (y - A) * squashK(x);

// ---------- GLB mínimo (sin dependencias) ----------
function parseGLB(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error("no es GLB");
  const total = dv.getUint32(8, true);
  let off = 12, json = null, bin = null;
  while (off < total) {
    const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
    const chunk = buf.subarray(off + 8, off + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(Buffer.from(chunk).toString("utf8"));
    else if (type === 0x004e4942) bin = chunk;
    off += 8 + len;
  }
  if (!json) throw new Error("GLB sin JSON");
  return { json, bin };
}
function buildGLB(json, bin) {
  const enc = Buffer.from(JSON.stringify(json), "utf8");
  const pad = (n) => (4 - (n % 4)) % 4;
  const ePad = pad(enc.length), bPad = pad(bin.length);
  const total = 12 + 8 + enc.length + ePad + (bin.length ? 8 + bin.length + bPad : 0);
  const out = Buffer.alloc(total);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
  let off = 12;
  dv.setUint32(off, enc.length + ePad, true); dv.setUint32(off + 4, 0x4e4f534a, true);
  enc.copy(out, off + 8);
  for (let k = 0; k < ePad; k++) out[off + 8 + enc.length + k] = 0x20;
  off += 8 + enc.length + ePad;
  if (bin.length) { dv.setUint32(off, bin.length + bPad, true); dv.setUint32(off + 4, 0x004e4942, true); bin.copy(out, off + 8); }
  return out;
}
function accReader(json, bin, accIdx) {
  const acc = json.accessors[accIdx], bv = json.bufferViews[acc.bufferView];
  const start = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const n = { 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[acc.componentType];
  const Ctor = { 1: Uint8Array, 2: acc.componentType === 5122 ? Int16Array : Uint16Array, 4: acc.componentType === 5126 ? Float32Array : Uint32Array }[n];
  return new Ctor(bin.buffer, bin.byteOffset + start, acc.count * ({ SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[acc.type]));
}
function readPrim(json, bin, prim) {
  const pa = accReader(json, bin, prim.attributes.POSITION);
  const pos = Float32Array.from(pa);
  let idx;
  if (prim.indices !== undefined) idx = Array.from(accReader(json, bin, prim.indices));
  else idx = Array.from({ length: pa.length / 3 }, (_, i) => i);
  return { pos, idx };
}
function indexVerts(pos, idx) {
  const map = new Map(), verts = [], remap = new Array(pos.length / 3);
  for (let i = 0; i < pos.length / 3; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    const key = `${Math.round(x * 1e6)},${Math.round(y * 1e6)},${Math.round(z * 1e6)}`;
    let id = map.get(key);
    if (id === undefined) { id = verts.length; map.set(key, id); verts.push([x, y, z]); }
    remap[i] = id;
  }
  const tris = [];
  for (let i = 0; i < idx.length; i += 3) tris.push([remap[idx[i]], remap[idx[i + 1]], remap[idx[i + 2]]]);
  return { verts, tris };
}
function bbox3(arr) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < arr.length; i += 3) for (let a = 0; a < 3; a++) { const v = arr[i + a]; if (v < min[a]) min[a] = v; if (v > max[a]) max[a] = v; }
  return { min, max };
}
function writeGLB(items, anchorNodes) {
  const json = {
    asset: { version: "2.0", generator: "fusil-3-rework" },
    scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [],
    materials: items.map((it) => {
      if (!it.mat) return { name: `mat_${it.name}`, pbrMetallicRoughness: { baseColorFactor: [0.5, 0.5, 0.5, 1], metallicFactor: 0, roughnessFactor: 1 } };
      const m = structuredClone(it.mat);
      for (const k of Object.keys(m)) if (/Texture$/.test(k)) delete m[k];
      return m;
    }),
    accessors: [], bufferViews: [], buffers: [],
  };
  const parts = []; let off = 0;
  const align4 = () => { const p = (4 - (off % 4)) % 4; if (p) { parts.push(Buffer.alloc(p)); off += p; } };
  items.forEach((it, mi) => {
    const flatPos = new Float32Array(it.tris.length * 9), flatNrm = new Float32Array(it.tris.length * 9), flatIdx = new Array(it.tris.length * 3);
    for (let ti = 0; ti < it.tris.length; ti++) {
      const [a, b, c] = it.tris[ti];
      const va = it.verts[a], vb = it.verts[b], vc = it.verts[c];
      const ux = vb[0] - va[0], uy = vb[1] - va[1], uz = vb[2] - va[2];
      const wx = vc[0] - va[0], wy = vc[1] - va[1], wz = vc[2] - va[2];
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      const len = Math.hypot(nx, ny, nz) || 1; nx /= len; ny /= len; nz /= len;
      const o = ti * 9, vs = [va, vb, vc];
      for (let k = 0; k < 3; k++) {
        flatPos[o + k * 3] = vs[k][0]; flatPos[o + k * 3 + 1] = vs[k][1]; flatPos[o + k * 3 + 2] = vs[k][2];
        flatNrm[o + k * 3] = nx; flatNrm[o + k * 3 + 1] = ny; flatNrm[o + k * 3 + 2] = nz;
        flatIdx[ti * 3 + k] = ti * 3 + k;
      }
    }
    const posB = Buffer.from(flatPos.buffer), nrmB = Buffer.from(flatNrm.buffer);
    const big = flatPos.length / 3 > 65535;
    const idxB = Buffer.from((big ? new Uint32Array(flatIdx) : new Uint16Array(flatIdx)).buffer);
    align4(); const oPos = off; parts.push(posB); off += posB.length;
    align4(); const oNrm = off; parts.push(nrmB); off += nrmB.length;
    align4(); const oIdx = off; parts.push(idxB); off += idxB.length;
    json.accessors.push({ bufferView: json.bufferViews.length, componentType: 5126, count: flatPos.length / 3, type: "VEC3", min: bbox3(flatPos).min, max: bbox3(flatPos).max });
    json.bufferViews.push({ buffer: 0, byteOffset: oPos, byteLength: posB.length, target: 34962 });
    json.accessors.push({ bufferView: json.bufferViews.length, componentType: 5126, count: flatNrm.length / 3, type: "VEC3", min: [-1, -1, -1], max: [1, 1, 1] });
    json.bufferViews.push({ buffer: 0, byteOffset: oNrm, byteLength: nrmB.length, target: 34962 });
    json.accessors.push({ bufferView: json.bufferViews.length, componentType: big ? 5125 : 5123, count: flatIdx.length, type: "SCALAR" });
    json.bufferViews.push({ buffer: 0, byteOffset: oIdx, byteLength: idxB.length, target: 34963 });
    json.meshes.push({ name: it.name, primitives: [{ attributes: { POSITION: json.accessors.length - 3, NORMAL: json.accessors.length - 2 }, indices: json.accessors.length - 1, material: mi }] });
    json.scenes[0].nodes.push(json.nodes.length);
    json.nodes.push({ name: it.name, mesh: mi, ...(it.translation ? { translation: it.translation } : {}) });
    it._tris = flatIdx.length / 3;
  });
  for (const a of anchorNodes ?? []) { json.scenes[0].nodes.push(json.nodes.length); json.nodes.push({ name: a.name, translation: a.translation }); }
  json.buffers = [{ byteLength: off }];
  return buildGLB(json, Buffer.concat(parts));
}
function bbox(verts) {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const v of verts) for (let c = 0; c < 3; c++) { if (v[c] < mn[c]) mn[c] = v[c]; if (v[c] > mx[c]) mx[c] = v[c]; }
  return { min: mn, max: mx };
}

// ---------- transforms ----------
function zScaleTo(verts, target, zc, protect = () => false) {
  let zmax = 0;
  for (const v of verts) if (!protect(v)) zmax = Math.max(zmax, Math.abs(v[2] - zc));
  const s = target / zmax;
  for (const v of verts) if (!protect(v)) v[2] = zc + (v[2] - zc) * s;
  return { zmax, s };
}
// Bisel 1,6 mm en los planos laterales (+-Z): mueve los vértices de borde hacia dentro (adaptado de fusil-7).
function chamfer(verts, tris, zMin) {
  const xmin = Math.min(...verts.map((v) => v[0])), xmax = Math.max(...verts.map((v) => v[0]));
  const gkey = (v) => Math.round(Math.abs(v[2]) * 1e4) / 1e4;
  const groups = new Map();
  verts.forEach((v, i) => { const k = gkey(v); if (!groups.has(k)) groups.set(k, new Set()); groups.get(k).add(i); });
  const trisByGroup = new Map();
  tris.forEach((t, ti) => {
    const k = gkey(verts[t[0]]);
    if (k !== gkey(verts[t[1]]) || k !== gkey(verts[t[2]]) || k < 1e-6) return;
    const [a, b, c] = t.map((i) => verts[i]);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const len = Math.hypot(nx, ny, nz) || 1;
    if (Math.abs(nz) / len <= 0.98) return;
    if (!trisByGroup.has(k)) trisByGroup.set(k, []); trisByGroup.get(k).push(ti);
  });
  let moved = 0;
  for (const [k, gverts] of groups) {
    if (zMin && k < zMin) continue;
    const gtris = trisByGroup.get(k);
    if (!gtris || gverts.size < 12 || gtris.length < 4) continue;
    const ec = new Map();
    for (const ti of gtris) for (const [a, b] of [[tris[ti][0], tris[ti][1]], [tris[ti][1], tris[ti][2]], [tris[ti][2], tris[ti][0]]]) {
      const key = a < b ? `${a},${b}` : `${b},${a}`; ec.set(key, (ec.get(key) ?? 0) + 1);
    }
    const boundary = new Set();
    for (const [key, c] of ec) if (c === 1) { const [a, b] = key.split(",").map(Number); boundary.add(a); boundary.add(b); }
    let gx0 = Infinity, gx1 = -Infinity, gy0 = Infinity, gy1 = -Infinity, sx = 0, sy = 0;
    for (const i of gverts) { const v = verts[i]; gx0 = Math.min(gx0, v[0]); gx1 = Math.max(gx1, v[0]); gy0 = Math.min(gy0, v[1]); gy1 = Math.max(gy1, v[1]); sx += v[0]; sy += v[1]; }
    const cx = sx / gverts.size, cy = sy / gverts.size;
    const c = Math.min(0.0016, 0.2 * Math.min(gx1 - gx0, gy1 - gy0));
    if (c <= 0) continue;
    for (const i of boundary) {
      const v = verts[i];
      if (v[0] <= xmin + 0.002 || v[0] >= xmax - 0.002) continue;
      const dx = cx - v[0], dy = cy - v[1], l = Math.hypot(dx, dy);
      if (l > 1e-9) { v[0] += (dx / l) * c; v[1] += (dy / l) * c; }
      if (v[2] > 0) v[2] -= c; else if (v[2] < 0) v[2] += c;
      moved++;
    }
  }
  return moved;
}
// Decimación por clustering de vértices (celda ~uniforme), con autoajuste al objetivo.
function clusterOnce(verts, tris, cell) {
  const map = new Map(), cents = [], counts = [], remap = new Array(verts.length);
  verts.forEach((v, i) => {
    const key = `${Math.floor(v[0] / cell)},${Math.floor(v[1] / cell)},${Math.floor(v[2] / cell)}`;
    let id = map.get(key);
    if (id === undefined) { id = cents.length; map.set(key, id); cents.push([0, 0, 0]); counts.push(0); }
    remap[i] = id; counts[id]++; cents[id][0] += v[0]; cents[id][1] += v[1]; cents[id][2] += v[2];
  });
  const nv = cents.map((c, i) => [c[0] / counts[i], c[1] / counts[i], c[2] / counts[i]]);
  const out = [];
  for (const t of tris) {
    const a = remap[t[0]], b = remap[t[1]], c = remap[t[2]];
    if (a === b || b === c || a === c) continue;
    out.push([a, b, c]);
  }
  const used = new Set(); for (const t of out) for (const i of t) used.add(i);
  const verts2 = [], remap2 = new Map();
  nv.forEach((v, i) => { if (used.has(i)) { remap2.set(i, verts2.length); verts2.push(v); } });
  return { verts: verts2, tris: out.map((t) => t.map((i) => remap2.get(i))) };
}
function decimate(verts, tris, target, maxCell) {
  let best = null, cell = 0.0018;
  for (let it = 0; it < 7; it++) {
    const r = clusterOnce(verts, tris, cell);
    const score = Math.abs(r.tris.length - target);
    if (!best || score < best.score) best = { ...r, cell, score };
    if (r.tris.length <= target && cell > maxCell) break;
    if (cell >= maxCell) break;
    cell = Math.min(maxCell, cell * 1.45);
    if (r.tris.length < target * 0.55) break;
  }
  return best;
}
// ---------- detalle low-poly (coords globales; se pasan a local al final) ----------
const sub2 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross2 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot2 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function addQuad(T, a, b, c, d, dir) {
  const n = cross2(sub2(b, a), sub2(c, a));
  if (dot2(n, dir) < 0) { T.push([a, d, c], [a, c, b]); } else { T.push([a, b, c], [a, c, b]); }
}
function addBox(T, min, max, skip = []) {
  const [x0, y0, z0] = min, [x1, y1, z1] = max;
  const F = (k) => !skip.includes(k);
  if (F("+x")) addQuad(T, [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0]);
  if (F("-x")) addQuad(T, [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0], [-1, 0, 0]);
  if (F("+y")) addQuad(T, [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0]);
  if (F("-y")) addQuad(T, [x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [0, -1, 0]);
  if (F("+z")) addQuad(T, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
  if (F("-z")) addQuad(T, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]);
}
function addEjectionPort(T, x0, x1, y0, y1, w, zBase, zTop, depth) {
  const O = [x0 - w, x1 + w, y0 - w, y1 + w], zBot = zTop - depth;
  addQuad(T, [O[0], O[2], zTop], [O[1], O[2], zTop], [x1, y0, zTop], [x0, y0, zTop], [0, 0, 1]);
  addQuad(T, [O[0], O[3], zTop], [O[1], O[3], zTop], [x1, y1, zTop], [x0, y1, zTop], [0, 0, 1]);
  addQuad(T, [O[0], O[2], zTop], [x0, y0, zTop], [x0, y1, zTop], [O[0], O[3], zTop], [0, 0, 1]);
  addQuad(T, [O[1], O[2], zTop], [x1, y0, zTop], [x1, y1, zTop], [O[1], O[3], zTop], [0, 0, 1]);
  addQuad(T, [O[0], O[2], zBase], [O[1], O[2], zBase], [O[1], O[2], zTop], [O[0], O[2], zTop], [0, -1, 0]);
  addQuad(T, [O[0], O[3], zBase], [O[1], O[3], zBase], [O[1], O[3], zTop], [O[0], O[3], zTop], [0, 1, 0]);
  addQuad(T, [O[0], O[2], zBase], [O[0], O[3], zBase], [O[0], O[3], zTop], [O[0], O[2], zTop], [-1, 0, 0]);
  addQuad(T, [O[1], O[2], zBase], [O[1], O[3], zBase], [O[1], O[3], zTop], [O[1], O[2], zTop], [1, 0, 0]);
  addQuad(T, [x0, y0, zTop], [x1, y0, zTop], [x1, y0, zBot], [x0, y0, zBot], [0, 1, 0]);
  addQuad(T, [x0, y1, zTop], [x1, y1, zTop], [x1, y1, zBot], [x0, y1, zBot], [0, -1, 0]);
  addQuad(T, [x0, y0, zTop], [x0, y1, zTop], [x0, y1, zBot], [x0, y0, zBot], [1, 0, 0]);
  addQuad(T, [x1, y0, zTop], [x1, y1, zTop], [x1, y1, zBot], [x1, y0, zBot], [-1, 0, 0]);
  addQuad(T, [x0, y0, zBot], [x1, y0, zBot], [x1, y1, zBot], [x0, y1, zBot], [0, 0, 1]);
}
function addHexScrew(T, cx, cy, r, z0, z1, dirZ) {
  const pts = [];
  for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3 + Math.PI / 6; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  for (let k = 0; k < 6; k++) {
    const p = pts[k], q = pts[(k + 1) % 6];
    const mx = (p[0] + q[0]) / 2 - cx, my = (p[1] + q[1]) / 2 - cy;
    addQuad(T, [p[0], p[1], z0], [q[0], q[1], z0], [q[0], q[1], z1], [p[0], p[1], z1], [mx, my, 0]);
    T.push(dirZ > 0 ? [[cx, cy, z1], [p[0], p[1], z1], [q[0], q[1], z1]] : [[cx, cy, z1], [q[0], q[1], z1], [p[0], p[1], z1]]);
  }
}
function addCylX(T, x0, x1, cy, cz, r, sides = 16) {
  for (let k = 0; k < sides; k++) {
    const a0 = (k * 2 * Math.PI) / sides, a1 = ((k + 1) * 2 * Math.PI) / sides;
    const p = [cy + Math.cos(a0) * r, cz + Math.sin(a0) * r], q = [cy + Math.cos(a1) * r, cz + Math.sin(a1) * r];
    const my = (p[0] + q[0]) / 2 - cy, mz = (p[1] + q[1]) / 2 - cz;
    addQuad(T, [x0, p[0], p[1]], [x0, q[0], q[1]], [x1, q[0], q[1]], [x1, p[0], p[1]], [0, my, mz]);
  }
}
function mergeExtras(verts, tris, T) {
  for (const [a, b, c] of T) {
    const i = verts.length;
    for (const p of [a, b, c]) verts.push([p[0], p[1], p[2]]);
    tris.push([i, i + 1, i + 2]);
  }
}
function surfZ(verts, x0, x1, y0, y1, side) {
  let m = 0;
  for (const v of verts) if (v[0] >= x0 && v[0] <= x1 && v[1] >= y0 && v[1] <= y1) m = Math.max(m, side > 0 ? v[2] : -v[2]);
  return m;
}

// ---------- carga desde el commit base ----------
const gitShow = (rel) => execFileSync("git", ["show", `${REF}:${rel}`], { cwd: ROOT, maxBuffer: 64 << 20 });
const manText0 = gitShow(`${DIR}/manifest.json`).toString("utf8");
const man0 = JSON.parse(manText0);
const catText0 = gitShow("raw/kit39/catalogo.json").toString("utf8");
const ens0 = parseGLB(gitShow(`${DIR}/fusil_3_ensamblada.glb`));

const PIECES = Object.keys(man0.piezas);
const TARGETS = { cuerpo: 750, guardamanos_canon: 700, culata: 300, empunadura: 260, cargador: 170 };
const MAXCELL = { cuerpo: 0.007, guardamanos_canon: 0.007, culata: 0.007, empunadura: 0.0032, cargador: 0.006 };
const nodeT = new Map(), anchorNodes0 = [];
for (const nd of ens0.json.nodes) {
  if (nd.mesh !== undefined) nodeT.set(nd.name, nd.translation ?? [0, 0, 0]);
  else anchorNodes0.push({ name: nd.name, translation: nd.translation ?? [0, 0, 0] });
}
const posOf = (name) => man0.piezas[name].posicion_en_arma;
function loadPiece(name) {
  const ni = ens0.json.nodes.findIndex((n) => n.name === name && n.mesh !== undefined);
  if (ni < 0) throw new Error("nodo no hallado: " + name);
  const prim = ens0.json.meshes[ens0.json.nodes[ni].mesh].primitives[0];
  const { pos, idx } = readPrim(ens0.json, ens0.bin, prim);
  const pc = indexVerts(pos, idx);
  pc.mat = prim.material !== undefined ? structuredClone(ens0.json.materials[prim.material]) : undefined;
  return pc;
}

const report = [], loaded = {};
for (const name of PIECES) {
  const pc = loadPiece(name);
  const pos = posOf(name);
  let g = pc.verts.map((v) => [v[0] + pos[0], v[1] + pos[1], v[2] + pos[2]]);
  let tris = pc.tris;
  const before = bbox(g);
  const trisBefore = tris.length;
  let extra = [], info = "";
  if (name === "guardamanos_canon") {
    for (const v of g) if (!isBarrel(v)) v[1] = squashY(v[0], v[1]);
    const mv = chamfer(g, tris, 0.04);
    const r = zScaleTo(g, 0.0352, ZC, isBarrel);
    const dec = decimate(g, tris, TARGETS[name], MAXCELL[name]); g = dec.verts; tris = dec.tris;
    // banda del guardamanos (4 lamas) en x 0.305..0.335 según la sección real decimada
    const band = g.filter((v) => v[0] >= 0.305 && v[0] <= 0.335 && !isBarrel(v));
    const bb = bbox(band), p = 0.0015;
    addBox(extra, [0.305, bb.max[1] - 0.003, bb.min[2] - p], [0.335, bb.max[1] + p, bb.max[2] + p]);
    addBox(extra, [0.305, bb.min[1] - p, bb.min[2] - p], [0.335, bb.min[1] + 0.003, bb.max[2] + p]);
    addBox(extra, [0.305, bb.min[1], bb.max[2] - 0.003], [0.335, bb.max[1], bb.max[2] + p]);
    addBox(extra, [0.305, bb.min[1], bb.min[2] - p], [0.335, bb.max[1], bb.min[2] + 0.003]);
    // lugs del rail superior (7), altura medida por lug
    let lugs = 0;
    for (let k = 0; k < 7; k++) {
      const x0 = 0.238 + k * 0.018;
      const top = surfZ(g, x0 - 0.002, x0 + 0.010, 0.26, 0.32, 1);
      const topY = Math.max(...g.filter((v) => v[0] >= x0 - 0.002 && v[0] <= x0 + 0.010 && Math.abs(v[2] - ZC) <= 0.02).map((v) => v[1]), 0);
      if (topY > 0) { addBox(extra, [x0, topY - 0.001, ZC - 0.015], [x0 + 0.008, topY + 0.003, ZC + 0.015], ["-y"]); lugs++; }
    }
    // anillo de boca (16 lados) sobre el cañón
    addCylX(extra, 0.552, 0.580, A, ZC, 0.0215, 16);
    mergeExtras(g, tris, extra);
    info = `squash x0,42, chamfer=${mv}v, zEscala s=${r.s.toFixed(3)}, cluster celda=${dec.cell.toFixed(4)} -> ${dec.tris.length} tris, banda+lugs(${lugs})+anillo`;
  } else if (name === "cuerpo") {
    const mv = chamfer(g, tris, 0.045);
    const r = zScaleTo(g, 0.0352, 0);
    const dec = decimate(g, tris, TARGETS[name], MAXCELL[name]); g = dec.verts; tris = dec.tris;
    addEjectionPort(extra, 0.035, 0.105, 0.218, 0.252, 0.0022, 0.0352 + 0.0012 - 0.004, 0.0352 + 0.0012, 0.0028);
    addHexScrew(extra, -0.145, 0.205, 0.006, 0.0335, 0.0368, 1);
    addHexScrew(extra, 0.155, 0.260, 0.006, 0.0335, 0.0368, 1);
    addHexScrew(extra, -0.145, 0.205, 0.006, -0.0335, -0.0368, -1);
    mergeExtras(g, tris, extra);
    info = `chamfer=${mv}v, zEscala s=${r.s.toFixed(3)}, cluster celda=${dec.cell.toFixed(4)} -> ${dec.tris.length} tris, ventana expulsión + 3 tornillos hex`;
  } else if (name === "culata") {
    const mv = chamfer(g, tris, 0.02);
    const r = zScaleTo(g, 0.034, ZC);
    const dec = decimate(g, tris, TARGETS[name], MAXCELL[name]); g = dec.verts; tris = dec.tris;
    const zp = surfZ(g, -0.35, -0.32, 0.16, 0.20, 1), zn = surfZ(g, -0.35, -0.32, 0.16, 0.20, -1);
    if (zp > 0) addHexScrew(extra, -0.335, 0.18, 0.006, zp - 0.002, zp + 0.0022, 1);
    if (zn > 0) addHexScrew(extra, -0.335, 0.18, 0.006, -(zn - 0.002), -(zn + 0.0022), -1);
    mergeExtras(g, tris, extra);
    info = `chamfer=${mv}v, zEscala s=${r.s.toFixed(3)}, cluster celda=${dec.cell.toFixed(4)} -> ${dec.tris.length} tris, 2 tornillos hex`;
  } else if (name === "empunadura") {
    const mv = chamfer(g, tris, 0.04);
    const r = zScaleTo(g, 0.037, 0);
    const dec = decimate(g, tris, TARGETS[name], MAXCELL[name]); g = dec.verts; tris = dec.tris;
    const zp = surfZ(g, -0.215, -0.185, 0.08, 0.13, 1), zn = surfZ(g, -0.215, -0.185, 0.08, 0.13, -1);
    if (zp > 0) addHexScrew(extra, -0.20, 0.105, 0.0055, zp - 0.002, zp + 0.0022, 1);
    if (zn > 0) addHexScrew(extra, -0.20, 0.105, 0.0055, -(zn - 0.002), -(zn + 0.0022), -1);
    mergeExtras(g, tris, extra);
    info = `chamfer=${mv}v, zEscala s=${r.s.toFixed(3)}, cluster celda=${dec.cell.toFixed(4)} -> ${dec.tris.length} tris, 2 tornillos hex (guardamonte fino conservado, celda<=3,2mm)`;
  } else if (name === "cargador") {
    const dec = decimate(g, tris, TARGETS[name], MAXCELL[name]); g = dec.verts; tris = dec.tris;
    addBox(extra, [0.054, -0.004, ZC - 0.0288], [0.171, 0.009, ZC + 0.0288]); // baseplate
    addBox(extra, [0.056, 0.110, ZC - 0.0282], [0.169, 0.1245, ZC + 0.0282]); // collar superior
    mergeExtras(g, tris, extra);
    info = `cluster celda=${dec.cell.toFixed(4)} -> ${dec.tris.length} tris, baseplate + collar`;
  }
  // Sin segmentar en raw: el conversor subdivide con tope 3x/malla (medido en fusil_2: ~2,1x).
  const after = bbox(g);
  const local = g.map((v) => [v[0] - pos[0], v[1] - pos[1], v[2] - pos[2]]);
  loaded[name] = { verts: local, tris, mat: pc.mat, translation: pos };
  report.push({ name, trisBefore, tris: tris.length, before, after, info });
}

// ---------- anclas que siguen a la superficie (resto, intactas) ----------
const movedAnchors = {};
for (const a of anchorNodes0) {
  if (a.name.includes("frontal")) {
    a.translation = [a.translation[0], +squashY(a.translation[0], a.translation[1]).toFixed(4), a.translation[2]];
    movedAnchors[a.name] = a.translation;
  } else if (a.name.includes("inferior")) {
    a.translation = [a.translation[0], +squashY(a.translation[0], a.translation[1]).toFixed(4), a.translation[2]];
    movedAnchors[a.name] = a.translation;
  }
}

// ---------- escritura GLB ----------
const items = PIECES.map((n) => ({ name: n, verts: loaded[n].verts, tris: loaded[n].tris, translation: loaded[n].translation, mat: loaded[n].mat }));
writeFileSync(path.join(ROOT, DIR, "fusil_3_ensamblada.glb"), writeGLB(items, anchorNodes0));
const total = PIECES.reduce((s, n) => s + loaded[n].tris.length, 0);
console.log("glb escrita. total tris raw:", total);

// ---------- manifest (parcheo de texto, conserva formato) ----------
let manText = manText0;
const num = (v) => (Number.isInteger(v) ? String(v) : String(+v.toFixed(4)));
const arrBlock = (field, vals, indent = "   ") => `${indent}"${field}": [\n${vals.map((v) => `${indent} ${num(v)}`).join(",\n")}\n${indent}]`;
const newSec = {};
for (const name of PIECES) {
  const i = manText.indexOf(`"${name}": {`);
  if (i < 0) throw new Error("pieza no hallada en manifest: " + name);
  const end = manText.indexOf("\n  }", i);
  let blk = manText.slice(i, end);
  const b = bbox(loaded[name].verts);
  blk = blk.replace(/"triangulos": \d+/, `"triangulos": ${loaded[name].tris.length}`);
  blk = blk.replace(/   "bbox_local_min": \[[\s\S]*?\n   \]/, arrBlock("bbox_local_min", b.min.map((v) => +v.toFixed(4))));
  blk = blk.replace(/   "bbox_local_max": \[[\s\S]*?\n   \]/, arrBlock("bbox_local_max", b.max.map((v) => +v.toFixed(4))));
  const si = blk.indexOf('"seccion_union_m": {');
  if (si >= 0) {
    let sec = blk.slice(si);
    const lv = loaded[name].verts;
    let face;
    if (name === "guardamanos_canon") face = lv.filter((v) => v[0] <= 0.0025);
    else if (name === "culata") face = lv.filter((v) => v[0] >= -0.0025);
    else face = lv.filter((v) => v[1] >= -0.0025);
    if (face.length < 3) throw new Error(`cara de unión sin vértices en ${name} (${face.length})`);
    const fb = bbox(face);
    const alto = +(fb.max[1] - fb.min[1]).toFixed(4), ancho = +(fb.max[2] - fb.min[2]).toFixed(4), largo = +(fb.max[0] - fb.min[0]).toFixed(4);
    newSec[name] = sec.includes('"alto"') ? { alto, ancho } : { largo, ancho };
    if (sec.includes('"alto":')) sec = sec.replace(/"alto": [\d.]+/, `"alto": ${alto}`);
    if (sec.includes('"ancho":')) sec = sec.replace(/"ancho": [\d.]+/, `"ancho": ${ancho}`);
    if (sec.includes('"largo":')) sec = sec.replace(/"largo": [\d.]+/, `"largo": ${largo}`);
    blk = blk.slice(0, si) + sec;
    console.log(`sección ${name}: cara ${face.length}v -> ${JSON.stringify(newSec[name])} (antes ${JSON.stringify(man0.piezas[name].seccion_union_m)})`);
  }
  manText = manText.slice(0, i) + blk + manText.slice(end);
}
for (const [k, v] of Object.entries(movedAnchors)) {
  const ai = manText.indexOf(`"${k}": [`);
  if (ai < 0) throw new Error(`ancla ${k} no hallada en manifest`);
  const ae = manText.indexOf("]", ai);
  manText = manText.slice(0, ai) + `"${k}": [\n   ${v.map(num).join(",\n   ")}\n  ` + manText.slice(ae);
}
manText = manText.replace(/"triangulos_total": \d+/, `"triangulos_total": ${total}`);
// alto_m / largo_m globales desde las piezas
{
  const gbox = (getB, usePos) => {
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (const n of PIECES) { const b = getB(n), p = usePos ? man0.piezas[n].posicion_en_arma : [0, 0, 0]; for (let c = 0; c < 3; c++) { mn[c] = Math.min(mn[c], p[c] + b.min[c]); mx[c] = Math.max(mx[c], p[c] + b.max[c]); } }
    return { min: mn, max: mx };
  };
  const newG = gbox((n) => bbox(loaded[n].verts), true);
  const newAlto = +(newG.max[1] - newG.min[1]).toFixed(4), newLargo = +(newG.max[0] - newG.min[0]).toFixed(4);
  console.log(`global: alto ${man0.alto_m}->${newAlto}, largo ${man0.largo_m}->${newLargo}`);
  if (Math.abs(newAlto - man0.alto_m) > 0.0005) manText = manText.replace(/"alto_m": [\d.]+/, `"alto_m": ${newAlto}`);
  if (Math.abs(newLargo - man0.largo_m) > 0.0005) manText = manText.replace(/"largo_m": [\d.]+/, `"largo_m": ${newLargo}`);
}
JSON.parse(manText);
writeFileSync(path.join(ROOT, DIR, "manifest.json"), manText);

// ---------- catálogo raw ----------
let catText = catText0;
{
  const i0 = catText.indexOf('"nombre": "fusil_3"');
  if (i0 < 0) throw new Error("fusil_3 no hallado en catálogo");
  let i1 = catText.indexOf('"nombre":', i0 + 10);
  if (i1 < 0) i1 = catText.length;
  let span = catText.slice(i0, i1);
  span = span.replace(/"triangulos_total": \d+/, `"triangulos_total": ${total}`);
  for (const name of PIECES) {
    const pi = span.indexOf(`"${name}": {`);
    if (pi < 0) throw new Error(`pieza ${name} no hallada en catálogo`);
    const pe = span.indexOf("\n   }", pi);
    let blk = span.slice(pi, pe);
    blk = blk.replace(/"triangulos": \d+/, `"triangulos": ${loaded[name].tris.length}`);
    const s = newSec[name];
    if (s) {
      if (blk.includes('"alto":')) blk = blk.replace(/"alto": [\d.]+/, `"alto": ${s.alto}`);
      if (blk.includes('"ancho":')) blk = blk.replace(/"ancho": [\d.]+/, `"ancho": ${s.ancho}`);
      if (blk.includes('"largo":')) blk = blk.replace(/"largo": [\d.]+/, `"largo": ${s.largo}`);
    }
    span = span.slice(0, pi) + blk + span.slice(pe);
  }
  for (const [k, v] of Object.entries(movedAnchors)) {
    const ai = span.indexOf(`"${k}": [`);
    if (ai >= 0) {
      const ae = span.indexOf("]", ai);
      span = span.slice(0, ai) + `"${k}": [\n    ${v.map(num).join(",\n    ")}\n   ` + span.slice(ae);
    }
  }
  catText = catText.slice(0, i0) + span + catText.slice(i1);
  JSON.parse(catText);
  writeFileSync(path.join(ROOT, "raw/kit39/catalogo.json"), catText);
  console.log("catálogo parcheado");
}

// ---------- informe ----------
console.log("\n=== ANTES/DESPUÉS ===");
for (const r of report) {
  const sz = (b) => b.max.map((v, i) => +(v - b.min[i]).toFixed(4)).join("×");
  console.log(`${r.name}: tris ${r.trisBefore}->${r.tris} | antes size ${sz(r.before)} | después size ${sz(r.after)}`);
  console.log(`   ${r.info}`);
}
console.log(`total tris raw=${total} (<6000: ${total < 6000})`);
const manNew = JSON.parse(readFileSync(path.join(ROOT, DIR, "manifest.json"), "utf8"));
const SIX = ["cara_culata", "cara_guardamanos", "cara_empunadura", "pozo_cargador", "raíl_superior", "boca"];
let okAnch = true;
for (const k of SIX) {
  if (JSON.stringify(man0.anclas[k]) !== JSON.stringify(manNew.anclas[k])) { okAnch = false; console.log(`ANCLA ROMPIDA ${k}: ${JSON.stringify(man0.anclas[k])} -> ${JSON.stringify(manNew.anclas[k])}`); }
}
console.log(`anclas contrato intactas: ${okAnch}; movidas: ${JSON.stringify(movedAnchors)}`);
console.log(`piezas: ${PIECES.join(",")} | ausentes: ${JSON.stringify(manNew.piezas_ausentes)} | mira_integrada: ${manNew.mira_integrada}`);
