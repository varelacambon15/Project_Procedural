// Decimaci??n + adelgazado Z de x-k-shryke-b (v??a b: sobre el GLB servido).
// El GLB servido trae 57.756 tris (subdivisi??n AO del conversor) frente a 7.694 declarados:
// se reduce a ~5.200 con clustering por pieza (celda buscada por pieza hasta el objetivo),
// protegiendo miras fundidas, b??pode, punta de ca????n, ra??l, caras de junta e inserci??n del cargador,
// y se adelgaza el cuerpo principal en Z: receiver 9,3->~6,3 cm y front 8,5->~6,3 cm
// (factor por banda X con rampa en juntas; ca????n sin tocar). Cargador (tambor/caja ancha LMG),
// culata y empu??adura conservan su grosor. COLOR_0 (AO) se promedia por celda.
// Uso: node tools/decimate-x-k-shryke-b.mjs [--dry] [--force]
// Guarda anti-reproceso: si el GLB ya est?? decimado (<9.000 tris) aborta salvo --force.
import { readFileSync, writeFileSync } from "node:fs";
const GLB = "assets/weapons/kit39/x-k-shryke-b.glb";
const MAN = "assets/weapons/manifest.json";
const DRY = process.argv.includes("--dry");
const FORCE = process.argv.includes("--force");
const TARGET = { receiver: 1800, stock: 320, front: 1450, grip: 130, magazine: 1500 };
// ---------- lectura GLB ----------
function parseGLB(path) {
  const b = readFileSync(path); const jl = b.readUInt32LE(12);
  const gl = JSON.parse(b.slice(20, 20 + jl).toString());
  const binStart = 20 + jl + 8;
  const acc = (i) => {
    const a = gl.accessors[i], bv = gl.bufferViews[a.bufferView];
    const off = b.byteOffset + binStart + (bv.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const comp = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    if (a.componentType === 5126) return new Float32Array(b.buffer, off, a.count * comp);
    if (a.componentType === 5123) return new Uint16Array(b.buffer, off, a.count * comp);
    if (a.componentType === 5125) return new Uint32Array(b.buffer, off, a.count * comp);
    throw new Error("accessor " + a.componentType);
  };
  return { gl, acc };
}
const { gl, acc } = parseGLB(GLB);
if (gl.images || gl.textures) throw new Error("GLB con texturas no soportado");
const nodeByName = Object.fromEntries(gl.nodes.map((n, i) => [n.name, i]));
const pieces = Object.keys(TARGET);
const totalBefore = pieces.reduce((s, name) => {
  const pr = gl.meshes[gl.nodes[nodeByName[name]].mesh].primitives[0];
  return s + acc(pr.attributes.POSITION).length / 9; // soup sin ??ndices: tris = componentes/9
}, 0);
if (totalBefore < 9000 && !FORCE) { console.error("Ya decimado (" + totalBefore + " tris); usa --force para rehacer."); process.exit(1); }
// ---------- adelgazado Z selectivo ----------
const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
function factorReceiver(x) { // 0,85 en extremos, 0,68 en el centro
  if (x < -0.20) return 0.85;
  if (x < -0.14) return lerp(0.85, 0.68, (x + 0.20) / 0.06);
  if (x <= 0.02) return 0.68;
  if (x < 0.06) return lerp(0.68, 0.85, (x - 0.02) / 0.04);
  return 0.85;
}
function factorFront(x) { // guardamanos 0,75; ca????n vuelve a 1,0 desde x=0,38
  if (x <= 0.28) return 0.75;
  if (x < 0.38) return lerp(0.75, 1.0, (x - 0.28) / 0.10);
  return 1.0;
}
function thinExempt(name, v) {
  if (name === "receiver") return v[1] > 0.18;                       // alza fundida
  if (name === "front") return v[1] > 0.16 || v[1] < 0.04;           // alza delantera / b??pode
  return true; // stock, grip, magazine: sin adelgazado
}
function clusterExempt(name, v, bb) {
  const axes = name === "grip" ? [0, 1] : [0, 1, 2]; // grip: sus caras laterales SON los planos Z; no sobreproteger
  const plane = axes.some((a) => v[a] <= bb.min[a] + 0.0015 || v[a] >= bb.max[a] - 0.0015); // silueta (planos bbox)
  const xExt = plane; // incluye caras de junta en X
  if (name === "receiver") return v[1] > 0.18 || v[1] >= 0.1745 || xExt; // alza + lomo del ra??l
  if (name === "front") return v[1] > 0.16 || v[1] < 0.04 || v[0] >= 0.44 || xExt; // alza/b??pode/punta
  if (name === "magazine") return v[1] >= 0.135 || v[1] <= -0.2074 || xExt;         // inserci??n + fondo
  if (name === "grip") return v[1] >= 0.0165 || xExt;
  return xExt; // stock
}
function applyThin(name, P) {
  if (name !== "receiver" && name !== "front") return P;
  const c = name === "receiver" ? 0.0147 : 0.00245;
  const f = name === "receiver" ? factorReceiver : factorFront;
  return P.map((v, i) => {
    const o = v.slice();
    if (!thinExempt(name, o)) { const t = f(o[0]); v[2] = c + (o[2] - c) * t; }
    return [v[0], v[1], v[2]];
  });
}
// ---------- clustering ----------
function cluster(P, C, PROT, cell) {
  const mn = [Infinity, Infinity, Infinity];
  for (const v of P) for (let a = 0; a < 3; a++) mn[a] = Math.min(mn[a], v[a]);
  const cells = new Map(); const remap = new Int32Array(P.length);
  P.forEach((v, i) => {
    const key = PROT[i]
      ? "p" + v.map((x) => x.toFixed(4)).join(",")
      : Math.floor((v[0] - mn[0]) / cell) + "," + Math.floor((v[1] - mn[1]) / cell) + "," + Math.floor((v[2] - mn[2]) / cell);
    if (!cells.has(key)) cells.set(key, { id: cells.size, s: [0, 0, 0], c: [0, 0, 0], n: 0 });
    const e = cells.get(key); e.s[0] += v[0]; e.s[1] += v[1]; e.s[2] += v[2];
    e.c[0] += C[i][0]; e.c[1] += C[i][1]; e.c[2] += C[i][2]; e.n++;
    remap[i] = e.id;
  });
  const cents = [], cols = [];
  for (const e of cells.values()) { cents[e.id] = e.s.map((x) => x / e.n); cols[e.id] = e.c.map((x) => x / e.n); }
  const tris = [];
  for (let t = 0; t < P.length; t += 3) {
    const a = remap[t], b = remap[t + 1], d = remap[t + 2];
    if (a === b || b === d || a === d) continue;
    tris.push([a, b, d]);
  }
  return { cents, cols, tris };
}
function tuneCell(P, C, PROT, target) {
  let lo = 0.0008, hi = 0.05, best = null;
  for (let it = 0; it < 24; it++) {
    const mid = (lo + hi) / 2;
    const r = cluster(P, C, PROT, mid);
    if (r.tris.length > target) lo = mid; else { hi = mid; best = { cell: mid, r }; }
  }
  if (!best) best = { cell: lo, r: cluster(P, C, PROT, lo) };
  return best;
}
const bboxOf = (pts) => {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const v of pts) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], v[a]); mx[a] = Math.max(mx[a], v[a]); }
  return { min: mn, max: mx };
};
function profileOf(trisPts, N = 24) {
  const bb = bboxOf(trisPts.flat()); const x0 = bb.min[0], L = Math.max(1e-6, bb.max[0] - x0);
  const top = new Array(N).fill(-Infinity), bot = new Array(N).fill(Infinity);
  for (const t of trisPts) {
    const xs = t.map((v) => v[0]), ys = t.map((v) => v[1]);
    const k0 = Math.max(0, Math.floor(((Math.min(...xs) - x0) / L) * N)), k1 = Math.min(N - 1, Math.floor(((Math.max(...xs) - x0) / L) * N));
    for (let k = k0; k <= k1; k++) { top[k] = Math.max(top[k], Math.max(...ys)); bot[k] = Math.min(bot[k], Math.min(...ys)); }
  }
  const r = (v) => (Number.isFinite(v) ? +v.toFixed(4) : null);
  return { x0: +x0.toFixed(4), x1: +bb.max[0].toFixed(4), top: top.map(r), bot: bot.map(r) };
}
// ---------- procesar piezas ----------
const outMeshes = []; const manifestData = {};
let totalAfter = 0;
for (const name of pieces) {
  const ni = nodeByName[name]; const pr = gl.meshes[gl.nodes[ni].mesh].primitives[0];
  const pos = acc(pr.attributes.POSITION), col = acc(pr.attributes.COLOR_0);
  const P0 = []; for (let i = 0; i < pos.length; i += 3) P0.push([pos[i], pos[i + 1], pos[i + 2]]);
  const C = []; for (let i = 0; i < col.length; i += 3) C.push([col[i], col[i + 1], col[i + 2]]);
  const bb0 = bboxOf(P0);
  const P = applyThin(name, P0.map((v) => v.slice()));
  const PROT = P0.map((v) => clusterExempt(name, v, bb0));
  const protTris = (() => { let n = 0; for (let t = 0; t < P0.length; t += 3) if (PROT[t] || PROT[t + 1] || PROT[t + 2]) n++; return n; })();
  const { cell, r } = tuneCell(P, C, PROT, TARGET[name]);
  // sopa final con normales planas
  const sp = [], sn = [], sc = []; const triPts = [];
  for (const [a, b, d] of r.tris) {
    const A = r.cents[a], B = r.cents[b], D = r.cents[d];
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = D[0] - A[0], vy = D[1] - A[1], vz = D[2] - A[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz); if (len < 1e-10) continue;
    nx /= len; ny /= len; nz /= len;
    for (const id of [a, b, d]) { sp.push(...r.cents[id]); sn.push(nx, ny, nz); sc.push(...r.cols[id]); }
    triPts.push([A, B, D]);
  }
  const after = sp.length / 9; totalAfter += after;
  const bb1 = bboxOf(triPts.flat());
  outMeshes.push({ name, mat: pr.material, sp: new Float32Array(sp), sn: new Float32Array(sn), sc: new Float32Array(sc) });
  manifestData[name] = { tris: after, bounds: bb1, profile: profileOf(triPts) };
  console.log(name + ": tris " + (P0.length / 3) + " -> " + after + " | celda " + cell.toFixed(4) + " | protTris~" + protTris +
    " | Zcm " + ((bb0.max[2] - bb0.min[2]) * 100).toFixed(2) + " -> " + ((bb1.max[2] - bb1.min[2]) * 100).toFixed(2) +
    " | bboxMax " + bb1.max.map((v) => +v.toFixed(4)).join(","));
  if (name === "front") {
    const tip = triPts.flat().filter((v) => v[0] > 0.47);
    const ys = tip.map((v) => v[1]), zs = tip.map((v) => v[2]);
    console.log("  punta x>0.47: Ycm " + ((Math.max(...ys) - Math.min(...ys)) * 100).toFixed(2) + " Zcm " + ((Math.max(...zs) - Math.min(...zs)) * 100).toFixed(2) + " (socket muzzle diameter 0.0388)");
    const bip = triPts.flat().filter((v) => v[1] < 0.04);
    console.log("  b??pode Ymin " + Math.min(...bip.map((v) => v[1])).toFixed(4) + " (antes -0.0996)");
  }
}
console.log("TOTAL tris antes=" + totalBefore + " despues=" + totalAfter);
if (totalAfter >= 6000) { console.error("Queda >=6000 tris; aborta sin escribir."); process.exit(1); }
if (DRY) { console.log("--dry: sin escribir cambios."); process.exit(0); }
// ---------- escribir GLB ----------
{
  const chunks = []; const views = [], accessors = [];
  let off = 0;
  const push = (arr) => { const buf = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength); const pad = (4 - (off % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); off += pad; } views.push({ buffer: 0, byteOffset: off, byteLength: buf.length }); chunks.push(buf); off += buf.length; return views.length - 1; };
  const minMax = (arr, n) => { const mn = Array(n).fill(Infinity), mx = Array(n).fill(-Infinity); for (let i = 0; i < arr.length; i += n) for (let a = 0; a < n; a++) { mn[a] = Math.min(mn[a], arr[i + a]); mx[a] = Math.max(mx[a], arr[i + a]); } return { min: mn, max: mx }; };
  const meshes = outMeshes.map((m) => {
    const mk = (arr, type, comp) => { const bv = push(arr); const mm = type === "VEC3" ? minMax(arr, 3) : {}; accessors.push({ bufferView: bv, componentType: comp, count: arr.length / 3, type, ...mm }); return accessors.length - 1; };
    return { primitives: [{ attributes: { POSITION: mk(m.sp, "VEC3", 5126), NORMAL: mk(m.sn, "VEC3", 5126), COLOR_0: mk(m.sc, "VEC3", 5126) }, indices: undefined, material: m.mat, mode: 4 }] };
  });
  for (const m of meshes) for (const p of m.primitives) if (p.indices === undefined) delete p.indices;
  const bin = Buffer.concat(chunks);
  const out = { asset: gl.asset, scenes: gl.scenes, scene: gl.scene, nodes: gl.nodes, meshes, materials: gl.materials, accessors, bufferViews: views.map((v) => ({ buffer: 0, byteOffset: v.byteOffset, byteLength: v.byteLength })), buffers: [{ byteLength: bin.length }] };
  let jsonBuf = Buffer.from(JSON.stringify(out), "utf8");
  const jsonPad = (4 - (jsonBuf.length % 4)) % 4; if (jsonPad) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]);
  const binPad = (4 - (bin.length % 4)) % 4; const binBuf = binPad ? Buffer.concat([bin, Buffer.alloc(binPad)]) : bin;
  const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4);
  const jc = Buffer.alloc(8); jc.writeUInt32LE(jsonBuf.length, 0); jc.writeUInt32LE(0x4e4f534a, 4);
  const bc = Buffer.alloc(8); bc.writeUInt32LE(binBuf.length, 0); bc.writeUInt32LE(0x004e4942, 4);
  head.writeUInt32LE(12 + 8 + jsonBuf.length + 8 + binBuf.length, 8);
  writeFileSync(GLB, Buffer.concat([head, jc, jsonBuf, bc, binBuf]));
  console.log("GLB escrito: " + GLB + " (" + (head.readUInt32LE(8)) + " bytes)");
}
// ---------- resincronizar manifest (solo la entrada) ----------
{
  const raw = readFileSync(MAN, "utf8");
  const manifest = JSON.parse(raw);
  const entry = manifest.weapons.find((w) => w.id === "x-k-shryke-b");
  entry.triangles = totalAfter;
  const allMin = [Infinity, Infinity, Infinity], allMax = [-Infinity, -Infinity, -Infinity];
  for (const name of pieces) {
    const bb = manifestData[name].bounds;
    entry.partBounds[name] = { min: bb.min.map((v) => +v.toFixed(4)), max: bb.max.map((v) => +v.toFixed(4)) };
    entry.profiles[name] = manifestData[name].profile;
    for (let a = 0; a < 3; a++) { allMin[a] = Math.min(allMin[a], bb.min[a]); allMax[a] = Math.max(allMax[a], bb.max[a]); }
  }
  entry.bounds = { min: allMin.map((v) => +v.toFixed(4)), max: allMax.map((v) => +v.toFixed(4)) };
  const marker = "\"id\": \"x-k-shryke-b\"";
  const idIdx = raw.indexOf(marker); if (idIdx < 0) throw new Error("entrada no encontrada");
  const entryStart = raw.lastIndexOf("\r\n  {\r\n", idIdx) + 2;
  const entryEnd = raw.indexOf("\r\n  {\r\n   \"id\":", idIdx + marker.length);
  if (entryStart < 2 || entryEnd < 0) throw new Error("l??mites de entrada no encontrados");
  const round4 = (o) => JSON.parse(JSON.stringify(o, (k, v) => (typeof v === "number" ? +v.toFixed(4) : v)));
  const entryText = JSON.stringify(round4(entry), null, 1).split("\n").map((l) => "  " + l).join("\r\n") + ","; // coma separadora del array
  const newRaw = raw.slice(0, entryStart) + entryText + raw.slice(entryEnd);
  const check = JSON.parse(newRaw).weapons.find((w) => w.id === "x-k-shryke-b");
  if (!check || check.triangles !== totalAfter) throw new Error("verificaci??n del manifest fall??");
  writeFileSync(MAN, newRaw);
  console.log("Manifest resincronizado: triangles=" + totalAfter + " bounds=" + JSON.stringify(entry.bounds));
}
