// La cabina del ascensor se abre dentro de la sala de combate: ni ella ni su salida pueden tener una escalera dentro.
import { describe, expect, it } from "vitest";
import { VERTICAL_STYLES, clearCabin, generateRaid, verticalRoom, type RaidBox } from "../src/game/raidgen";

const seeded = (seed: number) => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
const DIRS = { n: { x: 0, z: 1 }, s: { x: 0, z: -1 }, e: { x: 1, z: 0 }, w: { x: -1, z: 0 } } as const;
function room(seed: number, style: number, side: keyof typeof DIRS) {
  const q = { ...generateRaid(seed, { rooms: 3, difficulty: 0 }).rooms[1], covers: [] as RaidBox[] }; q.style = VERTICAL_STYLES[style]; verticalRoom(q, seeded(seed * 77), [side]); return q;
}
/** Tramo de cada pieza visto desde la cabina: `a`–`b` hacia el fondo, `q` a lo ancho. */
function spans(q: ReturnType<typeof room>, dir: { x: number; z: number }) {
  const ax = dir.x !== 0, s = ax ? dir.x : dir.z, half = (ax ? q.w : q.d) / 2;
  return q.covers.map((c) => { const m = ((ax ? c.x - q.cx : c.z - q.cz) * s) + half - 2.4, l = (ax ? c.w : c.d) / 2, w = (ax ? c.d : c.w) / 2, o = ax ? c.z - q.cz : c.x - q.cx; return { c, a: m - l, b: m + l, q0: o - w, q1: o + w }; });
}
const inWay = (p: ReturnType<typeof spans>[number], to: number) => p.c.kind !== "hazard" && p.c.kind !== "notch" && (p.c.y ?? 0) < 2.4 && p.q0 < 1.4 && p.q1 > -1.4 && p.a < to - 0.01 && p.b > -2;

describe("sitio de la cabina en la sala", () => {
  let bad0 = 0, total = 0;
  for (const side of ["n", "s", "e", "w"] as const) it(`entrada ${side}: 90 salas con 4,6 m libres delante y pasarelas que se siguen subiendo`, () => {
    // (doorsOf da el lado por el que se entra; hacia el fondo es el contrario)
    const e = DIRS[side], dir = { x: -e.x, z: -e.z };
    for (let seed = 1; seed <= 30; seed++) for (let st = 0; st < 3; st++) {
      const q = room(seed, st, side); total++; if (spans(q, dir).some((p) => inWay(p, 3.4))) bad0++;
      const blocks0 = q.covers.filter((c) => c.kind === "block" && Math.max(c.w, c.d) > 6).length, steps0 = q.covers.filter((c) => c.kind === "step").length; clearCabin(q, dir); const S = spans(q, dir);
      expect(S.filter((p) => inWay(p, p.c.kind === "step" || p.c.kind === "block" ? 4.6 : 3.4)).map((p) => p.c.kind), `semilla ${seed} estilo ${st}`).toEqual([]);
      expect(q.covers.filter((c) => c.kind === "step").length).toBe(steps0); expect(q.covers.filter((c) => c.kind === "block" && Math.max(c.w, c.d) > 6).length).toBe(blocks0);
      for (const p of S) { expect(p.b - p.a).toBeGreaterThan(0.1); if ((p.c.y ?? 0) > 0.3 && p.c.kind !== "deck") expect(S.some((d) => d !== p && Math.abs((d.c.y ?? 0) + d.c.h - p.c.y!) < 0.06 && d.a < p.b && d.b > p.a && d.q0 < p.q1 && d.q1 > p.q0), `flota ${p.c.kind} semilla ${seed} estilo ${st} ${JSON.stringify(p)} losas ${JSON.stringify(S.filter((d) => d.c.kind === "block" || d.c.kind === "deck"))}`).toBe(true); }
      // Escalera central: cada peldaño toca con el siguiente y el último con la losa
      const near = S.filter((p) => p.c.kind === "step" && p.b - p.a < 1.2 && p.q0 < 1.4 && p.q1 > -1.4 && p.a < 8).sort((x, y) => x.a - y.a);
      if (near.length > 1) { for (let i = 1; i < near.length; i++) expect(near[i].a - near[i - 1].b).toBeLessThan(0.05); const last = near[near.length - 1]; expect(S.some((d) => d.c.kind !== "step" && Math.abs(d.a - last.b) < 0.11 && d.q0 < 1.4 && d.q1 > -1.4), `semilla ${seed} estilo ${st} ${JSON.stringify(S.filter((p) => p.q0 < 1.4 && p.q1 > -1.4).map((p) => [p.c.kind, p.a, p.b, p.c.y ?? 0, p.c.h]))}`).toBe(true); }
    }
  });
  it("la prueba sirve: sin despejar, más de una de cada diez salas estorbaba", () => { expect(bad0 / total).toBeGreaterThan(0.1); });
});
