// Cargas del pouch de equipamiento (gpouch): viven en la spec del equipo (`loaded`) igual que las granadas, para que
// el save no regale el equipo lleno al reiniciar ni lo deje a 0 al cargar partida. Serialización pura con parseSave y
// aserciones de fuente en main.ts (main.ts no monta su DOM en node), patrón de pouch-loaded.test.ts.
import { readFileSync } from "node:fs";
import { chargesLeft } from "../src/game/grenades";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { SAVE_VERSION, parseSave } from "../src/game/save";
import { makeGadget, type GadgetSpec } from "../src/game/gadgets";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const main = readFileSync(join(ROOT, "src/game/main.ts"), "utf8");
const gadgetsSrc = readFileSync(join(ROOT, "src/game/gadgets.ts"), "utf8");

const gameConEquipos = (gadgets: GadgetSpec[]): Record<string, unknown> => ({
  version: SAVE_VERSION, savedAt: "", name: "", playSeconds: 1, credits: 0,
  weapons: [], active: 0, bank: [], shop: { spent: 0, history: [] },
  settings: {}, lang: "es", gadgetActive: 0, gadgets,
});

describe("cargas del pouch de equipamiento (gpouch)", () => {
  it("el save lleva las cargas vivas de cada equipo (`loaded`) y la partida vieja sin el campo carga igual", () => {
    const g = makeGadget(1, "orb", "comun");
    expect(g.charges).toBeGreaterThan(1);
    const r = parseSave(JSON.stringify(gameConEquipos([{ ...g, uid: 2, loaded: 1 }, { ...g, uid: 3 }])));
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.data.gadgets?.[0].loaded).toBe(1); // el contador viaja en la spec, que se guarda entera
    expect(r.data.gadgets?.[0].charges).toBe(g.charges); // (el máximo no se toca: nada de balance)
    expect(r.data.gadgets?.[1].loaded).toBeUndefined(); // sin campo — partida vieja — entra lleno, como hoy
    expect(gadgetsSrc).toContain("loaded?: number"); // el campo vive en GadgetSpec, espejo de GrenadeSpec
  });

  it("main.ts: syncGadget restaura las cargas recordadas (saneadas) y collect las escribe solo con el pouch sincronizado", () => {
    const sync = main.match(/const syncGadget = \(\) => \{[\s\S]*?\n  \};/);
    expect(sync).not.toBeNull();
    if (!sync) return;
    expect(sync[0]).toContain("gpouch.equip(inv.gadget as never);");
    expect(sync[0]).toContain("gpouch.charges = chargesLeft(inv.gadget)"); // lee lo recordado de este equipo
    expect(sync[0]).not.toContain("const fresh");
    expect(sync[0]).not.toContain("gpouch.charges = inv.gadget.charges;"); // ya no hay regalo incondicional de cargas llenas
    expect(chargesLeft({ kind: "decoy", charges: 3, loaded: NaN })).toBe(3); expect(chargesLeft({ kind: "decoy", charges: 3, loaded: 1 })).toBe(1); expect(chargesLeft({ kind: "decoy", charges: 3 })).toBe(3); // número dañado en el save: llenas, no NaN
    expect(sync[0]).toContain("inv.gadget.loaded = gpouch.charges"); // espejo en vivo de la spec equipada
    const collect = main.match(/function collect\(name = ""\): SaveData \{[\s\S]*?\n  \}/);
    expect(collect).not.toBeNull();
    if (!collect) return;
    expect(collect[0]).toContain("gpouch.g === (inv.gadget as unknown)"); // recién cargada (sin sincro): se conserva el guardado
    expect(collect[0]).toContain("inv.gadget.loaded = gpouch.charges");
  });

  it("apply resetea gpouch igual que pouch (sin arrastrar las cargas de la partida anterior)", () => {
    const apply = main.match(/function apply\(d: SaveData\): number \{[\s\S]*?\n  \}/);
    expect(apply).not.toBeNull();
    if (!apply) return;
    expect(apply[0]).toContain("pouch.equip(null);");
    const iGad = apply[0].indexOf("inv.gadgets = d.gadgets");
    const iReset = apply[0].indexOf("gpouch.equip(null);", iGad);
    expect(iGad).toBeGreaterThan(-1);
    expect(iReset).toBeGreaterThan(iGad); // (después de cargar los equipos guardados)
  });
});
