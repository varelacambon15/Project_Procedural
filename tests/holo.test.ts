// Figura holográfica de la pestaña Armadura: la forma cambia con la variante y el color con la rareza.
import { describe, expect, it } from "vitest";
import { makeArmor } from "../src/game/armor";
import { armorHoloSVG } from "../src/game/ui/holo";

describe("armorHoloSVG", () => {
  it("sin piezas pinta la silueta base en cian", () => {
    const s = armorHoloSVG({});
    expect(s).toContain('class="holo"');
    expect(s).toContain('data-empty="1"');
    expect((s.match(/data-empty="1"/g) ?? []).length).toBe(3);
  });
  it("cada variante produce una forma distinta y la rareza tiñe la pieza", () => {
    const light = makeArmor(11, "head", "rara", "light");
    const standard = makeArmor(12, "head", "epica", "standard");
    const heavy = makeArmor(13, "head", "legendaria", "heavy");
    const a = armorHoloSVG({ head: light }), b = armorHoloSVG({ head: standard }), c = armorHoloSVG({ head: heavy });
    expect(a).toContain('data-variant="light"'); expect(a).toContain("#4a90e8");
    expect(b).toContain('data-variant="standard"'); expect(b).toContain("#a35cf0");
    expect(c).toContain('data-variant="heavy"'); expect(c).toContain("#f2a541");
    const headOf = (s: string) => s.slice(s.indexOf('class="part part-head"'), s.indexOf("</g>", s.indexOf('class="part part-head"')));
    expect(headOf(a)).not.toBe(headOf(b));
    expect(headOf(b)).not.toBe(headOf(c));
  });
});
