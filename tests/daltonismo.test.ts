// Modos para daltónicos: que se distinga lo que significa cosas distintas (simulación numérica) y que se apliquen al momento.
import { afterEach, describe, expect, it } from "vitest";
import * as THREE from "three";
import { applyColorMode, recolor, tone, toned, toneOr } from "../src/game/colorblind";
import { CRITICAL, PALETTES, type Palette } from "../src/game/palettes";
import { ARMOR_RARITY } from "../src/game/armor";
import { GADGET_RARITY } from "../src/game/gadgets";
import { GRENADE_RARITY } from "../src/game/grenades";
import { RARITIES } from "../src/weapons/generator";
import { nearContacts, radarBlips } from "../src/game/radarblips";
// @ts-expect-error (herramienta sin tipos)
import { contrast, diff } from "../tools/audit/daltonismo.mjs";

const MODES = ["protan", "deutan", "tritan"] as const;
const of = (P: Palette, k: string) => (k === "hud" ? "#7fe6ec" : k === "hit" ? "#ffffff" : P[k as keyof Palette]);
const snap = () => JSON.stringify([RARITIES.map((r) => r.color), ARMOR_RARITY, GADGET_RARITY, GRENADE_RARITY]);
const original = snap();
afterEach(() => { applyColorMode("off"); });

describe("daltonismo", () => {
  it.each(MODES)("%s: todas las parejas críticas quedan a ΔE ≥ 17 (antes, alguna se confundía)", (m) => {
    const worst = (P: Palette) => Math.min(...CRITICAL.map(([a, b]) => diff(of(P, a), of(P, b), m) as number));
    expect(worst(PALETTES.off)).toBeLessThan(10);
    expect(worst(PALETTES[m])).toBeGreaterThanOrEqual(17);
  });
  it.each(MODES)("%s: también se distinguen con visión normal y se leen sobre el fondo de los menús", (m) => {
    for (const [a, b] of CRITICAL) expect(diff(of(PALETTES[m], a), of(PALETTES[m], b), "off"), `${a}/${b}`).toBeGreaterThan(12);
    for (const [k, c] of Object.entries(PALETTES[m])) expect(contrast(c), k).toBeGreaterThanOrEqual(5);
  });
  it("las rarezas cambian en las cuatro tablas y al quitarlo vuelve todo a su color exacto", () => {
    applyColorMode("deutan");
    for (const tb of [ARMOR_RARITY, GADGET_RARITY, GRENADE_RARITY]) expect(tb.epica.color).toBe(PALETTES.deutan.epica);
    expect(RARITIES.find((r) => r.id === "poco")!.color).toBe(PALETTES.deutan.poco);
    applyColorMode("tritan"); applyColorMode("off");
    expect(snap()).toBe(original);
    expect(tone("foe")).toBe("#ff4a5a"); expect(toneOr("danger", 0xff7a3a)).toBe(0xff7a3a);
  });
  it("lo que ya está en escena se repinta al cambiar de modo y vuelve al quitarlo", () => {
    const scene = new THREE.Scene(), add = (m: THREE.Material) => { scene.add(new THREE.Mesh(new THREE.BufferGeometry(), m)); return m as THREE.MeshBasicMaterial; };
    const beam = add(new THREE.MeshBasicMaterial({ color: "#a866f0" })), exit = add(toned(new THREE.MeshBasicMaterial(), "ally", 0x7affc8)), wall = add(new THREE.MeshBasicMaterial({ color: "#808080" }));
    const hex = (m: THREE.MeshBasicMaterial) => `#${m.color.getHexString()}`;
    expect(hex(exit)).toBe("#7affc8");
    applyColorMode("protan"); recolor(scene);
    expect([hex(beam), hex(exit), hex(wall)]).toEqual([PALETTES.protan.epica, PALETTES.protan.ally, "#808080"]);
    applyColorMode("off"); recolor(scene);
    expect([hex(beam), hex(exit)]).toEqual(["#a866f0", "#7affc8"]);
  });
  it("el dron de escolta llega al radar como aliado, no como enemigo", () => {
    const me = { x: 0, y: 0, z: 0 }, c = [{ x: 3, y: 0, z: 0, ally: true }, { x: 5, y: 0, z: 0 }];
    expect(nearContacts(me, c).map((x) => !!x.ally)).toEqual([true, false]);
    expect(radarBlips(me, 0, c).map((b) => b.ally)).toEqual([true, false]);
  });
});
