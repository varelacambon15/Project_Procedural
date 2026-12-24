import "./fakedom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { generateRaid } from "../src/game/raidgen";
import { raidRunOptions, rollRaid } from "../src/game/raidmissions";
import { COLLECTIBLE_IDS } from "../src/game/hallcollect";
import { doorLanes } from "../src/game/doorclip";
import { collectibleSpot, collectibleFree, COLLECT_PAD, COLLECT_WALL_MARGIN } from "../src/game/collectspawn";
import { Raid, RAID_ORIGIN, type RaidHooks } from "../src/game/raid";
import { mkMobs } from "./salabot";

// Coleccionables en incursión (collectspawn.ts): punto puro determinista y libre; spawn opt-in con
// exactamente 1 prop `collectible:<id>`; sin opt-in, 0; recogida por cercanía con onCollect una vez.
const mapOf = (s: number) => generateRaid(s, raidRunOptions(rollRaid(s)));
const groupOf = (raid: Raid) => (raid as unknown as { group: THREE.Group }).group;
const collectProps = (raid: Raid) => {
  const out: { name: string; pos: THREE.Vector3 }[] = [];
  groupOf(raid).traverse((o) => { if (o.name.startsWith("collectible:")) out.push({ name: o.name, pos: o.position.clone() }); });
  return out;
};

describe("coleccionables-spawn: colocación pura", () => {
  it("determinista y libre (sala fight/loot, ≥1 m a muros, fuera de coberturas y puertas) en 300 semillas", () => {
    for (let s = 1; s <= 300; s++) {
      const map = mapOf(s), spot = collectibleSpot(map, s);
      expect(spot, `s${s}`).not.toBeNull();
      const a = collectibleSpot(map, s);
      expect(a).toEqual(spot);
      const room = map.rooms.find((r) => r.i === spot!.roomI)!;
      expect(["fight", "loot"], `s${s}`).toContain(room.kind);
      expect(COLLECTIBLE_IDS).toContain(spot!.id);
      expect(Math.abs(spot!.x - room.cx)).toBeLessThanOrEqual(room.w / 2 - COLLECT_WALL_MARGIN);
      expect(Math.abs(spot!.z - room.cz)).toBeLessThanOrEqual(room.d / 2 - COLLECT_WALL_MARGIN);
      for (const c of room.covers) {
        const dentro = Math.abs(spot!.x - c.x) < c.w / 2 + COLLECT_PAD && Math.abs(spot!.z - c.z) < c.d / 2 + COLLECT_PAD;
        expect(dentro, `s${s} caja ${c.kind}`).toBe(false);
      }
      for (const l of doorLanes(map, room)) {
        const dentro = spot!.x > l.x0 - COLLECT_PAD && spot!.x < l.x1 + COLLECT_PAD && spot!.z > l.z0 - COLLECT_PAD && spot!.z < l.z1 + COLLECT_PAD;
        expect(dentro, `s${s} puerta`).toBe(false);
      }
      expect(collectibleFree(map, room, spot!.x, spot!.z)).toBe(true);
    }
  });

  it("los 12 ids del catálogo aparecen (rotación por semilla, semillas 1–300)", () => {
    const vistos = new Set<string>();
    for (let s = 1; s <= 300; s++) { const sp = collectibleSpot(mapOf(s), s); if (sp) vistos.add(sp.id); }
    expect(vistos.size).toBe(12);
    for (const id of COLLECTIBLE_IDS) expect(vistos).toContain(id);
  });

  it("devuelve null si ninguna sala tiene hueco (sala única diminuta cubierta entera)", () => {
    const map = mapOf(1);
    const room = map.rooms.find((r) => r.kind === "fight")!;
    map.rooms = [room];
    room.w = 4; room.d = 4;
    room.covers = [{ x: room.cx, z: room.cz, w: 4, d: 4, h: 2, kind: "crate" }];
    map.corridors = [];
    expect(collectibleSpot(map, 1)).toBeNull();
  });
});

describe("coleccionables-spawn: spawn en raid", () => {
  const rigWith = (seed: number, opt: { collectibles?: boolean }) => {
    const got: string[] = [];
    const hooks: RaidHooks = {
      mobs: mkMobs() as never, colliders: [], shootables: [], toast() {}, onClear() {}, onWin() {}, onChest() {},
      announce() {}, onCollect(id) { got.push(id); },
    };
    const raid = new Raid(new THREE.Scene(), hooks);
    raid.start(seed, { ...raidRunOptions(rollRaid(seed)), ...opt });
    return { raid, got };
  };

  it("con opt-in hay exactamente 1 prop collectible:<id> y sin opt-in ninguna", () => {
    const con = rigWith(11, { collectibles: true });
    const props = collectProps(con.raid);
    expect(props).toHaveLength(1);
    expect(COLLECTIBLE_IDS).toContain(props[0].name.slice("collectible:".length));
    con.raid.end();
    const sin = rigWith(11, {});
    expect(collectProps(sin.raid)).toHaveLength(0);
    sin.raid.end();
  });

  it("sin collider añadido por el spawn (la prop no bloquea)", () => {
    const con = rigWith(11, { collectibles: true });
    const sin = rigWith(11, {});
    // (mismo mapa: con collectibles no debe haber más colisionadores que sin él)
    const nCon = (con.raid as unknown as { hooks: RaidHooks }).hooks.colliders.length;
    const nSin = (sin.raid as unknown as { hooks: RaidHooks }).hooks.colliders.length;
    expect(nCon).toBe(nSin);
    con.raid.end(); sin.raid.end();
  });

  it("al acercarse se recoge una vez: onCollect(id) y la prop desaparece", () => {
    const { raid, got } = rigWith(11, { collectibles: true });
    const props = collectProps(raid);
    expect(props).toHaveLength(1);
    const id = props[0].name.slice("collectible:".length);
    const at = props[0].pos.clone(); at.y -= 1.1; // (pies del jugador junto a la prop flotante)
    raid.update(0.016, at.clone());
    expect(got).toEqual([id]);
    expect(collectProps(raid)).toHaveLength(0);
    raid.update(0.016, at.clone());
    expect(got).toEqual([id]); // (una sola vez)
    raid.end();
    void RAID_ORIGIN;
  });
});
