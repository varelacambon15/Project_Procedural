import { describe, expect, it } from "vitest";
import { BREAK_CHAMBERS, breakReloadAmmo, breakReloadCancelsOnFire, breakReloadPlan } from "../src/game/breakreload";
import { breakAction, shotgunShells } from "../src/game/vmtracks";
import { animParams, phaseAt } from "../src/game/anim";
import { checkTrack } from "../src/game/vmpose";
import { reloadTime } from "../src/game/gunfeel";

describe("recarga de escopeta de doble cañón (basculante)", () => {
  it("inicio: al vacío entran dos cartuchos y salen dos vainas; con uno dentro, uno de cada", () => {
    expect(BREAK_CHAMBERS).toBe(2);
    const vacia = breakReloadPlan(2, 0, 60)!;
    expect(vacia.rounds).toBe(2);
    expect(vacia.ejected).toBe(2);
    expect(vacia.phases.map(([id]) => id)).toEqual(["tilt", "open", "eject", "load", "load", "close", "settle"]);
    expect(vacia.phases.reduce((s, [, w]) => s + w, 0)).toBeCloseTo(1, 6);
    expect(vacia.duration).toBeGreaterThan(0);

    const una = breakReloadPlan(2, 1, 60)!;
    expect(una.rounds).toBe(1);
    expect(una.ejected).toBe(1);
    expect(una.phases.map(([id]) => id)).toEqual(["tilt", "open", "eject", "load", "close", "settle"]);
    expect(una.duration).toBeLessThan(vacia.duration);
  });

  it("inicio rechazado: llena o con otra acción en curso no arranca ni reinicia la recarga", () => {
    expect(breakReloadPlan(2, 2, 60)).toBeNull();
    expect(breakReloadPlan(2, 0, 60, true)).toBeNull(); // (pulsar recargar durante la recarga no la reinicia)
    expect(breakReloadPlan(3, 3, 60)).toBeNull();
    // más manejo = más rápida, como el resto de recargas de la clase
    expect(breakReloadPlan(2, 0, 90)!.duration).toBeLessThan(breakReloadPlan(2, 0, 20)!.duration);
  });

  it("cartuchos: cada fase load mete un cartucho y la munición final no se pasa de la capacidad", () => {
    // Simula el ciclo completo: inicio -> fases (una carga por 'load') -> estado final.
    const cycle = (capacity: number, startAmmo: number) => {
      let ammo = startAmmo;
      const plan = breakReloadPlan(capacity, ammo, 60);
      if (!plan) return { ammo, rounds: 0 };
      let loads = 0;
      for (const [id, w] of plan.phases) {
        expect(w).toBeGreaterThan(0);
        if (id === "load") { loads++; ammo = breakReloadAmmo(capacity, ammo, 1); }
      }
      expect(loads).toBe(plan.rounds);
      expect(ammo).toBe(breakReloadAmmo(capacity, startAmmo, plan.rounds));
      return { ammo, rounds: plan.rounds };
    };
    expect(cycle(2, 2)).toEqual({ ammo: 2, rounds: 0 });
    expect(cycle(2, 1)).toEqual({ ammo: 2, rounds: 1 });
    expect(cycle(2, 0)).toEqual({ ammo: 2, rounds: 2 });
    // Capacidad mayor (si un arma la trae): cada basculada carga como mucho dos recámaras.
    expect(cycle(3, 0)).toEqual({ ammo: 2, rounds: 2 });
    expect(cycle(3, 1)).toEqual({ ammo: 3, rounds: 2 });
    expect(breakReloadPlan(3, 2, 60)!.rounds).toBe(1);
    expect(breakReloadPlan(2, 2, 60)).toBeNull(); // estado final: ya no queda recarga pendiente
  });

  it("cancelación: disparar solo interrumpe si queda cartucho vivo; cancelar no acredita munición", () => {
    expect(breakReloadCancelsOnFire(2)).toBe(true);
    expect(breakReloadCancelsOnFire(1)).toBe(true);
    expect(breakReloadCancelsOnFire(0)).toBe(false);
    const plan = breakReloadPlan(2, 1, 60)!;
    // Interrumpir a mitad (sin llegar a cerrar) deja la munición como estaba; completar sí la sube.
    expect(breakReloadAmmo(2, 1, 0)).toBe(1);
    expect(breakReloadAmmo(2, 1, plan.rounds)).toBe(2);
    // Pedir otra recarga durante la recarga no cambia el plan en curso.
    const enCurso = breakReloadPlan(2, 1, 60, true);
    expect(enCurso).toBeNull();
    expect(plan.phases.filter(([id]) => id === "load").length).toBe(1);
  });

  it("la pista basculante y su pose siguen siendo válidas para uno y dos cartuchos", () => {
    for (const ammo of [0, 1]) {
      const plan = breakReloadPlan(2, ammo, 60)!;
      const tr = breakAction(plan.phases);
      expect(checkTrack(tr)).toEqual([]);
      expect(tr.left!.filter((k) => k.v.hand === "palm").length).toBe(plan.rounds);
      const ids: string[] = [];
      for (let p = 0; p <= 1; p += 0.01) { const id = phaseAt(plan.phases, p).id; if (ids[ids.length - 1] !== id) ids.push(id); }
      expect(ids).toEqual(plan.phases.map(([id]) => id).filter((id, i, a) => i === 0 || a[i - 1] !== id));
    }
  });

  it("tiempos coherentes con la clase: la basculante es más rápida que la recarga genérica de escopeta", () => {
    const manejo = 60;
    const plan = breakReloadPlan(2, 0, manejo)!;
    expect(plan.duration).toBeGreaterThan(1);
    expect(plan.duration).toBeLessThan(reloadTime("shotgun", manejo, true));
    expect(breakReloadPlan(2, 1, manejo)!.duration).toBeLessThan(reloadTime("shotgun", manejo, false));
  });

  it("no regresión de escopetas de bombeo: siguen siendo cartucho a cartucho y bombean al vacío", () => {
    const p = animParams("shotgun");
    expect(p.reload.style).toBe("shells");
    expect(p.reload.phases.filter(([id]) => id === "shell").length).toBeGreaterThanOrEqual(3);
    expect(p.reload.phases.some(([id]) => id === "rack")).toBe(true);
    const ph: [string, number][] = [["tilt", 0.5], ["shell", 1], ["shell", 1], ["shell", 1], ["rack", 0.7], ["settle", 0.4]];
    const tot = ph.reduce((a, x) => a + x[1], 0), phases = ph.map(([id, w]) => [id, w / tot] as [string, number]);
    const tr = shotgunShells(phases);
    expect(checkTrack(tr)).toEqual([]);
    expect(tr.left!.filter((k) => k.v.hand === "palm").length).toBe(3);
    expect(tr.slide!.some((k) => k.v === 1)).toBe(true);
    expect(reloadTime("shotgun", 60, true)).toBeGreaterThan(reloadTime("shotgun", 60, false));
  });
});
