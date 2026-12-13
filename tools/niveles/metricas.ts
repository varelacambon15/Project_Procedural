// Métricas de variedad de plantas del generador de niveles (segunda pasada, punto 31).
// Uso: npx vite-node tools/niveles/metricas.ts [nº semillas]
// Mide, sobre N semillas: formas de planta distintas, bucles del grafo (E − V + 1 por componente) y % de salas
// rectangulares (planta `box` sin niveles). Imprime una tabla por semilla y el resumen.
import { VERTICAL_STYLES, generateRaid } from "../../src/game/raidgen";

const N = Number(process.argv[2] ?? 20);

const isRect = (r: { shape: string; style: string }) => r.shape === "box" && !VERTICAL_STYLES.includes(r.style as never);
const loops = (rooms: number, corridors: number) => corridors - rooms + 1; // (un solo componente conexo)

let totRooms = 0, totRect = 0, totFight = 0, totFightRect = 0, totLoops = 0;
const shapes = new Map<string, number>();

console.log("sem  tema        salas rect  %rect  combate rectC %comb  bucles formas");
for (let s = 0; s < N; s++) {
  const seed = 1 + s * 7;
  const m = generateRaid(seed, { rooms: 6, difficulty: 2 });
  const fight = m.rooms.filter((r) => r.kind === "fight" || r.kind === "boss");
  const rect = m.rooms.filter(isRect).length, frect = fight.filter(isRect).length;
  const lp = loops(m.rooms.length, m.corridors.length);
  const used = new Set(m.rooms.map((r) => r.shape));
  for (const r of m.rooms) shapes.set(r.shape, (shapes.get(r.shape) ?? 0) + 1);
  totRooms += m.rooms.length; totRect += rect; totFight += fight.length; totFightRect += frect; totLoops += lp;
  console.log(`${String(seed).padEnd(3)} ${m.theme.padEnd(10)} ${String(m.rooms.length).padEnd(5)} ${String(rect).padEnd(5)} ${((rect / m.rooms.length) * 100).toFixed(0).padStart(4)}%  ${String(fight.length).padEnd(4)} ${String(frect).padEnd(4)} ${((frect / fight.length) * 100).toFixed(0).padStart(4)}%  ${String(lp).padEnd(5)} ${[...used].sort().join(",")}`);
}
console.log("\nRESUMEN", N, "semillas");
console.log(`  salas totales ${totRooms}, rectangulares ${totRect} (${((totRect / totRooms) * 100).toFixed(1)}%)`);
console.log(`  salas de combate ${totFight}, rectangulares ${totFightRect} (${((totFightRect / totFight) * 100).toFixed(1)}%)`);
console.log(`  bucles totales ${totLoops} (media ${(totLoops / N).toFixed(2)} por mapa)`);
console.log(`  formas distintas ${shapes.size}: ${[...shapes.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}=${v}`).join(" ")}`);