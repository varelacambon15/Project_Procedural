import { describe, expect, it } from "vitest";
import { SHAFT, SHAFT_EVENTS, canExit, dieInShaft, drawShaftEvent, exitChestRarity, exitShaft, floorReward, newShaft, shaftEvent, shaftRng, stepShaft, type ShaftEventId } from "../src/game/shaft";

/** Juega plantas hasta `floors` cerrando cada evento al momento, con el jugador dentro. */
function run(seed: number, floors: number) {
  const s = newShaft(seed), seen: ShaftEventId[] = [];
  for (let i = 0; i < 100000 && s.floor < floors; i++) {
    for (const c of stepShaft(s, 0.5, { done: true, playerInside: true })) if (c.kind === "arrive") seen.push(c.event);
  }
  return { s, seen };
}

describe("SHAFT// (81c)", () => {
  it("mazo aprobado: 17 eventos y sin caída libre", () => {
    expect(SHAFT_EVENTS).toHaveLength(17);
    expect(SHAFT_EVENTS.map((e) => e.id)).not.toContain("freefall");
  });

  it("la misma semilla da las mismas plantas", () => {
    expect(run(42, 30).seen).toEqual(run(42, 30).seen);
    expect(run(42, 30).seen).not.toEqual(run(43, 30).seen);
  });

  it("jefe en las plantas 10, 20 y 30, y nunca fuera de ellas", () => {
    const { seen } = run(7, 30);
    seen.forEach((e, i) => expect(e === "warden").toBe((i + 1) % 10 === 0));
  });

  it("no repite un evento en 3 plantas seguidas ni saca eventos antes de su planta", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const { seen } = run(seed, 40);
      seen.forEach((e, i) => {
        expect(shaftEvent(e).from).toBeLessThanOrEqual(i + 1);
        if (e !== "warden") expect(seen.slice(Math.max(0, i - SHAFT.noRepeat), i)).not.toContain(e);
      });
    }
  });

  it("respeta los pesos a la larga (el pelotón sale más que el eco)", () => {
    const rng = shaftRng(9), n: Record<string, number> = {};
    for (let i = 0; i < 4000; i++) { const e = drawShaftEvent(rng, 12, []); n[e] = (n[e] ?? 0) + 1; }
    expect(n.landingSquad).toBeGreaterThan(n.simEcho * 2);
  });

  it("recompensas crecientes, salida cada 5 plantas y cofre según la planta", () => {
    expect(floorReward(10).credits).toBeGreaterThan(floorReward(1).credits);
    expect([4, 5, 9, 10].map(canExit)).toEqual([false, true, false, true]);
    expect([5, 10, 20].map(exitChestRarity)).toEqual(["rara", "epica", "legendaria"]);
  });

  it("salir por el botón cobra lo ganado; morir lo pierde y conserva el récord", () => {
    const { s } = run(11, 5);
    // (tras la llegada a la planta 5 la cabina está parada con el evento)
    expect(s.floor).toBe(5);
    expect(exitShaft(s)?.credits).toBe(s.credits);
    const d = dieInShaft(s);
    expect(d.best).toBe(5); expect(s.credits).toBe(0);
  });

  it("fuera de la cabina en una planta de botín: encerrado, y la puerta se reabre", () => {
    const s = newShaft(5);
    let arrived = false;
    for (let i = 0; i < 1000 && !arrived; i++) for (const c of stepShaft(s, 0.5, { playerInside: true })) if (c.kind === "arrive") arrived = true;
    s.event = "supplyPod"; s.phase = "closing"; s.t = 0.1;
    expect(stepShaft(s, 0.5, { playerInside: false }).map((c) => c.kind)).toEqual(["lockedOut"]);
    expect(stepShaft(s, SHAFT.lockedOut + 1, { playerInside: false }).map((c) => c.kind)).toEqual(["reopen"]);
  });
});
