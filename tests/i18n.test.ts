// Comprueba que cada clave usada en el código y en index.html existe en los dos idiomas.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { hasKey, setLang, t } from "../src/i18n";
import { FINISHES } from "../src/weapons/finish";
import { TIP_IDS } from "../src/game/tips";
import { LOAD_TIP_COUNT } from "../src/game/loading";
import { RAID_THEMES } from "../src/game/raidgen";
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const files: string[] = [];
const walk = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (p.endsWith(".ts")) files.push(p); } };
walk(join(ROOT, "src"));
const html = readFileSync(join(ROOT, "index.html"), "utf8");
const keys = new Set<string>();
for (const f of files) for (const m of readFileSync(f, "utf8").matchAll(/\bt\("([a-zA-Z0-9_.\-]+)"/g)) keys.add(m[1]);
// También claves en literales sueltos (p. ej. dentro de un ternario): "ui.algo", "shop.algo"…
for (const f of files) for (const m of readFileSync(f, "utf8").matchAll(/"((?:ui|shop|save|set|dlg|zone|socket|sort|hint|c)\.[A-Za-z0-9_.\-]*[A-Za-z0-9])"/g)) keys.add(m[1]);
for (const m of html.matchAll(/data-i18n(?:-html)?="([^"]+)"/g)) keys.add(m[1]);
// dinámicas
const fam: Record<string, string[]> = {
  zone: ["optic", "muzzle", "device"], socket: ["optic", "muzzle", "device"], "acc.noZone": ["optic", "muzzle", "device"],
  sort: ["rarity", "level", "damage", "class", "era", "zone"], era: ["classic", "modern", "rustic", "scifi"], "shop.tname": ["t1", "t2", "t3", "t4"],
  "shop.err": ["locked", "credits", "unknown"], "shop.where": ["pack", "equip", "tray"], "save.err": ["missing", "corrupt", "newer", "invalid", "write"],
  set: ["sensitivity", "fov", "volume", "damageNumbers", "impactFx", "screenShake", "arms", "pixel"], "dlg.err": ["tooLong", "invalid"],
  "stat.short": ["precision", "alcance", "manejo", "cadencia", "dano", "cargador"],
  acc: ["reflex", "foregrip", "flashlight", "laser", "laserlight", "factory", "quiet", "same", "noFit", "wrongType", "caliber", "noForegrip", "band", "bandLow", "empty", "noIntegrated"],
};
// `paint.${p.id}` (paintName) no es una clave literal y el rastreo de arriba no la ve: cada acabado necesita su nombre en los dos idiomas.
fam.paint = FINISHES.map((p) => p.id);
// Consejos con clave dinámica (t(`tip.${id}`), t(`load.tip.${n}`)…): el rastreo de literales no los ve.
fam.tip = [...TIP_IDS, ...TIP_IDS.map((id) => `${id}.d`)];
fam["load.tip"] = Array.from({ length: LOAD_TIP_COUNT }, (_, i) => String(i));
fam["hb.tip"] = ["0", "1", "2", "3", "4", "5"]; // hallprops.ts: el tablón elige Math.random() * 6
fam["se.hint"] = RAID_THEMES.map((x) => x.id);
for (const x of ["tips", "tipsAgain", "tipsAgainBtn", "tipsReset"]) keys.add(`set.${x}`);
for (const k of ["ui.useShop","ui.pauseIntro","ui.scrappedAcc","ui.scrappedCr","c.toggles","ui.wavesStart","ui.wavesStop","ui.inspect","ui.useBench","ui.workbench","ui.inventory","ui.yourWeapons","ui.equipped","ui.backpack","ui.preview","ui.finish","ui.title","ui.pause","ui.resume","ui.language","ui.kbm","ui.pad","c.move","c.look","c.fire","c.reload","c.swap","c.sprint","c.inspect","c.use","c.inv","c.pause","c.sticks","c.menus.d","ui.equippedNow","ui.compared","ui.empty","ui.noWeapons","ui.packFull","ui.dropped","ui.equippedTo","ui.storedIn","ui.pickup","ui.lootDrop","label.level","label.damage","unit.rpm","unit.m"]) keys.add(k);
for (const [k, v] of Object.entries(fam)) for (const x of v) keys.add(`${k}.${x}`);
describe("idiomas", () => {
  it("todas las claves de texto que usa el juego existen en inglés y en español (sin textos fijos)", () => {
    for (const lang of ["en", "es"] as const) expect([...keys].filter((k) => !hasKey(lang, k)).sort()).toEqual([]);
  });
  it("los consejos dinámicos tienen texto no vacío y distinto en ES y EN, con {k} en los dos idiomas", () => {
    const dyn = [...Object.entries(fam).filter(([k]) => ["tip", "load.tip", "hb.tip", "se.hint"].includes(k)).flatMap(([k, v]) => v.map((x) => `${k}.${x}`))];
    const texto = (l: "es" | "en") => { setLang(l); return dyn.map((k) => t(k, { k: "K" })); };
    const es = texto("es"), en = texto("en");
    expect(dyn.filter((_, i) => !es[i].trim() || !en[i].trim() || es[i] === en[i])).toEqual([]);
    expect(dyn.filter((k, i) => k.endsWith(".d") && es[i].includes("K") !== en[i].includes("K"))).toEqual([]);
    setLang("en");
  });
  it("el consejo de carga de la campaña habla de desafíos, no de estrellas obsoletas", () => {
    for (const lang of ["en", "es"] as const) {
      setLang(lang);
      const tip = t("load.tip.7");
      expect(tip, lang).not.toMatch(/star|estrella/i);
      expect(tip, lang).toMatch(lang === "en" ? /challenge/i : /desafío/i);
    }
    setLang("en");
  });
});
