// Modificadores textos (carril D): el catálogo WAVE_MODIFIERS (wavemods.ts:6-13) declara cada
// modificador una vez; su nombre (wm.<id>) y descripción (wm.d.<id>) existen ES+EN, la descripción
// dice el efecto declarado y wm.start recibe {m,d} de sus llamadores. La lógica de oleadas (waves)
// es del carril B: aquí solo catálogo declarado ↔ textos ↔ consumidor.
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { WAVE_MODIFIERS, type WaveModifier } from "../src/game/wavemods";
import { DAILY_MODS } from "../src/game/challenges";
import { getLang, hasKey, setLang, t } from "../src/i18n";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");
const IDS: WaveModifier[] = ["fast", "tough", "swarm", "noregen", "lethal"];

function dicts() {
  const i18n = read("src/i18n.ts");
  const block = (from: string, to: string) => i18n.slice(i18n.indexOf(from), i18n.indexOf(to, i18n.indexOf(from)));
  const dict = (b: string) => new Map([...b.matchAll(/"(wm\.[\w.]+)": "([^"]*)"/g)].map((x) => [x[1], x[2]]));
  return { EN: dict(block("const en: Dict", "const es: Dict")), ES: dict(block("const es: Dict", "Object.assign(en, MENUS_EN)")) };
}

describe("modificadores textos: catálogo declarado", () => {
  it("el tipo y la tabla discrepan en nada: 5 ids únicos, efectos válidos y recompensa mayor", () => {
    const typeLine = read("src/game/wavemods.ts").split(/\r?\n/)[5]; // wavemods.ts:6
    expect([...typeLine.matchAll(/"(\w+)"/g)].map((x) => x[1])).toEqual(IDS);
    expect(Object.keys(WAVE_MODIFIERS)).toEqual(IDS);
    expect(new Set(DAILY_MODS)).toEqual(new Set(IDS)); // challenges.ts:11 reparte el mismo catálogo
    for (const id of IDS) {
      const e = WAVE_MODIFIERS[id];
      expect(e.speed, id).toBeGreaterThan(0);
      expect(e.hp, id).toBeGreaterThan(0);
      expect(e.dmg, id).toBeGreaterThan(0);
      expect(Number.isInteger(e.extraSmall), id).toBe(true);
      expect(e.extraSmall, id).toBeGreaterThanOrEqual(0);
      expect(e.reward, id).toBeGreaterThan(1); // wavemods.ts:4 «más recompensa», y así lo dice wm.d.*
    }
  });

  it("el cálculo de oleadas lee la tabla declarada (waves.ts, solo lectura)", () => {
    const waves = read("src/game/waves.ts");
    for (const needle of ["WAVE_MODIFIERS[this.mod]", "M.hp", "M.speed", "M.dmg", "WAVE_MODIFIERS[this.mod].reward"])
      expect(waves, needle).toContain(needle);
    expect(read("src/game/campaign.ts")).toContain("in WAVE_MODIFIERS"); // valida el mod en datos (:92)
    expect(read("src/game/raidmissions.ts")).toContain("WAVE_MODIFIERS[m].reward");
  });
});

describe("modificadores textos: textos ES+EN", () => {
  it("familia wm.*: 11 claves por idioma (5 nombres + 5 descripciones + wm.start), sin huérfanas", () => {
    const { EN, ES } = dicts();
    expect([...EN.keys()].sort()).toEqual([...ES.keys()].sort());
    expect(EN.size).toBe(11);
    for (const id of IDS) {
      expect(EN.has(`wm.${id}`), `wm.${id} EN`).toBe(true);
      expect(ES.has(`wm.${id}`), `wm.${id} ES`).toBe(true);
      expect(EN.has(`wm.d.${id}`), `wm.d.${id} EN`).toBe(true);
      expect(ES.has(`wm.d.${id}`), `wm.d.${id} ES`).toBe(true);
    }
    for (const k of EN.keys()) {
      const m = k.match(/^wm\.(?:d\.)?(\w+)$/);
      if (k !== "wm.start") expect(m && IDS.includes(m[1] as WaveModifier), k).toBeTruthy(); // clave sin modificador: ninguna
      expect(EN.get(k)!.trim(), k).toBeTruthy();
      expect(ph(EN.get(k)!), k).toBe(ph(ES.get(k)!));
    }
    expect(ph(EN.get("wm.start")!)).toBe("d,m"); // params de main.ts:1790,2224,2572
    expect(ph(ES.get("wm.start")!)).toBe("d,m");
    for (const id of IDS) { // nombre y descripción se llaman sin params: sin huecos vivos
      expect(ph(EN.get(`wm.${id}`)!), id).toBe("");
      expect(ph(EN.get(`wm.d.${id}`)!), id).toBe("");
    }
  });

  it("la descripción dice el efecto declarado en wavemods.ts:8-12, en ambos idiomas", () => {
    const prev = getLang();
    const pct = (v: number) => Math.round((v - 1) * 100);
    for (const lang of ["en", "es"] as const) {
      setLang(lang);
      for (const id of IDS) {
        expect(hasKey(lang, `wm.${id}`), `${id} ${lang}`).toBe(true);
        expect(t(`wm.${id}`), `${id} ${lang}`).not.toBe(`wm.${id}`);
        expect(t(`wm.d.${id}`), `wm.d.${id} ${lang}`).toMatch(/more reward|más recompensa/);
      }
      expect(t("wm.d.fast")).toMatch(new RegExp(`${pct(WAVE_MODIFIERS.fast.speed)}\\s?%`));
      expect(t("wm.d.tough")).toMatch(new RegExp(`${pct(WAVE_MODIFIERS.tough.hp)}\\s?%`));
      expect(t("wm.d.lethal")).toMatch(new RegExp(`${pct(WAVE_MODIFIERS.lethal.dmg)}\\s?%`));
      expect(t("wm.d.swarm")).toMatch(new RegExp(`\\b${WAVE_MODIFIERS.swarm.extraSmall}\\b`));
      expect(t("wm.d.noregen")).toMatch(/regener/);
      const start = t("wm.start", { m: t("wm.fast"), d: t("wm.d.fast") });
      expect(start).toContain(t("wm.fast"));
      expect(start).toContain(t("wm.d.fast"));
      expect(start).not.toMatch(/\{m\}|\{d\}/);
    }
    setLang(prev);
  });

  it("consumidores citados en main.ts (solo lectura): nombre, descripción y caso noregen", () => {
    const main = read("src/game/main.ts");
    for (const needle of ['t("wm.start"', "t(`wm.${mod}`)", "t(`wm.d.${mod}`)", "t(`wm.${d.mod}`)", "t(`wm.${daily.mod}`)", "t(`wm.${waves.mod}`)", "t(`wm.${mobs.mod}`)", 'mod === "noregen"'])
      expect(main, needle).toContain(needle);
  });

  it("barrido src/**: todo literal wm.* fuera de i18n resuelve y el patrón dinámico existe", () => {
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
    for (const m of all.matchAll(/"(wm\.[\w.]+)"/g)) expect(hasKey("en", m[1]) || hasKey("es", m[1]), m[1]).toBe(true);
    expect(/wm\.\$\{/.test(all)).toBe(true); // t(`wm.${mod}`) y t(`wm.d.${mod}`) en main.ts
  });
});
