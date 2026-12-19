// Afinado de x-k-krone-5k (SMG, pack kit39 en manifest; fuente raw/pack19_kermet/juego/
// krone-5k/krone-5k_ensamblada.glb SIN trackear: se usa solo para medir, nunca se commitea).
// El GLB de juego trae 11.985 tris reales porque el conversor subdivide caras grandes para
// hornear AO DESPUES de contar los tris del manifest (6.847 = fuente raw sin subdividir).
// Por pieza raw -> juego: receiver/cuerpo 2.208 -> 4.369, magazine/cargador 3.426 -> 5.122,
// front/guardamanos_canon 941 -> 1.854, grip/empunadura 243 -> 611, stock/culata 29 -> 29.
// Via (b) sobre el GLB curado, estilo x-k-volkov-30/x-k-laker-8k: build-assets exige Chromium
// y la fuente no esta trackeada, asi que rehacerla (a) no seria reproducible; la raiz pack19
// se usa solo para medir. Medidas por bandas de 2 cm sobre el GLB de juego (anchos Z, cm):
//   receiver: cuerpo principal x -0,20..0,04 con span 5,0-6,9 (p05-p95 4,3-6,1; bbox 7,10,
//     Z -3,55..+3,55), tira fina superior x>0,10 de 2,7-3,0. Frente a SMGs buenos de la misma
//     longitud (0,435 m): x-k-kestrel-9 receiver span 2,80, x-mp9 2,75, x-smg45 4,54: el cuerpo
//     de la krone-5k es un bloque de mas del doble de ancho que su familia -> adelgazado Z del
//     cuerpo principal f=0,62 (span ~6,9 -> ~4,3, en linea con smg45), rail/alza fundida
//     (y>0,135) exenta, rampa a 0,80 en la cara trasera (union stock, x=-0,1982) y a 1,0 desde
//     x=0,11 (tira fina). Centros Z: receiver 0,0 (bbox simetrico).
//   front: guardamanos x 0,08..0,18 span 5,2-5,4 (p05-p95 3,5-4,2) -> f=0,72 alrededor de
//     z=0,0069 (centro del socket muzzle y de las bandas) solo en x 0,085..0,185 y<0,125;
//     rampa a 1,0 en la union (x<=0,055, joint front x=0,0369) y exentos el alza fundida
//     (y>0,125; x 0,185..0,204, hasta y=0,1647) y el tubo de boca x>0,185.
//   grip span 2,6-3,4 y magazine span 2,6-3,6 (p05-p95 2,2-2,9): piezas finas legitimas de
//     SMG, sin adelgazar; stock 1,77. Sin bipode: nada que eximir en Y.
//   Punta del canon (front, tubo x>=0,205): Y 0,0748-0,0984 x Z -0,0046..0,0191 = 2,36x2,37 cm,
//     centro y 0,0866 / z 0,0073, frente al socket muzzle (pos 0,2175/0,0866/0,0069,
//     diametro 0,0236): calza exacto (2,36 vs 2,36); el tubo queda exento del adelgazado.
// Miras: sin pieza scope en el manifest (5 piezas) y sin entrada por ids en
// tools/sinmiras86.mjs (opera solo con estados "limpia" de raw/sin_miras): rail fundido en
// receiver (y hasta 0,1539, socket rail y=0,1484) y alza fundida en front (hasta 0,1647).
// Caso (i)/(iv): real fundido sin pieza scope; se conserva con celda fina (zona protegida).
// Guarda anti-reproceso: si el GLB ya baja de 6000 tris, aborta (salvo --force).
// Uso: node tools/thin-x-k-volkov-30.mjs [--dry] [--force]
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const GLB = resolve(ROOT, "assets/weapons/kit39/x-k-krone-5k.glb");
const MAN = resolve(ROOT, "assets/weapons/manifest.json");
const DRY = process.argv.includes("--dry");
const FORCE = process.argv.includes("--force");
const ID = "x-k-krone-5k";
const TARGET = 6000;

// Celda por pieza y zonas protegidas (celda/3): [nombreNodo, celda, (x,y,z)=>bool]
const ZONES = {
  receiver: [0.0135, (x, y) => y > 0.13 || x < -0.185 || x > 0.10], // rail/alza fundida + cara trasera (joint stock) + tira fina frontal
  stock: [0.005, (x) => x > -0.205], // stub de 29 tris: celda fina, cara de union con el receiver
  front: [0.0145, (x, y) => x > 0.185 || y > 0.125 || x < 0.06], // alza fundida + tubo de boca (O 2,36 cm) + union delantera
  grip: [0.011, (x, y) => y > 0.0], // cara de union superior (joint grip, y=0,0442)
  magazine: [0.0145, (x, y) => y > 0.055], // boca del cargador / pozo (socket magazine, y=0,0806)
};

// Adelgazado Z selectivo (ver cabecera): factor por pieza/banda con rampas; 1,0 = exento.
function thinZ(name, x, y, z) {
  if (name === "receiver") {
    if (y > 0.135) return z; // rail/alza fundida exenta
    let f;
    if (x < -0.185) f = 0.62 + ((-0.185 - x) / 0.013) * 0.18; // rampa a 0,80 en la cara trasera
    else if (x <= 0.06) f = 0.62;
    else if (x >= 0.11) f = 1.0; // tira fina frontal exenta
    else f = 0.62 + ((x - 0.06) / 0.05) * 0.38;
    return z * f; // centro Z del receiver: 0,0 (bbox -0,0355..+0,0355)
  }
  if (name === "front") {
    if (y > 0.125 || x > 0.185) return z; // alza fundida + tubo de boca exentos
    let f;
    if (x <= 0.055) f = 1.0; // union delantera exenta
    else if (x >= 0.085) f = 0.72;
    else f = 1.0 - ((x - 0.055) / 0.03) * 0.28;
    return 0.0069 + (z - 0.0069) * f; // centro = socket muzzle z=0,0069
  }
  return z; // grip/magazine/stock: finos legitimos, intactos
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
for (let i = 0; i < front.opos.length; i += 3) if (front.opos[i] > front.bbIn.max[0] - 0.0125 && front.opos[i + 1] < 0.11) tipIn.push([front.opos[i], front.opos[i + 1], front.opos[i + 2]]);
for (const p of front.pts3) if (p[0] > front.bbIn.max[0] - 0.0125 && p[1] < 0.11) tipOut.push(p);
const sz = (a) => { const b = bbOf(a); return b.max.map((v, i) => +(v - b.min[i]).toFixed(4)); };
console.log(`punta canon (15 mm): antes YZ=${sz(tipIn).slice(1)} despues YZ=${sz(tipOut).slice(1)} (socket muzzle diameter=0.0236)`);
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
