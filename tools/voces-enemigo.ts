// Voces de enemigo por ESTADO (foedefs.ts:7-15, foesound.ts:149-166): paso, motor, alerta (call),
// daño (hurt), salto (jump) y disparo (synth/pack). La existencia por kind ya se midió en
// enemigos-catalogo (0/41, overcharge por bossfx); aquí: todo estado emitido tiene línea y viceversa.
// Uso: npx vite-node tools/voces-enemigo.ts [semillas=2000] [desde=1]
import "../tests/fakedom";
import { existsSync, readFileSync, statSync } from "node:fs";
import { KINDS } from "../src/game/dummies";
import { FOE_VOICES, STEP_DB, soundsOf } from "../src/game/foedefs";
import { FOE_CALLS, FOE_LOOPS, FOE_SHOTS, renderFoe, variantsOf, type FoeSoundId } from "../src/game/foesynth";
import { rng } from "../src/game/raidgen";

const nums = process.argv.slice(2).filter((a) => /^\d+$/.test(a));
const N = Number(nums[0] ?? 2000), FROM = Number(nums[1] ?? 1);
type Cat = "estadoExiste" | "emisorSinLinea" | "conjuntoSinVoz" | "variantesSeed" | "manifiestoPack" | "clavesDuplicadas" | "recetaSinEmitir";
const cats: Cat[] = ["estadoExiste", "emisorSinLinea", "conjuntoSinVoz", "variantesSeed", "manifiestoPack", "clavesDuplicadas", "recetaSinEmitir"];
const bad: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const att: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const ej: Partial<Record<Cat, string[]>> = {};
const mark = (c: Cat, s: string, fail: boolean) => { att[c]++; if (fail) { bad[c]++; (ej[c] ??= []).length < 6 && ej[c]!.push(s); } };

const SIN_VOZ_DECLARADO = ["condenser", "core", "coremod", "nodule", "overcharge", "pylon"]; // audio-enemigos.test.ts:60
const manifest = JSON.parse(readFileSync("assets/sonidos/manifest.json", "utf8")) as { tipos?: Record<string, { disparo?: string[] }> };
const packOk = (w: string) => {
  const l = manifest.tipos?.[w]?.disparo;
  return Array.isArray(l) && l.length > 0;
};
const voiced = Object.keys(FOE_VOICES).sort();
const usedCalls = new Set<string>(), usedLoops = new Set<string>(), usedShots = new Set<string>();

// --- (a)+(b) por kind × estado: lo emitido tiene receta; lo requerido por declaración, línea ---
for (const [kind, v] of Object.entries(FOE_VOICES)) {
  const k = KINDS[kind];
  mark("estadoExiste", `${kind}: en KINDS`, !k);
  const floors = ["duro", "metal", "blando"] as const;
  const ids = floors.flatMap((f) => soundsOf(kind, f));
  if (v.step) {
    mark("estadoExiste", `${kind} paso:${v.step}`, !(v.step in STEP_DB) || !ids.includes(`paso:${v.step}:duro` as FoeSoundId));
    for (const f of floors) mark("estadoExiste", `${kind} paso:${v.step}:${f}`, !ids.includes(`paso:${v.step}:${f}` as FoeSoundId));
  }
  if (v.loop) { usedLoops.add(v.loop.id); mark("estadoExiste", `${kind} bucle:${v.loop.id}`, !(v.loop.id in FOE_LOOPS) || !ids.includes(`bucle:${v.loop.id}` as FoeSoundId)); }
  for (const [state, c] of [["alerta(call)", v.call], ["daño(hurt)", v.hurt], ["salto(jump)", v.jump]] as const) {
    if (!c) continue;
    usedCalls.add(c);
    mark("estadoExiste", `${kind} ${state}:${c}`, !(c in FOE_CALLS) || !ids.includes(`voz:${c}` as FoeSoundId));
  }
  if (v.shot) {
    if ("synth" in v.shot) { usedShots.add(v.shot.synth); mark("estadoExiste", `${kind} tiro:${v.shot.synth}`, !(v.shot.synth in FOE_SHOTS) || !ids.includes(`tiro:${v.shot.synth}` as FoeSoundId)); }
    else mark("estadoExiste", `${kind} disparoPack:${v.shot.pack}`, !packOk(v.shot.pack));
  }
  // Lo que el emisor pide siempre que hay voz (foesound.ts:149-166) y la declaración exige (audio-enemigos:61):
  mark("emisorSinLinea", `${kind} sin daño(hurt)`, !v.hurt);
  mark("emisorSinLinea", `${kind} sin paso ni motor`, !(v.step || v.loop));
  if (k && !k.shape) mark("emisorSinLinea", `${kind} humanoide sin paso`, !v.step);
  // Alerta sin voz declarada: solo roller (foedefs.ts:36, sin receta "bola" en la unión de foesynth.ts:82-85;
  // el emisor guarda con `v.call &&`, foesound.ts:159, y la declaración exige hurt pero no call, audio-enemigos:61).
  if (!v.call) mark("emisorSinLinea", `${kind} alerta sin call`, kind !== "roller");
}
// (c) conjunto sin voz exacto
const sinVoz = Object.keys(KINDS).filter((k) => !FOE_VOICES[k]).sort();
mark("conjuntoSinVoz", `sinVoz=${sinVoz.join(",")}`, JSON.stringify(sinVoz) !== JSON.stringify([...SIN_VOZ_DECLARADO].sort()));
// Recetas declaradas sin emisor en ningún kind
for (const c of Object.keys(FOE_CALLS)) mark("recetaSinEmitir", `voz:${c}`, !usedCalls.has(c));
for (const l of Object.keys(FOE_LOOPS)) mark("recetaSinEmitir", `bucle:${l}`, !usedLoops.has(l));
for (const s of Object.keys(FOE_SHOTS)) mark("recetaSinEmitir", `tiro:${s}`, !usedShots.has(s));
// Claves duplicadas en el literal (un objeto JS colapsaría la repetida y ponderaría la última)
{
  const src = readFileSync("src/game/foedefs.ts", "utf8");
  const raw = src.slice(src.indexOf("export const FOE_VOICES"), src.indexOf("\n};", src.indexOf("export const FOE_VOICES")));
  const block = raw.slice(raw.indexOf("{")).split("\n").filter((l) => !l.trimStart().startsWith("//")).join("\n");
  const nested = new Set(["step", "call", "hurt", "jump", "loop", "shot", "id", "db", "synth", "pack", "gain", "rate", "pitch", "big", "moving", "gait"]);
  const keys = [...block.matchAll(/(\w+):/g)].map((m) => m[1]).filter((x) => !nested.has(x));
  mark("clavesDuplicadas", `literal=${keys.length} tabla=${voiced.length}`, keys.length !== voiced.length || new Set(keys).size !== keys.length);
}
// Manifiesto del pack (solo lectura): tipos de disparo de enemigo sin duplicar y con fichero >0
for (const w of ["rifle", "sniper", "lmg", "smg", "pistol", "shotgun"]) {
  const l = manifest.tipos?.[w]?.disparo ?? [];
  mark("manifiestoPack", `${w}: n=${l.length} únicos=${new Set(l).size}`, !(l.length > 0 && new Set(l).size === l.length));
  for (const f of l) {
    const p = `assets/sonidos/${f}`;
    mark("manifiestoPack", `${w}:${f}`, !(existsSync(p) && statSync(p).size > 0));
  }
}
// --- Semillas sobre la selección real de variante (foesound.pick): la variante suena ---
const cache = new Map<string, number>();
const peakOf = (id: FoeSoundId, v: number) => {
  const key = `${id}#${v}`;
  let p = cache.get(key);
  if (p === undefined) {
    const x = renderFoe(id, v, 8000);
    p = x.length > 0 && x.every(Number.isFinite) ? Math.max(...x.map(Math.abs)) : 0;
    cache.set(key, p);
  }
  return p;
};
const FLOORS = ["duro", "metal", "blando"] as const;
for (let seed = FROM; seed < FROM + N; seed++) {
  const kind = voiced[seed % voiced.length];
  const ids = soundsOf(kind, FLOORS[seed % 3]);
  const r = rng(seed);
  for (const id of ids) {
    const v = Math.floor(r() * variantsOf(id)); // (la tirada de pick(), foesound.ts:53)
    mark("variantesSeed", `s${seed} ${kind} ${id}#${v}`, !(peakOf(id, v) > 0));
  }
}
const out: Record<string, unknown> = { semillas: [FROM, FROM + N - 1], kindsConVoz: voiced.length, kindsConVozLista: voiced, categorias: {} };
for (const c of cats) (out.categorias as Record<string, unknown>)[c] = { intentos: att[c], violaciones: bad[c], por1000: +(bad[c] * 1000 / Math.max(1, att[c])).toFixed(1), ejemplos: ej[c] ?? [] };
console.log(JSON.stringify(out, null, 1));
