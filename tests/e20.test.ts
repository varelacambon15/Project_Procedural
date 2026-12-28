// E20 (20/12): el tronco ya traía la reclasificación de los 5 tipos, el 4.º hueco de Gear (inventario y HUD) y el
// gesto de activar equipamiento (encargo 34). Este test los deja fijados: 4 huecos en la vista Equipo sin pestaña
// `equipment`, el 4.º hueco sobrevive a guardar/cargar y activar solo mueve la mano (≤ 0,45 s, vuelve al reposo).
import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Inventory } from "../src/game/inventory";
import { InventoryScreen } from "../src/game/ui/inventory";
import { GESTURE_MAX, GadgetGesture, gestureCurve, gestureParams } from "../src/game/anim";
import { makeGadget } from "../src/game/gadgets";
import { makeGrenade } from "../src/game/grenades";
import { SAVE_VERSION, parseSave } from "../src/game/save";
import { hasKey, setLang } from "../src/i18n";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

interface FakeEl {
  hidden: boolean; innerHTML: string; textContent: string; title: string;
  style: Record<string, string>; dataset: Record<string, string>;
  classList: { toggle(): void; add(): void; remove(): void; contains(): boolean };
  addEventListener(): void; querySelector(): FakeEl; querySelectorAll(): never[];
}
const fakeEl = (): FakeEl => {
  const el: FakeEl = {
    hidden: false, innerHTML: "", textContent: "", title: "", style: {}, dataset: {},
    classList: { toggle() {}, add() {}, remove() {}, contains() { return false; } },
    addEventListener() {}, querySelector() { return el; }, querySelectorAll() { return []; },
  };
  return el;
};

let restoredDoc: unknown;
function installFakeDom() {
  restoredDoc = (globalThis as { document?: unknown }).document;
  const els = new Map<string, FakeEl>();
  const get = (id: string) => { if (!els.has(id)) els.set(id, fakeEl()); return els.get(id)!; };
  (globalThis as { document?: unknown }).document = { getElementById: get } as unknown as Document;
  return get;
}
afterEach(() => { (globalThis as { document?: unknown }).document = restoredDoc; });

describe("E20: 4.º hueco de Gear", () => {
  it("la vista Equipo tiene los 4 huecos (arma 1, arma 2, granada, equipamiento) y no hay pestaña equipment", () => {
    setLang("es");
    expect([...InventoryScreen.TABS]).toEqual(["gear", "armor", "skills", "tree"]);
    for (const l of ["es", "en"] as const) {
      for (const k of ["sp.tab.gear", "sp.tab.armor", "sp.tab.skills", "sp.tab.tree", "gr.slot", "gd.slot"]) expect(hasKey(l, k), `${l}:${k}`).toBe(true);
      expect(hasKey(l, "sp.tab.equipment"), `${l}:sp.tab.equipment`).toBe(false);
    }
    const get = installFakeDom();
    const inv = new Inventory();
    const screen = new InventoryScreen(inv, { fill() {} } as never, {
      close() {}, drop() {}, rename() {}, toast() {}, changed() {}, dropNade() {},
    });
    screen.open(false);
    const empty = get("inv-body").innerHTML;
    expect((empty.match(/data-eqslot=/g) ?? []).length).toBe(2); // arma 1 y arma 2
    expect(empty).toContain("data-nadeslot");
    expect(empty).toContain("data-gadgetslot");
    for (const s of ["1", "2", "G", "E"]) expect(empty).toContain(`<span class="slotno">${s}</span>`);
    // Con granada y equipamiento puestos, cada uno ocupa su hueco (y no se duplica en la mochila)
    const g = makeGadget(7, "turret", "rara"), n = makeGrenade(9, "frag", "rara");
    inv.gadgets.push(g); inv.gadgetActive = 0; inv.grenades.push(n); inv.grenadeActive = 0;
    screen.render();
    const full = get("inv-body").innerHTML;
    expect(full).toContain(`data-gd="${g.uid}"`);
    expect(full).toContain(`data-nade="${n.uid}"`);
    expect((full.match(new RegExp(`data-gd="${g.uid}"`, "g")) ?? []).length).toBe(1);
    expect((full.match(/data-gadgetslot/g) ?? []).length).toBe(1);
  });

  it("el HUD tiene los dos huecos de la dock (granada y equipamiento) separados", () => {
    const html = readFileSync(join(ROOT, "index.html"), "utf8");
    expect(html).toMatch(/<div id="eqdock"><div id="nadehud" hidden><\/div><div id="gadgethud" hidden><\/div><\/div>/);
    const css = readFileSync(join(ROOT, "src/game/game.css"), "utf8");
    expect(css).toMatch(/#nadehud, #gadgethud \{[^}]*display: flex/);
    const main = readFileSync(join(ROOT, "src/game/main.ts"), "utf8");
    expect(main).toMatch(/const gadgetHud = \(\) => \{\s*const el = \$\("gadgethud"\), g = inv\.gadget; el\.hidden = !g;/);
    expect(main).toContain('gadgetActive: inv.gadgetActive');
    expect(main).toContain('inv.gadgetActive = inv.gadgets[d.gadgetActive ?? -1]');
  });

  it("el 4.º hueco (gadgets/gadgetActive) sobrevive a guardar y cargar", () => {
    const g = makeGadget(7, "turret", "epica"), n = makeGrenade(9, "frag", "rara");
    const raw = {
      version: SAVE_VERSION, savedAt: "", name: "4.º hueco", playSeconds: 0, credits: 0, weapons: [], active: 0, bank: [],
      shop: { spent: 0, history: [] }, settings: {}, lang: "es", pixelLevel: 64,
      grenades: [n], grenadeActive: 0, gadgets: [g], gadgetActive: 0,
    };
    const r = parseSave(JSON.stringify(raw));
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.data.gadgets).toEqual([g]);
    expect(r.data.gadgetActive).toBe(0);
    expect(r.data.grenades).toEqual([n]);
    expect(r.data.grenadeActive).toBe(0);
  });
});

describe("E20: animación de activar equipamiento (solo la mano)", () => {
  it("activar dura ≤ 0,45 s, empieza y acaba en reposo y el daño no lo corta", () => {
    const p = gestureParams("activate");
    expect(p.dur).toBeLessThanOrEqual(GESTURE_MAX);
    expect(p.dur).toBeGreaterThan(0.1);
    const a = gestureCurve("activate", 0), b = gestureCurve("activate", 1);
    for (const c of [a, b]) { expect(c.out).toBeCloseTo(0, 5); expect(c.hit).toBeCloseTo(0, 5); expect(c.grip).toBeCloseTo(0, 5); }
    let peakOut = 0, peakHit = 0;
    for (let t = 0; t <= 1; t += 0.01) { const c = gestureCurve("activate", t); peakOut = Math.max(peakOut, c.out); peakHit = Math.max(peakHit, c.hit); }
    expect(peakOut).toBeGreaterThan(0.95); expect(peakHit).toBeGreaterThan(0.95);
    const g = new GadgetGesture(); g.start("activate");
    g.update(0.1); const before = g.progress; g.hurt(80);
    expect(g.kind).toBe("activate"); expect(g.progress).toBeCloseTo(before, 5);
    let t = 0.1; while (g.active && t < 1) { g.update(1 / 60); t += 1 / 60; }
    expect(g.active).toBe(false); expect(t).toBeLessThanOrEqual(GESTURE_MAX + 1 / 60);
  });

  it("el gesto está conectado al uso del equipamiento y solo toca la pose de una mano", () => {
    const main = readFileSync(join(ROOT, "src/game/main.ts"), "utf8");
    expect(main).toContain('gun.gadgetGesture("activate")'); // gancho, teleportador y equipamiento normal
    expect(main).toContain('gun.gadgetGesture("inject", ');   // inyector (hace efecto al clavarse)
    const gun = readFileSync(join(ROOT, "src/game/gun.ts"), "utf8");
    expect(gun).toContain("private gestureHand(p: HandPose, side: 1 | -1, c: GestureCurve, kind: GestureKind): HandPose");
    expect(gun).toContain('if (kind === "activate") {');
    expect(gun).toContain("el arma y sus piezas no cambian");
    const json = JSON.parse(readFileSync(join(ROOT, "src/data/anim.json"), "utf8")) as { gadget: Record<string, { dur: number }> };
    expect(json.gadget.activate.dur).toBeLessThanOrEqual(GESTURE_MAX);
  });
});
