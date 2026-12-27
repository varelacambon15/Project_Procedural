// La línea de mira pasa por el alza propia del arma (no por encima de ella).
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

/** Lo que sobresale lo más alto del alza por encima (+) de la línea de mira (mm); negativo: se apunta por encima del alza. */
async function sobra(seed: number, t: WeaponType): Promise<number | null> {
  const s = gen.generate(seed, t, "comun"); if (s.optic || !s.parts[0].from.startsWith("pl-") || !/^(rail|iron)$/.test(s.tweaks?.long?.top ?? "")) return null; // (las de banda no llevan alza)
  const m = await new WeaponAssembler(gen, "./weapons/").assemble(s); if (m.sightX === undefined || m.sightY === null) return null;
  m.group.updateMatrixWorld(true); let top = -9; const v = new THREE.Vector3();
  for (const p of m.parts) if (["receiver", "front", "scope"].includes(p.role)) p.object.traverse((o) => { const q = o as THREE.Mesh; if (!q.isMesh) return; const P = q.geometry.attributes.position; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(q.matrixWorld); if (Math.abs(v.x - m.sightX!) < 0.012 && Math.abs(v.z - (m.sightZ ?? 0)) < 0.012) top = Math.max(top, v.y); } });
  return (top - m.sightY) * 1000;
}
describe("línea de mira", () => {
  it("en las escopetas con alza propia se apunta a través de ella: 16 armas, nunca más de 3 mm por encima", async () => {
    const r: string[] = []; let n = 0; for (let s = 1000; n < 16 && s < 1080; s++) { const q = await sobra(s, "shotgun"); if (q === null) continue; n++; if (q < -3 || q > 14) r.push(`${s} ${q.toFixed(1)}`); }
    expect(n).toBe(16); expect(r).toEqual([]);
  }, 60000);
});
