// Coleccionables textos (carril D): el catálogo de hallcollect.ts:18-31 (12 objetos) tiene nombre
// e historia (hc.<id>.name/story) ES+EN en i18n-menus, pintados en la vitrina (hallprops.ts:318-362),
// y hc.hint dice el total del catálogo. Heredado sin recontar: coleccionables y coleccionables-spawn
// (aquí solo se cita que collectspawn/raid resuelven ids de este catálogo). Base: kimi/union-3 (el
// catálogo no está en origin/claude/reloj; ver informe).
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { COLLECTIBLES, COLLECTIBLE_IDS, collectState, nextStory } from "../src/game/hallcollect";
import { MENUS_EN, MENUS_ES } from "../src/i18n-menus";
import { getLang, hasKey, setLang, t } from "../src/i18n";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");
const hcKeys = (d: Record<string, string>) => Object.keys(d).filter((k) => k.startsWith("hc.")).sort();

describe("coleccionables textos: catálogo declarado", () => {
  it("12 ids únicos = COLLECTIBLE_IDS, kinds del tipo y datos completos", () => {
    expect(COLLECTIBLES).toHaveLength(12);
    expect(new Set(COLLECTIBLE_IDS).size).toBe(12);
    expect(COLLECTIBLE_IDS).toEqual(COLLECTIBLES.map((c) => c.id));
    const kindTypes = [...read("src/game/hallcollect.ts").split(/\r?\n/)[5].matchAll(/"(\w+)"/g)].map((x) => x[1]); // :6
    expect(kindTypes).toEqual(["cilindro", "cono", "caja", "disco", "ico", "aro"]);
    for (const c of COLLECTIBLES) {
      expect(kindTypes, c.id).toContain(c.kind);
      expect(Number.isInteger(c.color), c.id).toBe(true);
      expect(c.color, c.id).toBeGreaterThanOrEqual(0);
      expect(c.color, c.id).toBeLessThanOrEqual(0xffffff);
      expect(c.piece.trim(), c.id).toBeTruthy();
      expect(c.theme.trim(), c.id).toBeTruthy();
      expect(c.room.trim(), c.id).toBeTruthy();
    }
  });

  it("estado puro de la vitrina: collectState en orden de catálogo y nextStory rota entre los poseídos", () => {
    const [a, b, , , d] = COLLECTIBLES.map((c) => c.id);
    const st = collectState(new Set([b, d]));
    expect(st.map((s) => s.id)).toEqual(COLLECTIBLE_IDS);
    expect(st.filter((s) => s.owned).map((s) => s.id)).toEqual([b, d]);
    const owned = new Set([b, d]);
    expect(nextStory(owned, null)).toBe(b);
    expect(nextStory(owned, b)).toBe(d);
    expect(nextStory(owned, d)).toBe(b); // salta al primero al llegar al final (:43)
    expect(nextStory(owned, "no-existe")).toBe(b);
    expect(nextStory(new Set(), a)).toBeNull();
    expect(nextStory(new Set(["no-existe"]), null)).toBeNull();
  });
});

describe("coleccionables textos: textos ES+EN", () => {
  it("familia hc.*: título, pista y nombre+historia de los 12, sin claves sin tipo ni huecos", () => {
    const expected = ["hc.hint", "hc.title", ...COLLECTIBLE_IDS.flatMap((id) => [`hc.${id}.name`, `hc.${id}.story`])].sort();
    expect(hcKeys(MENUS_EN)).toEqual(expected);
    expect(hcKeys(MENUS_ES)).toEqual(expected);
    for (const k of expected) {
      expect(MENUS_EN[k].trim(), `${k} EN`).toBeTruthy();
      expect(MENUS_ES[k].trim(), `${k} ES`).toBeTruthy();
      expect(ph(MENUS_EN[k]), k).toBe(""); // la vitrina llama sin params (hallprops.ts:326,360,362)
      expect(ph(MENUS_ES[k]), k).toBe("");
    }
    // El contador de la pista es el tamaño del catálogo en ambos idiomas (:362 la pinta al no haber ninguno)
    expect(MENUS_EN["hc.hint"]).toContain(String(COLLECTIBLES.length));
    expect(MENUS_ES["hc.hint"]).toContain(String(COLLECTIBLES.length));
  });

  it("t() resuelve los patrones dinámicos de la vitrina en ambos idiomas", () => {
    const prev = getLang();
    for (const lang of ["en", "es"] as const) {
      setLang(lang);
      expect(hasKey(lang, "hc.title"), lang).toBe(true);
      expect(hasKey(lang, "hc.hint"), lang).toBe(true);
      expect(t("hc.title"), lang).not.toBe("hc.title");
      expect(t("hc.hint"), lang).toContain(String(COLLECTIBLES.length));
      for (const id of COLLECTIBLE_IDS) {
        expect(t(`hc.${id}.name`), `${id} ${lang}`).not.toBe(`hc.${id}.name`);
        expect(t(`hc.${id}.story`), `${id} ${lang}`).not.toBe(`hc.${id}.story`);
      }
    }
    setLang(prev);
  });

  it("consumidores citados: vitrina en hallprops.ts y resolución de ids en spawn (heredado, solo cita)", () => {
    const hallprops = read("src/game/hallprops.ts");
    for (const needle of ['t("hc.title")', "t(`hc.${c.id}.name`)", "t(`hc.${this.storyId}.name`)", "t(`hc.${this.storyId}.story`)", 't("hc.hint")', "COLLECTIBLES.forEach", "collectState(ids)", "nextStory(this.storyIds"])
      expect(hallprops, needle).toContain(needle);
    expect(read("src/game/collectspawn.ts")).toContain("COLLECTIBLES[Math.floor(r() * COLLECTIBLES.length)].id");
    expect(read("src/game/raid.ts")).toContain("COLLECTIBLES.find((c) => c.id === spot.id)");
  });

  it("barrido src/**: literales hc.* resuelven y los patrones dinámicos existen", () => {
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
    for (const m of all.matchAll(/"(hc\.[\w.-]+)"/g)) expect(hasKey("en", m[1]) || hasKey("es", m[1]), m[1]).toBe(true);
    for (const pat of ["hc.${c.id}.name", "hc.${this.storyId}.name", "hc.${this.storyId}.story"]) expect(all, pat).toContain(pat);
  });
});
