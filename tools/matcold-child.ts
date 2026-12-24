// Hijo de matcold-costes: proceso FRESCO por caso y ronda (lo lanza el padre, secuencial).
// Tras importar (arranque y carga de módulos FUERA del cronómetro), construye el caso dos veces
// en el mismo proceso: 1ª en frío (primer toque de las cachés de materiales y de surfaceMat) y
// 2ª en tibio como control. Si la sonda matcoldProbe de raid.ts existe y está encendida, mide
// tiempo y conteo SOLO dentro de los fallos de caché (glow/body/accentFor).
// Uso: npx vite-node tools/matcold-child.ts <caso>
import "../tests/fakedom";
import { rig } from "../tests/salabot";
import { RAID_THEMES, type RaidMap } from "../src/game/raidgen";
import { TASK_KINDS } from "../src/game/roomtask";
import * as raid from "../src/game/raid";

interface MatcoldProbe {
  on: boolean;
  glowMs: number; bodyMs: number; accentMs: number;
  glowN: number; bodyN: number; accentN: number;
  reset(): void;
}
const probe = (raid as unknown as { matcoldProbe?: MatcoldProbe }).matcoldProbe;
const forced = (first: number) => (m: RaidMap) => { m.rooms.filter((x) => x.kind === "fight").forEach((f, k) => { f.goal = TASK_KINDS[(first + k) % TASK_KINDS.length]; f.limit = 0; }); };
const CASOS: Record<string, { seed: number; opts: Parameters<typeof rig>[0] }> = {
  "objetivos-t0": { seed: 3, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[0].id }, prep: forced(0) } },
  "objetivos-t5": { seed: 503, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[5].id }, prep: forced(5) } },
  "secretas-con": { seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena", secrets: true } } },
  "secretas-sin": { seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena" } } },
};

const id = process.argv.slice(2).find((a) => a in CASOS);
if (!id) { console.error(`matcold-child: caso desconocido (${process.argv.slice(2).join(" ")})`); process.exit(2); }
const caso = CASOS[id];

function unaConstruccion() {
  if (probe) { probe.reset(); probe.on = true; }
  const t0 = performance.now();
  const r = rig(caso.opts, caso.seed);
  const totalMs = performance.now() - t0;
  let snap: Record<string, number> = {};
  if (probe) {
    probe.on = false;
    snap = {
      glowN: probe.glowN, bodyN: probe.bodyN, accentN: probe.accentN,
      glowMs: Math.round(probe.glowMs * 100) / 100, bodyMs: Math.round(probe.bodyMs * 100) / 100, accentMs: Math.round(probe.accentMs * 100) / 100,
    };
  }
  r.raid.end();
  return { totalMs: Math.round(totalMs), ...snap };
}

const cold = unaConstruccion();
const warm = unaConstruccion();
console.log("MATCOLD_JSON " + JSON.stringify({ caso: id, sonda: !!probe, cold, warm }));
