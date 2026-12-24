// La mano de disparo va a la empuñadura del gatillo: ni al cargador (sobre todo en los bullpup, que lo llevan detrás) ni
// por delante de ella (23/12: con guardamonte en la pieza o culata corta quedaba 4-13 cm por delante).
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { WeaponGenerator } from "../src/weapons/generator";
import { WeaponAssembler } from "../src/weapons/assembler";
import * as THREE from "three";
import type { Manifest, WeaponType } from "../src/weapons/types";

// La oclusión de contacto (rayos por vértice) no interviene en las manos y cuesta ~0,5 s por arma: fuera de este test.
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

const BASES: [WeaponType, string][] = [["bullpup", "x-t-vison"], ["bullpup", "x-t-armadillo"], ["bullpup", "x-t-liron"], ["bullpup", "x-tar-21"], ["bullpup", "x-k-negev-b"], ["rifle", "x-t-lince"], ["shotgun", "x-t-jabato"], ["sniper", "x-t-azor"], ["smg", "x-t-nutria"]];

describe("mano de disparo", () => {
  it("un bullpup lleva el cargador detrás de la empuñadura", () => {
    const m = JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest;
    const bad = m.weapons.filter((w) => w.type === "bullpup" && !w.excluded && w.partBounds?.grip && w.partBounds?.magazine)
      .filter((w) => { const g = w.partBounds!.grip!, c = w.partBounds!.magazine!; return (c.min[0] + c.max[0]) / 2 > (g.min[0] + g.max[0]) / 2 - 0.05; }).map((w) => w.id);
    expect(bad).toEqual([]);
  });
  it.each(BASES)("%s %s: la mano cae en el mango y no en el cargador", async (type, base) => {
    const asm = new WeaponAssembler(gen, "./weapons/");
    let w = gen.generate(1, type); for (let s = 2; s < 900 && !(w.parts[0].from === base && w.parts.some((p) => p.role === "grip")); s++) w = gen.generate(s, type);
    expect(w.parts[0].from).toBe(base);
    const m = await asm.assemble(w), h = m.handles.grip, caja = (role: string) => { const p = m.parts.find((x) => x.role === role); return p ? new THREE.Box3().setFromObject(p.object, true) : null; };
    const g = caja("grip")!, c = caja("magazine");
    expect(h.x).toBeGreaterThan(g.min.x); expect(h.x).toBeLessThan((g.min.x + g.max.x) / 2 + 0.02);
    expect(h.y).toBeGreaterThan(g.min.y); expect(h.y).toBeLessThan(g.max.y);
    if (c) expect(Math.abs(h.x - (c.min.x + c.max.x) / 2)).toBeGreaterThan((c.max.x - c.min.x) / 2);
  }, 30000);
});
