// Mide un arma kit39 (raw o juego): GLB ensamblado + manifest.
// Uso: node tools/medir-kit39.mjs <raw/pack5/SR410/SR410_ensamblada.glb> <raw/pack5/SR410/manifest.json> [idManifiestoJuego]
// También acepta: node tools/medir-kit39.mjs --juego <id>  (mide assets/weapons/manifest.json + GLB del juego)
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
function parseGLB(buf) {
  let off = 12, json = null, bin = null;
  const len = buf.readUInt32LE(8);
  while (off < len) {
    const clen = buf.readUInt32LE(off), ctype = buf.readUInt32LE(off + 4);
    const data = buf.subarray(off + 8, off + 8 + clen);
    if (ctype === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(data));
    else if (ctype === 0x004e4942) bin = data;
    off += 8 + clen;
  }
  return { json, bin };
}
const COMP = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array };
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function acc(json, bin, i) {
  const a = json.accessors[i], bv = json.bufferViews[a.bufferView], Arr = COMP[a.componentType], n = NC[a.type];
  const src = new Arr(bin.buffer, bin.byteOffset + (bv.byteOffset || 0) + (a.byteOffset || 0), a.count * n);
  return Array.from(src);
}
function measureGLB(file) {
  const { json, bin } = parseGLB(readFileSync(file));
  const out = { nodes: json.nodes.map((n) => n.name), bounds: null, pieces: [] };
  let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const [mi, m] of json.meshes.entries()) {
    const nd = json.nodes.find((n) => n.mesh === mi), t = nd?.translation ?? [0, 0, 0];
    const prim = m.primitives[0];
    const pos = acc(json, bin, prim.attributes.POSITION);
    const idx = prim.indices !== undefined ? acc(json, bin, prim.indices) : Array.from({ length: pos.length / 3 }, (_, i) => i);
    const pmn = [Infinity, Infinity, Infinity], pmx = [-Infinity, -Infinity, -Infinity];
    for (let k = 0; k < idx.length; k++) { const i = idx[k] * 3; for (let c = 0; c < 3; c++) { const v = pos[i + c] + t[c]; if (v < pmn[c]) pmn[c] = v; if (v > pmx[c]) pmx[c] = v; if (v < mn[c]) mn[c] = v; if (v > mx[c]) mx[c] = v; } }
    const mats = [].concat(prim.material !== undefined ? json.materials[prim.material] : []).map((x) => x.name);
    out.pieces.push({ name: m.name || nd?.name || `mesh${mi}`, tris: idx.length / 3, bbox: [pmn, pmx], mats });
  }
  out.bounds = [mn, mx];
  out.anchors = Object.fromEntries(json.nodes.filter((n) => n.mesh === undefined).map((n) => [n.name, n.translation?.map((v) => +v.toFixed(4))]));
  return out;
}
const fmt = (v) => v.map((x) => +x.toFixed(4));
const r4 = (x) => +x.toFixed(4);
if (process.argv[2] === "--juego") {
  const id = process.argv[3];
  const man = JSON.parse(readFileSync(path.join(ROOT, "assets/weapons/manifest.json"), "utf8"));
  const e = man.weapons.find((w) => w.id === id);
  const g = measureGLB(path.join(ROOT, "assets/weapons", e.file));
  console.log(`JUEGO ${id}: tris=${e.triangles} bounds=${JSON.stringify(e.bounds)}`);
  for (const [k, b] of Object.entries(e.partBounds ?? {})) console.log(`  manifest ${k}: min=${JSON.stringify(fmt(b.min))} max=${JSON.stringify(fmt(b.max))} size=${JSON.stringify(fmt(b.max.map((v, i) => v - b.min[i])))}`);
  console.log("  joints:", JSON.stringify(e.joints));
  console.log("  anchors:", JSON.stringify(e.anchors));
  console.log("  noGrip:", e.noGrip, "noStock:", e.noStock, "modular:", e.modular, "label:", e.label);
  for (const p of g.pieces) console.log(`  glb ${p.name}: tris=${p.tris} bbox=${JSON.stringify(p.bbox.map(fmt))} mats=${p.mats.join(",")}`);
  console.log("  glb total tris:", g.pieces.reduce((s, p) => s + p.tris, 0), "bounds:", JSON.stringify(g.bounds.map(fmt)));
  console.log("  glb nodos:", g.nodes.join(","));
} else {
  const [glbFile, manFile] = process.argv.slice(2);
  const g = measureGLB(glbFile);
  const man = JSON.parse(readFileSync(manFile, "utf8"));
  console.log(`RAW ${man.nombre}: manifiesto tris=${man.triangulos_total} largo_m=${man.largo_m} alto_m=${man.alto_m}`);
  console.log("  bounds glb:", JSON.stringify(g.bounds.map(fmt)), "size:", JSON.stringify(fmt(g.bounds[1].map((v, i) => v - g.bounds[0][i]))));
  for (const p of g.pieces) {
    const mp = man.piezas[p.name] ?? {};
    console.log(`  ${p.name}: tris=${p.tris}(man ${mp.triangulos}) bbox=${JSON.stringify(p.bbox.map(fmt))} size=${JSON.stringify(fmt(p.bbox[1].map((v, i) => v - p.bbox[0][i])))} mats=${p.mats.join(",")}`);
  }
  console.log("  anclas:", JSON.stringify(man.anclas));
  console.log("  glb anclas:", JSON.stringify(g.anchors));
  console.log("  piezas:", Object.keys(man.piezas).join(","), "| ausentes:", JSON.stringify(man.piezas_ausentes));
}

