// Afinado de x-p6-gseries (SMG/carabina-kit, pack6->kit39): el GLB de juego trae
// 6.491 tris reales (= manifest, sin mentir por abajo), frente a 2.988 de la fuente
// raw/pack6/GSERIES (2,17x por la subdivision AO del conversor).
// Via (b): clustering del GLB servido (soldadura exacta + rejilla por pieza con
// busqueda de celda por pieza hasta el objetivo; celda/3 en zonas protegidas:
// rail fundido del receiver/front, placa-bisagra trasera localizada, laterales,
// caras de union, cantonera, tubo/punta del front e insercion/base del cargador;
// vertice exacto en la punta del front (x>0,2546) y la cantonera (x<-0,262);
// snap a planos extremos de cada pieza).
// Sin adelgazar en Z: bandas sanas para su longitud (539 mm; cortes p05-p95 por
// bandas X: receiver principal ~36-41 mm, front uniforme ~39 mm, hoja de culata
// ~28 mm, grip ~24 mm, cargador ~18 mm). Referencias mismo tipo/longitud:
// kestrel-9 (435 mm) receiver bbox 28,0 mm, mp9 (442 mm) 27,5 mm, smg45 (575 mm)
// 45,4 mm, krone-45 (523 mm) 46,7 mm: el cuerpo principal de la gseries no es
// sobredimensionado; el Z=66,6 mm de la bbox del receiver es la placa-bisagra
// trasera localizada (|z|>25 mm solo en x -0,099..-0,017, y 0,066..0,090) y el
// Z ancho de la culata junto a la union: legitimos y exentos, se conservan.
// Socket muzzle (pos y 0,0816, diameter 0,0187) intacto; la punta va exacta.
// Sin pieza scope en el manifest ni nodo scope en el GLB: el rail fundido del
// receiver/front se conserva protegido con celda/3 (sinmiras86 no aplica: no hay
// nodo scope que vaciar ni este id en su lista).
// Guarda anti-reproceso: si el GLB ya baja de 6000 tris, aborta (salvo --force).
// Uso: node tools/decimate-x-p6-gseries.mjs [--dry] [--force]
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const GLB = resolve(ROOT, "assets/weapons/kit39/x-p6-gseries.glb");
const MAN = resolve(ROOT, "assets/weapons/manifest.json");
const DRY = process.argv.includes("--dry");
const FORCE = process.argv.includes("--force");
const ID = "x-p6-gseries";
const TARGET = 6000;

// Objetivo de tris por pieza (busqueda de celda) y zonas protegidas (celda/3)
const PIECE_TARGET = { receiver: 1850, stock: 720, front: 820, grip: 620, magazine: 620 };
// Nivel de proteccion: 2 = vertice exacto (clave por coordenadas), 1 = celda/3, 0 = normal
const ZONES = {
  receiver: (x, y, z) => (y > 0.098 || Math.abs(z) > 0.024 || y < 0.028 || x < -0.095 || x > 0.12 ? 1 : 0), // rail fundido, placa-bisagra y laterales, parte baja, uniones trasera/delantera
  stock: (x, y, z) => (x < -0.262 ? 2 : x > -0.095 || Math.abs(z) > 0.02 || y > 0.082 ? 1 : 0), // cantonera exacta, union con receiver, mejillas de union y lomo
  front: (x, y) => (x > 0.2546 ? 2 : y > 0.095 || x < 0.125 || (x > 0.235 && x < 0.255) ? 1 : 0), // punta exacta; rail/punto fundido, union trasera y tramo de canon expuesto
  grip: (x, y) => (y > 0.04 || y < -0.018 ? 1 : 0), // insercion superior y base de la empuñadura
  magazine: (x, y) => (y > 0.005 || y < -0.11 ? 1 : 0), // insercion en el pozo y base del cargador
};

// ---------- lectura GLB ----------
function parseGLB(path) {
  const b = readFileSync(path);
  const jsonLen = b.readUInt32LE(12);
  const gl = JSON.parse(b.slice(20, 20 + jsonLen).toString());
  const binStart = 20 + jsonLen + 8;
  const acc = (i) => {
    const a = gl.accessors[i], bv = gl.bufferViews[a.bufferView];
    const comp = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type];
    const off = b.byteOffset + binStart + (bv.byteOffset ?? 0) + (a.byteOffset ?? 0);
    if (bv.byteStride && bv.byteStride !== comp * 4 && a.componentType === 5126 && comp === 3) {
      const out = new Float32Array(a.count * comp); const dv = new DataView(b.buffer, off);
      for (let k = 0; k < a.count; k++) for (let c = 0; c < comp; c++) out[k * comp + c] = dv.getFloat32(k * bv.byteStride + c * 4, true);
      return out;
    }
    if (a.componentType === 5126) return new Float32Array(b.buffer, off, a.count * comp);
    if (a.componentType === 5123) return new Uint16Array(b.buffer, off, a.count * comp);
    if (a.componentType === 5125) return new Uint32Array(b.buffer, off, a.count * comp);
    if (a.componentType === 5121) return new Uint8Array(b.buffer, off, a.count * comp);
    throw new Error(`componentType ${a.componentType} no soportado`);
  };
  return { gl, acc };
}
function matLocal(n) {
  if (n.matrix) return n.matrix.slice();
  const t = n.translation ?? [0, 0, 0], q = n.rotation ?? [0, 0, 0, 1], s = n.scale ?? [1, 1, 1];
  const [x, y, z, w] = q, x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
  return [(1 - (yy + zz)) * s[0], (xy + wz) * s[0], (xz - wy) * s[0], 0, (xy - wz) * s[1], (1 - (xx + zz)) * s[1], (yz + wx) * s[1], 0, (xz + wy) * s[2], (yz - wx) * s[2], (1 - (xx + yy)) * s[2], 0, t[0], t[1], t[2], 1];
}
const mul = (A, B) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += A[k * 4 + r] * B[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const xf = (M, x, y, z) => [M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]];
const bbOf = (pts) => { const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]; for (const p of pts) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], p[a]); mx[a] = Math.max(mx[a], p[a]); } return { min: mn, max: mx }; };
const r4 = (v) => +v.toFixed(4);
const roundBB = (b) => ({ min: b.min.map(r4), max: b.max.map(r4) });
function profileOf(tris, N = 24) { // misma logica que tools/convert/convert.js
  const bb = bbOf(tris.flat()); const x0 = bb.min[0], x1 = bb.max[0], L = Math.max(1e-6, x1 - x0);
  const top = new Array(N).fill(-Infinity), bot = new Array(N).fill(Infinity);
  for (const t of tris) {
    const xs = t.map((v) => v[0]), ys = t.map((v) => v[1]);
    const k0 = Math.max(0, Math.floor(((Math.min(...xs) - x0) / L) * N)), k1 = Math.min(N - 1, Math.floor(((Math.max(...xs) - x0) / L) * N));
    for (let k = k0; k <= k1; k++) { top[k] = Math.max(top[k], Math.max(...ys)); bot[k] = Math.min(bot[k], Math.min(...ys)); }
  }
  const r = (v) => (Number.isFinite(v) ? +v.toFixed(4) : null);
  return { x0: +x0.toFixed(4), x1: +x1.toFixed(4), top: top.map(r), bot: bot.map(r) };
}

// ---------- decimacion por clustering ----------
function decimateNode(name, soup, cell, protFn, bb) {
  const wmap = new Map(), verts = [], cols = [], tris = [];
  for (let t = 0; t < soup.pos.length; t += 9) {
    const tri = [];
    for (let k = 0; k < 3; k++) {
      const x = soup.pos[t + k * 3], y = soup.pos[t + k * 3 + 1], z = soup.pos[t + k * 3 + 2];
      const key = `${Math.round(x * 1e5)},${Math.round(y * 1e5)},${Math.round(z * 1e5)}`;
      let id = wmap.get(key);
      if (id === undefined) { id = verts.length / 3; wmap.set(key, id); verts.push(x, y, z); cols.push(0, 0, 0, 0); }
      if (soup.col) { cols[id * 4] += soup.col[t + k * 3]; cols[id * 4 + 1] += soup.col[t + k * 3 + 1]; cols[id * 4 + 2] += soup.col[t + k * 3 + 2]; }
      cols[id * 4 + 3]++;
      tri.push(id);
    }
    tris.push(tri);
  }
  for (let v = 0; v < verts.length; v += 3) { const c = cols[(v / 3) * 4 + 3] || 1; cols[(v / 3) * 4] /= c; cols[(v / 3) * 4 + 1] /= c; cols[(v / 3) * 4 + 2] /= c; }
  const cmap = new Map(), cpos = [], ccol = [], remap = new Array(verts.length / 3), csnap = [];
  for (let v = 0; v < verts.length; v += 3) {
    const x = verts[v], y = verts[v + 1], z = verts[v + 2];
    const prot = protFn(x, y, z), c = prot === 1 ? cell / 3 : cell;
    const key = prot === 2 ? `e${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}` : `${Math.floor(x / c)},${Math.floor(y / c)},${Math.floor(z / c)}${prot ? "p" : ""}`;
    let r = cmap.get(key);
    if (!r && r !== 0) { r = cpos.length / 3; cmap.set(key, r); cpos.push(0, 0, 0); ccol.push(0, 0, 0, 0); csnap.push([null, null, null, null, null, null]); }
    cpos[r * 3] += x; cpos[r * 3 + 1] += y; cpos[r * 3 + 2] += z;
    ccol[r * 4] += cols[(v / 3) * 4]; ccol[r * 4 + 1] += cols[(v / 3) * 4 + 1]; ccol[r * 4 + 2] += cols[(v / 3) * 4 + 2]; ccol[r * 4 + 3]++;
    // snap a planos extremos de la pieza si el cluster toca ese plano
    if (Math.abs(x - bb.min[0]) < 1e-4) csnap[r][0] = bb.min[0];
    if (Math.abs(x - bb.max[0]) < 1e-4) csnap[r][1] = bb.max[0];
    if (Math.abs(y - bb.min[1]) < 1e-4) csnap[r][2] = bb.min[1];
    if (Math.abs(y - bb.max[1]) < 1e-4) csnap[r][3] = bb.max[1];
    if (Math.abs(z - bb.min[2]) < 1e-4) csnap[r][4] = bb.min[2];
    if (Math.abs(z - bb.max[2]) < 1e-4) csnap[r][5] = bb.max[2];
    remap[v / 3] = r;
  }
  const nc = cpos.length / 3;
  for (let r = 0; r < nc; r++) {
    const n = ccol[r * 4 + 3]; cpos[r * 3] /= n; cpos[r * 3 + 1] /= n; cpos[r * 3 + 2] /= n; ccol[r * 4] /= n; ccol[r * 4 + 1] /= n; ccol[r * 4 + 2] /= n;
    const s = csnap[r];
    if (s[0] !== null) cpos[r * 3] = s[0]; if (s[1] !== null) cpos[r * 3] = s[1];
    if (s[2] !== null) cpos[r * 3 + 1] = s[2]; if (s[3] !== null) cpos[r * 3 + 1] = s[3];
    if (s[4] !== null) cpos[r * 3 + 2] = s[4]; if (s[5] !== null) cpos[r * 3 + 2] = s[5];
  }
  const P = (a, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]];
  const out = [], outCol = [], outTris = []; let flips = 0;
  for (const tri of tris) {
    const a = remap[tri[0]], b = remap[tri[1]], c = remap[tri[2]];
    if (a === b || b === c || a === c) continue;
    const A = P(cpos, a), B = P(cpos, b), C = P(cpos, c);
    const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    let n = [u[1] * v2[2] - u[2] * v2[1], u[2] * v2[0] - u[0] * v2[2], u[0] * v2[1] - u[1] * v2[0]];
    const len = Math.hypot(...n); if (len < 1e-12) continue; n = n.map((w) => w / len);
    const A0 = P(verts, tri[0]), B0 = P(verts, tri[1]), C0 = P(verts, tri[2]);
    const u0 = [B0[0] - A0[0], B0[1] - A0[1], B0[2] - A0[2]], v0 = [C0[0] - A0[0], C0[1] - A0[1], C0[2] - A0[2]];
    const n0 = [u0[1] * v0[2] - u0[2] * v0[1], u0[2] * v0[0] - u0[0] * v0[2], u0[0] * v0[1] - u0[1] * v0[0]];
    if (n[0] * n0[0] + n[1] * n0[1] + n[2] * n0[2] < 0) flips++;
    outTris.push([A, B, C]);
    for (const id of [a, b, c]) { out.push(...P(cpos, id), ...n); outCol.push(ccol[id * 4], ccol[id * 4 + 1], ccol[id * 4 + 2]); }
  }
  return { trisIn: tris.length, trisOut: outTris.length, flips, out, outCol, outTris, vertsIn: verts.length / 3 };
}

// ---------- principal ----------
const { gl, acc } = parseGLB(GLB);
const world = new Array(gl.nodes.length).fill(null);
const setW = (i, pm) => { const w = pm ? mul(pm, matLocal(gl.nodes[i])) : matLocal(gl.nodes[i]); world[i] = w; (gl.nodes[i].children || []).forEach((c) => setW(c, w)); };
(gl.scenes?.[gl.scene ?? 0]?.nodes || gl.nodes.map((_, i) => i)).forEach((r) => setW(r, null));
gl.nodes.forEach((n, i) => { if (!world[i]) world[i] = matLocal(n); });

let totalIn = 0;
const pieces = [];
for (let ni = 0; ni < gl.nodes.length; ni++) {
  const node = gl.nodes[ni];
  if (node.mesh == null) continue;
  const mesh = gl.meshes[node.mesh];
  for (const pr of mesh.primitives) {
    if ((pr.mode ?? 4) !== 4) throw new Error(`modo primitivo ${pr.mode} no soportado en ${node.name}`);
    const pos0 = acc(pr.attributes.POSITION), col0 = pr.attributes.COLOR_0 != null ? acc(pr.attributes.COLOR_0) : null;
    const idx = pr.indices != null ? acc(pr.indices) : null;
    const pos = new Float32Array(pos0.length), col = col0 ? new Float32Array(col0.length) : null;
    const nv = idx ? idx.length : pos0.length / 3;
    for (let v = 0; v < nv; v++) {
      const vi = idx ? idx[v] : v;
      const [x, y, z] = xf(world[ni], pos0[vi * 3], pos0[vi * 3 + 1], pos0[vi * 3 + 2]);
      pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z;
      if (col) { col[v * 3] = col0[vi * 3]; col[v * 3 + 1] = col0[vi * 3 + 1]; col[v * 3 + 2] = col0[vi * 3 + 2]; }
    }
    totalIn += nv / 3;
    pieces.push({ node: ni, name: node.name, material: pr.material, pos, col });
  }
}
if (totalIn < TARGET && !FORCE) {
  console.error(`GUARDA anti-reproceso: el GLB ya tiene ${totalIn} tris (<${TARGET}); nada que afinar. Usa --force para decimizar otra vez.`);
  process.exit(1);
}

let totalOut = 0;
const results = [];
for (const p of pieces) {
  const protFn = ZONES[p.name] || (() => false);
  const bbIn = bbOf(Array.from({ length: p.pos.length / 3 }, (_, i) => [p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]]));
  p.bbBefore = bbIn;
  const target = PIECE_TARGET[p.name] ?? 500;
  let lo = 0.002, hi = 0.03, best = null;
  for (let it = 0; it < 16; it++) {
    const mid = (lo + hi) / 2;
    const r = decimateNode(p.name, p, mid, protFn, bbIn);
    if (r.trisOut > target) lo = mid;
    else { hi = mid; if (!best || r.trisOut > best.r.trisOut) best = { cell: mid, r }; }
  }
  if (!best) best = { cell: lo, r: decimateNode(p.name, p, lo, protFn, bbIn) };
  const { cell, r } = best;
  totalOut += r.trisOut;
  results.push({ ...p, ...r, bbIn });
  const zIn = ((bbIn.max[2] - bbIn.min[2]) * 100).toFixed(2);
  const bbOutTmp = r.outTris.flat().length ? bbOf(r.outTris.flat()) : bbIn;
  console.log(`${p.name}: tris ${r.trisIn} -> ${r.trisOut} (objetivo ${target}, verts soldados ${r.vertsIn}), flips=${r.flips}, celda=${cell.toFixed(4)}, Zcm ${zIn} -> ${((bbOutTmp.max[2] - bbOutTmp.min[2]) * 100).toFixed(2)}`);
}
console.log(`TOTAL ${totalIn} -> ${totalOut} tris (objetivo <${TARGET})`);
if (totalOut >= TARGET) { console.error("Sigue por encima del objetivo: no escribo nada (sube la celda en ZONES)."); process.exit(1); }

// medidas de control: bbox por pieza y punta del canon
for (const r of results) {
  const pts = []; for (let i = 0; i < r.out.length; i += 6) pts.push([r.out[i], r.out[i + 1], r.out[i + 2]]);
  r.bbOut = bbOf(pts); r.pts3 = pts;
  console.log(`${r.name}: bbox ${JSON.stringify(roundBB(r.bbIn))} -> ${JSON.stringify(roundBB(r.bbOut))}`);
}
const front = results.find((r) => r.name === "front");
const tipIn = [], tipOut = [];
for (let i = 0; i < front.pos.length; i += 3) if (front.pos[i] > front.bbIn.max[0] - 0.015) tipIn.push([front.pos[i], front.pos[i + 1], front.pos[i + 2]]);
for (const p of front.pts3) if (p[0] > front.bbIn.max[0] - 0.015) tipOut.push(p);
const sz = (a) => a.map ? (() => { const b = bbOf(a); return b.max.map((v, i) => +(v - b.min[i]).toFixed(4)); })() : null;
console.log(`punta canon/front (15 mm): despues YZ=${sz(tipOut).slice(1)} (antes YZ=${sz(tipIn).slice(1)}; socket muzzle diameter=0.0187, pos y=0.0816)`);
if (DRY) { console.log("--dry: no escribo GLB ni manifest."); process.exit(0); }

// ---------- escritura GLB (sopa no indexada POS/NORMAL/COLOR, planos como el original) ----------
const bins = [], bufferViews = [], accessors = [];
function pushAttr(arr, type, withMinMax) {
  const f = new Float32Array(arr);
  const bytes = new Uint8Array(f.buffer, f.byteOffset, f.byteLength);
  const bv = { buffer: 0, byteOffset: bins.reduce((s, b) => s + b.length, 0), byteLength: bytes.byteLength };
  bins.push(bytes); bufferViews.push(bv);
  const acc = { bufferView: bufferViews.length - 1, componentType: 5126, count: f.length / 3, type };
  if (withMinMax) {
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < f.length; i += 3) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], f[i + a]); mx[a] = Math.max(mx[a], f[i + a]); }
    acc.min = mn; acc.max = mx;
  }
  accessors.push(acc);
  return accessors.length - 1;
}
const newMeshes = [], meshByNode = new Map();
for (const r of results) {
  const pos = [], nor = [];
  for (let i = 0; i < r.out.length; i += 6) {
    pos.push(r.out[i], r.out[i + 1], r.out[i + 2]); nor.push(r.out[i + 3], r.out[i + 4], r.out[i + 5]);
  }
  const pa = pushAttr(pos, "VEC3", true), na = pushAttr(nor, "VEC3", false), ca = pushAttr(r.outCol, "VEC3", false);
  const prim = { attributes: { POSITION: pa, NORMAL: na, COLOR_0: ca }, material: r.material, mode: 4 };
  if (!meshByNode.has(r.node)) { meshByNode.set(r.node, newMeshes.length); newMeshes.push({ primitives: [] }); }
  newMeshes[meshByNode.get(r.node)].primitives.push(prim);
}
const binConcat = Buffer.concat(bins.map((b) => Buffer.from(b)));
const json = {
  asset: gl.asset ?? { version: "2.0" },
  scene: 0,
  scenes: [{ nodes: gl.nodes.map((_, i) => i) }],
  nodes: gl.nodes.map((n, i) => ({ name: n.name, ...(n.extras ? { extras: n.extras } : {}), ...(meshByNode.has(i) ? { mesh: meshByNode.get(i) } : {}) })),
  meshes: newMeshes,
  materials: gl.materials ?? [],
  accessors, bufferViews, buffers: [{ byteLength: binConcat.length }],
};
const jsonBuf = Buffer.from(JSON.stringify(json), "utf8");
const pad4 = (b, ch) => { const p = Buffer.alloc(((4 - (b.length % 4)) % 4), ch); return Buffer.concat([b, p]); };
const binPadded = pad4(binConcat, 0);
const jsonPadded = pad4(jsonBuf, 0x20);
const outBuf = Buffer.alloc(12 + 8 + jsonPadded.length + 8 + binPadded.length);
outBuf.writeUInt32LE(0x46546c67, 0); outBuf.writeUInt32LE(2, 4); outBuf.writeUInt32LE(outBuf.length, 8);
outBuf.writeUInt32LE(jsonPadded.length, 12); outBuf.write("JSON", 16, "ascii"); jsonPadded.copy(outBuf, 20);
const bo = 20 + jsonPadded.length;
outBuf.writeUInt32LE(binPadded.length, bo); outBuf.write("BIN\x00", bo + 4, "ascii"); binPadded.copy(outBuf, bo + 8);
writeFileSync(GLB, outBuf);

// ---------- manifest: solo la entrada del id (tris reales, bounds, perfiles) ----------
const manifest = JSON.parse(readFileSync(MAN, "utf8"));
const e = manifest.weapons.find((w) => w.id === ID);
if (!e) throw new Error(`sin entrada ${ID} en el manifest`);
e.triangles = totalOut;
e.bounds = roundBB(bbOf(results.flatMap((r) => r.pts3)));
e.partBounds = {};
for (const p of e.parts) {
  const rs = results.filter((r) => r.name === p.node);
  if (rs.length) e.partBounds[p.role] = roundBB(bbOf(rs.flatMap((r) => r.pts3)));
}
e.profiles = {};
for (const role of new Set(e.parts.map((p) => p.role))) {
  const rs = results.filter((r) => e.parts.some((p) => p.role === role && p.node === r.name));
  if (rs.length) e.profiles[role] = profileOf(rs.flatMap((r) => r.outTris));
}
writeFileSync(MAN, JSON.stringify(manifest, null, 1));
console.log(`OK: ${ID} ${totalIn} -> ${totalOut} tris. GLB y manifest resincronizados (sockets/anclas/joints intactos).`);
