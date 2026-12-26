import { describe, expect, it } from "vitest";
import {
  CORE, coreBossStep, coreInGap, coreBossInvulnerable, coreLaserAngle, coreLaserDistance, newCoreBoss, wrapAngle,
  type CoreBossInput, type CoreBossState, type CoreEvent,
} from "../src/game/coreboss";

/** Avanza `secs` segundos en pasos de `dt` y devuelve el estado final y todos los eventos con su instante. */
function run(s: CoreBossState, secs: number, dt = 1 / 60, input?: (s: CoreBossState) => CoreBossInput) {
  const events: { at: number; ev: CoreEvent }[] = [];
  for (let i = 0, n = Math.round(secs / dt); i < n; i++) {
    const r = coreBossStep(s, dt, input?.(s) ?? {});
    s = r.state;
    for (const ev of r.events) events.push({ at: s.t, ev });
  }
  return { s, events };
}
const of = (evs: { at: number; ev: CoreEvent }[], type: CoreEvent["type"]) => evs.filter((e) => e.ev.type === type);

/** Deja el núcleo abierto (mata los 4 módulos) sin bajarle la vida. */
function openCore(s: CoreBossState): { s: CoreBossState; events: { at: number; ev: CoreEvent }[] } {
  const r = coreBossStep(s, 1 / 60, { moduleDamage: s.modules.map((_, i) => ({ index: i, amount: 9999 })) });
  return { s: r.state, events: r.events.map((ev) => ({ at: r.state.t, ev })) };
}

describe("jefe núcleo: máquina de estados (fase d)", () => {
  it("secuencia de fases: invulnerable con módulos, se abre al caer el último y pasa a 2 y 3", () => {
    let s = newCoreBoss(7);
    expect(s.phase).toBe(1);
    expect(s.modules).toHaveLength(CORE.modules);
    expect(coreBossInvulnerable(s)).toBe(true);

    // Con módulos vivos no le entra nada (las balas rebotan en el dibujo)
    s = coreBossStep(s, 0.1, { damageCore: 5000 }).state;
    expect(s.hp).toBe(CORE.maxHp);
    expect(s.dead).toBe(false);

    // Al caer el último módulo se abre y queda vulnerable
    const opened = openCore(s);
    expect(opened.events.some((e) => e.ev.type === "open")).toBe(true);
    s = opened.s;
    expect(s.open).toBe(true);
    expect(coreBossInvulnerable(s)).toBe(false);

    // 100 % → 65,8 %: fase 2
    let step = coreBossStep(s, 1 / 60, { damageCore: CORE.maxHp * 0.342 });
    expect(step.events.some((e) => e.type === "phase" && e.n === 2)).toBe(true);
    s = step.state;
    expect(s.phase).toBe(2);

    // 65,8 % → 32,5 %: fase 3 y vuelven dos módulos
    step = coreBossStep(s, 1 / 60, { damageCore: CORE.maxHp * 0.333 });
    const spawn = step.events.find((e) => e.type === "modulesSpawn");
    expect(step.events.some((e) => e.type === "phase" && e.n === 3)).toBe(true);
    expect(spawn && spawn.type === "modulesSpawn" && spawn.count).toBe(CORE.phase3Modules);
    s = step.state;
    expect(s.phase).toBe(3);
    expect(s.modules.filter((m) => m.alive)).toHaveLength(CORE.phase3Modules);
    expect(s.modules[0].hp).toBe(CORE.phase3ModuleHp);
    // el núcleo NO se vuelve a cerrar
    expect(s.open).toBe(true);
    expect(coreBossInvulnerable(s)).toBe(false);

    // y muere al llegar a 0
    step = coreBossStep(s, 1 / 60, { damageCore: CORE.maxHp });
    expect(step.events.some((e) => e.type === "dead")).toBe(true);
    expect(step.state.dead).toBe(true);
  });

  it("todo ataque avisa ≥ 0,8 s antes (láser y onda)", () => {
    // láser de la fase 1: primer aviso a los ~3 s y disparo 1 s después
    const a = run(newCoreBoss(11), 20);
    const warns = of(a.events, "laserWarn"), fires = of(a.events, "laserFire");
    expect(warns.length).toBeGreaterThanOrEqual(2);
    expect(fires.length).toBeGreaterThanOrEqual(2);
    for (let i = 0; i < Math.min(warns.length, fires.length); i++) {
      expect(fires[i].at - warns[i].at).toBeGreaterThanOrEqual(0.8);
    }
    // el barrido recorre 180° a 45°/s (4 s) y no se pasa
    const fire = fires[0];
    const at = { kind: "laser" as const, stage: "fire" as const, t: 0, angle: 0, sweep: CORE.laserSweep, dir: 1 as const, beams: 1, gap: 0, radius: 0, max: 0 };
    expect(coreLaserAngle({ ...at, t: 1 })).toBeCloseTo(Math.PI / 4, 5);
    expect(coreLaserAngle({ ...at, t: 99 })).toBeCloseTo(CORE.laserSweep, 5);
    expect(fire.ev.type).toBe("laserFire");

    // onda de la fase 2: mismo margen de aviso
    const opened = openCore(newCoreBoss(11));
    const b = run(opened.s, 30, 1 / 60, (st) => (st.t < 0.05 ? { damageCore: st.maxHp * 0.4 } : {}));
    const ww = of(b.events, "waveWarn"), wf = of(b.events, "waveFire");
    expect(ww.length).toBeGreaterThanOrEqual(2);
    expect(wf.length).toBeGreaterThanOrEqual(2);
    for (let i = 0; i < Math.min(ww.length, wf.length); i++) expect(wf[i].at - ww[i].at).toBeGreaterThanOrEqual(0.8);
  });

  it("el hueco de la onda gira 90° cada vez", () => {
    const opened = openCore(newCoreBoss(3));
    const r = run(opened.s, 40, 1 / 60, (st) => (st.t < 0.05 ? { damageCore: st.maxHp * 0.4 } : {}));
    const angles = of(r.events, "waveFire").map((e) => (e.ev.type === "waveFire" ? e.ev.angle : 0));
    expect(angles.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < angles.length; i++) {
      expect(wrapAngle(angles[i] - angles[i - 1])).toBeCloseTo(Math.PI / 2, 5);
    }
  });

  it("es determinista con la misma semilla", () => {
    const play = (seed: number) => {
      let s = newCoreBoss(seed);
      const evs: CoreEvent[] = [];
      const script: CoreBossInput[] = [];
      for (let i = 0; i < 60 * 25; i++) {
        // guion: mata los módulos al segundo 2, baja la vida al 60 % al 5 y al 30 % al 12
        const t = i / 60;
        script.push({ moduleDamage: t >= 2 && t < 2.02 ? s.modules.map((_, k) => ({ index: k, amount: 9999 })) : [], damageCore: Math.abs(t - 5) < 1 / 120 ? 4800 : Math.abs(t - 12) < 1 / 120 ? 4000 : 0 });
        const r = coreBossStep(s, 1 / 60, script[script.length - 1]); s = r.state; evs.push(...r.events);
      }
      return { state: s, events: evs };
    };
    const a = play(42), b = play(42);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(a.state.phase).toBe(3);
    expect(a.events.some((e) => e.type === "phase" && e.n === 3)).toBe(true);
  });

  it("geometría de los ataques: distancia al haz y hueco de la onda", () => {
    // haz hacia +X desde el origen: un punto a 5 m sobre la línea está a 0; a 1 m de lado, a 1
    expect(coreLaserDistance(5, 0, 0, 0, 0, 20)).toBeCloseTo(0, 5);
    expect(coreLaserDistance(5, 1, 0, 0, 0, 20)).toBeCloseTo(1, 5);
    expect(coreLaserDistance(-5, 0, 0, 0, 0, 20)).toBe(Infinity); // (detrás del núcleo, fuera del haz)
    // hueco de 50° centrado en +X: dentro a 0°, fuera a 90°
    expect(coreInGap(5, 0, 0, 0, 0, CORE.waveGap)).toBe(true);
    expect(coreInGap(0, 5, 0, 0, 0, CORE.waveGap)).toBe(false);
  });
});

// Cableado del Núcleo en raid.ts: wipeAdds debe vaciar TAMBIÉN la cola de encolados del summon, no solo
// matar a los vivos (si no, el spawner de raid.ts:1745 sigue sacando de st.queue tras morir el Núcleo).
// La clase raid no es montable en unit (necesita escena, hooks de mobs y mapa completos), así que se
// comprueba por fuente con el mismo patrón de lectura que usa hud-tension.test.ts con main.ts.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const RAID_ROOT = fileURLToPath(new URL("..", import.meta.url));
const raidSrc = readFileSync(join(RAID_ROOT, "src/game/raid.ts"), "utf8");

describe("cableado del Núcleo en raid (aserción de fuente)", () => {
  it("wipeAdds vacía st.queue (encolados del summon) en el mismo punto que retira a los vivos", () => {
    const fn = raidSrc.match(/wipeAdds: \(\) => \{[\s\S]*?\},/);
    expect(fn).not.toBeNull(); // única implementación: el cableado del CoreFightWorld en begin()
    if (!fn) return;
    expect(fn[0]).toMatch(/st\.queue\.length = 0|st\.queue = \[\]/); // vaciado real, no un shift suelto
  });
});
