import { describe, expect, it } from "vitest";
import { LEVELS_PER_STAGE, STAGE_COUNT, generateLevel, planLevel, type CampaignLevel } from "../src/game/campaign";
import { CampaignRun } from "../src/game/campaignrun";

/** Nivel de prueba con la cadena y los opcionales que se quiera (para probar la lógica de una partida, no el generador). */
const mk = (id: string, rooms: number, objectives: CampaignLevel["objectives"], extra: Partial<CampaignLevel> = {}): CampaignLevel =>
  ({ id, theme: "datacore", rooms, difficulty: 0, mod: null, objectives, optionals: [{ type: "chest" }, { type: "time", limit: 240 }, { type: "nodamage", max: 60 }], reward: { credits: 300, rarity: "rara", firstBonus: 2 }, ...extra });
/** Cadenas de la tabla anterior (h1–h5): sirven como casos conocidos. */
const F: CampaignLevel[] = [
  mk("h1", 3, [{ type: "clear" }, { type: "hack", hold: 20 }, { type: "extract" }]),
  mk("h2", 4, [{ type: "clear" }, { type: "destroy", count: 3, hp: 900 }, { type: "survive", waves: 2 }, { type: "extract" }]),
  mk("h3", 4, [{ type: "eliminate", target: "commander" }, { type: "retrieve" }, { type: "extract" }], { theme: "labyrinth", difficulty: 1, mod: "fast" }),
  mk("h4", 5, [{ type: "hack", hold: 30 }, { type: "destroy", count: 4, hp: 1200 }, { type: "eliminate", target: "mech" }, { type: "extract" }], { theme: "biolab", difficulty: 1, mod: "tough" }),
  mk("h5", 4, [{ type: "clear" }, { type: "hack", hold: 25 }, { type: "boss", boss: "core" }], { theme: "arena", difficulty: 2, reward: { credits: 1200, rarity: "legendaria", firstBonus: 2 } }),
];
const run = (i: number) => new CampaignRun(F[i], planLevel(F[i], 7));

describe("campaña Hack: cadena de objetivos de una partida (tarea 3, fase b)", () => {
  it("solo avanza el objetivo en curso, en orden", () => {
    const r = run(0); // clear → hack → extract
    expect(r.complete("hack")).toBe(false); expect(r.canExtract).toBe(false);
    expect(r.complete("clear")).toBe(true); expect(r.current?.type).toBe("hack");
    expect(r.complete("extract")).toBe(false);
  });
  it("hack: cuenta dentro de la zona, se pierde despacio fuera", () => {
    const r = run(0); r.complete("clear");
    for (let i = 0; i < 10; i++) r.hackTick(1, true);
    expect(r.hackT).toBe(10); r.hackTick(4, false); expect(r.hackT).toBe(9);
    expect(r.hud().key).toBe("cp.obj.hack"); expect(r.hud().p.s).toBe(11);
    let fin = false; for (let i = 0; i < 11 && !fin; i++) fin = r.hackTick(1, true);
    expect(fin).toBe(true); expect(r.canExtract).toBe(true);
    expect(r.complete("extract")).toBe(true); expect(r.done).toBe(true);
    expect(r.result().completed).toBe(true);
  });
  it("destroy y survive cuentan hasta su número", () => {
    const r = run(1); // clear → destroy 3 → survive 2 → extract
    r.complete("clear");
    expect(r.destroyedOne()).toBe(false); expect(r.hud().p).toEqual({ n: 1, of: 3 });
    r.destroyedOne(); expect(r.destroyedOne()).toBe(true); expect(r.current?.type).toBe("survive");
    expect(r.waveDone()).toBe(false); expect(r.waveDone()).toBe(true); expect(r.canExtract).toBe(true);
  });
  it("retrieve: lleva el núcleo hasta la salida", () => {
    const r = run(2); // eliminate → retrieve → extract
    r.complete("eliminate"); r.complete("retrieve");
    expect(r.carrying).toBe(true); expect(r.hud().key).toBe("cp.obj.extractCore");
    r.complete("extract"); expect(r.carrying).toBe(false); expect(r.done).toBe(true);
  });
  it("tiempo y daño para las estrellas; una partida fallida no cuenta", () => {
    const r = run(4);
    r.tick(5); r.hurt(12); r.hurt(-3); r.chest = true;
    expect(r.result()).toEqual({ completed: false, seconds: 5, damageTaken: 12, chest: true });
    r.failed = true; expect(r.complete("clear")).toBe(false);
  });
  it("cada objetivo de sala tiene su sala en el plan", () => {
    for (let i = 0; i < F.length; i++) {
      const r = run(i), types = Array.from({ length: F[i].rooms }, (_, k) => r.roomObjective(k + 1)?.type).filter(Boolean);
      expect(types).toEqual(F[i].objectives.filter((o) => o.type !== "extract").map((o) => o.type));
    }
  });
});

describe("campaña Into the ProcNet: una partida a un nivel GENERADO (encargo 74)", () => {
  it("cada objetivo de sala tiene su sala en el plan, el jefe en la última, y la cadena se recorre hasta el final", () => {
    for (let s = 1; s <= 10; s++) for (let e = 1; e <= STAGE_COUNT; e++) for (let n = 1; n <= LEVELS_PER_STAGE; n++) {
      const L = generateLevel(e, n, s), r = new CampaignRun(L, planLevel(L, s));
      const types = Array.from({ length: L.rooms }, (_, k) => r.roomObjective(k + 1)?.type).filter(Boolean);
      expect(types).toEqual(L.objectives.filter((o) => o.type !== "extract").map((o) => o.type));
      if (n === LEVELS_PER_STAGE) expect(r.roomObjective(L.rooms)?.type).toBe("boss");
      // (se recorre la cadena completando cada objetivo con su mecanismo)
      while (!r.done) {
        const o = r.current!;
        if (o.type === "hack") { let fin = false; for (let i = 0; i < 500 && !fin; i++) fin = r.hackTick(1, true); }
        else if (o.type === "destroy") { let fin = false; for (let i = 0; i < 10 && !fin; i++) fin = r.destroyedOne(); }
        else if (o.type === "survive") { let fin = false; for (let i = 0; i < 10 && !fin; i++) fin = r.waveDone(); }
        else r.complete(o.type);
        expect(r.current?.type).not.toBe(o.type); // (avanzó)
      }
      expect(r.result().completed).toBe(true); expect(r.canExtract).toBe(false);
      expect(r.hud().key).toBe("cp.obj.done");
    }
  });
});
