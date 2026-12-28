// Migración de la reclasificación de equipamiento a granadas (encargo 25).
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { SAVE_VERSION, parseSave } from "../src/game/save";
import { GADGET_GRENADE_KINDS, GRENADE_CARRY_MAX, GRENADE_KINDS, GRENADE_KIND_LIST, GrenadePouch, GRENADE_RARITY, refreshGrenade, type GrenadeSpec, canCarryGrenade, isGadgetGrenade, makeGrenade } from "../src/game/grenades";
import { GADGET_KINDS, GADGET_KIND_LIST, gadgetSpecForGrenade, makeGadget } from "../src/game/gadgets";
import { getLang, hasKey, setLang, t } from "../src/i18n";
import { WeaponGenerator } from "../src/weapons/generator";
import type { Manifest } from "../src/weapons/types";

const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);
const movedGadget = (uid: number, kind: string, seed: number) => ({ uid, kind, rarity: "rara", seed, power: 100 + uid, duration: 10, radius: 3 + uid / 10, charges: 2, recharge: 12 });
const baseOld = (extra: Record<string, unknown> = {}) => ({
  version: 2, savedAt: "", name: "Vieja", playSeconds: 10, credits: 0,
  weapons: [], active: 0, bank: [], shop: { spent: 0, history: [] }, settings: {}, lang: "es", pixelLevel: 64,
  ...extra,
});

describe("reclasificación de equipamiento a granadas", () => {
  it("migra una partida antigua: la mina rara pasa a granadas y la torreta sigue en equipamiento", () => {
    const old = baseOld({
      grenades: [], grenadeActive: -1,
      gadgets: [
        { uid: 1, kind: "turret", rarity: "comun", seed: 11, power: 26, duration: 12, radius: 18, charges: 1, recharge: 22 },
        { uid: 2, kind: "mine", rarity: "rara", seed: 22, power: 500, duration: 30, radius: 3.5, charges: 2, recharge: 14 },
      ],
      gadgetActive: 1,
    });
    const r = parseSave(JSON.stringify(old));
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.data.version).toBe(SAVE_VERSION);
    expect(r.data.gadgets?.map((g) => g.kind)).toEqual(["turret"]);
    expect(r.data.grenades?.map((g) => g.kind)).toEqual(["mine"]);
    const mine = r.data.grenades![0];
    expect(mine.rarity).toBe("rara");
    expect(mine.seed).toBe(22);
    expect(mine.charges).toBe(2);
    expect(mine.damage).toBe(Math.round(GRENADE_KINDS.mine.damage * GRENADE_RARITY.rara.mult * 1.08)); // (27/12: 500 era el número viejo; lo guardado baja al límite de hoy)
    expect(mine.uid).toBeGreaterThan(2);
    expect(r.data.grenadeActive).toBe(0);
    expect(r.data.gadgetActive).toBe(-1);
  });

  it("migra los 5 tipos con la mochila llena (8 equipos y 8 granadas) sin perder ningún objeto", () => {
    const oldKinds = ["orb", "knife", "mine", "chain", "harpoon"];
    const keptKinds = ["turret", "shield", "hook"];
    const existing = ["frag", "incendiary", "shock", "cluster", "singularity", "sticky", "time", "dirfrag"]
      .map((kind, i) => ({ uid: 101 + i, kind, rarity: "comun", seed: 30 + i, damage: 50 + i, radius: 5, charges: 2, recharge: 10, fuse: 1.5 }));
    const gadgets = [...keptKinds.map((k, i) => ({ ...movedGadget(11 + i, k, 70 + i), rarity: "comun" })), ...oldKinds.map((k, i) => movedGadget(1 + i, k, 50 + i))];
    const old = baseOld({
      grenades: existing, grenadeActive: -1,
      gadgets,
      gadgetActive: 5, // la mina (índice 5 = 3 equipos que se quedan + orb, knife, mine), que se va a granadas
    });
    const r = parseSave(JSON.stringify(old));
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.dropped).toBe(0);
    expect(r.data.gadgets?.map((g) => g.kind)).toEqual(keptKinds);
    expect(r.data.gadgetActive).toBe(-1);
    // 8 granadas que ya tenía + las 5 reclasificadas: ninguna se corta por el tope de 8
    expect(r.data.grenades).toHaveLength(13);
    expect(r.data.grenades!.slice(0, 8)).toEqual(existing.map((g) => refreshGrenade(g as GrenadeSpec))); // (27/12: recargas al mínimo de hoy)
    const moved = r.data.grenades!.slice(8);
    expect(moved.map((g) => g.kind)).toEqual(oldKinds);
    for (let i = 0; i < oldKinds.length; i++) {
      const k = oldKinds[i], g = moved[i], src = gadgets[3 + i];
      expect(g.rarity).toBe("rara"); expect(g.seed).toBe(src.seed); expect(g.damage).toBe(Math.min(src.power, Math.round(GRENADE_KINDS[k as "mine"].damage * GRENADE_RARITY.rara.mult * 1.08)));
      expect(g.radius).toBe(src.radius); expect(g.charges).toBe(src.charges); expect(g.recharge).toBe(refreshGrenade(g).recharge); expect(g.recharge).toBeGreaterThanOrEqual(src.recharge);
      expect(g.fuse).toBe(GRENADE_KINDS[k as keyof typeof GRENADE_KINDS].fuse);
    }
    expect(new Set(r.data.grenades!.map((g) => g.uid)).size).toBe(13);
    expect(r.data.grenades!.slice(8).every((g) => g.uid > 108)).toBe(true);
    expect(r.data.grenadeActive).toBe(10); // la mina activa (índice 10 = 8 previas + orb, knife, mine) pasa a ser la granada activa
    // Guardar y volver a cargar no re-migra ni pierde nada
    const again = parseSave(JSON.stringify(r.data));
    expect(again.ok).toBe(true); if (!again.ok) return;
    expect(again.data.grenades).toEqual(r.data.grenades);
    expect(again.data.gadgets).toEqual(r.data.gadgets);
    expect(again.data.grenadeActive).toBe(10);
  });

  it("reasigna el activo si seguía en un equipo que no cambia, y respeta la granada activa que ya había", () => {
    const kept = baseOld({
      grenades: [], grenadeActive: -1,
      gadgets: [{ ...movedGadget(5, "turret", 1), rarity: "comun" }, movedGadget(6, "mine", 2)],
      gadgetActive: 0,
    });
    const a = parseSave(JSON.stringify(kept));
    expect(a.ok).toBe(true); if (!a.ok) return;
    expect(a.data.gadgetActive).toBe(0);
    expect(a.data.grenades?.map((g) => g.kind)).toEqual(["mine"]);
    expect(a.data.grenadeActive).toBe(-1);

    const hadNade = baseOld({
      grenades: [{ uid: 40, kind: "frag", rarity: "comun", seed: 1, damage: 100, radius: 5, charges: 2, recharge: 9, fuse: 1.6 }],
      grenadeActive: 0,
      gadgets: [movedGadget(6, "mine", 2)], gadgetActive: 0,
    });
    const b = parseSave(JSON.stringify(hadNade));
    expect(b.ok).toBe(true); if (!b.ok) return;
    expect(b.data.gadgets).toEqual([]);
    expect(b.data.gadgetActive).toBe(-1);
    expect(b.data.grenadeActive).toBe(0);
    expect(b.data.grenades?.map((g) => g.kind)).toEqual(["frag", "mine"]);
  });

  it("el catálogo queda reclasificado: los 5 son granadas, no salen como equipamiento y se pueden lanzar", () => {
    expect(GADGET_GRENADE_KINDS).toEqual(["orb", "knife", "mine", "chain", "harpoon"]);
    expect(GRENADE_KIND_LIST).toHaveLength(26);
    expect(GADGET_KIND_LIST).toHaveLength(24); // (28/12: sin el dron de asalto, aparcado por el usuario)
    for (const k of GADGET_GRENADE_KINDS) {
      expect(isGadgetGrenade(k)).toBe(true);
      expect(GRENADE_KIND_LIST).toContain(k);
      expect(GADGET_KIND_LIST).not.toContain(k);
      expect(GRENADE_KINDS[k].damage).toBeGreaterThan(0);
    }
    // La generación aleatoria de equipamiento nunca devuelve uno de los 5; las granadas sí los generan
    for (let seed = 1; seed <= 300; seed++) expect(isGadgetGrenade(makeGadget(seed).kind)).toBe(false);
    for (const k of GADGET_GRENADE_KINDS) {
      // Stats y spec de lanzamiento: mismo tipo/efecto en gadgetfx, con potencia y radio de la granada
      const g = makeGrenade(7, k, "rara");
      expect(g.kind).toBe(k); expect(g.damage).toBeGreaterThan(0); expect(g.charges).toBeGreaterThan(0); expect(g.recharge).toBeGreaterThan(0);
      expect(GADGET_KINDS[k].duration).toBeGreaterThanOrEqual(0);
      const spec = gadgetSpecForGrenade(g);
      expect(spec).toMatchObject({ uid: g.uid, kind: k, rarity: g.rarity, seed: g.seed, power: g.damage, radius: g.radius, charges: g.charges, recharge: g.recharge, duration: GADGET_KINDS[k].duration });
      // Se lanza con la bolsa de granadas: gasta cargas y se recargan solas
      const pouch = new GrenadePouch(null); pouch.equip(g); pouch.charges = g.charges;
      for (let i = 0; i < g.charges; i++) expect(pouch.use()).toBe(true);
      expect(pouch.use()).toBe(false);
      pouch.update(g.recharge + 0.01); expect(pouch.charges).toBe(1);
    }
  });

  it("un arma guardada de un tipo que ya no existe se aparta sin tocar lo demás", () => {
    const ok = gen.generate(424242, "rifle"), retirada = { ...gen.generate(7, "shotgun"), type: "retirada" };
    const r = parseSave(JSON.stringify(baseOld({
      weapons: [{ spec: retirada, ammo: 1, area: "equip", index: 0 }, { spec: ok, ammo: 1, area: "equip", index: 1 }], active: 0,
      grenades: [], grenadeActive: -1, gadgets: [movedGadget(9, "harpoon", 77)], gadgetActive: 0,
    })), true);
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.data.weapons.map((w) => w.spec.type)).toEqual(["rifle"]);
    expect(r.data.grenades?.map((g) => g.kind)).toEqual(["harpoon"]); // (el arpón eléctrico es una granada y se queda)
  });

  it("el botín elige entre 19 granadas y el equipamiento generable son 21 tipos", () => {
    expect(GRENADE_KIND_LIST).toHaveLength(26);
    expect(GADGET_KIND_LIST).toHaveLength(24); // (28/12: sin el dron de asalto, aparcado por el usuario)
    for (const k of GADGET_GRENADE_KINDS) {
      expect(GRENADE_KIND_LIST).toContain(k);
      expect(GADGET_KIND_LIST).not.toContain(k);
    }
  });

  it("el tope de granadas (compra, recogida y guardado) es 16: la mochila migrada 8+8 no queda bloqueada", () => {
    // Antes de la reclasificación cabían 8 granadas y 8 equipos; los 5 tipos movidos podían ocupar los 8 huecos de equipo.
    expect(GRENADE_CARRY_MAX).toBe(16);
    for (let n = 0; n < 16; n++) expect(canCarryGrenade(n), `con ${n}`).toBe(true);
    expect(canCarryGrenade(16)).toBe(false);
    const nades = Array.from({ length: 17 }, (_, i) => ({ uid: 200 + i, kind: "frag", rarity: "comun", seed: i, damage: 50, radius: 4, charges: 2, recharge: 10, fuse: 1.5 }));
    const r = parseSave(JSON.stringify(baseOld({ grenades: nades, grenadeActive: -1 })));
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.data.grenades).toHaveLength(GRENADE_CARRY_MAX);
    expect(r.data.grenades!.map((g) => g.uid)).toEqual(nades.slice(0, GRENADE_CARRY_MAX).map((g) => g.uid));
    // El aviso de tope (ES/EN) y la limpieza de textos reclasificados
    const prev = getLang();
    try {
      setLang("en"); expect(t("gr.full")).toContain("16");
      setLang("es"); expect(t("gr.full")).toContain("16");
      for (const k of GADGET_GRENADE_KINDS) { expect(hasKey("en", `gr.d.${k}`)).toBe(false); expect(hasKey("es", `gr.d.${k}`)).toBe(false); }
    } finally { setLang(prev); }
  });
});

// Encargo 82b: los saves anteriores a la marca `bossGuaranteed` (encargo 82) cargan, pero al morir en Incursión la
// legendaria del jefe se habría borrado de la mochila. La migración protege de forma conservadora TODAS las
// legendarias de esos saves: no se pueden distinguir de las garantizadas de jefe.
describe("migración de legendarias sin marca (encargo 82b)", () => {
  const spec = (rid: string) => ({ type: "rifle", parts: [{ role: "body" }], rarity: { id: rid }, stats: {}, paint: {}, name: "Prueba" });

  it("un save anterior a la marca protege sus legendarias al cargar y no toca el resto", () => {
    const old = {
      version: 3, savedAt: "", name: "Sin marca", playSeconds: 1, credits: 0,
      weapons: [
        { spec: spec("legendaria"), ammo: 1, area: "pack", index: 0 },
        { spec: spec("epica"), ammo: 1, area: "storage", index: 1 },
      ],
      active: 0, bank: [], shop: { spent: 0, history: [] }, settings: {}, lang: "es", pixelLevel: 64,
    };
    const r = parseSave(JSON.stringify(old));
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.data.version).toBe(SAVE_VERSION);
    const marked = (r.data.weapons[0].spec as { bossGuaranteed?: boolean }).bossGuaranteed;
    expect(marked).toBe(true);
    expect((r.data.weapons[1].spec as { bossGuaranteed?: boolean }).bossGuaranteed).toBeUndefined();
  });

  it("un save ya marcado conserva su marca tal cual (no se re-migra)", () => {
    const cur = {
      version: SAVE_VERSION, savedAt: "", name: "Marcada", playSeconds: 1, credits: 0,
      weapons: [
        { spec: { ...spec("legendaria"), bossGuaranteed: true }, ammo: 1, area: "pack", index: 0 },
        { spec: spec("legendaria"), ammo: 1, area: "pack", index: 1 },
      ],
      active: 0, bank: [], shop: { spent: 0, history: [] }, settings: {}, lang: "es", pixelLevel: 64,
    };
    const r = parseSave(JSON.stringify(cur));
    expect(r.ok).toBe(true); if (!r.ok) return;
    const marked = (w: { spec: unknown }) => (w.spec as { bossGuaranteed?: boolean }).bossGuaranteed;
    expect(marked(r.data.weapons[0])).toBe(true);
    expect(marked(r.data.weapons[1])).toBeUndefined(); // en v4 la marca es exacta: una legendaria normal no se protege
  });
});

// Tarea 12: las súperes por módulos pasan a fichas cada 5 niveles; la migración conserva lo ya desbloqueado.
describe("migración de fichas de súper y Spirit Nova", () => {
  const base = (extra: Record<string, unknown>) => ({ version: 4, savedAt: "", name: "Fichas", playSeconds: 1, credits: 0, weapons: [], active: 0, bank: [], shop: { spent: 0, history: [] }, settings: {}, lang: "es", pixelLevel: 64, ...extra });
  it("v4 → v5: conserva las súperes desbloqueadas y reparte fichas retroactivas por nivel", () => {
    const r = parseSave(JSON.stringify(base({ progress: { level: 37, xp: 12, skills: {} }, supersOwned: ["overload", "storm", "spirit", "inventado"], records: { survival: 20, defense: 15 } })));
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.data.version).toBe(SAVE_VERSION);
    expect(r.data.supersOwned).toEqual(["overload", "storm", "spirit", "inventado"]);
    expect(r.data.progress!.level).toBe(37); expect(r.data.progress!.xp).toBe(12);
    expect(r.data.progress!.superTokens).toBe(5); // nivel 37 = 7 fichas; 2 súperes de sorteo ya desbloqueadas (Spirit Nova no cuenta)
    expect(r.data.records).toEqual({ survival: 20, defense: 15, shaft: 0, gallery: 0 });
  });
  it("no quita nada si ya había más súperes que fichas por nivel; el superId antiguo cuenta como una", () => {
    const r = parseSave(JSON.stringify(base({ progress: { level: 3, xp: 0, skills: {} }, supersOwned: ["overload", "storm", "aegis"] })));
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.data.supersOwned).toEqual(["overload", "storm", "aegis"]);
    expect(r.data.progress!.superTokens).toBe(0);
    const legacy = parseSave(JSON.stringify(base({ progress: { level: 10, xp: 0, skills: {} }, superId: "chrono" })));
    expect(legacy.ok).toBe(true); if (!legacy.ok) return;
    expect(legacy.data.progress!.superTokens).toBe(1); // 2 ganadas - 1 (chrono → timestop)
  });
  it("un guardado v5 conserva sus fichas sin recalcularlas", () => {
    const r = parseSave(JSON.stringify({ ...base({ progress: { level: 60, xp: 0, skills: {}, superTokens: 3 }, supersOwned: ["overload"] }), version: SAVE_VERSION }));
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.data.progress!.superTokens).toBe(3);
  });
});
