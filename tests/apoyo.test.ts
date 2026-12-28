// Nada en el aire: accesorios colgados, carrilleras y miras tocan el arma; y el eje de cada modelo de pack va en z = 0.
import "./cortesdom";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import type * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { WeaponGenerator } from "../src/weapons/generator";
import { WeaponAssembler } from "../src/weapons/assembler";
import { gapOf } from "../src/weapons/apoyo";
import type { Manifest, WeaponType } from "../src/weapons/types";

vi.mock("../src/weapons/ao", () => ({ contactAO: () => {}, contactAOAsync: async () => {} }));
const RAIZ = resolve(__dirname, ".."), fetchReal = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (/^https?:/.test(url)) return fetchReal(input as RequestInfo, init);
  return new Response(await readFile(resolve(RAIZ, "assets", url.replace(/^\.?\//, ""))), { status: 200, headers: { "content-type": "application/octet-stream" } });
}) as typeof fetch;
(globalThis as unknown as { self: unknown }).self = { ...(globalThis as object) };
const man = JSON.parse(readFileSync(resolve(RAIZ, "assets/weapons/manifest.json"), "utf8")) as Manifest;

describe("apoyo de accesorios", () => {
  it("lo colgado, las carrilleras y las miras tocan el arma (< 2 mm)", async () => {
    const gen = new WeaponGenerator(man), asm = new WeaponAssembler(gen, "./weapons/"), bad: string[] = []; let fixed = 0;
    // (las semillas que más flotaban: hasta 27 mm la mira y 9 mm la carrillera; las cinco siguientes, E37, las tres de 23/12 y las nueve del lote de bullpups y armas nuevas: al encajar mejor los
    // modelos, en las primeras ya casi no hay nada que asentar; con los remasters del 27/12, de 9 a 8)
    for (const [t, s] of [["smg", 12], ["smg", 17], ["smg", 29], ["rifle", 10], ["rifle", 20], ["rifle", 24], ["rifle", 26], ["shotgun", 5], ["shotgun", 16], ["sniper", 1], ["sniper", 21], ["sniper", 32], ["lmg", 3], ["bullpup", 4], ["rifle", 43], ["rifle", 44], ["sniper", 50], ["lmg", 43], ["smg", 46], ["rifle", 60], ["smg", 63], ["sniper", 61], ["shotgun", 48], ["shotgun", 86], ["sniper", 10], ["sniper", 14], ["sniper", 26], ["rifle", 25], ["rifle", 31], ["rifle", 38], ["smg", 59]] as [WeaponType, number][]) {
      const { group, parts } = await asm.assemble(gen.generate(s, t)); group.updateMatrixWorld(true); fixed += (group.userData.apoyo as unknown[]).length;
      const solids = parts.filter((p) => !["magazine", "scope", "accessory", "device", "charging", "trigger"].includes(p.role) && !p.from.id.startsWith("add-")).map((p) => p.object);
      const sights: THREE.Object3D[] = parts.filter((p) => p.role === "scope" && p.object.visible).map((p) => p.object);
      for (const p of parts) {
        const hang = p.role === "device"; if (!hang && p.from.id !== "add-cheek" && !(p.role === "scope" && p.object.visible)) continue;
        const g = gapOf(p.object, hang || p.role !== "scope" ? solids : [...solids, ...sights.filter((o) => o !== p.object)], hang);
        if (g !== null && g > 0.002) bad.push(`${t}${s} ${p.from.id} ${(g * 1000).toFixed(1)} mm`);
      }
    }
    expect(bad).toEqual([]); expect(fixed).toBeGreaterThan(3); // (28/12: con las miras de hierro propias hay menos que asentar: de 7 o más a 4)
  }, 120000);

  it("la boca de los modelos largos de pack está en el eje (antes, hasta 85 mm a un lado)", () => {
    const off = (man.weapons as unknown as { id: string; type: string; anchors?: { boca?: number[] }; sockets?: { muzzle?: { pos: number[] } } }[])
      .filter((w) => !/^(x-lib|k-|q-|c-)/.test(w.id) && !/pistol|revolver/.test(w.type))
      .map((w) => ({ id: w.id, z: w.anchors?.boca?.[2] ?? w.sockets?.muzzle?.pos[2] ?? 0 })).filter((w) => Math.abs(w.z) > 0.004).map((w) => w.id);
    expect(off).toEqual([]);
  });
});
