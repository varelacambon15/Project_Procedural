// Rework puntual de FUSIL_7 (raw/kit39/fusil_7), reproducible desde el commit base.
// Uso: node tools/fusil-7-rework.mjs
// Crítica: guardamanos tan alto como el cajón; grosor 7,4-8,3 cm; culata ~6 cm; cajón pegado al armazón.
// Hace: baja el guardamanos 65 %, estrecha el grosor, separa cajón/armazón, bisel 1,6 mm, ventana de
// expulsión, cantonera de goma, raíl con ranuras. Reescribe GLB, manifest y catálogo raw.
import { writeFileSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REF = process.argv[2] || "ee3469e";
const DIR = "raw/kit39/fusil_7";

// ---------- GLB mínimo (sin dependencias) ----------
function parseGLB(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error("no es GLB");
  const total = dv.getUint32(8, true);
  let off = 12, json = null, bin = null;
  while (off < total) {
    const len = dv.getUint32(off, true);
    const type = dv.getUint32(off + 4, true);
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
  dv.setUint32(0, 0x46546c67, true);
  dv.setUint32(4, 2, true);
  dv.setUint32(8, total, true);
  let off = 12;
  dv.setUint32(off, enc.length + ePad, true);
  dv.setUint32(off + 4, 0x4e4f534a, true);
  enc.copy(out, off + 8);
  for (let k = 0; k < ePad; k++) out[off + 8 + enc.length + k] = 0x20; // padding con espacios (JSON válido)
  off += 8 + enc.length + ePad;
  if (bin.length) {
    dv.setUint32(off, bin.length + bPad, true);
    dv.setUint32(off + 4, 0x004e4942, true);
    bin.copy(out, off + 8);
  }
  return out;
}

function accReader(json, bin, accIdx) {
  const acc = json.accessors[accIdx];
  const bv = json.bufferViews[acc.bufferView];
  const start = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const n = { 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[acc.componentType];
  const Ctor = { 1: Uint8Array, 2: acc.componentType === 5122 ? Int16Array : Uint16Array, 4: acc.componentType === 5126 ? Float32Array : Uint32Array }[n];
  const arr = new Ctor(bin.buffer, bin.byteOffset + start, acc.count * ({ SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[acc.type]));
  return { arr, count: acc.count, type: acc.type };
}

// Lee una primitiva como {pos: Float32Array, nrm: Float32Array|null, idx: number[]}
function readPrim(json, bin, prim) {
  const { arr: pa, count } = accReader(json, bin, prim.attributes.POSITION);
  const pos = Float32Array.from(pa);
  let nrm = null;
  if (prim.attributes.NORMAL !== undefined) nrm = Float32Array.from(accReader(json, bin, prim.attributes.NORMAL).arr);
  let idx;
  if (prim.indices !== undefined) idx = Array.from(accReader(json, bin, prim.indices).arr);
  else idx = Array.from({ length: count }, (_, i) => i);
  return { pos, nrm, idx };
}

// Dedup por hash de posición 1e-6 → {verts, tris}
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
  for (let i = 0; i < arr.length; i += 3) for (let a = 0; a < 3; a++) {
    const v = arr[i + a];
    if (v < min[a]) min[a] = v;
    if (v > max[a]) max[a] = v;
  }
  return { min, max };
}

// Serializa {verts, tris} a GLB plano (normales por cara). items: [{name, verts, tris}] + nodes extra (anclas).
// nodesSpec: [{name, translation}] para anclas; las piezas usan nodes [{name, mesh, translation}]
function writeGLB(items, anchorNodes, nameForMesh) {
  const json = {
    asset: { version: "2.0", generator: "fusil-7-rework" },
    scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [],
    materials: items.map((it) => {
      if (!it.mat) return { name: `mat_${it.name}`, pbrMetallicRoughness: { baseColorFactor: [0.5, 0.5, 0.5, 1], metallicFactor: 0, roughnessFactor: 1 } };
      const m = structuredClone(it.mat);
      for (const k of Object.keys(m)) if (/Texture$/.test(k)) delete m[k]; // sin texturas (contrato)
      return m;
    }),
    accessors: [], bufferViews: [], buffers: [],
  };
  const parts = [];
  let off = 0;
  const align4 = () => { const p = (4 - (off % 4)) % 4; if (p) { parts.push(Buffer.alloc(p)); off += p; } };
  items.forEach((it, mi) => {
    const n = it.verts.length;
    const flatPos = new Float32Array(it.tris.length * 9);
    const flatNrm = new Float32Array(it.tris.length * 9);
    const flatIdx = new Array(it.tris.length * 3);
    for (let ti = 0; ti < it.tris.length; ti++) {
      const [a, b, c] = it.tris[ti];
      const va = it.verts[a], vb = it.verts[b], vc = it.verts[c];
      const ux = vb[0] - va[0], uy = vb[1] - va[1], uz = vb[2] - va[2];
      const wx = vc[0] - va[0], wy = vc[1] - va[1], wz = vc[2] - va[2];
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
      const o = ti * 9;
      const vs = [va, vb, vc];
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
    const posAcc = json.accessors.length;
    json.accessors.push({ bufferView: json.bufferViews.length, componentType: 5126, count: flatPos.length / 3, type: "VEC3", min: bbox3(flatPos).min, max: bbox3(flatPos).max });
    json.bufferViews.push({ buffer: 0, byteOffset: oPos, byteLength: posB.length, target: 34962 });
    const nrmAcc = json.accessors.length;
    json.accessors.push({ bufferView: json.bufferViews.length, componentType: 5126, count: flatNrm.length / 3, type: "VEC3", min: [-1, -1, -1], max: [1, 1, 1] });
    json.bufferViews.push({ buffer: 0, byteOffset: oNrm, byteLength: nrmB.length, target: 34962 });
    const idxAcc = json.accessors.length;
    json.accessors.push({ bufferView: json.bufferViews.length, componentType: big ? 5125 : 5123, count: flatIdx.length, type: "SCALAR" });
    json.bufferViews.push({ buffer: 0, byteOffset: oIdx, byteLength: idxB.length, target: 34963 });
    json.meshes.push({ name: nameForMesh?.[mi] ?? it.name, primitives: [{ attributes: { POSITION: posAcc, NORMAL: nrmAcc }, indices: idxAcc, material: mi }] });
    json.scenes[0].nodes.push(json.nodes.length);
    json.nodes.push({ name: nameForMesh?.[mi] ?? it.name, mesh: mi, ...(it.translation ? { translation: it.translation } : {}) });
    it._tris = flatIdx.length / 3;
  });
  for (const a of anchorNodes ?? []) {
    json.scenes[0].nodes.push(json.nodes.length);
    json.nodes.push({ name: a.name, translation: a.translation });
  }
  json.buffers = [{ byteLength: off }];
  return buildGLB(json, Buffer.concat(parts));
}

// ---------- transformaciones (coords de arma; la pieza se lleva en local) ----------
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
    if (!trisByGroup.has(k)) trisByGroup.set(k, []);
    trisByGroup.get(k).push(ti);
  });
  let moved = 0;
  for (const [k, gverts] of groups) {
    if (zMin && k < zMin) continue;
    const gtris = trisByGroup.get(k);
    if (!gtris || gverts.size < 12 || gtris.length < 4) continue;
    const ec = new Map();
    for (const ti of gtris) {
      const t = tris[ti];
      for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
        const key = a < b ? `${a},${b}` : `${b},${a}`;
        ec.set(key, (ec.get(key) ?? 0) + 1);
      }
    }
    const boundary = new Set();
    for (const [key, c] of ec) if (c === 1) { const [a, b] = key.split(",").map(Number); boundary.add(a); boundary.add(b); }
    let gx0 = Infinity, gx1 = -Infinity, gy0 = Infinity, gy1 = -Infinity, sx = 0, sy = 0;
    for (const i of gverts) {
      const v = verts[i];
      gx0 = Math.min(gx0, v[0]); gx1 = Math.max(gx1, v[0]);
      gy0 = Math.min(gy0, v[1]); gy1 = Math.max(gy1, v[1]);
      sx += v[0]; sy += v[1];
    }
    const cx = sx / gverts.size, cy = sy / gverts.size;
    const c = Math.min(0.0016, 0.2 * Math.min(gx1 - gx0, gy1 - gy0));
    if (c <= 0) continue;
    for (const i of boundary) {
      const v = verts[i];
      if (v[0] <= xmin + 0.002 || v[0] >= xmax - 0.002) continue; // extremos X intactos (juntas)
      const dx = cx - v[0], dy = cy - v[1], l = Math.hypot(dx, dy);
      if (l > 1e-9) { v[0] += (dx / l) * c; v[1] += (dy / l) * c; }
      if (v[2] > 0) v[2] -= c; else if (v[2] < 0) v[2] += c;
      moved++;
    }
  }
  return moved;
}

function zremap(verts, target) {
  let zmax = 0;
  for (const v of verts) zmax = Math.max(zmax, Math.abs(v[2]));
  if (zmax <= 0.041) return { zmax, s: 0 };
  const s = (target - 0.039) / (zmax - 0.041);
  for (const v of verts) {
    const a = Math.abs(v[2]), sg = v[2] < 0 ? -1 : 1;
    v[2] = sg * (a <= 0.041 ? a * 0.95122 : 0.039 + (a - 0.041) * s);
  }
  return { zmax, s };
}

function yscaleGuardamanos(verts) {
  const A = 0.1913;
  for (const v of verts) {
    const x = v[0];
    let k = x <= 0.35 ? 0.35 : x >= 0.36 ? 1 : 0.35 + ((x - 0.35) / 0.01) * 0.65;
    if (x >= 0.3 && Math.abs(v[1] - A) <= 0.025 && Math.abs(v[2]) <= 0.025) k = 1; // cañón
    v[1] = A + (v[1] - A) * k;
  }
}

function insetArmazon(verts) {
  let n = 0;
  for (const v of verts) {
    const seam = v[0] < -0.1307 ? 0.15595 : 0.16;
    if (v[1] < seam && Math.abs(v[2]) > 0.04) { v[2] *= 0.88; n++; }
  }
  return n;
}

function cutRear(verts, rearTarget = -0.513) {
  const xmin = Math.min(...verts.map((v) => v[0]));
  if (xmin > -0.515) return { xmin, delta: 0, n: 0 };
  const delta = rearTarget - xmin;
  let n = 0;
  for (const v of verts) if (v[0] <= -0.515) { v[0] += delta; n++; }
  return { xmin, delta, n };
}

function bbox(verts) {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const v of verts) for (let c = 0; c < 3; c++) { if (v[c] < mn[c]) mn[c] = v[c]; if (v[c] > mx[c]) mx[c] = v[c]; }
  return { min: mn, max: mx };
}

// ---------- detalle low-poly (trianqs. globales; se pasan a local al final) ----------
const sub2 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross2 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot2 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const addTri = (T, a, b, c) => T.push([a, b, c]);
function addQuad(T, a, b, c, d, dir) {
  const n = cross2(sub2(b, a), sub2(c, a));
  if (dot2(n, dir) < 0) { addTri(T, a, d, c); addTri(T, a, c, b); } else { addTri(T, a, b, c); addTri(T, a, c, b); }
}
function addPoly(T, pts, dir) {
  const n0 = cross2(sub2(pts[1], pts[0]), sub2(pts[2], pts[0]));
  const q = dot2(n0, dir) < 0 ? [...pts].reverse() : pts;
  for (let i = 1; i < q.length - 1; i++) addTri(T, q[0], q[i], q[i + 1]);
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
// Ventana de expulsión hundida con marco biselado (cara +Z), misma convención que SR410.
function addEjectionPort(T, x0, x1, y0, y1, w, zBase, zTop, depth) {
  const O = [x0 - w, x1 + w, y0 - w, y1 + w];
  const zBot = zTop - depth;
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
// Cantonera de goma: prisma + bisel trasero de 2 mm (perfil [y,z] ya expandido).
function addButtpad(T, profile, x0, x1, x2, inset = 0.002) {
  const n = profile.length;
  const cy = profile.reduce((s, p) => s + p[0], 0) / n, cz = profile.reduce((s, p) => s + p[1], 0) / n;
  const Q = profile.map(([y, z]) => {
    const dy = cy - y, dz = cz - z, l = Math.hypot(dy, dz) || 1;
    return [y + (dy / l) * inset, z + (dz / l) * inset];
  });
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, p = profile[i], q = profile[j], pq = Q[i], qq = Q[j];
    const my = (p[0] + q[0]) / 2 - cy, mz = (p[1] + q[1]) / 2 - cz;
    addQuad(T, [x0, p[0], p[1]], [x0, q[0], q[1]], [x1, q[0], q[1]], [x1, p[0], p[1]], [0, my, mz]);
    addQuad(T, [x1, p[0], p[1]], [x1, q[0], q[1]], [x2, qq[0], qq[1]], [x2, pq[0], pq[1]], [-Math.hypot(my, mz) * 0.8, my, mz]);
  }
  addPoly(T, Q.map(([y, z]) => [x2, y, z]), [-1, 0, 0]);
  addPoly(T, profile.map(([y, z]) => [x0, y, z]), [1, 0, 0]);
}
// Une tris GLOBALES a la pieza (la conversión a local se hace al final, una sola vez)
function mergeExtras(verts, tris, T) {
  for (const [a, b, c] of T) {
    const i = verts.length;
    for (const p of [a, b, c]) verts.push([p[0], p[1], p[2]]);
    tris.push([i, i + 1, i + 2]);
  }
}

// ---------- carga desde el commit base ----------
const gitShow = (rel) => execFileSync("git", ["show", `${REF}:${rel}`], { cwd: ROOT, maxBuffer: 64 << 20 });
const manText0 = gitShow(`${DIR}/manifest.json`).toString("utf8");
const man0 = JSON.parse(manText0);
const catText0 = gitShow("raw/kit39/catalogo.json").toString("utf8");
const ens0 = parseGLB(gitShow(`${DIR}/fusil_7_ensamblada.glb`));

const PIEZAS = ["guardamanos_canon", "empunadura", "cargador", "mira", "cuerpo", "culata"];
const TOUCH = ["cuerpo", "guardamanos_canon", "culata", "empunadura"];

// nodos del ensamblada: piezas (mesh) y anclas (vacías)
const nodeT = new Map(), anchorNodes0 = [];
for (const nd of ens0.json.nodes) {
  if (nd.mesh !== undefined) nodeT.set(nd.name, nd.translation ?? [0, 0, 0]);
  else anchorNodes0.push({ name: nd.name, translation: nd.translation ?? [0, 0, 0] });
}
const posOf = (name) => man0.piezas[name].posicion_en_arma;

// lee pieza del ensamblada original (coords locales + nodo con la posición) → {verts, tris, mat}
function loadPieceFile(name) {
  const ni = ens0.json.nodes.findIndex((n) => n.name === name && n.mesh !== undefined);
  if (ni < 0) throw new Error(`nodo ${name} no hallado en ensamblada`);
  const mesh = ens0.json.meshes[ens0.json.nodes[ni].mesh];
  if (mesh.primitives.length > 1) throw new Error(`varias primitivas en ${name}`);
  const prim = mesh.primitives[0];
  const { pos, idx } = readPrim(ens0.json, ens0.bin, prim);
  const { verts, tris } = indexVerts(pos, idx);
  const mat = prim.material !== undefined ? structuredClone(ens0.json.materials[prim.material]) : undefined;
  return { verts, tris, mat };
}

const report = [];
const loaded = {};
for (const name of TOUCH) {
  const pc = loadPieceFile(name);
  const pos = posOf(name);
  const g = pc.verts.map((v) => [v[0] + pos[0], v[1] + pos[1], v[2] + pos[2]]); // a global
  const before = bbox(g);
  let extra = [];
  let info = "";
  if (name === "guardamanos_canon") {
    yscaleGuardamanos(g);
    const mv = chamfer(g, pc.tris, 0.03);
    const r = zremap(g, 0.042755);
    // raíl con ranuras: 7 lugs de 8 mm con huecos de 10 mm sobre el raíl superior
    let railTop = 0, railZ = 0.01522;
    for (const v of g) if (v[0] >= 0.07 && v[0] <= 0.21 && v[1] >= 0.2195 && v[1] <= 0.2215) {
      if (v[1] > railTop) railTop = v[1];
      railZ = Math.max(railZ, Math.abs(v[2]));
    }
    if (!railTop) throw new Error("raíl del guardamanos no hallado");
    for (let k = 0; k < 7; k++) {
      const x0 = 0.075 + k * 0.018;
      addBox(extra, [x0, railTop - 0.001, -railZ], [x0 + 0.008, railTop + 0.003, railZ], ["-y"]);
    }
    info = `yscale k=0.35, chamfer=${mv}v, zremap zmax=${r.zmax.toFixed(4)} s=${r.s.toFixed(4)}, lugs 7×(8mm) railTop=${railTop.toFixed(5)} railZ=${railZ.toFixed(5)}`;
  } else if (name === "cuerpo") {
    const mv = chamfer(g, pc.tris, 0.03);
    const r = zremap(g, 0.042755);
    const nIns = insetArmazon(g);
    const zTop = 0.042755 + 0.0015;
    addEjectionPort(extra, -0.11, -0.055, 0.186, 0.22, 0.0022, zTop - 0.004 - 0.0005, zTop, 0.004);
    info = `chamfer=${mv}v, zremap zmax=${r.zmax.toFixed(4)} s=${r.s.toFixed(4)}, inset=${nIns}v, ventana expulsión`;
  } else if (name === "culata") {
    const mv = chamfer(g, pc.tris, 0);
    const r = zremap(g, 0.041376);
    const cut = cutRear(g);
    // perfil de la cara trasera (ya en x=-0.513), +1 mm en Y (labio)
    const pts = g.filter((v) => Math.abs(v[0] - (-0.513)) < 1e-6).map((v) => [v[1], v[2]]);
    if (pts.length < 5) throw new Error(`perfil trasero insuficiente: ${pts.length}`);
    const cy = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    pts.sort((a, b) => Math.atan2(a[1] - cz, a[0] - cy) - Math.atan2(b[1] - cz, b[0] - cy));
    const prof = pts.map(([y, z]) => [y + Math.sign(y - cy) * 0.001, z]);
    const x2 = cut.xmin, x1 = x2 + 0.0023, x0 = -0.513;
    addButtpad(extra, prof, x0, x1, x2, 0.002);
    info = `chamfer=${mv}v, zremap zmax=${r.zmax.toFixed(4)} s=${r.s.toFixed(4)}, corte rear ${cut.xmin.toFixed(4)}→-0.513 (${cut.n}v), cantonera ${pts.length} pts x[${x2.toFixed(4)},${x0}]`;
  } else if (name === "empunadura") {
    for (const v of g) v[2] *= 0.88;
    info = "z×0.88";
  }
  mergeExtras(g, pc.tris, extra);
  const after = bbox(g);
  const local = g.map((v) => [v[0] - pos[0], v[1] - pos[1], v[2] - pos[2]]);
  loaded[name] = { verts: local, tris: pc.tris, mat: pc.mat, translation: pos };
  report.push({ name, tris: pc.tris.length, before, after, info });
}

// piezas intactas (cargador, mira) + materiales desde el ensamblada original
for (const name of ["cargador", "mira"]) {
  const ni = ens0.json.nodes.findIndex((n) => n.name === name && n.mesh !== undefined);
  if (ni < 0) throw new Error(`nodo ${name} no hallado en ensamblada`);
  const nd = ens0.json.nodes[ni];
  const prim = ens0.json.meshes[nd.mesh].primitives[0];
  const { pos, idx } = readPrim(ens0.json, ens0.bin, prim);
  const { verts, tris } = indexVerts(pos, idx);
  loaded[name] = {
    verts, tris,
    mat: prim.material !== undefined ? structuredClone(ens0.json.materials[prim.material]) : undefined,
    translation: nd.translation ?? [0, 0, 0],
  };
}
for (const name of TOUCH) if (loaded[name].mat === undefined) {
  const ni = ens0.json.nodes.findIndex((n) => n.name === name && n.mesh !== undefined);
  const prim = ens0.json.meshes[ens0.json.nodes[ni].mesh].primitives[0];
  if (prim.material !== undefined) loaded[name].mat = structuredClone(ens0.json.materials[prim.material]);
}

// ---------- ancla raíl_frontal (sigue al raíl del guardamanos) ----------
const RF = [0.2421, +(0.1913 + (0.2693 - 0.1913) * 0.35).toFixed(4), +(0.0023 * 0.95122).toFixed(6)];
for (const a of anchorNodes0) if (a.name === "raíl_frontal") a.translation = [...RF];

// ---------- escritura ----------
const order = [...PIEZAS];
const items = order.map((n) => ({ name: n, verts: loaded[n].verts, tris: loaded[n].tris, translation: loaded[n].translation, mat: loaded[n].mat }));
writeFileSync(path.join(ROOT, DIR, "fusil_7_ensamblada.glb"), writeGLB(items, anchorNodes0, Object.fromEntries(items.map((it, i) => [i, it.name]))));
console.log("glb escrita: ensamblada");

// ---------- manifest (parcheo de texto: conserva formato y el resto byte a byte) ----------
let manText = manText0;
const num = (v) => (Number.isInteger(v) ? String(v) : String(+v.toFixed(4)));
const arrBlock = (field, vals) => `   "${field}": [\n${vals.map((v) => `    ${num(v)}`).join(",\n")}\n   ]`;
const total = PIEZAS.reduce((s, n) => s + loaded[n].tris.length, 0);
const newSec = {};
for (const name of TOUCH) {
  const tris = loaded[name].tris.length;
  const i = manText.indexOf(`  "${name}": {`);
  if (i < 0) throw new Error("pieza no hallada en manifest: " + name);
  const end = manText.indexOf("\n  }", i);
  let blk = manText.slice(i, end);
  const b = bbox(loaded[name].verts);
  blk = blk.replace(/"triangulos": \d+/, `"triangulos": ${tris}`);
  blk = blk.replace(/   "bbox_local_min": \[[\s\S]*?\n   \]/, arrBlock("bbox_local_min", b.min.map((v) => +v.toFixed(4))));
  blk = blk.replace(/   "bbox_local_max": \[[\s\S]*?\n   \]/, arrBlock("bbox_local_max", b.max.map((v) => +v.toFixed(4))));
  const si = blk.indexOf('"seccion_union_m": {');
  if (si >= 0) {
    let sec = blk.slice(si);
    // sección de la cara de unión (medida, igual que la original)
    const pos = loaded[name].translation;
    const local = loaded[name].verts;
    let face;
    if (name === "empunadura") face = local.filter((v) => Math.abs(v[1]) < 1e-4);
    else face = local.filter((v) => Math.abs(v[0]) < 1e-4);
    const fb = bbox(face);
    const alto = +(fb.max[1] - fb.min[1]).toFixed(4), ancho = +(fb.max[2] - fb.min[2]).toFixed(4);
    const largo = +(fb.max[0] - fb.min[0]).toFixed(4);
    newSec[name] = name === "empunadura" ? { largo, ancho } : { alto, ancho };
    if (sec.includes('"alto":')) sec = sec.replace(/"alto": [\d.]+/, `"alto": ${newSec[name].alto}`);
    if (sec.includes('"ancho":')) sec = sec.replace(/"ancho": [\d.]+/, `"ancho": ${newSec[name].ancho}`);
    if (sec.includes('"largo":')) sec = sec.replace(/"largo": [\d.]+/, `"largo": ${newSec[name].largo}`);
    blk = blk.slice(0, si) + sec;
  }
  manText = manText.slice(0, i) + blk + manText.slice(end);
}
// ancla raíl_frontal
const ai = manText.indexOf('"raíl_frontal": [');
if (ai < 0) throw new Error("ancla raíl_frontal no hallada en manifest");
const ae = manText.indexOf("]", ai);
manText = manText.slice(0, ai) + `"raíl_frontal": [\n   ${RF[0]},\n   ${RF[1]},\n   ${RF[2]}\n  ` + manText.slice(ae);
manText = manText.replace(/"triangulos_total": \d+/, `"triangulos_total": ${total}`);
// boca_diametro_m: medida en la cara de boca (x máximo del guardamanos)
{
  const gv = loaded.guardamanos_canon;
  const gx = bbox(gv.verts).max[0];
  const face = gv.verts.filter((v) => v[0] >= gx - 0.0006);
  const fb = bbox(face);
  const zNew = +(fb.max[2] - fb.min[2]).toFixed(4), yNew = +(fb.max[1] - fb.min[1]).toFixed(4);
  const zOld = +(zNew / 0.95122).toFixed(4); // el z de boca solo sufre el remap (×0,95122)
  const old = man0.boca_diametro_m;
  let nuevo = null;
  if (Math.abs(zOld - old) < 0.0006) nuevo = zNew;
  else if (Math.abs(yNew - old) < 0.0006) nuevo = yNew;
  if (nuevo !== null && Math.abs(nuevo - old) > 0.0004) {
    manText = manText.replace(/"boca_diametro_m": [\d.]+/, `"boca_diametro_m": ${nuevo}`);
    globalThis.__boca = { old, nuevo, metodo: Math.abs(zOld - old) < 0.0006 ? "z" : "y" };
  } else globalThis.__boca = { old, nuevo: old, metodo: "sin cambio", zNew, yNew, zOld };
}
JSON.parse(manText); // valida
writeFileSync(path.join(ROOT, DIR, "manifest.json"), manText);
console.log(`manifest: triangulos_total=${total} boca=${JSON.stringify(globalThis.__boca)}`);

// alto_m: el tope lo define la mira (intacta); se verifica y solo se parchea si cambia
{
  const gbox = (getB) => {
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (const n of PIEZAS) {
      const b = getB(n), p = man0.piezas[n].posicion_en_arma;
      for (let c = 0; c < 3; c++) {
        mn[c] = Math.min(mn[c], p[c] + b.min[c]); mx[c] = Math.max(mx[c], p[c] + b.max[c]);
      }
    }
    return { min: mn, max: mx };
  };
  const oldG = gbox((n) => ({ min: man0.piezas[n].bbox_local_min, max: man0.piezas[n].bbox_local_max }));
  const newG = gbox((n) => bbox(loaded[n].verts));
  const oldAlto = +(oldG.max[1] - oldG.min[1]).toFixed(4), newAlto = +(newG.max[1] - newG.min[1]).toFixed(4);
  console.log(`alto global: antes ${oldAlto} después ${newAlto} (manifest ${man0.alto_m})`);
  if (Math.abs(newAlto - oldAlto) > 0.0005) {
    manText = readFileSync(path.join(ROOT, DIR, "manifest.json"), "utf8")
      .replace(/"alto_m": [\d.]+/, `"alto_m": ${newAlto}`);
    writeFileSync(path.join(ROOT, DIR, "manifest.json"), manText);
    console.log(`alto_m parcheado a ${newAlto}`);
  }
}

// ---------- catálogo raw ----------
let catText = catText0;
{
  const i0 = catText.indexOf('"nombre": "fusil_7"');
  if (i0 < 0) throw new Error("fusil_7 no hallado en catálogo");
  let i1 = catText.indexOf('"nombre":', i0 + 10);
  if (i1 < 0) i1 = catText.length;
  let span = catText.slice(i0, i1);
  span = span.replace(/"triangulos_total": \d+/, `"triangulos_total": ${total}`);
  if (globalThis.__boca.nuevo !== globalThis.__boca.old) {
    span = span.replace(/"boca_diametro_m": [\d.]+/, `"boca_diametro_m": ${globalThis.__boca.nuevo}`);
  }
  for (const name of TOUCH) {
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
  const ai = span.indexOf('"raíl_frontal": [');
  if (ai >= 0) {
    const ae = span.indexOf("]", ai);
    span = span.slice(0, ai) + `"raíl_frontal": [\n    ${RF[0]},\n    ${RF[1]},\n    ${RF[2]}\n   ` + span.slice(ae);
  } else {
    const ki = span.indexOf('"anclas"');
    console.log(`catálogo: sin raíl_frontal en fusil_7; anclas del span: ${ki >= 0 ? span.slice(ki, ki + 300).replace(/\s+/g, " ") : "(sin sección anclas)"}`);
  }
  catText = catText.slice(0, i0) + span + catText.slice(i1);
  JSON.parse(catText);
  writeFileSync(path.join(ROOT, "raw/kit39/catalogo.json"), catText);
  console.log("catálogo parcheado");
}

// ---------- informe ----------
console.log("\n=== ANTES/DESPUÉS ===");
for (const r of report) {
  const f = (b) => `min[${b.min.map((v) => v.toFixed(4)).join(",")}] max[${b.max.map((v) => v.toFixed(4)).join(",")}]`;
  console.log(`${r.name}: tris=${r.tris} | antes ${f(r.before)} | después ${f(r.after)}`);
  console.log(`   ${r.info}`);
}
console.log(`total tris=${total} (<6000: ${total < 6000})`);
console.log(`secciones nuevas: ${JSON.stringify(newSec)}`);
// anclas: las 6 del contrato intactas + raíl_frontal movida
const manNew = JSON.parse(readFileSync(path.join(ROOT, DIR, "manifest.json"), "utf8"));
const SIX = ["cara_culata", "cara_guardamanos", "cara_empunadura", "pozo_cargador", "raíl_superior", "boca"];
let okAnch = true;
for (const k of SIX) {
  const a = man0.anclas[k], b = manNew.anclas[k];
  if (JSON.stringify(a) !== JSON.stringify(b)) { okAnch = false; console.log(`ANCLA ROMPIDA ${k}: ${JSON.stringify(a)} -> ${JSON.stringify(b)}`); }
}
console.log(`anclas contrato intactas: ${okAnch}; raíl_frontal: ${JSON.stringify(manNew.anclas["raíl_frontal"])} (antes ${JSON.stringify(man0.anclas["raíl_frontal"])})`);
console.log(`piezas del manifest: ${JSON.stringify(Object.keys(manNew.piezas))}`);
console.log(`bbox guardamanos después: ${JSON.stringify(report.find((r) => r.name === "guardamanos_canon").after.max.map((v) => +v.toFixed(5)))}`);
