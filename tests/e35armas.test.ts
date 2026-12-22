// E35 (armas rotas concretas): pistolas sin bloque de visor integrado (PC-10C), armas largas por código sin cañón
// pelado por cambio de era (A7 Ironjaw, «un palo») y guardamanos sin tapas de corte sueltas (AT-762 y TSF-6845N:
// mancha negra al apuntar y alzas de hasta 12 cm).
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { sinCambioEmpunadura, WeaponGenerator } from "../src/weapons/generator";
import { archesFor, archDesign } from "../src/weapons/pistolgen";
import { LONG_ARCHES, longArchDesign } from "../src/weapons/longgen";
import { gapX, glueX } from "../src/weapons/pegar";
import { sinTapasDeCorte } from "../src/weapons/assembler";
import type { Manifest } from "../src/weapons/types";

const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);

describe("E35 armas rotas", () => {
  it("pistolas: ningún diseño ni variante lleva el bloque de visor integrado (top = optic)", () => {
    const bad: string[] = [];
    let n = 0;
    for (const a of archesFor("pistol")) for (const e of a.eras) {
      if (archDesign(a.id, e).slide.top === "optic") bad.push(`arch:${a.id}/${e}`);
      for (let s = 1; s <= 25; s++) {
        const w = gen.generatePistolAt(s, a.id, e, null);
        n++;
        if (w.tweaks.pistol!.slide.top === "optic") bad.push(`${a.id}/${e}/${s}`);
        if (gen.byId.get(w.parts[0].from)!.parts.some((p) => p.role === "scope")) bad.push(`scope:${a.id}/${e}/${s}`);
      }
    }
    expect(n).toBeGreaterThan(300);
    expect(bad).toEqual([]);
  }, 240000);

  it("armas largas por código: el cambio de era nunca deja el cañón sin guardamanos", () => {
    const bad: string[] = [];
    for (const a of LONG_ARCHES) for (const e of a.eras) {
      const d = longArchDesign(a.id, e);
      if (a.d.fore.kind !== "none" && d.fore.kind === "none") bad.push(`${a.id}/${e}`);
    }
    expect(bad).toEqual([]);
    // La escopeta de caja rústica (la del «palo») lleva guardamanos de madera
    expect(longArchDesign("sbox", "rustic").fore.kind).toBe("wood");
  });

  it("bases sin empuñadura propia: la culata que llevan siempre trae una (nunca la recta del mosin)", () => {
    const bad: string[] = []; let n = 0;
    for (const t of ["sniper", "lmg", "shotgun"] as const) for (let s = 1; s <= 200; s++) {
      const w = gen.generate(s, t), base = gen.byId.get(w.parts[0].from); if (!base || !sinCambioEmpunadura(base)) continue;
      const st = w.parts.find((p) => p.role === "stock")?.from; n++;
      if (st === "x-p4-mosin" && base.id !== "x-p4-mosin") bad.push(`${t}${s} ${w.name}: ${base.id}`);
    }
    expect(n).toBeGreaterThan(20); expect(bad).toEqual([]);
  }, 300000);

  it("culata y guardamanos ajenos se pegan por la malla: 30 mm de hueco → 0 (tope 70), y lo que ya toca no se mueve", () => {
    const cube = (x: number, w: number, h = 0.04) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04)); m.position.x = x; m.updateMatrixWorld(true); return m; };
    const recv = cube(0, 0.2), stock = cube(-0.23, 0.2); // (cajón de -0,1 a 0,1; culata de -0,33 a -0,13)
    expect(gapX([stock], [recv])).toBeCloseTo(0.03, 4);
    expect(glueX(stock, recv, 1)).toBeCloseTo(0.03, 4); expect(gapX([stock], [recv])).toBe(0);
    const x = stock.position.x; expect(glueX(stock, recv, 1)).toBe(0); expect(stock.position.x).toBe(x);
    const front = cube(0.215, 0.2); expect(glueX(front, recv, -1)).toBeCloseTo(0.015, 4); expect(front.position.x).toBeCloseTo(0.199, 4);
    expect(glueX(cube(-0.4, 0.2), recv, 1)).toBe(0); // (a 20 cm: no es un hueco de montaje)
  });

  it("sinTapasDeCorte: quita la cara plana que sobresale del guardamanos y deja las tapas a ras", () => {
    // Guardamanos: caja de 20 cm × 3 cm; tapa suelta: plano en x = 0,005 que sube 5 cm por encima; tapa a ras: el final
    const caja = new THREE.BoxGeometry(0.2, 0.03, 0.03).translate(0.1, 0.015, 0);
    const suelta = new THREE.PlaneGeometry(0.03, 0.08).rotateY(Math.PI / 2).translate(0.005, 0.04, 0);
    const aRas = new THREE.PlaneGeometry(0.03, 0.03).rotateY(Math.PI / 2).translate(0.2, 0.015, 0);
    const junta = (gs: THREE.BufferGeometry[]) => {
      const pos: number[] = [], idx: number[] = [];
      for (const g of gs) { const b = pos.length / 3, p = g.attributes.position; for (let i = 0; i < p.count; i++) pos.push(p.getX(i), p.getY(i), p.getZ(i)); for (let i = 0; i < g.index!.count; i++) idx.push(b + g.index!.getX(i)); }
      const out = new THREE.BufferGeometry(); out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); out.setIndex(idx); return out;
    };
    const m = new THREE.Mesh(junta([caja, suelta, aRas]));
    expect(sinTapasDeCorte(m)).toBe(1);
    m.geometry.computeBoundingBox();
    expect(m.geometry.boundingBox!.max.y).toBeCloseTo(0.03, 4); // (antes 0,08)
    expect(m.geometry.index!.count).toBe(caja.index!.count + aRas.index!.count);
    // Sin nada que quitar, la geometría no cambia
    const limpio = new THREE.Mesh(junta([caja, aRas])), antes = limpio.geometry;
    expect(sinTapasDeCorte(limpio)).toBe(0);
    expect(limpio.geometry).toBe(antes);
  });
});
