// Rework del GLB de juego de la base m-m4a1 (assets/weapons/misc/m-m4a1.glb), reproducible.
// Uso:
//   node tools/rework-m-m4a1.mjs           (adelgaza, decima y actualiza su entrada del manifest)
//   node tools/rework-m-m4a1.mjs --medir   (mide GLB y entrada del manifest; no edita)
// Contrato (manifest ee3469e): rifle semimodular, 9 nodos (8x body + magazine, extras role/source),
// materiales Mat_Dark x9, sockets muzzle/magazine/top/rail, sin joints. No se toca nada de eso.
// La fuente real (tools/weapon-jobs.mjs) es raw/misc2/M4A1.fbx, FUERA del sparse de este worktree
// (Test-Path raw/misc2 = False), asi que via (b) sobre el GLB curado, estilo Barrett/a-sniper/u-fusil-a:
//  1) Medidas antes (GLB real 12343 tris; el manifest decia 7899, de antes de la subdivision AO):
//     mesh0 guardamanos/canonera 26,2 x 8,35 (Y) x 8,51 cm (Z) constante en toda su longitud (5956 tris
//     para una caja: subdivision AO del conversor) -> fuera de banda. Se adelgaza a 6,2 x 6,2 cm:
//     Z simetrico sobre su centro; Y anclado al plano superior (y=max, la linea del rail 0,1251),
//     asi el rail no queda flotando y el franco inferior sube. mesh7 receiver+empuadura 7,3 cm maximos
//     en z (t.x=-0,18, resto 4,2-5,5 sanos) -> clamp Z suave |z|>3,2 cm x0,35. mesh6 culata 6,6 cm en
//     la cantonera -> clamp |z|>3,0 cm x0,3 (~6,0 cm). Resto sin tocar medidas (canon 3,3, cargador
//     3,3, bloques de rail 4,8 cm de ancho son sanos).
//  2) Decimacion por clustering de vertices por malla (celdas CELLS), ajuste a los planos extremos
//     ya adelgazados: bbox X de cada pieza intacto. Nodos, materiales y COLOR_0 (AO) se conservan;
//     normales planas por cara (low-poly).
// Scope/miras: clase (i) reales. mesh5 mira delantera (164 tris, triangulo 0,7x3,9x1,1 cm en x=0,29) y
// mesh8 mira trasera (124 tris en x=-0,15) vienen como nodos body fundidos, con geometria real (no 1 tri).
// m-m4a1 no aparece en tools/sinmiras86.mjs (grep vacio; opera sobre raw/sin_miras de kit39), asi que no
// hay vaciado que reaplicar ni que respetar: se conservan tal cual, sin adelgazar ni decimar (piezas finas).
// Guardia anti-reproceso: si el guardamanos ya mide <=6,5 cm y el total <6000 tris, aborta.
// Escribe solo assets/weapons/misc/m-m4a1.glb y, de su entrada: triangles, bounds, partBounds, profiles.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GLB = path.join(ROOT, "assets/weapons/misc/m-m4a1.glb");
const MANIFEST = path.join(ROOT, "assets/weapons/manifest.json");
const ID = "m-m4a1";
const TARGET_HG = 0.062; // guardamanos: 6,2 cm en Y y Z
const CLAMPS = { 7: [0.032, 0.35], 6: [0.03, 0.3] }; // mesh -> [umbral |z|, factor del exceso]
const CELLS = { 0: 0.02, 1: 0.008, 2: 0.011, 3: 0.01, 4: 0.01, 6: 0.012, 7: 0.013 };
const SKIP = new Set([5, 8]); // miras reales finas: ni adelgazar ni decimar
const EPS = 1e-6;

// ---------------- E/S GLB ----------------
function parseGLB(file) {
  const buf = readFileSync(file);
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error("no es GLB: " + file);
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
function accessor(json, bin, idx) {
  const a = json.accessors[idx], bv = json.bufferViews[a.bufferView];
  const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
  const size = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }[a.componentType];
  const read = { 5121: (b, o) => b.readUInt8(o), 5123: (b, o) => b.readUInt16LE(o), 5125: (b, o) => b.readUInt32LE(o), 5126: (b, o) => b.readFloatLE(o) }[a.componentType];
  const stride = bv.byteStride || size * comps, base = (bv.byteOffset || 0) + (a.byteOffset || 0);
  const out = new Float64Array(a.count * comps);
  for (let i = 0; i < a.count; i++) for (let c = 0; c < comps; c++) out[i * comps + c] = read(bin, base + i * stride + c * size);
  return out;
}
function triNormal(p) {
  const [a, b, c] = p;
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const L = Math.hypot(n[0], n[1], n[2]);
  return L < 1e-12 ? null : [n[0] / L, n[1] / L, n[2] / L];
}
/** Triangulos {p,c} por mesh (clave = indice de mesh). Los nodos no llevan transformada (se verifica). */
function readMeshTris(json, bin) {
  const byMesh = new Map();
  for (const n of json.nodes) {
    if (n.mesh === undefined) continue;
    const t = n.translation ?? [0, 0, 0], s = n.scale ?? [1, 1, 1], r = n.rotation ?? [0, 0, 0, 1];
    if (t.some((v) => v !== 0) || s.some((v) => v !== 1) || r[0] !== 0 || r[1] !== 0 || r[2] !== 0 || r[3] !== 1 || n.matrix) {
      throw new Error(`nodo ${n.name} (mesh ${n.mesh}) con transformada: este script asume posiciones ya en mundo`);
    }
    const prim = json.meshes[n.mesh].primitives[0];
    const pos = accessor(json, bin, prim.attributes.POSITION);
    const col = accessor(json, bin, prim.attributes.COLOR_0);
    const idx = prim.indices !== undefined ? accessor(json, bin, prim.indices) : null;
    const nt = (idx ? idx.length : pos.length / 3) / 3;
    const tris = [];
    for (let t = 0; t < nt; t++) {
      const p = [], c = [];
      for (let k = 0; k < 3; k++) {
        const vi = idx ? idx[t * 3 + k] : t * 3 + k;
        p.push([pos[vi * 3], pos[vi * 3 + 1], pos[vi * 3 + 2]]);
        c.push([col[vi * 3], col[vi * 3 + 1], col[vi * 3 + 2]]);
      }
      tris.push({ p, c });
    }
    byMesh.set(n.mesh, tris);
  }
  return byMesh;
}
function writeGLB(origJson, byMesh) {
  const json = {
    asset: origJson.asset,
    scene: origJson.scene ?? 0,
    scenes: origJson.scenes,
    nodes: origJson.nodes,
    materials: origJson.materials,
    meshes: [], accessors: [], bufferViews: [], buffers: [],
  };
  const chunks = []; let offset = 0;
  const addView = (typed, target) => {
    const pad = (4 - (offset % 4)) % 4;
    if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; }
    const buf = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
    json.bufferViews.push({ buffer: 0, byteLength: buf.length, byteOffset: offset, target });
    chunks.push(buf); offset += buf.length;
    return json.bufferViews.length - 1;
  };
  origJson.meshes.forEach((mesh, mi) => {
    const tris = byMesh.get(mi);
    const mp = mesh.primitives[0];
    const nv = tris.length * 3;
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3);
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    tris.forEach((t, ti) => {
      const n = triNormal(t.p) || [0, 1, 0];
      for (let k = 0; k < 3; k++) {
        const o = (ti * 3 + k) * 3;
        for (let a = 0; a < 3; a++) {
          pos[o + a] = t.p[k][a]; nor[o + a] = n[a]; col[o + a] = t.c[k][a];
          if (t.p[k][a] < mn[a]) mn[a] = t.p[k][a];
          if (t.p[k][a] > mx[a]) mx[a] = t.p[k][a];
        }
      }
    });
    const mk = (arr, type, ct, target, extra = {}) => {
      const accIdx = json.accessors.length;
      json.accessors.push({ bufferView: addView(arr, target), componentType: ct, count: type === "SCALAR" ? arr.length : arr.length / 3, type, ...extra });
      return accIdx;
    };
    const posAcc = mk(pos, "VEC3", 5126, 34962, { max: mx, min: mn });
    const norAcc = mk(nor, "VEC3", 5126, 34962);
    const colAcc = mk(col, "VEC3", 5126, 34962);
    const idxArr = nv <= 65535 ? new Uint16Array(nv) : new Uint32Array(nv);
    for (let i = 0; i < nv; i++) idxArr[i] = i;
    const idxAcc = mk(idxArr, "SCALAR", nv <= 65535 ? 5123 : 5125, 34963);
    json.meshes.push({ name: mesh.name, primitives: [{ attributes: { POSITION: posAcc, NORMAL: norAcc, COLOR_0: colAcc }, indices: idxAcc, material: mp.material }] });
  });
  const padEnd = (4 - (offset % 4)) % 4;
  if (padEnd) { chunks.push(Buffer.alloc(padEnd)); offset += padEnd; }
  json.buffers.push({ byteLength: offset });
  let jsonBuf = Buffer.from(JSON.stringify(json), "utf8");
  const jpad = (4 - (jsonBuf.length % 4)) % 4;
  if (jpad) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jpad, 0x20)]);
  const binBuf = Buffer.concat(chunks);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + jsonBuf.length + 8 + binBuf.length, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(jsonBuf.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(binBuf.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([header, jh, jsonBuf, bh, binBuf]);
}
function bboxOfTris(tris) {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const t of tris) for (const p of t.p) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], p[a]); mx[a] = Math.max(mx[a], p[a]); }
  return { min: mn, max: mx };
}
const r4 = (v) => +v.toFixed(4);
function bboxR4(b) { return { min: b.min.map(r4), max: b.max.map(r4) }; }
function totalOf(byMesh) { return [...byMesh.values()].reduce((s, t) => s + t.length, 0); }
/** profileOf de tools/convert/convert.js: N franjas en X, por triangulo, punto mas alto/bajo. */
function profileOf(trisList, N = 24) {
  const tris = trisList.flat();
  let x0 = Infinity, x1 = -Infinity;
  for (const t of tris) for (const p of t.p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); }
  const L = Math.max(1e-6, x1 - x0);
  const top = new Array(N).fill(-Infinity), bot = new Array(N).fill(Infinity);
  for (const t of tris) {
    const xs = t.p.map((p) => p[0]), ys = t.p.map((p) => p[1]);
    const k0 = Math.max(0, Math.floor(((Math.min(...xs) - x0) / L) * N)), k1 = Math.min(N - 1, Math.floor(((Math.max(...xs) - x0) / L) * N));
    const lo = Math.min(...ys), hi = Math.max(...ys);
    for (let k = k0; k <= k1; k++) { top[k] = Math.max(top[k], hi); bot[k] = Math.min(bot[k], lo); }
  }
  const r = (v) => (Number.isFinite(v) ? +v.toFixed(4) : null);
  return { x0: +x0.toFixed(4), x1: +x1.toFixed(4), top: top.map(r), bot: bot.map(r) };
}

// ---------------- rework ----------------
function thinHandguard(tris) {
  const b = bboxOfTris(tris);
  const sy = TARGET_HG / (b.max[1] - b.min[1]);
  const zc = (b.min[2] + b.max[2]) / 2, sz = TARGET_HG / (b.max[2] - b.min[2]);
  const topY = b.max[1]; // ancla: plano superior (linea del rail), no se mueve
  for (const t of tris) for (const p of t.p) {
    p[1] = topY - (topY - p[1]) * sy;
    p[2] = zc + (p[2] - zc) * sz;
  }
  return tris;
}
function clampZ(tris, zthresh, k) {
  for (const t of tris) for (const p of t.p) {
    const ad = Math.abs(p[2]);
    if (ad > zthresh) p[2] = Math.sign(p[2]) * (zthresh + (ad - zthresh) * k);
  }
  return tris;
}
function clusterPiece(trisIn, cell, target) {
  const vmap = new Map(), verts = [], faces = [];
  const vOf = (p) => {
    const k = p.map((v) => v.toFixed(5)).join(",");
    let i = vmap.get(k);
    if (i === undefined) { i = verts.length; vmap.set(k, i); verts.push({ p: [...p], c: [0, 0, 0], cn: 0 }); }
    return i;
  };
  for (const t of trisIn) {
    const ids = t.p.map(vOf);
    t.c.forEach((c, k) => { const V = verts[ids[k]]; V.c[0] += c[0]; V.c[1] += c[1]; V.c[2] += c[2]; V.cn++; });
    faces.push(ids);
  }
  for (const V of verts) V.c = V.c.map((x) => x / Math.max(1, V.cn));
  const cells = new Map();
  verts.forEach((V, vi) => {
    const key = V.p.map((v) => Math.floor(v / cell)).join(",");
    if (!cells.has(key)) cells.set(key, []); cells.get(key).push(vi);
  });
  const rep = new Array(verts.length);
  for (const members of cells.values()) {
    const c = [0, 0, 0], col = [0, 0, 0];
    for (const vi of members) { for (let a = 0; a < 3; a++) { c[a] += verts[vi].p[a]; col[a] += verts[vi].c[a]; } }
    for (let a = 0; a < 3; a++) { c[a] /= members.length; col[a] /= members.length; }
    for (let a = 0; a < 3; a++) {
      if (members.some((vi) => Math.abs(verts[vi].p[a] - target.min[a]) < EPS)) c[a] = target.min[a];
      if (members.some((vi) => Math.abs(verts[vi].p[a] - target.max[a]) < EPS)) c[a] = target.max[a];
    }
    for (const vi of members) rep[vi] = { p: c, c: col };
  }
  const out = [];
  for (const f of faces) {
    const p = f.map((vi) => rep[vi].p);
    if (new Set(p.map((q) => q.join(","))).size < 3) continue;
    if (!triNormal(p)) continue;
    out.push({ p: p.map((q) => [...q]), c: f.map((vi) => [...rep[vi].c]) });
  }
  return out;
}

function measure() {
  const { json, bin } = parseGLB(GLB);
  const byMesh = readMeshTris(json, bin);
  const out = { meshes: {}, nodes: (json.nodes || []).map((n) => ({ name: n.name, mesh: n.mesh, extras: n.extras })), materials: (json.materials || []).map((m) => m.name) };
  for (const [mi, tris] of [...byMesh.entries()].sort((a, b) => a[0] - b[0])) {
    out.meshes[mi] = { tris: tris.length, bbox: bboxR4(bboxOfTris(tris)) };
  }
  out.glbTotal = totalOf(byMesh);
  const man = JSON.parse(readFileSync(MANIFEST, "utf8"));
  const w = man.weapons.find((x) => x.id === ID);
  if (w) out.manifest = { triangles: w.triangles, file: w.file, type: w.type, parts: w.parts, sockets: w.sockets, bounds: w.bounds, partBounds: w.partBounds, approved: w.approved, profiles: w.profiles };
  return out;
}

if (process.argv.includes("--medir")) {
  console.log(JSON.stringify(measure(), null, 1));
} else {
  const { json, bin } = parseGLB(GLB);
  const byMesh = readMeshTris(json, bin);
  const origTotal = totalOf(byMesh);
  const origBBox = new Map([...byMesh.entries()].map(([mi, tris]) => [mi, bboxR4(bboxOfTris(tris))]));
  const hg = origBBox.get(0);
  const hgThick = Math.max(hg.max[1] - hg.min[1], hg.max[2] - hg.min[2]);
  if (hgThick <= 0.065 && origTotal < 6000) throw new Error("GLB ya reprocesado (guardamanos y tris); aborta para no reprocesar dos veces");
  const detail = [];
  for (const [mi, tris] of [...byMesh.entries()].sort((a, b) => a[0] - b[0])) {
    const before = tris.length;
    if (SKIP.has(mi)) { detail.push(`mesh${mi} ${before}->${before} (intacto, mira real)`); continue; }
    if (mi === 0) thinHandguard(tris);
    if (CLAMPS[mi]) clampZ(tris, CLAMPS[mi][0], CLAMPS[mi][1]);
    const target = bboxOfTris(tris);
    byMesh.set(mi, clusterPiece(tris, CELLS[mi], target));
    const after = bboxR4(bboxOfTris(byMesh.get(mi)));
    const tgt = bboxR4(target);
    if (Math.abs(after.min[0] - origBBox.get(mi).min[0]) > 1e-4 || Math.abs(after.max[0] - origBBox.get(mi).max[0]) > 1e-4) throw new Error(`bbox X cambiado en mesh${mi}`);
    for (let a = 1; a < 3; a++) {
      if (Math.abs(after.min[a] - tgt.min[a]) > 1e-4 || Math.abs(after.max[a] - tgt.max[a]) > 1e-4) throw new Error(`bbox eje${a} distinto del objetivo en mesh${mi}: ${JSON.stringify(tgt)} -> ${JSON.stringify(after)}`);
    }
    detail.push(`mesh${mi} ${before}->${byMesh.get(mi).length}`);
  }
  const total = totalOf(byMesh);
  console.log(`m-m4a1 rework (detalle): ${detail.join(", ")}; total ${origTotal} -> ${total} tris`);
  if (total >= 6000) throw new Error(`total ${total} >= 6000: subir celdas CELLS antes de escribir`);
  for (const mi of SKIP) if (byMesh.get(mi).length !== origBBox.size && byMesh.get(mi).length !== [...readMeshTris(json, bin).get(mi)].length) throw new Error(`mira mesh${mi} alterada`);
  const manText = readFileSync(MANIFEST, "utf8");
  const man = JSON.parse(manText);
  const w = man.weapons.find((x) => x.id === ID);
  if (!w) throw new Error("manifest sin " + ID);
  const BODY = [0, 1, 3, 4, 5, 6, 7, 8];
  const partB = (meshes) => {
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (const mi of meshes) { const b = bboxR4(bboxOfTris(byMesh.get(mi))); for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], b.min[a]); mx[a] = Math.max(mx[a], b.max[a]); } }
    return { min: mn, max: mx };
  };
  w.triangles = total;
  w.partBounds = { body: partB(BODY), magazine: partB([2]) };
  w.bounds = { min: [0, 1, 2].map((a) => Math.min(w.partBounds.body.min[a], w.partBounds.magazine.min[a])), max: [0, 1, 2].map((a) => Math.max(w.partBounds.body.max[a], w.partBounds.magazine.max[a])) };
  w.profiles = { body: profileOf(BODY.map((mi) => byMesh.get(mi))), magazine: profileOf([byMesh.get(2)]) };
  const outMan = JSON.stringify(man, null, 1).replace(/\n/g, "\r\n");
  writeFileSync(GLB, writeGLB(json, byMesh));
  writeFileSync(MANIFEST, outMan);
  const cm = (v) => (v * 100).toFixed(2) + "cm";
  const hgAfter = bboxOfTris(byMesh.get(0));
  console.log(`m-m4a1 rework: ${detail.join(", ")}; total ${origTotal} -> ${total} tris`);
  console.log(`guardamanos mesh0 ${cm(origBBox.get(0).max[1] - origBBox.get(0).min[1])}x${cm(origBBox.get(0).max[2] - origBBox.get(0).min[2])} -> ${cm(hgAfter.max[1] - hgAfter.min[1])}x${cm(hgAfter.max[2] - hgAfter.min[2])}; bbox global ${JSON.stringify(w.bounds)}`);
}
