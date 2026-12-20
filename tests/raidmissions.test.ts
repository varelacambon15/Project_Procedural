// Modo Raid: partidas con identidad y misiones diarias/semanales (lógica pura).
import { describe, expect, it } from "vitest";
import {
  EFFORT_CAP, ELITE_KINDS, MISSION_KINDS, MISSION_KIND_SUBJECTS, RAID_TRAITS, applySignal, claimMission, dailyMissions, dailyRaid, expiresAt,
  missionText, missionsAt, newMissionState, raidRunOptions, refreshMissions, rollRaid, streakBonus, weeklyMissions, type Mission,
} from "../src/game/raidmissions";
import { generateRaid, roomEnemies, rng } from "../src/game/raidgen";
import { periodKeys } from "../src/game/contracts";

const days = (from: Date, n: number) => Array.from({ length: n }, (_, i) => new Date(from.getFullYear(), from.getMonth(), from.getDate() + i, 12));
const YEAR = days(new Date(2026, 0, 1), 365);
const keyOf = (m: Mission) => `${m.kind}:${m.subject ?? ""}`;

/** Lo que da UNA incursión media (medido con el generador real: enemigos por sala y salas por partida). */
function perRaid() {
  let rooms = 0, timed = 0, enemies = 0, kinds: Record<string, number> = {}, elites = 0; const N = 200;
  for (let s = 1; s <= N; s++) {
    const run = rollRaid(s), map = generateRaid(s, raidRunOptions(run));
    for (const r of map.rooms.filter((x) => x.kind === "fight")) { rooms++; if (r.goal === "timed") timed++; for (const k of r.enemies) { enemies++; kinds[k] = (kinds[k] ?? 0) + 1; if ((ELITE_KINDS as readonly string[]).includes(k)) elites++; } }
  }
  kinds = Object.fromEntries(Object.entries(kinds).map(([k, v]) => [k, v / N]));
  return { rooms: rooms / N, timed: timed / N, kills: enemies / N, kinds, elites: elites / N };
}

describe("partida Raid con identidad", () => {
  it("determinista por semilla y la del día igual para todos", () => {
    expect(rollRaid(42)).toEqual(rollRaid(42));
    expect(dailyRaid("2026-12-18")).toEqual(dailyRaid("2026-12-18"));
    expect(dailyRaid("2026-12-18")).not.toEqual(dailyRaid("2026-12-19"));
  });
  it("variedad en 500 semillas: todos los temas, rasgos y disposiciones; 1–2 modificadores; nombres distintos", () => {
    const rs = Array.from({ length: 500 }, (_, i) => rollRaid(i + 1));
    expect(new Set(rs.map((r) => r.theme)).size).toBe(10);
    expect(new Set(rs.map((r) => r.trait)).size).toBe(Object.keys(RAID_TRAITS).length);
    expect(new Set(rs.map((r) => r.layout)).size).toBeGreaterThanOrEqual(4);
    for (const r of rs) { expect(r.mods.length).toBeLessThanOrEqual(2); expect(new Set(r.mods).size).toBe(r.mods.length); expect(r.rooms).toBeGreaterThanOrEqual(4); expect(r.rooms).toBeLessThanOrEqual(8); }
    expect(new Set(rs.map((r) => r.name.es)).size).toBeGreaterThan(60);
  });
  it("el rasgo pesa según el tema (identidad): en datacore, apagón/torretas salen más que en foundry", () => {
    const rs = Array.from({ length: 4000 }, (_, i) => rollRaid(i + 1));
    const share = (th: string, tr: string[]) => { const t = rs.filter((r) => r.theme === th); return t.filter((r) => tr.includes(r.trait)).length / t.length; };
    expect(share("datacore", ["apagon", "torretas"])).toBeGreaterThan(share("foundry", ["apagon", "torretas"]) * 2);
  });
  it("el mapa se monta con generateRaid y respeta tema y número de salas", () => {
    for (let s = 1; s <= 30; s++) {
      const run = rollRaid(s), map = generateRaid(s, raidRunOptions(run));
      expect(map.theme).toBe(run.theme);
      expect(map.rooms.filter((r) => r.kind === "fight" || r.kind === "boss").length).toBeGreaterThanOrEqual(run.rooms - 1);
    }
  });
});

describe("misiones diarias y semanales", () => {
  it("3 diarias y 2 semanales, deterministas por fecha local y estables a cualquier hora del día", () => {
    for (const d of YEAR.slice(0, 60)) {
      const a = missionsAt(d), b = missionsAt(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59)), c = missionsAt(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 1));
      expect(a.daily).toHaveLength(3); expect(a.weekly).toHaveLength(2);
      expect(b).toEqual(a); expect(c).toEqual(a);
    }
  });
  it("una diaria nunca repite (tipo + sujeto) a una semanal de su semana ni a otra diaria del día (un año entero)", () => {
    for (const d of YEAR) {
      const { daily, weekly } = missionsAt(d), w = new Set(weekly.map(keyOf));
      for (const m of daily) expect(w.has(keyOf(m)), `${periodKeys(d).day} ${keyOf(m)}`).toBe(false);
      expect(new Set(daily.map(keyOf)).size).toBe(3);
    }
  });
  it("cambian: en un año salen todos los tipos y nunca dos días seguidos con el mismo set", () => {
    const all = YEAR.map((d) => missionsAt(d).daily);
    expect(new Set(all.flat().map((m) => m.kind))).toEqual(new Set(MISSION_KINDS));
    let same = 0; for (let i = 1; i < all.length; i++) if (all[i].map(keyOf).sort().join() === all[i - 1].map(keyOf).sort().join()) same++;
    expect(same).toBe(0);
  });
  it("los tipos de enemigo pedidos salen de verdad en las incursiones (tabla de roomEnemies)", () => {
    const seen = new Set<string>(); const r = rng(5);
    for (let i = 0; i < 3000; i++) for (const k of roomEnemies(r, i % 6, 6, i % 3)) seen.add(k);
    for (const k of MISSION_KIND_SUBJECTS) expect(seen.has(k), k).toBe(true);
  });
  it("esfuerzo razonable: una diaria cabe en ≤3 incursiones medias y una semanal en ≤15 (medido con el generador)", () => {
    const p = perRaid();
    const per: Record<string, number> = { kills: p.kills, headshots: p.kills * 0.25, elites: p.elites, noReloadRooms: p.rooms * 0.4, timedRooms: p.timed, bosses: 1, raidsWon: 1 };
    for (const d of YEAR.filter((_, i) => i % 7 === 0)) {
      const { daily, weekly } = missionsAt(d);
      for (const m of [...daily, ...weekly]) {
        const rate = m.kind === "kindKills" ? p.kinds[m.subject!] ?? 0 : per[m.kind];
        expect(rate, `${m.kind}/${m.subject}`).toBeGreaterThan(0);
        expect(m.goal / rate, `${m.id} ${keyOf(m)} meta ${m.goal}, ${rate.toFixed(2)}/incursión`).toBeLessThanOrEqual(EFFORT_CAP[m.period]);
      }
    }
  });
  it("las semanales pagan más que las diarias (por misión) y dan llave de incursión", () => {
    for (const d of YEAR.filter((_, i) => i % 7 === 0)) {
      const { daily, weekly } = missionsAt(d);
      expect(Math.min(...weekly.map((m) => m.reward.credits))).toBeGreaterThan(Math.max(...daily.map((m) => m.reward.credits)));
      for (const m of weekly) expect(m.reward.raidKeys).toBe(1);
    }
  });
  it("texto ES/EN con el número y el sujeto, sin huecos", () => {
    const m = { id: "x", period: "daily", kind: "kindKills", subject: "sniper", goal: 8, reward: { credits: 1, raidKeys: 0 } } as Mission;
    expect(missionText(m, "es")).toBe("Abate 8 francotiradores"); expect(missionText(m, "en")).toBe("Kill 8 snipers");
    for (const d of YEAR.slice(0, 30)) for (const x of [...missionsAt(d).daily, ...missionsAt(d).weekly]) for (const l of ["es", "en"] as const) expect(missionText(x, l)).not.toMatch(/\{|\}|undefined/);
  });
  it("caducan: diaria a la medianoche local, semanal el lunes a las 00:00", () => {
    const now = new Date(2026, 11, 18, 15, 30); // viernes
    const { daily, weekly } = missionsAt(now);
    expect(expiresAt(daily[0], now)).toEqual(new Date(2026, 11, 19));
    expect(expiresAt(weekly[0], now)).toEqual(new Date(2026, 11, 21));
    expect(expiresAt(weekly[0], new Date(2026, 11, 21, 0, 0))).toEqual(new Date(2026, 11, 28)); // el lunes ya cuenta la nueva
  });
});

describe("progreso, cobro y racha", () => {
  const full = (s: ReturnType<typeof newMissionState>) => {
    const ms = [...dailyMissions(s.day, s.week)];
    for (const m of ms) applySignal(s, m.kind === "kindKills" ? { byKind: { [m.subject!]: m.goal } } : { [m.kind]: m.goal });
  };
  it("avanza sin pasarse, cobra una sola vez y no cobra sin terminar", () => {
    const s = newMissionState(new Date(2026, 11, 18, 10));
    const [m] = dailyMissions(s.day, s.week);
    expect(claimMission(s, m.id)).toBeNull();
    const sig = m.kind === "kindKills" ? { byKind: { [m.subject!]: m.goal * 5 } } : { [m.kind]: m.goal * 5 };
    const done = applySignal(s, sig);
    expect(done.map((x) => x.id)).toContain(m.id); expect(s.progress[m.id]).toBe(m.goal);
    expect(claimMission(s, m.id)).toEqual(m.reward); expect(claimMission(s, m.id)).toBeNull();
    expect(applySignal(s, sig).map((x) => x.id)).not.toContain(m.id); // (ya hecha: no se vuelve a anunciar)
  });
  it("al cambiar de día se borra lo diario y se conserva lo semanal; al cambiar de semana, todo", () => {
    let s = newMissionState(new Date(2026, 11, 18, 10));
    const w = weeklyMissions(s.week)[0];
    applySignal(s, w.kind === "kindKills" ? { byKind: { [w.subject!]: 1 } } : { [w.kind]: 1 }); full(s);
    s = refreshMissions(s, new Date(2026, 11, 19, 9));
    expect(Object.keys(s.progress).some((id) => id.startsWith("daily:"))).toBe(false);
    expect(s.progress[w.id]).toBeGreaterThan(0);
    s = refreshMissions(s, new Date(2026, 11, 21, 0, 1));
    expect(s.progress).toEqual({});
  });
  it("racha: +1 por día seguido con las 3 diarias; se rompe si falla un día; bonificación con tope", () => {
    let s = newMissionState(new Date(2026, 11, 14, 10));
    for (let d = 14; d <= 17; d++) { s = refreshMissions(s, new Date(2026, 11, d, 10)); full(s); }
    expect(s.streak).toBe(4);
    s = refreshMissions(s, new Date(2026, 11, 19, 10)); // el 18 no jugó
    expect(s.streak).toBe(0); full(s); expect(s.streak).toBe(1);
    expect([1, 2, 6, 20].map(streakBonus)).toEqual([0, 0.1, 0.5, 0.5]);
  });
});
