// Modificadores de oleada (wavemods.ts:6-13): catálogo, textos, aplicación y selección pura.
// La selección en partida (waves.ts next, Math.random) y el Dummy son del llamador: se miden por
// parseo citado de sus reglas, no se ejecutan. Uso: npx vite-node tools/modificadores-oleada.ts [semillas=2000] [desde=1]
import "../tests/fakedom";
import { readFileSync } from "node:fs";
import { WAVE_MODIFIERS, type WaveModifier } from "../src/game/wavemods";
import { DAILY_MODS } from "../src/game/challenges";
import { RAID_TRAITS, rollRaid } from "../src/game/raidmissions";
import { generateLevel, LEVELS_PER_STAGE, STAGES } from "../src/game/campaign";
import { KINDS } from "../src/game/dummies";

const nums = process.argv.slice(2).filter((a) => /^\d+$/.test(a));
const N = Number(nums[0] ?? 2000), FROM = Number(nums[1] ?? 1);
const finite = (v: unknown) => typeof v === "number" && Number.isFinite(v);
type Cat = "catalogo" | "textos" | "aplicacion" | "noregen" | "semillasRaid" | "semillasCampana" | "conjuntos";
const cats: Cat[] = ["catalogo", "textos", "aplicacion", "noregen", "semillasRaid", "semillasCampana", "conjuntos"];
const bad: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const att: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const ej: Partial<Record<Cat, string[]>> = {};
const mark = (c: Cat, s: string, fail: boolean) => { att[c]++; if (fail) { bad[c]++; (ej[c] ??= []).length < 6 && ej[c]!.push(s); } };

const IDS = Object.keys(WAVE_MODIFIERS) as WaveModifier[];
const srcWavemods = readFileSync("src/game/wavemods.ts", "utf8");
const srcWaves = readFileSync("src/game/waves.ts", "utf8");
const srcMain = readFileSync("src/game/main.ts", "utf8");
const srcI18n = readFileSync("src/i18n.ts", "utf8");

// --- Catálogo: ids = la unión declarada, campos en rango, recompensa >1, dificultad real (waves.test:8) ---
{
  const union = srcWavemods.match(/export type WaveModifier = ([^;]+);/)?.[1] ?? "";
  const unionIds = [...union.matchAll(/"(\w+)"/g)].map((m) => m[1]).sort();
  mark("catalogo", `unión=${unionIds.join(",")} tabla=${[...IDS].sort().join(",")}`, JSON.stringify(unionIds) !== JSON.stringify([...IDS].sort()));
  mark("catalogo", `ids únicos=${new Set(IDS).size}/${IDS.length}`, new Set(IDS).size !== IDS.length);
  for (const id of IDS) {
    const m = WAVE_MODIFIERS[id];
    const rangesOk = finite(m.speed) && m.speed > 0 && finite(m.hp) && m.hp > 0 && finite(m.dmg) && m.dmg > 0
      && Number.isInteger(m.extraSmall) && m.extraSmall >= 0 && finite(m.reward) && m.reward > 1;
    mark("catalogo", `${id}: ${JSON.stringify(m)}`, !rangesOk);
    if (id !== "noregen") mark("catalogo", `${id} dificultad speed*hp*dmg+extra=${m.speed * m.hp * m.dmg + m.extraSmall}`, !(m.speed * m.hp * m.dmg + m.extraSmall > 1));
  }
}
// --- Textos: nombre y descripción en los dos idiomas; el número de la descripción = el de la tabla ---
{
  const expectedNum: Record<string, number> = {
    fast: Math.round((WAVE_MODIFIERS.fast.speed - 1) * 100),
    tough: Math.round((WAVE_MODIFIERS.tough.hp - 1) * 100),
    swarm: WAVE_MODIFIERS.swarm.extraSmall,
    lethal: Math.round((WAVE_MODIFIERS.lethal.dmg - 1) * 100),
  };
  for (const id of IDS) {
    const names = [...srcI18n.matchAll(new RegExp(`"wm\\.${id}":\\s*"([^"]+)"`, "g"))].map((m) => m[1]);
    const descs = [...srcI18n.matchAll(new RegExp(`"wm\\.d\\.${id}":\\s*"([^"]+)"`, "g"))].map((m) => m[1]);
    mark("textos", `${id} nombre x${names.length} desc x${descs.length}`, names.length !== 2 || descs.length !== 2 || names.some((x) => !x.trim()) || descs.some((x) => !x.trim()));
    if (id === "noregen") mark("textos", `desc noregen=${descs.join(" | ")}`, !descs.every((d) => /regen/i.test(d)));
    else mark("textos", `${id} desc=${descs.join(" | ")} (espera ${expectedNum[id]})`, !descs.every((d) => d.includes(String(expectedNum[id]))));
  }
}
// --- Aplicación citada en waves.ts: multiplicadores con la misma guarda de jefe; selección y recompensa ---
{
  const spawnAt = srcWaves.slice(srcWaves.indexOf("spawnAt("), srcWaves.indexOf("spawnAt(") + 1400);
  mark("aplicacion", "hp con guarda !k.boss", !/M && !k\.boss \? M\.hp : 1/.test(spawnAt));
  mark("aplicacion", "speed con guarda !k.boss", !/M && !k\.boss \? M\.speed : 1/.test(spawnAt));
  mark("aplicacion", "dmg con guarda !k.boss", !/M && !k\.boss \? M\.dmg : 1/.test(spawnAt));
  mark("aplicacion", "extraSmall empuja cyberpistol", !/WAVE_MODIFIERS\[this\.mod\]\.extraSmall[\s\S]{0,120}push\("cyberpistol"\)/.test(srcWaves));
  mark("aplicacion", "reward en onWaveEnd", !/WAVE_MODIFIERS\[this\.mod\]\.reward/.test(srcWaves.slice(srcWaves.indexOf("onWaveEnd"))));
  const next = srcWaves.slice(srcWaves.indexOf("private next()"), srcWaves.indexOf("private next()") + 900);
  mark("aplicacion", "nunca con jefe (warden -> null)", !/boss \? null/.test(next));
  mark("aplicacion", "azar desde la 3.ª (index>=2, 40 %)", !(/index >= 2/.test(next) && /Math\.random\(\) < 0\.4/.test(next)));
  mark("aplicacion", "forzado del día desde la 2.ª (index>=1)", !/forceMod && this\.index >= 1/.test(next));
  // ¿El mech (jefe) puede salir en oleada con modificador? (extraWave lo mete desde la 4.ª par)
  const mechInWaves = /w\.mech = 1/.test(srcWaves.slice(0, srcWaves.indexOf("private next()")));
  mark("aplicacion", `mech en oleadas generadas=${mechInWaves} y boss:true=${KINDS.mech.boss}`, !(mechInWaves && KINDS.mech.boss === true));
}
// --- noregen: efecto fuera de la tabla (bandera del llamador + guarda en PlayerHealth) ---
{
  mark("noregen", "PlayerHealth no regenera con noRegen", !/if \(!this\.noRegen &&/.test(srcWaves));
  mark("noregen", "main fija noRegen al empezar la oleada", !/php\.noRegen = mod === "noregen"/.test(srcMain));
  mark("noregen", "main fija noRegen en campaña", !/noRegen = L\.mod === "noregen"/.test(srcMain));
  mark("noregen", "main fija noRegen en hack", !/noRegen = mobs\.mod === "noregen"/.test(srcMain));
}
// --- Conjuntos de consumidores ⊆ catálogo; el diario = el catálogo entero ---
{
  mark("conjuntos", `DAILY_MODS=${DAILY_MODS.join(",")}`, JSON.stringify([...DAILY_MODS].sort()) !== JSON.stringify([...IDS].sort()));
  const traitMods = Object.entries(RAID_TRAITS).filter(([, t]) => t.mod).map(([k, t]) => `${k}:${t.mod}`);
  mark("conjuntos", `rasgos con mod=${traitMods.join(",")}`, traitMods.some((s) => !IDS.includes(s.split(":")[1] as WaveModifier)));
  const hackMods = srcMain.match(/const mods = \[([^\]]+)\] as const;/)?.[1] ?? "";
  const hackIds = [...hackMods.matchAll(/"(\w+)"/g)].map((m) => m[1]);
  mark("conjuntos", `hack mods=${hackIds.join(",")}`, !hackIds.length || hackIds.some((x) => !IDS.includes(x as WaveModifier)));
  const proc = readFileSync("src/game/procnetlevels.ts", "utf8");
  const procMods = [...proc.matchAll(/mod: "(\w+)"/g)].map((m) => m[1]);
  mark("conjuntos", `niveles a mano mods=${[...new Set(procMods)].join(",")}`, procMods.some((x) => !IDS.includes(x as WaveModifier)));
}
// --- Semillas: raid (sin repetir, recompensa = producto de la tabla) y campaña (nunca en el jefe) ---
for (let seed = FROM; seed < FROM + N; seed++) {
  const run = rollRaid(seed);
  const prod = run.mods.reduce((k, m) => k * WAVE_MODIFIERS[m].reward, 1);
  const credits = Math.round((120 + run.rooms * 35 + run.difficulty * 90) * prod);
  const traitMod = RAID_TRAITS[run.trait].mod;
  mark("semillasRaid", `s${seed} mods=${run.mods.join(",")}`, run.mods.some((m) => !IDS.includes(m)) || new Set(run.mods).size !== run.mods.length
    || run.reward.credits !== credits || (traitMod !== undefined && !run.mods.includes(traitMod)));
  const stage = 1 + (seed % STAGES.length), n = 1 + ((seed * 7) % LEVELS_PER_STAGE);
  const lv = generateLevel(stage, n, seed);
  const isBoss = lv.objectives.some((o) => o.type === "boss");
  mark("semillasCampana", `s${seed} e${stage} n${n} mod=${lv.mod} boss=${isBoss}`, (lv.mod !== null && !IDS.includes(lv.mod)) || (isBoss && lv.mod !== null));
}
const out: Record<string, unknown> = { semillas: [FROM, FROM + N - 1], modificadores: IDS, categorias: {} };
for (const c of cats) (out.categorias as Record<string, unknown>)[c] = { intentos: att[c], violaciones: bad[c], por1000: +(bad[c] * 1000 / Math.max(1, att[c])).toFixed(1), ejemplos: ej[c] ?? [] };
console.log(JSON.stringify(out, null, 1));
