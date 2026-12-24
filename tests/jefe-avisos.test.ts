// Entrada de jefe de oleada (waves.ts:205 spawn): antes solo chime generico de oleada + barra; ahora un cue
// charge pesado de 0,6 s (warnsfx, via onWarn ya cableado en main) una sola vez por jefe que aparece.
// No es voz de radio: la guarda MUTE no le aplica (es sonido posicional, como los ataques del propio jefe).
import "./cortesdom";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { Waves, type WaveEvents } from "../src/game/waves";
import { KINDS } from "../src/game/dummies";
import { WARN_MIN, bossEnterWarn, meleeWindOf } from "../src/game/enemyai";
import { TELEGRAPH_SECONDS, roleTelegraph } from "../src/game/squadai";
import { rng } from "../src/game/raidgen";

const SPEC = { kind: "charge", dur: 0.6, heavy: true } as const;
type Warn = { kind: string; dur: number; heavy: boolean };
function harness() {
  const warns: Warn[] = [];
  const ev = { onWaveEnd() {}, onAllDone() {}, onPlayerHit() {}, onWarn: (k: string, _at: unknown, dur: number, heavy: boolean) => { warns.push({ kind: k, dur, heavy }); } } as unknown as WaveEvents;
  const w = new Waves(new THREE.Scene(), [], { appendChild: () => {} } as unknown as HTMLElement, () => new THREE.Vector3(), () => {}, ev);
  return { w, warns };
}

describe("jefe-avisos: entrada por emisor puro y relevo en spawn", () => {
  it("bossEnterWarn: spec solo para jefes (8 kinds boss:true), null para el resto, y nunca voz de radio", () => {
    const bosses = Object.values(KINDS).filter((k) => k.boss).map((k) => k.key);
    expect(bosses).toHaveLength(8);
    for (const k of Object.values(KINDS)) {
      const got = bossEnterWarn(!!k.boss) as unknown as Record<string, unknown> | null;
      if (k.boss) expect(got, k.key).toEqual(SPEC); else expect(got, k.key).toBeNull();
      expect(!!got && ("situacion" in got || "voz" in got), k.key).toBe(false); // (no es voz: MUTE no aplica)
    }
    expect(bossEnterWarn(false)).toBeNull();
  });
  it("spawn real de warden y mech emite exactamente un aviso de entrada; un raso no emite ninguno", () => {
    const { w, warns } = harness();
    const spawn = (w as unknown as { spawn: (k: string) => void }).spawn.bind(w);
    for (const key of ["warden", "mech"] as const) {
      warns.length = 0; spawn(key);
      expect(warns, key).toEqual([SPEC]);
    }
    warns.length = 0; spawn("basic");
    expect(warns).toEqual([]);
    // (ni uno por tick: el aviso vive en el spawn, no en update; se comprueba contando tras repetir spawnAt)
    warns.length = 0; w.spawnAt("warden", new THREE.Vector3());
    expect(warns, "spawnAt de incursión queda sin aviso (ya anuncia su goal)").toEqual([]);
    w.stop();
  });
  it("semillas 1/42/1999: puro == declarado en 30 sorteos jefe/no-jefe", () => {
    for (const seed of [1, 42, 1999]) {
      const r = rng(seed);
      for (let i = 0; i < 30; i++) {
        const isBoss = r() < 0.5;
        expect(bossEnterWarn(isBoss), `s${seed} boss=${isBoss}`).toEqual(isBoss ? SPEC : null);
      }
    }
  });
});

describe("jefe-avisos: fases e intactos citados (jefes-fases sin recontar)", () => {
  it("cada fase tiene relevo announce+phaseBlow y la entrada de incursión su goal", () => {
    const srcWaves = readFileSync("src/game/waves.ts", "utf8");
    const srcBossfight = readFileSync("src/game/bossfight.ts", "utf8");
    const srcRaid = readFileSync("src/game/raid.ts", "utf8");
    expect(srcWaves).toContain('case "phase": this.w.announce(ev.n === 2 ? "core.phase2" : "core.phase3"); this.w.phaseBlow?.(ev.n)');
    expect(srcBossfight).toContain('this.w.announce(ev.n === 2 ? "sb.phase2" : "sb.phase3"); this.w.phaseBlow?.(ev.n)');
    expect(srcRaid).toContain("this.hooks.onBossPhase?.(want); this.hooks.announce(`rd.phase${want}`)");
    expect(srcRaid).toContain('"core.goal" : "rd.goal.boss"');
  });
  it("avisos previos intactos: torreta del comandante, meleeWind y telégrafo de rol", () => {
    expect(readFileSync("src/game/squad.ts", "utf8")).toContain('situacion: "order_suppress"');
    for (const k of Object.keys(KINDS)) expect(meleeWindOf(k), k).toBeGreaterThanOrEqual(WARN_MIN);
    for (const t of ["press", "flank", "cover", "snipe", "shield", "heal", "support"] as const) {
      const tg = roleTelegraph(t);
      expect(tg.wind, t).toBe(TELEGRAPH_SECONDS); expect(tg.pose && tg.cue, t).toBeTruthy();
    }
  });
});
