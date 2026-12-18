// Rework puntual de LVOA-C (raw/pack4/LVOA-C -> x-p4-lvoa-c), reproducible desde el commit base.
// Uso: node tools/lvoa-c-rework.mjs [refGit]   (refGit por defecto: ee3469e)
// Mediciones previas (2026-12-18): raw 5679 tris (guardamanos_canon 3740, cuerpo 984,
// culata 556, empunadura 277, cargador 122) y asset de juego x-p4-lvoa-c con 13779 tris
// en manifest y en GLB real (front 9172, receiver 2628, stock 974, grip 645, magazine 360):
// la subdivision AO del conversor (tope 3x/malla, arista 2 cm) infla 2,4x sobre caras largas.
// Sin pieza mira en el juego (no hay scope vacio que regenerar).
// Proporciones previas y se conservan: largo 0,86 m; grosores Z cuerpo 63 mm,
// guardamanos_canon 51 mm, culata 59 mm, empunadura 16 mm, cargador 24 mm (sin tocar).
// Hace: decimacion con guarda de normales (caras de union, tubo del canon, cara de boca,
// techo del rail y suelas protegidos), pins hexagonales, ventana de expulsion en el cajon
// y tornillo de empuadura. NO se mueven anclas ni grosores.
// Reescribe GLB ensamblado, manifest y triangulos_total del catalogo de pack4.
import { writeFileSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REF = process.argv[2] || "ee3469e";
const DIR = "raw/pack4/LVOA-C";
const OBJETIVOS = { guardamanos_canon: 1050, cuerpo: 420, culata: 220, empunadura: 150, cargador: 85 };
const ANGULOS = { guardamanos_canon: 70, cuerpo: 50, culata: 40, empunadura: 35, cargador: 40 };
const KGAME = 1.0044; // 0,8638 (largo en juego) / 0,86 (raw)

// ---------- GLB minimo (sin dependencias) ----------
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
  const acc = json.accessors[accIdx];
  const bv = json.bufferViews[acc.bufferView];
  const start = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const n = { 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[acc.componentType];
  const Ctor = { 1: Uint8Array, 2: acc.componentType === 5122 ? Int16Array : Uint16Array, 4: acc.componentType === 5126 ? Float32Array : Uint32Array }[n];
  const arr = new Ctor(bin.buffer, bin.byteOffset + start, acc.count * ({ SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[acc.type]));
  return { arr, count: acc.count, type: acc.type };
}
function readPrim(json, bin, prim) {
  const { arr: pa, count } = accReader(json, bin, prim.attributes.POSITION);
  const pos = Float32Array.from(pa);
  let idx;
  if (prim.indices !== undefined) idx = Array.from(accReader(json, bin, prim.indices).arr);
  else idx = Array.from({ length: count }, (_, i) => i);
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
  for (let i = 0; i < idx.length; i += 3) {
    const t = [remap[idx[i]], remap[idx[i + 1]], remap[idx[i + 2]]];
    if (t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]) tris.push(t);
  }
  return { verts, tris };
}
function bbox3(arr) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < arr.length; i += 3) for (let a = 0; a < 3; a++) {
    const v = arr[i + a];
    if (v < min[a]) min[a] = v; if (v > max[a]) max[a] = v;
  }
  return { min, max };
}
function writeGLB(items, anchorNodes) {
  const json = {
    asset: { version: "2.0", generator: "lvoa-c-rework" },
    scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [],
    materials: items.map((it) => {
      if (!it.mat) return { name: `mat_${it.name}`, pbrMetallicRoughness: { baseColorFactor: [0.5, 0.5, 0.5, 1], metallicFactor: 0, roughnessFactor: 1 } };
      const m = structuredClone(it.mat);
      for (const k of Object.keys(m)) if (/Texture$/.test(k)) delete m[k];
      return m;
    }),
    accessors: [], bufferViews: [], buffers: [],
  };
  const parts = [];
  let off = 0;
  const align4 = () => { const p = (4 - (off % 4)) % 4; if (p) { parts.push(Buffer.alloc(p)); off += p; } };
  items.forEach((it, mi) => {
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
  for (const a of anchorNodes ?? []) {
    json.scenes[0].nodes.push(json.nodes.length);
    json.nodes.push({ name: a.name, translation: a.translation });
  }
  json.buffers = [{ byteLength: off }];
  return buildGLB(json, Buffer.concat(parts));
}

// ---------- geometria ----------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len3 = (a) => Math.hypot(...a);
function triNormalPos(pos, t, ovA = -1, ovV = null) {
  const P = (i) => (i === ovA ? ovV : pos[i]);
  const n = cross(sub(P(t[1]), P(t[0])), sub(P(t[2]), P(t[0])));
  const l = len3(n); return l > 1e-12 ? n.map((v) => v / l) : null;
}
function bbox(verts) {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const v of verts) for (let c = 0; c < 3; c++) { if (v[c] < mn[c]) mn[c] = v[c]; if (v[c] > mx[c]) mx[c] = v[c]; }
  return { min: mn, max: mx };
}
// Decimacion por colapso de arista (punto medio) con guarda de normales; protegidos no colapsan.
function decimate(verts0, tris0, target, protectedSet, maxAngleDeg = 35) {
  if (target >= tris0.length) return { verts: verts0.map((v) => [...v]), tris: tris0.map((t) => [...t]) };
  const cosMax = Math.cos(maxAngleDeg * Math.PI / 180);
  let curTris = tris0.map((t) => [...t]);
  const pos = verts0.map((v) => [...v]);
  let rounds = 0;
  while (curTris.length > target && rounds < 40) {
    rounds++;
    const edgeMap = new Map();
    curTris.forEach((t) => { for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) { const key = a < b ? a + "," + b : b + "," + a; if (!edgeMap.has(key)) edgeMap.set(key, [a, b]); } });
    const edges = [...edgeMap.values()].map(([a, b]) => ({ a, b, l: len3(sub(pos[a], pos[b])) })).sort((x, y) => x.l - y.l);
    // adyacencia vertice->tris (se mantiene al colapsar solo por indices; se reconstruye por ronda)
    let collapsed = 0;
    for (const e of edges) {
      if (curTris.length <= target) break;
      const { a, b } = e;
      if (a === b || protectedSet.has(a) || protectedSet.has(b)) continue;
      const inc = [];
      curTris.forEach((t, ti) => { if (t[0] === a || t[1] === a || t[2] === a || t[0] === b || t[1] === b || t[2] === b) inc.push(ti); });
      if (!inc.length) continue;
      const m = [(pos[a][0] + pos[b][0]) / 2, (pos[a][1] + pos[b][1]) / 2, (pos[a][2] + pos[b][2]) / 2];
      let ok = true;
      for (const ti of inc) {
        const t = curTris[ti];
        if (t.includes(a) && t.includes(b)) continue;
        const n0 = triNormalPos(pos, t);
        // los vertices a y b se mueven a m; la normal de prueba usa a como representante
        const test = (i) => (i === a || i === b ? m : pos[i]);
        const nt = t.map((i) => (i === b ? a : i));
        const A = test(nt[0]), B = test(nt[1]), C = test(nt[2]);
        const nn = cross(sub(B, A), sub(C, A)); const ll = len3(nn);
        if (!n0 || ll <= 1e-12 || dot(n0, nn.map((v) => v / ll)) < cosMax) { ok = false; break; }
      }
      if (!ok) continue;
      pos[a] = m; pos[b] = m;
      const nt2 = [];
      for (const t of curTris) { const tt = t.map((i) => (i === b ? a : i)); if (tt[0] === tt[1] || tt[1] === tt[2] || tt[0] === tt[2]) continue; nt2.push(tt); }
      curTris = nt2; collapsed++;
    }
    if (collapsed === 0) break;
  }
  const used = new Set(curTris.flat()), remap = new Map(), nv = [];
  for (const i of used) { remap.set(i, nv.length); nv.push(pos[i]); }
  return { verts: nv, tris: curTris.map((t) => t.map((i) => remap.get(i))) };
}
// Replica de subdivideLarge del conversor: predice los tris del asset de juego.
function simulateGameTris(trisV, cap = 3) {
  const total0 = trisV.length;
  let edge = 0.02, out = trisV;
  for (let pass = 0; pass < 6; pass++) {
    out = [];
    const stack = trisV.map((t) => [...t]);
    while (stack.length) {
      const t = stack.pop();
      const l = [len3(sub(t[1], t[0])), len3(sub(t[2], t[1])), len3(sub(t[0], t[2]))];
      const k = l.indexOf(Math.max(...l));
      if (l[k] <= edge) { out.push(t); continue; }
      const A = t[k], B = t[(k + 1) % 3], C = t[(k + 2) % 3];
      const M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2];
      stack.push([A, M, C], [M, B, C]);
    }
    if (out.length <= total0 * cap) return out.length;
    edge *= 1.5;
  }
  return out.length;
}
// ---------- detalle low-poly (tris en coords. de arma) ----------
const addTri = (T, a, b, c) => T.push([a, b, c]);
function addQuad(T, a, b, c, d, dir) {
  const n = cross(sub(b, a), sub(c, a));
  if (dot(n, dir) < 0) { addTri(T, a, d, c); addTri(T, a, c, b); } else { addTri(T, a, b, c); addTri(T, a, c, b); }
}
function addPoly(T, pts, dir) {
  const n0 = cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]));
  const q = dot(n0, dir) < 0 ? [...pts].reverse() : pts;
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
  if (F("-z")) addQuad(T, [x0, y0, z1], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 0, -1]);
}
function addEjectionPort(T, x0, x1, y0, y1, w, zBase, zTop, depth) {
  const O = [x0 - w, x1 + w, y0 - w, y1 + w];
  const zBot = zTop - depth * Math.sign(zTop || 1);
  const s = Math.sign(zTop || 1);
  addQuad(T, [O[0], O[2], zTop], [O[1], O[2], zTop], [x1, y0, zTop], [x0, y0, zTop], [0, 0, s]);
  addQuad(T, [O[0], O[3], zTop], [O[1], O[3], zTop], [x1, y1, zTop], [x0, y1, zTop], [0, 0, s]);
  addQuad(T, [O[0], O[2], zTop], [x0, y0, zTop], [x0, y1, zTop], [O[0], O[3], zTop], [0, 0, s]);
  addQuad(T, [O[1], O[2], zTop], [x1, y0, zTop], [x1, y1, zTop], [O[1], O[3], zTop], [0, 0, s]);
  addQuad(T, [O[0], O[2], zBase], [O[1], O[2], zBase], [O[1], O[2], zTop], [O[0], O[2], zTop], [0, -1, 0]);
  addQuad(T, [O[0], O[3], zBase], [O[1], O[3], zBase], [O[1], O[3], zTop], [O[0], O[3], zTop], [0, 0, 1]);
  addQuad(T, [O[0], O[2], zBase], [O[0], O[3], zBase], [O[1], O[3], zBase], [O[1], O[2], zBase], [-1, 0, 0]);
  addQuad(T, [O[1], O[2], zBase], [O[1], O[3], zBase], [O[1], O[3], zTop], [O[1], O[2], zTop], [1, 0, 0]);
  addQuad(T, [x0, y0, zTop], [x1, y0, zTop], [x1, y0, zBot], [x0, y0, zBot], [0, 1, 0]);
  addQuad(T, [x0, y1, zTop], [x1, y1, zTop], [x1, y1, zBot], [x0, y1, zBot], [0, -1, 0]);
  addQuad(T, [x0, y0, zTop], [x0, y1, zTop], [x0, y1, zBot], [x0, y0, zBot], [1, 0, 0]);
  addQuad(T, [x1, y0, zTop], [x1, y0, zBot], [x1, y1, zBot], [x1, y1, zTop], [1, 0, 0]);
  addQuad(T, [x0, y0, zBot], [x1, y0, zBot], [x1, y1, zBot], [x0, y1, zBot], [0, 0, s]);
}
function addHexPin(T, cx, cy, side, zFace, r = 0.0042, proud = 0.0012) {
  const pts = [];
  for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3 + Math.PI / 6; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  const zB = side * (zFace - 0.0012), zO = side * (zFace + proud);
  for (let k = 0; k < 6; k++) {
    const j = (k + 1) % 6;
    addQuad(T, [pts[k][0], pts[k][1], zB], [pts[j][0], pts[j][1], zB], [pts[j][0], pts[j][1], zO], [pts[k][0], pts[k][1], zO], [pts[k][0] - cx, pts[k][1] - cy, 0]);
  }
  addPoly(T, pts.map(([x, y]) => [x, y, zO]), [0, 0, side]);
}
function mergeExtras(verts, tris, T) {
  for (const [a, b, c] of T) {
    const i = verts.length;
    for (const p of [a, b, c]) verts.push([p[0], p[1], p[2]]);
    tris.push([i, i + 1, i + 2]);
  }
}
function pinAt(g, px, py, zMin = 0.018) {
  const win = g.filter((v) => Math.abs(v[2]) >= zMin && Math.hypot(v[0] - px, v[1] - py) <= 0.02);
  let best = null;
  for (const v of win) if (!best || Math.abs(v[2]) > Math.abs(best[2])) best = v;
  if (!best) {
    let bd = 1e9;
    for (const v of g) {
      if (Math.abs(v[2]) < zMin) continue;
      const dd = Math.hypot(v[0] - px, v[1] - py);
      if (dd < bd) { bd = dd; best = v; }
    }
    return best && bd <= 0.028 ? { x: best[0], y: best[1], z: Math.abs(best[2]), d: bd } : null;
  }
  return { x: best[0], y: best[1], z: Math.abs(best[2]), d: Math.hypot(best[0] - px, best[1] - py) };
}
// Pin sobre UNA cara lateral: busca el vertice mas externo de ese lado (las caras no son simetricas en Z).
function pinSide(g, px, py, side, zMin = 0.008) {
  const win = g.filter((v) => Math.sign(v[2]) === side && Math.abs(v[2]) >= zMin && Math.hypot(v[0] - px, v[1] - py) <= 0.022);
  let best = null, bd = 1e9;
  for (const v of win) { const d = Math.hypot(v[0] - px, v[1] - py); if (d < bd) { bd = d; best = v; } }
  if (!best) {
    for (const v of g) {
      if (Math.sign(v[2]) !== side || Math.abs(v[2]) < zMin) continue;
      const dd = Math.hypot(v[0] - px, v[1] - py);
      if (dd < bd) { bd = dd; best = v; }
    }
    if (!best || bd > 0.03) return null;
  }
  return { x: best[0], y: best[1], z: Math.abs(best[2]) };
}

// ---------- carga desde el commit base ----------
const gitShow = (rel) => execFileSync("git", ["show", `${REF}:${rel}`], { cwd: ROOT, maxBuffer: 64 << 20 });
const manText0 = gitShow(`${DIR}/manifest.json`).toString("utf8");
const man0 = JSON.parse(manText0);
const catText0 = gitShow("raw/pack4/catalogo.json").toString("utf8");
const ens0 = parseGLB(gitShow(`${DIR}/LVOA-C_ensamblada.glb`));
const PIEZAS = Object.keys(man0.piezas);
const ANCHOR0 = man0.anclas;
const anchorNodes0 = [];
for (const nd of ens0.json.nodes) if (nd.mesh === undefined) anchorNodes0.push({ name: nd.name, translation: nd.translation ?? [0, 0, 0] });
const posOf = (name) => man0.piezas[name].posicion_en_arma;

function loadPiece(name) {
  const ni = ens0.json.nodes.findIndex((n) => n.name === name && n.mesh !== undefined);
  if (ni < 0) throw new Error(`nodo ${name} no hallado en ensamblada`);
  const prim = ens0.json.meshes[ens0.json.nodes[ni].mesh].primitives[0];
  const { pos, idx } = readPrim(ens0.json, ens0.bin, prim);
  const { verts, tris } = indexVerts(pos, idx);
  const mat = prim.material !== undefined ? structuredClone(ens0.json.materials[prim.material]) : undefined;
  return { verts, tris, mat };
}

// eje del canon: centroide (Y,Z) de la cara de boca del guardamanos (coords. de arma)
let EJE_Y = 0.1993, EJE_Z = 0.003;
{
  const pc = loadPiece("guardamanos_canon");
  const pos = posOf("guardamanos_canon");
  const g = pc.verts.map((v) => [v[0] + pos[0], v[1] + pos[1], v[2] + pos[2]]);
  const mx = Math.max(...g.map((v) => v[0]));
  const face = g.filter((v) => v[0] >= mx - 0.002);
  if (face.length) {
    EJE_Y = face.reduce((s, v) => s + v[1], 0) / face.length;
    EJE_Z = face.reduce((s, v) => s + v[2], 0) / face.length;
  }
  console.log(`eje canon (cara de boca): Y=${EJE_Y.toFixed(4)} Z=${EJE_Z.toFixed(4)} verts=${face.length}`);
}

const loaded = {}, report = [], MEAS = {};
for (const name of PIEZAS) {
  const pc = loadPiece(name);
  const pos = posOf(name);
  const g = pc.verts.map((v) => [v[0] + pos[0], v[1] + pos[1], v[2] + pos[2]]);
  const before = bbox(g);
  const tris0 = pc.tris.length;
  if (name === "cuerpo") {
    // pin trasero por cara (las caras laterales no son simetricas en Z); el pin delantero se omite:
    // alli solo hay vertices de la cara de union (esquina del guardamanos), sin cara lateral propia
    MEAS.pins = [[-0.175, 0.20]].map(([px, py]) => ({ p: pinSide(g, px, py, 1), m: pinSide(g, px, py, -1) }));
    // ventana de expulsion: lado con mayor |Z| en la zona sobre el pozo del cargador
    let best = null;
    for (const s of [1, -1]) {
      const win = g.filter((v) => v[0] >= -0.095 && v[0] <= 0.005 && v[1] >= 0.18 && v[1] <= 0.215 && Math.sign(v[2]) === s && Math.abs(v[2]) > 0.015);
      if (win.length) { const z = Math.max(...win.map((v) => Math.abs(v[2]))); if (!best || z > best.z) best = { side: s, z }; }
    }
    MEAS.port = best;
    // suela del cajon sobre la empuadura (cara_empunadura) y techo del rail
    MEAS.railY = Math.max(...g.map((v) => v[1]));
  }
  if (name === "empunadura") MEAS.gripPins = { p: pinSide(g, -0.17, 0.1, 1, 0.003), m: pinSide(g, -0.17, 0.1, -1, 0.003) };
  const prot = new Set();
  const extreme = new Set();
  g.forEach((v, i) => {
    const lx = v[0] - pos[0], ly = v[1] - pos[1];
    if (v[0] <= before.min[0] + 0.0008 || v[0] >= before.max[0] - 0.0008 ||
        v[1] <= before.min[1] + 0.0008 || v[1] >= before.max[1] - 0.0008 ||
        v[2] <= before.min[2] + 0.0008 || v[2] >= before.max[2] - 0.0008) { prot.add(i); extreme.add(i); }
    // banda de 2,5 mm junto a cada cara de la bbox, SOLO en el cuerpo: sin esto, colapsar aristas
    // vecinas aisla al vertice extremo del parche trasero (+Z) y encoge el grosor 63->52 mm.
    // En el guardamanos esa banda cubre media pieza (costuras longitudinales) y bloquea la decimacion.
    if (name === "cuerpo" &&
        (v[0] <= before.min[0] + 0.0025 || v[0] >= before.max[0] - 0.0025 ||
         v[1] <= before.min[1] + 0.0025 || v[1] >= before.max[1] - 0.0025 ||
         v[2] <= before.min[2] + 0.0025 || v[2] >= before.max[2] - 0.0025)) prot.add(i);
    if (name === "guardamanos_canon") {
      if (Math.abs(lx) < 0.0015) prot.add(i); // cara de union cara_guardamanos
      const dAxis = Math.hypot(v[1] - EJE_Y, v[2] - EJE_Z);
      if (dAxis <= 0.02 && v[0] > 0.2) prot.add(i); // tubo del canon delantero
      if (v[0] >= before.max[0] - 0.002) prot.add(i); // cara de boca
      if (v[1] >= before.max[1] - 0.002 && lx > 0.05 && lx < 0.39) prot.add(i); // techo / rail superior del guardamanos
    }
    if (name === "cuerpo") {
      if (v[0] >= 0.0162) prot.add(i); // cara de union con el guardamanos (x maxima)
      if (v[0] <= before.min[0] + 0.0015) prot.add(i); // cara trasera (ancla cara_culata)
      if (v[1] >= MEAS.railY - 0.0025) prot.add(i); // techo / rail superior
      if (v[1] <= 0.135 && v[0] >= -0.21 && v[0] <= -0.10) prot.add(i); // suela sobre la empuadura
      if (v[1] <= 0.122 && v[0] >= -0.06 && v[0] <= 0.03) prot.add(i); // boca del pozo del cargador
    }
    if ((name === "empunadura" || name === "cargador") && ly >= -0.0015) prot.add(i); // cara de union superior
    if (name === "culata" && Math.abs(lx) < 0.0015) prot.add(i); // cara de union cara_culata
  });
  // 1-ring de los vertices extremos (solo cuerpo): sus triangulos no se tocan, el extremo no queda aislado
  if (name === "cuerpo") for (const t of pc.tris) if (t.some((i) => extreme.has(i))) for (const i of t) prot.add(i);
  const dec = decimate(g, pc.tris, OBJETIVOS[name] ?? pc.tris.length, prot, ANGULOS[name] ?? 35);
  let verts = dec.verts, tris = dec.tris;
  const extra = [];
  let info = `decimacion ${tris0}->${tris.length} (prot ${prot.size})`;
  if (name === "cuerpo") {
    MEAS.pins.forEach((pin, pi) => {
      for (const [side, pp] of [[1, pin.p], [-1, pin.m]]) {
        if (pp) { addHexPin(extra, pp.x, pp.y, side, pp.z); info += `, pin${pi + 1}${side > 0 ? "+Z" : "-Z"} (${pp.x.toFixed(3)},${pp.y.toFixed(3)}) z=${pp.z.toFixed(4)}`; }
        else info += `, pin${pi + 1}${side > 0 ? "+Z" : "-Z"} sin vertice cercano (omitido)`;
      }
    });
    if (MEAS.port) {
      const side = MEAS.port.side, zTop = side * (MEAS.port.z + 0.0006);
      addEjectionPort(extra, -0.075, -0.005, 0.187, 0.207, 0.002, zTop - side * 0.004, zTop, 0.0032);
      info += `, ventana expulsion lado ${side > 0 ? "+Z" : "-Z"} zTop=${zTop.toFixed(4)}`;
    } else info += `, ventana expulsion sin vertice cercano (omitido)`;
  } else if (name === "empunadura" && MEAS.gripPins) {
    for (const [side, pp] of [[1, MEAS.gripPins.p], [-1, MEAS.gripPins.m]]) {
      if (pp) { addHexPin(extra, pp.x, pp.y, side, pp.z, 0.0035, 0.0008); info += `, tornillo empuadura${side > 0 ? "+Z" : "-Z"} (${pp.x.toFixed(3)},${pp.y.toFixed(3)}) z=${pp.z.toFixed(4)}`; }
    }
  } else if (name === "guardamanos_canon") info += ", canon y boca protegidos";
  else if (name === "cargador") info += ", cargador decimado suave (cara superior protegida)";
  if (extra.length) { mergeExtras(verts, tris, extra); info += ` (+${extra.length} tris detalle)`; }
  const after = bbox(verts);
  const local = verts.map((v) => [v[0] - pos[0], v[1] - pos[1], v[2] - pos[2]]);
  loaded[name] = { verts: local, tris, mat: pc.mat, translation: [...pos], globalPos: pos };
  report.push({ name, tris: tris.length, before, after, info });
}

// ---------- escritura del GLB ----------
const items = PIEZAS.map((n) => ({ name: n, verts: loaded[n].verts, tris: loaded[n].tris, translation: loaded[n].translation, mat: loaded[n].mat }));
writeFileSync(path.join(ROOT, DIR, "LVOA-C_ensamblada.glb"), writeGLB(items, anchorNodes0));
console.log("glb escrita: ensamblada");

let gMin = [Infinity, Infinity, Infinity], gMax = [-Infinity, -Infinity, -Infinity];
for (const n of PIEZAS) {
  const tr = loaded[n].translation;
  for (const v of loaded[n].verts) for (let c = 0; c < 3; c++) {
    gMin[c] = Math.min(gMin[c], v[c] + tr[c]); gMax[c] = Math.max(gMax[c], v[c] + tr[c]);
  }
}
const largoNew = +(gMax[0] - gMin[0]).toFixed(4), altoNew = +(gMax[1] - gMin[1]).toFixed(4);
const total = PIEZAS.reduce((s, n) => s + loaded[n].tris.length, 0);

// ---------- parcheo de texto (conserva formato, EOL y el resto byte a byte) ----------
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const num = (v) => (Number.isInteger(v) ? String(v) : String(+v.toFixed(4)));
function detectEOL(t) { return t.includes("\r\n") ? "\r\n" : "\n"; }
function indentOf(text, idx) { const ls = text.lastIndexOf("\n", idx) + 1; return text.slice(ls, idx); }
function arrBlock(field, vals, fieldIndent, eol) {
  const vi = fieldIndent + " ";
  return `"${field}": [${eol}${vals.map((v) => `${vi}${num(v)}`).join("," + eol)}${eol}${fieldIndent}]`;
}
function findPieceBlock(text, name, from = 0) {
  const i = text.indexOf(`"${name}": {`, from);
  if (i < 0) return null;
  const indent = indentOf(text, i);
  const m = new RegExp(`\\r?\\n${esc(indent)}\\}`).exec(text.slice(i));
  if (!m) return null;
  return { start: i, end: i + m.index, indent };
}
function patchPieceBlock(blk, name, { withBbox }) {
  let out = blk.replace(/"triangulos": \d+/, `"triangulos": ${loaded[name].tris.length}`);
  if (withBbox) {
    const b = bbox(loaded[name].verts);
    const eolB = detectEOL(out);
    out = out.replace(/"bbox_local_min": \[[\s\S]*?\]/, (m0) => {
      const fi = indentOf(out, out.indexOf('"bbox_local_min"'));
      return arrBlock("bbox_local_min", b.min.map((v) => +v.toFixed(4)), fi, eolB);
    });
    out = out.replace(/"bbox_local_max": \[[\s\S]*?\]/, (m0) => {
      const fi = indentOf(out, out.indexOf('"bbox_local_max"'));
      return arrBlock("bbox_local_max", b.max.map((v) => +v.toFixed(4)), fi, eolB);
    });
  }
  return out;
}
let manText = manText0;
for (const name of PIEZAS) {
  const blk = findPieceBlock(manText, name);
  if (!blk) throw new Error(`pieza ${name} no hallada en manifest`);
  const patched = patchPieceBlock(manText.slice(blk.start, blk.end), name, { withBbox: true });
  manText = manText.slice(0, blk.start) + patched + manText.slice(blk.end);
}
manText = manText.replace(/"triangulos_total": \d+/, `"triangulos_total": ${total}`);
if (Math.abs(largoNew - man0.largo_m) > 0.0005) manText = manText.replace(/"largo_m": [\d.]+/, `"largo_m": ${largoNew}`);
if (Math.abs(altoNew - man0.alto_m) > 0.0005) manText = manText.replace(/"alto_m": [\d.]+/, `"alto_m": ${altoNew}`);
JSON.parse(manText);
writeFileSync(path.join(ROOT, DIR, "manifest.json"), manText);
console.log(`manifest: triangulos_total=${total} largo=${largoNew} alto=${altoNew} (boca_diametro_m intacto: ${man0.boca_diametro_m})`);

// catalogo raw pack4 (solo la entrada LVOA-C: triangulos_total; sin bloque de piezas alli)
let catText = catText0;
{
  const i0 = catText.indexOf('"nombre": "LVOA-C"');
  if (i0 < 0) throw new Error("LVOA-C no hallado en catalogo pack4");
  let i1 = catText.indexOf('"nombre":', i0 + 10);
  if (i1 < 0) i1 = catText.length;
  let span = catText.slice(i0, i1);
  span = span.replace(/"triangulos_total": \d+/, `"triangulos_total": ${total}`);
  if (Math.abs(largoNew - man0.largo_m) > 0.0005) span = span.replace(/"largo_m": [\d.]+/, `"largo_m": ${largoNew}`);
  catText = catText.slice(0, i0) + span + catText.slice(i1);
  JSON.parse(catText);
  writeFileSync(path.join(ROOT, "raw/pack4/catalogo.json"), catText);
  console.log("catalogo pack4 parcheado (solo triangulos_total de LVOA-C)");
}

// ---------- informe ----------
console.log("\n=== ANTES/DESPUES ===");
for (const r of report) {
  const f = (b) => `min[${b.min.map((v) => v.toFixed(4)).join(",")}] max[${b.max.map((v) => v.toFixed(4)).join(",")}]`;
  console.log(`${r.name}: tris=${r.tris} | antes ${f(r.before)} | despues ${f(r.after)}`);
  console.log(`   ${r.info}`);
}
const perPiece = {};
let simTotal = 0;
for (const n of PIEZAS) {
  const sim = simulateGameTris(loaded[n].tris.map((t) => t.map((i) => loaded[n].verts[i].map((v) => v * KGAME))));
  perPiece[n] = sim; simTotal += sim;
}
console.log(`total tris raw=${total} (antes ${man0.triangulos_total}); prediccion juego por pieza=${JSON.stringify(perPiece)} total=${simTotal} (<6000: ${simTotal < 6000})`);
const manNew = JSON.parse(readFileSync(path.join(ROOT, DIR, "manifest.json"), "utf8"));
let okAnch = true;
for (const k of Object.keys(ANCHOR0)) {
  if (JSON.stringify(ANCHOR0[k]) !== JSON.stringify(manNew.anclas[k])) { okAnch = false; console.log(`ANCLA ROTA ${k}`); }
}
console.log(`anclas contrato intactas: ${okAnch} (${Object.keys(ANCHOR0).length} anclas)`);
console.log(`piezas del manifest: ${JSON.stringify(Object.keys(manNew.piezas))}`);
for (const n of PIEZAS) {
  const b = bbox(loaded[n].verts);
  console.log(`bbox ${n}: size=[${b.max.map((v, i) => +(v - b.min[i]).toFixed(4))}]`);
}
if (simTotal >= 6000) { console.log("OJO: prediccion de juego >=6000, bajar OBJETIVOS"); process.exitCode = 2; }
