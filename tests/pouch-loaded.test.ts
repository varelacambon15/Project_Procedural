// Cargas del pouch de granadas: viven en la spec (`loaded`) para que el save las lleve (no se regalan las llenas al
// recargar) y el cambio de granada no arrastre el contador del tipo anterior. Serialización pura con parseSave
// (patrón de save.test.ts) y aserciones de fuente en main.ts con el patrón de hud-tension.test.ts (main.ts no monta
// su DOM en node).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { SAVE_VERSION, parseSave } from "../src/game/save";
import { chargesLeft, makeGrenade, type GrenadeSpec } from "../src/game/grenades";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const main = readFileSync(join(ROOT, "src/game/main.ts"), "utf8");
const nades = readFileSync(join(ROOT, "src/game/grenades.ts"), "utf8");

const gameConGranadas = (grenades: GrenadeSpec[]): Record<string, unknown> => ({
  version: SAVE_VERSION, savedAt: "", name: "", playSeconds: 1, credits: 0,
  weapons: [], active: 0, bank: [], shop: { spent: 0, history: [] },
  settings: {}, lang: "es", grenadeActive: 0, grenades,
});

describe("cargas del pouch (granada equipada)", () => {
  it("el save lleva las cargas vivas de cada granada (`loaded`) y la partida vieja sin él carga igual", () => {
    const g = makeGrenade(1, "frag", "comun");
    const r = parseSave(JSON.stringify(gameConGranadas([{ ...g, uid: 2, loaded: 1 }, { ...g, uid: 3 }])));
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.data.grenades?.[0].loaded).toBe(1); // el contador viaja en la spec, que se guarda entera
    expect(r.data.grenades?.[0].charges).toBe(g.charges); // (el máximo no se toca: nada de balance)
    expect(r.data.grenades?.[1].loaded).toBeUndefined(); // sin campo — partida vieja — entra llena, como hoy
  });

  it("main.ts: syncNade restaura las cargas recordadas (saneadas) y collect las escribe solo con el pouch sincronizado", () => {
    const sync = main.match(/const syncNade = \(\) => \{[\s\S]*?\n  \};/);
    expect(sync).not.toBeNull();
    if (!sync) return;
    expect(sync[0]).toContain("pouch.equip(inv.grenade);");
    expect(sync[0]).toContain("pouch.charges = chargesLeft(inv.grenade)"); // lee lo recordado de esta granada
    expect(sync[0]).not.toContain("pouch.charges = inv.grenade.charges;"); // ya no hay regalo de cargas llenas
    expect(chargesLeft({ kind: "frag", charges: 3, loaded: NaN })).toBe(3); expect(chargesLeft({ kind: "frag", charges: 3, loaded: 1 })).toBe(1); // número dañado en el save: llenas, no NaN
    expect(sync[0]).toContain("inv.grenade.loaded = pouch.charges"); // espejo en vivo de la spec equipada
    const collect = main.match(/function collect\(name = ""\): SaveData \{[\s\S]*?\n  \}/);
    expect(collect).not.toBeNull();
    if (!collect) return;
    expect(collect[0]).toContain("pouch.g === inv.grenade"); // recién cargada (sin sincro): se conserva el guardado
    expect(collect[0]).toContain("inv.grenade.loaded = pouch.charges");
    expect(nades).toContain("loaded?: number"); // el campo vive en GrenadeSpec
  });
});