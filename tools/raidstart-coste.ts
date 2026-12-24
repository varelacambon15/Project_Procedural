// Coste de raid.start en los tests pesados (tarea raidstart-coste): mide en seco, sin la suite
// entera, sobre una muestra reducida citada de tests/objetivos-sala.test.ts:59-60 y
// tests/salas-secretas.test.ts:124, usando el mismo rig() de tests/salabot.ts:36-42.
// Fases observables sin tocar src/: generateRaid aislado (raidgen), planExtras aislado (secretplan),
// prep del test aplicado a un mapa fresco, rig() completo (new Raid + raid.start: end+gen+prep+
// extras+build, raid.ts:276-288) y raid.end() aparte. Lo de dentro de buildMap (raid.ts:928+) NO es
// observable sin instrumentar src/: queda derivado por resta y como petición al carril B.
// Uso: npx vite-node tools/raidstart-coste.ts [--passes 2] [--salida ruta]
import { rig } from "../tests/salabot";
import { generateRaid, RAID_THEMES, type RaidMap, type RaidOptions } from "../src/game/raidgen";
import { planExtras } from "../src/game/secretplan";
import { TASK_KINDS } from "../src/game/roomtask";

const args = process.argv.slice(2);
const argOf = (n: string, d: string) => { const i = args.indexOf(n); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const PASSES = Math.max(1, +(argOf("--passes", "2") || 2));
const SALIDA = argOf("--salida", "docs/raidstart-coste-resultado.json");
const ALL = { secret: 1, shortcut: 1, dare: 1 };

interface Caso { grupo: string; theme: string; seed: number; opt: RaidOptions; secrets: boolean; prep?: (m: RaidMap) => void }
const forced = (first: number) => (m: RaidMap) => { m.rooms.filter((x) => x.kind === "fight").forEach((f, k) => { f.goal = TASK_KINDS[(first + k) % TASK_KINDS.length]; f.limit = 0; }); };

const casos: Caso[] = [];
// objetivos-sala.test.ts:59-60 — temas 0 (s=0..2) y 5 (s=0..1), seed=100*i+17*s+3, rooms 8, prep forced(s*2+i)
for (const [i, ss] of [[0, [0, 1, 2]], [5, [0, 1]]] as const) for (const s of ss) {
  const theme = RAID_THEMES[i].id;
  casos.push({ grupo: "objetivos", theme, seed: 100 * i + 17 * s + 3, opt: { rooms: 8, difficulty: (s % 3) as 0 | 1 | 2, theme }, secrets: false, prep: forced(s * 2 + i) });
}
// salas-secretas.test.ts:124 — tema 0, i=0..2, misma semilla con y sin secrets (doble rig por semilla en el test)
for (let i = 0; i < 3; i++) {
  const theme = RAID_THEMES[0].id, seed = 31 + i * 5711, opt: RaidOptions = { rooms: [6, 8][i % 2], difficulty: 0, theme, objectives: true };
  casos.push({ grupo: "secretas", theme, seed, opt: { ...opt, secrets: ALL }, secrets: true });
  casos.push({ grupo: "secretas", theme, seed, opt, secrets: false });
}

const t = () => performance.now();
const mediana = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };
const rango = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s.length ? [s[0], s[s.length - 1]] : null; };

interface Medida { grupo: string; theme: string; seed: number; secrets: boolean; pass: number; rigMs: number; genMs: number; extrasMs: number | null; prepMs: number | null; endMs: number; repeatStartMs?: number; conteos: { salas: number; pasillos: number; colliders: number; mobsEnCola: number; mallas: number } }
const medidas: Medida[] = [];

for (let pass = 1; pass <= PASSES; pass++) {
  for (const c of casos) {
    const tg0 = t(); generateRaid(c.seed, c.opt); const genMs = t() - tg0;
    let extrasMs: number | null = null;
    if (c.secrets) { const m = generateRaid(c.seed, c.opt); const te0 = t(); planExtras(m, ALL); extrasMs = t() - te0; }
    let prepMs: number | null = null;
    if (c.prep) { const m = generateRaid(c.seed, c.opt); const tp0 = t(); c.prep(m); prepMs = t() - tp0; }
    const r0 = t();
    const r = c.prep ? rig({ raid: c.opt, prep: c.prep }, c.seed) : rig({ raid: c.opt }, c.seed);
    const rigMs = t() - r0;
    let mallas = 0; (r.raid as unknown as { group: { traverse: (f: (o: { isMesh?: boolean }) => void) => void } }).group.traverse((o) => { if (o.isMesh) mallas++; });
    const conteos = { salas: r.map.rooms.length, pasillos: r.map.corridors.length, colliders: r.colliders.length, mobsEnCola: r.states.reduce((n, s) => n + (s.mobs?.length ?? 0), 0), mallas };
    const e0 = t(); r.raid.end(); const endMs = t() - e0;
    const base: Medida = { grupo: c.grupo, theme: c.theme, seed: c.seed, secrets: c.secrets, pass, rigMs: Math.round(rigMs), genMs: Math.round(genMs), extrasMs: extrasMs !== null ? Math.round(extrasMs) : null, prepMs: prepMs !== null ? Math.round(prepMs) : null, endMs: Math.round(endMs), conteos };
    // Repetir start sobre la MISMA instancia (2 casos): incluye end() de la anterior; la resta da el coste de end().
    if ((c.grupo === "objetivos" && c.seed === 3) || (c.grupo === "secretas" && c.secrets && c.seed === 31)) {
      const rs0 = t(); if (c.prep) r.raid.start(c.seed, c.opt, c.prep); else r.raid.start(c.seed, c.opt); base.repeatStartMs = Math.round(t() - rs0);
      r.raid.end();
    }
    medidas.push(base);
    console.log(`pass${pass} ${base.grupo} ${base.theme} seed=${base.seed} secrets=${base.secrets} rig=${base.rigMs}ms gen=${base.genMs}ms extras=${base.extrasMs} prep=${base.prepMs} end=${base.endMs}ms${base.repeatStartMs ? ` repeatStart=${base.repeatStartMs}ms` : ""} ${JSON.stringify(base.conteos)}`);
  }
}

function agg(grupo: string, secrets: boolean | null) {
  const ms = medidas.filter((m) => m.grupo === grupo && (secrets === null || m.secrets === secrets));
  const med = (sel: (m: Medida) => number | null | undefined) => mediana(ms.map(sel).filter((v): v is number => v != null));
  const rigM = med((m) => m.rigMs) ?? 0;
  const genM = med((m) => m.genMs) ?? 0, extM = med((m) => m.extrasMs) ?? 0, prepM = med((m) => m.prepMs) ?? 0;
  return {
    n: ms.length, rig: { medianaMs: rigM, rangoMs: rango(ms.map((m) => m.rigMs)) },
    gen: { medianaMs: genM, sharePct: rigM ? Math.round((genM / rigM) * 1000) / 10 : null },
    extras: { medianaMs: extM, sharePct: rigM ? Math.round((extM / rigM) * 1000) / 10 : null },
    prep: { medianaMs: prepM, sharePct: rigM ? Math.round((prepM / rigM) * 1000) / 10 : null },
    buildDerivado: { medianaMs: Math.max(0, rigM - genM - extM - prepM), sharePct: rigM ? Math.round(((rigM - genM - extM - prepM) / rigM) * 1000) / 10 : null },
    end: { medianaMs: med((m) => m.endMs), rangoMs: rango(ms.map((m) => m.endMs)) },
    repeatStart: ms.filter((m) => m.repeatStartMs != null).map((m) => ({ seed: m.seed, ms: m.repeatStartMs }))
  };
}
const resumen = { muestra: "objetivos: temas 0 (s0-2) y 5 (s0-1) rooms8 con prep forced; secretas: tema 0 i0-2 misma semilla con/sin secrets", passes: PASSES, casos: casos.length, medidas, grupos: { objetivos: agg("objetivos", null), secretasCon: agg("secretas", true), secretasSin: agg("secretas", false) } };
import { writeFileSync } from "node:fs";
writeFileSync(SALIDA, JSON.stringify(resumen, null, 1));
console.log("GRUPOS " + JSON.stringify(resumen.grupos));
console.log("salida: " + SALIDA);
