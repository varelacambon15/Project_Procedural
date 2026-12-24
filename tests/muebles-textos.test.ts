// Muebles textos (carril D): cada mueble de FURNITURE tiene fs.n.*/fs.d.* ES+EN sin huecos,
// ninguna clave fs.n.*/fs.d.* queda sin mueble (pet retirada: 0 hits literales fuera de i18n),
// y los consumidores dinámicos fs.n.${id}/fs.d.${id} existen en main/furnmode.
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { FURNITURE } from "../src/game/hallprops";
import { FOOTPRINT, WALL_FURNITURE } from "../src/game/furnplace";
import { MENUS_EN, MENUS_ES } from "../src/i18n-menus";
import { getLang, hasKey, setLang, t } from "../src/i18n";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");
const IDS = FURNITURE.map((f) => f.id);
const fsKeys = (d: Record<string, string>) => Object.keys(d).filter((k) => k.startsWith("fs.")).sort();

describe("muebles textos: catálogo ↔ claves", () => {
  it("19 muebles: 5 de pared, 13 de suelo y la entreplanta fija (furnplace.ts:16-27)", () => {
    expect(IDS).toEqual(["plants", "crates", "posters", "rug", "benches", "neon", "cooler", "board", "vending", "coffee", "radio", "bag", "dartboard", "tv", "arcade", "drones", "aquarium", "roomba", "mezzanine"]);
    expect(WALL_FURNITURE).toHaveLength(5);
    expect(Object.keys(FOOTPRINT)).toHaveLength(13);
    const fixed = IDS.filter((id) => !(WALL_FURNITURE as readonly string[]).includes(id) && !(id in FOOTPRINT));
    expect(fixed).toEqual(["mezzanine"]);
    for (const w of WALL_FURNITURE) expect(IDS).toContain(w);
    for (const f of Object.keys(FOOTPRINT)) expect(IDS).toContain(f);
  });

  it("cada mueble tiene nombre y descripción ES+EN no vacíos, sin huecos (el consumidor no pasa params)", () => {
    for (const id of IDS) for (const kind of ["n", "d"]) {
      const k = `fs.${kind}.${id}`;
      for (const lang of ["en", "es"] as const) expect(hasKey(lang, k), `${k} ${lang}`).toBe(true);
      expect(MENUS_EN[k]?.trim(), `${k} EN`).toBeTruthy();
      expect(MENUS_ES[k]?.trim(), `${k} ES`).toBeTruthy();
      expect(ph(MENUS_EN[k]), `${k} EN`).toBe("");
      expect(ph(MENUS_ES[k]), `${k} ES`).toBe(ph(MENUS_EN[k]));
    }
    for (const c of [...new Set(FURNITURE.map((f) => f.cat)), "all"]) {
      expect(hasKey("en", `fs.cat.${c}`), `cat ${c} EN`).toBe(true);
      expect(hasKey("es", `fs.cat.${c}`), `cat ${c} ES`).toBe(true);
    }
  });

  it("ninguna clave fs.n./fs.d. queda sin mueble; par fs.* completo (78=78 en la unión: pet y modeHelp fuera)", () => {
    for (const d of [MENUS_EN, MENUS_ES]) for (const k of Object.keys(d)) {
      const m = k.match(/^fs\.(?:n|d)\.(\w+)$/);
      if (m) expect(IDS, k).toContain(m[1]);
    }
    expect(MENUS_EN["fs.n.pet"]).toBeUndefined();
    expect(MENUS_ES["fs.d.pet"]).toBeUndefined();
    expect(fsKeys(MENUS_EN)).toEqual(fsKeys(MENUS_ES));
    expect(fsKeys(MENUS_EN)).toHaveLength(78); // en la unión: 79 de la rama - 1 (fs.modeHelp, retirada por c-menus-textos)
  });

  it("t() resuelve fs.n.*/fs.d.* de los 19 en ambos idiomas (sin clave cruda)", () => {
    const prev = getLang();
    for (const lang of ["en", "es"] as const) {
      setLang(lang);
      for (const id of IDS) for (const kind of ["n", "d"]) {
        const k = `fs.${kind}.${id}`;
        expect(t(k), `${k} ${lang}`).not.toBe(k);
        expect(t(k).trim(), `${k} ${lang}`).toBeTruthy();
      }
    }
    setLang(prev);
  });
});

describe("muebles textos: consumidores y barrido", () => {
  it("patrones dinámicos citados en main/furnmode y migración pet→roomba", () => {
    const main = read("src/game/main.ts"), furnmode = read("src/game/furnmode.ts");
    expect(main).toContain("t(`fs.n.${f.id}`)");
    expect(main).toContain("t(`fs.d.${f.id}`)");
    expect(main).toContain("t(`fs.n.${id}`)");
    expect(furnmode).toContain("t(`fs.n.${id}`)");
    expect(main).toContain('(x === "pet" ? "roomba" : x)'); // main.ts:1178: pet nunca llega a la tienda
  });

  it("barrido src/**+tests: fs.n.pet/fs.d.pet y fs.modeHelp sin hits fuera de i18n-menus (modeHelp retirada en la unión)", () => {
    const hits: string[] = [];
    const walk = (d: string) => {
      for (const e of readdirSync(join(ROOT, d), { withFileTypes: true })) {
        const p = join(d, e.name);
        if (e.isDirectory()) walk(p);
        else if (e.name.endsWith(".ts") && !/src\/i18n-menus\.ts$|tests\/muebles-textos\.test\.ts$/.test(p.replaceAll("\\", "/")) && /fs\.(n|d)\.pet|fs\.modeHelp/.test(read(p))) hits.push(p);
      }
    };
    walk("src"); walk("tests");
    expect(hits).toEqual([]);
    expect(hasKey("en", "fs.modeHelp")).toBe(false); // en la unión la retiró c-menus-textos (0 hits): furnmode pinta la ayuda con fs.key.* (furnmode.ts:236)
    expect(hasKey("es", "fs.modeHelp")).toBe(false);
  });
});
