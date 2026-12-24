// Encargo 77b: accesorios propios 77a — catálogo por clase, perfiles dentro de la banda de poder y
// migración de las linternas/láseres que quedaran bajo el cañón en partidas guardadas.
import { claseDe, tipoManejo } from "../src/weapons/clase";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WeaponGenerator } from "../src/weapons/generator";
import { ACCESSORIES } from "../src/weapons/accessories";
import { accZones, attach, canMount, inBand, mountedAcc, newAcc, type AccItem } from "../src/weapons/accbank";
import { migrateDeviceLights, parseSave, SAVE_VERSION, type SavedWeapon } from "../src/game/save";
import type { Manifest } from "../src/weapons/types";

const manifest = JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest;
const gen = new WeaponGenerator(manifest);
const many = (n: number) => Array.from({ length: n }, (_, s) => gen.generate(s * 37 + 11));

const PIECES = ["acc:comp-vent", "acc:brake-short", "acc:flashhider-c", "acc:weight", "acc:comp-slide", "acc:brake-mini", "acc:choke-full", "acc:choke-mod", "acc:choke-cyl", "acc:breach", "acc:bipod-fold"];
const def = (id: string) => ACCESSORIES.find((a) => a.id === id)!;

describe("catálogo 77a", () => {
  it("las 11 piezas están dadas de alta con su ranura, su clase y su GLB", () => {
    expect(ACCESSORIES.filter((a) => PIECES.includes(a.id))).toHaveLength(11);
    expect(def("acc:bipod-fold").kind).toBe("device");
    expect(def("acc:bipod-fold").deploy).toBe(true);
    for (const id of PIECES.filter((x) => x !== "acc:bipod-fold")) { expect(def(id).kind).toBe("muzzle"); expect(def(id).glb).toMatch(/\.glb$/); }
    // Clases: revólver / pistola / escopeta; bípode ametralladora, francotirador y fusil
    for (const id of ["acc:comp-vent", "acc:brake-short", "acc:flashhider-c", "acc:weight"]) expect(def(id).for).toEqual(["revolver"]);
    for (const id of ["acc:comp-slide", "acc:brake-mini"]) expect(def(id).for).toEqual(["pistol"]);
    for (const id of ["acc:choke-full", "acc:choke-mod", "acc:choke-cyl", "acc:breach"]) expect(def(id).for).toEqual(["shotgun"]);
    expect(def("acc:bipod-fold").for).toEqual(["lmg", "sniper", "rifle"]);
  });

  it("las piezas de boca nunca se ofrecen fuera de su clase (muzzleOptions)", () => {
    for (const w of many(60)) {
      for (const id of PIECES) {
        const d = def(id);
        if (d.kind !== "muzzle") continue;
        // (la lista puede ser vacía por motivos legítimos: cañón sin rosca, boca integrada, tubo de 8 cartuchos…;
        //  lo que nunca puede pasar es ofrecer la pieza a una clase que no la admite)
        if (gen.muzzleOptions(w).includes(id)) expect(d.for!.includes(tipoManejo(w))).toBe(true);
      }
    }
  });

  it("lo que no encaja se rechaza siempre con motivo (acc.*)", () => {
    for (const w of many(60)) for (const id of PIECES) {
      const f = canMount(gen, w, { kind: def(id).kind as "muzzle" | "device", id });
      if (!f.ok) expect(f.reason).toMatch(/^acc\./);
    }
  });

  it("los chokes y piezas de revólver no se salen de su clase ni tocan otras armas", () => {
    const rev = many(120).find((w) => w.type === "revolver" && accZones(gen, w).includes("muzzle"))!;
    expect(gen.muzzleOptions(rev)).toContain("acc:comp-vent");
    expect(gen.muzzleOptions(rev)).not.toContain("acc:choke-full");
    const esc = many(120).find((w) => w.type === "shotgun" && accZones(gen, w).includes("muzzle"))!;
    expect(gen.muzzleOptions(esc)).toContain("acc:choke-full");
    expect(gen.muzzleOptions(esc)).not.toContain("acc:comp-vent");
    const rifle = many(120).find((w) => w.type === "rifle")!;
    expect(gen.muzzleOptions(rifle)).not.toContain("acc:choke-full");
    expect(gen.muzzleOptions(rifle)).not.toContain("acc:comp-vent");
  });
});

describe("perfiles dentro de la banda de poder", () => {
  it("montar cualquier pieza 77a en un arma de su clase deja el arma dentro de su banda (±5 %)", () => {
    let mounts = 0;
    for (const w of many(150)) {
      for (const id of PIECES) {
        const kind = def(id).kind as "muzzle" | "device";
        if (!canMount(gen, w, { kind, id }).ok) continue;
        const c = structuredClone(w);
        attach(gen, c, newAcc(kind, id, "comun"));
        expect(inBand(gen, c)).toBe(true);
        expect(mountedAcc(c, kind)).toBe(id);
        mounts++;
      }
    }
    expect(mounts).toBeGreaterThan(50);
  });

  it("el bípode solo se ofrece con zona bajo el cañón y montado se queda en banda", () => {
    let n = 0;
    for (const w of many(150)) {
      const f = canMount(gen, w, { kind: "device", id: "acc:bipod-fold" });
      if (!f.ok) {
        if (w.type === "pistol" || w.type === "revolver") expect(accZones(gen, w)).not.toContain("device");
        continue;
      }
      expect(["lmg", "sniper", "rifle"]).toContain(claseDe(w));
      const c = structuredClone(w);
      attach(gen, c, newAcc("device", "acc:bipod-fold", "rara"));
      expect(mountedAcc(c, "device")).toBe("acc:bipod-fold");
      expect(inBand(gen, c)).toBe(true);
      n++;
    }
    expect(n).toBeGreaterThan(5);
  });
});

describe("migración: linternas y láseres fuera de «Bajo el cañón»", () => {
  const game = (weapons: SavedWeapon[], bank: AccItem[]) => ({
    version: SAVE_VERSION, savedAt: "", name: "t", playSeconds: 0, credits: 0, weapons, active: 0, bank,
    shop: { spent: 0, history: [] }, settings: {}, lang: "es", pixelLevel: 64,
  });

  it("un arma con linterna en device la lleva a la ranura light si está libre", () => {
    const w = many(60).find((x) => x.type !== "pistol" && x.type !== "revolver")!;
    const spec = structuredClone(w);
    gen.refresh(spec); // (primero el repaso normal; luego simulo la partida vieja: luz bajo el cañón y ranura 4 libre)
    spec.tweaks.light = null;
    spec.tweaks.lightZone = null;
    spec.tweaks.device = { id: "pa-light-compact", at: [0.2, -0.03] };
    const r = parseSave(JSON.stringify(game([{ spec, ammo: 3, area: "equip", index: 0 }], [])));
    expect(r.ok).toBe(true); if (!r.ok) return;
    const s = r.data.weapons[0].spec;
    expect(s.tweaks.device).toBeNull();
    expect(s.tweaks.light?.id).toBe("pa-light-compact");
    expect(mountedAcc(s, "light")).toBe("pa-light-compact");
    expect(mountedAcc(s, "device")).toBeNull();
    expect(r.data.bank).toHaveLength(0);
    expect(inBand(gen, s)).toBe(true);
  });

  it("si la ranura light está ocupada, la pieza vuelve al banco (con uid nuevo que no choca)", () => {
    const w = many(60).find((x) => x.type !== "pistol" && x.type !== "revolver")!;
    const spec = structuredClone(w);
    gen.refresh(spec);
    spec.tweaks.device = { id: "pa-laser-mini", at: [0.15, -0.02] };
    spec.tweaks.light = { id: "pa-light-long", at: [0.3, 0], side: true };
    const r = parseSave(JSON.stringify(game([{ spec, ammo: 2, area: "pack", index: 1 }], [{ uid: 41, kind: "optic", id: "acc:reddot", rarity: "rara" }])));
    expect(r.ok).toBe(true); if (!r.ok) return;
    const s = r.data.weapons[0].spec;
    expect(s.tweaks.device).toBeNull();
    expect(s.tweaks.light?.id).toBe("pa-light-long");
    expect(r.data.bank).toHaveLength(2);
    const ejected = r.data.bank.find((a) => a.id === "pa-laser-mini")!;
    expect(ejected.kind).toBe("light");
    expect(ejected.uid).toBeGreaterThan(41);
  });

  it("migrateDeviceLights no toca las armas que no llevan luz bajo el cañón", () => {
    const weapons: SavedWeapon[] = many(20).map((spec, i) => ({ spec, ammo: 1, area: "pack", index: i }));
    const before = JSON.stringify(weapons);
    expect(migrateDeviceLights(weapons, [])).toBe(0);
    expect(JSON.stringify(weapons)).toBe(before);
  });

  it("las armas del kit con linterna en su pieza de dispositivo también se reparan", () => {
    const w = many(200).find((x) => x.layout === "kit" && x.parts.some((p) => p.role === "device"));
    if (!w) return; // (si ninguna semilla sale con pieza de dispositivo, nada que comprobar)
    const spec = structuredClone(w);
    gen.refresh(spec);
    const i = spec.parts.findIndex((p) => p.role === "device");
    spec.parts[i] = { role: "device", from: "k-device-flashlight-01" };
    spec.tweaks.light = null;
    spec.tweaks.lightZone = null;
    spec.tweaks.device = null;
    const r = parseSave(JSON.stringify(game([{ spec, ammo: 1, area: "equip", index: 0 }], [])));
    expect(r.ok).toBe(true); if (!r.ok) return;
    const s = r.data.weapons[0].spec;
    expect(s.parts.some((p) => p.role === "device")).toBe(false);
    expect(s.tweaks.light?.id).toBe("k-device-flashlight-01");
  });
});
