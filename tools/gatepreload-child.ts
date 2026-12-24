// Hijo de gatepreload-costes: proceso FRESCO por caso y ronda (lo lanza el padre, secuencial).
// Construye el caso UNA vez con el rig() real (buildMap calienta el proceso como en partida;
// el arranque/imports quedan fuera de todo cronómetro) y después fuerza el primer prepare() de
// una compuerta por cada ancho presente, cronometrando SOLO esas primeras llamadas. De control,
// el primer prepare() de una segunda compuerta del mismo ancho (caliente). Emite JSON.
// Uso: npx vite-node tools/gatepreload-child.ts <caso>
import "../tests/fakedom";
import * as THREE from "three";
import { rig } from "../tests/salabot";
import { RAID_THEMES, type RaidMap } from "../src/game/raidgen";
import { TASK_KINDS } from "../src/game/roomtask";

const forced = (first: number) => (m: RaidMap) => { m.rooms.filter((x) => x.kind === "fight").forEach((f, k) => { f.goal = TASK_KINDS[(first + k) % TASK_KINDS.length]; f.limit = 0; }); };
const CASOS: Record<string, { seed: number; opts: Parameters<typeof rig>[0] }> = {
  "objetivos-t0": { seed: 3, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[0].id }, prep: forced(0) } },
  "objetivos-t5": { seed: 503, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[5].id }, prep: forced(5) } },
  "secretas-con": { seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena", secrets: true } } },
  "secretas-sin": { seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena" } } },
};

const id = process.argv.slice(2).find((a) => a in CASOS);
if (!id) { console.error(`gatepreload-child: caso desconocido (${process.argv.slice(2).join(" ")})`); process.exit(2); }
const caso = CASOS[id];

interface GateLike { width: number; group: THREE.Group; prepare(): void }
const mallas = (g: THREE.Group) => { let n = 0; g.traverse((o) => { if ((o as THREE.Mesh).isMesh) n++; }); return n; };

const t0 = performance.now();
const r = rig(caso.opts, caso.seed);
const rigMs = Math.round((performance.now() - t0) * 100) / 100;
const todas = [...(r.raid as unknown as { gates: Map<number, GateLike[]> }).gates.values()].flat();
const anchos = [...new Set(todas.map((g) => g.width))].sort((a, b) => a - b);

const filas = anchos.map((w) => {
  const delAncho = todas.filter((g) => g.width === w);
  const primera = delAncho[0];
  const antes = mallas(primera.group);
  const s0 = performance.now();
  primera.prepare();
  const coldMs = Math.round((performance.now() - s0) * 100) / 100;
  const leafMeshes = mallas(primera.group) - antes;
  let warmMs: number | null = null;
  if (delAncho[1]) {
    const s1 = performance.now();
    delAncho[1].prepare();
    warmMs = Math.round((performance.now() - s1) * 100) / 100;
  }
  return { width: w, compuertas: delAncho.length, coldMs, warmMs, leafMeshes };
});

console.log("GATEPRELOAD_JSON " + JSON.stringify({ caso: id, rigMs, compuertas: todas.length, filas }));
r.raid.end();
