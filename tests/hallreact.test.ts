import { describe, expect, it } from "vitest";
import { STAGES } from "../src/game/campaign";
import {
  BOSS_TROPHIES, TROPHY_STAGE_IDS, buildHallSummary, emptyHallSummary, formatRecord, lastRunEvent, lastRunModeKey,
  lastRunMood, lastRunSignature, sanitiseLastRun, sanitiseRecords, trophyState, visibleTrophies,
} from "../src/game/hallreact";

describe("hall que reacciona: trofeos de jefe (★4)", () => {
  it("el catálogo reutiliza los ids reales de etapa y jefe de campaign", () => {
    expect(BOSS_TROPHIES).toHaveLength(STAGES.length);
    expect(TROPHY_STAGE_IDS).toEqual(STAGES.map((s) => s.id));
    for (const [i, t] of BOSS_TROPHIES.entries()) {
      expect(t.boss, t.stage).toBe(STAGES[i].boss);
      expect(t.theme, t.stage).toBe(STAGES[i].theme);
    }
  });

  it("trophyState/visibleTrophies encienden solo las etapas poseídas (ids desconocidos, fuera)", () => {
    const bosses = new Set(["e1", "e3", "no-existe"]);
    const st = trophyState(bosses);
    expect(st).toHaveLength(STAGES.length);
    expect(st.filter((s) => s.owned).map((s) => s.stage)).toEqual(["e1", "e3"]);
    expect(visibleTrophies(bosses).map((t) => t.stage)).toEqual(["e1", "e3"]);
    expect(trophyState(emptyHallSummary().bosses).every((s) => !s.owned)).toBe(true);
    expect(trophyState(new Set(TROPHY_STAGE_IDS)).every((s) => s.owned)).toBe(true);
  });
});

describe("hall que reacciona: constructor del resumen (hall-cableado)", () => {
  it("copia los jefes y sanea récords y última partida", () => {
    const bosses = ["e2", "e5"];
    const s = buildHallSummary(bosses, { survival: 9.8, shaft: -2 }, { mode: "raid", won: true, kills: 12, credits: -5, recordBroken: false });
    expect([...s.bosses]).toEqual(["e2", "e5"]);
    expect(s.records).toEqual({ survival: 9, defense: 0, shaft: 0, gallery: 0 });
    expect(s.lastRun).toEqual({ mode: "raid", won: true, kills: 12, credits: 0, recordBroken: false });
    bosses.push("e9");
    expect(s.bosses.has("e9")).toBe(false); // copia, no alias del iterable de entrada
  });

  it("con todo vacío devuelve el resumen apagado", () => {
    expect(buildHallSummary([], undefined, null)).toEqual(emptyHallSummary());
  });
});

describe("hall que reacciona: marcador de récords", () => {
  it("formatRecord pone «—» sin marca y el número con marca", () => {
    expect(formatRecord(0)).toBe("—");
    expect(formatRecord(-3)).toBe("—");
    expect(formatRecord(Number.NaN)).toBe("—");
    expect(formatRecord(7)).toBe("7");
    expect(formatRecord(4.9)).toBe("4");
  });

  it("sanitiseRecords deja enteros ≥ 0 y ausentes a 0", () => {
    expect(sanitiseRecords(undefined)).toEqual({ survival: 0, defense: 0, shaft: 0, gallery: 0 });
    expect(sanitiseRecords({ survival: 12.7, defense: -1, shaft: Number.NaN, gallery: 3 }))
      .toEqual({ survival: 12, defense: 0, shaft: 0, gallery: 3 });
  });
});

describe("hall que reacciona: última partida", () => {
  it("evento y ánimo según ganar/perder y batir récord", () => {
    const base = { mode: "raid", kills: 9, credits: 400 };
    expect(lastRunEvent({ ...base, won: true, recordBroken: false })).toBe("lastRunWon");
    expect(lastRunEvent({ ...base, won: false, recordBroken: false })).toBe("lastRunLost");
    expect(lastRunMood({ ...base, won: true, recordBroken: false })).toBe("excited");
    expect(lastRunMood({ ...base, won: true, recordBroken: true })).toBe("smug");
    expect(lastRunMood({ ...base, won: false, recordBroken: true })).toBe("surprised");
    expect(lastRunMood({ ...base, won: false, recordBroken: false })).toBe("sad");
  });

  it("sanitiseLastRun recorta negativos/NaN y rechaza sin modo", () => {
    expect(sanitiseLastRun(null)).toBeNull();
    expect(sanitiseLastRun({ mode: "", won: true, kills: 1, credits: 1, recordBroken: false })).toBeNull();
    expect(sanitiseLastRun({ mode: "hunt", won: true, kills: -5, credits: Number.NaN, recordBroken: true }))
      .toEqual({ mode: "hunt", won: true, kills: 0, credits: 0, recordBroken: true });
  });

  it("la huella cambia con cualquier cifra y el modo desconocido va tal cual", () => {
    const a = { mode: "raid", won: true, kills: 9, credits: 400, recordBroken: false };
    expect(lastRunSignature(a)).not.toBe(lastRunSignature({ ...a, kills: 10 }));
    expect(lastRunSignature(a)).not.toBe(lastRunSignature({ ...a, recordBroken: true }));
    expect(lastRunModeKey("raid")).toBe("bot.mode.raid");
    expect(lastRunModeKey("modo-que-no-existe")).toBeNull();
  });
});
