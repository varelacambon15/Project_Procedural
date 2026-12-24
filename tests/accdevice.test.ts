// «Bajo el cañón» sin duplicados (17/12) y catálogo válido para taller/equipo; donantes con GLB propio.
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { WeaponGenerator } from "../src/weapons/generator";
import { tipoManejo } from "../src/weapons/clase";
import { ACCESSORIES, accessory } from "../src/weapons/accessories";
import { KIT_RETIRED } from "../src/weapons/kit";
import { accName } from "../src/weapons/labels";
import { getLang, setLang, t } from "../src/i18n";
import { isLight } from "../src/weapons/lights";
import { accZones, attach, canMount, detach, inBand, mountedAcc, newAcc } from "../src/weapons/accbank";
import { parseSave, SAVE_VERSION, type SavedWeapon } from "../src/game/save";
import type { Manifest, WeaponType } from "../src/weapons/types";

const manifest = JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest;
const gen = new WeaponGenerator(manifest);
const TYPES: WeaponType[] = ["rifle", "bullpup", "lmg", "smg", "sniper", "shotgun", "pistol", "revolver"];
const many = (n: number) => Array.from({ length: n }, (_, s) => gen.generate(s * 53 + 7, TYPES[s % TYPES.length]));
const ws = many(900);

// Mismo criterio que la tienda y el banco de pruebas (shop.ts partsPool / main.ts): piezas del kit en Device sin
// luces/láseres + accesorios propios de tipo device no legendarios.
function devicePool(): string[] {
  const lights = new Set(gen.lightPool().map((x) => x.id));
  const ids = new Set<string>();
  for (const d of gen.kit.options("Device", "any")) if (!lights.has(d.id)) ids.add(d.id);
  for (const a of ACCESSORIES) if (a.kind === "device" && !a.legendary && !a.ubgl) ids.add(a.id);
  return [...ids].filter((id) => !id.startsWith("iron:") && !accessory(id)?.legendary && !accessory(id)?.ubgl).sort();
}

const RETIRED_GRIPS = [
  "k-device-foregrip-lagvertical", "k-device-foregrip-lagangulado", "k-device-foregrip-lagtope",
  "k-device-foregrip-lp4agverticalsmg", "k-device-foregrip-lp4agrvg", "k-device-foregrip-lp4agafga", "k-device-foregrip-lp4agafgb",
  "k-device-foregrip-lp5agkita", "k-device-foregrip-lp5agkitb", "k-device-foregrip-lp5agkitc", "k-device-foregrip-lp5agkitd", "k-device-foregrip-lp5agkite",
];

describe("«Bajo el cañón» sin duplicados", () => {
  it("las 12 empuñaduras de biblioteca/packs están retiradas y no entran en el catálogo", () => {
    expect(RETIRED_GRIPS).toHaveLength(12);
    for (const id of RETIRED_GRIPS) {
      expect(KIT_RETIRED.has(id)).toBe(true);
      expect(gen.kit.byId.get(id)?.slot).toBe("Device"); // sigue en el manifest: los guardados viejos la resuelven
    }
    const pool = devicePool();
    for (const id of RETIRED_GRIPS) expect(pool).not.toContain(id);
    // quedan las 4 empuñaduras con nombre y stats propias + el bípode plegable 77a
    expect(pool).toEqual(expect.arrayContaining(["k-device-foregrip-01", "k-device-foregrip-02", "k-att-foregrip-east", "k-att-foregrip-west", "acc:bipod-fold"]));
  });

  it("sin ids ni nombres duplicados (es/en) y sin luces, lásers ni lanzadores en la categoría", () => {
    const pool = devicePool();
    expect(pool.length).toBeGreaterThan(0);
    expect(new Set(pool).size).toBe(pool.length);
    const prev = getLang();
    try {
      for (const lang of ["es", "en"] as const) {
        setLang(lang);
        const names = pool.map((id) => accName(id));
        expect(names.every((n) => n.trim().length > 0 && n !== t("acc.factory"))).toBe(true);
        expect(new Set(names.map((n) => n.toLocaleLowerCase())).size, `${lang}: ${names.join(", ")}`).toBe(pool.length);
      }
    } finally { setLang(prev); }
    for (const id of pool) {
      expect(isLight(id)).toBe(false);
      const def = accessory(id);
      if (def) { expect(def.kind).toBe("device"); expect(def.ubgl).toBeUndefined(); expect(def.legendary).not.toBe(true); }
      expect(/laser|flashlight/i.test(id)).toBe(false);
    }
  });

  it("nada generado (kit o no-kit) usa las piezas retiradas; todo device generado está en el catálogo", () => {
    const pool = new Set(devicePool());
    let withDev = 0;
    for (const w of ws) {
      const id = w.parts.find((p) => p.role === "device")?.from ?? w.tweaks.device?.id ?? null;
      if (!id) continue;
      withDev++;
      expect(RETIRED_GRIPS).not.toContain(id);
      expect(pool.has(id), `${w.name}: ${id}`).toBe(true);
    }
    expect(withDev).toBeGreaterThan(0);
  });

  it("cada pieza del catálogo se puede montar en alguna arma, queda en banda y se desmonta", () => {
    const pool = devicePool();
    for (const id of pool) {
      let ok = 0;
      for (const w of ws) {
        const f = canMount(gen, w, { kind: "device", id });
        if (!f.ok) { expect(f.reason).toMatch(/^acc\./); continue; }
        const c = structuredClone(w);
        expect(accZones(gen, c)).toContain("device");
        attach(gen, c, newAcc("device", id));
        expect(mountedAcc(c, "device")).toBe(id);
        expect(inBand(gen, c)).toBe(true);
        const back = detach(gen, c, "device");
        expect(back?.id).toBe(id);
        expect(inBand(gen, c)).toBe(true);
        ok++;
        if (ok >= 3) break;
      }
      expect(ok, `${id} no encaja en ninguna de las ${ws.length} armas`).toBeGreaterThan(0);
    }
  });
});

describe("guardados con empuñaduras retiradas (fallback)", () => {
  const game = (weapons: SavedWeapon[], bank: { uid: number; kind: "device"; id: string }[]) => ({
    version: SAVE_VERSION, savedAt: "", name: "t", playSeconds: 0, credits: 0, weapons, active: 0, bank,
    shop: { spent: 0, history: [] }, settings: {}, lang: "es", pixelLevel: 64,
  });

  it("parseSave conserva armas y banco con ids retirados; refresh no falla y se pueden desmontar/resolver", () => {
    const kit = structuredClone(ws.find((w) => w.layout === "kit" && w.parts.some((p) => p.role === "device")) ?? ws.find((w) => w.layout === "kit")!);
    const i = kit.parts.findIndex((p) => p.role === "device");
    if (i >= 0) kit.parts[i] = { role: "device", from: RETIRED_GRIPS[4] }; else kit.parts.push({ role: "device", from: RETIRED_GRIPS[4] });
    gen.refresh(kit);
    const long = structuredClone(ws.find((w) => w.layout !== "kit" && w.type === "rifle")!);
    long.tweaks = { ...long.tweaks, device: { id: RETIRED_GRIPS[0], at: [0.2, -0.03] }, deviceZone: [0.2, -0.03] };
    gen.refresh(long);
    const beforeKit = mountedAcc(kit, "device"), beforeLong = mountedAcc(long, "device");
    expect(beforeKit).toBe(RETIRED_GRIPS[4]);
    expect(beforeLong).toBe(RETIRED_GRIPS[0]);
    const r = parseSave(JSON.stringify(game(
      [{ spec: kit, ammo: 1, area: "equip", index: 0 }, { spec: long, ammo: 1, area: "pack", index: 0 }],
      [{ uid: 77, kind: "device", id: RETIRED_GRIPS[2] }],
    )));
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.data.weapons).toHaveLength(2);
    expect(mountedAcc(r.data.weapons[0].spec, "device")).toBe(beforeKit);
    expect(mountedAcc(r.data.weapons[1].spec, "device")).toBe(beforeLong);
    expect(r.data.bank.map((a) => a.id)).toEqual([RETIRED_GRIPS[2]]);
    expect(accName(RETIRED_GRIPS[2]).length).toBeGreaterThan(0);
    // El taller no monta la retirada en armas nuevas (motivo acc.*, sin lanzar), pero la desmonta de la guardada.
    expect(canMount(gen, long, { kind: "device", id: RETIRED_GRIPS[1] }).ok).toBe(false);
    const c = structuredClone(r.data.weapons[1].spec);
    const out = detach(gen, c, "device");
    expect(out?.id).toBe(RETIRED_GRIPS[0]);
  });
});

describe("donantes con GLB propio (silenciadores MK23 y SMGSUPP)", () => {
  const accDir = (f: string) => fileURLToPath(new URL(`../assets/weapons/misc/acc/${f}`, import.meta.url));

  it("todas las piezas del catálogo con GLB tienen su archivo en assets/weapons/misc/acc", () => {
    const withGlb = ACCESSORIES.filter((a) => a.glb);
    expect(withGlb.length).toBeGreaterThanOrEqual(13);
    for (const a of withGlb) expect(existsSync(accDir(a.glb!)), a.glb).toBe(true);
  });

  it("acc:sup-mk23 y acc:sup-compact son silenciadores de su clase y se montan en banda", () => {
    const cases = [["acc:sup-mk23", "pistol", ["pistol"], "sup_mk23.glb"], ["acc:sup-compact", "smg", ["smg"], "sup_smgsupp.glb"]] as const;
    for (const [id, type, kinds, glb] of cases) {
      const def = ACCESSORIES.find((a) => a.id === id)!;
      expect(def.kind).toBe("muzzle");
      expect(def.quiet).toBe(true);
      expect(def.for).toEqual([...kinds]);
      expect(def.glb).toBe(glb);
      expect(def.center).toBe(true);
      let ok = 0;
      for (const w of ws) {
        const f = canMount(gen, w, { kind: "muzzle", id });
        if (f.ok) {
          expect(tipoManejo(w)).toBe(type);   // (un subfusil bullpup lleva los accesorios de subfusil)
          const c = structuredClone(w);
          attach(gen, c, newAcc("muzzle", id));
          expect(mountedAcc(c, "muzzle")).toBe(id);
          expect(inBand(gen, c)).toBe(true);
          expect(c.muzzle).toBe(id);
          ok++;
          if (ok >= 2) break;
        } else if (tipoManejo(w) !== type) expect(f.reason).toMatch(/^acc\.(wrongType|noFit|caliber)$/);
      }
      expect(ok, `${id} no se pudo montar`).toBeGreaterThan(0);
    }
  });
});
