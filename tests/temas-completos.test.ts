// Temas completos: todo tema elegible trae los campos obligatorios de su tipo y nombre ES/EN.
// Sistemas: temas de incursión (RAID_THEMES + kits + paletas), cielos SKIES y campaña.
// Lo que no se puede importar (PALETTES, privado en raid.ts) se mide en tools/temas-completos.mjs.
import "./fakedom";
import { describe, expect, it } from "vitest";
import campaign from "../src/data/campaign.json";
import { hasKey } from "../src/i18n";
import { RAID_THEMES } from "../src/game/raidgen";
import { ROOMSET_STYLES } from "../src/game/roomsets";
import { SKIES } from "../src/game/sky";
import { kitFor, type ThemePalette } from "../src/game/themes/index";
import type { ThemeKit } from "../src/game/themes/kit";

const PAL: ThemePalette = { floor: "#101216", wall: "#181c22", trim: 0xff4a8a, accent: 0x3fd0d8 };
// Unión RoomStyle de raidgen.ts:13 (base) + RoomSetStyle de roomsets.ts:7.
const STYLES = new Set<string>(["crates", "pillars", "racks", "arena", "halls", "ring", "atrium", "plaza", "pit", "depot", ...ROOMSET_STYLES]);
const OPEN_SKY = ["skyline", "arena", "nexus"] as const;

function assertKit(kit: ThemeKit, at: string) {
  expect(kit.heightScale, at).toBeGreaterThan(0);
  expect(kit.wallModule, at).toBeGreaterThan(0);
  expect(Number.isInteger(kit.wallVariants) && kit.wallVariants >= 1, at).toBe(true);
  expect(Number.isInteger(kit.floorVariants) && kit.floorVariants >= 1, at).toBe(true);
  expect(Number.isInteger(kit.tint) && kit.tint >= 0 && kit.tint <= 0xffffff, at).toBe(true);
  expect(typeof kit.floor, at).toBe("function");
  expect(typeof kit.wall, at).toBe("function");
  expect(typeof kit.ceiling, at).toBe("function");
}

describe("temas completos: datos de incursión, kits, cielos y nombres", () => {
  it("RAID_THEMES: 10 ids únicos con campos obligatorios en rango y estilos del tipo", () => {
    const ids = RAID_THEMES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(10);
    for (const t of RAID_THEMES) {
      expect(t.styles.length, t.id).toBeGreaterThan(0);
      for (const s of t.styles) expect(STYLES.has(s), `${t.id}:${s}`).toBe(true);
      for (const p of ["shapes", "columns", "platforms"] as const) if (t[p] !== undefined) expect(t[p]! >= 0 && t[p]! <= 1, `${t.id}.${p}`).toBe(true);
      expect(t.size[0] > 0 && t.size[0] <= t.size[1], t.id).toBe(true);
      expect(t.corridorW[0] > 0 && t.corridorW[0] <= t.corridorW[1], t.id).toBe(true);
      expect(t.palettes.length, t.id).toBeGreaterThan(0);
      for (const p of t.palettes) expect(Number.isInteger(p) && p >= 0, `${t.id} paleta ${p}`).toBe(true);
    }
  });

  it("cada tema tiene su kit con los campos obligatorios de ThemeKit (kit.ts:66-93)", () => {
    for (const t of RAID_THEMES) {
      const kit = kitFor(t.id, PAL);
      expect(kit.id, t.id).toBe(t.id);
      assertKit(kit, t.id);
    }
    // El genérico es el defecto declarado (index.ts:28-31) para temas sin kit.
    const gen = kitFor("tema-inexistente", PAL);
    expect(gen.id).toBe("generic");
    assertKit(gen, "generic");
  });

  it("kits openSky traen su cielo resuelto (SkyLook obligatorio completo); el resto, sky opcional", () => {
    for (const t of RAID_THEMES) {
      const kit = kitFor(t.id, PAL);
      if ((OPEN_SKY as readonly string[]).includes(t.id)) {
        expect(kit.openSky, t.id).toBe(true);
        expect(kit.sky, t.id).toBeDefined();
        expect(kit.sky!.far.height, t.id).toBeGreaterThan(0);
      } else {
        expect(kit.openSky, t.id).not.toBe(true);
      }
    }
  });

  it("SKIES: los 4 cielos cumplen SkyLook (sky.ts:7-19) con rangos declarados 0..1", () => {
    expect(Object.keys(SKIES).sort()).toEqual(["arena", "hunt", "nexus", "skyline"]);
    for (const [key, look] of Object.entries(SKIES)) {
      for (const c of [look.top, look.mid, look.haze, look.far.color, look.far.window, look.below.color, look.below.line]) expect(Number.isInteger(c), key).toBe(true);
      expect(look.far.height, key).toBeGreaterThan(0);
      expect(look.far.lit >= 0 && look.far.lit <= 1, key).toBe(true);
      expect(look.below.depth, key).toBeGreaterThan(0);
      if (look.stars !== undefined) expect(look.stars >= 0 && look.stars <= 1, key).toBe(true);
      if (look.clouds) expect(look.clouds.cover >= 0 && look.clouds.cover <= 1, key).toBe(true);
    }
  });

  it("campaña: las 10 etapas usan temas de RAID_THEMES y cada tema tiene nombre ES y EN (cp.sc.*)", () => {
    const ids = new Set(RAID_THEMES.map((t) => t.id));
    for (const st of campaign.stages) expect(ids.has(st.theme), st.id).toBe(true);
    for (const id of ids) {
      expect(hasKey("en", `cp.sc.${id}`), `EN ${id}`).toBe(true);
      expect(hasKey("es", `cp.sc.${id}`), `ES ${id}`).toBe(true);
    }
  });
});
