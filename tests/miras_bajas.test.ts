// Miras bajas: en una pistola, el cristal a un par de dedos de la corredera y no en un poste; en las largas, sin torres. Y nada del arma asoma por el cristal.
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


it("las ópticas van pegadas al arma y la línea de mira queda limpia", async () => {
  const gen = new WeaponGenerator(man), asm = new WeaponAssembler(gen, "./weapons/"), mal: string[] = [], rc = new THREE.Raycaster();
  // [arma, altura máxima del eje sobre lo que tiene debajo (mm)] — antes: 54, 52, 43, 49, 53 / 72, 83, 59
  const L: [string, number][] = [["pistol:148", 30], ["pistol:125", 30], ["pistol:213", 30], ["pistol:37", 42], ["pistol:323", 32], ["revolver:73", 30], ["rifle:4", 56], ["rifle:28", 58], ["smg:30", 56]];
  for (const [k, max] of L) {
    const [t, s] = k.split(":"), w = gen.generate(+s, t as WeaponType), m = await asm.assemble(w); m.group.updateMatrixWorld(true);
    const O = m.parts.filter((p) => p.role === "scope" && p.object.visible && p.from.id !== "riser" && p.from.id !== "rail" && p.from.pack !== "iron" && !/ironsight/.test(p.from.id)), b = new THREE.Box3(); for (const p of O) b.expandByObject(p.object);
    const solo = m.parts.filter((p) => p.role !== "scope" && p.object.visible).map((p) => p.object); let bajo = -9, techo = -9;
    for (let x = b.min.x - 0.18; x < b.max.x + 0.1; x += 0.006) { rc.set(new THREE.Vector3(x, 0.5, 0), new THREE.Vector3(0, -1, 0)); const h = rc.intersectObjects(solo, true)[0]; if (!h) continue; techo = Math.max(techo, h.point.y); if (x > b.min.x && x < b.max.x) bajo = Math.max(bajo, h.point.y); }
    const eje = (m.sightY! - bajo) * 1000, libre = (m.sightY! - techo) * 1000; if (!O.length || eje > max || libre < 9) mal.push(`${k} ${w.optic} eje ${eje.toFixed(1)} libre ${libre.toFixed(1)}`);
    m.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose?.());
  }
  expect(mal).toEqual([]);
}, 120000);
