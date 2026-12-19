// Decimación de x-p5-lpm1 (rifle, pack5/kit39) sobre el GLB servido (vía b, estilo borgia-12/ak12).
// El GLB servido trae 7.199 tris frente a 7.198 declarados en manifest (el tri de scope vaciado
// no se cuenta en el alta): la fuente raw (raw/pack5/LPM1/LPM1_ensamblada.glb) trae 3.305 tris
// (mira 358, cuerpo 1011, guardamanos_canon 1153, empunadura 301, culata 174, cargador 308);
// el conversor subdivide para hornear AO: front 1153->2868, receiver 1011->2531, grip 301->685,
// magazine 308->788, stock 174->326 (1,9-2,6x) y mira 358->1 (vaciado sinmiras86).
// Las bandas ya son sanas (Z receiver/front/stock 5,6 cm, grip 3,4 cm, magazine 4,4 cm; punta
// de cañón Y 3,3 cm x Z 3,1 cm frente a socket muzzle diameter 0,0315): NO hay adelgazado,
// solo clustering por pieza con objetivo por pieza (celda por bisección), protegiendo vértices
// exactos en planos de bbox, raíl superior del receiver y punta del cañón (front).
// El nodo scope (1 tri, vaciado intencional sinmiras86, categoría iii) se conserva intacto:
// no se decima ni se adelgaza; queda fuera del alta del manifest (parts) pero dentro del total real.
// Guarda anti-reproceso: si el GLB ya baja de 6.000 tris aborta salvo --force (así es reejecutable
// tras `npm run assets`, que restaura la subdivisión AO, sin decimizar dos veces seguidas).
// Uso: node tools/decimate-x-p5-lpm1.mjs [--dry] [--force]
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const GLB = resolve(ROOT, "assets/weapons/kit39/x-p5-lpm1.glb");
const MAN = resolve(ROOT, "assets/weapons/manifest.json");
const DRY = process.argv.includes("--dry");
const FORCE = process.argv.includes("--force");
const ID = "x-p5-lpm1";
const TARGET_TOTAL = 6000;
// Objetivo por pieza (suma 4.750 + 1 scope = 4.751; cada pieza queda sobre sus tris raw:
// front 1153, receiver 1011, grip 301, magazine 308, stock 174).
const TARGET = { receiver: 1600, front: 1700, stock: 350, grip: 500, magazine: 600 };
const PRESERVE = new Set(["scope"]); // vaciado sinmiras86: intacto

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

// ---------- soldadura exacta + clustering ----------
function weld(pos, col, idx) {
  const wmap = new Map(), verts = [], cols = [], tris = [];
  const nv = idx ? idx.length : pos.length / 3;
  for (let t = 0; t < nv; t += 3) {
    const tri = [];
    for (let k = 0; k < 3; k++) {
      const vi = idx ? idx[t + k] : t + k;
      const x = pos[vi * 3], y = pos[vi * 3 + 1], z = pos[vi * 3 + 2];
      const key = `${Math.round(x * 1e5)},${Math.round(y * 1e5)},${Math.round(z * 1e5)}`;
      let id = wmap.get(key);
      if (id === undefined) { id = verts.length / 3; wmap.set(key, id); verts.push(x, y, z); cols.push(0, 0, 0, 0); }
      if (col) { cols[id * 4] += col[vi * 3]; cols[id * 4 + 1] += col[vi * 3 + 1]; cols[id * 4 + 2] += col[vi * 3 + 2]; }
      cols[id * 4 + 3]++;
      tri.push(id);
    }
    tris.push(tri);
  }
  for (let v = 0; v < verts.length; v += 3) { const c = cols[(v / 3) * 4 + 3] || 1; cols[(v / 3) * 4] /= c; cols[(v / 3) * 4 + 1] /= c; cols[(v / 3) * 4 + 2] /= c; }
  return { verts, cols, tris };
}
function cluster(w, prot, cell) {
  const { verts, cols, tris } = w;
  const mn = [Infinity, Infinity, Infinity];
  for (let i = 0; i < verts.length; i += 3) for (let a = 0; a < 3; a++) mn[a] = Math.min(mn[a], verts[i + a]);
  const cmap = new Map(), cents = [], ccols = [], remap = new Array(verts.length / 3);
  for (let vi = 0; vi < verts.length / 3; vi++) {
    const x = verts[vi * 3], y = verts[vi * 3 + 1], z = verts[vi * 3 + 2];
    const key = prot[vi]
      ? "p" + x.toFixed(4) + "," + y.toFixed(4) + "," + z.toFixed(4)
      : Math.floor((x - mn[0]) / cell) + "," + Math.floor((y - mn[1]) / cell) + "," + Math.floor((z - mn[2]) / cell);
    let r = cmap.get(key);
    if (r === undefined) { r = cents.length / 3; cmap.set(key, r); cents.push(0, 0, 0); ccols.push(0, 0, 0, 0); }
    cents[r * 3] += x; cents[r * 3 + 1] += y; cents[r * 3 + 2] += z;
    ccols[r * 4] += cols[vi * 4]; ccols[r * 4 + 1] += cols[vi * 4 + 1]; ccols[r * 4 + 2] += cols[vi * 4 + 2]; ccols[r * 4 + 3]++;
    remap[vi] = r;
  }
  const nc = cents.length / 3;
  for (let r = 0; r < nc; r++) { const n = ccols[r * 4 + 3]; cents[r * 3] /= n; cents[r * 3 + 1] /= n; cents[r * 3 + 2] /= n; ccols[r * 4] /= n; ccols[r * 4 + 1] /= n; ccols[r * 4 + 2] /= n; }
  const outTrisIdx = [];
  for (const tri of tris) {
    const a = remap[tri[0]], b = remap[tri[1]], c = remap[tri[2]];
    if (a === b || b === c || a === c) continue;
    outTrisIdx.push([a, b, c]);
  }
  return { cents, ccols, outTrisIdx };
}
function tuneCell(w, prot, target) {
  let lo = 0.0008, hi = 0.05, best = null;
  for (let it = 0; it < 24; it++) {
    const mid = (lo + hi) / 2;
    const r = cluster(w, prot, mid);
    if (r.outTrisIdx.length > target) lo = mid; else { hi = mid; best = { cell: mid, r }; }
  }
  if (!best) best = { cell: lo, r: cluster(w, prot, lo) };
  return best;
}
function protVerts(name, verts) {
  const pts = []; for (let i = 0; i < verts.length; i += 3) pts.push([verts[i], verts[i + 1], verts[i + 2]]);
  const bb = bbOf(pts);
  return pts.map((v) => {
    const plane = [0, 1, 2].some((a) => v[a] <= bb.min[a] + 0.0015 || v[a] >= bb.max[a] - 0.0015);
    if (plane) return true;
    if (name === "receiver") return v[1] > 0.12;
    if (name === "front") return v[0] > 0.435;
    return false;
  });
}
const P3 = (a, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]];

// ---------- principal ----------
const { gl, acc } = parseGLB(GLB);
if (gl.images || gl.textures) throw new Error("GLB con texturas no soportado");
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
    pieces.push({ node: ni, name: node.name, material: pr.material, soupPos: pos, soupCol: col });
  }
}
if (totalIn < TARGET_TOTAL && !FORCE) {
  console.error(`GUARDA anti-reproceso: el GLB ya tiene ${totalIn} tris (<${TARGET_TOTAL}); nada que decimizar. Usa --force para rehacer.`);
  process.exit(1);
}

let totalOut = 0, totalFlips = 0;
const results = [];
for (const p of pieces) {
  if (PRESERVE.has(p.name)) {
    // intacto: sopa tal cual (posicion ya en mundo), normales planas recalculadas = las del tri unico
    const out = [], outCol = [], outTris = [];
    for (let t = 0; t < p.soupPos.length; t += 9) {
      const A = P3(p.soupPos, t / 3), B = P3(p.soupPos, t / 3 + 1), C = P3(p.soupPos, t / 3 + 2);
      const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
      let n = [u[1] * v2[2] - u[2] * v2[1], u[2] * v2[0] - u[0] * v2[2], u[0] * v2[1] - u[1] * v2[0]];
      const len = Math.hypot(...n) || 1; n = n.map((x) => x / len);
      outTris.push([A, B, C]);
      for (let k = 0; k < 3; k++) { out.push(...P3(p.soupPos, t / 3 + k), ...n); outCol.push(p.soupCol ? p.soupCol[t + k * 3] : 1, p.soupCol ? p.soupCol[t + k * 3 + 1] : 1, p.soupCol ? p.soupCol[t + k * 3 + 2] : 1); }
    }
    totalOut += outTris.length;
    const pts = []; for (let i = 0; i < p.soupPos.length; i += 3) pts.push(P3(p.soupPos, i / 3));
    results.push({ ...p, trisIn: p.soupPos.length / 9, trisOut: outTris.length, flips: 0, out, outCol, outTris, bbIn: bbOf(pts), cell: 0 });
    console.log(`${p.name}: PRESERVADO intacto (${outTris.length} tri, sinmiras86)`);
    continue;
  }
  if (!(p.name in TARGET)) throw new Error(`pieza sin objetivo: ${p.name}`);
  const w = weld(p.soupPos, p.soupCol, null);
  const prot = protVerts(p.name, w.verts);
  const protTris = w.tris.filter((t) => prot[t[0]] || prot[t[1]] || prot[t[2]]).length;
  const { cell, r } = tuneCell(w, prot, TARGET[p.name]);
  // emisiones con conteo de flips: cluster() filtra degenerados en orden; repetimos filtro con remap implicito en r
  const out = [], outCol = [], outTris = []; let flips = 0;
  {
    // reconstruir remap para emparejar tris originales supervivientes
    const mn = [Infinity, Infinity, Infinity];
    for (let i = 0; i < w.verts.length; i += 3) for (let a = 0; a < 3; a++) mn[a] = Math.min(mn[a], w.verts[i + a]);
    const cmap = new Map(), remap = new Array(w.verts.length / 3);
    for (let vi = 0; vi < w.verts.length / 3; vi++) {
      const x = w.verts[vi * 3], y = w.verts[vi * 3 + 1], z = w.verts[vi * 3 + 2];
      const key = prot[vi] ? "p" + x.toFixed(4) + "," + y.toFixed(4) + "," + z.toFixed(4)
        : Math.floor((x - mn[0]) / cell) + "," + Math.floor((y - mn[1]) / cell) + "," + Math.floor((z - mn[2]) / cell);
      if (!cmap.has(key)) cmap.set(key, cmap.size);
      remap[vi] = cmap.get(key);
    }
    let ci = 0;
    for (const tri of w.tris) {
      const a = remap[tri[0]], b = remap[tri[1]], c = remap[tri[2]];
      if (a === b || b === c || a === c) continue;
      const cr = r.outTrisIdx[ci++];
      const A = P3(r.cents, a), B = P3(r.cents, b), C = P3(r.cents, c);
      const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
      let n = [u[1] * v2[2] - u[2] * v2[1], u[2] * v2[0] - u[0] * v2[2], u[0] * v2[1] - u[1] * v2[0]];
      const len = Math.hypot(...n); if (len < 1e-12) continue; n = n.map((x) => x / len);
      const A0 = P3(w.verts, tri[0]), B0 = P3(w.verts, tri[1]), C0 = P3(w.verts, tri[2]);
      const u0 = [B0[0] - A0[0], B0[1] - A0[1], B0[2] - A0[2]], w0 = [C0[0] - A0[0], C0[1] - A0[1], C0[2] - A0[2]];
      const n0 = [u0[1] * w0[2] - u0[2] * w0[1], u0[2] * w0[0] - u0[0] * w0[2], u0[0] * w0[1] - u0[1] * w0[0]];
      if (n[0] * n0[0] + n[1] * n0[1] + n[2] * n0[2] < 0) flips++;
      outTris.push([A, B, C]);
      for (const id of [a, b, c]) { out.push(...P3(r.cents, id), ...n); outCol.push(r.ccols[id * 4], r.ccols[id * 4 + 1], r.ccols[id * 4 + 2]); }
    }
  }
  totalOut += outTris.length; totalFlips += flips;
  const soupPts = []; for (let i = 0; i < p.soupPos.length; i += 3) soupPts.push(P3(p.soupPos, i / 3));
  results.push({ ...p, trisIn: w.tris.length, trisOut: outTris.length, flips, out, outCol, outTris, bbIn: bbOf(soupPts), cell });
  console.log(`${p.name}: tris ${w.tris.length} -> ${outTris.length} (objetivo ${TARGET[p.name]}), flips=${flips}, celda=${cell.toFixed(4)}, protTris~${protTris}, vertsSoldados=${w.verts.length / 3}`);
}
console.log(`TOTAL ${totalIn} -> ${totalOut} tris (objetivo <${TARGET_TOTAL}); flips totales=${totalFlips}`);
if (totalOut >= TARGET_TOTAL) { console.error("Sigue por encima del objetivo: no escribo nada (sube TARGET/celda)."); process.exit(1); }

for (const r of results) {
  const pts = []; for (let i = 0; i < r.out.length; i += 6) pts.push([r.out[i], r.out[i + 1], r.out[i + 2]]);
  r.bbOut = bbOf(pts); r.pts3 = pts;
  console.log(`${r.name}: bbox ${JSON.stringify(roundBB(r.bbIn))} -> ${JSON.stringify(roundBB(r.bbOut))}`);
}
const manifestNow = JSON.parse(readFileSync(MAN, "utf8"));
const entryNow = manifestNow.weapons.find((w) => w.id === ID);
const muzD = entryNow?.sockets?.muzzle?.diameter;
{
  const front = results.find((r) => r.name === "front");
  const tipIn = [], tipOut = [];
  for (let i = 0; i < front.soupPos.length; i += 3) if (front.soupPos[i] > front.bbIn.max[0] - 0.015) tipIn.push(P3(front.soupPos, i / 3));
  for (const p of front.pts3) if (p[0] > front.bbIn.max[0] - 0.015) tipOut.push(p);
  const yz = (a) => { const b = bbOf(a); return "Y" + ((b.max[1] - b.min[1]) * 100).toFixed(2) + "cm Z" + ((b.max[2] - b.min[2]) * 100).toFixed(2) + "cm"; };
  console.log(`punta canon (15mm): antes ${yz(tipIn)} despues ${yz(tipOut)} (socket muzzle diameter=${muzD})`);
}
if (DRY) { console.log("--dry: no escribo GLB ni manifest."); process.exit(0); }

// ---------- escritura GLB (sopa POS/NORMAL/COLOR, como borgia-12) ----------
const bins = [], bufferViews = [], accessors = [];
function pushAttr(arr, type, withMinMax) {
  const f = new Float32Array(arr);
  const bytes = new Uint8Array(f.buffer, f.byteOffset, f.byteLength);
  const bv = { buffer: 0, byteOffset: bins.reduce((s, b) => s + b.length, 0), byteLength: bytes.byteLength };
  bins.push(bytes); bufferViews.push(bv);
  const acc2 = { bufferView: bufferViews.length - 1, componentType: 5126, count: f.length / 3, type };
  if (withMinMax) {
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < f.length; i += 3) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], f[i + a]); mx[a] = Math.max(mx[a], f[i + a]); }
    acc2.min = mn; acc2.max = mx;
  }
  accessors.push(acc2);
  return accessors.length - 1;
}
const newMeshes = [], meshByNode = new Map();
for (const r of results) {
  const pos = [], nor = [];
  for (let i = 0; i < r.out.length; i += 6) { pos.push(r.out[i], r.out[i + 1], r.out[i + 2]); nor.push(r.out[i + 3], r.out[i + 4], r.out[i + 5]); }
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

// ---------- manifest: solo la entrada del id, quirurgico (CRLF intacto fuera de la entrada) ----------
{
  const raw = readFileSync(MAN, "utf8");
  const manifest = JSON.parse(raw);
  const entry = manifest.weapons.find((w) => w.id === ID);
  if (!entry) throw new Error(`sin entrada ${ID} en el manifest`);
  entry.triangles = totalOut; // total real del GLB (incluye el tri de scope preservado)
  const partResults = results.filter((r) => entry.parts.some((p) => p.node === r.name));
  entry.bounds = roundBB(bbOf(partResults.flatMap((r) => r.pts3)));
  entry.partBounds = {};
  for (const p of entry.parts) {
    const rs = partResults.filter((r) => r.name === p.node);
    if (rs.length) entry.partBounds[p.role] = roundBB(bbOf(rs.flatMap((r) => r.pts3)));
  }
  entry.profiles = {};
  for (const role of new Set(entry.parts.map((p) => p.role))) {
    const rs = partResults.filter((r) => entry.parts.some((p) => p.role === role && p.node === r.name));
    if (rs.length) entry.profiles[role] = profileOf(rs.flatMap((r) => r.outTris));
  }
  const marker = `"id": "${ID}"`;
  const idIdx = raw.indexOf(marker); if (idIdx < 0) throw new Error("entrada no encontrada");
  const entryStart = raw.lastIndexOf("\r\n  {\r\n", idIdx) + 2;
  const entryEnd = raw.indexOf("\r\n  {\r\n   \"id\":", idIdx + marker.length);
  if (entryStart < 2 || entryEnd < 0) throw new Error("limites de entrada no encontrados");
  const round4 = (o) => JSON.parse(JSON.stringify(o, (k, v) => (typeof v === "number" ? +v.toFixed(4) : v)));
  const entryText = JSON.stringify(round4(entry), null, 1).split("\n").map((l) => "  " + l).join("\r\n") + ",";
  const newRaw = raw.slice(0, entryStart) + entryText + raw.slice(entryEnd);
  const check = JSON.parse(newRaw).weapons.find((w) => w.id === ID);
  if (!check || check.triangles !== totalOut) throw new Error("verificacion del manifest fallo");
  writeFileSync(MAN, newRaw);
  console.log("Manifest resincronizado (solo entrada): triangles=" + totalOut + " bounds=" + JSON.stringify(entry.bounds));
}
console.log(`OK: ${ID} ${totalIn} -> ${totalOut} tris. GLB y manifest resincronizados (sockets/anclas/joints intactos; scope 1 tri preservado).`);
