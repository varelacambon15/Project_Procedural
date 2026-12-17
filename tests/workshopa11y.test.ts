// Accesibilidad y teclado del taller: Tab libre, filas de ranura operables con Enter/Espacio, foco recuperado tras
// render(), nombres accesibles en swatches, avisos con aria-live y sin código muerto de confirmar/cancelar.
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { WorkshopScreen, focusDescriptor } from "../src/game/ui/workshop";
import { ModelView, prefersReducedMotion } from "../src/game/ui/common";

type AnyWs = { key(code: string): boolean; refocus(sel: string): void; el: { querySelector(q: string): unknown } };
const proto = WorkshopScreen.prototype as unknown as AnyWs;
const g = globalThis as unknown as { document?: unknown };
const prevDoc = g.document;
afterEach(() => { if (prevDoc === undefined) delete g.document; else g.document = prevDoc; });

/** Elemento mínimo para key(): closest() responde a [data-zone] / [data-detach] y el clic de la ranura anota la activación. */
const el = (zone: { dataset: { zone: string }; click(): void } | null, detach: unknown) => ({
  closest: (sel: string) => (sel === "[data-zone]" ? zone : sel === "[data-detach]" ? detach : null),
});

describe("taller: teclado de ranuras y Tab", () => {
  it("Tab ya no se anula en el taller (el navegador mueve el foco)", () => {
    expect(proto.key("Tab")).toBe(false);
  });

  it("Enter y Espacio activan una fila de ranura enfocada; dentro de Desmontar no se entrometen", () => {
    let zoneClicks = 0;
    const zone = { dataset: { zone: "optic" }, click: () => { zoneClicks++; } };
    const detach = { dataset: { detach: "optic" } };
    g.document = { activeElement: el(zone, null) };
    expect(proto.key("Enter")).toBe(true);
    expect(proto.key("Space")).toBe(true);
    expect(zoneClicks).toBe(2);
    // Con el foco en el botón Desmontar (dentro de la fila), el clic nativo del botón sigue su curso
    g.document = { activeElement: el(zone, detach) };
    expect(proto.key("Enter")).toBe(false);
    expect(proto.key("Space")).toBe(false);
    expect(zoneClicks).toBe(2);
    // Sin ninguna ranura enfocada, Enter/Espacio no se interceptan
    g.document = { activeElement: el(null, null) };
    expect(proto.key("Enter")).toBe(false);
    expect(proto.key("Space")).toBe(false);
  });
});

describe("taller: foco tras render()", () => {
  it("focusDescriptor identifica el control por sus atributos estables", () => {
    const fake = (dataset: Record<string, string>) => ({ dataset } as unknown as HTMLElement);
    expect(focusDescriptor(fake({ acc: "12" }))).toBe('[data-acc="12"]');
    expect(focusDescriptor(fake({ zone: "muzzle" }))).toBe('[data-zone="muzzle"]');
    expect(focusDescriptor(fake({ act: "bsort" }))).toBe('[data-act="bsort"]');
    expect(focusDescriptor(fake({ loApply: "0" }))).toBe('[data-lo-apply="0"]');
    expect(focusDescriptor(fake({ holdat: "1" }))).toBe('[data-holdat="1"]');
    expect(focusDescriptor(fake({}))).toBeNull();
    expect(focusDescriptor(null)).toBeNull();
  });

  it("refocus devuelve el foco al mismo control si sigue existiendo", () => {
    const calls: string[] = [];
    const target = { disabled: false, focus: () => { calls.push("target"); } };
    g.document = { activeElement: null };
    const ws = Object.create(proto) as AnyWs;
    ws.el = { querySelector: (q: string) => (q === '[data-acc="7"]' ? target : null) };
    ws.refocus('[data-acc="7"]');
    expect(calls).toEqual(["target"]);
  });

  it("si el control desaparece o queda deshabilitado, el foco pasa a una pieza útil del taller (no a body)", () => {
    const calls: string[] = [];
    const fallback = { disabled: false, focus: () => { calls.push("fallback"); } };
    g.document = { activeElement: null };
    const ws = Object.create(proto) as AnyWs;
    ws.el = { querySelector: (q: string) => (q === "#ws-side .bankitem.fit:not([disabled])" ? fallback : null) };
    ws.refocus('[data-acc="7"]');
    expect(calls).toEqual(["fallback"]);
    const disabled = { disabled: true, focus: () => { calls.push("disabled"); } };
    ws.el = { querySelector: (q: string) => (q === '[data-acc="8"]' ? disabled : q === "#ws-side .bankitem.fit:not([disabled])" ? fallback : null) };
    ws.refocus('[data-acc="8"]');
    expect(calls).toEqual(["fallback", "fallback"]);
  });
});

describe("taller: marcado accesible y sin código muerto", () => {
  const src = readFileSync("src/game/ui/workshop.ts", "utf8");
  const html = readFileSync("index.html", "utf8");

  it("filas de ranura con role=button y motivo de desmontaje deshabilitado visible", () => {
    expect(src).toContain('role="button" data-zone=');
    expect(src).toContain('const detWhy = det && !det.ok ? t(det.reason!) : "";');
    expect(src).toContain('${detWhy ? `<span class="why">${detWhy}</span>` : ""}');
    expect(src).toMatch(/data-detach="\$\{k\}" \$\{det!\.ok \? "" : "disabled"\}/);
  });

  it("swatches de acabado con nombre accesible y avisos con aria-live en taller y toast", () => {
    expect(src).toMatch(/class="swatch[^`]*title="\$\{paintName\(pt\)\}" aria-label="\$\{paintName\(pt\)\}"/);
    expect(src).toContain('id="ws-why" aria-live="polite"');
    expect(html).toContain('id="toast" role="status" aria-live="polite"');
  });

  it("código muerto de confirmar/cancelar y antes/después retirado (autocommit con deshacer)", () => {
    for (const dead of ["showBefore", 'data-act="ab"', 'data-act="confirm"', 'data-act="cancel"', 'action("ab")', 'action("confirm")', 'code === "Tab"']) {
      expect(src).not.toContain(dead);
    }
    expect(src).toContain("private stage(");
    expect(src).not.toContain("private commit(");
  });
});

describe("taller: movimiento reducido y contraste", () => {
  const css = readFileSync("src/game/menus.css", "utf8");
  const g2 = globalThis as unknown as { matchMedia?: unknown };
  const prevMM = g2.matchMedia;
  afterEach(() => { if (prevMM === undefined) delete g2.matchMedia; else g2.matchMedia = prevMM; });

  it("con prefers-reduced-motion el visor no gira automáticamente; sin él sí (por defecto)", () => {
    g2.matchMedia = (q: string) => ({ matches: q.includes("prefers-reduced-motion"), media: q });
    expect(prefersReducedMotion()).toBe(true);
    expect(new ModelView({} as never).autoSpin).toBe(false);
    g2.matchMedia = () => ({ matches: false, media: "" });
    expect(prefersReducedMotion()).toBe(false);
    expect(new ModelView({} as never).autoSpin).toBe(true);
    delete g2.matchMedia;
    expect(prefersReducedMotion()).toBe(false); // en un entorno sin matchMedia no se rompe
  });

  it("el CSS atenúa transiciones y quita giro/hover animado con reduced-motion", () => {
    const block = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(block).toContain("animation: none");
    expect(block).toContain(".slotbtn, .bankitem, .chip, .btn, .swatch");
    expect(block).toContain("transition: none");
    expect(block).toContain("transform: none");
  });

  it("sin opacidades bajas en las piezas no aptas/deshabilitadas del taller y textos legibles (≥13px)", () => {
    for (const bad of [/\.zone\.off\s*\{[^}]*opacity:\s*0\.[0-8]/, /\.slotbtn\.off\s*\{[^}]*opacity:\s*0\.[0-8]/, /\.bankitem\.nofit\s*\{[^}]*opacity:\s*0\.[0-8]/]) {
      expect(css).not.toMatch(bad);
    }
    expect(css).toMatch(/\.chip:disabled\s*\{[^}]*opacity:\s*0\.8\d/);
    expect(css).toMatch(/\.bankitem \.tn\s*\{[^}]*font-size:\s*13px/);
    expect(css).toMatch(/\.bankitem \.ak\s*\{[^}]*font-size:\s*13px/);
    expect(css).toMatch(/\.why\s*\{[^}]*font-size:\s*13px/);
    expect(css).toMatch(/\.tune \.tunefx\s*\{[^}]*font-size:\s*13px/);
  });
});
