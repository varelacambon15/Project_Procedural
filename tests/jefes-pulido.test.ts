import { describe, expect, it } from "vitest";
import { doorsOf, generateRaid, rng, verticalRoom, type RaidRoom } from "../src/game/raidgen";
import { raidRunOptions, rollRaid } from "../src/game/raidmissions";
import { CORE, newCoreBoss, coreBossStep } from "../src/game/coreboss";
import { STAGE, STAGE_BOSS_KINDS, newStageBoss, stageBossStep, stageBossInvulnerable } from "../src/game/stageboss";
import { enemyHealthMult, enemyLevel, MAX_LEVEL } from "../src/game/progress";

// Jefes pulidos: lo declarado en raidgen (:156 tamaño boss, :244 altura, :256 sin pit, :498 un warden)
// y en las máquinas puras (umbrales, aviso mínimo, HP>0, fase monótona, muerte alcanzable).
const bossOf = (seed: number) => {
  const map = generateRaid(seed, raidRunOptions(rollRaid(seed)));
  return { map, bosses: map.rooms.filter((r) => r.kind === "boss") };
};
function reachable(map: ReturnType<typeof generateRaid>, bossI: number) {
  const byCell = new Map(map.rooms.map((r) => [`${r.cell[0]},${r.cell[1]}`, r]));
  const start = map.rooms.find((r) => r.kind === "start") ?? map.rooms[0];
  const seen = new Set([start.i]), q = [start];
  while (q.length) {
    const r = q.shift()!;
    for (const sd of doorsOf(map, r)) {
      const c = sd === "n" ? [r.cell[0], r.cell[1] + 1] : sd === "s" ? [r.cell[0], r.cell[1] - 1] : sd === "e" ? [r.cell[0] + 1, r.cell[1]] : [r.cell[0] - 1, r.cell[1]];
      const nb = byCell.get(`${c[0]},${c[1]}`);
      if (nb && !seen.has(nb.i)) { seen.add(nb.i); q.push(nb); }
    }
  }
  return seen.has(bossI);
}

describe("jefes pulidos: sala boss de raidgen", () => {
  it("exactamente una, alcanzable por puertas, 32–40 m, 9–11 m, sin pit y con un warden (semillas 1–60)", () => {
    for (let s = 1; s <= 60; s++) {
      const { map, bosses } = bossOf(s);
      expect(bosses.length, `s${s}`).toBe(1);
      const b = bosses[0];
      expect(reachable(map, b.i), `s${s}`).toBe(true);
      expect(b.w).toBeGreaterThanOrEqual(32); expect(b.w).toBeLessThanOrEqual(40);
      expect(b.d).toBeGreaterThanOrEqual(32); expect(b.d).toBeLessThanOrEqual(40);
      expect(b.h, `s${s} estilo=${b.style}`).toBeGreaterThanOrEqual(9);
      expect(b.h).toBeLessThanOrEqual(11);
      expect(b.style).not.toBe("pit");
      expect(b.enemies.filter((e) => e === "warden")).toHaveLength(1);
    }
  });

  it("las semillas que daban h=8 en atrium (14, 38, 56, 58) ahora quedan en 9-11", () => {
    for (const s of [14, 38, 56, 58]) {
      const { bosses } = bossOf(s);
      // union-2: ya no se fija style="atrium" — niveles-sanos (en union-1) cambió el consumo de RNG de
      // raidgen y esas semillas dan "pillars"; el invariante protegido es la altura 9-11 (y el test
      // directo de verticalRoom de abajo). El estilo boss pillars es una rama declarada (:257, 45 %).
      expect(bosses[0].h).toBeGreaterThanOrEqual(9);
      expect(bosses[0].h).toBeLessThanOrEqual(11);
    }
  });

  it("verticalRoom conserva la altura de la sala boss pero no la de una atrium normal", () => {
    const mk = (kind: RaidRoom["kind"], h: number): RaidRoom => ({
      i: 0, kind, goal: "purge", limit: 0, cx: 0, cz: 0, w: 36, d: 36, cell: [0, 0],
      covers: [], enemies: [], style: "atrium", h, shape: "box",
    });
    const boss = mk("boss", 10);
    verticalRoom(boss, rng(1), ["s"]);
    expect(boss.h).toBe(10);
    const fight = mk("fight", 6);
    verticalRoom(fight, rng(1), ["s"]);
    expect(fight.h).toBe(8);
  });
});

describe("jefes pulidos: máquinas puras", () => {
  it("umbrales en (0,1) decrecientes y HP>0 aunque se pida maxHp<=0", () => {
    expect(CORE.phase3At).toBeGreaterThan(0);
    expect(CORE.phase3At).toBeLessThan(CORE.openAt);
    expect(CORE.openAt).toBeLessThan(1);
    expect(STAGE.phase3At).toBeGreaterThan(0);
    expect(STAGE.phase3At).toBeLessThan(STAGE.phase2At);
    expect(STAGE.phase2At).toBeLessThan(1);
    expect(newCoreBoss(1, 0)).toMatchObject({ hp: 1, maxHp: 1 });
    for (const k of STAGE_BOSS_KINDS) expect(newStageBoss(k, 1, 0).hp).toBeGreaterThanOrEqual(1);
  });

  it("núcleo: fase monótona, aviso ≥1 s en láser/onda y muerte alcanzable", () => {
    let st = newCoreBoss(7), prev = 1, warnAt: number | null = null, fired = 0;
    for (let i = 0; i < 3000 && !st.dead; i++) {
      const r = coreBossStep(st, 0.1, {
        moduleDamage: st.modules.map((m, index) => ({ index, amount: m.alive ? 120 : 0 })).filter((x) => x.amount > 0),
        damageCore: 40,
      });
      st = r.state;
      expect(st.phase).toBeGreaterThanOrEqual(prev); prev = st.phase;
      expect(st.hp).toBeGreaterThanOrEqual(0); expect(st.hp).toBeLessThanOrEqual(st.maxHp);
      for (const ev of r.events) {
        if (ev.type === "laserWarn" || ev.type === "waveWarn") warnAt = st.t;
        else if (ev.type === "laserFire" || ev.type === "waveFire") { expect(warnAt).not.toBeNull(); expect(st.t - warnAt!).toBeGreaterThanOrEqual(CORE.warn - 1e-6); fired++; warnAt = null; }
      }
    }
    expect(st.dead).toBe(true);
    expect(fired).toBeGreaterThan(0);
  });

  it("jefes de etapa: fase monótona, aviso ≥0,9 s y muerte alcanzable en los 4 tipos", () => {
    for (const kind of STAGE_BOSS_KINDS) {
      let st = newStageBoss(kind, 3), prev = 1, warnAt: number | null = null, fired = 0;
      for (let i = 0; i < 6000 && !st.dead; i++) {
        const r = stageBossStep(st, 0.1, {
          partDamage: st.parts.map((p, index) => ({ index, amount: p.alive ? 250 : 0 })).filter((x) => x.amount > 0),
          cloneDamage: st.clone?.alive && st.attack?.stage !== "warn" ? 250 : 0,
          damageBody: stageBossInvulnerable(st) ? (kind === "butcher" && st.mode === "wall" ? 250 : 0) : 60,
          player: { x: 10, z: 0 },
        });
        st = r.state;
        expect(st.phase).toBeGreaterThanOrEqual(prev); prev = st.phase;
        for (const ev of r.events) {
          if (ev.type !== "attack") continue;
          if (ev.stage === "warn") warnAt = st.t;
          else if (warnAt !== null) { expect(st.t - warnAt).toBeGreaterThanOrEqual(STAGE.warn - 1e-6); fired++; warnAt = null; }
        }
      }
      expect(st.dead, kind).toBe(true);
      expect(fired, kind).toBeGreaterThan(0);
    }
  });

  it("escalado de HP no decreciente con el nivel del jugador (warden/core/etapa)", () => {
    for (const kind of ["warden", "core", ...STAGE_BOSS_KINDS]) {
      let prev = -Infinity;
      for (let pl = 1; pl <= MAX_LEVEL; pl++) {
        const v = enemyHealthMult(enemyLevel(pl, kind, 0));
        expect(v).toBeGreaterThanOrEqual(prev);
        prev = v;
      }
    }
  });
});
