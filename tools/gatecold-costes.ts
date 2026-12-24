// Frío exacto por ancho nuevo de prepare() (gates.ts:127 en esta base; caché shared en :101-105):
// en gateprep-costes (turno 49, citado sin recontar) el primer toque por ancho nuevo dio ~3-9 ms
// pero las pasadas compartían proceso y la caché ya estaba caliente. Aquí cada medición corre en
// un proceso hijo fresco y SECUENCIAL: npx vite-node tools/gatecold-child.ts <ancho>, 2 rondas.
// El arranque del hijo nunca entra en el cronómetro (cada hijo cronometra tras importar).
// Sin sonda en gates.ts: el cronometraje externo del hijo basta y una sonda dentro de prepare()
// contaminaría justo el frío que se mide. Muestra de A para enumerar anchos; sin navegador.
// Uso: npx vite-node tools/gatecold-costes.ts
import "../tests/fakedom";
import { execFileSync } from "node:child_process";
import { rig } from "../tests/salabot";
import { RAID_THEMES, type RaidMap } from "../src/game/raidgen";
import { TASK_KINDS } from "../src/game/roomtask";

const forced = (first: number) => (m: RaidMap) => { m.rooms.filter((x) => x.kind === "fight").forEach((f, k) => { f.goal = TASK_KINDS[(first + k) % TASK_KINDS.length]; f.limit = 0; }); };
type Caso = { id: string; seed: number; opts: Parameters<typeof rig>[0] };
const CASOS: Caso[] = [
  { id: "objetivos-t0", seed: 3, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[0].id }, prep: forced(0) } },
  { id: "objetivos-t5", seed: 503, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[5].id }, prep: forced(5) } },
  { id: "secretas-con", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena", secrets: true } } },
  { id: "secretas-sin", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena" } } },
];

interface Hijo { width: number; ctorMs: number; coldMs: number; warmMs: number; leafMeshes: number; totalMeshesG2: number }

// 1) Anchos de la muestra: distintos y compuertas por ancho (en el padre; no afecta a los hijos).
const porAncho = new Map<number, number>();
const porCaso: Record<string, Record<number, number>> = {};
for (const caso of CASOS) {
  const r = rig(caso.opts, caso.seed);
  const gs = [...(r.raid as unknown as { gates: Map<number, { width: number }[]> }).gates.values()].flat();
  const cuenta: Record<number, number> = {};
  for (const g of gs) { cuenta[g.width] = (cuenta[g.width] ?? 0) + 1; porAncho.set(g.width, (porAncho.get(g.width) ?? 0) + 1); }
  porCaso[caso.id] = cuenta;
  console.log(`${caso.id}: compuertas=${gs.length} anchos=${JSON.stringify(cuenta)}`);
  r.raid.end();
}
const anchos = [...porAncho.keys()].sort((a, b) => a - b);
console.log(`anchos muestra=${anchos.join(",")} totalCompuertasCasos=${[...porAncho.values()].reduce((a, b) => a + b, 0)}`);

// 2) Hijos frescos secuenciales: 2 rondas por ancho. Comando exacto citado en el informe.
const CMD = (w: number) => `npx vite-node tools/gatecold-child.ts ${w}`;
const resultados: { width: number; rondas: Hijo[] }[] = [];
for (const w of anchos) {
  const rondas: Hijo[] = [];
  for (let ronda = 0; ronda < 2; ronda++) {
    const t0 = performance.now();
    let out = "";
    try {
      out = execFileSync("npx", ["vite-node", "tools/gatecold-child.ts", String(w)], { cwd: process.cwd(), encoding: "utf8", timeout: 120000, shell: true });
    } catch (e) {
      console.log(`HIJO FALLIDO ancho=${w} ronda=${ronda + 1} (${CMD(w)}): ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
      continue;
    }
    const wallMs = Math.round(performance.now() - t0);
    const linea = out.split(/\r?\n/).find((l) => l.startsWith("GATECOLD_JSON "));
    if (!linea) { console.log(`HIJO SIN JSON ancho=${w} ronda=${ronda + 1} wallMs=${wallMs}`); continue; }
    const j = JSON.parse(linea.slice("GATECOLD_JSON ".length)) as Hijo;
    rondas.push(j);
    console.log(`ancho=${w} ronda=${ronda + 1}: cold=${j.coldMs}ms warm=${j.warmMs}ms ctor=${j.ctorMs}ms leafMeshes=${j.leafMeshes} (arranque hijo fuera del cronómetro; wall=${wallMs}ms)`);
  }
  resultados.push({ width: w, rondas });
}

const frioPorAncho = resultados.map((x) => ({ width: x.width, coldRondas: x.rondas.map((h) => h.coldMs), warm: x.rondas.map((h) => h.warmMs), leaf: x.rondas[0]?.leafMeshes ?? 0, compuertasMuestra: porAncho.get(x.width) ?? 0 }));
const sumaFrio = (ronda: number) => Math.round(resultados.reduce((a, x) => a + (x.rondas[ronda]?.coldMs ?? 0), 0) * 100) / 100;
console.log(`sumaFrioRonda1=${sumaFrio(0)} sumaFrioRonda2=${sumaFrio(1)}`);
console.log(JSON.stringify({ cmd: "npx vite-node tools/gatecold-child.ts <ancho>", anchos, porCaso, porAncho: Object.fromEntries(porAncho), frioPorAncho, sumaFrioRonda1: sumaFrio(0), sumaFrioRonda2: sumaFrio(1) }, null, 1));
