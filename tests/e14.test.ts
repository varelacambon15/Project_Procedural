import { describe, expect, it } from "vitest";
import { DIGI, digiPlan, digiPush, digiState } from "../src/game/digistruct";

describe("E14: recarga digistruct de la Throwaway", () => {
  it("el plan respeta la recarga del arma salvo cuando es más corta que lanzar + mano vacía + construir", () => {
    const largo = digiPlan(1.312); // rifle con manejo 71: 2,19 s × 0,6
    expect(largo.total).toBeCloseTo(1.312, 6);
    expect(largo.throwAt).toBe(DIGI.windup);
    expect(largo.backAt).toBeCloseTo(1.312 - DIGI.build, 6);
    const corto = digiPlan(0.3); // pistola con manejo alto y perks: no cabe el efecto
    expect(corto.total).toBeCloseTo(DIGI.windup + DIGI.gone + DIGI.build, 6);
    expect(corto.backAt - corto.throwAt).toBeCloseTo(DIGI.gone, 6);
  });

  it("el arma se lanza al final de la preparación, queda un rato sin arma y la nueva tarda 0,4-0,6 s en construirse", () => {
    const p = digiPlan(1.312);
    expect(digiState(p, 0).phase).toBe("windup");
    expect(digiState(p, DIGI.windup - 1e-6).phase).toBe("windup");
    expect(digiState(p, DIGI.windup).phase).toBe("gone");
    expect(digiState(p, p.backAt - 1e-6).phase).toBe("gone");
    const duración = p.total - p.backAt;
    expect(duración).toBeGreaterThanOrEqual(0.4);
    expect(duración).toBeLessThanOrEqual(0.6);
    expect(digiState(p, p.backAt).phase).toBe("build");
    expect(digiState(p, p.backAt).build).toBe(0);
    expect(digiState(p, p.total).build).toBe(1);
    expect(digiState(p, p.total + 1).build).toBe(1);
  });

  it("la mano baja vacía y vuelve a su sitio antes de que empiece la construcción; durante ella se queda quieta", () => {
    const p = digiPlan(1.312);
    expect(digiState(p, DIGI.windup + 0.001).away).toBeLessThan(0.05);
    let max = 0;
    for (let t = DIGI.windup; t < p.backAt; t += 1 / 240) max = Math.max(max, digiState(p, t).away);
    expect(max).toBeCloseTo(1, 6); // fuera de cuadro en mitad de la fase sin arma
    expect(digiState(p, p.backAt - 1e-6).away).toBeLessThan(0.01);
    expect(digiState(p, p.backAt).away).toBe(0);
    let prev = 0;
    for (let t = p.backAt; t <= p.total; t += 1 / 120) {
      const st = digiState(p, t);
      expect(st.away).toBe(0); // la mano ya está en su sitio: la construcción se ve entera
      expect(st.build).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = st.build;
    }
    expect(digiState(p, p.total).build).toBe(1);
  });

  it("el arma se adelanta solo al final de la preparación del lanzamiento", () => {
    expect(digiPush(0)).toBe(0);
    expect(digiPush(0.3)).toBe(0);
    expect(digiPush(0.65)).toBeGreaterThan(0);
    expect(digiPush(1)).toBeCloseTo(0.06, 6);
  });
});
