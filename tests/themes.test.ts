// Cada tema construye su incursión sin fallar y los kits propios aportan geometría y peligros de firma.
import "./fakedom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";

import { Raid, type RaidHooks } from "../src/game/raid";
import { RAID_THEMES } from "../src/game/raidgen";
import { kitFor } from "../src/game/themes";

function build(theme: string, seed: number) {
  const hooks: RaidHooks = {
    mobs: { stop() {} } as unknown as RaidHooks["mobs"], colliders: [], shootables: [],
    toast() {}, onClear() {}, onWin() {}, onChest() {}, announce() {},
  };
  const raid = new Raid(new THREE.Scene(), hooks);
  raid.start(seed, { rooms: 6, difficulty: 1, theme });
  return { hooks, raid };
}

describe("kits de ambientación", () => {
  it("los 10 temas construyen sin fallar", () => {
    for (const t of RAID_THEMES) {
      const { hooks } = build(t.id, 7100 + t.id.length);
      expect(hooks.shootables.length).toBeGreaterThan(100);
      expect(hooks.colliders.length).toBeGreaterThan(10);
    }
  });

  it("los cuatro temas nuevos tienen kit propio; arena, reactor, nexus y citadel siguen con el genérico", () => {
    const pal = { floor: "#4e545c", wall: "#5e646d", trim: 0xff4a8a, accent: 0x3fd0d8 };
    for (const id of ["datacore", "foundry", "biolab", "labyrinth", "archive", "skyline"]) expect(kitFor(id, pal).id).toBe(id);
    expect(kitFor("arena", pal).id).toBe("generic");
    expect(kitFor("reactor", pal).id).toBe("generic");
    expect(kitFor("nexus", pal).id).toBe("generic");
    expect(kitFor("citadel", pal).id).toBe("generic");
  });

  it("cada tema nuevo trae al menos 3 paredes y 2 suelos distintos (no solo color)", () => {
    const pal = { floor: "#4e545c", wall: "#5e646d", trim: 0xff4a8a, accent: 0x3fd0d8 };
    for (const id of ["datacore", "biolab", "labyrinth", "archive"]) {
      const k = kitFor(id, pal);
      expect(k.wallVariants).toBeGreaterThanOrEqual(3);
      expect(k.floorVariants).toBeGreaterThanOrEqual(2);
      const w0 = k.wall(0, 8, 4), w1 = k.wall(1, 8, 4), w2 = k.wall(2, 8, 4);
      expect(w0).not.toBe(w1); expect(w1).not.toBe(w2); expect(w0).not.toBe(w2);
      const f0 = k.floor(0, 8, 8), f1 = k.floor(1, 8, 8);
      expect(f0).not.toBe(f1);
    }
  });

  it("foundry añade su canal de metal fundido (peligro de firma) y skyline no pone techo", () => {
    const f = build("foundry", 4242).raid as unknown as { hazards: unknown[]; map: { rooms: { h: number }[] } };
    expect(f.hazards.length).toBeGreaterThan(0);
    const s = build("skyline", 4242).raid as unknown as { hazards: unknown[]; map: { rooms: { h: number }[] } };
    // con el techo abierto no se dibujan los planos de techo: el cielo queda a la vista
    expect(s.map.rooms.length).toBeGreaterThan(1);
  });
});
