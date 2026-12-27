// Campaña «que haya de todo»: tipos de nivel, sucesos, variantes de élite y registros. Generación determinista,
// variedad y que todo nivel se pueda completar (sin depender de three ni del navegador).
import { describe, expect, it } from "vitest";
import {
  LEVEL_EVENT_KINDS, LEVELS_PER_STAGE, SPECIAL_KINDS, STAGE_COUNT, STAGE_KINDS, collectRecord, finishLevel,
  generateLevel, levelKindAt, migrateCampaign, newCampaign, planLevel, validateLevels, type CampaignLevel,
} from "../src/game/campaign";
import { CampaignRun } from "../src/game/campaignrun";
import { ELITE_TRAITS, applyEliteMix, stageEliteMix } from "../src/game/elitevariants";

const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
const all = (seeds: readonly number[] = SEEDS) =>
  seeds.flatMap((s) => STAGES_IDS.flatMap((e) => Array.from({ length: LEVELS_PER_STAGE }, (_, k) => generateLevel(e, k + 1, s))));
const STAGES_IDS = Array.from({ length: STAGE_COUNT }, (_, i) => i + 1);
const mixKinds = (stage: number) => stageEliteMix(stage).map((v) => v.kind);

/** Recorre la cadena de objetivos completándolos con la API de `CampaignRun`: si termina, el nivel es completable. */
function playThrough(level: CampaignLevel): boolean {
  const run = new CampaignRun(level, planLevel(level, 7));
  let guard = 0;
  while (!run.done && !run.failed && guard++ < 200) {
    const o = run.current!;
    switch (o.type) {
      case "hack": run.hackTick((o.hold ?? 0) + 1, true); break;
      case "destroy": for (let i = 0; i < (o.count ?? 1); i++) run.destroyedOne(); break;
      case "survive": for (let i = 0; i < (o.waves ?? 1); i++) run.waveDone(); break;
      case "escort": run.escortTick((o.count ?? 1) + 1, true); break;
      case "zone": for (let i = 0; i < (o.count ?? 1); i++) run.zoneTick((o.hold ?? 0) + 1, true); break;
      case "sabotage": for (let i = 0; i < (o.count ?? 2); i++) run.placeCharge(); break;
      case "collect": for (let i = 0; i < (o.count ?? 1); i++) run.collectOne(); break;
      case "chase": run.chaseTick(0, true); break;
      case "power": for (const i of o.order ?? []) run.powerPull(i); break;
      case "precision": for (let i = 0; i < (o.count ?? 1); i++) run.precisionHit(); break;
      case "rescue": run.rescueTick((o.hold ?? 0) + 1, true); break;
      default: run.complete(o.type); break; // clear / eliminate / retrieve / boss / extract
    }
  }
  return run.done && !run.failed;
}

describe("campaña: tipos de nivel repartidos", () => {
  it("nivel 1 y 10 siempre normal; 4 especiales por etapa, nunca dos seguidos", () => {
    for (let e = 1; e <= STAGE_COUNT; e++) {
      const kinds = STAGE_KINDS[e - 1];
      expect(kinds).toHaveLength(LEVELS_PER_STAGE);
      expect(kinds[0]).toBe("normal"); expect(kinds[LEVELS_PER_STAGE - 1]).toBe("normal");
      expect(kinds.filter((k) => k !== "normal")).toHaveLength(4);
      for (let n = 1; n < LEVELS_PER_STAGE; n++) expect(kinds[n] === "normal" || kinds[n - 1] === "normal").toBe(true);
      for (const k of kinds) expect(k === "normal" || SPECIAL_KINDS.includes(k)).toBe(true);
    }
    const used = new Set(STAGE_KINDS.flat().filter((k) => k !== "normal"));
    expect([...used].sort()).toEqual([...SPECIAL_KINDS].sort()); // salen los 8 tipos en la campaña
  });
  it("el tipo del nivel se conoce sin semilla y no cambia con ella", () => {
    for (let e = 1; e <= STAGE_COUNT; e++) for (let n = 1; n <= LEVELS_PER_STAGE; n++) {
      const k = levelKindAt(e, n);
      for (const s of SEEDS.slice(0, 5)) expect(generateLevel(e, n, s).kind).toBe(k);
      if (n === LEVELS_PER_STAGE) expect(k).toBe("normal");
    }
  });
});

describe("campaña: sucesos de nivel", () => {
  it("0–2 por nivel, su tipo y su sala válidos; el jefe como mucho 1; pasan la validación", () => {
    for (const l of all()) {
      const evs = l.events ?? [];
      expect(evs.length).toBeGreaterThanOrEqual(0); expect(evs.length).toBeLessThanOrEqual(l.id.endsWith("-l10") ? 1 : 2);
      const rooms = new Set<number>();
      for (const ev of evs) {
        expect(LEVEL_EVENT_KINDS).toContain(ev.kind);
        expect(ev.room).toBeGreaterThanOrEqual(1); expect(ev.room).toBeLessThanOrEqual(l.rooms);
        expect(rooms.has(ev.room)).toBe(false); rooms.add(ev.room);
      }
    }
    for (const s of SEEDS.slice(0, 5)) expect(validateLevels(all([s]))).toEqual([]);
  });
});

describe("campaña: todo nivel se puede completar", () => {
  it("todos los niveles de varias semillas llegan al final con la cadena de objetivos", () => {
    for (const s of SEEDS.slice(0, 6)) for (const e of STAGES_IDS) for (let n = 1; n <= LEVELS_PER_STAGE; n++) {
      const l = generateLevel(e, n, s);
      expect(playThrough(l), `${l.id} semilla ${s}`).toBe(true);
    }
  });
  it("contrarreloj: el límite global existe y es holgado (más que el mínimo de salas)", () => {
    const timers = all([1, 2, 3]).filter((l) => l.kind === "timer");
    expect(timers.length).toBeGreaterThan(0);
    for (const l of timers) expect(new CampaignRun(l, planLevel(l, 1)).timeLimit).toBeGreaterThan(l.rooms * 30);
  });
});

describe("campaña: variantes de élite por etapa", () => {
  it("cada etapa tiene 2 rasgos distintos y todos los rasgos existen", () => {
    for (let e = 1; e <= STAGE_COUNT; e++) {
      const mix = stageEliteMix(e);
      expect(mix).toHaveLength(2);
      expect(new Set(mix.map((v) => v.trait)).size).toBe(2);
      for (const v of mix) expect(ELITE_TRAITS).toContain(v.trait);
    }
    const seen = new Set(Array.from({ length: STAGE_COUNT }, (_, i) => stageEliteMix(i + 1)).flat().map((v) => v.trait));
    expect(seen.size).toBeGreaterThan(1);
  });
  it("applyEliteMix cambia élites por variantes de la etapa y no toca al resto", () => {
    const out = applyEliteMix(["basic", "cyberelite", "sniper", "cyberelite"], 2, 0);
    expect(out[0]).toBe("basic"); expect(out[2]).toBe("sniper");
    expect(mixKinds(2)).toContain(out[1]); expect(mixKinds(2)).toContain(out[3]);
    expect(applyEliteMix(["basic"], 2)).toEqual(["basic"]);
  });
});

describe("campaña: registros y cámara acorazada", () => {
  it("cada etapa tiene su registro y se recoge una sola vez; migra el guardado", () => {
    let s = newCampaign();
    expect(s.records).toEqual([]);
    s = collectRecord(s, "e1"); expect(s.records).toEqual(["e1"]);
    const again = collectRecord(s, "e1"); expect(again).toBe(s); // (idempotente)
    expect(collectRecord(s, "zz").records).toEqual(["e1"]);
    for (let e = 1; e <= STAGE_COUNT; e++) s = collectRecord(s, `e${e}`);
    expect(s.records).toHaveLength(STAGE_COUNT);
    const m = migrateCampaign(JSON.parse(JSON.stringify(s)));
    expect(m.records).toEqual(s.records);
    expect(migrateCampaign({ records: ["e3", "e3", "nope", 5] }).records).toEqual(["e5"]) /* (el laboratorio era la 3) */;
  });
  it("la cámara acorazada paga más créditos al cerrar el nivel", () => {
    const vault = all([1]).find((l) => l.kind === "vault")!;
    const normal = { ...vault, kind: "normal" as const, id: vault.id };
    const win = { completed: true, seconds: 10, damageTaken: 0, chest: false };
    const a = finishLevel(newCampaign(), vault, win).rewards.credits;
    const b = finishLevel(newCampaign(), normal, win).rewards.credits;
    expect(a).toBe(Math.round(b * 1.5));
  });
});