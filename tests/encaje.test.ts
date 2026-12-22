// Encaje entre piezas de armas distintas (22/12): embocaduras, empuñaduras pegadas, guardamontes, tapas y donantes.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { embocadura, tapaTrasera } from "../src/weapons/encaje";
import { gatillo, glueUp, sinGuarda } from "../src/weapons/pegar";
import { culataTaco, partAllowed, WeaponGenerator } from "../src/weapons/generator";
import { LONG_ARCHES, longArchDesign, longFeedX } from "../src/weapons/longgen";
import type { Manifest } from "../src/weapons/types";

/** Caja en metros: x0..x1, y0..y1 y medio ancho w. */
const caja = (x0: number, x1: number, y0: number, y1: number, w: number, n = 12) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, w * 2, n, 6, 4)); m.geometry.translate((x0 + x1) / 2, (y0 + y1) / 2, 0); const g = new THREE.Group(); g.add(m); g.updateMatrixWorld(true); return g; };
const bb = (o: THREE.Object3D) => { o.updateMatrixWorld(true); return new THREE.Box3().setFromObject(o); };

describe("encaje de piezas", () => {
  it("la embocadura cubre el escalón entre un cajón alto y un guardamanos bajo, sin salirse de ellos", () => {
    const recv = caja(-0.2, 0, 0, 0.08, 0.025), front = caja(0, 0.2, 0.02, 0.06, 0.018), e = embocadura(recv, front, 0, 1)!;
    expect(e).toBeTruthy(); const b = bb(e); expect(b.min.x).toBeGreaterThan(-0.01); expect(b.max.x).toBeLessThan(0.035); expect(b.min.y).toBeGreaterThan(-0.002); expect(b.max.y).toBeLessThan(0.082); expect(b.max.z).toBeLessThan(0.027); expect(b.max.y - b.min.y).toBeGreaterThan(0.05);
  });
  it("si las dos secciones casan no añade nada", () => expect(embocadura(caja(-0.2, 0, 0, 0.06, 0.02), caja(0, 0.2, 0, 0.06, 0.02), 0, 1)).toBeNull());
  it("la tapa cierra el cajón por detrás", () => { const t = tapaTrasera(caja(-0.1, 0.1, 0, 0.07, 0.022), -0.1)!; expect(t).toBeTruthy(); expect(Math.abs(t.x + 0.1)).toBeLessThan(0.01); });
  it("glueUp sube la empuñadura hasta tocar el cajón", () => { const recv = caja(-0.1, 0.1, 0, 0.07, 0.022), grip = caja(-0.08, -0.04, -0.1, -0.012, 0.015), d = glueUp(grip, recv); expect(d).toBeGreaterThan(0.009); expect(d).toBeLessThan(0.02); });
  it("gatillo: lo pone si no hay nada delante de la empuñadura, y no lo duplica", () => {
    const recv = caja(-0.1, 0.1, 0, 0.07, 0.022), grip = caja(-0.08, -0.04, -0.09, 0.002, 0.015), g = gatillo(recv, grip, 0.05)!; expect(g).toBeTruthy(); const b = bb(g); expect(b.max.x).toBeLessThan(0.05); expect(b.min.y).toBeGreaterThan(-0.04); expect(b.max.y).toBeGreaterThan(-0.001);
    recv.add(caja(-0.02, -0.014, -0.025, 0, 0.003)); expect(gatillo(recv, grip, 0.05)).toBeNull(); expect(gatillo(caja(-0.1, 0.1, 0, 0.07, 0.022), grip, -0.03)).toBeNull();
  });
  it("sinGuarda quita solo lo que cuelga por delante de la empuñadura", () => { const grip = caja(-0.08, -0.04, -0.09, 0, 0.015); grip.add(caja(-0.035, 0.01, -0.03, -0.027, 0.004, 2)); const n = sinGuarda(grip); expect(n).toBeGreaterThan(0); expect(sinGuarda(caja(-0.08, -0.04, -0.09, 0, 0.015))).toBe(0); });
  it("en los bullpup el cargador va detrás de la empuñadura", () => { let n = 0; for (const a of LONG_ARCHES) for (const era of a.eras) { const d = longArchDesign(a.id, era); if (d.family !== "bullpup" || d.feed.kind === "pan" || d.feed.kind === "topbox") continue; n++; expect(longFeedX(d), `${a.id}/${era}`).toBeLessThan(d.grip.x); } expect(n).toBeGreaterThan(0); });
  it("las piezas vetadas y las culatas de taco no se prestan", () => {
    const M = JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest, gen = new WeaponGenerator(M), mal: string[] = [];
    for (const t of ["rifle", "smg", "shotgun"] as const) for (let i = 1; i <= 40; i++) { const s = gen.generate(i, t); if (s.layout !== "modular-long") continue; const base = s.parts.find((p) => p.role === "receiver")!.from; for (const p of s.parts) if (p.from !== base) { if (!partAllowed(p.from, p.role)) mal.push(`${t}:${i} ${p.role} ${p.from}`); if (p.role === "stock" && culataTaco(gen.byId.get(p.from)!)) mal.push(`${t}:${i} taco ${p.from}`); } }
    expect(mal).toEqual([]);
  }, 60000);
});
