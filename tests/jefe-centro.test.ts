// Los jefes que pelean plantados (o que vuelven al centro) necesitan el centro de su sala libre: sus piezas giran alrededor y hay que
// poder darles. El reparto de coberturas no sabía quién iba a salir (24/12: 1 de cada 2 partidas con un muro o un foso en medio).
import { describe, expect, it } from "vitest";
import { campaignRaidMap, planLevel } from "../src/game/campaign";
import { campaignLevel } from "../src/game/procnetlevels";
import { CENTRO_JEFE } from "../src/game/raidgen";

describe("centro de la sala del jefe", () => {
  for (const e of [3, 4, 5, 7, 9, 10]) it(`etapa ${e}: libre con cualquier semilla, y sin peldaños sueltos`, () => {
    let vistos = 0, cubiertas = 0;
    for (let s = 1; s <= 80; s++) {
      const seed = s * 7919, L = campaignLevel(e, 10, seed), m = campaignRaidMap(seed, L, planLevel(L, seed)), r = m.rooms.find((x) => x.kind === "boss")!; vistos++; expect(r.enemies.length).toBe(1);
      const cerca = r.covers.filter((c) => (c.y ?? 0) < 2.2 && Math.hypot(Math.max(0, Math.abs(c.x - r.cx) - c.w / 2), Math.max(0, Math.abs(c.z - r.cz) - c.d / 2)) < CENTRO_JEFE);
      expect(cerca.map((c) => c.kind), `semilla ${seed}`).toEqual([]);
      cubiertas += r.covers.some((c) => c.kind !== "notch") ? 1 : 0; // (y no se queda pelada: sigue habiendo dónde cubrirse)
    }
    expect(vistos).toBe(80); expect(cubiertas).toBeGreaterThan(72);
  });
});
