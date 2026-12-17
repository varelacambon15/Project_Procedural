// fix-mp412rex.mjs — MP412REX (raw/pack6): separación de materiales del contrato kit39.
// 1 material liso por pieza con color y acabado propios (sin texturas): armazón gunmetal, cañón y tambor en
// acero más claro (metalness alto, rugosidad baja), cachas de empuñadura en polímero mate.
// Idempotente: fija los factores de los 4 materiales en el GLB ensamblado y en piezas/*.glb, y sincroniza el
// campo `color` de cada pieza en manifest.json (byte/255, la convención del manifiesto). No toca geometría,
// anclas ni triángulos (el binario GLB se reutiliza tal cual).
// Uso: node tools/fix-mp412rex.mjs [raíz-del-repo]
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.argv[2] ?? ".";
const DIR = join(root, "raw/pack6/MP412REX");

/** Objetivo por pieza: color sRGB en bytes, metalness y roughness (glTF PBR). */
const TARGET = {
  cuerpo: { rgb: [0x4a, 0x4d, 0x52], metal: 0.6, rough: 0.45 }, // armazón: gunmetal más oscuro que antes (#949494)
  guardamanos_canon: { rgb: [0xb8, 0xbc, 0xc0], metal: 0.9, rough: 0.3 }, // cañón: acero claro
  tambor: { rgb: [0xc6, 0xc9, 0xcc], metal: 0.9, rough: 0.32 }, // tambor: acero pulido (el más claro)
  empunadura: { rgb: [0x17, 0x18, 0x1a], metal: 0, rough: 0.75 }, // cachas: polímero mate, distinto del metal
};

// ---------- GLB (binario glTF 2.0): leer/escribir solo el chunk JSON, el BIN pasa sin tocar ----------
function readGlb(buf) {
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error("no es un GLB (magic)");
  const total = buf.readUInt32LE(8);
  if (total !== buf.length) throw new Error(`GLB: longitud de cabecera ${total} != archivo ${buf.length}`);
  let off = 12;
  let json = null;
  const bin = [];
  while (off < total) {
    const len = buf.readUInt32LE(off), type = buf.readUInt32LE(off + 4);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(data.toString("utf8"));
    else if (type === 0x004e4942) bin.push(Buffer.from(data));
    off += 8 + len;
  }
  if (!json || !bin.length) throw new Error("GLB: faltan chunks JSON o BIN");
  return { json, bin };
}
function writeGlb(json, bin) {
  const body = Buffer.from(JSON.stringify(json), "utf8");
  const pad = (4 - (body.length % 4)) % 4;
  const jsonChunk = Buffer.concat([body, Buffer.alloc(pad, 0x20)]);
  const binLen = bin.reduce((s, b) => s + b.length, 0);
  const head = Buffer.alloc(12);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + jsonChunk.length + (binLen ? 8 + binLen : 0), 8);
  const jc = Buffer.alloc(8); jc.writeUInt32LE(jsonChunk.length, 0); jc.writeUInt32LE(0x4e4f534a, 4);
  const parts = [head, jc, jsonChunk];
  if (binLen) {
    const bc = Buffer.alloc(8); bc.writeUInt32LE(binLen, 0); bc.writeUInt32LE(0x004e4942, 4);
    parts.push(bc, ...bin);
  }
  return Buffer.concat(parts);
}
const hex = (rgb) => "#" + rgb.map((b) => b.toString(16).padStart(2, "0")).join("");
const colorOf = (rgb) => rgb.map((b) => +(b / 255).toFixed(3));

// ---------- aplicar a un GLB: materiales cuyo nombre contenga la pieza ----------
function fixGlb(file, key) {
  const before = readFileSync(file);
  const { json, bin } = readGlb(before);
  const t = TARGET[key];
  const mats = json.materials ?? [];
  const hits = mats.filter((m) => m.name === `mat_${key}` || m.name === key || m.name?.endsWith(`_${key}`));
  if (!hits.length) throw new Error(`${file}: sin material para "${key}" (nombres: ${mats.map((m) => m.name).join(", ") || "-"})`);
  for (const m of hits) {
    const pbr = { ...(m.pbrMetallicRoughness ?? {}) };
    pbr.baseColorFactor = [...t.rgb.map((b) => b / 255), 1];
    pbr.metallicFactor = t.metal;
    pbr.roughnessFactor = t.rough;
    m.pbrMetallicRoughness = pbr;
  }
  const after = writeGlb(json, bin);
  const re = readGlb(after); // verificación: re-parseo
  if (re.bin.reduce((s, b) => s + b.length, 0) !== bin.reduce((s, b) => s + b.length, 0))
    throw new Error(`${file}: el chunk BIN ha cambiado de tamaño`);
  writeFileSync(file, after);
  return { file, mats: hits.map((m) => m.name), bytes: `${before.length}->${after.length}` };
}

const log = [];
for (const key of Object.keys(TARGET)) {
  log.push(fixGlb(join(DIR, "MP412REX_ensamblada.glb"), key));
  log.push(fixGlb(join(DIR, "piezas", `${key}.glb`), key));
}

// ---------- manifest.json: color por pieza = byte/255 ----------
const mPath = join(DIR, "manifest.json");
const mRaw = readFileSync(mPath, "utf8");
const man = JSON.parse(mRaw);
for (const [key, t] of Object.entries(TARGET)) {
  const p = man.piezas[key];
  if (!p) throw new Error(`manifest: falta la pieza ${key}`);
  p.color = colorOf(t.rgb);
}
// Se conserva el fin de línea y el "\n" final originales para que el diff quede limitado a los colores
const eol = mRaw.includes("\r\n") ? "\r\n" : "\n";
const tail = /\r?\n$/.test(mRaw) ? eol : "";
writeFileSync(mPath, JSON.stringify(man, null, 2).replace(/\n/g, eol) + tail);

// ---------- verificación final: GLB ensamblado vs manifest ----------
const { json } = readGlb(readFileSync(join(DIR, "MP412REX_ensamblada.glb")));
const bad = [];
for (const [key, t] of Object.entries(TARGET)) {
  const m = (json.materials ?? []).find((x) => x.name === `mat_${key}`);
  const pbr = m?.pbrMetallicRoughness ?? {};
  const glbColor = (pbr.baseColorFactor ?? []).slice(0, 3).map((v) => Math.round(v * 255));
  const manColor = (man.piezas[key].color ?? []).map((v) => Math.round(v * 255));
  const okColor = hex(glbColor) === hex(t.rgb) && hex(manColor) === hex(t.rgb);
  const okPbr = pbr.metallicFactor === t.metal && pbr.roughnessFactor === t.rough;
  console.log(`${key}: ${hex(glbColor)} metal=${pbr.metallicFactor} rough=${pbr.roughnessFactor} manifest=${hex(manColor)} ${okColor && okPbr ? "OK" : "FAIL"}`);
  if (!okColor || !okPbr) bad.push(key);
}
if (bad.length) throw new Error(`verificación fallida: ${bad.join(", ")}`);
console.log(`GLB tocados: ${log.length}; triangulos_total=${man.triangulos_total} (sin cambios); anclas=${Object.keys(man.anclas).length}`);
