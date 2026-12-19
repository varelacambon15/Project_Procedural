// Reconstruye fusil_6 (x-fusil-6) desde el GLB original del commit base (ee3469e):
// mismas piezas, siluetas XY, origenes y anclas de contrato, pero espesores sanos y
// caras pequenas para que la subdivision AO del conversor no infle el juego a ~9722 tris.
// Cambios: Z reescalado por pieza (cuerpo 10,2->6,7 cm raw; guardamanos 9,0->5,8 cm),
// guardamanos comprimido en Y alrededor del eje del canon (18,1->6,2 cm de alto; el canon
// y su boca no se tocan), decimacion por clustering con caras de union y canon protegidos,
// y detalle barato (ranuras de rail, nervios, ventana de expulsion, tornillos hex, cantonera,
// suela de cargador). Las anclas rail_frontal/rail_inferior siguen a la geometria nueva.
// Uso: node tools/rebuild-fusil-6.mjs   (reescribe GLB, manifest.json y catalogo.json de fusil_6)
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REF = process.argv[2] || "ee3469e";
const DIR = "raw/kit39/fusil_6";
const EJE_Y = 0.2483; // eje del canon (ancla boca)
const ZTARGET = { cuerpo: 0.067, guardamanos_canon: 0.058, culata: 0.063, empunadura: 0.056, cargador: null, mira: 0.045 };
const TARGETS = { cuerpo: 430, guardamanos_canon: 720, culata: 270, empunadura: 270, cargador: 330, mira: 400 };

// ---------- lectura del original ----------
const gitShow = (rel) => execFileSync("git", ["show", `${REF}:${rel}`], { cwd: ROOT, maxBuffer: 64 << 20 });
function parseGLB(buf) {
  let off = 12, json = null, bin = null;
  while (off < buf.length) {
    const len = buf.readUInt32LE(off), type = buf.readUInt32LE(off + 4);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(data.toString("utf8"));
    else if (type === 0x004e4942) bin = data;
    off += 8 + len;
  }
  return { json, bin };
}
function accArr(json, bin, i) {
  const a = json.accessors[i], bv = json.bufferViews[a.bufferView];
  const off = (bv.byteOffset || 0) + (a.byteOffset || 0), comp = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
  if (a.componentType === 5126) return new Float32Array(bin.buffer, bin.byteOffset + off, a.count * comp);
  if (a.componentType === 5123) return new Uint16Array(bin.buffer, bin.byteOffset + off, a.count * comp);
  if (a.componentType === 5125) return new Uint32Array(bin.buffer, bin.byteOffset + off, a.count * comp);
  throw new Error("componentType " + a.componentType);
}
const man0 = JSON.parse(gitShow(`${DIR}/manifest.json`).toString("utf8"));
const ens0 = parseGLB(gitShow(`${DIR}/fusil_6_ensamblada.glb`));
const anchorNodes = ens0.json.nodes.filter((n) => n.mesh === undefined).map((n) => ({ name: n.name, translation: [...(n.translation || [0, 0, 0])] }));

function loadPiece(name) {
  const ni = ens0.json.nodes.findIndex((n) => n.name === name && n.mesh !== undefined);
  const prim = ens0.json.meshes[ens0.json.nodes[ni].mesh].primitives[0];
  const pos = accArr(ens0.json, ens0.bin, prim.attributes.POSITION);
  const idx = prim.indices !== undefined ? accArr(ens0.json, ens0.bin, prim.indices) : null;
  const map = new Map(), verts = [], remap = new Array(pos.length / 3);
  for (let i = 0; i < pos.length / 3; i++) {
    const v = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
    const k = v.map((x) => Math.round(x * 1e6)).join(",");
    let id = map.get(k);
    if (id === undefined) { id = verts.length; map.set(k, id); verts.push(v); }
    remap[i] = id;
  }
  const tris = [];
  const n = idx ? idx.length : pos.length / 3;
  for (let t = 0; t + 2 < n; t += 3) tris.push([remap[idx ? idx[t] : t], remap[idx ? idx[t + 1] : t + 1], remap[idx ? idx[t + 2] : t + 2]]);
  return { verts, tris };
}
const bbox = (vs) => {
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (const v of vs) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], v[a]); mx[a] = Math.max(mx[a], v[a]); }
  return { mn, mx };
};
function cluster(verts, tris, cell, prot) {
  const groups = new Map();
  const remap = new Array(verts.length);
  verts.forEach((v, i) => {
    const k = prot.has(i) ? "P" + v.map((x) => Math.round(x * 1e6)).join(",") : [0, 1, 2].map((a) => Math.floor(v[a] / cell)).join(",");
    let g = groups.get(k);
    if (!g) { g = { sum: [0, 0, 0], n: 0, id: groups.size }; groups.set(k, g); }
    g.sum[0] += v[0]; g.sum[1] += v[1]; g.sum[2] += v[2]; g.n++;
    remap[i] = g.id;
  });
  const nv = [];
  for (const g of groups.values()) nv[g.id] = g.sum.map((s) => s / g.n);
  const seen = new Set(), out = [];
  for (const t of tris) {
    const a = remap[t[0]], b = remap[t[1]], c = remap[t[2]];
    if (a === b || b === c || a === c) continue;
    const u = [nv[b][0] - nv[a][0], nv[b][1] - nv[a][1], nv[b][2] - nv[a][2]];
    const w = [nv[c][0] - nv[a][0], nv[c][1] - nv[a][1], nv[c][2] - nv[a][2]];
    const cr = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    if (cr[0] * cr[0] + cr[1] * cr[1] + cr[2] * cr[2] < 1e-12) continue;
    const key = [a, b, c].sort((x, y) => x - y).join(",");
    if (seen.has(key)) continue;
    seen.add(key); out.push([a, b, c]);
  }
  return { verts: nv, tris: out };
}
function decimateTo(verts, tris, target, prot) {
  let lo = 0.0015, hi = 0.035, best = cluster(verts, tris, hi, prot);
  for (let it = 0; it < 24; it++) {
    const mid = (lo + hi) / 2, r = cluster(verts, tris, mid, prot);
    if (r.tris.length > target) { lo = mid; } else { hi = mid; best = r; }
    if (Math.abs(r.tris.length - target) < target * 0.04) break;
  }
  return best;
}
// detalle en coords de arma -> tris [a,b,c] con verts propios (winding exterior)
function detailBox(T, cx, cy, cz, sx, sy, sz) {
  const [x0, x1, y0, y1, z0, z1] = [cx - sx / 2, cx + sx / 2, cy - sy / 2, cy + sy / 2, cz - sz / 2, cz + sz / 2];
  const q = (a, b, c, d) => T.push([a, b, c], [a, c, d]);
  q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); // +Z
  q([x0, y1, z0], [x0, y0, z0], [x1, y0, z0], [x1, y1, z0]); // -Z
  q([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]); // +Y
  q([x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y1, z1]); // -Y
  q([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]); // +X
  q([x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0]); // -X
}
function detailCylZ(T, cx, cy, z0, z1, r, sides) {
  const pt = (z, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a), z];
  for (let i = 0; i < sides; i++) {
    const a0 = 2 * Math.PI * i / sides, a1 = 2 * Math.PI * (i + 1) / sides;
    T.push([pt(z0, a0), pt(z0, a1), pt(z1, a1)], [pt(z0, a0), pt(z1, a1), pt(z1, a0)]);
    T.push([[cx, cy, z1], pt(z1, a0), pt(z1, a1)]);
    T.push([[cx, cy, z0], pt(z0, a1), pt(z0, a0)]);
  }
}
function detailCylY(T, cx, y0, y1, cz, r, sides) {
  const pt = (y, a) => [cx + r * Math.cos(a), y, cz + r * Math.sin(a)];
  for (let i = 0; i < sides; i++) {
    const a0 = 2 * Math.PI * i / sides, a1 = 2 * Math.PI * (i + 1) / sides;
    T.push([pt(y0, a0), pt(y1, a0), pt(y1, a1)], [pt(y0, a0), pt(y1, a1), pt(y0, a1)]);
    T.push([[cx, y1, cz], pt(y1, a1), pt(y1, a0)]);
    T.push([[cx, y0, cz], pt(y0, a0), pt(y0, a1)]);
  }
}
const mergeDetail = (verts, tris, T) => { for (const t of T) { const i = verts.length; for (const p of t) verts.push(p); tris.push([i, i + 1, i + 2]); } };

// simulacion de subdivideLarge del conversor (maxEdge 0.02, cap x3 por malla)
function simAO(trisPts) {
  const L = (t, a, b) => Math.hypot(t[a][0] - t[b][0], t[a][1] - t[b][1], t[a][2] - t[b][2]);
  const total = trisPts.length, limit = total * 3;
  let edge = 0.02, cur = trisPts;
  for (let pass = 0; pass < 6; pass++) {
    const out = [];
    for (const t of cur) {
      const l = [L(t, 0, 1), L(t, 1, 2), L(t, 2, 0)], k = l.indexOf(Math.max(...l));
      if (l[k] <= edge) { out.push(t); continue; }
      const a = k, b = (k + 1) % 3, c = (k + 2) % 3;
      const m = [(t[a][0] + t[b][0]) / 2, (t[a][1] + t[b][1]) / 2, (t[a][2] + t[b][2]) / 2];
      out.push([t[a], m, t[c]], [m, t[b], t[c]]);
    }
    cur = out;
    if (cur.length <= limit) break;
    edge *= 1.5;
  }
  return cur.length;
}

const loaded = {}, report = [];
for (const name of Object.keys(man0.piezas)) {
  const pos = man0.piezas[name].posicion_en_arma;
  const pc = loadPiece(name);
  const g = pc.verts.map((v) => [v[0] + pos[0], v[1] + pos[1], v[2] + pos[2]]);
  const before = bbox(g);
  const isBarrel = (v) => name === "guardamanos_canon" && Math.abs(v[1] - EJE_Y) <= 0.0215 && Math.abs(v[2]) <= 0.0215 && v[0] >= 0.30;
  // Z: reescalado lineal al espesor objetivo (centrado en el centro Z original de la pieza)
  const zt = ZTARGET[name];
  if (zt) {
    const zc = (before.mn[2] + before.mx[2]) / 2, f = zt / (before.mx[2] - before.mn[2]);
    for (const v of g) if (!isBarrel(v)) v[2] = zc + (v[2] - zc) * f;
  }
  // guardamanos: compresion en Y alrededor del eje del canon (sin tocar el canon)
  if (name === "guardamanos_canon") {
    for (const v of g) {
      if (isBarrel(v)) continue;
      v[1] = v[1] >= EJE_Y ? EJE_Y + (v[1] - EJE_Y) * 0.45 : EJE_Y + (v[1] - EJE_Y) * 0.30;
    }
  }
  const prot = new Set();
  g.forEach((v, i) => {
    if (name === "guardamanos_canon" && (isBarrel(v) || Math.abs(v[0] - pos[0]) < 1e-4)) prot.add(i);
    if (name === "cuerpo" && (Math.abs(v[0] - 0.1124) < 1e-4 || Math.abs(v[0] + 0.3373) < 1e-4)) prot.add(i);
    if (name === "culata" && Math.abs(v[0] - pos[0]) < 1e-4) prot.add(i);
    if (name === "empunadura" && Math.abs(v[1] - pos[1]) < 1e-4) prot.add(i);
    if (name === "cargador" && Math.abs(v[1] - pos[1]) < 1e-4) prot.add(i);
    if (name === "mira" && Math.abs(v[1] - 0.2527) < 0.002) prot.add(i);
  });
  const dec = decimateTo(g, pc.tris, TARGETS[name], prot);
  let verts = dec.verts, tris = dec.tris;
  const T = [];
  const bb = bbox(verts);
  if (name === "cuerpo") {
    const h = ZTARGET.cuerpo / 2;
    for (const s of [1, -1]) detailBox(T, -0.11, 0.245, s * (h + 0.0012), 0.32, 0.075, 0.0024); // paneles laterales
    detailBox(T, 0.03, 0.27, h + 0.0015, 0.085, 0.030, 0.002); // ventana de expulsion (+Z)
    detailBox(T, 0.03, 0.27, h + 0.003, 0.060, 0.018, 0.0015);
    for (const x of [-0.28, -0.21, -0.14, -0.07, 0.0, 0.07]) detailBox(T, x, 0.3083, 0, 0.008, 0.004, 0.040); // muescas rail
    for (const [x, y] of [[-0.22, 0.235], [0.05, 0.21]]) detailCylZ(T, x, y, -h - 0.002, h + 0.002, 0.0055, 6); // tornillos hex
    detailCylZ(T, -0.20, 0.27, h - 0.002, h + 0.005, 0.007, 12); // selector
  } else if (name === "guardamanos_canon") {
    const topY = bb.mx[1], h = ZTARGET.guardamanos_canon / 2;
    for (const x of [0.15, 0.20, 0.25, 0.30, 0.35, 0.40]) detailBox(T, x, topY + 0.001, 0.0012, 0.008, 0.004, 0.036); // muescas rail
    for (const x of [0.22, 0.32, 0.42]) detailBox(T, x, 0.240, 0.0012, 0.010, (topY - bb.mn[1]) * 0.82, ZTARGET.guardamanos_canon + 0.002); // nervios
    for (const s of [1, -1]) detailBox(T, 0.27, 0.232, s * (h + 0.001) + 0.0012, 0.06, 0.010, 0.002); // ventilaciones
    detailBox(T, 0.38, 0.2483, 0.0012, 0.05, 0.045, 0.032); // bloque de gases
  } else if (name === "culata") {
    const xmin = bb.mn[0];
    detailBox(T, xmin - 0.0008, (bb.mn[1] + bb.mx[1]) / 2, (bb.mn[2] + bb.mx[2]) / 2, 0.004, (bb.mx[1] - bb.mn[1]) * 0.94, (bb.mx[2] - bb.mn[2]) * 0.90); // cantonera
  } else if (name === "empunadura") {
    const h = ZTARGET.empunadura / 2;
    for (const y0 of [0.055, 0.095, 0.135]) {
      const sl = verts.filter((v) => Math.abs(v[1] - y0) < 0.012);
      if (sl.length > 2) { const sb = bbox(sl); detailBox(T, (sb.mn[0] + sb.mx[0]) / 2, y0, (sb.mn[2] + sb.mx[2]) / 2, (sb.mx[0] - sb.mn[0]) * 0.92, 0.009, ZTARGET.empunadura + 0.003); }
    }
    for (const s of [1, -1]) detailBox(T, -0.255, 0.085, s * (h + 0.001), 0.055, 0.10, 0.002); // paneles grip
  } else if (name === "cargador") {
    const bot = verts.filter((v) => v[1] <= bb.mn[1] + 0.012);
    if (bot.length > 2) { const sb = bbox(bot); detailBox(T, (sb.mn[0] + sb.mx[0]) / 2, bb.mn[1] + 0.004, (sb.mn[2] + sb.mx[2]) / 2, (sb.mx[0] - sb.mn[0]) + 0.004, 0.010, (sb.mx[2] - sb.mn[2]) + 0.004); } // suela
    for (const y0 of [0.07, 0.12]) {
      const sl = verts.filter((v) => Math.abs(v[1] - y0) < 0.012);
      if (sl.length > 2) { const sb = bbox(sl); detailBox(T, (sb.mn[0] + sb.mx[0]) / 2, y0, (sb.mn[2] + sb.mx[2]) / 2, (sb.mx[0] - sb.mn[0]) * 0.92, 0.009, (sb.mx[2] - sb.mn[2]) + 0.003); }
    }
  } else if (name === "mira") {
    detailCylZ(T, -0.1031, 0.385, 0.012, 0.028, 0.011, 12);
    detailCylZ(T, -0.1031, 0.385, -0.028, -0.012, 0.011, 12);
    detailCylY(T, -0.1031, 0.392, 0.412, 0.0001, 0.012, 12);
  }
  if (T.length) mergeDetail(verts, tris, T);
  const after = bbox(verts);
  const local = verts.map((v) => [v[0] - pos[0], v[1] - pos[1], v[2] - pos[2]]);
  loaded[name] = { verts: local, tris, translation: [...pos] };
  const game = simAO(tris.map((t) => t.map((i) => verts[i])));
  report.push({ name, tris: tris.length, before, after, game });
  console.log(`${name}: raw ${pc.tris.length}->${tris.length} tris (AO predicho juego ${game}), size antes [${before.mx.map((v, i) => +(v - before.mn[i]).toFixed(4))}] despues [${after.mx.map((v, i) => +(v - after.mn[i]).toFixed(4))}]`);
}

// anclas que siguen a la geometria: rail_frontal (techo del guardamanos) y rail_inferior (bajo)
{
  const gv = loaded.guardamanos_canon.verts.map((v) => [v[0] + loaded.guardamanos_canon.translation[0], v[1] + loaded.guardamanos_canon.translation[1], v[2]]);
  for (const a of anchorNodes) {
    if (a.name === "raíl_frontal") { const sl = gv.filter((v) => Math.abs(v[0] - a.translation[0]) < 0.02); a.translation[1] = +Math.max(...sl.map((v) => v[1])).toFixed(4); }
    if (a.name === "raíl_inferior") { const sl = gv.filter((v) => Math.abs(v[0] - a.translation[0]) < 0.02); a.translation[1] = +(Math.min(...sl.map((v) => v[1])) - 0.002).toFixed(4); }
  }
}

// ---------- escritura del GLB ----------
const ORDER = Object.keys(man0.piezas);
const chunks = [], views = [], accessors = [];
let offset = 0;
const pushData = (arr) => {
  const pad = (4 - (offset % 4)) % 4;
  if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; }
  const buf = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength);
  views.push({ buffer: 0, byteOffset: offset, byteLength: buf.length });
  chunks.push(buf); offset += buf.length;
  return views.length - 1;
};
const meshes = [], nodes = [];
ORDER.forEach((name, mi) => {
  const { verts, tris, translation } = loaded[name];
  const pos = new Float32Array(tris.length * 9), nor = new Float32Array(tris.length * 9);
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  tris.forEach((t, ti) => {
    const [a, b, c] = t.map((i) => verts[i]);
    let n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
    const l = Math.hypot(...n) || 1; n = n.map((v) => v / l);
    [a, b, c].forEach((v, k) => { pos.set(v, (ti * 3 + k) * 3); nor.set(n, (ti * 3 + k) * 3); for (let x = 0; x < 3; x++) { mn[x] = Math.min(mn[x], v[x]); mx[x] = Math.max(mx[x], v[x]); } });
  });
  const pv = pushData(pos), nv = pushData(nor);
  accessors.push({ bufferView: pv, componentType: 5126, count: pos.length / 3, type: "VEC3", min: mn, max: mx });
  accessors.push({ bufferView: nv, componentType: 5126, count: nor.length / 3, type: "VEC3", min: [-1, -1, -1], max: [1, 1, 1] });
  meshes.push({ name, primitives: [{ attributes: { POSITION: accessors.length - 2, NORMAL: accessors.length - 1 }, material: mi }] });
  nodes.push(translation.some((v) => v !== 0) ? { name, mesh: mi, translation } : { name, mesh: mi });
});
for (const a of anchorNodes) nodes.push({ name: a.name, translation: a.translation });
const materials = ORDER.map((name) => ({ name: "mat_" + name, alphaMode: "OPAQUE", doubleSided: false, emissiveFactor: [0, 0, 0], pbrMetallicRoughness: { baseColorFactor: [...man0.piezas[name].color, 1], metallicFactor: 0, roughnessFactor: 1 } }));
const bin = Buffer.concat(chunks);
const glbJson = { asset: { generator: "tools/rebuild-fusil-6.mjs", version: "2.0" }, scenes: [{ nodes: nodes.map((_, i) => i) }], scene: 0, nodes, meshes, materials, accessors, bufferViews: views, buffers: [{ byteLength: bin.length }] };
const pad4 = (n) => (4 - (n % 4)) % 4;
const jsonBuf = Buffer.from(JSON.stringify(glbJson), "utf8");
const jsonPadded = Buffer.concat([jsonBuf, Buffer.alloc(pad4(jsonBuf.length), 0x20)]);
const binPadded = Buffer.concat([bin, Buffer.alloc(pad4(bin.length))]);
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + jsonPadded.length + 8 + binPadded.length, 8);
const jc = Buffer.alloc(8); jc.writeUInt32LE(jsonPadded.length, 0); jc.writeUInt32LE(0x4e4f534a, 4);
const bc = Buffer.alloc(8); bc.writeUInt32LE(binPadded.length, 0); bc.writeUInt32LE(0x004e4942, 4);
writeFileSync(path.join(ROOT, DIR, "fusil_6_ensamblada.glb"), Buffer.concat([header, jc, jsonPadded, bc, binPadded]));

// ---------- secciones de union medidas sobre la pieza final (coords locales) ----------
function seccionOf(name) {
  const verts = loaded[name].verts;
  if (name === "guardamanos_canon" || name === "culata") {
    const f = verts.filter((v) => Math.abs(v[0]) < 1e-4);
    if (f.length < 2) return null;
    const b = bbox(f);
    return { alto: +(b.mx[1] - b.mn[1]).toFixed(4), ancho: +(b.mx[2] - b.mn[2]).toFixed(4) };
  }
  if (name === "empunadura" || name === "cargador") {
    const f = verts.filter((v) => Math.abs(v[1]) < 1e-4);
    if (f.length < 2) return null;
    const b = bbox(f);
    const largo = +(b.mx[0] - b.mn[0]).toFixed(4), ancho = +(b.mx[2] - b.mn[2]).toFixed(4);
    // cara de insercion degenerada tras decisma: se conserva la seccion original (el cargador no cambia de Z)
    if (largo <= 0.001 || ancho <= 0.001) return { ...man0.piezas[name].seccion_union_m };
    return { largo, ancho };
  }
  if (name === "mira") return { largo: man0.piezas.mira.seccion_union_m.largo, ancho: +(man0.piezas.mira.seccion_union_m.ancho * (ZTARGET.mira / 0.078)).toFixed(4) };
  return null;
}
const newSec = {};
for (const n of ORDER) { const s = seccionOf(n); if (s) newSec[n] = s; }
const total = ORDER.reduce((s, n) => s + loaded[n].tris.length, 0);
const gameTotal = report.reduce((s, r) => s + r.game, 0);
const gameSinMira = report.filter((r) => r.name !== "mira").reduce((s, r) => s + r.game, 0);

// ---------- parcheo de texto del manifest y catalogo (solo entrada fusil_6) ----------
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const num = (v) => (Number.isInteger(v) ? String(v) : String(+v.toFixed(4)));
const detectEOL = (t) => (t.includes("\r\n") ? "\r\n" : "\n");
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
function patchPieceBlock(blk, name, withBbox) {
  let out = blk.replace(/"triangulos": \d+/, `"triangulos": ${loaded[name].tris.length}`);
  if (withBbox) {
    const b = bbox(loaded[name].verts), eol = detectEOL(out);
    out = out.replace(/"bbox_local_min": \[[\s\S]*?\]/, (m0) => arrBlock("bbox_local_min", b.mn.map((v) => +v.toFixed(4)), indentOf(out, out.indexOf('"bbox_local_min"')), eol));
    out = out.replace(/"bbox_local_max": \[[\s\S]*?\]/, (m0) => arrBlock("bbox_local_max", b.mx.map((v) => +v.toFixed(4)), indentOf(out, out.indexOf('"bbox_local_max"')), eol));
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
  return text.slice(0, i) + arrBlock(anchorName, newVals, indentOf(text, i), detectEOL(text)) + text.slice(end + 1);
}
const railFrontal = anchorNodes.find((a) => a.name === "raíl_frontal").translation;
const railInferior = anchorNodes.find((a) => a.name === "raíl_inferior").translation;
{
  let t = readFileSync(path.join(ROOT, DIR, "manifest.json"), "utf8");
  const base = JSON.parse(gitShow(`${DIR}/manifest.json`).toString("utf8"));
  for (const name of ORDER) {
    const blk = findPieceBlock(t, name);
    if (!blk) throw new Error(`pieza ${name} no hallada en manifest`);
    const patched = patchPieceBlock(t.slice(blk.start, blk.end), name, true);
    t = t.slice(0, blk.start) + patched + t.slice(blk.end);
  }
  t = patchAnchor(t, "raíl_frontal", railFrontal);
  t = patchAnchor(t, "raíl_inferior", railInferior);
  t = t.replace(/"triangulos_total": \d+/, `"triangulos_total": ${total}`);
  JSON.parse(t);
  writeFileSync(path.join(ROOT, DIR, "manifest.json"), t);
  void base;
}
{
  let t = readFileSync(path.join(ROOT, "raw/kit39/catalogo.json"), "utf8");
  const i0 = t.indexOf('"nombre": "fusil_6"');
  if (i0 < 0) throw new Error("fusil_6 no hallado en catalogo");
  let i1 = t.indexOf('"nombre":', i0 + 10);
  if (i1 < 0) i1 = t.length;
  let span = t.slice(i0, i1);
  span = span.replace(/"triangulos_total": \d+/, `"triangulos_total": ${total}`);
  const piezasAt = span.indexOf('"piezas": {');
  if (piezasAt >= 0) {
    for (const name of ORDER) {
      const blk = findPieceBlock(span, name, piezasAt);
      if (!blk) { console.log(`catalogo: pieza ${name} sin bloque en piezas (se omite)`); continue; }
      const patched = patchPieceBlock(span.slice(blk.start, blk.end), name, false);
      span = span.slice(0, blk.start) + patched + span.slice(blk.end);
    }
  }
  if (span.includes('"raíl_frontal": [')) span = patchAnchor(span, "raíl_frontal", railFrontal);
  else console.log("catalogo: sin ancla rail_frontal (se omite)");
  if (span.includes('"raíl_inferior": [')) span = patchAnchor(span, "raíl_inferior", railInferior);
  else console.log("catalogo: sin ancla rail_inferior (se omite)");
  t = t.slice(0, i0) + span + t.slice(i1);
  JSON.parse(t);
  writeFileSync(path.join(ROOT, "raw/kit39/catalogo.json"), t);
  console.log("catalogo parcheado");
}
console.log(`TOTAL raw: ${total} (antes ${man0.triangulos_total}); AO predicho juego: ${gameTotal} total, ${gameSinMira} sin mira (<6000 sin mira: ${gameSinMira < 6000})`);
console.log(`secciones nuevas: ${JSON.stringify(newSec)}`);
const antesFrontal = Object.values(man0.anclas).find((v) => Math.abs(v[0] - 0.4164) < 1e-6);
const antesInferior = Object.values(man0.anclas).find((v) => Math.abs(v[0] - 0.33) < 1e-6);
console.log(`rail_frontal Y=${railFrontal[1]} rail_inferior=${JSON.stringify(railInferior)} (antes frontal=${JSON.stringify(antesFrontal)} inferior=${JSON.stringify(antesInferior)})`);
for (const n of ORDER) {
  const a0 = man0.anclas, a1 = JSON.parse(readFileSync(path.join(ROOT, DIR, "manifest.json"), "utf8")).anclas;
  void a0; void a1;
}
