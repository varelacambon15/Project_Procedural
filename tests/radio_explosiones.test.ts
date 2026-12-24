// El radio de las explosiones de arma llega entero con la física activada (24/12: el envoltorio se comía el último argumento).
import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { conEmpuje } from "../src/game/physworld";
import { UBGL_GRENADE } from "../src/game/ubgl";

const at = new THREE.Vector3(1, 0, 2);
describe("explosiones de arma con la física activada", () => {
  const llama = (...a: unknown[]) => { const daño = vi.fn(), empuja = vi.fn(); (conEmpuje(daño, empuja) as (...x: unknown[]) => void)(at, ...a); return { daño, empuja }; };
  it("el radio llega al daño y agranda el empujón", () => {
    const { daño, empuja } = llama(100, "explosive", undefined, 0xffffff, false, UBGL_GRENADE.radius);
    expect(daño).toHaveBeenCalledWith(at, 100, "explosive", undefined, 0xffffff, false, UBGL_GRENADE.radius);
    expect(empuja.mock.calls[0][1]).toBeCloseTo(UBGL_GRENADE.radius * 1.3);
  });
  it("sin radio, todo como antes: 2,2 m de daño por defecto y 5 m de empujón", () => {
    const { daño, empuja } = llama(50, "explosive");
    expect(daño).toHaveBeenCalledWith(at, 50, "explosive"); expect(empuja).toHaveBeenCalledWith(at, 5);
  });
});
