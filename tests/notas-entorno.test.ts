// Comprobaciones pequeñas del encargo «suelo, cajas de suministro y aspecto plano».
import "./fakedom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";

import { Raid, type RaidHooks } from "../src/game/raid";
import { kitFor } from "../src/game/themes";

describe("notas de entorno", () => {
  it("el suelo genérico usa el mapa rico (rugosidad + emisivo contenido)", () => {
    const k = kitFor("instalacion", { floor: "#4e545c", wall: "#5e646d", trim: 0xff4a8a, accent: 0x3fd0d8 });
    const m = k.floor(0, 16, 12) as THREE.MeshStandardMaterial;
    expect(m.roughnessMap).toBeTruthy();
    expect(m.map).toBeTruthy();
    expect(m.emissiveIntensity).toBeLessThanOrEqual(0.35);
  });

  it("los temas quemados avisan de su aspecto y los cofres traen tapa, piloto y contenido", () => {
    const looks: (string | null)[] = [];
    const hooks: RaidHooks = {
      mobs: { stop() {} } as unknown as RaidHooks["mobs"], colliders: [], shootables: [],
      toast() {}, onClear() {}, onWin() {}, onChest() {}, announce() {}, onLook: (t) => looks.push(t),
    };
    const raid = new Raid(new THREE.Scene(), hooks);
    raid.start(7100, { rooms: 6, difficulty: 1, theme: "foundry" });
    expect(looks.includes("foundry")).toBe(true);
    const states = (raid as unknown as { states: { chest?: THREE.Group }[] }).states;
    const chest = states.map((s) => s.chest).find((c): c is THREE.Group => !!c)!;
    expect(chest).toBeTruthy();
    expect(chest.getObjectByName("lid")).toBeTruthy();
    expect(chest.getObjectByName("lamp")).toBeTruthy();
    expect(chest.getObjectByName("status")).toBeTruthy();
    raid.end();
    expect(looks[looks.length - 1]).toBeNull();
  });
});
