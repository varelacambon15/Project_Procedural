// Usos hall (carril D): cada prompt hb.use.* tiene ES+EN con huecos emparejados y manejador real;
// furniture se intercepta en main (fs.use/openFurniture) antes que la rama genérica de hallprops.
// Declaraciones: HallPropId hallprops.ts:19, interact() :466-478, prompt() :479, main.ts:3299,3337.
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { MENUS_EN, MENUS_ES } from "../src/i18n-menus";
import { getLang, hasKey, setLang, t } from "../src/i18n";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const hp = read("src/game/hallprops.ts"), hl = hp.split(/\r?\n/);
const main = read("src/game/main.ts");
const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");
const IDS = [...hl[18].match(/HallPropId = ([^;]+);/)![1].matchAll(/"(\w+)"/g)].map((x) => x[1]);
const EXPECT_PH: Record<string, string> = { vending: "c", coffee: "c", radio: "s" };

describe("usos hall: prompts hb.use.*", () => {
  it("los 8 HallPropId están registrados como prop usable", () => {
    expect(IDS).toEqual(["rack", "radio", "vending", "cooler", "board", "coffee", "arcade", "furniture"]);
    const registered = new Set([...hp.matchAll(/(?:cProps\.push|addProp)\(\{ id: "(\w+)"/g)].map((x) => x[1]));
    expect(registered).toEqual(new Set(IDS));
    expect(main).toContain('const HALL_PROP = new Set(["rack", "radio", "vending", "cooler", "board", "coffee", "arcade", "furniture"])');
  });

  it("cada prompt (salvo furniture) existe en ES y EN, no vacío, con los huecos que prompt() rellena", () => {
    for (const id of IDS) {
      if (id === "furniture") continue; // su prompt es fs.use, interceptado en main (abajo)
      const k = `hb.use.${id}`;
      for (const lang of ["en", "es"] as const) expect(hasKey(lang, k), `${k} ${lang}`).toBe(true);
      expect(ph(MENUS_EN[k]), `${k} EN`).toBe(EXPECT_PH[id] ?? "");
      expect(ph(MENUS_ES[k]), `${k} ES`).toBe(ph(MENUS_EN[k]));
    }
    const stray = Object.keys(MENUS_EN).filter((k) => k.startsWith("hb.use.") && !IDS.includes(k.slice(7)));
    expect(stray).toEqual([]); // ningún prompt sin prop
  });

  it("t() resuelve los prompts en ambos idiomas sin huecos vivos, con {c} y {s} del código", () => {
    const prev = getLang();
    for (const lang of ["en", "es"] as const) {
      setLang(lang);
      for (const id of IDS) {
        if (id === "furniture") continue;
        const v = t(`hb.use.${id}`, { c: 15, s: "Ambient" });
        expect(v, `${id} ${lang}`).not.toBe(`hb.use.${id}`);
        expect(v, `${id} ${lang}`).not.toMatch(/\{[cs]\}/);
      }
      expect(t("hb.use.vending", { c: 15, s: "Ambient" })).toContain("15");
      expect(t("hb.use.radio", { c: 15, s: "Neon FM" })).toContain("Neon FM");
      expect(t("fs.use")).not.toBe("fs.use");
    }
    setLang(prev);
  });
});

describe("usos hall: manejadores", () => {
  it("interact() tiene rama para los 7 prompts genéricos y prompt() pasa {c} y {s}", () => {
    const seg = hl.slice(465, 478).join("\n");
    for (const id of IDS) if (id !== "furniture") expect(seg).toContain(`id === "${id}"`);
    expect(hl[478]).toContain("t(`hb.use.${id}`");
    expect(hl[478]).toContain("{ c:");
    expect(hl[478]).toContain("s: t(`hb.st.");
    for (const h of ["openStorage()", "nextStation()", "spend(DRINK_PRICE)", "drink(DRINK_SEC)", "spend(COFFEE_PRICE)", "coffee()"])
      expect(seg).toContain(h);
  });

  it("furniture: main intercepta fs.use/openFurniture ANTES que prompt/interact genéricos", () => {
    const pFurn = main.indexOf('near.id === "furniture"');
    expect(pFurn).toBeGreaterThan(0);
    expect(main.indexOf("hallProps.prompt(near.id")).toBeGreaterThan(pFurn);
    expect(main.indexOf('near.id === "furniture") openFurniture()')).toBeGreaterThan(0);
    expect(main.indexOf("hallProps.interact(near.id")).toBeGreaterThan(main.indexOf('near.id === "furniture") openFurniture()'));
    expect(MENUS_EN["hb.use.furniture"]).toBeUndefined(); // declarado sin hb.use.*: su prompt es fs.use
    expect(ph(MENUS_EN["fs.use"])).toBe("");
    expect(ph(MENUS_ES["fs.use"])).toBe("");
  });

  it("respuestas de las ramas: water×3 tip×6 arcade×3 + drink/noCredits/coffee con huecos parejos", () => {
    const cnt = (re: RegExp) => Object.keys(MENUS_EN).filter((k) => re.test(k)).length;
    expect(cnt(/^hb\.water\.\d+$/)).toBe(3);
    expect(cnt(/^hb\.tip\.\d+$/)).toBe(6);
    expect(cnt(/^hb\.arcade\.\d+$/)).toBe(3);
    for (const [k, want] of [["hb.drink", "s"], ["hb.noCredits", "c"], ["hb.coffee", ""]] as const) {
      expect(ph(MENUS_EN[k]), k).toBe(want);
      expect(ph(MENUS_ES[k]), k).toBe(want);
    }
    for (let i = 0; i < 3; i++) expect(ph(MENUS_EN[`hb.arcade.${i}`])).toBe("n");
  });

  it("barrido: ningún uso de hallProps.prompt/interact ni hb.use.* fuera de main/hallprops (incluida ui/)", () => {
    const hits: string[] = [];
    const walk = (d: string) => {
      for (const e of readdirSync(join(ROOT, d), { withFileTypes: true })) {
        const p = join(d, e.name);
        if (e.isDirectory()) walk(p);
        else if (e.name.endsWith(".ts") && !/src\/game\/(main|hallprops)\.ts$|src\/i18n-menus\.ts$/.test(p.replaceAll("\\", "/")) && /hallProps\.(prompt|interact)\(|"hb\.use\.|`hb\.use\./.test(read(p))) hits.push(p);
      }
    };
    walk("src");
    expect(hits).toEqual([]);
  });
});
