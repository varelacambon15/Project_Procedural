// Premio pagado con el inventario lleno (20 ranuras: 2 equipadas + 18 de mochila): escaparate y cápsulas de arma de la
// tienda no cobran ni marcan consumido si no cabe el arma; la cadena semanal tampoco se cobra. Aviso ui.packFull.
import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { WeaponGenerator } from "../src/weapons/generator";
import { makeItem, Inventory } from "../src/game/inventory";
import { ensureShowcase, newShopState, type ShopState } from "../src/game/shop";
import { ShopScreen } from "../src/game/ui/shop";
import type { Manifest } from "../src/weapons/types";
import { hasKey, setLang } from "../src/i18n";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);

interface FakeEl { hidden: boolean; innerHTML: string; textContent: string; style: Record<string, string>; dataset: Record<string, string>; classList: { toggle(): void; add(): void; remove(): void; contains(): boolean }; addEventListener(): void; querySelector(): FakeEl | null; querySelectorAll(): never[]; toggleAttribute(): void }
const fakeEl = (): FakeEl => {
  const el: FakeEl = {
    hidden: false, innerHTML: "", textContent: "", style: {}, dataset: {},
    classList: { toggle() {}, add() {}, remove() {}, contains() { return false; } },
    addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }, toggleAttribute() {},
  };
  return el;
};
let restoredDoc: unknown;
afterEach(() => { (globalThis as { document?: unknown }).document = restoredDoc; });
function installFakeDom() {
  restoredDoc = (globalThis as { document?: unknown }).document;
  const els = new Map<string, FakeEl>();
  const get = (id: string) => { if (!els.has(id)) els.set(id, fakeEl()); return els.get(id)!; };
  (globalThis as { document?: unknown }).document = { getElementById: get, activeElement: null } as unknown as Document;
}

function fullInv() {
  const inv = new Inventory(); inv.credits = 10000;
  for (let i = 0; i < 2; i++) inv.equip[i] = makeItem({ stats: { cargador: 1 } } as never);
  for (let i = 0; i < inv.pack.length; i++) inv.pack[i] = makeItem({ stats: { cargador: 1 } } as never);
  return inv;
}

function makeShop(inv: Inventory, st: ShopState) {
  const calls = { toast: [] as string[], deliver: 0, deliverSpec: 0 };
  const screen = new ShopScreen(inv, () => st, {
    close() {}, toast: (m) => { calls.toast.push(m); }, chime() {}, sold() {}, equipNow() {},
    deliver: () => { calls.deliver++; return { spec: {} as never, where: "tray" as const }; },
    deliverSpec: () => { calls.deliverSpec++; return { spec: {} as never, where: "tray" as const }; },
    gameTime: () => 0, playerLevel: () => 1,
  }, gen, { get: () => Promise.resolve(""), photo: () => Promise.resolve("") } as never);
  const click = (dataset: Record<string, string>) => {
    const btn = { dataset };
    const target = { closest: (sel: string) => (sel === `[data-${Object.keys(dataset)[0]}]` ? btn : null) };
    (screen as unknown as { click(e: Event): void }).click({ target } as unknown as Event);
  };
  return { screen, calls, click };
}

describe("premio pagado con el inventario lleno", () => {
  it("existe la clave de aviso ui.packFull en ES y EN", () => {
    expect(hasKey("es", "ui.packFull")).toBe(true);
    expect(hasKey("en", "ui.packFull")).toBe(true);
  });

  it("escaparate: con las 20 ranuras llenas no cobra, no marca vendida ni entrega a bandeja", () => {
    setLang("es"); installFakeDom();
    const inv = fullInv(), st = newShopState(); const sc = ensureShowcase(st, 0, 5);
    const cr0 = inv.credits, { calls, click } = makeShop(inv, st);
    click({ buyslot: "0" });
    expect(calls.toast).toHaveLength(1); expect(calls.toast[0]).not.toBe("");
    expect(inv.credits).toBe(cr0);
    expect(sc.sold.every((x) => !x)).toBe(true);
    expect(calls.deliverSpec).toBe(0); expect(st.history).toHaveLength(0);
  });

  it("cápsula de arma: gratis o de pago, llena no cobra, no gasta la gratis ni toca garantía", () => {
    setLang("es"); installFakeDom();
    const inv = fullInv(), st = newShopState(); ensureShowcase(st, 0, 5); st.pity = 2; st.pityElite = 1;
    const cr0 = inv.credits, { calls, click } = makeShop(inv, st);
    click({ crate: "common" });
    expect(st.freeUsed).toBe(false);
    click({ crate: "advanced" });
    expect(st.pity).toBe(2); expect(st.pityElite).toBe(1);
    expect(inv.credits).toBe(cr0); expect(st.spent).toBe(0); expect(st.history).toHaveLength(0);
    expect(calls.deliver).toBe(0); expect(calls.toast).toHaveLength(2);
  });

  it("con un hueco libre (equipo o mochila) el inventario no está lleno", () => {
    const inv = fullInv(); expect(inv.full).toBe(true);
    inv.pack[inv.pack.length - 1] = null; expect(inv.full).toBe(false);
    const inv2 = fullInv(); inv2.equip[1] = null; expect(inv2.full).toBe(false);
  });

  it("mercader: con inventario lleno no cobra fragmentos ni deja el arma en pickup caducable", () => {
    const main = readFileSync(join(ROOT, "src/game/main.ts"), "utf8");
    const at = main.indexOf("function buyAtStall(");
    expect(at).toBeGreaterThan(0);
    const body = main.slice(at, main.indexOf("\n  }", at));
    const guard = body.indexOf('if (s.good === "weapon" && inv.full)');
    expect(guard).toBeGreaterThan(0);
    expect(body.slice(guard, guard + 100)).toMatch(/toast\(t\("ui\.packFull"\)\); return;/);
    expect(guard).toBeLessThan(body.indexOf("if (!torre.paga(p))"));
    expect(guard).toBeLessThan(body.indexOf("inv.credits -= s.price"));
    expect(body.indexOf("stow(it)")).toBeGreaterThan(guard);
  });

  it("torre: la tienda del puesto no compra arma/caja con todo lleno; el premio de sala va al almacén sin caducar", () => {
    const main = readFileSync(join(ROOT, "src/game/main.ts"), "utf8");
    const at = main.indexOf("function torreCompra(");
    expect(at).toBeGreaterThan(0);
    const body = main.slice(at, main.indexOf("\n  }", at));
    const guard = body.indexOf('if (inv.full && (a.id === "arma" || a.id === "caja"))');
    expect(guard).toBeGreaterThan(0);
    expect(body.slice(guard, guard + 100)).toMatch(/toast\(t\("ui\.packFull"\)\); return;/);
    expect(guard).toBeLessThan(body.indexOf("torre.compra(a)"));
    const da = main.indexOf("function torreDaSala(");
    const daBody = main.slice(da, main.indexOf("\n  }", da));
    expect(daBody).toMatch(/if \(p\.t === "arma"\) \{ const it = makeItem\(rollWeapon\(p\.r\)\); if \(inv\.full\) stowLoot\(inv, it\); else stow\(it\);/);
  });

  it("cadena semanal: comprueba inv.full antes de claimWeek/cobrar", () => {
    const main = readFileSync(join(ROOT, "src/game/main.ts"), "utf8");
    const at = main.indexOf('tg.closest("[data-chweek]")');
    expect(at).toBeGreaterThan(0);
    const branch = main.slice(at, main.indexOf("\n", at));
    expect(branch).toMatch(/if \(chainDone\(challenges\) && !challenges\.weekPaid && inv\.full\) \{ toast\(t\("ui\.packFull"\)\); openContracts\(\); return; \} if \(claimWeek\(challenges\)\)/);
  });
});
