// Aparición en SHAFT//: compara el `roomPoint` viejo de shaftevents.ts:429-431 (azar dentro de la sala,
// ±(w−4)/2, sin mirar jugador ni coberturas; RÉPLICA sembrada, el original usaba Math.random) contra la
// función pura `pickSpawnPoint` (spawnpoint.ts: mínimos 6 m al jugador, margen radio 0,45+holgura 0,25
// a paredes/coberturas), sobre la sala de nodo real de SHAFT (raid.ts startNode: generateRaid rooms=3,
// sala rooms[1]; en plantas de combate, verticalRoom + clearCabin) en dos modos: con coberturas y
// despejada (SHAFT_CLEAR). Jugador en la entrada (como main.ts:2353), el centro y dos puntos interiores.
// También mide la variante nueva SIN coberturas (covers=[]: lo que habría hoy sin el hook de coberturas).
// Uso: npx vite-node tools/shaft-aparicion.ts [semillas=2000] [desde=1]
import "../tests/fakedom";
import { clearCabin, doorsOf, generateRaid, rng, topOf, verticalRoom, VERTICAL_STYLES, type RaidRoom } from "../src/game/raidgen";
import { pickSpawnPoint } from "../src/game/spawnpoint";

const args = process.argv.slice(2), nums = args.filter((a) => /^\d+$/.test(a));
const N = Number(nums[0] ?? 2000), FROM = Number(nums[1] ?? 1);
const ORIGIN_X = -700; // (el Vector3() vacío en coords. del mapa: origen del mundo)

/** Sala de nodo SHAFT tal cual la monta raid.ts startNode (vertical=true): covers de verticalRoom. */
function shaftRoom(seed: number) {
  const base = generateRaid(seed, { rooms: 3, difficulty: 0 });
  const start = base.rooms[0];
  const room: RaidRoom = { ...base.rooms[1], kind: "fight", covers: [...base.rooms[1].covers] };
  const map = { seed, rooms: [start, room], corridors: base.corridors.filter((c) => c.a < 2 && c.b < 2), palette: base.palette, theme: base.theme };
  const r = rng(seed ^ 0x2c1b3c6d);
  room.covers = []; room.style = VERTICAL_STYLES[Math.floor(r() * VERTICAL_STYLES.length)];
  verticalRoom(room, r, doorsOf(map, room));
  const dx = room.cx - start.cx, dz = room.cz - start.cz, l = Math.hypot(dx, dz) || 1;
  clearCabin(room, { x: dx / l, z: dz / l });
  return { start, room };
}

/** Réplica sembrada de shaftevents.ts:429-431 (coords. del mapa): azar sin jugador ni coberturas. */
function oldRoomPoint(room: RaidRoom, r: () => number) {
  return { x: room.cx + (r() - 0.5) * (room.w - 4), z: room.cz + (r() - 0.5) * (room.d - 4) };
}

type Cats = "pegado" | "bajo6" | "dentro" | "fuera" | "origen";
const blank = (): Record<Cats, number> => ({ pegado: 0, bajo6: 0, dentro: 0, fuera: 0, origen: 0 });
function classify(room: RaidRoom, p: { x: number; z: number }, player: { x: number; z: number }, out: Record<Cats, number>) {
  if (p.x === ORIGIN_X && p.z === 0) out.origen++;
  if (Math.abs(p.x - room.cx) > room.w / 2 + 1e-9 || Math.abs(p.z - room.cz) > room.d / 2 + 1e-9) out.fuera++;
  const d = Math.hypot(p.x - player.x, p.z - player.z);
  if (d < 2) out.pegado++;
  if (d < 6) out.bajo6++;
  for (const c of room.covers) {
    const hazard = c.kind === "hazard";
    if (!hazard && !((c.y ?? 0) < 1.85 && topOf(c) > 0.05)) continue;
    if (Math.abs(p.x - c.x) < c.w / 2 && Math.abs(p.z - c.z) < c.d / 2) { out.dentro++; break; }
  }
}

const buckets = ["vertical", "clara"] as const;
const res: Record<string, { viejo: Record<Cats, number>; nuevo: Record<Cats, number>; nuevoSinCovers: Record<Cats, number>; att: number }> = {};
const ej = { viejo: [] as string[], nuevo: [] as string[] };
for (const b of buckets) res[b] = { viejo: blank(), nuevo: blank(), nuevoSinCovers: blank(), att: 0 };

for (let s = FROM; s < FROM + N; s++) {
  const { start, room } = shaftRoom(s);
  const dx = room.cx - start.cx, dz = room.cz - start.cz, L = Math.hypot(dx, dz) || 1;
  const ax = Math.abs(dx) > Math.abs(dz) ? 1 : 0, half = ax ? room.w / 2 : room.d / 2;
  const entrada = ax ? { x: room.cx - Math.sign(dx) * (half - 3.6), z: room.cz } : { x: room.cx, z: room.cz - Math.sign(dz) * (half - 3.6) };
  void L;
  const players = [
    entrada,
    { x: room.cx, z: room.cz },
    { x: room.cx + room.w / 4, z: room.cz - room.d / 4 },
    { x: room.cx - room.w / 4, z: room.cz + room.d / 4 },
  ];
  for (const modo of buckets) {
    const rm: RaidRoom = modo === "clara" ? { ...room, covers: [] } : room;
    players.forEach((player, pi) => {
      const seedA = (Math.imul(s, 2654435761) ^ Math.imul(pi + 1, 97) ^ (modo === "clara" ? 0x1a2b : 0x5eed)) >>> 0;
      const R = res[modo]; R.att++;
      const before = { ...R.viejo };
      classify(rm, oldRoomPoint(rm, rng(seedA)), player, R.viejo);
      if (ej.viejo.length < 6 && (R.viejo.pegado > before.pegado || R.viejo.dentro > before.dentro)) ej.viejo.push(`s${s} ${modo} p${pi} ${rm.w}x${rm.d}`);
      const nB = { ...R.nuevo };
      const np = pickSpawnPoint(rm, player, "normal", rng(seedA));
      classify(rm, np, player, R.nuevo);
      if (ej.nuevo.length < 6 && (R.nuevo.pegado > nB.pegado || R.nuevo.dentro > nB.dentro || R.nuevo.fuera > nB.fuera)) ej.nuevo.push(`s${s} ${modo} p${pi}`);
      if (modo === "vertical") classify(rm, pickSpawnPoint({ ...rm, covers: [] }, player, "normal", rng(seedA)), player, R.nuevoSinCovers);
    });
  }
}
const per1000 = (c: Record<Cats, number>, n: number) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, +(v * 1000 / Math.max(1, n)).toFixed(1)]));
const out: Record<string, unknown> = { semillas: [FROM, FROM + N - 1], ejemplos: ej, modos: {} };
for (const b of buckets) {
  const R = res[b];
  (out.modos as Record<string, unknown>)[b] = {
    intentos: R.att,
    viejo: { por1000: per1000(R.viejo, R.att), conteos: R.viejo },
    nuevo: { por1000: per1000(R.nuevo, R.att), conteos: R.nuevo },
    ...(b === "vertical" ? { nuevoSinCovers: { por1000: per1000(R.nuevoSinCovers, R.att), conteos: R.nuevoSinCovers } } : {}),
  };
}
console.log(JSON.stringify(out, null, 1));
