// Fichas AST-012 y AST-013: la mano de disparo va detrás del gatillo y el índice busca el gatillo real de cada arma.
import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { triggerFront } from "../src/game/arms";
import { WeaponGenerator } from "../src/weapons/generator";
import { WeaponAssembler } from "../src/weapons/assembler";
import type { Manifest } from "../src/weapons/types";
vi.mock("../src/weapons/ao", () => ({ contactAO: () => {}, contactAOAsync: async () => {} }));

const root = resolve(__dirname, "..");
globalThis.fetch = (async (input: RequestInfo | URL) => new Response(await readFile(resolve(root, "assets", String(input).replace(/^\.?\//, ""))))) as typeof fetch;
const ctx = new Proxy({}, { get: () => () => ({ data: new Uint8ClampedArray(4) }), set: () => true });
(globalThis as unknown as { document: unknown }).document = {
  createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }),
  createElementNS: () => ({ style: {}, setAttribute: () => {}, addEventListener: () => {} }),
};
(globalThis as unknown as { self: unknown }).self = { ...(globalThis as object) };

type T3 = [THREE.Vector3, THREE.Vector3, THREE.Vector3];
/** Bloque macizo de perfil: x0..x1, y0..y1 (m), con `w` de medio ancho. */
function bloque(x0: number, x1: number, y0: number, y1: number, w: number): T3[] {
  const p = new THREE.BoxGeometry(x1 - x0, y1 - y0, 2 * w).translate((x0 + x1) / 2, (y0 + y1) / 2, 0).toNonIndexed().attributes.position, o: T3[] = [];
  for (let i = 0; i < p.count; i += 3) o.push([0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, i + k)) as T3);
  return o;
}
/** Empuñadura con la cara delantera en x = 0, cajón encima y guardamonte de 70 mm; gatillo de 5 mm con la cara en `g`. */
const arma = (g: number, hasta = 0.008) => [...bloque(-0.04, 0, -0.08, 0.03, 0.013), ...bloque(-0.04, 0.12, 0.03, 0.06, 0.013), ...bloque(0, 0.07, 0, 0.003, 0.005), ...bloque(0.067, 0.07, 0, 0.03, 0.005), ...bloque(g - 0.005, g, hasta, 0.03, 0.003)];

describe("agarre: fichas de Astra", () => {
  it("la cara del gatillo se mide a cualquier distancia, cuelgue o llegue hasta el guardamonte", () => {
    for (const g of [0.025, 0.035, 0.048]) for (const hasta of [0.01, 0.003]) {
      const r = triggerFront(arma(g, hasta), { x: 0, y: 0.003 });
      expect(r, `${g} ${hasta}`).not.toBeNull();
      expect(Math.abs(r!.x - g), `${g} ${hasta}`).toBeLessThan(0.0035);
      expect(r!.y).toBeGreaterThan(0.005); expect(r!.y).toBeLessThan(0.03);
    }
  });
  it("sin guardamonte cerrado no se inventa un gatillo", () => {
    expect(triggerFront(bloque(-0.04, 0, -0.08, 0.03, 0.013), { x: 0, y: 0 })).toBeNull();
  });
  it("cajones con el gatillo en su extremo trasero: la mano va detrás del cajón, en la muñeca de la culata", async () => {
    const gen = new WeaponGenerator(JSON.parse(readFileSync(resolve(root, "assets/weapons/manifest.json"), "utf8")) as Manifest), asm = new WeaponAssembler(gen, "./weapons/");
    let n = 0;
    for (const [type, seed] of [["sniper", 12], ["sniper", 60], ["shotgun", 73]] as const) {
      const w = gen.generate(seed, type), a = await asm.assemble(w); a.group.updateMatrixWorld(true);
      if (w.parts.some((p) => p.role === "grip")) continue; // (la semilla cambió de receta)
      const r = new THREE.Box3().setFromObject(a.parts.find((p) => p.role === "receiver" || p.role === "body")!.object);
      expect(a.handles.grip.x, `${type}:${seed}`).toBeLessThan(r.min.x);
      expect(r.min.x - a.handles.grip.x, `${type}:${seed}`).toBeLessThan(0.09); n++;
    }
    expect(n).toBeGreaterThan(0);
  }, 60000);
});
