// Rework del GLB de juego de la base x-k-pioneer-c (assets/weapons/kit39/x-k-pioneer-c.glb), reproducible.
// Uso:
//   node tools/rework-x-k-pioneer-c.mjs           (adelgaza, decima y actualiza su entrada del manifest)
//   node tools/rework-x-k-pioneer-c.mjs --medir   (mide GLB y entrada del manifest; no edita)
// Contrato (manifest ee3469e): LMG, 5 nodos (receiver, stock, front, grip, magazine),
// materiales cuerpo/culata/guardamanos_canon/empunadura/cargador, sockets muzzle/magazine/top/rail,
// anchors boca/pozo_cargador/rail_superior, joints rear/front/grip. No se toca nada de eso.
// La fuente kit39 (raw/kit39/...) NO esta en este worktree (Test-Path raw/kit39/<pioneer> = False, sin grep en
// weapon-jobs.mjs); la unica fuente accesible es la copia untracked raw/pack19_kermet/juego/pioneer-c/
// pioneer-c_ensamblada.glb (7837 tris, exactamente lo que decia el manifest). Por eso via (b) sobre el GLB
// curado, estilo Barrett/a-sniper/m-m4a1: regenerar con build-assets volveria a subdividir por AO a 17345.
//  1) Medidas antes (GLB real 17345 tris vs manifest 7837, ratio 2,21 por subdivision AO del conversor):
//     receiver 5092 tris, caja 24,2 x 20,3 x 8,0 cm pero seccion tipica 5,0-5,7 cm (el 8,0 es una salida
//     lateral a z=-0,048 en x~-0,13); stock 1760, 30,4 x 18,4 x 5,1 (sano); front 7341, guardamanos
//     x 0,01-0,26 de 8,6-8,9 cm de ancho x 8,0 cm de alto (Y 0,003-0,08; encima va el rail fino y debajo
//     el bipode) -> fuera de banda; grip 338, 3,1 cm (sano); magazine 2814, tambor transversal
//     8,9 x 17,6 x 27,8 cm (legitimo en esta LMG, igual en la fuente pack19: no se toca).
//     Correccion: front Y anclada en y=0,08 (techo del cuerpo, el rail no se mueve) x0,80 con rampa en X
//     hasta x=0,30 (cañon y mira delantera intactos): cuerpo 8,0 -> 6,2 cm, el bipode acorta en la misma
//     proporcion. Front Z clamp suave z<-0,034 / z>0,026 x0,15 con la misma rampa: ancho 8,9 -> ~6,4 cm.
//     Receiver Z clamp suave z<-0,034 / z>0,025 x0,25: bbox 8,0 -> ~6,4 cm sin tocar su seccion tipica.
//  2) Decimacion por clustering de vertices por malla, ajuste a los planos extremos ya adelgazados:
//     bbox X de cada pieza intacto; bbox Y/Z objetivo intacto tras clusterizar. Nodos, materiales y
//     COLOR_0 (AO) se conservan; normales planas por cara (low-poly).
// Scope/miras: clase (iv) real fundido en body sin pieza scope. No hay nodo scope en el GLB ni parte
// scope en el manifest. El alza trasera/asa va fundida en receiver (y>0,108, hasta 0,1441 en x~-0,15) y
// el punto delantero en front (y>0,085, x~0,34, hasta 0,1319): se conservan con celda fina.
// x-k-pioneer-c no aparece en tools/sinmiras86.mjs (grep vacio; opera sobre raw/sin_miras de kit39,
// ausente aqui), asi que no hay vaciado 1-tri que respetar ni reaplicar.
// Guardia anti-reproceso: si el total ya es <6000 tris, aborta (el original trae 17345).
// Escribe solo assets/weapons/kit39/x-k-pioneer-c.glb y, de su entrada: triangles, bounds, partBounds, profiles.
// Sockets intactos: el cañon (x>0,36, diametro 2,2 cm) no se adelgaza, asi que muzzle diameter 0,0241 queda por contrato.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GLB = path.join(ROOT, "assets/weapons/kit39/x-k-pioneer-c.glb");
const MANIFEST = path.join(ROOT, "assets/weapons/manifest.json");
const ID = "x-k-pioneer-c";
const ROLE_BY_MESH = ["receiver", "stock", "front", "grip", "magazine"];
const FRONT_Y_ANCHOR = 0.08, FRONT_Y_K = 0.8; // cuerpo del guardamanos: 8,0 -> 6,2 cm (tope anclado)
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
function triN(p) {
  const [a,b,c]=p; const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]], v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
  const n=[u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]];
  const L=Math.hypot(n[0],n[1],n[2]); return L<1e-12?null:[n[0]/L,n[1]/L,n[2]/L];
}
function readMeshTris(json, bin) {
  const byMesh = new Map();
  for (const n of json.nodes) {
    if (n.mesh === undefined) continue;
    const t = n.translation ?? [0, 0, 0], s = n.scale ?? [1, 1, 1], r = n.rotation ?? [0, 0, 0, 1];
    if (t.some((v) => v !== 0) || s.some((v) => v !== 1) || r[0] !== 0 || r[1] !== 0 || r[2] !== 0 || r[3] !== 1 || n.matrix) {
      throw new Error(`nodo ${n.name} (mesh ${n.mesh}) con transformada: este script asume posiciones ya en mundo`);
    }
    const prim = json.meshes[n.mesh].primitives[0];
    if (!prim.attributes.COLOR_0) throw new Error(`mesh ${n.mesh} sin COLOR_0: este script conserva el AO del conversor`);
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
      const n = triN(t.p) || [0, 1, 0];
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
// peso de la correccion del front: 1 en el guardamanos (x<=0,26), 0 en cañon/mira (x>=0,30)
const rampFront = (x) => x <= 0.26 ? 1 : x >= 0.30 ? 0 : (0.30 - x) / 0.04;
function thinFront(tris) {
  for (const t of tris) for (const p of t.p) {
    const w = rampFront(p[0]);
    if (w <= 0) continue;
    // Y: ancla en el techo del cuerpo (0,08); rail y >0,08 no se mueven (k=1 ahi por la formula)
    const sy = 1 - (1 - FRONT_Y_K) * w;
    if (p[1] < FRONT_Y_ANCHOR) p[1] = FRONT_Y_ANCHOR - (FRONT_Y_ANCHOR - p[1]) * sy;
    // Z: clamp suave de las paredes (|z| grande), interior intacto
    let z = p[2];
    if (z < -0.034) z = -0.034 + (z + 0.034) * 0.15;
    else if (z > 0.026) z = 0.026 + (z - 0.026) * 0.15;
    p[2] = p[2] + (z - p[2]) * w;
  }
  return tris;
}
function clampReceiver(tris) {
  for (const t of tris) for (const p of t.p) {
    if (p[2] < -0.034) p[2] = -0.034 + (p[2] + 0.034) * 0.25;
    else if (p[2] > 0.025) p[2] = 0.025 + (p[2] - 0.025) * 0.25;
  }
  return tris;
}
// celda segun zona: miras fundidas, bipode y cañon con celda fina; resto, celda de la pieza
function cellFor(mi, p) {
  if (mi === 0 && p[1] > 0.108) return 0.005; // alza/asa trasera fundida sobre el rail
  if (mi === 2) {
    if (p[0] > 0.26 && p[1] > 0.085) return 0.005; // punto delantero fundido
    if (p[0] > 0.30) return 0.0075; // cañon: ~10 lados
    if (p[1] < 0.0) return 0.0075; // patas del bipode
    return 0.019;
  }
  return { 0: 0.018, 1: 0.018, 3: 0.011, 4: 0.014 }[mi] ?? 0.018;
}
function clusterPiece(trisIn, mi, target) {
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
    const cell = cellFor(mi, V.p);
    const key = cell + "|" + V.p.map((v) => Math.floor(v / cell)).join(",");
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
    if (!triN(p)) continue;
    out.push({ p: p.map((q) => [...q]), c: f.map((vi) => [...rep[vi].c]) });
  }
  return out;
}
function measure() {
  const { json, bin } = parseGLB(GLB);
  const byMesh = readMeshTris(json, bin);
  const out = { meshes: {}, nodes: (json.nodes || []).map((n) => ({ name: n.name, mesh: n.mesh, extras: n.extras })), materials: (json.materials || []).map((m) => m.name) };
  for (const [mi, tris] of [...byMesh.entries()].sort((a, b) => a[0] - b[0])) {
    out.meshes[mi] = { role: ROLE_BY_MESH[mi], tris: tris.length, bbox: bboxR4(bboxOfTris(tris)) };
  }
  out.glbTotal = totalOf(byMesh);
  const man = JSON.parse(readFileSync(MANIFEST, "utf8"));
  const w = man.weapons.find((x) => x.id === ID);
  if (w) out.manifest = { triangles: w.triangles, file: w.file, type: w.type, parts: w.parts, sockets: w.sockets, anchors: w.anchors, joints: w.joints, bounds: w.bounds, partBounds: w.partBounds, approved: w.approved };
  return out;
}
if (process.argv.includes("--medir")) {
  console.log(JSON.stringify(measure(), null, 1));
} else {
  const { json, bin } = parseGLB(GLB);
  const names = (json.nodes || []).filter((n) => n.mesh !== undefined).map((n) => n.name).join(",");
  if (names !== "receiver,stock,front,grip,magazine") throw new Error("nodos inesperados: " + names);
  const byMesh = readMeshTris(json, bin);
  const origTotal = totalOf(byMesh);
  const origBBox = new Map([...byMesh.entries()].map(([mi, tris]) => [mi, bboxR4(bboxOfTris(tris))]));
  if (origTotal < 6000) throw new Error("GLB ya reprocesado (total <6000 tris); aborta para no reprocesar dos veces");
  const detail = [];
  for (const [mi, tris] of [...byMesh.entries()].sort((a, b) => a[0] - b[0])) {
    const before = tris.length;
    if (mi === 2) thinFront(tris);
    if (mi === 0) clampReceiver(tris);
    const target = bboxOfTris(tris);
    byMesh.set(mi, clusterPiece(tris, mi, target));
    const after = bboxR4(bboxOfTris(byMesh.get(mi)));
    const tgt = bboxR4(target);
    if (Math.abs(after.min[0] - origBBox.get(mi).min[0]) > 1e-4 || Math.abs(after.max[0] - origBBox.get(mi).max[0]) > 1e-4) throw new Error(`bbox X cambiado en mesh${mi}`);
    for (let a = 1; a < 3; a++) {
      if (Math.abs(after.min[a] - tgt.min[a]) > 1e-4 || Math.abs(after.max[a] - tgt.max[a]) > 1e-4) throw new Error(`bbox eje${a} distinto del objetivo en mesh${mi}: ${JSON.stringify(tgt)} -> ${JSON.stringify(after)}`);
    }
    detail.push(`mesh${mi}(${ROLE_BY_MESH[mi]}) ${before}->${byMesh.get(mi).length}`);
    console.log(`mesh${mi}(${ROLE_BY_MESH[mi]}) ${before}->${byMesh.get(mi).length} bbox=${JSON.stringify(after)} target=${JSON.stringify(tgt)}`);
  }
  const total = totalOf(byMesh);
  console.log("detalle:", detail.join(", "), "total:", total);
  if (total >= 6000) throw new Error(`total ${total} >= 6000: subir celdas antes de escribir`);
  const man = JSON.parse(readFileSync(MANIFEST, "utf8"));
  const w = man.weapons.find((x) => x.id === ID);
  if (!w) throw new Error("manifest sin " + ID);
  const partB = (mi) => bboxR4(bboxOfTris(byMesh.get(mi)));
  w.triangles = total;
  w.partBounds = Object.fromEntries(ROLE_BY_MESH.map((role, mi) => [role, partB(mi)]));
  w.bounds = { min: [0, 1, 2].map((a) => Math.min(...ROLE_BY_MESH.map((_, mi) => w.partBounds[ROLE_BY_MESH[mi]].min[a]))), max: [0, 1, 2].map((a) => Math.max(...ROLE_BY_MESH.map((_, mi) => w.partBounds[ROLE_BY_MESH[mi]].max[a]))) };
  w.profiles = Object.fromEntries(ROLE_BY_MESH.map((role, mi) => [role, profileOf([byMesh.get(mi)])]));
  const outMan = JSON.stringify(man, null, 1).replace(/\n/g, "\r\n");
  writeFileSync(GLB, writeGLB(json, byMesh));
  writeFileSync(MANIFEST, outMan);
  const cm = (v) => (v * 100).toFixed(2) + "cm";
  const fAfter = bboxOfTris(byMesh.get(2)), rAfter = bboxOfTris(byMesh.get(0));
  console.log(`x-k-pioneer-c rework: ${detail.join(", ")}; total ${origTotal} -> ${total} tris`);
  console.log(`front ${cm(origBBox.get(2).max[2] - origBBox.get(2).min[2])} -> ${cm(fAfter.max[2] - fAfter.min[2])} de ancho (Y cuerpo ~8,0 -> 6,2 cm anclado en 0,08); receiver ${cm(origBBox.get(0).max[2] - origBBox.get(0).min[2])} -> ${cm(rAfter.max[2] - rAfter.min[2])} de ancho; bbox global ${JSON.stringify(w.bounds)}`);
}
