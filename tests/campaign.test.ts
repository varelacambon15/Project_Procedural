import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WeaponGenerator } from "../src/weapons/generator";
import type { Manifest, RarityId } from "../src/weapons/types";
import { Inventory, makeItem } from "../src/game/inventory";
import { isBossLegendary } from "../src/game/tension";
import { deliverCampaignLoot } from "../src/game/campaignloot";
import {
  ALL_LEVEL_IDS, CHALLENGE_TYPES, LEVELS_PER_STAGE, STAGES, STAGE_COUNT, campaignDone, challengeClears, challengeEligible, challengeGoal, challengePool, challengeTypesOf, finishLevel, generateLevel,
  isUnlocked, levelId, levelPos, migrateCampaign, newCampaign, planLevel, rollChallenge, stageChallenges, totalChallenges, totalChallengeTypes, validateLevels, type CampaignLevel,
} from "../src/game/campaign";
import { WAVE_MODIFIERS } from "../src/game/wavemods";
import { SAVE_VERSION, parseSave } from "../src/game/save";

const win = { completed: true, seconds: 100, damageTaken: 0, chest: true };
const SEEDS = Array.from({ length: 50 }, (_, i) => i + 1);
/** Todos los niveles de la campaña (10 etapas × 10 niveles) para unas semillas. */
const all = (seeds: readonly number[] = SEEDS) => seeds.flatMap((s) => STAGES.flatMap((_, i) => Array.from({ length: LEVELS_PER_STAGE }, (_, k) => generateLevel(i + 1, k + 1, s))));
const inRoomTypes = (l: CampaignLevel) => l.objectives.filter((o) => o.type !== "extract").map((o) => o.type);
/** Fixture de nivel con la cadena que queramos (para probar la lógica, no el generador). */
const fixture = (objectives: CampaignLevel["objectives"], id = "e1-l1", credits = 300): CampaignLevel =>
  ({ id, theme: "datacore", rooms: 5, difficulty: 0, mod: null, objectives, reward: { credits, rarity: "rara", firstBonus: 2 } });

describe("campaña Into the ProcNet: tabla de etapas", () => {
  it("8 etapas con su escenario, su jefe y sus recompensas; 80 niveles con id e{etapa}-l{n}", () => {
    expect(STAGE_COUNT).toBe(8); expect(LEVELS_PER_STAGE).toBe(10);
    expect(STAGES.map((s) => s.id)).toEqual(["e1", "e2", "e3", "e4", "e5", "e6", "e7", "e8"]);
    expect(STAGES.map((s) => s.theme)).toEqual(["datacore", "foundry", "archive", "skyline", "biolab", "reactor", "nexus", "citadel"]);
    expect(STAGES.map((s) => s.boss)).toEqual(["warden", "mech", "jefe_archivista", "butcher", "carrion", "overcharge", "polymorph", "core"]);
    expect(STAGES.filter((s) => s.bossTodo).map((s) => s.id)).toEqual([]); // (jefes propios: ya no queda ninguno provisional)
    expect(STAGES.map((s) => s.difficulty)).toEqual([0, 0, 1, 1, 1, 2, 2, 2]);
    // jefe de e1–e7: épica garantizada; jefe final (e8): legendaria garantizada solo la primera vez
    expect(STAGES.slice(0, 7).every((s) => s.bossReward.rarity === "epica" && !s.bossReward.once)).toBe(true);
    expect(STAGES[7].bossReward).toEqual({ credits: 1600, rarity: "legendaria", once: true });
    expect(STAGES.every((s) => s.reward.credits > 0 && s.reward.firstBonus === 2)).toBe(true);
    expect(ALL_LEVEL_IDS).toHaveLength(80);
    expect(ALL_LEVEL_IDS.slice(9, 11)).toEqual(["e1-l10", "e2-l1"]);
    expect(ALL_LEVEL_IDS.at(-1)).toBe("e8-l10");
    for (const id of ALL_LEVEL_IDS) expect(levelId(levelPos(id)!.e, levelPos(id)!.n)).toBe(id);
    for (const bad of ["h1", "", "x", "e0-l1", "e9-l1", "e1-l0", "e1-l11", "e1-l1x", "e1"]) expect(levelPos(bad)).toBeNull();
  });
});

describe("campaña Into the ProcNet: generador de niveles", () => {
  it("determinista: misma etapa, nivel y semilla → mismo nivel; id y tema correctos", () => {
    for (const [e, n] of [[1, 2], [3, 4], [5, 5], [1, 1]]) {
      const a = generateLevel(e, n, 12345);
      expect(generateLevel(e, n, 12345)).toEqual(a); expect(JSON.stringify(generateLevel(e, n, 12345))).toBe(JSON.stringify(a));
      expect(a.id).toBe(`e${e}-l${n}`); expect(a.theme).toBe(STAGES[e - 1].theme);
    }
    expect(() => generateLevel(0, 1, 1)).toThrow(RangeError); expect(() => generateLevel(1, 11, 1)).toThrow(RangeError);
  });
  it("semillas distintas varían (rejugable)", () => {
    for (let e = 1; e <= STAGE_COUNT; e++) for (let n = 1; n <= LEVELS_PER_STAGE; n++) expect(new Set(SEEDS.map((s) => JSON.stringify(generateLevel(e, n, s)))).size).toBeGreaterThan(1);
  });
  it("los 80 niveles × 50 semillas pasan la validación", () => {
    for (const seed of SEEDS) { const levels = all([seed]); expect(levels).toHaveLength(80); expect(validateLevels(levels)).toEqual([]); }
    const dup = validateLevels(all()); expect(dup).toHaveLength(80 * 49); expect(dup.every((m) => /repetido/.test(m))).toBe(true); // (juntas, solo «chocan» los ids: el id es por etapa y nivel)
  });
  it("niveles 1–9: 2–4 objetivos distintos del pool que acaban en extract, sin el mismo tipo dos veces seguidas", () => {
    const pool = ["clear", "eliminate", "hack", "destroy", "retrieve", "survive", "escort", "zone", "sabotage", "collect", "chase", "power", "precision", "rescue"];
    for (const l of all()) {
      const types = l.objectives.map((o) => o.type);
      expect(types.filter((t, i) => t === types[i - 1])).toEqual([]); // (ninguno repetido seguido, en ningún nivel)
      if (l.id.endsWith("-l10")) continue;
      expect(types.at(-1)).toBe("extract"); expect(types).not.toContain("boss");
      const inRoom = inRoomTypes(l);
      expect(inRoom.length).toBeGreaterThanOrEqual(2); expect(inRoom.length).toBeLessThanOrEqual(4);
      expect(new Set(inRoom).size).toBe(inRoom.length);
      for (const t of inRoom) expect(pool).toContain(t);
      expect(l.rooms).toBeGreaterThanOrEqual(inRoom.length); expect(l.rooms).toBeGreaterThanOrEqual(3); expect(l.rooms).toBeLessThanOrEqual(6);
    }
    // e1-l1 es la entrada: solo objetivos básicos y 3–4 salas
    for (const s of SEEDS) { const l = generateLevel(1, 1, s); for (const t of inRoomTypes(l)) expect(["clear", "hack", "destroy"]).toContain(t); expect(l.rooms).toBeLessThanOrEqual(4); }
  });
  it("nivel 10: 1–2 objetivos cortos y el jefe de la etapa, sin extract", () => {
    for (const s of SEEDS) for (let e = 1; e <= STAGE_COUNT; e++) {
      const l = generateLevel(e, 10, s), types = l.objectives.map((o) => o.type), prev = types.slice(0, -1);
      expect(types.at(-1)).toBe("boss"); expect(l.objectives.at(-1)!.boss).toBe(STAGES[e - 1].boss);
      expect(types).not.toContain("extract"); expect(types).not.toContain("retrieve");
      expect(prev.length).toBeGreaterThanOrEqual(1); expect(prev.length).toBeLessThanOrEqual(2); expect(new Set(prev).size).toBe(prev.length);
      for (const o of l.objectives) {
        if (o.type === "hack") expect(o.hold!).toBeLessThanOrEqual(18);
        if (o.type === "destroy") { expect(o.count).toBe(2); expect(o.hp!).toBeLessThanOrEqual(1130); }
        if (o.type === "survive") expect(o.waves!).toBeLessThanOrEqual(2);
        if (o.type === "eliminate") expect(o.target).toBe("commander");
      }
      expect(l.difficulty).toBe(STAGES[e - 1].difficulty);
      expect(l.reward.credits).toBe(STAGES[e - 1].bossReward.credits);
    }
    // la legendaria del jefe final no va en el nivel (se garantiza la primera vez en finishLevel): las repeticiones dan la rareza normal
    expect(generateLevel(5, 10, 1).reward.rarity).toBe("epica"); expect(generateLevel(1, 10, 1).reward.rarity).toBe("epica");
  });
  it("la dificultad y el modificador crecen con la etapa y el nivel (nunca mod en el nivel del jefe)", () => {
    const modsAt = (e: number) => SEEDS.flatMap((s) => Array.from({ length: LEVELS_PER_STAGE - 1 }, (_, k) => generateLevel(e, k + 1, s))).filter((l) => l.mod !== null).length;
    expect(modsAt(1)).toBeLessThan(modsAt(3)); expect(modsAt(3)).toBeLessThan(modsAt(5));
    for (const s of SEEDS) {
      const seq = Array.from({ length: STAGE_COUNT * LEVELS_PER_STAGE }, (_, g) => generateLevel(Math.floor(g / LEVELS_PER_STAGE) + 1, (g % LEVELS_PER_STAGE) + 1, s));
      for (let g = 1; g < seq.length; g++) expect(seq[g].difficulty).toBeGreaterThanOrEqual(seq[g - 1].difficulty);
      expect(seq[0].difficulty).toBe(0); expect(seq.at(-1)!.difficulty).toBe(2);
      for (const l of seq) { if (l.mod !== null) { expect(l.mod in WAVE_MODIFIERS).toBe(true); expect(l.id.endsWith("-l10")).toBe(false); } if (l.id.endsWith("-l10")) expect(l.mod).toBeNull(); }
    }
    // parámetros: al final de la campaña son al menos tan duros como al principio
    const vals = (e: number, n: number, pick: (l: CampaignLevel) => number | undefined) => SEEDS.map((s) => pick(generateLevel(e, n, s))).filter((v): v is number => v !== undefined);
    const hold = (l: CampaignLevel) => l.objectives.find((o) => o.type === "hack")?.hold, hp = (l: CampaignLevel) => l.objectives.find((o) => o.type === "destroy")?.hp;
    expect(Math.min(...vals(5, 3, hold))).toBeGreaterThanOrEqual(Math.max(...vals(1, 2, hold)));
    expect(Math.min(...vals(5, 3, hp))).toBeGreaterThanOrEqual(Math.max(...vals(1, 2, hp)));
  });
  it("desafíos: los 14 tipos se sortean con umbrales que escalan con etapa y nivel; nunca uno incompatible con el nivel", () => {
    for (const l of all(SEEDS.slice(0, 10))) {
      for (let s = 1; s <= 5; s++) {
        const ch = rollChallenge(l, s); expect(ch).not.toBeNull();
        expect(CHALLENGE_TYPES).toContain(ch!.type);
        expect(challengePool(l)).toContain(ch!.type);
        expect(ch!.reward).toBeGreaterThan(0); expect(ch!.goal).toBeGreaterThanOrEqual(0);
        if (ch!.type === "time") expect(ch!.goal).toBeGreaterThanOrEqual(60);
        if (ch!.type === "nodamage") expect(ch!.goal).toBeGreaterThanOrEqual(40);
        if (ch!.type === "accuracy" || ch!.type === "fullreload") expect(ch!.goal).toBeLessThanOrEqual(85);
      }
      expect(rollChallenge(l, 12345)).toEqual(rollChallenge(l, 12345));
    }
    // el umbral de precisión y el de cabeza suben con la etapa y el nivel (más difíciles)
    expect(challengeGoal("accuracy", generateLevel(8, 9, 1))).toBeGreaterThan(challengeGoal("accuracy", generateLevel(1, 2, 1)));
    expect(challengeGoal("headshots", generateLevel(8, 9, 1))).toBeGreaterThan(challengeGoal("headshots", generateLevel(1, 2, 1)));
    expect(challengeGoal("time", generateLevel(5, 3, 1))).toBeLessThan(challengeGoal("time", generateLevel(1, 2, 1)));
    // sigilo solo donde el nivel tiene alarma; contrarreloj nunca con oleadas largas ni en un nivel de derrumbe
    for (const l of all(SEEDS.slice(0, 6))) {
      if ((l.kind ?? "normal") !== "stealth") expect(challengeEligible("unseen", l)).toBe(false);
      if (l.objectives.some((o) => o.type === "survive" || o.type === "chase") || (l.kind ?? "normal") === "timer") expect(challengeEligible("time", l)).toBe(false);
    }
    const timerLevel = { ...generateLevel(2, 2, 1), kind: "timer" as const };
    expect(challengeEligible("time", timerLevel)).toBe(false);
    // los 14 tipos salen de verdad en algún nivel/semilla de la campaña
    const seen = new Set<string>();
    for (const l of all(SEEDS.slice(0, 20))) for (let s = 1; s <= 20; s++) seen.add(rollChallenge(l, s)!.type);
    expect([...seen].sort()).toEqual([...CHALLENGE_TYPES].sort());
  });
  it("plan de un nivel: los objetivos de sala en orden, el jefe en la última sala, cofre en una sala, mismo plan con la misma semilla", () => {
    for (const l of all(SEEDS.slice(0, 10))) for (const seed of [1, 2, 99, 12345]) {
      const p = planLevel(l, seed);
      expect(p.rooms).toHaveLength(l.rooms);
      const got = p.rooms.filter((r) => r.objective).map((r) => r.objective!.type);
      expect(got).toEqual(l.objectives.filter((o) => o.type !== "extract").map((o) => o.type));
      if (l.objectives.some((o) => o.type === "boss")) expect(p.rooms.at(-1)!.objective!.type).toBe("boss");
      expect(p.chestRoom).toBeGreaterThanOrEqual(1); expect(p.chestRoom).toBeLessThanOrEqual(l.rooms);
      expect(planLevel(l, seed)).toEqual(p);
    }
    const l = generateLevel(2, 3, 3), plans = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((s) => JSON.stringify(planLevel(l, s).rooms.map((r) => r.objective?.type ?? "-")) + planLevel(l, s).chestRoom));
    expect(plans.size).toBeGreaterThan(1);
  });
});

describe("campaña Into the ProcNet: variedad de objetivos (encargo «objetivos variados»)", () => {
  it("en los 10 niveles de una etapa salen al menos 8 objetivos distintos", () => {
    for (const seed of [1, 2, 3, 7, 42, 999]) for (let e = 1; e <= STAGE_COUNT; e++) {
      const types = new Set<string>();
      for (let n = 1; n <= LEVELS_PER_STAGE; n++) for (const o of generateLevel(e, n, seed).objectives) if (o.type !== "boss" && o.type !== "extract") types.add(o.type);
      expect(types.size).toBeGreaterThanOrEqual(8);
    }
  });
  it("dos niveles seguidos de una etapa no comparten combinación (varias semillas)", () => {
    for (const seed of [1, 2, 3, 7, 42, 999]) for (let e = 1; e <= STAGE_COUNT; e++) {
      const keys = Array.from({ length: LEVELS_PER_STAGE }, (_, k) => generateLevel(e, k + 1, seed)).map((l) => l.objectives.map((o) => o.type).filter((t) => t !== "extract" && t !== "boss").sort().join(","));
      for (let n = 1; n < keys.length; n++) expect(keys[n]).not.toBe(keys[n - 1]);
    }
  });
  it("cada etapa tiene 2 objetivos firma que salen 3 veces o más en sus 10 niveles", () => {
    for (const seed of [1, 2, 3, 7, 42, 999]) for (let e = 1; e <= STAGE_COUNT; e++) {
      const count = new Map<string, number>();
      for (let n = 1; n <= LEVELS_PER_STAGE; n++) for (const o of generateLevel(e, n, seed).objectives) if (o.type !== "boss" && o.type !== "extract") count.set(o.type, (count.get(o.type) ?? 0) + 1);
      expect([...count.values()].filter((v) => v >= 3).length).toBeGreaterThanOrEqual(2);
    }
  });
  it("cada tipo nuevo se genera con sus parámetros válidos", () => {
    for (const seed of [1, 5, 17, 88]) for (let e = 1; e <= STAGE_COUNT; e++) for (let n = 1; n <= LEVELS_PER_STAGE; n++) {
      for (const o of generateLevel(e, n, seed).objectives) {
        if (o.type === "escort") { expect(o.count!).toBeGreaterThan(0); expect(o.hp!).toBeGreaterThan(0); }
        if (o.type === "zone") { expect(o.hold!).toBeGreaterThan(0); expect(o.count!).toBeGreaterThan(0); }
        if (o.type === "sabotage") { expect(o.count!).toBeGreaterThanOrEqual(2); expect(o.hold!).toBeGreaterThan(0); }
        if (o.type === "collect") expect(o.count!).toBeGreaterThan(0);
        if (o.type === "chase") expect(o.hold!).toBeGreaterThan(0);
        if (o.type === "power") { expect(o.order).toHaveLength(o.count!); expect(new Set(o.order).size).toBe(o.count); }
        if (o.type === "precision") { expect(o.count!).toBeGreaterThan(0); expect(o.hold!).toBeGreaterThan(0); }
        if (o.type === "rescue") expect(o.hold!).toBeGreaterThan(0);
      }
    }
  });
});

describe("campaña Into the ProcNet: progreso, desafíos y recompensas", () => {
  it("desbloqueo lineal: e1-l1 abierto; l(n+1) al acabar ln; e(k+1)-l1 al vencer al jefe; y la primera vez paga más", () => {
    let s = newCampaign();
    expect(ALL_LEVEL_IDS.filter((id) => isUnlocked(s, id))).toEqual(["e1-l1"]);
    expect(isUnlocked(s, "h1")).toBe(false); expect(isUnlocked(s, "e9-l1")).toBe(false);
    const L1 = generateLevel(1, 1, 7);
    const fail = finishLevel(s, L1, { ...win, completed: false });
    expect(fail.rewards.credits).toBe(0); expect(fail.state.levels["e1-l1"].runs).toBe(1); expect(isUnlocked(fail.state, "e1-l2")).toBe(false);
    const a = finishLevel(fail.state, L1, { ...win, chest: false, seconds: 999, damageTaken: 999 });
    expect(a.rewards.firstClear).toBe(true); expect(a.rewards.unlocked).toBe("e1-l2"); expect(a.rewards.credits).toBe(L1.reward.credits * 2);
    s = a.state; expect(isUnlocked(s, "e1-l2")).toBe(true); expect(isUnlocked(s, "e1-l3")).toBe(false); expect(isUnlocked(s, "e2-l1")).toBe(false); expect(challengeClears(s, "e1-l1")).toBe(0);
    // repetir sin desafío: sin bonus de primera vez
    const b = finishLevel(s, L1, win);
    expect(b.rewards.firstClear).toBe(false); expect(b.rewards.challenge).toBeNull();
    expect(b.rewards.credits).toBe(L1.reward.credits); expect(b.state.levels["e1-l1"].bestTime).toBe(100);
    expect(fail.state).not.toBe(b.state); expect(challengeClears(fail.state, "e1-l1")).toBe(0); // (no muta el estado de entrada)
    s = b.state;
    // hasta el jefe de la etapa 1 no se abre la etapa 2
    for (const n of [2, 3, 4]) { s = finishLevel(s, generateLevel(1, n, 7), win).state; expect(isUnlocked(s, `e1-l${n + 1}`)).toBe(true); expect(isUnlocked(s, "e2-l1")).toBe(false); }
    const boss = finishLevel(s, generateLevel(1, 10, 7), win);
    expect(boss.rewards.unlocked).toBe("e2-l1"); expect(isUnlocked(boss.state, "e2-l1")).toBe(true); expect(isUnlocked(boss.state, "e2-l2")).toBe(false);
    expect(stageChallenges(boss.state, 1)).toBe(0); expect(stageChallenges(boss.state, 2)).toBe(0); expect(totalChallenges(boss.state)).toBe(0);
    expect(campaignDone(boss.state)).toBe(false);
  });
  it("un desafío solo paga si se completa el nivel; se guardan veces superado y tipos distintos", () => {
    const l = fixture([{ type: "clear" }, { type: "extract" }]);
    const ch = { type: "headshots" as const, goal: 3, met: true, reward: 90 };
    // partida fallida: no paga ni guarda
    const f = finishLevel(newCampaign(), l, { ...win, completed: false, challenge: ch });
    expect(f.rewards.credits).toBe(0); expect(f.rewards.challenge).toBeNull(); expect(challengeClears(f.state, "e1-l1")).toBe(0);
    // primera vez con desafío: base ×2 + recompensa del desafío; tipo nuevo
    const a = finishLevel(newCampaign(), l, { ...win, challenge: ch });
    expect(a.rewards.challenge).toEqual({ type: "headshots", goal: 3, reward: 90, first: true });
    expect(a.rewards.credits).toBe(l.reward.credits * 2 + 90); expect(challengeClears(a.state, "e1-l1")).toBe(1); expect(challengeTypesOf(a.state, "e1-l1")).toBe(1);
    // repetir el mismo tipo: paga otra vez y suma una superación, pero no un tipo nuevo
    const b = finishLevel(a.state, l, { ...win, challenge: ch });
    expect(b.rewards.credits).toBe(l.reward.credits + 90); expect(challengeClears(b.state, "e1-l1")).toBe(2); expect(challengeTypesOf(b.state, "e1-l1")).toBe(1);
    // otro tipo: segundo tipo distinto
    const c = finishLevel(b.state, l, { ...win, challenge: { type: "chest", goal: 0, met: true, reward: 40 } });
    expect(c.rewards.challenge!.first).toBe(true); expect(challengeTypesOf(c.state, "e1-l1")).toBe(2);
    // desafío no superado: ni paga ni cuenta
    const d = finishLevel(c.state, l, { ...win, challenge: { type: "accuracy", goal: 80, met: false, reward: 70 } });
    expect(d.rewards.challenge).toBeNull(); expect(d.rewards.credits).toBe(l.reward.credits); expect(challengeClears(d.state, "e1-l1")).toBe(3); expect(challengeTypesOf(d.state, "e1-l1")).toBe(2);
    // totales de campaña
    expect(totalChallenges(d.state)).toBe(3); expect(totalChallengeTypes(d.state)).toBe(2);
  });
  it("jefes: épica garantizada en e1–e7; la legendaria del jefe final solo la primera vez; campaña completa", () => {
    let s = newCampaign();
    for (const id of ALL_LEVEL_IDS.slice(0, -1)) {
      const r = finishLevel(s, generateLevel(levelPos(id)!.e, levelPos(id)!.n, 7), win);
      expect(r.rewards.guaranteed).toBe(false);
      if (id.endsWith("-l10")) { expect(r.rewards.rarity).toBe("epica"); expect(r.state.finalReward).toBe(false); }
      s = r.state;
    }
    expect(campaignDone(s)).toBe(false); expect(isUnlocked(s, "e8-l10")).toBe(false); // (etapa 8: «coming soon», ver stageComingSoon)
    const f = finishLevel(s, generateLevel(8, 10, 7), win);
    expect(f.rewards.guaranteed).toBe(true); expect(f.rewards.rarity).toBe("legendaria"); expect(f.rewards.unlocked).toBeNull();
    expect(campaignDone(f.state)).toBe(true);
    // (ya no se repite: la legendaria garantizada solo la primera vez; después, la rareza normal de la etapa)
    const again = finishLevel(f.state, generateLevel(8, 10, 8), win);
    expect(again.rewards.guaranteed).toBe(false); expect(again.rewards.rarity).toBe("epica"); expect(again.rewards.firstClear).toBe(false);
    expect(again.rewards.credits).toBe(generateLevel(8, 10, 8).reward.credits);
  });
  it("migración: las estrellas antiguas se descartan sin romper el guardado y se conserva el progreso", () => {
    const m = migrateCampaign({ finalReward: true, levels: {
      h1: { done: true, stars: ["chest", "time"], bestTime: 250, runs: 3 }, h2: { done: false, stars: ["time"], bestTime: null, runs: 2 },
      h3: { done: true, stars: ["nodamage"], bestTime: 300, runs: 1 }, h4: { done: false, stars: [], bestTime: null, runs: 0 },
      h5: { done: true, stars: ["chest", "time", "nodamage"], bestTime: 400, runs: 5 } } });
    expect(Object.keys(m.levels)).toHaveLength(10); // el jefe (antes l5) pasa a l10 y los intermedios quedan superados
    expect(m.finalReward).toBe(true);
    expect(m.levels["e1-l1"]).toEqual({ done: true, challenges: { clears: 0, types: [] }, bestTime: 250, runs: 3 });
    expect(m.levels["e1-l2"]).toEqual({ done: false, challenges: { clears: 0, types: [] }, bestTime: null, runs: 2 });
    expect(m.levels["e1-l3"]).toEqual({ done: true, challenges: { clears: 0, types: [] }, bestTime: 300, runs: 1 });
    expect(m.levels["e1-l4"]).toEqual({ done: false, challenges: { clears: 0, types: [] }, bestTime: null, runs: 0 });
    expect(m.levels["e1-l10"]).toEqual({ done: true, challenges: { clears: 0, types: [] }, bestTime: 400, runs: 5 });
    expect(m.levels["e1-l5"]).toEqual({ done: true, challenges: { clears: 0, types: [] }, bestTime: null, runs: 0 });
    expect(migrateCampaign(JSON.parse(JSON.stringify(m))).levels).toEqual(m.levels); // cargar otra vez no mueve nada
    expect(challengeClears(m, "e1-l1")).toBe(0); expect(totalChallenges(m)).toBe(0);
    // el progreso migrado desbloquea lo que le toca (el jefe de e1 está hecho, así que e2-l1 se abre; e1-l5 queda cerrado
    // porque en este guardado raro h4 no está hecho) y puede seguir jugando
    expect(isUnlocked(m, "e2-l1")).toBe(true); expect(isUnlocked(m, "e2-l2")).toBe(false); expect(isUnlocked(m, "e1-l5")).toBe(false); expect(isUnlocked(m, "e1-l4")).toBe(true);
    const next = finishLevel(m, generateLevel(2, 1, 3), win);
    expect(next.rewards.unlocked).toBe("e2-l2"); expect(next.state.finalReward).toBe(true);
    expect(campaignDone(m)).toBe(false);
  });
  it("migración suave: partidas sin campaña o con datos raros; desafíos válidos y datos raros → estado válido", () => {
    expect(migrateCampaign(undefined)).toEqual(newCampaign());
    expect(migrateCampaign("x")).toEqual(newCampaign());
    const m = migrateCampaign({ finalReward: 1, levels: { h1: { done: true, stars: ["chest", "chest", "oro"], bestTime: -3, runs: 2.6 }, h2: { done: false, stars: ["time"] }, zz: { done: true }, h6: { done: true } } });
    expect(m.finalReward).toBe(false);
    expect(m.levels["e1-l1"]).toEqual({ done: true, challenges: { clears: 0, types: [] }, bestTime: null, runs: 2 });
    expect(m.levels["e1-l2"].challenges).toEqual({ clears: 0, types: [] }); // (sin completar no hay desafíos)
    expect(m.levels.zz).toBeUndefined(); expect(m.levels["e1-l6"]).toBeUndefined(); expect(Object.keys(m.levels).sort()).toEqual(["e1-l1", "e1-l2"]);
    // guardado nuevo: se conservan los desafíos válidos; si un nivel viene con el id viejo y el nuevo, gana el nuevo
    const n = migrateCampaign({ levels: {
      "e2-l3": { done: true, challenges: { clears: 2, types: ["headshots", "chest", "dragon", "headshots"] }, bestTime: 200, runs: 1 },
      "e11-l1": { done: true }, h3: { done: true, stars: ["chest"], bestTime: 1, runs: 1 },
      "e1-l3": { done: true, challenges: { clears: 1, types: ["melee"] }, bestTime: 2, runs: 4 } } });
    expect(n.levels["e2-l3"]).toEqual({ done: true, challenges: { clears: 2, types: ["headshots", "chest"] }, bestTime: 200, runs: 1 });
    expect(n.levels["e11-l1"]).toBeUndefined(); expect(n.levels["e1-l3"]).toEqual({ done: true, challenges: { clears: 1, types: ["melee"] }, bestTime: 2, runs: 4 });
    // datos raros en un id nuevo
    const r = migrateCampaign({ levels: { "e3-l1": { done: "sí", stars: ["dragon", 5, "chest"], challenges: { clears: -2, types: ["accuracy", 7, "accuracy"] }, bestTime: "x", runs: -2 } } });
    expect(r.levels["e5-l1"]).toEqual({ done: false, challenges: { clears: 0, types: ["accuracy"] }, bestTime: null, runs: 0 });
    expect(() => totalChallenges(r)).not.toThrow();
  });
  it("de diez etapas a ocho: cada una se lleva su progreso, laberinto y arena se descartan y no se repite al recargar", () => {
    const h = { done: true, challenges: { clears: 1, types: ["melee"] }, bestTime: 9, runs: 1 };
    const m = migrateCampaign({ per: 10, records: ["e3", "e4", "e10"], levels: { "e2-l10": h, "e3-l2": h, "e4-l1": h, "e5-l1": h, "e6-l1": h, "e8-l1": h, "e10-l10": h } });
    expect(Object.keys(m.levels).sort()).toEqual(["e2-l10", "e3-l1", "e4-l1", "e5-l2", "e8-l10"]); expect(m.records).toEqual(["e5", "e8"]);
    expect(migrateCampaign(JSON.parse(JSON.stringify(m)))).toEqual(m);
    // el laboratorio sigue abierto tras la fundición aunque el archivo y las azoteas estén por hacer
    expect(isUnlocked(m, "e5-l1")).toBe(true); expect(isUnlocked(m, "e3-l1")).toBe(true); expect(isUnlocked(m, "e3-l10")).toBe(false); /* (3-1 a 3-10, hechos por adelantado: ADELANTO) */ expect(finishLevel(newCampaign(), generateLevel(2, 10, 1), win).rewards.unlocked).toBe("e5-l1");
  });
  it("el guardado conserva la campaña y sus desafíos", () => {
    const L = generateLevel(4, 2, 7);
    const st = finishLevel(newCampaign(), L, { ...win, challenge: { type: "accuracy", goal: 60, met: true, reward: 100 } }).state;
    expect(st.levels["e4-l2"].challenges).toEqual({ clears: 1, types: ["accuracy"] });
    const r = parseSave(JSON.stringify({ version: SAVE_VERSION, weapons: [], campaign: st }));
    expect(r.ok && migrateCampaign(r.data.campaign)).toEqual(st);
  });
});

describe("campaña Into the ProcNet: entrega del botín del jefe", () => {
  const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);
  let seed = 100;
  const mkRoll = (calls: RarityId[]) => (rarity: RarityId) => { calls.push(rarity); return makeItem(gen.generate(seed++, undefined, rarity), 1); };

  it("e8-l10 garantiza legendaria marcada como botín de jefe y la guarda; repetirlo da la épica normal sin marca", () => {
    const res = finishLevel(newCampaign(), generateLevel(8, 10, 7), win);
    expect(res.rewards.guaranteed).toBe(true);
    const inv = new Inventory(), calls: RarityId[] = [];
    const it = deliverCampaignLoot(res.rewards, inv, mkRoll(calls))!;
    expect(calls).toEqual(["legendaria"]);
    expect(it.spec.rarity.id).toBe("legendaria");
    expect(isBossLegendary(it)).toBe(true);
    expect(inv.all).toContain(it);
    const again = finishLevel(res.state, generateLevel(8, 10, 8), win);
    expect(again.rewards.guaranteed).toBe(false);
    const inv2 = new Inventory(), calls2: RarityId[] = [];
    const it2 = deliverCampaignLoot(again.rewards, inv2, mkRoll(calls2))!;
    expect(calls2).toEqual(["epica"]);
    expect(it2.spec.rarity.id).toBe("epica");
    expect(isBossLegendary(it2)).toBe(false);
    expect(inv2.all).toContain(it2);
  });

  it("otros niveles y jefes no garantizan legendaria ni la marcan", () => {
    for (const [e, n] of [[1, 1], [5, 10], [7, 10]] as const) {
      const res = finishLevel(newCampaign(), generateLevel(e, n, 7), win);
      expect(res.rewards.guaranteed).toBe(false);
      const inv = new Inventory(), calls: RarityId[] = [];
      const it = deliverCampaignLoot(res.rewards, inv, mkRoll(calls))!;
      expect(calls, `${e}-${n}`).toEqual([res.rewards.rarity]);
      expect(it.spec.rarity.id, `${e}-${n}`).toBe(res.rewards.rarity);
      expect(isBossLegendary(it), `${e}-${n}`).toBe(false);
      expect(inv.all).toContain(it);
    }
  });

  it("sin botín no entrega nada; con inventario y almacén llenos la legendaria no se pierde y el guardado la conserva", () => {
    let called = 0;
    expect(deliverCampaignLoot({ rarity: null, guaranteed: false }, new Inventory(), () => { called++; throw new Error("no debe tirar"); })).toBeNull();
    expect(called).toBe(0);

    const inv = new Inventory(), filler = gen.generate(7, undefined, "comun");
    for (const area of [inv.equip, inv.pack, inv.storage]) for (let i = 0; i < area.length; i++) area[i] = makeItem(filler, 1);
    const res = finishLevel(newCampaign(), generateLevel(8, 10, 7), win);
    const it = deliverCampaignLoot(res.rewards, inv, mkRoll([]))!;
    expect(isBossLegendary(it)).toBe(true);
    expect(inv.storage[inv.storage.length - 1]).toBe(it); // desborda el almacén por encima del tope en vez de perderse
    const saved = { version: SAVE_VERSION, savedAt: "", name: "Botín", playSeconds: 1, credits: 0,
      weapons: [{ spec: it.spec, ammo: it.ammo, area: "storage", index: 0 }], active: 0, bank: [], shop: { spent: 0, history: [] },
      settings: {}, lang: "es", pixelLevel: 64 };
    const r = parseSave(JSON.stringify(saved));
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.data.weapons[0].spec.rarity.id).toBe("legendaria");
    expect(isBossLegendary({ ...it, spec: r.data.weapons[0].spec })).toBe(true);
  });
});
