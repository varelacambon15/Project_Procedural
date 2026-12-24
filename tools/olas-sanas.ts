// Oleadas de supervivencia y defensa: mide SOLO lo declarado en waves.ts/waves.json/defense.ts
// sobre datos puros (extraWave + waves de diseño; coreWave con rng sembrado como dmode.rnd en main).
// La composición de supervivencia no depende de semilla (replicar Waves.next waves.ts:192 por oleada);
// se barre 1..2000 en la misma forma que las demás herramientas. Uso: npx vite-node tools/olas-sanas.ts [semillas=2000] [desde=1]
import "../tests/fakedom";
import { KINDS } from "../src/game/dummies";
import { extraWave } from "../src/game/waves";
import { coreWave } from "../src/game/defense";
import { rng } from "../src/game/raidgen";
import wavesData from "../src/data/waves.json";

const nums = process.argv.slice(2).filter((a) => /^\d+$/.test(a));
const N = Number(nums[0] ?? 2000), FROM = Number(nums[1] ?? 1);
const MANIQUI = new Set(["small", "basic", "large", "sturdy", "elite", "gunner"]); // waves.ts:53 (maniquíes ni tirador)

type Cat = "kindsCatalogo" | "sinManiqui" | "conteoCero" | "oleadaVacia" | "jefeExacto" | "mechRule" | "escalado" | "defKinds" | "defVacia" | "defJefe" | "defLongitud" | "spawnDatos";
const cats: Cat[] = ["kindsCatalogo", "sinManiqui", "conteoCero", "oleadaVacia", "jefeExacto", "mechRule", "escalado", "defKinds", "defVacia", "defJefe", "defLongitud", "spawnDatos"];
const bad: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const att: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const ej: Partial<Record<Cat, string[]>> = {};
const mark = (c: Cat, s: string, fail: boolean) => { att[c]++; if (fail) { bad[c]++; (ej[c] ??= []).length < 5 && ej[c]!.push(s); } };

const total = (comp: Record<string, number>) => Object.values(comp).reduce((a, b) => a + b, 0);

for (let seed = FROM; seed < FROM + N; seed++) {
  // --- Supervivencia: oleadas 1..60 (diseño 1-5, generadas 6-60 vía extraWave como waves.ts:192) ---
  let prevTotal = -1, prevKinds = new Map<string, number>(), escalaBad = "";
  for (let w = 1; w <= 60; w++) {
    const comp = (w <= wavesData.waves.length ? wavesData.waves[w - 1] : extraWave(w - wavesData.waves.length, w)) as Record<string, number>;
    const boss = w % wavesData.bossEvery === 0;
    mark("jefeExacto", `s${seed} oleada ${w}: warden=${comp.warden ?? 0}`, (comp.warden ?? 0) !== (boss ? 1 : 0));
    mark("oleadaVacia", `s${seed} oleada ${w}`, total(comp) <= 0);
    for (const [k, n] of Object.entries(comp)) {
      mark("kindsCatalogo", `s${seed} oleada ${w}: ${k}`, !(k in KINDS));
      mark("sinManiqui", `s${seed} oleada ${w}: ${k}`, MANIQUI.has(k));
      mark("conteoCero", `s${seed} oleada ${w}: ${k}=${n}`, !(n > 0));
    }
    if (w > wavesData.waves.length) {
      const n = w - wavesData.waves.length;
      mark("mechRule", `s${seed} oleada ${w} (n=${n}): mech=${comp.mech ?? 0}`, (comp.mech ?? 0) !== (!boss && n >= 4 && n % 2 === 0 ? 1 : 0));
    }
    // Escalado declarado (waves.ts:46,167): secuencia generada sin jefe no decrece (total y por tipo; mech oscila por su regla propia)
    if (w > wavesData.waves.length && !boss) {
      const t = total(comp);
      if (t < prevTotal) escalaBad = `s${seed} oleada ${w}: total ${prevTotal}->${t}`;
      for (const [k, v] of Object.entries(comp)) {
        if (k !== "mech" && v < (prevKinds.get(k) ?? 0)) escalaBad = `s${seed} oleada ${w}: ${k} ${(prevKinds.get(k) ?? 0)}->${v}`;
      }
      // (tipos que desaparecen también cuentan: se comparan contra el mapa previo completo abajo)
      for (const [k, v] of prevKinds) if (k !== "mech" && !(k in comp)) escalaBad = `s${seed} oleada ${w}: ${k} ${v}->0`;
      prevTotal = t; prevKinds = new Map(Object.entries(comp));
    }
  }
  mark("escalado", escalaBad || `s${seed}`, escalaBad !== "");
  // --- Defensa: coreWave con flujo rng continuo sembrado (como dmode.rnd, main.ts:2505) ---
  const r = rng(seed);
  for (let w = 1; w <= 40; w++) {
    const q = coreWave(w, r), boss = w % 5 === 0;
    mark("defVacia", `s${seed} oleada ${w}`, q.length === 0);
    mark("defJefe", `s${seed} oleada ${w}: warden=${q.filter((k) => k === "warden").length}`, q.filter((k) => k === "warden").length !== (boss ? 1 : 0));
    mark("defLongitud", `s${seed} oleada ${w}: len=${q.length} esperada=${8 + Math.floor(w * 3) + (boss ? 1 : 0)}`, q.length !== 8 + Math.floor(w * 3) + (boss ? 1 : 0));
    for (const k of q) {
      mark("defKinds", `s${seed} oleada ${w}: ${k}`, !(k in KINDS) || MANIQUI.has(k));
    }
  }
}
// Puntos de aparición (datos): la línea cae en la sala (x ±30, z −76..−1,5; world wavesRoom).
// Las posiciones concretas las elige el llamador con Math.random (waves.ts:205): NO se miden aquí.
mark("spawnDatos", `x±${wavesData.spawnWidth / 2} z=${wavesData.spawnZ}`, !(-wavesData.spawnWidth / 2 >= -30 && wavesData.spawnWidth / 2 <= 30 && wavesData.spawnZ >= -76 && wavesData.spawnZ <= -1.5));
const out: Record<string, unknown> = { semillas: [FROM, FROM + N - 1], categorias: {} };
for (const c of cats) (out.categorias as Record<string, unknown>)[c] = { intentos: att[c], violaciones: bad[c], por1000: +(bad[c] * 1000 / Math.max(1, att[c])).toFixed(1), ejemplos: ej[c] ?? [] };
console.log(JSON.stringify(out, null, 1));
