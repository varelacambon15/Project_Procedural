// Bloque D (rendimiento): el refresco por fotograma de la barra de vida no debe hacer querySelector ni reescribir
// el DOM cuando el estado no cambió. El DOM falso de cortesdom no cuenta escrituras, así que este fichero monta el
// suyo (vi.hoisted, antes de que dummies.ts cree sus texturas de lienzo) registrando cada style/classList/dataset.
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { Dummy, KINDS } from "../src/game/dummies";

type Write = { kind: "style" | "toggle" | "dataset"; el: unknown; key: string; value: string };
const dom = vi.hoisted(() => {
  const writes: { kind: "style" | "toggle" | "dataset"; el: unknown; key: string; value: string }[] = [];
  const ctx = new Proxy({}, { get: () => () => ({ data: new Uint8ClampedArray(4) }), set: () => true });
  function element(): any {
    const e: any = {
      width: 0, height: 0, hidden: false, children: [] as unknown[], className: "", textContent: "", _html: "", _byClass: null as Record<string, any> | null,
      style: new Proxy({} as Record<string, string>, {
        get: (t, k) => (typeof k === "string" && k in t ? t[k] : ""),
        set: (t, k, v) => { if (typeof k === "string") { t[k] = String(v); writes.push({ kind: "style", el: e, key: k, value: String(v) }); } return true; },
      }),
      dataset: new Proxy({} as Record<string, string>, {
        set: (t, k, v) => { if (typeof k === "string") { t[k] = String(v); writes.push({ kind: "dataset", el: e, key: k, value: String(v) }); } return true; },
        deleteProperty: (t, k) => { if (typeof k === "string") { delete t[k]; writes.push({ kind: "dataset", el: e, key: k, value: "(borrado)" }); } return true; },
      }),
      classList: null as never,
      appendChild(c: any) { e.children.push(c); c.parentElement = e; return c; },
      remove() {}, removeChild() {}, addEventListener() {}, setAttribute() {},
      querySelector(sel: string) { const m = /^\.([\w-]+)/.exec(sel); return (m && e._byClass?.[m[1]]) || element(); },
      querySelectorAll() { return [] as unknown[]; },
      getContext() { return ctx; },
    };
    e.classList = {
      set: new Set<string>(),
      contains: (c: string) => e.classList.set.has(c),
      add: (c: string) => { if (!e.classList.set.has(c)) { e.classList.set.add(c); writes.push({ kind: "toggle", el: e, key: c, value: "add" }); } },
      remove: (c: string) => { if (e.classList.set.has(c)) { e.classList.set.delete(c); writes.push({ kind: "toggle", el: e, key: c, value: "remove" }); } },
      toggle: (c: string, force?: boolean) => { const on = force === undefined ? !e.classList.set.has(c) : !!force; if (on) e.classList.set.add(c); else e.classList.set.delete(c); writes.push({ kind: "toggle", el: e, key: c, value: on ? "on" : "off" }); },
    };
    Object.defineProperty(e, "innerHTML", {
      get: () => e._html,
      set: (v: string) => { e._html = String(v); e._byClass = String(v).includes("hptrack") ? { nm: element(), lag: element(), hp: element() } : null; },
    });
    return e;
  }
  (globalThis as unknown as { document: unknown }).document = {
    createElement: () => element(),
    createElementNS: () => element(),
    getElementById: () => element(),
    documentElement: element(),
    querySelectorAll: () => [] as unknown[],
    body: { classList: { contains: () => false } },
  };
  return { writes, clear: () => { writes.length = 0; } };
});

const refresh = (d: Dummy, camera: THREE.Camera) => (d as unknown as { refrescaBarra(dt: number, c: THREE.Camera, w: number, h: number): void }).refrescaBarra(1 / 60, camera, 960, 470);

describe("refresco de la barra de vida (bloque D)", () => {
  it("dos refrescos con el mismo estado: el segundo no escribe nada en el DOM", () => {
    const d = new Dummy(KINDS.basic, "perf", new THREE.Vector3(0, 0, 0), document.createElement("div"), () => {});
    const cam = new THREE.PerspectiveCamera(75, 960 / 470, 0.1, 200);
    cam.position.set(0, 1.6, 5); cam.updateMatrixWorld(true);
    d.group.updateMatrixWorld(true);
    refresh(d, cam); // primera pasada: fija el estado del DOM
    dom.clear();
    refresh(d, cam);
    expect(dom.writes).toEqual([]);
  });

  it("el refresco no hace querySelector (fuente, patrón hud-tension)", () => {
    const src = readFileSync("src/game/dummies.ts", "utf8");
    const fn = src.slice(src.indexOf("private refrescaBarra"), src.indexOf("/** Números de daño"));
    expect(fn).not.toContain("querySelector");
  });

  it("si cambia el estado escribe lo justo y el DOM queda igual que dictan las fórmulas", () => {
    const d = new Dummy(KINDS.basic, "perf2", new THREE.Vector3(0, 0, 0), document.createElement("div"), () => {});
    const cam = new THREE.PerspectiveCamera(75, 960 / 470, 0.1, 200);
    cam.position.set(0, 1.6, 5); cam.updateMatrixWorld(true);
    d.group.updateMatrixWorld(true);
    refresh(d, cam);
    dom.clear();
    // Aliado: la clase «ally» aparece y no vuelve a escribirse si no cambia
    d.ally = true;
    refresh(d, cam);
    expect(dom.writes).toContainEqual({ kind: "toggle", el: d.bar, key: "ally", value: "on" });
    expect(d.bar.classList.contains("ally")).toBe(true);
    dom.clear();
    refresh(d, cam);
    expect(dom.writes).toEqual([]);
    // Medio de vida: ancho de .hp según su fórmula (la traza .lag ya lleva un paso de decaimiento en el mismo refresco)
    const hp = d.layers[d.layers.length - 1];
    hp.value = Math.floor(hp.max / 2);
    refresh(d, cam);
    const pctNum = Math.max(0, (hp.value / hp.max) * 100);
    const lagW = 100 + (pctNum - 100) * Math.min(1, (1 / 60) * 6); // (lagW arranca en 100 y decae dt*6 por refresco)
    expect(d.bar._byClass.hp.style.width).toBe(`${pctNum}%`);
    expect(d.bar._byClass.lag.style.width).toBe(`${Math.max(pctNum, lagW)}%`);
    // Sin combate: opacidad 0 y barra oculta. A partir de ahí solo escribe la traza .lag mientras sigue decayendo
    // (estado animado, igual que antes); ni toggles, ni dataset, ni anchos/opacidad/display repetidos.
    d.engagedT = 0;
    dom.clear();
    refresh(d, cam);
    expect(d.bar.style.opacity).toBe("0");
    expect(d.bar.style.display).toBe("none");
    dom.clear();
    refresh(d, cam);
    expect(dom.writes.every((w) => w.kind === "style" && w.key === "width" && w.el === d.bar._byClass.lag)).toBe(true);
  });

  it("relabel escribe el nombre en el nodo cacheado (prefijo y apodo)", () => {
    const d = new Dummy(KINDS.basic, "nm", new THREE.Vector3(), document.createElement("div"), () => {});
    d.prefijo = "Feroz · ";
    d.apodo = () => "El Purgador";
    d.relabel();
    expect(d.bar._byClass.nm.textContent).toBe("Feroz · El Purgador");
  });
});