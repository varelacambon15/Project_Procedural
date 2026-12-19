// Afinado de x-k-volkov-u (SMG, pack kit39 desde raw/pack19_kermet/juego/volkov-u, 6.208 tris fuente).
// El GLB de juego trae 12.801 tris reales (manifest miente: 6.208) por la subdivision AO del conversor:
// receiver 8.016 / front 2.968 / grip 697 / stock 670 / magazine 450.
// Via (b) clustering sobre el GLB de juego, estilo w-m249/borgia-12: regenerar (a) reinflaria la AO.
// Bandas por cortes de 20 mm y p05-p95 (SMG 528 mm): receiver Z bandas 21-29 mm (p05-95 22 mm),
// front guardamanos Z 35 mm (x88-188) y canon Z 18-20 mm (x188-264); frente a SMGs del mismo
// tamano (x-k-krone-7 ancho total 42,6 mm, x-k-sable-64 47 mm, w-mp5k bbox Z 78 mm) son sanas:
// NO hay exceso localizado, no se adelgaza (thinZ identidad).
// Punta (ultimos 15 mm del front, x249-264): tubo aprox. Y 18 x Z 18 mm, centro aprox.
// y 0,055 / z -0,006 = socket muzzle (pos 0,264/0,0553/-0,0062, diameter 0,0178): en linea; celda fina x>0,19.
// Miras: sin pieza scope en manifest ni nodo scope en GLB; rail/alza fundidos en receiver/front
// (top receiver y=0,0961, ancla rail y=0,081; top front y=0,1012 en x~188-208).
// tools/sinmiras86.mjs opera por estados "limpia" de raw/sin_miras (no lista este id): caso (iv),
// real fundido sin pieza scope; se conserva con celda fina en rail/alza.
// Guarda anti-reproceso: si el GLB ya baja de 6000 tris, aborta (salvo --force).
// Uso: node tools/decimate-x-k-volkov-u.mjs [--dry] [--force]
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const GLB = resolve(ROOT, "assets/weapons/kit39/x-k-volkov-u.glb");
const MAN = resolve(ROOT, "assets/weapons/manifest.json");
const DRY = process.argv.includes("--dry");
const FORCE = process.argv.includes("--force");
const ID = "x-k-volkov-u";
const TARGET = 6000;

// Celda por pieza y zonas protegidas (celda/3): [nombreNodo, celda, (x,y,z)=>bool]
const ZONES = {
  receiver: [0.0075, (x, y, z) => y > 0.080 || x < -0.100 || x > 0.050 || (y < 0.035 && x > -0.110 && x < -0.050) || z > 0.015],
  stock: [0.0075, (x) => x > -0.135],
  front: [0.0075, (x, y, z) => x > 0.190 || x < 0.090 || y > 0.090],
  grip: [0.007, (x, y) => y > 0.0],
  magazine: [0.007, (x, y) => y > 0.020],
};

// Adelgazado Z selectivo (ver cabecera): factor por pieza/banda con rampas; 1,0 = exento.
function thinZ(name, x, y, z) {
  return z; // identidad: bandas sanas para esta SMG, sin adelgazado (ver cabecera)
}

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
  return [(1 - (yy + zz)) * s[0], (xy + wz) * s[0], (xz - wy) * s[0], 0, (xy - wz) * s[1], (1 - (xx + zz)) * s[1], (yz - wx) * s[1], 0, (xz + wy) * s[2], (yz - wx) * s[2], (1 - (xx + yy)) * s[2], 0, t[0], t[1], t[2], 1];
}
const mul = (A, B) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += A[k * 4 + r] * B[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const xf = (M, x, y, z) => [M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]];
const bbOf = (pts) => { const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]; for (const p of pts) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], p[a]); mx[a] = Math.max(mx[a], p[a]); } return { min: mn, max: mx }; };
const r4 = (v) => +v.toFixed(4);
const roundBB = (b) => ({ min: b.min.map(r4), max: b.max.map(r4) });
function profileOf(tris, N = 24) {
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
function decimateNode(name, soup, cell, protFn) {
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
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let v = 0; v < verts.length; v += 3) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], verts[v + a]); mx[a] = Math.max(mx[a], verts[v + a]); }
  const EPS = 1e-6;
  const cmap = new Map(), cpos = [], ccol = [], remap = new Array(verts.length / 3);
  for (let v = 0; v < verts.length; v += 3) {
    const x = verts[v], y = verts[v + 1], z = verts[v + 2];
    const prot = protFn(x, y, z), c = prot ? cell / 3 : cell;
    const key = `${Math.floor(x / c)},${Math.floor(y / c)},${Math.floor(z / c)}${prot ? "p" : ""}`;
    let r = cmap.get(key);
    if (!r) { r = cpos.length / 3; cmap.set(key, r); cpos.push(0, 0, 0); ccol.push(0, 0, 0, 0); }
    cpos[r * 3] += x; cpos[r * 3 + 1] += y; cpos[r * 3 + 2] += z;
    ccol[r * 4] += cols[(v / 3) * 4]; ccol[r * 4 + 1] += cols[(v / 3) * 4 + 1]; ccol[r * 4 + 2] += cols[(v / 3) * 4 + 2]; ccol[r * 4 + 3]++;
    remap[v / 3] = r;
  }
  const nc = cpos.length / 3;
  for (let r = 0; r < nc; r++) { const n = ccol[r * 4 + 3]; cpos[r * 3] /= n; cpos[r * 3 + 1] /= n; cpos[r * 3 + 2] /= n; ccol[r * 4] /= n; ccol[r * 4 + 1] /= n; ccol[r * 4 + 2] /= n; }
  // snap a los planos extremos (krone-21): el bbox de cada pieza no cambia
  for (let v = 0; v < verts.length; v += 3) {
    const r = remap[v / 3];
    for (let a = 0; a < 3; a++) {
      if (Math.abs(verts[v + a] - mn[a]) < EPS) cpos[r * 3 + a] = mn[a];
      if (Math.abs(verts[v + a] - mx[a]) < EPS) cpos[r * 3 + a] = mx[a];
    }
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
    const pos = new Float32Array(pos0.length), opos = new Float32Array(pos0.length), col = col0 ? new Float32Array(col0.length) : null;
    const nv = idx ? idx.length : pos0.length / 3;
    for (let v = 0; v < nv; v++) {
      const vi = idx ? idx[v] : v;
      const [x, y, z] = xf(world[ni], pos0[vi * 3], pos0[vi * 3 + 1], pos0[vi * 3 + 2]);
      pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = thinZ(node.name, x, y, z);
      opos[v * 3] = x; opos[v * 3 + 1] = y; opos[v * 3 + 2] = z;
      if (col) { col[v * 3] = col0[vi * 3]; col[v * 3 + 1] = col0[vi * 3 + 1]; col[v * 3 + 2] = col0[vi * 3 + 2]; }
    }
    totalIn += nv / 3;
    pieces.push({ node: ni, name: node.name, material: pr.material, pos, opos, col });
  }
}
if (totalIn < TARGET && !FORCE) {
  console.error(`GUARDA anti-reproceso: el GLB ya tiene ${totalIn} tris (<${TARGET}); nada que afinar. Usa --force para decimizar otra vez.`);
  process.exit(1);
}

let totalOut = 0;
const results = [];
for (const p of pieces) {
  const [cell, protFn] = ZONES[p.name] || [0.01, () => false];
  const r = decimateNode(p.name, p, cell, protFn);
  totalOut += r.trisOut;
  const bbIn = bbOf(Array.from({ length: p.opos.length / 3 }, (_, i) => [p.opos[i * 3], p.opos[i * 3 + 1], p.opos[i * 3 + 2]]));
  results.push({ ...p, ...r, bbIn });
  console.log(`${p.name}: tris ${r.trisIn} -> ${r.trisOut} (verts soldados ${r.vertsIn}), flips=${r.flips}, celda=${cell}`);
}
console.log(`TOTAL ${totalIn} -> ${totalOut} tris (objetivo <${TARGET})`);
if (totalOut >= TARGET) { console.error("Sigue por encima del objetivo: no escribo nada (sube la celda en ZONES)."); process.exit(1); }

for (const r of results) {
  const pts = []; for (let i = 0; i < r.out.length; i += 6) pts.push([r.out[i], r.out[i + 1], r.out[i + 2]]);
  r.bbOut = bbOf(pts); r.pts3 = pts;
  console.log(`${r.name}: bbox ${JSON.stringify(roundBB(r.bbIn))} -> ${JSON.stringify(roundBB(r.bbOut))}`);
}
const front = results.find((r) => r.name === "front");
const tipIn = [], tipOut = [];
for (let i = 0; i < front.opos.length; i += 3) if (front.opos[i] > front.bbIn.max[0] - 0.015) tipIn.push([front.opos[i], front.opos[i + 1], front.opos[i + 2]]);
for (const p of front.pts3) if (p[0] > front.bbIn.max[0] - 0.015) tipOut.push(p);
const sz = (a) => { const b = bbOf(a); return b.max.map((v, i) => +(v - b.min[i]).toFixed(4)); };
console.log(`punta canon (15 mm): antes YZ=${sz(tipIn).slice(1)} despues YZ=${sz(tipOut).slice(1)} (socket muzzle diameter=0.0178)`);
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
  if (!meshByNode.has(r.node)) { meshByNode.set(r.node, newMeshes.length); const orig = gl.meshes[gl.nodes[r.node].mesh]; newMeshes.push({ ...(orig?.name ? { name: orig.name } : {}), primitives: [] }); }
  newMeshes[meshByNode.get(r.node)].primitives.push(prim);
}
const binConcat = Buffer.concat(bins.map((b) => Buffer.from(b)));
const json = {
  asset: gl.asset ?? { version: "2.0" },
  scene: 0,
  scenes: [{ ...(gl.scenes?.[0]?.name ? { name: gl.scenes[0].name } : {}), nodes: gl.nodes.map((_, i) => i) }],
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

// ---------- manifest: solo la entrada del id (tris reales, bounds, partBounds, perfiles) ----------
const manText = readFileSync(MAN, "utf8");
const crlf = manText.includes("\r\n");
const manifest = JSON.parse(manText);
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
let outMan = JSON.stringify(manifest, null, 1);
if (crlf) outMan = outMan.replace(/\n/g, "\r\n");
writeFileSync(MAN, outMan);
console.log(`OK: ${ID} ${totalIn} -> ${totalOut} tris. GLB y manifest resincronizados (sockets/anclas/joints intactos).`);
