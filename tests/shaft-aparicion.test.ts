import "./fakedom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { clearCabin, doorsOf, generateRaid, rng, topOf, verticalRoom, VERTICAL_STYLES, type RaidBox, type RaidRoom } from "../src/game/raidgen";
import { pickSpawnPoint, SPAWN_BODY_R, SPAWN_SLACK } from "../src/game/spawnpoint";
import { ShaftEvents, SHAFT_EV, type ShaftEvHooks } from "../src/game/shaftevents";
import { shaftEvent } from "../src/game/shaft";

// Aparición en SHAFT// (shaftevents.ts roomPoint → pickSpawnPoint): mínimos de spawnpoint.ts
// (6 m al jugador, margen radio 0,45 + holgura 0,25 a paredes/coberturas) sobre la sala de nodo
// real (startNode: rooms[1] con verticalRoom), y la clase con hooks falsos (determinismo sembrando
// Math.random, que es el rng que usa roomPoint en juego).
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
const insideCover = (room: RaidRoom, x: number, z: number, pad = SPAWN_BODY_R + SPAWN_SLACK) =>
  room.covers.some((c) => ((c.y ?? 0) < 1.85 && topOf(c) > 0.05 || c.kind === "hazard") && Math.abs(x - c.x) < c.w / 2 + pad && Math.abs(z - c.z) < c.d / 2 + pad);

describe("shaft-aparicion: mínimos puros en salas SHAFT reales", () => {
  it("≥6 m del jugador, fuera de coberturas y dentro de la sala (semillas 1–120, entrada y centro)", () => {
    for (let s = 1; s <= 120; s++) {
      const { start, room } = shaftRoom(s);
      const dx = room.cx - start.cx, dz = room.cz - start.cz, ax = Math.abs(dx) > Math.abs(dz), half = ax ? room.w / 2 : room.d / 2;
      const entrada = ax ? { x: room.cx - Math.sign(dx) * (half - 3.6), z: room.cz } : { x: room.cx, z: room.cz - Math.sign(dz) * (half - 3.6) };
      for (const player of [entrada, { x: room.cx, z: room.cz }]) {
        const p = pickSpawnPoint(room, player, "normal", rng(s * 7 + 1));
        expect(Math.hypot(p.x - player.x, p.z - player.z), `s${s}`).toBeGreaterThanOrEqual(6 - 1e-9);
        expect(insideCover(room, p.x, p.z), `s${s}`).toBe(false);
        expect(Math.abs(p.x - room.cx)).toBeLessThanOrEqual(room.w / 2);
        expect(Math.abs(p.z - room.cz)).toBeLessThanOrEqual(room.d / 2);
        expect(p.x === -700 && p.z === 0).toBe(false); // (nunca el origen del mundo)
      }
    }
  });

  it("determinista: misma semilla y sala → mismo punto", () => {
    const { room } = shaftRoom(42);
    const player = { x: room.cx, z: room.cz };
    expect(pickSpawnPoint(room, player, "normal", rng(9))).toEqual(pickSpawnPoint(room, player, "normal", rng(9)));
  });

  it("fallback en sala diminuta: el máximo alcanzable, dentro y nunca el origen", () => {
    const room: RaidRoom = {
      i: 1, kind: "fight", goal: "purge", limit: 0, cx: 700, cz: 0, w: 6, d: 6, cell: [0, 0],
      covers: [], enemies: [], style: "crates", h: 4, shape: "box",
    };
    const p = pickSpawnPoint(room, { x: 700, z: 0 }, "normal", rng(3));
    expect(Math.abs(p.x - 700)).toBeLessThanOrEqual(3);
    expect(Math.abs(p.z)).toBeLessThanOrEqual(3);
    expect(p.x === 0 && p.z === 0).toBe(false);
    expect(p.dist).toBeGreaterThan(0); // (en 6×6 m el máximo es ~4,24 m: <6 inevitable, y se declara en dist)
    expect(p.dist).toBeLessThan(6);
  });
});

describe("shaft-aparicion: ShaftEvents (roomPoint)", () => {
  interface FakeOpts { covers?: RaidBox[]; w?: number; d?: number }
  function mk(spawned: { kind: string; at: THREE.Vector3 }[], opts: FakeOpts = {}) {
    const hooks = {
      room: () => ({ center: new THREE.Vector3(700, 0, 0), w: opts.w ?? 40, d: opts.d ?? 40 }),
      covers: () => (opts.covers ?? []).map((c) => ({ ...c, x: c.x + 700 })),
      cabin: (x: number, y: number, z: number) => new THREE.Vector3(700 + x, y, z),
      pool: () => [],
      spawn: (kind: string, at: THREE.Vector3) => { spawned.push({ kind, at: at.clone() }); return { kind, at: at.clone(), alive: true }; },
      alive: (h: unknown) => (h as { alive: boolean }).alive,
      living: () => 0, weapon: () => ({}), taken: () => false, discard: () => {}, supply: () => {},
      hurt: () => {}, bonus: () => {}, loot: () => {}, glitch: () => {}, hatch: () => {}, say: () => {},
      spend: () => false, dark: () => {}, heads: () => [], stance: () => ({ feetY: 0, crouched: false }),
      destroy: () => {}, buff: () => {}, hallProps: () => [], ghostWeapon: () => false,
    } as unknown as ShaftEvHooks;
    return new ShaftEvents(new THREE.Scene(), hooks);
  }
  const withRandom = (seed: number, fn: () => void) => {
    const orig = Math.random, r = rng(seed);
    Math.random = r;
    try { fn(); } finally { Math.random = orig; }
  };

  it("sentryWake al empezar: torretas a ≥6 m de la puerta de la cabina y fuera de coberturas", () => {
    const spawned: { kind: string; at: THREE.Vector3 }[] = [];
    const covers: RaidBox[] = [{ x: 0, z: 0, w: 6, d: 6, h: 2, kind: "crate" }];
    const ev = mk(spawned, { covers });
    ev.begin(shaftEvent("sentryWake"), 5);
    expect(spawned).toHaveLength(SHAFT_EV.sentryPhases[0]);
    const door = new THREE.Vector3(702.1, 0, 0);
    for (const s of spawned) {
      expect(Math.hypot(s.at.x - door.x, s.at.z - door.z)).toBeGreaterThanOrEqual(6 - 1e-9);
      expect(Math.abs(s.at.x - 700)).toBeLessThanOrEqual(20);
      expect(Math.abs(s.at.z)).toBeLessThanOrEqual(20);
      const enCaja = Math.abs(s.at.x - 700) < 3 + SPAWN_BODY_R + SPAWN_SLACK && Math.abs(s.at.z) < 3 + SPAWN_BODY_R + SPAWN_SLACK;
      expect(enCaja).toBe(false);
    }
    ev.reset();
  });

  it("determinista con Math.random sembrado: misma semilla → mismos puntos", () => {
    const run = () => {
      const spawned: { kind: string; at: THREE.Vector3 }[] = [];
      const ev = mk(spawned);
      withRandom(1234, () => ev.begin(shaftEvent("sentryWake"), 5));
      ev.reset();
      return spawned.map((s) => [s.at.x, s.at.z]);
    };
    expect(run()).toEqual(run());
  });

  it("fase siguiente desde update(): a ≥6 m del jugador pasado por update", () => {
    const spawned: { kind: string; at: THREE.Vector3 }[] = [];
    const ev = mk(spawned);
    ev.begin(shaftEvent("sentryWake"), 5);
    // (la primera fase ya salió; se apagan sus asas para que update dispare la siguiente)
    (ev as unknown as { sentry: { mobs: { alive: boolean }[] } }).sentry.mobs.forEach((m) => { m.alive = false; });
    const player = new THREE.Vector3(700, 0, 0);
    const antes = spawned.length;
    ev.update(0.1, player, false, true, true);
    expect(spawned.length).toBeGreaterThan(antes);
    for (const s of spawned.slice(antes)) expect(Math.hypot(s.at.x - player.x, s.at.z - player.z)).toBeGreaterThanOrEqual(6 - 1e-9);
    ev.reset();
  });

  it("sin gancho de coberturas también respeta los 6 m (sala despejada asumida)", () => {
    const spawned: { kind: string; at: THREE.Vector3 }[] = [];
    const ev = mk(spawned);
    ev.begin(shaftEvent("mirrorHall"), 7);
    const glitches = spawned.filter((s) => s.kind === "glitch");
    expect(glitches).toHaveLength(SHAFT_EV.mirrorGlitches);
    for (const s of glitches) {
      expect(Math.hypot(s.at.x - 702.1, s.at.z)).toBeGreaterThanOrEqual(6 - 1e-9);
      expect(s.at.x === 0 && s.at.z === 0).toBe(false);
    }
    ev.reset();
  });
});
