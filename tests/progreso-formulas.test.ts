// Progreso formulas (carril D): la FORMA de la curva XP declarada (progress.ts:1-2,6,15-35;
// progress.json xp/_doc) es la que cumplen las funciones reales. Heredado sin recontar: el
// balance TTK/TTD/CR-min de levelDamage y mults ya lo contrastó dificultad (E1).
import { describe, expect, it } from "vitest";
import { MAX_LEVEL, MAX_SUPER_TOKENS, PROGRESS, addXp, enemyLevel, killXp, migrateProgress, newProgress, pointsEarned, rollWeaponLevel, tokensAtLevel, waveXp, xpToNext } from "../src/game/progress";

function mulberry32(a: number) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const reach: number[] = [0, 0];
for (let l = 1; l < MAX_LEVEL; l++) reach[l + 1] = reach[l] + xpToNext(l);
function oracle(total: number): { level: number; xp: number } {
  if (total >= reach[MAX_LEVEL]) return { level: MAX_LEVEL, xp: 0 };
  let lo = 1, hi = MAX_LEVEL;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (reach[mid] <= total) lo = mid; else hi = mid - 1; }
  return { level: lo, xp: total - reach[lo] };
}

describe("progreso formulas: forma de la curva", () => {
  it("xpToNext es entero positivo y estrictamente creciente de 1 a 100, con saltos no decrecientes", () => {
    expect(MAX_LEVEL).toBe(100);
    expect(xpToNext(1)).toBe(PROGRESS.xp.base); // (1-1)^exp = 0 en progress.ts:23
    expect(xpToNext(2)).toBe(PROGRESS.xp.base + PROGRESS.xp.mult);
    let prevDiff = -Infinity;
    for (let l = 1; l <= MAX_LEVEL; l++) {
      const cur = xpToNext(l);
      expect(Number.isInteger(cur)).toBe(true);
      expect(cur).toBeGreaterThan(0);
      if (l > 1) {
        expect(cur).toBeGreaterThan(xpToNext(l - 1));
        expect(cur - xpToNext(l - 1)).toBeGreaterThanOrEqual(prevDiff);
        prevDiff = cur - xpToNext(l - 1);
      }
    }
  });

  it("ida y vuelta exacta en todo el rango: acumulado -> nivel con xp 0; un punto menos -> nivel anterior", () => {
    for (let L = 1; L <= MAX_LEVEL; L++) {
      const p = newProgress();
      expect(addXp(p, reach[L]), `L=${L}`).toBe(L - 1);
      expect([p.level, p.xp], `L=${L}`).toEqual([L, 0]);
      expect(p.superTokens).toBe(tokensAtLevel(L));
      if (L >= 2) {
        const q = newProgress();
        addXp(q, reach[L] - 1);
        expect([q.level, q.xp], `bajo L=${L}`).toEqual([L - 1, xpToNext(L - 1) - 1]);
      }
    }
  });

  it("fronteras: nivel 1 con un punto menos no sube; el umbral exacto sí", () => {
    const p = newProgress();
    expect([p.level, p.xp, p.superTokens]).toEqual([1, 0, 0]);
    expect(addXp(p, xpToNext(1) - 1)).toBe(0);
    expect([p.level, p.xp]).toEqual([1, xpToNext(1) - 1]);
    expect(addXp(p, 1)).toBe(1);
    expect([p.level, p.xp]).toEqual([2, 0]);
  });
});

describe("progreso formulas: muestras sembradas y topes", () => {
  it("2000 muestras (frescas con rebose y parciales válidas) coinciden con el oráculo acumulado", () => {
    const rnd = mulberry32(1);
    for (let i = 0; i < 2000; i++) {
      if (i % 2 === 0) {
        const total = Math.floor(rnd() * reach[MAX_LEVEL] * 1.25);
        const p = newProgress(), up = addXp(p, total), exp = oracle(total);
        expect([p.level, p.xp, up], `muestra ${i} total ${total}`).toEqual([exp.level, exp.xp, exp.level - 1]);
        expect(p.superTokens).toBe(tokensAtLevel(exp.level));
      } else {
        const l0 = 1 + Math.floor(rnd() * (MAX_LEVEL - 1));
        const r = Math.floor(rnd() * xpToNext(l0)), gain = Math.floor(rnd() * 2 * xpToNext(l0));
        const p = { level: l0, xp: r, skills: {}, superTokens: 0 };
        addXp(p, gain);
        const exp = oracle(reach[l0] + r + gain);
        expect([p.level, p.xp], `parcial ${i} L0=${l0}`).toEqual([exp.level, exp.xp]);
        expect(p.superTokens).toBe(tokensAtLevel(exp.level) - tokensAtLevel(l0));
      }
    }
  });

  it("topes: XP enorme topa en 100 con xp 0 y 20 fichas; en el máximo nada se mueve; n<=0 no mueve", () => {
    const p = newProgress();
    expect(addXp(p, 1e12)).toBe(MAX_LEVEL - 1);
    expect([p.level, p.xp, p.superTokens]).toEqual([MAX_LEVEL, 0, MAX_SUPER_TOKENS]);
    const snap = JSON.stringify(p);
    expect(addXp(p, 500)).toBe(0);
    expect(JSON.stringify(p)).toBe(snap);
    const q = newProgress(); addXp(q, 250);
    const snapQ = JSON.stringify(q);
    for (const n of [0, -1, -1e9]) expect(addXp(q, n)).toBe(0);
    expect(JSON.stringify(q)).toBe(snapQ);
  });

  it("hitos de ficha y puntos: 1 cada 5 niveles hasta 20; un punto por nivel", () => {
    expect(tokensAtLevel(1)).toBe(0);
    expect(tokensAtLevel(4)).toBe(0);
    expect(tokensAtLevel(5)).toBe(1);
    expect(tokensAtLevel(99)).toBe(MAX_SUPER_TOKENS - 1);
    expect(tokensAtLevel(100)).toBe(MAX_SUPER_TOKENS);
    expect(tokensAtLevel(101)).toBe(MAX_SUPER_TOKENS);
    for (let l = 0; l <= 200; l++) {
      const t = tokensAtLevel(l);
      expect(t).toBeGreaterThanOrEqual(0);
      expect(t).toBeLessThanOrEqual(MAX_SUPER_TOKENS);
      if (l > 0) expect(t).toBeGreaterThanOrEqual(tokensAtLevel(l - 1));
    }
    expect(pointsEarned(newProgress())).toBe(0);
    expect(pointsEarned({ level: MAX_LEVEL, xp: 0, skills: {}, superTokens: 0 })).toBe(MAX_LEVEL - 1);
  });

  it("caps de niveles derivados: armas 1..100, enemigos 1..105, migración recorta nivel y XP", () => {
    const [a, b] = PROGRESS.weapon.spread;
    for (const pl of [1, 7, 20, 99, 100]) for (let k = 0; k < 200; k++) {
      const w = rollWeaponLevel(pl, k / 200);
      expect(Number.isInteger(w)).toBe(true);
      expect(w).toBeGreaterThanOrEqual(Math.max(1, Math.min(MAX_LEVEL, pl + a)));
      expect(w).toBeLessThanOrEqual(Math.max(1, Math.min(MAX_LEVEL, pl + b)));
    }
    for (const kind of [...Object.keys(PROGRESS.enemy.offset), "desconocida"]) for (const wave of [0, 4, 5, 137, 1000]) {
      const e = enemyLevel(100, kind, wave);
      expect(e).toBeGreaterThanOrEqual(1);
      expect(e).toBeLessThanOrEqual(MAX_LEVEL + 5);
    }
    expect(migrateProgress({ level: 250, xp: -5, skills: {} }, [])).toMatchObject({ level: MAX_LEVEL, xp: 0 });
    expect(migrateProgress({ level: 0, xp: 10, skills: {} }, [])).toMatchObject({ level: 1, xp: 10 });
    expect(migrateProgress(undefined, [250]).level).toBe(MAX_LEVEL);
  });

  it("ganancias no decrecientes: killXp por nivel y waveXp por oleada (redondeo admite empates)", () => {
    for (const kind of Object.keys(PROGRESS.kill).filter((k) => k !== "perLevel"))
      for (let l = 1; l < MAX_LEVEL; l++) expect(killXp(kind, l + 1)).toBeGreaterThanOrEqual(killXp(kind, l));
    for (let n = 1; n < 50; n++) expect(waveXp(n + 1, 10)).toBeGreaterThanOrEqual(waveXp(n, 10));
  });
});
