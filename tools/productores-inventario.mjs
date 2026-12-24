// Inventario de productores de claves hacia objetivo/prompt/avisos (tarea productores-textos, base reloj 49e9068d).
// Uso: node tools/productores-inventario.mjs   (desde la raíz; sin dependencias)
// El HUD/avisos pintan por variable (t(h.key), t(tk.key), t(extra.key), t(shaftEv.prompt)… en main.ts:2741-3306):
// aquí se enumeran los PRODUCTORES (quién construye la clave) con cita y dominio real, y cada clave producible
// se expande contra los diccionarios fusionados ES/EN (i18n.ts + i18n-menus.ts encima, como en runtime).
// Literales: say("…")/key:"…"/announce("…") en cada fichero productor. Plantillas: dominio = unión de tipos o
// registro citado, restringido por las guardas de producibilidad del propio sitio (comentadas con línea).
// Clasifica: falta par (incluye producible ausente de ambos), vacía, huecos descuadrados, sin uso (barrido
// completo src/** + index.html), ES=EN. La brújula del radar entra como productor `radar.card.*` de main.ts.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const lineOf = (src, tok) => { const i = src.indexOf(tok); return i < 0 ? 0 : src.slice(0, i).split("\n").length; };
const menus = read("src/i18n-menus.ts"), i18n = read("src/i18n.ts");
const seg = (src, a, b) => src.slice(src.indexOf(a), b ? src.indexOf(b, src.indexOf(a)) : undefined);
function dict(text) {
  const m = new Map();
  for (const x of text.matchAll(/"([a-zA-Z0-9_.\-]+)":\s*"((?:[^"\\]|\\.)*)"/g)) m.set(x[1], x[2]);
  return m;
}
const EN = new Map([...dict(seg(i18n, "const en", "const es")), ...dict(seg(menus, "MENUS_EN", "MENUS_ES"))]);
const ES = new Map([...dict(seg(i18n, "const es", "Object.assign(en")), ...dict(seg(menus, "MENUS_ES"))]);
const unionOf = (file, type) => {
  const src = read(file), at = src.indexOf(`type ${type} =`);
  if (at < 0) return [];
  const segText = src.slice(at, src.indexOf(";", at));
  return [...new Set([...segText.matchAll(/"([A-Za-z0-9_]+)"/g)].map((x) => x[1]))];
};

// --- Productores: clave -> cita; y conteo por productor ---
const produced = new Map(), perProducer = new Map();
const add = (label, key, cite) => {
  if (!perProducer.has(label)) perProducer.set(label, new Set());
  perProducer.get(label).add(key);
  if (!produced.has(key)) produced.set(key, cite);
};
const literals = (label, file, rx) => {
  const src = read(file);
  for (const x of src.matchAll(rx)) add(label, x[1], `${file.replace("src/game/", "")}:${lineOf(src, x[0])}`);
};
const domain = (label, cite, keys) => { for (const k of keys) add(label, k, cite); };

literals("roomtask say/hud", "src/game/roomtask.ts", /"(ob\.[a-zA-Z0-9_.]+|cp\.hackOut)"/g);
domain("roomtask Hack hud vozT", "roomtask.ts:209-210 (k y kT)", ["relay", "go", "link", "far"].flatMap((k) => [`ob.hack.${k}`, `ob.hack.${k}T`]));
domain("roomtask Hunt hud", "roomtask.ts:232 (shield/go + C campaña)", ["shield", "go"].flatMap((k) => [`ob.hunt.${k}`, `ob.hunt.${k}C`]));
literals("roomevent say/hud", "src/game/roomevent.ts", /"(ev\.[a-zA-Z0-9_.]+)"/g);
const evKinds = unionOf("src/game/roomevent.ts", "RoomEventKind");
domain("roomevent warn", "roomevent.ts:64 (merchant sale antes :54)", evKinds.filter((k) => k !== "merchant").map((k) => `ev.${k}.warn`));
domain("roomevent cut", "roomevent.ts:68-70 (spot, no champion/merchant)", ["blackout", "gas", "squad"].map((k) => `ev.${k}.cut`));
domain("roomevent on plantilla", "roomevent.ts:75 (no champion; squad literal :74)", ["blackout", "gas"].map((k) => `ev.${k}.on`));
domain("roomevent hud plantilla", "roomevent.ts:88-91 (no merchant/champion)", ["blackout", "squad", "gas"].flatMap((k) => [`ev.${k}.use`, `ev.${k}.go`]));
literals("dares hud", "src/game/dares.ts", /"(da\.[a-zA-Z0-9_.]+)"/g);
literals("raidextras say/prompt", "src/game/raidextras.ts", /"((?:da|se|sc)\.[a-zA-Z0-9_.]+)"/g);
const dareKinds = unionOf("src/game/secretplan.ts", "DareKind");
const secretSrc = read("src/game/secretplan.ts");
const secretPairs = [...secretSrc.slice(secretSrc.indexOf("export const SECRET_STYLE"), secretSrc.indexOf("};", secretSrc.indexOf("export const SECRET_STYLE"))).matchAll(/(\w+): \{ act: "(\w+)"/g)].map((x) => [x[1], x[2]]);
const themes = secretPairs.map(([theme]) => theme);
domain("raidextras reto start/use", "raidextras.ts:200,279 (DareKind secretplan.ts:35)", dareKinds.flatMap((k) => [`da.${k}.start`, `da.${k}.use`]));
domain("raidextras se.hint tema", "raidextras.ts:219 (SECRET_STYLE secretplan.ts:18)", themes.map((t) => `se.hint.${t}`));
domain("raidextras prompt se tema+act", "raidextras.ts:277 (parejas tema→act de SECRET_STYLE secretplan.ts:18-20, no el cruce completo)", secretPairs.map(([theme, act]) => `se.${act}.${theme}`));
literals("campaignrun hud", "src/game/campaignrun.ts", /"(cp\.[a-zA-Z0-9_.]+)"/g);
const objTypes = unionOf("src/game/campaign.ts", "ObjectiveType");
domain("campaignrun hud default", "campaignrun.ts:243 (fuera del switch :228-242)", ["clear", "retrieve", "reactor"].map((t) => `cp.obj.${t}`));
literals("raid announce", "src/game/raid.ts", /(?:announce|finish)\(\s*"([a-z][a-zA-Z0-9_.]*)"/g);
domain("raid boss ternario", "raid.ts:1762 (core/boss literales junto a sb.)", ["core.goal", "rd.goal.boss"]);
domain("raid cp.done tipo", "raid.ts:463 vía RoomTask; tipos con tarea en campaña :1731,1756 (eliminate→hunt; escort/defend/reactor/hack)", ["eliminate", "escort", "defend", "reactor", "hack"].map((t) => `cp.done.${t}`));
domain("raid ob ok/fail", "raid.ts:465 (TaskKind roomtask.ts:11 × ok/fail)", unionOf("src/game/roomtask.ts", "TaskKind").flatMap((k) => [`ob.${k}.ok`, `ob.${k}.fail`]));
domain("raid cp.ev nivel", "raid.ts:627-629 (sin blackout/merchant/reinforcements, ya mapeados)", unionOf("src/game/campaign.ts", "LevelEventKind").filter((k) => !["blackout", "merchant", "reinforcements"].includes(k)).map((k) => `cp.ev.${k}`));
domain("raid cp.goal tipo", "raid.ts:1759 (cp.goal.${o.type})", objTypes.map((t) => `cp.goal.${t}`));
{
  const sbSrc = read("src/game/stageboss.ts");
  const sbKinds = [...sbSrc.match(/STAGE_BOSS_KINDS[^=]*= \[([^\]]+)\]/)[1].matchAll(/"([a-z]+)"/g)].map((x) => x[1]);
  domain("raid sb.goal jefe-etapa", "raid.ts:1761-1762 (STAGE_BOSS_KINDS stageboss.ts:46)", sbKinds.map((k) => `sb.${k}.goal`));
}
domain("raid ob.goal tarea", "raid.ts:1764 (TaskKind)", unionOf("src/game/roomtask.ts", "TaskKind").map((k) => `ob.goal.${k}`));
domain("raid rd.goal sala", "raid.ts:1765 (con tarea va a ob.goal :1764; si beginTask falla :1732 pone purge: solo purge/waves/timed)", ["purge", "waves", "timed"].map((k) => `rd.goal.${k}`));
domain("raid rd.phase fase", "raid.ts:1804-1806 (bossPhase arranca en 1 y want<=bossPhase sale: solo 2/3)", [2, 3].map((n) => `rd.phase${n}`));
domain("raid ev.mark guía", "raid.ts:893 + roomevent.ts:86,99-109 (solo kinds con spot/guía; champion nace con spot null)", ["blackout", "squad", "gas", "merchant"].map((k) => `ev.mark.${k}`));
literals("waves core announce", "src/game/waves.ts", /"(core\.[a-zA-Z0-9_.]+)"/g);
literals("bossfight announce", "src/game/bossfight.ts", /"(sb\.[a-zA-Z0-9_.]+)"/g);
domain("waves/mod modificador", "wavemods.ts:6 (WaveModifier); waves.ts:142,198; pintura wm.${mod} y wm.d.${mod} en main.ts:1790,2224,2732", unionOf("src/game/wavemods.ts", "WaveModifier").flatMap((k) => [`wm.${k}`, `wm.d.${k}`]));
literals("shaftevents say/prompt", "src/game/shaftevents.ts", /"(sh\.[a-zA-Z0-9_.]+)"/g);
domain("shaftevents sh.pick panel", "shaftevents.ts:375 (Panel :84 safe/risky/contract + ProxyBuff :27)", ["safe", "risky", "contract", ...unionOf("src/game/shaftevents.ts", "ProxyBuff")].map((k) => `sh.pick.${k}`));
domain("shaftevents sh.buff param", "shaftevents.ts:380 ({e} traducido en main.ts:2400, ProxyBuff)", unionOf("src/game/shaftevents.ts", "ProxyBuff").map((k) => `sh.buff.${k}`));
literals("hallprops literales", "src/game/hallprops.ts", /"(hb\.[a-zA-Z0-9_.]+)"/g);
domain("hallprops prompt uso", "hallprops.ts:479 (HallPropId :19 menos furniture: main.ts:3299 va a fs.use)", unionOf("src/game/hallprops.ts", "HallPropId").filter((k) => k !== "furniture").map((k) => `hb.use.${k}`));
{
  const hpSrc = read("src/game/hallprops.ts");
  const stations = [...hpSrc.match(/STATIONS = \[([^\]]+)\]/)[1].matchAll(/"(\w+)"/g)].map((x) => x[1]);
  domain("hallprops estación", "hallprops.ts:83,479 (STATIONS)", stations.map((s) => `hb.st.${s}`));
}
domain("main brújula radar", "main.ts:2777-2778 (radar.card.* con data-i18n; posiciones sin cambios en :2848)", ["n", "ne", "e", "se", "s", "sw", "w", "nw"].map((k) => `radar.card.${k}`));

// --- Uso real global declarado (barrido completo, lección taller/hud-textos) ---
const files = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : p.endsWith(".ts") && files.push(p); } };
walk(join(root, "src"));
const corpusFiles = files.filter((f) => !f.endsWith("i18n.ts") && !f.endsWith("i18n-menus.ts"));
const corpus = corpusFiles.map((f) => readFileSync(f, "utf8")).join("\n") + read("index.html");
const dynPrefixes = [...new Set([...corpus.matchAll(/`([A-Za-z][A-Za-z0-9_.-]*)\$\{/g)].map((x) => x[1]).filter((p) => p.includes(".") && p.length >= 3))];
const usedGlobal = (k) => corpus.includes(k) || dynPrefixes.some((p) => k.startsWith(p) && k.length > p.length);
const placeholders = (v) => [...(v ?? "").matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");
const esc = (s) => (s ?? "—").replaceAll("|", "\\|");

console.log("## Productores (etiqueta: citadas, producibles)");
for (const [label, set] of perProducer) console.log(`- ${label}: ${set.size}`);
const rows = [];
for (const k of [...produced.keys()].sort()) {
  const en = EN.get(k), es = ES.get(k), probs = [];
  if (en === undefined || es === undefined) probs.push(`falta ${en === undefined ? "EN" : "ES"}`);
  if ((en !== undefined && !en.trim()) || (es !== undefined && !es.trim())) probs.push("vacía");
  if (en !== undefined && es !== undefined && placeholders(en) !== placeholders(es)) probs.push(`huecos EN{${placeholders(en)}} ES{${placeholders(es)}}`);
  const ident = en !== undefined && es !== undefined && en === es;
  if (ident) probs.push("ES=EN");
  if (!usedGlobal(k)) probs.push("sin uso");
  rows.push({ k, en, es, probs, ident, cite: produced.get(k) });
}
const c = (f) => rows.filter(f).length;
console.log(`\nUniverso productores: ${rows.length} claves producibles desde ${perProducer.size} sitios.`);
console.log(`Resumen: completas/usadas ${c((r) => !r.probs.length || (r.probs.length === 1 && r.probs[0] === "ES=EN"))}, falta par ${c((r) => r.probs.some((p) => p.startsWith("falta")))}, vacías ${c((r) => r.probs.includes("vacía"))}, huecos descuadrados ${c((r) => r.probs.some((p) => p.startsWith("huecos")))}, sin uso ${c((r) => r.probs.includes("sin uso"))}, ES=EN ${c((r) => r.ident)}.`);
console.log("\n| Clave producible | Productor (cita) | Problema | EN / ES |");
console.log("|---|---|---|---|");
for (const r of rows.filter((r) => r.probs.length)) console.log(`| ${r.k} | ${esc(r.cite)} | ${r.probs.join("; ")} | ${esc(r.en)} / ${esc(r.es)} |`);
console.log(`\nBarrido completo: ${corpusFiles.length} ficheros .ts de src/** + index.html; patrones dinámicos con punto: ${dynPrefixes.length}.`);
console.log("Consumidores por variable en main.ts (solo lectura, ya inventariados en hud-textos): t(tk.key):2741, t(h.key)/t(kindHud):2747, t(ch.key):2750, t(g.tag):2767, t(hallProps.prompt):3300, t(shaftEv.prompt):3303, t(extra.key):3306.");
console.log("Brújula: main.ts:2777-2778 usa radar.card.* con data-i18n (ES SO/O/NO frente a EN SW/W/NW); radarHud (:2848) solo mueve las marcas, sin tocar texto ni posiciones.");
console.log("Fallback: ningún productor declara respaldo ante clave ausente; t() devuelve la propia clave si falta (i18n.ts:437-438), así que una clave producible ausente se vería cruda en pantalla.");
