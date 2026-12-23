// Revisión de textos (tarea 27): lo que la vista pasa por alto y un test no.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import effects from "../src/data/effects.json";
import { DEFAULT_PAD, PAD_NAMES } from "../src/game/input";
const src = ["src/i18n.ts", "src/i18n-menus.ts"].map((f) => readFileSync(f, "utf8")), K = /"((?:[^"\\\n]|\\.)+)": "((?:[^"\\]|\\.)*)"/g;
const half = (a: string, b: string) => { const o: Record<string, string> = {}; for (const s of [src[0].slice(...(a === "en" ? [0, src[0].indexOf("const es")] : [src[0].indexOf("const es")]) as [number, number?]), src[1].slice(...(a === "en" ? [0, src[1].indexOf(b)] : [src[1].indexOf(b)]) as [number, number?])]) for (const m of s.matchAll(K)) o[m[1]] = m[2]; return o; };
const en = half("en", "MENUS_ES"), es = half("es", "MENUS_ES");
const bad = (d: Record<string, string>, re: RegExp, skip: RegExp = /^$/) => Object.entries(d).filter(([k, v]) => !skip.test(k) && re.test(v)).map(([k, v]) => `${k}: ${v}`);

describe("textos", () => {
  it("mismas claves y mismos huecos en los dos idiomas", () => {
    expect(Object.keys(es).sort()).toEqual(Object.keys(en).sort()); const h = (s: string) => [...new Set(s.match(/\{\w+\}/g) ?? [])].sort().join();
    expect(Object.keys(es).filter((k) => h(es[k]) !== h(en[k]))).toEqual([]);
  });
  it("mismas cifras en los dos idiomas", () => {
    const n = (s: string) => (s.replace(/(\d),(\d)/g, "$1.$2").match(/\d+(?:\.\d+)?/g) ?? []).sort().join();
    // (la dificultad va en letra en español; el arco del flanco, ±70° en uno y 140° en el otro)
    expect(Object.keys(es).filter((k) => !/^rd\.diffd|flankalert/.test(k) && n(es[k]) !== n(en[k]))).toEqual([]);
  });
  it("español: tuteo, «la súper», «el terminal» y signos de apertura", () => {
    expect(bad(es, /\b(usted|ustedes|[Pp]regunten|[Dd]isparen|[Pp]resione|[Ss]eleccione|[Pp]ulse el|[Ii]ntroduzca)\b/)).toEqual([]);
    expect(bad(es, /\b([Ee]l|[Dd]el|un|los) súper(es)?\b/i)).toEqual([]);
    expect(bad(es, /\bla terminal\b/i)).toEqual([]);
    expect(bad(es, /^[^¿]*\?|^[^¡]*!/)).toEqual([]);
  });
  it("inglés: decimales con punto", () => { expect(bad(en, /\d,\d(?!\d\d)/)).toEqual([]); });
  it("dos efectos de arma no se llaman igual", () => {
    for (const d of [es, en]) { const names = effects.effects.map((e) => d[`fx.${e.id}`]); expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]); }
  });
  it("las cifras de cada efecto salen de sus datos", () => {
    const out: string[] = [];
    for (const e of effects.effects) for (const k of ["bonus", "chance", "rate", "max", "faster", "reload"]) {
      const v = (e as { params?: Record<string, number> }).params?.[k]; if (v === undefined || (k === "max" && v < 10)) continue;
      if (!es[`fx.${e.id}.d`].replace(",", ".").includes(String(v))) out.push(`${e.id}.${k} = ${v}`);
    }
    expect(out).toEqual([]);
  });
  it("la ayuda del mando dice los botones de verdad", () => {
    const n = (a: string) => PAD_NAMES[DEFAULT_PAD[a]];
    for (const d of [es, en]) { const eq = d === es ? "equipo" : "gear", su = d === es ? "súper" : "super", h = d["hint.pad"]; expect(h).toContain(`<kbd>${n("gadget")}</kbd>${eq}`); expect(h).toContain(`<kbd>${n("gadget")}</kbd><kbd>${n("grenade")}</kbd>${su}`); expect(d["sp.how"]).toContain(`${n("gadget")}+${n("grenade")}`); }
  });
});
