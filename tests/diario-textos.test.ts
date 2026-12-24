// Diario textos (carril D): umbrales de racha (streaks.ts:10,20-26), reto diario y cadena semanal
// (challenges.ts:10-16,42-61) declarados una vez; sus etiquetas ch.*/streak.reached existen ES+EN
// con los huecos que suministra cada llamador. Heredado sin recontar: recompensas-textos.
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { STREAK_TIERS, STREAK_WINDOW, StreakTracker } from "../src/game/streaks";
import { DAILY_MODS, DAILY_WEAPONS, WEEK_CHAIN, WEEK_PRIZE, chainDone, chainEvent, claimWeek, dailyChallenge, dailyCredits, dailyScore, finishDaily, refreshChallenges } from "../src/game/challenges";
import { RARITIES } from "../src/weapons/generator";
import { getLang, hasKey, setLang, t } from "../src/i18n";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");
const HOLES: Record<string, string> = {
  "ch.dailyTitle": "", "ch.dailyDesc": "m,w", "ch.firstPrize": "", "ch.triesDone": "b,n", "ch.play": "",
  "ch.go": "m,w", "ch.paid": "c,s", "ch.record": "s", "ch.done": "b,s",
  "ch.weekTitle": "", "ch.weekPrize": "c", "ch.weekClaim": "c", "ch.weekPaid": "c,n",
  "ch.stageDone": "n,of", "ch.weekDone": "", "ch.step.wave": "n", "ch.step.shaft": "n", "ch.step.raid": "",
  "streak.reached": "c,n",
};

describe("diario textos: datos declarados = cantidades cobradas", () => {
  it("racha: 5 umbrales crecientes en bajas y créditos; el tracker paga el umbral declarado", () => {
    expect(STREAK_WINDOW).toBeGreaterThan(0);
    expect(STREAK_TIERS).toHaveLength(5);
    for (let i = 1; i < STREAK_TIERS.length; i++) {
      expect(STREAK_TIERS[i].n).toBeGreaterThan(STREAK_TIERS[i - 1].n);
      expect(STREAK_TIERS[i].credits).toBeGreaterThan(STREAK_TIERS[i - 1].credits);
    }
    const tr = new StreakTracker();
    let last = null as ReturnType<StreakTracker["kill"]>;
    for (let i = 0; i < 5; i++) last = tr.kill(i);
    expect(last).toEqual({ n: 5, credits: 25 }); // primer umbral, modo survival ×1
    for (let i = 5; i < 10; i++) last = tr.kill(i);
    expect(last).toEqual({ n: 10, credits: 60 });
    const trD = new StreakTracker(); // defensa ×1,2 (streaks.ts:29)
    for (let i = 0; i < 5; i++) last = trD.kill(i, "defense");
    expect(last).toEqual({ n: 5, credits: 30 });
    const trW = new StreakTracker(); // la ventana manda: tras más de 4 s la racha vuelve a cero
    trW.kill(0); trW.kill(10);
    expect(trW.count).toBe(1);
    expect(trW.toNext).toBe(4);
  });

  it("diario: determinista por fecha, dentro de los catálogos; puntos y primer pago usan la fórmula declarada", () => {
    expect(dailyChallenge("2026-01-05")).toEqual(dailyChallenge("2026-01-05"));
    const weapons = new Set<string>(), mods = new Set<string>();
    for (let d = 1; d <= 60; d++) {
      const day = `2026-01-${String(d).padStart(2, "0")}`;
      const c = dailyChallenge(day);
      expect(DAILY_WEAPONS, c.weapon).toContain(c.weapon);
      expect(DAILY_MODS, c.mod).toContain(c.mod);
      weapons.add(c.weapon); mods.add(c.mod);
    }
    expect(weapons.size).toBeGreaterThan(1);
    expect(mods.size).toBeGreaterThan(1);
    expect(dailyScore(3, 25)).toBe(325); // oleada ×100 + bajas (challenges.ts:42)
    expect(dailyScore(-1, -5)).toBe(0);
    expect(dailyCredits(0)).toBe(80);
    expect(dailyCredits(10)).toBe(380);
    expect(dailyCredits(100)).toBe(700); // tope (challenges.ts:44)
    const s = refreshChallenges(null, new Date(2026, 0, 5));
    const r = finishDaily(s, 2, 10);
    expect(r).toEqual({ score: 210, record: true, credits: 140 });
    expect(finishDaily(s, 2, 10).credits).toBe(0); // solo el primer intento cobra (challenges.ts:50)
  });

  it("cadena semanal: 3 etapas en orden con su goal, premio único y reinicio al cambiar de semana", () => {
    expect(WEEK_CHAIN.map((c) => [c.kind, c.goal])).toEqual([["wave", 8], ["shaft", 10], ["raid", 1]]);
    expect(WEEK_PRIZE.credits).toBe(500);
    expect(RARITIES.map((r) => r.id)).toContain(WEEK_PRIZE.rarity);
    const s = refreshChallenges(null, new Date(2026, 0, 5));
    expect(chainEvent(s, "wave", 7)).toBe(false); // bajo el goal no avanza
    expect(chainEvent(s, "shaft", 10)).toBe(false); // fuera de orden tampoco
    expect(chainEvent(s, "wave", 8)).toBe(true);
    expect(chainEvent(s, "shaft", 10)).toBe(true);
    expect(chainEvent(s, "raid", 1)).toBe(true);
    expect(chainDone(s)).toBe(true);
    expect(claimWeek(s)).toBe(true);
    expect(claimWeek(s)).toBe(false); // una sola vez (challenges.ts:61)
    const next = refreshChallenges(s, new Date(2026, 0, 12)); // otra semana: todo a cero
    expect(next.stage).toBe(0);
    expect(next.weekPaid).toBe(false);
    expect(next.tries).toBe(0);
  });
});

describe("diario textos: textos ES+EN", () => {
  it("las 19 etiquetas existen en ambos idiomas con los huecos exactos del llamador y ninguna sobra", () => {
    const i18n = read("src/i18n.ts");
    const block = (from: string, to: string) => i18n.slice(i18n.indexOf(from), i18n.indexOf(to, i18n.indexOf(from)));
    const dict = (b: string) => new Map([...b.matchAll(/"((?:ch|streak)\.[\w.]+)": "([^"]*)"/g)].map((x) => [x[1], x[2]]));
    const EN = dict(block("const en: Dict", "const es: Dict")), ES = dict(block("const es: Dict", "Object.assign(en, MENUS_EN)"));
    expect(new Set([...EN.keys(), ...ES.keys()])).toEqual(new Set(Object.keys(HOLES)));
    for (const [k, want] of Object.entries(HOLES)) {
      expect(EN.get(k)?.trim(), `${k} EN`).toBeTruthy();
      expect(ES.get(k)?.trim(), `${k} ES`).toBeTruthy();
      expect(ph(EN.get(k)!), k).toBe(want);
      expect(ph(ES.get(k)!), k).toBe(want);
    }
  });

  it("t() pinta con los params reales: goals de la cadena, premio semanal y umbral de racha", () => {
    const prev = getLang();
    for (const lang of ["en", "es"] as const) {
      setLang(lang);
      for (const k of Object.keys(HOLES)) expect(hasKey(lang, k), `${k} ${lang}`).toBe(true);
      expect(t("ch.dailyDesc", { w: "WPN", m: "MOD" })).toContain("WPN");
      expect(t("ch.dailyDesc", { w: "WPN", m: "MOD" })).toContain("MOD");
      expect(t("ch.step.wave", { n: WEEK_CHAIN[0].goal })).toContain(String(WEEK_CHAIN[0].goal));
      expect(t("ch.step.shaft", { n: WEEK_CHAIN[1].goal })).toContain(String(WEEK_CHAIN[1].goal));
      expect(t("ch.weekPrize", { c: WEEK_PRIZE.credits })).toContain(String(WEEK_PRIZE.credits));
      expect(t("ch.weekPaid", { c: WEEK_PRIZE.credits, n: "EPICA" })).toContain("EPICA");
      expect(t("ch.stageDone", { n: 2, of: 3 })).toContain("2");
      const tier = STREAK_TIERS[2];
      const reached = t("streak.reached", { n: tier.n, c: tier.credits });
      expect(reached).toContain(String(tier.n));
      expect(reached).toContain(String(tier.credits));
      expect(reached).not.toMatch(/\{(n|c)\}/);
      expect(t("ch.paid", { s: 1234, c: 140, b: 1234 })).toContain("140");
    }
    setLang(prev);
  });

  it("consumidores citados en main.ts (solo lectura): etiquetas, cadena y pagos de racha/diario", () => {
    const main = read("src/game/main.ts");
    for (const needle of ['"ch.dailyTitle"', '"ch.dailyDesc"', '"ch.firstPrize"', '"ch.triesDone"', '"ch.play"', '"ch.go"', '"ch.paid"', '"ch.record"', '"ch.done"', '"ch.weekTitle"', '"ch.weekPrize"', '"ch.weekClaim"', '"ch.weekPaid"', '"ch.stageDone"', '"ch.weekDone"', '"streak.reached"', "ch.step.${c.kind}", "finishDaily(", "chainEvent(challenges", "claimWeek(challenges"])
      expect(main, needle).toContain(needle);
  });

  it("barrido src/**: todo literal ch.*/streak.* fuera de i18n resuelve y el patrón de etapas existe", () => {
    const corpus: string[] = [];
    const walk = (d: string) => {
      for (const e of readdirSync(join(ROOT, d), { withFileTypes: true })) {
        const p = join(d, e.name).replaceAll("\\", "/");
        if (e.isDirectory()) walk(p);
        else if (e.name.endsWith(".ts") && p !== "src/i18n.ts" && p !== "src/i18n-menus.ts") corpus.push(read(p));
      }
    };
    walk("src");
    const all = corpus.join("\n");
    for (const m of all.matchAll(/"(ch\.[\w.]+|streak\.[\w.]+)"/g)) expect(hasKey("en", m[1]) || hasKey("es", m[1]), m[1]).toBe(true);
    expect(all).toContain("ch.step.${c.kind}");
  });
});
