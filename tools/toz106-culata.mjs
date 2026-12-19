// Relleno de la culata de varilla de TOZ-106 (raw/pack3/TOZ-106), por pasos e idempotente.
// Uso:
//   node tools/toz106-culata.mjs            (aplica el relleno si falta)
//   node tools/toz106-culata.mjs --check    (solo informa, no escribe)
// Escribe: raw/pack3/TOZ-106/TOZ-106_ensamblada.glb, piezas/culata.glb,
//          manifest.json (triángulos) y raw/pack3/catalogo.json (triángulos).
//
// Motivo (auditoría LEV-12 17/12): la culata de TOZ-106 era una varilla (dos barras de
// 64 mm² con 39 mm de aire entre ellas, relleno 0,18) unida a la cantonera; se prestaba a
// otros cajones rústicos (p. ej. x-lev-12) y salía la varilla al aire. Se añade un cuerpo
// macizo de culata (apoyo de mejilla arriba, vientre abajo) que va de la cara de unión
// (x=0, sección 38x39,4 mm) hasta el interior de la cantonera (x=-0,308, la sección exacta
// de la cantonera ahí): silueta continua, misma pieza, mismo material, +28 tris.
// Convenciones kit39: metros, +X boca, +Y arriba, +Z grosor; un material liso por pieza;
// normales suavizadas solo entre caras con ángulo < 32° (aristas vivas por encima);
// mallas sin indexar topológicamente (índices secuenciales).
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RAW_DIR = path.join(ROOT, "raw/pack3/TOZ-106");
const RAW_GLB = path.join(RAW_DIR, "TOZ-106_ensamblada.glb");
const RAW_MANIFEST = path.join(RAW_DIR, "manifest.json");
const RAW_PIEZA = path.join(RAW_DIR, "piezas/culata.glb");
const RAW_CATALOGO = path.join(ROOT, "raw/pack3/catalogo.json");
const PIEZAS = ["cuerpo", "culata", "guardamanos_canon", "empunadura", "cargador"];
const TRIS_ESPERADOS = 645; // culata original
const TRIS_NUEVOS = 28; // relleno: 8 caras laterales x2 + 2 tapas octogonales x6

// ---------------- lectura / escritura GLB ----------------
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
/** Piezas con triángulos en coordenadas locales (posición y normales por triángulo). */
function readPieces(file) {
  const { json, bin } = parseGLB(file);
  const out = new Map(), nodeInfo = new Map();
  for (const n of json.nodes) {
    if (n.mesh === undefined) continue;
    const prim = json.meshes[n.mesh].primitives[0];
    const pos = accessor(json, bin, prim.attributes.POSITION);
    const nor = accessor(json, bin, prim.attributes.NORMAL);
    const idx = prim.indices !== undefined ? accessor(json, bin, prim.indices) : null;
    const nt = (idx ? idx.length : pos.length / 3) / 3;
    const P = new Float32Array(nt * 9), N = new Float32Array(nt * 9);
    for (let k = 0; k < nt * 3; k++) {
      const vi = idx ? idx[k] : k;
      for (let a = 0; a < 3; a++) { P[k * 3 + a] = pos[vi * 3 + a]; N[k * 3 + a] = nor[vi * 3 + a]; }
    }
    out.set(n.name, { pos: P, nor: N, material: json.materials[prim.material].name, tris: nt });
    nodeInfo.set(n.name, { translation: n.translation ? [...n.translation] : null });
  }
  return { json, pieces: out, nodeInfo };
}
function trisFromArr(pos, nor) {
  const list = [];
  for (let t = 0; t < pos.length / 9; t++) list.push({ p: [0, 1, 2].map((k) => [pos[t * 9 + k * 3], pos[t * 9 + k * 3 + 1], pos[t * 9 + k * 3 + 2]]), n: nor ? [0, 1, 2].map((k) => [nor[t * 9 + k * 3], nor[t * 9 + k * 3 + 1], nor[t * 9 + k * 3 + 2]]) : null });
  return list;
}
function skinNormals(tris, thresholdDeg = 32) {
  const cosT = Math.cos((thresholdDeg * Math.PI) / 180);
  const faces = tris.map((t) => {
    const [a, b, c] = t.p;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const L = Math.hypot(n[0], n[1], n[2]) || 1;
    return { t, n: [n[0] / L, n[1] / L, n[2] / L], area: L / 2 };
  });
  const key = (p) => `${Math.round(p[0] * 1e5)},${Math.round(p[1] * 1e5)},${Math.round(p[2] * 1e5)}`;
  const weld = new Map();
  faces.forEach((f, fi) => f.t.p.forEach((p) => { const k = key(p); if (!weld.has(k)) weld.set(k, { inc: [] }); weld.get(k).inc.push(fi); }));
  const P = new Float32Array(faces.length * 9), N = new Float32Array(faces.length * 9);
  faces.forEach((f, fi) => {
    f.t.p.forEach((p, k) => {
      P.set(p, fi * 9 + k * 3);
      const w = weld.get(key(p));
      let nx = 0, ny = 0, nz = 0;
      for (const fj of w.inc) { const g = faces[fj]; if (g.n[0] * f.n[0] + g.n[1] * f.n[1] + g.n[2] * f.n[2] >= cosT) { nx += g.n[0] * g.area; ny += g.n[1] * g.area; nz += g.n[2] * g.area; } }
      const L = Math.hypot(nx, ny, nz) || 1;
      N.set([nx / L, ny / L, nz / L], fi * 9 + k * 3);
    });
  });
  return { P, N };
}
/** Sanity: sin triángulos degenerados y normales alineadas con su cara (producto > 0,5). */
function pieceArrays(tris) {
  const { P, N } = skinNormals(tris);
  for (let t = 0; t < tris.length; t++) {
    const [a, b, c] = tris[t].p;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const fn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const L = Math.hypot(fn[0], fn[1], fn[2]);
    if (L < 1e-14) throw new Error("triángulo degenerado " + t);
    const vn = [N[t * 9], N[t * 9 + 1], N[t * 9 + 2]];
    if ((fn[0] * vn[0] + fn[1] * vn[1] + fn[2] * vn[2]) / L < 0.5) throw new Error("normal invertida en tri " + t);
  }
  return { P, N };
}
function bboxOf(P) {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i += 3) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], P[i + a]); mx[a] = Math.max(mx[a], P[i + a]); }
  const r = (v) => +v.toFixed(4);
  return { min: mn.map(r), max: mx.map(r) };
}
function signedVolume(tris) {
  let V = 0;
  for (const t of tris) { const [a, b, c] = t.p; V += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; }
  return V;
}
function buildGLB(pieceList, materials, nodes, anchors) {
  const chunks = [];
  let offset = 0;
  const json = {
    asset: { generator: "Project_Procedural kit", version: "2.0" },
    scene: 0, scenes: [{ nodes: [] }],
    nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [],
  };
  const addView = (typed, target) => {
    const buf = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
    const pad = (4 - (offset % 4)) % 4;
    if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; }
    const view = { buffer: 0, byteOffset: offset, byteLength: buf.length, target };
    chunks.push(buf); offset += buf.length; json.bufferViews.push(view);
    return json.bufferViews.length - 1;
  };
  const matIndex = new Map();
  for (const m of materials) { matIndex.set(m.name, json.materials.length); json.materials.push(JSON.parse(JSON.stringify(m))); }
  const pieceByIdx = new Map();
  pieceList.forEach((pc, i) => pieceByIdx.set(pc.name, i));
  for (const pc of pieceList) {
    const n = pc.P.length / 3;
    const idx = new Uint32Array(n); for (let i = 0; i < n; i++) idx[i] = i;
    const bb = bboxOf(pc.P);
    const posAcc = json.accessors.length;
    json.accessors.push({ bufferView: addView(pc.P, 34962), componentType: 5126, normalized: false, count: n, type: "VEC3", min: bb.min, max: bb.max });
    const norAcc = json.accessors.length;
    json.accessors.push({ bufferView: addView(pc.N, 34962), componentType: 5126, normalized: false, count: n, type: "VEC3" });
    const idxAcc = json.accessors.length;
    json.accessors.push({ bufferView: addView(idx, 34963), componentType: 5125, normalized: false, count: n, type: "SCALAR", min: [0], max: [n - 1] });
    const mi = matIndex.get(pc.material);
    if (mi === undefined) throw new Error("material desconocido " + pc.material);
    json.meshes.push({ name: pc.name, primitives: [{ attributes: { POSITION: posAcc, NORMAL: norAcc }, indices: idxAcc, mode: 4, material: mi }] });
  }
  for (const nd of nodes) json.nodes.push({ mesh: pieceByIdx.get(nd.name), ...(nd.translation ? { translation: nd.translation } : {}), name: nd.name });
  for (const a of anchors) json.nodes.push({ translation: a.translation, name: a.name });
  json.scenes[0].nodes = json.nodes.map((_, i) => i);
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

// ---------------- primitivas geométricas ----------------
function triP(list, a, b, c) { list.push({ p: [a, b, c] }); }
function cross(a, b, c) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; }
function quadFacing(list, a, b, c, d, n) { const nn = cross(a, b, c); if (nn[0] * n[0] + nn[1] * n[1] + nn[2] * n[2] < 0) { triP(list, a, d, c); triP(list, a, c, b); } else { triP(list, a, b, c); triP(list, a, c, d); } }
function triFacing(list, a, b, c, n) { const nn = cross(a, b, c); if (nn[0] * n[0] + nn[1] * n[1] + nn[2] * n[2] < 0) triP(list, a, c, b); else triP(list, a, b, c); }
/** Rectángulo achaflanado CCW en el plano (u,v): u0..u1, v0..v1, bisel c. */
function chamferRect(u0, u1, v0, v1, c) {
  return [[u0 + c, v0], [u1 - c, v0], [u1, v0 + c], [u1, v1 - c], [u1 - c, v1], [u0 + c, v1], [u0, v1 - c], [u0, v0 + c]];
}

// ---------------- el relleno ----------------
// Sección delantera (cara de unión con el cajón, x=0): y -19..19 mm (la pestaña existente),
// z ±19,7 mm (las barras existentes). Sección trasera (x=-0,308): la sección EXACTA de la
// cantonera ahí (y -110,4..-8,1 mm, z ±19,7 mm), así el cuerpo empalma sin escalón y su tapa
// queda enterrada en la parte maciza de la cantonera. Líneas rectas entre ambas: el lomo
// (apoyo de mejilla) baja 27 mm en 308 mm y el vientre 91 mm (16,6°, el eje de la culata).
const FILL = { xF: 0, xR: -0.308, yF0: -0.019, yF1: 0.019, yR0: -0.1104, yR1: -0.0081, zh: 0.0197, c: 0.002 };
function fillTris() {
  const T = [];
  const { xF, xR, yF0, yF1, yR0, yR1, zh, c } = FILL;
  const front = chamferRect(yF0, yF1, -zh, zh, c); // (y,z) CCW -> normal +x
  const rear = chamferRect(yR0, yR1, -zh, zh, c);
  const F = front.map(([y, z]) => [xF, y, z]);
  const R = rear.map(([y, z]) => [xR, y, z]);
  const n = front.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const dY = front[j][0] - front[i][0], dZ = front[j][1] - front[i][1];
    quadFacing(T, F[i], F[j], R[j], R[i], [0, dZ, -dY]); // normal lateral saliente
  }
  for (let k = 1; k < n - 1; k++) triFacing(T, F[0], F[k], F[k + 1], [1, 0, 0]);
  for (let k = 1; k < n - 1; k++) triFacing(T, R[0], R[k + 1], R[k], [-1, 0, 0]);
  if (T.length !== TRIS_NUEVOS) throw new Error(`relleno: ${T.length} tris, se esperaban ${TRIS_NUEVOS}`);
  return T;
}

// ---------------- manifiestos (solo los números que cambian) ----------------
function findBraceBlock(text, openIdx) {
  let depth = 0;
  for (let i = openIdx; i < text.length; i++) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}") { depth--; if (depth === 0) return { start: openIdx, end: i + 1 }; }
  }
  return null;
}
function blockByKey(text, key) {
  const m = new RegExp(`"${key}"\\s*:\\s*\\{`).exec(text);
  if (!m) return null;
  const open = text.indexOf("{", m.index);
  const b = findBraceBlock(text, open);
  return b ? { ...b, text: text.slice(b.start, b.end), open } : null;
}
function fmtArrayMultiline(arr, propIndent) {
  return `[\n${propIndent} ${arr.join(",\n" + propIndent + " ")}\n${propIndent}]`;
}

function apply(checkOnly) {
  const { json: origJson, pieces, nodeInfo } = readPieces(RAW_GLB);
  const cul = pieces.get("culata");
  if (!cul) throw new Error("nodo culata no está en el GLB");
  if (cul.tris !== TRIS_ESPERADOS && cul.tris !== TRIS_ESPERADOS + TRIS_NUEVOS)
    throw new Error(`culata con ${cul.tris} tris (esperados ${TRIS_ESPERADOS} sin relleno o ${TRIS_ESPERADOS + TRIS_NUEVOS} con él)`);
  const yaEditado = cul.tris === TRIS_ESPERADOS + TRIS_NUEVOS;
  if (checkOnly) {
    console.log(JSON.stringify({ estado: yaEditado ? "relleno ya aplicado" : "pendiente", culata_tris: cul.tris }));
    return null;
  }
  if (yaEditado) { console.log(`TOZ-106: relleno ya aplicado (${cul.tris} tris), nada que hacer.`); return null; }

  const materialDefs = origJson.materials.map((m) => ({ ...m, name: m.name }));
  const oldTris = trisFromArr(cul.pos, cul.nor);
  const newTris = [...oldTris, ...fillTris()];
  const volFill = signedVolume(fillTris()), volAll = signedVolume(newTris);
  if (!(volFill > 0)) throw new Error("relleno: volumen firmado no positivo " + volFill);
  if (!(volAll > 0)) throw new Error("culata: volumen firmado no positivo " + volAll);
  // Normales: las originales se conservan tal cual; solo se suavizan las del relleno (<32°).
  const { P: FP, N: FN } = pieceArrays(fillTris());
  const outP = new Float32Array(oldTris.length * 9 + FP.length);
  const outN = new Float32Array(outP.length);
  outP.set(cul.pos, 0); outN.set(cul.nor, 0);
  outP.set(FP, cul.pos.length); outN.set(FN, cul.nor.length);
  const nueva = { name: "culata", pos: outP, nor: outN, material: cul.material, tris: oldTris.length + TRIS_NUEVOS };

  // GLB ensamblado (se conservan materiales, nodos con su traslación y anclas)
  const result = new Map(pieces);
  result.set("culata", nueva);
  const pieceList = PIEZAS.map((p) => ({ name: p, P: result.get(p).pos, N: result.get(p).nor, material: result.get(p).material }));
  const nodes = PIEZAS.map((p) => ({ name: p, translation: nodeInfo.get(p).translation }));
  const anchors = origJson.nodes.filter((n) => n.mesh === undefined).map((n) => ({ name: n.name, translation: n.translation }));
  writeFileSync(RAW_GLB, buildGLB(pieceList, materialDefs, nodes, anchors));

  // Pieza suelta culata.glb (conservando su traslación/material originales si existía)
  if (existsSync(RAW_PIEZA)) {
    let tr = null, matDef = materialDefs.find((m) => m.name === cul.material);
    try {
      const { json: pj } = parseGLB(RAW_PIEZA);
      const pn = pj.nodes.find((n) => n.mesh !== undefined);
      if (pn) tr = pn.translation ? [...pn.translation] : null;
      const pm = pj.materials?.[pj.meshes[pn.mesh].primitives[0].material];
      if (pm) matDef = pm;
    } catch { /* si no se lee, se escribe con lo propio de la pieza */ }
    writeFileSync(RAW_PIEZA, buildGLB([{ name: "culata", P: outP, N: outN, material: cul.material }], [matDef], [{ name: "culata", ...(tr ? { translation: tr } : {}) }], []));
  }

  // Manifiesto raw: triángulos de la culata y total (el bbox no cambia: el relleno
  // vive dentro del bbox existente y su cara delantera empata con y=0,019).
  let manText = readFileSync(RAW_MANIFEST, "utf8");
  const man = JSON.parse(manText);
  let total = 0;
  for (const p of PIEZAS) total += result.get(p).tris;
  const blk = blockByKey(manText, "culata");
  if (!blk) throw new Error("manifest: bloque culata no encontrado");
  const nb = blk.text.replace(/("triangulos"\s*:\s*)\d+/, (_, a) => a + nueva.tris);
  manText = manText.slice(0, blk.start) + nb + manText.slice(blk.end);
  manText = manText.replace(/("triangulos_total"\s*:\s*)\d+/, (_, a) => a + total);
  writeFileSync(RAW_MANIFEST, manText);

  // Catálogo raw: solo la entrada TOZ-106 y sus triángulos
  let catText = readFileSync(RAW_CATALOGO, "utf8");
  const nm = /"nombre"\s*:\s*"TOZ-106"/.exec(catText);
  if (nm) {
    const open = catText.lastIndexOf("{", nm.index);
    const b = findBraceBlock(catText, open);
    if (b) {
      let blk2 = catText.slice(b.start, b.end);
      const pb = blockByKey(blk2, "culata");
      if (pb) blk2 = blk2.slice(0, pb.start) + pb.text.replace(/("triangulos"\s*:\s*)\d+/, (_, a) => a + nueva.tris) + blk2.slice(pb.end);
      blk2 = blk2.replace(/("triangulos_total"\s*:\s*)\d+/, (_, a) => a + total);
      catText = catText.slice(0, b.start) + blk2 + catText.slice(b.end);
      writeFileSync(RAW_CATALOGO, catText);
    }
  }

  const bb = bboxOf(outP);
  console.log(JSON.stringify({
    culata: { antes: oldTris.length, despues: nueva.tris, volumen_m3: +volAll.toFixed(6) },
    total: { antes: TRIS_ESPERADOS + (total - nueva.tris), despues: total },
    bbox_local_min: bb.min, bbox_local_max: bb.max,
    manifiesto: { triangulos_total: total },
  }, null, 1));
}

const args = process.argv.slice(2);
if (args[0] === "--check") apply(true);
else apply(false);
