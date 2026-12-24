// Cielo hall (carril D): el cielo de zona del hub (hubatmo: niebla + hemisferio), el fondo base
// y los techos físicos de world.ts resuelven a datos válidos con consumidor real. SKIES es de los
// temas al aire libre (heredado de temas-completos): aquí solo resolución básica y consumidor.
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { HUB_HALL, HUB_RANGE, HUB_ROOM, hubAtmosphere, hubZone, type HubZone } from "../src/game/hubatmo";
import { SKIES } from "../src/game/sky";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const world = read("src/game/world.ts"), wl = world.split(/\r?\n/);
const hexOk = (n: number) => Number.isInteger(n) && n >= 0 && n <= 0xffffff;
const ZONES: HubZone[] = ["hall", "range", "room"];

describe("cielo hall: gradación por zona (hubatmo.ts:21-37)", () => {
  it("cada zona × día/noche resuelve a niebla y hemisferio válidos; null cae al hall (respaldo declarado)", () => {
    for (const z of [...ZONES, null]) for (const night of [false, true]) {
      const a = hubAtmosphere(z, night);
      expect(hexOk(a.fog.color), `${z} fog`).toBe(true);
      expect(hexOk(a.hemi.sky), `${z} sky`).toBe(true);
      expect(hexOk(a.hemi.ground), `${z} ground`).toBe(true);
      expect(a.fog.near, `${z}`).toBeGreaterThan(0);
      expect(a.fog.far, `${z}`).toBeGreaterThan(a.fog.near);
      expect(a.hemi.intensity, `${z}`).toBeGreaterThan(0);
    }
    expect(hubAtmosphere(null, false)).toBe(hubAtmosphere("hall", false)); // hubatmo.ts:39-51: fuera = base
    expect(hubAtmosphere(null, true)).toBe(hubAtmosphere("hall", true));
    expect(hubAtmosphere("range", false)).not.toBe(hubAtmosphere("hall", false));
  });

  it("hubZone clasifica hall/campo/sala y devuelve null fuera, con límites citados", () => {
    expect(hubZone({ x: 0, z: 14 })).toBe("hall");
    expect(hubZone({ x: 0, z: 60 })).toBe("range");
    expect(hubZone({ x: 40, z: 18 })).toBe("room");
    expect(hubZone({ x: 100, z: 100 })).toBeNull();
    expect(hubZone(null)).toBeNull();
    expect(hubZone({ x: NaN, z: 0 })).toBeNull();
    expect(HUB_HALL).toEqual({ minX: -24, maxX: 24, minZ: 0, maxZ: 28 }); // world.ts:85 W=48 BACK=28
    expect(HUB_ROOM.maxX).toBe(HUB_ROOM.minX + 36);
    expect(HUB_RANGE.maxZ).toBeGreaterThan(HUB_RANGE.minZ);
    expect(world).toContain("hubAtmosphere(zone, night)"); // consumidor applyAtmo, world.ts:968
    expect(world).toContain("hubZone(__p)"); // world.ts:1036
  });

  it("la base del hall coincide con lo fijo de world: hemisferio/niebla de setNight y fondo inicial", () => {
    const baseDay = hubAtmosphere("hall", false), baseNight = hubAtmosphere("hall", true);
    // world.ts:982 (hemi día/noche) y :1000 (niebla), :946 fondo inicial, :999 fondo día/noche
    expect(wl[981]).toContain("hemi.color.set(on ? 0x8a7ab8 : 0xe8eef4)");
    expect(wl[981]).toContain("hemi.groundColor.set(on ? 0x3a2a48 : 0x8a8478)");
    expect(baseDay.hemi).toEqual({ sky: 0xe8eef4, ground: 0x8a8478, intensity: 0.95 });
    expect(baseNight.hemi).toEqual({ sky: 0x8a7ab8, ground: 0x3a2a48, intensity: 0.85 });
    expect(wl[999]).toContain("new THREE.Fog(on ? 0x2a1f40 : 0x8b99a6, on ? 35 : 25, on ? 130 : 140)");
    expect(baseDay.fog).toEqual({ color: 0x8b99a6, near: 25, far: 140 });
    expect(baseNight.fog).toEqual({ color: 0x2a1f40, near: 35, far: 130 });
    expect(wl[945]).toContain("scene.background = new THREE.Color(0xb9c0c7)");
    expect(wl[998]).toContain("const bg = on ? 0x1a1430 : 0xb9c0c7");
    // Respaldo skyOwner: con cielo de partida no se toca fondo ni niebla (world.ts:970,998)
    expect(world).toContain("!skyOwner.on && scene.fog instanceof THREE.Fog");
    expect(world).toContain("if (skyOwner.on) { applyAtmo(atmoZone); return; }");
  });
});

describe("cielo hall: techos físicos y SKIES heredado", () => {
  it("techos del hall y de la sala: color hex válido, roughness en (0,1] y malla en escena con tagPbr", () => {
    expect(wl[186]).toContain("color: 0x3c4046, roughness: 0.95"); // hall, world.ts:187
    expect(wl[901]).toContain("color: 0x80868c, roughness: 0.95"); // sala de mando, :902
    expect(world).toContain('tagPbr(ceilMat, "techo"');
    expect(world).toContain('tagPbr(ceilMatArena, "techo"');
    expect(world).toContain("scene.add(ceil)");
    expect(world).toContain("scene.add(roomCeil)");
  });

  it("SKIES (heredado de temas): 4 cielos con stops top/mid/haze válidos y rangos 0..1 donde se declara", () => {
    expect(Object.keys(SKIES).sort()).toEqual(["arena", "hunt", "nexus", "skyline"]);
    for (const [name, s] of Object.entries(SKIES)) {
      for (const c of [s.top, s.mid, s.haze, s.far.color, s.far.window, s.below.color, s.below.line]) expect(hexOk(c), `${name} hex`).toBe(true);
      if (s.sun) { expect(Math.hypot(...s.sun.dir), name).toBeGreaterThan(0); expect(s.sun.size, name).toBeGreaterThan(0); expect(s.sun.glow, name).toBeGreaterThanOrEqual(0); }
      if (s.clouds) { expect(s.clouds.cover, name).toBeGreaterThanOrEqual(0); expect(s.clouds.cover, name).toBeLessThanOrEqual(1); }
      if (s.stars !== undefined) { expect(s.stars, name).toBeGreaterThanOrEqual(0); expect(s.stars, name).toBeLessThanOrEqual(1); }
      expect(s.far.lit, name).toBeGreaterThanOrEqual(0); expect(s.far.lit, name).toBeLessThanOrEqual(1);
      expect(s.far.height, name).toBeGreaterThan(0);
      expect(s.below.depth, name).toBeGreaterThan(0);
    }
  });

  it("barrido src/**: consumidores reales de cada declaración (applyAtmo, techos, Sky de tema y hunt)", () => {
    const corpus: string[] = [];
    const walk = (d: string) => {
      for (const e of readdirSync(join(ROOT, d), { withFileTypes: true })) {
        const p = join(d, e.name);
        if (e.isDirectory()) walk(p);
        else if (e.name.endsWith(".ts")) corpus.push(read(p));
      }
    };
    walk("src");
    const all = corpus.join("\n");
    for (const needle of ["hubAtmosphere(zone, night)", "hubZone(__p)", "scene.add(ceil)", "scene.add(roomCeil)", "new Sky(this.scene, kit.sky", "new Sky(sc, SKIES.hunt)"]) expect(all, needle).toContain(needle);
  });
});
