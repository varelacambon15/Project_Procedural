// Rework puntual de SUBFUSIL_8 (raw/kit39/subfusil_8), reproducible desde el commit base.
// Uso: node tools/subfusil-8-rework.mjs [refGit]   (refGit por defecto: ee3469e)
// Mediciones previas (2026-12-18): raw 3468 tris (guardamanos 665, cuerpo 916, culata 362,
// empunadura 452, cargador 240, mira 833) y asset de juego x-subfusil-8 con 6767 tris en
// manifest / 6768 reales en GLB (receiver 2500, front 1784, stock 992, grip 1091,
// magazine 400, scope 1). La subdivision AO del conversor (tope 3x/malla, arista 2 cm,
// escala de juego ~0,92) infla 1,7-2,7x: hay 260 tris del guardamanos y 371 del cuerpo con
// arista >4 cm, asi que la decimacion con guarda de normales deja caras <2 cm en juego.
// HALLAZGO mira: el raw SI trae pieza mira real (punto rojo, 833 tris, mira_integrada=null,
// centro_lente_local valido), pero en el GLB de juego el nodo scope quedo vaciado a 1 tri
// por sinmiras86 (pipeline que retira las miras kit39 del alta) y el manifest de juego no
// lista scope ni ownSight. Se conserva la pieza mira real en el raw (contrato kit39) y se
// decima; NO se cambia ese criterio de juego (lo decide el director con sinmiras86).
// Grosores previos: cuerpo 7,76 cm, guardamanos 7,86 cm x 8,5 cm de alto en la union
// (seccion 0,085x0,0671), culata 5,41 cm, empunadura 6,71 cm, cargador 3,71 cm, mira 3,48 cm.
// Hace: grosor cuerpo/guardamanos a 6,2 cm, guardamanos a ~5,5 cm de alto en la union
// (escalado en Y alrededor del eje del canon, canon protegido), empunadura a ~4,7 cm,
// culata/cargador/mira sin cambio de grosor, bisel ~1,6 mm, decimacion con guarda de
// normales (protegidas caras de union, canon y base/tunel de la mira), ventana de
// expulsion, tornillos hexagonales, cantonera con hull, suela inclinada de cargador y
// lugs en el rail frontal.
// Anclas: las 6 del contrato (cara_culata, cara_guardamanos, cara_empunadura,
// pozo_cargador, rail_superior, boca) quedan intactas. Solo se mueven en Y rail_inferior
// (sobre el guardamanos, sigue a la superficie inferior nueva) y rail_frontal (sigue al
// top nuevo del guardamanos), como en subfusil_2. centro_lente intacta (la mira no se mueve).
// Reescribe GLB, manifest y catalogo raw.
import { writeFileSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REF = process.argv[2] || "ee3469e";
const DIR = "raw/kit39/subfusil_8";
const EJE = 0.1256; // Y del eje del canon (ancla boca)
const EJE_Z = 0; // Z del eje del canon (ancla boca)
const RAIL_INF = "ra\u00edl_inferior", RAIL_FRONT = "ra\u00edl_frontal", RAIL_SUP = "ra\u00edl_superior";
const OBJETIVOS = { guardamanos_canon: 300, cuerpo: 400, culata: 170, empunadura: 150, cargador: 95, mira: 240 };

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
    asset: { version: "2.0", generator: "subfusil-8-rework" },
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
function triNormal(verts, t) { const n = cross(sub(verts[t[1]], verts[t[0]]), sub(verts[t[2]], verts[t[0]])); const l = len3(n); return l > 1e-12 ? n.map((v) => v / l) : null; }
function bbox(verts) {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const v of verts) for (let c = 0; c < 3; c++) { if (v[c] < mn[c]) mn[c] = v[c]; if (v[c] > mx[c]) mx[c] = v[c]; }
  return { min: mn, max: mx };
}
// Remapeo de semigrosor: nucleo casi intacto, corteza comprimida hasta targetHalf (a zmax original).
function zremapOne(z, targetHalf, core, coreScale, zmax) {
  const a = Math.abs(z), sg = z < 0 ? -1 : 1;
  const ct = core * coreScale, s = (targetHalf - ct) / (zmax - core);
  return sg * (a <= core ? a * coreScale : ct + (a - core) * s);
}
function chamfer(verts, tris, zMin) {
  const xmin = Math.min(...verts.map((v) => v[0])), xmax = Math.max(...verts.map((v) => v[0]));
  const gkey = (v) => Math.round(Math.abs(v[2]) * 1e4) / 1e4;
  const groups = new Map();
  verts.forEach((v, i) => { const k = gkey(v); if (!groups.has(k)) groups.set(k, new Set()); groups.get(k).add(i); });
  const trisByGroup = new Map();
  tris.forEach((t, ti) => {
    const k = gkey(verts[t[0]]);
    if (k !== gkey(verts[t[1]]) || k !== gkey(verts[t[2]]) || k < 1e-6) return;
    const n = triNormal(verts, t);
    if (!n || Math.abs(n[2]) <= 0.98) return;
    if (!trisByGroup.has(k)) trisByGroup.set(k, []); trisByGroup.get(k).push(ti);
  });
  let moved = 0;
  for (const [k, gverts] of groups) {
    if (zMin && k < zMin) continue;
    const gtris = trisByGroup.get(k);
    if (!gtris || gverts.size < 12 || gtris.length < 4) continue;
    const ec = new Map();
    for (const ti of gtris) {
      const t = tris[ti];
      for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) { const key = a < b ? `${a},${b}` : `${b},${a}`; ec.set(key, (ec.get(key) ?? 0) + 1); }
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
// Decimacion por colapso de arista (punto medio) con guarda de normales: ningun triangulo
// afectado puede girar mas de maxAngleDeg ni degenerar. Los vertices protegidos no colapsan.
function decimate(verts0, tris0, target, protectedSet, maxAngleDeg = 40) {
  const cosMax = Math.cos(maxAngleDeg * Math.PI / 180);
  let curTris = tris0.map((t) => [...t]);
  const pos = verts0.map((v) => [...v]);
  let rounds = 0;
  while (curTris.length > target && rounds < 30) {
    rounds++;
    const edgeMap = new Map();
    curTris.forEach((t) => { for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) { const key = a < b ? a + "," + b : b + "," + a; if (!edgeMap.has(key)) edgeMap.set(key, [a, b]); } });
    const edges = [...edgeMap.values()].map(([a, b]) => ({ a, b, l: len3(sub(pos[a], pos[b])) })).sort((x, y) => x.l - y.l);
    let collapsed = 0;
    for (const e of edges) {
      if (curTris.length <= target) break;
      const { a, b } = e;
      if (a === b || protectedSet.has(a) || protectedSet.has(b)) continue;
      const inc = [];
      curTris.forEach((t, ti) => { if (t[0] === a || t[1] === a || t[2] === a || t[0] === b || t[1] === b || t[2] === b) inc.push(ti); });
      if (!inc.length) continue;
      const m = [(pos[a][0] + pos[b][0]) / 2, (pos[a][1] + pos[b][1]) / 2, (pos[a][2] + pos[b][2]) / 2];
      const testPos = [...pos]; testPos[a] = m; testPos[b] = m;
      let ok = true;
      for (const ti of inc) {
        const t = curTris[ti];
        if (t.includes(a) && t.includes(b)) continue;
        const n0 = triNormal(pos, t), nt = t.map((i) => (i === a || i === b ? a : i)), n1 = triNormal(testPos, nt);
        if (!n0 || !n1 || dot(n0, n1) < cosMax) { ok = false; break; }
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
// Replica de subdivideLarge del conversor (build-assets): predice los tris del asset de juego.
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

// ---------- detalle low-poly (tris en coords. de arma; se pasan a local al final) ----------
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
  if (F("-z")) addQuad(T, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]);
}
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
  addQuad(T, [O[1], O[2], zBase], [O[1], O[3], zBase], [O[1], O[3], zTop], [O[0], O[3], zTop], [1, 0, 0]);
  addQuad(T, [x0, y0, zTop], [x1, y0, zTop], [x1, y0, zBot], [x0, y0, zBot], [0, 1, 0]);
  addQuad(T, [x0, y1, zTop], [x1, y1, zTop], [x1, y1, zBot], [x0, y1, zBot], [0, -1, 0]);
  addQuad(T, [x0, y0, zTop], [x0, y1, zTop], [x0, y1, zBot], [x0, y0, zBot], [1, 0, 0]);
  addQuad(T, [x1, y0, zTop], [x1, y1, zTop], [x1, y1, zBot], [x1, y0, zBot], [-1, 0, 0]);
  addQuad(T, [x0, y0, zBot], [x1, y0, zBot], [x1, y1, zBot], [x0, y1, zBot], [0, 0, 1]);
}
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
// Tornillo hexagonal: prisma de 6 lados con cabeza a ras/saliente en la cara lateral (eje Z).
function addHexPin(T, cx, cy, side, zFace, r = 0.0045, proud = 0.0018) {
  const pts = [];
  for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3 + Math.PI / 6; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  const zB = side * (zFace - 0.001), zO = side * (zFace + proud);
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

// ---------- carga desde el commit base ----------
const gitShow = (rel) => execFileSync("git", ["show", `${REF}:${rel}`], { cwd: ROOT, maxBuffer: 64 << 20 });
const manText0 = gitShow(`${DIR}/manifest.json`).toString("utf8");
const man0 = JSON.parse(manText0);
const catText0 = gitShow("raw/kit39/catalogo.json").toString("utf8");
const ens0 = parseGLB(gitShow(`${DIR}/subfusil_8_ensamblada.glb`));
const PIEZAS = Object.keys(man0.piezas);
const ANCHOR0 = man0.anclas;

const anchorNodes0 = [];
for (const nd of ens0.json.nodes) if (nd.mesh === undefined) anchorNodes0.push({ name: nd.name, translation: nd.translation ?? [0, 0, 0] });
const posOf = (name) => man0.piezas[name].posicion_en_arma;
const isBarrelV = (v) => Math.hypot(v[1] - EJE, v[2] - EJE_Z) <= 0.0175 && v[0] > 0.15;

function loadPiece(name) {
  const ni = ens0.json.nodes.findIndex((n) => n.name === name && n.mesh !== undefined);
  if (ni < 0) throw new Error(`nodo ${name} no hallado en ensamblada`);
  const prim = ens0.json.meshes[ens0.json.nodes[ni].mesh].primitives[0];
  const { pos, idx } = readPrim(ens0.json, ens0.bin, prim);
  const { verts, tris } = indexVerts(pos, idx);
  const mat = prim.material !== undefined ? structuredClone(ens0.json.materials[prim.material]) : undefined;
  return { verts, tris, mat };
}

const loaded = {}, report = [], MEAS = {};
for (const name of PIEZAS) {
  const pc = loadPiece(name);
  const pos = posOf(name);
  const g = pc.verts.map((v) => [v[0] + pos[0], v[1] + pos[1], v[2] + pos[2]]);
  const before = bbox(g);
  const tris0 = pc.tris.length;
  for (const v of g) {
    if (name === "guardamanos_canon") {
      // Guardamanos alrededor del eje del canon (como subfusil_2): el tubo/boca quedan intactos.
      if (!isBarrelV(v)) {
        const k = v[1] >= EJE ? 0.62 : 0.70;
        v[1] = EJE + (v[1] - EJE) * k;
        v[2] = zremapOne(v[2], 0.031, 0.024, 0.95, 0.0393);
      }
    } else if (name === "cuerpo") v[2] = zremapOne(v[2], 0.031, 0.024, 0.95, 0.0388);
    else if (name === "culata") { /* grosor 5,4 cm ya sano: sin cambio */ }
    else if (name === "empunadura") v[2] = zremapOne(v[2], 0.0235, 0.018, 0.95, 0.0335);
    else if (name === "cargador") { /* grosor 3,7 cm ya sano: sin cambio */ }
    // mira: sin cambio de grosor (su seccion de union del manifest se conserva tal cual)
  }
  const mv = chamfer(g, pc.tris, name === "cuerpo" || name === "guardamanos_canon" ? 0.02 : 0);
  if (name === "guardamanos_canon") {
    const win = g.filter((v) => v[0] >= 0.055 && v[0] <= 0.11 && v[1] < EJE - 0.01 && !isBarrelV(v));
    if (!win.length) throw new Error("ventana inferior del guardamanos vacia");
    MEAS.bottomY = Math.min(...win.map((v) => v[1]));
  }
  if (name === "cuerpo") {
    // Ventana de expulsion: superficie por triangulos del panel lateral +Z (los vertices
    // vienen en anillos lejanos: una ventana solo de vertices puede quedar vacia).
    let portZ = 0, portN = 0;
    for (const t of pc.tris) {
      const cs = t.map((i) => g[i]);
      if (!cs.every((v) => v[2] > 0.015)) continue;
      const cenX = (cs[0][0] + cs[1][0] + cs[2][0]) / 3, cenY = (cs[0][1] + cs[1][1] + cs[2][1]) / 3;
      if (cenX < -0.015 || cenX > 0.032 || cenY < 0.138 || cenY > 0.168) continue;
      for (const v of cs) { portZ = Math.max(portZ, v[2]); portN++; }
    }
    MEAS.portZ = portN ? portZ : 0.025;
    MEAS.portN = portN;
    MEAS.pins = [];
    for (const [px, py] of [[-0.135, 0.15], [0.038, 0.15]]) {
      // Pin sobre la cara lateral plana: vertice de maximo |z| en 20 mm, lejos de las caras
      // de union (x=-0,1635 y x=0,0545); sin vertice en ventana se omite (nunca flota).
      const win = g.filter((v) => Math.abs(v[2]) >= 0.02 && Math.hypot(v[0] - px, v[1] - py) <= 0.02 && v[0] > -0.155 && v[0] < 0.048);
      let best = null;
      for (const v of win) if (!best || Math.abs(v[2]) > Math.abs(best[2])) best = v;
      MEAS.pins.push(best ? { x: best[0], y: best[1], z: Math.abs(best[2]), d: Math.hypot(best[0] - px, best[1] - py) } : null);
    }
  }
  const prot = new Set();
  g.forEach((v, i) => {
    const lx = v[0] - pos[0], ly = v[1] - pos[1];
    if (name === "guardamanos_canon") {
      if (isBarrelV(v)) prot.add(i);
      if (Math.abs(lx) < 0.0015) prot.add(i);
    }
    if (name === "culata" && Math.abs(lx) < 0.0015) prot.add(i);
    if (name === "cuerpo" && (Math.abs(v[0] - ANCHOR0.cara_culata[0]) < 0.0015 || Math.abs(v[0] - ANCHOR0.cara_guardamanos[0]) < 0.0015)) prot.add(i);
    if ((name === "empunadura" || name === "cargador") && Math.abs(ly) < 0.0015) prot.add(i);
    // mira: pie sobre el rail y paredes del tunel optico (centro_lente_local=[-0.0203,0.0334,0])
    if (name === "mira" && ly < 0.002) prot.add(i);
    if (name === "mira" && Math.hypot(ly - 0.0334, v[2]) < 0.0115 && lx > -0.05 && lx < 0.01) prot.add(i);
    // guardamanos: la aleta del rail frontal (x=0,169-0,189, z+-0,003, top Y=0,1964) no se decima
    if (name === "guardamanos_canon" && Math.abs(v[2]) < 0.005 && v[1] > EJE + 0.032 && v[0] > 0.16 && v[0] < 0.195) prot.add(i);
  });
  const dec = decimate(g, pc.tris, OBJETIVOS[name] ?? pc.tris.length, prot);
  let verts = dec.verts, tris = dec.tris;
  const extra = [];
  let info = `chamfer=${mv}v decimacion ${tris0}->${tris.length} (prot ${prot.size})`;
  if (name === "guardamanos_canon") {
    // Lugs del rail frontal sobre el top del bloque (x=0,16-0,20); sobre el canon pelado no.
    for (let k = 0; k < 3; k++) {
      const x0 = 0.16 + k * 0.015;
      const near = verts.filter((v) => v[0] >= x0 - 0.004 && v[0] <= x0 + 0.012);
      if (near.length < 3) continue;
      const topY = Math.max(...near.map((v) => v[1]));
      if (topY < EJE + 0.028) continue;
      const rzv = near.filter((v) => v[1] >= topY - 0.002).map((v) => Math.abs(v[2]));
      const rz = Math.max(rzv.length ? Math.max(...rzv) : 0.008, 0.006);
      addBox(extra, [x0, topY - 0.001, -rz], [x0 + 0.008, topY + 0.0025, rz], ["-y"]);
    }
    info += ", lugs rail frontal segun topY local (bottomY=" + MEAS.bottomY.toFixed(4) + ")";
  } else if (name === "cuerpo") {
    let pins = 0;
    for (const pin of MEAS.pins) {
      pins++;
      if (pin) { addHexPin(extra, pin.x, pin.y, 1, pin.z); addHexPin(extra, pin.x, pin.y, -1, pin.z); info += `, pin${pins} en (${pin.x.toFixed(3)},${pin.y.toFixed(3)}) z=${pin.z.toFixed(4)} d=${pin.d.toFixed(3)}`; }
      else info += `, pin${pins} sin vertice cercano (omitido)`;
    }
    const zTop = MEAS.portZ + 0.0006;
    if (MEAS.portN) {
      addEjectionPort(extra, -0.010, 0.020, 0.144, 0.162, 0.0022, zTop - 0.0045, zTop, 0.004);
      info += `, ventana expulsion zTop=${zTop.toFixed(4)} (verts ventana=${MEAS.portN})`;
    } else info += ", ventana expulsion omitida (sin panel lateral)";
  } else if (name === "culata") {
    const xmin = Math.min(...verts.map((v) => v[0]));
    let rear = verts.filter((v) => v[0] <= xmin + 0.0005).map((v) => [v[1], v[2]]);
    const seen = new Set();
    rear = rear.filter((p) => { const k = `${Math.round(p[0] * 1e4)},${Math.round(p[1] * 1e4)}`; if (seen.has(k)) return false; seen.add(k); return true; });
    if (rear.length < 4) {
      const bb = bbox(verts.filter((v) => v[0] <= xmin + 0.01));
      rear = [[bb.min[1], bb.min[2]], [bb.max[1], bb.min[2]], [bb.max[1], bb.max[2]], [bb.min[1], bb.max[2]]];
    } else {
      const cy = rear.reduce((s, p) => s + p[0], 0) / rear.length;
      // Hull convexo del perfil trasero (solo el contorno; los puntos interiores de la cara
      // deformarian la cantonera en estrella y dejarian triangulos degenerados).
      const cross2d = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
      const pts = [...rear].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const lo = [], hi = [];
      for (const p of pts) { while (lo.length >= 2 && cross2d(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
      for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (hi.length >= 2 && cross2d(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
      lo.pop(); hi.pop();
      rear = [...lo, ...hi];
      rear = rear.map(([y, z]) => [y + Math.sign(y - cy) * 0.001, z]);
    }
    addButtpad(extra, rear, xmin, xmin - 0.002, xmin - 0.0043, 0.002);
    info += `, cantonera ${rear.length} pts en x=${xmin.toFixed(4)}`;
  } else if (name === "cargador") {
    // Suela inclinada: la cara inferior del cargador va en rampa (Y~0,0085 atras, ~0,0005 delante).
    const bot = verts.filter((v) => v[1] <= Math.min(...verts.map((v) => v[1])) + 0.012);
    const back = bot.reduce((m, v) => (v[0] < m[0] ? v : m), bot[0]);
    const front = bot.reduce((m, v) => (v[0] > m[0] ? v : m), bot[0]);
    const bz = Math.max(...bot.map((v) => Math.abs(v[2]))) + 0.0015;
    const tB = [back[0] - 0.0012, back[1] + 0.001], tF = [front[0] + 0.0012, front[1] + 0.001];
    const bB = [tB[0], tB[1] - 0.0045], bF = [tF[0], tF[1] - 0.0045];
    const Q = (p, s) => [p[0], p[1], s * bz];
    addQuad(extra, Q(tB, -1), Q(tF, -1), Q(bF, -1), Q(bB, -1), [0, 0, -1]);
    addQuad(extra, Q(tB, 1), Q(bB, 1), Q(bF, 1), Q(tF, 1), [0, 0, 1]);
    addQuad(extra, Q(bB, -1), Q(bF, -1), Q(bF, 1), Q(bB, 1), [0, -1, 0]);
    addQuad(extra, Q(tF, -1), Q(tB, -1), Q(tB, 1), Q(tF, 1), [tF[1] - tB[1], -(tF[0] - tB[0]), 0]);
    addQuad(extra, Q(tB, -1), Q(bB, -1), Q(bB, 1), Q(tB, 1), [-1, 0, 0]);
    addQuad(extra, Q(bF, -1), Q(tF, -1), Q(tF, 1), Q(bF, 1), [1, 0, 0]);
    info += `, suela inclinada atras (${back[0].toFixed(3)},${back[1].toFixed(4)}) delante (${front[0].toFixed(3)},${front[1].toFixed(4)})`;
  }
  if (extra.length) { mergeExtras(verts, tris, extra); info += ` (+${extra.length} tris detalle)`; }
  const after = bbox(verts);
  const local = verts.map((v) => [v[0] - pos[0], v[1] - pos[1], v[2] - pos[2]]);
  loaded[name] = { verts: local, tris, mat: pc.mat, translation: [...pos], globalPos: pos };
  report.push({ name, tris: tris.length, before, after, info });
}

// ---------- anclas que siguen a la geometria: rail_inferior y rail_frontal (solo Y) ----------
// Ambas estan sobre el guardamanos, que se escala en Y: siguen a la superficie nueva
// (como en subfusil_2). Las 6 anclas del contrato no se mueven.
const gvPos = loaded.guardamanos_canon.globalPos;
const gvGlobal = loaded.guardamanos_canon.verts.map((v) => [v[0] + gvPos[0], v[1] + gvPos[1], v[2] + gvPos[2]]);
const inferiorWin = gvGlobal.filter((v) => v[0] >= 0.05 && v[0] <= 0.11 && v[1] < EJE);
if (!inferiorWin.length) throw new Error("ventana rail_inferior vacia en guardamanos final");
const railInferiorY = +(Math.min(...inferiorWin.map((v) => v[1])) - 0.0025).toFixed(4);
const frontalWin = gvGlobal.filter((v) => v[0] >= 0.165 && v[0] <= 0.19);
if (!frontalWin.length) throw new Error("ventana rail_frontal vacia en guardamanos final");
const railFrontalY = +Math.max(...frontalWin.map((v) => v[1])).toFixed(4);
for (const a of anchorNodes0) {
  if (a.name === RAIL_INF) a.translation = [a.translation[0], railInferiorY, a.translation[2]];
  if (a.name === RAIL_FRONT) a.translation = [a.translation[0], railFrontalY, a.translation[2]];
}

// ---------- escritura del GLB ----------
const items = PIEZAS.map((n) => ({ name: n, verts: loaded[n].verts, tris: loaded[n].tris, translation: loaded[n].translation, mat: loaded[n].mat }));
writeFileSync(path.join(ROOT, DIR, "subfusil_8_ensamblada.glb"), writeGLB(items, anchorNodes0));
console.log("glb escrita: ensamblada");

// ---------- secciones de union medidas sobre la pieza final (coords. locales) ----------
function seccionOf(name) {
  const verts = loaded[name].verts;
  let face;
  if (name === "guardamanos_canon" || name === "culata") face = verts.filter((v) => Math.abs(v[0]) < 0.0015);
  else if (name === "empunadura" || name === "cargador") face = verts.filter((v) => Math.abs(v[1]) < 0.001);
  else return null;
  if (face.length < 2) return null;
  const fb = bbox(face);
  const alto = +(fb.max[1] - fb.min[1]).toFixed(4), ancho = +(fb.max[2] - fb.min[2]).toFixed(4), largo = +(fb.max[0] - fb.min[0]).toFixed(4);
  return name === "empunadura" || name === "cargador" ? { largo, ancho } : { alto, ancho };
}
const newSec = {};
for (const n of PIEZAS) { const s = seccionOf(n); if (s) newSec[n] = s; }

// bbox global final para largo/alto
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
  const s = newSec[name];
  if (s) {
    if (out.includes('"alto":')) out = out.replace(/"alto": [\d.]+/, `"alto": ${s.alto}`);
    if (out.includes('"ancho":')) out = out.replace(/"ancho": [\d.]+/, `"ancho": ${s.ancho}`);
    if (out.includes('"largo":')) out = out.replace(/"largo": [\d.]+/, `"largo": ${s.largo}`);
  }
  return out;
}
function patchAnchor(text, anchorName, newVals) {
  const key = `"${anchorName}": [`;
  const i = text.indexOf(key);
  if (i < 0) throw new Error(`ancla ${anchorName} no hallada`);
  const end = text.indexOf("]", i);
  const fi = indentOf(text, i);
  return text.slice(0, i) + arrBlock(anchorName, newVals, fi, detectEOL(text)) + text.slice(end + 1);
}

// manifest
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
manText = patchAnchor(manText, RAIL_INF, [ANCHOR0[RAIL_INF][0], railInferiorY, ANCHOR0[RAIL_INF][2]]);
manText = patchAnchor(manText, RAIL_FRONT, [ANCHOR0[RAIL_FRONT][0], railFrontalY, ANCHOR0[RAIL_FRONT][2]]);
// boca_diametro_m: el canon va protegido; se mide la cara de boca y solo se toca si el metodo casa con el original
let bocaInfo;
{
  const gv = loaded.guardamanos_canon.verts;
  const gx = Math.max(...gv.map((v) => v[0]));
  const face = gv.filter((v) => v[0] >= gx - 0.0006);
  const fb = bbox(face);
  const zNew = +(fb.max[2] - fb.min[2]).toFixed(4), yNew = +(fb.max[1] - fb.min[1]).toFixed(4);
  bocaInfo = { old: man0.boca_diametro_m, zNew, yNew };
  if (Math.abs(zNew - man0.boca_diametro_m) < 0.0006 || Math.abs(yNew - man0.boca_diametro_m) < 0.0006) {
    const nuevo = Math.abs(zNew - man0.boca_diametro_m) < 0.0006 ? zNew : yNew;
    if (Math.abs(nuevo - man0.boca_diametro_m) > 0.0004) manText = manText.replace(/"boca_diametro_m": [\d.]+/, `"boca_diametro_m": ${nuevo}`);
    bocaInfo.nuevo = nuevo;
  } else bocaInfo.nuevo = man0.boca_diametro_m;
}
JSON.parse(manText);
writeFileSync(path.join(ROOT, DIR, "manifest.json"), manText);
console.log(`manifest: triangulos_total=${total} largo=${largoNew} alto=${altoNew} boca=${JSON.stringify(bocaInfo)}`);

// catalogo raw (solo la entrada subfusil_8)
let catText = catText0;
{
  const i0 = catText.indexOf('"nombre": "subfusil_8"');
  if (i0 < 0) throw new Error("subfusil_8 no hallado en catalogo");
  let i1 = catText.indexOf('"nombre":', i0 + 10);
  if (i1 < 0) i1 = catText.length;
  let span = catText.slice(i0, i1);
  span = span.replace(/"triangulos_total": \d+/, `"triangulos_total": ${total}`);
  span = span.replace(/"largo_m": [\d.]+/, `"largo_m": ${largoNew}`);
  if (bocaInfo.nuevo !== bocaInfo.old) span = span.replace(/"boca_diametro_m": [\d.]+/, `"boca_diametro_m": ${bocaInfo.nuevo}`);
  const piezasAt = span.indexOf('"piezas": {');
  if (piezasAt < 0) throw new Error("piezas no hallado en catalogo");
  for (const name of PIEZAS) {
    const blk = findPieceBlock(span, name, piezasAt);
    if (!blk) { console.log(`catalogo: pieza ${name} sin bloque en piezas (se omite)`); continue; }
    const patched = patchPieceBlock(span.slice(blk.start, blk.end), name, { withBbox: false });
    span = span.slice(0, blk.start) + patched + span.slice(blk.end);
  }
  if (span.includes(`"${RAIL_INF}": [`)) span = patchAnchor(span, RAIL_INF, [ANCHOR0[RAIL_INF][0], railInferiorY, ANCHOR0[RAIL_INF][2]]);
  if (span.includes(`"${RAIL_FRONT}": [`)) span = patchAnchor(span, RAIL_FRONT, [ANCHOR0[RAIL_FRONT][0], railFrontalY, ANCHOR0[RAIL_FRONT][2]]);
  catText = catText.slice(0, i0) + span + catText.slice(i1);
  JSON.parse(catText);
  writeFileSync(path.join(ROOT, "raw/kit39/catalogo.json"), catText);
  console.log("catalogo parcheado");
}

// ---------- informe ----------
console.log("\n=== ANTES/DESPUES ===");
for (const r of report) {
  const f = (b) => `min[${b.min.map((v) => v.toFixed(4)).join(",")}] max[${b.max.map((v) => v.toFixed(4)).join(",")}]`;
  console.log(`${r.name}: tris=${r.tris} | antes ${f(r.before)} | despues ${f(r.after)}`);
  console.log(`   ${r.info}`);
}
// El conversor escala el arma a TARGET_LENGTH.smg (0,5 m) antes de subdividir: la prediccion usa esa escala.
const kGame = 0.5 / man0.largo_m;
const simTotal = PIEZAS.reduce((s, n) => s + simulateGameTris(loaded[n].tris.map((t) => t.map((i) => loaded[n].verts[i].map((v) => v * kGame)))), 0);
console.log(`total tris raw=${total} (antes ${man0.triangulos_total}); prediccion juego (subdivideLarge, escala ${kGame.toFixed(3)})=${simTotal} (<6000: ${simTotal < 6000})`);
console.log(`secciones nuevas: ${JSON.stringify(newSec)}`);
const manNew = JSON.parse(readFileSync(path.join(ROOT, DIR, "manifest.json"), "utf8"));
const SIX = ["cara_culata", "cara_guardamanos", "cara_empunadura", "pozo_cargador", RAIL_SUP, "boca"];
let okAnch = true;
for (const k of SIX) {
  if (JSON.stringify(man0.anclas[k]) !== JSON.stringify(manNew.anclas[k])) { okAnch = false; console.log(`ANCLA ROTA ${k}: ${JSON.stringify(man0.anclas[k])} -> ${JSON.stringify(manNew.anclas[k])}`); }
}
console.log(`anclas contrato intactas: ${okAnch}`);
console.log(`rail_inferior: ${JSON.stringify(ANCHOR0[RAIL_INF])} -> ${JSON.stringify(manNew.anclas[RAIL_INF])}`);
console.log(`rail_frontal: ${JSON.stringify(ANCHOR0[RAIL_FRONT])} -> ${JSON.stringify(manNew.anclas[RAIL_FRONT])}`);
console.log(`piezas del manifest: ${JSON.stringify(Object.keys(manNew.piezas))}`);
for (const n of PIEZAS) {
  const b = bbox(loaded[n].verts);
  console.log(`bbox ${n}: size=[${b.max.map((v, i) => +(v - b.min[i]).toFixed(4))}]`);
}
