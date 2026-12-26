// Guardado al recoger del suelo: cada vía que mete algo en el inventario / estado llama al mismo autosave() que la rama
// del arma de equipFromGround. Aserciones de fuente sobre main.ts (no monta su DOM en node), patrón de hud-tension.test.ts.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const main = readFileSync(join(ROOT, "src/game/main.ts"), "utf8");
const fn = (name: string): string => {
  const m = main.match(new RegExp(`function ${name}\\([^\\n]*\\) \\{[\\s\\S]*?\\n  \\}`));
  expect(m).not.toBeNull();
  return m?.[0] ?? "";
};
/** Rama de equipFromGround desde `from` hasta su `    }` de cierre (else if / fin de función). */
const branchOf = (eq: string, from: string) => {
  const i = eq.indexOf(from); expect(i).toBeGreaterThan(-1);
  const m = eq.slice(i).match(/\r?\n    \}(?: else|\r?\n|$)/); expect(m).not.toBeNull();
  return eq.slice(i, i + (m?.index ?? 0));
};
const before = (s: string, a: string, b: string) => {
  const ia = s.indexOf(a), ib = s.indexOf(b);
  expect(ia).toBeGreaterThan(-1);
  expect(ib).toBeGreaterThan(-1);
  expect(ia).toBeLessThan(ib);
};

describe("autosave al recoger del suelo", () => {
  it("pickArmor, pickNade y pickGadget guardan tras meter la pieza en el inventario y quitarla del suelo", () => {
    before(fn("pickArmor"), "inv.armors.push(n.a)", "autosave();");
    before(fn("pickArmor"), "armorDrops.splice", "autosave();");
    before(fn("pickNade"), "inv.grenades.push(n.g)", "autosave();");
    before(fn("pickNade"), "nadeDrops.splice", "autosave();");
    before(fn("pickGadget"), "inv.gadgets.push(n.g)", "autosave();");
    before(fn("pickGadget"), "gadgetDrops.splice", "autosave();");
  });

  it("equipFromGround guarda en las cuatro ramas (arma, granada, armadura y equipo)", () => {
    const eq = fn("equipFromGround");
    expect((eq.match(/autosave\(\);/g) ?? []).length).toBe(4);
    const w = branchOf(eq, "if (ground) {"), n = branchOf(eq, "} else if (gnade) {"), a = branchOf(eq, "} else if (garmor) {"), g = branchOf(eq, "} else if (ggad) {");
    before(w, "inv.set({ area: \"equip\", index: slot }, it)", "autosave();");
    before(n, "inv.grenades.push(gnade.g)", "autosave();");
    before(a, "inv.armors.push(garmor.a)", "autosave();");
    before(g, "inv.gadgets.push(ggad.g)", "autosave();");
  });

  it("equipFromGround mete la pieza en el inventario y guarda al despegar; el flyer solo retira la malla", () => {
    const eq = fn("equipFromGround");
    const w = branchOf(eq, "if (ground) {"), n = branchOf(eq, "} else if (gnade) {"), a = branchOf(eq, "} else if (garmor) {"), g = branchOf(eq, "} else if (ggad) {");
    // (estado y autosave ANTES de flyToHand: si llega un pagehide durante el vuelo, la pieza ya está guardada)
    const takeoff = (s: string, state: string) => {
      const st = s.indexOf(state), fl = s.indexOf("flyToHand("), sv = s.indexOf("autosave();");
      expect(st).toBeGreaterThan(-1); expect(fl).toBeGreaterThan(st); expect(sv).toBeGreaterThan(st); expect(sv).toBeLessThan(fl);
    };
    takeoff(w, "inv.set({ area: \"equip\", index: slot }, it)");
    takeoff(n, "inv.grenades.push(gnade.g)");
    takeoff(a, "inv.armors.push(garmor.a)");
    takeoff(g, "inv.gadgets.push(ggad.g)");
    // (el callback del flyer no toca el inventario)
    for (const s of [n, a, g]) { const cb = s.slice(s.indexOf("flyToHand(")); expect(cb).not.toContain("inv."); expect(cb).not.toContain("autosave"); }
    const cbw = w.slice(w.indexOf("flyToHand(")); expect(cbw).not.toContain("inv."); expect(cbw).not.toContain("autosave");
  });

  it("pickUp guarda siempre: también la bandeja del cofre y el pozo (no solo el botín con expires)", () => {
    const pu = fn("pickUp");
    expect(pu).not.toContain("wasLoot");
    expect(pu).not.toMatch(/if\s*\([^)]*expires[^)]*\)\s*autosave\(\)/);
    before(pu, "inv.add(p.item)", "autosave();");
    before(pu, "pickups.remove(p)", "autosave();");
    expect(pu).toMatch(/\n\s*autosave\(\);/);
  });
});
