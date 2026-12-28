// Miras de hierro propias: diez juegos por clase, y toda arma sin óptica lleva un alza y un punto nuestros, apoyados y en línea.
import "./cortesdom";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { esHierroPropio, HIERROS, JUEGOS, levantaHierro, nombreHierro } from "../src/weapons/hierros";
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

const CLASES = ["pistol", "revolver", "smg", "rifle", "bullpup", "shotgun", "sniper", "lmg"] as const;

it("diez juegos distintos por clase, con nombre en los dos idiomas y cabeza a su altura", () => {
  expect(HIERROS.length).toBe(80);
  for (const c of CLASES) {
    const L = JUEGOS[c]; expect(L.length, c).toBe(10); expect(new Set(L.map((j) => j.alza + j.punto + (j.luz ?? "") + (j.k ?? 1))).size, c).toBeGreaterThanOrEqual(9);
    const F = new Set<string>();
    for (const h of HIERROS.filter((x) => x.types[0] === c)) {
      expect(nombreHierro(h.id, true)).toBeTruthy(); expect(nombreHierro(h.id, false)).toBeTruthy();
      const a = levantaHierro(h.rear.file, 0.004)!, p = levantaHierro(h.front.file, 0.004)!, bp = new THREE.Box3().setFromObject(p), ba = new THREE.Box3().setFromObject(a);
      expect(bp.min.y, h.id).toBeGreaterThan(-0.003); expect(ba.min.y, h.id).toBeGreaterThan(-0.003); expect(bp.max.y, h.id).toBeGreaterThan(h.rear.h + 0.0035);
      // (nada tapa el hueco del alza en la línea)
      const rc = new THREE.Raycaster(new THREE.Vector3(-0.2, h.rear.h + 0.004 + 0.0002, 0), new THREE.Vector3(1, 0, 0)); a.updateMatrixWorld(true);
      expect(rc.intersectObject(a, true).length, `${h.id} tapada`).toBe(0);
      F.add([ba, bp].map((q) => q.getSize(new THREE.Vector3()).toArray().map((v) => v.toFixed(4))).join() + h.id.replace(/^h-[a-z]+-/, ""));
    }
    expect(F.size).toBe(10);
  }
});

describe("montadas", () => {
  for (const c of CLASES) it(c, async () => {
    const gen = new WeaponGenerator(man), asm = new WeaponAssembler(gen, "./weapons/"), mal: string[] = [], N = +(process.env.MIRAS_N ?? 14); let n = 0; const juegos = new Set<string>();
    for (let s = 1; s < 400 && n < N; s++) {
      const spec = gen.generate(s * 7, c); if (spec.optic) continue; n++;
      const m = await asm.assemble(spec); m.group.updateMatrixWorld(true); const k = `${c}:${s * 7} ${spec.layout} ${spec.parts[0].from}`;
      const vis = m.parts.filter((p) => p.role === "scope" && p.object.visible && !["rail", "riser"].includes(p.from.id)), mias = vis.filter((p) => p.from.pack === "iron" && esHierroPropio(p.from.id));
      if (mias.length !== 2 || vis.length !== 2) { mal.push(`${k}: ${vis.map((p) => p.from.id)}`); continue; }
      juegos.add(mias[0].from.id); const [a, p] = mias, H = HIERROS.find((h) => `iron:${h.id}` === a.from.id)!, ba = new THREE.Box3().setFromObject(a.object), bp = new THREE.Box3().setFromObject(p.object);
      if (bp.min.x < ba.min.x + 0.03) mal.push(`${k}: juntas`);
      const y = m.sightY; if (y === undefined) { mal.push(`${k}: sin línea`); continue; }
      // apoyadas: algo del arma a menos de 3 mm por debajo del pie
      for (const [q, bx] of [["alza", ba], ["punto", bp]] as const) { const rc = new THREE.Raycaster(), z = (bx.min.z + bx.max.z) / 2, resto = m.parts.filter((r) => !mias.includes(r) && r.object.visible).map((r) => r.object); let d = Infinity; for (const f of [0.2, 0.5, 0.8]) for (const dz of [0, 0.005, -0.005]) { rc.set(new THREE.Vector3(bx.min.x + (bx.max.x - bx.min.x) * f, bx.min.y + 0.02, z + dz), new THREE.Vector3(0, -1, 0)); const h = rc.intersectObjects(resto, true)[0]; if (h) d = Math.min(d, Math.max(0, bx.min.y - h.point.y)); } if (d > 0.004) mal.push(`${k}: ${q} en el aire ${(d * 1000).toFixed(1)}`); }
      if (process.env.MIRAS_N) console.log(k, H.id, "línea", (y * 1000).toFixed(1), "alza", ((y - ba.min.y) * 1000).toFixed(1), "punto", ((y - bp.min.y) * 1000).toFixed(1), "radio", ((bp.min.x - ba.min.x) * 1000).toFixed(0));
      m.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose?.());
    }
    expect(mal).toEqual([]); expect(juegos.size, "variedad").toBeGreaterThan(3);
  }, 120000);
});
