// Tarea 22: orden, filtro, favoritas, comparación, venta en lote con deshacer, guardado y navegación con mando.
import { claseDe } from "../src/weapons/clase";
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import "./fakedom";
import { Inventory, makeItem } from "../src/game/inventory";
import { WeaponGenerator } from "../src/weapons/generator";
import { MARKS, SORTS, arrange, compareBy, compareWeapons, cycle, diffClass, diffText, matches, noFilter, shotDamage } from "../src/game/weaponlist";
import { inGroup, sell, sellables, summarize } from "../src/game/sellbulk";
import { newShopState, sellPrice } from "../src/game/shop";
import { makeGrenade } from "../src/game/grenades";
import { makeArmor } from "../src/game/armor";
import { makeGadget } from "../src/game/gadgets";
import { SAVE_VERSION, parseSave } from "../src/game/save";
import { pickNext, type Box, type Dir } from "../src/game/ui/navpick";
import { MENUS_EN, MENUS_ES } from "../src/i18n-menus";
import type { Manifest } from "../src/weapons/types";

const ARRANGE_TYPES = ["rifle", "smg", "pistol", "shotgun", "sniper", "bullpup", "revolver"] as const, seeds = Array.from({ length: 16 }, (_, i) => 9001 + i * 53);
const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);
const specs = seeds.map((s, i) => gen.generate(s, ARRANGE_TYPES[i % ARRANGE_TYPES.length]));
const guns = () => specs.map((s, i) => { const it = makeItem(structuredClone(s)); it.spec.got = 1000 + ((i * 7) % 11); return it; });
let inv: Inventory;
beforeEach(() => {
  inv = new Inventory(); guns().forEach((it, i) => { if (i < 2) inv.equip[i] = it; else if (i < 12) inv.pack[i - 2 + (i > 6 ? 1 : 0)] = it; else inv.storage[i - 12] = it; }); // (con un hueco en medio de la mochila)
  inv.grenades = [makeGrenade(1), makeGrenade(2), makeGrenade(3)]; inv.grenadeActive = 1;
  inv.gadgets = [makeGadget(1), makeGadget(2)]; inv.gadgetActive = 1;
  inv.armors = [makeArmor(1), makeArmor(2)]; inv.worn[inv.armors[0].slot] = inv.armors[0].uid; inv.credits = 100;
});

describe("orden y filtro", () => {
  it("cada orden sale en su sentido y siempre igual, venga como venga la lista", () => {
    const list = guns();
    for (const s of SORTS) {
      const a = arrange(list, noFilter(), s), b = arrange([...list].reverse(), noFilter(), s);
      expect(a.map((x) => x.uid), s).toEqual(b.map((x) => x.uid)); expect(a).toHaveLength(list.length);
      for (let i = 1; i < a.length; i++) expect(compareBy(s, a[i - 1].spec, a[i].spec)).toBeLessThanOrEqual(0);
    }
    const dmg = arrange(list, noFilter(), "damage").map((x) => shotDamage(x.spec)); expect(dmg).toEqual([...dmg].sort((x, y) => y - x));
    const lv = arrange(list, noFilter(), "level").map((x) => x.spec.level); expect(lv).toEqual([...lv].sort((x, y) => y - x));
  });
  it("la escopeta cuenta con todos sus perdigones", () => {
    const s = guns().find((x) => x.spec.type === "shotgun")!.spec; expect(shotDamage(s)).toBeGreaterThanOrEqual(s.stats.dano * 5);
  });
  it("filtra por rareza, clase (cada bullpup va con la suya), era y marca", () => {
    const list = guns(); list[0].spec.fav = true;
    expect(arrange(list, { ...noFilter(), mark: "fav" }, "rarity")).toEqual([list[0]]);
    expect(arrange(list, { ...noFilter(), mark: "nofav" }, "rarity")).toHaveLength(list.length - 1);
    for (const r of new Set(list.map((x) => x.spec.rarity.id))) expect(arrange(list, { ...noFilter(), rarity: r }, "rarity").every((x) => x.spec.rarity.id === r)).toBe(true);
    const bp = list.find((x) => x.spec.type === "bullpup")!; expect(matches(bp.spec, { ...noFilter(), cls: claseDe(bp.spec) })).toBe(true); expect(matches(bp.spec, { ...noFilter(), cls: "bullpup" })).toBe(false);
    expect(cycle(MARKS, "nofav")).toBe("all"); expect(cycle(["all", "smg"], "ya-no-hay")).toBe("smg");
  });
});

describe("comparar", () => {
  it("dice quién gana en cada cifra y es simétrico", () => {
    const [a, b] = guns().map((x) => x.spec), r = compareWeapons(a, b), q = compareWeapons(b, a);
    expect(r.map((x) => x.key)).toEqual(["dano", "cadencia", "precision", "alcance", "manejo", "cargador"]);
    r.forEach((x, i) => { expect(x.diff).toBe(x.b - x.a); expect(x.win).toBe(Math.sign(x.diff)); expect(q[i].diff + x.diff).toBe(0); });
    expect(compareWeapons(a, a).every((x) => x.win === 0)).toBe(true);
  });
  it("la diferencia se entiende sin color: flecha y signo", () => {
    expect([diffText(12.4), diffText(-3), diffText(0.2)]).toEqual(["▲ +12", "▼ −3", "="]); expect([diffClass(2), diffClass(-2), diffClass(0)]).toEqual(["up", "down", ""]);
  });
});

describe("venta en lote", () => {
  const names = () => "x";
  it("vende lo marcado, suma el precio de siempre y lo apunta en recientes", () => {
    const st = newShopState(), pick = sellables(inv).filter((x) => x.kind === "weapon" && inGroup(x)).slice(0, 3), want = pick.reduce((a, x) => a + sellPrice(inv.byUid(x.uid)!.spec), 0);
    const r = sell(inv, st, pick.map((x) => x.key), names, 1)!;
    expect(r.total).toBe(want); expect(inv.credits).toBe(100 + want); expect(r.sold).toHaveLength(3); expect(pick.every((x) => !inv.byUid(x.uid))).toBe(true); expect(st.history).toHaveLength(3);
  });
  it("una favorita no se vende ni suelta ni en lote, ni entra al marcar un grupo", () => {
    const it0 = inv.pack.find(Boolean)!; it0.spec.fav = true; const all = sellables(inv), f = all.find((x) => x.uid === it0.uid && x.kind === "weapon")!;
    expect(inGroup(f)).toBe(false); expect(sell(inv, newShopState(), [f.key], names)).toBeNull(); expect(inv.credits).toBe(100);
    sell(inv, newShopState(), all.map((x) => x.key), names); expect(inv.carried).toEqual([it0]); expect(summarize(all).n).toBe(all.length - 1);
  });
  it("lo equipado no entra en los grupos y lo del almacén ni aparece", () => {
    const all = sellables(inv); expect(all.filter((x) => x.equipped).map((x) => x.kind).sort()).toEqual(["armor", "gadget", "grenade", "weapon", "weapon"]);
    expect(all.filter((x) => x.equipped).some(inGroup)).toBe(false); expect(all.some((x) => x.kind === "weapon" && inv.storage.some((s) => s?.uid === x.uid))).toBe(false);
  });
  it("el resumen cuenta por rareza, de mejor a peor, y cuadra con el total", () => {
    const all = sellables(inv), s = summarize(all); expect(s.byRarity.reduce((a, r) => a + r.n, 0)).toBe(s.n); expect(s.total).toBe(all.reduce((a, x) => a + x.price, 0)); expect(s.equipped).toBe(5);
  });
  it("deshacer deja todo como estaba: huecos, equipado, créditos e historial (y en cadena)", () => {
    const st = newShopState(), foto = () => JSON.stringify([inv.equip, inv.pack, inv.active, inv.grenades, inv.grenadeActive, inv.gadgets, inv.gadgetActive, inv.armors, inv.worn, inv.credits, st.history].map((x) => x));
    inv.active = 1; const f0 = foto(), a = sell(inv, st, [`weapon:${inv.equip[1]!.uid}`, `grenade:${inv.grenades[1].uid}`], names)!, f1 = foto();
    expect(inv.active).toBe(0); expect(inv.grenadeActive).toBe(-1);
    const b = sell(inv, st, sellables(inv).map((x) => x.key), names)!; expect(inv.carried).toHaveLength(0); expect(inv.wornList).toEqual([null, null, null]);
    b.undo.back(); expect(foto()).toBe(f1); a.undo.back(); expect(foto()).toBe(f0);
  });
  it("vender una granada anterior no cambia cuál llevas equipada", () => { const g = inv.grenade; sell(inv, newShopState(), [`grenade:${inv.grenades[0].uid}`], names); expect(inv.grenade).toBe(g); });
});

describe("guardado", () => {
  const save = (specs: object[]) => JSON.stringify({ version: SAVE_VERSION, savedAt: "", name: "a", playSeconds: 1, credits: 5, weapons: specs.map((spec, index) => ({ spec, ammo: 1, area: "pack", index })), active: 0, bank: [], shop: newShopState(), settings: {}, lang: "es", pixelLevel: 64 });
  it("la marca va y vuelve; una partida sin marcas carga igual y sin favoritas", () => {
    const [a, b] = guns().map((x) => x.spec); a.fav = true; const r = parseSave(save([a, b])); expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.data.weapons.map((w) => !!w.spec.fav)).toEqual([true, false]); expect("fav" in r.data.weapons[1].spec).toBe(false); expect(r.data.version).toBe(SAVE_VERSION);
  });
});

describe("mando: recorrido", () => {
  const box = (left: number, top: number, width = 100, height = 40): Box => ({ left, top, width, height });
  /** Todo lo que se alcanza desde el primero con la cruceta. */
  const reach = (b: Box[]) => { const seen = new Set([0]), q = [0]; while (q.length) { const i = q.pop()!, rest = b.map((_, k) => k).filter((k) => k !== i); for (const d of ["up", "down", "left", "right"] as Dir[]) { const k = rest[pickNext(b[i], rest.map((x) => b[x]), d)]; if (k != null && !seen.has(k)) { seen.add(k); q.push(k); } } } return seen.size; };
  it("rejilla con filtros arriba y ficha al lado: se llega a todo", () => {
    const b = [...Array.from({ length: 6 }, (_, i) => box(i * 90, 0, 80, 28)), ...Array.from({ length: 4 }, (_, i) => box(i * 110, 36, 100, 28)), ...Array.from({ length: 18 }, (_, i) => box((i % 6) * 130, 100 + Math.floor(i / 6) * 130, 120, 120)), ...Array.from({ length: 7 }, (_, i) => box(820 + (i % 2) * 190, 300 + Math.floor(i / 2) * 41, 180, 36))];
    expect(reach(b)).toBe(b.length);
  });
  it("respeta la dirección y no salta si no hay nada", () => { const b = [box(200, 0), box(0, 100), box(0, 5)]; expect(pickNext(box(0, 0), b, "right")).toBe(0); expect(pickNext(box(0, 0), b, "down")).toBe(2); expect(pickNext(box(0, 0), b, "left")).toBe(-1); });
  it("Start y LS llegan a los menús (LS no llegaba: la favorita no se podía marcar con mando)", () => {
    const main = readFileSync(new URL("../src/game/main.ts", import.meta.url), "utf8"); expect(main).toContain("for (const b of [2, 3, 4, 5, 6, 7, 9, 10, 11]) if (edges[b]) scr.pad(b);"); expect(main).toMatch(/state === "shop" \? shop : null/);
    const html = readFileSync(new URL("../index.html", import.meta.url), "utf8"); expect(html).toMatch(/id="shop-bulk" data-navmodal/);
  });
});

it("todos los textos nuevos están en los dos idiomas y con los mismos huecos", () => {
  const keys = Object.keys(MENUS_ES).filter((k) => /^(bulk|cmp|mark)\./.test(k)); expect(keys.length).toBeGreaterThan(40);
  expect(Object.keys(MENUS_EN).filter((k) => /^(bulk|cmp|mark)\./.test(k)).sort()).toEqual([...keys].sort());
  const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(); for (const k of keys) expect(holes(MENUS_ES[k]), k).toBe(holes(MENUS_EN[k]));
});
