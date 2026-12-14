import { describe, expect, it } from "vitest";
import { LEVELS_PER_STAGE, STAGE_COUNT, generateLevel, planLevel, type CampaignLevel } from "../src/game/campaign";
import { CampaignRun } from "../src/game/campaignrun";

/** Nivel de prueba con la cadena y los opcionales que se quiera (para probar la lógica de una partida, no el generador). */
const mk = (id: string, rooms: number, objectives: CampaignLevel["objectives"], extra: Partial<CampaignLevel> = {}): CampaignLevel =>
  ({ id, theme: "datacore", rooms, difficulty: 0, mod: null, objectives, reward: { credits: 300, rarity: "rara", firstBonus: 2 }, ...extra });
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

describe("campaña Into the ProcNet: objetivos nuevos (escolta, zona, sabotaje, recoger, perseguir, energía, precisión, rescate)", () => {
  const one = (o: CampaignLevel["objectives"][number]) => new CampaignRun(mk("e1-l1", 3, [o, { type: "extract" }]), planLevel(mk("e1-l1", 3, [o, { type: "extract" }]), 7));
  it("escolta: avanza cerca y se completa; el dron puede ser destruido", () => {
    const r = one({ type: "escort", count: 10, hp: 50 });
    expect(r.current?.type).toBe("escort"); expect(r.hud().key).toBe("cp.obj.escort");
    expect(r.escortTick(1, false)).toBe(false); expect(r.escortD).toBe(0); // (lejos no avanza)
    let fin = false; for (let i = 0; i < 20 && !fin; i++) fin = r.escortTick(1, true);
    expect(fin).toBe(true); expect(r.current?.type).toBe("extract");
    const f = one({ type: "escort", count: 10, hp: 50 });
    f.escortTick(1, true); expect(f.escortHurt(500)).toBe(true); expect(f.failed).toBe(true); expect(f.result().completed).toBe(false);
  });
  it("zona: se mantiene, se mueve a la siguiente y falla si se abandona", () => {
    const r = one({ type: "zone", hold: 5, count: 2 });
    expect(r.zoneTick(4, true)).toBe(false);
    expect(r.zoneTick(2, true)).toBe("move"); expect(r.zoneMoved).toBe(1);
    expect(r.zoneTick(5, true)).toBe("done"); expect(r.current?.type).toBe("extract");
    const f = one({ type: "zone", hold: 5, count: 1 });
    for (let i = 0; i < 13; i++) f.zoneTick(1, false);
    expect(f.failed).toBe(true);
  });
  it("sabotaje: colocar las cargas arranca la mecha y quedarse sin tiempo falla", () => {
    const r = one({ type: "sabotage", count: 2, hold: 10 });
    expect(r.placeCharge()).toBe(false); expect(r.fuse).toBe(0);
    expect(r.placeCharge()).toBe(true); expect(r.current?.type).toBe("extract");
    expect(r.fuse).toBe(10); expect(r.hud().key).toBe("cp.obj.sabotageFuse");
    r.tick(11); expect(r.failed).toBe(true); expect(r.result().completed).toBe(false);
  });
  it("recoger: cuenta fragmentos hasta el último", () => {
    const r = one({ type: "collect", count: 4 });
    expect(r.collectOne()).toBe(false); expect(r.hud().p).toEqual({ n: 1, of: 4 });
    r.collectOne(); r.collectOne(); expect(r.collectOne()).toBe(true); expect(r.current?.type).toBe("extract");
  });
  it("perseguir: alcanzar completa; dejar pasar el tiempo falla", () => {
    const r = one({ type: "chase", hold: 20 });
    expect(r.chaseTick(1, false)).toBe(false);
    expect(r.chaseTick(1, true)).toBe("done"); expect(r.current?.type).toBe("extract");
    const f = one({ type: "chase", hold: 5 });
    expect(f.chaseTick(6, false)).toBe("fail"); expect(f.failed).toBe(true);
  });
  it("energía: el orden manda y un interruptor equivocado lo reinicia", () => {
    const r = one({ type: "power", count: 3, order: [2, 1, 3] });
    expect(r.powerPull(1)).toBe("bad"); expect(r.powerStep).toBe(0);
    expect(r.powerPull(2)).toBe(false); expect(r.powerPull(1)).toBe(false);
    expect(r.powerPull(3)).toBe("win"); expect(r.current?.type).toBe("extract");
  });
  it("precisión: cada núcleo destruido cuenta y el último completa", () => {
    const r = one({ type: "precision", count: 2, hold: 4 });
    expect(r.precisionHit()).toBe(false); expect(r.hud().p).toEqual({ n: 1, of: 2 });
    expect(r.precisionHit()).toBe(true); expect(r.current?.type).toBe("extract");
  });
  it("rescate: aguantar cerca libera al aliado", () => {
    const r = one({ type: "rescue", hold: 5 });
    expect(r.rescueTick(4, true)).toBe(false); expect(r.rescueTick(2, false)).toBe(false);
    expect(r.rescueTick(1, true)).toBe(true); expect(r.current?.type).toBe("extract");
  });
  it("los HUD de los objetivos nuevos tienen su clave y su progreso", () => {
    const cases: [CampaignLevel["objectives"][number], string][] = [
      [{ type: "zone", hold: 10, count: 2 }, "cp.obj.zone"], [{ type: "sabotage", count: 2, hold: 10 }, "cp.obj.sabotage"],
      [{ type: "collect", count: 4 }, "cp.obj.collect"], [{ type: "chase", hold: 10 }, "cp.obj.chase"],
      [{ type: "power", count: 3, order: [1, 2, 3] }, "cp.obj.power"], [{ type: "precision", count: 3, hold: 3 }, "cp.obj.precision"],
      [{ type: "rescue", hold: 5 }, "cp.obj.rescue"], [{ type: "escort", count: 10, hp: 40 }, "cp.obj.escort"],
    ];
    for (const [o, key] of cases) { const r = one(o); expect(r.hud().key).toBe(key); }
  });
});

describe("campaña Into the ProcNet: desafío de la partida (medido con señales reales)", () => {
  const ch = (type: string, goal = 1) => { const L = mk("e1-l1", 3, [{ type: "clear" }, { type: "extract" }]); const r = new CampaignRun(L, planLevel(L, 7)); r.setChallenge({ type: type as never, goal, reward: 50 }); return r; };
  const kill = (r: CampaignRun, info: Partial<{ head: boolean; dist: number; melee: boolean; elite: boolean; escortNear: boolean }> = {}) =>
    r.kill({ head: false, dist: 20, melee: false, elite: false, escortNear: false, ...info });

  it("precisión: aciertos/disparos ≥ umbral", () => {
    const ok = ch("accuracy", 50); for (let i = 0; i < 10; i++) { ok.shot(); if (i < 5) ok.hit(); }
    expect(ok.challengeMet()).toBe(true); expect(ok.challengeState()!.p).toEqual({ n: 50, of: 50 });
    const bad = ch("accuracy", 60); for (let i = 0; i < 10; i++) { bad.shot(); if (i < 5) bad.hit(); }
    expect(bad.challengeMet()).toBe(false); expect(ch("accuracy", 10).challengeMet()).toBe(false); // (sin disparar no vale)
  });
  it("cuerpo a cuerpo: solo cuentan las bajas a puños o patada", () => {
    const r = ch("melee", 3); kill(r); kill(r); kill(r); expect(r.challengeMet()).toBe(false);
    kill(r, { melee: true }); kill(r, { melee: true }); kill(r, { melee: true }); expect(r.challengeMet()).toBe(true);
  });
  it("sin curarse: cualquier vida recuperada lo anula", () => {
    const r = ch("noheal", 0); expect(r.challengeMet()).toBe(true); r.heal(0); expect(r.challengeMet()).toBe(true); r.heal(5); expect(r.challengeMet()).toBe(false);
  });
  it("contrarreloj: termina antes del límite", () => {
    const r = ch("time", 60); r.tick(59); expect(r.challengeMet()).toBe(true); r.tick(2); expect(r.challengeMet()).toBe(false);
  });
  it("sin ser visto: ninguna alarma", () => {
    const r = ch("unseen", 0); expect(r.challengeMet()).toBe(true); r.alarmOn = true; expect(r.challengeMet()).toBe(false);
  });
  it("un solo arma: cambiar de arma lo anula", () => {
    const r = ch("onearm", 0); expect(r.challengeMet()).toBe(true); r.swapWeapon(); expect(r.challengeMet()).toBe(false);
  });
  it("élites primero: cuenta la élite abatida con su escolta aún viva", () => {
    const r = ch("elites", 2); kill(r, { elite: true, escortNear: false }); kill(r, { elite: true, escortNear: true });
    expect(r.challengeMet()).toBe(false); kill(r, { elite: true, escortNear: true }); expect(r.challengeMet()).toBe(true);
  });
  it("sin granadas ni equipo: usar cualquiera lo anula", () => {
    const a = ch("nogear", 0); expect(a.challengeMet()).toBe(true); a.useGrenade(); expect(a.challengeMet()).toBe(false);
    const b = ch("nogear", 0); b.useGadget(); expect(b.challengeMet()).toBe(false);
  });
  it("cabeza: bajas con tiro en la cabeza", () => {
    const r = ch("headshots", 3); kill(r, { head: true }); kill(r, { head: true }); expect(r.challengeMet()).toBe(false); kill(r, { head: true }); expect(r.challengeMet()).toBe(true);
  });
  it("corta distancia: bajas a menos de 6 m", () => {
    const r = ch("close", 2); kill(r, { dist: 6 }); kill(r, { dist: 6.1 }); expect(r.challengeMet()).toBe(false); kill(r, { dist: 3 }); expect(r.challengeMet()).toBe(true);
  });
  it("sin morir: una muerte lo anula", () => {
    const r = ch("nodeath", 0); expect(r.challengeMet()).toBe(true); r.diedNow(); expect(r.challengeMet()).toBe(false);
  });
  it("cargadores vacíos: proporción real de recargas con cargador vacío", () => {
    const ok = ch("fullreload", 70); ok.reload(true); ok.reload(true); ok.reload(true); ok.reload(false);
    expect(ok.challengeMet()).toBe(true); expect(ok.challengeState()!.p).toEqual({ n: 75, of: 70 });
    const bad = ch("fullreload", 70); bad.reload(true); bad.reload(false); expect(bad.challengeMet()).toBe(false);
    expect(ch("fullreload", 10).challengeMet()).toBe(false); // (sin recargar no vale)
  });
  it("cofre oculto y sin daño: el cofre y el daño total", () => {
    const c = ch("chest", 0); expect(c.challengeMet()).toBe(false); c.chest = true; expect(c.challengeMet()).toBe(true);
    const d = ch("nodamage", 40); d.hurt(40); expect(d.challengeMet()).toBe(true); d.hurt(1); expect(d.challengeMet()).toBe(false);
  });
  it("el resultado lleva el desafío y solo cuenta si se completa", () => {
    const r = ch("headshots", 1); kill(r, { head: true });
    expect(r.result().challenge).toEqual({ type: "headshots", goal: 1, met: true, reward: 50 });
    r.complete("clear"); r.complete("extract"); expect(r.result().completed).toBe(true); expect(r.result().challenge!.met).toBe(true);
    const f = ch("headshots", 1); f.failed = true; expect(f.result().completed).toBe(false); expect(f.result().challenge!.met).toBe(false);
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
