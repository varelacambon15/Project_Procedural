// Aviso sonoro de los ataques: ondas sanas (sin recortes ni chasquidos), que crecen hacia el golpe, y reparto de voces.
import { describe, expect, it } from "vitest";
import { pickVoice, renderWarn, WARN_SFX, type WarnKind } from "../src/game/warnsfx";
import { rollerBeep, WARN_MIN, meleeWindOf, robotWind, pounceState } from "../src/game/enemyai";
const rms = (x: Float32Array, a: number, b: number) => { let s = 0; const i0 = Math.floor(a * x.length), i1 = Math.floor(b * x.length); for (let i = i0; i < i1; i++) s += x[i] * x[i]; return Math.sqrt(s / (i1 - i0)); };
describe("aviso sonoro", () => {
  it("ondas: pico 0,9, sin valores raros, empiezan y acaban en silencio", () => {
    for (const k of Object.keys(WARN_SFX.gain) as WarnKind[]) for (const heavy of [false, true]) { const x = renderWarn(k, k === "beep" ? 0.09 : 0.5, heavy); let pk = 0; for (const v of x) pk = Math.max(pk, Number.isFinite(v) ? Math.abs(v) : 99); expect(pk).toBeCloseTo(0.9, 3); expect(Math.abs(x[0])).toBeLessThan(0.02); expect(Math.abs(x[x.length - 1])).toBeLessThan(0.05); }
  });
  it("lo que carga y lo que cae suena cada vez más fuerte", () => {
    for (const k of ["charge", "beam", "fall"] as WarnKind[]) { const x = renderWarn(k, 0.8, true); expect(rms(x, 0.7, 0.95), k).toBeGreaterThan(1.5 * rms(x, 0.05, 0.3)); }
  });
  it("voces: tope, y con todas ocupadas solo entra quien está más cerca", () => {
    const full = Array.from({ length: WARN_SFX.voices }, (_, i) => ({ until: 5, dist: 10 + i }));
    expect(pickVoice(1, "shot", 5, [], -9)).toBe(-1); expect(pickVoice(1, "shot", 5, full, -9)).toBe(WARN_SFX.voices - 1); expect(pickVoice(1, "shot", 30, full, -9)).toBeNull();
    expect(pickVoice(1, "shot", 5, [], 0.95)).toBeNull(); expect(pickVoice(1, "shot", 40, [], -9)).toBeNull(); expect(pickVoice(1, "beam", 60, [], -9)).toBe(-1);
  });
  it("tiempos: ninguno por debajo del mínimo; el kamikaze pita más deprisa cuanto más cerca", () => {
    for (const k of ["small", "basic", "large", "elite", "commander", "glitch", "guardian", "warden"]) expect(meleeWindOf(k)).toBeGreaterThanOrEqual(WARN_MIN);
    for (const s of ["spider", "hound", "swarmling", "drone", "turret", "sentinel", "gunroller", "bomber", "mech"]) expect(robotWind(s)).toBeGreaterThanOrEqual(WARN_MIN);
    expect(pounceState(WARN_MIN).phase).toBe("crouch"); expect(rollerBeep(20)).toBe(0); expect(rollerBeep(2)).toBeLessThan(rollerBeep(10) / 2);
  });
});
