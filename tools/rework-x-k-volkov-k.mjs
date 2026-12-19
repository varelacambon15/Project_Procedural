// Rework hibrido de la base x-k-volkov-k (assets/weapons/kit39/x-k-volkov-k.glb), reproducible.
// Uso:
//   node tools/rework-x-k-volkov-k.mjs           (adelgaza en Z y decima el GLB; actualiza su entrada del manifest)
//   node tools/rework-x-k-volkov-k.mjs --medir   (mide GLB y entrada del manifest; no edita)
// Contrato (confirmado en ee3469e): LMG modular kit39, 5 piezas receiver/stock/front/grip/magazine
// (nodos planos sin transformada, 1 primitiva por nodo, materiales cuerpo/culata/guardamanos_canon/
// empunadura/cargador), sockets muzzle/magazine/top/rail y anclas boca/pozo_cargador/rail_superior.
// Fuente: raw/pack19_kermet/juego/volkov-k/volkov-k_ensamblada.glb (7840 tris, SIN trackear: no entra
// en el sparse) convertida por tools/build-assets.mjs, cuya subdivision AO (tope 3x/malla) la lleva a
// 17695 tris reales en el GLB de juego (el manifest declara 7840, los de la fuente). Via (b) sobre el
// GLB curado, estilo Barrett/a-sniper/a-shotgun/u-fusil-a: build-assets exige Chromium y la fuente
// no esta trackeada, asi que rehacerla (a) no es reproducible desde el repo.
// Medidas por planos sobre el GLB (17695 tris; z en cm):
//   receiver: cuerpo principal 4,6-5,0 (x -0,25..-0,05); el bbox 7,6 lo infla una pieza lateral en
//     x 0,005..0,011, y 0,086..0,099, z hasta -0,051 (27 verts: manilla lateral, detalle legitimo).
//     No se adelgaza: bajarlo dejaria el cuerpo en ~4 cm.
//   front: guardamanos 4,3 (x 0,04..0,18) y cano 2,3 (x>=0,30) legitimos; la banda baja
//     (y<0,06, x 0,20..0,43) mide 7,0-7,7: unico exceso del front. Factor en esa banda 0,78
//     (rampas en x e y para no partir aristas): 7,7 -> ~6,0. El cano en la punta (x>0,48)
//     no se toca: socket muzzle (pos x 0,5002, diametro 0,0283) queda como estaba; el tubo en
//     la punta mide 1,6-2,2 cm en z, asi que el diametro del socket ya era mayor que el tubo
//     antes del rework (desajuste previo de contrato, no de este adelgazado).
//   magazine: losa de 16,6 cm en z (silueta XY de cargador curvo, extruida ancha; la familia
//     volkov-30 lleva 2,4 y volkov-u 1,5; referencia sana de LMG x-p2-ls-556: 6,9). Factor
//     0,52 en z: 16,6 -> 8,6 cm (sigue siendo caja de LMG, mas ancha que el cajon, sin disparar).
//   stock 3,7 y grip 2,7: piezas finas legitimas, intactas.
//   Solo Z: largo, alto, perfiles, anclas y sockets (x/y) quedan intactos.
// Decimacion por clustering de vertices por primitiva (celdas CELLS), con ajuste a los planos
// extremos de cada primitiva: el bbox x/y de cada pieza no cambia y el z es el objetivo
// adelgazado (se verifica y aborta si no). Nodos, materiales y COLOR_0 (promediado) se conservan;
// normales planas por cara (low-poly).
// Scope: sin pieza scope en manifest y x-k-volkov-k fuera de tools/sinmiras86.mjs (sin lista por
// ids; depende de raw/sin_miras, ausente): las miras de hierro van fundidas (alza en receiver,
// y hasta 0,1375; poste delantero en front, y hasta 0,1407 en la punta). No se vacia nada.
// Guardia anti-reproceso: si el magazine ya mide <10 cm en z y el total <6000 tris, aborta.
// Escribe solo assets/weapons/kit39/x-k-volkov-k.glb y, de su entrada en el manifest:
// triangles, bounds, partBounds.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GLB = path.join(ROOT, "assets/weapons/kit39/x-k-volkov-k.glb");
const MANIFEST = path.join(ROOT, "assets/weapons/manifest.json");
const ID = "x-k-volkov-k";
const ZC = 0;
const MAG_F = 0.52; // magazine: 16,6 -> 8,6 cm
const FRONT_LOW_F = 0.78; // banda baja del front: 7,7 -> ~6,0 cm
const CELLS = { "receiver#0": 0.0115, "stock#0": 0.010, "front#0": 0.0125, "grip#0": 0.010, "magazine#0": 0.0115 };
const EPS = 1e-6;
const NODES = ["receiver", "stock", "front", "grip", "magazine"];

const ramp = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
function frontFactor(x, y) {
  const fx = ramp(x, 0.15, 0.19) * (1 - ramp(x, 0.44, 0.48));
  const fy = 1 - ramp(y, 0.055, 0.08);
  return 1 - (1 - FRONT_LOW_F) * fx * fy;
}
function zFactor(node, p) {
  if (node === "magazine") return MAG_F;
  if (node === "front") return frontFactor(p[0], p[1]);
  return 1;
}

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
/** Devuelve Map "nodo#prim" -> triangulos {p,n,c}, en el orden de meshes del GLB. */
function readPrimTris(json, bin) {
  const byKey = new Map();
  for (const n of json.nodes) {
    if (n.mesh === undefined) continue;
    json.meshes[n.mesh].primitives.forEach((prim, pi) => {
      const pos = accessor(json, bin, prim.attributes.POSITION);
      const col = prim.attributes.COLOR_0 !== undefined ? accessor(json, bin, prim.attributes.COLOR_0) : null;
      const idx = prim.indices !== undefined ? accessor(json, bin, prim.indices) : null;
      const nt = (idx ? idx.length : pos.length / 3) / 3;
      const tris = [];
      for (let t = 0; t < nt; t++) {
        const p = [], c = [];
        for (let k = 0; k < 3; k++) {
          const vi = idx ? idx[t * 3 + k] : t * 3 + k;
          p.push([pos[vi * 3], pos[vi * 3 + 1], pos[vi * 3 + 2]]);
          c.push(col ? [col[vi * 3], col[vi * 3 + 1], col[vi * 3 + 2]] : [1, 1, 1]);
        }
        tris.push({ p, c });
      }
      byKey.set(`${n.name}#${pi}`, tris);
    });
  }
  return byKey;
}
function triNormal(p) {
  const [a, b, c] = p;
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const L = Math.hypot(n[0], n[1], n[2]);
  return L < 1e-12 ? null : [n[0] / L, n[1] / L, n[2] / L];
}
function writeGLB(origJson, byKey) {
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
  for (const node of origJson.nodes) {
    if (node.mesh === undefined) continue;
    const mesh = origJson.meshes[node.mesh];
    const prims = mesh.primitives.map((mp, pi) => {
      const tris = byKey.get(`${node.name}#${pi}`);
      const nv = tris.length * 3;
      const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3);
      const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
      tris.forEach((t, ti) => {
        const n = triNormal(t.p);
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
      return { attributes: { POSITION: posAcc, NORMAL: norAcc, COLOR_0: colAcc }, indices: idxAcc, material: mp.material };
    });
    json.meshes.push({ name: mesh.name, primitives: prims });
  }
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

// ---------------- rework ----------------
function thinZ(node, tris) {
  for (const t of tris) for (const p of t.p) p[2] = ZC + (p[2] - ZC) * zFactor(node, p);
  return tris;
}
function clusterPiece(trisIn, cell) {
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
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const V of verts) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], V.p[a]); mx[a] = Math.max(mx[a], V.p[a]); }
  const cells = new Map();
  verts.forEach((V, vi) => {
    const key = V.p.map((v) => Math.floor(v / cell)).join(",");
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(vi);
  });
  const rep = new Array(verts.length);
  for (const members of cells.values()) {
    const c = [0, 0, 0], col = [0, 0, 0];
    for (const vi of members) { for (let a = 0; a < 3; a++) { c[a] += verts[vi].p[a]; col[a] += verts[vi].c[a]; } }
    for (let a = 0; a < 3; a++) { c[a] /= members.length; col[a] /= members.length; }
    for (let a = 0; a < 3; a++) {
      if (members.some((vi) => Math.abs(verts[vi].p[a] - mn[a]) < EPS)) c[a] = mn[a];
      if (members.some((vi) => Math.abs(verts[vi].p[a] - mx[a]) < EPS)) c[a] = mx[a];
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
function nodeBBox(byKey, nodeName) {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const [k, tris] of byKey) {
    if (!k.startsWith(nodeName + "#")) continue;
    const b = bboxOfTris(tris);
    for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], b.min[a]); mx[a] = Math.max(mx[a], b.max[a]); }
  }
  return { min: mn, max: mx };
}
function totalOf(byKey) { return [...byKey.values()].reduce((s, t) => s + t.length, 0); }

function measure() {
  const { json, bin } = parseGLB(GLB);
  const byKey = readPrimTris(json, bin);
  const out = { prims: {}, nodes: (json.nodes || []).map((n) => n.name), materials: (json.materials || []).map((m) => m.name) };
  for (const [k, tris] of byKey) out.prims[k] = { tris: tris.length, bbox: bboxR4(bboxOfTris(tris)) };
  out.glbTotal = totalOf(byKey);
  for (const name of NODES) out[name + "BBox"] = bboxR4(nodeBBox(byKey, name));
  const man = JSON.parse(readFileSync(MANIFEST, "utf8"));
  const w = man.weapons.find((x) => x.id === ID);
  if (w) out.manifest = { triangles: w.triangles, file: w.file, type: w.type, parts: w.parts, sockets: w.sockets, bounds: w.bounds, partBounds: w.partBounds, approved: w.approved };
  return out;
}

if (process.argv[1] && process.argv[1].endsWith("rework-x-k-volkov-k.mjs")) {
  if (process.argv[2] === "--medir") {
    console.log(JSON.stringify(measure(), null, 1));
  } else {
    const { json, bin } = parseGLB(GLB);
    const byKey = readPrimTris(json, bin);
    const origTotal = totalOf(byKey);
    const origBBox = Object.fromEntries([...byKey.keys()].map((k) => [k, bboxR4(bboxOfTris(byKey.get(k)))]));
    const magB0 = bboxOfTris(byKey.get("magazine#0"));
    if ((magB0.max[2] - magB0.min[2]) < 0.10 && origTotal < 6000) throw new Error("GLB ya reprocesado (magazine y tris); aborta para no adelgazar dos veces");
    const detail = [];
    for (const [k, tris] of byKey) {
      const node = k.split("#")[0];
      const before = tris.length;
      thinZ(node, tris);
      const thinned = bboxR4(bboxOfTris(tris));
      byKey.set(k, clusterPiece(tris, CELLS[k]));
      detail.push(`${k} ${before}->${byKey.get(k).length}`);
      const after = bboxR4(bboxOfTris(byKey.get(k)));
      if (Math.abs(after.min[0] - origBBox[k].min[0]) > 1e-4 || Math.abs(after.max[0] - origBBox[k].max[0]) > 1e-4) throw new Error(`bbox X cambiado en ${k}`);
      if (Math.abs(after.min[1] - origBBox[k].min[1]) > 1e-4 || Math.abs(after.max[1] - origBBox[k].max[1]) > 1e-4) throw new Error(`bbox Y cambiado en ${k}`);
      if (Math.abs(after.min[2] - thinned.min[2]) > 1e-4 || Math.abs(after.max[2] - thinned.max[2]) > 1e-4) throw new Error(`bbox Z distinto del objetivo adelgazado en ${k}: ${JSON.stringify(thinned)} -> ${JSON.stringify(after)}`);
    }
    const total = totalOf(byKey);
    if (total >= 6000) throw new Error(`total ${total} >= 6000: subir celdas CELLS antes de escribir`);
    // Manifest: solo triangles/bounds/partBounds de x-k-volkov-k. El fichero es CRLF + JSON(…,1): se conserva el formato.
    const manText = readFileSync(MANIFEST, "utf8");
    const man = JSON.parse(manText);
    const w = man.weapons.find((x) => x.id === ID);
    if (!w) throw new Error("manifest sin " + ID);
    const partB = Object.fromEntries(NODES.map((name) => [name, bboxR4(nodeBBox(byKey, name))]));
    const gMin = [0, 1, 2].map((a) => Math.min(...NODES.map((name) => partB[name].min[a])));
    const gMax = [0, 1, 2].map((a) => Math.max(...NODES.map((name) => partB[name].max[a])));
    w.triangles = total;
    w.bounds = { min: gMin, max: gMax };
    for (const name of NODES) w.partBounds[name] = partB[name];
    const outMan = JSON.stringify(man, null, 1).replace(/\n/g, "\r\n");
    writeFileSync(GLB, writeGLB(json, byKey));
    writeFileSync(MANIFEST, outMan);
    console.log(`x-k-volkov-k rework: ${detail.join(", ")}; total ${origTotal} -> ${total} tris`);
    console.log(`bounds ${JSON.stringify(w.bounds)}`);
    for (const name of NODES) console.log(`${name} ${JSON.stringify(partB[name])}`);
  }
}
