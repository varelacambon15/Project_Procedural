// Asistente textos (carril D): toda línea bot.* que el asistente del hall puede decir existe
// en ES y EN con huecos emparejados, y toda clave declarada tiene disparador real.
// Claves en i18n-menus.ts:117 (EN) / :238 (ES); alcance en hallbot.ts:24,28 (`BOT_LINES`, `BotEvent`).
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BOT_LINES } from "../src/game/hallbot";
import { MENUS_EN, MENUS_ES } from "../src/i18n-menus";
import { getLang, hasKey, setLang, t } from "../src/i18n";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");

const EXPECTED = new Set<string>();
for (const [kind, n] of Object.entries(BOT_LINES)) for (let i = 0; i < n; i++) EXPECTED.add(`bot.${kind}.${i}`);
for (let i = 0; i < 3; i++) { EXPECTED.add(`bot.hello.${i}`); EXPECTED.add(`bot.helloAnon.${i}`); }
EXPECTED.add("bot.friend");
EXPECTED.add("bot.furn");

describe("asistente textos: pares ES/EN por estado", () => {
  it("BOT_LINES declara 70 frases numeradas en 15 clases (hallbot.ts:28)", () => {
    expect(Object.entries(BOT_LINES)).toHaveLength(15);
    expect(Object.values(BOT_LINES).reduce((a, b) => a + b, 0)).toBe(70);
    expect(EXPECTED.size).toBe(78); // + hello/helloAnon x3 + friend + furn
  });

  it("los diccionarios declaran exactamente las 78 alcanzables, sin duplicar clave en el bloque", () => {
    for (const [name, dict] of [["EN", MENUS_EN], ["ES", MENUS_ES]] as const) {
      const keys = Object.keys(dict).filter((k) => k.startsWith("bot."));
      expect(new Set(keys).size, name).toBe(keys.length);
      expect(new Set(keys), name).toEqual(EXPECTED);
    }
    const menus = read("src/i18n-menus.ts");
    const enBlock = menus.slice(menus.indexOf("export const MENUS_EN"), menus.indexOf("export const MENUS_ES"));
    expect([...enBlock.matchAll(/"(bot\.[\w.]+)": /g)]).toHaveLength(78); // ocurrencias crudas = únicas
  });

  it("cada clave existe en ambos idiomas, resuelve sin devolver la clave y empareja {n}", () => {
    const prev = getLang();
    const texts: Record<string, Record<string, string>> = { en: {}, es: {} };
    for (const lang of ["en", "es"] as const) {
      setLang(lang);
      for (const k of EXPECTED) {
        expect(hasKey(lang, k), `${k} ${lang}`).toBe(true);
        const v = t(k, { n: "N" });
        expect(v.trim(), `${k} ${lang}`).not.toBe("");
        expect(v, `${k} ${lang} no es la clave`).not.toBe(k);
        expect(v, `${k} ${lang} sin hueco vivo`).not.toContain("{n}");
        expect(ph(v.replace("N", "")), `${k} ${lang} solo huecos de contrato`).toBe("");
        texts[lang][k] = t(k);
      }
    }
    setLang(prev);
    for (const k of EXPECTED) expect(ph(texts.es[k]), `${k} EN=ES`).toBe(ph(texts.en[k]));
  });

  it("contrato de huecos: solo {n} donde pick()/greet/furn pasan params; helloAnon ninguno", () => {
    for (const dict of [MENUS_EN, MENUS_ES]) for (const [k, v] of Object.entries(dict)) {
      if (!k.startsWith("bot.")) continue;
      if (k.startsWith("bot.helloAnon.")) expect(ph(v), k).toBe("");
      else expect(["", "n"], k).toContain(ph(v));
    }
    expect(ph(MENUS_EN["bot.furn"])).toBe("n");
    expect(ph(MENUS_ES["bot.furn"])).toBe("n");
  });
});

describe("asistente textos: disparador real por clase", () => {
  const hallbot = read("src/game/hallbot.ts"), main = read("src/game/main.ts");

  it("cada clase de BOT_LINES se dispara desde su reacción en hallbot.ts", () => {
    expect(hallbot).toContain("const key = `bot.${kind}.${k}`"); // pick() :195
    expect(hallbot).toContain('this.line("idle"'); // :152 temporizador
    expect(hallbot).toContain('furious ? "rage" : "shot"'); // :106 al dispararle
    expect(hallbot).toContain('this.line("forgive"'); // :131 al calmarse
    expect(hallbot).toContain('this.line("near"'); // :150 al acercarte
    expect(hallbot).toContain('this.line("bored"'); // :146 ignorado
    expect(hallbot).toContain('this.line("wake"'); // :147 al acercarte dormido
    expect(hallbot).toContain('this.line("drone"'); // :112 dron
    expect(hallbot).toContain("Math.random() * 3"); // greet k<3 :190
    expect(hallbot).toContain('t("bot.friend")'); // respaldo {n} :196
  });

  it("los 7 BotEvent tienen emisor en main.ts y drone/furn su llamada", () => {
    expect(hallbot).toContain("const { text, key } = this.pick(e)"); // event() :119
    for (const e of ["raidWon", "raidLost", "levelUp", "lowCredits", "newSuper", "newGadget", "furnitureFull"])
      expect(main, e).toContain(`hallBot.event(`) && expect(main).toContain(`"${e}"`);
    expect(main).toContain("hallBot.defendDrone()");
    expect(main).toContain('t("bot.furn"');
  });

  it("barrido completo: ningún uso bot.* fuera de hallbot.ts/main.ts/i18n-menus.ts (incluida ui/)", () => {
    const hits: string[] = [];
    const walk = (d: string) => {
      for (const e of readdirSync(join(ROOT, d), { withFileTypes: true })) {
        const p = join(d, e.name);
        if (e.isDirectory()) walk(p);
        else if (e.name.endsWith(".ts") && !/hallbot\.ts$|main\.ts$|i18n-menus\.ts$/.test(p) && /["`']bot\.|bot\.\$\{/.test(read(p))) hits.push(p);
      }
    };
    walk("src/game/ui");
    walk("src/game");
    expect(hits).toEqual([]);
  });
});
