// Auditoría 15-12: D3 (reacción de alerta al ganar visión) — lógica pura de enemyai.ts.
import { describe, expect, it } from "vitest";
import { ALERT_SECONDS, alertGain, alertPose } from "../src/game/enemyai";

describe("D3: la alerta salta justo al ganar visión (no antes)", () => {
  it("solo en el flanco de subida de «ve al jugador»", () => {
    expect(alertGain(false, false)).toBe(0);            // reposo: sigue sin ver
    expect(alertGain(false, true)).toBe(ALERT_SECONDS); // el frame en que gana visión
    expect(alertGain(true, true)).toBe(0);              // ya veía: no se repite
    expect(alertGain(true, false)).toBe(0);             // la pierde: no hay pose de pérdida
  });
  it("no se re-dispara con el LOS que parpadea en una esquina (enfriamiento de 6 s como dummies.ts)", () => {
    let cool = 0, fired = 0, prev = false;
    for (const seen of [true, false, true, true, false, true]) {
      if (alertGain(prev, seen, cool) > 0) { fired++; cool = 6; }
      prev = seen; cool = Math.max(0, cool - 0.6);
    }
    expect(fired).toBe(1);
  });
  it("duración dentro del margen pedido: 0,25–0,4 s", () => {
    expect(ALERT_SECONDS).toBeGreaterThanOrEqual(0.25);
    expect(ALERT_SECONDS).toBeLessThanOrEqual(0.4);
  });
  it("envoltorio del respingo: 0 en los extremos, pico 1 en el medio, continuo paso a paso", () => {
    expect(alertPose(ALERT_SECONDS)).toBeCloseTo(0, 5);
    expect(alertPose(ALERT_SECONDS / 2)).toBeCloseTo(1, 5);
    expect(alertPose(0)).toBe(0); expect(alertPose(-0.1)).toBe(0); expect(alertPose(ALERT_SECONDS + 0.1)).toBe(0);
    let prev = alertPose(ALERT_SECONDS);
    for (let i = 1; i <= 72; i++) { // 72 pasos exactos de ALERT_SECONDS a 0 (≈4,2 ms: refresco a 240 Hz)
      const v = alertPose(ALERT_SECONDS * (1 - i / 72));
      expect(Math.abs(v - prev)).toBeLessThan(0.1); // a 240 Hz no hay saltos de pose
      prev = v;
    }
    expect(prev).toBe(0); // (termina en reposo: sin paso final en seco)

  });
});
