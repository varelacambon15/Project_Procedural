// sonidos-completos (carril D): todo sonido pedible del pack existe de verdad, sin ids fantasma.
// Node sin deps; parseo citado de las fuentes (no importa TS). Sistemas en alcance:
//   tipos (armas pack, audio.ts:205 solo lectura), efectos (manifest + superficies + llamadas),
//   directos de grenadefx (TIME_SFX), atípicas de sounds.ts. Excluidos con cita, sin reabrir:
//   ambiente (ambiente-zonas), música (musica-transiciones), voces/ia (radio-completa/hallbot).
// Uso: node tools/sonidos-completos.mjs   (exit 1 si hay violaciones duras)
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, posix, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const BASE = join(ROOT, "assets", "sonidos");
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const hard = [], warn = [];
const bad = (m) => hard.push(m);
const note = (m) => warn.push(m);
const norm = (p) => posix.normalize(String(p).replace(/\\/g, "/"));
const escapes = (p) => { const n = norm(p); return n === ".." || n.startsWith("../") || posix.isAbsolute(n) || /^[a-z][a-z0-9+.-]*:/i.test(String(p)); };
const AUDIO = /\.(ogg|mp3|wav|m4a|flac)$/i;
function walk(dir, exts) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p, exts));
    else if (!exts || exts.some((x) => e.name.toLowerCase().endsWith(x))) out.push(p);
  }
  return out;
}
const relBase = (p) => relative(BASE, p).replace(/\\/g, "/");

// --- JSON estricto: detecta claves duplicadas que JSON.parse perdería en silencio ---
function parseJsonStrict(text) {
  let i = 0; const dups = [];
  const ws = () => { while (i < text.length && /\s/.test(text[i])) i++; };
  function str() {
    let out = ""; i++;
    while (i < text.length) {
      const c = text[i++];
      if (c === '"') return out;
      if (c === "\\") { const e = text[i++]; out += e === "n" ? "\n" : e === "t" ? "\t" : e === "r" ? "\r" : e === "u" ? String.fromCharCode(parseInt(text.slice(i, i += 4), 16)) : e; }
      else out += c;
    }
    throw new Error("string sin cerrar");
  }
  function value(path) {
    ws(); const c = text[i];
    if (c === "{") {
      i++; const obj = {}, seen = new Set(); ws();
      if (text[i] === "}") { i++; return obj; }
      for (;;) {
        ws(); const k = str(); if (seen.has(k)) dups.push(`${path}.${k}`); seen.add(k);
        ws(); if (text[i++] !== ":") throw new Error(`falta : en ${path}.${k}`);
        obj[k] = value(`${path}.${k}`); ws();
        if (text[i] === ",") { i++; continue; }
        if (text[i++] === "}") return obj;
        throw new Error(`falta , o } en ${path}`);
      }
    }
    if (c === "[") {
      i++; const arr = []; ws();
      if (text[i] === "]") { i++; return arr; }
      for (;;) { arr.push(value(`${path}[]`)); ws(); if (text[i] === ",") { i++; continue; } if (text[i++] === "]") return arr; throw new Error(`falta , o ] en ${path}`); }
    }
    if (c === '"') return str();
    const m = text.slice(i).match(/^(true|false|null|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/);
    if (!m) throw new Error(`valor inválido en ${path} @${i}`);
    i += m[0].length; return m[0] === "null" ? null : m[0].startsWith("{") ? m[0] : Number(m[0]);
  }
  const v = value("$"); ws();
  if (i < text.length) throw new Error("JSON con resto tras la raíz");
  return { value: v, dups };
}

const manifestRaw = readFileSync(join(BASE, "manifest.json"), "utf8");
const { value: m, dups: dupKeys } = parseJsonStrict(manifestRaw);
for (const d of dupKeys) bad(`clave JSON duplicada: ${d}`);
if (!m.tipos || !m.efectos) bad("manifest sin tipos/efectos (sounds.ts:10)");

// disco (solo lectura: existencia y tamaño)
const disk = new Map(walk(BASE).filter((p) => AUDIO.test(p)).map((p) => [relBase(p), statSync(p).size]));
for (const [f, s] of disk) if (s <= 0) bad(`fichero de audio en disco con tamaño 0: ${f}`);

// --- referencias del manifest ---
const refs = []; // {sys, id, file}
const pushRef = (sys, id, f) => { if (typeof f === "string" && f) refs.push({ sys, id, file: f }); };
for (const [type, t] of Object.entries(m.tipos ?? {})) {
  for (const k of ["disparo", "silenciado", "grave", "lejano", "seco"]) for (const f of t[k] ?? []) pushRef("tipos", `tipos.${type}.${k}`, f);
  for (const v of t.recarga ?? []) for (const p of v.pasos ?? []) pushRef("tipos", `tipos.${type}.recarga:${v.id}`, p.archivo);
  for (const [a, arr] of Object.entries(t.accion ?? {})) for (const f of arr ?? []) pushRef("tipos", `tipos.${type}.accion.${a}`, f);
}
for (const [id, arr] of Object.entries(m.efectos ?? {})) for (const f of arr ?? []) pushRef("efectos", `efectos.${id}`, f);
const flatStorm = (v) => Array.isArray(v) ? v.flatMap(flatStorm) : [v];
for (const [id, v] of Object.entries(m.scifi_storm_psr ?? {})) for (const f of flatStorm(v)) pushRef("scifi", `scifi_storm_psr.${id}`, f);

for (const r of refs) {
  if (escapes(r.file)) bad(`${r.id}: ruta que escapa de assets/sonidos: ${r.file}`);
  else { const n = norm(r.file); if (!disk.has(n)) bad(`${r.id}: fichero ausente en disco: ${r.file}`); }
}
// entradas duplicadas dentro de una misma lista (aviso: pueden ponderar; no es un id duplicado)
{
  const byList = new Map();
  for (const r of refs) { const a = byList.get(r.id) ?? []; a.push(r.file); byList.set(r.id, a); }
  for (const [id, a] of byList) { const c = new Map(); for (const f of a) c.set(f, (c.get(f) ?? 0) + 1); for (const [f, n] of c) if (n > 1) note(`entrada duplicada en la misma lista: ${id}: ${f} ×${n}`); }
}
// ids duplicados de registro: variantes de recarga y claves (las claves ya las caza el parser estricto)
for (const [type, t] of Object.entries(m.tipos ?? {})) {
  const ids = (t.recarga ?? []).map((v) => v.id);
  if (new Set(ids).size !== ids.length) bad(`tipos.${type}: variantes de recarga con id duplicado: [${ids}]`);
  for (const v of t.recarga ?? []) {
    if (!v.pasos?.length) bad(`tipos.${type}.recarga:${v.id}: variante sin pasos`);
    for (const p of v.pasos ?? []) if (!(p.en >= 0 && p.en <= 1)) bad(`tipos.${type}.recarga:${v.id}: paso ${p.evento} con en=${p.en} fuera de [0,1] (LEEME.md:12)`);
  }
}

// --- fuentes citadas ---
const sounds = read("src/game/sounds.ts");
const atypical = new Set([...sounds.matchAll(/"([^"]+\.ogg)"\s*:/g)].map((x) => x[1]));
// tipos de juego que usan el pack: WeaponType (types.ts:3) menos las exclusiones de generator.ts:455
const typesLine = read("src/weapons/types.ts").split(/\r?\n/).find((l) => l.includes("export type WeaponType")) ?? "";
const weaponTypes = [...typesLine.matchAll(/"([a-z]+)"/g)].map((x) => x[1]);
const genLine = read("src/weapons/generator.ts").split(/\r?\n/).find((l) => l.includes("get types()")) ?? "";
const genExcl = new Set([...genLine.matchAll(/"([a-z]+)"/g)].map((x) => x[1]));
const gameTypes = weaponTypes.filter((t) => !genExcl.has(t)); // incluye bullpup
const soundExcl = new Set([...(sounds.match(/if \(type ===[^\n]+/)?.[0].matchAll(/"([a-z]+)"/g) ?? [])].map((x) => x[1])); // sounds.ts:14
const bullpupMap = sounds.match(/type === "([a-z]+)" \? "([a-z]+)"/)?.[2]; // sounds.ts:15
const soundTypeOf = (t) => (soundExcl.has(t) || genExcl.has(t) && t !== "bullpup" && !weaponTypes.includes(t) ? null : t === "bullpup" ? bullpupMap : soundExcl.has(t) ? null : t);
const requestedTypeKeys = new Set(gameTypes.map((t) => soundTypeOf(t)).filter(Boolean));
for (const t of gameTypes) {
  const k = soundTypeOf(t);
  if (genExcl.has(t) || soundExcl.has(t)) continue; // launcher/flamethrower: síntesis (sounds.ts:12)
  if (!k || !m.tipos?.[k]) { bad(`tipo pedido ${t} sin entrada en manifest.tipos`); continue; }
  if (!m.tipos[k].disparo?.length) bad(`tipos.${k}: pedido por ${t} pero sin disparo (sounds.ts:7 lo exige)`);
}
const registeredTypes = Object.keys(m.tipos ?? {});
const unrequestedTypes = registeredTypes.filter((t) => !requestedTypeKeys.has(t));
// selección real de un tipo (replica filesOfType sounds.ts:120-127 con silencedOf :48)
function selectedFiles(typeKey) {
  const t = m.tipos?.[typeKey]; if (!t) return [];
  const out = [...(t.disparo ?? []), ...(t.silenciado ?? []).filter((f) => !atypical.has(f)), ...(t.grave ?? []), ...(t.lejano ?? []), ...(t.seco ?? []),
    ...(t.recarga ?? []).flatMap((v) => v.pasos.map((p) => p.archivo)), ...Object.values(t.accion ?? {}).flat()];
  return [...new Set(out)];
}
const selectedByType = new Set([...requestedTypeKeys].flatMap((k) => selectedFiles(k)));
// atípicas: declaradas en sounds.ts:35-45; deben estar registradas como silenciado y en disco
const silencedAll = new Set(Object.values(m.tipos ?? {}).flatMap((t) => t.silenciado ?? []));
for (const f of atypical) {
  if (escapes(f)) bad(`atípica que escapa: ${f}`);
  if (!silencedAll.has(f)) note(`atípica de sounds.ts sin fila en ningún silenciado del manifest: ${f}`);
  if (!disk.has(norm(f))) bad(`atípica ausente en disco: ${f}`);
}
const atypicalRegistered = [...atypical].filter((f) => silencedAll.has(f));
// acciones pedibles: cycleKind (sounds.ts:77-83) + corredera directa (gun.ts:3782)
const actionKinds = new Set(["cerrojo", "bombeo", "martillo", "corredera"]);
for (const kind of actionKinds) {
  const any = registeredTypes.some((t) => (m.tipos[t].accion?.[kind]?.length ?? 0) > 0);
  if (!any) bad(`acción pedible ${kind}: ningún tipo del manifest la tiene (cycleSounds sounds.ts:84-89)`);
}

// --- efectos pedidos por el código (solo lectura en gun/main/deathsound/surfaces) ---
const srcFiles = walk(join(ROOT, "src"), [".ts"]).map((p) => [relative(ROOT, p).replace(/\\/g, "/"), readFileSync(p, "utf8")]);
const surfText = read("src/game/surfaces.ts");
const surfaces = [...(surfText.match(/SURFACES[^\n]*\[([^\]]*)\]/s)?.[1].matchAll(/"([a-z]+)"/g) ?? [])].map((x) => x[1]);
const stepHas = new Set([...(surfText.match(/STEP_HAS[^\n]*\[([^\]]*)\]/s)?.[1].matchAll(/"([a-z]+)"/g) ?? [])].map((x) => x[1]));
const generated = new Set();
for (const s of surfaces) {
  generated.add(`bala_${s === "rejilla" ? "metal" : s}`); // surfaces.ts:45
  generated.add(`paso_${stepHas.has(s) ? s : s === "arena" ? "hormigon" : s === "cristal" || s === "plastico" ? "baldosa" : "hormigon"}`); // surfaces.ts:47
}
const reqHard = new Set(generated);
const directPaths = new Map(); // ruta directa -> origen
for (const [rel, text] of srcFiles) {
  const lines = text.split(/\r?\n/);
  lines.forEach((line, i) => {
    const at = `${rel}:${i + 1}`;
    for (const mm of line.matchAll(/efectos(?:\?\.)?\.([A-Za-z_][A-Za-z0-9_]*)/g)) reqHard.add(mm[1]);
    for (const mm of line.matchAll(/efectos\s*(?:\?\.)?\[[`'"]([A-Za-z0-9_]+)[`'"]\]/g)) reqHard.add(mm[1]);
    for (const mm of line.matchAll(/\bplayFx\(\s*[`'"]([A-Za-z0-9_]+)[`'"]/g)) reqHard.add(mm[1]);
    for (const mm of line.matchAll(/\bplayKey\(\s*[`'"]([A-Za-z0-9_]+)[`'"]/g)) reqHard.add(mm[1]);
    if (rel.endsWith("deathsound.ts")) for (const mm of line.matchAll(/\blayer\(\s*[`'"]([A-Za-z0-9_]+)[`'"]/g)) reqHard.add(mm[1]);
    for (const mm of line.matchAll(/["'`]([^"'`]+\.(?:ogg|mp3|wav|m4a|flac))["'`]/gi)) {
      const f = mm[1];
      if (f.includes("${") || f.startsWith("./") || f.startsWith("/")) continue;
      if (!directPaths.has(f)) directPaths.set(f, []);
      directPaths.get(f).push(at);
    }
  });
  // alias local de efectos (main.ts: const e = soundManifest?.efectos; e.<id> solo en las líneas del bloque)
  for (const mm of text.matchAll(/(?:const|let|var)\s+([A-Za-z_][\w]*)\s*=\s*soundManifest\s*\?\.\s*efectos\s*;/g)) {
    const alias = mm[1];
    const block = text.slice(mm.index, mm.index + 1600).split(/\r?\n/).slice(0, 14).join("\n");
    for (const x of block.matchAll(new RegExp(`\\b${alias}\\.([A-Za-z_][A-Za-z0-9_]*)`, "g"))) reqHard.add(x[1]);
  }
  // efectos[<var>] con var fijada en las 3 líneas anteriores (grenadefx.ts:193-194)
  lines.forEach((line, i) => {
    for (const mm of line.matchAll(/efectos\s*(?:\?\.)?\[([A-Za-z_][\w]*)\]/g)) {
      const v = mm[1];
      for (let j = i; j >= Math.max(0, i - 2); j--) {
        const a = lines[j].match(new RegExp(`\\b(?:const|let)\\s+(?:[^,;]*,\\s*)?${v}\\s*=\\s*([^;]+)`));
        if (!a) continue;
        for (const x of a[1].matchAll(/["'`]([a-z][a-z0-9_]*)["'`]/g)) reqHard.add(x[1]);
        break;
      }
    }
  });
}
for (const id of [...reqHard].sort()) if (!m.efectos?.[id]?.length) bad(`efecto pedido ${id} sin entrada no vacía en manifest.efectos`);
// mención completa en src (precarga + rutas dinámicas ya registradas): clasifica, no crea fantasmas
const allSrc = srcFiles.map(([, t]) => t).join("\n");
const requestedEffects = new Set(reqHard);
for (const k of Object.keys(m.efectos ?? {})) if (new RegExp(`(^|[^A-Za-z0-9_])${k}([^A-Za-z0-9_]|$)`).test(allSrc)) requestedEffects.add(k);
const unrequestedEffects = Object.keys(m.efectos ?? {}).filter((k) => !requestedEffects.has(k));

// directos en alcance (TIME_SFX de grenadefx.ts:56-62): rutas ya normalizadas contra el pack
const directInScope = [...directPaths.keys()].filter((f) => !atypical.has(f));
for (const f of directInScope) {
  if (escapes(f)) bad(`ruta directa pedida que escapa: ${f} (${directPaths.get(f).join(",")})`);
  else if (!disk.has(norm(f))) bad(`ruta directa pedida ausente en disco: ${f} (${directPaths.get(f).join(",")})`);
}

// --- conteos y clasificación del disco ---
const manSet = new Set(refs.map((r) => norm(r.file)));
const manifestFiles = manSet.size;
const diskAudio = disk.size;
const voicesDisk = [...disk.keys()].filter((f) => f.startsWith("voces/")).length; // excluido (radio.ts:43,81)
const iaDisk = [...disk.keys()].filter((f) => f.startsWith("ia/")).length; // excluido (hallbot.ts:96,212)
const directSet = new Set(directInScope.map(norm));
const otherDisk = [...disk.keys()].filter((f) => !manSet.has(f) && !directSet.has(f) && !f.startsWith("voces/") && !f.startsWith("ia/"));
const stormFiles = new Set(refs.filter((r) => r.sys === "scifi").map((r) => norm(r.file)));
const effReqFiles = new Set([...requestedEffects].flatMap((k) => (m.efectos?.[k] ?? []).map(norm)));
const unreqTypeFiles = new Set(unrequestedTypes.flatMap((k) => selectedFiles(k)));
const unreqEffFiles = new Set(unrequestedEffects.flatMap((k) => (m.efectos?.[k] ?? []).map(norm)));

console.log(`tipos: registrados ${registeredTypes.length} (${registeredTypes.join(",")}); pedidos ${gameTypes.length} tipos -> ${requestedTypeKeys.size} claves; sin uso registrado: ${unrequestedTypes.join(",") || "ninguno"} (${unreqTypeFiles.size} ficheros)`);
console.log(`efectos: registrados ${Object.keys(m.efectos ?? {}).length}; pedidos ${requestedEffects.size}; sin uso registrado: ${unrequestedEffects.join(",") || "ninguno"} (${unreqEffFiles.size} ficheros)`);
console.log(`scifi_storm_psr: bloque extra sin tipo TS (sounds.ts:10 no lo declara) ni consumidor; ${stormFiles.size} ficheros`);
console.log(`atípicas (sounds.ts:35-45): ${atypical.size} rutas; registradas en silenciado ${atypicalRegistered.length}; seleccionables 0 por diseño`);
console.log(`directos TIME_SFX (grenadefx.ts:56-62): ${directInScope.length} rutas`);
console.log(`disco: ${diskAudio} audios = manifest ${manifestFiles} + directos ${directSet.size} + voces excluidas ${voicesDisk} + ia excluida ${iaDisk} + otros ${otherDisk.length}; tamaño>0 en todos: ${[...disk.values()].every((s) => s > 0)}`);
console.log(`seleccionables pedidos: tipos ${selectedByType.size} únicos + efectos ${effReqFiles.size} entradas; manifest único ${manifestFiles} (partición: ${selectedByType.size}+${effReqFiles.size}+${atypicalRegistered.length}+${unreqTypeFiles.size}+${unreqEffFiles.size}+${stormFiles.size})`);
if (otherDisk.length) note(`ficheros en disco sin manifest ni ruta directa (fuera de voces/ia): ${otherDisk.slice(0, 20).join(", ")}${otherDisk.length > 20 ? ` …(+${otherDisk.length - 20})` : ""}`);
for (const w of warn) console.log(`AVISO ${w}`);
if (hard.length) { for (const b of hard) console.log(`VIOLACION ${b}`); console.log(`\nRESULTADO: ${hard.length} violaciones, ${warn.length} avisos`); process.exit(1); }
console.log(`\nRESULTADO: sin violaciones duras (${warn.length} avisos)`);
