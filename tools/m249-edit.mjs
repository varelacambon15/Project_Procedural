// M249 (pack4, arma kit39 x-p4-m249): pulido de piezas fuente sin romper el contrato kit39.
// - culata: el esqueleto (puntal fino central) pasa a culata maciza con cantonera, apoyo de mejilla y tornillos.
// - cuerpo: tapa de alimentacion sobre el lomo (dos placas laterales, bisagra delantera con pasador,
//   pestillo trasero, nervios, ventana de expulsion a la derecha) dentro del bbox existente.
// - guardamanos_canon: canon octogonal sustituido por cilindro de 14 lados (con boca rehundida)
//   y asa de transporte reforzada con nervios. El canon sigue solo en esta pieza.
// Mismas piezas, mismos origenes/anclas, un material liso por pieza, bbox por pieza intacto.
// Uso: node tools/m249-edit.mjs [--measure]   (raiz del repo desde el cwd o --root <dir>)
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const measureOnly = args.includes("--measure");
const rootIdx = args.indexOf("--root");
const ROOT = rootIdx >= 0 ? args[rootIdx + 1] : ".";
const DIR = path.join(ROOT, "raw/pack4/M249");
const PIECE_GLB = (n) => path.join(DIR, "piezas", n + ".glb");
const ENS = path.join(DIR, "M249_ensamblada.glb");

// ---------- GLB ----------
function parseGLB(buf) {
  const jlen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jlen).toString("utf8"));
  let off = 20 + jlen, bin = null;
  while (off < buf.length) {
    const clen = buf.readUInt32LE(off), ctype = buf.subarray(off + 4, off + 8).toString("latin1");
    if (ctype === "BIN\u0000") bin = buf.subarray(off + 8, off + 8 + clen);
    off += 8 + clen;
  }
  return { json, bin };
}
function accessorFloat3(json, bin, i) {
  const a = json.accessors[i], bv = json.bufferViews[a.bufferView];
  const start = (bv.byteOffset || 0) + (a.byteOffset || 0);
  const stride = bv.byteStride || 12;
  const out = new Float32Array(a.count * 3);
  const dv = new DataView(bin.buffer, bin.byteOffset + start, stride * a.count + 12);
  for (let k = 0; k < a.count; k++) for (let c = 0; c < 3; c++) out[k * 3 + c] = dv.getFloat32(k * stride + c * 4, true);
  return out;
}
function loadPiece(file) { // -> {json, meshName, tris: [[x,y,z]x3...]}
  const { json, bin } = parseGLB(readFileSync(file));
  const tris = [];
  for (const m of json.meshes) for (const p of m.primitives) {
    const pos = accessorFloat3(json, bin, p.attributes.POSITION);
    const idx = p.indices !== undefined ? (() => { const a = json.accessors[p.indices], bv = json.bufferViews[a.bufferView]; const s = (bv.byteOffset || 0) + (a.byteOffset || 0); const T = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array }[a.componentType]; return new T(bin.buffer, bin.byteOffset + s, a.count); })() : null;
    const v = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
    if (idx) for (let k = 0; k < idx.length; k += 3) tris.push([v(idx[k]), v(idx[k + 1]), v(idx[k + 2])]);
    else for (let k = 0; k < pos.length / 3; k += 3) tris.push([v(k), v(k + 1), v(k + 2)]);
  }
  return { json, tris };
}
function writeGLB(file, baseJson, meshTris) { // meshTris: array por mesh de lista de tris; conserva materiales/nodos del json base
  const json = JSON.parse(JSON.stringify(baseJson));
  const chunks = []; let totalBin = 0;
  const align = (n) => (4 - (n % 4)) % 4;
  json.bufferViews = []; json.accessors = [];
  const addBuf = (floats) => {
    const b = Buffer.from(new Float32Array(floats).buffer);
    chunks.push(b); const off = totalBin; totalBin += b.length + align(b.length);
    return off;
  };
  json.meshes.forEach((m, mi) => {
    m.primitives = m.primitives.map((p) => {
      const tris = meshTris[mi];
      const pos = [], nor = [];
      const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      for (const [a, b, c] of tris) {
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        for (const v of [a, b, c]) { pos.push(v[0], v[1], v[2]); nor.push(nx, ny, nz); for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], v[i]); mx[i] = Math.max(mx[i], v[i]); } }
      }
      const mk = (arr, withMM) => {
        const off = addBuf(arr);
        json.bufferViews.push({ buffer: 0, byteOffset: off, byteLength: arr.length * 4, target: 34962 });
        const acc = { bufferView: json.bufferViews.length - 1, byteOffset: 0, componentType: 5126, count: arr.length / 3, type: "VEC3", ...(withMM ? { min: mn, max: mx } : {}) };
        json.accessors.push(acc); return json.accessors.length - 1;
      };
      const np = mk(pos, true), nn = mk(nor, false);
      return { attributes: { POSITION: np, NORMAL: nn }, material: p.material ?? 0, mode: 4 };
    });
  });
  for (const b of chunks) { const pad = align(b.length); if (pad) chunks.push(Buffer.alloc(pad)); }
  const binBuf = Buffer.concat(chunks);
  json.buffers = [{ byteLength: binBuf.length }];
  let js = Buffer.from(JSON.stringify(json), "utf8"); while (js.length % 4) js = Buffer.concat([js, Buffer.from(" ")]);
  const binPadded = Buffer.concat([binBuf, Buffer.alloc(align(binBuf.length))]);
  const head = Buffer.alloc(12); head.write("glTF", 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + binPadded.length, 8);
  const jhead = Buffer.alloc(8); jhead.writeUInt32LE(js.length, 0); jhead.write("JSON", 4, "latin1");
  const bhead = Buffer.alloc(8); bhead.writeUInt32LE(binPadded.length, 0); bhead.write("BIN\u0000", 4, "latin1");
  writeFileSync(file, Buffer.concat([head, jhead, js, bhead, binPadded]));
}

// ---------- geometria ----------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function pushTri(list, a, b, c, ref) { // orienta la cara hacia fuera mirando desde ref (interior de la primitiva)
  const n = cross(sub(b, a), sub(c, a));
  const cen = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
  if (dot(n, sub(cen, ref)) < 0) list.push([a, c, b]); else list.push([a, b, c]);
}
function addBox(list, mn, mx) {
  const c = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2];
  const P = (x, y, z) => [x, y, z];
  const x0 = mn[0], x1 = mx[0], y0 = mn[1], y1 = mx[1], z0 = mn[2], z1 = mx[2];
  const quads = [
    [P(x0, y0, z0), P(x1, y0, z0), P(x1, y1, z0), P(x0, y1, z0)],
    [P(x1, y0, z1), P(x0, y0, z1), P(x0, y1, z1), P(x1, y1, z1)],
    [P(x0, y0, z1), P(x1, y0, z1), P(x1, y0, z0), P(x0, y0, z0)],
    [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)],
    [P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0)],
    [P(x1, y0, z1), P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1)],
  ];
  for (const [a, b, cc, d] of quads) { pushTri(list, a, b, cc, c); pushTri(list, a, cc, d, c); }
}
function addCylX(list, rings, cy, cz, sides, capEnd = true, capStart = false) {
  const pt = (r, i) => { const a = (i % sides) / sides * Math.PI * 2; return [r.x, cy + Math.cos(a) * r.r, cz + Math.sin(a) * r.r]; };
  for (let s = 0; s < rings.length - 1; s++) {
    const ref = [(rings[s].x + rings[s + 1].x) / 2, cy, cz];
    for (let i = 0; i < sides; i++) {
      const a = pt(rings[s], i), b = pt(rings[s], i + 1), c = pt(rings[s + 1], i + 1), d = pt(rings[s + 1], i);
      pushTri(list, a, b, c, ref); pushTri(list, a, c, d, ref);
    }
  }
  const end = rings[rings.length - 1], beg = rings[0];
  if (capEnd) { const ctr = [end.x - 0.002, cy, cz], ref = [beg.x, cy, cz]; for (let i = 0; i < sides; i++) pushTri(list, ctr, pt(end, i), pt(end, i + 1), ref); }
  if (capStart) { const ctr = [beg.x + 0.002, cy, cz], ref = [end.x, cy, cz]; for (let i = 0; i < sides; i++) pushTri(list, ctr, pt(beg, i), pt(beg, i + 1), ref); }
}
function addCylZ(list, z0, z1, cx, cy, r, sides, capStart, capEnd) {
  const pt = (z, i) => { const a = (i % sides) / sides * Math.PI * 2; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, z]; };
  const ref = [cx, cy, (z0 + z1) / 2];
  for (let i = 0; i < sides; i++) {
    const a = pt(z0, i), b = pt(z0, i + 1), c = pt(z1, i + 1), d = pt(z1, i);
    pushTri(list, a, b, c, ref); pushTri(list, a, c, d, ref);
  }
  if (capStart) for (let i = 0; i < sides; i++) pushTri(list, [cx, cy, z0 + 0.001], pt(z0, i), pt(z0, i + 1), [cx, cy, z1]);
  if (capEnd) for (let i = 0; i < sides; i++) pushTri(list, [cx, cy, z1 - 0.001], pt(z1, i), pt(z1, i + 1), [cx, cy, z0]);
}
function bbox(tris) {
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (const t of tris) for (const v of t) for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], v[i]); mx[i] = Math.max(mx[i], v[i]); }
  return { mn, mx };
}
const inside = (b, o, eps = 0.0012) => b.mn.every((v, i) => v >= o.mn[i] - eps) && b.mx.every((v, i) => v <= o.mx[i] + eps);

// ---------- piezas nuevas ----------
// CULATA: perfil lateral macizo extrudido con chaflan en Z (mismo bbox local que la original).
function buildCulata() {
  const prof = [[0, 0.042], [-0.07, 0.040], [-0.14, 0.036], [-0.20, 0.028], [-0.246, 0.020], [-0.256, 0.012], [-0.256, -0.100], [-0.248, -0.115], [-0.20, -0.108], [-0.14, -0.078], [-0.08, -0.055], [-0.03, -0.045], [0, -0.042]];
  const cen = [(prof.reduce((s, p) => s + p[0], 0)) / prof.length, (prof.reduce((s, p) => s + p[1], 0)) / prof.length];
  const layers = [{ z: -0.036, s: 0.86 }, { z: -0.029, s: 1 }, { z: 0.029, s: 1 }, { z: 0.036, s: 0.86 }];
  const P = layers.map((L) => prof.map(([x, y]) => [cen[0] + (x - cen[0]) * L.s, cen[1] + (y - cen[1]) * L.s, L.z]));
  const tris = [];
  for (let l = 0; l < layers.length - 1; l++) {
    const ref = [cen[0], cen[1], (layers[l].z + layers[l + 1].z) / 2];
    for (let i = 0; i < prof.length; i++) {
      const j = (i + 1) % prof.length;
      pushTri(tris, P[l][i], P[l][j], P[l + 1][j], ref);
      pushTri(tris, P[l][i], P[l + 1][j], P[l + 1][i], ref);
    }
  }
  for (const [li, sgn] of [[0, -1], [3, 1]]) {
    const ctr = [cen[0], cen[1], layers[li].z];
    const ref = [cen[0], cen[1], -sgn * 0.02];
    for (let i = 0; i < prof.length; i++) pushTri(tris, ctr, P[li][i], P[li][(i + 1) % prof.length], ref);
  }
  addBox(tris, [-0.256, -0.112, -0.035], [-0.249, 0.016, 0.035]);              // cantonera
  addBox(tris, [-0.240, 0.022, -0.031], [-0.158, 0.034, 0.031]);               // apoyo de mejilla elevado
  addCylZ(tris, 0.029, 0.0335, -0.225, -0.035, 0.007, 6, false, true);         // tornillo hex lateral +
  addCylZ(tris, -0.0335, -0.029, -0.225, -0.035, 0.007, 6, true, false);       // tornillo hex lateral -
  addCylZ(tris, 0.029, 0.0335, -0.060, 0.018, 0.006, 6, false, true);
  addCylZ(tris, -0.0335, -0.029, -0.060, 0.018, 0.006, 6, true, false);
  return tris;
}
// CUERPO: se conserva el cajon; se anade la tapa de alimentacion y detalle barato.
function addCuerpoDetails(tris) {
  for (const [z0, z1] of [[-0.047, -0.016], [0.004, 0.035]]) { // placas de la tapa (base + chaflan superior)
    addBox(tris, [-0.238, 0.228, z0], [0.016, 0.2535, z1]);
    addBox(tris, [-0.234, 0.2535, z0 + 0.003], [0.012, 0.2575, z1 - 0.003]);
  }
  for (const x of [-0.20, -0.12, -0.04]) addBox(tris, [x - 0.004, 0.250, -0.047], [x + 0.004, 0.2585, 0.035]); // nervios transversales
  addCylZ(tris, -0.050, 0.038, 0.010, 0.248, 0.0075, 12, true, true);          // pasador de bisagra delantero
  addBox(tris, [-0.254, 0.249, -0.024], [-0.240, 0.260, -0.006]);              // pestillo trasero
  addBox(tris, [-0.258, 0.243, -0.020], [-0.250, 0.260, -0.010]);              // palanca del pestillo
  addBox(tris, [-0.088, 0.192, 0.028], [-0.028, 0.220, 0.0365]);               // ventana de expulsion (panel derecho)
  addBox(tris, [-0.084, 0.196, 0.0365], [-0.032, 0.216, 0.0385]);
  addCylZ(tris, 0.034, 0.038, -0.205, 0.244, 0.0045, 6, false, true);          // tornillos de la tapa
  addCylZ(tris, -0.050, -0.046, -0.205, 0.244, 0.0045, 6, true, false);
  addCylZ(tris, 0.034, 0.038, -0.030, 0.244, 0.0045, 6, false, true);
  addCylZ(tris, -0.050, -0.046, -0.030, 0.244, 0.0045, 6, true, false);
  return tris;
}
// GUARDAMANOS_CANON: fuera el canon octogonal (tris con todo x>0.29), dentro cilindro de 14 lados + asa reforzada.
function rebuildGuardamanos(tris) {
  const kept = tris.filter((t) => !(t.every((v) => v[0] > 0.29)));
  const removed = tris.length - kept.length;
  addCylX(kept, [
    { x: 0.285, r: 0.0115 }, { x: 0.340, r: 0.0104 }, { x: 0.420, r: 0.0100 }, { x: 0.470, r: 0.0134 }, { x: 0.490, r: 0.0138 },
  ], 0.026, -0.0155, 14, true);
  addBox(kept, [0.242, 0.054, -0.021], [0.298, 0.0645, 0.002]);                 // barra superior del asa
  addBox(kept, [0.246, 0.0645, -0.018], [0.294, 0.0657, -0.001]);               // chaflan del asa
  for (const x of [0.258, 0.282]) addBox(kept, [x - 0.003, 0.060, -0.022], [x + 0.003, 0.0657, 0.003]); // nervios del asa
  return { tris: kept, removed };
}

// ---------- ejecucion ----------
const names = ["cuerpo", "culata", "guardamanos_canon", "empunadura", "cargador"];
const pieceFiles = Object.fromEntries(names.map((n) => [n, loadPiece(PIECE_GLB(n))]));
const ens = (() => { const { json, bin } = parseGLB(readFileSync(ENS)); return { json, bin }; })();
function measure(label) {
  let tot = 0;
  for (const n of names) { const t = pieceFiles[n].tris, b = bbox(t); tot += t.length; console.log(`${label} ${n}: ${t.length} tris bbox=[${b.mn.map((v) => v.toFixed(3))}]..[${b.mx.map((v) => v.toFixed(3))}]`); }
  console.log(`${label} TOTAL ${tot} tris`);
  return tot;
}
const totAntes = measure("ANTES");
if (measureOnly) process.exit(0);

// guarda anti-repeticion: la palanca del pestillo ya presente => ya aplicado
const hasLatch = pieceFiles.cuerpo.tris.some((t) => t.some((v) => Math.abs(v[0] + 0.258) < 1e-6 && Math.abs(v[1] - 0.243) < 1e-6 && Math.abs(v[2] + 0.020) < 1e-6));
if (hasLatch) { console.error("Ya aplicado (pestillo presente en cuerpo). Abortando sin escribir."); process.exit(1); }

const newTris = {};
const oldBox = Object.fromEntries(names.map((n) => [n, bbox(pieceFiles[n].tris)]));
newTris.culata = buildCulata();
newTris.cuerpo = addCuerpoDetails([...pieceFiles.cuerpo.tris]);
const gm = rebuildGuardamanos([...pieceFiles.guardamanos_canon.tris]);
newTris.guardamanos_canon = gm.tris;
newTris.empunadura = pieceFiles.empunadura.tris;
newTris.cargador = pieceFiles.cargador.tris;
console.log(`canon anterior eliminado: ${gm.removed} tris`);
for (const n of ["culata", "cuerpo", "guardamanos_canon"]) {
  const b = bbox(newTris[n]);
  console.log(`${n}: ${pieceFiles[n].tris.length} -> ${newTris[n].length} tris; bbox dentro del original: ${inside(b, oldBox[n])}`);
  if (!inside(b, oldBox[n])) { console.error(`bbox de ${n} se sale del original, abortando`); process.exit(1); }
}
for (const n of names) { const b = bbox(newTris[n]); console.log(`DESPUES ${n}: ${newTris[n].length} tris bbox=[${b.mn.map((v) => v.toFixed(3))}]..[${b.mx.map((v) => v.toFixed(3))}]`); }
const totDespues = names.reduce((s, n) => s + newTris[n].length, 0);
console.log(`DESPUES TOTAL ${totDespues} tris`);
if (totDespues >= 6000) { console.error("Total >=6000, abortando sin escribir"); process.exit(1); }

// escribir piezas
writeGLB(PIECE_GLB("culata"), pieceFiles.culata.json, [newTris.culata]);
writeGLB(PIECE_GLB("cuerpo"), pieceFiles.cuerpo.json, [newTris.cuerpo]);
writeGLB(PIECE_GLB("guardamanos_canon"), pieceFiles.guardamanos_canon.json, [newTris.guardamanos_canon]);
// escribir ensamblada: mismo orden de mallas que el original
const ensTrisByName = {};
ens.json.meshes.forEach((m) => { ensTrisByName[m.name] = newTris[m.name]; });
writeGLB(ENS, ens.json, ens.json.meshes.map((m) => ensTrisByName[m.name]));
// manifest del pack4
const man = JSON.parse(readFileSync(path.join(DIR, "manifest.json"), "utf8"));
for (const n of names) man.piezas[n].triangulos = newTris[n].length;
man.triangulos_total = totDespues;
writeFileSync(path.join(DIR, "manifest.json"), JSON.stringify(man, null, 1) + "\n");
// catalogo del pack4
const catPath = path.join(ROOT, "raw/pack4/catalogo.json");
const cat = JSON.parse(readFileSync(catPath, "utf8"));
const entry = cat.find((w) => w.nombre === "M249");
if (entry) { entry.triangulos_total = totDespues; writeFileSync(catPath, JSON.stringify(cat, null, 1) + "\n"); }
console.log(`OK total ${totAntes} -> ${totDespues} (<6000). Piezas, ensamblada, manifest y catalogo actualizados.`);
