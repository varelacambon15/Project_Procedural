// E10: las cápsulas de equipo (armaduras, granadas y equipamiento) abren con la misma revelación animada que las armas.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ARMOR_RARITY, makeArmor } from "../src/game/armor";
import { GADGET_RARITY, makeGadget } from "../src/game/gadgets";
import { GRENADE_RARITY, makeGrenade } from "../src/game/grenades";
import { revealRarity, revealThumbAttr, type RevealItem } from "../src/game/ui/shop";

describe("revelación de cápsulas de equipo (E10)", () => {
  const armor = makeArmor(11, "torso", "epica");
  const grenade = makeGrenade(22, "shockchain", "legendaria");
  const gadget = makeGadget(33, "turret", "rara");
  const items: RevealItem[] = [
    { kind: "armor", spec: armor },
    { kind: "grenade", spec: grenade },
    { kind: "gadget", spec: gadget },
  ];

  it("rareza y color salen de cada tipo (armadura, granada y equipamiento)", () => {
    expect(revealRarity(items[0])).toEqual({ id: "epica", color: ARMOR_RARITY.epica.color });
    expect(revealRarity(items[1])).toEqual({ id: "legendaria", color: GRENADE_RARITY.legendaria.color });
    expect(revealRarity(items[2])).toEqual({ id: "rara", color: GADGET_RARITY.rara.color });
  });

  it("cada tipo usa su propia foto, siempre en la foto de la ficha (nunca dentro de la cápsula, E08)", () => {
    expect(revealThumbAttr(items[0])).toBe(`data-armorthumb="${armor.slot}:${armor.variant}:${armor.rarity}"`);
    expect(revealThumbAttr(items[1])).toBe(`data-nadethumb="${grenade.kind}:${grenade.rarity}"`);
    expect(revealThumbAttr(items[2])).toBe(`data-gadgetthumb="${gadget.kind}:${gadget.rarity}"`);
    expect(revealThumbAttr({ kind: "weapon", spec: {} as never })).toBe("data-reveal-thumb");
  });

  it("la cápsula de equipo pasa por la misma revelación (reveal) que las armas, con saltable y ficha", () => {
    const src = readFileSync("src/game/ui/shop.ts", "utf8");
    // la caja de equipo ya no se resuelve con un simple aviso: llama a show() con lo que ha salido
    expect(src).toMatch(/if \(id === "gear"\)[\s\S]*?this\.show\(item, "pack", false\)/);
    expect(src).not.toMatch(/gotGear/);
    // la revelación pinta ficha de armadura, granada y equipamiento además de la de arma
    expect(src).toMatch(/item\.kind === "armor" \? armorCard\(item\.spec\)/);
    expect(src).toMatch(/item\.kind === "grenade" \? grenadeCard\(item\.spec\)/);
    expect(src).toMatch(/gadgetCard\(item\.spec\)/);
    // integración con E08: la cápsula abierta queda vacía y la foto de lo que ha salido va en el mismo hueco de la
    // ficha (.revealimg); para armadura, granada y equipamiento el <img> de ese hueco pasa a llevar su propia foto
    expect(src).not.toContain("data-capsule-thumb");
    expect(src).toMatch(/<div class="capsule open"><i><\/i><\/div><div class="result"><div class="revealimg"><img data-reveal-thumb alt=""><\/div>\$\{card\}/);
    expect(src).not.toMatch(/<div class="capsule open"><i><\/i><img/);
    expect(src).toMatch(/photo\.outerHTML = `<img \$\{revealThumbAttr\(item\)\} alt="">`; fillNadeThumbs\(el\); fillArmorThumbs\(el\); fillGadgetThumbs\(el\)/);
    // sin botón de equipar para lo que no es un arma
    expect(src).toMatch(/item\.kind === "weapon" && r\.where !== "tray" \? `<button[^`]*data-act="equip"/);
  });
});
