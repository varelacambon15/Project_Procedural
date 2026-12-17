// Mide un sniper_2 del kit: GLB (raw/kit39/sniper_2/sniper_2_ensamblada.glb), manifest del kit y manifest del juego.
// Uso: node tools/medir-sniper-2.mjs [ruta.glb] [ruta manifest juego]
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const glbPath = process.argv[2] || path.join(ROOT, "raw/kit39/sniper_2/sniper_2_ensamblada.glb");
const gameManifest = process.argv[3] || path.join(ROOT, "assets/weapons/manifest.json");

function parseGLB(file) {
  const b = readFileSync(file);
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error("no es GLB");
  let off = 12, json = null, bin = null;
  while (off < b.length) {
    const len = b.readUInt32LE(off), type = b.readUInt32LE(off + 4);
    const chunk = b.subarray(off + 8, off + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(chunk.toString("utf8"));
    else if (type === 0x004e4942) bin = chunk;
    off += 8 + len;
  }
  return { json, bin };
}
const COMP = { 5120: [Int8Array, 1], 5121: [Uint8Array, 1], 5122: [Int16Array, 2], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] };
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function acc(glb, i) {
  const a = glb.json.accessors[i], bv = glb.json.bufferViews[a.bufferView];
  const [Ctor, sz] = COMP[a.componentType], n = NCOMP[a.type];
  const start = (bv.byteOffset || 0) + (a.byteOffset || 0), stride = bv.byteStride || sz * n;
  const out = new Ctor(a.count * n);
  for (let k = 0; k < a.count; k++) {
    const src = new DataView(glb.bin.buffer, glb.bin.byteOffset + start + k * stride, sz * n);
    for (let c = 0; c < n; c++) {
      const o = c * sz;
      out[k * n + c] = a.componentType === 5126 ? src.getFloat32(o, true) : a.componentType === 5123 ? src.getUint16(o, true) : a.componentType === 5125 ? src.getUint32(o, true) : a.componentType === 5122 ? src.getInt16(o, true) : a.componentType === 5121 ? src.getUint8(o) : src.getInt8(o);
    }
  }
  return out;
}
function measure(file) {
  const glb = parseGLB(file);
  const j = glb.json, pieces = {}, anchors = {};
  let totalTris = 0;
  const r4 = (v) => +v.toFixed(4);
  for (const n of j.nodes) {
    const t = n.translation || [0, 0, 0];
    if (n.mesh === undefined) { anchors[n.name] = t.map(r4); continue; }
    const p = j.meshes[n.mesh].primitives[0];
    const pos = acc(glb, p.attributes.POSITION), idx = p.indices !== undefined ? acc(glb, p.indices) : null;
    const vc = pos.length / 3, tris = (idx ? idx.length : vc) / 3;
    const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
    let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9, mnz = 1e9, mxz = -1e9;
    for (let i = 0; i < vc; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      mnx = Math.min(mnx, x); mxx = Math.max(mxx, x); mny = Math.min(mny, y); mxy = Math.max(mxy, y); mnz = Math.min(mnz, z); mxz = Math.max(mxz, z);
    }
    const mat = j.materials[p.material];
    const col = mat.pbrMetallicRoughness?.baseColorFactor?.slice(0, 3).map(r4);
    pieces[n.name] = {
      triangulos: Math.round(tris), material: mat.name, color: col,
      posicion_en_arma: t.map(r4),
      bbox_local_min: [r4(mnx), r4(mny), r4(mnz)], bbox_local_max: [r4(mxx), r4(mxy), r4(mxz)],
      bbox_mundo: { min: [r4(mnx + t[0]), r4(mny + t[1]), r4(mnz + t[2])], max: [r4(mxx + t[0]), r4(mxy + t[1]), r4(mxz + t[2])] },
      tamano: [r4(mxx - mnx), r4(mxy - mny), r4(mxz - mnz)],
    };
    totalTris += tris;
  }
  let min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  for (const p of Object.values(pieces)) for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], p.bbox_mundo.min[i]); max[i] = Math.max(max[i], p.bbox_mundo.max[i]); }
  return { pieces, anchors, totalTris: Math.round(totalTris), bbox: { min: min.map(r4), max: max.map(r4), largo: r4(max[0] - min[0]), alto: r4(max[1] - min[1]), grosor: r4(max[2] - min[2]) } };
}
const m = measure(glbPath);
const rawManifestPath = path.join(path.dirname(glbPath), "manifest.json");
const raw = existsSync(rawManifestPath) ? JSON.parse(readFileSync(rawManifestPath, "utf8")) : null;
const out = { glb: m, manifest: raw ? { largo_m: raw.largo_m, alto_m: raw.alto_m, triangulos_total: raw.triangulos_total, boca_diametro_m: raw.boca_diametro_m, anclas: raw.anclas } : null };
if (existsSync(gameManifest)) {
  const gm = JSON.parse(readFileSync(gameManifest, "utf8"));
  const w = gm.weapons?.find((x) => x.id === "x-sniper-2");
  if (w) out.juego = { triangles: w.triangles, bounds: w.bounds, parts: w.parts?.map((p) => ({ role: p.role, from: p.from?.id ?? p.from, tris: p.triangles ?? undefined })), joints: w.joints, anchors: w.anchors, profile: w.profile ? "sí" : "no" };
}
console.log(JSON.stringify(out, null, 1));
