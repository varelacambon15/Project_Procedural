import { describe, expect, it } from "vitest";
import { DAILY_MODS, DAILY_WEAPONS, WEEK_CHAIN, chainDone, chainEvent, claimWeek, dailyChallenge, dailyCredits, finishDaily, parseChallenges, refreshChallenges, acabaPozo, pozoCreditos, pozoDiario, pozoPuntos } from "../src/game/challenges";

describe("retos con semilla", () => {
  it("el reto diario es el mismo todo el día y cambia de un día a otro", () => {
    expect(dailyChallenge("2026-12-03")).toEqual(dailyChallenge("2026-12-03"));
    const days = Array.from({ length: 30 }, (_, i) => dailyChallenge(`2026-12-${String(i + 1).padStart(2, "0")}`));
    expect(new Set(days.map((d) => d.arena)).size).toBe(30);
    expect(new Set(days.map((d) => d.weapon)).size).toBeGreaterThan(3);
    expect(new Set(days.map((d) => d.mod)).size).toBeGreaterThan(2);
    for (const d of days) { expect(DAILY_WEAPONS).toContain(d.weapon); expect(DAILY_MODS).toContain(d.mod); }
  });

  it("solo el primer intento del día cobra; los demás mejoran el récord", () => {
    const s = refreshChallenges(null, new Date(2026, 11, 3, 10));
    const a = finishDaily(s, 6, 40);
    expect(a).toEqual({ score: 640, record: true, credits: dailyCredits(6) });
    const b = finishDaily(s, 9, 70);
    expect(b.credits).toBe(0); expect(b.record).toBe(true); expect(s.best).toBe(970); expect(s.tries).toBe(2);
    expect(finishDaily(s, 2, 5).record).toBe(false);
    // al día siguiente se reinicia el diario pero no la semana
    s.stage = 1;
    const n = refreshChallenges(s, new Date(2026, 11, 4, 9));
    expect(n.tries).toBe(0); expect(n.paid).toBe(false); expect(n.stage).toBe(1);
    // el lunes siguiente se reinicia la cadena
    expect(refreshChallenges(n, new Date(2026, 11, 7, 9)).stage).toBe(0);
  });

  it("la cadena semanal va en orden y se cobra una sola vez", () => {
    const s = refreshChallenges(null, new Date(2026, 11, 3));
    expect(chainEvent(s, "shaft", 20)).toBe(false); // fuera de orden
    expect(chainEvent(s, "wave", 7)).toBe(false);   // no llega
    expect(chainEvent(s, "wave", 8)).toBe(true);
    expect(chainEvent(s, "shaft", 10)).toBe(true);
    expect(claimWeek(s)).toBe(false);
    expect(chainEvent(s, "raid", 1)).toBe(true);
    expect(chainDone(s)).toBe(true); expect(s.stage).toBe(WEEK_CHAIN.length);
    expect(claimWeek(s)).toBe(true); expect(claimWeek(s)).toBe(false);
  });

  it("el guardado descarta lo que no cuadra", () => {
    expect(parseChallenges(null)).toBeUndefined();
    expect(parseChallenges({ day: 3 })).toBeUndefined();
    expect(parseChallenges({ day: "2026-12-03", week: "2026-11-30", tries: "2", best: 10.7, paid: true, stage: 9, weekPaid: 1 }))
      .toEqual({ day: "2026-12-03", tries: 2, best: 10, paid: true, week: "2026-11-30", stage: 3, weekPaid: false });
  });
});

describe("pozo diario (SHAFT//)", () => {
  it("mismo pozo y arma para todos ese día, distinto cada día", () => {
    expect(pozoDiario("2026-12-25")).toEqual(pozoDiario("2026-12-25")); const s = new Set([...Array(28).keys()].map((i) => pozoDiario(`2026-12-${String(i + 1).padStart(2, "0")}`).seed)); expect(s.size).toBe(28);
  });
  it("puntúa por planta, rapidez y Purgadores; premio solo el primer intento; se reinicia al cambiar de día y se guarda", () => {
    expect(pozoPuntos(5, 600, 0)).toBe(500); expect(pozoPuntos(5, 300, 2)).toBe(700); expect(pozoPuntos(1, 0, 0)).toBe(100);
    const s = refreshChallenges(null, new Date(2026, 11, 25, 12)); expect(s.pozo).toBeUndefined(); const a = acabaPozo(s, 5, 300, 2), b = acabaPozo(s, 3, 9999, 0);
    expect(a).toEqual({ score: 700, record: true, credits: pozoCreditos(5) }); expect(b).toEqual({ score: 300, record: false, credits: 0 }); expect(s.pozo).toEqual({ tries: 2, best: 700, paid: true });
    expect(parseChallenges(JSON.parse(JSON.stringify(s)))!.pozo).toEqual(s.pozo); expect(refreshChallenges(s, new Date(2026, 11, 25, 20)).pozo).toEqual(s.pozo); expect(refreshChallenges(s, new Date(2026, 11, 26, 1)).pozo).toBeUndefined(); expect(pozoCreditos(99)).toBe(450);
  });
});
