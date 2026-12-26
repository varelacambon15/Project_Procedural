// EconomÃ­a: el pozo diario solo se cierra si el cierre de la partida tuvo Ã©xito (res.ok) y toda compra con Ã©xito
// de la tienda anota su gasto (spent) y su historial. Mezcla aserciones de fuente (main.ts no se puede montar) y
// ejecuciÃ³n real de ShopScreen con el mismo DOM falso que tests/premio-lleno.test.ts.
import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { WeaponGenerator } from "../src/weapons/generator";
import { Inventory } from "../src/game/inventory";
import { ensureShowcase, newShopState, type ShopState } from "../src/game/shop";
import { ShopScreen } from "../src/game/ui/shop";
import type { Manifest } from "../src/weapons/types";
import { setLang, t } from "../src/i18n";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const mainSrc = readFileSync(join(ROOT, "src/game/main.ts"), "utf8");
const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);

interface FakeEl { hidden: boolean; innerHTML: string; textContent: string; style: { setProperty(): void }; dataset: Record<string, string>; classList: { toggle(): void; add(): void; remove(): void; contains(): boolean }; addEventListener(): void; querySelector(): FakeEl | null; querySelectorAll(): never[]; toggleAttribute(): void; focus(): void }
const fakeEl = (): FakeEl => ({
  hidden: false, innerHTML: "", textContent: "", style: { setProperty() {} }, dataset: {},
  classList: { toggle() {}, add() {}, remove() {}, contains() { return false; } },
  addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }, toggleAttribute() {}, focus() {},
});
let restoredDoc: unknown;
afterEach(() => { (globalThis as { document?: unknown }).document = restoredDoc; });
function installFakeDom() {
  restoredDoc = (globalThis as { document?: unknown }).document;
  const els = new Map<string, FakeEl>();
  const get = (id: string) => { if (!els.has(id)) els.set(id, fakeEl()); return els.get(id)!; };
  (globalThis as { document?: unknown }).document = { getElementById: get, activeElement: null } as unknown as Document;
}

function makeShop(st: ShopState) {
  const inv = new Inventory(); inv.credits = 10000;
  const calls = { toast: [] as string[] };
  const screen = new ShopScreen(inv, () => st, {
    close() {}, toast: (m) => { calls.toast.push(m); }, chime() {}, sold() {}, equipNow() {},
    deliver: () => ({ spec: gen.generate(1, "pistol", "rara"), where: "tray" as const }),
    deliverSpec: (spec) => ({ spec, where: "tray" as const }),
    gameTime: () => 0, playerLevel: () => 8,
  }, gen, { get: () => Promise.resolve(""), photo: () => Promise.resolve("") } as never);
  const click = (dataset: Record<string, string>) => {
    const btn = { dataset };
    const target = { closest: (sel: string) => (sel === `[data-${Object.keys(dataset)[0]}]` ? btn : null) };
    (screen as unknown as { click(e: Event): void }).click({ target } as unknown as Event);
  };
  return { inv, calls, click, screen };
}
/** Tipo de hueco extra del escaparate (ronda 0, 6 ranuras de arma): 0 granada, 1 equipamiento, 2 armadura. */
const extraKind = (seed: number, i: number) => ((Math.imul((seed * 7) | 0, 2654435761) >>> 0) + (i - 6)) % 3;
const seedWith = (i: number, kind: number) => { for (let s = 1; s < 5000; s++) if (extraKind(s, i) === kind) return s; return -1; };

describe("otras compras con creditos: anotan spent e historial (aserciones de fuente: main.ts no se monta)", () => {
  const slice = (from: string, to: string) => {
    const a = mainSrc.indexOf(from); const b = mainSrc.indexOf(to, a);
    expect(a, from).toBeGreaterThan(-1); expect(b, to).toBeGreaterThan(a);
    return mainSrc.slice(a, b);
  };

  it("hook spend del hall (bebida 15 CR / cafe 10 CR): guard antes de cobrar y anota tras cobrar", () => {
    const hook = slice("spend: (n) => {", "drink: (sec)");
    const guard = hook.indexOf("if (inv.credits < n) return false;");
    const cobra = hook.indexOf("inv.credits -= n;");
    const gasta = hook.indexOf("shopState.spent += n;");
    const rec = hook.indexOf("record(shopState, { tier: p.tier");
    expect(guard).toBeGreaterThan(-1);
    expect(cobra).toBeGreaterThan(guard);
    expect(gasta).toBeGreaterThan(cobra);
    expect(rec).toBeGreaterThan(gasta);
    expect(hook).toContain('n === 15 ? { tier: "hall:vending"');
    expect(hook).toContain('n === 10 ? { tier: "hall:coffee"');
  });

  it("mobiliario: con los guards delante, suma spent y anota historial con el precio cobrado", () => {
    const furn = slice('const b = tg.closest<HTMLElement>("[data-buyfurn]");', "// ---------- Forja digital");
    const guard = furn.indexOf("if (!f || inv.furniture.includes(f.id) || inv.credits < f.price || inv.progress.level < f.level) return;");
    const cobra = furn.indexOf("inv.credits -= f.price;");
    const gasta = furn.indexOf("shopState.spent += f.price;");
    const rec = furn.indexOf('record(shopState, { tier: `furniture:${f.id}`, rarity: "comun", name: t(`fs.n.${f.id}`), price: f.price, at: Date.now() });');
    expect(guard).toBeGreaterThan(-1);
    expect(cobra).toBeGreaterThan(guard);
    expect(gasta).toBeGreaterThan(cobra);
    expect(rec).toBeGreaterThan(cobra);
    expect(furn.match(/record\(shopState/g)).toHaveLength(1);
  });

  it("forja: forgePay no anota por si solo; cada rama con exito anota spent e historial con c.cr", () => {
    const forge = slice('$("forge").addEventListener("click"', "function closeContracts()");
    const pay = slice("function forgePay(", '$("forge").addEventListener("click"');
    expect(pay).not.toContain("record(");
    expect(pay).not.toContain("spent");
    const branches: [string, string][] = [
      ["forge:reforge", "if (old && forgePay(c))"],
      ["forge:upgrade", "if (c && forgePay(c) && upgradeRarity(it.spec))"],
      ["forge:level", "if (c && forgePay(c) && levelUp(it.spec, inv.progress.level))"],
      ["forge:craft", "if (craft && c && forgePay(c))"],
    ];
    for (const [tier, head] of branches) {
      const g = forge.indexOf(head); expect(g, tier).toBeGreaterThan(-1);
      const branch = forge.slice(g, forge.indexOf("\n", g));
      expect(branch, tier).toContain(`tier: "${tier}"`);
      expect(branch, tier).toContain("shopState.spent += c.cr");
      expect(branch, tier).toContain("price: c.cr");
      expect(branch.indexOf("record(shopState"), tier).toBeGreaterThan(branch.indexOf("forgePay(c)"));
    }
    expect(forge.match(/record\(shopState/g)).toHaveLength(4);
  });

  it("mercader: solo anota si cobro creditos (despues de guards y del cobro; nada en fallos, gratis o torre)", () => {
    const stall = slice("function buyAtStall(", "function nearInteractable()");
    const guard = stall.indexOf("if (s.sold) return;");
    const poor = stall.indexOf("if (less > 0)");
    const cobra = stall.indexOf("inv.credits -= s.price;");
    expect(guard).toBeGreaterThan(-1);
    expect(poor).toBeGreaterThan(guard);
    expect(cobra).toBeGreaterThan(poor);
    expect(stall.slice(0, guard)).not.toContain("record(");
    expect(stall.match(/record\(shopState/g)).toHaveLength(1);
    expect(stall.slice(cobra)).toContain('if (s.price > 0) { shopState.spent += s.price; record(shopState, { tier: `stall:${s.good}`, rarity, name, price: s.price, at: Date.now() }); }');
  });
});

describe("pozo diario: acabaPozo solo tras un cierre con Ã©xito", () => {
  it("torreFin comprueba res.ok antes de acabaPozo (ni intento, ni rÃ©cord, ni premio si falla)", () => {
    const at = mainSrc.indexOf("function torreFin(");
    expect(at).toBeGreaterThan(0);
    const body = mainSrc.slice(at, mainSrc.indexOf("\n  }\n", at));
    const ok = body.indexOf("if (!res.ok) return;");
    const acaba = body.indexOf("acabaPozo(challenges");
    expect(ok).toBeGreaterThan(-1);
    expect(acaba).toBeGreaterThan(ok);
    expect(body.match(/acabaPozo\(/g)).toHaveLength(1);
  });
});

describe("tienda: toda compra con Ã©xito anota spent e historial", () => {
  it("escaparate (arma): descuenta, suma spent y anota historial", () => {
    setLang("es"); installFakeDom();
    const st = newShopState(); ensureShowcase(st, 0, 7);
    const { inv, calls, click } = makeShop(st); const cr0 = inv.credits;
    click({ buyslot: "0" });
    expect(st.history).toHaveLength(1); expect(st.history[0].tier).toBe("shop:0");
    expect(inv.credits).toBe(cr0 - st.history[0].price); expect(st.spent).toBe(st.history[0].price);
  });

  it("escaparate (armadura): descuenta, suma spent y anota historial", () => {
    setLang("es"); installFakeDom();
    const st = newShopState(); ensureShowcase(st, 0, seedWith(7, 2));
    const { inv, calls, click } = makeShop(st); const cr0 = inv.credits;
    click({ buyarmor: "7" });
    expect(inv.armors).toHaveLength(1);
    expect(st.history).toHaveLength(1); expect(st.history[0].tier).toBe("shop:armor");
    expect(inv.credits).toBe(cr0 - st.history[0].price); expect(st.spent).toBe(st.history[0].price);
  });

  it("escaparate (granada): descuenta, suma spent y anota historial", () => {
    setLang("es"); installFakeDom();
    const st = newShopState(); ensureShowcase(st, 0, seedWith(6, 0));
    const { inv, calls, click } = makeShop(st); const cr0 = inv.credits;
    click({ buynade: "6" });
    expect(inv.grenades).toHaveLength(1);
    expect(st.history).toHaveLength(1); expect(st.history[0].tier).toBe("shop:grenade");
    expect(inv.credits).toBe(cr0 - st.history[0].price); expect(st.spent).toBe(st.history[0].price);
  });

  it("escaparate (equipamiento): descuenta, suma spent y anota historial", () => {
    setLang("es"); installFakeDom();
    const st = newShopState(); ensureShowcase(st, 0, seedWith(7, 1));
    const { inv, calls, click } = makeShop(st); const cr0 = inv.credits;
    click({ buygadget: "7" });
    expect(inv.gadgets).toHaveLength(1);
    expect(st.history).toHaveLength(1); expect(st.history[0].tier).toBe("shop:gadget");
    expect(inv.credits).toBe(cr0 - st.history[0].price); expect(st.spent).toBe(st.history[0].price);
  });

  it("sin crÃ©ditos suficientes no se cobra, no se anota y no se marca vendida", () => {
    setLang("es"); installFakeDom();
    const st = newShopState(); const sc = ensureShowcase(st, 0, seedWith(7, 1));
    const { inv, click } = makeShop(st); inv.credits = 0;
    click({ buygadget: "7" });
    expect(st.spent).toBe(0); expect(st.history).toHaveLength(0); expect(sc.sold[7]).not.toBe(true); expect(inv.gadgets).toHaveLength(0);
  });
});

describe("historial de la tienda: source() etiqueta los tiers de los demas sitios de compra", () => {
  const label = (tier: string) => {
    const { screen } = makeShop(newShopState());
    return (screen as unknown as { source(t: string): string }).source(tier);
  };
  it("hall:coffee y forge:craft no salen como 'Nivel 0' ni vacios, y cada tier nuevo tiene etiqueta", () => {
    setLang("es"); installFakeDom();
    const bad = t("shop.tier", { n: 0 });
    const coffee = label("hall:coffee"); const craft = label("forge:craft");
    expect(coffee).not.toBe(bad); expect(coffee).not.toBe("");
    expect(craft).not.toBe(bad); expect(craft).not.toBe("");
    expect(coffee).not.toBe(craft);
    for (const tier of ["hall:vending", "hall:coffee", "furniture:plants", "forge:reforge", "forge:upgrade", "forge:level", "forge:craft", "stall:heal", "stall:ammo", "stall:weapon"]) {
      const l = label(tier);
      expect(l, tier).not.toBe(bad); expect(l, tier).not.toBe("");
      expect(l, tier).not.toBe(tier); // (t() devuelve la clave si falta)
    }
  });
});

describe("mercader: nombre localizado en el historial (stall:heal / stall:ammo)", () => {
  it("buyAtStall usa stall.heal/stall.ammo y no la palabra cruda; ES y EN tienen texto corto", () => {
    const stall = mainSrc.slice(mainSrc.indexOf("function buyAtStall("), mainSrc.indexOf("function nearInteractable()"));
    expect(stall).toContain('name = t("stall.heal")');
    expect(stall).toContain('name = t("stall.ammo")');
    expect(stall).toContain("record(shopState, { tier: `stall:${s.good}`, rarity, name, price: s.price, at: Date.now() })");
    setLang("es");
    expect(t("stall.heal")).toBe("Botiqu\u00edn");
    expect(t("stall.ammo")).toBe("Munici\u00f3n");
    expect(t("stall.heal")).not.toBe("heal"); expect(t("stall.ammo")).not.toBe("ammo");
    setLang("en");
    expect(t("stall.heal")).toBe("Medkit");
    expect(t("stall.ammo")).toBe("Ammo");
    setLang("es");
  });
});
