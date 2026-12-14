// Compara el generador de niveles antes (copia de HEAD) y después de la segunda pasada del punto 31, sobre las mismas
// 20 semillas. Uso: npx vite-node tools/niveles/compare.ts
import * as ahora from "../../src/game/raidgen";
import * as antes from "./raidgen_head";

const N = 20;
const isRect = (r: { shape: string; style: string }, V: readonly string[]) => r.shape === "box" && !V.includes(r.style as never);

function measure(src: typeof ahora, V: readonly string[]) {
  let rooms = 0, rect = 0, fight = 0, frect = 0, loops = 0;
  const shapes = new Map<string, number>();
  for (let s = 0; s < N; s++) {
    const m = src.generateRaid(1 + s * 7, { rooms: 6, difficulty: 2 });
    const f = m.rooms.filter((r) => r.kind === "fight" || r.kind === "boss");
    rooms += m.rooms.length; rect += m.rooms.filter((r) => isRect(r, V)).length;
    fight += f.length; frect += f.filter((r) => isRect(r, V)).length;
    loops += m.corridors.length - m.rooms.length + 1;
    for (const r of m.rooms) shapes.set(r.shape, (shapes.get(r.shape) ?? 0) + 1);
  }
  return { rooms, rect, pctRect: (rect / rooms) * 100, fight, frect, pctFight: (frect / fight) * 100, loops, loopsPer: loops / N, shapes: [...shapes.keys()].sort(), counts: shapes };
}

const A = measure(antes as unknown as typeof ahora, antes.VERTICAL_STYLES), D = measure(ahora, ahora.VERTICAL_STYLES);
const row = (k: string, a: string | number, d: string | number) => console.log(`  ${k.padEnd(34)} ${String(a).padStart(8)} → ${String(d).padStart(8)}`);
console.log(`Comparativa ${N} semillas (rooms 6, dificultad 2, tema al azar)`);
row("salas rectangulares", `${A.pctRect.toFixed(1)}%`, `${D.pctRect.toFixed(1)}%`);
row("salas de combate rectangulares", `${A.pctFight.toFixed(1)}%`, `${D.pctFight.toFixed(1)}%`);
row("bucles totales (media/mapa)", `${A.loops} (${A.loopsPer.toFixed(2)})`, `${D.loops} (${D.loopsPer.toFixed(2)})`);
row("formas de planta distintas", A.shapes.length, D.shapes.length);
console.log(`  antes:   ${A.shapes.join(" ")}`);
console.log(`  después: ${D.shapes.join(" ")}`);