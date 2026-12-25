import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { HUB_HALL, HUB_RANGE, HUB_ROOM, hubAtmosphere, hubZone } from "../src/game/hubatmo";
import { CAMPO } from "../src/game/sitios";

const rgb = (c: number) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];

describe("ambiente del hub por zona (17)", () => {
  it("clasifica hall, campo de tiro, sala de mando y exterior", () => {
    expect(hubZone({ x: 0, z: 6 })).toBe("hall");
    expect(hubZone({ x: -23.5, z: 27.5 })).toBe("hall");
    expect(hubZone({ x: 0, z: CAMPO.RF - 7 })).toBe("range");
    expect(hubZone({ x: 12.5, z: CAMPO.RF + 66 })).toBe("range");
    expect(hubZone({ x: 40, z: 18 })).toBe("room");
    expect(hubZone({ x: 23.5, z: 10 })).toBe("room"); // la franja de detección de la sala manda sobre el borde del hall
    expect(hubZone({ x: 0, z: -40 })).toBeNull(); // arena de supervivencia
    expect(hubZone({ x: 0, z: -0.5 })).toBeNull();
    expect(hubZone(null)).toBeNull();
    expect(hubZone({ x: Number.NaN, z: 5 })).toBeNull();
    expect(HUB_ROOM.minX).toBeGreaterThan(HUB_HALL.maxX - 2);
    expect(HUB_RANGE.minZ).toBeGreaterThan(HUB_HALL.maxZ + 200); // (aparte desde que se baja en ascensor)
  });

  it("el hall conserva los valores base de día y noche", () => {
    expect(hubAtmosphere("hall", false)).toEqual({ fog: { color: 0x8b99a6, near: 25, far: 140 }, hemi: { sky: 0xe8eef4, ground: 0x8a8478, intensity: 0.95 } });
    expect(hubAtmosphere("hall", true)).toEqual({ fog: { color: 0x2a1f40, near: 35, far: 130 }, hemi: { sky: 0x8a7ab8, ground: 0x3a2a48, intensity: 0.85 } });
    expect(hubAtmosphere(null, false)).toEqual(hubAtmosphere("hall", false));
    expect(hubAtmosphere(null, true)).toEqual(hubAtmosphere("hall", true));
  });

  it("el campo de tiro es cálido y la sala de mando cian, de día y de noche", () => {
    for (const night of [false, true]) {
      const hall = hubAtmosphere("hall", night), range = hubAtmosphere("range", night), room = hubAtmosphere("room", night);
      expect(range).not.toEqual(hall); expect(room).not.toEqual(hall); expect(range).not.toEqual(room);
      const rf = rgb(range.fog.color), rs = rgb(range.hemi.sky);
      expect(rf[0]).toBeGreaterThan(rf[2]); expect(rs[0]).toBeGreaterThan(rs[2]); // cálido: rojo > azul
      const cf = rgb(room.fog.color), cs = rgb(room.hemi.sky);
      expect(cf[2]).toBeGreaterThan(cf[0]); expect(cf[1]).toBeGreaterThan(cf[0]); // cian: azul y verde > rojo
      expect(cs[2]).toBeGreaterThan(cs[0]); expect(cs[1]).toBeGreaterThan(cs[0]);
    }
  });

  it("toda gradación trae solo niebla y hemisferio con valores válidos", () => {
    for (const zone of ["hall", "range", "room", null] as const) for (const night of [false, true]) {
      const a = hubAtmosphere(zone, night);
      expect(Object.keys(a).sort()).toEqual(["fog", "hemi"]);
      expect([a.fog.color, a.hemi.sky, a.hemi.ground].every((c) => Number.isInteger(c) && c >= 0 && c <= 0xffffff)).toBe(true);
      expect(a.fog.near).toBeGreaterThan(0); expect(a.fog.far).toBeGreaterThan(a.fog.near);
      expect(a.hemi.intensity).toBeGreaterThan(0.5); expect(a.hemi.intensity).toBeLessThanOrEqual(1.1);
    }
  });

  it("world.ts aplica la gradación por zona sin cambiar el número de luces", () => {
    const src = readFileSync(new URL("../src/game/world.ts", import.meta.url), "utf8");
    expect(src).toContain('from "./hubatmo"');
    expect(src).toContain("hubZone(__p)");
    expect(src).toContain("applyAtmo(");
    expect(src.match(/new THREE\.PointLight\(/g)?.length).toBe(3); // terminal, banco y lámparas de la sala
    expect(src.match(/new THREE\.HemisphereLight\(/g)?.length).toBe(1);
    expect(src.match(/new THREE\.DirectionalLight\(/g)?.length).toBe(1);
    expect(src).not.toMatch(/new THREE\.(SpotLight|RectAreaLight|AmbientLight)\(/);
  });
});
