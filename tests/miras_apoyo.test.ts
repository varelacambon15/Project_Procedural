// El punto de mira siempre tiene arma debajo, también con el cañón sustituto corto, que recorta el frente después de montarlo.
import "./cortesdom";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import * as THREE from "three";
import { expect, it, vi } from "vitest";
import { WeaponGenerator } from "../src/weapons/generator";
import { WeaponAssembler } from "../src/weapons/assembler";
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


it("ninguna mira de hierro queda en el aire", async () => {
  const gen = new WeaponGenerator(man), asm = new WeaponAssembler(gen, "./weapons/"), mal: string[] = [];
  const L = ["smg:346", "smg:354", "smg:356", "smg:8297", "rifle:452"];
  for (const t of ["smg", "rifle", "sniper", "shotgun", "lmg"]) for (let s = 151; s <= 165; s++) L.push(`${t}:${s}`);
  for (const k of L) {
    const [t, s] = k.split(":"), { group, parts } = await asm.assemble(gen.generate(+s, t as WeaponType)); group.updateMatrixWorld(true);
    for (const p of parts) if (p.role === "scope" && p.object.visible && (p.from.pack === "iron" || /^k-ironsight/.test(p.from.id))) {
      const b = new THREE.Box3().setFromObject(p.object), rc = new THREE.Raycaster(), zc = (b.min.z + b.max.z) / 2; let toca = false;
      for (const f of [0.1, 0.5, 0.9]) for (const z of [0, -0.005, 0.005]) {
        rc.set(new THREE.Vector3(b.min.x + (b.max.x - b.min.x) * f, b.max.y, zc + z), new THREE.Vector3(0, -1, 0));
        if (rc.intersectObjects(parts.filter((q) => q !== p && q.object.visible).map((q) => q.object), true).length) toca = true;
      }
      if (!toca) mal.push(`${k} ${p.from.id}`);
    }
    group.traverse((o) => (o as THREE.Mesh).geometry?.dispose?.());
  }
  expect(mal).toEqual([]);
}, 120000);
