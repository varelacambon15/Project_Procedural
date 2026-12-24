// Ficha del clon: catálogo estático (dummies.ts KINDS/enemymodels.ts) frente a registro runtime (clonehunt.ts:371-372).
// Datos puros ejecutados (KINDS, HUMANOID_FOR_KIND, FOE_VOICES, enemyWeapon); calentamiento de main.ts:1689 por parseo citado.
// Uso: npx vite-node tools/clone-ficha.ts [semillas=2000] [desde=1]
import "../tests/fakedom";
import { readFileSync } from "node:fs";
import { KINDS, enemyWeapon } from "../src/game/dummies";
import { HUMANOID_FOR_KIND, HUMANOID_HEIGHT, HUMANOID_SHAPES, HUMANOID_SILUETA, humanoidFor } from "../src/game/enemymodels";
import { FOE_VOICES } from "../src/game/foedefs";
import { rng } from "../src/game/raidgen";

const nums = process.argv.slice(2).filter((a) => /^\d+$/.test(a));
const N = Number(nums[0] ?? 2000), FROM = Number(nums[1] ?? 1);
type Cat = "catalogo" | "campos" | "modelo" | "voz" | "consumidores" | "semillas";
const cats: Cat[] = ["catalogo", "campos", "modelo", "voz", "consumidores", "semillas"];
const bad: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const att: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const ej: Partial<Record<Cat, string[]>> = {};
const mark = (c: Cat, s: string, fail: boolean) => { att[c]++; if (fail) { bad[c]++; (ej[c] ??= []).length < 6 && ej[c]!.push(s); } };

const srcHunt = readFileSync("src/game/clonehunt.ts", "utf8");
const srcDummies = readFileSync("src/game/dummies.ts", "utf8");
const srcMain = readFileSync("src/game/main.ts", "utf8");
const srcE12 = readFileSync("tests/e12.test.ts", "utf8");
const srcAudioTest = readFileSync("tests/audio-enemigos.test.ts", "utf8");
const clone = KINDS.clone;

// --- Catálogo: presente en estático y sin registro runtime con cast ---
{
  mark("catalogo", "clone ausente de KINDS estático (dummies.ts:71)", !clone);
  mark("catalogo", "registro runtime K.clone en clonehunt.ts:371-372", /K\.clone = \{/.test(srcHunt) || /Record<string, unknown>/.test(srcHunt.split("\n")[370] ?? ""));
  mark("catalogo", "spawn único hooks.spawn(\"clone\") (clonehunt.ts:375)", [...srcHunt.matchAll(/hooks\.spawn\("clone"/g)].length !== 1);
  for (const [k, v] of Object.entries(KINDS)) {
    mark("catalogo", `${k}: key=${v.key}`, v.key !== k);
    mark("catalogo", `${k}: health/level<=0`, !(v.health > 0 && v.level > 0));
  }
}
// --- Campos del literal frente al tipo Kind (dummies.ts:46-57) ---
{
  const gunUnion = [...(srcDummies.match(/gun\?: ([^;]+);/)?.[1] ?? "").matchAll(/"(\w+)"/g)].map((m) => m[1]);
  mark("campos", `health=${clone?.health}`, !clone || !(clone.health > 0));
  mark("campos", `level=${clone?.level}`, !clone || !(clone.level > 0));
  mark("campos", `gun=${clone?.gun} ∉ unión ${gunUnion.join("|")}`, !clone?.gun || !gunUnion.includes(clone.gun));
  mark("campos", `cy=${clone?.cy} top=${clone?.top}`, !clone || !(clone.cy != null && clone.top != null && clone.cy > 0 && clone.cy < clone.top));
  mark("campos", "con shape/boss/fixed (no es el literal del clon)", !clone || clone.shape != null || clone.boss != null || clone.fixed != null);
  mark("campos", "sin scale (literal sin escalar: clonehunt.ts:372)", !clone || clone.scale != null);
}
// --- Modelo: soldado_base con altura y silueta declaradas ---
{
  const m = humanoidFor("clone");
  mark("modelo", `humanoidFor(clone)=${m}`, m !== "soldado_base");
  mark("modelo", "soldado_base fuera de HUMANOID_SHAPES", !m || !HUMANOID_SHAPES.includes(m));
  mark("modelo", "sin HUMANOID_HEIGHT[soldado_base]", !m || !(HUMANOID_HEIGHT[m] > 0));
  mark("modelo", "sin entrada en HUMANOID_SILUETA (silueta1612.test.ts:62 la exige por tipo)", !HUMANOID_SILUETA.clone);
  for (const k of Object.keys(HUMANOID_FOR_KIND)) mark("modelo", `${k} en HUMANOID_FOR_KIND sin ficha en KINDS`, !(k in KINDS));
}
// --- Voz: exactamente una vía (receta existente o conjunto sin voz declarado actualizado) ---
const muteSet = [...(srcAudioTest.match(/filter\(\(k\) => !FOE_VOICES\[k\]\)\.sort\(\)\)\.toEqual\(\[([^\]]+)\]\)/)?.[1] ?? "").matchAll(/"(\w+)"/g)].map((m) => m[1]);
const voiceClone = FOE_VOICES.clone;
{
  const conReceta = !!voiceClone && !!(voiceClone.step || voiceClone.loop) && !!voiceClone.hurt;
  const mudoDeclarado = muteSet.includes("clone") && !voiceClone;
  mark("voz", `FOE_VOICES.clone=${voiceClone ? JSON.stringify(voiceClone) : "ausente"}; conjuntoSinVoz=${muteSet.join(",")}`, conReceta === mudoDeclarado);
  for (const [k, v] of Object.entries(FOE_VOICES)) {
    mark("voz", `${k}: receta sin step/loop o sin hurt`, !(v.step || v.loop) || !v.hurt);
    mark("voz", `${k}: voz sin ficha en KINDS`, !(k in KINDS));
    if (k in KINDS && !KINDS[k].shape) mark("voz", `${k}: humanoide sin step`, !v.step);
  }
}
// --- Consumidores del catálogo: subconjuntos sanos y enumeraciones citadas inocuas ---
{
  const sinVoz = Object.keys(KINDS).filter((k) => !FOE_VOICES[k]).sort();
  mark("consumidores", `sinVoz=${sinVoz.join(",")} ≠ declarado en audio-enemigos.test.ts:60 (${muteSet.join(",")})`, JSON.stringify(sinVoz) !== JSON.stringify([...muteSet].sort()));
  const maniqui = [...(srcE12.match(/MANIQUI = new Set\(\[([^\]]+)\]\)/)?.[1] ?? "").matchAll(/"(\w+)"/g)].map((m) => m[1]);
  mark("consumidores", `clone dentro de MANIQUI de e12.test.ts:68 (${maniqui.join(",")})`, maniqui.includes("clone"));
  mark("consumidores", "main.ts:1689 ya no enumera Object.keys(KINDS) para calentar shaders", !/for \(const k of Object\.keys\(KINDS\)\)/.test(srcMain));
  mark("consumidores", "FOE_VOICES con claves fuera de KINDS", Object.keys(FOE_VOICES).some((k) => !(k in KINDS)));
}
// --- Semillas: la ficha resuelve igual en cualquier semilla (spawn + arma) ---
for (let seed = FROM; seed < FROM + N; seed++) {
  const r = rng(seed); r(); // (semilla consumida como en las demás herramientas)
  const ok = !!KINDS.clone && enemyWeapon("clone") === "rifle" && humanoidFor("clone") === "soldado_base";
  mark("semillas", `s${seed}: KINDS.clone=${!!KINDS.clone} enemyWeapon=${enemyWeapon("clone")} modelo=${humanoidFor("clone")}`, !ok);
}

const sinVoz = Object.keys(KINDS).filter((k) => !FOE_VOICES[k]).sort();
const out: Record<string, unknown> = {
  semillas: [FROM, FROM + N - 1],
  obs: { kinds: Object.keys(KINDS).length, cloneEnKinds: "clone" in KINDS, sinVoz, vozClone: voiceClone ?? null, modeloClone: humanoidFor("clone"), warmEnumerariaClone: "clone" in KINDS },
  categorias: {},
};
for (const c of cats) (out.categorias as Record<string, unknown>)[c] = { intentos: att[c], violaciones: bad[c], por1000: +(bad[c] * 1000 / Math.max(1, att[c])).toFixed(1), ejemplos: ej[c] ?? [] };
console.log(JSON.stringify(out, null, 1));
