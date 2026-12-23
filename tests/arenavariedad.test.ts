import { describe, expect, it } from "vitest";
import { ARENA_THEME_IDS, generateArena, mutateArena, type ArenaBounds, type ArenaLayout } from "../src/game/arenagen";

// Variedad de las arenas de oleadas: dos partidas del mismo tema no pueden ser el mismo mapa, y siempre se cruzan.
const B: ArenaBounds = { x0: -30, x1: 30, z0: 29, z1: 102 }, S = 1;
const W = Math.floor((B.x1 - B.x0) / S), D = Math.floor((B.z1 - B.z0) / S);
/** Celdas de 1 m ocupadas (con `pad` de margen). */
function grid(a: ArenaLayout, pad = 0): Uint8Array {
  const g = new Uint8Array(W * D), solids = [...a.covers, ...a.dressing.filter((d) => d.solid), ...(a.center ? [a.center] : [])];
  for (const c of solids) for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) if (Math.abs(B.x0 + (i + 0.5) * S - c.x) < c.w / 2 + pad && Math.abs(B.z0 + (j + 0.5) * S - c.z) < c.d / 2 + pad) g[j * W + i] = 1;
  return g;
}
/** Parecido entre dos arenas: 1 = coberturas en los mismos sitios. */
export function likeness(a: ArenaLayout, b: ArenaLayout): number {
  const bare = (x: ArenaLayout) => grid({ ...x, dressing: [] }, 0.5), p = bare(a), q = bare(b);
  let and = 0, or = 0; for (let k = 0; k < p.length; k++) { and += p[k] & q[k]; or += p[k] | q[k]; }
  return and / or;
}
const crosses = (a: ArenaLayout) => {
  const g = grid(a, 0.5), seen = new Uint8Array(W * D), q: number[] = [];
  const push = (i: number, j: number) => { const k = j * W + i; if (i >= 0 && j >= 0 && i < W && j < D && !g[k] && !seen[k]) { seen[k] = 1; q.push(k); } };
  push(W / 2, 2); for (let h = 0; h < q.length; h++) { const i = q[h] % W, j = Math.floor(q[h] / W); push(i + 1, j); push(i - 1, j); push(i, j + 1); push(i, j - 1); }
  let free = 0, got = 0; for (let k = 0; k < g.length; k++) { free += 1 - g[k]; got += seen[k]; }
  return got / free;
};
describe("arenas: variedad", () => {
  it.each(ARENA_THEME_IDS)("%s: dos partidas no comparten mapa y se llega a toda la arena", (theme) => {
    const A = Array.from({ length: 70 }, (_, s) => generateArena(100 + s, B, 22, theme));
    let sum = 0; for (let i = 1; i < A.length; i++) sum += likeness(A[i - 1], A[i]);
    if (process.env.NUM) console.log(theme, "parecido medio", (100 * sum / (A.length - 1)).toFixed(1), "% · coberturas", (A.reduce((n, a) => n + a.covers.length, 0) / A.length).toFixed(1), "· accesible mín", Math.min(...A.map(crosses)).toFixed(3));
    else expect(sum / (A.length - 1)).toBeLessThan(0.3);
    for (const a of A) { expect(a.covers.length).toBeGreaterThanOrEqual(14); expect(crosses(a)).toBeGreaterThan(0.97); let m = a; for (let k = 0; k < 3; k++) { m = mutateArena(m, B); expect(crosses(m)).toBeGreaterThan(0.97); } }
  });
  it("las coberturas de tema no se solapan entre sí ni con la pieza central", () => {
    for (const theme of ARENA_THEME_IDS) for (let s = 0; s < 40; s++) {
      const a = generateArena(500 + s, B, 22, theme), all = [...a.covers, a.center!];
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
        const p = all[i], q = all[j];
        expect(Math.abs(p.x - q.x) < (p.w + q.w) / 2 && Math.abs(p.z - q.z) < (p.d + q.d) / 2, `${theme} ${s}`).toBe(false);
      }
    }
  });
});
