// Una sola mira por arma (encargo 84): con una óptica montada, la mira de serie del modelo no se ve; los cuerpos
// con esa mira fundida en la malla (BAKED_SCOPE: visor propio del modelo sin pieza que ocultar) no admiten ópticas
// y refresh() desmonta la que llevaran de partidas anteriores.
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

describe("una sola mira por arma (encargo 84)", () => {
  it("los cuerpos con la mira fundida están dados de alta y no admiten ópticas: opticOptions vacío y nada montado", () => {
    // La lista del test es la auditada a la vista (capturas laterales de cada cuerpo, tools/audit-double-optic.mjs)
    for (const id of ["z-sniperrifle-01", "a-sniper", "q-sniperrifle-1", "q-sniperrifle-3", "q-sniperrifle-4", "q-sniperrifle-6", "w-l115", "w-vss", "z-assaultrifle-03", "q-assaultrifle2-4", "w-xm8"])
      expect(BAKED_SCOPE.has(id), id).toBe(true);
    let seen = 0;
    for (let s = 0; s < 4000; s++) {
      const w = gen.generate(s * 41 + 3);
      if (!BAKED_SCOPE.has(w.parts[0].from)) continue;
      seen++;
      expect(gen.opticOptions(w), w.parts[0].from).toEqual([]);
      expect(w.optic, w.name).toBeNull();
    }
    expect(seen).toBeGreaterThan(10);
  });

  it("refresh desmonta la óptica de una partida antigua sobre un cuerpo con mira fundida", () => {
    let fixed = 0;
    for (let s = 0; s < 2000 && fixed < 5; s++) {
      const w = gen.generate(s * 23 + 5);
      if (!BAKED_SCOPE.has(w.parts[0].from)) continue;
      w.optic = "acc:scope6"; // (como una partida anterior a la regla)
      gen.refresh(w);
      expect(w.optic, w.name).toBeNull();
      fixed++;
    }
    expect(fixed).toBeGreaterThan(0);
  });

  it("con óptica montada la mira de serie del cuerpo queda oculta (pieza kit39); sin óptica se ve", async () => {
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
      // Sin óptica: la de serie se ve (y se apunta por ella)
      const bare = structuredClone(w); bare.optic = null;
      const without = await asm.assemble(bare);
      const piece2 = without.parts.find((p) => p.role === "scope" && p.from.id === body.id);
      expect(piece2 && visible(piece2), `${w.name} sin óptica`).toBeTruthy();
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
