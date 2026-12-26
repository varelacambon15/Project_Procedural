import { describe, expect, it } from "vitest";
import {
  STAGE, inStripe, newStageBoss, stageBossDamageScale, stageBossInvulnerable, stageBossStep,
  type StageBossEvent, type StageBossInput, type StageBossKind, type StageBossState,
} from "../src/game/stageboss";
import { generateLevel, STAGES } from "../src/game/campaign";

/** Avanza `secs` segundos en pasos de dt y devuelve estado y eventos con su instante. */
function run(s: StageBossState, secs: number, dt = 1 / 60, input?: (st: StageBossState) => StageBossInput) {
  const events: { at: number; ev: StageBossEvent }[] = [];
  for (let i = 0, n = Math.round(secs / dt); i < n; i++) {
    const r = stageBossStep(s, dt, input?.(s) ?? {});
    s = r.state;
    for (const ev of r.events) events.push({ at: s.t, ev });
  }
  return { s, events };
}
const of = (evs: { at: number; ev: StageBossEvent }[], type: StageBossEvent["type"]) => evs.filter((e) => e.ev.type === type);

/** Deja al jefe vulnerable (nódulos quemados, condensadores caídos o clon muerto). */
function expose(s: StageBossState) {
  if (s.kind === "carrion" || s.kind === "overcharge") {
    return stageBossStep(s, 1 / 60, { partDamage: s.parts.map((_, i) => ({ index: i, amount: 1e9 })) }).state;
  }
  if (s.kind === "polymorph" && s.clone?.alive) {
    return stageBossStep(s, 1 / 60, { cloneDamage: 1e9 }).state;
  }
  return s;
}

describe("jefes de etapa: 3 fases y mecánica propia", () => {
  it.each(["carrion", "butcher", "overcharge", "polymorph"] as StageBossKind[])("%s entra en fase 2 y 3 y muere", (kind) => {
    let s = newStageBoss(kind, 7);
    expect(s.phase).toBe(1);
    const events: StageBossEvent[] = [];

    // fase 2 (al 66 %): el daño al cuerpo solo entra cuando la mecánica lo permite
    s = expose(s);
    let r = stageBossStep(s, 1 / 60, { damageBody: s.maxHp * 0.35 });
    events.push(...r.events); s = r.state;
    expect(s.phase).toBe(2);

    // fase 3 (al 33 %): las partes vuelven a crecer en las fases altas
    s = expose(s);
    r = stageBossStep(s, 1 / 60, { damageBody: s.maxHp * 0.34 });
    events.push(...r.events); s = r.state;
    expect(s.phase).toBe(3);

    s = expose(s);
    r = stageBossStep(s, 1 / 60, { damageBody: s.maxHp });
    events.push(...r.events); s = r.state;
    expect(s.dead).toBe(true);
    expect(events.filter((e) => e.type === "phase").map((e) => (e.type === "phase" ? e.n : 0))).toEqual([2, 3]);
    expect(events.some((e) => e.type === "dead")).toBe(true);
  });

  it.each(["carrion", "butcher", "overcharge", "polymorph"] as StageBossKind[])("%s avisa todo ataque ≥ 0,85 s antes", (kind) => {
    const r = run(newStageBoss(kind, 11), 30, 1 / 60, () => ({ player: { x: 703, z: 1 }, boss: { x: 700, z: 0 } }));
    const warns = of(r.events, "attack").filter((e) => e.ev.type === "attack" && e.ev.stage === "warn");
    const fires = of(r.events, "attack").filter((e) => e.ev.type === "attack" && e.ev.stage === "fire");
    expect(warns.length).toBeGreaterThanOrEqual(2);
    expect(fires.length).toBeGreaterThanOrEqual(2);
    for (let i = 0; i < Math.min(warns.length, fires.length); i++) {
      expect(fires[i].at - warns[i].at).toBeGreaterThanOrEqual(0.85);
    }
  });

  it("es determinista con la misma semilla", () => {
    const play = (seed: number) => {
      let s = newStageBoss("overcharge", seed);
      const evs: StageBossEvent[] = [];
      for (let i = 0; i < 60 * 20; i++) {
        const r = stageBossStep(s, 1 / 60, { player: { x: 2, z: 0 }, damageBody: i === 600 ? 4000 : 0 });
        s = r.state; evs.push(...r.events);
      }
      return { state: s, events: evs };
    };
    expect(JSON.stringify(play(5))).toBe(JSON.stringify(play(5)));
  });
});

describe("mecánicas concretas", () => {
  it("carrion: invulnerable y se regenera mientras quede un nódulo; quemarlos todos lo abre", () => {
    let s = newStageBoss("carrion", 3);
    s = stageBossStep(s, 1, { damageBody: 500 }).state;
    expect(s.hp).toBe(s.maxHp); // inmune con nódulos vivos
    expect(stageBossInvulnerable(s)).toBe(true);

    s = stageBossStep(s, 1 / 60, { partDamage: [{ index: 0, amount: 1e9 }] }).state;
    expect(s.parts[0].alive).toBe(false);
    expect(stageBossInvulnerable(s)).toBe(true); // quedan dos

    s = stageBossStep(s, 1 / 60, { partDamage: [{ index: 1, amount: 1e9 }, { index: 2, amount: 1e9 }] }).state;
    expect(stageBossInvulnerable(s)).toBe(false);
    const before = s.hp;
    s = stageBossStep(s, 0.5, { damageBody: 300 }).state;
    expect(s.hp).toBeLessThan(before); // ya recibe daño y no se regenera
    // y suelta vomitorias avisadas
    const r = run(s, 10);
    expect(of(r.events, "attack").some((e) => e.ev.type === "attack" && e.ev.kind === "vomit")).toBe(true);
  });

  it("butcher: en la pared es invulnerable; dispararle lo derriba y tendido recibe el doble", () => {
    let s = newStageBoss("butcher", 4);
    // espera a que suba a la pared
    const r = run(s, 12);
    s = r.s;
    expect(s.mode === "wall" || s.mode === "down").toBe(true);
    if (s.mode === "wall") {
      expect(stageBossInvulnerable(s)).toBe(true);
      const hp0 = s.hp;
      s = stageBossStep(s, 0.5, { damageBody: STAGE.butcher.staggerMax }).state;
      expect(s.mode).toBe("down");
      expect(s.hp).toBe(hp0); // en la pared no bajó vida, solo acumuló derribo
      expect(stageBossDamageScale(s)).toBe(2);
      const hp1 = s.hp;
      s = stageBossStep(s, 0.1, { damageBody: 100 }).state;
      expect(hp1 - s.hp).toBeCloseTo(200, 5);
    }
  });

  it("overcharge: casi inmune con condensadores, apagado sin ellos; las franjas se sitúan por carril", () => {
    let s = newStageBoss("overcharge", 8);
    s = stageBossStep(s, 1 / 60, { damageBody: 1000 }).state;
    expect(s.hp).toBe(s.maxHp);
    expect(stageBossInvulnerable(s)).toBe(true);
    s = stageBossStep(s, 1 / 60, { partDamage: s.parts.map((_, i) => ({ index: i, amount: 1e9 })) }).state;
    expect(stageBossInvulnerable(s)).toBe(false);
    expect(inStripe(0, 0, 0)).toBe(true);
    expect(inStripe(3, 0, 0)).toBe(false);
    // fase 2: dos franjas; fase 3: tres
    let t = s;
    t = stageBossStep(t, 1 / 60, { damageBody: t.maxHp * 0.4 }).state;
    const r2 = run(t, 12);
    const lanes2 = of(r2.events, "attack").filter((e) => e.ev.type === "attack" && e.ev.kind === "stripe" && e.ev.stage === "warn").map((e) => (e.ev.type === "attack" ? e.ev.lanes.length : 0));
    expect(lanes2.some((n) => n >= 2)).toBe(true);
  });

  it("polymorph: invulnerable con el clon vivo; al caer queda expuesto y cambia de forma", () => {
    let s = newStageBoss("polymorph", 9);
    s = stageBossStep(s, 1 / 60, { damageBody: 500 }).state;
    expect(s.hp).toBe(s.maxHp);
    expect(s.clone?.alive).toBe(true);
    s = stageBossStep(s, 1 / 60, { cloneDamage: 1e9 }).state;
    expect(stageBossInvulnerable(s)).toBe(false);
    const before = s.hp;
    s = stageBossStep(s, 0.1, { damageBody: 200 }).state;
    expect(s.hp).toBeLessThan(before);
    const r = run(s, 10);
    expect(r.s.clone?.alive).toBe(true); // se rehace
    expect(r.events.some((e) => e.ev.type === "form")).toBe(true);
  });
});

describe("bloque D: ángulo, franja y respawn de partes", () => {
  it.each(["butcher", "polymorph"] as StageBossKind[])("%s: el aviso apunta del jefe al jugador en coordenadas de mundo (jefe en x≈700)", (kind) => {
    const boss = { x: 700, z: 0 };
    // un jugador en cada cuadrante, todos a distancia de golpe (butcher 4,2 m / polymorph 3,2 m)
    const players = [{ x: 701.5, z: 1.5 }, { x: 698.5, z: 1.8 }, { x: 698.8, z: -1.7 }, { x: 701.2, z: -1.9 }];
    const attackKind = kind === "butcher" ? "claw" : "lunge";
    const reach = kind === "butcher" ? STAGE.butcher.clawReach : STAGE.polymorph.lungeReach;
    for (const p of players) {
      let s = newStageBoss(kind, 11);
      let ang: number | null = null;
      for (let i = 0; i < 600 && ang === null; i++) {
        const r = stageBossStep(s, 1 / 60, { player: p, boss });
        s = r.state;
        const w = r.events.find((e) => e.type === "attack" && e.stage === "warn" && e.kind === attackKind);
        if (w && w.type === "attack") ang = w.angle;
      }
      expect(ang, JSON.stringify(p)).not.toBeNull();
      const want = Math.atan2(p.z - boss.z, p.x - boss.x);
      expect(Math.atan2(Math.sin(ang! - want), Math.cos(ang! - want))).toBeCloseTo(0, 6);
      // misma geometría que el golpe de bossfight: dentro del abanico y del alcance
      const d = Math.hypot(p.x - boss.x, p.z - boss.z);
      const g = want - ang!;
      expect(d).toBeLessThan(reach);
      expect(Math.abs(Math.atan2(Math.sin(g), Math.cos(g)))).toBeLessThan(Math.PI / 3);
    }
  });

  it("inStripe: no daña fuera del largo dibujado de la franja (eje Z)", () => {
    expect(inStripe(0, 0, 0, undefined, 0, 0, 26)).toBe(true);
    expect(inStripe(0, 0, 0, undefined, 13, 0, 26)).toBe(true);
    expect(inStripe(0, 0, 0, undefined, 13.1, 0, 26)).toBe(false);
    expect(inStripe(0, 0, 0, undefined, -13.1, 0, 26)).toBe(false);
    // con el largo real que dibuja bossfight (2·radius) y la sala desplazada en Z
    const R = 16.5, cz = 2;
    expect(inStripe(0, 0, 0, undefined, cz + R - 0.1, cz, R * 2)).toBe(true);
    expect(inStripe(0, 0, 0, undefined, cz + R + 0.5, cz, R * 2)).toBe(false);
    expect(inStripe(3, 0, 0, undefined, 0, 0, 26)).toBe(false); // X sigue limitado
  });

  it.each(["carrion", "overcharge"] as StageBossKind[])("%s: cruzar 66 % y 33 % de una vez respawnea las partes UNA vez y queda en fase 3", (kind) => {
    const s = expose(newStageBoss(kind, 7, 10000));
    const r = stageBossStep(s, 1 / 60, { damageBody: 8000 });
    expect(r.state.phase).toBe(3);
    expect(r.events.filter((e) => e.type === "phase").map((e) => (e.type === "phase" ? e.n : 0))).toEqual([2, 3]);
    expect(r.events.filter((e) => e.type === "partsRespawn")).toHaveLength(1);
    const expected = Math.round((kind === "carrion" ? STAGE.carrion.noduleHp : STAGE.overcharge.condenserHp) * 0.5);
    expect(r.state.parts.every((p) => p.alive && p.hp === expected)).toBe(true);
  });

  it("polymorph: cruzar 66 % y 33 % de una vez deja forma 2 y un solo clon de fase 3", () => {
    const s = stageBossStep(newStageBoss("polymorph", 7, 10000), 1 / 60, { cloneDamage: 1e9 }).state;
    const r = stageBossStep(s, 1 / 60, { damageBody: 8000 });
    expect(r.state.phase).toBe(3);
    expect(r.state.form).toBe(2);
    expect(r.events.filter((e) => e.type === "phase").map((e) => (e.type === "phase" ? e.n : 0))).toEqual([2, 3]);
    expect(r.events.filter((e) => e.type === "form").map((e) => (e.type === "form" ? e.n : 0))).toEqual([2]);
    expect(r.events.filter((e) => e.type === "clone" && e.alive)).toHaveLength(1);
    expect(r.state.clone?.hp).toBe(Math.round(STAGE.polymorph.cloneHp * 1.3));
  });
});

describe("campaña: cada etapa nueva tiene su jefe", () => {
  it("campaign.json asigna carrion/butcher/overcharge/polymorph a e3/e4/e7/e9 y retira los provisionales", () => {
    expect(STAGES.map((s) => s.boss)).toEqual(["warden", "mech", "carrion", "butcher", "core", "mech", "overcharge", "mech", "polymorph", "core"]);
    expect(STAGES.filter((s) => s.bossTodo)).toEqual([]);
    const map: Record<number, string> = { 3: "carrion", 4: "butcher", 7: "overcharge", 9: "polymorph" };
    for (const [e, boss] of Object.entries(map)) {
      for (const seed of [1, 7, 42]) {
        const l = generateLevel(Number(e), 10, seed);
        expect(l.objectives.at(-1)).toEqual({ type: "boss", boss });
      }
    }
  });
});