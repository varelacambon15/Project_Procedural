// Aparición justa: compara el algoritmo viejo de `Raid.spawnIn` (raid.ts, réplica fiel con rng sembrado:
// 12 candidatos al azar buscando el más lejano, jefe forzado al centro, apostado al azar sobre una superficie
// con un 65 % de intentos, y `(0,0,0)` si los 12 caen en cobertura) contra la función pura nueva
// `pickSpawnPoint` (spawnpoint.ts), sobre salas reales de `generateRaid` (semillas 1..2000) y con el jugador
// en una puerta de entrada de la sala. Declarado: lo viejo es RÉPLICA (el original usaba Math.random sin
// semilla); lo nuevo se ejecuta tal cual. Violaciones por intento: pegado (<2 m en XZ al jugador), dentro de
// una cobertura (huella, sin margen; en apostado, de otra a su altura), fuera de la sala y origen del mundo.
// Uso: npx vite-node tools/aparicion-justa.ts [semillas=2000] [desde=1]
import "../tests/fakedom";
import { generateRaid, doorsOf, isSurface, rng, topOf, type RaidBox, type RaidRoom } from "../src/game/raidgen";
import { rollRaid, raidRunOptions } from "../src/game/raidmissions";
import { pickSpawnPoint, type SpawnRole } from "../src/game/spawnpoint";

const args = process.argv.slice(2), nums = args.filter((a) => /^\d+$/.test(a));
const N = Number(nums[0] ?? 2000), FROM = Number(nums[1] ?? 1);
// (la lista de apostados de raid.ts:1782-, copiada aquí solo para la réplica y el reparto por rol)
const PERCHERS = ["sniper", "cybergrenadier", "cyberrifle", "turret", "caster", "commander"];
const roleOf = (k: string): SpawnRole => (k === "warden" || k === "core" ? "boss" : PERCHERS.includes(k) ? "percher" : "normal");
const ORIGIN_X = -700; // (el Vector3() vacío del código viejo: el origen del mundo en coords. del mapa)

interface Pt { x: number; z: number; y?: number; origen?: boolean; support?: RaidBox }
/** Réplica del algoritmo viejo de `spawnIn` (raid.ts:1782-1796) con rng inyectable, en coords. del mapa. */
function oldSpawn(room: RaidRoom, player: { x: number; z: number }, kind: string, r: () => number): Pt {
  let best: Pt = { x: ORIGIN_X, z: 0, origen: true }, bestD = -1;
  for (let i = 0; i < 12; i++) {
    const p = { x: room.cx + (r() - 0.5) * (room.w - 4), z: room.cz + (r() - 0.5) * (room.d - 4) };
    if (room.covers.some((c) => Math.abs(p.x - c.x) < c.w / 2 + 1 && Math.abs(p.z - c.z) < c.d / 2 + 1)) continue;
    const dd = Math.hypot(p.x - player.x, p.z - player.z);
    if (dd > bestD) { bestD = dd; best = { ...p, origen: false }; }
  }
  if (kind === "warden" || kind === "core") return { x: room.cx, z: room.cz };
  if (PERCHERS.includes(kind) && r() < 0.65) {
    const tops = room.covers.filter((c) => isSurface(c) && c.kind !== "step" && topOf(c) >= 2);
    if (tops.length) { const c = tops[Math.floor(r() * tops.length)]; return { x: c.x + (r() - 0.5) * Math.max(0, c.w - 1.2), z: c.z + (r() - 0.5) * Math.max(0, c.d - 1.2), y: topOf(c), support: c }; }
  }
  return best;
}

type Cats = "pegado" | "dentro" | "fuera" | "origen";
const blank = (): Record<Cats, number> => ({ pegado: 0, dentro: 0, fuera: 0, origen: 0 });
function classify(room: RaidRoom, p: Pt, player: { x: number; z: number }, out: Record<Cats, number>) {
  if (p.origen || (p.x === ORIGIN_X && p.z === 0)) out.origen++;
  if (Math.abs(p.x - room.cx) > room.w / 2 + 1e-9 || Math.abs(p.z - room.cz) > room.d / 2 + 1e-9) out.fuera++;
  if (Math.hypot(p.x - player.x, p.z - player.z) < 2) out.pegado++;
  const y = p.y ?? 0;
  for (const c of room.covers) {
    if (c === p.support) continue;
    if (!((c.y ?? 0) < y + 1.85 && topOf(c) > y + 0.05)) continue;
    if (Math.abs(p.x - c.x) < c.w / 2 && Math.abs(p.z - c.z) < c.d / 2) { out.dentro++; break; }
  }
}
const entryOf = (room: RaidRoom, side: string) => side === "n" ? { x: room.cx, z: room.cz + room.d / 2 - 1.5 } : side === "s" ? { x: room.cx, z: room.cz - room.d / 2 + 1.5 } : side === "e" ? { x: room.cx + room.w / 2 - 1.5, z: room.cz } : { x: room.cx - room.w / 2 + 1.5, z: room.cz };

const oldC = blank(), newC = blank();
const oldR: Record<string, Record<Cats, number>> = {}, newR: Record<string, Record<Cats, number>> = {};
const ej = { viejo: [] as string[], nuevo: [] as string[] };
let attempts = 0, attR: Record<string, number> = {};
for (let s = FROM; s < FROM + N; s++) {
  const map = generateRaid(s, raidRunOptions(rollRaid(s)));
  for (const room of map.rooms) {
    if (!room.enemies.length) continue;
    const doors = doorsOf(map, room);
    if (!doors.length) continue;
    const player = entryOf(room, doors[(s * 31 + room.i * 7) % doors.length]);
    room.enemies.forEach((kind, ei) => {
      const role = roleOf(kind), seedA = (Math.imul(s, 2654435761) ^ Math.imul(room.i + 1, 97) ^ Math.imul(ei + 1, 13) ^ 0x5eed) >>> 0;
      attempts++; attR[role] = (attR[role] ?? 0) + 1;
      (oldR[role] ??= blank()); (newR[role] ??= blank());
      const o = oldSpawn(room, player, kind, rng(seedA));
      const before = { ...oldC };
      classify(room, o, player, oldC);
      if (ej.viejo.length < 6 && (oldC.pegado > before.pegado || oldC.dentro > before.dentro || oldC.origen > before.origen)) ej.viejo.push(`s${s} sala${room.i} ${kind}/${role} ${room.w}x${room.d}`);
      classify(room, o, player, oldR[role]);
      const n = pickSpawnPoint(room, player, role, rng(seedA));
      const nB = { ...newC };
      classify(room, { x: n.x, z: n.z, y: n.y, support: n.perch }, player, newC);
      if (ej.nuevo.length < 6 && (newC.pegado > nB.pegado || newC.dentro > nB.dentro || newC.fuera > nB.fuera || newC.origen > nB.origen)) ej.nuevo.push(`s${s} sala${room.i} ${kind}/${role} ${room.w}x${room.d}`);
      classify(room, { x: n.x, z: n.z, y: n.y, support: n.perch }, player, newR[role]);
    });
  }
}
const per1000 = (c: Record<Cats, number>, n: number) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, +(v * 1000 / Math.max(1, n)).toFixed(1)]));
const union = (c: Record<Cats, number>) => c.pegado + c.dentro + c.fuera + c.origen;
console.log(JSON.stringify({
  semillas: [FROM, FROM + N - 1], intentos: attempts, porRol: attR,
  viejoReplica: { por1000: per1000(oldC, attempts), conteos: oldC, sumaCategorias: union(oldC), ejemplos: ej.viejo },
  nuevo: { por1000: per1000(newC, attempts), conteos: newC, sumaCategorias: union(newC), ejemplos: ej.nuevo },
  porRol1000: Object.fromEntries(Object.keys(attR).map((r) => [r, { viejo: per1000(oldR[r], attR[r]), nuevo: per1000(newR[r], attR[r]) }])),
}, null, 1));
