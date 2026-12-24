// Logros completos (carril D): todo ACHS tiene id único, ach.<id> y ach.<id>.d ES+EN con huecos
// emparejados y suministrados por achscreen ({n,m,d}), umbrales positivos monótonos y coherentes
// (from contador/Snapshot/arsenal), y ninguna clave ach.* de logro queda sin logro.
// Catálogo/evaluador puros: achievements.ts:6-36,68-81; consumidor ui/achscreen.ts:11-22.
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ACHS, CATS, FAR, GRADES, MASTERY, PRIZE, WEAPONS, addKill, check, newAch, value, type Snapshot } from "../src/game/achievements";
import { MENUS_EN, MENUS_ES } from "../src/i18n-menus";
import { getLang, hasKey, setLang, t } from "../src/i18n";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");
const IDS = ACHS.map((a) => a.id);
const zero: Snapshot = { level: 1, survival: 0, defense: 0, shaft: 0, raids: 0, campaign: 0, legends: 0, supers: 0, furniture: 0 };

describe("logros completos: catálogo", () => {
  it("20 ids únicos, 3 categorías y 3 grados declarados con texto ES+EN", () => {
    expect(IDS).toHaveLength(20);
    expect(new Set(IDS).size).toBe(20);
    expect(CATS).toEqual(["combat", "modes", "career"]);
    expect(GRADES).toEqual(["bronze", "silver", "gold"]);
    expect(PRIZE).toHaveLength(3);
    for (const a of ACHS) expect(CATS).toContain(a.cat);
    for (const c of CATS) for (const lang of ["en", "es"] as const) expect(hasKey(lang, `ach.c.${c}`), `cat ${c} ${lang}`).toBe(true);
    for (const g of GRADES) for (const lang of ["en", "es"] as const) expect(hasKey(lang, `ach.g.${g}`), `grade ${g} ${lang}`).toBe(true);
  });

  it("umbrales: 3 por logro, positivos y monótonos; from es contador, Snapshot o arsenal", () => {
    const snapKeys = ["level", "survival", "defense", "shaft", "raids", "campaign", "legends", "supers", "furniture"];
    const counters = ["kills", "heads", "far", "fists", "blast", "bosses", "cleanWaves", "hunts", "hackDepth", "credits"];
    for (const a of ACHS) {
      expect(a.goals, a.id).toHaveLength(3);
      expect(a.goals[0], a.id).toBeGreaterThan(0);
      expect(a.goals[0], a.id).toBeLessThan(a.goals[1]);
      expect(a.goals[1], a.id).toBeLessThan(a.goals[2]);
      expect(a.from === "arsenal" || snapKeys.includes(a.from) || counters.includes(a.from), `${a.id} from=${a.from}`).toBe(true);
    }
    expect(ACHS.find((a) => a.id === "arsenal")!.goals[2]).toBe(WEAPONS.length); // medido: 7 tipos (achievements.ts:14,22,69)
  });

  it("nombre y descripción ES+EN no vacíos, huecos emparejados y solo {n,m,d}; el nombre no lleva huecos", () => {
    for (const id of IDS) {
      for (const lang of ["en", "es"] as const) {
        expect(hasKey(lang, `ach.${id}`), `${id} ${lang}`).toBe(true);
        expect(hasKey(lang, `ach.${id}.d`), `${id}.d ${lang}`).toBe(true);
      }
      expect(ph(MENUS_EN[`ach.${id}`]), id).toBe("");
      expect(ph(MENUS_ES[`ach.${id}`]), id).toBe("");
      for (const p of [...MENUS_EN[`ach.${id}.d`].matchAll(/\{(\w+)\}/g)].map((x) => x[1])) expect(["n", "m", "d"], `${id}.d {${p}}`).toContain(p);
      expect(ph(MENUS_EN[`ach.${id}.d`]), `${id}.d`).toBe(ph(MENUS_ES[`ach.${id}.d`]));
      expect(MENUS_EN[`ach.${id}.d`]).toContain("{n}"); // umbral del grado que pinta achscreen.ts:12
      expect(MENUS_ES[`ach.${id}.d`]).toContain("{n}");
    }
    expect(MENUS_EN["ach.far.d"]).toContain("{d}"); // FAR=50 (achievements.ts:13)
    expect(MENUS_EN["ach.arsenal.d"]).toContain("{m}"); // MASTERY=50 (:13,69)
    expect(FAR).toBeGreaterThan(0); expect(MASTERY).toBeGreaterThan(0);
  });

  it("generales ach.* con par y huecos de sus llamadores; ninguna clave de logro sin logro (55=55)", () => {
    const GENERIC: Record<string, string> = { "ach.of": "n", "ach.claim": "c,n", "ach.paid": "c", "ach.got": "a,g", "ach.gotMore": "a,g,n", "ach.waiting": "n" };
    for (const [k, want] of Object.entries(GENERIC)) {
      expect(ph(MENUS_EN[k]), k).toBe(want);
      expect(ph(MENUS_ES[k]), k).toBe(want);
    }
    const keys = (d: Record<string, string>) => Object.keys(d).filter((k) => k.startsWith("ach.")).sort();
    expect(keys(MENUS_EN)).toEqual(keys(MENUS_ES));
    expect(keys(MENUS_EN)).toHaveLength(55);
    const GENERAL = new Set(["title", "of", "claim", "none", "full", "paid", "got", "gotMore", "waiting"]);
    for (const k of keys(MENUS_EN)) {
      const m = k.match(/^ach\.(\w+)(\.d)?$/);
      if (m && !GENERAL.has(m[1])) expect(IDS, k).toContain(m[1]);
    }
  });
});

describe("logros completos: evaluación y resolución", () => {
  it("value/check puros: contador, Snapshot, arsenal y grados monótonos", () => {
    const s = newAch();
    addKill(s, { weapon: "rifle", head: true, dist: FAR, boss: false, blast: false });
    const heads = ACHS.find((a) => a.id === "heads")!;
    expect(value(s, heads, zero)).toBe(1);
    expect(value(s, ACHS.find((a) => a.id === "level")!, { ...zero, level: 30 })).toBe(30);
    for (const w of WEAPONS) s.n[`w.${w}`] = MASTERY;
    expect(value(s, ACHS.find((a) => a.id === "arsenal")!, zero)).toBe(WEAPONS.length);
    const got = check(s, { ...zero, level: 60 });
    expect(got.map((g) => g.ach.id)).toContain("level");
    expect(got.find((g) => g.ach.id === "level")!.grade).toBe(3);
    expect(check(s, { ...zero, level: 60 })).toEqual([]); // cada grado sale una vez
  });

  it("t() resuelve nombre y descripción en ambos idiomas con los params de achscreen, sin huecos vivos", () => {
    const prev = getLang();
    for (const lang of ["en", "es"] as const) {
      setLang(lang);
      for (const a of ACHS) {
        expect(t(`ach.${a.id}`), `${a.id} ${lang}`).not.toBe(`ach.${a.id}`);
        const d = t(`ach.${a.id}.d`, { n: a.goals[1], m: MASTERY, d: FAR });
        expect(d, `${a.id}.d ${lang}`).not.toMatch(/\{\w+\}/);
        expect(d, `${a.id}.d ${lang}`).toContain(String(a.goals[1]));
      }
      expect(t("ach.far.d", { n: 75, m: MASTERY, d: FAR })).toContain(String(FAR));
      expect(t("ach.arsenal.d", { n: 4, m: MASTERY, d: FAR })).toContain(String(MASTERY));
    }
    setLang(prev);
  });

  it("barrido: patrones dinámicos ach.${id}/.d/c./g. en src/** y literales generales usados", () => {
    const corpus: string[] = [];
    const walk = (d: string) => {
      for (const e of readdirSync(join(ROOT, d), { withFileTypes: true })) {
        const p = join(d, e.name);
        if (e.isDirectory()) walk(p);
        else if (e.name.endsWith(".ts") && !p.replaceAll("\\", "/").endsWith("src/i18n-menus.ts")) corpus.push(read(p));
      }
    };
    walk("src");
    const all = corpus.join("\n");
    for (const pat of ["t(`ach.${", "t(`ach.${a.id}.d`", "t(`ach.c.${", "t(`ach.g.${"]) expect(all, pat).toContain(pat);
    for (const k of ["ach.title", "ach.of", "ach.claim", "ach.none", "ach.full", "ach.paid", "ach.got", "ach.gotMore", "ach.waiting"]) expect(all, k).toContain(`"${k}"`);
  });
});
