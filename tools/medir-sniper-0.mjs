// Mide un arma del kit39 por su GLB ensamblado: piezas, tris, caja global (largo/alto/grosor)
// y calados pasantes (huecos que atraviesan una pieza, detectados con rayos a lo largo de Z).
// Uso: node tools/medir-sniper-0.mjs [ruta.glb] [idEnManifestJuego]
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const glbPath = process.argv[2] || path.join(ROOT, "raw/kit39/sniper_0/sniper_0_ensamblada.glb");
const weaponId = process.argv[3] || "x-sniper-0";
const STEP = 0.004; // rejilla del sondeo de huecos (4 mm)

function parseGLB(file) {
  const b = readFileSync(file);
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error("no es GLB");
  let off = 12, json = null, bin = null;
  while (off < b.length) {
    const len = b.readUInt32LE(off), type = b.readUInt32LE(off + 4);
    const chunk = b.subarray(off + 8, off + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(chunk.toString("utf8"));
    else if (type === 0x004e4942) bin = chunk;
    off += 8 + len;
  }
  return { json, bin };
}
const COMP = { 5120: [Int8Array, 1], 5121: [Uint8Array, 1], 5122: [Int16Array, 2], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] };
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function acc(glb, i) {
  const a = glb.json.accessors[i], bv = glb.json.bufferViews[a.bufferView];
  const [Ctor, sz] = COMP[a.componentType], n = NCOMP[a.type];
  const start = (bv.byteOffset || 0) + (a.byteOffset || 0), stride = bv.byteStride || sz * n;
  const out = new Ctor(a.count * n);
  for (let k = 0; k < a.count; k++) {
    const src = new DataView(glb.bin.buffer, glb.bin.byteOffset + start + k * stride, sz * n);
    for (let c = 0; c < n; c++) {
      const o = c * sz;
      out[k * n + c] = a.componentType === 5126 ? src.getFloat32(o, true) : a.componentType === 5123 ? src.getUint16(o, true)
        : a.componentType === 5125 ? src.getUint32(o, true) : a.componentType === 5122 ? src.getInt16(o, true)
        : a.componentType === 5121 ? src.getUint8(o, true) : src.getInt8(o);
    }
  }
  return out;
}
function trisOf(glb, meshIdx, t) {
  const p = glb.json.meshes[meshIdx].primitives[0];
  const pos = acc(glb, p.attributes.POSITION);
  const vc = pos.length / 3;
  const out = [];
  if (p.indices !== undefined) {
    const idx = acc(glb, p.indices);
    for (let i = 0; i < idx.length; i += 3) {
      const tri = [];
      for (let k = 0; k < 3; k++) {
        const v = idx[i + k];
        tri.push([pos[v * 3] + t[0], pos[v * 3 + 1] + t[1], pos[v * 3 + 2] + t[2]]);
      }
      out.push(tri);
    }
  } else {
    for (let i = 0; i < vc; i += 3) {
      const tri = [];
      for (let k = 0; k < 3; k++) tri.push([pos[(i + k) * 3] + t[0], pos[(i + k) * 3 + 1] + t[1], pos[(i + k) * 3 + 2] + t[2]]);
      out.push(tri);
    }
  }
  return out;
}
// Rayo +Z desde (x,y,z=-inf): nº de triángulos cruzados (Möller–Trumbore)
function hitsZ(tris, x, y) {
  let n = 0;
  for (const [a, b, c] of tris) {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const h = [-e2[1], e2[0], 0]; // rayo (0,0,1) × e2
    const det = e1[0] * h[0] + e1[1] * h[1] + e1[2] * h[2];
    if (Math.abs(det) < 1e-12) continue;
    const inv = 1 / det;
    const s = [x - a[0], y - a[1], 0];
    const u = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) * inv;
    if (u < 0 || u > 1) continue;
    const q = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]];
    const v = (0 * q[0] + 0 * q[1] + 1 * q[2]) * inv;
    if (v < 0 || u + v > 1) continue;
    const t = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) * inv;
    if (t > -1e-9) n++;
  }
  return n;
}
// Celdas sin choque rodeadas por material = calados que atraviesan la pieza
function probe(tris) {
  const mn = [1e9, 1e9], mx = [-1e9, -1e9];
  for (const t of tris) for (const p of t) { mn[0] = Math.min(mn[0], p[0]); mx[0] = Math.max(mx[0], p[0]); mn[1] = Math.min(mn[1], p[1]); mx[1] = Math.max(mx[1], p[1]); }
  const nx = Math.max(2, Math.ceil((mx[0] - mn[0]) / STEP)), ny = Math.max(2, Math.ceil((mx[1] - mn[1]) / STEP));
  if (nx * ny > 400000) return { aviso: "rejilla demasiado grande", nx, ny };
  const grid = new Uint8Array(nx * ny);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const x = mn[0] + (i + 0.5) * STEP, y = mn[1] + (j + 0.5) * STEP;
    grid[i * ny + j] = hitsZ(tris, x, y) > 0 ? 1 : 0;
  }
  // inundación desde el borde por celdas vacías
  const ext = new Uint8Array(nx * ny);
  const stack = [];
  for (let i = 0; i < nx; i++) for (const j of [0, ny - 1]) if (!grid[i * ny + j] && !ext[i * ny + j]) { ext[i * ny + j] = 1; stack.push([i, j]); }
  for (let j = 0; j < ny; j++) for (const i of [0, nx - 1]) if (!grid[i * ny + j] && !ext[i * ny + j]) { ext[i * ny + j] = 1; stack.push([i, j]); }
  while (stack.length) {
    const [i, j] = stack.pop();
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj;
      if (a < 0 || b < 0 || a >= nx || b >= ny) continue;
      if (grid[a * ny + b] || ext[a * ny + b]) continue;
      ext[a * ny + b] = 1; stack.push([a, b]);
    }
  }
  let interior = 0, bmn = [1e9, 1e9], bmx = [-1e9, -1e9];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    if (grid[i * ny + j] || ext[i * ny + j]) continue;
    interior++;
    bmn[0] = Math.min(bmn[0], mn[0] + i * STEP); bmx[0] = Math.max(bmx[0], mn[0] + (i + 1) * STEP);
    bmn[1] = Math.min(bmn[1], mn[1] + j * STEP); bmx[1] = Math.max(bmx[1], mn[1] + (j + 1) * STEP);
  }
  return {
    rejilla: `${nx}x${ny} @${(STEP * 1000).toFixed(0)}mm`,
    celdas_vacias: [...grid].filter((v) => !v).length,
    huecos_por_paso: interior,
    hueco_m2: interior ? `x ${bmn[0].toFixed(3)}..${bmx[0].toFixed(3)}, y ${bmn[1].toFixed(3)}..${bmx[1].toFixed(3)}` : null,
  };
}

const glb = parseGLB(glbPath);
const j = glb.json;
const pieces = {}, anchors = {};
let totalTris = 0;
const r4 = (v) => +v.toFixed(4);
for (const n of j.nodes) {
  const t = n.translation || [0, 0, 0];
  if (n.mesh === undefined) { anchors[n.name] = t.map(r4); continue; }
  const tris = trisOf(glb, n.mesh, t);
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (const tr of tris) for (const p of tr) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p[k]); mx[k] = Math.max(mx[k], p[k]); }
  const mat = j.materials[j.meshes[n.mesh].primitives[0].material];
  pieces[n.name] = {
    triangulos: tris.length, material: mat.name,
    posicion_en_arma: t.map(r4),
    bbox_local_min: r4arr([mn[0] - t[0], mn[1] - t[1], mn[2] - t[2]]), bbox_local_max: r4arr([mx[0] - t[0], mx[1] - t[1], mx[2] - t[2]]),
    bbox_mundo: { min: mn.map(r4), max: mx.map(r4) },
    calados: probe(tris),
  };
  totalTris += tris.length;
}
function r4arr(a) { return a.map((v) => +v.toFixed(4)); }
let gmin = [1e9, 1e9, 1e9], gmax = [-1e9, -1e9, -1e9];
for (const p of Object.values(pieces)) for (let k = 0; k < 3; k++) { gmin[k] = Math.min(gmin[k], p.bbox_mundo.min[k]); gmax[k] = Math.max(gmax[k], p.bbox_mundo.max[k]); }
const out = {
  glb: path.relative(ROOT, glbPath).replace(/\\/g, "/"),
  piezas: Object.fromEntries(Object.entries(pieces).map(([k, v]) => [k, { tris: v.triangulos, material: v.material, bbox_mundo: v.bbox_mundo, calados: v.calados }])),
  triangulos_total: totalTris,
  caja_mundo: { min: gmin.map(r4), max: gmax.map(r4), largo: r4(gmax[0] - gmin[0]), alto: r4(gmax[1] - gmin[1]), grosor: r4(gmax[2] - gmin[2]) },
  anclas: anchors,
};
const rawManifest = path.join(path.dirname(glbPath), "manifest.json");
if (existsSync(rawManifest)) {
  const rm = JSON.parse(readFileSync(rawManifest, "utf8"));
  out.manifest_raw = { largo_m: rm.largo_m, alto_m: rm.alto_m, triangulos_total: rm.triangulos_total, bisel: rm.bisel, boca_diametro_m: rm.boca_diametro_m };
}
const gameManifest = path.join(ROOT, "assets/weapons/manifest.json");
if (existsSync(gameManifest)) {
  const gm = JSON.parse(readFileSync(gameManifest, "utf8"));
  const w = gm.weapons.find((x) => x.id === weaponId);
  if (w) out.manifest_juego = { id: w.id, triangles: w.triangles, bounds: w.bounds, largo: r4(w.bounds.max[0] - w.bounds.min[0]), grosor: r4(w.bounds.max[2] - w.bounds.min[2]), joints: w.joints };
}
console.log(JSON.stringify(out, null, 1));
