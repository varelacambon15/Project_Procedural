import { describe, expect, it } from "vitest";
import {
  assignRoles, CalloutGate, flankTarget, GRENADE_SELF_COOLDOWN, GRENADE_SQUAD_COOLDOWN,
  pickCover, pickLine, shouldThrowGrenade,
} from "../src/game/squadai";
import { flankPoint } from "../src/game/enemyai";

const member = (id: number, x: number, z: number, kind = "rifleman", alive = true) => ({ id, pos: { x, z }, kind, alive });

describe("IA de escuadra", () => {
  it("un único miembro vivo avanza", () => {
    const roles = assignRoles([member(7, 3, 4)], { x: 0, z: 0 });
    expect(roles.get(7)).toEqual({ role: "advance" });
    expect(roles.size).toBe(1);
  });

  it("reparte avance, dos flancos opuestos y supresión entre cinco, excluyendo muertos", () => {
    const members = [
      member(99, 0, 0.1, "rifleman", false),
      member(1, 0, 5), member(2, -6, 8), member(3, 6, 8),
      member(4, 0, 14, "gunner"), member(5, 1, 10),
    ];
    const player = { x: 0, z: 0 };
    const roles = assignRoles(members, player);
    expect(roles.has(99)).toBe(false);
    expect(roles.get(1)).toEqual({ role: "advance" });
    expect(roles.get(4)).toEqual({ role: "suppress" });
    const flanks = [...roles.entries()].filter(([, a]) => a.role === "flank");
    expect(flanks).toHaveLength(2);
    expect(new Set(flanks.map(([, a]) => a.side))).toEqual(new Set([1, -1]));
    expect([...roles.values()].filter((a) => a.role === "advance")).toHaveLength(1);
    expect([...roles.values()].filter((a) => a.role === "suppress")).toHaveLength(1);
    expect([...assignRoles(members, player).entries()]).toEqual([...roles.entries()]);
  });

  it("usa como suppress al más lejano que queda si no hay gunner", () => {
    const roles = assignRoles([member(1, 0, 4), member(2, 2, 8), member(3, 0, 15)], { x: 0, z: 0 });
    expect(roles.get(3)?.role).toBe("suppress");
  });

  it("flankTarget conserva la geometría compartida", () => {
    const self = { x: 2, z: 12 }, player = { x: 0, z: 0 };
    expect(flankTarget(self, player, -1)).toEqual(flankPoint(self, player, -1));
  });
});

describe("selección de cobertura", () => {
  const player = { x: 0, z: 0 };
  const box = { min: { x: -1, z: 3 }, max: { x: 1, z: 5 } };

  it("deja la caja entre el punto y el jugador, a 0,6 m de su cara oculta", () => {
    const point = pickCover({ x: 0, z: 8 }, player, [box], []);
    expect(point).not.toBeNull();
    expect(point!.x).toBeCloseTo(0, 8);
    expect(point!.z).toBeCloseTo(5.6, 8);
    expect(point!.z).toBeGreaterThan(box.max.z);
    expect(player.z).toBeLessThan(box.min.z);
  });

  it("respeta distancia máxima y puntos ya ocupados", () => {
    expect(pickCover({ x: 0, z: 20 }, player, [box], [])).toBeNull();
    expect(pickCover({ x: 0, z: 8 }, player, [box], [{ x: 0.2, z: 5.6 }])).toBeNull();
    expect(pickCover({ x: 0, z: 8 }, player, [box], [{ x: 1.5, z: 5.6 }])).not.toBeNull();
  });

  it("prefiere un punto a 6–18 m del jugador aunque haya otro más cercano", () => {
    const near = { min: { x: -1, z: 1 }, max: { x: 1, z: 2 } };
    const tactical = { min: { x: -1, z: 5 }, max: { x: 1, z: 7 } };
    const point = pickCover({ x: 0, z: 4 }, player, [near, tactical], []);
    expect(point?.z).toBeCloseTo(7.6, 8);
  });

  it("devuelve null sin coberturas", () => {
    expect(pickCover({ x: 0, z: 8 }, player, [], [])).toBeNull();
  });
});

describe("decisión de granada", () => {
  const valid = { dist: 12, playerStillFor: 3, playerInCover: false, squadCooldown: 0, selfCooldown: 0, friendlyNearTarget: false };
  it("acepta jugador quieto o en cobertura dentro del rango", () => {
    expect(shouldThrowGrenade(valid)).toBe(true);
    expect(shouldThrowGrenade({ ...valid, playerStillFor: 0, playerInCover: true })).toBe(true);
    expect(GRENADE_SQUAD_COOLDOWN).toBe(9);
    expect(GRENADE_SELF_COOLDOWN).toBe(16);
  });

  it.each([
    ["distancia corta", { dist: 5.9 }], ["distancia larga", { dist: 22.1 }],
    ["jugador en movimiento", { playerStillFor: 2.49 }],
    ["cooldown de escuadra", { squadCooldown: 0.01 }], ["cooldown propio", { selfCooldown: 0.01 }],
    ["aliado junto al objetivo", { friendlyNearTarget: true }],
  ])("bloquea por %s", (_name, override) => {
    expect(shouldThrowGrenade({ ...valid, ...override })).toBe(false);
  });
});

describe("avisos y selección de frases", () => {
  it("aplica separación global y por situación sin que los rechazos muevan los tiempos", () => {
    const gate = new CalloutGate();
    expect(gate.tryCallout("spot", 0)).toBe(true);
    expect(gate.tryCallout("lost", 1)).toBe(false);
    expect(gate.tryCallout("lost", 2.2)).toBe(true);
    expect(gate.tryCallout("spot", 5)).toBe(false);
    expect(gate.tryCallout("spot", 8.2)).toBe(true);
  });

  it("permite configurar ambas separaciones", () => {
    const gate = new CalloutGate(1);
    expect(gate.tryCallout("kill", 0, 10)).toBe(true);
    expect(gate.tryCallout("kill", 9, 10)).toBe(false);
    expect(gate.tryCallout("kill", 10, 10)).toBe(true);
  });

  it("pickLine nunca repite la última y admite los extremos del azar", () => {
    for (let last = 1; last <= 4; last++) {
      for (const r of [0, 0.2, 0.5, 0.999, 1]) {
        const line = pickLine(4, last, () => r);
        expect(line).toBeGreaterThanOrEqual(1);
        expect(line).toBeLessThanOrEqual(4);
        expect(line).not.toBe(last);
      }
    }
    expect(pickLine(4, null, () => 0.999)).toBe(4);
    expect(pickLine(1, 1, () => 0.8)).toBe(1);
  });
});
