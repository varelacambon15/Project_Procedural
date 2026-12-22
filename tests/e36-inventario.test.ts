// E36-5: el inventario «subía y bajaba solo». Dos causas: (1) cada refresco rehace #inv-body con innerHTML y los
// paneles con scroll volvían arriba; (2) la animación de entrada de los paneles (sube 10 px y aparece) se repetía en
// cada redibujo. Ahora render() conserva desplazamiento y foco (keepview.ts) y la animación solo va con .opening.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { focusKey, keepScroll, type ScrollBox } from "../src/game/ui/keepview";
const ROOT = fileURLToPath(new URL("..", import.meta.url));

/** Simula innerHTML: cada redibujo crea cajas nuevas con scrollTop 0. */
const panel = () => { let boxes: ScrollBox[] = [{ scrollTop: 0 }, { scrollTop: 0 }, { scrollTop: 0 }]; return { get: () => boxes, redraw: () => { boxes = boxes.map(() => ({ scrollTop: 0 })); } }; };

describe("E36-5: el inventario no se mueve solo al refrescar", () => {
  it("sin conservar, un refresco lo devuelve arriba (lo que pasaba): 240 → 0", () => {
    const p = panel(); p.get()[1].scrollTop = 240; p.redraw();
    expect(p.get()[1].scrollTop).toBe(0);
  });
  it("con keepScroll el desplazamiento de cada panel sigue igual: 240 → 240 y 180 → 180", () => {
    const p = panel(); p.get()[1].scrollTop = 240; p.get()[2].scrollTop = 180;
    keepScroll(p.get, p.redraw);
    expect(p.get().map((b) => b.scrollTop)).toEqual([0, 240, 180]);
  });
  it("al cambiar de pestaña (same = false) no arrastra el desplazamiento de la otra", () => {
    const p = panel(); p.get()[1].scrollTop = 240;
    keepScroll(p.get, p.redraw, false);
    expect(p.get()[1].scrollTop).toBe(0);
  });
  it("el foco se recupera por el atributo que identifica la loseta, no por el primero que tenga", () => {
    const el = { tagName: "DIV", attributes: [{ name: "class", value: "tile" }, { name: "data-rarity", value: "2" }, { name: "data-uid", value: "17" }] };
    expect(focusKey(el)).toBe('div[data-uid="17"]');
    expect(focusKey({ tagName: "BUTTON", attributes: [{ name: "data-tab", value: "armor" }] })).toBe('button[data-tab="armor"]');
    expect(focusKey({ tagName: "BUTTON", attributes: [{ name: "class", value: "btn" }] })).toBeNull();
  });
  it("render() envuelve el dibujo con keepScroll y la animación de paneles solo va al abrir", () => {
    const inv = readFileSync(join(ROOT, "src/game/ui/inventory.ts"), "utf8");
    const css = readFileSync(join(ROOT, "src/game/menus.css"), "utf8");
    expect(inv).toMatch(/keepScroll\(\(\) => \[body, \.\.\.Array\.from\(body\.querySelectorAll<HTMLElement>\("\.panel"\)\)\], \(\) => this\.draw\(\), same\)/);
    expect(inv).toMatch(/this\.el\.classList\.add\("opening"\)/);
    expect(css).toMatch(/#inventory\.opening:not\(\[hidden\]\) \.panel \{ animation: invPanel/);
    expect(css).not.toMatch(/#inventory:not\(\[hidden\]\) \.panel \{ animation: invPanel/);
  });
});
