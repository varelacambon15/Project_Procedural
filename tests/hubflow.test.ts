import { describe, expect, it } from "vitest";
import { HALL_WALL_X, LOBBY_ARRIVAL, hubArrival, hubLootSpot, hubSpot, nicheSpot, type HubMode } from "../src/game/hubflow";

/** Puestos reales de la sala de mando (world.ts: puestos contra la pared sur, 5 m entre centros). */
const POSTS = { raid: { x: 43.5, z: 4.5 }, shaft: { x: 38.5, z: 4.5 } };
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe("vuelta al hall al terminar o abandonar un modo (E07)", () => {
  it("ProcNet (campaña) vuelve al vestíbulo, con o sin victoria, y también al abandonar", () => {
    expect(hubArrival("campaign")).toBe("lobby");
  });
  it("el resto de modos siguen volviendo junto a los puestos (el flujo del SHAFT// no cambia)", () => {
    const others: HubMode[] = ["raid", "hack", "defense", "shaft", "hunt", "survival"];
    for (const m of others) expect(hubArrival(m)).toBe("modes");
    expect(hubArrival(null)).toBe("modes"); expect(hubArrival(undefined)).toBe("modes");
  });
  it("punto de siempre: de cara al puesto del SHAFT// (el motivo del encargo)", () => {
    const at = hubSpot("modes", POSTS.raid);
    // yaw π/2 mira hacia −X: el puesto del SHAFT// queda a 2,5 m, justo delante
    expect(dist(at, POSTS.shaft)).toBeCloseTo(2.5);
    expect(at.x - POSTS.shaft.x).toBeCloseTo(2.5); expect(at.z).toBe(POSTS.shaft.z); expect(at.yaw).toBe(Math.PI / 2);
  });
  it("vestíbulo: dentro de la sala de inicio, frente a la puerta de la sala de mando y mirándola", () => {
    const at = hubSpot("lobby", POSTS.raid);
    expect(at).toEqual(LOBBY_ARRIVAL);
    expect(at.x).toBeLessThan(HALL_WALL_X); // dentro del vestíbulo (la pared común está en x = 24)
    expect(dist(at, POSTS.shaft)).toBeGreaterThan(15); // lejos de los puestos
    // yaw −π/2 mira hacia +X: hacia la puerta (x = 24, z = 16..20)
    const fwd = { x: -Math.sin(at.yaw), z: -Math.cos(at.yaw) };
    expect(fwd.x).toBeCloseTo(1); expect(fwd.z).toBeCloseTo(0);
    expect(at.z).toBeGreaterThanOrEqual(16); expect(at.z).toBeLessThanOrEqual(20);
  });
  it("el botín traído del modo se deja junto al punto de llegada", () => {
    const at = hubSpot("lobby", POSTS.raid);
    const first = hubLootSpot(at, 0), second = hubLootSpot(at, 1);
    expect(first).toEqual({ x: at.x - 2, y: 1.1, z: at.z - 2 });
    expect(second.x).toBe(first.x); expect(second.z).toBeCloseTo(first.z + 0.9);
    expect(Math.max(first.x, second.x)).toBeLessThan(HALL_WALL_X);
  });
  it("a la sala de mando se llega delante del nicho del modo, mirándolo, sin meterse en la pared ni en la tarima", () => {
    for (const p of [{ x: 43.5, z: 4.55 }, { x: 43.5, z: 31.45 }]) { const at = nicheSpot("modes", p), f = { x: -Math.sin(at.yaw), z: -Math.cos(at.yaw) }; expect(dist(at, p)).toBeCloseTo(3.4); expect((p.z - at.z) * f.z).toBeGreaterThan(3); expect(dist(at, { x: 41, z: 18 })).toBeGreaterThan(6); }
    expect(nicheSpot("lobby", POSTS.raid)).toEqual(LOBBY_ARRIVAL);
  });
});
