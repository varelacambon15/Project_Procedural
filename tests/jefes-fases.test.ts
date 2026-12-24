// Fases de jefes puros: umbrales exactos (66 %/33 %), monotonía, salto secuencial y golpe letal.
// Medido por tools/jefes-fases.ts (2000 semillas); aquí, los casos límite con semillas concretas.
import { describe, expect, it } from "vitest";
import { STAGE, STAGE_BOSS_KINDS, newStageBoss, stageBossStep, type StageBossState } from "../src/game/stageboss";
import { CORE, newCoreBoss, coreBossStep, type CoreBossState } from "../src/game/coreboss";
import { roleTelegraph, TELEGRAPH_SECONDS, type Tactic } from "../src/game/squadai";

const DT = 1 / 60;
const exposeStage = (s: StageBossState) =>
  s.kind === "carrion" || s.kind === "overcharge"
    ? stageBossStep(s, DT, { partDamage: s.parts.map((_, i) => ({ index: i, amount: 1e9 })) }).state
    : s.kind === "polymorph"
      ? stageBossStep(s, DT, { cloneDamage: 1e9 }).state
      : s;
const hitStage = (s: StageBossState, targetHp: number) => stageBossStep(s, DT, { damageBody: Math.max(0, s.hp - targetHp) });
const phasesOf = (evs: { type: string }[]) => evs.filter((e) => e.type === "phase").map((e) => (e as { n: number }).n);
const openCore = (s: CoreBossState) => coreBossStep(s, DT, { moduleDamage: s.modules.map((_, i) => ({ index: i, amount: 99999 })) }).state;
const hitCore = (s: CoreBossState, targetHp: number) => coreBossStep(s, DT, { damageCore: Math.max(0, s.hp - targetHp) });

describe("jefes de etapa: umbrales exactos 66 %/33 % (stageboss.ts:24-25)", () => {
  it.each(STAGE_BOSS_KINDS)("%s: 6601 no cambia, 6600 entra en fase 2; 3301 no, 3300 en fase 3", (kind) => {
    let s = exposeStage(newStageBoss(kind, 3, 10000));
    expect(hitStage(s, 6601).state.phase).toBe(1);
    let r = hitStage(s, 6600); s = r.state;
    expect(s.phase, "en el 66 %").toBe(2);
    expect(phasesOf(r.events)).toEqual([2]);
    s = exposeStage(s); // las partes/clon de la fase 2 vuelven a proteger
    expect(hitStage(s, 3301).state.phase).toBe(2);
    r = hitStage(s, 3300); s = r.state;
    expect(s.phase, "en el 33 %").toBe(3);
    expect(phasesOf(r.events)).toEqual([3]);
  });
  it.each(STAGE_BOSS_KINDS)("%s: un golpe que cruza ambos umbrales emite [2, 3] en orden", (kind) => {
    const r = hitStage(exposeStage(newStageBoss(kind, 5, 10000)), 2000);
    expect(r.state.phase).toBe(3);
    expect(phasesOf(r.events)).toEqual([2, 3]);
  });
  it.each(STAGE_BOSS_KINDS)("%s: el golpe letal alcanza la fase final antes de morir", (kind) => {
    const r = hitStage(exposeStage(newStageBoss(kind, 7, 10000)), 0);
    expect(r.state.dead).toBe(true);
    expect(r.state.phase).toBe(3);
    expect(phasesOf(r.events)).toEqual([2, 3]);
    expect(r.events.at(-1)?.type).toBe("dead");
  });
  it("las fases no retroceden aunque la vida suba (regeneración del carrion)", () => {
    let s = hitStage(exposeStage(newStageBoss("carrion", 9, 10000)), 3000).state;
    expect(s.phase).toBe(3);
    s = stageBossStep({ ...s, hp: s.maxHp }, DT, {}).state;
    expect(s.phase).toBe(3);
  });
  it("contenido por fase: partes al 70 %/50 %, formas del polymorph 1 y 2", () => {
    let c = hitStage(exposeStage(newStageBoss("carrion", 11, 10000)), 6600).state;
    expect(c.parts.every((p) => p.alive && p.hp === Math.round(STAGE.carrion.noduleHp * 0.7))).toBe(true);
    c = hitStage(exposeStage(c), 3300).state;
    expect(c.parts.every((p) => p.alive && p.hp === Math.round(STAGE.carrion.noduleHp * 0.5))).toBe(true);
    let p = hitStage(exposeStage(newStageBoss("polymorph", 11, 10000)), 6600).state;
    expect(p.form).toBe(1);
    p = hitStage(exposeStage(p), 3300).state;
    expect(p.form).toBe(2);
  });
});

describe("el núcleo: umbrales exactos (coreboss.ts:28)", () => {
  it("6601 no cambia, 6600 entra en fase 2; 3301 no, 3300 en fase 3 con módulos", () => {
    let s = openCore(newCoreBoss(3, 10000));
    expect(hitCore(s, 6601).state.phase).toBe(1);
    let r = hitCore(s, 6600); s = r.state;
    expect(s.phase).toBe(2);
    expect(phasesOf(r.events)).toEqual([2]);
    expect(hitCore(s, 3301).state.phase).toBe(2);
    r = hitCore(s, 3300); s = r.state;
    expect(s.phase).toBe(3);
    expect(phasesOf(r.events)).toEqual([3]);
    expect(r.events.some((e) => e.type === "modulesSpawn")).toBe(true);
    expect(s.modules.filter((m) => m.alive)).toHaveLength(CORE.phase3Modules);
  });
  it("salto doble y golpe letal emiten [2, 3] y acaban en fase 3", () => {
    const jump = hitCore(openCore(newCoreBoss(5, 10000)), 2000);
    expect(jump.state.phase).toBe(3);
    expect(phasesOf(jump.events)).toEqual([2, 3]);
    const dead = hitCore(openCore(newCoreBoss(7, 10000)), 0);
    expect(dead.state.dead).toBe(true);
    expect(dead.state.phase).toBe(3);
    expect(phasesOf(dead.events)).toEqual([2, 3]);
  });
});

describe("avisos antes de actuar", () => {
  it("roleTelegraph: los siete papeles avisan con pose y sonido a los 0,5 s declarados", () => {
    const TACTICS: Tactic[] = ["press", "flank", "cover", "snipe", "heal", "shield", "support"];
    for (const t of TACTICS) {
      const tg = roleTelegraph(t);
      expect(tg.wind, t).toBe(TELEGRAPH_SECONDS); // squadai.ts:25 (0,5 s)
      expect(tg.pose.length, t).toBeGreaterThan(0);
      expect(tg.cue.length, t).toBeGreaterThan(0);
    }
  });
});
