// Menús (14/12): armaduras, equipamiento y granadas se arrastran como las armas, y el icono de armadura se mira
// de frente (la vista a 3/4 se reserva para las armas).
import { describe, expect, it } from "vitest";
import { armorTile, gadgetTile, grenadeTile } from "../src/game/ui/common";
import { makeArmor } from "../src/game/armor";
import { makeGadget } from "../src/game/gadgets";
import { makeGrenade } from "../src/game/grenades";
import { ARMOR_THUMB_VIEW } from "../src/game/armormodel";

describe("menús: arrastrar y soltar", () => {
  it("las losetas de armadura, equipamiento y granada son arrastrables y llevan su identificador", () => {
    const a = makeArmor(11, "torso", "rara"), g = makeGadget(21), n = makeGrenade(31);
    const html = [
      armorTile(a, { attrs: `data-armor="${a.uid}" draggable="true"` }),
      gadgetTile(g, { attrs: `data-gd="${g.uid}" draggable="true"` }),
      grenadeTile(n, { attrs: `data-nade="${n.uid}" draggable="true"` }),
    ];
    expect(html[0]).toContain(`data-armor="${a.uid}"`);
    expect(html[1]).toContain(`data-gd="${g.uid}"`);
    expect(html[2]).toContain(`data-nade="${n.uid}"`);
    for (const h of html) expect(h).toContain('draggable="true"');
  });
  it("el icono de armadura se mira de frente (yaw 0) para la foto y la silueta", () => {
    expect(ARMOR_THUMB_VIEW.yaw).toBe(0);
  });
});
