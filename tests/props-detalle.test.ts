// Atrezo rehecho (props/detail.ts) y herrajes de cobertura (props/covergear.ts): presupuesto de triángulos, huella y saliente.
import "./fakedom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { PROP_DEFS, PROP_KINDS } from "../src/game/props/catalog";
import { DETAIL } from "../src/game/props/detail";
import { propGroup } from "../src/game/props/mesh";
import { partsByRole } from "../src/game/props/shapes";
import { COVER_OUT, COVER_STYLE, coverGear } from "../src/game/props/covergear";
import { generateRaid, RAID_THEMES } from "../src/game/raidgen";

const measure = (m: Map<unknown, THREE.BufferGeometry>) => {
  let tris = 0; const b = new THREE.Box3();
  for (const g of m.values()) { tris += g.attributes.position.count / 3; g.computeBoundingBox(); b.union(g.boundingBox!); }
  return { tris, b };
};

describe("atrezo detallado", () => {
  it("cada objeto, en sus dos variantes, cabe en 3.000 triángulos y no tiene coordenadas rotas", () => {
    for (const id of PROP_KINDS) for (const parts of [PROP_DEFS[id].parts, PROP_DEFS[id].alt!]) {
      const { tris, b } = measure(partsByRole(parts, () => 1));
      expect(tris, id).toBeLessThanOrEqual(3000); expect(Number.isFinite(b.min.x + b.max.y + b.max.z), id).toBe(true);
    }
  });
  it("los rehechos no se salen de su huella más de 6 cm ni se hunden en el suelo", () => {
    const bad: string[] = [];
    for (const id of Object.keys(DETAIL) as (keyof typeof DETAIL)[]) DETAIL[id]!.parts && [DETAIL[id]!.parts, DETAIL[id]!.alt].forEach((parts, v) => {
      const { b } = measure(partsByRole(parts, () => 1)), d = PROP_DEFS[id];
      const over = Math.max(b.max.x - d.w / 2, -b.min.x - d.w / 2, b.max.z - d.d / 2, -b.min.z - d.d / 2);
      // (el extintor volcado mide 70 cm en una huella de 35: ya sobresalía 32 cm antes de rehacerlo; ahora, menos)
      if (over > (id === "extinguisher" && v === 1 ? 0.2 : 0.06)) bad.push(`${id}:${v} se sale ${over.toFixed(2)} m`); if (b.min.y < -0.03) bad.push(`${id}:${v} hundido ${b.min.y.toFixed(2)}`); if (b.max.y > d.h + 0.25) bad.push(`${id}:${v} alto ${b.max.y.toFixed(2)} > ${d.h}`);
    });
    expect(bad).toEqual([]);
  });
  it("los materiales del atrezo van marcados como compartidos (los temas no los retocan de una partida a otra)", () => {
    propGroup([{ id: "server", variant: 0, x: 0, z: 0, rot: 0 }, { id: "plant", variant: 1, x: 0, z: 0, rot: 0 }] as never).traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) expect((m.material as THREE.Material).userData.shared).toBe(true); });
  });
  it("los herrajes de cobertura sobresalen 5 cm como mucho y no pasan de 3.000 triángulos", () => {
    let n = 0;
    for (const t of RAID_THEMES) { const st = COVER_STYLE[t.id]; if (!st) continue; for (let s = 1; s <= 4; s++) for (const room of generateRaid(s, { rooms: 7, difficulty: 1, theme: t.id }).rooms) for (const c of room.covers) {
      if (c.kind !== "crate" && c.kind !== "barrier") continue; n++;
      const { tris, b } = measure(partsByRole(coverGear(st[c.kind], c.w, c.h, c.d, c.x + c.z), () => 1));
      expect(tris, `${t.id} ${c.kind} ${c.w.toFixed(1)}x${c.h.toFixed(1)}x${c.d.toFixed(1)}`).toBeLessThanOrEqual(3000);
      expect(Math.max(b.max.x - c.w / 2, b.max.z - c.d / 2, -b.min.x - c.w / 2, -b.min.z - c.d / 2)).toBeLessThanOrEqual(COVER_OUT + 0.011); expect(b.max.y).toBeLessThanOrEqual(c.h + 0.045);
    } }
    expect(n).toBeGreaterThan(200);
  });
});
