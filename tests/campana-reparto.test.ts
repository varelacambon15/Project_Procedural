// Reparto de campaña: invariantes declarados en campaign.ts/campaign.json/procnetlevels.ts
// medidos por tools/campana-reparto.ts (2000 semillas). Aquí, semillas concretas y ligeras.
import { describe, expect, it } from "vitest";
import {
  LEVELS_PER_STAGE, STAGES, STAGE_KINDS, generateLevel, planLevel, validateLevels,
  type CampaignLevel, type ObjectiveType,
} from "../src/game/campaign";
import { rng } from "../src/game/raidgen";
import { HAND_LEVELS, solveHandLevel, toCampaignLevel } from "../src/game/procnetlevels";

const POOL: ObjectiveType[] = ["clear", "eliminate", "hack", "destroy", "retrieve", "survive", "escort", "zone", "sabotage", "collect", "chase", "power", "precision", "rescue"];
const SHORT: ObjectiveType[] = ["clear", "eliminate", "hack", "destroy", "survive", "sabotage", "power", "precision", "rescue"];
// Firma por etapa, tal cual campaign.ts:199-202 (rng + shuffle sobre el pool, 2 primeros).
const shuffle = <T,>(r: () => number, items: readonly T[]) => { const o = [...items]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
const SIGNATURE = STAGES.map((_, i) => shuffle(rng((0x51ed2701 ^ Math.imul(i + 1, 0x9e3779b1)) >>> 0), POOL).slice(0, 2));
const inRoom = (l: CampaignLevel) => l.objectives.filter((o) => o.type !== "extract");
const levelsOf = (e: number, seed: number) => Array.from({ length: LEVELS_PER_STAGE }, (_, k) => generateLevel(e, k + 1, seed));
const SEEDS = [1, 3, 6, 7, 42, ...Array.from({ length: 20 }, (_, i) => i + 1)];
const KIND_IDS = new Set("brote,cyberplate,cyberscout,mortarmech,cyberhammer,cybertech,fieldturret,roofspider,stalker,broodspider,smokedrone,webspider,fieldmender,cybermarker,cybertwin,cybersuppress,cybersapper,small,basic,large,sturdy,elite,boss,caster,warden,drone,spider,roller,turret,hound,repairer,sentinel,gunroller,bomber,swarmling,pylon,mech,core,carrion,butcher,overcharge,polymorph,nodule,condenser,mirror,coremod,guardian,gunner,sniper,medic,commander,glitch,cyberrifle,cyberpistol,cybershotgun,cybergrenadier,cyberelite,cybercaptain,cyberblade,cybershock,cyberbreacher,cyberaxe".split(","));

describe("campaña: reparto declarado (datos puros)", () => {
  it("salas 3–6 y niveles válidos en todas las etapas/etapa-semilla medidas", () => {
    for (const seed of SEEDS) for (let e = 1; e <= STAGES.length; e++) {
      const levels = levelsOf(e, seed);
      expect(validateLevels(levels)).toEqual([]);
      for (const l of levels) { expect(l.rooms).toBeGreaterThanOrEqual(3); expect(l.rooms).toBeLessThanOrEqual(6); }
    }
  });
  it("boss exacto solo en l10, con el jefe de la tabla y sin extract; l1–9 acaban en extract", () => {
    for (const seed of SEEDS) for (let e = 1; e <= STAGES.length; e++) for (const l of levelsOf(e, seed)) {
      const types = l.objectives.map((o) => o.type);
      if (l.id.endsWith("-l10")) {
        expect(types.at(-1)).toBe("boss");
        expect(l.objectives.at(-1)!.boss).toBe(STAGES[e - 1].boss);
        expect(types.filter((t) => t === "boss")).toHaveLength(1);
        expect(types).not.toContain("extract");
      } else {
        expect(types.at(-1)).toBe("extract");
        expect(types).not.toContain("boss");
      }
    }
  });
  it("cadena: l1–9 con 2–4 objetivos distintos del pool; l10 con 1–2 cortos + boss; e1-l1 solo básicos y ≤4 salas", () => {
    for (const seed of SEEDS) for (let e = 1; e <= STAGES.length; e++) for (const [k, l] of levelsOf(e, seed).entries()) {
      const ir = inRoom(l), types = l.objectives.map((o) => o.type);
      if (k + 1 === LEVELS_PER_STAGE) {
        expect(ir.length).toBeGreaterThanOrEqual(2); expect(ir.length).toBeLessThanOrEqual(3);
        expect(new Set(ir.slice(0, -1).map((o) => o.type)).size).toBe(ir.length - 1);
        for (const o of ir.slice(0, -1)) expect(SHORT).toContain(o.type);
      } else {
        expect(ir.length).toBeGreaterThanOrEqual(2); expect(ir.length).toBeLessThanOrEqual(4);
        expect(new Set(types).size).toBe(types.length);
        for (const o of ir) expect(POOL).toContain(o.type);
      }
      if (e === 1 && k === 0) {
        for (const o of ir) expect(["clear", "hack", "destroy"]).toContain(o.type);
        expect(l.rooms).toBeLessThanOrEqual(4);
      }
    }
  });
  it("variedad por etapa-semilla: ≥8 tipos distintos (sin boss) y sin combinaciones seguidas iguales", () => {
    const key = (ts: string[]) => [...ts].sort().join(",");
    for (const seed of SEEDS) for (let e = 1; e <= STAGES.length; e++) {
      const typesOf = levelsOf(e, seed).map((l) => inRoom(l).map((o) => o.type).filter((t) => t !== "boss"));
      expect(new Set(typesOf.flat()).size).toBeGreaterThanOrEqual(8);
      for (let i = 1; i < typesOf.length; i++) expect(key(typesOf[i])).not.toBe(key(typesOf[i - 1]));
    }
  });
  it("firma: cada objetivo firma de la etapa sale ≥3 veces (incluye s1e1, s3e3, s3e7, s6e2, s7e3, que antes fallaban)", () => {
    expect(SIGNATURE[0]).toEqual(["zone", "rescue"]); expect(SIGNATURE[2]).toEqual(["retrieve", "rescue"]);
    expect(SIGNATURE[6]).toEqual(["precision", "power"]); expect(SIGNATURE[1]).toEqual(["retrieve", "collect"]);
    for (const seed of SEEDS) for (let e = 1; e <= STAGES.length; e++) {
      const counts = new Map<string, number>();
      for (const t of levelsOf(e, seed).flatMap((l) => inRoom(l).map((o) => o.type)).filter((t) => t !== "boss")) counts.set(t, (counts.get(t) ?? 0) + 1);
      for (const t of SIGNATURE[e - 1]) expect(counts.get(t) ?? 0, `s${seed} e${e} ${t}`).toBeGreaterThanOrEqual(3);
    }
  });
  it("dificultad = la de la etapa y no decrece en el orden de la campaña; sucesos 0–2 (jefe ≤1), salas distintas y en rango", () => {
    for (const seed of SEEDS) {
      let prev = -1;
      for (let e = 1; e <= STAGES.length; e++) for (const l of levelsOf(e, seed)) {
        expect(l.difficulty).toBe(STAGES[e - 1].difficulty);
        expect(l.difficulty).toBeGreaterThanOrEqual(prev); prev = l.difficulty;
        const evs = l.events ?? [], rooms = evs.map((ev) => ev.room);
        expect(evs.length).toBeLessThanOrEqual(l.id.endsWith("-l10") ? 1 : 2);
        expect(new Set(rooms).size).toBe(rooms.length);
        for (const r of rooms) { expect(Number.isInteger(r)).toBe(true); expect(r).toBeGreaterThanOrEqual(1); expect(r).toBeLessThanOrEqual(l.rooms); }
      }
    }
  });
  it("recompensa generada y a mano: créditos = base + paso·(n−1) fuera del jefe; jefe = bossReward", () => {
    for (const seed of SEEDS) for (let e = 1; e <= STAGES.length; e++) for (const [k, l] of levelsOf(e, seed).entries()) {
      const st = STAGES[e - 1];
      if (k + 1 < LEVELS_PER_STAGE) expect(l.reward.credits, l.id).toBe(st.reward.credits + st.reward.creditsStep * k);
      else expect(l.reward.credits, l.id).toBe(st.bossReward.credits);
    }
    // Ejemplo del antes: e1-l2 pagaba 191 en vez de 210.
    expect(generateLevel(1, 2, 1).reward.credits).toBe(210);
    for (const h of HAND_LEVELS) {
      const l = toCampaignLevel(h), st = STAGES[h.e - 1];
      if (h.n < LEVELS_PER_STAGE) expect(l.reward.credits, h.id).toBe(st.reward.credits + st.reward.creditsStep * (h.n - 1));
      else expect(l.reward.credits, h.id).toBe(st.bossReward.credits);
    }
  });
  it("planLevel: una sala por sala de combate, objetivos de sala en orden, boss en la última y cofre en rango", () => {
    for (const seed of [1, 42]) for (let e = 1; e <= STAGES.length; e++) for (const l of levelsOf(e, seed)) {
      const p = planLevel(l, seed);
      expect(p.rooms).toHaveLength(l.rooms);
      expect(p.rooms.filter((r) => r.objective).map((r) => r.objective!.type)).toEqual(inRoom(l).map((o) => o.type));
      if (l.objectives.some((o) => o.type === "boss")) expect(p.rooms.at(-1)?.objective?.type).toBe("boss");
      expect(p.chestRoom).toBeGreaterThanOrEqual(1); expect(p.chestRoom).toBeLessThanOrEqual(l.rooms);
    }
  });
  it("tipos de nivel por etapa: 4 especiales, nunca dos seguidos, l1 y l10 normales (campaign.ts:147-149)", () => {
    for (let e = 1; e <= STAGES.length; e++) {
      const kinds = STAGE_KINDS[e - 1];
      expect(kinds.filter((k) => k !== "normal")).toHaveLength(4);
      expect(kinds[0]).toBe("normal"); expect(kinds[9]).toBe("normal");
      for (let i = 1; i < kinds.length; i++) if (kinds[i] !== "normal") expect(kinds[i - 1]).toBe("normal");
    }
  });
  it("niveles a mano completos: campos obligatorios, enemigos existentes, validan, se pueden completar y su plan cuadra", () => {
    expect(HAND_LEVELS).toHaveLength(30);
    for (const h of HAND_LEVELS) {
      expect(h.id.trim()).not.toBe(""); expect(h.name.es.trim()).not.toBe(""); expect(h.name.en.trim()).not.toBe("");
      expect(h.idea.trim()).not.toBe(""); expect(h.objectives.length).toBeGreaterThan(0);
      for (const r of h.rooms) {
        expect(r.id.trim()).not.toBe(""); expect(r.style).toBeTruthy(); expect(r.shape).toBeTruthy();
        for (const k of r.enemies) expect(KIND_IDS.has(k), `${h.id}/${r.id}: ${k}`).toBe(true);
      }
      const l = toCampaignLevel(h), s = solveHandLevel(h);
      expect(validateLevels([l])).toEqual([]);
      expect(s.completable).toBe(true); expect(s.errors).toEqual([]); expect(s.unreachable).toEqual([]);
      expect(planLevel(l, 7).rooms).toHaveLength(l.rooms);
    }
  });
});
