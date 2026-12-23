// E31: piezas ajenas integradas en el arma: el lomo del guardamanos sigue el del cajón y su ancho se parece al de la pieza original.
import "./cortesdom";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { WeaponGenerator, pieceScale } from "../src/weapons/generator";
import { WeaponAssembler, spineY } from "../src/weapons/assembler";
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
const gen = new WeaponGenerator(man);

describe("E31: piezas ajenas", () => {
  it("el lomo del guardamanos ajeno sigue el del cajón (antes, escalones de 20 a 45 mm)", async () => {
    const asm = new WeaponAssembler(gen, "./weapons/"), bad: string[] = []; let n = 0;
    // (23/12: 17 y 76, cajón fx05 con guardamanos ajeno: el 14 y el 28 llevan ya el suyo y la muestra se quedaba en 7)
    // (las que más escalón tenían, y las que la primera versión de la regla estropeaba: rifle 14, 26 y 37)
    for (const [t, s] of [["rifle", 2], ["rifle", 4], ["rifle", 14], ["rifle", 26], ["rifle", 28], ["rifle", 36], ["rifle", 37], ["rifle", 44], ["smg", 8], ["rifle", 17], ["rifle", 76]] as [WeaponType, number][]) {
      const spec = gen.generate(s, t), { group, parts } = await asm.assemble(spec); group.updateMatrixWorld(true);
      const front = parts.find((p) => p.role === "front"), recv = parts.find((p) => p.role === "receiver"); if (!front || !recv || front.from.id === recv.from.id) continue;
      n++; const [jx, jy] = recv.from.joints!.front.pos;
      // (el del cuerpo macizo o el del perfil: con un asa de transporte solo vale el primero; con dos tubos, el segundo)
      const d = [false, true].map((o) => { const a = spineY(recv.object, jx, jy, -1, o), b = spineY(front.object, jx, jy, 1, o); return a === null || b === null ? 0 : Math.abs(b - a); });
      if (Math.min(...d) > 0.015) bad.push(`${t}${s} ${d.map((q) => (q * 1000).toFixed(0)).join("/")} mm`);
    }
    expect(n).toBeGreaterThan(7); expect(bad).toEqual([]);
  }, 120000);

  it("spineY: ve las caras del revés y no cuenta un alza suelta ni un asa", () => {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.03)); box.geometry.scale(1, 1, -1); // (caras del revés)
    const alza = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.03, 0.01)); alza.position.set(0.09, 0.03, 0); box.add(alza);
    const asa = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.01, 0.01)); asa.position.y = 0.06; box.add(asa); // (con 35 mm de aire debajo)
    expect(spineY(box, 0.1, 0, -1)).toBeCloseTo(0.02, 5); expect(spineY(box, 0.3, 0, 1)).toBeNull();
  });

  it("culata y guardamanos ajenos: ancho entre ×0,65 y ×1,4 del de la pieza que sustituyen (300 armas)", () => {
    const by = new Map(man.weapons.map((w) => [w.id, w])), bad: string[] = []; let n = 0;
    for (const t of ["smg", "rifle", "shotgun", "sniper", "lmg"] as WeaponType[]) for (let s = 1; s <= 60; s++) {
      const w = gen.generate(s, t); if (w.layout !== "modular-long") continue;
      const r = by.get(w.parts.find((p) => p.role === "receiver")!.from); if (!r) continue;
      for (const role of ["stock", "front"] as const) {
        const d = by.get(w.parts.find((p) => p.role === role)?.from ?? ""), o = r.partBounds?.[role], b = d?.partBounds?.[role]; if (!d || d === r || !o || !b) continue;
        const wo = o.max[2] - o.min[2], wb = b.max[2] - b.min[2], sz = pieceScale(r, d, role, w.tweaks ?? ({ stock: 1, front: 1, grip: 1, gripAngle: 0 } as never))[2], q = (wb * sz) / wo; n++;
        if ((q < 0.65 || q > 1.4) && sz > 0.551 && sz < 1.499) bad.push(`${t}${s} ${role} ${d.id}->${r.id} ×${q.toFixed(2)}`); // (sz en su tope: ya no se deforma más)
      }
    }
    expect(n).toBeGreaterThan(100); expect(bad).toEqual([]);
  }, 120000);
});
