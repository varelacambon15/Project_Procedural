// Versión de lejos de las armas (las de los enemigos): una sola malla, ≤4.000 triángulos y la misma silueta.
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { WeaponGenerator } from "../src/weapons/generator";
import { ligera, TRIS_LIGERA } from "../src/weapons/ligera";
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


describe("arma ligera", () => {
  it.each([["rifle", 3], ["shotgun", 5], ["pistol", 4], ["bullpup", 2]] as [WeaponType, number][])("%s %i: una malla, ≤4.000 triángulos, misma caja", async (type, seed) => {
    const asm = new WeaponAssembler(gen, "./weapons/"), m = await asm.assemble(gen.generate(seed, type, "comun")), l = ligera(m.group);
    const mallas: THREE.Mesh[] = []; l.traverse((o) => { if ((o as THREE.Mesh).isMesh) mallas.push(o as THREE.Mesh); });
    expect(mallas.length).toBe(1);
    const p = mallas[0].geometry.attributes.position; expect(p.count / 3).toBeLessThanOrEqual(TRIS_LIGERA); expect(p.count / 3).toBeGreaterThan(800);
    for (const a of ["position", "normal", "color", "rm"]) expect(Array.from(mallas[0].geometry.attributes[a].array).every(Number.isFinite), a).toBe(true);
    m.group.updateMatrixWorld(true); const a = new THREE.Box3(), b = new THREE.Box3().setFromObject(l, true);
    m.group.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh) a.expandByObject(o, true); });
    expect(a.min.distanceTo(b.min)).toBeLessThan(0.02); expect(a.max.distanceTo(b.max)).toBeLessThan(0.02);   // (los postes de mira de menos de 12 mm se quitan)
  }, 30000);
  it("ninguna sale más gruesa ni con pinchos: 14 armas de siete tipos, ≤1 mm fuera de la caja de la original", async () => {
    for (const t of ["rifle", "shotgun", "pistol", "bullpup", "smg", "sniper", "lmg"] as WeaponType[]) for (const s of [2, 4]) {
      const m = await new WeaponAssembler(gen, "./weapons/").assemble(gen.generate(s, t, "comun")), l = ligera(m.group);
      m.group.updateMatrixWorld(true); const a = new THREE.Box3(), b = new THREE.Box3().setFromObject(l, true);
      m.group.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh) a.expandByObject(o, true); });
      expect(a.expandByScalar(0.001).containsBox(b), `${t} ${s}`).toBe(true);
    }
  }, 60000);
});
