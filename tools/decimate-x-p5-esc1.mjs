// Decimación del GLB de juego de x-p5-esc1 (estilo Barrett/AA-12, sin forzar build-assets).
// El conversor infla la fuente (raw/pack5/ESC1, 5682 tris) a 13124 con la subdivisión AO (tope 3x/malla).
// Aquí se reduce el GLB ya convertido con SimplifyModifier (three, ya instalado), conservando piezas,
// materiales, COLOR_0 (AO horneado), bbox por pieza (deriva <=2 mm) y la entrada del manifest salvo
// triangles/bounds/partBounds, que se recalculan del GLB resultante. No toca la fuente raw/pack5.
// Uso: node tools/decimate-x-p5-esc1.mjs
import { readFileSync, writeFileSync } from "node:fs";
import * as THREE from "three";
globalThis.THREE = THREE; // SimplifyModifier (r160) referencia el global THREE
const { SimplifyModifier } = await import("three/addons/modifiers/SimplifyModifier.js");
const { mergeVertices } = await import("three/addons/utils/BufferGeometryUtils.js");

const GLB = "assets/weapons/kit39/x-p5-esc1.glb";
const MANIFEST = "assets/weapons/manifest.json";
const ID = "x-p5-esc1";
const TARGETS = { front: 1350, grip: 360, receiver: 1500, stock: 1190 }; // tris por pieza (total 4400)
const MAX_DRIFT = 0.002; // m

function readGLB(path) {
  const b = readFileSync(path);
  const jlen = b.readUInt32LE(12);
  const json = JSON.parse(b.toString("utf8", 20, 20 + jlen));
  const binAt = 20 + jlen;
  const blen = b.readUInt32LE(binAt + 4);
  return { json, bin: b.subarray(binAt + 8, binAt + 8 + blen) };
}
function accData(json, bin, ai) {
  const a = json.accessors[ai], bv = json.bufferViews[a.bufferView];
  const Ctor = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array }[a.componentType];
  const n = { SCALAR: 1, VEC3: 3 }[a.type];
  return new Ctor(bin.buffer, bin.byteOffset + bv.byteOffset + (a.byteOffset || 0), a.count * n);
}
const trisOf = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
function drift(a, b) {
  return Math.max(Math.abs(a.min.x - b.min.x), Math.abs(a.min.y - b.min.y), Math.abs(a.min.z - b.min.z),
    Math.abs(a.max.x - b.max.x), Math.abs(a.max.y - b.max.y), Math.abs(a.max.z - b.max.z));
}
function simplifyTo(g, target) {
  const welded = mergeVertices(g, 1e-4);
  const verts = welded.attributes.position.count;
  welded.computeBoundingBox();
  const origBox = welded.boundingBox.clone();
  let lo = 0, hi = verts - 4, best = welded;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const s = new SimplifyModifier().modify(welded.clone(), mid);
    if (trisOf(s) <= target) { best = s; hi = mid - 1; } else lo = mid + 1;
  }
  // Si la deriva de bbox supera el tope, se retrocede la eliminación (menos detalle perdido, bbox sano).
  let remove = Math.max(0, verts - (best.attributes.position.count || verts));
  for (let k = 0; k < 12; k++) {
    best.computeBoundingBox();
    if (drift(origBox, best.boundingBox) <= MAX_DRIFT || remove === 0) break;
    remove = Math.floor(remove * 0.88);
    best = new SimplifyModifier().modify(welded.clone(), remove);
  }
  best.computeBoundingBox();
  return { geo: best, drift: drift(origBox, best.boundingBox) };
}

const { json, bin } = readGLB(GLB);
const roleOfMesh = json.meshes.map((m, i) => json.nodes.find((n) => n.mesh === i)?.name || m.name);
const parts = [];
let total = 0;
json.meshes.forEach((m, mi) => {
  const role = roleOfMesh[mi];
  const p = m.primitives[0];
  const g = new THREE.BufferGeometry();
  for (const [attr, key] of [["POSITION", "position"], ["NORMAL", "normal"], ["COLOR_0", "color"]])
    if (p.attributes[attr] !== undefined) g.setAttribute(key, new THREE.BufferAttribute(accData(json, bin, p.attributes[attr]), 3));
  if (p.indices !== undefined) g.setIndex(new THREE.BufferAttribute(accData(json, bin, p.indices), 1));
  const before = trisOf(g);
  const { geo, drift: d } = simplifyTo(g, TARGETS[role] ?? Math.round(before / 3));
  const t = trisOf(geo);
  total += t;
  console.log(`${role}: ${before} -> ${t} tris, deriva bbox ${(d * 1000).toFixed(2)} mm`);
  if (!Number.isFinite(t) || t <= 0) throw new Error(`pieza ${role} sin triángulos válidos`);
  parts.push({ role, geo, material: p.material });
});
if (total >= 6000) throw new Error(`total ${total} no baja de 6000`);

// Reescritura del GLB: mismos nodos/materiales/escena; buffers nuevos (indexado, FLOAT).
const chunks = [], views = [], accessors = [];
let byteLen = 0;
const pushView = (arr, type, compType) => {
  while (byteLen % 4) chunks.push(Buffer.from([0])), byteLen++;
  const buf = Buffer.from(new arr.constructor(arr).buffer, new arr.constructor(arr).byteOffset, arr.byteLength);
  const view = views.length;
  chunks.push(buf); views.push({ buffer: 0, byteOffset: byteLen, byteLength: buf.byteLength });
  byteLen += buf.byteLength;
  const n = { SCALAR: 1, VEC3: 3 }[type];
  const acc = { bufferView: view, componentType: compType, count: arr.length / n, type };
  if (type === "VEC3") {
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < arr.length; i += 3) for (let k = 0; k < 3; k++) { const v = arr[i + k]; if (v < mn[k]) mn[k] = v; if (v > mx[k]) mx[k] = v; }
    acc.min = mn; acc.max = mx;
  }
  accessors.push(acc);
  return accessors.length - 1;
};
const round4 = (a) => a.map((v) => +v.toFixed(4));
const partBounds = {}, allMin = [Infinity, Infinity, Infinity], allMax = [-Infinity, -Infinity, -Infinity];
const outMeshes = json.meshes.map((m, mi) => {
  const part = parts.find((x) => x.role === roleOfMesh[mi]);
  const g = part.geo, prim = { material: part.material, attributes: {} };
  prim.attributes.POSITION = pushView(g.attributes.position.array, "VEC3", 5126);
  if (g.attributes.normal) prim.attributes.NORMAL = pushView(g.attributes.normal.array, "VEC3", 5126);
  if (g.attributes.color) prim.attributes.COLOR_0 = pushView(g.attributes.color.array, "VEC3", 5126);
  const idx = g.index.array;
  prim.indices = pushView(idx instanceof Uint32Array ? idx : new Uint16Array(idx), "SCALAR", idx instanceof Uint32Array ? 5125 : 5123);
  const b = g.boundingBox;
  partBounds[part.role] = { min: round4(b.min.toArray()), max: round4(b.max.toArray()) };
  for (let k = 0; k < 3; k++) { allMin[k] = Math.min(allMin[k], b.min.toArray()[k]); allMax[k] = Math.max(allMax[k], b.max.toArray()[k]); }
  return { name: m.name, primitives: [prim] };
});
const binBuf = Buffer.concat(chunks);
const out = { ...json, buffers: [{ byteLength: binBuf.byteLength }], bufferViews: views, accessors, meshes: outMeshes };
let js = Buffer.from(JSON.stringify(out), "utf8");
while (js.length % 4) js = Buffer.concat([js, Buffer.from(" ")]);
const binPad = Buffer.concat([binBuf, Buffer.alloc((4 - (binBuf.length % 4)) % 4)]);
const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + binPad.length, 8);
const jhead = Buffer.alloc(8); jhead.writeUInt32LE(js.length, 0); jhead.writeUInt32LE(0x4e4f534a, 4);
const bhead = Buffer.alloc(8); bhead.writeUInt32LE(binPad.length, 0); bhead.writeUInt32LE(0x004e4942, 4);
writeFileSync(GLB, Buffer.concat([head, jhead, js, bhead, binPad]));
console.log(`GLB reescrito: ${total} tris`);

// Manifest: solo triangles/bounds/partBounds de esta entrada (reemplazo quirúrgico, resto intacto).
let text = readFileSync(MANIFEST, "utf8");
const at = text.indexOf(`"id": "${ID}"`);
if (at < 0) throw new Error("entrada no encontrada en manifest");
const seg = text.slice(at);
if (!/"triangles": \d+/.test(seg)) throw new Error("triangles no encontrado en la entrada");
text = text.slice(0, at) + seg.replace(/"triangles": \d+/, `"triangles": ${total}`);
const replaceBlock = (src, key, value) => {
  const i = src.indexOf(`"${key}":`, src.indexOf(`"id": "${ID}"`));
  if (i < 0) throw new Error(`${key} no encontrado`);
  const open = src.indexOf("{", i);
  let depth = 0, end = open;
  for (; end < src.length; end++) { if (src[end] === "{") depth++; else if (src[end] === "}" && --depth === 0) break; }
  return src.slice(0, i) + `"${key}": ` + value + src.slice(end + 1);
};
const fmtBox = (b, ind) => `{\n${ind} "min": ${JSON.stringify(b.min)},\n${ind} "max": ${JSON.stringify(b.max)}\n${ind.slice(1)}}`;
text = replaceBlock(text, "bounds", fmtBox({ min: round4(allMin), max: round4(allMax) }, "    "));
const pbEntries = Object.entries(partBounds).map(([k, b]) => `    "${k}": ${fmtBox(b, "     ")}`).join(",\n");
text = replaceBlock(text, "partBounds", `{\n${pbEntries}\n   }`);
writeFileSync(MANIFEST, text);
console.log(`manifest ${ID}: triangles=${total}`);
