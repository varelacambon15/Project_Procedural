// Migración de la reclasificación de equipamiento a granadas (encargo 25).
import { describe, expect, it } from "vitest";
import { SAVE_VERSION, parseSave } from "../src/game/save";
import { GADGET_GRENADE_KINDS, GRENADE_KIND_LIST } from "../src/game/grenades";
import { GADGET_KIND_LIST } from "../src/game/gadgets";

describe("reclasificación de equipamiento a granadas", () => {
  it("migra una partida antigua: la mina rara pasa a granadas y la torreta sigue en equipamiento", () => {
    const old = {
      version: 2, savedAt: "", name: "Vieja", playSeconds: 10, credits: 0,
      weapons: [], active: 0, bank: [], shop: { spent: 0, history: [] }, settings: {}, lang: "es", pixelLevel: 64,
      grenades: [], grenadeActive: -1,
      gadgets: [
        { uid: 1, kind: "turret", rarity: "comun", seed: 11, power: 26, duration: 12, radius: 18, charges: 1, recharge: 22 },
        { uid: 2, kind: "mine", rarity: "rara", seed: 22, power: 500, duration: 30, radius: 3.5, charges: 2, recharge: 14 },
      ],
      gadgetActive: 1,
    };
    const r = parseSave(JSON.stringify(old));
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.data.version).toBe(SAVE_VERSION);
    expect(r.data.gadgets?.map((g) => g.kind)).toEqual(["turret"]);
    expect(r.data.grenades?.map((g) => g.kind)).toEqual(["mine"]);
    const mine = r.data.grenades![0];
    expect(mine.rarity).toBe("rara");
    expect(mine.seed).toBe(22);
    expect(mine.charges).toBe(2);
    expect(mine.damage).toBe(500);
    expect(mine.uid).toBeGreaterThan(2);
    expect(r.data.grenadeActive).toBe(0);
    expect(r.data.gadgetActive).toBe(-1);
  });

  it("el botín elige entre 12 granadas (con la del tiempo) y el equipamiento generable son 15 tipos", () => {
    expect(GRENADE_KIND_LIST).toHaveLength(18);
    expect(GADGET_KIND_LIST).toHaveLength(21);
    for (const k of GADGET_GRENADE_KINDS) {
      expect(GRENADE_KIND_LIST).toContain(k);
      expect(GADGET_KIND_LIST).not.toContain(k);
    }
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
