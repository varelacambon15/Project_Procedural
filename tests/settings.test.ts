// Ajustes guardados: «Reducir destellos» (12/12) se añadió con la fusión de DEFAULTS, así que un guardado antiguo
// (sin la clave) debe cargar con el ajuste activado y uno que lo tenga en false debe respetarlo.
import { afterEach, describe, expect, it, vi } from "vitest";

const KEY = "pp.settings";

/** localStorage mínimo en memoria (los tests corren en Node, sin almacenamiento del navegador). */
function fakeStorage(seed: string | null) {
  let v = seed;
  return {
    getItem: (k: string) => (k === KEY ? v : null),
    setItem: (k: string, nv: string) => { if (k === KEY) v = nv; },
    removeItem: (k: string) => { if (k === KEY) v = null; },
    clear: () => { v = null; },
    key: () => null,
    get length() { return v === null ? 0 : 1; },
  };
}

/** Evalúa `settings.ts` desde cero con ese guardado delante (el módulo lee localStorage al importarse). */
async function loadWith(seed: string | null) {
  Object.assign(globalThis, { localStorage: fakeStorage(seed) });
  vi.resetModules();
  return (await import("../src/game/settings")).settings;
}

afterEach(() => {
  delete (globalThis as { localStorage?: unknown }).localStorage;
  vi.resetModules();
});

describe("ajustes guardados sin «Reducir destellos»", () => {
  it("un guardado antiguo sin la clave reduceFlash carga con el valor por defecto: activado", async () => {
    const s = await loadWith(JSON.stringify({ sensitivity: 1.4, fov: 90, mapV: 2 }));
    expect(s.reduceFlash).toBe(true);
    expect(s.sensitivity).toBe(1.4); // el resto del guardado se conserva tal cual
    expect(s.fov).toBe(90);
  });

  it("un guardado con reduceFlash en false lo respeta", async () => {
    const s = await loadWith(JSON.stringify({ sensitivity: 1, mapV: 2, reduceFlash: false }));
    expect(s.reduceFlash).toBe(false);
  });

  it("el mapa de sala (E08) viene activado por defecto y respeta el radar si se apaga", async () => {
    const old = await loadWith(JSON.stringify({ sensitivity: 1, mapV: 2 }));
    expect(old.minimap).toBe(true);
    const off = await loadWith(JSON.stringify({ sensitivity: 1, mapV: 2, minimap: false }));
    expect(off.minimap).toBe(false);
  });
});
