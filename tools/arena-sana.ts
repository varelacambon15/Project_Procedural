// Arena de oleadas: mide SOLO lo declarado en arenagen.ts/waves.ts/waves.json sobre datos puros
// (generateArena/mutateArena puros; extraWave puro; KINDS solo como catálogo). Límites reales:
// main.ts:2708 arena.bounds = wavesRoom con z0+0.5 → x ±30, z −75,5..−1,5. Uso: npx vite-node tools/arena-sana.ts [semillas=2000] [desde=1]
import "../tests/fakedom";
import { KINDS } from "../src/game/dummies";
import {
  ACCENTS, ARENA_PATTERNS, ARENA_THEME_ACCENT, ARENA_THEME_IDS, generateArena, mutateArena,
  type ArenaBounds, type ArenaLayout, type ArenaThemeId,
} from "../src/game/arenagen";
import { extraWave } from "../src/game/waves";
import wavesData from "../src/data/waves.json";

const nums = process.argv.slice(2).filter((a) => /^\d+$/.test(a));
const N = Number(nums[0] ?? 2000), FROM = Number(nums[1] ?? 1);
const B: ArenaBounds = { x0: -30, x1: 30, z0: -75.5, z1: -1.5 };
const MID = (B.x0 + B.x1) / 2;
const PIECES = new Set(["crate", "wall", "pillar", "barrier", "pylon", "container"]);
const DRESS = new Set(["facade", "containerstack", "rubble", "truss", "pylon", "cable", "coil", "hazard"]);
const CENTER_OF: Record<ArenaThemeId, string> = { ruin: "tower", hangar: "gantry", substation: "transformer" };
const overlap = (a: { x: number; z: number; w: number; d: number }, b: { x: number; z: number; w: number; d: number }, pad = 0) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 + pad && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + pad;
const inside = (c: { x: number; z: number; w: number; d: number }) =>
  c.x - c.w / 2 >= B.x0 && c.x + c.w / 2 <= B.x1 && c.z - c.d / 2 >= B.z0 && c.z + c.d / 2 <= B.z1;
const inZone = (c: ArenaLayout["covers"][number], e: NonNullable<ArenaLayout["event"]>) => overlap(c, e, 1);

type Cat = "dentro" | "solapes" | "cuenta" | "pasillo" | "spawnLine" | "determinismo" | "determinismoGeom" | "mutante" | "metroDespejado" | "dressingSolape" | "catalogo" | "jefeOleadas" | "kindsOleadas" | "mechOleadas" | "spawnDentro";
const cats: Cat[] = ["dentro", "solapes", "cuenta", "pasillo", "spawnLine", "determinismo", "determinismoGeom", "mutante", "metroDespejado", "dressingSolape", "catalogo", "jefeOleadas", "kindsOleadas", "mechOleadas", "spawnDentro"];
const bad: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const att: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const ej: Partial<Record<Cat, string[]>> = {};
const mark = (c: Cat, s: string, fail: boolean) => { att[c]++; if (fail) { bad[c]++; (ej[c] ??= []).length < 5 && ej[c]!.push(s); } };

const checkLayout = (a: ArenaLayout, tag: string, themed: boolean) => {
  const solapes = a.covers.some((c, i) => a.covers.slice(i + 1).some((o) => overlap(c, o)) || (a.center ? overlap(c, a.center) : false));
  mark("solapes", tag, solapes);
  const dSol = a.covers.some((c) => a.dressing.filter((d) => d.solid).some((d) => overlap(c, d)));
  mark("dressingSolape", tag, dSol);
  return { solapes, dSol };
};

for (let seed = FROM; seed < FROM + N; seed++) {
  const modes: (ArenaThemeId | undefined)[] = [undefined, ...ARENA_THEME_IDS];
  for (const theme of modes) {
    const tag = `s${seed} ${theme ?? "clásica"}`;
    const a = generateArena(seed, B, 22, theme);
    mark("dentro", tag, [...a.covers, ...(a.center ? [a.center] : []), ...a.dressing.filter((d) => d.solid)].some((c) => !inside(c)));
    checkLayout(a, tag, !!theme);
    mark("cuenta", `${tag} n=${a.covers.length}`, theme ? !(a.covers.length <= 22 && a.covers.length >= 18) : a.covers.length !== 22);
    const pasillo = a.covers.some((c) => c.x + c.w / 2 > MID - 3 && c.x - c.w / 2 < MID + 3 && c.z - c.d / 2 < B.z0 + 14);
    mark("pasillo", tag, pasillo);
    const spawn = a.covers.some((c) => Math.abs(wavesData.spawnZ - c.z) < c.d / 2 && c.x + c.w / 2 > -wavesData.spawnWidth / 2 && c.x - c.w / 2 < wavesData.spawnWidth / 2);
    mark("spawnLine", tag, spawn);
    const catBad = a.covers.some((c) => !PIECES.has(c.kind)) || a.dressing.some((d) => !DRESS.has(d.kind))
      || (theme ? a.center?.kind !== CENTER_OF[theme] || a.lanes.length !== 3 || !ARENA_THEME_IDS.includes(a.theme)
        || a.accent !== ARENA_THEME_ACCENT[theme] || !a.pattern || !(ARENA_PATTERNS as readonly string[]).includes(a.pattern)
        : a.center !== null || a.lanes.length !== 0 || a.dressing.length !== 0 || a.event !== null || !ACCENTS.includes(a.accent));
    mark("catalogo", tag, catBad);
    const a2 = generateArena(seed, B, 22, theme);
    mark("determinismo", tag, JSON.stringify(a2) !== JSON.stringify(a));
    const strip = (l: ArenaLayout) => JSON.stringify({ ...l, covers: l.covers.map(({ id: _i, ...c }) => c), dressing: l.dressing.map(({ id: _i, ...c }) => c) });
    mark("determinismoGeom", tag, strip(a2) !== strip(a));
    // Mutaciones (cadena de 3, como en partida al pasar oleadas/jefe)
    let prev = a;
    for (let step = 1; step <= 3; step++) {
      const m = mutateArena(prev, B), mtag = `${tag} mut${step}`;
      const hitsC = m.center ? m.covers.some((c) => overlap(c, m.center!, 2.2)) : false;
      const eventKind = (["collapse", "fog", "metro"] as const)[(m.stage - 1) % 3];
      const mutBad = m.covers.some((c) => !inside(c)) || m.covers.some((c, i) => m.covers.slice(i + 1).some((o) => overlap(c, o)))
        || hitsC || m.accent === prev.accent || !ACCENTS.includes(m.accent) || m.stage !== prev.stage + 1
        || m.covers.length > prev.covers.length + 2
        || (theme ? m.event?.kind !== eventKind : m.event !== null);
      mark("mutante", `${mtag} n=${m.covers.length} ev=${m.event?.kind ?? "-"}`, mutBad);
      if (m.event?.kind === "metro") mark("metroDespejado", `${mtag} covers=${m.covers.filter((c) => inZone(c, m.event!)).length}`, m.covers.some((c) => inZone(c, m.event!)));
      checkLayout(m, mtag, !!theme);
      prev = m;
    }
  }
}

// Oleadas: composición pura (diseño + extraWave), sin semilla (el barajado/modificador es del llamador).
mark("spawnDentro", `spawn x±${wavesData.spawnWidth / 2} z=${wavesData.spawnZ}`, !(-wavesData.spawnWidth / 2 >= B.x0 && wavesData.spawnWidth / 2 <= B.x1 && wavesData.spawnZ >= B.z0 && wavesData.spawnZ <= B.z1));
for (let w = 1; w <= 100; w++) {
  const comp = (w <= wavesData.waves.length ? wavesData.waves[w - 1] : extraWave(w - wavesData.waves.length, w)) as Record<string, number>;
  const boss = w % wavesData.bossEvery === 0;
  mark("jefeOleadas", `oleada ${w}: warden=${comp.warden ?? 0}`, (comp.warden ?? 0) !== (boss ? 1 : 0));
  for (const [k, n] of Object.entries(comp)) mark("kindsOleadas", `oleada ${w}: ${k}=${n}`, !(k in KINDS) || !(n > 0));
  if (w > wavesData.waves.length) {
    const n = w - wavesData.waves.length;
    mark("mechOleadas", `oleada ${w} (n=${n}): mech=${comp.mech ?? 0}`, (comp.mech ?? 0) !== (!boss && n >= 4 && n % 2 === 0 ? 1 : 0));
  }
}
const out: Record<string, unknown> = { semillas: [FROM, FROM + N - 1], limites: B, categorias: {} };
for (const c of cats) (out.categorias as Record<string, unknown>)[c] = { intentos: att[c], violaciones: bad[c], por1000: +(bad[c] * 1000 / Math.max(1, att[c])).toFixed(1), ejemplos: ej[c] ?? [] };
console.log(JSON.stringify(out, null, 1));
