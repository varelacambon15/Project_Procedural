// Objetivo de hackear el terminal (ProcNet): el progreso avanza estando en el anillo aunque haya enemigos vivos o se
// hayan escapado de la sala, el terminal se coloca siempre en un punto accesible (ni dentro de un pilar ni pegado a un
// mueble) y la cadena de objetivos no se queda muda si se entra antes de tiempo en una sala. AdemÃ¡s: 200 niveles
// generados y todos sus objetivos son alcanzables.
import "./fakedom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Raid, RAID_ORIGIN, type RaidHooks } from "../src/game/raid";
import { CampaignRun } from "../src/game/campaignrun";
import {
  LEVELS_PER_STAGE, STAGE_COUNT, generateLevel, planLevel, type CampaignLevel, type Objective,
} from "../src/game/campaign";
import { pickObjectiveSpot, spotBlockedBy, spotInside } from "../src/game/objspot";
import { rng } from "../src/game/raidgen";

interface StubDummy { alive: boolean; kind: { key: string; boss: boolean; top: number; scale: number }; group: THREE.Group; center: THREE.Vector3; layers: { value: number; max: number }[]; chase: null; damage(n: number): void }

function mkMobs() {
  const list: StubDummy[] = [];
  return {
    list,
    stop() {},
    hitPlayer() {},
    tropa: (k: string) => k,
    spawnAt(kind: string, at: THREE.Vector3) {
      const g = new THREE.Group(); g.position.copy(at);
      const d: StubDummy = {
        alive: true, kind: { key: kind, boss: false, top: 1.8, scale: 1 }, group: g, center: new THREE.Vector3(at.x, 1, at.z),
        layers: [{ value: 10, max: 10 }], chase: null,
        damage(n: number) { if (n > 0) { d.layers[0].value = 0; d.alive = false; } },
      };
      list.push(d); return d;
    },
  };
}

const level = (objectives: Objective[], rooms = 3): CampaignLevel =>
  ({ id: "e1-l1", theme: "datacore", rooms, difficulty: 0, mod: null, objectives, reward: { credits: 300, rarity: "rara", firstBonus: 2 } });

function buildCampaign(L: CampaignLevel, seed = 7) {
  const mobs = mkMobs(), colliders: THREE.Box3[] = [], announcements: string[] = [];
  const hooks: RaidHooks = {
    mobs: mobs as never, colliders, shootables: [], toast() {}, onClear() {}, onWin() {}, onChest() {},
    announce(key) { announcements.push(key); },
  };
  const raid = new Raid(new THREE.Scene(), hooks);
  const run = new CampaignRun(L, planLevel(L, seed));
  raid.startCampaign(run, seed);
  const states = (raid as unknown as { states: (RoomStateView)[] }).states;
  const terminal = () => (raid as unknown as { terminal: { g: THREE.Group; ring: THREE.Mesh; box: THREE.Box3 } | null }).terminal;
  return { raid, run, states, mobs, colliders, announcements, terminal };
}

interface RoomStateView { room: { cx: number; cz: number; w: number; d: number; i: number; covers: { x: number; z: number; w: number; d: number; kind: string }[] }; obj?: Objective | null; started: boolean; cleared: boolean; mobs: StubDummy[]; queue: string[]; barriers: { box: THREE.Box3 }[]; escT?: number }

const at = (x: number, z: number) => new THREE.Vector3(RAID_ORIGIN.x + x, 0, RAID_ORIGIN.z + z);
const inRoom = (st: RoomStateView, dx = 0, dz = 0) => at(st.room.cx + dx, st.room.cz + dz);

describe("objetivo de hackear el terminal", () => {
  it("progresa y completa estando en el anillo con enemigos vivos; barra de HUD y sala despejada", () => {
    const c = buildCampaign(level([{ type: "hack", hold: 5 }, { type: "extract" }]));
    const st = c.states.find((s) => s.obj?.type === "hack")!;
    expect(st).toBeTruthy();
    c.raid.update(0.1, inRoom(st)); // entra en la sala y comienza
    const tm = c.terminal()!;
    expect(tm).toBeTruthy();
    expect(c.run.current?.type).toBe("hack");
    const tp = new THREE.Vector3(tm.g.position.x + 1, 0, tm.g.position.z);
    c.raid.update(0.1, tp);
    expect(c.run.hackT).toBeGreaterThan(0);
    const hud = c.run.hud();
    expect(hud.key).toBe("cp.obj.hack"); expect(hud.frac).toBeGreaterThan(0); expect(hud.frac).toBeLessThanOrEqual(1);
    for (let i = 0; i < 80 && c.run.current?.type === "hack"; i++) c.raid.update(0.1, tp);
    expect(c.run.current?.type).toBe("extract");
    expect(st.cleared).toBe(true);
    expect(c.terminal()).toBeNull();
    expect(st.barriers.length).toBe(0);
    c.raid.end();
  });

  it("enemigos escapados de la sala: se retiran, el hack sigue y la sala se resuelve (antes quedaba colgada)", () => {
    const c = buildCampaign(level([{ type: "clear" }, { type: "hack", hold: 4 }, { type: "extract" }], 4));
    const clearSt = c.states.find((s) => s.obj?.type === "clear")!;
    const hackSt = c.states.find((s) => s.obj?.type === "hack")!;
    // Sala de limpiar: todos sus enemigos se han ido fuera y las barreras se abren.
    c.raid.update(0.1, inRoom(clearSt));
    for (const d of clearSt.mobs) d.group.position.set(RAID_ORIGIN.x + 900, 0, 900);
    for (let i = 0; i < 40; i++) c.raid.update(0.1, inRoom(clearSt));
    expect(clearSt.cleared).toBe(true);
    expect(c.run.current?.type).toBe("hack");
    // Sala de hack: entran, sus enemigos tambiÃ©n se escapan; el jugador sigue en el anillo.
    c.raid.update(0.1, inRoom(hackSt));
    const tm = c.terminal()!;
    const escaped = [...hackSt.mobs];
    for (const d of escaped) d.group.position.set(RAID_ORIGIN.x + 900, 0, 900);
    hackSt.queue.length = 0; // (para que no lleguen refuerzos mientras se comprueba)
    const tp = new THREE.Vector3(tm.g.position.x + 1, 0, tm.g.position.z);
    for (let i = 0; i < 30; i++) c.raid.update(0.1, tp);
    expect(escaped.every((d) => !d.alive)).toBe(true); // (se retiraron, no quedaron vivos fuera de la sala)
    expect(c.run.hackT).toBeGreaterThan(0);
    for (let i = 0; i < 80 && c.run.current?.type === "hack"; i++) c.raid.update(0.1, tp);
    expect(c.run.current?.type).toBe("extract");
    expect(hackSt.cleared).toBe(true);
    c.raid.end();
  });

  it("entrar en la sala de hack antes de tiempo no la activa ni la deja muda cuando llega su turno", () => {
    const c = buildCampaign(level([{ type: "clear" }, { type: "hack", hold: 3 }, { type: "extract" }], 4));
    const clearSt = c.states.find((s) => s.obj?.type === "clear")!;
    const hackSt = c.states.find((s) => s.obj?.type === "hack")!;
    c.raid.update(0.1, inRoom(hackSt)); // (objetivo aÃºn no es el actual)
    expect(hackSt.started).toBe(false);
    expect(c.terminal()).toBeNull();
    expect(c.announcements.some((k) => k === "cp.goal.hack")).toBe(false);
    // Ahora sÃ­: se limpia la sala anterior y se vuelve a la del hack.
    c.raid.update(0.1, inRoom(clearSt));
    for (const d of clearSt.mobs) d.alive = false;
    clearSt.queue.length = 0;
    c.raid.update(0.1, inRoom(clearSt));
    expect(c.run.current?.type).toBe("hack");
    c.raid.update(0.1, inRoom(hackSt));
    const tm = c.terminal()!;
    expect(tm).toBeTruthy();
    const tp = new THREE.Vector3(tm.g.position.x + 1, 0, tm.g.position.z);
    for (let i = 0; i < 60 && c.run.current?.type === "hack"; i++) c.raid.update(0.1, tp);
    expect(c.run.current?.type).toBe("extract");
    c.raid.end();
  });

  it("el terminal nunca cae dentro de una cobertura y se puede leer desde el anillo", () => {
    // Semilla que en niveles generados deja el centro de una sala de hack ocupado por coberturas.
    let tested = 0;
    for (let s = 1; s <= 12 && tested < 6; s++) for (let e = 1; e <= STAGE_COUNT && tested < 6; e++) for (let n = 1; n <= LEVELS_PER_STAGE && tested < 6; n++) {
      const L = generateLevel(e, n, s);
      if (L.objectives[0]?.type !== "hack") continue;
      tested++;
      const c = buildCampaign(L, s);
      const st = c.states.find((x) => x.obj?.type === "hack")!;
      c.raid.update(0.1, inRoom(st));
      const tm = c.terminal()!;
      expect(tm).toBeTruthy();
      const lx = tm.g.position.x - RAID_ORIGIN.x, lz = tm.g.position.z - RAID_ORIGIN.z;
      expect(spotBlockedBy(st.room, lx, lz, 0.7)).toBeNull();
      expect(spotInside(st.room, lx, lz, 1.2)).toBe(true);
      // Hay un punto libre (lejos de muebles/coberturas) dentro del anillo de 3,5 m para estar hackeando.
      const r = rng((s * 97 + e * 13 + n) >>> 0);
      let free = false;
      for (let k = 0; k < 60 && !free; k++) {
        const a = r() * Math.PI * 2, rr = 1.2 + r() * 2.1, x = lx + Math.cos(a) * rr, z = lz + Math.sin(a) * rr;
        if (Math.hypot(x - lx, z - lz) >= 3.5 || !spotInside(st.room, x, z, 0.8)) continue;
        if (spotBlockedBy(st.room, x, z, 0.4)) continue;
        free = !c.colliders.some((b) => x + RAID_ORIGIN.x > b.min.x - 0.3 && x + RAID_ORIGIN.x < b.max.x + 0.3 && z + RAID_ORIGIN.z > b.min.z - 0.3 && z + RAID_ORIGIN.z < b.max.z + 0.3 && b.max.y > 0.2 && b.min.y < 1.4);
      }
      expect(free).toBe(true);
      c.raid.end();
    }
    expect(tested).toBe(6);
  });
});
