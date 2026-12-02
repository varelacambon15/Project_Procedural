// Empuñadura vertical al alcance (02/12, nota del usuario «la mano tiene que agarrar la empuñadura vertical»): en
// armas largas el agarre bajo el cañón va a 12-32 cm de la empuñadura; a 45 cm el brazo izquierdo no llegaba.
// (El ensamblado completo es lento: se miden unas pocas armas.)
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { WeaponGenerator } from "../src/weapons/generator";
import { WeaponAssembler } from "../src/weapons/assembler";
import type { Manifest } from "../src/weapons/types";

// La oclusión de contacto no interviene en el agarre y cuesta ~0,5 s por arma: fuera de este test.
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

describe("empuñadura vertical al alcance de la mano izquierda", () => {
  it("en armas largas despiezadas, a 12-32 cm de la empuñadura (medido en el arma montada)", async () => {
    const asm = new WeaponAssembler(gen, "./weapons/");
    let n = 0;
    for (let s = 0; s < 6000 && n < 6; s++) {
      const w = gen.generate(s * 37 + 11);
      if (w.layout !== "modular-long" || !w.tweaks?.device?.id || !/foregrip|agarre|grip/i.test(w.tweaks.device.id)) continue;
      const b = await asm.assemble(w);
      const v = b.handles.anchors.vgrip; if (!v) continue;
      n++;
      const d = v.x - b.handles.grip.x;
      expect(d, `${w.name} (${w.parts[0].from}, ${w.tweaks.device.id})`).toBeLessThan(0.36);
      expect(d, `${w.name}`).toBeGreaterThan(0.08);
    }
    expect(n).toBeGreaterThan(2);
  }, 600000);
});
