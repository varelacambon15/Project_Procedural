// Quita de las 10 ópticas del kit la pieza de color plana que dibuja la retícula dentro del modelo
// (material M_PCL_Flat_Red.Brick / M_PCL_Flat_Blue.Cerulean: punto, aro+punto, chevron o cruz).
// tools/strip-reticles.mjs solo quitó micro-piezas (≤9 mm, <0,4 mm de grosor); estas son mayores y quedaban
// visibles a la vez que la retícula SVG que dibuja el juego (doble retícula). Deja el resto del GLB intacto:
// solo desengancha el nodo/malla/material de la retícula (los accessors y el BIN no se tocan).
// Guarda copia del original en raw/opticas_originales/ si no existe. Uso: node tools/strip-reticle-decor.mjs
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
const manifestPath = join(root, "assets/weapons/manifest.json");
const backupDir = join(root, "raw/opticas_originales");
const glbPath = (file) => join(root, "assets/weapons", file);

const TARGETS = [
  "k-att-reddot-east", "k-att-reddot-west",
  "k-att-reflex-east", "k-att-reflex-west",
  "k-att-holographic-east", "k-att-holographic-west",
  "k-att-magnified-east", "k-att-magnified-west",
  "k-att-scope-east", "k-att-scope-west",
];
const DECO_MAT = /^M_PCL_Flat_(Red\.Brick|Blue\.Cerulean)$/;

const GLTF_MAGIC = 0x46546c67, CHUNK_JSON = 0x4e4f534a, CHUNK_BIN = 0x004e4942;

function parseGlb(file) {
  const buf = readFileSync(file);
  if (buf.readUInt32LE(0) !== GLTF_MAGIC) throw new Error(`${file}: no es un GLB`);
  let off = 12, json = null, bin = null;
  while (off + 8 <= buf.length) {
    const len = buf.readUInt32LE(off), type = buf.readUInt32LE(off + 4), start = off + 8;
    if (type === CHUNK_JSON) json = JSON.parse(buf.toString("utf8", start, start + len).replace(/\0+$/, ""));
    if (type === CHUNK_BIN) bin = Buffer.from(buf.subarray(start, start + len));
    off = start + len;
  }
  if (!json) throw new Error(`${file}: GLB sin chunk JSON`);
  return { json, bin: bin ?? Buffer.alloc(0) };
}

function writeGlbJson(json, bin, file) {
  let j = Buffer.from(JSON.stringify(json), "utf8");
  const pad = (4 - (j.length % 4)) % 4;
  if (pad) j = Buffer.concat([j, Buffer.alloc(pad, 0x20)]);
  const bPad = (4 - (bin.length % 4)) % 4;
  const b = Buffer.concat([bin, Buffer.alloc(bPad)]);
  const head = Buffer.alloc(12);
  head.writeUInt32LE(GLTF_MAGIC, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + j.length + 8 + b.length, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(j.length, 0); jh.writeUInt32LE(CHUNK_JSON, 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(b.length, 0); bh.writeUInt32LE(CHUNK_BIN, 4);
  writeFileSync(file, Buffer.concat([head, jh, j, bh, b]));
}

/** Nodos alcanzables desde las escenas, con el índice de su malla. */
function reachableNodes(g) {
  const out = [];
  const seen = new Set();
  const walk = (i) => {
    if (seen.has(i)) return;
    seen.add(i);
    const n = g.nodes?.[i];
    if (!n) return;
    out.push({ index: i, node: n });
    for (const c of n.children ?? []) walk(c);
  };
  for (const s of g.scenes ?? []) for (const i of s.nodes ?? []) walk(i);
  return out;
}

function usedMaterials(g) {
  const names = [];
  for (const { node } of reachableNodes(g)) {
    if (node.mesh == null) continue;
    for (const p of g.meshes?.[node.mesh]?.primitives ?? []) {
      const m = g.materials?.[p.material];
      if (m) names.push(m.name ?? `mat${p.material}`);
    }
  }
  return names;
}

const man = JSON.parse(readFileSync(manifestPath, "utf8"));
mkdirSync(backupDir, { recursive: true });

const reports = [];
for (const id of TARGETS) {
  const entry = (man.kit ?? []).find((k) => k.id === id);
  if (!entry?.file) throw new Error(`manifest sin ${id}`);
  const file = glbPath(entry.file);
  if (!existsSync(file)) throw new Error(`falta ${file}`);
  const backup = join(backupDir, `${id}.glb`);
  if (!existsSync(backup)) copyFileSync(file, backup);

  const g = parseGlb(file);
  const json = g.json;
  const before = usedMaterials(json);
  const decoMat = (json.materials ?? []).map((m, i) => (DECO_MAT.test(m.name ?? "") ? i : -1)).filter((i) => i >= 0);
  if (!decoMat.length) { console.log(`${id}: sin pieza de retícula de color (¿ya limpiado?)`); reports.push({ id, removed: 0 }); continue; }
  if (decoMat.length !== 1) throw new Error(`${id}: ${decoMat.length} materiales de retícula`);
  const matIx = decoMat[0];

  const removeNodes = reachableNodes(json).filter(({ node }) => node.mesh != null && (json.meshes[node.mesh]?.primitives ?? []).some((p) => p.material === matIx));
  if (removeNodes.length !== 1) throw new Error(`${id}: ${removeNodes.length} nodos con la retícula`);
  const remNodeIx = removeNodes[0].index, remMeshIx = removeNodes[0].node.mesh;
  const meshUsers = (json.nodes ?? []).filter((n) => n.mesh === remMeshIx).length;
  if (meshUsers !== 1) throw new Error(`${id}: la malla de retícula la usan ${meshUsers} nodos`);
  const meshPrims = json.meshes[remMeshIx].primitives ?? [];
  if (meshPrims.length !== 1) throw new Error(`${id}: malla de retícula con ${meshPrims.length} primitivas`);

  // Comprobación: solo se quita el material de color; lente y cuerpo siguen.
  const beforeNodes = reachableNodes(json).length;
  const remMaterials = new Set([matIx]);
  const matMap = new Map(); let nm = 0;
  json.materials.forEach((_, i) => { if (!remMaterials.has(i)) matMap.set(i, nm++); });
  json.materials = json.materials.filter((_, i) => !remMaterials.has(i));
  (json.meshes ?? []).forEach((m, mi) => { for (const p of m.primitives ?? []) if (p.material != null) {
    if (remMaterials.has(p.material)) {
      if (mi !== remMeshIx) throw new Error(`${id}: material de retícula compartido con otra malla`);
      continue;
    }
    p.material = matMap.get(p.material);
  } });

  const remMeshes = new Set([remMeshIx]);
  const meshMap = new Map(); let nme = 0;
  json.meshes.forEach((_, i) => { if (!remMeshes.has(i)) meshMap.set(i, nme++); });
  json.meshes = json.meshes.filter((_, i) => !remMeshes.has(i));

  // Un solo remapeo old->new (antes de filtrar): nodos, hijos y escenas.
  const remNodes = new Set([remNodeIx]);
  for (const n of json.nodes ?? []) {
    if (n.mesh != null && !remMeshes.has(n.mesh)) n.mesh = meshMap.get(n.mesh);
    if (n.children?.some((c) => remNodes.has(c))) throw new Error(`${id}: nodo hijo de la retícula`);
    if (n.children) n.children = n.children.map((c) => c - (c > remNodeIx ? 1 : 0));
  }
  json.nodes = json.nodes.filter((_, i) => !remNodes.has(i));
  for (const s of json.scenes ?? []) s.nodes = (s.nodes ?? []).filter((i) => !remNodes.has(i)).map((i) => (i > remNodeIx ? i - 1 : i));

  writeGlbJson(json, g.bin, file);

  const after = parseGlb(file);
  const afterMats = usedMaterials(after.json);
  const ok =
    reachableNodes(after.json).length === beforeNodes - 1 &&
    afterMats.length === before.length - 1 &&
    !afterMats.some((n) => DECO_MAT.test(n)) &&
    afterMats.some((n) => /lens/i.test(n));
  if (!ok) throw new Error(`${id}: verificación fallida (${before.join(",")} -> ${afterMats.join(",")})`);
  reports.push({ id, removed: 1, before: before.join(","), after: afterMats.join(",") });
  console.log(`${id}: OK (retícula de color fuera; ${afterMats.join(", ")})`);
}
console.log(`Listo: ${reports.filter((r) => r.removed).length}/${TARGETS.length} ópticas limpiadas.`);
