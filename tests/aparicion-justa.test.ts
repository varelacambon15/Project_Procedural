import { describe, expect, it } from "vitest";
import { rng, type RaidBox } from "../src/game/raidgen";
import { pickSpawnOnLine, pickSpawnPoint, SPAWN_BODY_R, SPAWN_SLACK, type SpawnRoomLike } from "../src/game/spawnpoint";

// Aparición justa (spawnpoint.ts): punto válido siempre —dentro de la sala con margen, fuera de las
// coberturas (radio del cuerpo + holgura) y lejos del jugador—, con repliegue por rejilla si el azar falla.
const room = (w: number, d: number, covers: RaidBox[] = [], cx = 0, cz = 0): SpawnRoomLike => ({ cx, cz, w, d, covers });
const CLEAR = SPAWN_BODY_R + SPAWN_SLACK;
/** Queda fuera de toda huella engordada con la holgura (salvo la superficie de apoyo en apostado). */
function freeOf(r: SpawnRoomLike, x: number, z: number, y = 0, except?: RaidBox) {
  return !r.covers.some((c) => c !== except && (c.y ?? 0) < y + 1.85 && (c.y ?? 0) + c.h > y + 0.05 && Math.abs(x - c.x) < c.w / 2 + CLEAR && Math.abs(z - c.z) < c.d / 2 + CLEAR);
}
const inside = (r: SpawnRoomLike, x: number, z: number) => Math.abs(x - r.cx) <= r.w / 2 - CLEAR + 1e-9 && Math.abs(z - r.cz) <= r.d / 2 - CLEAR + 1e-9;

describe("aparición justa: punto de spawn válido siempre", () => {
  it("sala minúscula tapada salvo un hueco: el azar falla (todo al centro) y la rejilla encuentra el hueco", () => {
    const r = room(10, 10, [
      { x: -2.5, z: 0, w: 5, d: 10, h: 2 }, // mitad oeste
      { x: 3, z: -3, w: 4, d: 4, h: 2 }, // sureste (el hueco es el noreste)
    ]);
    const p = pickSpawnPoint(r, { x: -4, z: -4 }, "normal", () => 0.5); // (12 muestras en (0,0): dentro de cobertura)
    expect(inside(r, p.x, p.z)).toBe(true);
    expect(freeOf(r, p.x, p.z)).toBe(true);
    expect(p.x).toBeGreaterThan(0.7); expect(p.z).toBeGreaterThan(0.7); // (en el hueco noreste)
    expect(p.dist).toBeGreaterThanOrEqual(6);
  });

  it("jugador en el centro: en sala grande cumple los 6 m; en una pequeña devuelve el máximo que la sala da", () => {
    const big = pickSpawnPoint(room(24, 24), { x: 0, z: 0 }, "normal", rng(7));
    expect(big.dist).toBeGreaterThanOrEqual(6);
    const small = pickSpawnPoint(room(8, 8), { x: 0, z: 0 }, "normal", rng(7));
    expect(small.want).toBe(6);
    expect(small.dist).toBeLessThan(6); // (inalcanzable: declarado en `dist`)
    expect(small.dist).toBeGreaterThanOrEqual(4.6); // (la esquina útil está a ~4,67 m)
    expect(inside(room(8, 8), small.x, small.z)).toBe(true);
  });

  it("jefe con el centro ocupado: el punto libre válido más cercano al centro; con el centro libre, al centro", () => {
    const busy = room(24, 24, [{ x: 0, z: 0, w: 4, d: 4, h: 2.6, kind: "block" }]);
    const b = pickSpawnPoint(busy, { x: -10, z: 0 }, "boss", rng(3));
    expect(Math.abs(b.x) < 2 + 0.9 + SPAWN_SLACK && Math.abs(b.z) < 2 + 0.9 + SPAWN_SLACK).toBe(false); // fuera del bloque engordado
    expect(Math.hypot(b.x, b.z)).toBeLessThan(6); // (cerca del centro)
    expect(b.dist).toBeGreaterThanOrEqual(6);
    const free = pickSpawnPoint(room(24, 24), { x: -10, z: 0 }, "boss", rng(3));
    expect(free.x).toBe(0); expect(free.z).toBe(0);
  });

  it("apostado sin superficies de 2 m: cae al suelo con margen y a distancia", () => {
    const r = room(20, 20, [{ x: 5, z: 5, w: 2, d: 2, h: 1.2, kind: "crate" }]);
    const p = pickSpawnPoint(r, { x: -9, z: 0 }, "percher", () => 0.1);
    expect(p.y).toBeUndefined();
    expect(p.dist).toBeGreaterThanOrEqual(4);
    expect(freeOf(r, p.x, p.z)).toBe(true);
  });

  it("apostado con superficie: nace sobre ella (≥2 m) y lejos del jugador en el suelo", () => {
    const deck: RaidBox = { x: 8, z: 0, w: 10, d: 6, h: 0.4, y: 2.8, kind: "deck" };
    const r = room(24, 24, [deck]);
    const p = pickSpawnPoint(r, { x: -10, z: 0 }, "percher", () => 0.1);
    expect(p.y).toBeCloseTo(3.2);
    expect(p.dist).toBeGreaterThanOrEqual(4);
    expect(freeOf(r, p.x, p.z, 3.2, deck)).toBe(true);
  });

  it("sala tapada del todo: devuelve el centro de la sala, nunca el origen del mundo", () => {
    const r = room(10, 10, [{ x: 100, z: -50, w: 10, d: 10, h: 3, kind: "wall" }], 100, -50);
    const p = pickSpawnPoint(r, { x: 100, z: -50 }, "normal", rng(1));
    expect(p.x).toBe(100); expect(p.z).toBe(-50);
    expect(Math.hypot(p.x, p.z)).toBeGreaterThan(0);
  });

  it("determinismo: con el mismo rng sembrado, el mismo punto", () => {
    const r = room(20, 18, [{ x: 2, z: 2, w: 3, d: 3, h: 1.2, kind: "crate" }]);
    const a = pickSpawnPoint(r, { x: -8, z: -7 }, "normal", rng(42));
    const b = pickSpawnPoint(r, { x: -8, z: -7 }, "normal", rng(42));
    expect(a).toEqual(b);
    expect(a.dist).toBeGreaterThanOrEqual(6);
  });

  it("línea de oleadas (waves): sampled al azar, si ninguno cumple manda el extremo más lejano", () => {
    const p = pickSpawnOnLine(-24, 24, -4, { x: 0, z: -4 }, () => 0.5); // (todas las muestras, pegadas al jugador)
    expect(p.dist).toBeGreaterThanOrEqual(6);
    expect(Math.abs(p.x)).toBe(24);
    const q = pickSpawnOnLine(-24, 24, -4, { x: 0, z: 10 }, rng(5));
    expect(q.dist).toBeGreaterThanOrEqual(6);
    expect(q.z).toBe(-4);
  });
});
