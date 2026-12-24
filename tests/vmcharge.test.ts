import { expect, test } from "vitest";
import { chargePoint, chargeSide, reloadStroke } from "../src/game/vmcharge";
import { Vector3 } from "three";
import { precisionRight, precisionTac, gateInspect, TRACKS } from "../src/game/vmtracks";
import { sampleMag } from "../src/game/vmpose";

test("la acción manual usa la derecha y el semiautomático distingue tres lados", () => {
  expect(chargeSide("x-p2-dv-762", true, 0)).toBe("right");
  expect(chargeSide("x-p2-dv-762", false, 0)).toBe("left");
  expect(chargeSide("x-p4-m82", false, 0)).toBe("right");
  expect(chargeSide("x-p4-sr25", false, 0)).toBe("top");
  const anchor = new Vector3();
  expect(chargePoint("otro", anchor, "right").z).toBeGreaterThan(0);
  expect(anchor.z).toBe(0);
});
test("el cerrojo cierra antes de soltar y solo la acción manual gira", () => {
  for (const manual of [true, false]) {
    expect(reloadStroke(0.823, manual)).toEqual({ reach: 1, lift: Number(manual), pull: 1 });
    expect(reloadStroke(1, manual)).toEqual({ reach: 0, lift: 0, pull: 0 });
    for (let i = 0; i <= 1000; i++) {
      const c = reloadStroke(i / 1000, manual);
      if (c.pull > 0) expect(c.reach).toBe(1);
    }
  }
});
test("la mano libre conserva el cargador táctico y no cruza al lado derecho", () => {
  expect(sampleMag(precisionTac.mag!, 0.39).mode).toBe("hand");
  expect(sampleMag(precisionRight.mag!, 0.39).mode).toBe("hide");
  expect(precisionRight.left?.some(k => k.v.at === "charge")).toBe(false);
  expect(TRACKS.sniper.reload?.left?.some(k => k.v.at === "charge")).toBe(false);
  expect(gateInspect.cyl).toBeUndefined();
});
