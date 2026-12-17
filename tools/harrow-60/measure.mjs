// Mide la fuente HARROW-60, el GLB convertido y la entrada del manifest del juego.
// Uso: node tools/harrow-60/measure.mjs <fuente.glb> [convertido.glb] [manifest.json] [id=x-k-harrow-60]
// Sin dependencias (Node puro). Imprime un resumen legible y, con --json, un JSON con los campos clave.
import { readFileSync } from "node:fs";

const [srcFile, glbFile, manFile, idArg] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const ID = idArg || "x-k-harrow-60";
const JSON_OUT = process.argv.includes("--json");

const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const ctors = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };

function readGlb(file) {
  const buf = readFileSync(file);
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
  const bin = buf.subarray(20 + jsonLen + 8);
  const acc = (i) => {
    const a = json.accessors[i], bv = json.bufferViews[a.bufferView];
    const off = (bv.byteOffset || 0) + (a.byteOffset || 0);
    const T = ctors[a.componentType], n = a.count * comps[a.type];
    return new T(bin.buffer.slice(bin.byteOffset + off, bin.byteOffset + off + n * T.BYTES_PER_ELEMENT));
  };
  const round = (v) => +v.toFixed(4);
  const sizeOf = (mn, mx) => mn.map((v, i) => round(mx[i] - v));
  const meshes = [], anchors = {}, materials = new Set();
  const bmin = [1e9, 1e9, 1e9], bmax = [-1e9, -1e9, -1e9];
  let totalTris = 0;
  for (const node of json.nodes) {
    if (node.mesh === undefined) {
      if (node.translation) anchors[node.name] = node.translation.map(round);
      continue;
    }
    const prim = json.meshes[node.mesh].primitives[0];
    const pos = acc(prim.attributes.POSITION), idx = prim.indices !== undefined ? acc(prim.indices) : null;
    const tris = (idx ? idx.length : pos.length / 3) / 3;
    const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], pos[i + k]); mx[k] = Math.max(mx[k], pos[i + k]); }
    for (let k = 0; k < 3; k++) { bmin[k] = Math.min(bmin[k], mn[k]); bmax[k] = Math.max(bmax[k], mx[k]); }
    if (prim.material !== undefined) materials.add(json.materials[prim.material].name);
    totalTris += tris;
    meshes.push({ name: node.name, tris, min: mn.map(round), max: mx.map(round), size: sizeOf(mn, mx) });
  }
  return { file, totalTris, bounds: { min: bmin.map(round), max: bmax.map(round), size: sizeOf(bmin, bmax) }, meshes, anchors, materials: [...materials] };
}

const out = {};
if (srcFile) {
  const s = readGlb(srcFile);
  out.source = s;
  if (!JSON_OUT) {
    console.log(`FUENTE ${srcFile}: ${s.totalTris} tris; L ${s.bounds.size[0]} H ${s.bounds.size[1]} T ${s.bounds.size[2]} m; materiales ${s.materials.join(",")}`);
    for (const x of s.meshes) console.log(`  ${x.name.padEnd(18)} tris ${String(x.tris).padStart(4)}  min ${JSON.stringify(x.min)} max ${JSON.stringify(x.max)} size ${JSON.stringify(x.size)}`);
    console.log(`  anclas ${Object.entries(s.anchors).map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(" ")}`);
  }
}
if (manFile) {
  const man = JSON.parse(readFileSync(manFile, "utf8"));
  const w = man.weapons.find((x) => x.id === ID);
  if (w) {
    out.manifest = { id: w.id, triangles: w.triangles, bounds: w.bounds, partBounds: w.partBounds, anchors: w.anchors, joints: w.joints, sockets: w.sockets, nodes: w.parts.map((p) => p.node), era: w.era, approved: w.approved };
    if (!JSON_OUT) {
      console.log(`MANIFEST ${ID}: triangles ${w.triangles}; bounds L ${(w.bounds.max[0] - w.bounds.min[0]).toFixed(4)} H ${(w.bounds.max[1] - w.bounds.min[1]).toFixed(4)} T ${(w.bounds.max[2] - w.bounds.min[2]).toFixed(4)} m; parts ${w.parts.map((p) => p.node).join(",")}; era ${w.era}`);
      for (const [role, b] of Object.entries(w.partBounds ?? {})) console.log(`  partBounds.${role.padEnd(9)} min ${JSON.stringify(b.min)} max ${JSON.stringify(b.max)} size ${JSON.stringify(b.min.map((v, i) => +(b.max[i] - v).toFixed(4)))}`);
      console.log(`  anclas ${JSON.stringify(w.anchors)}`);
      console.log(`  joints ${JSON.stringify(w.joints)}`);
      console.log(`  sockets ${JSON.stringify(w.sockets)}`);
    }
  }
}
if (glbFile) {
  const g = readGlb(glbFile);
  out.converted = { file: glbFile, totalTris: g.totalTris, bounds: g.bounds, meshes: g.meshes.map((x) => ({ name: x.name, tris: x.tris, size: x.size })), materials: g.materials };
  if (!JSON_OUT) {
    console.log(`CONVERTIDO ${glbFile}: ${g.totalTris} tris; L ${g.bounds.size[0]} H ${g.bounds.size[1]} T ${g.bounds.size[2]} m; materiales ${g.materials.join(",")}`);
    for (const x of g.meshes) console.log(`  ${x.name.padEnd(10)} tris ${String(x.tris).padStart(5)} size ${JSON.stringify(x.size)}`);
  }
}
if (JSON_OUT) console.log(JSON.stringify(out, null, 1));
