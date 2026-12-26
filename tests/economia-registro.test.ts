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
import { setLang } from "../src/i18n";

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
  return { inv, calls, click };
}
/** Tipo de hueco extra del escaparate (ronda 0, 6 ranuras de arma): 0 granada, 1 equipamiento, 2 armadura. */
const extraKind = (seed: number, i: number) => ((Math.imul((seed * 7) | 0, 2654435761) >>> 0) + (i - 6)) % 3;
const seedWith = (i: number, kind: number) => { for (let s = 1; s < 5000; s++) if (extraKind(s, i) === kind) return s; return -1; };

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
