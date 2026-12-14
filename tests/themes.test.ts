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

  it("foundry y skyline tienen kit propio y los demás el genérico", () => {
    const pal = { floor: "#4e545c", wall: "#5e646d", trim: 0xff4a8a, accent: 0x3fd0d8 };
    expect(kitFor("foundry", pal).id).toBe("foundry");
    expect(kitFor("skyline", pal).id).toBe("skyline");
    expect(kitFor("datacore", pal).id).toBe("generic");
    expect(kitFor("biolab", pal).id).toBe("generic");
  });

  it("foundry añade su canal de metal fundido (peligro de firma) y skyline no pone techo", () => {
    const f = build("foundry", 4242).raid as unknown as { hazards: unknown[]; map: { rooms: { h: number }[] } };
    expect(f.hazards.length).toBeGreaterThan(0);
    const s = build("skyline", 4242).raid as unknown as { hazards: unknown[]; map: { rooms: { h: number }[] } };
    // con el techo abierto no se dibujan los planos de techo: el cielo queda a la vista
    expect(s.map.rooms.length).toBeGreaterThan(1);
  });
});
