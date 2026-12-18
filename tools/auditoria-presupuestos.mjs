#!/usr/bin/env node
// Auditoría de presupuestos de assets (17-12). Solo lee el repo: no abre navegador ni toca el juego.
// Uso (desde la raíz del repo):  node tools/auditoria-presupuestos.mjs [--json salida.json] [--md salida.md]
// Mide:
//   - tris del manifest de armas (assets/weapons/manifest.json), totales y por categoría (tipo de arma)
//   - tris de cada GLB servido (leyendo su cabecera glTF: índices/3, o vértices/3 sin índices)
//   - tamaño en disco por carpeta servida (vite: publicDir = assets, todo assets/ se sirve tal cual)
//   - bytes de textura por formato: imágenes embebidas en los GLB (por mimeType) y sueltas (png/jpg/ktx2/webp)
//   - GLB y texturas posiblemente huérfanos (solo lista; no borra nada)
// El límite de 350 draw calls es de ejecución (runtime) y queda FUERA de esta auditoría.
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const ASSETS = path.join(ROOT, "assets");
const CAP_MB = 80; // tope de descarga (brief 17-12)
const argv = process.argv.slice(2);
const arg = (k) => { const i = argv.indexOf("--" + k); return i >= 0 ? argv[i + 1] : null; };

const MB = (b) => b / (1024 * 1024);
const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
const rel = (p) => path.relative(ASSETS, p).split(path.sep).join("/");

function walk(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else if (e.isFile()) out.push(p);
  }
  return out;
}

/** Lee la cabecera de un GLB: JSON del glTF y longitud del BIN. Sin dependencias. */
export function readGlb(buf) {
  if (buf.length < 20 || buf.readUInt32LE(0) !== 0x46546c67) throw new Error("no es GLB");
  const len0 = buf.readUInt32LE(12), type0 = buf.readUInt32LE(16);
  if (type0 !== 0x4e4f534a) throw new Error("primer chunk no es JSON");
  const json = JSON.parse(buf.subarray(20, 20 + len0).toString("utf8").replace(/\0+$/, ""));
  return json;
}

/** Triángulos de un glTF: suma por primitiva (modo 4 = triángulos; 5/6 = tiras/abanicos). Cuenta instancias de nodo. */
export function glbTris(json) {
  const meshTris = (json.meshes ?? []).map((m) => (m.primitives ?? []).reduce((s, p) => {
    const mode = p.mode ?? 4;
    const n = p.indices != null ? json.accessors[p.indices].count : json.accessors[p.attributes.POSITION]?.count ?? 0;
    return s + (mode === 4 ? n / 3 : mode === 5 || mode === 6 ? Math.max(0, n - 2) : 0);
  }, 0));
  // Cada nodo con malla dibuja una vez (sin contar GPU instancing). Si no hay nodos, se cuenta cada malla una vez.
  const nodes = (json.nodes ?? []).filter((n) => n.mesh != null);
  return Math.round(nodes.length ? nodes.reduce((s, n) => s + (meshTris[n.mesh] ?? 0), 0) : meshTris.reduce((a, b) => a + b, 0));
}

/** Bytes de imágenes embebidas por formato. */
export function glbImages(json) {
  const out = {};
  for (const im of json.images ?? []) {
    const fmt = im.mimeType === "image/ktx2" ? "KTX2" : im.mimeType === "image/jpeg" ? "JPG" : im.mimeType === "image/png" ? "PNG" : im.mimeType === "image/webp" ? "WEBP" : im.uri ? "URI" : "OTRO";
    const bytes = im.bufferView != null ? json.bufferViews[im.bufferView].byteLength : 0;
    out[fmt] = (out[fmt] ?? 0) + bytes;
  }
  return out;
}

// ---- 1) manifest de armas
const manifest = JSON.parse(readFileSync(path.join(ASSETS, "weapons/manifest.json"), "utf8"));
const trisCat = {};
for (const w of manifest.weapons) {
  const c = (trisCat[w.type] ??= { armas: 0, excluidas: 0, tris: 0, trisActivas: 0, max: 0, maxId: "" });
  c.armas++; c.tris += w.triangles ?? 0;
  if (w.excluded) c.excluidas++; else c.trisActivas += w.triangles ?? 0;
  if ((w.triangles ?? 0) > c.max) { c.max = w.triangles; c.maxId = w.id; }
}
const trisManifest = Object.values(trisCat).reduce((s, c) => s + c.tris, 0);

// ---- 2) archivos servidos
const files = walk(ASSETS);
const cat = (p) => {
  const r = rel(p), [a, b] = r.split("/");
  if (a === "weapons" && b && !b.includes(".")) return b === "kit39" ? "weapons/kit39" : "weapons/" + b;
  return a.includes(".") ? "(raíz)" : a;
};
const porCat = {};
const tex = { embebidas: {}, sueltas: {} };
const glbs = [];
for (const p of files) {
  const st = statSync(p), ext = path.extname(p).toLowerCase(), c = cat(p);
  const e = (porCat[c] ??= { archivos: 0, bytes: 0, glb: 0, glbBytes: 0, tris: 0, audioBytes: 0, texEmb: 0, texSueltas: 0 });
  e.archivos++; e.bytes += st.size;
  if (ext === ".glb") {
    e.glb++; e.glbBytes += st.size;
    try {
      const j = readGlb(readFileSync(p));
      const t = glbTris(j), im = glbImages(j);
      e.tris += t;
      for (const [f, b] of Object.entries(im)) { tex.embebidas[f] = (tex.embebidas[f] ?? 0) + b; e.texEmb += b; }
      glbs.push({ file: rel(p), bytes: st.size, tris: t, img: im });
    } catch (err) { glbs.push({ file: rel(p), bytes: st.size, tris: null, error: String(err.message) }); }
  } else if ([".png", ".jpg", ".jpeg", ".ktx2", ".webp"].includes(ext)) {
    const f = ext === ".jpeg" ? "JPG" : ext.slice(1).toUpperCase();
    tex.sueltas[f] = (tex.sueltas[f] ?? 0) + st.size; e.texSueltas += st.size;
  } else if ([".ogg", ".wav", ".mp3"].includes(ext)) e.audioBytes += st.size;
}
const totalBytes = Object.values(porCat).reduce((s, c) => s + c.bytes, 0);

// ---- 3) posibles huérfanos: no aparecen ni en los JSON servidos ni en el código (src/, *.html)
// Heurística: el código arma muchas rutas con plantillas (`${id}.glb`), así que vale con que aparezca el nombre base
// (sin extensión) o el id del manifest. Lo que no aparece en ningún sitio se lista como «posible huérfano».
const textOf = (dir, exts) => walk(dir).filter((p) => exts.includes(path.extname(p).toLowerCase())).map((p) => readFileSync(p, "utf8")).join("\n");
const code = textOf(path.join(ROOT, "src"), [".ts", ".tsx", ".js", ".mjs", ".json"]) + "\n" +
  readdirSync(ROOT).filter((f) => f.endsWith(".html")).map((f) => readFileSync(path.join(ROOT, f), "utf8")).join("\n");
const servedJson = files.filter((p) => p.endsWith(".json")).map((p) => readFileSync(p, "utf8")).join("\n");
const refsManifest = new Set();
for (const w of manifest.weapons) { if (w.file) refsManifest.add(w.file); }
for (const k of manifest.kit ?? []) { if (k.file) refsManifest.add(k.file); }
for (const j of manifest.iron ?? []) for (const part of [j.rear, j.front]) if (part?.file) refsManifest.add(part.file);
// Rutas armadas con plantilla: «arm_mediana_${f}.glb» → prefijo «arm_mediana_»
const prefijos = [...code.matchAll(/([A-Za-z0-9_-]+)\$\{[^}]+\}[A-Za-z0-9_-]*\.(?:glb|png|jpg|ktx2)/g)].map((m) => m[1]).filter((p) => p.length >= 4);
const huerfanos = [];
for (const p of files) {
  const ext = path.extname(p).toLowerCase();
  if (![".glb", ".png", ".jpg", ".jpeg", ".ktx2", ".webp"].includes(ext)) continue;
  const r = rel(p), base = path.basename(p, ext);
  const inWeapons = r.startsWith("weapons/") && refsManifest.has(r.slice("weapons/".length));
  if (inWeapons || servedJson.includes(base) || code.includes(base) || prefijos.some((p) => base.startsWith(p))) continue;
  huerfanos.push({ file: r, bytes: statSync(p).size });
}
// Armas excluidas del manifest: su GLB se sirve igual (no es huérfano, pero no sale en el juego)
const excluidas = manifest.weapons.filter((w) => w.excluded && w.file).map((w) => {
  let bytes = 0; try { bytes = statSync(path.join(ASSETS, "weapons", w.file)).size; } catch {}
  return { id: w.id, file: w.file, bytes, motivo: String(w.excluded).slice(0, 60) };
});

const result = {
  generado: new Date().toISOString().slice(0, 10),
  capMB: CAP_MB,
  totalServidoMB: r1(MB(totalBytes)),
  manifest: { armas: manifest.weapons.length, kit: (manifest.kit ?? []).length, iron: (manifest.iron ?? []).length, trisTotal: trisManifest, porCategoria: trisCat },
  porCarpeta: Object.fromEntries(Object.entries(porCat).sort((a, b) => b[1].bytes - a[1].bytes)),
  texturas: tex,
  glbConError: glbs.filter((g) => g.error),
  topGlbPorTris: [...glbs].filter((g) => g.tris != null).sort((a, b) => b.tris - a.tris).slice(0, 15),
  topGlbPorBytes: [...glbs].sort((a, b) => b.bytes - a.bytes).slice(0, 15),
  huerfanos,
  excluidas,
};

// ---- salida
const out = arg("json");
if (out) writeFileSync(out, JSON.stringify(result, null, 1));
const md = [];
md.push(`Servido (assets/): **${result.totalServidoMB} MB** = ${Math.round((100 * result.totalServidoMB) / CAP_MB)} % del tope de ${CAP_MB} MB.`, "");
md.push("| Carpeta | Archivos | MB | % de 80 MB | GLB | Tris (GLB) | Audio MB | Texturas MB |", "|---|---:|---:|---:|---:|---:|---:|---:|");
for (const [c, e] of Object.entries(result.porCarpeta))
  md.push(`| ${c} | ${e.archivos} | ${r1(MB(e.bytes))} | ${r1((100 * MB(e.bytes)) / CAP_MB)} | ${e.glb} | ${e.tris.toLocaleString("es-ES")} | ${r1(MB(e.audioBytes))} | ${r2(MB(e.texEmb + e.texSueltas))} |`);
md.push("", "| Categoría (manifest) | Armas | Excluidas | Tris | Tris activas | Máx. (id) |", "|---|---:|---:|---:|---:|---|");
for (const [c, e] of Object.entries(trisCat).sort((a, b) => b[1].tris - a[1].tris))
  md.push(`| ${c} | ${e.armas} | ${e.excluidas} | ${e.tris.toLocaleString("es-ES")} | ${e.trisActivas.toLocaleString("es-ES")} | ${e.max.toLocaleString("es-ES")} (${e.maxId}) |`);
md.push("", "| Texturas | PNG MB | JPG MB | KTX2 MB | Otros MB |", "|---|---:|---:|---:|---:|");
for (const [k, t] of Object.entries(tex)) {
  const o = Object.entries(t).filter(([f]) => !["PNG", "JPG", "KTX2"].includes(f)).reduce((s, [, b]) => s + b, 0);
  md.push(`| ${k} | ${r2(MB(t.PNG ?? 0))} | ${r2(MB(t.JPG ?? 0))} | ${r2(MB(t.KTX2 ?? 0))} | ${r2(MB(o))} |`);
}
md.push("", `Posibles huérfanos: ${huerfanos.length} (${r1(MB(huerfanos.reduce((s, h) => s + h.bytes, 0)))} MB). Excluidas servidas: ${excluidas.length} (${r1(MB(excluidas.reduce((s, h) => s + h.bytes, 0)))} MB).`);
const mdOut = arg("md");
if (mdOut) writeFileSync(mdOut, md.join("\n") + "\n");
console.log(md.join("\n"));
