// E13: recarga del lanzador bajo el cañón como lógica pura de fases (sin three): la mano va a la traba, abre el tubo,
// baja a la cartuchera, vuelve con el proyectil, lo inserta, cierra y vuelve al apoyo. Canales 0..1 por fase.
import { describe, expect, it } from "vitest";
import { ubglReloadAnim } from "../src/game/ubgl";

describe("ubglReloadAnim (E13)", () => {

it("devuelve valores finitos y acotados en todo el rango", () => {
  for (let i = 0; i <= 200; i++) {
    const a = ubglReloadAnim(i / 200);
    for (const v of [a.latch, a.open, a.fetch, a.carry, a.insert, a.ret]) {
      expect(Number.isFinite(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  }
});

it("las fases siguen el guion: traba → abrir → cartuchera → insertar → cerrar → volver", () => {
  expect(ubglReloadAnim(0).phase).toBe("latch");
  expect(ubglReloadAnim(0.25).phase).toBe("open");
  expect(ubglReloadAnim(0.38).phase).toBe("fetch");
  expect(ubglReloadAnim(0.66).phase).toBe("insert");
  expect(ubglReloadAnim(0.8).phase).toBe("close");
  expect(ubglReloadAnim(0.95).phase).toBe("return");
});

it("la traba abre al principio y cierra al final; el tubo solo está abierto entre medias", () => {
  expect(ubglReloadAnim(0).latch).toBe(0);
  expect(ubglReloadAnim(0.18).latch).toBe(1);
  expect(ubglReloadAnim(0.78).latch).toBe(1);
  expect(ubglReloadAnim(0.9).latch).toBe(0);
  const mid = ubglReloadAnim(0.25);
  expect(mid.open).toBeGreaterThan(0);
  expect(ubglReloadAnim(0.5).open).toBe(1);
  expect(ubglReloadAnim(0.95).open).toBe(0);
});

it("el viaje a la cartuchera es un ida y vuelta y el proyectil se porta de vuelta", () => {
  expect(ubglReloadAnim(0.32).fetch).toBe(0);
  expect(ubglReloadAnim(0.46).fetch).toBe(1); // (en la cartuchera)
  expect(ubglReloadAnim(0.6).fetch).toBe(0); // (de vuelta al lanzador)
  expect(ubglReloadAnim(0.32).carry).toBe(0);
  expect(ubglReloadAnim(0.5).carry).toBe(1);
  expect(ubglReloadAnim(0.66).carry).toBe(1);
  expect(ubglReloadAnim(0.76).carry).toBe(0); // (ya alojado en el tubo)
});

it("el proyectil queda alojado antes de cerrar y la mano vuelve al apoyo al final", () => {
  expect(ubglReloadAnim(0.6).insert).toBe(0);
  expect(ubglReloadAnim(0.74).insert).toBe(1);
  expect(ubglReloadAnim(1).insert).toBe(1);
  expect(ubglReloadAnim(0.86).ret).toBe(0);
  expect(ubglReloadAnim(1).ret).toBe(1);
});

it("los extremos son estables (f fuera de rango no rompe)", () => {
  expect(ubglReloadAnim(-1).phase).toBe("latch");
  expect(ubglReloadAnim(2).phase).toBe("return");
  expect(ubglReloadAnim(2).ret).toBe(1);
});
});
