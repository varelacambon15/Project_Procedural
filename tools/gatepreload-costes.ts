// Línea base en contexto real del primer prepare() por ancho TRAS un buildMap real, en proceso
// fresco por caso (turno 50 midió el frío aislado en proceso vacío: 66-72 ms/ancho; aquí manda
// el calentamiento de buildMap, como en partida). Hijos SECUENCIALES con arranque fuera del
// cronómetro: npx vite-node tools/gatepreload-child.ts <caso>, 2 rondas por caso.
// CONDICIÓN cerrada del coordinador: precargar solo si la mediana global del primer prepare()
// por ancho tras buildMap es >= 2 ms.
// Uso: npx vite-node tools/gatepreload-costes.ts
import { execFileSync } from "node:child_process";

const CASOS = ["objetivos-t0", "objetivos-t5", "secretas-con", "secretas-sin"];
interface Fila { width: number; compuertas: number; coldMs: number; warmMs: number | null; leafMeshes: number }
interface Hijo { caso: string; rigMs: number; compuertas: number; filas: Fila[] }

const mediana = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const CMD = (c: string) => `npx vite-node tools/gatepreload-child.ts ${c}`;
const resultados: { caso: string; rondas: Hijo[] }[] = [];
const todosCold: number[] = [];
for (const caso of CASOS) {
  const rondas: Hijo[] = [];
  for (let ronda = 0; ronda < 2; ronda++) {
    const t0 = performance.now();
    let out = "";
    try {
      out = execFileSync("npx", ["vite-node", "tools/gatepreload-child.ts", caso], { cwd: process.cwd(), encoding: "utf8", timeout: 180000, shell: true });
    } catch (e) {
      console.log(`HIJO FALLIDO caso=${caso} ronda=${ronda + 1} (${CMD(caso)}): ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
      continue;
    }
    const wallMs = Math.round(performance.now() - t0);
    const linea = out.split(/\r?\n/).find((l) => l.startsWith("GATEPRELOAD_JSON "));
    if (!linea) { console.log(`HIJO SIN JSON caso=${caso} ronda=${ronda + 1} wallMs=${wallMs}`); continue; }
    const j = JSON.parse(linea.slice("GATEPRELOAD_JSON ".length)) as Hijo;
    rondas.push(j);
    for (const f of j.filas) todosCold.push(f.coldMs);
    console.log(`${caso} ronda=${ronda + 1}: rigMs=${j.rigMs} compuertas=${j.compuertas} ` +
      j.filas.map((f) => `w${f.width}:cold=${f.coldMs}ms,warm=${f.warmMs},hojas=${f.leafMeshes}`).join(" ") +
      ` (wall=${wallMs}ms, arranque fuera)`);
  }
  resultados.push({ caso, rondas });
}
const medGlobal = Math.round(mediana(todosCold) * 100) / 100;
console.log(`medianaGlobalPrimerPrepare=${medGlobal}ms n=${todosCold.length} umbral=2ms superaUmbral=${medGlobal >= 2}`);
console.log(JSON.stringify({ cmd: "npx vite-node tools/gatepreload-child.ts <caso>", resultados, medianaGlobalMs: medGlobal, implementaPrecarga: medGlobal >= 2 }, null, 1));
