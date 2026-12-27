// Acumulador de experiencia: la barra se llena con bajas, sube el arma hasta el nivel del jugador y solo se consigue en la forja.
import { paintXpUp, XP_SUBE } from "../src/game/modulepaint";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WeaponGenerator } from "../src/weapons/generator";
import { MODULES, XP_MODULE, isModule, moduleDef } from "../src/weapons/modules";
import { canMount, mountedAcc } from "../src/weapons/accbank";
import { CRAFTABLE, FORGE, craftCost } from "../src/game/forge";
import { ARMA_XP, bajasPara, barraXp, llevaAcumulador, sumaBaja } from "../src/game/armaxp";
import { hasAccIcon } from "../src/game/accicon";
import { hasKey } from "../src/i18n";
import type { Manifest } from "../src/weapons/types";

const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);
const arma = (level: number, seed = 31) => { const w = gen.generate(seed, "rifle", "rara"); w.level = level; w.tweaks = { ...w.tweaks, light: { id: XP_MODULE, at: [0, 0], side: true } }; gen.refresh(w); return w; };

describe("acumulador de experiencia", () => {
  it("solo se vende en la forja y es la pieza más cara de fabricar", () => {
    expect(MODULES.some((m) => m.id === XP_MODULE)).toBe(false); expect(gen.lightPool().some((x) => x.id === XP_MODULE)).toBe(false);
    const c = CRAFTABLE.filter((x) => x.id === XP_MODULE); expect(c).toHaveLength(1); expect(craftCost(c[0])).toEqual(FORGE.xpModule);
    for (const o of CRAFTABLE) if (o.id !== XP_MODULE) expect(craftCost(o).cr * 5).toBeLessThan(FORGE.xpModule.cr);
    expect(isModule(XP_MODULE)).toBe(true); expect(moduleDef(XP_MODULE)!.mods).toEqual({}); expect(hasAccIcon(XP_MODULE)).toBe(true);
    for (const l of ["es", "en"] as const) for (const k of ["", ".d", ".t"]) expect(hasKey(l, `acc.${XP_MODULE}${k}`)).toBe(true);
  });
  it("se monta en cualquier arma, también en las que no tienen raíl", () => {
    for (const t of gen.types) for (let s = 1; s <= 8; s++) { const w = gen.generate(s * 13, t); if (mountedAcc(w, "light") === XP_MODULE) continue; expect(canMount(gen, w, { kind: "light", id: XP_MODULE }).ok, `${t} ${s}`).toBe(true); }
  });
  it("las bajas llenan la barra; al llenarse sube un nivel, mejora el daño y empieza otra vez", () => {
    const w = arma(5), d0 = w.stats.dano, n = bajasPara(5); let sube = 0;
    for (let i = 1; i < n; i++) if (sumaBaja(w, 20)) sube++;
    expect(sube).toBe(0); expect(barraXp(w)).toBeCloseTo((n - 1) / n);
    expect(sumaBaja(w, 20)).toBe(true); gen.refresh(w); expect(w.level).toBe(6); expect(barraXp(w)).toBe(0); expect(w.stats.dano).toBeGreaterThan(d0);
    expect(sumaBaja(w, 20, "elite")).toBe(false); expect(w.xp).toBe(ARMA_XP.elite); sumaBaja(w, 20, "jefe"); expect(w.xp).toBe(ARMA_XP.elite + ARMA_XP.jefe);
  });
  it("no pasa del nivel del jugador: la barra espera llena y sube cuando sube él", () => {
    const w = arma(10); for (let i = 0; i < 500; i++) expect(sumaBaja(w, 10)).toBe(false);
    expect(w.level).toBe(10); expect(barraXp(w)).toBe(1); expect(sumaBaja(w, 11)).toBe(true); expect(w.level).toBe(11); expect(w.xp).toBe(1);
  });
  it("sin el módulo no acumula, y lo acumulado se queda en el arma", () => {
    const w = arma(5); sumaBaja(w, 20); w.tweaks = { ...w.tweaks, light: null }; expect(llevaAcumulador(w)).toBe(false); expect(sumaBaja(w, 20)).toBe(false); expect(w.xp).toBe(1);
  });
});

it("el aviso de subir de nivel enseña el nivel nuevo y acaba dejando la barra de siempre", () => {
  const pinta = (f: (g: CanvasRenderingContext2D) => void) => { const T: string[] = [], g = new Proxy({ globalAlpha: 1 } as Record<string, unknown>, { get: (o, k: string) => (k in o ? o[k] : k === "measureText" ? () => ({ width: 40 }) : k === "createLinearGradient" ? () => ({ addColorStop() {} }) : (...a: unknown[]) => { if (k === "fillText") T.push(`${a[0]}@${o.globalAlpha}`); }), set: (o, k: string, v) => { o[k] = v; return true; } }); f(g as unknown as CanvasRenderingContext2D); return T; };
  expect(pinta((g) => paintXpUp(g, 192, 72, 0.6, 0.1, 13))).toContain("13@1");
  expect(pinta((g) => paintXpUp(g, 192, 72, 1, 0.1, 13))).toContain("13@0"); // (fundido del todo: queda la barra)
  expect(XP_SUBE).toBeLessThanOrEqual(2);
});
