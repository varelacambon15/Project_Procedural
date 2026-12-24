// Loadout textos (carril D): slots de inventario y presets del taller declarados una vez,
// con textos ui.loadout*/loadout.*/zone.* ES+EN y huecos de sus llamadores; el tope de presets
// y los tamaños de slot consumidos son los declarados. Heredado sin recontar: suite-rapida.
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Inventory } from "../src/game/inventory";
import { LOADOUT_MAX, LOADOUT_NAME_MAX, addLoadout, cleanLoadoutName, validateLoadout, type Loadout } from "../src/weapons/loadouts";
import { ACC_KINDS } from "../src/weapons/accbank";
import { MENUS_EN, MENUS_ES } from "../src/i18n-menus";
import { getLang, hasKey, setLang, t } from "../src/i18n";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");

describe("loadout textos: slots y presets declarados", () => {
  it("inventario: equip 2, pack 18, storage 40; las 3 áreas únicas resuelven por list()", () => {
    const inv = new Inventory();
    expect(inv.equip).toHaveLength(2); // inventory.ts:1 «2 ranuras equipadas», :14
    expect(inv.pack).toHaveLength(18);
    expect(inv.storage).toHaveLength(40);
    expect(inv.list("equip")).toBe(inv.equip);
    expect(inv.list("pack")).toBe(inv.pack);
    expect(inv.list("storage")).toBe(inv.storage);
    const main = read("src/game/main.ts"); // consumidores de los 2 slots equipados
    for (const needle of ["inv.equip[0]", "inv.equip[1]", "1 - inv.active"]) expect(main, needle).toContain(needle);
  });

  it("presets: LOADOUT_MAX=12 y nombre ≤24 usados tal cual por addLoadout/validateLoadout", () => {
    expect(LOADOUT_MAX).toBe(12); // weapons/loadouts.ts:12 (inventory.ts:20 «máximo 12»)
    expect(LOADOUT_NAME_MAX).toBe(24);
    const list: Loadout[] = [];
    const mk = (name: string): Loadout => ({ name, base: "b", type: "rifle", acc: {} });
    for (let i = 0; i < LOADOUT_MAX; i++) expect(addLoadout(list, mk(`L${i}`))).toBe(true);
    expect(addLoadout(list, mk("extra"))).toBe(false); // el 13.º no cabe (:128-132)
    expect(cleanLoadoutName("  a   b\n c  ")).toBe("a b c");
    expect(cleanLoadoutName("x".repeat(40))).toHaveLength(LOADOUT_NAME_MAX);
    const ok = validateLoadout({ name: "ok", base: "b", type: "rifle", acc: { optic: { id: "acc:x" }, bogus: { id: "acc:y" } } });
    expect(ok?.acc.optic?.id).toBe("acc:x");
    expect(ok?.acc).not.toHaveProperty("bogus"); // zonas fuera de ACC_KINDS se descartan (:114-118)
    expect(validateLoadout({ name: "", base: "b", type: "rifle" })).toBeNull();
  });

  it("presets iniciales declarables: tipos únicos y dentro de TYPES (loadout.ts:19, loadouts.ts:16)", () => {
    const starterLine = read("src/game/loadout.ts").split(/\r?\n/)[18];
    const types = [...starterLine.matchAll(/\["(\w+)", \d+, "(?:comun|poco)"\]/g)].map((x) => x[1]);
    expect(types).toEqual(["pistol", "rifle", "shotgun", "smg"]);
    const TYPES = [...read("src/weapons/loadouts.ts").match(/TYPES: WeaponType\[\] = \[([^\]]+)\]/)![1].matchAll(/"(\w+)"/g)].map((x) => x[1]);
    for (const ty of types) expect(TYPES, ty).toContain(ty);
    // Declarado aparte: starterWeapons no lo consume el juego (solo tests/search.test.ts:14)
    const inGame = [read("src/game/main.ts"), read("src/game/ui/workshop.ts"), read("src/game/save.ts")].join("\n");
    expect(inGame.includes("starterWeapons")).toBe(false);
  });
});

describe("loadout textos: textos ES+EN", () => {
  const fam = (d: Record<string, string>, re: RegExp) => Object.keys(d).filter((k) => re.test(k)).sort();
  const FAM = /^(ui\.loadout|loadout\.|zone\.)/;

  it("familias ui.loadout*/loadout.*/zone.* en menus: par completo, no vacías, huecos parejos", () => {
    const en = fam(MENUS_EN, FAM), es = fam(MENUS_ES, FAM);
    expect(en).toEqual(es);
    expect(fam(MENUS_EN, /^ui\.loadout/)).toHaveLength(21);
    expect(fam(MENUS_EN, /^loadout\./)).toEqual(["loadout.base", "loadout.missing", "loadout.noApply", "loadout.type"]);
    expect(fam(MENUS_EN, /^zone\./)).toEqual([...ACC_KINDS].map((k) => `zone.${k}`).sort());
    for (const k of en) {
      expect(MENUS_EN[k].trim(), k).toBeTruthy();
      expect(ph(MENUS_EN[k]), k).toBe(ph(MENUS_ES[k]));
    }
    for (const [k, want] of Object.entries({ "ui.loadoutName": "n", "ui.loadoutSaved": "n", "ui.loadoutOver": "n", "ui.loadoutDel": "n", "ui.loadoutLabel": "n", "ui.loadoutApplied": "n" }))
      expect(ph(MENUS_EN[k]), k).toBe(want); // params de workshop.ts:548,556,563,569,577,580
    expect(hasKey("en", "acc.bandLow")).toBe(true); // motivo pintado en el plan (loadouts.ts:206, workshop.ts:527)
    expect(hasKey("es", "acc.bandLow")).toBe(true);
  });

  it("ninguna clave zone.* de menus queda sin zona de accesorio", () => {
    for (const k of fam(MENUS_EN, /^zone\./)) expect(ACC_KINDS, k).toContain(k.slice(5));
    for (const kind of ACC_KINDS) for (const lang of ["en", "es"] as const) expect(hasKey(lang, `zone.${kind}`), `${kind} ${lang}`).toBe(true);
  });

  it("t() resuelve los textos en ambos idiomas con los params del taller, sin huecos vivos", () => {
    const prev = getLang();
    for (const lang of ["en", "es"] as const) {
      setLang(lang);
      for (const kind of ACC_KINDS) expect(t(`zone.${kind}`), `${kind} ${lang}`).not.toBe(`zone.${kind}`);
      for (const k of ["loadout.base", "loadout.type", "loadout.missing", "loadout.noApply", "ui.loadouts", "ui.loadoutPlan", "ui.loadoutHint"]) expect(t(k), `${k} ${lang}`).not.toBe(k);
      expect(t("ui.loadoutName", { n: 3 })).toContain("3");
      expect(t("ui.loadoutSaved", { n: "Mi equipo" })).toContain(lang === "es" ? "Mi equipo" : "Mi equipo");
      expect(t("ui.loadoutName", { n: 3 })).not.toMatch(/\{\w+\}/);
    }
    setLang(prev);
  });

  it("barrido src/**: toda clave ui.loadout*/loadout.* de menus tiene uso literal o es motivo del plan", () => {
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
    const reasons = [...all.matchAll(/"(loadout\.[\w.]+)"/g)].map((x) => x[1]);
    for (const k of [...fam(MENUS_EN, /^ui\.loadout/), ...fam(MENUS_EN, /^loadout\./)]) {
      const used = all.includes(`"${k}"`) || reasons.includes(k);
      expect(used, k).toBe(true);
    }
    expect(all).toContain("zone.${z.kind}"); // patrón dinámico del plan, workshop.ts:532
  });
});
