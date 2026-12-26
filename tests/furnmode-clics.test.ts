// Colocación (furnmode): los botones «Guardar en almacén» y «Rejilla» se pintan en #furnhud y ahí
// debe escucharse su clic (antes el listener solo vivía en #furnbar: clic sin efecto en ratón y táctil).
// Arnés mínimo de DOM como tactil.test.ts: FurnMode montado con ganchos falsos.
import { beforeEach, describe, expect, it } from "vitest";
import * as THREE from "three";
import { t } from "../src/i18n";

type Handler = (e: never) => void;
function makeEl() {
  const classes = new Set<string>();
  const el = {
    id: "", hidden: false, innerHTML: "", style: { setProperty: () => undefined } as Record<string, unknown>,
    dataset: {} as Record<string, string>, listeners: {} as Record<string, Handler>,
    classList: { add: (c: string) => void classes.add(c), remove: (c: string) => void classes.delete(c), contains: (c: string) => classes.has(c), toggle: () => undefined },
    addEventListener(ev: string, fn: Handler) { this.listeners[ev] = fn; },
    closest: () => null,
    appendChild: () => undefined,
  };
  return el;
}
let created: ReturnType<typeof makeEl>[];
function installDom() {
  created = [];
  const g = globalThis as unknown as Record<string, unknown>;
  g.document = {
    createElement: () => { const el = makeEl(); created.push(el); return el; },
    body: { append: () => undefined, appendChild: () => undefined, classList: { add: () => undefined, remove: () => undefined, toggle: () => undefined, contains: () => false } },
    addEventListener: () => undefined,
  };
  g.addEventListener = () => undefined;
}
beforeEach(() => installDom());

const btn = (fb: string) => {
  const b = { dataset: { fb }, closest: (sel: string) => (sel === "[data-fb]" ? b : null) };
  return b;
};

async function montar() {
  const { FurnMode } = await import("../src/game/furnmode");
  const toasts: string[] = [];
  const f = new FurnMode(
    { remove: () => undefined } as never,
    { getWorldPosition: (v: THREE.Vector3) => v.set(0, 1, 0), getWorldDirection: (v: THREE.Vector3) => v.set(0, -1, 0) } as never,
    { placed: () => [], setPlaced: () => undefined, owned: () => new Set<string>(), ghost: () => null, toast: (s: string) => void toasts.push(s), save: () => undefined },
  );
  // Orden del constructor: hud, bar, retícula y botones táctiles.
  const [hud, bar] = created;
  f.start();
  return { f, hud, bar, toasts };
}

describe("colocación: botones del HUD superior (#furnhud)", () => {
  it("«Rejilla» responde al clic donde se pinta (hud) y alterna el estado visible", async () => {
    const { f, hud } = await montar();
    const antes = String(hud.innerHTML).includes(t("fs.gridOn"));
    expect(antes).toBe(true); // el arranque pinta la rejilla puesta
    hud.listeners.click({ target: btn("grid") } as never);
    expect(String(hud.innerHTML)).toContain(t("fs.gridOff")); // el clic alternó y re-pintó
    hud.listeners.click({ target: btn("grid") } as never);
    expect(String(hud.innerHTML)).toContain(t("fs.gridOn")); // y vuelve
  });
  it("«Guardar en almacén» responde al clic en el hud (mismo handler, otro elemento)", async () => {
    const { hud, toasts } = await montar();
    expect(toasts).toEqual([]);
    hud.listeners.click({ target: btn("store") } as never);
    // Sin nada apuntado, guardar avisa «no hay nada»: prueba de que el listener del hud llega a pick()
    expect(toasts).toEqual([t("fs.nothing")]);
  });
  it("la barra sigue eligiendo huecos del almacén (el handler compartido no la rompe)", async () => {
    const { f, bar } = await montar();
    const slot = { dataset: { fsel: "0" }, closest: (sel: string) => (sel === "[data-fsel]" ? slot : null) };
    bar.listeners.click({ target: slot } as never);
    expect(f.active).toBe(true); // la selección no rompe el modo (sin almacén, select no cambia nada)
  });
});
