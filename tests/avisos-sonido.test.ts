// Aviso sonoro de los ataques: grabaciones que crecen hacia el golpe, y reparto de voces.
import { describe, expect, it } from "vitest";
import { MEZCLAS } from "../src/game/mezclas";
import { pickVoice, WARN_SFX, type WarnKind } from "../src/game/warnsfx";
import { rollerBeep, WARN_MIN, meleeWindOf, robotWind, pounceState } from "../src/game/enemyai";
describe("aviso sonoro", () => {
  it("cada aviso es una grabación que dura lo que puede durar el amago (menos el pitido corto del kamikaze)", () => {
    for (const k of Object.keys(WARN_SFX.gain) as WarnKind[]) { const m = MEZCLAS[`aviso.${k}`]; expect(m, k).toBeTruthy(); expect(m.seg, k).toBeGreaterThan(k === "beep" ? 0.05 : 1.5); expect(m.nota, k).toBeLessThan(0.1); }
  });
  it("lo que carga y lo que cae suena cada vez más fuerte", () => { for (const k of ["charge", "beam", "fall"] as const) expect(MEZCLAS[`aviso.${k}`].sube, k).toBeGreaterThan(1.5); });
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
