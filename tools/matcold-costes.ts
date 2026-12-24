// Primer toque en frío de las cachés bajo demanda de materiales de raid.ts (accentFor:976,
// bodyMat:1001, glow:1028 en esta base; locales a cada buildMap, se rellenan en cada mapa):
// en materiales-costes (turno 48, citado sin recontar) crearon glow 2-11 y body 8-11 por mapa
// con las pasadas compartiendo proceso. Aquí cada caso corre en un hijo FRESCO secuencial
// (npx vite-node tools/matcold-child.ts <caso>, 2 rondas): el hijo construye en frío y en
// tibio en su mismo proceso, con el arranque fuera del cronómetro, y emite JSON. La sonda
// matcoldProbe (si existe) cronometra solo el interior de los fallos de caché.
// Uso: npx vite-node tools/matcold-costes.ts
import { execFileSync } from "node:child_process";

const CASOS = ["objetivos-t0", "objetivos-t5", "secretas-con", "secretas-sin"];
interface Hijo {
  caso: string; sonda: boolean;
  cold: Record<string, number>; warm: Record<string, number>;
}

const CMD = (c: string) => `npx vite-node tools/matcold-child.ts ${c}`;
const resultados: { caso: string; rondas: Hijo[] }[] = [];
for (const caso of CASOS) {
  const rondas: Hijo[] = [];
  for (let ronda = 0; ronda < 2; ronda++) {
    const t0 = performance.now();
    let out = "";
    try {
      out = execFileSync("npx", ["vite-node", "tools/matcold-child.ts", caso], { cwd: process.cwd(), encoding: "utf8", timeout: 180000, shell: true });
    } catch (e) {
      console.log(`HIJO FALLIDO caso=${caso} ronda=${ronda + 1} (${CMD(caso)}): ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
      continue;
    }
    const wallMs = Math.round(performance.now() - t0);
    const linea = out.split(/\r?\n/).find((l) => l.startsWith("MATCOLD_JSON "));
    if (!linea) { console.log(`HIJO SIN JSON caso=${caso} ronda=${ronda + 1} wallMs=${wallMs}`); continue; }
    const j = JSON.parse(linea.slice("MATCOLD_JSON ".length)) as Hijo;
    rondas.push(j);
    console.log(`${caso} ronda=${ronda + 1} sonda=${j.sonda} cold=${JSON.stringify(j.cold)} warm=${JSON.stringify(j.warm)} (wall=${wallMs}ms, arranque fuera)`);
  }
  resultados.push({ caso, rondas });
}
console.log(JSON.stringify({ cmd: "npx vite-node tools/matcold-child.ts <caso>", resultados }, null, 1));
