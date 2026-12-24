// Coleccionables en incursión: mide la colocación pura de `collectibleSpot` (collectspawn.ts) sobre
// 2.000 mapas reales. ANTES de esta rama la función no existía (sin spawn: 0/2000 con punto); aquí se
// mide el DESPUÉS recomputando los invariantes sin fiarse del colocador: sala fight/loot, ≥1 m a muros,
// fuera de toda caja de `room.covers` (+0,6 m), fuera de las bocas de puerta (doorLanes +0,6 m), id del
// catálogo de 12, determinismo y como máximo 1 por mapa. Uso: npx vite-node tools/coleccionables-spawn.ts [semillas=2000] [desde=1]
import "../tests/fakedom";
import { generateRaid } from "../src/game/raidgen";
import { rollRaid, raidRunOptions } from "../src/game/raidmissions";
import { COLLECTIBLE_IDS } from "../src/game/hallcollect";
import { doorLanes } from "../src/game/doorclip";
import { collectibleSpot, COLLECT_PAD, COLLECT_WALL_MARGIN } from "../src/game/collectspawn";

const args = process.argv.slice(2), nums = args.filter((a) => /^\d+$/.test(a));
const N = Number(nums[0] ?? 2000), FROM = Number(nums[1] ?? 1);
interface Inv { att: number; bad: number; ej: string[] }
const inv: Record<string, Inv> = {};
const blank = (k: string) => (inv[k] ??= { att: 0, bad: 0, ej: [] });
const mark = (k: string, bad: boolean, ej: string) => { const v = blank(k); v.att++; if (bad) { v.bad++; if (v.ej.length < 4) v.ej.push(ej); } };

let nulos = 0, conPunto = 0;
const idsVistos = new Set<string>();
const salas = { fight: 0, loot: 0 };
for (let s = FROM; s < FROM + N; s++) {
  const map = generateRaid(s, raidRunOptions(rollRaid(s)));
  const spot = collectibleSpot(map, s);
  if (!spot) { nulos++; blank("devuelvePunto").att++; continue; }
  conPunto++;
  idsVistos.add(spot.id);
  const room = map.rooms.find((r) => r.i === spot.roomI);
  mark("salaFightLoot", !room || (room.kind !== "fight" && room.kind !== "loot"), `s${s} sala=${room?.kind}`);
  if (room && (room.kind === "fight" || room.kind === "loot")) salas[room.kind]++;
  mark("idCatalogo", !COLLECTIBLE_IDS.includes(spot.id), `s${s} id=${spot.id}`);
  if (!room) continue;
  const dentro = Math.abs(spot.x - room.cx) <= room.w / 2 - COLLECT_WALL_MARGIN && Math.abs(spot.z - room.cz) <= room.d / 2 - COLLECT_WALL_MARGIN;
  mark("margenMuros", !dentro, `s${s} ${spot.x.toFixed(1)},${spot.z.toFixed(1)} sala${room.i} ${room.w}x${room.d}`);
  const enCaja = room.covers.find((c) => Math.abs(spot.x - c.x) < c.w / 2 + COLLECT_PAD && Math.abs(spot.z - c.z) < c.d / 2 + COLLECT_PAD);
  mark("fueraCoberturas", !!enCaja, `s${s} caja kind=${enCaja?.kind}`);
  const enPuerta = doorLanes(map, room).some((l) => spot.x > l.x0 - COLLECT_PAD && spot.x < l.x1 + COLLECT_PAD && spot.z > l.z0 - COLLECT_PAD && spot.z < l.z1 + COLLECT_PAD);
  mark("fueraPuertas", enPuerta, `s${s} sala=${room.i}`);
  mark("cofreLoot", room.kind === "loot" && Math.hypot(spot.x - room.cx, spot.z - room.cz) < 2.2, `s${s}`);
  const otro = collectibleSpot(map, s);
  mark("determinista", !otro || otro.id !== spot.id || otro.roomI !== spot.roomI || otro.x !== spot.x || otro.z !== spot.z, `s${s}`);
}
const cobertura = idsVistos.size;
const out: Record<string, unknown> = {
  semillas: [FROM, FROM + N - 1], mapas: N, conPunto, nulos,
  tasaNull: N ? +(nulos / N).toFixed(4) : 0,
  idsDistintos: cobertura, deCatalogo: COLLECTIBLE_IDS.length, salas, invariantes: {},
};
for (const [k, v] of Object.entries(inv)) (out.invariantes as Record<string, unknown>)[k] = { intentos: v.att, violaciones: v.bad, por1000: v.att ? +(v.bad * 1000 / v.att).toFixed(1) : 0, ejemplos: v.ej };
console.log(JSON.stringify(out, null, 1));
