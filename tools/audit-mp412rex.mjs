// Auditoría numérica de raw/pack6/MP412REX (antes/después): materiales y colores por pieza, proporciones de
// revólver (empuñadura, tambor, cañón) y triángulos. Sin abrir imágenes: solo cifras.
// Uso: node tools/audit-mp412rex.mjs
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RAW = path.join(ROOT, "raw/pack6/MP412REX");

function parseGLB(file) {
  const buf = readFileSync(file);
  let off = 12, json = null;
  const len = buf.readUInt32LE(8);
  while (off < len) {
    const clen = buf.readUInt32LE(off), ctype = buf.readUInt32LE(off + 4);
    if (ctype === 0x4e4f534a) json = JSON.parse(buf.subarray(off + 8, off + 8 + clen).toString("utf8"));
    off += 8 + clen;
  }
  return json;
}
const COMP = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array };
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function acc(json, bin, i) {
  const a = json.accessors[i], bv = json.bufferViews[a.bufferView], Arr = COMP[a.componentType], n = NC[a.type];
  return Array.from(new Arr(bin.buffer, bin.byteOffset + (bv.byteOffset || 0) + (a.byteOffset || 0), a.count * n));
}
function glbData(file) {
  const buf = readFileSync(file);
  let off = 12, json = null, bin = null;
  const len = buf.readUInt32LE(8);
  while (off < len) {
    const clen = buf.readUInt32LE(off), ctype = buf.readUInt32LE(off + 4);
    const data = buf.subarray(off + 8, off + 8 + clen);
    if (ctype === 0x4e4f534a) json = JSON.parse(data.toString("utf8"));
    else if (ctype === 0x004e4942) bin = data;
    off += 8 + clen;
  }
  return { json, bin };
}
const r3 = (v) => v.map((x) => +x.toFixed(4));
const hex = (c) => (c ? "#" + c.slice(0, 3).map((x) => Math.round(x * 255).toString(16).padStart(2, "0")).join("") : "-");

/** Piezas del GLB: nombre, tris, tamaño, material y color. */
function pieces(file) {
  const { json, bin } = glbData(file);
  const out = [];
  for (const [mi, m] of json.meshes.entries()) {
    const nd = json.nodes.find((n) => n.mesh === mi) ?? {};
    const t = nd.translation ?? [0, 0, 0];
    const prim = m.primitives[0];
    const pos = acc(json, bin, prim.attributes.POSITION);
    const idx = prim.indices !== undefined ? acc(json, bin, prim.indices) : Array.from({ length: pos.length / 3 }, (_, i) => i);
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (const k of idx) for (let c = 0; c < 3; c++) {
      const v = pos[k * 3 + c] + t[c];
      if (v < mn[c]) mn[c] = v; if (v > mx[c]) mx[c] = v;
    }
    const mat = prim.material !== undefined ? json.materials[prim.material] : null;
    const col = mat?.pbrMetallicRoughness?.baseColorFactor;
    out.push({
      name: m.name || nd.name || `mesh${mi}`, tris: idx.length / 3, size: r3(mx.map((v, i) => v - mn[i])),
      min: r3(mn), max: r3(mx), mat: mat?.name ?? "-", color: hex(col), metal: mat?.pbrMetallicRoughness?.metallicFactor, rough: mat?.pbrMetallicRoughness?.roughnessFactor,
    });
  }
  return out;
}
const matSet = (file) => {
  if (!existsSync(file)) return [];
  const { json } = glbData(file);
  return (json.materials ?? []).map((m) => `${m.name}=${hex(m.pbrMetallicRoughness?.baseColorFactor)} metal=${m.pbrMetallicRoughness?.metallicFactor} rough=${m.pbrMetallicRoughness?.roughnessFactor}`);
};

const man = JSON.parse(readFileSync(path.join(RAW, "manifest.json"), "utf8"));
console.log(`RAW ${man.nombre}: tipo=${man.tipo_juego} accion=${man.accion} tris=${man.triangulos_total} largo=${man.largo_m} alto=${man.alto_m}`);
console.log(`materiales manifest: ${Object.entries(man.piezas).map(([k, v]) => `${k}:${v.material}=${hex(v.color)}`).join(" | ")}`);

const ps = pieces(path.join(RAW, `${man.nombre}_ensamblada.glb`));
for (const p of ps) console.log(`  ${p.name}: tris=${p.tris} size=${JSON.stringify(p.size)} mat=${p.mat} color=${p.color} metal=${p.metal} rough=${p.rough}`);
console.log(`  total tris=${ps.reduce((s, p) => s + p.tris, 0)} materiales=${[...new Set(ps.map((p) => p.mat))].join(",")}`);
for (const f of ["cuerpo", "guardamanos_canon", "tambor", "empunadura"]) {
  const file = path.join(RAW, "piezas", `${f}.glb`);
  if (existsSync(file)) console.log(`  pieza ${f}: ${matSet(file).join(" ; ") || "sin materiales"}`);
}

// Proporciones de revólver (sobre el alto total del arma)
const alto = man.alto_m;
const g = ps.find((p) => p.name === "empunadura");
const t = ps.find((p) => p.name === "tambor");
const c = ps.find((p) => p.name === "guardamanos_canon");
if (g) console.log(`empunadura: alto=${g.size[1].toFixed(4)} (${((g.size[1] / alto) * 100).toFixed(1)} % del alto del arma) frente a tope 30 % = ${(alto * 0.3).toFixed(4)}`);
if (t) console.log(`tambor: ${JSON.stringify(t.size)}  cañón/guardamanos: ${JSON.stringify(c?.size)}`);
if (t && c) console.log(`tambor vs cañón: ratio largo=${(t.size[0] / c.size[0]).toFixed(3)} color ${t.color} vs ${c.color}`);

// GLB convertido del juego
const game = path.join(ROOT, "assets/weapons/kit39/x-p6-mp412rex.glb");
if (existsSync(game)) {
  const gp = pieces(game);
  console.log(`JUEGO x-p6-mp412rex: tris=${gp.reduce((s, p) => s + p.tris, 0)} piezas=${gp.map((p) => `${p.name}(${p.mat}/${p.color})`).join(" ")}`);
}
