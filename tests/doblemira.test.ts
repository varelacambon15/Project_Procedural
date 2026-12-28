// Una sola mira por arma (encargos 84 y 86): con una óptica montada, la mira de serie del modelo no se ve; desde
// el 86 los cuerpos con mira de serie usan las versiones sin mira de raw/sin_miras (BAKED_SCOPE vacía), vuelven a
// admitir ópticas y, sin óptica, montan nuestras miras de hierro. refresh() conserva la óptica de partidas antiguas.
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { WeaponGenerator, BAKED_SCOPE } from "../src/weapons/generator";
import { WeaponAssembler } from "../src/weapons/assembler";
import type { Manifest } from "../src/weapons/types";

// La oclusión de contacto no interviene en las miras y cuesta ~0,5 s por arma: fuera de este test.
vi.mock("../src/weapons/ao", () => ({ contactAO: () => {}, contactAOAsync: async () => {} }));

const root = resolve(__dirname, "..");
/** El ensamblador carga los .glb con `fetch` y dibuja mapas de rugosidad con canvas: en Node se sirven del disco. */
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (/^https?:/.test(url)) return realFetch(input as RequestInfo, init);
  const buf = await readFile(resolve(root, "assets", url.replace(/^\.?\//, "")));
  return new Response(buf, { status: 200, headers: { "content-type": "application/octet-stream" } });
}) as typeof fetch;
const ctx = new Proxy({}, { get: () => () => ({ data: new Uint8ClampedArray(4) }), set: () => true });
(globalThis as unknown as { document: unknown }).document = {
  createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }),
  createElementNS: () => ({ style: {}, setAttribute: () => {}, addEventListener: () => {} }),
};
(globalThis as unknown as { self: unknown }).self = { ...(globalThis as object) };

const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);

/** La lista del encargo 84: cuerpos que hoy llevan su versión sin mira de raw/sin_miras. */
const ANTIGUAS = new Set(["z-sniperrifle-01", "a-sniper", "q-sniperrifle-1", "q-sniperrifle-3", "q-sniperrifle-4", "q-sniperrifle-6", "w-l115", "w-vss", "z-assaultrifle-03", "q-assaultrifle2-4", "w-xm8"]);

describe("una sola mira por arma (encargos 84 y 86)", () => {
  it("los cuerpos con mira de serie usan su versión sin mira (sin_miras) y vuelven a admitir ópticas", () => {
    // Encargo 86: BAKED_SCOPE queda vacía (las miras fundidas se quitaron en raw/sin_miras); los cuerpos de la
    // lista del 84 admiten ópticas de nuevo y, montada una, refresh ya no la desmonta.
    for (const id of ["z-sniperrifle-01", "a-sniper", "q-sniperrifle-1", "q-sniperrifle-3", "q-sniperrifle-4", "q-sniperrifle-6", "w-l115", "w-vss", "z-assaultrifle-03", "q-assaultrifle2-4", "w-xm8"])
      expect(BAKED_SCOPE.has(id), id).toBe(false);
    let seen = 0;
    for (let s = 0; s < 4000; s++) {
      const w = gen.generate(s * 41 + 3);
      if (!ANTIGUAS.has(w.parts[0].from)) continue;
      seen++;
      expect(gen.opticOptions(w).length, w.parts[0].from).toBeGreaterThan(0);
      // Con una óptica montada (como una partida antigua), refresh la conserva: el cuerpo ya no tiene mira de serie
      const conOptica = structuredClone(w);
      conOptica.optic = gen.opticOptions(conOptica)[0];
      const refrescada = gen.refresh(conOptica);
      expect(refrescada.optic, w.parts[0].from).not.toBeNull();
    }
    expect(seen).toBeGreaterThan(10);
  });

  it("sin óptica, los cuerpos antes bloqueados montan miras de hierro (o línea de mira propia si el modelo es tan bajo-poly que el barrido no encuentra raíl)", async () => {
    const asm = new WeaponAssembler(gen, "./weapons/");
    let ok = 0;
    for (let s = 0; s < 4000 && ok < 3; s++) {
      const w = gen.generate(s * 61 + 5);
      if (!ANTIGUAS.has(w.parts[0].from) || w.optic || w.layout === "kit") continue;
      const built = await asm.assemble(w);
      const irons = built.parts.filter((p) => p.role === "scope" && p.from.pack === "iron");
      // Con hierros montados o, como en el resto de cuerpos low-poly (q-assaultrifle-2…), apuntando por el lomo
      expect(irons.length > 0 || built.sightY != null, `${w.name} (${w.parts[0].from})`).toBe(true);
      ok++;
    }
    expect(ok).toBeGreaterThan(0);
  }, 300000);

  it("con óptica montada la mira de serie del cuerpo queda oculta (pieza kit39); sin óptica también, y lleva las nuestras", async () => {
    const asm = new WeaponAssembler(gen, "./weapons/");
    const visible = (p: { object: { visible: boolean; traverse: (f: (c: { isMesh?: boolean; visible: boolean }) => void) => void } }) => {
      let n = 0;
      p.object.traverse((c) => { if (c.isMesh && c.visible) n++; });
      return n > 0 && p.object.visible !== false;
    };
    let kit = 0;
    for (let s = 0; s < 4000 && kit < 3; s++) {
      const w = gen.generate(s * 13 + 2);
      const body = gen.byId.get(w.parts[0].from);
      if (body?.pack !== "kit39" || !body.parts.some((p) => p.role === "scope") || !w.optic) continue;
      // Montada: la pieza de serie del cuerpo existe pero está oculta
      const withOptic = await asm.assemble(w);
      const piece = withOptic.parts.find((p) => p.role === "scope" && p.from.id === body.id);
      if (!piece) continue;
      kit++;
      expect(piece.object.visible, `${w.name} con ${w.optic}`).toBe(false);
      // Sin óptica: tampoco se ve (28/12, petición del usuario): toda arma lleva uno de nuestros juegos de miras (hierros.ts)
      const bare = structuredClone(w); bare.optic = null;
      const without = await asm.assemble(bare);
      const piece2 = without.parts.find((p) => p.role === "scope" && p.from.id === body.id);
      expect(!!(piece2 && visible(piece2)), `${w.name} sin óptica`).toBe(false);
      expect(without.parts.filter((p) => p.role === "scope" && p.from.pack === "iron" && visible(p)).length, `${w.name} sin óptica`).toBe(2);
    }
    expect(kit).toBeGreaterThan(0);
  }, 300000);

  it("ningún arma ensamblada muestra a la vez una óptica montada y la mira de serie de su cuerpo", async () => {
    const asm = new WeaponAssembler(gen, "./weapons/");
    let checked = 0, withOptic = 0;
    for (let s = 0; s < 400; s++) {
      const w = gen.generate(s * 29 + 7);
      let a;
      try { a = await asm.assemble(w); } catch { continue; }
      checked++;
      if (!w.optic) continue;
      withOptic++;
      const own = a.parts.filter((p) => p.role === "scope" && p.from.id === w.parts[0].from);
      const shown = own.filter((p) => { let n = 0; p.object.traverse((c) => { if ((c as { isMesh?: boolean }).isMesh && c.visible) n++; }); return n > 0 && p.object.visible !== false; });
      expect(shown, `${w.name} (${w.parts[0].from}) con ${w.optic}`).toEqual([]);
    }
    expect(checked).toBeGreaterThan(200);
    expect(withOptic).toBeGreaterThan(20);
  }, 900000);
});
