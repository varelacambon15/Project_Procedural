#!/usr/bin/env node
// Auditoría de peso de recursos (tarea 0.2, 24-12). Solo lee el repo: no borra, no abre el juego, sin dependencias.
// Uso: node tools/audit/recursos.mjs [--json <fichero>]
// Reutiliza la base de tools/auditoria-presupuestos.mjs (17-12) y AÑADE: hashes SHA-256 exactos, duplicados de
// flujo OGG canónico (serial/CRC a cero) y WAV por chunk data, cobertura del manifiesto de armas, candidatos con
// método explícito (manifiesto + corpus + plantillas), servido estimado en dist/ y cabeceras OGG de música.
//
// Método de candidatos sin uso — conjunto referenciado:
//  (a) Manifiesto: assets/weapons/manifest.json -> weapons[].file, kit[].file, iron[].rear/front.file.
//      Los GLB de armas se cargan solo desde entry.file (src/weapons/assembler.ts:285,319,348), así que en
//      weapons/ manda la cobertura por manifiesto; un stem en código no es una ruta de carga.
//      Accesorios propios: campo `glb` de ACCESSORIES (src/weapons/accessories.ts:9) cargados como
//      "misc/acc/" + glb (src/weapons/assembler.ts:372).
//  (b) Corpus: basename o stem presente en src/**/*.ts + index.html + bench.html.
//  (c) Plantillas de los cargadores (expansiones literales de este script, con su fuente):
//      - src/game/armormodel.ts:16,21,29  arm_{ligera,mediana,pesada}_{casco,torso,piernas}[_suelo].glb
//      - src/game/grenademodel.ts:21-30  DISENO (frag, incendiaria, racimo, electrica, singularidad,
//        pegajosa, tiempo) y cada uno con _suelo, en grenade/
//      - src/game/enemymodels.ts:41,45    FILE -> enemigos/<FILE>.glb
//      - src/game/enemymodels.ts:24,47    HUMANOID_SHAPES -> enemigos/<forma>.glb
//      - src/game/enemymodels.ts:454,533  DETALLADOS -> enemigos/lejos/<forma>.glb
//      - src/game/gadgetmodel.ts:18,21,24-26 equipo3d/<alias ?? kind>.glb respetando GADGET_MODEL_MISSING,
//        kinds tomados de GADGET_MODEL_SIZE (src/game/gadgetmodel.ts:10-15)
//      - src/game/hallkit.ts:11,90-93,175 piezas KIT (FILE: suelo_banda reutiliza suelo_modulo) en hall/
//      - src/game/salamodels.ts:9-14      4 literales mesa_holo, banco_consolas, columna_sala, puesto_modo
//      - src/game/shaftrun.ts:57,62       solo shaft_cabina.glb en shaft/
//      - src/game/arms.ts:1113           brazo_v2_R.glb / brazo_v2_L.glb en equipo3d/
//      - src/game/arms.ts:1126           brazo_v2_{color,normal}.webp en equipo3d/
//      - src/game/armmodel.ts:11         brazo_fps.glb en equipo3d/
//      - src/game/deathfx.ts:82          brazo_v2_R.glb / brazo_v2_L.glb (mismos de arms.ts)
//      - src/game/bootmodel.ts:9         bota_patada.glb en equipo3d/
//      - src/game/sentrymodel.ts:9       sentry_super.glb en equipo3d/
//  (d) Imágenes sueltas (.png/.jpg/.webp/.ktx2): solo cuentan la ruta exacta en el corpus, una plantilla
//      de imagen del punto (c) o la `uri` externa de algún GLB del repo. El stem compartido con su GLB
//      hermano NO es una carga de la imagen (no hay literales `.png` en src/**/*.ts ni en los HTML, y la
//      resolución de equipo/*.png pedida en el encargo —literal "./equipo/" en gadgetthumb.ts— es este
//      mismo criterio). Las imágenes así marcadas son renders/vistas de referencia a revisar, no borrados.
import { createHash } from "node:crypto";
import { closeSync, existsSync, openSync, readFileSync, readdirSync, readSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const argv = process.argv.slice(2);
const jsonArg = (() => { const i = argv.indexOf("--json"); return i >= 0 && argv[i + 1] ? argv[i + 1] : null; })();
const MB = (b) => b / (1024 * 1024);
const r2 = (v) => Math.round(v * 100) / 100;
const mb2 = (b) => r2(MB(b)).toFixed(2);
const posix = (p) => p.split(path.sep).join("/");
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else if (e.isFile()) out.push(p);
  }
  return out.sort();
}
const relTo = (root, p) => posix(path.relative(root, p));
const extOf = (p) => { const e = path.extname(p).toLowerCase(); return e || "(sin ext)"; };

// ---- 1) totales por carpeta (1er nivel) y extensión --------------------------------------------
function totals(rootRel) {
  const root = path.join(ROOT, rootRel);
  const files = walk(root).map((p) => ({ path: p, rel: relTo(root, p), bytes: statSync(p).size }));
  const byFolder = {}, byExt = {};
  for (const f of files) {
    const folder = f.rel.includes("/") ? f.rel.split("/")[0] : "(raíz)";
    const a = (byFolder[folder] ??= { archivos: 0, bytes: 0 });
    a.archivos++; a.bytes += f.bytes;
    const b = (byExt[extOf(f.rel)] ??= { archivos: 0, bytes: 0 });
    b.archivos++; b.bytes += f.bytes;
  }
  return { files, totalBytes: files.reduce((s, f) => s + f.bytes, 0),
    byFolder: Object.fromEntries(Object.entries(byFolder).sort((x, y) => y[1].bytes - x[1].bytes)),
    byExt: Object.fromEntries(Object.entries(byExt).sort((x, y) => y[1].bytes - x[1].bytes)) };
}
const assets = totals("assets");
const pub = totals("public");
const allFiles = [
  ...assets.files.map((f) => ({ ...f, root: "assets" })),
  ...pub.files.map((f) => ({ ...f, root: "public" })),
];

// ---- 2) los 40 más pesados -----------------------------------------------------------------------
const top40 = [...allFiles].sort((a, b) => b.bytes - a.bytes).slice(0, 40)
  .map((f) => ({ file: `${f.root}/${f.rel}`, bytes: f.bytes, mb: r2(MB(f.bytes)) }));

// ---- 3) duplicados: exactos (SHA-256), OGG canónico y WAV data ----------------------------------
function groupByHash(items, keyOf) {
  const m = new Map();
  for (const it of items) { const k = keyOf(it); if (!k) continue; (m.get(k) ?? m.set(k, []).get(k)).push(it); }
  return [...m.entries()].filter(([, v]) => v.length > 1).map(([hash, v]) => {
    const sorted = [...v].sort((a, b) => b.bytes - a.bytes);
    return { hash, files: sorted.map((f) => f.rel), bytesCopias: sorted.reduce((s, f) => s + f.bytes, 0),
      extraBytes: sorted.reduce((s, f) => s + f.bytes, 0) - sorted[0].bytes, extraMB: 0 };
  }).map((g) => ({ ...g, extraMB: r2(MB(g.extraBytes)) })).sort((a, b) => b.extraBytes - a.extraBytes);
}
const readHash = (f, fn) => { try { return fn(readFileSync(f.path)); } catch { return null; } };
// Exactos: solo se hashean los ficheros cuyo tamaño se repite (un exacto comparte tamaño por definición).
const sizeCounts = allFiles.reduce((a, f) => ((a[f.bytes] = (a[f.bytes] ?? 0) + 1), a), {});
const exactDup = groupByHash(allFiles.filter((f) => sizeCounts[f.bytes] > 1), (f) => readHash(f, sha256));

function oggCanonicalHash(buf) {
  if (buf.length < 27 || buf.toString("latin1", 0, 4) !== "OggS") return sha256(buf);
  const c = Buffer.from(buf);
  let off = 0;
  while (off + 27 <= c.length && c.toString("latin1", off, off + 4) === "OggS") {
    const nseg = c[off + 26];
    let page = 27 + nseg;
    for (let i = 0; i < nseg; i++) page += c[off + 27 + i];
    c.fill(0, off + 14, off + 18); // nº de serie (14-17)
    c.fill(0, off + 22, off + 26); // CRC (22-25, recalculado sobre la página)
    if (page <= 0) break;
    off += page;
  }
  return sha256(c);
}
const oggFiles = assets.files.filter((f) => extOf(f.rel) === ".ogg");
const oggDup = groupByHash(oggFiles, (f) => readHash(f, oggCanonicalHash));
const oggExactOverlap = new Set(exactDup.flatMap((g) => g.files));
const oggDupOnlyStream = oggDup.filter((g) => !g.files.every((f) => oggExactOverlap.has(f)));

function wavDataHash(buf) {
  if (buf.length < 12 || buf.toString("latin1", 0, 4) !== "RIFF") return null;
  let off = 12;
  while (off + 8 <= buf.length) {
    const id = buf.toString("latin1", off, off + 4), size = buf.readUInt32LE(off + 4);
    if (id === "data") return sha256(buf.subarray(off + 8, Math.min(buf.length, off + 8 + size)));
    off += 8 + size + (size % 2);
  }
  return null;
}
const wavFiles = assets.files.filter((f) => extOf(f.rel) === ".wav");
const wavDup = groupByHash(wavFiles, (f) => readHash(f, wavDataHash));

// ---- 4) candidatos sin uso ------------------------------------------------------------------------
// (a) manifiesto + accesorios misc/acc
const manifestPath = path.join(ROOT, "assets/weapons/manifest.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const manifestFiles = new Set();
for (const w of manifest.weapons ?? []) if (w.file) manifestFiles.add(w.file);
for (const k of manifest.kit ?? []) if (k.file) manifestFiles.add(k.file);
for (const j of manifest.iron ?? []) for (const part of [j.rear, j.front]) if (part?.file) manifestFiles.add(part.file);
const excludedList = (manifest.weapons ?? []).filter((w) => w.excluded && w.file);
const excludedSet = new Set(excludedList.map((w) => "weapons/" + w.file));
const sizeOfRel = (rel) => { try { return statSync(path.join(ROOT, "assets", rel)).size; } catch { return 0; } };
const excluded = excludedList.map((w) => ({ id: w.id, file: "weapons/" + w.file, bytes: sizeOfRel("weapons/" + w.file) }));
const manifestOnDisk = [...manifestFiles].filter((f) => existsSync(path.join(ROOT, "assets/weapons", f)));
const manifestMissing = [...manifestFiles].filter((f) => !existsSync(path.join(ROOT, "assets/weapons", f)));

const readRel = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
let accGlbs = [];
try {
  accGlbs = [...readRel("src/weapons/accessories.ts").matchAll(/glb:\s*"([^"]+)"/g)].map((m) => m[1]);
} catch { /* sin accessories.ts */ }
const accSet = new Set([...new Set(accGlbs)].map((f) => `weapons/misc/acc/${f}`));
const weaponsGlbOnDisk = assets.files.filter((f) => f.rel.startsWith("weapons/") && extOf(f.rel) === ".glb");

// (c) plantillas (ver cabecera para las citas fichero:línea)
const templateSet = new Set();
const addT = (rel) => templateSet.add(rel);
for (const v of ["ligera", "mediana", "pesada"]) for (const p of ["casco", "torso", "piernas"]) {
  addT(`armaduras/arm_${v}_${p}.glb`); addT(`armaduras/arm_${v}_${p}_suelo.glb`);
}
for (const d of ["frag", "incendiaria", "racimo", "electrica", "singularidad", "pegajosa", "tiempo"]) {
  addT(`grenade/${d}.glb`); addT(`grenade/${d}_suelo.glb`);
}
for (const f of ["enemigo_sabueso", "enemigo_dron_reparador", "enemigo_centinela_flotante", "enemigo_rodante",
  "enemigo_dron_bombardero", "enemigo_aranita", "enemigo_mech_pesado", "enemigo_nucleo", "enemigo_nucleo_modulo"])
  addT(`enemigos/${f}.glb`);
for (const s of ["androide_ligero", "soldado_base", "soldado_comandante", "soldado_francotirador", "soldado_pesado",
  "humanoide_asesino", "humanoide_berserker", "humanoide_granadero", "humanoide_incinerador", "humanoide_invocador"])
  addT(`enemigos/${s}.glb`);
for (const s of ["androide_ligero", "soldado_base", "soldado_comandante", "soldado_francotirador", "soldado_pesado",
  "humanoide_asesino", "humanoide_berserker", "humanoide_invocador"])
  addT(`enemigos/lejos/${s}.glb`);
try { // gadgetmodel.ts: kinds de GADGET_MODEL_SIZE, alias y MISSING parseados del propio fichero
  const gm = readRel("src/game/gadgetmodel.ts");
  const kinds = [...gm.match(/GADGET_MODEL_SIZE[^=]*=\s*\{([\s\S]*?)\};/)?.[1].matchAll(/([A-Za-z][\w]*)\s*:/g)].map((m) => m[1]);
  const alias = Object.fromEntries([...gm.match(/GADGET_MODEL_ALIAS[^=]*=\s*\{([\s\S]*?)\};/)?.[1].matchAll(/(\w+):\s*"(\w+)"/g)]
    .map((m) => [m[1], m[2]]));
  const missing = new Set([...gm.match(/GADGET_MODEL_MISSING[^=]*=\s*\[([^\]]*)\]/)?.[1].matchAll(/[A-Za-z][\w]*/g)].map((m) => m[0]));
  for (const k of kinds) if (!missing.has(k)) addT(`equipo3d/${alias[k] ?? k}.glb`);
} catch { /* respaldo: la cabecera lista las plantillas */ }
for (const f of ["pared_modulo", "pared_modulo_b", "pilar_hangar", "viga_techo", "suelo_modulo", "contenedor_carga"])
  addT(`hall/${f}.glb`);
for (const f of ["mesa_holo", "banco_consolas", "columna_sala", "puesto_modo"]) addT(`sala/${f}.glb`);
addT("shaft/shaft_cabina.glb");
addT("equipo3d/brazo_v2_R.glb"); addT("equipo3d/brazo_v2_L.glb");
addT("equipo3d/brazo_v2_color.webp"); addT("equipo3d/brazo_v2_normal.webp");
addT("equipo3d/brazo_fps.glb"); addT("equipo3d/bota_patada.glb"); addT("equipo3d/sentry_super.glb");

// (b) corpus src/**/*.ts + index.html + bench.html
const corpus = walk(path.join(ROOT, "src")).filter((p) => p.endsWith(".ts"))
  .map((p) => readFileSync(p, "utf8")).join("\n") + "\n" +
  ["index.html", "bench.html"].filter((f) => existsSync(path.join(ROOT, f)))
    .map((f) => readFileSync(path.join(ROOT, f), "utf8")).join("\n");
const gadgetthumbText = (() => { try { return readRel("src/game/gadgetthumb.ts"); } catch { return ""; } })();
const equipoLiteral = /["'`]\.\/equipo\//.test(corpus);
const equipoLiteralInGadgetthumb = /["'`]\.\/equipo\//.test(gadgetthumbText);

const wMinigun = manifest.weapons.find((w) => w.id === "w-minigun") ?? null;
const wMinigunFile = "weapons/modern/w-minigun.glb";
// Por qué el stem aparece en código pero no carga: generator.ts:257 lo cita en ACTION_HINTS y :307 en
// INTEGRATED_MUZZLE, pero byId se construye solo desde el manifiesto (generator.ts:430-432) y el tipo
// minigun queda fuera del botín (generator.ts:454). Sin entrada en el manifiesto, assembler nunca pide el GLB.
const stemInCorpus = (stem) => corpus.includes(stem);

// (d) uri externas de imagen en las cabeceras glTF de TODOS los GLB (solo se lee el chunk JSON)
const glbExternalImages = new Set();
for (const f of assets.files.filter((x) => extOf(x.rel) === ".glb")) {
  let fd;
  try {
    fd = openSync(f.path, "r");
    const head = Buffer.alloc(20); readSync(fd, head, 0, 20, 0);
    if (head.readUInt32LE(0) !== 0x46546c67) continue;
    const len = head.readUInt32LE(12), buf = Buffer.alloc(len);
    readSync(fd, buf, 0, len, 20);
    const gltf = JSON.parse(buf.toString("utf8").replace(/\0+$/, ""));
    const dir = path.posix.dirname(f.rel);
    for (const im of gltf.images ?? []) if (im.uri && !im.uri.startsWith("data:"))
      glbExternalImages.add(path.posix.normalize(path.posix.join(dir, im.uri)));
  } catch { /* GLB ilegible: no aporta referencias */ } finally { if (fd !== undefined) closeSync(fd); }
}

const CAND_EXT = new Set([".glb", ".png", ".jpg", ".jpeg", ".ktx2", ".webp"]);
const IMAGE_EXT = new Set([".png", ".jpg", ".jpeg", ".ktx2", ".webp"]);
const candidates = [], equipoPng = [], referencedCount = { manifest: 0, template: 0, corpus: 0, accessories: 0 };
for (const f of assets.files) {
  const ext = extOf(f.rel); if (!CAND_EXT.has(ext)) continue;
  const base = path.basename(f.rel), stem = base.slice(0, base.length - ext.length);
  if (excludedSet.has(f.rel)) continue; // categoría propia con riesgo, nunca huérfano
  if (IMAGE_EXT.has(ext)) { // (d): ruta exacta, plantilla de imagen o uri de un GLB; el stem no basta
    const exact = corpus.includes(base) || corpus.includes(f.rel) || corpus.includes("./" + f.rel);
    if (templateSet.has(f.rel) || exact || glbExternalImages.has(f.rel)) { referencedCount.template++; continue; }
    const e = { file: f.rel, bytes: f.bytes, mb: r2(MB(f.bytes)),
      reason: "sin ruta de imagen en src/**/*.ts+HTML (d) ni uri en ningún GLB; render/vista de referencia a revisar" };
    candidates.push(e);
    if (f.rel.startsWith("equipo/")) equipoPng.push(e);
    continue;
  }
  if (f.rel.startsWith("weapons/")) { // GLB de armas: cobertura (a) + misc/acc; el stem de id no es una ruta
    if (manifestFiles.has(f.rel.slice("weapons/".length))) { referencedCount.manifest++; continue; }
    if (accSet.has(f.rel)) { referencedCount.accessories++; continue; }
    candidates.push({ file: f.rel, bytes: f.bytes, mb: r2(MB(f.bytes)),
      reason: f.rel === wMinigunFile
        ? "fuera del manifiesto (a): generator.ts:257/307 citan el id, sin entrada en manifest.json (430-432); assembler solo carga entry.file"
        : "fuera del manifiesto (a) y de misc/acc" });
    continue;
  }
  if (templateSet.has(f.rel)) { referencedCount.template++; continue; }
  if (stemInCorpus(stem) || stemInCorpus(base)) { referencedCount.corpus++; continue; }
  candidates.push({ file: f.rel, bytes: f.bytes, mb: r2(MB(f.bytes)), reason: "sin manifiesto (a), sin plantilla (c), stem ausente en corpus (b)" });
}
candidates.sort((a, b) => b.bytes - a.bytes);
equipoPng.sort((a, b) => b.bytes - a.bytes);
const imageCandidates = candidates.filter((c) => IMAGE_EXT.has(extOf(c.file)));
const glbCandidates = candidates.filter((c) => extOf(c.file) === ".glb");
const imageCandidatesMB = r2(MB(imageCandidates.reduce((s, c) => s + c.bytes, 0)));

// ---- 5) servido estimado en dist/ -----------------------------------------------------------------
const pbrBytes = (sub) => pub.files.filter((f) => f.rel.startsWith(sub + "/"))
  .reduce((s, f) => s + f.bytes, 0);
const distEstimate = {
  assetsMB: r2(MB(assets.totalBytes)),
  publicMaterialsMB: r2(MB(pbrBytes("materials"))),
  publicBasisMB: r2(MB(pbrBytes("basis"))),
  publicTotalMB: r2(MB(pub.totalBytes)),
};
distEstimate.totalMB = r2(distEstimate.assetsMB + distEstimate.publicMaterialsMB + distEstimate.publicBasisMB);

// ---- 6) cabeceras OGG de música -------------------------------------------------------------------
function oggInfo(buf) {
  const idIdx = buf.indexOf(Buffer.from([1, ...Buffer.from("vorbis", "latin1")]));
  if (idIdx < 0) return null;
  const channels = buf[idIdx + 11], sampleRate = buf.readUInt32LE(idIdx + 12);
  const nominal = buf.readInt32LE(idIdx + 20);
  let off = 0, lastGranule = -1n;
  while (off + 27 <= buf.length && buf.toString("latin1", off, off + 4) === "OggS") {
    const g = buf.readBigInt64LE(off + 6);
    if (g >= 0n) lastGranule = g;
    const nseg = buf[off + 26];
    let page = 27 + nseg;
    for (let i = 0; i < nseg; i++) page += buf[off + 27 + i];
    if (page <= 0) break;
    off += page;
  }
  const seconds = sampleRate && lastGranule >= 0n ? Number(lastGranule) / sampleRate : 0;
  return { channels, sampleRate, nominalKbps: nominal > 0 ? nominal / 1000 : 0,
    kbps: seconds > 0 ? (buf.length * 8) / seconds / 1000 : 0, seconds };
}
const musicaJsonPath = path.join(ROOT, "assets/music/musica.json");
const musicaText = existsSync(musicaJsonPath) ? readFileSync(musicaJsonPath, "utf8") : "";
const hallPlaylist = [...corpus.matchAll(/HALL_PLAYLIST\s*=\s*\[([^\]]*)\]/g)]
  .flatMap((m) => [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]));
const music = oggFiles.filter((f) => f.rel.startsWith("music/")).map((f) => {
  const stem = path.basename(f.rel, ".ogg");
  let info = null;
  try { info = oggInfo(readFileSync(f.path)); } catch { /* sin cabecera legible */ }
  return { file: f.rel, bytes: f.bytes, mb: r2(MB(f.bytes)), stem,
    enMusicaJson: musicaText.includes(stem), enHallPlaylist: hallPlaylist.includes(stem), ...info,
    seconds: info ? r2(info.seconds) : 0, kbps: info ? r2(info.kbps) : 0, nominalKbps: info ? r2(info.nominalKbps) : 0 };
}).sort((a, b) => b.bytes - a.bytes);
const ambient = music.find((m) => m.stem === "ambient-03") ?? null;
const restMusic = music.filter((m) => m.stem !== "ambient-03");
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };

// Inventario audio por subcarpeta (base medida para palancas ESTIMADAS; la conversión no se ha ejecutado)
const audioBySub = {};
for (const f of assets.files) {
  if (!f.rel.startsWith("sonidos/")) continue;
  const parts = f.rel.split("/");
  const key = parts.length > 2 ? parts[1] : "(sonidos)";
  const e = (audioBySub[key] ??= {});
  const k = extOf(f.rel);
  e[k] = (e[k] ?? 0) + f.bytes;
}

// ---- salida ---------------------------------------------------------------------------------------
const result = {
  generado: "2026-12-24", base: "08354af1",
  assets: { archivos: assets.files.length, mb: r2(MB(assets.totalBytes)), porCarpeta: assets.byFolder, porExtension: assets.byExt },
  public: { archivos: pub.files.length, mb: r2(MB(pub.totalBytes)), porCarpeta: pub.byFolder, porExtension: pub.byExt },
  top40,
  duplicados: {
    exactos: exactDup, oggCanonico: oggDup, oggCanonicoSinExacto: oggDupOnlyStream, wavData: wavDup,
    extraExactoMB: r2(MB(exactDup.reduce((s, g) => s + g.extraBytes, 0))),
    extraOggMB: r2(MB(oggDupOnlyStream.reduce((s, g) => s + g.extraBytes, 0))),
    extraWavMB: r2(MB(wavDup.reduce((s, g) => s + g.extraBytes, 0))),
  },
  manifiesto: {
    armas: manifest.weapons.length, kit: (manifest.kit ?? []).length, iron: (manifest.iron ?? []).length,
    cadenasGlbDistintas: manifestFiles.size, enDisco: manifestOnDisk.length, ausentesEnDisco: manifestMissing,
    glbWeaponsEnDisco: weaponsGlbOnDisk.length,
    accesoriosMiscAcc: accSet.size, accesoriosEnDisco: [...accSet].filter((f) => existsSync(path.join(ROOT, "assets", f))).length,
    wMinigun: { enManifiesto: !!wMinigun, fichero: wMinigunFile, enDisco: existsSync(path.join(ROOT, "assets", wMinigunFile)),
      bytes: sizeOfRel(wMinigunFile), stemEnCorpus: stemInCorpus("w-minigun") },
  },
  excluidas: { n: excluded.length, mb: r2(MB(excluded.reduce((s, e) => s + e.bytes, 0))), lista: excluded },
  plantillaRefs: templateSet.size,
  equipoPngSinCarga: { n: equipoPng.length, mb: r2(MB(equipoPng.reduce((s, e) => s + e.bytes, 0))),
    literalEquipoEnSrc: equipoLiteral, literalEquipoEnGadgetthumb: equipoLiteralInGadgetthumb, lista: equipoPng },
  imagenesSinRuta: { n: imageCandidates.length, mb: imageCandidatesMB, uriExternasEnGlb: glbExternalImages.size,
    porCarpeta: Object.fromEntries(Object.entries(imageCandidates.reduce((a, c) => {
      const k = c.file.split("/")[0]; a[k] = (a[k] ?? 0) + c.bytes; return a;
    }, {})).sort((x, y) => y[1] - x[1]).map(([k, b]) => [k, r2(MB(b))])) },
  glbCandidatos: glbCandidates,
  candidatos: candidates,
  distEstimado: distEstimate,
  musica: { ambient03: ambient, medianaRestoSeg: r2(median(restMusic.map((m) => m.seconds))),
    medianaRestoKbps: r2(median(restMusic.map((m) => m.kbps))), hallPlaylist, lista: music },
  audioPorSubcarpetaSonidos: Object.fromEntries(Object.entries(audioBySub)
    .map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([e, b]) => [e, r2(MB(b))]))])),
};

const L = [];
L.push(`Recursos (24-12, base 08354af1): assets ${mb2(assets.totalBytes)} MB / ${assets.files.length} ficheros; public ${mb2(pub.totalBytes)} MB / ${pub.files.length}.`);
L.push("", "== 1) Por carpeta (assets) ==");
for (const [c, e] of Object.entries(assets.byFolder)) L.push(`${mb2(e.bytes)} MB  ${e.archivos}  ${c}`);
L.push("Por extensión (assets): " + Object.entries(assets.byExt).map(([e, v]) => `${e} ${mb2(v.bytes)} MB`).join(", "));
L.push("Por carpeta (public): " + Object.entries(pub.byFolder).map(([c, e]) => `${c} ${mb2(e.bytes)} MB`).join(", "));
L.push("Por extensión (public): " + Object.entries(pub.byExt).map(([e, v]) => `${e} ${mb2(v.bytes)} MB`).join(", "));
L.push("", "== 2) Top 40 más pesados (assets+public) ==");
top40.forEach((f, i) => L.push(`${String(i + 1).padStart(2)}. ${f.mb.toFixed(2)} MB  ${f.file}`));
L.push("", "== 3) Duplicados ==");
L.push(`Exactos SHA-256: ${exactDup.length} grupos, extra ${result.duplicados.extraExactoMB.toFixed(3)} MB (MEDIDO hash).`);
for (const g of exactDup.slice(0, 10)) L.push(`  exacto x${g.files.length} extra ${g.extraMB.toFixed(3)} MB: ${g.files.join(" = ")}`);
L.push(`OGG canónico (serie 14-17 y CRC 22-25 a cero): ${oggDup.length} grupos; sin contar exactos, ${oggDupOnlyStream.length} grupos, extra ${result.duplicados.extraOggMB.toFixed(3)} MB (MEDIDO hash canónico).`);
for (const g of oggDupOnlyStream) L.push(`  ogg x${g.files.length} extra ${g.extraMB.toFixed(3)} MB: ${g.files.join(" = ")}`);
L.push(`WAV por chunk data: ${wavDup.length} grupos, extra ${result.duplicados.extraWavMB.toFixed(3)} MB (MEDIDO hash de data).`);
L.push("", "== 4) Manifiesto, excluidas y candidatos (método a/b/c en la cabecera) ==");
L.push(`Manifiesto: ${manifest.weapons.length} armas, ${manifest.kit?.length ?? 0} kit, ${manifest.iron?.length ?? 0} iron; cadenas .glb distintas ${manifestFiles.size}, en disco ${manifestOnDisk.length}, ausentes ${manifestMissing.length}; GLB en weapons/ en disco ${weaponsGlbOnDisk.length}; misc/acc (accessories.ts) ${accSet.size} distintos.`);
L.push(`w-minigun: en manifiesto ${wMinigun ? "sí" : "no"}; fichero ${wMinigunFile} en disco ${existsSync(path.join(ROOT, "assets", wMinigunFile)) ? "sí" : "no"} (${mb2(sizeOfRel(wMinigunFile))} MB); stem en corpus ${stemInCorpus("w-minigun")}. El script anterior (cobertura solo a) lo daba por no listado: sin entrada no hay entry.file que cargar (assembler.ts:285); el stem en generator.ts:257/307 es un hint de id muerto (byId desde manifiesto, generator.ts:430-432; fuera del botín, :454).`);
L.push(`Excluidas (categoría propia, NO huérfanas): ${excluded.length} armas, ${result.excluidas.mb.toFixed(2)} MB en disco (MEDIDO manifiesto+disco). Riesgo: generator.ts:432 sigue pudiendo leer armas guardadas; no servirlas exige filtrar o asumir guardadas sin modelo. En ee3469e (17-12) las mismas 40 pesaban 13,24 MB: los GLB bajaron ~73 % desde entonces.`);
L.push(`equipo/*.png: ¿los carga gadgetthumb.ts? literal "./equipo/" en gadgetthumb.ts = ${equipoLiteralInGadgetthumb}, en todo src/**/*.ts = ${equipoLiteral}. gadgetthumb compone figuras 3D y usa loadGadgetModel (equipo3d/*.glb): ${equipoPng.length} PNG, ${result.equipoPngSinCarga.mb.toFixed(2)} MB sin carga probada (renders de referencia; _hoja_lote1.png incluida en este conteo de carpeta).`);
L.push(`Imágenes sin ruta (d): ${imageCandidates.length}, ${imageCandidatesMB.toFixed(2)} MB; uri externas de imagen en GLB del repo: ${glbExternalImages.size} (MEDIDO cabeceras glTF). Por carpeta: ` + Object.entries(result.imagenesSinRuta.porCarpeta).map(([k, m]) => `${k} ${m.toFixed(2)} MB`).join(", ") + ".");
L.push(`Candidatos sin uso (a/b/c para GLB, d para imágenes): ${candidates.length}, ${mb2(candidates.reduce((s, c) => s + c.bytes, 0))} MB (huérfanos por heurística; no se borra nada):`);
for (const c of candidates) L.push(`  ${c.mb.toFixed(2)} MB  ${c.file}  — ${c.reason}`);
L.push("", "== 5) Servido estimado en dist/ ==");
L.push(`vite.config.ts:82 publicDir="assets" copia assets/ entero (${distEstimate.assetsMB.toFixed(2)} MB, incluidas _hoja*.png, CREDITS.md y LEEME.md); pbrStaticPlugin (vite.config.ts:45-48,69-71) copia además public/materials (${distEstimate.publicMaterialsMB.toFixed(2)} MB) y public/basis (${distEstimate.publicBasisMB.toFixed(2)} MB) en closeBundle. Total estimado ${distEstimate.totalMB.toFixed(2)} MB (sin bundle JS/HTML de Vite).`);
L.push("", "== 6) Música: cabeceras OGG ==");
if (ambient) L.push(`ambient-03.ogg: ${ambient.mb.toFixed(2)} MB, ${ambient.kbps.toFixed(0)} kbps efectivos (${ambient.nominalKbps.toFixed(0)} nominales), ${ambient.seconds.toFixed(1)} s, ${ambient.channels} canales; en musica.json = ${ambient.enMusicaJson}, en HALL_PLAYLIST (music.ts:12) = ${ambient.enHallPlaylist}.`);
L.push(`Resto de música (${restMusic.length}): mediana ${result.musica.medianaRestoSeg.toFixed(1)} s, ${result.musica.medianaRestoKbps.toFixed(0)} kbps.`);
L.push("", "Audio en sonidos/ por subcarpeta y extensión (base MEDIDA para palancas ESTIMADAS, conversión no ejecutada):");
for (const [k, v] of Object.entries(result.audioPorSubcarpetaSonidos))
  L.push(`  sonidos/${k}: ` + Object.entries(v).map(([e, m]) => `${e} ${m.toFixed(2)} MB`).join(", "));
L.push("(Nada borrado: este script solo lee.)");

console.log(L.join("\n"));
if (jsonArg) writeFileSync(path.resolve(process.cwd(), jsonArg), JSON.stringify(result, null, 1) + "\n");
