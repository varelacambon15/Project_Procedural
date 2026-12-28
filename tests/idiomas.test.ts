// Revisión de idiomas (tarea textos-idiomas): mismas claves en inglés y español, sin claves duplicadas entre ficheros,
// mismos huecos {…} y ningún texto sin traducir (salvo nombres propios, unidades y palabras que coinciden en los dos idiomas).
// Las claves sin usar y los textos escritos a mano en la interfaz se listan en docs/textos-idiomas-informe.md, no se imponen aquí.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { hasKey, setLang, t } from "../src/i18n";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

interface Entry { key: string; value: string }

/** Pares "clave": "valor" de primer nivel del objeto literal que empieza en la declaración `decl` (ignora comentarios). */
function entriesOf(src: string, decl: string): Entry[] {
  const at = src.indexOf(decl);
  if (at < 0) throw new Error(`No se encuentra la declaración: ${decl}`);
  const out: Entry[] = [];
  let depth = 0, i = src.indexOf("{", at);
  while (i < src.length) {
    const c = src[i];
    if (c === "/" && src[i + 1] === "/") { while (i < src.length && src[i] !== "\n") i++; continue; }
    if (c === "/" && src[i + 1] === "*") { i += 2; while (i < src.length && !(src[i] === "*" && src[i + 1] === "/")) i++; i += 2; continue; }
    if (c === '"' || c === "'" || c === "`") {
      let j = i + 1;
      while (j < src.length && src[j] !== c) j += src[j] === "\\" ? 2 : 1;
      if (depth === 1 && c === '"') {
        let k = j + 1;
        while (/\s/.test(src[k])) k++;
        if (src[k] === ":") {
          k++;
          while (/\s/.test(src[k])) k++;
          if (src[k] === '"') {
            let e = k + 1;
            while (e < src.length && src[e] !== '"') e += src[e] === "\\" ? 2 : 1;
            out.push({ key: JSON.parse(src.slice(i, j + 1)) as string, value: JSON.parse(src.slice(k, e + 1)) as string });
            i = e + 1;
            continue;
          }
        }
      }
      i = j + 1;
      continue;
    }
    if (c === "{") depth++;
    else if (c === "}") { depth--; if (depth === 0) break; }
    i++;
  }
  return out;
}

function toDict(list: Entry[]): Record<string, string> {
  const d: Record<string, string> = {};
  for (const e of list) d[e.key] = e.value;
  return d;
}

const coreSrc = readFileSync(join(ROOT, "src/i18n.ts"), "utf8");
const menuSrc = readFileSync(join(ROOT, "src/i18n-menus.ts"), "utf8");
const coreEn = entriesOf(coreSrc, "const en: Dict ="), coreEs = entriesOf(coreSrc, "const es: Dict =");
const menuEn = entriesOf(menuSrc, "export const MENUS_EN"), menuEs = entriesOf(menuSrc, "export const MENUS_ES");
const en = { ...toDict(coreEn), ...toDict(menuEn) }, es = { ...toDict(coreEs), ...toDict(menuEs) };
const ALL_KEYS = Object.keys(en).sort();

/** Textos que son iguales a propósito en inglés y en español. Si una clave nueva sale aquí, tradúcela o justifícala en su grupo. */
const SAME_IN_BOTH = ["pg.s.t_arc", 
  // Nombres propios y marcas del juego («Into the ProcNet» también se escribe así en español: load.dest.campaign)
  "hk.title", "ed.sign", "ed.term", "ed.title", "load.dest.edificio", "hk.sectorN", "load.dest.hack",
  // Marcas y rutas ficticias (SHAFT//)
  "load.dest.shaft", "sh.hud", "sh.use", "sign.shaft", "hr.shaft",
  // Unidades, moneda, símbolos o plantillas que solo llevan huecos/números
  "cp.chp.count", "ev.price", "gr.chargesShort", "rc.name", "unit.cr", "unit.m", "unit.rpm",
  // Palabras que existen igual en español (RAE o uso asentado en el juego)
  "ach.arsenal", "ar.hangar", "ar.slot.torso", "cp.kind.convoy", "cp.sc.arena", "cp.sc.reactor", "cp.st.e6", "dlg.original",
  "fs.n.radio", "hu.terminalTitle", "map.terminal", "rd.diff0", "set.quality.ultra", "sort.era", "sv.arena", "ui.era",
  // «Sector» / «SECTOR», «Radio: …» y abreviaturas iguales o comprensibles en español
  "hb.station", "lum.fight", "sg.sector", "pg.req", "sim.dist", "dlg.shift",
  // «T» = Torso en español y en inglés (las otras teclas sí cambian: C/T/P frente a H/T/L)
  "ar.key.torso",
  // Nombres técnicos de retícula, modo de disparo y abreviaturas habituales («Misc», «Dist.»)
  "rt.n.mildot", "mode.auto",
  // Rumbos iguales en los dos idiomas (cambian O/NO/SO) y abreviaturas
  "radar.card.n", "radar.card.ne", "radar.card.e", "radar.card.se", "radar.card.s", "ms.slot", "rem.dist",
  // SHAFT//: Bonanza, Déjà vu, Proxy y dos plantillas sin palabras
  "to.ev.bonanza", "to.ev.dejavu", "to.sinergia", "to.td.proxy", "to.w.cambia",
];

const vars = (s: string) => [...new Set([...s.matchAll(/\{\s*([\w.]+)\s*\}/g)].map((m) => m[1]))].sort();

describe("idiomas: paridad y traducción ES/EN", () => {
  it("las dos lenguas tienen exactamente las mismas claves y existen en tiempo de ejecución", () => {
    expect(Object.keys(es).sort()).toEqual(ALL_KEYS);
    const missing = ALL_KEYS.filter((k) => !hasKey("en", k) || !hasKey("es", k));
    expect(missing).toEqual([]);
    // Claves literales usadas con t("…") en src/ y data-i18n en index.html (por si el listado dinámico cambiara)
    const used = new Set<string>();
    const walk = (dir: string) => {
      for (const f of readdirSync(dir)) {
        const p = join(dir, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (p.endsWith(".ts") && !p.endsWith("i18n.ts") && !p.endsWith("i18n-menus.ts")) {
          for (const m of readFileSync(p, "utf8").matchAll(/\bt\(\s*"([a-zA-Z0-9_.-]+)"/g)) used.add(m[1]);
        }
      }
    };
    walk(join(ROOT, "src"));
    for (const m of readFileSync(join(ROOT, "index.html"), "utf8").matchAll(/data-i18n(?:-html)?="([^"]+)"/g)) used.add(m[1]);
    expect([...used].filter((k) => !(k in en) || !(k in es)).sort()).toEqual([]);
  });

  it("ninguna clave está repetida dentro de un diccionario ni duplicada entre i18n.ts e i18n-menus.ts", () => {
    for (const list of [coreEn, coreEs, menuEn, menuEs]) {
      expect(list.length).toBe(new Set(list.map((e) => e.key)).size);
    }
    const overlapEn = Object.keys(toDict(coreEn)).filter((k) => k in toDict(menuEn));
    const overlapEs = Object.keys(toDict(coreEs)).filter((k) => k in toDict(menuEs));
    expect(overlapEn).toEqual([]);
    expect(overlapEs).toEqual([]);
  });

  it("los huecos {…} son los mismos en los dos idiomas y t() los rellena todos", () => {
    const mismatch = ALL_KEYS.filter((k) => k in es && vars(en[k]).join("|") !== vars(es[k]).join("|"));
    expect(mismatch).toEqual([]);
    const badSub: string[] = [];
    try {
      for (const lang of ["en", "es"] as const) {
        setLang(lang);
        for (const k of ALL_KEYS) {
          const names = vars(en[k]); if (!names.length) continue;
          const params = Object.fromEntries(names.map((n) => [n, 7]));
          const out = t(k, params);
          for (const n of names) if (out.includes(`{${n}}`)) badSub.push(`${lang}:${k}:${n}`);
        }
      }
    } finally {
      setLang("en");
    }
    expect(badSub).toEqual([]);
  });

  it("ninguna traducción queda vacía ni igual al inglés sin motivo", () => {
    // Cadenas vacías a propósito: gramática de efectos de recetas (labels.ts las concatena como prefijo/sufijo)
    const EMPTY_OK = ["rc.cond.always", "rc.trig.onShot", "rc.trig.passive"];
    expect(ALL_KEYS.filter((k) => en[k] === "" || es[k] === "")).toEqual(EMPTY_OK);
    for (const k of EMPTY_OK) expect(es[k]).toBe(en[k]);
    const identical = ALL_KEYS.filter((k) => en[k] !== "" && en[k] === es[k]);
    expect(identical).toEqual([...SAME_IN_BOTH].sort());
  });
});
