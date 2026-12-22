import { describe, expect, it } from "vitest";
import {
  assignTactics, baseTactic, CHARGERS, DOME_COOLDOWN, DOME_MAX_FRAC, domeAbsorb, eliteDownAlert, escortPoint, grenadeReaction,
  MAX_PRESSING, MAX_TURRETS_PER_COMBAT, medicPost, pickDomeTarget, pressingCount, RETREAT_SECONDS, retreatPoint,
  roleTelegraph, sniperMine, sniperPost, sniperRelocate, SNIPER_MINE_COOLDOWN, SNIPER_MINE_RADIUS, SNIPER_RELOAD_SHOTS,
  surroundPoint, TELEGRAPH_SECONDS, wantsDodge, wantsTurret, type TacticMember,
} from "../src/game/squadai";

const m = (id: number, kind: string, x: number, z: number, hurt = 0, alive = true): TacticMember => ({ id, kind, pos: { x, z }, hurt, alive });
const P = { x: 0, z: 0 };

describe("IA de enemigos (LISTA 28): papeles legibles", () => {
  it("cada tipo tiene su papel base", () => {
    expect(baseTactic("basic")).toBe("press");
    expect(baseTactic("small")).toBe("press");
    expect(baseTactic("large")).toBe("press");
    expect(baseTactic("sniper")).toBe("snipe");
    expect(baseTactic("guardian")).toBe("shield");
    expect(baseTactic("medic")).toBe("heal");
    expect(baseTactic("gunner")).toBe("support");
    expect(baseTactic("caster")).toBe("support");
  });

  it("como mucho dos presionan aunque haya muchos de asalto", () => {
    const ms = [m(1, "basic", 0, 3), m(2, "basic", 1, 4), m(3, "basic", 2, 5), m(4, "basic", 3, 6), m(5, "small", 4, 7)];
    const t = assignTactics(ms, P);
    expect(pressingCount(t)).toBe(MAX_PRESSING);
    expect(t.get(1)?.tactic).toBe("press");
    expect(t.get(2)?.tactic).toBe("press");
    // el resto no presiona: flanquea o cubre
    for (const id of [3, 4, 5]) expect(["flank", "cover"]).toContain(t.get(id)?.tactic);
  });

  it("los especialistas conservan su papel y no consumen plazas de presión", () => {
    const ms = [m(1, "sniper", 0, 20), m(2, "medic", 5, 5), m(3, "guardian", 0, 6), m(4, "gunner", 6, 10), m(5, "basic", 0, 4), m(6, "basic", 1, 5)];
    const t = assignTactics(ms, P);
    expect(t.get(1)?.tactic).toBe("snipe");
    expect(t.get(2)?.tactic).toBe("heal");
    expect(t.get(3)?.tactic).toBe("shield");
    expect(t.get(3)?.pressing).toBe(true);
    expect(t.get(4)?.tactic).toBe("support");
    // escudo (1) + un solo asalto = 2 presionando como máximo
    const press = [1, 2, 3, 4, 5, 6].filter((id) => t.get(id)?.pressing);
    expect(press.length).toBeLessThanOrEqual(MAX_PRESSING);
    expect(press).toContain(3);
  });

  it("el médico va a por el herido más grave", () => {
    const ms = [m(1, "medic", 0, 0), m(2, "basic", 2, 2, 0.3), m(3, "basic", -2, 2, 0.8)];
    const t = assignTactics(ms, P);
    expect(t.get(1)?.tactic).toBe("heal");
    expect(t.get(1)?.target).toEqual({ x: -2, z: 2 });
  });

  it("el francotirador se muda tras dos disparos", () => {
    expect(sniperRelocate(0).move).toBe(false);
    expect(sniperRelocate(1).move).toBe(false);
    expect(sniperRelocate(SNIPER_RELOAD_SHOTS).move).toBe(true);
    expect(sniperRelocate(SNIPER_RELOAD_SHOTS + 1).k).toBeGreaterThan(0);
  });

  it("cada papel anuncia pose y sonido medio segundo antes", () => {
    for (const tactic of ["press", "shield", "snipe", "heal", "support", "flank", "cover"] as const) {
      const tg = roleTelegraph(tactic);
      expect(tg.wind).toBeGreaterThanOrEqual(0.4);
      expect(tg.wind).toBeLessThanOrEqual(TELEGRAPH_SECONDS + 1e-9);
      expect(tg.pose.length).toBeGreaterThan(0);
      expect(tg.cue.length).toBeGreaterThan(0);
    }
  });
});

describe("IA de enemigos (LISTA 28): reacciones coordinadas", () => {
  it("reacciona a una granada: solo los cercanos, y se apartan del punto de caída", () => {
    const at = { x: 0, z: 0 };
    const ms = [m(1, "basic", 1, 0), m(2, "basic", -2, 0), m(3, "basic", 20, 0)];
    const r = grenadeReaction(ms, at);
    expect(r.map((x) => x.id).sort()).toEqual([1, 2]);
    for (const e of r) expect(Math.hypot(e.flee.x, e.flee.z)).toBeGreaterThan(3.5);
    expect(r.find((x) => x.id === 1)!.flee.x).toBeGreaterThan(0);
    expect(r.find((x) => x.id === 2)!.flee.x).toBeLessThan(0);
    // en el mismo punto, la huida sale en una dirección determinista (no NaN)
    const same = grenadeReaction([m(9, "basic", 0, 0)], at);
    expect(same).toHaveLength(1);
    expect(Number.isFinite(same[0].flee.x)).toBe(true);
  });

  it("la muerte de un élite ordena repliegue al compañero vivo más cercano", () => {
    const ms = [m(1, "basic", 2, 0), m(2, "basic", 8, 0), m(3, "sniper", 40, 0)];
    const alert = eliteDownAlert(ms, "elite", { x: 0, z: 0 });
    expect(alert).toEqual({ situacion: "order_retreat", num: 1 });
    // un básico muerto no dispara el aviso de élite
    expect(eliteDownAlert(ms, "basic", { x: 0, z: 0 })).toBeNull();
    // sin nadie en el radio, no hay aviso
    expect(eliteDownAlert([m(3, "sniper", 40, 0)], "elite", { x: 0, z: 0 })).toBeNull();
  });
});

describe("IA de enemigos (LISTA 28): fases 2 y 3", () => {
  it("comandante despliega una torreta por combate; el cibercapitán también", () => {
    expect(MAX_TURRETS_PER_COMBAT).toBe(1);
    expect(wantsTurret("commander", 0)).toBe(true);
    expect(wantsTurret("commander", 1)).toBe(false);
    expect(wantsTurret("cybercaptain", 0)).toBe(true);
    expect(wantsTurret("gunner", 0)).toBe(false);
  });

  it("cúpula del sanitario: elige al aliado más herido dentro de alcance y absorbe su daño", () => {
    const ms = [m(1, "medic", 0, 0), m(2, "basic", 2, 2, 0.3), m(3, "basic", -2, 2, 0.8), m(4, "basic", 40, 0, 0.9)];
    expect(pickDomeTarget(ms, 1)?.id).toBe(3);
    expect(pickDomeTarget(ms, 1, 0.9)).toBeNull(); // (nadie pasa del umbral)
    expect(pickDomeTarget([m(1, "medic", 0, 0), m(2, "basic", 25, 0, 0.9)], 1)).toBeNull(); // (fuera de alcance)
    expect(pickDomeTarget(ms, 1, 0.1, 1)).toBeNull();
    expect(domeAbsorb(100, 140)).toEqual({ health: 0, shield: 40 });
    expect(domeAbsorb(100, 60)).toEqual({ health: 40, shield: 0 });
    expect(DOME_COOLDOWN).toBeGreaterThan(0);
    expect(DOME_MAX_FRAC).toBeGreaterThan(0);
    expect(DOME_MAX_FRAC).toBeLessThan(1);
  });

  it("retirada: se repliega por su radial lejos del jugador; el francotirador cambia de puesto abierto de lado", () => {
    expect(RETREAT_SECONDS).toBeGreaterThan(0);
    const rp = retreatPoint({ x: 0, z: 5 }, { x: 0, z: 0 });
    expect(rp.x).toBeCloseTo(0, 8); expect(rp.z).toBeCloseTo(18, 8);
    const same = retreatPoint({ x: 0, z: 0 }, { x: 0, z: 0 });
    expect(Number.isFinite(same.x) && Number.isFinite(same.z)).toBe(true);
    const a = sniperPost({ x: 0, z: 22 }, { x: 0, z: 0 }, 1), b = sniperPost({ x: 0, z: 22 }, { x: 0, z: 0 }, -1);
    expect(Math.hypot(a.x, a.z)).toBeCloseTo(22, 6);
    expect(Math.hypot(b.x, b.z)).toBeCloseTo(22, 6);
    expect(Math.abs(a.x)).toBeGreaterThan(1); expect(Math.abs(b.x)).toBeGreaterThan(1);
    expect(a.x * b.x).toBeLessThan(0); // (abierto a lados opuestos)
  });

  it("mina del francotirador: solo si el jugador se acerca y sin enfriamiento", () => {
    expect(sniperMine(SNIPER_MINE_RADIUS, 0)).toBe(true);
    expect(sniperMine(SNIPER_MINE_RADIUS + 0.1, 0)).toBe(false);
    expect(sniperMine(3, SNIPER_MINE_COOLDOWN)).toBe(false);
    expect(SNIPER_MINE_COOLDOWN).toBeGreaterThan(0);
  });

  it("médico detrás de los suyos y guardián entre el aliado y el jugador", () => {
    const ms = [m(1, "medic", 0, 0), m(2, "basic", -2, 12), m(3, "basic", 2, 12)];
    const post = medicPost(ms, 1, P, 3)!;
    expect(post.x).toBeCloseTo(0, 6); expect(post.z).toBeCloseTo(15, 6); // (centro (0,12) + 3 hacia atrás)
    expect(medicPost([ms[0]], 1, P)).toBeNull();
    const gm = [m(1, "guardian", 0, 0), m(2, "basic", 0, 12)];
    const guard = escortPoint(gm, 1, P)!;
    expect(guard.x).toBeCloseTo(0, 6);
    expect(guard.z).toBeCloseTo(10.8, 6); // (1,2 m por delante del aliado hacia el jugador)
    expect(escortPoint([gm[0]], 1, P)).toBeNull();
  });

  it("small rodea por detrás y abierto a un lado; large/sturdy cargan rectos; el élite esquiva si le apuntas", () => {
    const w = surroundPoint({ x: 0, z: 8 }, P, 1);
    const wx = surroundPoint({ x: 0, z: 8 }, P, -1);
    expect(w.z).toBeLessThan(0); // (pasa del jugador, al otro lado respecto al que se acerca)
    expect(Math.hypot(w.x, w.z)).toBeLessThan(3);
    expect(w.x).toBeGreaterThan(0); expect(wx.x).toBeLessThan(0); // (cada uno a un costado)
    expect(CHARGERS.test("large")).toBe(true);
    expect(CHARGERS.test("sturdy")).toBe(true);
    expect(CHARGERS.test("basic")).toBe(false);
    expect(wantsDodge("elite", true, 0)).toBe(true);
    expect(wantsDodge("elite", true, 1)).toBe(false);
    expect(wantsDodge("elite", false, 0)).toBe(false);
    expect(wantsDodge("basic", true, 0)).toBe(false);
  });
});
