import { describe, expect, it } from "vitest";
import { CORRIDOR_KINDS, corridorKinds, planCorridors } from "../src/game/corridorplan";
import { generateRaid } from "../src/game/raidgen";
import { raidRunOptions, rollRaid } from "../src/game/raidmissions";

// «Que no parezca siempre el mismo pasillo»: 200 incursiones como las que da el juego.
const MAPS = Array.from({ length: 200 }, (_, i) => generateRaid(i + 1, raidRunOptions(rollRaid(i + 1))));
describe("formas de los pasillos", () => {
  it("salen todas las formas y ninguna pasa de una cuarta parte", () => {
    const n: Record<string, number> = {}; let all = 0;
    for (const m of MAPS) for (const legs of planCorridors(m)) for (const l of legs) { n[l.kind] = (n[l.kind] ?? 0) + 1; all++; }
    for (const k of CORRIDOR_KINDS) { expect(n[k] ?? 0, k).toBeGreaterThan(all * 0.04); expect(n[k], k).toBeLessThan(all * 0.25); }
  });
  it("dos pasillos seguidos casi nunca son iguales (antes, el 63 %)", () => {
    let same = 0, pairs = 0;
    for (const m of MAPS) { const k = corridorKinds(m), main = m.rooms.filter((r) => r.kind !== "loot"); let prev = ""; for (let i = 1; i < main.length; i++) { const c = k[m.corridors.findIndex((x) => x.a === main[i - 1].i && x.b === main[i].i)]; if (prev) { pairs++; if (c === prev) same++; } prev = c; } }
    expect(same / pairs).toBeLessThan(0.05);
  });
  it("deja siempre un paso de 1,2 m y es igual para la misma semilla", () => {
    for (const m of MAPS.slice(0, 80)) {
      expect(JSON.stringify(planCorridors(generateRaid(m.seed, raidRunOptions(rollRaid(m.seed)))))).toBe(JSON.stringify(planCorridors(m)));
      m.corridors.forEach((c, ci) => { for (const l of planCorridors(m)[ci]) {
        const solid = l.pieces.filter((p) => p.solid && p.m !== "step");
        for (const p of solid) { // corte transversal en el centro de cada pieza
          const half = (l.m && Math.abs(p.u - l.mc) < l.m / 2 ? l.W2 : c.width) / 2, cuts = solid.filter((q) => Math.abs(q.u - p.u) < q.lu / 2 + 0.35).map((q) => [q.v - q.lv / 2, q.v + q.lv / 2]).sort((a, b) => a[0] - b[0]);
          let at = -half, gap = 0; for (const [a, b] of cuts) { gap = Math.max(gap, a - at); at = Math.max(at, b); } gap = Math.max(gap, half - at);
          expect(gap, `${m.seed} ${l.kind}`).toBeGreaterThan(1.2);
        }
      } });
    }
  });
});
